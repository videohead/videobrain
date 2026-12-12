import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Bot, CircleStop, RotateCcw, Send, Settings2, Sparkles, X } from 'lucide-react';

import { listModels, runAgentLoop } from '../agent/loop';
import { loadLlmSettings, resolveLlm, saveLlmSettings, type LlmSettings } from '../agent/llmSettings';
import { toolDefinitions } from '../agent/tools';
import type { AgentContext, AgentEvent, ChatMessage } from '../agent/types';

interface AgentPanelProps {
  context: AgentContext;
  onClose: () => void;
  /** Fired after a tool replaces the whole graph so the studio can re-fit and restart inputs. */
  onGraphReplaced: () => void;
}

interface Line {
  kind: 'user' | 'assistant' | 'tool' | 'error' | 'thinking';
  text: string;
}

const GREETING =
  'Tell me what you want to see — "audio-reactive bloom over a gradient", "make the beat switch sources", "warm it up and add scanlines". I edit the live graph, and every step is undoable.';

const SUGGESTIONS = [
  'Add a gradient → bloom → display',
  'Make the visual beat-reactive',
  'Warm up the colors',
  'Add scanlines and vignette',
  'Explain this graph',
];

function modelPill(settings: LlmSettings): { text: string; tone: 'ready' | 'pending' | 'unconfigured' } {
  const resolved = resolveLlm(settings);
  if (!resolved.baseUrl || !resolved.model) return { text: 'configure model', tone: 'unconfigured' };
  const short = resolved.model.split('/').pop() ?? resolved.model;
  return { text: short, tone: resolved.apiKey ? 'ready' : 'pending' };
}

