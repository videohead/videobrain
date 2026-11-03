import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGraphNode, GRAPH_SCHEMA_VERSION } from '../graph';
import { projectStore } from '../store';
import { controller, type ControlMapping } from './controller';

/** Characterization tests for the Companion WebSocket client inside the controller singleton. */
class FakeSocket {
  static readonly OPEN = 1;
  static instances: FakeSocket[] = [];
  readyState = 1;
  sent: Record<string, unknown>[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) { FakeSocket.instances.push(this); }
  send(data: string) { this.sent.push(JSON.parse(data) as Record<string, unknown>); }
  close() { this.closed = true; this.readyState = 3; }
  receive(message: unknown) { this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) }); }
  acks() { return this.sent.filter((message) => message.type === 'ack'); }
}

const URL_OK = 'ws://127.0.0.1:8933/control-ws';
const momentary: ControlMapping = {
  id: 'key', name: 'key', action: { type: 'parameter', nodeId: 'mix', paramId: 'mix', mode: 'momentary', low: 0, high: 1 },
};
const absolute: ControlMapping = {
  id: 'knob', name: 'knob', action: { type: 'parameter', nodeId: 'mix', paramId: 'mix', mode: 'absolute', low: 0, high: 1 },
};
const param = () => projectStore.getState().document.nodes.find((node) => node.id === 'mix')?.params.mix;
const control = (requestId: string, mappingId: string, event: unknown) => ({ type: 'control', requestId, mappingId, event });
const latest = () => {
  const socket = FakeSocket.instances.at(-1);
  if (!socket) throw new Error('No socket was opened.');
  return socket;
};

