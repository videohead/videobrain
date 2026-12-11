import { useEffect, useRef } from 'react';
import { BookOpen, ExternalLink, GitFork, Keyboard, X } from 'lucide-react';
import { GRAPH_PRESETS, OPERATOR_DEFINITIONS } from '../graph';
import { DOMAIN_LABELS } from './operatorMeta';

const REPOSITORY_URL = 'https://github.com/blechdom/videobrain';
const ROADMAP_URL = `${REPOSITORY_URL}/blob/main/docs/PLANNED_DEVELOPMENT.md`;
const MODEL_CONNECTORS_URL = `${REPOSITORY_URL}/blob/main/docs/MODEL_CONNECTORS.md`;
const COMPONENT_CATALOG_URL = 'http://127.0.0.1:6006/';
const USER_GUIDE_URL = 'help.html';

const plannedAreas = [
  {
    title: 'Control and mapping',
    items:
      'Transactional show-command scheduling, automation curves, advanced clocks, and controller pickup/feedback',
  },
  {
    title: 'Media and compositing',
    items:
      'Screen capture, retained frame delay/hold, durable media assets, and deeper image analysis',
  },
  {
    title: 'Audio',
    items:
      'Device/channel selection, public spectrum wires, sample-critical processing, pitch, effects, and recording',
  },
  {
    title: 'Devices and networking',
    items:
      'MIDI extensions, gamepad, sensors, OSC and lighting bridges, peer data channels, publishing, and broadcast gateways',
  },
  {
    title: 'Vision and spatial media',
    items:
      'Motion analysis, contours, face/hand/body tracking, segmentation, depth/IR workflows, point clouds, and zones',
  },
  {
    title: 'Creation and show control',
    items:
      'Show player/recorder, reusable subgraphs, launch grids, cue/effect scenes, macros, particles, instancing, glTF, environments, named output layouts, collaboration, and packages',
  },
] as const;

interface HelpDialogProps {
  onClose: () => void;
}

