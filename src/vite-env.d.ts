/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONTROL_BRIDGE_URL?: string;
  /** Build-time defaults for the agent sidebar; the key itself is never built in. */
  readonly VITE_LLM_BASE_URL?: string;
  readonly VITE_LLM_MODEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
