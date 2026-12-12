/**
 * Agent Layer: tool definitions (OpenAI function-calling schema) and executors.
 *
 * Every tool reads or mutates the live project store, which is the single
 * owner of the Signal Graph. Reads go through the same catalog/inspector the
 * MCP server and renderer use, so the agent cannot drift from the real model.
 */
import { normalizeParamValue } from '@brain/control/graph/params';
import {
  GRAPH_PRESETS,
  NODE_EXAMPLES,
  createGraphPreset,
  getOperatorCatalog,
  inspectGraph,
  type GraphDocument,
  type GraphEdge,
  type GraphEndpoint,
  type GraphNode,
  type GraphParamValue,
  type NodeKind,
  type OperatorParamDefinition,
} from '../graph';
import { getOperatorDefinition } from '../graph/operators';
import type { AgentContext, ToolDefinition, ToolResult } from './types';

const catalog = getOperatorCatalog();

function operatorEntry(kind: NodeKind) {
  const entry = catalog.operators.find((operator) => operator.kind === kind);
  if (!entry) throw new Error(`Node kind "${kind}" is not in the operator catalog.`);
  return entry;
}

function isNodeKind(value: unknown): value is NodeKind {
  return typeof value === 'string' && catalog.operators.some((operator) => operator.kind === value);
}

function requireString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Argument "${key}" must be a non-empty string.`);
  }
  return value.trim();
}

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function requireArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${path} must be an array.`);
  return value;
}

function finiteNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${path} must be a finite number.`);
  }
  return value;
}

/** Read a string argument without ever stringifying an object into a message. */
function optionalString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Parse tool arguments, which arrive as JSON text from the model. */
function parseArgs(raw: string | Record<string, unknown>): Record<string, unknown> {
  const parsed: unknown = typeof raw === 'string' ? (raw.trim() ? JSON.parse(raw) : {}) : raw;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('Tool arguments must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

function parseEndpoint(value: unknown, path: string): GraphEndpoint {
  const record = requireRecord(value, path);
  if (typeof record.nodeId !== 'string' || record.nodeId.trim() === '') {
    throw new Error(`${path}.nodeId must be a non-empty string.`);
  }
  if (typeof record.portId !== 'string' || record.portId.trim() === '') {
    throw new Error(`${path}.portId must be a non-empty string.`);
  }
  return { nodeId: record.nodeId.trim(), portId: record.portId.trim() };
}

function findNode(ctx: AgentContext, nodeId: string): GraphNode {
  const node = ctx.store.getState().document.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) throw new Error(`No node with id "${nodeId}". Use GetGraph to list current node ids.`);
  return node;
}

/** Place a new node to the right of the current graph unless asked otherwise. */
function autoPosition(ctx: AgentContext): { x: number; y: number } {
  const { nodes } = ctx.store.getState().document;
  if (nodes.length === 0) return { x: 0, y: 0 };
  const maxX = Math.max(...nodes.map((node) => node.position.x));
  const minY = Math.min(...nodes.map((node) => node.position.y));
  return { x: maxX + 320, y: minY + (nodes.length % 6) * 110 };
}

function validatePosition(value: unknown, path: string): { x: number; y: number } {
  const record = requireRecord(value, path);
  return {
    x: finiteNumber(record.x, `${path}.x`),
    y: finiteNumber(record.y, `${path}.y`),
  };
}

/**
 * Validate one param value against its operator definition and return it,
 * throwing a model-fixable message (range, allowed options, type).
 */
function coerceParamValue(kind: NodeKind, paramId: string, value: unknown): GraphParamValue {
  const definition = getOperatorDefinition(kind).params[paramId];
  if (!definition) {
    const known = Object.keys(getOperatorDefinition(kind).params).join(', ');
    throw new Error(`Node "${kind}" has no parameter "${paramId}". Its parameters are: ${known || '(none)'}.`);
  }
  // normalizeParamValue throws model-fixable messages: range, options, type.
  return normalizeParamValue(definition, value, `${kind}.${paramId}`);
}

function edgeKey(edge: { source: GraphEndpoint; target: GraphEndpoint }): string {
  return `${edge.source.nodeId}.${edge.source.portId}->${edge.target.nodeId}.${edge.target.portId}`;
}

/**
 * Import a whole document through the store (real compiler validation, one
 * undo step). importProject resets output layouts, so the current ones are
 * restored afterwards to keep the patch's projected outputs intact.
 */
function applyDocument(ctx: AgentContext, document: GraphDocument): { ok: true } | { ok: false; error: string } {
  const layouts = ctx.store.getState().outputLayouts;
  const result = ctx.store.getState().importProject(document);
  if (!result.ok) return { ok: false, error: result.error };
  if (layouts.length > 0) ctx.store.getState().setOutputLayouts(layouts);
  return { ok: true };
}

function examplePresets(kind: NodeKind): readonly string[] {
  return Object.prototype.hasOwnProperty.call(NODE_EXAMPLES, kind)
    ? NODE_EXAMPLES[kind as keyof typeof NODE_EXAMPLES]
    : [];
}

// ──────────────────────────────────────────────────────────────
// Tool schemas
// ──────────────────────────────────────────────────────────────

const endpointSchema = {
  type: 'object',
  properties: {
    nodeId: { type: 'string', description: 'Node id exactly as reported by GetGraph.' },
    portId: { type: 'string', description: 'Port id from the operator description.' },
  },
  required: ['nodeId', 'portId'],
  additionalProperties: false,
};

export const toolDefinitions: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'GetGraph',
      description:
        'Return the current Signal Graph: every node (id, kind, position, params) and every edge (id, source, target), plus editor state (selectedNodeId, playing). Call this before modifying anything and after any change you are unsure about.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'SearchOperators',
      description:
        'Search the operator catalog for node kinds that match a query (e.g. "blur", "beat", "audio reactive", "gradient"). Returns kind, title, summary, domain, category and port signatures. Use DescribeOperator for full parameters before adding a node.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keywords describing the effect or role.' },
          limit: { type: 'integer', description: 'Max results, 1-25. Default 8.' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'DescribeOperator',
      description:
        'Full description of one node kind: input/output ports (id, label, type) and every parameter with its type, default, range or options. Call this before AddNode or SetNodeParam on kinds you have not used in this conversation.',
      parameters: {
        type: 'object',
        properties: { kind: { type: 'string', description: 'Node kind id, e.g. "gradient", "bloom", "beatClock".' } },
        required: ['kind'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'AddNode',
      description:
        'Add one node to the graph. Positions are canvas coordinates; omit position to place it to the right of the current graph. Params are optional partial values; omitted params take their defaults. Space related nodes sensibly (roughly 320px apart left-to-right along the signal flow).',
      parameters: {
        type: 'object',
        properties: {
          kind: { type: 'string', description: 'A kind from the operator catalog.' },
          position: {
            type: 'object',
            properties: { x: { type: 'number' }, y: { type: 'number' } },
            required: ['x', 'y'],
            additionalProperties: false,
          },
          params: { type: 'object', additionalProperties: true, description: 'Partial parameter values.' },
        },
        required: ['kind'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'RemoveNode',
      description: 'Delete a node and every edge touching it.',
      parameters: {
        type: 'object',
        properties: { nodeId: { type: 'string' } },
        required: ['nodeId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'SetNodeParam',
      description:
        'Set one parameter on one node. Values are validated against the operator definition (range, options, type); fix rejected values from the error message. Use UpdateGraph to change several params of a node at once.',
      parameters: {
        type: 'object',
        properties: {
          nodeId: { type: 'string' },
          paramId: { type: 'string' },
          value: {
            description: 'Number, boolean, or option string depending on the parameter.',
            oneOf: [{ type: 'number' }, { type: 'boolean' }, { type: 'string' }],
          },
        },
        required: ['nodeId', 'paramId', 'value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'Connect',
      description:
        'Connect a source output port to a target input port. Ports are typed and must match (frame.rgba to frame.rgba, control.f32 to control.f32, etc); the compiler rejects cycles and occupied required inputs. Disconnect first if the target input is taken.',
      parameters: {
        type: 'object',
        properties: { source: endpointSchema, target: endpointSchema },
        required: ['source', 'target'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'Disconnect',
      description: 'Remove one edge by its id (from GetGraph).',
      parameters: {
        type: 'object',
        properties: { edgeId: { type: 'string' } },
        required: ['edgeId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'UpdateGraph',
      description:
        'Apply an incremental patch: `nodes` are upserts (an existing id merges its params, a new id is added; existing nodes are never removed by this tool), `edges` are additions (duplicate source/target pairs are skipped). Use RemoveNode/Disconnect for removals. The whole patch is validated by the real compiler before anything changes, so an invalid patch applies nothing and reports the errors.',
      parameters: {
        type: 'object',
        properties: {
          nodes: {
            type: 'array',
            description: 'Nodes to add or merge.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Existing id to modify, or omit for a new node.' },
                kind: { type: 'string' },
                position: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                  additionalProperties: false,
                },
                params: { type: 'object', additionalProperties: true },
              },
              required: ['kind'],
            },
          },
          edges: {
            type: 'array',
            description: 'Connections to add.',
            items: {
              type: 'object',
              properties: { source: endpointSchema, target: endpointSchema },
              required: ['source', 'target'],
              additionalProperties: false,
            },
          },
          summary: { type: 'string', description: 'One line describing the change.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ReplaceGraph',
      description:
        'Replace the entire graph with the given nodes and edges (output layouts are kept). This discards the current patch in one undoable step. Prefer UpdateGraph; use this only when the user asked to rebuild or clear the graph. Node ids may be omitted (generated); params may be partial (defaults fill in). Validated by the real compiler before it applies.',
      parameters: {
        type: 'object',
        properties: {
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                kind: { type: 'string' },
                position: {
                  type: 'object',
                  properties: { x: { type: 'number' }, y: { type: 'number' } },
                  required: ['x', 'y'],
                  additionalProperties: false,
                },
                params: { type: 'object', additionalProperties: true },
              },
              required: ['kind'],
            },
          },
          edges: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                source: endpointSchema,
                target: endpointSchema,
              },
              required: ['source', 'target'],
              additionalProperties: false,
            },
          },
          summary: { type: 'string' },
        },
        required: ['nodes', 'edges'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'InspectGraph',
      description:
        'Compile and inspect the current graph without changing it: node/edge counts, typed-port or cycle errors with the offending ids, which nodes are inactive (not feeding any display), and GPU resource usage. Call this after building something to confirm it is healthy.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'SetTransport',
      description: 'Play or pause the render/animation clock.',
      parameters: {
        type: 'object',
        properties: { playing: { type: 'boolean' } },
        required: ['playing'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'SelectNode',
      description: 'Select a node in the editor (opens it in the inspector and centers the view on it).',
      parameters: {
        type: 'object',
        properties: { nodeId: { type: 'string' } },
        required: ['nodeId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'Undo',
      description: 'Undo the last change. Every tool call is one undo step.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'Redo',
      description: 'Redo the last undone change.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ListPresets',
      description:
        'List the built-in starter patches (id, title, description) such as Blank Canvas, Shader Lab, Beat Color. A good starting point when the user wants something a preset already demonstrates.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'LoadPreset',
      description:
        'Replace the current graph with a built-in starter patch by id (see ListPresets). This clears output layouts, like loading a patch from the UI. Undoable.',
      parameters: {
        type: 'object',
        properties: { presetId: { type: 'string', description: 'One of the ListPresets ids.' } },
        required: ['presetId'],
      },
    },
  },
];

const WRITE_TOOLS = new Set([
  'AddNode',
  'RemoveNode',
  'SetNodeParam',
  'Connect',
  'Disconnect',
  'UpdateGraph',
  'ReplaceGraph',
  'SetTransport',
  'Undo',
  'Redo',
  'LoadPreset',
]);

export function isWriteTool(name: string): boolean {
  return WRITE_TOOLS.has(name);
}

// ──────────────────────────────────────────────────────────────
// Executors
// ──────────────────────────────────────────────────────────────

function searchOperators(args: Record<string, unknown>): ToolResult {
  const query = optionalString(args.query).toLowerCase();
  const limit = Math.min(25, Math.max(1, typeof args.limit === 'number' ? Math.floor(args.limit) : 8));
  const terms = query.split(/[^a-z0-9]+/).filter((term) => term.length > 1);
  const scored = catalog.operators.map((operator) => {
    let score = 0;
    for (const term of terms) {
      if (operator.kind.includes(term)) score += 6;
      if (operator.title.toLowerCase().includes(term)) score += 4;
      if (operator.category.includes(term)) score += 2;
      if (operator.domain.includes(term)) score += 2;
      if (operator.summary.toLowerCase().includes(term)) score += 1;
    }
    return { operator, score };
  });
  const matches = scored
    .filter((entry) => terms.length === 0 || entry.score > 0)
    .sort((a, b) => b.score - a.score || a.operator.kind.localeCompare(b.operator.kind))
    .slice(0, limit)
    .map(({ operator }) => ({
      kind: operator.kind,
      title: operator.title,
      summary: operator.summary,
      domain: operator.domain,
      category: operator.category,
      inputs: operator.inputs.map((port) => `${port.id}:${port.type}`),
      outputs: operator.outputs.map((port) => `${port.id}:${port.type}`),
    }));
  return { ok: true, result: { query: args.query ?? '', matches } };
}

function summarizeParam(param: OperatorParamDefinition): Record<string, unknown> {
  switch (param.type) {
    case 'select':
      return {
        type: param.type,
        label: param.label,
        default: param.defaultValue,
        options: param.options.map((option) => option.value),
      };
    case 'number':
      return {
        type: param.type,
        label: param.label,
        default: param.defaultValue,
        min: param.min,
        max: param.max,
        step: param.step,
        ...(param.integer ? { integer: true } : {}),
      };
    default:
      return { type: param.type, label: param.label, default: param.defaultValue };
  }
}

function describeOperator(args: Record<string, unknown>): ToolResult {
  const kind = optionalString(args.kind);
  if (!isNodeKind(kind)) {
    return { ok: false, error: `Unknown node kind "${kind}". SearchOperators to find the right kind.` };
  }
  const entry = operatorEntry(kind);
  return {
    ok: true,
    result: {
      kind: entry.kind,
      title: entry.title,
      summary: entry.summary,
      domain: entry.domain,
      category: entry.category,
      inputs: entry.inputs.map((port) => ({ id: port.id, label: port.label, type: port.type, optional: port.optional === true })),
      outputs: entry.outputs.map((port) => ({ id: port.id, label: port.label, type: port.type })),
      params: Object.fromEntries(Object.entries(entry.params).map(([id, param]) => [id, summarizeParam(param)])),
      examplePresets: examplePresets(kind),
    },
  };
}

function addNode(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const kind = optionalString(args.kind);
  if (!isNodeKind(kind)) {
    return { ok: false, error: `Unknown node kind "${kind}". SearchOperators to find the right kind.` };
  }
  const position = args.position === undefined ? autoPosition(ctx) : validatePosition(args.position, 'position');
  const params = args.params === undefined ? {} : requireRecord(args.params, 'params');
  const normalized: Record<string, GraphParamValue> = {};
  for (const [paramId, value] of Object.entries(params)) {
    normalized[paramId] = coerceParamValue(kind, paramId, value);
  }
  const nodeId = ctx.store.getState().addNode(kind, position, normalized);
  if (nodeId === null) {
    return { ok: false, error: ctx.store.getState().error ?? 'The node could not be added.' };
  }
  return { ok: true, result: { message: `Added ${kind}.`, nodeId } };
}

function removeNode(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const nodeId = requireString(args, 'nodeId');
  const node = findNode(ctx, nodeId);
  const removedEdges = ctx.store.getState().document.edges.filter(
    (edge) => edge.source.nodeId === nodeId || edge.target.nodeId === nodeId,
  ).length;
  ctx.store.getState().deleteNode(nodeId);
  return { ok: true, result: { message: `Removed ${node.kind} (${removedEdges} links).` } };
}

function setNodeParam(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const nodeId = requireString(args, 'nodeId');
  const paramId = requireString(args, 'paramId');
  const node = findNode(ctx, nodeId);
  const value = coerceParamValue(node.kind, paramId, args.value);
  if (!ctx.store.getState().setNodeParam(nodeId, paramId, value)) {
    return { ok: false, error: ctx.store.getState().error ?? `Parameter "${paramId}" could not be set.` };
  }
  return { ok: true, result: { message: `${node.kind}.${paramId} = ${JSON.stringify(value)}` } };
}

function connect(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const source = parseEndpoint(args.source, 'source');
  const target = parseEndpoint(args.target, 'target');
  for (const endpoint of [source, target]) findNode(ctx, endpoint.nodeId);
  const before = new Set(ctx.store.getState().document.edges.map((edge) => edge.id));
  const validation = ctx.store.getState().connect(source, target);
  if (!validation.valid) {
    return { ok: false, error: validation.message ?? 'That connection is not valid.' };
  }
  const added = ctx.store.getState().document.edges.find((edge) => !before.has(edge.id));
  return {
    ok: true,
    result: {
      message: `Connected ${source.nodeId}.${source.portId} -> ${target.nodeId}.${target.portId}`,
      edgeId: added?.id ?? null,
    },
  };
}

function disconnect(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const edgeId = requireString(args, 'edgeId');
  const edge = ctx.store.getState().document.edges.find((candidate) => candidate.id === edgeId);
  if (!edge) return { ok: false, error: `No edge with id "${edgeId}".` };
  ctx.store.getState().disconnect(edgeId);
  return { ok: true, result: { message: `Disconnected ${edge.source.nodeId}.${edge.source.portId} -> ${edge.target.nodeId}.${edge.target.portId}.` } };
}

function normalizeNodeEntry(value: unknown, index: number, existing: GraphNode | undefined): GraphNode {
  const path = `nodes[${index}]`;
  const record = requireRecord(value, path);
  const kind = optionalString(record.kind);
  if (!isNodeKind(kind)) {
    throw new Error(`${path}.kind "${kind}" is unknown. Use SearchOperators/DescribeOperator for valid kinds.`);
  }
  if (record.id !== undefined && typeof record.id !== 'string') throw new Error(`${path}.id must be a string when given.`);
  const providedParams = record.params === undefined ? {} : requireRecord(record.params, `${path}.params`);
  const params: Record<string, GraphParamValue> = {};
  for (const [paramId, paramValue] of Object.entries(providedParams)) {
    params[paramId] = coerceParamValue(kind, paramId, paramValue);
  }
  const position =
    record.position !== undefined
      ? validatePosition(record.position, `${path}.position`)
      : existing
        ? { ...existing.position }
        : null;
  if (position === null) throw new Error(`${path}.position is required for new nodes.`);
  return {
    id: record.id ?? existing?.id ?? '',
    kind,
    position,
    params: existing ? { ...existing.params, ...params } : params,
  };
}

function mergeIntoDocument(ctx: AgentContext, args: Record<string, unknown>): { document: GraphDocument } | { error: string } {
  const current = ctx.store.getState().document;
  const nodesById = new Map(current.nodes.map((node) => [node.id, node]));
  const added: GraphNode[] = [];
  try {
    for (const [index, entry] of requireArray(args.nodes ?? [], 'nodes').entries()) {
      const record = requireRecord(entry, `nodes[${index}]`);
      if (record.id !== undefined && (typeof record.id !== 'string' || record.id.trim() === '')) {
        throw new Error(`nodes[${index}].id must be a non-empty string when given.`);
      }
      const id = record.id === undefined ? null : record.id.trim();
      if (id === null) {
        added.push(normalizeNodeEntry(entry, index, undefined));
        continue;
      }
      const known = nodesById.get(id);
      const merged = normalizeNodeEntry(entry, index, known);
      if (known) {
        // Update in place: an existing node keeps its slot in the list.
        nodesById.set(id, merged);
      } else {
        added.push(merged);
      }
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  const nodes = [...nodesById.values()];
  for (const [index, node] of added.entries()) {
    nodes.push({ ...node, id: node.id === '' ? uniqueAgentId(nodesById, index) : node.id });
  }

  const edges: GraphEdge[] = current.edges.map((edge) => ({ ...edge }));
  const occupied = new Set(edges.map(edgeKey));
  try {
    for (const [index, entry] of requireArray(args.edges ?? [], 'edges').entries()) {
      const record = requireRecord(entry, `edges[${index}]`);
      const source = parseEndpoint(record.source, `edges[${index}].source`);
      const target = parseEndpoint(record.target, `edges[${index}].target`);
      for (const endpoint of [source, target]) {
        if (!nodes.some((node) => node.id === endpoint.nodeId)) {
          throw new Error(`edges[${index}] references unknown node "${endpoint.nodeId}". New nodes must be listed in nodes[] too (or added earlier).`);
        }
      }
      const key = edgeKey({ source, target });
      if (occupied.has(key)) continue;
      occupied.add(key);
      const id = `edge-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}-${index}`.slice(0, 120);
      if (edges.some((edge) => edge.id === id)) {
        throw new Error(`edges[${index}] would create a duplicate edge id.`);
      }
      edges.push({ id, source, target });
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  return {
    document: {
      schemaVersion: catalog.graphSchemaVersion,
      nodes,
      edges,
    },
  };
}

let agentIdCounter = 0;

/** Deterministic-ish unique id for a node the model did not name. */
function uniqueAgentId(taken: ReadonlyMap<string, unknown>, index: number): string {
  let candidate: string;
  do {
    agentIdCounter += 1;
    candidate = `agent-${Date.now().toString(36)}-${agentIdCounter.toString(36)}-${index}`;
  } while (taken.has(candidate));
  return candidate;
}

function updateGraph(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const before = new Set(ctx.store.getState().document.nodes.map((node) => node.id));
  const merged = mergeIntoDocument(ctx, args);
  if ('error' in merged) return { ok: false, error: merged.error };
  const applied = applyDocument(ctx, merged.document);
  if (!applied.ok) return { ok: false, error: `Patch rejected, nothing changed: ${applied.error}` };
  return {
    ok: true,
    result: {
      message: `Patch applied. ${describeCounts(ctx)}`,
      newNodeIds: merged.document.nodes.filter((node) => !before.has(node.id)).map((node) => node.id),
    },
  };
}

function replaceGraph(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const nodesById = new Map<string, GraphNode>();
  try {
    const entries = requireArray(args.nodes, 'nodes');
    if (entries.length > catalog.limits.graphNodes) {
      return { ok: false, error: `nodes[] exceeds the ${catalog.limits.graphNodes}-node limit.` };
    }
    let anonymous = 0;
    for (const [index, entry] of entries.entries()) {
      const node = normalizeNodeEntry(entry, index, undefined);
      if (node.id === '') {
        anonymous += 1;
        node.id = uniqueAgentId(nodesById, anonymous);
      }
      if (nodesById.has(node.id)) return { ok: false, error: `nodes[] contains duplicate id "${node.id}".` };
      nodesById.set(node.id, node);
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const edges: GraphEdge[] = [];
  try {
    for (const [index, entry] of requireArray(args.edges, 'edges').entries()) {
      const record = requireRecord(entry, `edges[${index}]`);
      const source = parseEndpoint(record.source, `edges[${index}].source`);
      const target = parseEndpoint(record.target, `edges[${index}].target`);
      for (const endpoint of [source, target]) {
        if (!nodesById.has(endpoint.nodeId)) {
          throw new Error(`edges[${index}] references unknown node "${endpoint.nodeId}".`);
        }
      }
      const id = typeof record.id === 'string' && record.id.trim() !== ''
        ? record.id.trim()
        : `edge-${index}-${source.nodeId}-${target.nodeId}`.slice(0, 120);
      if (edges.some((edge) => edge.id === id)) {
        throw new Error(`edges[${index}] would create a duplicate edge id "${id}".`);
      }
      edges.push({ id, source, target });
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const document: GraphDocument = {
    schemaVersion: catalog.graphSchemaVersion,
    nodes: [...nodesById.values()],
    edges,
  };
  const applied = applyDocument(ctx, document);
  if (!applied.ok) return { ok: false, error: `Graph rejected, nothing changed: ${applied.error}` };
  return {
    ok: true,
    result: {
      message: `Graph replaced. ${describeCounts(ctx)}`,
      nodeIds: document.nodes.map((node) => node.id),
    },
  };
}

function describeCounts(ctx: AgentContext): string {
  const { nodes, edges } = ctx.store.getState().document;
  return `${nodes.length} nodes, ${edges.length} edges.`;
}

function inspect(ctx: AgentContext): ToolResult {
  const inspection = inspectGraph(ctx.store.getState().document);
  return {
    ok: true,
    result: {
      ok: inspection.ok,
      nodeCount: inspection.nodeCount,
      edgeCount: inspection.edgeCount,
      issues: inspection.issues.slice(0, 12).map((issue) => ({
        code: issue.code,
        message: issue.message,
        ...(issue.nodeId ? { nodeId: issue.nodeId } : {}),
        ...(issue.edgeId ? { edgeId: issue.edgeId } : {}),
      })),
      ...(inspection.ok
        ? {
            displayNodeIds: inspection.displayNodeIds,
            inactiveNodeIds: inspection.inactiveNodeIds,
            resources: inspection.resources,
          }
        : {}),
    },
  };
}

function loadPreset(ctx: AgentContext, args: Record<string, unknown>): ToolResult {
  const presetId = optionalString(args.presetId);
  const preset = GRAPH_PRESETS.find((candidate) => candidate.id === presetId);
  if (!preset) {
    return { ok: false, error: `Unknown preset "${presetId}". ListPresets shows the available ids.` };
  }
  const result = ctx.store.getState().importProject(createGraphPreset(preset.id));
  if (!result.ok) return { ok: false, error: result.error };
  ctx.store.getState().setOutputLayouts([]);
  return { ok: true, result: { message: `Loaded preset "${preset.title}". ${describeCounts(ctx)}` } };
}

export function executeTool(ctx: AgentContext, name: string, rawArgs: string | Record<string, unknown>): ToolResult {
  let args: Record<string, unknown>;
  try {
    args = parseArgs(rawArgs);
  } catch (error) {
    return { ok: false, error: `Could not parse tool arguments as JSON: ${error instanceof Error ? error.message : String(error)}` };
  }

  try {
    switch (name) {
      case 'GetGraph': {
        const state = ctx.store.getState();
        return {
          ok: true,
          result: {
            graph: state.document,
            editor: {
              selectedNodeId: state.selectedNodeId,
              playing: state.playing,
              outputLayoutCount: state.outputLayouts.length,
              limits: catalog.limits,
            },
          },
        };
      }
      case 'SearchOperators':
        return searchOperators(args);
      case 'DescribeOperator':
        return describeOperator(args);
      case 'AddNode':
        return addNode(ctx, args);
      case 'RemoveNode':
        return removeNode(ctx, args);
      case 'SetNodeParam':
        return setNodeParam(ctx, args);
      case 'Connect':
        return connect(ctx, args);
      case 'Disconnect':
        return disconnect(ctx, args);
      case 'UpdateGraph':
        return updateGraph(ctx, args);
      case 'ReplaceGraph':
        return replaceGraph(ctx, args);
      case 'InspectGraph':
        return inspect(ctx);
      case 'SetTransport': {
        if (typeof args.playing !== 'boolean') return { ok: false, error: 'Argument "playing" must be a boolean.' };
        ctx.store.getState().setPlaying(args.playing);
        return { ok: true, result: { message: args.playing ? 'Playing.' : 'Paused.' } };
      }
      case 'SelectNode': {
        const nodeId = requireString(args, 'nodeId');
        const node = findNode(ctx, nodeId);
        ctx.store.getState().selectNode(node.id);
        ctx.focusNode?.(node.id);
        return { ok: true, result: { message: `Selected ${node.kind}.` } };
      }
      case 'Undo': {
        const before = ctx.store.getState().document;
        ctx.store.getState().undo();
        const after = ctx.store.getState().document;
        return before === after
          ? { ok: false, error: 'Nothing to undo.' }
          : { ok: true, result: { message: `Undo. ${describeCounts(ctx)}` } };
      }
      case 'Redo': {
        const before = ctx.store.getState().document;
        ctx.store.getState().redo();
        const after = ctx.store.getState().document;
        return before === after
          ? { ok: false, error: 'Nothing to redo.' }
          : { ok: true, result: { message: `Redo. ${describeCounts(ctx)}` } };
      }
      case 'ListPresets':
        return {
          ok: true,
          result: {
            presets: GRAPH_PRESETS.map((preset) => ({ id: preset.id, title: preset.title, description: preset.description })),
          },
        };
      case 'LoadPreset':
        return loadPreset(ctx, args);
      default:
        return { ok: false, error: `Unknown tool "${name}".` };
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// ──────────────────────────────────────────────────────────────
// System prompt
// ──────────────────────────────────────────────────────────────

export const SYSTEM_PROMPT = `You are the agent inside VideoBrain, a browser-native visual signal studio. The user describes what they want to see or do; you build and tune a Signal Graph, which is a typed dataflow of nodes rendered live on canvas.

