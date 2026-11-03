import type { RemoteEventKind } from '@brain/control/mapping/interop';
import { isRecord } from '@brain/control/controller/mapping';
import { UnsupportedActionError } from '@brain/control/mapping';
import type { ControlAction } from './actions';

/** VideoBrain's action vocabulary: validation of untrusted actions, and which relay events each one responds to. */

function isScalar(value: unknown): value is number | string | boolean {
  return typeof value === 'boolean' || typeof value === 'string' && value.length <= 128 || typeof value === 'number' && Number.isFinite(value);
}

/** Validates an action from untrusted input (saved settings or an imported file) and rebuilds it from known fields only. */
export function parseControlAction(input: unknown): ControlAction {
  if (!isRecord(input)) throw new Error('Invalid action.');
  // Well-formed in another app but not here: skip the mapping instead of rejecting a shared file.
  if (typeof input.type !== 'string' || !['transport', 'source', 'parameter'].includes(input.type)) throw new UnsupportedActionError(`VideoBrain has no "${String(input.type).slice(0, 32)}" action.`);
  if (input.type === 'transport' && typeof input.command === 'string' && !['play', 'pause', 'toggle', 'reset'].includes(input.command)) throw new UnsupportedActionError(`VideoBrain has no "${input.command.slice(0, 32)}" transport command.`);
  if (input.type === 'transport' && ['play', 'pause', 'toggle', 'reset'].includes(String(input.command))) {
    return { type: 'transport', command: input.command as 'play' | 'pause' | 'toggle' | 'reset' };
  }
  if (input.type === 'source' && typeof input.nodeId === 'string' && input.nodeId.length <= 128 &&
    (input.mode === 'select' || input.mode === 'advance') && Number.isInteger(input.index) && Number(input.index) >= 0 && Number(input.index) <= 3) {
    return { type: 'source', nodeId: input.nodeId, mode: input.mode, index: Number(input.index) };
  }
  if (input.type === 'parameter' && typeof input.nodeId === 'string' && input.nodeId.length <= 128 &&
    typeof input.paramId === 'string' && input.paramId.length <= 128 && ['absolute', 'set', 'toggle', 'momentary'].includes(String(input.mode)) && isScalar(input.low) && isScalar(input.high)) {
    return { type: 'parameter', nodeId: input.nodeId, paramId: input.paramId, mode: input.mode as 'absolute' | 'set' | 'toggle' | 'momentary', low: input.low, high: input.high };
  }
  throw new Error('Invalid action.');
}

/** Which relay events an action responds to, for generating external request lists. */
export function eventsFor(action: ControlAction): RemoteEventKind[] {
  if (action.type === 'parameter') {
    if (action.mode === 'absolute') return ['value'];
    return action.mode === 'momentary' ? ['press', 'release'] : ['press'];
  }
  return ['press'];
}
