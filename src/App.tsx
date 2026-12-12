import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  Bot,
  CircleHelp,
  CircleCheck,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  SkipBack,
  Upload,
  SlidersHorizontal,
  LayoutDashboard,
} from 'lucide-react';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import {
  MAX_GRAPH_JSON_BYTES,
  createGraphPreset,
  getGraphPreset,
  tryCompileGraph,
  type GraphPresetId,
  type GraphNode,
  type GraphParamValue,
  type NodeKind,
} from './graph';
import type { AudioAnalysisFrame, AudioAnalysisSnapshot, RenderResult } from './engine';
import { CommandPalette } from './components/CommandPalette';
import { AgentPanel } from './components/AgentPanel';
import type { AgentContext } from './agent/types';
import { GraphEditor } from './components/GraphEditor';
import { HelpDialog } from './components/HelpDialog';
import { ControllerDialog } from './components/ControllerDialog';
import { controller } from './control/controller';
import type { OperatorFlowNode } from './components/OperatorNode';
import { Inspector } from './components/Inspector';
import { MobileMenu } from './components/MobileMenu';
import { NewPatchMenu } from './components/NewPatchMenu';
import type { SearchableGraphNode } from './components/NodeSearch';
import type { OperatorInputRuntime } from './components/operatorInputRuntime';
import { OperatorLibrary } from './components/OperatorLibrary';
import { PreviewPanel } from './components/PreviewPanel';
import { OutputLayoutsPanel } from './components/OutputLayoutsPanel';
import { useAudioLevel } from './hooks/useAudioLevel';
import { useVideoInput } from './hooks/useVideoInput';
import {
  getFileInputController,
  getFileInputControllers,
  subscribeFileInputs,
  type AudioMixerConfig,
} from './hooks/useFileInput';
import { useVideoModel } from './hooks/useVideoModel';
import { useNetworkVideo } from './hooks/useNetworkVideo';
import { useComfyGenerate } from './hooks/useComfyGenerate';
import { useSceneAssets } from './hooks/useSceneAssets';
import {
  projectStore,
  useGraphDocument,
  usePlaying,
  useProjectStore,
  useSelectedNodeId,
  useOutputLayouts,
  useSetOutputLayouts,
  type PersistenceState,
} from './store';
import {
  mirrorPresentationCanvas,
  openPresentation,
  requestScreens,
  type PresentationHost,
  type ScreenBinding,
} from './engine/presentationWindow';
import { createOutputLayoutPreset } from './engine/outputLayoutPresets';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

/** Non-standard Window Management API, typed loosely since TS DOM lib lacks it. */
function getWindowScreenDetails(): PresentationHost['getScreenDetails'] {
  const candidate = (window as { getScreenDetails?: unknown }).getScreenDetails;
  return typeof candidate === 'function'
    ? (candidate as PresentationHost['getScreenDetails'])
    : undefined;
}

export function App() {
  return (
    <ReactFlowProvider>
      <Studio />
    </ReactFlowProvider>
  );
}

