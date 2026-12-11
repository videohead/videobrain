import { createAutosave, type PersistenceState } from '@brain/control/store/autosave';
import { createHistory } from '@brain/control/store/history';
import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  DEFAULT_GRAPH,
  MAX_GRAPH_NODES,
  cloneGraphDocument,
  compileGraph,
  createGraphNode,
  normalizeNodeParams,
  parseGraphDocument,
  serializeGraphDocument,
  validateConnection,
  type ConnectionValidation,
  type GraphDocument,
  type GraphEndpoint,
  type GraphParamValue,
  type GraphParams,
  type GraphPosition,
  type NodeKind,
} from '../graph';
import {
  PROJECT_STORAGE_KEY,
  getBrowserProjectStorage,
  loadStoredProject,
  saveStoredProject,
  type ProjectStorage,
} from './persistence';
import {
  parseOutputLayouts,
} from '../engine/surfaceLayout';
import type { OutputLayout } from './contracts';

const DEFAULT_HISTORY_LIMIT = 100;
const DEFAULT_AUTOSAVE_DELAY_MS = 250;

let generatedEdgeId = 0;

export type ProjectImportResult =
  | { ok: true }
  | { ok: false; error: string };

export type { PersistenceState } from '@brain/control/store/autosave';

export interface ProjectStoreState {
  document: GraphDocument;
  selectedNodeId: string | null;
  playing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  persistenceState: PersistenceState;
  outputLayouts: readonly OutputLayout[];
  /** The reason the last command failed. Commands never throw: they return a result and record the failure here. */
  error: string | null;
  clearError: () => void;
  setOutputLayouts: (layouts: readonly OutputLayout[]) => void;
  addNode: (
    kind: NodeKind,
    position: GraphPosition,
    params?: GraphParams,
  ) => string | null;
  deleteNode: (nodeId: string) => void;
  moveNode: (nodeId: string, position: GraphPosition) => void;
  setNodeParam: (
    nodeId: string,
    paramId: string,
    value: GraphParamValue,
  ) => boolean;
  connect: (
    source: GraphEndpoint,
    target: GraphEndpoint,
  ) => ConnectionValidation;
  disconnect: (edgeId: string) => void;
  selectNode: (nodeId: string | null) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  beginGesture: () => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  resetProject: () => void;
  importProject: (value: unknown) => ProjectImportResult;
  exportProject: () => string;
}

export interface CreateProjectStoreOptions {
  initialDocument?: GraphDocument;
  storage?: ProjectStorage | null;
  storageKey?: string;
  autosaveDelayMs?: number;
  historyLimit?: number;
}

export interface ProjectStoreApi extends StoreApi<ProjectStoreState> {
  flushPersistence: () => boolean;
  dispose: () => void;
}

function isFinitePosition(position: GraphPosition): boolean {
  return Number.isFinite(position.x) && Number.isFinite(position.y);
}

function isValidParamValue(value: GraphParamValue): boolean {
  return typeof value !== 'number' || Number.isFinite(value);
}

function nextEdgeId(document: GraphDocument): string {
  let candidate: string;
  do {
    generatedEdgeId += 1;
    const randomId = globalThis.crypto?.randomUUID?.();
    candidate = randomId
      ? `edge-${randomId}`
      : `edge-${Date.now().toString(36)}-${generatedEdgeId.toString(36)}`;
  } while (document.edges.some((edge) => edge.id === candidate));
  return candidate;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The project could not be updated.';
}

