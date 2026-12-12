/**
 * Agent layer: the sidebar agent drives the live Signal Graph by executing
 * tools straight against the project store. The browser tab owns the store,
 * so there is no relay here — the loop runs in-page (see ./loop.ts).
 */
import type { GraphParamValue } from '../graph';
import type { ProjectStoreApi } from '../store/projectStore';

/** OpenAI-style chat message, as sent to any chat-completions endpoint. */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
}

/** Streamed to the panel while one user turn runs. */
export type AgentEvent =
  | { type: 'delta'; text: string }
  | { type: 'tool_call'; name: string; args: string }
  | { type: 'tool_result'; name: string; ok: boolean; summary: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'done'; history: ChatMessage[] }
  | { type: 'error'; error: string };

/** Tool schema in OpenAI function-calling form. */
export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export type ToolResult = { ok: true; result: unknown } | { ok: false; error: string };

/**
 * Everything the tools are allowed to touch. The store is the single source of
 * truth; the view hooks are optional niceties (focus a node, reload inputs).
 */
export interface AgentContext {
  store: ProjectStoreApi;
  /** Zoom the graph editor onto a node, if a view is attached. */
  focusNode?: (nodeId: string) => void;
}

export interface ParamChange {
  paramId: string;
  value: GraphParamValue;
}
