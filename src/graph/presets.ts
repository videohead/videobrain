import { createDefaultGraph } from './defaultGraph';
import { DATA_PRESETS, DATA_PRESET_FACTORIES } from './dataPresets';
import { SCENE_3D_PRESETS, SCENE_3D_PRESET_FACTORIES } from './scene3dPresets';
import { EVENT_PRESETS, EVENT_PRESET_FACTORIES } from './eventPresets';
import { FRAME_EFFECT_PRESETS, FRAME_EFFECT_PRESET_FACTORIES } from './frameEffectPresets';
import { createGraphNode } from './model';
import {
  GRAPH_SCHEMA_VERSION,
  type GraphDocument,
  type GraphEdge,
  type GraphNode,
} from './types';

export const GRAPH_PRESETS = [
  {
    id: 'blank',
    title: 'Blank Canvas',
    description: 'An empty graph ready for your own nodes.',
  },
  {
    id: 'single-projector',
    title: 'Single Projector',
    description:
      'A full-frame visual and output layout for one projector on a secondary display.',
  },
  {
    id: 'full-studio',
    title: 'Full Studio',
    description: 'A broad built-in tour of signals, visuals, and models.',
  },
  ...DATA_PRESETS,
  ...SCENE_3D_PRESETS,
  ...EVENT_PRESETS,
  ...FRAME_EFFECT_PRESETS,
  { id: 'color-channel-lab', title: 'Color & Channel Lab', description: 'Remap levels, adjust HSV/HSL, shuffle channels, and key luminance over a background.' },
  { id: 'keyed-camera', title: 'Keyed Camera', description: 'Key a procedural green screen first, then explicitly switch to an opt-in camera.' },
  { id: 'displacement-map-lab', title: 'Displacement Map Lab', description: 'Use a seeded red/green noise field to displace a gradient before extracting edges.' },
  { id: 'pattern-mix-lab', title: 'Pattern & Mix Lab', description: 'Pixelate and fold a field, then crossfade it with a second source using a slow control.' },
  {
    id: 'shape-studio',
    title: 'Shape Studio',
    description: 'Layer GPU primitives with editable vector artwork and imported SVG.',
  },
  {
    id: 'gradient-lab',
    title: 'Gradient Lab',
    description: 'Explore multi-stop color and alpha in linear, radial, and conic gradients.',
  },
  {
    id: 'poster-maker',
    title: 'Poster Maker',
    description: 'Lay out live, wrapped text over a multi-stop gradient.',
  },
  {
    id: 'noise-lab',
    title: 'Noise Lab',
    description: 'Compare seeded value, simplex, cellular, curl, and fractal textures.',
  },
  {
    id: 'shader-lab',
    title: 'Shader Lab',
    description: 'Apply bounded GLSL and patch a declared uniform into a custom GPU source.',
  },
  {
    id: 'beat-color',
    title: 'Beat-Synced Color',
    description: 'Tempo, oscillator, warp, and trails in one rhythmic visual.',
  },
  {
    id: 'spiral-feedback-lab',
    title: 'Spiral Feedback Lab',
    description: 'Rotate and zoom retained frames into a vivid recursive spiral.',
  },
  {
    id: 'two-world-mixer',
    title: 'Two-World Mixer',
    description: 'Blend Flow Field and Cells with an animated mix control.',
  },
  {
    id: 'control-math',
    title: 'Control Math',
    description: 'Constant × Oscillator → Math → Map Range drives a two-source mix.',
  },
  {
    id: 'smooth-pointer',
    title: 'Smooth Pointer',
    description: 'Map and smooth pointer motion before it moves a Transform 2D.',
  },
  {
    id: 'transform-playground',
    title: 'Transform Playground',
    description: 'Use XY Pad, mapped rotation, and scale to explore Transform 2D.',
  },
  {
    id: 'mask-composite-lab',
    title: 'Mask & Composite Lab',
    description: 'Build a soft animated matte, apply it, and layer the result over color.',
  },
  {
    id: 'beat-switcher',
    title: 'Beat Switcher',
    description: 'Step through four visual sources over each tempo-locked bar.',
  },
  {
    id: 'live-cut-lab',
    title: 'Live Cut Lab',
    description:
      'Shuffle four sources with a slow Strobe accent (flashing imagery).',
  },
  {
    id: 'audio-soft-focus',
    title: 'Audio Soft Focus',
    description: 'Map demo or microphone energy into a clearly visible blur radius.',
  },
  {
    id: 'pointer-bend',
    title: 'Pointer Bend',
    description: 'Move and click over the monitor to shape a flowing image.',
  },
  {
    id: 'mic-pulse-trails',
    title: 'Mic Pulse Trails',
    description: 'Audio energy drives color and feedback once the microphone starts.',
  },
  {
    id: 'audio-beat-pulse',
    title: 'Audio Beat Pulse',
    description:
      'Bass impulses trigger an envelope and an inferred beat clock (optional microphone).',
  },
  {
    id: 'camera-dream',
    title: 'Camera Dream',
    description: 'Mix an opt-in camera with a visible procedural fallback.',
  },
  {
    id: 'prompted-preview',
    title: 'Prompted Visual Preview',
    description: 'A ready-to-connect prompt and model preview frame path.',
  },
  {
    id: 'file-preview',
    title: 'Local File Preview',
    description:
      'Display a file from this browser session and warp it with its own bass content.',
  },
  {
    id: 'network-video',
    title: 'Network Video',
    description: 'Connect an HLS, MPEG-DASH, or WebRTC WHEP endpoint through a frame transform.',
  },
  {
    id: 'comfy-generate',
    title: 'ComfyUI Generate',
    description:
      'Queue an allowlisted ComfyUI workflow on your own server and display the result.',
  },
  {
    id: 'projection-mapping-lab',
    title: 'Projection Mapping Lab',
    description:
      'Keystone and quad-warp procedural visuals onto target surfaces.',
  },
  {
    id: 'live-source-select',
    title: 'Live Source Selector',
    description:
      'Switch between multi-source visual feeds with tactile or trigger control.',
  },
] as const;

export type GraphPresetId = (typeof GRAPH_PRESETS)[number]['id'];
export type GraphPreset = (typeof GRAPH_PRESETS)[number];

export const FOUNDATION_NODE_EXAMPLES = {
  constant: ['control-math', 'transform-playground'],
  math: ['control-math'],
  mapRange: ['control-math', 'smooth-pointer', 'transform-playground'],
  smooth: ['smooth-pointer'],
  transform2d: ['smooth-pointer', 'transform-playground'],
} as const satisfies Record<
  'constant' | 'math' | 'mapRange' | 'smooth' | 'transform2d',
  readonly GraphPresetId[]
>;

