# ⚠️ Docker-Only Deployment

**This service MUST run exclusively in Docker.** Do not attempt to run it on the host machine.

## Why Docker-Only?

- **Isolation**: Dependencies and configuration are contained and won't conflict with the host
- **Resource Management**: CPU, memory, and GPU resources are properly allocated and limited
- **Port Management**: All ports are mapped consistently through Docker networking
- **Easy Restart**: Clean stop/start cycles through Docker Compose
- **Consistency**: Ensures the entire stack behaves identically across environments

## Startup

**Use the main stack script (recommended):**
```bash
bash /opt/core-services/scripts/stack start
```

**Or start this service's Docker Compose directly:**
```bash
cd /opt/videobrain
docker compose up -d
docker compose logs -f
```

## Shutdown

**Via main stack script:**
```bash
bash /opt/core-services/scripts/stack stop
```

**Or stop this service's Docker Compose:**
```bash
cd /opt/videobrain
docker compose down
```

## Documentation

For comprehensive deployment and configuration details, see:
- [`AGENTS.md`](AGENTS.md) - Quick reference for Docker-only requirement
- [`.github/instructions/instructions.md`](.github/instructions/instructions.md) - Full deployment guide

---

# VideoBrain

VideoBrain is a browser-native visual signal studio. Its **Signal Graph** combines typed control, text, frame, and audio paths with a multipass GPU renderer and browser audio runtime in one static web application.

The proof of concept opens into a working composition and runs locally without an account, backend, or device permission. Connect signal nodes to visual parameters, rewire frame processors, tune values directly in the nodes, and watch the result update live.

## What is included

- Typed `control.f32`, `text.utf8`, `frame.rgba`, and `audio.block` connections
- Local image, video, and audio files with browser playback controls
- Audio Mixer with 2/4/8 source routing, per-source gain, and three-band EQ
- Explicit Audio Output monitoring with relative dBFS metering
- Audio Spectrum FFT analysis of any patched block, with draggable per-band
  center frequency and Q, plus Audio Trigger envelopes and an implied beat clock
- Demand-rooted graph compilation with cycle rejection
- Procedural GPU sources, warp, blend, trails, spiral feedback, internally
  rate-capped strobe processing, color grading, and display
- Solid color, soft thresholding, alpha masks, Porter-Duff compositing,
  four-input frame switching, and control-driven blur
- Single-pass Levels, HSV/HSL, Luma/Chroma Key, Displace, Edge, Pixelate,
  Tile/Kaleidoscope, Channel Shuffle, and alpha-correct control-driven Crossfade,
  with four complete teaching patches
