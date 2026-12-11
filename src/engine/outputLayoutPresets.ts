import type { OutputLayout, SurfaceLayout } from '../store/contracts';
import type { ScreenBinding } from './presentationWindow';
import { createMeshWarp, MAX_OUTPUT_DIMENSION } from './surfaceLayout';

export const OUTPUT_LAYOUT_PRESETS = [
  {
    id: 'single-projector',
    title: 'Single Projector',
    description: 'Full-frame output for one projector on the secondary display.',
  },
] as const;

export type OutputLayoutPresetId = (typeof OUTPUT_LAYOUT_PRESETS)[number]['id'];

function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function findSecondaryScreen(
  screens: readonly ScreenBinding[],
): ScreenBinding | undefined {
  return screens.find((screen) => !screen.isPrimary);
}

function createSurface(outputId: string, sourceNodeId: string): SurfaceLayout {
  return {
    id: uniqueId('surface'),
    sourceNodeId,
    sourceUvRegion: { u0: 0, v0: 0, u1: 1, v1: 1 },
    warp: createMeshWarp(3, 3),
    maskPaths: [],
    outputId,
    layerIndex: 0,
    visible: true,
    blend: 'normal',
    opacity: 1,
  };
}

export function createOutputLayoutPreset(
  id: OutputLayoutPresetId,
  sourceNodeId: string,
  screens: readonly ScreenBinding[] = [],
): OutputLayout {
  if (id !== 'single-projector') {
    throw new RangeError('Unknown output layout preset.');
  }

  const outputId = uniqueId('output');
  const secondaryScreen = findSecondaryScreen(screens);
  const screenDimension = (value: number | undefined, fallback: number) =>
    Math.min(
      MAX_OUTPUT_DIMENSION,
      Math.max(1, Math.round(value && value > 0 ? value : fallback)),
    );

  return {
    id: outputId,
    name: 'Projector — Secondary Display',
    width: screenDimension(secondaryScreen?.width, 1920),
    height: screenDimension(secondaryScreen?.height, 1080),
    layoutX: 0,
    layoutY: 0,
    surfaces: [createSurface(outputId, sourceNodeId)],
  };
}