export const NODE_EXAMPLES = {
  ...FOUNDATION_NODE_EXAMPLES,
  chromaticAberration: ['prism-glow-lab', 'infinity-mirror-lab'],
  instance3d: ['instance-glb-stage'],
  bloom: ['prism-glow-lab'],
  scanlines: ['prism-glow-lab'],
  liquidMorph: ['liquid-surface-lab'],
  liquidMetaballs: ['liquid-surface-lab'],
  particleTransition: ['particle-transition-lab'],
  levels: ['color-channel-lab'],
  hsv: ['color-channel-lab'],
  channelShuffle: ['color-channel-lab'],
  lumaKey: ['color-channel-lab'],
  chromaKey: ['keyed-camera'],
  displace: ['displacement-map-lab'],
  edge: ['displacement-map-lab'],
  pixelate: ['pattern-mix-lab'],
  kaleidoscope: ['pattern-mix-lab'],
  crossfade: ['pattern-mix-lab'],
  shape: ['shape-studio'],
  gradient: ['gradient-lab'],
  text: ['poster-maker'],
  noise: ['noise-lab'],
  vectorShape: ['shape-studio'],
  solid: ['mask-composite-lab'],
  threshold: ['mask-composite-lab'],
  mask: ['mask-composite-lab'],
  composite: ['mask-composite-lab'],
  frameSwitch: ['beat-switcher'],
  sourceSelector: ['live-source-select'],
  projectorMapping: ['projection-mapping-lab'],
  blur: ['audio-soft-focus'],
  feedbackSpiral: ['spiral-feedback-lab'],
  autoSelector: ['live-cut-lab'],
  strobe: ['live-cut-lab'],
  file: ['file-preview'],
  networkVideo: ['network-video'],
  audioOutput: ['file-preview'],
  audioMixer: ['file-preview'],
  audioSpectrum: ['audio-beat-pulse'],
  audioTrigger: ['audio-beat-pulse'],
  audioBeat: ['audio-beat-pulse'],
} as const satisfies Record<
  | 'chromaticAberration' | 'bloom' | 'scanlines' | 'liquidMorph' | 'liquidMetaballs' | 'particleTransition'
  | 'instance3d'
  | 'levels' | 'hsv' | 'channelShuffle' | 'lumaKey' | 'chromaKey'
  | 'displace' | 'edge' | 'pixelate' | 'kaleidoscope' | 'crossfade'
  | 'constant'
  | 'math'
  | 'mapRange'
  | 'smooth'
  | 'transform2d'
  | 'solid'
  | 'shape'
  | 'gradient'
  | 'text'
  | 'noise'
  | 'vectorShape'
  | 'threshold'
  | 'mask'
  | 'composite'
  | 'frameSwitch'
  | 'sourceSelector'
  | 'projectorMapping'
  | 'blur'
  | 'feedbackSpiral'
  | 'autoSelector'
  | 'strobe'
  | 'file'
  | 'networkVideo'
  | 'audioOutput'
  | 'audioMixer'
  | 'audioSpectrum'
  | 'audioTrigger'
  | 'audioBeat',
  readonly GraphPresetId[]
>;

const edge = (
  id: string,
  sourceNodeId: string,
  sourcePortId: string,
  targetNodeId: string,
  targetPortId: string,
): GraphEdge => ({
  id,
  source: { nodeId: sourceNodeId, portId: sourcePortId },
  target: { nodeId: targetNodeId, portId: targetPortId },
});

function graph(nodes: GraphNode[], edges: GraphEdge[]): GraphDocument {
  return {
    schemaVersion: GRAPH_SCHEMA_VERSION,
    nodes,
    edges,
  };
}

function createBlankGraph(): GraphDocument {
  return graph([], []);
}

function createFilePreviewGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('file', { x: -240, y: 0 }, {}, 'file-input'),
      createGraphNode('audioMixer', { x: -40, y: 180 }, {}, 'file-mixer'),
      createGraphNode(
        'audioSpectrum',
        { x: 120, y: 320 },
        { gain: 2.4, floor: 0.04 },
        'file-spectrum',
      ),
      createGraphNode(
        'warp',
        { x: 120, y: 0 },
        { amount: 0.25, frequency: 7, speed: 0.3 },
        'file-warp',
      ),
      createGraphNode('display', { x: 360, y: 0 }, {}, 'file-display'),
      createGraphNode('audioOutput', { x: 120, y: 180 }, {}, 'file-audio'),
    ],
    [
      edge('file-input-warp', 'file-input', 'frame', 'file-warp', 'source'),
      edge('file-display', 'file-warp', 'frame', 'file-display', 'source'),
      edge('file-mixer', 'file-input', 'audio', 'file-mixer', 'source1'),
      edge('file-audio', 'file-mixer', 'audio', 'file-audio', 'audio'),
      edge('file-spectrum', 'file-mixer', 'audio', 'file-spectrum', 'audio'),
      edge('file-warp-amount', 'file-spectrum', 'bass', 'file-warp', 'amount'),
    ],
  );
}

function createBeatColorGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -540, y: -180 }, {}, 'beat-time'),
      createGraphNode(
        'beatClock',
        { x: -300, y: -260 },
        { bpm: 124, pulseWidth: 0.18 },
        'beat-clock',
      ),
      createGraphNode(
        'oscillator',
        { x: -300, y: -40 },
        { frequency: 1, waveform: 'triangle', amplitude: 0.8 },
        'beat-wave',
      ),
      createGraphNode(
        'plasma',
        { x: -60, y: -180 },
        { scale: 4.2, speed: 0.5, hue: 0.12 },
        'beat-field',
      ),
      createGraphNode(
        'warp',
        { x: 180, y: -180 },
        { amount: 0.4, frequency: 8, speed: 0.32 },
        'beat-warp',
      ),
      createGraphNode(
        'trails',
        { x: 420, y: -180 },
        { feedback: 0.82 },
        'beat-trails',
      ),
      createGraphNode('display', { x: 660, y: -180 }, {}, 'beat-display'),
    ],
    [
      edge('beat-time-clock', 'beat-time', 'value', 'beat-clock', 'time'),
      edge('beat-clock-wave', 'beat-clock', 'phase', 'beat-wave', 'phase'),
      edge('beat-time-field', 'beat-time', 'value', 'beat-field', 'time'),
      edge('beat-wave-field', 'beat-wave', 'value', 'beat-field', 'energy'),
      edge('beat-field-warp', 'beat-field', 'frame', 'beat-warp', 'source'),
      edge('beat-clock-warp', 'beat-clock', 'beat', 'beat-warp', 'amount'),
      edge('beat-warp-trails', 'beat-warp', 'frame', 'beat-trails', 'source'),
      edge(
        'beat-trails-display',
        'beat-trails',
        'frame',
        'beat-display',
        'source',
      ),
    ],
  );
}

function createSpiralFeedbackLabGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -720, y: -280 }, {}, 'spiral-lab-time'),
      createGraphNode(
        'cells',
        { x: -450, y: -180 },
        { scale: 9.2, speed: -0.14, contrast: 2.3 },
        'spiral-lab-cells',
      ),
      createGraphNode(
        'xyPad',
        { x: -450, y: 150 },
        { x: 0.46, y: 0.54 },
        'spiral-lab-center',
      ),
      createGraphNode(
        'feedbackSpiral',
        { x: -120, y: -100 },
        {
          feedback: 0.82,
          rotation: 42,
          zoom: 1.16,
          centerX: 0.46,
          centerY: 0.54,
        },
        'spiral-lab-feedback',
      ),
      createGraphNode(
        'colorGrade',
        { x: 220, y: -100 },
        { hue: 0.08, exposure: 0.08, contrast: 1.24, saturation: 1.55 },
        'spiral-lab-grade',
      ),
      createGraphNode(
        'display',
        { x: 520, y: -100 },
        {},
        'spiral-lab-display',
      ),
    ],
    [
      edge('spiral-lab-time-cells', 'spiral-lab-time', 'value', 'spiral-lab-cells', 'time'),
      edge('spiral-lab-cells-feedback', 'spiral-lab-cells', 'frame', 'spiral-lab-feedback', 'source'),
      edge('spiral-lab-center-x', 'spiral-lab-center', 'x', 'spiral-lab-feedback', 'centerX'),
      edge('spiral-lab-center-y', 'spiral-lab-center', 'y', 'spiral-lab-feedback', 'centerY'),
      edge('spiral-lab-feedback-grade', 'spiral-lab-feedback', 'frame', 'spiral-lab-grade', 'source'),
      edge('spiral-lab-grade-display', 'spiral-lab-grade', 'frame', 'spiral-lab-display', 'source'),
    ],
  );
}

function createTwoWorldMixerGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -500, y: -260 }, {}, 'mixer-time'),
      createGraphNode(
        'oscillator',
        { x: -260, y: -260 },
        { frequency: 0.08, amplitude: 1, offset: 0 },
        'mixer-wave',
      ),
      createGraphNode(
        'plasma',
        { x: -500, y: 20 },
        { scale: 5.8, hue: -0.08 },
        'mixer-field',
      ),
      createGraphNode(
        'cells',
        { x: -260, y: 20 },
        { scale: 9.5, contrast: 1.8 },
        'mixer-cells',
      ),
      createGraphNode(
        'blend',
        { x: 0, y: 20 },
        { mode: 'normal', mix: 0.5 },
        'mixer-blend',
      ),
      createGraphNode(
        'colorGrade',
        { x: 260, y: 20 },
        { saturation: 1.45, contrast: 1.2 },
        'mixer-grade',
      ),
      createGraphNode('display', { x: 520, y: 20 }, {}, 'mixer-display'),
    ],
    [
      edge('mixer-time-wave', 'mixer-time', 'value', 'mixer-wave', 'phase'),
      edge('mixer-time-field', 'mixer-time', 'value', 'mixer-field', 'time'),
      edge('mixer-time-cells', 'mixer-time', 'value', 'mixer-cells', 'time'),
      edge('mixer-field-blend', 'mixer-field', 'frame', 'mixer-blend', 'a'),
      edge('mixer-cells-blend', 'mixer-cells', 'frame', 'mixer-blend', 'b'),
      edge('mixer-wave-blend', 'mixer-wave', 'value', 'mixer-blend', 'mix'),
      edge('mixer-blend-grade', 'mixer-blend', 'frame', 'mixer-grade', 'source'),
      edge(
        'mixer-grade-display',
        'mixer-grade',
        'frame',
        'mixer-display',
        'source',
      ),
    ],
  );
}

function createControlMathGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -720, y: -260 }, {}, 'control-math-time'),
      createGraphNode(
        'oscillator',
        { x: -470, y: -280 },
        { frequency: 0.12, waveform: 'sine', amplitude: 1, offset: 0 },
        'control-math-wave',
      ),
      createGraphNode(
        'constant',
        { x: -470, y: -30 },
        { value: 0.72 },
        'control-math-constant',
      ),
      createGraphNode(
        'math',
        { x: -210, y: -170 },
        { operation: 'multiply' },
        'control-math-multiply',
      ),
      createGraphNode(
        'mapRange',
        { x: 40, y: -170 },
        {
          inMin: 0,
          inMax: 0.72,
          outMin: 0,
          outMax: 1,
          boundary: 'clamp',
        },
        'control-math-map',
      ),
      createGraphNode(
        'plasma',
        { x: -210, y: 120 },
        { scale: 5.2, speed: 0.25, hue: -0.12 },
        'control-math-field',
      ),
      createGraphNode(
        'cells',
        { x: 40, y: 120 },
        { scale: 8.8, speed: 0.34, contrast: 1.6 },
        'control-math-cells',
      ),
      createGraphNode(
        'blend',
        { x: 300, y: 90 },
        { mode: 'normal', mix: 0.5 },
        'control-math-blend',
      ),
      createGraphNode(
        'colorGrade',
        { x: 560, y: 90 },
        { saturation: 1.35, contrast: 1.12 },
        'control-math-grade',
      ),
      createGraphNode('display', { x: 820, y: 90 }, {}, 'control-math-display'),
    ],
    [
      edge('control-math-time-wave', 'control-math-time', 'value', 'control-math-wave', 'phase'),
      edge('control-math-wave-a', 'control-math-wave', 'value', 'control-math-multiply', 'a'),
      edge('control-math-constant-b', 'control-math-constant', 'value', 'control-math-multiply', 'b'),
      edge('control-math-result-map', 'control-math-multiply', 'value', 'control-math-map', 'value'),
      edge('control-math-map-mix', 'control-math-map', 'value', 'control-math-blend', 'mix'),
      edge('control-math-time-field', 'control-math-time', 'value', 'control-math-field', 'time'),
      edge('control-math-time-cells', 'control-math-time', 'value', 'control-math-cells', 'time'),
      edge('control-math-field-blend', 'control-math-field', 'frame', 'control-math-blend', 'a'),
      edge('control-math-cells-blend', 'control-math-cells', 'frame', 'control-math-blend', 'b'),
      edge('control-math-blend-grade', 'control-math-blend', 'frame', 'control-math-grade', 'source'),
      edge('control-math-grade-display', 'control-math-grade', 'frame', 'control-math-display', 'source'),
    ],
  );
}

function createSmoothPointerGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -620, y: -260 }, {}, 'smooth-pointer-time'),
      createGraphNode('pointer', { x: -620, y: 130 }, {}, 'smooth-pointer-input'),
      createGraphNode(
        'mapRange',
        { x: -340, y: 150 },
        { inMin: 0, inMax: 1, outMin: -0.72, outMax: 0.72, boundary: 'clamp' },
        'smooth-pointer-map',
      ),
      createGraphNode(
        'smooth',
        { x: -70, y: 150 },
        { rise: 0.18, fall: 0.35, initial: 0 },
        'smooth-pointer-slew',
      ),
      createGraphNode(
        'plasma',
        { x: -340, y: -170 },
        { scale: 5.8, speed: 0.24, hue: 0.08 },
        'smooth-pointer-field',
      ),
      createGraphNode(
        'transform2d',
        { x: 220, y: -90 },
        { scale: 1.12, edgeMode: 'mirror' },
        'smooth-pointer-transform',
      ),
      createGraphNode(
        'colorGrade',
        { x: 500, y: -90 },
        { saturation: 1.3, contrast: 1.14 },
        'smooth-pointer-grade',
      ),
      createGraphNode('display', { x: 770, y: -90 }, {}, 'smooth-pointer-display'),
    ],
    [
      edge('smooth-pointer-time-field', 'smooth-pointer-time', 'value', 'smooth-pointer-field', 'time'),
      edge('smooth-pointer-x-map', 'smooth-pointer-input', 'x', 'smooth-pointer-map', 'value'),
      edge('smooth-pointer-map-slew', 'smooth-pointer-map', 'value', 'smooth-pointer-slew', 'value'),
      edge('smooth-pointer-slew-transform', 'smooth-pointer-slew', 'value', 'smooth-pointer-transform', 'x'),
      edge('smooth-pointer-field-transform', 'smooth-pointer-field', 'frame', 'smooth-pointer-transform', 'source'),
      edge('smooth-pointer-transform-grade', 'smooth-pointer-transform', 'frame', 'smooth-pointer-grade', 'source'),
      edge('smooth-pointer-grade-display', 'smooth-pointer-grade', 'frame', 'smooth-pointer-display', 'source'),
    ],
  );
}

function createTransformPlaygroundGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -760, y: -300 }, {}, 'transform-play-time'),
      createGraphNode(
        'oscillator',
        { x: -500, y: -320 },
        { frequency: 0.06, waveform: 'sine', amplitude: 1, offset: 0 },
        'transform-play-wave',
      ),
      createGraphNode(
        'mapRange',
        { x: -230, y: -300 },
        { inMin: 0, inMax: 1, outMin: -35, outMax: 35, boundary: 'clamp' },
        'transform-play-rotation',
      ),
      createGraphNode(
        'xyPad',
        { x: -760, y: 40 },
        { x: 0.5, y: 0.5 },
        'transform-play-pad',
      ),
      createGraphNode(
        'mapRange',
        { x: -500, y: 20 },
        { inMin: 0, inMax: 1, outMin: -0.55, outMax: 0.55, boundary: 'clamp' },
        'transform-play-map-x',
      ),
      createGraphNode(
        'mapRange',
        { x: -500, y: 260 },
        { inMin: 0, inMax: 1, outMin: -0.55, outMax: 0.55, boundary: 'clamp' },
        'transform-play-map-y',
      ),
      createGraphNode(
        'constant',
        { x: -230, y: 260 },
        { value: 1.12 },
        'transform-play-scale',
      ),
      createGraphNode(
        'plasma',
        { x: -230, y: -20 },
        { scale: 4.8, speed: 0.28, hue: -0.16 },
        'transform-play-field',
      ),
      createGraphNode(
        'transform2d',
        { x: 70, y: -20 },
        { edgeMode: 'mirror' },
        'transform-play-transform',
      ),
      createGraphNode('display', { x: 380, y: -20 }, {}, 'transform-play-display'),
    ],
    [
      edge('transform-play-time-wave', 'transform-play-time', 'value', 'transform-play-wave', 'phase'),
      edge('transform-play-wave-rotation', 'transform-play-wave', 'value', 'transform-play-rotation', 'value'),
      edge('transform-play-time-field', 'transform-play-time', 'value', 'transform-play-field', 'time'),
      edge('transform-play-pad-map-x', 'transform-play-pad', 'x', 'transform-play-map-x', 'value'),
      edge('transform-play-pad-map-y', 'transform-play-pad', 'y', 'transform-play-map-y', 'value'),
      edge('transform-play-map-x-transform', 'transform-play-map-x', 'value', 'transform-play-transform', 'x'),
      edge('transform-play-map-y-transform', 'transform-play-map-y', 'value', 'transform-play-transform', 'y'),
      edge('transform-play-rotation-transform', 'transform-play-rotation', 'value', 'transform-play-transform', 'rotation'),
      edge('transform-play-scale-transform', 'transform-play-scale', 'value', 'transform-play-transform', 'scale'),
      edge('transform-play-field-transform', 'transform-play-field', 'frame', 'transform-play-transform', 'source'),
      edge('transform-play-transform-display', 'transform-play-transform', 'frame', 'transform-play-display', 'source'),
    ],
  );
}

function createMaskCompositeLabGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -820, y: -260 }, {}, 'mask-lab-time'),
      createGraphNode(
        'solid',
        { x: -540, y: -460 },
        { red: 0.035, green: 0.02, blue: 0.12, alpha: 1 },
        'mask-lab-background',
      ),
      createGraphNode(
        'plasma',
        { x: -540, y: -160 },
        { scale: 4.2, speed: 0.2, energy: 0.48, hue: 0.16 },
        'mask-lab-source',
      ),
      createGraphNode(
        'cells',
        { x: -540, y: 180 },
        { scale: 7.6, speed: 0.13, contrast: 1.8 },
        'mask-lab-matte-source',
      ),
      createGraphNode(
        'threshold',
        { x: -260, y: 180 },
        { channel: 'luminance', level: 0.5, softness: 0.12, invert: 'off' },
        'mask-lab-threshold',
      ),
      createGraphNode(
        'mask',
        { x: 20, y: -80 },
        { channel: 'luminance', amount: 1, invert: 'off' },
        'mask-lab-mask',
      ),
      createGraphNode(
        'composite',
        { x: 300, y: -220 },
        { operation: 'sourceOver', opacity: 0.94 },
        'mask-lab-composite',
      ),
      createGraphNode(
        'display',
        { x: 600, y: -220 },
        {},
        'mask-lab-display',
      ),
    ],
    [
      edge('mask-lab-time-source', 'mask-lab-time', 'value', 'mask-lab-source', 'time'),
      edge('mask-lab-time-matte', 'mask-lab-time', 'value', 'mask-lab-matte-source', 'time'),
      edge('mask-lab-matte-threshold', 'mask-lab-matte-source', 'frame', 'mask-lab-threshold', 'source'),
      edge('mask-lab-source-mask', 'mask-lab-source', 'frame', 'mask-lab-mask', 'source'),
      edge('mask-lab-threshold-mask', 'mask-lab-threshold', 'frame', 'mask-lab-mask', 'mask'),
      edge('mask-lab-background-composite', 'mask-lab-background', 'frame', 'mask-lab-composite', 'background'),
      edge('mask-lab-mask-composite', 'mask-lab-mask', 'frame', 'mask-lab-composite', 'foreground'),
      edge('mask-lab-composite-display', 'mask-lab-composite', 'frame', 'mask-lab-display', 'source'),
    ],
  );
}

function createBeatSwitcherGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -820, y: -420 }, {}, 'beat-switch-time'),
      createGraphNode(
        'beatClock',
        { x: -540, y: -440 },
        { bpm: 120, beatsPerBar: 4, pulseWidth: 0.12, offset: 0 },
        'beat-switch-clock',
      ),
      createGraphNode(
        'mapRange',
        { x: -260, y: -440 },
        { inMin: 0, inMax: 1, outMin: -0.5, outMax: 3.5, boundary: 'clamp' },
        'beat-switch-map',
      ),
      createGraphNode(
        'plasma',
        { x: -540, y: -160 },
        { scale: 3.2, speed: 0.18, energy: 0.42, hue: -0.32 },
        'beat-switch-a',
      ),
      createGraphNode(
        'cells',
        { x: -540, y: 80 },
        { scale: 5.4, speed: -0.16, contrast: 2.3 },
        'beat-switch-b',
      ),
      createGraphNode(
        'plasma',
        { x: -260, y: -160 },
        { scale: 8.2, speed: -0.28, energy: 0.72, hue: 0.34 },
        'beat-switch-c',
      ),
      createGraphNode(
        'cells',
        { x: -260, y: 80 },
        { scale: 15.5, speed: 0.34, contrast: 1.45 },
        'beat-switch-d',
      ),
      createGraphNode(
        'frameSwitch',
        { x: 60, y: -100 },
        { index: 0 },
        'beat-switch-router',
      ),
      createGraphNode(
        'display',
        { x: 370, y: -100 },
        {},
        'beat-switch-display',
      ),
    ],
    [
      edge('beat-switch-time-clock', 'beat-switch-time', 'value', 'beat-switch-clock', 'time'),
      edge('beat-switch-clock-map', 'beat-switch-clock', 'bar', 'beat-switch-map', 'value'),
      edge('beat-switch-map-router', 'beat-switch-map', 'value', 'beat-switch-router', 'index'),
      edge('beat-switch-time-a', 'beat-switch-time', 'value', 'beat-switch-a', 'time'),
      edge('beat-switch-time-b', 'beat-switch-time', 'value', 'beat-switch-b', 'time'),
      edge('beat-switch-time-c', 'beat-switch-time', 'value', 'beat-switch-c', 'time'),
      edge('beat-switch-time-d', 'beat-switch-time', 'value', 'beat-switch-d', 'time'),
      edge('beat-switch-a-router', 'beat-switch-a', 'frame', 'beat-switch-router', 'a'),
      edge('beat-switch-b-router', 'beat-switch-b', 'frame', 'beat-switch-router', 'b'),
      edge('beat-switch-c-router', 'beat-switch-c', 'frame', 'beat-switch-router', 'c'),
      edge('beat-switch-d-router', 'beat-switch-d', 'frame', 'beat-switch-router', 'd'),
      edge('beat-switch-router-display', 'beat-switch-router', 'frame', 'beat-switch-display', 'source'),
    ],
  );
}

function createLiveCutLabGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -980, y: -440 }, {}, 'live-cut-time'),
      createGraphNode(
        'autoSelector',
        { x: -700, y: -440 },
        { interval: 1.5, count: 4, order: 'shuffleBag', seed: 23 },
        'live-cut-selector',
      ),
      createGraphNode(
        'plasma',
        { x: -700, y: -170 },
        { scale: 3.1, speed: 0.22, energy: 0.42, hue: -0.34 },
        'live-cut-a',
      ),
      createGraphNode(
        'cells',
        { x: -700, y: 100 },
        { scale: 5.6, speed: -0.16, contrast: 2.35 },
        'live-cut-b',
      ),
      createGraphNode(
        'solid',
        { x: -410, y: -170 },
        { red: 0.94, green: 0.08, blue: 0.34, alpha: 1 },
        'live-cut-c',
      ),
      createGraphNode(
        'plasma',
        { x: -410, y: 100 },
        { scale: 9.4, speed: -0.31, energy: 0.78, hue: 0.34 },
        'live-cut-d',
      ),
      createGraphNode(
        'frameSwitch',
        { x: -90, y: -90 },
        { index: 0 },
        'live-cut-switch',
      ),
      createGraphNode(
        'strobe',
        { x: 230, y: -90 },
        { rate: 0.67, duty: 0.82, amount: true, closedMode: 'invert' },
        'live-cut-strobe',
      ),
      createGraphNode(
        'colorGrade',
        { x: 540, y: -90 },
        { hue: 0.02, exposure: 0, contrast: 1.12, saturation: 1.3 },
        'live-cut-grade',
      ),
      createGraphNode(
        'display',
        { x: 840, y: -90 },
        {},
        'live-cut-display',
      ),
    ],
    [
      edge('live-cut-time-selector', 'live-cut-time', 'value', 'live-cut-selector', 'position'),
      edge('live-cut-time-a', 'live-cut-time', 'value', 'live-cut-a', 'time'),
      edge('live-cut-time-b', 'live-cut-time', 'value', 'live-cut-b', 'time'),
      edge('live-cut-time-d', 'live-cut-time', 'value', 'live-cut-d', 'time'),
      edge('live-cut-a-switch', 'live-cut-a', 'frame', 'live-cut-switch', 'a'),
      edge('live-cut-b-switch', 'live-cut-b', 'frame', 'live-cut-switch', 'b'),
      edge('live-cut-c-switch', 'live-cut-c', 'frame', 'live-cut-switch', 'c'),
      edge('live-cut-d-switch', 'live-cut-d', 'frame', 'live-cut-switch', 'd'),
      edge('live-cut-selector-switch', 'live-cut-selector', 'index', 'live-cut-switch', 'index'),
      edge('live-cut-selector-strobe', 'live-cut-selector', 'phase', 'live-cut-strobe', 'phase'),
      edge('live-cut-switch-strobe', 'live-cut-switch', 'frame', 'live-cut-strobe', 'source'),
      edge('live-cut-strobe-grade', 'live-cut-strobe', 'frame', 'live-cut-grade', 'source'),
      edge('live-cut-grade-display', 'live-cut-grade', 'frame', 'live-cut-display', 'source'),
    ],
  );
}

function createAudioSoftFocusGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -620, y: -260 }, {}, 'soft-focus-time'),
      createGraphNode(
        'audioLevel',
        { x: -620, y: 120 },
        { gain: 2.4, floor: 0.025 },
        'soft-focus-audio',
      ),
      createGraphNode(
        'mapRange',
        { x: -330, y: 120 },
        { inMin: 0, inMax: 1, outMin: 0, outMax: 18, boundary: 'clamp' },
        'soft-focus-map',
      ),
      createGraphNode(
        'plasma',
        { x: -330, y: -180 },
        { scale: 7.4, speed: 0.22, energy: 0.5, hue: -0.08 },
        'soft-focus-field',
      ),
      createGraphNode(
        'blur',
        { x: -20, y: -120 },
        { radius: 4 },
        'soft-focus-blur',
      ),
      createGraphNode(
        'display',
        { x: 290, y: -120 },
        {},
        'soft-focus-display',
      ),
    ],
    [
      edge('soft-focus-time-field', 'soft-focus-time', 'value', 'soft-focus-field', 'time'),
      edge('soft-focus-audio-map', 'soft-focus-audio', 'value', 'soft-focus-map', 'value'),
      edge('soft-focus-map-blur', 'soft-focus-map', 'value', 'soft-focus-blur', 'radius'),
      edge('soft-focus-field-blur', 'soft-focus-field', 'frame', 'soft-focus-blur', 'source'),
      edge('soft-focus-blur-display', 'soft-focus-blur', 'frame', 'soft-focus-display', 'source'),
    ],
  );
}

function createPointerBendGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -500, y: -220 }, {}, 'pointer-time'),
      createGraphNode('pointer', { x: -500, y: 80 }, {}, 'pointer-input'),
      createGraphNode(
        'plasma',
        { x: -240, y: -120 },
        { scale: 6.5, speed: 0.22 },
        'pointer-field',
      ),
      createGraphNode(
        'warp',
        { x: 20, y: -120 },
        { frequency: 10, speed: 0.45 },
        'pointer-warp',
      ),
      createGraphNode(
        'colorGrade',
        { x: 280, y: -120 },
        { saturation: 1.35 },
        'pointer-grade',
      ),
      createGraphNode('display', { x: 540, y: -120 }, {}, 'pointer-display'),
    ],
    [
      edge('pointer-time-field', 'pointer-time', 'value', 'pointer-field', 'time'),
      edge(
        'pointer-field-warp',
        'pointer-field',
        'frame',
        'pointer-warp',
        'source',
      ),
      edge(
        'pointer-x-warp',
        'pointer-input',
        'x',
        'pointer-warp',
        'amount',
      ),
      edge(
        'pointer-warp-grade',
        'pointer-warp',
        'frame',
        'pointer-grade',
        'source',
      ),
      edge(
        'pointer-y-grade',
        'pointer-input',
        'y',
        'pointer-grade',
        'hue',
      ),
      edge(
        'pointer-held-grade',
        'pointer-input',
        'down',
        'pointer-grade',
        'saturation',
      ),
      edge(
        'pointer-grade-display',
        'pointer-grade',
        'frame',
        'pointer-display',
        'source',
      ),
    ],
  );
}

function createMicPulseTrailsGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -500, y: -220 }, {}, 'mic-time'),
      createGraphNode(
        'audioLevel',
        { x: -500, y: 80 },
        { gain: 2.2, floor: 0.03 },
        'mic-level',
      ),
      createGraphNode(
        'plasma',
        { x: -240, y: -120 },
        { scale: 4.8, speed: 0.4 },
        'mic-field',
      ),
      createGraphNode(
        'trails',
        { x: 20, y: -120 },
        { feedback: 0.9 },
        'mic-trails',
      ),
      createGraphNode(
        'colorGrade',
        { x: 280, y: -120 },
        { contrast: 1.25, saturation: 1.5 },
        'mic-grade',
      ),
      createGraphNode('display', { x: 540, y: -120 }, {}, 'mic-display'),
    ],
    [
      edge('mic-time-field', 'mic-time', 'value', 'mic-field', 'time'),
      edge('mic-level-field', 'mic-level', 'value', 'mic-field', 'energy'),
      edge('mic-field-trails', 'mic-field', 'frame', 'mic-trails', 'source'),
      edge('mic-level-trails', 'mic-level', 'value', 'mic-trails', 'feedback'),
      edge('mic-trails-grade', 'mic-trails', 'frame', 'mic-grade', 'source'),
      edge('mic-level-grade', 'mic-level', 'value', 'mic-grade', 'hue'),
      edge(
        'mic-grade-display',
        'mic-grade',
        'frame',
        'mic-display',
        'source',
      ),
    ],
  );
}

function createAudioBeatPulseGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -720, y: -240 }, {}, 'pulse-time'),
      createGraphNode(
        'audioLevel',
        { x: -980, y: 60 },
        { gain: 1.5, floor: 0.02 },
        'pulse-input',
      ),
      createGraphNode(
        'audioSpectrum',
        { x: -720, y: 60 },
        { gain: 2.4, floor: 0.06 },
        'pulse-spectrum',
      ),
      createGraphNode(
        'audioTrigger',
        { x: -460, y: 60 },
        { threshold: 0.14, sensitivity: 1.25, hold: 0.14, decay: 0.32 },
        'pulse-trigger',
      ),
      createGraphNode(
        'audioBeat',
        { x: -200, y: 60 },
        { restingBpm: 120, minBpm: 70, maxBpm: 170, pulseWidth: 0.18 },
        'pulse-beat',
      ),
      createGraphNode(
        'plasma',
        { x: -460, y: -240 },
        { scale: 4.6, speed: 0.42, hue: 0.08 },
        'pulse-field',
      ),
      createGraphNode(
        'warp',
        { x: -200, y: -240 },
        { amount: 0.35, frequency: 7.5, speed: 0.28 },
        'pulse-warp',
      ),
      createGraphNode(
        'trails',
        { x: 60, y: -240 },
        { feedback: 0.86 },
        'pulse-trails',
      ),
      createGraphNode(
        'colorGrade',
        { x: 320, y: -240 },
        { contrast: 1.2, saturation: 1.45 },
        'pulse-grade',
      ),
      createGraphNode('display', { x: 580, y: -240 }, {}, 'pulse-display'),
    ],
    [
      edge('pulse-time-field', 'pulse-time', 'value', 'pulse-field', 'time'),
      edge(
        'pulse-input-spectrum',
        'pulse-input',
        'audio',
        'pulse-spectrum',
        'audio',
      ),
      edge(
        'pulse-spectrum-trigger',
        'pulse-spectrum',
        'bass',
        'pulse-trigger',
        'value',
      ),
      edge(
        'pulse-trigger-beat',
        'pulse-trigger',
        'trigger',
        'pulse-beat',
        'trigger',
      ),
      edge(
        'pulse-trigger-field',
        'pulse-trigger',
        'envelope',
        'pulse-field',
        'energy',
      ),
      edge('pulse-field-warp', 'pulse-field', 'frame', 'pulse-warp', 'source'),
      edge('pulse-beat-warp', 'pulse-beat', 'beat', 'pulse-warp', 'amount'),
      edge('pulse-warp-trails', 'pulse-warp', 'frame', 'pulse-trails', 'source'),
      edge(
        'pulse-spectrum-trails',
        'pulse-spectrum',
        'treble',
        'pulse-trails',
        'feedback',
      ),
      edge(
        'pulse-trails-grade',
        'pulse-trails',
        'frame',
        'pulse-grade',
        'source',
      ),
      edge('pulse-beat-grade', 'pulse-beat', 'phase', 'pulse-grade', 'hue'),
      edge(
        'pulse-grade-display',
        'pulse-grade',
        'frame',
        'pulse-display',
        'source',
      ),
    ],
  );
}

function createCameraDreamGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -560, y: -260 }, {}, 'camera-time'),
      createGraphNode(
        'plasma',
        { x: -320, y: -220 },
        { scale: 5.5, speed: 0.24, hue: 0.18 },
        'camera-field',
      ),
      createGraphNode('videoInput', { x: -320, y: 80 }, {}, 'camera-input'),
      createGraphNode('pointer', { x: -80, y: 220 }, {}, 'camera-pointer'),
      createGraphNode(
        'blend',
        { x: -60, y: -100 },
        { mode: 'screen', mix: 0.72 },
        'camera-blend',
      ),
      createGraphNode(
        'warp',
        { x: 200, y: -100 },
        { frequency: 6.5, speed: 0.16 },
        'camera-warp',
      ),
      createGraphNode(
        'colorGrade',
        { x: 460, y: -100 },
        { saturation: 1.25, contrast: 1.15 },
        'camera-grade',
      ),
      createGraphNode('display', { x: 720, y: -100 }, {}, 'camera-display'),
    ],
    [
      edge('camera-time-field', 'camera-time', 'value', 'camera-field', 'time'),
      edge(
        'camera-field-blend',
        'camera-field',
        'frame',
        'camera-blend',
        'a',
      ),
      edge(
        'camera-input-blend',
        'camera-input',
        'frame',
        'camera-blend',
        'b',
      ),
      edge(
        'camera-blend-warp',
        'camera-blend',
        'frame',
        'camera-warp',
        'source',
      ),
      edge(
        'camera-pointer-warp',
        'camera-pointer',
        'x',
        'camera-warp',
        'amount',
      ),
      edge(
        'camera-warp-grade',
        'camera-warp',
        'frame',
        'camera-grade',
        'source',
      ),
      edge(
        'camera-pointer-grade',
        'camera-pointer',
        'y',
        'camera-grade',
        'hue',
      ),
      edge(
        'camera-grade-display',
        'camera-grade',
        'frame',
        'camera-display',
        'source',
      ),
    ],
  );
}

function createPromptedPreviewGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -500, y: -220 }, {}, 'prompt-time'),
      createGraphNode(
        'plasma',
        { x: -240, y: -180 },
        { scale: 4.5, speed: 0.28, hue: -0.12 },
        'prompt-field',
      ),
      createGraphNode(
        'aiPrompt',
        { x: -240, y: 140 },
        {
          text: 'Slow aurora ribbons folding through an infinite glass garden',
          negative: 'flicker, lettering, abrupt cuts',
        },
        'prompt-chat',
      ),
      createGraphNode(
        'videoModel',
        { x: 40, y: -100 },
        { runtime: 'preview', strength: 0.78, seed: 108 },
        'prompt-model',
      ),
      createGraphNode('display', { x: 340, y: -100 }, {}, 'prompt-display'),
    ],
    [
      edge('prompt-time-field', 'prompt-time', 'value', 'prompt-field', 'time'),
      edge(
        'prompt-field-model',
        'prompt-field',
        'frame',
        'prompt-model',
        'source',
      ),
      edge(
        'prompt-chat-model',
        'prompt-chat',
        'prompt',
        'prompt-model',
        'prompt',
      ),
      edge(
        'prompt-model-display',
        'prompt-model',
        'frame',
        'prompt-display',
        'source',
      ),
    ],
  );
}

function createProjectionMappingLabGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -620, y: -260 }, {}, 'projection-time'),
      createGraphNode(
        'cells',
        { x: -360, y: -260 },
        { scale: 8.5, contrast: 1.8 },
        'projection-source',
      ),
      createGraphNode(
        'projectorMapping',
        { x: -40, y: -260 },
        {
          x0: 0.15,
          y0: 0.18,
          x1: 0.82,
          y1: 0.24,
          x2: 0.88,
          y2: 0.82,
          x3: 0.12,
          y3: 0.78,
          scale: 1,
          edgeMode: 'clamp',
        },
        'projection-warp',
      ),
      createGraphNode(
        'colorGrade',
        { x: 260, y: -260 },
        { saturation: 1.35, contrast: 1.15 },
        'projection-grade',
      ),
      createGraphNode('display', { x: 540, y: -260 }, {}, 'projection-display'),
    ],
    [
      edge(
        'projection-time-source',
        'projection-time',
        'value',
        'projection-source',
        'time',
      ),
      edge(
        'projection-source-warp',
        'projection-source',
        'frame',
        'projection-warp',
        'source',
      ),
      edge(
        'projection-warp-grade',
        'projection-warp',
        'frame',
        'projection-grade',
        'source',
      ),
      edge(
        'projection-grade-display',
        'projection-grade',
        'frame',
        'projection-display',
        'source',
      ),
    ],
  );
}

function createSingleProjectorGraph(): GraphDocument {
  return graph(
    [
      createGraphNode(
        'gradient',
        { x: -240, y: 0 },
        {
          mode: 'radial',
          radius: 0.7,
          stopCount: 3,
          stop1Red: 0.18,
          stop1Green: 0.31,
          stop1Blue: 1,
          stop2Red: 0.1,
          stop2Green: 0.83,
          stop2Blue: 0.77,
          stop3Red: 0.04,
          stop3Green: 0.06,
          stop3Blue: 0.12,
        },
        'single-projector-source',
      ),
      createGraphNode('display', { x: 120, y: 0 }, {}, 'single-projector-display'),
    ],
    [
      edge(
        'single-projector-output',
        'single-projector-source',
        'frame',
        'single-projector-display',
        'source',
      ),
    ],
  );
}

