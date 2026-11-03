import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGraphNode, GRAPH_SCHEMA_VERSION } from '../graph';
import { projectStore } from '../store';
import { controller, type ControlMapping } from './controller';

/** Characterization tests for the MIDI path of the controller singleton, using a fake Web MIDI API. */
class FakeInput {
  onmidimessage: ((event: { data: Uint8Array }) => void) | null = null;
  state = 'connected';
  closed = false;
  constructor(readonly id: string, readonly name = `Device ${id}`) {}
  close() { this.closed = true; return Promise.resolve(this); }
  send(...bytes: number[]) { this.onmidimessage?.({ data: Uint8Array.from(bytes) }); }
}
class FakeAccess {
  onstatechange: (() => void) | null = null;
  readonly map = new Map<string, FakeInput>();
  get inputs() {
    const map = this.map;
    return { forEach: (callback: (input: FakeInput) => void) => map.forEach(callback), get: (id: string) => map.get(id) };
  }
}

const mixMapping = (mode: 'absolute' | 'momentary' | 'toggle', id = 'mix'): ControlMapping => ({
  id, name: id, action: { type: 'parameter', nodeId: 'mix', paramId: 'mix', mode, low: 0, high: 1 },
  midi: { deviceId: 'dev1', channel: 1, type: mode === 'absolute' ? 'cc' : 'note', number: mode === 'absolute' ? 7 : 60 },
});
const param = () => projectStore.getState().document.nodes.find((node) => node.id === 'mix')?.params.mix;

let access: FakeAccess;
let input: FakeInput;
let cleanup: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  access = new FakeAccess();
  input = new FakeInput('dev1');
  access.map.set('dev1', input);
  Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: vi.fn(() => Promise.resolve(access)) });
  projectStore.getState().importProject({
    schemaVersion: GRAPH_SCHEMA_VERSION, edges: [],
    nodes: [createGraphNode('crossfade', { x: 0, y: 0 }, {}, 'mix')],
  });
  cleanup = controller.initialize(() => undefined);
});
afterEach(() => {
  cleanup();
  for (const { id } of controller.snapshot().mappings) controller.remove(id);
  vi.useRealTimers();
  delete (navigator as { requestMIDIAccess?: unknown }).requestMIDIAccess;
});

async function enable() {
  await controller.enableMidi();
  await vi.advanceTimersByTimeAsync(0);
}

describe('MIDI enable and teardown', () => {
  it('lists connected inputs and reports Enabled', async () => {
    await enable();
    expect(controller.snapshot().midiState).toBe('Enabled');
    expect(controller.snapshot().devices).toEqual([{ id: 'dev1', name: 'Device dev1' }]);
  });
  it('reports unavailable Web MIDI without throwing', async () => {
    delete (navigator as { requestMIDIAccess?: unknown }).requestMIDIAccess;
    await controller.enableMidi();
    expect(controller.snapshot().midiState).toBe('Unavailable');
    expect(controller.snapshot().error).toMatch(/Web MIDI is unavailable/);
  });
  it('disable closes inputs, clears handlers and lists no devices', async () => {
    await enable();
    controller.disableMidi();
    expect(controller.snapshot().midiState).toBe('Off');
    expect(controller.snapshot().devices).toEqual([]);
    expect(input.onmidimessage).toBeNull();
    expect(input.closed).toBe(true);
  });
  it('ignores an access request that resolves after disable (generation guard)', async () => {
    const pending = controller.enableMidi();
    controller.disableMidi();
    await pending;
    expect(controller.snapshot().midiState).toBe('Off');
    expect(input.onmidimessage).toBeNull();
  });
  it('picks up a device that appears later', async () => {
    await enable();
    const second = new FakeInput('dev2');
    access.map.set('dev2', second);
    access.onstatechange?.();
    expect(controller.snapshot().devices.map(({ id }) => id)).toEqual(['dev1', 'dev2']);
    expect(second.onmidimessage).not.toBeNull();
  });
});