const recipes = [
  {
    title: 'Prism, glow, liquid, and particle transitions',
    path: 'Frame → Chromatic Aberration → Bloom / Glow → Scanlines → Display; A/B → Liquid Morph or Particle Transition',
    note: 'Open Prism & Glow Lab, Liquid Surface Lab, Particle Transition Lab, or Infinity Mirror Lab. Liquid Metaballs uses up to 32 colliding CPU physics bodies: patch Pointer X/Y to attract them over a source frame. Pause freezes physics; reset, backward seek, or a gap over 250 ms reseeds it. Particle Transition uses up to 10,000 instanced texture tiles, with Mix scrubbing seeded scatter trajectories rather than a free-running simulation. Liquid Morph is a separate UV displacement transition. Both transitions return A at Mix 0 and B at Mix 1. Infinity Mirror combines mirrored tiling with existing retained Spiral Feedback. Bloom is a bounded working-RGB glow, not HDR tone mapping. These nodes use WebGL2 and need no permissions.',
  },
  {
    title: 'Signal troubleshooting',
    path: 'Math → Map Range → Smooth → Signal Number; Control to Bool → Signal Edge → Trigger → Signal Bang',
    note: 'Open Signal Test Lab. Signal Number shows the actual scalar plus a configurable-range meter; Signal Text shows literal text. Signal Edge shows HIGH/LOW and rising/falling counts, seeding the initial state without counting it. Signal Bang flashes and forwards incoming events; click its circle or press Enter/Space to fire manually, including while paused. All four are demand roots and work without Display, with typed pass-through outputs for chaining and branching. Flash duration changes only the visual indicator. Label probes to identify MIDI or external data paths; the monitors do not open device sessions or implement an OSC gateway. See docs/SIGNAL_TESTS.md for limits and examples.',
  },
  {
    title: 'Events and sequencing',
    path: 'Compare → Logic → Trigger → Timer / Envelope / Timed Transition; Step Sequencer → Frame Switch',
    note: 'Open Cue Logic Basics, Timed Transition, or Step Sequence Lab. Boolean wires carry sustained state; event wires carry ordered occurrences. Use Control to Bool and Trigger for scalar edges, and Event to Control for legacy scalar inputs. Trigger seeds without firing on first evaluation. Timed Transition drives existing Crossfade Mix, starts from its current value, and supports reverse/cancel. Timer and Envelope use the visual transport clock; pause freezes progression and Return to frame zero clears state. Cue Scheduler accepts bounded JSON value cues with integer millisecond timestamps; it does not load patches or record shows. Late event batches are bounded, and the scheduling nodes expose Dropped counts. See docs/EVENTS.md for ordering, retrigger, override, and limitations.',
  },
  {
    title: '3D primitives and materials',
    path: 'Primitive 3D → Transform 3D → Render 3D → Color Grade → Display; Camera / Light / PBR Material → Render 3D',
    note: 'Open 3D Primitive Lab. Choose a box, sphere, plane, or cylinder; move/rotate/scale it and compare perspective with orthographic camera projection. World coordinates are right-handed with Y up; rotations use degrees in XYZ order. Gradient feeds the optional Render 3D texture input. Up to three lights and a material control the mesh. Missing geometry is transparent; missing camera/material/light use documented defaults. Pause freezes the control-driven motion and Return to frame zero reproduces it. One mesh and one point/line stream are supported per renderer, with bounded detail and 16 transform levels. No permissions or assets are required. Instancing, particles, imported glTF, environment maps, and public depth wires remain planned.',
  },
  {
    title: 'Vectors and point grids',
    path: 'Vector 2/3/4 → Split Vector → scalar parameters; Grid / Line 3D → Transform 3D → Render 3D → Display',
    note: 'Open Vector & Grid Lab. Compose and split explicit vector types, then use a vec3 to position a grid. Vector inputs override matching scalar inputs and saved values. Grid renders at most 4096 unlit points; Line connects points along X. PBR Material supplies their base color, opacity, and point size; lighting applies only to meshes. Existing frame effects can process the Render 3D output. See docs/SCENE_3D.md for exact defaults, budgets, and color-space behavior.',
  },
  {
    title: 'MIDI and Stream Deck controllers',
    path: 'MIDI notes/CC or Companion → saved mapping → parameter, frame source, or transport',
    note: 'Open Controllers in the toolbar. Save a mapping ID and choose Parameter, Frame source, or Transport. Enable MIDI, use Learn, then Arm. Absolute numeric mappings use CC; notes or button CC support set, toggle, and momentary behavior. Disconnect graph inputs that already drive the target. Stream Deck works through a MIDI plugin/virtual port or Bitfocus Companion HTTP commands through the authenticated control bridge. Mappings stay in this browser, keys remain in memory, and reload starts disarmed. Keep the studio focused: leaving its window disarms and releases held parameters. Holds time out after ten seconds. Web MIDI requires HTTPS, permission, and a supported browser; no SysEx is requested. See docs/CONTROLLERS.md in the repository for bridge setup and press/release request examples.',
  },
  {
    title: 'Color, channels, and luminance keys',
    path: 'Gradient → Levels → HSV / HSL → Channel Shuffle → Luma Key → Composite → Display',
    note: 'Open Color & Channel Lab. Levels normalizes black/white points, applies inverse gamma, then gain and lift, and clamps RGB. White at or below black becomes a near-hard cutoff. HSV / HSL changes hue in turns, multiplies saturation, and offsets value or lightness. Channel Shuffle routes RGBA, luminance, zero, or one into each channel. Luma Key multiplies existing alpha, and Invert keeps the opposite luminance range. All numeric inputs override saved sliders without discarding them. Each effect uses one pass and no history, permissions, or network.',
  },
  {
    title: 'Chroma key with a local fallback',
    path: 'Shape over green → Frame Switch → Chroma Key → Composite → Display',
    note: 'Open Keyed Camera. Input A is a procedural green-screen fixture; no camera starts automatically. To use a camera, explicitly Start camera and set Frame Switch Index to 1. Set Key red/green/blue, then tune Tolerance, Softness, and Spill suppression. This basic chrominance-distance key multiplies source alpha and removes key-colored spill in its transition region; it does not provide advanced matte cleanup. Stop the camera when finished and return Index to 0 for the fixture.',
  },
  {
    title: 'Displacement and edges',
    path: 'Gradient + Noise → Displace → Edge → Display',
    note: 'Open Displacement Map Lab. Map red and green offset source UV coordinates; Map neutral is 0.5, and X/Y amounts are fractions of frame dimensions. Disconnecting Map makes displacement neutral. Choose transparent, clamp, repeat, or mirror borders. Edge extracts a bounded 3-by-3 Sobel luminance gradient using alpha-weighted samples and retains source alpha. Neither processor changes resolution or retains a previous frame.',
  },
  {
    title: 'Pixel patterns and crossfades',
    path: 'Flow Field → Pixelate → Tile / Kaleidoscope → Crossfade ← Cells; Oscillator → Crossfade.Mix',
    note: 'Open Pattern & Mix Lab. Pixelate samples square blocks in output pixels without allocating a smaller output. Tile / Kaleidoscope offers repeat, mirror, and polar folding with center, repeats, segment count, and clockwise rotation. Crossfade mixes premultiplied colors and alpha before returning straight alpha. Missing A or B is transparent. Mix is a saved or patched position from 0 to 1, with linear, smooth, ease-in, or ease-out shaping; it has no internal clock. Pause/reset has no retained effect state. Disconnect the slow Oscillator to edit Mix manually.',
  },
  {
    title: 'Custom GLSL source',
    path: 'Constant → Shader Source.uValue2; Shader Source → Display',
    note: 'Open Shader Lab. Write a GLSL ES 3.00 fragment body that assigns outColor, then press Apply. The host declares vUv (normalized coordinates), uResolution (pixel dimensions), uTime (transport seconds unless connected), and float uniforms uValue1 through uValue4. Connected control inputs override saved sliders. Use scalar/vector expressions, local variables, swizzles, math functions, and ternaries; do not include main, uniform declarations, loops, arrays, custom functions, textures, or preprocessor directives. Limits are 4096 characters, 512 syntax nodes, 128 operations, and 32 structural nesting levels, plus the normal graph/GPU budgets. These are static complexity limits, not a guaranteed GPU time limit. Errors appear on the monitor; the last successfully compiled program stays active until correction. A newly loaded invalid shader renders transparent. Source and parameters persist; compiled programs do not. No permissions or network are needed.',
  },
  {
    title: 'Text and typography',
    path: 'AI Chat → Text; Text + Gradient → Composite → Display',
    note: 'Open Poster Maker. Edit multiline text and press Apply to commit one undoable change; leaving the field keeps your draft without changing the output. A connected Text input overrides the saved fallback. Choose alignment, word or character wrapping, box size, and RGBA color. Import a local WOFF2, WOFF, TTF, or OTF font up to 384 KB; the font is embedded in exported projects. Built-in fonts need no file or network. Font size is measured against a 512-pixel shorter output dimension, and text outside its box is clipped.',
  },
  {
    title: 'Procedural noise',
    path: 'Transport Time → Noise → Display',
    note: 'Open Noise Lab. Compare Value, Simplex, Cellular, Curl, and Fractal modes. Fractal offers fBm, turbulence, and ridged variants with up to six octaves. Seed, Scale, and time reproduce the same pattern after reset; Speed zero freezes animation. Curl encodes its XY field in red and green rather than emitting a vector wire. No permissions, assets, or network are needed.',
  },
  {
    title: 'Multi-stop gradients',
    path: 'Gradient + Solid Color → Composite → Display',
    note: 'Open Gradient Lab. Choose Linear, Radial, or Conic; each supports 2–8 color stops. Each swatch opens a color picker, and Alpha controls its transparency. Position places a stop from 0 to 100%; stops blend in position order, and coincident positions make a hard edge. Plus adds a stop; minus removes the last numbered stop. Center uses normalized coordinates with Y increasing upward. Radius uses the shorter output dimension, and Angle rotates counterclockwise from the right. Connected angle, center, and radius signals override their saved sliders. All edits support undo and persist with the graph. No permissions are needed.',
  },
  {
    title: 'Primitives and vector artwork',
    path: 'Shape + Vector Shape → Composite → Display',
    note: 'Open Shape Studio. Shape offers ellipses, rectangles, triangles, polygons, and stars with transparent backgrounds, fill or outline, and control-driven size, position, rotation, and RGBA. Width, height, and outline width use the shorter output dimension; equal width and height produce circles and squares. Vector Shape opens a drawing editor with freehand paths, object transforms, fill/stroke, layers, undo/redo, and SVG import/export. Apply artwork commits one undoable edit; Cancel keeps the original. Artwork is saved with the graph. Static SVG paths, shapes, gradients, and clipping are supported up to 150 KB and 512 elements; convert text to paths. Scripts, animation, embedded images, use references, and external resources are rejected. Neither node needs permissions or a server.',
  },
  {
    title: 'Animated color field',
    path: 'Time → Flow Field → Color Grade → Display',
    note: 'Connect Time to a visual time input, then tune hue and contrast.',
  },
  {
    title: 'Pointer-controlled distortion',
    path: 'Pointer X → Warp Amount; visual source → Warp → Display',
    note: 'Move over the output to modulate distortion. Held, Press, and Release support button-driven variations.',
  },
  {
    title: 'Beat-locked motion',
    path: 'Transport Time → Beat Clock → Oscillator Phase → Warp Amount',
    note: 'Set BPM and beats per bar, then use phase, beat pulse, or bar phase to drive a visual.',
  },
  {
    title: 'Two-axis color control',
    path: 'XY Pad X → Color Grade Hue; XY Pad Y → Color Grade Exposure',
    note: 'Drag inside the XY Pad node to shape two visual values at once.',
  },
  {
    title: 'Control arithmetic and mapping',
    path: 'Oscillator → Math A; Constant → Math B; Math → Map Range → Blend Mix',
    note: 'Open Control Math to see a wave scaled by a reusable value, remapped to 0–1, and used as a complete visual crossfade.',
  },
  {
    title: 'Smoothed pointer motion',
    path: 'Pointer X → Map Range → Smooth → Transform 2D X',
    note: 'Open Smooth Pointer, move across the monitor, and compare the separate Rise and Fall response times.',
  },
  {
    title: 'Two-dimensional transform controls',
    path: 'XY Pad → Map Range → Transform 2D X/Y; Oscillator → Map Range → Rotation',
    note: 'Open Transform Playground to move the frame, watch mapped rotation, and change its Constant-driven scale.',
  },
  {
    title: 'Mask and composite fundamentals',
    path: 'Cells → Threshold → Mask; Flow Field → Mask → Composite; Solid → Composite → Display',
    note: 'Open Mask & Composite Lab. Threshold makes a soft black-and-white matte, Mask applies it as alpha, and Composite layers that foreground over a Solid color.',
  },
  {
    title: 'Tempo-locked source switching',
    path: 'Beat Clock Bar → Map Range → Frame Switch Index; four frames → Frame Switch → Display',
    note: 'Open Beat Switcher. Each quarter of the bar selects one source; move Index manually after disconnecting its control wire.',
  },
  {
    title: 'Automatic live cuts (flashing imagery)',
    path: 'Transport Time → Auto Selector; Index → Frame Switch; Phase → Strobe; four frames → Frame Switch → Strobe → Display',
    note: 'Open Live Cut Lab. A seeded shuffle bag visits all four sources before reshuffling, while the shared 1.5-second phase drives a partial invert pulse at about 0.67 cycles per second. Replace any source with Video Input and press Start camera inside that node. See the photosensitivity warning below before raising the pulse rate or amount.',
  },
  {
    title: 'Audio-controlled soft focus',
    path: 'Audio Level → Map Range → Blur Radius; Flow Field → Blur → Display',
    note: 'Open Audio Soft Focus, then press Start mic inside Audio Level. Until a real source is running the node reads silence and the image holds still.',
  },
  {
    title: 'Audio-reactive trails',
    path: 'Flow Field → Trails → Color Grade → Display; Audio Level → Energy, Feedback, and Hue',
    note: 'Open Mic Pulse Trails, then start the microphone inside Audio Level. It emits a 0–1 loudness control; it does not play or pass through sound.',
  },
  {
    title: 'Bass impulses and an implied beat clock',
    path: 'Audio Level Audio → Audio Spectrum; Bass → Audio Trigger → Audio Beat Clock; Envelope → Energy, Beat → Warp Amount, Treble → Feedback',
    note: 'Open Audio Beat Pulse. Audio Level owns the microphone and passes its block to Audio Spectrum, which splits it into bass, mid, and treble; Audio Trigger fires when a band rises above its own recent average, so it stays responsive at any volume; Audio Beat Clock infers tempo from the spacing between those triggers and reports BPM, phase, bar, and confidence. Press Start mic inside Audio Level, or patch a file, to give the analyzer real sound — there is no synthetic beat.',
  },
  {
    title: 'Analyze any audio source, not just the microphone',
    path: 'File Audio → Audio Mixer → Audio Spectrum Audio; Bass → Warp Amount',
    note: 'Open Local File Preview and choose a video or audio file. Audio Spectrum analyzes whatever audio block is patched into its left edge — a file, a mixer, or Audio Level. It has no device controls of its own: the microphone starts from Audio Level. A patched file reads silence until you enable audio output for it, because the browser only starts playback after an explicit action.',
  },
  {
    title: 'Tune what each band listens to',
    path: 'Audio Spectrum band handles → Bass, Mid, and Treble outputs',
    note: 'Drag the three coloured handles on the Audio Spectrum curve. Left and right set each band’s center frequency on a logarithmic scale; up and down set its Q, which is how tightly the band rejects everything either side of that center. A low Q listens broadly, a high Q picks out one narrow region — useful for locking Bass onto a kick while Treble follows only the hats. The same values are on the Bass Hz, Bass Q, Mid Hz, Mid Q, Treble Hz, and Treble Q sliders, and the curve redraws as you move either one.',
  },
  {
    title: 'Spiralling recursive image',
    path: 'Cells → Spiral Feedback → Color Grade → Display; XY Pad → Center X/Y',
    note: 'Open Spiral Feedback Lab. The node rotates and zooms its retained prior output before blending it with the live Cells frame. Feedback is retention after one elapsed visual second and is capped below 1; pause does not advance it, and Return to frame zero discards and deterministically re-seeds history. This is internal state, not permission to wire an ordinary cycle. To spiral live video, replace Cells with Video Input and explicitly start the camera inside that node; the bundled lesson remains permission-free.',
  },
  {
    title: 'Live camera dream',
    path: 'Video Input + Flow Field → Blend → Warp → Color Grade → Display; Pointer X/Y → Warp/Hue',
    note: 'Open Camera Dream, start Video Input, then explore fit, mirror, pointer distortion, and color. The Flow Field keeps the patch visible before camera opt-in.',
  },
  {
    title: 'Model connector preview',
    path: 'AI Chat → Video Model Prompt; visual source → Video Model → Display',
    note: 'Edit the AI Chat draft and press Apply to publish it. Preview is a built-in visual effect that does not interpret the prompt. Local/API adapters consume the applied text.',
  },
  {
    title: 'Generate on your own ComfyUI server',
    path: 'AI Chat → ComfyUI Generate Prompt; ComfyUI Generate → Transform 2D → Display',
    note: 'Open ComfyUI Generate, enter your server address, and press Connect server to read its installed nodes and models. Pick a workflow, choose a model for each slot, then press Generate. Only reviewed built-in workflows are submitted, the required nodes and files are checked first, and the finished image or clip is stored as a project asset rather than a passing frame.',
  },
];

