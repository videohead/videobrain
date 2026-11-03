import { projectStore } from '../store';
import { createController, type ControlMapping as SharedMapping } from '@brain/control/controller';
import { decodeMidi } from '@brain/control/midi';
import { validateBridgeUrl } from '@brain/control/transport/url';
import { createControlActions, type ControlAction } from './actions';
import { eventsFor, parseControlAction } from './mappingFile';

export { decodeMidi, validateBridgeUrl };
export type { MidiBinding, OscBinding } from '@brain/control/controller';
export type ControlMapping = SharedMapping<ControlAction>;

/**
 * VideoBrain's controller: the shared MIDI, Companion and mapping-file machinery from @brain/control, driving the
 * project store. Only what is specific to VideoBrain lives here: its action vocabulary and how an event changes the graph.
 */
let resetTransport: () => void = () => { throw new Error('Transport is unavailable.'); };
const actions = createControlActions(projectStore, () => resetTransport());

const structureKey = (nodes: readonly { id: string; kind: string }[]) => nodes.map((node) => `${node.id}:${node.kind}`).join('\n');

const core = createController<ControlAction>({
  parseAction: parseControlAction,
  execute: actions.execute,
  release: actions.release,
  releaseAll: actions.releaseAll,
  takesValue: (action) => action.type === 'parameter' && action.mode === 'absolute',
  beginGesture: () => projectStore.getState().beginGesture(),
  endGesture: () => projectStore.getState().endGesture(),
  onTargetsChanged: (listener) => projectStore.subscribe((next, previous) => {
    if (structureKey(next.document.nodes) !== structureKey(previous.document.nodes)) listener();
  }),
  eventsFor,
}, { storageKey: 'videobrain.controllers.v1', app: 'videobrain' });

export const parseMapping = core.parseMapping;
export const controller = {
  ...core,
  initialize: (reset: () => void) => { resetTransport = reset; return core.initialize(); },
};
