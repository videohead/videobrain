import { normalizeParams } from '@brain/control/graph/params';
import {
  GraphDocumentError,
  assertJsonSize,
  assertOnlyKeys,
  assertUniqueIds,
  requireFiniteNumber,
  requireRecord,
  requireString,
} from '@brain/control/graph/validation';
import { parseSchedule } from '../engine/eventTiming';
import {
  MAX_GRAPH_EDGES,
  MAX_GRAPH_JSON_BYTES,
  MAX_GRAPH_NODES,
} from './limits';
import { getOperatorDefinition } from './operators';
import { validateVectorArtwork } from './vectorArtwork';
import { decodeFontAsset } from './fontAsset';
import {
  GRAPH_SCHEMA_VERSION,
  NODE_KINDS,
  type GraphDocument,
  type GraphEdge,
  type GraphNode,
  type GraphParams,
  type GraphPosition,
  type NodeKind,
} from './types';

let generatedId = 0;

export function normalizeNodeParams(
  kind: NodeKind,
  value: unknown,
  path = 'params',
): GraphParams {
  const params = normalizeParams(getOperatorDefinition(kind).params, value, path);

  if (kind === 'cueScheduler') {
    try { parseSchedule(String(params.cues)); }
    catch (error) { throw new GraphDocumentError(`${path}.cues: ${error instanceof Error ? error.message : 'Invalid schedule.'}`); }
  }
  return params;
}

function parseNode(value: unknown, index: number): GraphNode {
  const path = `nodes[${index}]`;
  const record = requireRecord(value, path);
  assertOnlyKeys(record, ['id', 'kind', 'position', 'params'], path);
  const kindValue = requireString(record.kind, `${path}.kind`);

  if (!NODE_KINDS.includes(kindValue as NodeKind)) {
    throw new GraphDocumentError(`${path}.kind is not a registered node kind.`);
  }

  const position = requireRecord(record.position, `${path}.position`);
  assertOnlyKeys(position, ['x', 'y'], `${path}.position`);
  const params = normalizeNodeParams(kindValue as NodeKind, record.params, `${path}.params`);
  if (kindValue === 'vectorShape') {
    try {
      validateVectorArtwork(String(params.artwork));
    } catch (error) {
      throw new GraphDocumentError(`${path}.params.artwork: ${error instanceof Error ? error.message : 'Invalid SVG artwork.'}`);
    }
  }
  if (kindValue === 'text') {
    try {
      decodeFontAsset(String(params.fontAsset));
    } catch (error) {
      throw new GraphDocumentError(`${path}.params.fontAsset: ${error instanceof Error ? error.message : 'Invalid font asset.'}`);
    }
  }
  return {
    id: requireString(record.id, `${path}.id`),
    kind: kindValue as NodeKind,
    position: {
      x: requireFiniteNumber(position.x, `${path}.position.x`),
      y: requireFiniteNumber(position.y, `${path}.position.y`),
    },
    params,
  };
}

function parseEndpoint(
  value: unknown,
  path: string,
): { nodeId: string; portId: string } {
  const record = requireRecord(value, path);
  assertOnlyKeys(record, ['nodeId', 'portId'], path);
  return {
    nodeId: requireString(record.nodeId, `${path}.nodeId`),
    portId: requireString(record.portId, `${path}.portId`),
  };
}

function parseEdge(value: unknown, index: number): GraphEdge {
  const path = `edges[${index}]`;
  const record = requireRecord(value, path);
  assertOnlyKeys(record, ['id', 'source', 'target'], path);
  return {
    id: requireString(record.id, `${path}.id`),
    source: parseEndpoint(record.source, `${path}.source`),
    target: parseEndpoint(record.target, `${path}.target`),
  };
}

function nextId(kind: NodeKind): string {
  generatedId += 1;
  const randomId = globalThis.crypto?.randomUUID?.();
  return randomId ?? `${kind}-${Date.now().toString(36)}-${generatedId.toString(36)}`;
}

export { GraphDocumentError };

export function createGraphNode(
  kind: NodeKind,
  position: GraphPosition,
  params: GraphParams = {},
  id = nextId(kind),
): GraphNode {
  return {
    id,
    kind,
    position: { ...position },
    params: normalizeNodeParams(kind, params),
  };
}

export function cloneGraphDocument(document: GraphDocument): GraphDocument {
  return {
    schemaVersion: GRAPH_SCHEMA_VERSION,
    nodes: document.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      params: { ...node.params },
    })),
    edges: document.edges.map((edge) => ({
      ...edge,
      source: { ...edge.source },
      target: { ...edge.target },
    })),
  };
}

export function parseGraphDocument(value: unknown): GraphDocument {
  let parsed: unknown = value;
  if (typeof value === 'string') {
    assertJsonSize(value, MAX_GRAPH_JSON_BYTES);
    try {
      parsed = JSON.parse(value) as unknown;
    } catch (error) {
      const detail = error instanceof Error ? ` ${error.message}` : '';
      throw new GraphDocumentError(`Project JSON is invalid.${detail}`);
    }
  }

  const record = requireRecord(parsed, 'project');
  assertOnlyKeys(record, ['schemaVersion', 'nodes', 'edges'], 'project');
  if (record.schemaVersion !== GRAPH_SCHEMA_VERSION) {
    throw new GraphDocumentError(
      `Unsupported schema version "${String(record.schemaVersion)}".`,
    );
  }
  if (!Array.isArray(record.nodes)) {
    throw new GraphDocumentError('project.nodes must be an array.');
  }
  if (!Array.isArray(record.edges)) {
    throw new GraphDocumentError('project.edges must be an array.');
  }
  if (record.nodes.length > MAX_GRAPH_NODES) {
    throw new GraphDocumentError(
      `project.nodes exceeds the ${MAX_GRAPH_NODES}-node limit.`,
    );
  }
  if (record.edges.length > MAX_GRAPH_EDGES) {
    throw new GraphDocumentError(
      `project.edges exceeds the ${MAX_GRAPH_EDGES}-edge limit.`,
    );
  }

  const document: GraphDocument = {
    schemaVersion: GRAPH_SCHEMA_VERSION,
    nodes: record.nodes.map(parseNode),
    edges: record.edges.map(parseEdge),
  };
  assertUniqueIds(document.nodes, 'project.nodes');
  assertUniqueIds(document.edges, 'project.edges');
  return document;
}

export function serializeGraphDocument(document: GraphDocument): string {
  return JSON.stringify(parseGraphDocument(document), null, 2);
}