describe('MIDI learn and dispatch', () => {
  it('learn binds the next non-release message and persists it', async () => {
    controller.save({ ...mixMapping('absolute'), midi: undefined });
    await enable();
    controller.learn('mix');
    input.send(0xb0 | 2, 21, 64);
    expect(controller.snapshot().learning).toBeNull();
    expect(controller.snapshot().mappings[0]?.midi).toEqual({ deviceId: 'dev1', deviceName: 'Device dev1', channel: 3, type: 'cc', number: 21 });
    const saved = JSON.parse(localStorage.getItem('videobrain.controllers.v1') ?? '{}') as { mappings: ControlMapping[] };
    expect(saved.mappings[0]?.midi?.number).toBe(21);
  });
  it('does nothing while disarmed and reports it', async () => {
    controller.save(mixMapping('absolute'));
    await enable();
    input.send(0xb0, 7, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).not.toBe(1);
    expect(controller.snapshot().error).toBe('Controllers are disarmed.');
  });
  it('ignores other devices, channels and numbers', async () => {
    controller.save(mixMapping('absolute'));
    controller.arm(true);
    await enable();
    const before = param();
    input.send(0xb0 | 1, 7, 127);
    input.send(0xb0, 8, 127);
    await vi.advanceTimersByTimeAsync(40);
    expect(param()).toBe(before);
  });
  it('coalesces absolute CC into one update per ~33 ms window using the last value', async () => {
    controller.save(mixMapping('absolute'));
    controller.arm(true);
    await enable();
    input.send(0xb0, 7, 10);
    input.send(0xb0, 7, 20);
    input.send(0xb0, 7, 127);
    expect(param()).not.toBe(1);
    await vi.advanceTimersByTimeAsync(33);
    expect(param()).toBe(1);
  });
  it('groups a burst of absolute changes into one undo step', async () => {
    controller.save(mixMapping('absolute'));
    controller.arm(true);
    await enable();
    const original = param();
    for (const value of [20, 60, 127]) { input.send(0xb0, 7, value); await vi.advanceTimersByTimeAsync(33); }
    await vi.advanceTimersByTimeAsync(300);
    expect(param()).toBe(1);
    projectStore.getState().undo();
    expect(param()).toBe(original);
  });
  it('holds a momentary note while pressed and restores it on release', async () => {
    controller.save(mixMapping('momentary'));
    controller.arm(true);
    await enable();
    const original = param();
    input.send(0x90, 60, 100);
    expect(param()).toBe(1);
    input.send(0x80, 60, 0);
    expect(param()).toBe(original);
  });
  it('releases held controls when the device disconnects', async () => {
    controller.save(mixMapping('momentary'));
    controller.arm(true);
    await enable();
    const original = param();
    input.send(0x90, 60, 100);
    expect(param()).toBe(1);
    input.state = 'disconnected';
    access.onstatechange?.();
    expect(param()).toBe(original);
    expect(controller.snapshot().devices).toEqual([]);
  });
  it('releases held controls on disarm and when MIDI is disabled', async () => {
    controller.save(mixMapping('momentary'));
    controller.arm(true);
    await enable();
    const original = param();
    input.send(0x90, 60, 100);
    controller.arm(false);
    expect(param()).toBe(original);
    controller.arm(true);
    input.send(0x90, 60, 100);
    expect(param()).toBe(1);
    controller.disableMidi();
    expect(param()).toBe(original);
  });
  it('expires a press lease after 10 s without a release', async () => {
    controller.save(mixMapping('momentary'));
    controller.arm(true);
    await enable();
    const original = param();
    input.send(0x90, 60, 100);
    await vi.advanceTimersByTimeAsync(9000);
    expect(param()).toBe(1);
    await vi.advanceTimersByTimeAsync(1600);
    expect(param()).toBe(original);
  });
  it('disarms when the graph structure changes', async () => {
    controller.save(mixMapping('absolute'));
    controller.arm(true);
    await enable();
    projectStore.getState().addNode('constant', { x: 10, y: 10 });
    expect(controller.snapshot().armed).toBe(false);
  });
});
