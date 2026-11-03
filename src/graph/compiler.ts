import { reachableUpstream, topologicalOrder } from '@brain/control/graph/algorithms';
import {
  GraphCompileError as BaseGraphCompileError,
  addDuplicateIssues,
  checkConnection,
  cycleIssue,
  validateEdges,
  type CommonIssueCode,
  type ConnectionValidation as BaseConnectionValidation,
  type GraphIssue as BaseGraphIssue,
  type PortLookup,
} from '@brain/control/graph/issues';
import { cloneGraphDocument } from './model';
import { MAX_3D_TRANSFORMS } from './scene3d';
import { isSignalTest } from './signalTestOperators';
import {
  MAX_GPU_RENDER_PASSES,
  MAX_GPU_RENDER_TARGETS,
  MAX_GRAPH_EDGES,
  MAX_GRAPH_NODES,
  MAX_REACHABLE_FRAME_NODES,
} from './limits';
import { getOperatorDefinition, getOperatorExecution } from './operators';
import type {
  GraphDocument,
  GraphEdge,
  GraphEndpoint,
  GraphNode,
  OperatorDefinition,
  PortDefinition,
  PortType,
} from './types';

export type GraphIssueCode = CommonIssueCode | 'frame-pass-limit' | 'gpu-resource-limit';

export type GraphIssue = BaseGraphIssue<GraphIssueCode>;

export interface CompiledInputBinding {
  edgeId: string;
  sourceNodeId: string;
  sourcePortId: string;
  type: PortType;
}

export interface CompiledNode {
  node: GraphNode;
  definition: OperatorDefinition;
  inputs: Readonly<Record<string, CompiledInputBinding>>;
}

export interface CompiledGraph {
  document: GraphDocument;
  nodes: readonly CompiledNode[];
  controlNodes: readonly CompiledNode[];
  frameNodes: readonly CompiledNode[];
  audioNodes: readonly CompiledNode[];
  audioOutputNodes: readonly CompiledNode[];
  displayNodes: readonly CompiledNode[];
  reachableNodeIds: ReadonlySet<string>;
  visualPasses: number;
  renderTargets: number;
}

export type ConnectionValidation = BaseConnectionValidation<GraphIssueCode>;

export class GraphCompileError extends BaseGraphCompileError<GraphIssue> {}

function findInput(
  definition: OperatorDefinition,
  portId: string,
): PortDefinition | undefined {
  return definition.inputs.find((port) => port.id === portId);
}

function findOutput(
  definition: OperatorDefinition,
  portId: string,
): PortDefinition | undefined {
  return definition.outputs.find((port) => port.id === portId);
}

function reachableFromOutputs(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): Set<string> {
  const roots = nodes
    .filter((node) => node.kind === 'display' || node.kind === 'audioOutput' || node.kind === 'dataInspect' || isSignalTest(node.kind))
    .map((node) => node.id);
  return reachableUpstream(nodes.map((node) => node.id), edges, roots);
}

const PORTS: PortLookup<GraphNode, PortDefinition> = {
  output: (node, portId) => findOutput(getOperatorDefinition(node.kind), portId),
  input: (node, portId) => findInput(getOperatorDefinition(node.kind), portId),
};