export function createProjectStore(
  options: CreateProjectStoreOptions = {},
): ProjectStoreApi {
  const storage =
    options.storage === undefined
      ? getBrowserProjectStorage()
      : options.storage;
  const storageKey = options.storageKey ?? PROJECT_STORAGE_KEY;
  const historyLimit = Math.max(
    1,
    Math.floor(options.historyLimit ?? DEFAULT_HISTORY_LIMIT),
  );
  const autosaveDelayMs = Math.max(
    0,
    options.autosaveDelayMs ?? DEFAULT_AUTOSAVE_DELAY_MS,
  );
  const initialDocument = options.initialDocument
    ? compileGraph(parseGraphDocument(options.initialDocument)).document
    : loadStoredProject(storage, storageKey);

  // Shared engines from @brain/control: undo/redo with gesture grouping, and debounced autosave.
  const history = createHistory<GraphDocument>({ limit: historyLimit, clone: cloneGraphDocument });
  const autosave = createAutosave({
    save: () => saveStoredProject(storage, baseStore.getState().document, storageKey),
    delayMs: autosaveDelayMs,
    onState: (persistenceState) => baseStore.setState({ persistenceState }),
  });

  const baseStore = createStore<ProjectStoreState>()((set, get) => {
    const commitDocument = (
      document: GraphDocument,
      selectedNodeId: string | null = get().selectedNodeId,
    ): void => {
      if (!history.commit(get().document, document)) {
        // Nothing changed: no undo step, but a different selection still applies.
        if (selectedNodeId !== get().selectedNodeId) set({ selectedNodeId });
        return;
      }
      set({
        document,
        selectedNodeId,
        canUndo: history.counts().canUndo,
        canRedo: false,
      });
    };

    return {
      document: cloneGraphDocument(initialDocument),
      selectedNodeId: null,
      playing: true,
      canUndo: false,
      canRedo: false,
      persistenceState: storage ? 'saved' : 'failed',
      outputLayouts: [],
      error: null,
      clearError: () => {
        set({ error: null });
      },

      addNode: (kind, position, params = {}) => {
        try {
          if (!isFinitePosition(position)) {
            throw new TypeError('Node position must contain finite coordinates.');
          }
          if (!Object.values(params).every(isValidParamValue)) {
            throw new TypeError('Numeric parameters must be finite.');
          }
          const state = get();
          if (state.document.nodes.length >= MAX_GRAPH_NODES) {
            throw new RangeError(
              `Graph has reached the ${MAX_GRAPH_NODES}-node limit.`,
            );
          }
          let node = createGraphNode(kind, position, params);
          while (state.document.nodes.some(({ id }) => id === node.id)) {
            node = createGraphNode(kind, position, params);
          }
          commitDocument({
            ...state.document,
            nodes: [...state.document.nodes, node],
          });
          return node.id;
        } catch (error) {
          set({ error: errorMessage(error) });
          return null;
        }
      },

      deleteNode: (nodeId) => {
        const state = get();
        if (!state.document.nodes.some((node) => node.id === nodeId)) {
          return;
        }
        commitDocument(
          {
            ...state.document,
            nodes: state.document.nodes.filter((node) => node.id !== nodeId),
            edges: state.document.edges.filter(
              (edge) =>
                edge.source.nodeId !== nodeId && edge.target.nodeId !== nodeId,
            ),
          },
          state.selectedNodeId === nodeId ? null : state.selectedNodeId,
        );
      },

      moveNode: (nodeId, position) => {
        try {
          if (!isFinitePosition(position)) {
            throw new TypeError('Node position must contain finite coordinates.');
          }
          const state = get();
          const node = state.document.nodes.find((candidate) => candidate.id === nodeId);
          if (
            !node ||
            (node.position.x === position.x && node.position.y === position.y)
          ) {
            return;
          }
          commitDocument(
            {
              ...state.document,
              nodes: state.document.nodes.map((candidate) =>
                candidate.id === nodeId
                  ? { ...candidate, position: { ...position } }
                  : candidate,
              ),
            },
          );
        } catch (error) {
          set({ error: errorMessage(error) });
        }
      },

      setNodeParam: (nodeId, paramId, value) => {
        try {
          if (!isValidParamValue(value)) {
            throw new TypeError('Numeric parameters must be finite.');
          }
          const state = get();
          const node = state.document.nodes.find((candidate) => candidate.id === nodeId);
          if (!node || Object.is(node.params[paramId], value)) {
            return true;
          }
          const params = normalizeNodeParams(
            node.kind,
            { ...node.params, [paramId]: value },
            `node "${nodeId}" parameters`,
          );
          commitDocument(
            {
              ...state.document,
              nodes: state.document.nodes.map((candidate) =>
                candidate.id === nodeId
                    ? {
                      ...candidate,
                      params,
                    }
                  : candidate,
              ),
            },
          );
          return true;
        } catch (error) {
          set({ error: errorMessage(error) });
          return false;
        }
      },

      connect: (source, target) => {
        const state = get();
        const validation = validateConnection(state.document, source, target);
        if (!validation.valid) {
          set({ error: validation.message ?? 'That connection is not valid.' });
          return validation;
        }
        commitDocument({
          ...state.document,
          edges: [
            ...state.document.edges,
            {
              id: nextEdgeId(state.document),
              source: { ...source },
              target: { ...target },
            },
          ],
        });
        return validation;
      },

      disconnect: (edgeId) => {
        const state = get();
        if (!state.document.edges.some((edge) => edge.id === edgeId)) {
          return;
        }
        commitDocument({
          ...state.document,
          edges: state.document.edges.filter((edge) => edge.id !== edgeId),
        });
      },

      selectNode: (nodeId) => {
        const document = get().document;
        const selection =
          nodeId === null || document.nodes.some((node) => node.id === nodeId)
            ? nodeId
            : null;
        set({ selectedNodeId: selection });
      },

      setPlaying: (playing) => {
        set({ playing });
      },

      togglePlaying: () => {
        set((state) => ({ playing: !state.playing }));
      },

      beginGesture: () => {
        history.beginGesture(get().document);
      },

      endGesture: () => {
        history.endGesture();
      },

      undo: () => {
        const state = get();
        const previous = history.undo(state.document);
        if (!previous) {
          return;
        }
        const selectedNodeId =
          state.selectedNodeId &&
          previous.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null;
        set({
          document: cloneGraphDocument(previous),
          selectedNodeId,
          canUndo: history.counts().canUndo,
          canRedo: true,
        });
      },

      redo: () => {
        const state = get();
        const next = history.redo(state.document);
        if (!next) {
          return;
        }
        const selectedNodeId =
          state.selectedNodeId &&
          next.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null;
        set({
          document: cloneGraphDocument(next),
          selectedNodeId,
          canUndo: true,
          canRedo: history.counts().canRedo,
        });
      },

      resetProject: () => {
        commitDocument(cloneGraphDocument(DEFAULT_GRAPH), null);
        set({ outputLayouts: [] });
      },

      importProject: (value) => {
        try {
          const parsed = parseGraphDocument(value);
          const document = compileGraph(parsed).document;
          const layouts = parsed.outputLayouts
            ? parseOutputLayouts(JSON.stringify(parsed.outputLayouts))
            : [];
          commitDocument(document, null);
          set({ outputLayouts: layouts });
          return { ok: true };
        } catch (error) {
          const message = errorMessage(error);
          set({ error: message });
          return { ok: false, error: message };
        }
      },

      exportProject: () => {
        const state = get();
        const graphJson = serializeGraphDocument(state.document);
        const graphObj = JSON.parse(graphJson) as Record<string, unknown>;
        const withLayouts = {
          ...graphObj,
          outputLayouts: state.outputLayouts,
        };
        return JSON.stringify(withLayouts);
      },

      setOutputLayouts: (layouts: readonly OutputLayout[]) => {
        set({ outputLayouts: layouts });
      },
    };
  });

  const unsubscribe = baseStore.subscribe((state, previousState) => {
    if (state.document === previousState.document) {
      return;
    }
    if (!storage) {
      baseStore.setState({ persistenceState: 'failed' });
      return;
    }
    baseStore.setState({ persistenceState: 'pending' });
    autosave.schedule();
  });

  return Object.assign(baseStore, {
    flushPersistence: () => autosave.flush(),
    dispose: () => {
      unsubscribe();
      autosave.dispose();
    },
  });
}