export function AgentPanel({ context, onClose, onGraphReplaced }: AgentPanelProps) {
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [lines, setLines] = useState<Line[]>([{ kind: 'assistant', text: GREETING }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<LlmSettings>(() => loadLlmSettings());
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pill = useMemo(() => modelPill(settings), [settings]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [lines]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setInput('');
      setLines((current) => [...current, { kind: 'user', text: message }]);
      setBusy(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const turnHistory: ChatMessage[] = [...history, { role: 'user', content: message }];
      let replacedGraph = false;

      const handleEvent = (event: AgentEvent) => {
        switch (event.type) {
          case 'delta':
            setLines((current) => {
              const last = current[current.length - 1];
              if (last && last.kind === 'assistant') {
                return [...current.slice(0, -1), { kind: 'assistant' as const, text: last.text + event.text }];
              }
              return [...current, { kind: 'assistant' as const, text: event.text }];
            });
            break;
          case 'tool_call': {
            const args = event.args.length > 220 ? `${event.args.slice(0, 220)}…` : event.args;
            const label = args === '{}' || args === '' ? event.name : `${event.name} ${args}`;
            setLines((current) => [...current, { kind: 'tool', text: label }]);
            break;
          }
          case 'tool_result':
            if (event.ok && (event.name === 'ReplaceGraph' || event.name === 'LoadPreset')) replacedGraph = true;
            setLines((current) => [...current, { kind: event.ok ? 'tool' : 'error', text: event.summary }]);
            break;
          case 'done':
            setHistory(event.history);
            break;
          case 'error':
            setLines((current) => [...current, { kind: 'error', text: event.error }]);
            break;
          default:
            break;
        }
      };

      try {
        await runAgentLoop(context, resolveLlm(settings), turnHistory, handleEvent, controller.signal);
        if (replacedGraph) onGraphReplaced();
      } finally {
        setBusy(false);
        abortRef.current = null;
        window.setTimeout(() => inputRef.current?.focus(), 0);
      }
    },
    [busy, context, history, onGraphReplaced, settings],
  );

  const clear = () => {
    setHistory([]);
    setLines([{ kind: 'assistant', text: GREETING }]);
  };

  return (
    <section className="agent-panel" aria-label="Agent">
      <header className="agent-header">
        <span className="agent-mark" aria-hidden="true">
          <Sparkles size={14} />
        </span>
        <h3 className="agent-heading">Agent</h3>
        <button
          type="button"
          className={`agent-pill agent-pill-${pill.tone}`}
          title={`${toolDefinitions.length} graph tools · click to configure`}
          onClick={() => setSettingsOpen((open) => !open)}
        >
          {pill.text}
        </button>
        <span className="agent-header-actions">
          <button type="button" className="icon-button" onClick={clear} title="Clear conversation" disabled={busy}>
            <RotateCcw size={14} />
            <span className="sr-only">Clear conversation</span>
          </button>
          <button
            type="button"
            className={`icon-button ${settingsOpen ? 'active' : ''}`}
            onClick={() => setSettingsOpen((open) => !open)}
            title="Model settings"
            aria-pressed={settingsOpen}
          >
            <Settings2 size={14} />
            <span className="sr-only">Model settings</span>
          </button>
          <button type="button" className="icon-button" onClick={onClose} title="Hide agent" aria-label="Hide agent">
            <X size={14} />
          </button>
        </span>
      </header>

      {settingsOpen ? (
        <AgentSettings
          value={settings}
          onSave={(next) => {
            setSettings(next);
            saveLlmSettings(next);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      ) : (
        <>
          <div className="agent-log">
            {lines.map((line, index) => (
              <div
                key={index}
                className={`agent-line agent-line-${line.kind}`}
                title={line.kind === 'tool' ? line.text : undefined}
              >
                {line.text}
              </div>
            ))}
            {busy ? <div className="agent-line agent-line-thinking">thinking…</div> : null}
            <div ref={bottomRef} />
          </div>

          <div className="agent-suggestions">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="agent-chip"
                disabled={busy}
                onClick={() => void send(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form
            className="agent-form"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <label className="sr-only" htmlFor="agent-prompt">
              Ask the agent to change the graph
            </label>
            <input
              id="agent-prompt"
              ref={inputRef}
              className="agent-input"
              placeholder="Ask or instruct the agent…"
              value={input}
              autoComplete="off"
              onChange={(event) => setInput(event.target.value)}
            />
            {busy ? (
              <button type="button" className="icon-button agent-send" onClick={() => abortRef.current?.abort()} title="Stop">
                <CircleStop size={15} />
                <span className="sr-only">Stop</span>
              </button>
            ) : (
              <button type="submit" className="icon-button agent-send" disabled={!input.trim()} title="Send">
                <Send size={15} />
                <span className="sr-only">Send</span>
              </button>
            )}
          </form>
        </>
      )}
    </section>
  );
}

interface AgentSettingsProps {
  value: LlmSettings;
  onSave: (settings: LlmSettings) => void;
  onClose: () => void;
}

function AgentSettings({ value, onSave, onClose }: AgentSettingsProps) {
  const [draft, setDraft] = useState<LlmSettings>(value);
  const [models, setModels] = useState<readonly string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const patch = (key: keyof LlmSettings) => (event: ChangeEvent<HTMLInputElement>) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }));
  };

  const save = () => {
    onSave({
      baseUrl: draft.baseUrl.trim().replace(/\/+$/, ''),
      apiKey: draft.apiKey,
      model: draft.model.trim(),
    });
    onClose();
  };

  const loadModels = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const resolved = resolveLlm({ ...draft, baseUrl: draft.baseUrl.trim().replace(/\/+$/, '') });
      const list = await listModels(resolved);
      setModels(list);
      setStatus(list.length > 0 ? `${list.length} models available.` : 'The endpoint returned no models.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reach the endpoint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="agent-settings">
      <p className="agent-settings-note">
        The agent calls a chat-completions endpoint with tool calling. Your key stays in this browser and goes only to the URL
        below.
      </p>
      <label>
        Base URL
        <input
          value={draft.baseUrl}
          placeholder="https://example.org/litellm/v1"
          onChange={patch('baseUrl')}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <label>
        API key
        <input value={draft.apiKey} type="password" placeholder="optional" onChange={patch('apiKey')} autoComplete="off" />
      </label>
      <label>
        Model
        <input
          value={draft.model}
          placeholder="e.g. gpt-4o-mini"
          onChange={patch('model')}
          list="agent-model-list"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      {models.length > 0 ? (
        <datalist id="agent-model-list">
          {models.map((model) => (
            <option key={model} value={model} />
          ))}
        </datalist>
      ) : null}
      <div className="agent-settings-actions">
        <button type="button" className="secondary-button" onClick={() => void loadModels()} disabled={loading}>
          {loading ? 'Loading…' : 'Fetch models'}
        </button>
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary-button" onClick={save}>
          <Bot size={13} /> Save
        </button>
      </div>
      {status ? <p className="agent-settings-status">{status}</p> : null}
    </div>
  );
}