function Studio() {
  const [controllersOpen, setControllersOpen] = useState(false);
  const graphDocument = useGraphDocument();
  const selectedNodeId = useSelectedNodeId();
  const playing = usePlaying();
  const canUndo = useProjectStore((state) => state.canUndo);
  const canRedo = useProjectStore((state) => state.canRedo);
  const persistenceState = useProjectStore((state) => state.persistenceState);
  const addNode = useProjectStore((state) => state.addNode);
  const deleteNode = useProjectStore((state) => state.deleteNode);
  const moveNode = useProjectStore((state) => state.moveNode);
  const setNodeParam = useProjectStore((state) => state.setNodeParam);
  const connect = useProjectStore((state) => state.connect);
  const disconnect = useProjectStore((state) => state.disconnect);
  const selectNode = useProjectStore((state) => state.selectNode);
  const togglePlaying = useProjectStore((state) => state.togglePlaying);
  const beginGesture = useProjectStore((state) => state.beginGesture);
  const endGesture = useProjectStore((state) => state.endGesture);
  const undo = useProjectStore((state) => state.undo);
  const redo = useProjectStore((state) => state.redo);
  const importProject = useProjectStore((state) => state.importProject);
  const exportProject = useProjectStore((state) => state.exportProject);
  const { fitView, screenToFlowPosition } = useReactFlow<OperatorFlowNode>();
  const audio = useAudioLevel();
  const audioInputState = audio.inputState;
  const disableMicrophone = audio.disableMicrophone;
  const {
    inputState: videoInputState,
    errorMessage: videoInputError,
    facingMode: videoFacingMode,
    videoElement,
    videoRef,
    enableCamera,
    disableCamera,
  } = useVideoInput();
  const mixerConfig = useMemo<AudioMixerConfig | null>(() => {
    const mixer = graphDocument.nodes.find((node) => node.kind === 'audioMixer');
    if (!mixer) {
      return null;
    }
    return {
      sourceCount: typeof mixer.params.sourceCount === 'string' ? Number(mixer.params.sourceCount) : 2,
      gains: Array.from({ length: 8 }, (_, index) => {
        const value = mixer.params[`gain${index + 1}`];
        return typeof value === 'number' ? value : 1;
      }),
      low: typeof mixer.params.low === 'number' ? mixer.params.low : 0,
      mid: typeof mixer.params.mid === 'number' ? mixer.params.mid : 0,
      high: typeof mixer.params.high === 'number' ? mixer.params.high : 0,
    };
  }, [graphDocument.nodes]);
  const fileControllers = useSyncExternalStore(
    subscribeFileInputs,
    getFileInputControllers,
    getFileInputControllers,
  );
  const firstFileNodeId = graphDocument.nodes.find((node) => node.kind === 'file')?.id;
  const fallbackFile = firstFileNodeId
    ? fileControllers.get(firstFileNodeId) ?? null
    : null;
  const sampleMicrophoneAudio = audio.sampleAudio;
  const sampleAudio = useCallback(
    (): AudioAnalysisSnapshot => {
      const frame = sampleMicrophoneAudio();
      const sources: Record<string, AudioAnalysisFrame> = {};
      graphDocument.nodes.forEach((node) => {
        if (node.kind === 'file') {
          const file = fileControllers.get(node.id);
          const fileFrame = file?.sampleAudio?.();
          if (fileFrame) sources[node.id] = fileFrame;
        }
      });
      return { frame, sources };
    },
    [fileControllers, graphDocument.nodes, sampleMicrophoneAudio],
  );
  const audioRouteConnected = useMemo(() => {
    const reverse = new Map<string, string[]>();
    graphDocument.edges.forEach((edge) => {
      const sources = reverse.get(edge.target.nodeId) ?? [];
      sources.push(edge.source.nodeId);
      reverse.set(edge.target.nodeId, sources);
    });
    const pending = graphDocument.nodes
      .filter((node) => node.kind === 'audioOutput')
      .map((node) => node.id);
    const seen = new Set<string>();
    while (pending.length) {
      const nodeId = pending.pop();
      if (!nodeId || seen.has(nodeId)) continue;
      seen.add(nodeId);
      if (graphDocument.nodes.find((node) => node.id === nodeId)?.kind === 'file') {
        return true;
      }
      pending.push(...(reverse.get(nodeId) ?? []));
    }
    return false;
  }, [graphDocument.edges, graphDocument.nodes]);
  const getRuntimeFile = useCallback(
    (nodeId: string) => {
      const direct = getFileInputController(nodeId);
      if (direct) return direct;
      const reverse = new Map<string, string[]>();
      graphDocument.edges.forEach((edge) => {
        const sources = reverse.get(edge.target.nodeId) ?? [];
        sources.push(edge.source.nodeId);
        reverse.set(edge.target.nodeId, sources);
      });
      const pending = [nodeId];
      const seen = new Set<string>();
      while (pending.length) {
        const current = pending.pop();
        if (!current || seen.has(current)) continue;
        seen.add(current);
        const file = getFileInputController(current);
        if (file) return file;
        pending.push(...(reverse.get(current) ?? []));
      }
      return null;
    },
    [graphDocument.edges],
  );
  const videoModel = useVideoModel(
    graphDocument,
    videoInputState === 'live' ? videoElement : null,
  );
  const networkVideo = useNetworkVideo(graphDocument);
  const comfyGenerate = useComfyGenerate(graphDocument);
  const sceneAssets = useSceneAssets(graphDocument);
  const externalFrameSources = useMemo(() => new Map<string, HTMLImageElement | HTMLVideoElement>([
    ...videoModel.frames,
    ...networkVideo.sources,
    ...comfyGenerate.sources,
  ]), [videoModel.frames, networkVideo.sources, comfyGenerate.sources]);
  const resetVideoModels = videoModel.resetAll;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const previousGraphDocumentRef = useRef(graphDocument);
  const [runtime, setRuntime] = useState<RenderResult | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [outputLayoutsOpen, setOutputLayoutsOpen] = useState(false);
  const [availableScreens, setAvailableScreens] = useState<ScreenBinding[]>([]);
  const liveOutputCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const presentationMirrorsRef = useRef(new Map<string, () => void>());

  const outputLayouts = useOutputLayouts();
  const setOutputLayouts = useSetOutputLayouts();

  const handlePreviewCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
    liveOutputCanvasRef.current = canvas;
  }, []);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Store commands never throw; they record why they failed, and this shows it once.
  useEffect(
    () =>
      projectStore.subscribe((state, previous) => {
        if (state.error && state.error !== previous.error) {
          notify(state.error, 'error');
          state.clearError();
        }
      }),
    [notify],
  );

  // Initialize screen access on mount
  useEffect(() => {
    const host: PresentationHost = {
      open: (url, target, features) => window.open(url, target, features),
      getScreenDetails: getWindowScreenDetails(),
    };
    void requestScreens(host).then((access) => {
      if (access.state === 'granted') {
        setAvailableScreens([...access.screens]);
      }
    });
  }, []);

  const openPresentationWindow = useCallback(
    (outputId: string) => {
      const layout = outputLayouts.find((l) => l.id === outputId);
      if (!layout) return;

      const host: PresentationHost = {
        open: (url, target, features) => window.open(url, target, features),
        getScreenDetails: getWindowScreenDetails(),
      };

      // Find a screen if user has granted permission
      let targetScreen: ScreenBinding | null = null;
      if (availableScreens.length > 0) {
        // For now, just use the first non-primary screen, or the primary if only one
        targetScreen = availableScreens.find((s) => !s.isPrimary) ?? availableScreens[0] ?? null;
      }

      const result = openPresentation(host, layout, targetScreen);
      if (result.ok) {
        presentationMirrorsRef.current.get(outputId)?.();
        const mirror = mirrorPresentationCanvas(
          result.session,
          liveOutputCanvasRef.current,
          layout,
        );
        presentationMirrorsRef.current.set(outputId, mirror.stop);
      } else {
        notify(result.error, 'error');
      }
    },
    [outputLayouts, availableScreens, notify]
  );

  const graphInputRuntime = useMemo<OperatorInputRuntime>(
    () => ({
      networkVideo,
      comfyGenerate,
      sceneAssets,
      audioRouteConnected,
      audio: {
        inputState: audio.inputState,
        meterLevel: audio.meterLevel,
        enable: audio.enableMicrophone,
        disable: audio.disableMicrophone,
      },
      video: {
        inputState: videoInputState,
        errorMessage: videoInputError,
        facingMode: videoFacingMode,
        enable: enableCamera,
        disable: disableCamera,
      },
      file: {
        ...(fallbackFile ?? {
          source: null,
          frameSource: null,
          name: null,
          errorMessage: null,
          isVideo: false,
          isAudio: false,
          isPlaying: false,
          currentTime: 0,
          duration: 0,
          audioEnabled: false,
          audioAvailable: false,
          audioError: null,
          meterLevel: 0,
          meterDecibels: -60,
          choose: () => undefined,
          clear: () => undefined,
          play: () => undefined,
          pause: () => undefined,
          stop: () => undefined,
          seek: () => undefined,
          enableAudio: () => Promise.resolve(),
          disableAudio: () => undefined,
          sampleAudio: () => null,
          inputRef: { current: null },
        }),
        audioRouteConnected,
      },
      getFile: getRuntimeFile,
      mixerConfig,
    }),
    [
      audio.disableMicrophone,
      audio.enableMicrophone,
      audio.inputState,
      audio.meterLevel,
      mixerConfig,
      disableCamera,
      enableCamera,
      videoFacingMode,
      videoInputError,
      videoInputState,
      fallbackFile,
      getRuntimeFile,
      audioRouteConnected,
      networkVideo,
      comfyGenerate,
      sceneAssets,
    ],
  );

  useEffect(
    () => () => {
      window.clearTimeout(toastTimerRef.current);
      for (const stop of presentationMirrorsRef.current.values()) {
        stop();
      }
      presentationMirrorsRef.current.clear();
    },
    [],
  );

  useEffect(() => {
    const flushProject = () => {
      projectStore.flushPersistence();
    };
    const flushHiddenProject = () => {
      if (window.document.visibilityState === 'hidden') {
        flushProject();
      }
    };

    window.addEventListener('pagehide', flushProject);
    window.document.addEventListener('visibilitychange', flushHiddenProject);
    return () => {
      window.removeEventListener('pagehide', flushProject);
      window.document.removeEventListener('visibilitychange', flushHiddenProject);
    };
  }, []);

  const hasVideoInput = graphDocument.nodes.some((node) => node.kind === 'videoInput');
  useEffect(() => {
    if (!hasVideoInput && videoInputState !== 'idle') {
      disableCamera();
    }
  }, [disableCamera, hasVideoInput, videoInputState]);

  const hasAudioLevel = graphDocument.nodes.some(
    (node) => node.kind === 'audioLevel' || node.kind === 'audioSpectrum',
  );
  useEffect(() => {
    if (!hasAudioLevel && audioInputState !== 'idle') {
      disableMicrophone();
    }
  }, [audioInputState, disableMicrophone, hasAudioLevel]);

  useEffect(() => {
    if (!audioRouteConnected) {
      fileControllers.forEach((controller) => {
        if (controller.audioEnabled) controller.disableAudio();
      });
    }
  }, [audioRouteConnected, fileControllers]);

  useEffect(() => {
    const previousDocument = previousGraphDocumentRef.current;
    previousGraphDocumentRef.current = graphDocument;
    if (
      previousDocument === graphDocument ||
      (videoInputState !== 'live' && videoInputState !== 'requesting')
    ) {
      return;
    }

    const changedVideoInput = graphDocument.nodes.find((node) => {
      if (node.kind !== 'videoInput') {
        return false;
      }
      const previousNode = previousDocument.nodes.find(
        (candidate) => candidate.id === node.id && candidate.kind === 'videoInput',
      );
      return previousNode?.params.facing !== node.params.facing;
    });
    const requestedFacing = changedVideoInput?.params.facing;
    if (
      (requestedFacing === 'user' || requestedFacing === 'environment') &&
      requestedFacing !== videoFacingMode
    ) {
      void enableCamera(requestedFacing);
    }
  }, [enableCamera, graphDocument, videoFacingMode, videoInputState]);

  const handleNodeParamChange = useCallback(
    (nodeId: string, paramId: string, value: GraphParamValue) => {
      setNodeParam(nodeId, paramId, value);
    },
    [setNodeParam],
  );

  const placeNode = useCallback(
    (kind: NodeKind, sourceNode?: GraphNode) => {
      const stage = window.document.querySelector<HTMLElement>('.graph-stage');
      const bounds = stage?.getBoundingClientRect();
      const center = bounds
        ? screenToFlowPosition({
            x: bounds.left + bounds.width / 2,
            y: bounds.top + bounds.height / 2,
          })
        : { x: 0, y: 0 };
      const offset = (graphDocument.nodes.length % 5) * 18;
      const position = sourceNode
        ? { x: sourceNode.position.x + 36, y: sourceNode.position.y + 46 }
        : { x: center.x - 94 + offset, y: center.y - 55 + offset };
      // A failed add is reported through the store's error state.
      const nodeId = addNode(kind, position, sourceNode?.params);
      if (nodeId === null) return;
      selectNode(nodeId);
      notify(`${sourceNode ? 'Duplicated' : 'Added'} ${kind}.`);
    },
    [addNode, graphDocument.nodes.length, notify, screenToFlowPosition, selectNode],
  );

  const focusNode = useCallback(
    (nodeId: string) => {
      // Read the live store, not the render-time document, so callers holding
      // an older closure (the agent, mid-turn) still see just-added nodes.
      const target = projectStore.getState().document.nodes.find((node) => node.id === nodeId);
      if (!target) {
        return;
      }
      selectNode(nodeId);
      window.requestAnimationFrame(() => {
        void fitView({
          nodes: [{ id: nodeId }],
          padding: 0.35,
          minZoom: 0.6,
          maxZoom: 1.2,
          duration: 280,
        });
      });
    },
    [fitView, selectNode],
  );

  // The agent tools drive the same store the editor uses; focusNode lets a
  // tool reveal what it touched.
  const agentContext = useMemo<AgentContext>(() => ({ store: projectStore, focusNode }), [focusNode]);

  // A whole-graph replacement needs the same reset a preset load does.
  const handleAgentGraphReplaced = useCallback(() => {
    setResetToken((token) => token + 1);
    window.requestAnimationFrame(() => {
      void fitView({ padding: 0.12, minZoom: 0.45, maxZoom: 1.05 });
    });
  }, [fitView]);

  const resetRuntime = useCallback(() => {
    setResetToken((token) => token + 1);
    notify('Playback returned to frame zero.');
  }, [notify]);

  useEffect(() => controller.initialize(resetRuntime), [resetRuntime]);

  const startPreset = useCallback(
    (presetId: GraphPresetId) => {
      const preset = getGraphPreset(presetId);
      if (
        !window.confirm(
          'Replace the current patch with "' +
            preset.title +
            '"? The graph change can be undone, but live inputs and model ' +
            'connections will stop and must be restarted.',
        )
      ) {
        return;
      }

      disableCamera();
      disableMicrophone();
      resetVideoModels();
      controller.arm(false);
      const result = importProject(createGraphPreset(presetId));
      if (!result.ok) {
        notify(result.error ?? 'The starter graph could not be loaded.', 'error');
        return;
      }
      if (presetId === 'single-projector') {
        setOutputLayouts([
          createOutputLayoutPreset(
            'single-projector',
            'single-projector-display',
            availableScreens,
          ),
        ]);
      }
      setResetToken((token) => token + 1);
      window.requestAnimationFrame(() => {
        void fitView({ padding: 0.12, minZoom: 0.45, maxZoom: 1.05 });
      });
      notify(preset.title + ' loaded.');
    },
    [
      disableCamera,
      disableMicrophone,
      fitView,
      availableScreens,
      importProject,
      notify,
      resetVideoModels,
      setOutputLayouts,
    ],
  );

  const downloadProject = useCallback(() => {
    const blob = new Blob([exportProject()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = 'videobrain-project.json';
    anchor.click();
    URL.revokeObjectURL(url);
    notify('Project exported.');
  }, [exportProject, notify]);

  const loadProjectFile = useCallback(
    async (file: File | undefined) => {
      if (!file) {
        return;
      }
      if (file.size > MAX_GRAPH_JSON_BYTES) {
        notify(
          `Project file exceeds the ${MAX_GRAPH_JSON_BYTES.toLocaleString()}-byte limit.`,
          'error',
        );
        return;
      }
      const contents = await file.text();
      controller.arm(false);
      const result = importProject(contents);
      if (result.ok) {
        setResetToken((token) => token + 1);
        notify('Project imported.');
      } else {
        notify(result.error ?? 'The project could not be imported.', 'error');
      }
    },
    [importProject, notify],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (helpOpen || controllersOpen) {
        return;
      }
      const target = event.target;
      const inForm =
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        setCommandOpen(false);
        setAgentOpen((open) => !open);
      } else if (!inForm && event.key === ' ') {
        event.preventDefault();
        togglePlaying();
      } else if (!inForm && event.key === '/') {
        event.preventDefault();
        setCommandOpen(true);
      } else if (event.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, helpOpen, controllersOpen, redo, togglePlaying, undo]);

  const selectedNode =
    graphDocument.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const searchableNodes = useMemo<SearchableGraphNode[]>(
    () => graphDocument.nodes.map((node) => ({ id: node.id, kind: node.kind })),
    [graphDocument.nodes],
  );
  const compilation = tryCompileGraph(graphDocument);
  const graphError = compilation.ok ? null : compilation.issues[0]?.message ?? 'Graph error';

  return (
    <div className="studio-shell">
      <Topbar
        mobileMenu={
          <MobileMenu
            playing={playing}
            canUndo={canUndo}
            canRedo={canRedo}
            nodes={searchableNodes}
            onTogglePlaying={togglePlaying}
            onUndo={undo}
            onRedo={redo}
            onNew={startPreset}
            onImport={() => fileInputRef.current?.click()}
            onExport={downloadProject}
            onAdd={() => setCommandOpen(true)}
            onControllers={() => setControllersOpen(true)}
            onOutputLayouts={() => { setCommandOpen(false); setHelpOpen(false); setOutputLayoutsOpen(true); }}
            onToggleAgent={() => setAgentOpen((open) => !open)}
            onHelp={() => setHelpOpen(true)}
            onNodeSelect={focusNode}
          />
        }
        playing={playing}
        canUndo={canUndo}
        canRedo={canRedo}
        persistenceState={persistenceState}
        agentOpen={agentOpen}
        onTogglePlaying={togglePlaying}
        onResetRuntime={resetRuntime}
        onUndo={undo}
        onRedo={redo}
        onAdd={() => setCommandOpen(true)}
        onNew={startPreset}
        onImport={() => fileInputRef.current?.click()}
        onExport={downloadProject}
        onControllers={() => { setCommandOpen(false); setHelpOpen(false); setControllersOpen(true); }}
        onOutputLayouts={() => { setCommandOpen(false); setHelpOpen(false); setOutputLayoutsOpen(true); }}
        onToggleAgent={() => setAgentOpen((open) => !open)}
        onHelp={() => {
          setCommandOpen(false);
          setHelpOpen(true);
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={(event) => {
          void loadProjectFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <video
        ref={videoRef}
        className="video-input-element"
        muted
        autoPlay
        playsInline
        aria-hidden="true"
      />

      <main className={agentOpen ? 'workspace workspace-agent' : 'workspace'}>
        <OperatorLibrary onAdd={(kind) => placeNode(kind)} />
        <GraphEditor
          document={graphDocument}
          selectedNodeId={selectedNodeId}
          playing={playing}
          inputRuntime={graphInputRuntime}
          onMoveNode={moveNode}
          onDeleteNode={deleteNode}
          onDisconnect={disconnect}
          onConnect={connect}
          onSelectNode={selectNode}
          onParamChange={handleNodeParamChange}
          onGestureStart={beginGesture}
          onGestureEnd={endGesture}
          onConnectionRejected={(message) => notify(message, 'error')}
        />
        <aside className="monitor-rail" aria-label="Output and inspector">
          <PreviewPanel
            document={graphDocument}
            playing={playing}
            resetToken={resetToken}
            audioInputState={audio.inputState}
            videoInputState={videoInputState}
            videoSource={
              graphDocument.nodes.some((node) => node.kind === 'file')
                ? fallbackFile?.frameSource ?? null
                : videoInputState === 'live'
                  ? videoElement
                  : null
            }
            videoModelSources={externalFrameSources}
            sceneAssetBytes={sceneAssets.bytesByHash}
            meterLevel={audio.meterLevel}
            sampleAudio={sampleAudio}
            onRuntimeUpdate={setRuntime}
            onNotify={notify}
            onCanvasReady={handlePreviewCanvasReady}
          />
          {outputLayoutsOpen ? (
            <OutputLayoutsPanel
              outputLayouts={outputLayouts}
              onChange={setOutputLayouts}
              graphDocument={graphDocument}
              onOpenPresentation={openPresentationWindow}
              availableScreens={availableScreens}
            />
          ) : (
            <Inspector
              node={selectedNode}
              audioInputState={audio.inputState}
              videoInputState={videoInputState}
              videoInputError={videoInputError}
              videoFacingMode={videoFacingMode}
              graphDocument={graphDocument}
              videoModelRuntime={videoModel}
              sceneAssetRuntime={sceneAssets}
              inputRuntime={graphInputRuntime}
              onParamChange={handleNodeParamChange}
              onGestureStart={beginGesture}
              onGestureEnd={endGesture}
              onDelete={deleteNode}
              onDuplicate={(node) => placeNode(node.kind, node)}
              onEnableMicrophone={audio.enableMicrophone}
              onDisableMicrophone={audio.disableMicrophone}
              onEnableCamera={enableCamera}
              onDisableCamera={disableCamera}
            />
          )}
        </aside>
        {/* Mounted only while open; the conversation state lives in the panel. */}
        {agentOpen ? (
          <aside className="agent-rail" aria-label="Agent">
            <AgentPanel context={agentContext} onClose={() => setAgentOpen(false)} onGraphReplaced={handleAgentGraphReplaced} />
          </aside>
        ) : null}
      </main>

      <Statusbar
        graphError={graphError}
        nodeCount={graphDocument.nodes.length}
        edgeCount={graphDocument.edges.length}
        runtime={runtime}
        persistenceState={persistenceState}
      />
      {commandOpen ? (
        <CommandPalette
          onAdd={(kind) => placeNode(kind)}
          onClose={() => setCommandOpen(false)}
        />
      ) : null}
      {helpOpen ? <HelpDialog onClose={() => setHelpOpen(false)} /> : null}
      {controllersOpen ? <ControllerDialog onClose={() => setControllersOpen(false)} /> : null}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast ? <Toast key={toast.id} toast={toast} /> : null}
      </div>
    </div>
  );
}

interface TopbarProps {
  mobileMenu: React.ReactNode;
  playing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  persistenceState: PersistenceState;
  agentOpen: boolean;
  onTogglePlaying: () => void;
  onResetRuntime: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAdd: () => void;
  onNew: (presetId: GraphPresetId) => void;
  onImport: () => void;
  onExport: () => void;
  onHelp: () => void;
  onControllers: () => void;
  onOutputLayouts: () => void;
  onToggleAgent: () => void;
}

function Topbar({
  mobileMenu,
  playing,
  canUndo,
  canRedo,
  persistenceState,
  agentOpen,
  onTogglePlaying,
  onResetRuntime,
  onUndo,
  onRedo,
  onAdd,
  onNew,
  onImport,
  onExport,
  onHelp,
  onControllers,
  onOutputLayouts,
  onToggleAgent,
}: TopbarProps) {
  return (
    <header className="topbar">
      {mobileMenu}
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 36 36">
            <path d="M3 21h5l3-10 5 19 4-25 4 16h9" fill="none" stroke="#d8ff5f" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="3" cy="21" r="1.8" fill="#ff795c" />
            <circle cx="33" cy="21" r="1.8" fill="#65ddff" />
          </svg>
        </span>
        <span className="brand-copy">
          <span className="brand-name">VideoBrain</span>
          <span
            className={`project-name persistence-${persistenceState}`}
            aria-live="polite"
          >
            Signal Graph / {persistenceState === 'pending'
              ? 'saving…'
              : persistenceState === 'failed'
                ? 'save failed'
                : 'saved'}
          </span>
        </span>
      </div>

      <div className="transport" aria-label="Playback controls">
        <button type="button" className="icon-button" onClick={onResetRuntime} title="Return to frame zero">
          <SkipBack size={14} />
          <span className="sr-only">Return to frame zero</span>
        </button>
        <button
          type="button"
          className={`icon-button ${playing ? 'playing' : 'active'}`}
          onClick={onTogglePlaying}
          title={playing ? 'Pause' : 'Play'}
          aria-pressed={playing}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          <span className="sr-only">{playing ? 'Pause' : 'Play'}</span>
        </button>
      </div>

      <div className="topbar-actions">
        <div className="tool-group optional-action">
          <button type="button" className="icon-button" onClick={onUndo} disabled={!canUndo} title="Undo">
            <RotateCcw size={14} />
            <span className="sr-only">Undo</span>
          </button>
          <button type="button" className="icon-button" onClick={onRedo} disabled={!canRedo} title="Redo">
            <RotateCw size={14} />
            <span className="sr-only">Redo</span>
          </button>
        </div>
        <span className="toolbar-divider" />
        <NewPatchMenu onSelect={onNew} />
        <button type="button" className="icon-button optional-action" onClick={onImport} title="Import project">
          <Upload size={14} />
          <span className="sr-only">Import project</span>
        </button>
        <button type="button" className="icon-button optional-action" onClick={onExport} title="Export project">
          <Download size={14} />
          <span className="sr-only">Export project</span>
        </button>
        <button type="button" className="primary-button" onClick={onAdd}>
          <Plus size={14} /> Add node
        </button>
        <button type="button" className="icon-button controllers-action" onClick={onControllers} title="Controllers" aria-haspopup="dialog"><SlidersHorizontal size={15} /><span className="sr-only">Controllers</span></button>
        <button
          type="button"
          className={`icon-button agent-action ${agentOpen ? 'active' : ''}`}
          onClick={onToggleAgent}
          title="Agent"
          aria-pressed={agentOpen}
        >
          <Bot size={15} />
          <span className="sr-only">Agent</span>
        </button>
        <button
          type="button"
          className="icon-button optional-action"
          onClick={onOutputLayouts}
          title="Output Layouts"
          aria-haspopup="dialog"
        >
          <LayoutDashboard size={15} />
          <span className="sr-only">Output Layouts</span>
        </button>
        <button
          type="button"
          className="icon-button help-action"
          onClick={onHelp}
          title="Help & about"
          aria-haspopup="dialog"
        >
          <CircleHelp size={15} />
          <span className="sr-only">Help &amp; about</span>
        </button>
      </div>
    </header>
  );
}

function Statusbar({
  graphError,
  nodeCount,
  edgeCount,
  runtime,
  persistenceState,
}: {
  graphError: string | null;
  nodeCount: number;
  edgeCount: number;
  runtime: RenderResult | null;
  persistenceState: PersistenceState;
}) {
  return (
    <footer className="statusbar">
      <div className="status-cluster">
        <span className="status-item">
          <i className={`status-indicator ${graphError ? 'error' : ''}`} />
          <strong>{graphError ?? 'Graph healthy'}</strong>
        </span>
        <span className="status-item"><strong>{nodeCount}</strong> nodes</span>
        <span className="status-item"><strong>{edgeCount}</strong> links</span>
      </div>
      <div className="status-cluster">
        <span className="status-item" title="GPU frames rendered on the monitor clock">
          <strong>{runtime ? Math.round(runtime.fps) : '—'}</strong> render fps
        </span>
        <span className="status-item"><strong>{runtime?.passCount ?? '—'}</strong> GPU passes</span>
        <span className={`status-item persistence-${persistenceState}`}>
          WebGL2 · {persistenceState === 'pending'
            ? 'saving locally…'
            : persistenceState === 'failed'
              ? 'local save failed'
              : 'local changes saved'}
        </span>
      </div>
    </footer>
  );
}

function Toast({ toast }: { toast: ToastState }) {
  return (
    <div className={`toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
      {toast.tone === 'error' ? <AlertTriangle size={15} /> : <CircleCheck size={15} />}
      <span>{toast.message}</span>
    </div>
  );
}