export function HelpDialog({ onClose }: HelpDialogProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  const currentGroups = (['control', 'frame', 'display'] as const).map(
    (domain) => ({
      label: DOMAIN_LABELS[domain],
      definitions: OPERATOR_DEFINITIONS.filter(
        (definition) => definition.domain === domain,
      ),
    }),
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
      } else if (document.activeElement === dialogRef.current) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div
      className="modal-backdrop help-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="help-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        tabIndex={-1}
      >
        <header className="help-header">
          <div>
            <span className="panel-eyebrow">Help &amp; about</span>
            <h1 id="help-title">Explore the Signal Graph</h1>
            <p>
              Connect controls to parameters, text to model-aware nodes, and
              visual frames to processors, ending at Display.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close help"
            title="Close help"
          >
            <X size={17} />
          </button>
        </header>

        <nav className="help-jump-links" aria-label="Help sections">
          <a href="#help-start">Quick start</a>
          <a href="#help-starters">Starters</a>
          <a href="#help-concepts">Concepts</a>
          <a href="#help-nodes">Current nodes</a>
          <a href="#help-recipes">Recipes</a>
          <a href="#help-models">Models</a>
          <a href="#help-io">I/O</a>
          <a href="#help-roadmap">Roadmap</a>
        </nav>

        <div className="help-body">
          <section id="help-start" className="help-section help-callout">
            <span className="help-step">1</span>
            <div>
              <h2>Quick start</h2>
              <a
                className="help-guide-link"
                href={USER_GUIDE_URL}
                target="_blank"
                rel="noreferrer"
              >
                Open the full user guide <ExternalLink size={12} aria-hidden="true" />
              </a>
              <ol>
                <li>
                  Open <strong>New patch</strong> to choose a starter, or begin
                  with a blank canvas.
                </li>
                <li>Press <kbd>/</kbd> or choose <strong>Add node</strong>.</li>
                <li>Drag from an output dot to a matching input dot.</li>
                <li>
                  Tune every editable value directly inside its node. Select the
                  node when you also want its spacious Inspector.
                </li>
                <li>
                  Drag inside <strong>XY Pad</strong> to change its X and Y outputs
                  together.
                </li>
                <li>
                  Start protected inputs from the control inside their node.
                  Your browser will then ask for camera or microphone permission.
                </li>
                <li>End a visual path at <strong>Display</strong> to see it live.</li>
              </ol>
            </div>
          </section>

          <section id="help-starters" className="help-section">
            <h2>Starter patches</h2>
            <p className="help-intro">
              The New patch menu replaces the current graph with one of these
              examples. The replacement is undoable. Blank Canvas contains no
              nodes; every other starter has a complete path to Display. Across
              the collection, every current node appears on a reachable branch.
            </p>
            <div className="help-recipe-list">
              {GRAPH_PRESETS.map((preset) => (
                <article key={preset.id}>
                  <h3>{preset.title}</h3>
                  <p>{preset.description}</p>
                </article>
              ))}
            </div>
            <p className="help-note">
              Starting any new patch stops active camera and microphone
              sessions, closes model connections, and clears session-only
              model keys. Device-based starters still use their safe fallback
              until you select the input node and explicitly enable access.
            </p>
          </section>

          <section id="help-concepts" className="help-section">
            <h2>Four signal types, one graph</h2>
            <div className="help-concept-grid">
              <article>
                <i className="help-swatch control" />
                <h3>Control</h3>
                <p>
                  Lightweight numeric values animate speed, color, distortion,
                  feedback, and other parameters.
                </p>
              </article>
              <article>
                <i className="help-swatch frame" />
                <h3>Frame</h3>
                <p>
                  GPU-backed images flow through generators and effects. Frame and
                  control ports intentionally cannot be mixed.
                </p>
              </article>
              <article>
                <i className="help-swatch text" />
                <h3>Text</h3>
                <p>
                  Bounded UTF-8 text carries prompts today and can grow into
                  formatting, labels, and structured text workflows later.
                </p>
              </article>
              <article>
                <i className="help-swatch audio" />
                <h3>Audio</h3>
                <p>
                  Session-owned audio blocks flow from File through Audio Mixer
                  to an explicitly enabled Audio Output.
                </p>
              </article>
            </div>
            <p>
              A parameter is a saved literal value. A compatible wire can drive
              that parameter at runtime; while connected, the incoming signal
              replaces the inline value without erasing it. Disconnect the wire
              to return to the saved setting.
            </p>
            <p className="help-note">
              Display is an output root. The runtime follows its input wires
              backward, orders only those dependencies, and leaves disconnected
              branches inactive. Keep every branch you want to run connected to
              an output path.
            </p>
          </section>

          <section id="help-nodes" className="help-section">
            <h2>Nodes available now</h2>
            <p className="help-intro">
              This list comes directly from the running node registry, so it stays
              current as the studio grows.
            </p>
            <div className="help-node-groups">
              {currentGroups.map(({ label, definitions }) => (
                <article key={label}>
                  <h3>{label}</h3>
                  <ul>
                    {definitions.map((definition) => (
                      <li key={definition.kind}>
                        <strong>{definition.title}</strong>
                        <span>{definition.summary}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section id="help-recipes" className="help-section">
            <h2>{recipes.length} patches to try</h2>
            <div className="help-recipe-list">
              {recipes.map((recipe) => (
                <article key={recipe.title}>
                  <h3>{recipe.title}</h3>
                  <code>{recipe.path}</code>
                  <p>{recipe.note}</p>
                </article>
              ))}
            </div>
            <p className="help-note">
              <strong>Photosensitivity warning:</strong> Strobe produces flashing
              or rapidly changing imagery. Its internal <strong>Rate</strong> is
              hard-capped at 3 Hz, but a connected <strong>Phase</strong> signal
              overrides Rate and can change faster; keep externally driven phase
              at or below 3 cycles per second. Live Cut Lab runs at about 0.67
              cycles per second. This limit does not make flashing upstream media
              safe. To stop the generated pulse immediately, set{' '}
              <strong>Amount</strong> to 0, or delete Strobe and reconnect Frame
              Switch directly to Color Grade.
            </p>
          </section>

          <section id="help-models" className="help-section">
            <h2>AI Chat, Video Model, and ComfyUI</h2>
            <p>
              AI Chat emits a typed prompt. A Local/API Video Model adapter
              consumes that prompt and produces a frame. The default Preview
              runtime is a built-in procedural GPU effect: it can transform an
              optional visual source, but it does not interpret prompt text,
              perform model inference, or leave this tab.
            </p>
            <p>
              Local and API runtimes connect only to a trusted, user-run endpoint
              implementing <code>videobrain.frames.v1</code>. Most existing model
              services need a small adapter or gateway; entering an arbitrary
              vendor URL does not make it compatible. HTTP supports one-shot
              generated images, while WebSocket supports streamed responses and
              an explicitly connected live camera source. Other upstream visuals
              affect Preview locally but are not uploaded in this release. Keep
              the model on a path ending at Display to enable network work.
            </p>
            <p className="help-note">
              Endpoint URLs and prompts are saved with the graph. API keys stay
              only in memory for this tab. Camera pixels are sent only when Video
              Input is live, connected directly to Video Model, and its compatible
              WebSocket is open. API mode and session keys require HTTPS/WSS;
              plain transport is limited to a credential-free Local loopback
              adapter. The hosted HTTPS app rejects plaintext WebSocket and
              HTTP model endpoints.
            </p>
            <h3>Generating with ComfyUI</h3>
            <p>
              <strong>ComfyUI Generate</strong> works differently: instead of
              streaming frames, it queues one job on a ComfyUI server you run and
              keeps the finished image or clip as a stored asset. Enter the server
              address, press <strong>Connect server</strong> to read its installed
              nodes and models, choose a model for each slot, then press{' '}
              <strong>Generate</strong>.
            </p>
            <p>
              Only reviewed built-in workflows are submitted; an imported or
              pasted ComfyUI workflow is never executed. The node checks that the
              server actually has the required nodes and model files first, so a
              missing checkpoint reports a plain message instead of a server
              error. Cancel removes your own queued job, and a shared server is
              never interrupted unless the running job is yours.
            </p>
            <p className="help-note">
              A Comfy Cloud key stays in memory for this tab, requires HTTPS, and
              is sent only to workflows whose nodes call Comfy&rsquo;s hosted API.
              The bundled workflows run on your own hardware and bill nothing.
            </p>
            <p>
              <a href={MODEL_CONNECTORS_URL} target="_blank" rel="noreferrer">
                Read the model adapter protocol <ExternalLink size={12} aria-hidden="true" />
              </a>
            </p>
          </section>

          <section id="help-io" className="help-section">
            <h2>Inputs, outputs, and device access</h2>
            <p>
              The current release supports transport and beat timing, the built-in
              XY pad, pointer position/held/press/release, AI prompt text, a
              compatible model adapter, local image/video/audio files, Audio
              Mixer, Audio Output, and opt-in camera and microphone access.
              Browser-native MIDI,
              gamepad, recording, and peer streaming are planned. OSC,
              lighting networks, specialist depth sensors, and native video-sharing
              protocols generally need a small local bridge because browsers cannot
              open arbitrary UDP sockets or native texture-sharing handles.
            </p>
            <p className="help-note">
              Camera and microphone access always require a secure page, an explicit
              action, and browser permission. Camera media stays local unless it
              is directly routed into an explicitly connected networked Video Model.
            </p>
            <h3>Using Audio Level</h3>
            <p>
              <strong>Audio Level owns the microphone.</strong>{' '}
              Press <strong>Start mic</strong> inside the node (or Enable
              microphone in its Inspector), approve the browser prompt, then speak
              or play sound near that input. Its meter and <strong>Level</strong>{' '}
              output show normalized loudness from 0 to 1, and its{' '}
              <strong>Audio</strong> output carries the block itself so Audio
              Spectrum and other analyzers can read it. Analysis never reaches the
              speakers on its own; routing that block into Audio Output monitors
              the microphone aloud and can cause howlround, so use headphones.
            </p>
            <ul>
              <li><strong>Flow Field · Energy</strong> — quiet to energetic motion and color.</li>
              <li><strong>Warp · Amount</strong> — quiet to strong distortion.</li>
              <li><strong>Blend · Mix</strong> — move from input A toward input B.</li>
              <li><strong>Trails · Feedback</strong> — short to long image persistence.</li>
              <li><strong>Blur · Radius</strong> — sharp to soft focus, measured in pixels.</li>
              <li><strong>Color Grade · Hue / Exposure / Saturation</strong> — animate the currently connectable color inputs.</li>
            </ul>
            <p>
              Drag from Audio Level's <strong>Level</strong> output dot to one of
              those control input dots. The cable supplies the target value while
              connected, replacing that target's inline slider value. Audio Level
              applies <code>clamp((input − Floor) × Gain, 0, 1)</code>: Floor rejects
              quiet background noise and Gain controls analysis sensitivity.
              Neither setting is speaker volume. Add Map Range after Level to
              change its output span, then add Smooth when you want slower attack
              or release motion.
            </p>
            <h3>Using Audio Spectrum</h3>
            <p>
              <strong>Audio Spectrum analyzes a patched block, not a device.</strong>{' '}
              Wire <strong>Audio Level · Audio</strong>, <strong>File · Audio</strong>,
              or <strong>Audio Mixer · Audio</strong> into its <strong>Audio</strong>{' '}
              input. It reads the frequency spectrum each visual frame and
              publishes <strong>Level</strong>, <strong>Bass</strong>,{' '}
              <strong>Mid</strong>, and <strong>Treble</strong> controls. An empty
              Audio input reads silence; nothing synthetic stands in for a real
              source.
            </p>
            <p>
              Each band is a resonant filter you can aim. Drag the three coloured
              handles on the response curve: left and right set that band's{' '}
              <strong>center frequency</strong> on a logarithmic scale, and up and
              down set its <strong>Q</strong>, which is how tightly the band
              rejects everything either side of that center. A low Q listens
              broadly; a high Q isolates one narrow region, so Bass can lock onto
              a kick drum while Treble follows only the hats. The Bass, Mid, and
              Treble Hz and Q sliders edit the same saved values, and the curve
              redraws as either changes.
            </p>
            <p>
              Feed a band into <strong>Audio Trigger</strong> to turn a rise above
              its own recent average into a <strong>Trigger</strong> gate and a
              decaying <strong>Envelope</strong>, then feed that trigger into{' '}
              <strong>Audio Beat Clock</strong> for inferred{' '}
              <strong>BPM</strong>, <strong>Phase</strong>, <strong>Beat</strong>,{' '}
              <strong>Bar</strong>, and <strong>Confidence</strong>. The clock
              free-runs at its Resting BPM until triggers arrive.
            </p>
            <h3>Using Video Input</h3>
            <p>
              Press <strong>Start camera</strong> inside the node (or Enable camera
              in its Inspector), approve the browser prompt, then connect
              <strong> Frame</strong> to Display <strong>Source</strong> for the
              simplest check. You can instead route it through Warp, Trails, Color
              Grade, Blend, or Video Model before Display. Selecting a camera node
              or connecting it does not start the device by itself.
            </p>
            <h3>Using File audio</h3>
            <p>
              Add File and choose an image, video, or audio file. Audio-only
              files use the same player controls but provide no Frame output.
              Connect File <strong>Audio</strong> to Audio Output, or place
              Audio Mixer between them for 2, 4, or 8 source ports, per-source
              gain, and Low/Mid/High EQ. Press <strong>Enable audio</strong> on
              Audio Output after connecting the route. Its meter is relative
              dBFS, not calibrated physical SPL.
            </p>
            <p className="help-note">
              <strong>Monitor pacing:</strong> Display sync follows the browser's
              display refresh. The 60 fps and 30 fps choices cap rendering on
              the same synchronized animation clock, and the readout reports a
              rolling measured render rate.
            </p>
          </section>

          <section id="help-roadmap" className="help-section">
            <h2>Not built yet</h2>
            <p className="help-intro">
              Planned Development prioritizes two remaining version goals:
              show orchestration and recording; and particles and richer 3D
              creation. Event/transition and 3D graph foundations are implemented.
              The show-command scheduler remains P0, with complete workflows in P1.
              Other unfinished areas below are deferred to P2/P3.
              Implemented capabilities are documented separately in Current State.
            </p>
            <div className="help-recipe-list">
              {plannedAreas.map((area) => (
                <article key={area.title}>
                  <h3>{area.title}</h3>
                  <p>{area.items}</p>
                </article>
              ))}
            </div>
            <p>
              <a href={ROADMAP_URL} target="_blank" rel="noreferrer">
                Read the comprehensive node and module plan{' '}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </p>
          </section>

          <section className="help-section help-shortcuts">
            <h2><Keyboard size={15} aria-hidden="true" /> Shortcuts</h2>
            <dl>
              <div><dt>Add/search</dt><dd><kbd>/</kbd></dd></div>
              <div><dt>Play/pause</dt><dd><kbd>Space</kbd></dd></div>
              <div><dt>Undo</dt><dd><kbd>Ctrl/Cmd Z</kbd></dd></div>
              <div><dt>Redo</dt><dd><kbd>Ctrl/Cmd Shift Z</kbd></dd></div>
              <div><dt>Delete selection</dt><dd><kbd>Delete</kbd></dd></div>
              <div><dt>Close a panel</dt><dd><kbd>Esc</kbd></dd></div>
            </dl>
          </section>
        </div>

        <footer className="help-footer">
          <div>
            <strong>VideoBrain</strong>
            <span>Browser-native visual signal studio · proof of concept</span>
          </div>
          <div className="help-footer-links">
            <a href={USER_GUIDE_URL} target="_blank" rel="noreferrer">
              User guide <BookOpen size={12} aria-hidden="true" />
            </a>
            <a href={COMPONENT_CATALOG_URL} target="_blank" rel="noreferrer">
              Component catalog <ExternalLink size={12} aria-hidden="true" />
            </a>
            <a href={ROADMAP_URL} target="_blank" rel="noreferrer">
              Full roadmap <ExternalLink size={12} aria-hidden="true" />
            </a>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
              <GitFork size={13} aria-hidden="true" /> Contribute on GitHub
            </a>
          </div>
        </footer>
      </section>
    </div>
  );
}
