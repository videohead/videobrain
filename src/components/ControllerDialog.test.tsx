import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { controller } from '../control/controller';
import { ControllerDialog } from './ControllerDialog';

const pause = { id: 'pause', name: 'Pause', action: { type: 'transport', command: 'pause' } } as const;
const file = (text: string, name = 'mappings.json') => new File([text], name, { type: 'application/json' });
let cleanup: () => void;
const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:test');

beforeEach(() => {
  localStorage.clear();
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); };
  createObjectURL.mockClear();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn();
  cleanup = controller.initialize(() => undefined);
});
afterEach(() => {
  cleanup();
  for (const { id } of controller.snapshot().mappings) controller.remove(id);
  vi.restoreAllMocks();
});

describe('ControllerDialog mapping files', () => {
  it('disables export until a mapping exists, then downloads brain.mappings JSON', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ControllerDialog onClose={() => undefined} />);
    expect(screen.getByRole('button', { name: /Export mappings/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Companion requests/ })).toBeDisabled();
    controller.save(pause);
    rerender(<ControllerDialog onClose={() => undefined} />);
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await user.click(screen.getByRole('button', { name: /Export mappings/ }));
    expect(clicked).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]?.[0];
    expect(JSON.parse(await blob?.text() ?? 'null')).toMatchObject({ format: 'brain.mappings', version: 1, mappings: [{ id: 'pause' }] });
  });
  it('imports a file and reports the count, warnings and that controllers are disarmed', async () => {
    const user = userEvent.setup();
    render(<ControllerDialog onClose={() => undefined} />);
    const text = JSON.stringify({ format: 'brain.mappings', version: 1, mappings: [{ ...pause, bindings: [{ kind: 'gamepad' }] }] });
    await user.upload(screen.getByLabelText('Import mappings file'), file(text));
    expect(await screen.findByText(/Imported 1 mapping\. Controllers are disarmed\./)).toBeInTheDocument();
    expect(screen.getByText(/ignored a binding of unsupported kind "gamepad"/)).toBeInTheDocument();
    expect(controller.snapshot().mappings.map(({ id }) => id)).toEqual(['pause']);
  });
  it('shows the controller error for an invalid file and leaves mappings alone', async () => {
    const user = userEvent.setup();
    controller.save(pause);
    render(<ControllerDialog onClose={() => undefined} />);
    await user.upload(screen.getByLabelText('Import mappings file'), file('{"format":"nope"}'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not a brain.mappings file.');
    expect(controller.snapshot().mappings).toHaveLength(1);
  });
  it('rejects an oversized file without reading it', async () => {
    const user = userEvent.setup();
    render(<ControllerDialog onClose={() => undefined} />);
    await user.upload(screen.getByLabelText('Import mappings file'), file('x'.repeat(262145)));
    expect(await screen.findByText('That file is too large to be a mappings file.')).toBeInTheDocument();
    expect(controller.snapshot().mappings).toEqual([]);
  });
  it('shows an OSC binding as saved but not yet received', () => {
    controller.save({ ...pause, osc: { address: '/pause' } });
    render(<ControllerDialog onClose={() => undefined} />);
    expect(screen.getByText(/OSC \/pause \(saved; OSC input is not available yet\)/)).toBeInTheDocument();
  });
});