let cleanup: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  FakeSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  projectStore.getState().importProject({
    schemaVersion: GRAPH_SCHEMA_VERSION, edges: [],
    nodes: [createGraphNode('crossfade', { x: 0, y: 0 }, {}, 'mix')],
  });
  cleanup = controller.initialize(() => undefined);
  controller.save(momentary);
  controller.save(absolute);
});
afterEach(() => {
  cleanup();
  for (const { id } of controller.snapshot().mappings) controller.remove(id);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function connectReady() {
  controller.connect(URL_OK, 'secret');
  const socket = latest();
  socket.onopen?.();
  socket.receive({ type: 'ready' });
  return socket;
}

describe('Companion connection', () => {
  it('rejects insecure remote URLs and empty keys without opening a socket', () => {
    controller.connect('ws://example.com/control-ws', 'secret');
    expect(controller.snapshot().error).toMatch(/Use WSS/);
    controller.connect(URL_OK, '');
    expect(controller.snapshot().error).toBe('Enter the Companion bridge key.');
    controller.connect(URL_OK, 'x'.repeat(513));
    expect(controller.snapshot().error).toBe('Enter the Companion bridge key.');
    expect(FakeSocket.instances).toHaveLength(0);
    expect(controller.snapshot().bridgeState).toBe('Disconnected');
  });
  it('authenticates on open with a versioned message and becomes Connected on ready', () => {
    controller.connect(URL_OK, 'secret');
    expect(controller.snapshot().bridgeState).toBe('Connecting');
    const socket = latest();
    expect(socket.url).toBe(URL_OK);
    socket.onopen?.();
    expect(socket.sent).toEqual([{ protocol: 'brain.remote.v1', type: 'authenticate', token: 'secret' }]);
    socket.receive({ type: 'ready' });
    expect(controller.snapshot().bridgeState).toBe('Connected');
  });
  it('sends a heartbeat every 3 s once ready and stops after disconnect', () => {
    const socket = connectReady();
    vi.advanceTimersByTime(9000);
    expect(socket.sent.filter((message) => message.type === 'heartbeat')).toHaveLength(3);
    controller.disconnect();
    vi.advanceTimersByTime(9000);
    expect(socket.sent.filter((message) => message.type === 'heartbeat')).toHaveLength(3);
    expect(socket.closed).toBe(true);
    expect(controller.snapshot().bridgeState).toBe('Disconnected');
  });
  it('reports a connection error and disconnects', () => {
    controller.connect(URL_OK, 'secret');
    latest().onerror?.();
    expect(controller.snapshot().bridgeState).toBe('Disconnected');
    expect(controller.snapshot().error).toBe('Companion bridge connection failed.');
  });
  it('disconnects when the server closes the socket', () => {
    const socket = connectReady();
    socket.onclose?.();
    expect(controller.snapshot().bridgeState).toBe('Disconnected');
  });
  it('replaces an existing connection and ignores messages from the stale socket', () => {
    const first = connectReady();
    controller.arm(true);
    controller.connect(URL_OK, 'secret');
    expect(first.closed).toBe(true);
    const second = latest();
    expect(second).not.toBe(first);
    first.receive(control('late', 'key', { type: 'press' }));
    expect(param()).not.toBe(1);
    expect(first.acks()).toEqual([]);
  });
});

describe('Companion control messages', () => {
  it('executes a mapping when armed and acknowledges success', () => {
    const socket = connectReady();
    controller.arm(true);
    const original = param();
    socket.receive(control('r1', 'key', { type: 'press' }));
    expect(param()).toBe(1);
    expect(socket.acks()).toEqual([{ protocol: 'brain.remote.v1', type: 'ack', requestId: 'r1', ok: true }]);
    socket.receive(control('r2', 'key', { type: 'release' }));
    expect(param()).toBe(original);
    expect(socket.acks().at(-1)).toMatchObject({ requestId: 'r2', ok: true });
  });
  it('applies an absolute value immediately', () => {
    const socket = connectReady();
    controller.arm(true);
    socket.receive(control('r1', 'knob', { type: 'value', value: 1 }));
    expect(param()).toBe(1);
  });
  it('acknowledges failure while disarmed and changes nothing', () => {
    const socket = connectReady();
    const original = param();
    socket.receive(control('r1', 'key', { type: 'press' }));
    expect(param()).toBe(original);
    expect(socket.acks()).toEqual([{ protocol: 'brain.remote.v1', type: 'ack', requestId: 'r1', ok: false, error: 'Controllers are disarmed.' }]);
  });
  it('acknowledges failure for an unknown mapping ID', () => {
    const socket = connectReady();
    controller.arm(true);
    socket.receive(control('r1', 'nope', { type: 'press' }));
    expect(socket.acks()).toEqual([expect.objectContaining({ requestId: 'r1', ok: false, error: 'Unknown mapping ID.' })]);
  });
  it('acknowledges failure for an out-of-range value', () => {
    const socket = connectReady();
    controller.arm(true);
    socket.receive(control('r1', 'knob', { type: 'value', value: 2 }));
    expect(socket.acks()).toEqual([expect.objectContaining({ requestId: 'r1', ok: false })]);
    expect(param()).not.toBe(2);
  });
  it('ignores oversized, non-JSON and non-string messages', () => {
    const socket = connectReady();
    controller.arm(true);
    socket.receive('x'.repeat(4097));
    socket.onmessage?.({ data: new ArrayBuffer(8) });
    socket.receive('not json');
    expect(socket.acks()).toEqual([]);
    expect(param()).not.toBe(1);
  });
  it('releases held controls when the connection closes', () => {
    const socket = connectReady();
    controller.arm(true);
    const original = param();
    socket.receive(control('r1', 'key', { type: 'press' }));
    expect(param()).toBe(1);
    socket.onclose?.();
    expect(param()).toBe(original);
  });
  it('expires a Companion press lease after 10 s', () => {
    const socket = connectReady();
    controller.arm(true);
    const original = param();
    socket.receive(control('r1', 'key', { type: 'press' }));
    vi.advanceTimersByTime(9000);
    expect(param()).toBe(1);
    vi.advanceTimersByTime(1600);
    expect(param()).toBe(original);
  });
});
