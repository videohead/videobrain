import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGraphNode, GRAPH_SCHEMA_VERSION } from '../graph';
import { projectStore } from '../store';
import { controller, parseMapping, type ControlMapping } from './controller';

class FakeInput {
  onmidimessage: ((event: { data: Uint8Array }) => void) | null = null;
  state = 'connected';
  constructor(readonly id: string, readonly name: string) {}
  close() { return Promise.resolve(this); }
  send(...bytes: number[]) { this.onmidimessage?.({ data: Uint8Array.from(bytes) }); }
}
class FakeAccess {
  onstatechange: (() => void) | null = null;
  readonly map = new Map<string, FakeInput>();
  get inputs() { return { forEach: (callback: (input: FakeInput) => void) => this.map.forEach(callback), get: (id: string) => this.map.get(id) }; }
}

const knob: ControlMapping = {
  id: 'knob', name: 'Knob', action: { type: 'parameter', nodeId: 'mix', paramId: 'mix', mode: 'absolute', low: 0, high: 1 },
  midi: { deviceId: 'dev1', deviceName: 'Launch X', channel: 1, type: 'cc', number: 7 },
  osc: { address: '/mix', range: [0, 127] },
};
const key: ControlMapping = {
  id: 'key', name: 'Key', action: { type: 'parameter', nodeId: 'mix', paramId: 'mix', mode: 'momentary', low: 0, high: 1 },
  midi: { deviceId: '', deviceName: 'Pads', channel: 10, type: 'note', number: 36 },
};
const pause: ControlMapping = { id: 'pause', name: 'Pause', action: { type: 'transport', command: 'pause' } };
const param = () => projectStore.getState().document.nodes.find((node) => node.id === 'mix')?.params.mix;
const clear = () => { for (const { id } of controller.snapshot().mappings) controller.remove(id); };

let access: FakeAccess;
let cleanup: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  access = new FakeAccess();
  Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: vi.fn(() => Promise.resolve(access)) });
  projectStore.getState().importProject({ schemaVersion: GRAPH_SCHEMA_VERSION, edges: [], nodes: [createGraphNode('crossfade', { x: 0, y: 0 }, {}, 'mix')] });
  cleanup = controller.initialize(() => undefined);
});
afterEach(() => {
  cleanup();
  clear();
  vi.useRealTimers();
  delete (navigator as { requestMIDIAccess?: unknown }).requestMIDIAccess;
});

describe('brain.mappings export and import', () => {
  it('round-trips MIDI, OSC and action data through a file', () => {
    for (const mapping of [knob, key, pause]) controller.save(mapping);
    const text = controller.exportMappings('0.9.0');
    const file = JSON.parse(text) as { format: string; version: number; exportedBy: unknown; mappings: { id: string; bindings: unknown[] }[] };
    expect(file).toMatchObject({ format: 'brain.mappings', version: 1, exportedBy: { app: 'videobrain', version: '0.9.0' } });
    expect(file.mappings.find(({ id }) => id === 'knob')?.bindings).toEqual([
      { kind: 'midi', channel: 1, type: 'cc', number: 7, device: { id: 'dev1', name: 'Launch X' } },
      { kind: 'osc', address: '/mix', range: [0, 127] },
    ]);
    expect(file.mappings.find(({ id }) => id === 'pause')?.bindings).toEqual([]);
    clear();
    expect(controller.importMappings(text)).toEqual({ imported: 3, warnings: [] });
    expect(controller.snapshot().mappings).toEqual(expect.arrayContaining([knob, key, pause]));
    expect(controller.exportMappings('0.9.0')).toBe(text);
  });
  it('merges by ID, keeps other mappings, disarms and releases held controls', () => {
    controller.save(knob); controller.save(pause); controller.arm(true);
    const replacement = JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{ id: 'knob', name: 'New name', action: knob.action, bindings: [] }, { id: 'extra', name: 'Extra', action: pause.action }] });
    expect(controller.importMappings(replacement)?.imported).toBe(2);
    const byId = Object.fromEntries(controller.snapshot().mappings.map((mapping) => [mapping.id, mapping]));
    expect(Object.keys(byId).sort()).toEqual(['extra', 'knob', 'pause']);
    expect(byId.knob?.name).toBe('New name');
    expect(byId.knob?.midi).toBeUndefined();
    expect(controller.snapshot().armed).toBe(false);
  });
  it('changes nothing and reports the reason when the file is invalid', () => {
    controller.save(pause);
    for (const text of ['nope', '{"format":"other"}', JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{ id: 'a', name: 'A', action: { type: 'parameter', nodeId: 'mix' } }] })]) {
      expect(controller.importMappings(text)).toBeNull();
      expect(controller.snapshot().error).toBeTruthy();
      expect(controller.snapshot().mappings).toEqual([pause]);
    }
  });
  it('skips actions VideoBrain does not have and imports the rest', () => {
    const text = JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [
      { id: 'a', name: 'A', action: { type: 'transport', command: 'panic' } },
      { id: 'b', name: 'B', action: { type: 'wavetable', slot: 3 } },
      { id: 'c', name: 'C', action: { type: 'transport', command: 'pause' } },
    ] });
    const result = controller.importMappings(text);
    expect(result?.imported).toBe(1);
    expect(result?.warnings).toEqual([
      'Mapping "a": skipped. VideoBrain has no "panic" transport command.',
      'Mapping "b": skipped. VideoBrain has no "wavetable" action.',
    ]);
    expect(controller.snapshot().mappings.map(({ id }) => id)).toEqual(['c']);
  });
  it('changes nothing when the merged total would exceed 128', () => {
    controller.save(pause);
    const many = Array.from({ length: 128 }, (_, index) => ({ id: `m${index}`, name: 'M', action: pause.action }));
    expect(controller.importMappings(JSON.stringify({ format: 'brain.mappings', version: 1, mappings: many }))).toBeNull();
    expect(controller.snapshot().error).toBe('At most 128 mappings are supported.');
    expect(controller.snapshot().mappings).toEqual([pause]);
  });
  it('reports dropped unknown bindings and extra bindings as warnings', () => {
    const text = JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{ id: 'a', name: 'A', action: pause.action, bindings: [
      { kind: 'gamepad', button: 1 },
      { kind: 'midi', channel: 1, type: 'cc', number: 1 }, { kind: 'midi', channel: 2, type: 'cc', number: 2 },
    ] }] });
    const result = controller.importMappings(text);
    expect(result?.warnings).toHaveLength(2);
    expect(controller.snapshot().mappings[0]?.midi).toMatchObject({ channel: 1, number: 1 });
  });
  it('persists imported OSC bindings across a reload', () => {
    controller.importMappings(JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{ id: 'a', name: 'A', action: pause.action, bindings: [{ kind: 'osc', address: '/a/b' }] }] }));
    cleanup();
    cleanup = controller.initialize(() => undefined);
    expect(controller.snapshot().mappings.find(({ id }) => id === 'a')?.osc).toEqual({ address: '/a/b' });
  });
});

