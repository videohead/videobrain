/**
 * Client-side agent loop. VideoBrain's web app is a static SPA and the project
 * store lives in this tab, so (unlike a server-hosted editor) the loop runs
 * here: stream chat completions from any OpenAI-compatible endpoint, execute
 * tool calls straight against the store, and stream events to the panel.
 */
import { SYSTEM_PROMPT, executeTool, toolDefinitions } from './tools';
import type { AgentContext, AgentEvent, ChatMessage } from './types';

const MAX_STEPS = 10;

interface ResolvedLlm {
  baseUrl: string;
  apiKey: string;
  model: string;
}

function authHeaders(llm: ResolvedLlm): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(llm.apiKey ? { Authorization: `Bearer ${llm.apiKey}` } : {}),
  };
}

function missingEndpointError(): Error {
  return new Error(
    'No model endpoint configured. Open agent settings and set a chat-completions base URL (e.g. your LiteLLM proxy at /litellm/v1) and model.',
  );
}

/** One streamed completion; returns the assembled assistant message. */
async function streamCompletion(
  llm: ResolvedLlm,
  messages: ChatMessage[],
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<ChatMessage> {
  if (!llm.baseUrl || !llm.model) throw missingEndpointError();
  const response = await fetch(`${llm.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: authHeaders(llm),
    body: JSON.stringify({
      model: llm.model,
      messages,
      tools: toolDefinitions,
      tool_choice: 'auto',
      temperature: 0.3,
      stream: true,
    }),
    signal,
  });
  if (!response.ok || !response.body) {
    const detail = (await response.text().catch(() => '')).slice(0, 500);
    throw new Error(`Model request failed (${response.status} ${response.statusText}). ${detail}`);
  }

  let content = '';
  const calls = new Map<number, { id: string; name: string; arguments: string }>();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  outer: for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') break outer;
      let json: unknown;
      try {
        json = JSON.parse(payload);
      } catch {
        continue;
      }
      const chunk = json as {
        error?: { message?: string };
        choices?: Array<{
          delta?: {
            content?: string | null;
            tool_calls?: Array<{
              index?: number;
              id?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
        }>;
      };
      if (chunk.error) throw new Error(chunk.error.message ?? 'Model returned an error.');
      const delta = chunk.choices?.[0]?.delta;
      if (!delta) continue;
      if (typeof delta.content === 'string' && delta.content) {
        content += delta.content;
        onDelta(delta.content);
      }
      for (const toolCall of delta.tool_calls ?? []) {
        const index = toolCall.index ?? 0;
        const current = calls.get(index) ?? { id: '', name: '', arguments: '' };
        if (toolCall.id) current.id = toolCall.id;
        if (toolCall.function?.name) current.name += toolCall.function.name;
        if (toolCall.function?.arguments) current.arguments += toolCall.function.arguments;
        calls.set(index, current);
      }
    }
  }

  const message: ChatMessage = { role: 'assistant', content: content || null };
  if (calls.size > 0) {
    message.tool_calls = [...calls.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, call], order) => ({
        id: call.id || `call_${order}`,
        type: 'function' as const,
        function: { name: call.name, arguments: call.arguments || '{}' },
      }));
  }
  if (!message.content && !message.tool_calls) {
    throw new Error('The model returned an empty response. It may not support tool calling; try a different model in agent settings.');
  }
  return message;
}

function summarize(ok: boolean, result: unknown, error?: string): string {
  if (!ok) return `error: ${error ?? 'unknown'}`;
  const message = (result as { message?: string } | null)?.message;
  return message ?? 'ok';
}

/** Run one user turn: model steps, tool execution, until the model stops calling tools. */
export async function runAgentLoop(
  ctx: AgentContext,
  llm: ResolvedLlm,
  history: ChatMessage[],
  emit: (event: AgentEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const messages: ChatMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }, ...history];
  try {
    for (let step = 0; step < MAX_STEPS; step += 1) {
      const message = await streamCompletion(llm, messages, (text) => emit({ type: 'delta', text }), signal);
      messages.push(message);
      emit({ type: 'message', message });
      if (!message.tool_calls || message.tool_calls.length === 0) break;

      for (const call of message.tool_calls) {
        emit({ type: 'tool_call', name: call.function.name, args: call.function.arguments });
        let args: Record<string, unknown> = {};
        let parseError: string | null = null;
        try {
          const parsed: unknown = call.function.arguments.trim() ? JSON.parse(call.function.arguments) : {};
          if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
            throw new TypeError('Tool arguments must be a JSON object.');
          }
          args = parsed as Record<string, unknown>;
        } catch (error) {
          parseError = `Could not parse tool arguments as JSON: ${error instanceof Error ? error.message : String(error)}`;
        }
        const outcome = parseError ? { ok: false as const, error: parseError } : executeTool(ctx, call.function.name, args);
        emit({
          type: 'tool_result',
          name: call.function.name,
          ok: outcome.ok,
          summary: summarize(outcome.ok, outcome.ok ? outcome.result : undefined, outcome.ok ? undefined : outcome.error),
        });
        const toolMessage: ChatMessage = {
          role: 'tool',
          tool_call_id: call.id,
          name: call.function.name,
          content: outcome.ok ? JSON.stringify(outcome.result) : `ERROR: ${outcome.error}`,
        };
        messages.push(toolMessage);
        emit({ type: 'message', message: toolMessage });
      }
    }
    emit({ type: 'done', history: messages.slice(1) });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      emit({ type: 'done', history: messages.slice(1) });
      return;
    }
    emit({ type: 'error', error: error instanceof Error ? error.message : String(error) });
  }
}

/** Ask the endpoint for its model list (for the settings panel). */
export async function listModels(llm: ResolvedLlm): Promise<string[]> {
  if (!llm.baseUrl) throw missingEndpointError();
  const response = await fetch(`${llm.baseUrl}/models`, { headers: authHeaders(llm) });
  if (!response.ok) {
    throw new Error(`${response.status} ${(await response.text().catch(() => '')).slice(0, 300)}`);
  }
  const data = (await response.json()) as { data?: Array<{ id?: string }>; models?: Array<{ id?: string; name?: string }> };
  const items = data.data ?? data.models ?? [];
  return items.map((entry) => entry.id ?? '').filter(Boolean).sort();
}