function createLiveSourceSelectGraph(): GraphDocument {
  return graph(
    [
      createGraphNode('time', { x: -740, y: -300 }, {}, 'source-select-time'),
      createGraphNode(
        'beatClock',
        { x: -480, y: -400 },
        { bpm: 120, pulseWidth: 0.2 },
        'source-select-clock',
      ),
      createGraphNode(
        'plasma',
        { x: -480, y: -160 },
        { scale: 4.8, speed: 0.24, hue: 0.12 },
        'source-select-a',
      ),
      createGraphNode(
        'cells',
        { x: -480, y: 80 },
        { scale: 6.2, contrast: 1.9 },
        'source-select-b',
      ),
      createGraphNode(
        'solid',
        { x: -480, y: 320 },
        { red: 0.88, green: 0.12, blue: 0.45, alpha: 1 },
        'source-select-c',
      ),
      createGraphNode(
        'sourceSelector',
        { x: -140, y: -60 },
        { index: 0 },
        'source-select-router',
      ),
      createGraphNode(
        'colorGrade',
        { x: 180, y: -60 },
        { contrast: 1.18, saturation: 1.25 },
        'source-select-grade',
      ),
      createGraphNode(
        'display',
        { x: 460, y: -60 },
        {},
        'source-select-display',
      ),
    ],
    [
      edge(
        'source-select-time-a',
        'source-select-time',
        'value',
        'source-select-a',
        'time',
      ),
      edge(
        'source-select-time-b',
        'source-select-time',
        'value',
        'source-select-b',
        'time',
      ),
      edge(
        'source-select-clock-trigger',
        'source-select-clock',
        'beat',
        'source-select-router',
        'trigger',
      ),
      edge(
        'source-select-a-router',
        'source-select-a',
        'frame',
        'source-select-router',
        'a',
      ),
      edge(
        'source-select-b-router',
        'source-select-b',
        'frame',
        'source-select-router',
        'b',
      ),
      edge(
        'source-select-c-router',
        'source-select-c',
        'frame',
        'source-select-router',
        'c',
      ),
      edge(
        'source-select-router-grade',
        'source-select-router',
        'frame',
        'source-select-grade',
        'source',
      ),
      edge(
        'source-select-grade-display',
        'source-select-grade',
        'frame',
        'source-select-display',
        'source',
      ),
    ],
  );
}

const PRESET_FACTORIES: Readonly<
  Record<GraphPresetId, () => GraphDocument>
