# External-Screen Preset Audit (Step 2 artifact)

Project: /host/opt/dev-projects/videobrain (NOTE: real path is /host/opt/... not /opt/...)

## Schema facts (verified by full file reads)

### OutputLayout (src/store/contracts.ts:235-244) — the ONLY projection schema
- id: string
- name: string
- width: number        (px; e.g. 1920)
- height: number       (px; e.g. 1080)
- layoutX: number      (screen-relative placement px)
- layoutY: number      (screen-relative placement px)
- surfaces: readonly SurfaceLayout[]
- blend?: OutputBlendSettings (edges l/r/t/b fractions, curve 0.1..8, gamma 1..3.2,
  brightness, blackLevelLift)

SurfaceLayout: id, sourceNodeId, sourceUvRegion {u0,v0,u1,v1}, warp (SurfaceMeshWarp|null),
maskPaths (SurfaceMaskPath[]: points[], closed, feather, nodes?), outputId, layerIndex,
visible, blend ('normal'|'add'|'multiply'|'screen'), opacity (number).

Ceilings: MAX_OUTPUT_LAYOUTS=8, MAX_SURFACE_LAYERS_PER_OUTPUT=16,
MAX_BLEND_EDGE_FRACTION=0.5, curve [0.1,8], gamma [1,3.2].

### Preset registry mechanism (verified, src/graph/presets.ts)
- eventPresets.ts exports: EVENT_PRESETS (const array of {id,title,description}) and
  EVENT_PRESET_FACTORIES (Record<string, () => GraphDocument>).
- presets.ts imports both; spreads EVENT_PRESETS into GRAPH_PRESETS and
  EVENT_PRESET_FACTORIES into PRESET_FACTORIES: Record<GraphPresetId, () => GraphDocument>.
- GraphPresetId derives from GRAPH_PRESETS `as const`, so adding to both exports in
  eventPresets.ts registers everything automatically. There is NO separate
  EVENT_PRESET_IDS / EVENT_PRESET_DOCUMENTS export (prior-run notes were inaccurate).
- Factory pattern: node(kind, id, x, y, params?) + wire(src, srcPort, dst, dstPort);
  chains end at node('display', ...) — display has NO params, routing is edge-only.

## Projection settings audit — requested -> schema field -> verdict

| Requested setting             | Where it lives                                                        | Classification | Verdict |
|-------------------------------|-----------------------------------------------------------------------|----------------|---------|
| External output target/screen | presentationWindow.ts (openPresentation + getScreenDetails at runtime; window features width/height/left/top) | Runtime UI behavior, NOT a schema field | OUT OF SCOPE (cannot be authored as a param) |
| Resolution 1920x1080          | OutputLayout.width / OutputLayout.height                              | Real schema field (persisted via projectStore outputLayouts) | WHITELISTED — but only in OutputLayout, which presets do not author |
| Aspect ratio                  | nowhere; derived from width/height                                    | Absent | UNSUPPORTED (documented gap; never author it) |
| Presentation window behavior  | presentationFeatures() computes chrome-free window from OutputLayout; PreviewPanel fullscreen via canvas.requestFullscreen | Hardcoded runtime behavior | OUT OF SCOPE (no field) |
| Mirror / extend / duplicate   | no such fields; presentation mirroring is canvas-level in the UI      | Absent as schema | UNSUPPORTED gap |
| Audio routing (device/volume) | audioOutput operator: params: {} (operators.ts:476-484); routes to "this browser tab" only; no device/volume fields anywhere | Operator exists, zero params | UNSUPPORTED gap; only whitelisted audio path = include an `audioOutput` node wired from a source (as file-preview does) |
| Keystone / quad warp          | projectorMapping operator (x0..y3, scale, edgeMode)                   | Real graph params (see projection-mapping-lab) | WHITELISTED as graph params |
| Display routing               | display: params: {}                                                   | Confirmed no params | Presets express output routing solely through the edge into display |

## Conclusion for authoring (Step 3)
- Presets are GraphDocuments; they cannot carry OutputLayout fields. The projection-relevant
  graph-level whitelist is: a frame chain ending in `display` (no params), optionally
  `projectorMapping` warp params, and optionally an `audioOutput` node (no params) for audio.
- New preset: id `external-screen-presentation` in src/graph/eventPresets.ts: add a metadata
  entry to EVENT_PRESETS and a factory to EVENT_PRESET_FACTORIES — e.g. plasma/gradient
  source -> optional projectorMapping -> display, plus audioOutput fed from a source.
- Gaps to document (never invent fields): aspect ratio, screen/target selection,
  mirror/extend/duplicate, audio device selection, audio volume.
