/**
 * Per-browser LLM connection settings for the agent panel. Empty fields fall
 * back to build-time defaults (VITE_LLM_*), so a local `npm run dev` works
 * without any setup while a shared deployment can point at LiteLLM.
 *
 * The API key stays in this browser only — it is sent directly to the
 * endpoint the user configured, never to a VideoBrain service.
 */
export interface LlmSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

const STORAGE_KEY = 'videobrain.agent.llm.v1';

interface BuildDefaults {
  baseUrl: string;
  model: string;
}

function envText(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Defaults baked into the bundle at build time. Never contains a key. */
export function buildDefaults(): BuildDefaults {
  return {
    baseUrl: envText(import.meta.env.VITE_LLM_BASE_URL),
    model: envText(import.meta.env.VITE_LLM_MODEL),
  };
}

export const EMPTY_SETTINGS: LlmSettings = { baseUrl: '', apiKey: '', model: '' };

export function loadLlmSettings(): LlmSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Record<keyof LlmSettings, unknown>>;
    const text = (value: unknown): string => (typeof value === 'string' ? value : '');
    return {
      baseUrl: text(parsed.baseUrl).trim(),
      // Keys are stored untrimmed: providers accept no surrounding whitespace
      // anyway, and trimming would silently corrupt pasted secrets.
      apiKey: text(parsed.apiKey),
      model: text(parsed.model).trim(),
    };
  } catch {
    return { ...EMPTY_SETTINGS };
  }
}

export function saveLlmSettings(settings: LlmSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private-mode/quota failures only mean the settings stay in memory.
  }
}

/** Effective connection: stored values first, then build-time defaults. */
export function resolveLlm(settings: LlmSettings): Required<LlmSettings> {
  const defaults = buildDefaults();
  return {
    baseUrl: (settings.baseUrl || defaults.baseUrl).replace(/\/+$/, ''),
    apiKey: settings.apiKey,
    model: settings.model || defaults.model,
  };
}