> = {
  ...DATA_PRESET_FACTORIES,
  ...SCENE_3D_PRESET_FACTORIES,
  ...FRAME_EFFECT_PRESET_FACTORIES,
  ...EVENT_PRESET_FACTORIES,
  'color-channel-lab': () => graph(
    [
      createGraphNode('gradient', { x: 0, y: 0 }, {}, 'color-source'),
      createGraphNode('levels', { x: 340, y: 0 }, { black: 0.08, gamma: 1.3 }, 'color-levels'),
      createGraphNode('hsv', { x: 680, y: 0 }, { hue: 0.12 }, 'color-hsv'),
      createGraphNode('channelShuffle', { x: 1020, y: 0 }, { red: 'blue', blue: 'red' }, 'color-channels'),
      createGraphNode('lumaKey', { x: 1360, y: 0 }, { threshold: 0.3, softness: 0.15 }, 'color-key'),
      createGraphNode('solid', { x: 1360, y: 470 }, { red: 0.04, green: 0.18, blue: 0.13 }, 'color-background'),
      createGraphNode('composite', { x: 1700, y: 0 }, {}, 'color-composite'),
      createGraphNode('display', { x: 2040, y: 0 }, {}, 'color-output'),
    ],
    [
      edge('color-levels', 'color-source', 'frame', 'color-levels', 'source'),
      edge('color-hsv', 'color-levels', 'frame', 'color-hsv', 'source'),
      edge('color-channels', 'color-hsv', 'frame', 'color-channels', 'source'),
      edge('color-key', 'color-channels', 'frame', 'color-key', 'source'),
      edge('color-foreground', 'color-key', 'frame', 'color-composite', 'foreground'),
      edge('color-background', 'color-background', 'frame', 'color-composite', 'background'),
      edge('color-output', 'color-composite', 'frame', 'color-output', 'source'),
    ],
  ),
  'keyed-camera': () => graph(
    [
      createGraphNode('shape', { x: 0, y: 0 }, { red: 1, green: 0.15, blue: 0.05 }, 'key-shape'),
      createGraphNode('solid', { x: 0, y: 760 }, { red: 0, green: 1, blue: 0 }, 'key-green'),
      createGraphNode('composite', { x: 340, y: 0 }, {}, 'key-fixture'),
      createGraphNode('videoInput', { x: 340, y: 470 }, {}, 'key-camera'),
      createGraphNode('frameSwitch', { x: 680, y: 0 }, { index: 0 }, 'key-switch'),
      createGraphNode('chromaKey', { x: 1020, y: 0 }, {}, 'key-effect'),
      createGraphNode('plasma', { x: 1020, y: 590 }, {}, 'key-background'),
      createGraphNode('composite', { x: 1360, y: 0 }, {}, 'key-composite'),
      createGraphNode('display', { x: 1700, y: 0 }, {}, 'key-output'),
    ],
    [
      edge('key-shape', 'key-shape', 'frame', 'key-fixture', 'foreground'),
      edge('key-green', 'key-green', 'frame', 'key-fixture', 'background'),
      edge('key-fixture', 'key-fixture', 'frame', 'key-switch', 'a'),
      edge('key-camera', 'key-camera', 'frame', 'key-switch', 'b'),
      edge('key-switch', 'key-switch', 'frame', 'key-effect', 'source'),
      edge('key-foreground', 'key-effect', 'frame', 'key-composite', 'foreground'),
      edge('key-background', 'key-background', 'frame', 'key-composite', 'background'),
      edge('key-output', 'key-composite', 'frame', 'key-output', 'source'),
    ],
  ),
  'displacement-map-lab': () => graph(
    [
      createGraphNode('gradient', { x: 0, y: 0 }, { mode: 'conic' }, 'displace-source'),
      createGraphNode('noise', { x: 0, y: 720 }, { mode: 'curl', seed: 42 }, 'displace-map'),
      createGraphNode('displace', { x: 340, y: 0 }, { amountX: 0.3, amountY: 0.3, edgeMode: 'mirror' }, 'displace-effect'),
      createGraphNode('edge', { x: 680, y: 0 }, { strength: 4 }, 'displace-edges'),
      createGraphNode('display', { x: 1020, y: 0 }, {}, 'displace-output'),
    ],
    [
      edge('displace-source', 'displace-source', 'frame', 'displace-effect', 'source'),
      edge('displace-map', 'displace-map', 'frame', 'displace-effect', 'map'),
      edge('displace-edges', 'displace-effect', 'frame', 'displace-edges', 'source'),
      edge('displace-output', 'displace-edges', 'frame', 'displace-output', 'source'),
    ],
  ),
  'pattern-mix-lab': () => graph(
    [
      createGraphNode('plasma', { x: 0, y: 0 }, {}, 'pattern-source'),
      createGraphNode('pixelate', { x: 340, y: 0 }, { size: 18 }, 'pattern-pixels'),
      createGraphNode('kaleidoscope', { x: 680, y: 0 }, { segments: 8 }, 'pattern-fold'),
      createGraphNode('cells', { x: 680, y: 740 }, {}, 'pattern-second'),
      createGraphNode('oscillator', { x: 1020, y: 550 }, { frequency: 0.05 }, 'pattern-control'),
      createGraphNode('crossfade', { x: 1020, y: 0 }, { curve: 'smooth' }, 'pattern-mix'),
      createGraphNode('display', { x: 1360, y: 0 }, {}, 'pattern-output'),
    ],
    [
      edge('pattern-pixels', 'pattern-source', 'frame', 'pattern-pixels', 'source'),
      edge('pattern-fold', 'pattern-pixels', 'frame', 'pattern-fold', 'source'),
      edge('pattern-first', 'pattern-fold', 'frame', 'pattern-mix', 'source'),
      edge('pattern-second', 'pattern-second', 'frame', 'pattern-mix', 'map'),
      edge('pattern-control', 'pattern-control', 'value', 'pattern-mix', 'mix'),
      edge('pattern-output', 'pattern-mix', 'frame', 'pattern-output', 'source'),
    ],
  ),
  'shader-lab': () => graph(
    [
      createGraphNode('constant', { x: -340, y: 0 }, { value: 0.5 }, 'shader-control'),
      createGraphNode('shaderSource', { x: 0, y: 0 }, {}, 'shader-source'),
      createGraphNode('display', { x: 360, y: 0 }, {}, 'shader-display'),
    ],
    [
      edge('shader-uniform', 'shader-control', 'value', 'shader-source', 'value2'),
      edge('shader-output', 'shader-source', 'frame', 'shader-display', 'source'),
    ],
  ),
  'poster-maker': () => graph(
    [
      createGraphNode('aiPrompt', { x: -650, y: -160 }, { text: 'VideoBrain\nSignal / Studio', negative: '' }, 'poster-copy'),
      createGraphNode('text', { x: -320, y: -160 }, { fontWeight: 'bold', fontSize: 68 }, 'poster-text'),
      createGraphNode('gradient', { x: -650, y: 220 }, { angle: 35, stop1Red: 0.02, stop1Green: 0.3, stop1Blue: 0.25, stop2Red: 0.45, stop2Green: 0.08, stop2Blue: 0.23 }, 'poster-background'),
      createGraphNode('composite', { x: 20, y: -40 }, {}, 'poster-composite'),
      createGraphNode('display', { x: 350, y: -40 }, {}, 'poster-display'),
    ],
    [
      edge('poster-string', 'poster-copy', 'prompt', 'poster-text', 'text'),
      edge('poster-foreground', 'poster-text', 'frame', 'poster-composite', 'foreground'),
      edge('poster-background-frame', 'poster-background', 'frame', 'poster-composite', 'background'),
      edge('poster-output', 'poster-composite', 'frame', 'poster-display', 'source'),
    ],
  ),
  'noise-lab': () => graph(
    [
      createGraphNode('time', { x: -480, y: -100 }, {}, 'noise-clock'),
      createGraphNode('noise', { x: -160, y: -100 }, { mode: 'fractal' }, 'noise-source'),
      createGraphNode('display', { x: 180, y: -100 }, {}, 'noise-display'),
    ],
    [
      edge('noise-time', 'noise-clock', 'value', 'noise-source', 'time'),
      edge('noise-output', 'noise-source', 'frame', 'noise-display', 'source'),
    ],
  ),
  'gradient-lab': () => graph(
    [
      createGraphNode('gradient', { x: -480, y: -280 }, { mode: 'radial', stopCount: 3, stop1Alpha: 0, stop3Position: 0.5, stop3Red: 1, stop3Green: 0.85, stop3Blue: 0.15 }, 'gradient-source'),
      createGraphNode('solid', { x: -160, y: 180 }, { red: 0.08, green: 0.12, blue: 0.16 }, 'gradient-background'),
      createGraphNode('composite', { x: 170, y: -100 }, {}, 'gradient-composite'),
      createGraphNode('display', { x: 490, y: -100 }, {}, 'gradient-display'),
    ],
    [
      edge('gradient-foreground', 'gradient-source', 'frame', 'gradient-composite', 'foreground'),
      edge('gradient-background-frame', 'gradient-background', 'frame', 'gradient-composite', 'background'),
      edge('gradient-output', 'gradient-composite', 'frame', 'gradient-display', 'source'),
    ],
  ),
  'shape-studio': () => graph(
    [
      createGraphNode('shape', { x: -500, y: -140 }, { primitive: 'star', width: 0.9, height: 0.9, rotation: 18 }, 'shape-base'),
      createGraphNode('vectorShape', { x: -160, y: -140 }, {}, 'shape-artwork'),
      createGraphNode('composite', { x: 180, y: -140 }, {}, 'shape-composite'),
      createGraphNode('display', { x: 500, y: -140 }, {}, 'shape-display'),
    ],
    [
      edge('shape-background', 'shape-base', 'frame', 'shape-composite', 'background'),
      edge('shape-foreground', 'shape-artwork', 'frame', 'shape-composite', 'foreground'),
      edge('shape-output', 'shape-composite', 'frame', 'shape-display', 'source'),
    ],
  ),
  blank: createBlankGraph,
  'single-projector': createSingleProjectorGraph,
  'full-studio': createDefaultGraph,
  'beat-color': createBeatColorGraph,
  'spiral-feedback-lab': createSpiralFeedbackLabGraph,
  'two-world-mixer': createTwoWorldMixerGraph,
  'control-math': createControlMathGraph,
  'smooth-pointer': createSmoothPointerGraph,
  'transform-playground': createTransformPlaygroundGraph,
  'mask-composite-lab': createMaskCompositeLabGraph,
  'beat-switcher': createBeatSwitcherGraph,
  'live-cut-lab': createLiveCutLabGraph,
  'audio-soft-focus': createAudioSoftFocusGraph,
  'pointer-bend': createPointerBendGraph,
  'mic-pulse-trails': createMicPulseTrailsGraph,
  'audio-beat-pulse': createAudioBeatPulseGraph,
  'camera-dream': createCameraDreamGraph,
  'prompted-preview': createPromptedPreviewGraph,
  'file-preview': createFilePreviewGraph,
  'network-video': () => graph(
    [
      createGraphNode('networkVideo', { x: -320, y: 0 }, {}, 'network-video'),
      createGraphNode('transform2d', { x: 0, y: 0 }, {}, 'network-transform'),
      createGraphNode('display', { x: 320, y: 0 }, {}, 'network-display'),
    ],
    [
      edge('network-transform', 'network-video', 'frame', 'network-transform', 'source'),
      edge('network-display', 'network-transform', 'frame', 'network-display', 'source'),
    ],
  ),
  'comfy-generate': () => graph(
    [
      createGraphNode('aiPrompt', { x: -620, y: 0 }, {}, 'comfy-prompt'),
      createGraphNode('comfyGenerate', { x: -300, y: 0 }, {}, 'comfy-generate'),
      createGraphNode('transform2d', { x: 20, y: 0 }, {}, 'comfy-transform'),
      createGraphNode('display', { x: 340, y: 0 }, {}, 'comfy-display'),
    ],
    [
      edge('comfy-prompt-edge', 'comfy-prompt', 'prompt', 'comfy-generate', 'prompt'),
      edge('comfy-generate-edge', 'comfy-generate', 'frame', 'comfy-transform', 'source'),
      edge('comfy-display-edge', 'comfy-transform', 'frame', 'comfy-display', 'source'),
    ],
  ),
  'projection-mapping-lab': createProjectionMappingLabGraph,
  'live-source-select': createLiveSourceSelectGraph,
};

export function getGraphPreset(id: GraphPresetId): GraphPreset {
  const preset = GRAPH_PRESETS.find((candidate) => candidate.id === id);
  if (!preset) {
    throw new RangeError('Unknown graph preset "' + id + '".');
  }
  return preset;
}

export function createGraphPreset(id: GraphPresetId): GraphDocument {
  return PRESET_FACTORIES[id]();
}