describe('imported MIDI bindings find their controller by name', () => {
  const file = (device: object) => JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{
    id: 'knob', name: 'Knob', action: knob.action, bindings: [{ kind: 'midi', channel: 1, type: 'cc', number: 7, device }],
  }] });
  it('adopts the connected device with the same name', async () => {
    const input = new FakeInput('local-9', 'Launch X');
    access.map.set('local-9', input);
    await controller.enableMidi();
    controller.importMappings(file({ id: 'other-browser-id', name: 'Launch X' }));
    expect(controller.snapshot().mappings[0]?.midi).toMatchObject({ deviceId: 'local-9', deviceName: 'Launch X' });
    controller.arm(true);
    input.send(0xb0, 7, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).toBe(1);
  });
  it('matches by name when the controller is connected after the import', async () => {
    controller.importMappings(file({ name: 'Launch X' }));
    expect(controller.snapshot().mappings[0]?.midi).toMatchObject({ deviceId: '', deviceName: 'Launch X' });
    const input = new FakeInput('late-1', 'Launch X');
    access.map.set('late-1', input);
    await controller.enableMidi();
    controller.arm(true);
    input.send(0xb0, 7, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).toBe(1);
  });
  it('does not respond to a differently named device', async () => {
    controller.importMappings(file({ name: 'Launch X' }));
    const other = new FakeInput('x', 'Something Else');
    access.map.set('x', other);
    await controller.enableMidi();
    controller.arm(true);
    const before = param();
    other.send(0xb0, 7, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).toBe(before);
  });
  it('still requires an exact ID when the binding has one', async () => {
    controller.importMappings(file({ id: 'wanted', name: 'Launch X' }));
    const other = new FakeInput('different', 'Launch X');
    access.map.set('different', other);
    await controller.enableMidi();
    controller.arm(true);
    expect(controller.snapshot().mappings[0]?.midi?.deviceId).toBe('wanted');
    const before = param();
    other.send(0xb0, 7, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).toBe(before);
  });
});

describe('remote request export', () => {
  it('lists the events each mapping responds to without embedding a key', () => {
    for (const mapping of [knob, key, pause]) controller.save(mapping);
    const result = JSON.parse(controller.exportRemoteRequests('http://127.0.0.1:8934')) as { format: string; requests: { mappingId: string; event: string; url: string; headers: Record<string, string> }[]; notes: string[] };
    expect(result.format).toBe('brain.remote.requests');
    expect(result.requests.map(({ mappingId, event }) => `${mappingId}:${event}`).sort()).toEqual(['key:press', 'key:release', 'knob:value', 'pause:press']);
    expect(result.requests[0]?.url).toBe('http://127.0.0.1:8934/api/control');
    expect(result.requests[0]?.headers['X-Api-Key']).toBe('<your control API key>');
  });
});

describe('parseMapping with new fields', () => {
  const base = { id: 'a', name: 'A', action: { type: 'transport', command: 'play' } };
  it('accepts a device name and an OSC binding', () => {
    expect(parseMapping({ ...base, midi: { deviceId: '', deviceName: 'X', channel: 1, type: 'cc', number: 1 }, osc: { address: '/a', range: [0, 1] } }))
      .toMatchObject({ midi: { deviceId: '', deviceName: 'X' }, osc: { address: '/a', range: [0, 1] } });
  });
  it('rejects bad device names and OSC bindings', () => {
    expect(() => parseMapping({ ...base, midi: { deviceId: '', deviceName: 5, channel: 1, type: 'cc', number: 1 } })).toThrow();
    expect(() => parseMapping({ ...base, osc: { address: 'nope' } })).toThrow();
    expect(() => parseMapping({ ...base, osc: { address: '/a', range: [1, 1] } })).toThrow();
  });
});