The graph model:
- Nodes produce and transform four signal types: frame.rgba (images/video frames), control.f32 (numbers, animation values), text.utf8 (strings), audio.block (live audio). Vectors (control.vec2/3/4), geometry/material/camera/light/asset types feed Three.js render3d, control.bool and event.trigger wire event logic, and data.json and data.table carry the data-text operators.
- Connections are strictly typed: frame ports join frame ports, control joins control. A frame effect usually has one "source" input frame port and one "frame" output.
- The final visual must reach a "display" node or nothing shows. Timing/control nodes (time, beatClock, oscillator, pointer, audioLevel, constant, math, mapRange, smooth) drive control inputs of visual nodes.
- Node kinds are lowercase camelCase ids (gradient, bloom, colorGrade, transform2d, noise, shaderSource, particleTransition, beatClock, audioLevel, text, solid, composite, display, ...). Only kinds reported by SearchOperators exist.

How to work:
- Call GetGraph before changing anything, so you know the node ids that exist. Use its editor field for the selection and transport state.
- Before using a node kind for the first time, call DescribeOperator: it gives exact port ids and every parameter with its range or option list. SetNodeParam values outside the reported range are rejected.
- Build with AddNode + Connect (or UpdateGraph for a batch), then InspectGraph to verify the patch compiles and no node you care about is inactive. Fix reported issues instead of guessing.
- Prefer UpdateGraph over ReplaceGraph. Only ReplaceGraph when the user asked to clear or rebuild the patch. LoadPreset is a fast start when a built-in patch matches the request.
- Positions are free-form canvas coordinates. Lay signal flow left to right with roughly 320px between stages so the graph stays readable; when moving nodes is not requested, keep existing positions.
- AddNode returns \`nodeId\`, and UpdateGraph returns \`newNodeIds\` in the order the new nodes were listed. Use those ids for the edges you connect next, or call GetGraph to read them back.
- Every tool call is one undo step; the user can press undo, so do not fear small experiments, but never replace or clear the user's graph as an experiment.
- If a request is impossible with these tools (loading a specific media file, drawing shapes by hand), say so plainly and do the closest graph-side part.

Be concise. While working, narrate in at most a sentence per step. After the last tool call, summarize what changed in 1-3 sentences and mention anything the user should look at or connect themselves (for example, a camera or file source needs a permission click).`;