export function compileGraph(document: GraphDocument): CompiledGraph {
  const snapshot = cloneGraphDocument(document);
  const issues: GraphIssue[] = [];
  if (snapshot.nodes.length > MAX_GRAPH_NODES) {
    issues.push({
      code: 'node-limit',
      message: `Graph exceeds the ${MAX_GRAPH_NODES}-node limit.`,
    });
  }
  if (snapshot.edges.length > MAX_GRAPH_EDGES) {
    issues.push({
      code: 'edge-limit',
      message: `Graph exceeds the ${MAX_GRAPH_EDGES}-edge limit.`,
    });
  }
  if (issues.length > 0) {
    throw new GraphCompileError(issues);
  }
  addDuplicateIssues(snapshot.nodes, 'duplicate-node-id', 'node', issues);
  addDuplicateIssues(snapshot.edges, 'duplicate-edge-id', 'edge', issues);

  const nodeById = new Map<string, GraphNode>();
  for (const node of snapshot.nodes) {
    if (!nodeById.has(node.id)) {
      nodeById.set(node.id, node);
    }
  }

  const validEdges = validateEdges(snapshot.edges, nodeById, PORTS, issues);
  const topology = topologicalOrder(
    nodeById.keys(),
    validEdges.map(({ edge }) => edge),
  );
  if (topology.cycleNodeIds.length > 0) {
    issues.push(cycleIssue(topology.cycleNodeIds));
  }

  if (issues.length > 0) {
    throw new GraphCompileError(issues);
  }

  const inputBindings = new Map<string, Record<string, CompiledInputBinding>>();
  for (const { edge, sourcePort } of validEdges) {
    const inputs = inputBindings.get(edge.target.nodeId) ?? {};
    inputs[edge.target.portId] = {
      edgeId: edge.id,
      sourceNodeId: edge.source.nodeId,
      sourcePortId: edge.source.portId,
      type: sourcePort.type,
    };
    inputBindings.set(edge.target.nodeId, inputs);
  }

  const reachableNodeIds = reachableFromOutputs(
    [...nodeById.values()],
    validEdges.map(({ edge }) => edge),
  );
  const orderedNodes = topology.order
    .filter((id) => reachableNodeIds.has(id))
    .map((id): CompiledNode => {
      const node = nodeById.get(id);
      if (!node) {
        throw new Error(`Compiled node "${id}" disappeared.`);
      }
      return {
        node,
        definition: getOperatorDefinition(node.kind),
        inputs: Object.freeze({ ...(inputBindings.get(id) ?? {}) }),
      };
    });

  const transformDepth = new Map<string, number>();
  for (const compiled of orderedNodes) {
    if (compiled.node.kind !== 'transform3d') continue;
    const depth = 1 + Math.max(0, ...['geometry', 'points'].map((id) => {
      const binding = compiled.inputs[id];
      return binding ? transformDepth.get(binding.sourceNodeId) ?? 0 : 0;
    }));
    if (depth > MAX_3D_TRANSFORMS) throw new GraphCompileError([{
      code: 'gpu-resource-limit', nodeId: compiled.node.id,
      message: `3D transform chains are limited to ${MAX_3D_TRANSFORMS} levels.`,
    }]);
    transformDepth.set(compiled.node.id, depth);
  }

  const frameNodes = orderedNodes.filter(
    ({ definition }) => definition.domain === 'frame',
  );
  const audioNodes = orderedNodes.filter(
    ({ definition }) => definition.domain === 'audio',
  );
  const audioOutputNodes = audioNodes.filter(
    ({ node }) => node.kind === 'audioOutput',
  );
  const displayNodes = orderedNodes.filter(
    ({ definition }) => definition.domain === 'display',
  );
  const passCount =
    frameNodes.reduce(
      (count, { node }) =>
        count + getOperatorExecution(node.kind).visualPasses,
      0,
    ) +
    (displayNodes.length > 0
      ? getOperatorExecution(displayNodes[0]?.node.kind ?? 'display')
          .visualPasses
      : 0);
  if (
    frameNodes.length > MAX_REACHABLE_FRAME_NODES ||
    passCount > MAX_GPU_RENDER_PASSES
  ) {
    throw new GraphCompileError([
      {
        code: 'frame-pass-limit',
        message: `Graph requires ${passCount} GPU passes; the limit is ${MAX_GPU_RENDER_PASSES}.`,
      },
    ]);
  }
  const renderTargetCount = frameNodes.reduce(
    (count, { node }) =>
      count + getOperatorExecution(node.kind).renderTargets,
    0,
  );
  if (renderTargetCount > MAX_GPU_RENDER_TARGETS) {
    throw new GraphCompileError([
      {
        code: 'gpu-resource-limit',
        message: `Graph requires ${renderTargetCount} offscreen frames; the limit is ${MAX_GPU_RENDER_TARGETS}.`,
      },
    ]);
  }

  return {
    document: snapshot,
    nodes: orderedNodes,
    controlNodes: orderedNodes.filter(
      ({ definition }) => definition.domain === 'control',
    ),
    frameNodes,
    audioNodes,
    audioOutputNodes,
    displayNodes,
    reachableNodeIds,
    visualPasses: passCount,
    renderTargets: renderTargetCount,
  };
}

export function tryCompileGraph(
  document: GraphDocument,
): { ok: true; graph: CompiledGraph } | { ok: false; issues: readonly GraphIssue[] } {
  try {
    return { ok: true, graph: compileGraph(document) };
  } catch (error) {
    if (error instanceof GraphCompileError) {
      return { ok: false, issues: error.issues };
    }
    throw error;
  }
}

export function validateConnection(
  document: GraphDocument,
  source: GraphEndpoint,
  target: GraphEndpoint,
): ConnectionValidation {
  const structural = checkConnection({
    nodes: document.nodes,
    edges: document.edges,
    source,
    target,
    ports: PORTS,
    maxEdges: MAX_GRAPH_EDGES,
  });
  if (structural) {
    return structural;
  }

  let candidateId = '__candidate-edge__';
  while (document.edges.some(({ id }) => id === candidateId)) {
    candidateId += '_';
  }
  try {
    compileGraph({
      ...document,
      edges: [
        ...document.edges,
        {
          id: candidateId,
          source: { ...source },
          target: { ...target },
        },
      ],
    });
  } catch (error) {
    if (error instanceof GraphCompileError) {
      const issue = error.issues.find(
        ({ code }) =>
          code === 'frame-pass-limit' || code === 'gpu-resource-limit',
      );
      if (issue) {
        return {
          valid: false,
          code: issue.code,
          message: issue.message,
        };
      }
    }
    throw error;
  }
  return { valid: true };
}
