import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  getDefaultParams,
  getOperatorDefinition,
  type NodeKind,
} from '../graph';
import { NodeParameterControls } from './NodeParameterControls';

function renderControls(kind: NodeKind) {
  const definition = getOperatorDefinition(kind);
  const props = {
    nodeId: `${kind}-1`,
    definition,
    params: getDefaultParams(kind),
    onParamChange: vi.fn(),
    onGestureStart: vi.fn(),
    onGestureEnd: vi.fn(),
    onSelect: vi.fn(),
  };
  render(<NodeParameterControls {...props} />);
  return props;
}

describe('NodeParameterControls', () => {
  it('edits gradient RGB together without changing alpha and exposes stop controls', () => {
    const props = renderControls('gradient');
    const color = screen.getByLabelText('Gradient Stop 1 Color');
    fireEvent.focus(color);
    fireEvent.change(color, { target: { value: '#ff0080' } });
    fireEvent.blur(color);
    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
    expect(props.onParamChange.mock.calls).toEqual([
      ['gradient-1', 'stop1Red', 1], ['gradient-1', 'stop1Green', 0], ['gradient-1', 'stop1Blue', 128 / 255],
    ]);
    fireEvent.change(screen.getByRole('slider', { name: 'Gradient Stop 1 Alpha' }), { target: { value: '0.35' } });
    expect(props.onParamChange).toHaveBeenLastCalledWith('gradient-1', 'stop1Alpha', 0.35);
    expect(screen.getByRole('button', { name: 'Remove last color stop' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add color stop' }));
    expect(props.onParamChange).toHaveBeenCalledWith('gradient-1', 'stop3Position', 0.5);
    expect(props.onParamChange).toHaveBeenLastCalledWith('gradient-1', 'stopCount', 3);
  });
  it('commits a typed gradient stop position and alpha percentage', () => {
    const props = renderControls('gradient');
    const position = screen.getByRole('textbox', {
      name: 'Gradient Stop 1 Position value',
    });
    expect(position).toHaveValue('0%');
    fireEvent.change(position, { target: { value: '25%' } });
    fireEvent.keyDown(position, { key: 'Enter' });
    expect(props.onParamChange).toHaveBeenCalledWith(
      'gradient-1',
      'stop1Position',
      0.25,
    );

    const alpha = screen.getByRole('textbox', {
      name: 'Gradient Stop 1 Alpha value',
    });
    fireEvent.change(alpha, { target: { value: '35%' } });
    fireEvent.keyDown(alpha, { key: 'Enter' });
    expect(props.onParamChange).toHaveBeenCalledWith(
      'gradient-1',
      'stop1Alpha',
      0.35,
    );
  });

  it('renders every numeric value as a compact node-safe slider', () => {
    renderControls('oscillator');

    expect(
      screen.getByRole('group', { name: 'Oscillator parameters' }),
    ).toBeVisible();
    const sliders = screen.getAllByRole('slider');
    expect(sliders).toHaveLength(4);
    expect(sliders[0]).toHaveClass('nodrag', 'nopan', 'nowheel');
    expect(screen.getByRole('combobox', { name: 'Oscillator Waveform' })).toBeVisible();
  });

  it('bounds the gradient editor at eight stops and preserves every alpha control', () => {
    const props = {
      nodeId: 'gradient-1', definition: getOperatorDefinition('gradient'),
      params: { ...getDefaultParams('gradient'), stopCount: 8 },
      onParamChange: vi.fn(), onGestureStart: vi.fn(), onGestureEnd: vi.fn(),
    };
    render(<NodeParameterControls {...props} />);
    expect(screen.getByRole('button', { name: 'Add color stop' })).toBeDisabled();
    expect(screen.getAllByLabelText(/Gradient Stop \d Color/)).toHaveLength(8);
    expect(screen.getByRole('slider', { name: 'Gradient Stop 8 Alpha' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Remove last color stop' }));
    expect(props.onParamChange).toHaveBeenCalledWith('gradient-1', 'stopCount', 7);
  });

  it('updates a numeric parameter inside one undo gesture', () => {
    const props = renderControls('oscillator');
    const slider = screen.getByRole('slider', { name: 'Oscillator Frequency' });

    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: '2.5' } });
    fireEvent.pointerUp(slider);

    expect(props.onSelect).toHaveBeenCalled();
    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onParamChange).toHaveBeenCalledWith(
      'oscillator-1',
      'frequency',
      2.5,
    );
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });

  it('commits a typed numeric value clamped and snapped to the step', () => {
    const props = renderControls('oscillator');
    const valueInput = screen.getByRole('textbox', {
      name: 'Oscillator Frequency value',
    });

    fireEvent.focus(valueInput);
    fireEvent.change(valueInput, { target: { value: '2.567' } });
    fireEvent.blur(valueInput);

    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onParamChange).toHaveBeenCalledWith(
      'oscillator-1',
      'frequency',
      2.57,
    );
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });

  it('reverts the typed value when it is out of range or unparsable', () => {
    const props = renderControls('oscillator');
    const valueInput = screen.getByRole('textbox', {
      name: 'Oscillator Frequency value',
    });

    fireEvent.focus(valueInput);
    fireEvent.change(valueInput, { target: { value: '999' } });
    fireEvent.blur(valueInput);
    expect(props.onParamChange).toHaveBeenCalledWith(
      'oscillator-1',
      'frequency',
      8,
    );

    fireEvent.focus(valueInput);
    fireEvent.change(valueInput, { target: { value: 'abc' } });
    fireEvent.blur(valueInput);
    expect(props.onParamChange).toHaveBeenCalledTimes(1);
    expect(valueInput).toHaveValue('0.12');
  });

  it('gives each analysis band a draggable frequency and Q handle beside its sliders', () => {
    const props = renderControls('audioSpectrum');

    for (const band of ['Bass', 'Mid', 'Treble']) {
      expect(
        screen.getByRole('button', {
          name: `Audio Spectrum ${band} frequency and Q`,
        }),
      ).toBeVisible();
      expect(
        screen.getByRole('slider', { name: `Audio Spectrum ${band} Hz` }),
      ).toBeVisible();
      expect(
        screen.getByRole('slider', { name: `Audio Spectrum ${band} Q` }),
      ).toBeVisible();
    }

    const handle = screen.getByRole('button', {
      name: 'Audio Spectrum Treble frequency and Q',
    });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    fireEvent.keyUp(handle, { key: 'ArrowUp' });

    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onParamChange).toHaveBeenCalledWith(
      'audioSpectrum-1',
      'trebleQ',
      0.75,
    );
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });

  it('exposes enumerated node values as compact selects', async () => {
    const user = userEvent.setup();
    const props = renderControls('videoInput');

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Video Input Fit' }),
      'contain',
    );

    expect(props.onParamChange).toHaveBeenCalledWith(
      'videoInput-1',
      'fit',
      'contain',
    );
  });

  it('keeps multiline drafts on blur and applies them in one undo gesture', () => {
    const props = renderControls('aiPrompt');
    const prompt = screen.getByRole('textbox', { name: 'AI Chat Prompt' });

    fireEvent.focus(prompt);
    fireEvent.change(prompt, {
      target: { value: 'Amber light folding through glass' },
    });
    fireEvent.blur(prompt);

    expect(prompt).toHaveAttribute('maxlength', '4000');
    expect(props.onSelect).toHaveBeenCalled();
    expect(props.onParamChange).not.toHaveBeenCalled();
    expect(props.onGestureStart).not.toHaveBeenCalled();
    expect(prompt).toHaveValue('Amber light folding through glass');
    fireEvent.click(screen.getByRole('button', { name: 'Apply AI Chat Prompt' }));
    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onParamChange).toHaveBeenCalledWith(
      'aiPrompt-1',
      'text',
      'Amber light folding through glass',
    );
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });

  it('renders the complete beat clock as live in-node sliders', () => {
    renderControls('beatClock');

    expect(screen.getByRole('slider', { name: 'Beat Clock BPM' })).toBeVisible();
    expect(
      screen.getByRole('slider', { name: 'Beat Clock Beats / bar' }),
    ).toBeVisible();
    expect(
      screen.getByRole('slider', { name: 'Beat Clock Pulse width' }),
    ).toBeVisible();
    expect(
      screen.getByRole('slider', { name: 'Beat Clock Beat offset' }),
    ).toBeVisible();
  });

  it('maps a two-axis pointer gesture to normalized X and Y values', () => {
    const props = renderControls('xyPad');
    const pad = screen.getByRole('button', { name: 'XY Pad Position' });
    expect(screen.getByRole('slider', { name: 'XY Pad X' })).toBeVisible();
    expect(screen.getByRole('slider', { name: 'XY Pad Y' })).toBeVisible();
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({
      bottom: 120,
      height: 100,
      left: 20,
      right: 220,
      top: 20,
      width: 200,
      x: 20,
      y: 20,
      toJSON: () => ({}),
    });
    Object.assign(pad, {
      setPointerCapture: vi.fn(),
      hasPointerCapture: vi.fn(() => true),
      releasePointerCapture: vi.fn(),
    });

    fireEvent.pointerDown(pad, {
      button: 0,
      clientX: 60,
      clientY: 40,
      pointerId: 7,
    });
    fireEvent.pointerMove(pad, {
      clientX: 180,
      clientY: 100,
      pointerId: 7,
    });
    fireEvent.pointerUp(pad, {
      button: 0,
      clientX: 180,
      clientY: 100,
      pointerId: 7,
    });

    expect(props.onSelect).toHaveBeenCalled();
    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onParamChange).toHaveBeenCalledWith('xyPad-1', 'x', 0.8);
    expect(props.onParamChange).toHaveBeenCalledWith('xyPad-1', 'y', 0.2);
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });

  it('supports fine and coarse keyboard changes on the two-axis surface', () => {
    const props = renderControls('xyPad');
    const pad = screen.getByRole('button', { name: 'XY Pad Position' });

    fireEvent.keyDown(pad, { key: 'ArrowRight' });
    fireEvent.keyUp(pad, { key: 'ArrowRight' });
    fireEvent.keyDown(pad, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyUp(pad, { key: 'ArrowUp', shiftKey: true });

    expect(props.onParamChange).toHaveBeenCalledWith('xyPad-1', 'x', 0.51);
    expect(props.onParamChange).toHaveBeenCalledWith('xyPad-1', 'y', 0.6);
    expect(props.onGestureStart).toHaveBeenCalledTimes(2);
    expect(props.onGestureEnd).toHaveBeenCalledTimes(2);
  });

  it('keeps a multi-key XY edit inside one undo gesture', () => {
    const props = renderControls('xyPad');
    const pad = screen.getByRole('button', { name: 'XY Pad Position' });

    fireEvent.keyDown(pad, { key: 'ArrowRight' });
    fireEvent.keyDown(pad, { key: 'ArrowUp' });
    fireEvent.keyUp(pad, { key: 'ArrowRight' });
    expect(props.onGestureEnd).not.toHaveBeenCalled();
    fireEvent.keyDown(pad, { key: 'ArrowUp', repeat: true });
    fireEvent.keyUp(pad, { key: 'ArrowUp' });

    expect(props.onGestureStart).toHaveBeenCalledOnce();
    expect(props.onGestureEnd).toHaveBeenCalledOnce();
  });
});