- Chromatic Aberration, Bloom / Glow, Scanlines, Liquid Morph, pointer-driven
  Liquid Metaballs with bounded collision physics, and instanced Particle
  Transition; Prism & Glow, Liquid Surface, Particle Transition, and Infinity
  Mirror labs demonstrate the [WebGL2 effect contracts](docs/ARCHITECTURE.md#extended-webgl2-frame-effects)
- Shape primitives and a Vector Shape drawing editor with SVG import/export
- Text with local font import, alignment, wrapping, and live string input; multiline text and AI Chat drafts commit with Apply
- Seeded value, simplex, cellular, curl, and fractal Noise, with Poster Maker and Noise Lab starters
- GLSL Shader Source with an Apply editor, four patchable float uniforms, static complexity budgets, compile diagnostics, and a Shader Lab starter
- Linear, radial, and conic Gradient with 2–8 color stops, color pickers, alpha controls, and a Gradient Lab starter
- Transport/beat clocks, deterministic automatic source selection, oscillator,
  pointer position/held/press/release, editable XY pad, and opt-in microphone
  controls
- Reusable Constant, Math, Map Range, and Smooth control building blocks
- Explicit boolean/event wires, decisions, retained controls, timers/envelopes,
  timed transitions, step sequencing, and bounded value cues; see [Events and sequencing](docs/EVENTS.md)
- [Signal test nodes](docs/SIGNAL_TESTS.md) for numeric/text readouts, boolean
  edges, and visible/manual bangs, including monitoring without a Display
- MIDI notes/CC Learn and Bitfocus Companion action mappings for parameters,
  frame-source selection/advance, and visual transport; optional Stream Deck
  control through Companion or a MIDI plugin
- Opt-in live camera frames with facing, fit, and mirror controls
- Transform 2D with translation, scale, rotation, pivot, and edge modes
- Typed vector/geometry/material/camera/light nodes and Three.js Render 3D,
  with 3D Primitive Lab and Vector & Grid Lab; see [3D Scene Foundation](docs/SCENE_3D.md)
- AI Chat prompt text and a Video Model node with a permission-free built-in
  visual preview plus compatible user-run local/API adapter modes
- A ComfyUI Generate node that queues allowlisted image and clip workflows on
  your own ComfyUI server and keeps the result as a stored asset; see
  [Model Connectors](docs/MODEL_CONNECTORS.md#comfyui-generate-node)
- Live WebGL2 output with play, pause, reset, fullscreen, and selectable
  display-synced/60/30 fps monitor pacing
- **Multiple output layouts** with named outputs, per-output surfaces, mesh warp,
  mask paths, blend modes, and layer ordering; open clean presentation windows
  bound to specific screens via the Window Management API
- **Presentation windows** — chrome-free output windows that mirror the renderer
  canvas, with optional screen binding and automatic canvas mirroring
- **Polling API** — simple HTTP server (port 8934) for graph synchronization and
  control events without WebSockets; supports ETag conditional requests, partial
  patch updates, and control event polling
- **Control bridge** — explicit `initializeControlBridge()` reading
  `VITE_CONTROL_BRIDGE_URL` at runtime, with graceful WebSocket error handling
- **Boot diagnostics** — 4-second startup watchdog that renders errors before
  React mounts
- Node creation, connection, deletion, movement, and parameter editing
- Searchable, collapsible node categories backed by the operator registry
- A New patch menu with Blank Canvas and complete starter graphs, including Shape Studio and Gradient Lab
- Always-visible inline sliders, selects, and XY controls synchronized with the inspector
- Undo and redo for project edits
- Versioned local autosave plus JSON import and export (includes output layouts)
- Transactional import validation with bounded graph and GPU resource budgets
- Responsive editor layout and keyboard shortcuts
- Built-in Help & About guide with quick-start recipes and contribution links
- A local Storybook component catalog (`npm run storybook`, port 6006)

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. The production build is fully static:

```bash
npm run verify
npm run preview
```

Run the component catalog separately during UI development:

```bash
npm run storybook
```

Build the static site with `npm run build`, or the catalog with
`npm run build:storybook`.

### Run with Polling API (optional)

The polling API provides a WebSocket-free HTTP interface for external graph
synchronization and control. It runs on port 8934 by default.

```bash
# Terminal 1: start the polling API
POLLING_API_KEY=your-secret-key npm run polling:dev

# Terminal 2: start the web app
npm run dev
```

Or use Docker Compose for the full stack (web, control, polling, MCP):

```bash
docker compose -f docker-compose.full.yml up --build
```

Environment variables for the polling API:
- `POLLING_API_KEY` — required API key (or `CONTROL_API_KEY` as fallback)
- `POLLING_PORT` — default 8934
- `POLLING_HOST` — default 0.0.0.0
- `POLLING_GRAPH_FILE` — default `./data/polled-graph.json`

The web app reads `VITE_CONTROL_BRIDGE_URL` at build time to enable the
WebSocket control bridge. Set it to `wss://your-host/videobrain-control/ws`
when deploying behind Traefik.

## Controls

Reusable JSON, CSV, stream-message samples, and malformed-input cases are in
[public/test-data/README.md](public/test-data/README.md), with expected values
and recipes for the data controls. They are served under the app's
`test-data/` URL.

The **Controllers** toolbar dialog maps MIDI notes/CC or Stream Deck through
Bitfocus Companion to parameters, frame-source select/advance, and visual
transport. MIDI access and remote control are opt-in and start disarmed.
See [MIDI, Bitfocus Companion, and Stream Deck setup](docs/CONTROLLERS.md) for permissions, mapping,
Companion request examples, bridge security, and current limitations.

The **Output Layouts** panel (toolbar button: layout dashboard icon) creates and
configures multiple named outputs. Each output defines a resolution, layout
position, and a list of surfaces that map graph frame sources to regions of the
output. Surfaces support mesh warp (up to 32×32), Bezier mask paths, blend
modes (normal, add, multiply, screen), opacity, layer ordering, and UV region
cropping. The **Single Projector** starter in **New Patch** creates a ready-to-
run visual, a full-frame output, and a routed Display source; it adopts the
detected secondary screen's resolution. The same preset is available from the
Output Layouts panel for an existing graph. Press the monitor icon on an output
to open a **presentation window** — a clean, chrome-free browser window that
mirrors the compositor output. When the browser supports the Window Management
API and the user grants permission, the window is placed on a non-primary screen
when available; otherwise it remains manually placeable.

A **Polling API** (port 8934, `server/polling-api.mjs`) provides a WebSocket-free
alternative for external control and graph synchronization. It exposes REST
endpoints for full graph replacement (`POST /api/graph`), partial patch updates
(`POST /api/graph/patch`), conditional graph fetching (`GET /api/graph` with
`If-None-Match`), control event submission (`POST /api/control`), and control
event polling (`GET /api/control/events`). All endpoints require an `X-Api-Key`
header. The companion `PollingGraphConnector` React component (`src/components/PollingGraphConnector.tsx`)
and `usePollingGraph` hook (`src/hooks/usePollingGraph.ts`) handle bidirectional
sync with configurable intervals.

| Action | Shortcut |
| --- | --- |
| Undo | `Ctrl/Cmd + Z` |
| Redo | `Ctrl/Cmd + Shift + Z` |
| Delete selected nodes or links | `Backspace` / `Delete` |
| Play or pause | `Space` while focus is outside a form control |
| Open node search | `/` |
| Dismiss a panel | `Escape` |
| Open Output Layouts panel | Toolbar layout-dashboard button |
| Open presentation window | Monitor icon on output layout card |

### Live camera and audio controls

Camera and microphone input are optional and begin only after pressing the
explicit start control inside the corresponding node (the same controls also
appear in the Inspector). Merely adding, selecting, or wiring a device node does
not start it. For a direct camera check, connect **Video Input · Frame** to
**Display · Source**, press **Start camera**, and approve the browser prompt.

**Audio Level owns the microphone session.** It emits a normalized `control.f32`
Level value calculated as `clamp((input - Floor) * Gain, 0, 1)`. Floor rejects
quiet background noise and Gain changes analysis sensitivity; neither setting is
speaker volume. Connect **Audio Level · Level** to any compatible control input,
including **Flow Field · Energy**, **Warp · Amount**, **Blend · Mix**, **Trails ·
Feedback**, or **Color Grade · Hue/Exposure/Saturation**. While connected, the
incoming control replaces that target's inline slider value. Audio Level also
publishes the captured **Audio** block so analyzers can read it. Analysis never
reaches the speakers by itself; routing that block into **Audio Output** monitors
the microphone aloud and can cause howlround, so use headphones. With no
microphone running, Audio Level reads silence — there is no synthetic fallback.

### Audio analysis: spectrum, triggers, and an implied beat clock

**Audio Spectrum** has no device controls of its own. Patch any `audio.block`
into its **Audio** input — **Audio Level · Audio**, **File · Audio**, or **Audio
Mixer · Audio** — and it publishes Level, Bass, Mid, and Treble controls. An
empty input reads silence.

Each band is a resonant filter with its own center frequency and Q. Drag the
three coloured handles on the node's response curve: left and right set the
center frequency on a logarithmic scale, up and down set Q, which is how tightly
the band rejects everything either side of that center. A low Q listens broadly;
a high Q isolates one narrow region, so Bass can lock onto a kick while Treble
follows only the hats. The same values are available on the Bass/Mid/Treble Hz
and Q sliders, and the curve redraws as either changes.

**Audio Trigger** turns a band's rise above its own rolling average into a
Trigger gate and a decaying Envelope, so it stays responsive at any volume
without re-tuning the threshold. **Audio Beat Clock** infers tempo from the
spacing between those triggers and reports Phase, Beat, Bar, BPM, and Confidence,
free-running at its Resting BPM until triggers arrive. Open the **Audio Beat
Pulse** starter for the complete path.

The built-in Signal Graph's Video Model starts in a procedural preview that
performs no model inference or network request, so the default project requests
neither device permission nor a server connection.

### Local file audio

File exposes **Frame** and **Audio** outputs. Connect **Audio** to **Audio
Output**, then press **Enable audio** in that node. Browser audio remains muted
until explicit activation. Image files provide no audio; audio-only files use
the same File player controls without a Frame signal. The meters show relative
dBFS and are not calibrated physical SPL measurements. Play, pause, stop, and
seek remain controlled by the File node.

Use **Audio Mixer** between File and Audio Output when combining sources. Set
Sources to 2, 4, or 8, connect the corresponding Audio ports, adjust each
source gain, and use Low EQ, Mid EQ, and High EQ for the shared three-band tone
shaping.

Use **New patch** to start from Blank Canvas, Full Studio, Beat-Synced
Color, Spiral Feedback Lab, Two-World Mixer, Control Math, Smooth Pointer,
Transform Playground, Mask & Composite Lab, Beat Switcher, Live Cut Lab, Audio
Soft Focus, Pointer Bend, Mic Pulse Trails, Camera Dream, or Prompted Visual
Preview, or Local File Preview. Local File Preview uses an explicit file picker
and keeps the selected image, video, or audio in this browser session. The graph
replacement is undoable, but it stops active camera and
microphone sessions, closes model connections, and clears session-only model
keys. Device-based starters remain in fallback mode until access is explicitly
enabled again.

### Shapes and SVG artwork

Find **Shape** and **Vector Shape** under **Generators** in the operator
catalog, or open **New patch > Shape Studio** for a connected example.
Shape generates ellipses, rectangles, triangles, polygons, and stars on a
transparent background. Size and outline width are fractions of the shorter
output dimension; equal width and height produce circles or squares.

Vector Shape's **Edit artwork** opens a local editor for freehand paths,
primitive objects, selection, scaling, rotation, fill/stroke, layer ordering,
and undo/redo. **Apply artwork** commits one project edit; **Cancel** leaves
the previous artwork unchanged. SVG import/export is available in the editor,
with a direct import button on the node and in the Inspector.
Artwork is included in autosave and JSON export, not tied to a session file.

SVG import accepts static paths, shapes, gradients, and clipping up to 150 KB
and 512 elements. Convert text and use instances to paths first. Scripts,
animation, embedded images, external resources, and unsupported elements are
rejected. Both nodes work without permissions or network access.

### Teaching examples

| Starter | Nodes it teaches | Visible result |
| --- | --- | --- |
| Control Math | Constant, Math, Map Range | A scaled oscillator is remapped to crossfade two visual sources. |
| Smooth Pointer | Map Range, Smooth, Transform 2D | Pointer X becomes centered translation with separate rise and fall response. |
| Transform Playground | Constant, Map Range, Transform 2D | XY position, automatic rotation, scale, pivot, and edge behavior remain immediately editable. |
| Mask & Composite Lab | Solid, Threshold, Mask, Composite | An animated matte cuts out a frame before it is layered over a flat background. |
| Beat Switcher | Frame Switch | Bar phase selects four visibly different frame sources in tempo. |
| Live Cut Lab | Auto Selector, Strobe | A seeded shuffle bag cuts among four sources while shared phase drives a softened invert pulse. |
| Audio Soft Focus | Blur | Demo or microphone energy is mapped to a 0–18 pixel blur radius. |
| Spiral Feedback Lab | Spiral Feedback | The retained prior output rotates and zooms around an XY-controlled center before the live frame is blended in. |

Every teaching node in this set is connected to a reachable graph branch that
ends at Display; none of these starters contains a disconnected demonstration.

Live Cut Lab is permission-free and uses a 1.5-second interval, or about 0.67
pulse cycles per second. Auto Selector emits both the selected integer index and
normalized phase; its seeded shuffle-bag order visits each configured index once
before reshuffling. Replace any one source with **Video Input · Frame**, then
press **Start camera** inside Video Input to incorporate live video.

**Photosensitivity warning:** Strobe creates flashing or rapidly changing
imagery. Its internal Rate is hard-capped at 3 Hz, but a connected Phase input
overrides Rate and can change faster; keep external phase at or below 3 cycles
per second. This does not make flashing source footage safe. Set Amount to 0 for
an immediate visual bypass, or delete Strobe and reconnect its source directly
to the next processor.

Spiral Feedback is a purpose-built internally stateful image effect, not a
general graph-delay primitive. Feedback means the fraction retained after one
elapsed visual second and is bounded below full retention. Pause leaves its
history unchanged; **Return to frame zero** discards that history and
deterministically seeds it again from the frame-zero source. These rules keep
the result tunable while ordinary graph cycles remain invalid.

The bundled Spiral Feedback Lab stays permission-free. To spiral a live incoming
image instead, replace its Cells connection with **Video Input · Frame**, then
press **Start camera** inside Video Input and approve the browser prompt. Adding
or wiring the camera node alone never starts it.

Local/API model modes connect only to endpoints implementing the
`videobrain.frames.v1` adapter contract; arbitrary vendor endpoints are not
directly compatible. Endpoint URLs and prompts are project data, while API keys
remain in memory for the current tab and are never saved or exported. Camera
frames leave the tab only when Video Input is live, directly connected to a
Video Model, and its compatible WebSocket is connected. API mode and any
session key require HTTPS/WSS; credential-free plain transport is limited to a
Local loopback adapter. The hosted secure page rejects both `ws://` and
`http://` model endpoints, so use a local development page for a plaintext
loopback endpoint or give the adapter TLS.
Other visual inputs affect Preview mode locally but are not uploaded by this
release.

### ComfyUI Generate

**ComfyUI Generate** is a separate contract from Video Model. Instead of
streaming frames, it queues one job against a ComfyUI server you run, then keeps
the finished image or clip as a stored asset. Enter the server address, press
**Connect server** to read its version, installed nodes, and models, pick a model
for each slot, then press **Generate**.

Only reviewed, built-in workflows are submitted. VideoBrain never executes an
imported or pasted ComfyUI workflow, and it checks that the server actually has
the required nodes and model files before queueing anything, so a missing
checkpoint produces a plain message rather than a server error. Cancel removes a
queued job by id, and the server-wide interrupt is used only when the queue
confirms the running job is yours — a shared server is never interrupted on your
behalf. Jobs stop at a twenty-minute budget and outputs are capped at 20 MB.

A Comfy Cloud key, if you enter one, stays in memory for the tab, requires
HTTPS, and is forwarded only to workflows whose nodes call Comfy's hosted API.
The bundled workflows run entirely on your own hardware and bill nothing.

The monitor's frame-pacing menu defaults to **Display sync**, which renders once
per browser display callback. Choose **60 fps** or **30 fps** to cap GPU
work while keeping playback time synchronized. Fixed modes skip render slots on
the same animation-frame scheduler, so delayed callbacks do not accumulate timer
drift. The FPS readout is a rolling measurement of monitor renders.

## Current state and planned development

[Current State](docs/CURRENT_STATE.md) records implemented capabilities and
distinguishes source implementation, verification, and deployment.
[Planned Development](docs/PLANNED_DEVELOPMENT.md) defines the remaining
**show orchestration/recording** and **particles/richer 3D** workflows on the
implemented event and 3D foundations. The transactional show-command scheduler
remains P0; complete workflows are P1. Other unfinished work is explicitly P2/P3,
not a competing release requirement. Implemented nodes are not repeated as
future tasks.

## Project structure

```text
src/graph/       Serializable graph model, registry, validation, and planning
src/engine/      WebGL2 programs, texture passes, feedback state, and presentation
src/store/       Commands, history, persistence, and session state
src/components/  Editor, nodes, inspector, monitor, and application chrome
server/          Polling API (port 8934) for graph sync and control events
mcp/             MCP server for coding-agent graph authoring
stories/         Production-component examples and state matrices
docs/            Architecture and MVP decision records
infra/           CloudFormation for the production static site
scripts/         Fixture generation, graph inspection, infrastructure bootstrap,
                 and manual deployment helpers
e2e/             End-to-end browser tests (Playwright)
tests/           Unit and integration test fixtures
```

The editor never owns GPU resources, and the renderer never mutates the project. See [Architecture](docs/ARCHITECTURE.md), [Graph Protocol Strategy](docs/GRAPH_PROTOCOL_STRATEGY.md), [the MVP decision](docs/MVP.md), [Model Connectors](docs/MODEL_CONNECTORS.md), [Current State](docs/CURRENT_STATE.md), and [Planned Development](docs/PLANNED_DEVELOPMENT.md) for runtime contracts, implementation boundaries, and delivery priorities.

An MCP server exposes the graph to coding agents: it serves the operator schema
and compiler-verified worked examples generated from the production registry,
and validates authored graphs with the real compiler before they are applied to
a live tab. See [MCP Authoring](docs/MCP_AUTHORING.md) and
[Projection Mapping](docs/MAPPING.md).

Use the question-mark button in the app for a quick start, signal concepts, current nodes, starter recipes, device guidance, and direct contribution links.

## Docker

The app runs locally in Docker; see the `docker-compose.*.yml` files. No hosted or CI/CD deployment is configured.

## Status

This is an intentionally focused proof of concept. The built-in Video Model preview is a visual stand-in, not an inference runtime. Three-dimensional scenes, arbitrary scripting, custom shaders, bundled model execution, cloud projects, collaboration, and sample-accurate audio processing remain outside the first release.
