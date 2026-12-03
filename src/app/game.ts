/**
 * The game: every subsystem attached through its contract and driven by one frame loop, exactly as
 * ARCHITECTURE section 5 draws a frame:
 *
 *   input  = inputSystem.sample()
 *   map    = mapView.update(lastSnapshot, lastCamera, sim.commands, input.pointer, cssSize)   (map view only)
 *   ctl    = controller.update(input, lastSnapshot, sim.commands, realDt, { view, pointerCaptured: map.consumed })
 *   cockpit.cyclePage(i) for each 'mfdCycle:i'
 *   sim.setControls(ctl); sim.advance(realDt, onControlTick)          (the test pilot acts in the control ticks)
 *   snapshot = sim.snapshot()
 *   view   = viewManager.update(snapshot, cameraInput(input, map), realDt, input.pressed)   (camera, observers, listener)
 *   hud.update(snapshot, camera, realDt)                               (also renders the navball texture)
 *   audio.update({ snapshot, listener, realDt, warpFactor, paused })
 *   renderer.render(snapshot, camera, observers, realDt)
 *
 * The snapshot is the only thing that flows from the simulation to presentation; ControlInputs and
 * PlayerCommands are the only things that flow back. This file never reaches into a subsystem's internals.
 *
 * Loading (loading.ts shows it): the frame loop starts as soon as every subsystem exists and runs UNDER the
 * loading screen, with the simulation held at the scenario's first instant and the controls ignored, until
 * the view at the start position is final (`viewPending` below is empty): every render feature idle (every tile
 * the camera's selection wants resident, nothing fading, sky data and probe in place, tables built, textures
 * loaded), no shader module compiling, no terrain load of the simulation outstanding, the exposure at
 * its target (or no longer adapting quickly), for SETTLE_FRAMES consecutive frames. Then the screen fades and
 * the game begins. Before the first frame the loop waits for `renderer.warm()`: the pipelines the core and the
 * features started ahead exist by then (the loading screen counts them), so the first frames compile none.
 *
 * Two test facilities live in the loop and write no simulation state: picture stops (pictureStops.ts: the
 * simulation is held in the frame a named moment of the flight is reached, until the spec has its pictures)
 * and frame-exact capture (`renderExact`: the render core renders exactly N of this file's frames at the fixed
 * step and holds the last; the loop skips its frame while the core holds).
 */
import type { ButtonAction, ControlInputs } from '@/core/contracts/controls';
import type { DefLibrary } from '@/core/contracts/defs';
import type { CameraState, ViewMode } from '@/core/contracts/render';
import type { LocalSession } from '@/core/contracts/session';
import type { SimSnapshot } from '@/core/contracts/sim';
import type { MapUpdateResult } from '@/core/contracts/ui';
import type { GpuHandle } from '@/core/gpu/device';
import { createAudioEngine, type FableAudioEngine } from '@/audio';
import { isPresentableVehicle } from '@/core/access/presentable';
import { followedVesselOf } from '@/core/access/snapshotAccess';
import { buildAudioListener, buildLodObservers, createCameraInputMapper, createChaseRig, createCockpitRig, createMapRig, createViewManager, smoothBlend, vesselComRoot, type ChaseRig, type CockpitRig, type ViewFrame, type ViewManager } from '@/camera';
import { v3, type Vec3 } from '@/core/math/vec3';
import type { Quat } from '@/core/math/quat';
import { shouldGuardUnload, type BootProgress, type SettingsHost } from '@/shell';
import type { ExactFrame } from '@/core/contracts/testApi';
import { createFlightController, createInputSystem, DEFAULT_BINDINGS, installUnloadGuard, keyHelpEntries, keyLabel, type FlightController, type InputSystem } from '@/input';
import { coreOf, createRenderer, type CoreRenderer } from '@/render/core';
import { createSession } from '@/session';
import { DEFAULT_STREAMER_OPTIONS } from '@/render/terrain';
import { createTerrainProvider, type TerrainAuthority } from '@/terrain';
import { createHud, createMfdPainter, createNavballRenderer, HUD_OBSTACLE_SELECTOR, type HudImpl, type NavballRendererImpl } from '@/ui';
import { runToRest } from './cameraRest';
import type { Delivery } from './delivery';
import { timedFeature } from './featureTiming';
import { createGameFeatures, type GameFeatures } from './features';
import { createGpuBallast, type GpuBallast } from './ballast';
import { startAppGraphics, type AppGraphics } from './graphics';
import { holdHomeHeights, homeTerrainBodies, type HomeHeights } from './homeHeights';
import type { LoadingReport, LoadingScreen, StepProgress } from './loading';
import { createMenuHost, type MenuHost } from './menu';
import { createPendingSession } from './pendingSession';
import { mixAbout } from './poseMath';
import { createPictureStops, type PictureStop, type PictureStopHit } from './pictureStops';
import { seatName } from './seat';
import { createPilotDriver, type PilotDriver } from './pilot';
import type { AppSettings } from './settings';
import { createStatusLine } from './statusLine';
import { createFrameTimings, type FrameTimings } from './timing';

/** Longest frame step handed to the simulation and the presentation, s (ARCHITECTURE 5). */
export const MAX_FRAME_SECONDS = 0.1;
/** Vertices of the collision surface under a pad that one frame prepares for a launch (the session's own figure: about 3 ms of a desktop core). */
const LAUNCH_SLICE_VERTICES = 1024;
/** Milliseconds a frame for writing textures that have arrived: while the menu or a transit has the view, and in flight (the mesh store's own default). */
const MENU_TEXTURE_UPLOAD_MS = 8;
const FLIGHT_TEXTURE_UPLOAD_MS = 2;
/** Microtask hops after a frame function before its task is taken for over: a chain of promise continuations that deep is measured whole. */
const AFTER_FRAME_HOPS = 24;
/** Frames between two hand-overs of the HUD's panel boxes to the map view (its labels keep clear of them). */
const OBSTACLE_INTERVAL = 10;

/** Consecutive frames with nothing pending before the loading screen fades (a stable picture, not one lucky frame). */
export const SETTLE_FRAMES = 12;
/**
 * A frozen start (`?deterministic=1&paused=1`): the rig steps of CAMERA_REST_STEP seconds the camera is given
 * within one frame to come to rest (4000 steps are 67 s of the rigs' time; the chase rig's approach and the
 * couch's sway need a few hundred), and the input it gets meanwhile.
 */
const CAMERA_REST_STEPS = 4000;
const CAMERA_REST_STEP = 1 / 60;
const NEUTRAL_CAMERA_INPUT = { yaw: 0, pitch: 0, zoom: 1 };
/** The exposure counts as settled within this many EV of the meter's target... */
const EXPOSURE_SETTLED_EV = 0.25;
/**
 * ...or, further off, once it no longer moves towards it faster than this, EV per second: the eye-like dark
 * adaptation of the renderer (a tenth of a stop per second below EV -3) is the camera's behaviour, not loading,
 * and an exposure that stands still (an override, a floor) must never hold the screen.
 */
const EXPOSURE_MOVING_EV_PER_S = 0.3;
/**
 * Tile uploads per frame while the loading screen is up (tiles, ms): nobody sees those frames, so the terrain's
 * own budget (8 tiles, 2 ms: it protects a frame of the flight) is lifted and put back at the reveal.
 */
const LOADING_UPLOAD_BUDGET = { tiles: 64, ms: 12 };
/** Words for the render packages on the loading screen. */
const PACKAGE_LABEL: Record<string, string> = { terrain: 'terrain', vehicle: 'vehicle and site', ocean: 'ocean', sky: 'sky', atmosphere: 'atmosphere and clouds', vfx: 'effects', cockpit: 'cockpit', map: 'map view' };

const NO_MAP: MapUpdateResult = { consumed: false };
const count = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * The boot on the page's clock (ms since the navigation): the render core's making, each feature's start in the
 * order they are started (one after the other: `Renderer.addFeature` awaits a start) with the shader modules it
 * created and how many were still compiling when it was over, the graphics profile's start, the wait for the
 * pipelines made ahead (`renderer.warm()`), the first frame, the moment the key is offered, and the shader
 * modules created and compiling at each change (`[ms, created, compiling]`).
 */
export interface BootTimeline {
  core: { from: number; to: number; shaderModules: number };
  features: { id: string; package: string; from: number; to: number; shaderModules: number; compilingAtEnd: number }[];
  graphics: { from: number; to: number } | null;
  warm: { from: number; to: number } | null;
  firstFrame: number | null;
  play: number | null;
  compilations: [number, number, number][];
}

export interface GameDeps {
  canvas: HTMLCanvasElement;
  uiRoot: HTMLElement;
  gpu: GpuHandle;
  defs: DefLibrary;
  scenarioId: string;
  settings: AppSettings;
  /**
   * Where the page reads its baked data from (delivery.ts: the packs of the endpoint document, or the plain
   * tile files of a page without one): the height authority's source, and the same description for the terrain
   * feature and its workers.
   */
  delivery: Delivery;
  /** The loading screen: createGame reports its steps to it and fades it when the view is final. */
  loading: LoadingScreen;
  /** Error sink (window.__test.errors and the console). */
  reportError: (message: string) => void;
  /** Called once per presented frame after the GPU work is submitted. */
  onFrameDone: () => void;
  /** A frame threw: the loop has stopped; show the message. */
  onFatal: (message: string) => void;
  /**
   * THE MENU PATH (ARCHITECTURE 23): the shell over the live scene has the page from the title on, and a flight
   * begins where its transit hands over (menu.ts). The session is then the page's local universe for its life.
   * Absent: THE DIRECT PATH, as before the menu existed (`?scenario=`, `&pilot=1`): the scenario is flown at once
   * behind the loading screen.
   */
  menu?: {
    /** The boot's steps as the title's status line reports them (bootProgress.ts), and whether Play may open. */
    boot(): BootProgress;
    /** The settings the menu hosts beside its own (graphics.ts fills `graphics` when the model is built). */
    settings: SettingsHost;
    /** The cards' pictures, `id -> URL`. */
    cards: Readonly<Record<string, string>>;
    /** The shell is about to be put on the page: the page's first paint (the boot screen of index.html) goes. */
    mounting(): void;
    reducedMotion?: boolean;
    uiScale?: number;
  };
}

export interface Game {
  readonly defs: DefLibrary;
  readonly scenarioId: string;
  /** The session the game flies (`createSession` of src/session). */
  readonly sim: LocalSession;
  readonly terrain: TerrainAuthority;
  readonly renderer: CoreRenderer;
  readonly features: GameFeatures;
  readonly views: ViewManager;
  /** The chase rig (its framing: `offsets`, `autoAzimuth`, `roll`, `resetView()`). */
  readonly chase: ChaseRig;
  /** The cockpit rig (the seat the eye is in: `seatId`, `cycleSeat()`). */
  readonly cockpitRig: CockpitRig;
  readonly hud: HudImpl;
  readonly navball: NavballRendererImpl;
  readonly input: InputSystem;
  readonly controller: FlightController;
  readonly audio: FableAudioEngine;
  readonly pilot: PilotDriver;
  readonly timings: FrameTimings;
  /** The menu's host on the menu path (the shell, its camera, the transit); null on the direct path. */
  readonly menu: MenuHost | null;
  /** The graphics profile of this adapter and the Settings screen's model (menu path, graphics.ts); null on the direct path and on a page that pins the renderer. */
  readonly graphics: AppGraphics | null;
  /** The GPU ballast of a page that asked for one (`&ballast=`); null otherwise. */
  readonly ballast: GpuBallast | null;
  /** What still loads behind the picture now: the render features that are not idle, by id, and the home bodies' heights still asked for. */
  arriving(): string[];
  /** Latest presented snapshot and camera. */
  snapshot(): SimSnapshot;
  camera(): CameraState;
  readonly paused: boolean;
  setPaused(paused: boolean): void;
  /** Fixed 1/60 s frame steps and the renderer's deterministic mode (frozen presentation noise). */
  setDeterministic(on: boolean): void;
  /** The test sink of `window.__test.setControls`: throttle moves the lever, the axes are held like keys. */
  setTestControls(partial: Partial<ControlInputs>): void;
  setView(mode: ViewMode): boolean;
  setCameraOrbit(yaw: number, pitch: number, distance: number): void;
  /** Frames presented since the loop started (the frames under the loading screen included). */
  readonly frames: number;
  /** True until the loading screen has gone: the simulation is held and the controls are ignored. */
  readonly loading: boolean;
  /** Resolves when the view at the start position is final and the loading screen has faded. */
  readonly revealed: Promise<void>;
  loadingReport(): LoadingReport;
  /** Wall time of every render feature's start-up (`init`), ms, by feature id. */
  readonly featureInitMs: Readonly<Record<string, number>>;
  /** Wall time of `renderer.warm()` after the last feature's start-up, ms. */
  readonly warmMs: number;
  /** The page's own work before the first frame, by step and by feature (the cold start's record). */
  bootTimeline(): BootTimeline;
  /**
   * The camera at a frozen start (`?deterministic=1&paused=1`, request lead-6): whether the page is frozen
   * that way now, whether the camera stood still at the end of the last frame, and the rig steps the last frame
   * took to get it there (1 = it was at rest). Not frozen: always at rest (the camera follows the flight).
   */
  cameraRest(): { frozen: boolean; atRest: boolean; steps: number };
  /**
   * Frame-exact capture (TestApi.renderExact, RENDER_API section 13): the render core restarts its temporal
   * sequences, renders exactly `frames` of this game's frames at the fixed 1/60 s step and holds the last one.
   * Needs deterministic mode (`setDeterministic(true)`) and a paused simulation.
   */
  renderExact(frames: number): Promise<ExactFrame>;
  /** Picture stops (pictureStops.ts): the list, the stop the simulation is held at (null = running), resume. */
  setPictureStops(stops: readonly PictureStop[]): void;
  pictureStop(): PictureStopHit | null;
  resumeFromPictureStop(): void;
  pictureStopsFired(): PictureStopHit[];
  /** Fullscreen + keyboard lock on (needs a user gesture) / off: what a click on the HUD's capture switch does. */
  toggleKeyboardCapture(): void;
  /** True while the stage stack has been touched and the mission is neither failed nor over (beforeunload guard). */
  inFlight(): boolean;
  stop(): void;
}

/**
 * Make the game. WHERE A SESSION IS LET GO, IT IS DISPOSED (`FlightSession.dispose`; docs/handoff/session-switch.md
 * 11.4): here when the game cannot be made after its session exists (the renderer's creation fails, the start's
 * ground is refused); in the frame loop when a frame throws; in `Game.stop()`, which the page calls when it goes.
 */
export async function createGame(deps: GameDeps): Promise<Game> {
  let session: LocalSession | null = null;
  try {
    return await buildGame(deps, (made) => (session = made));
  } catch (e) {
    (session as LocalSession | null)?.dispose();
    throw e;
  }
}

async function buildGame(deps: GameDeps, onSession: (session: LocalSession) => void): Promise<Game> {
  const { canvas, uiRoot, gpu, defs, scenarioId, settings, reportError, loading } = deps;

  // ---------------------------------------------------------------------------------------------- input
  // Windowed and uncaptured unless asked for (`?capture=1`): every binding works without the keyboard lock (they
  // avoid Ctrl / Alt / Meta); the HUD's capture switch turns fullscreen + lock on and off (request flight-ui-7).
  // On the menu path the page opens a flight menu (Esc, P: the shell's), so the table's `flightMenu` keys are
  // served; created BEFORE the shell so that its key listener runs first (the Esc that closes the flight menu is
  // still the menu's when the shell sees it).
  const input = createInputSystem(canvas, { captureKeyboard: settings.captureKeyboard, ...(deps.menu ? { served: { flightMenu: true } } : {}) });
  let rendererOrNull: CoreRenderer | null = null;
  /** The height authority, once its pinned pyramids are in (the shell is on the page before). */
  let terrainOrNull: TerrainAuthority | null = null;
  /**
   * What the shell holds as its session until the session exists (pendingSession.ts; menu path): the title stands
   * on the program, the definitions and the type alone, and everything below loads behind it with its progress
   * on the title's status line.
   */
  const pendingSession = deps.menu ? createPendingSession(defs) : null;
  /**
   * The hand-over from the menu's camera to the flight's rigs: the pose the menu ended on, held about the craft
   * (ROOT moves with the body's spin, the craft with the body), blended into the rigs' camera in log distance.
   */
  let hand: { offset: Vec3; q: Quat; t: number; seconds: number; arrived: () => void } | null = null;
  /**
   * The menu's host (menu path), made HERE, before the renderer: the shell's title stands with its wordmark and
   * its status line while the scene is built, and is ticked by a loop of its own (`shellTicking`) until the
   * frame loop exists (`makeMenu`, below the HUD: what its joins read of the game, the rigs, the HUD and the
   * pilot, is declared further down, and none of them is called before the title is up).
   */
  let menu = null as MenuHost | null;
  let shellTicking = false;
  /** Whether the HUD was shown when the flight menu opened over the flight (it is hidden under the menu and comes back as it was); null while no flight menu is open. */
  let hudUnderMenu: boolean | null = null;
  makeMenu();
  /** The graphics profile and the Settings screen's model (menu path; graphics.ts). */
  let graphics: AppGraphics | null = null;
  // THE BOOT PACK, NOW (request app-integration-26, item 1): the title is on the page (or this is the direct
  // path), so its megabytes share the link with nothing the title waits for, and the page's one reader has it
  // BEFORE the terrain feature starts its workers (`featureInit` waits for it), which then read from it what it
  // holds. A pack that is not the stated one fails the boot there, with its word.
  const bootPackIn = deps.delivery.begin();
  bootPackIn.catch(() => undefined);

  // --------------------------------------------------------------------------------------- height authority
  // THE DIRECT PATH: started here and awaited below the renderer; its pinned pyramids (levels 0 to the resident
  // level of the launch system's bodies: the largest read of the boot) cross the network while the render core
  // is made. THE MENU PATH READS NOTHING AT THE AUTHORITY'S CREATION (request app-integration-26, item 2:
  // `preload: []`; those pyramids were 99.66 MB before the session and the features could be made): the session
  // and the features are made at once, and the home bodies are asked for beside the features' starts and held
  // for the page's life (homeHeights.ts). THE FIRST FRAME OF THE SCENE WAITS FOR NO HEIGHT: the terrain feature
  // draws a body the authority does not hold from its tiles (request app-integration-30, terrain-render's
  // 62082888: before it the page stopped in its first frame with the authority's own word, the cold-start
  // builder's run s1). The sites' body is waited for only by what stands on it: the turntable's craft
  // (menu.ts `displayCraft`), a launch (the session's own request for the pad's disc, the transit's gate). The
  // step counts the tiles and files the authority has asked of its source against those it has been answered.
  const homeBodies = deps.menu ? homeTerrainBodies(defs) : [];
  let homeHeights: HomeHeights | null = null;
  loading.begin('sim', { detail: 'height authority, vehicle, scenario' });
  loading.watch('sim', () => {
    const h = deps.delivery.heights;
    return { detail: `ground heights read (${(h.bytes / 1e6).toFixed(1)} MB)`, done: h.answered, total: h.asked };
  });
  const terrainMade = createTerrainProvider(defs, deps.delivery.source, deps.menu ? { preload: [] } : {}).catch((e: unknown) => {
    // A page that reads plain files because its endpoint document names no pack list says so in the same word.
    const why = deps.delivery.kind === 'fetch' && deps.delivery.endpoints ? ` (this page reads plain tile files: ${deps.delivery.reason})` : '';
    throw new Error(`${e instanceof Error ? e.message : String(e)}${why}`);
  });
  // (Awaited below; a failure of the renderer's creation before that must not leave this one unhandled.)
  terrainMade.catch(() => undefined);

  // --------------------------------------------------------------------------------------------- renderer
  loading.begin('pipelines', { detail: 'render core' });
  // THE BOOT'S TIMELINE (`Game.bootTimeline()`, `window.__app.bootTimeline()`): the page's own work before the
  // first frame, by step and by feature, on the page's clock (ms since the navigation). The cold-start spec
  // writes it into its record with what the device made in each window (tests/browser/app/coldstart.spec.ts).
  const bootTimeline: BootTimeline = { core: { from: performance.now(), to: 0, shaderModules: 0 }, features: [], graphics: null, warm: null, firstFrame: null, play: null, compilations: [] };
  const renderer = await createRenderer(canvas, gpu, defs, {
    onError: reportError,
    perfFeatures: settings.perfFeatures,
    quality: settings.renderScale !== null ? { renderScaleMin: settings.renderScale, renderScaleMax: settings.renderScale } : {},
    governor: settings.governorOff ? { qualityMin: 1 } : {},
  });
  rendererOrNull = renderer;
  const ctx = renderer.context;
  const core = coreOf(ctx);
  bootTimeline.core.to = performance.now();
  bootTimeline.core.shaderModules = core.shaders.compilations().total;
  // Texture uploads are written in pieces of a frame's budget (the vehicle package's maps arrive when a craft
  // or a pad is in the scene): the flight's 2 ms from the hand-over on, more where nobody flies - the boot, the
  // menu, a transit's hold (request app-integration-32, item 5).
  if (deps.menu) core.meshes.setTextureUploadBudget(MENU_TEXTURE_UPLOAD_MS);
  // (The shader modules created and still compiling, at each change, until the key is offered.)
  const sampleCompilations = (): void => {
    const c = core.shaders.compilations();
    const last = bootTimeline.compilations[bootTimeline.compilations.length - 1];
    if (!last || last[1] !== c.total || last[2] !== c.pending) bootTimeline.compilations.push([Math.round(performance.now()), c.total, c.pending]);
  };
  sampleCompilations();
  const compilationsTimer = setInterval(sampleCompilations, 100);
  const fit = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const max = gpu.device.limits.maxTextureDimension2D;
    renderer.resize(Math.max(1, Math.min(max, Math.round(canvas.clientWidth * dpr))), Math.max(1, Math.min(max, Math.round(canvas.clientHeight * dpr))));
  };
  fit();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);

  // The navball texture: the HUD renders it every update; the cockpit's instrument shows the same texture.
  const navball = createNavballRenderer(gpu, { perf: ctx.perf });
  ctx.resources.publish('ui.navball', navball.view);
  const mfdPainter = createMfdPainter();

  // --------------------------------------------------------------------------------------------- simulation
  const terrain = await terrainMade;
  terrainOrNull = terrain;
  // On the menu path a launch is answered IN SLICES, one per `advance` (docs/handoff/session-switch.md, round 3;
  // request app-integration-17): in one piece it held the launch key's task for 527 ms. The frame loop advances
  // the session in every frame from the title on, so a pending launch is always carried forward.
  // The vehicle's analysis is the menu's own where its cards have made it (the session then makes none at the launch).
  const sim = createSession(defs, scenarioId, { terrain, ...(deps.menu ? { launchSliceVertices: LAUNCH_SLICE_VERTICES, vehicleFacts: (vehicle) => menu?.vehicleFacts(vehicle) ?? null } : {}) });
  onSession(sim);
  if (pendingSession) {
    // The shell's stores and commands are the session's from here.
    if (!sim.stores || !sim.universe) throw new Error('The menu needs a session with stores and universe commands (a LocalSession over the universe).');
    pendingSession.follow({ stores: sim.stores, universe: sim.universe });
  }
  loading.update('sim', { detail: 'ground under the vehicle for the physics' });
  // (Menu path: the home bodies' heights wait for nobody and are asked for WHEN THE TITLE'S KEY IS OFFERED
  // (`whileLoading`), not here: asked for at the authority's creation they crossed the link beside what the
  // first frame and the key wait for - 92 MB of the 165 MB before the first frame of run c8.)
  const startHomeHeights = (): void => {
    if (!deps.menu || homeHeights) return;
    const held = holdHomeHeights(terrain, homeBodies);
    homeHeights = held;
    // A refusal is said; that body is then loaded by the flight that first names it.
    void held.all.then(() => {
      const why = held.failed();
      if (why !== null) reportError(`terrain: ${why}`);
    });
  };
  const simReady = sim.ready.then(() => {
    loading.finish('sim', { detail: 'ready' });
    // A start that is not on a pad is headed by its craft, as the snapshot names it (`peek` drains no event).
    const craft = sim.scenario.start.kind === 'pad' ? null : followedVesselOf(sim.peek());
    if (craft) loading.setHeading(sim.scenario.name, craft.name);
  });

  // ------------------------------------------------------------------------------------- the menu's host
  function makeMenu(): void {
    if (!deps.menu || !pendingSession) return;
    deps.menu.mounting();
    menu = createMenuHost({
      canvas,
      uiRoot,
      defs,
      gpu,
      session: pendingSession,
      terrain: () => terrainOrNull,
      renderer: () => rendererOrNull,
      input,
      boot: deps.menu.boot,
      settings: deps.menu.settings,
      cards: deps.menu.cards,
      reportError,
      ...(deps.menu.reducedMotion !== undefined ? { reducedMotion: deps.menu.reducedMotion } : {}),
      ...(deps.menu.uiScale !== undefined ? { uiScale: deps.menu.uiScale } : {}),
      gates: () => ({ ground: sim.terrainPending() === null && !sim.held, models: core.meshes.isIdle() && (features.vessels.isIdle === undefined || features.vessels.isIdle()) }),
      flightCamera: () => views.camera,
      handOver(from, seconds, arrived, missionId) {
        // (Where the view goes is the vessel it follows: the seat's craft from the frame the seat is taken.)
        const v = followedVesselOf(snapshot);
        // The flight begins in the chase view from outside (the transit ends on its pose); the lever is closed.
        views.setMode('chase', snapshot);
        chase.resetView();
        controller.setThrottle(0);
        hudUnderMenu = null;
        hud.setVisible(settings.hud);
        core.meshes.setTextureUploadBudget(FLIGHT_TEXTURE_UPLOAD_MS);
        hand = v && seconds > 0 ? { offset: v3.sub(from.positionRoot, vesselComRoot(v)), q: from.qViewToRoot, t: 0, seconds, arrived } : null;
        if (!hand) arrived();
        // `&pilot=1` on the menu path: the scripted pilot flies the mission the launch carried from here (the
        // session's scenario is the universe's, which enters no craft and has no pilot's plan).
        const mission = missionId !== null ? defs.scenarios[missionId] : undefined;
        if (settings.pilot && mission) pilot.start(mission);
      },
      leaveFlight() {
        hand = null;
        hudUnderMenu = null;
        pilot.stop();
        hud.setVisible(false);
        core.meshes.setTextureUploadBudget(MENU_TEXTURE_UPLOAD_MS);
      },
    });
    shellTicking = true;
    let lastTick = performance.now();
    const tick = (now: number): void => {
      if (!shellTicking || !menu) return;
      menu.update(Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - lastTick) / 1000)), false);
      lastTick = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------------------------------------- HUD
  const toggleKeyboardCapture = (): void => {
    if (input.fullscreen) input.releaseKeyboardCapture();
    else void input.requestKeyboardCapture();
  };
  const keyFor = (action: ButtonAction): string | null => {
    const b = DEFAULT_BINDINGS.find((x) => x.kind === 'button' && x.action === action && !x.requiresKeyboardLock);
    return b ? keyLabel(b.code) : null;
  };
  const startKind = sim.scenario.start.kind;
  const hud = createHud({
    defs,
    gpu,
    navball,
    dispatch: (a) => input.trigger(a),
    requestKeyboardCapture: () => void input.requestKeyboardCapture(),
    releaseKeyboardCapture: () => input.releaseKeyboardCapture(),
    // Clean footage: `?capturepill=0`.
    showCaptureControl: settings.capturePill,
    keyHelp: keyHelpEntries(input.bindings, deps.menu ? { flightMenu: true } : undefined),
    keyFor,
    commands: () => sim.commands,
    // A failed mission. Direct path: start the scenario again from its beginning (a fresh simulation; nothing is
    // edited). Menu path: the flight is over; the camera rises back and the menu says what happened.
    failureActions: deps.menu
      ? [{ label: 'Back to the menu', title: 'Leave this flight and go back to the menu', run: () => menu?.endFlight({ cause: 'destroyed', craftName: snapshot.vessels.find((v) => v.id === snapshot.activeVesselId)?.name ?? null, reason: snapshot.mission.failureReason ?? null }) }]
      : [{ label: startKind === 'pad' ? 'Revert to launch' : 'Restart scenario', title: 'Start this scenario again from its beginning', run: () => location.reload() }],
  });
  hud.mount(uiRoot);
  // The menu has the page until a flight is handed over: the HUD comes with the flight.
  hud.setVisible(deps.menu ? false : settings.hud);
  hud.setKeyboardLocked(input.keyboardLocked, input.fullscreen);
  const unsubscribeLock = input.onKeyboardLockChange((locked, fullscreen) => hud.setKeyboardLocked(locked, fullscreen));
  const controller = createFlightController({ notify: (m) => hud.notify(m) });
  const status = createStatusLine(uiRoot, { pilotLabel: settings.pilotLabel });

  // ------------------------------------------------------------------------------------ cameras and views
  // The chase rig's defaults frame the nearest body and follow the size of what is left of the vehicle
  // (request app-integration-10); `resetView()` returns to them after the player has turned the camera.
  const chase = createChaseRig({ defs, terrain });
  // The cockpit rig sits in the cockpit layout's default seat; the `ui:nextSeat` key steps through the couches.
  const cockpitRig = createCockpitRig({ defs });
  const views = createViewManager([chase, cockpitRig, createMapRig({ defs })], { defs, terrain, initialMode: settings.view });
  const mapper = createCameraInputMapper();

  // ------------------------------------------------------------------------------------- render features
  const features = createGameFeatures({ ctx, gpu, defs, terrain, navball, mfdPainter, uiRoot, tileSource: deps.delivery.spec });

  // ------------------------------------------------------------------------------------------------ audio
  const audio = createAudioEngine({ onError: reportError });
  if (settings.mute) audio.setMasterVolume(0);
  // Every real gesture resumes the context (cheap while it runs; it is also when a lost device comes back).
  const resumeAudio = (): void => void audio.resume();
  window.addEventListener('keydown', resumeAudio, true);
  window.addEventListener('pointerdown', resumeAudio, true);

  // Features initialise (shader compiles, data loads) while the sound assets decode and the pad terrain loads.
  // Each one is registered behind a timer of its hooks (featureTiming.ts): the per-feature main-thread numbers.
  const timings = createFrameTimings();
  const steps = 1 + features.list.length;
  // The row counts shader modules (compiled / created so far: the core's own numbers); its words say which
  // feature is starting.
  let pipelinesPhase = 'render core · shader modules compiled';
  loading.watch('pipelines', () => {
    const c = core.shaders.compilations();
    return { detail: pipelinesPhase, done: c.total - c.pending, total: c.total };
  });
  /** How long each feature's start-up took, ms (the loading timeline of the hand-off). */
  const featureInitMs: Record<string, number> = {};
  // (THE ORDER STAYS: `Renderer.addFeature` awaits a feature's start and numbers it when the start is over, so
  // starts in parallel would be registered in the order they finish. What a start waits for that is DATA - the
  // terrain's material sets, the vehicle's textures - is its loader's to take out: requests vehicle-pad-14 and
  // app-integration-26, item 3.)
  const ballast = settings.ballast > 0 ? createGpuBallast(settings.ballast) : null;
  const featureInit = (async () => {
    // The reader has the boot pack before the terrain feature's workers ask for their first tile.
    await bootPackIn;
    let done = 1;
    for (const f of features.list) {
      pipelinesPhase = `starting ${PACKAGE_LABEL[features.packageOf[f.id] ?? ''] ?? f.id} (${done} of ${steps - 1}) · shader modules compiled`;
      loading.refresh();
      const t0 = performance.now();
      const modules0 = core.shaders.compilations().total;
      await renderer.addFeature(timedFeature(f, timings.hook));
      featureInitMs[f.id] = performance.now() - t0;
      const c = core.shaders.compilations();
      bootTimeline.features.push({ id: f.id, package: features.packageOf[f.id] ?? '', from: t0, to: performance.now(), shaderModules: c.total - modules0, compilingAtEnd: c.pending });
      done++;
    }
    // The GPU ballast flag (`&ballast=`, ballast.ts): a pass of its own behind every feature of the game.
    if (ballast) await renderer.addFeature(ballast.feature);
    pipelinesPhase = 'shader modules compiled';
  })();
  loading.watch('audio', () => {
    const p = audio.probe();
    return { detail: 'sound assets decoded', done: p.assetsLoaded, total: p.assetsTotal };
  });
  // The direct path asks for the sound at once and waits for it before its first frame (the reveal is the start
  // of a flight). On the menu path the title's picture needs none of it: it is asked for WHEN THE SCENE IS DRAWN
  // (below, where the shell leaves its boot state: its 11 MB do not cross the link beside what the first frame
  // waits for - run c9 had them there, asked for when the features had started), the first frames are drawn
  // while it arrives and decodes, and Play opens when it is in (`viewPending` names it until then).
  const startAudio = (): Promise<void> => {
    loading.begin('audio');
    return audio.init(defs, '/assets/audio').then(() => loading.finish('audio'));
  };
  const audioInit = deps.menu ? null : startAudio();
  const startMenuAudio = (): void => {
    startAudio().catch((e: unknown) => {
      // The game is silent then, and says so in the errors; the title does not wait for a sound that will not come.
      reportError(`audio: ${e instanceof Error ? e.message : String(e)}`);
      loading.finish('audio', { detail: 'no sound' });
    });
  };
  await Promise.all(audioInit ? [featureInit, audioInit, simReady] : [featureInit, simReady]);
  // Everything the core and the features started ahead (`shaders.warm`: created on the browser's worker threads,
  // several at a time) exists before the first frame, which then compiles none of it: the wait for the
  // pipelines is here, counted on the loading screen's row, not in frames that stand still (NOTICE-core-5,
  // request app-integration-11 part 1). A pipeline that fails to build rejects here and the boot fails with it.
  // The graphics profile of this adapter (graphics.ts; menu path only): applied before the pipelines are warmed
  // and before the title, with every feature's settings declared. A page that pins the renderer for a
  // measurement (`&governor=off`, `&scale=`) takes none.
  if (deps.menu && !settings.governorOff && settings.renderScale === null) {
    const g0 = performance.now();
    try {
      graphics = await startAppGraphics({
        gpu,
        canvas,
        renderer,
        reportError,
        // The calibration's shots: a session of each shot's scenario on the page's own height authority, the
        // page's own tiles for its data.
        shots: { defs, terrain, makeSession: (id) => createSession(defs, id, { terrain }), tiles: deps.delivery.files, packs: deps.delivery.kind === 'pack', fetch: window.fetch.bind(window) },
        // A calibration flies its own short flights in place of the scene: not over a flight that is on.
        cannotCalibrate: () => (snapshot.activeVesselId !== null || menu?.owns === false ? 'A flight is on: leave it first, then run the calibration from the menu.' : null),
      });
      deps.menu.settings.graphics = graphics.host;
    } catch (e) {
      reportError(`graphics: the profile could not be started: ${e instanceof Error ? e.message : String(e)}`);
    }
    bootTimeline.graphics = { from: g0, to: performance.now() };
  }
  pipelinesPhase = 'pipelines created ahead of the first frame · shader modules compiled';
  loading.refresh();
  const warmStart = performance.now();
  await renderer.warm();
  const warmMs = performance.now() - warmStart;
  bootTimeline.warm = { from: warmStart, to: warmStart + warmMs };
  pipelinesPhase = 'first frames · shader modules compiled';

  // ------------------------------------------------------------------------------------------ frame state
  const pilot = createPilotDriver(defs, sim);
  let snapshot = sim.snapshot();
  let view: ViewFrame = views.update(snapshot, { yaw: 0, pitch: 0, zoom: 1 }, 0);
  // `?deterministic=1` / `?paused=1`: from the first frame (settings.ts). The simulation then never leaves the
  // scenario's first instant, and every frame, the ones under the loading screen too, is a fixed step.
  let paused = settings.paused;
  let deterministic = settings.deterministic;
  if (deterministic) renderer.setDeterministic(true);
  /**
   * The frozen start for reference captures (both switches, and nobody has unfrozen the page since): the camera
   * is run to its rest within every frame (cameraRest.ts), so it stands in its final pose from the first frame
   * on. `cameraAtRest` is false when CAMERA_REST_STEPS did not get it there: the page is then busy.
   */
  const frozen = (): boolean => settings.deterministic && settings.paused && deterministic && paused;
  let cameraAtRest = true;
  let cameraRestSteps = 0;
  const cameraKey = (v: ViewFrame): string => {
    const c = v.camera;
    const p = c.positionRoot;
    const q = c.qViewToRoot;
    return [c.mode, c.kind, p.x, p.y, p.z, q.x, q.y, q.z, q.w, c.fovY, c.exposureCompensation, c.minEv100, c.fillLight, views.blending].join('|');
  };
  /** Picture stops: the list, and the stop the simulation is held at for the spec's pictures (null = running). */
  const pictureStops = createPictureStops();
  let pictureStop: PictureStopHit | null = null;
  let frames = 0;
  let running = true;
  let last = performance.now();
  /** Axes held through the test API (like held keys); undefined = the keyboard's value. */
  const testAxes: Partial<Pick<ControlInputs, 'pitch' | 'yaw' | 'roll' | 'translate'>> = {};

  // The shell's rule (request shell-menu-2; src/shell/leaveOutcome.ts): no active vessel or a failed mission: no
  // guard; a stage fired: guard; otherwise only when the session's scenario starts somewhere other than a pad.
  const inFlight = (): boolean => shouldGuardUnload(snapshot);
  const removeGuard = installUnloadGuard(inFlight);

  if (menu) {
    // The scene exists: the shell leaves its boot state for the title, whose status line reports the steps
    // that are left; the shell's frames are the loop's from here.
    shellTicking = false;
    menu.shell.booted();
    menu.shell.gatePassed();
    startMenuAudio();
  }

  // The status line shows PAUSED for as long as it lasts (a toast would fade while the game stays paused).
  const setPaused = (p: boolean): void => {
    paused = p;
  };

  // ------------------------------------------------------------------------------- loading: what is pending
  let settled = 0;
  let lastEv100 = Number.NaN;
  /**
   * Terrain numbers of the latest frame under the loading screen: what the camera's selection of the active
   * vessel's body wants and has (tiles, and the deepest level wanted / complete), the stream's counters, and
   * the deepest resident tile under the vehicle.
   */
  const ground = { wanted: 0, resident: 0, wantedLevel: 0, residentLevel: 0, queued: 0, baking: 0, uploading: 0, deepestLevel: 0, levelUnderVehicle: null as number | null };
  let pending: string[] = [];

  const readGround = (): void => {
    const debug = features.terrain.debug;
    const t = debug.stats();
    const st = t.stream;
    // (The body IN VIEW: that of the vessel the view follows, the seat's craft or what the session keeps in view.)
    const active = followedVesselOf(snapshot);
    // (The menu's universe has no craft before a launch: its view is of the sites' own body, from the menu's orbit.)
    const viewBody = active?.bodyId ?? (menu ? homeBodies[0] : undefined);
    const res = viewBody !== undefined ? debug.residency(viewBody) : null;
    ground.wanted = res ? res.wanted.reduce((a, n) => a + n, 0) : 0;
    ground.resident = res ? res.resident.reduce((a, n) => a + n, 0) : 0;
    ground.wantedLevel = res?.wantedLevel ?? 0;
    ground.residentLevel = Math.max(0, res?.residentLevel ?? 0);
    ground.queued = st.queued;
    ground.baking = st.loading;
    ground.uploading = st.uploading;
    ground.deepestLevel = (viewBody !== undefined ? t.bodies[viewBody]?.deepestLevel : undefined) ?? 0;
    const r = snapshot.readouts;
    ground.levelUnderVehicle = active ? (debug.readyTileAt(active.bodyId, (r.latitude * 180) / Math.PI, (r.longitude * 180) / Math.PI)?.level ?? null) : null;
  };

  const groundProgress = (): StepProgress => {
    const parts = [ground.queued > 0 ? `${count(ground.queued)} queued` : '', ground.baking > 0 ? `${count(ground.baking)} baking` : '', ground.uploading > 0 ? `${count(ground.uploading)} uploading` : ''].filter((x) => x !== '');
    return { detail: `level ${ground.residentLevel} of ${ground.wantedLevel} · ${parts.length > 0 ? parts.join(', ') : 'tiles of the view resident'}`, done: ground.resident, total: ground.wanted };
  };

  const skyProgress = (): StepProgress => {
    const st = features.sky.status();
    const probe = features.sky.probe().completed >= 1;
    const parts = [st.starsLoaded, st.milkyWayLoaded, probe];
    const words = ['star catalogue', st.milkyWayLoaded ? `Milky Way cube (${st.milkyWayFaceSize} px faces)` : 'Milky Way cube', 'light probe'];
    const next = parts.findIndex((x) => !x);
    return { detail: next < 0 ? words.join(', ') : words[next]!, done: parts.filter(Boolean).length, total: parts.length };
  };

  loading.watch('sky', skyProgress);
  // What the atmosphere feature exposes of its one-off work (request app-integration-11, part 7): the scattering
  // tables and the cloud noise as one flag each, the cloud coverage maps as loaded / total. It has no count
  // inside the tables or the noise, and the ocean (the row's other feature) exposes nothing: its only one-off
  // work is its pipelines, which the row above counts.
  loading.watch('atmosphere', () => {
    const a = features.atmosphere.status();
    const done = (a.tablesReady ? 1 : 0) + (a.noiseReady ? 1 : 0) + a.coverage.loaded;
    const detail = !a.tablesReady ? 'scattering tables' : !a.noiseReady ? 'cloud noise' : a.coverage.loaded < a.coverage.total ? 'cloud coverage maps' : 'scattering tables, cloud noise, coverage maps';
    return { detail, done, total: 2 + a.coverage.total };
  });
  loading.watch('terrain', groundProgress);
  loading.watch('models', () => {
    const l = core.meshes.loads();
    return { detail: 'textures loaded', done: l.total - l.pending, total: l.total };
  });
  features.terrain.debug.setUploadBudget(LOADING_UPLOAD_BUDGET.tiles, LOADING_UPLOAD_BUDGET.ms);

  /**
   * One frame under the loading screen (after it was rendered): update the steps from the subsystems and
   * return the names of what is still pending for the view to be final.
   */
  const viewPending = (realDt: number): string[] => {
    readGround();
    const compiling = core.shaders.pendingCompilations();
    const idle = (f: { isIdle?(): boolean }): boolean => f.isIdle === undefined || f.isIdle();
    const out: string[] = [];
    // THE MENU PATH OFFERS ITS KEY WHEN THE MENU'S DATA IS IN (request app-integration-26, item 4), not when every
    // feature is idle: the title's picture and the hub need the shaders, the star catalogue and the light probe,
    // the air, the clouds and the sea, the tiles the view from the menu's orbit wants and the sound. NOT the
    // home bodies' heights (what stands on a body waits for them itself), NOT the Milky Way's faces (134.5 MB; nothing of them shows on the sunlit planet), not the
    // craft's, the pads' and the cockpit's textures (the turntable and the transit have their own gates), not the
    // level the terrain loads ahead of the view, not the other home bodies. What is still arriving then is in
    // the reveal's record (`busy`) and in `window.__app.arriving()`.
    const menuPath = menu !== null;

    if (compiling === 0) loading.finish('pipelines', { detail: `render core and ${steps - 1} features · shader modules compiled` });
    else out.push('shaders');

    loading.begin('sky');
    if (idle(features.sky)) loading.finish('sky');
    else if (!menuPath) out.push('sky');
    else {
      const st = features.sky.status();
      if (st.starsLoaded && features.sky.probe().completed >= 1) loading.finish('sky', { detail: 'star catalogue, light probe; the Milky Way is still arriving' });
      else out.push('sky');
    }

    loading.begin('atmosphere');
    // (Menu path: the cloud layer draws from a map's reduced cover while the full map is on its way - `coverage.
    // refining`, and `isIdle()` false meanwhile; the key waits for the tables, the noise and a map to draw from.)
    const air = features.atmosphere.status();
    const airForTheKey = menuPath && air.tablesReady && air.noiseReady && air.coverage.loaded >= air.coverage.total;
    if ((idle(features.atmosphere) || airForTheKey) && idle(features.ocean)) loading.finish('atmosphere', airForTheKey && air.coverage.refining > 0 ? { detail: 'scattering tables, cloud noise, the cloud cover; the full cloud map is still arriving' } : undefined);
    else out.push('atmosphere');

    loading.begin('models');
    if (core.meshes.isIdle() && idle(features.vessels) && idle(features.site) && idle(features.cockpit)) loading.finish('models');
    else if (!menuPath) out.push('models');

    loading.begin('terrain');
    // (The menu's view: every tile it wants is resident; `isIdle` also waits for the level loaded ahead.)
    if (idle(features.terrain) || (menuPath && ground.wanted > 0 && ground.residentLevel >= ground.wantedLevel && ground.resident >= ground.wanted)) loading.finish('terrain');
    else out.push('terrain');
    if (sim.terrainPending() !== null) out.push('simulation terrain');
    if (!cameraAtRest) out.push('camera');
    if (loading.state('audio') !== 'done') out.push('sound');

    // Anything a step above does not name (effects, map) and anything that became busy again after its step.
    for (const f of features.list) {
      if (idle(f)) continue;
      // (Menu path: those named above are judged there by what the menu needs of them.)
      if (menuPath && (f === features.sky || f === features.atmosphere || f === features.terrain || f === features.vessels || f === features.site || f === features.cockpit)) continue;
      const name = PACKAGE_LABEL[features.packageOf[f.id] ?? ''] ?? f.id;
      if (!out.some((x) => name.startsWith(x) || (x === 'models' && (name === 'vehicle and site' || name === 'cockpit')))) out.push(name);
    }
    const e = renderer.exposureInfo();
    const evRate = realDt > 0 && !Number.isNaN(lastEv100) ? Math.abs(e.ev100 - lastEv100) / realDt : Number.POSITIVE_INFINITY;
    lastEv100 = e.ev100;
    if (e.override === null && Math.abs(e.ev100 - e.targetEv100) > EXPOSURE_SETTLED_EV && evRate > EXPOSURE_MOVING_EV_PER_S) out.push('exposure');
    return out;
  };

  const whileLoading = (realDt: number): void => {
    pending = viewPending(realDt);
    settled = pending.length === 0 ? settled + 1 : 0;
    if (pending.length === 0 || loading.state('view') !== 'waiting') {
      loading.begin('view');
      loading.update('view', { detail: pending.length === 0 ? 'consecutive frames with nothing pending' : `waiting for ${pending.join(', ')}`, done: Math.min(settled, SETTLE_FRAMES), total: SETTLE_FRAMES });
    }
    loading.refresh();
    if (settled < SETTLE_FRAMES) return;
    if (menu && !menu.opened) {
      // The menu's opening move: the view at the home pad's bearing is final, so it comes round to the menu's
      // framing; the title's view is final when the scene has settled there as well.
      menu.viewSettled();
      settled = 0;
      return;
    }
    const e = renderer.exposureInfo();
    features.terrain.debug.setUploadBudget(DEFAULT_STREAMER_OPTIONS.uploadTiles, DEFAULT_STREAMER_OPTIONS.uploadMs);
    // (Menu path: the key is offered on the menu's data. A step whose rest arrives behind it is over as a step of
    // the boot; what it still loads is `arriving()`.)
    if (menu) loading.finish('models', { detail: core.meshes.isIdle() ? 'textures loaded' : 'the craft and the pads are still arriving' });
    loading.finish('view', { detail: 'the view is final' });
    loading.reveal({
      frame: frames,
      busy: features.list.filter((f) => f.isIdle !== undefined && !f.isIdle()).map((f) => f.id),
      terrain: { ...ground },
      ev100: e.ev100,
      targetEv100: e.targetEv100,
      settledFrames: settled,
    });
    // THE KEY IS OFFERED: what waited behind it has the link now, in the order of who needs it first - the
    // home bodies' heights (the turntable's craft, a launch), then what the page held back (the Milky Way's
    // faces: delivery.ts `release`), then the calibration's data (`firstCalibration`, from the next frame).
    bootTimeline.play = performance.now();
    sampleCompilations();
    clearInterval(compilationsTimer);
    startHomeHeights();
    const held = homeHeights as HomeHeights | null;
    void (held ? held.first : Promise.resolve()).then(() => {
      // The turntable's craft and its pad are the hub's first picture below the planet: their textures are asked
      // for ahead (the vehicle package loads them when a craft or a pad is in the scene, reduced copies first),
      // and the material set of the sites' body with them (the terrain feature loads a set's layers when the
      // camera comes within their range: asked for only then, the cut to the turntable or a transit's dive to
      // the pad finds the terrain busy for the whole set).
      if (menu) {
        const sitesBody = homeBodies[0];
        if (sitesBody !== undefined) features.terrain.requestMaterials(sitesBody).catch((e: unknown) => reportError(`terrain: the material set of ${sitesBody}: ${e instanceof Error ? e.message : String(e)}`));
        const home = menu.hooks() as { homeSite?: unknown; homePad?: unknown };
        if (typeof home.homeSite === 'string' && typeof home.homePad === 'string') features.site.askTextures(home.homeSite, home.homePad);
        for (const id of Object.keys(defs.vehicles)) if (isPresentableVehicle(defs, id)) features.vessels.askTextures(id);
      }
      deps.delivery.release();
    });
  };

  const hudObstacles = (): { x: number; y: number; width: number; height: number }[] => {
    const out: { x: number; y: number; width: number; height: number }[] = [];
    const origin = canvas.getBoundingClientRect();
    for (const e of hud.root.querySelectorAll(HUD_OBSTACLE_SELECTOR)) {
      if (e.getClientRects().length === 0 || getComputedStyle(e).visibility === 'hidden') continue;
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height });
    }
    return out;
  };

  const frame = (now: number): void => {
    const realDt = deterministic ? 1 / 60 : Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - last) / 1000));
    // The display's frame interval, for the frame-interval line (ARCHITECTURE 29); not the frames the render
    // core draws in one task for a frame-exact capture.
    if (!renderer.holding) timings.interval(now - last);
    const frameMs = now - last;
    last = now;
    // The whole frame function is the CPU line of ARCHITECTURE 17 (window.__perf.cpu, request app-integration-1).
    ctx.perf.cpuBegin('frame');
    timings.begin();

    // Input, then the map view sees the pointer against the frame that is on screen.
    // Under the loading screen the keys do nothing (a Space pressed while waiting must not fire a stage).
    const held = loading.active;
    const sampled = input.sample();
    const f = held ? { ...sampled, pressed: new Set<ButtonAction>(), ui: new Set<never>() } : sampled;
    if (f.ui.has('ui:keyHelp')) hud.toggleKeyHelp();
    // Home: the chase view back to its default framing (request app-integration-14).
    if (f.ui.has('ui:resetCamera') && views.mode === 'chase') chase.resetView();
    // V: the next couch of the cabin, in the cockpit view (request core-6); the HUD names the seat.
    if (f.ui.has('ui:nextSeat') && views.mode === 'cockpit') {
      const seat = cockpitRig.cycleSeat();
      const vessel = snapshot.vessels.find((v) => v.id === snapshot.activeVesselId);
      if (seat !== null && vessel) hud.notify(`Seat: ${seatName(defs, vessel, seat)}`, 'info');
    }
    if (f.pressed.has('toggleHud')) hud.setVisible(!hud.visible);
    // Esc / P: the flight menu. On the menu path it is the shell's, over the live flight (nothing pauses in a
    // universe); on the direct path the key is answered with the local pause, which holds this session's simulation.
    const flightMenuPressed = f.pressed.has('flightMenu');
    if (flightMenuPressed && !menu) setPaused(!paused);
    timings.mark('input');
    // A CALIBRATION'S SHOT (calibration.ts): the frame is drawn from the shot's own session and camera. The
    // universe's session is not advanced meanwhile (nobody is seated: a page in flight refuses the run), the
    // menu's camera rests, the sound is held; the shell's plate is ticked as in every frame.
    const shot = graphics?.calibration.runner.scene() ?? null;
    if (shot) {
      for (const stage of ['map', 'controls'] as const) timings.mark(stage);
      shot.session.advance(realDt);
      const flown = shot.session.snapshot();
      timings.mark('sim');
      view = shot.view(flown, realDt);
      timings.mark('views');
      timings.mark('hud');
      audio.update({ snapshot: flown, listener: view.listener, realDt, warpFactor: flown.warp.factor, paused: true });
      timings.mark('audio');
      renderer.render(flown, view.camera, view.observers, realDt);
      timings.mark('render');
      if (menu) menu.update(realDt, false);
      timings.mark('shell');
      timings.end(frames, frameNote);
      ctx.perf.cpuEnd('frame');
      frames++;
      deps.onFrameDone();
      return;
    }
    // The menu or the transit has the view: no flight control reaches the session, and the flight's rigs rest.
    const inMenu = menu !== null && menu.owns;
    const mapActive = !inMenu && view.camera.kind === 'map';
    features.map.setActive(mapActive);
    const map = mapActive ? features.map.update(snapshot, view.camera, sim.commands, f.pointer, [canvas.clientWidth, canvas.clientHeight]) : NO_MAP;
    if (mapActive && frames % OBSTACLE_INTERVAL === 0) features.map.setObstacles(hudObstacles());
    timings.mark('map');

    // Controls: the keyboard (and the test API's held axes) unless the test pilot flies; nothing while paused.
    if (!paused && !held && !pilot.engaged && !inMenu) {
      const ctl = controller.update(f, snapshot, sim.commands, realDt, { view: view.camera.kind, pointerCaptured: map.consumed });
      sim.setControls({
        ...ctl,
        pitch: testAxes.pitch ?? ctl.pitch,
        yaw: testAxes.yaw ?? ctl.yaw,
        roll: testAxes.roll ?? ctl.roll,
        translate: testAxes.translate ?? ctl.translate,
      });
    }
    for (const a of f.pressed) if (a.startsWith('mfdCycle:')) features.cockpitControls.cyclePage(Number(a.slice('mfdCycle:'.length)));
    timings.mark('controls');

    const advancing = !paused && !held && pictureStop === null;
    if (advancing) sim.advance(realDt, pilot.onControlTick);
    snapshot = sim.snapshot();
    // A picture stop that is due in this frame holds the simulation from the next one on.
    if (advancing) pictureStop = pictureStops.check(snapshot);
    if (pilot.afterFrame().finished) {
      // Back to the keyboard: the lever starts where the pilot left the throttle.
      controller.setThrottle(snapshot.appliedControls.throttle);
      const p = pilot.pilot;
      hud.notify(p?.failure ? `Test pilot gave up: ${p.failure}` : 'Test pilot finished');
    }
    timings.mark('sim');

    // What the frame is drawn from: the session's snapshot, with the turntable's display craft while the menu
    // shows one (menu.ts `present`: a presentation vessel, which the universe does not hold and `snapshot` never lists).
    const shown = menu ? menu.present(snapshot, realDt) : snapshot;
    const menuCamera = menu ? menu.frame(shown, realDt, frameMs) : null;
    if (menuCamera) {
      // The menu's camera (the planet from its orbit, a turntable, a site, a pad, the transit): the same outputs the view manager builds.
      view = { camera: menuCamera, target: menuCamera, observers: buildLodObservers(defs, shown, menuCamera, terrain), listener: buildAudioListener(defs, shown, menuCamera) };
    } else {
      view = views.update(snapshot, mapper.map(f, realDt, { pointerConsumed: map.consumed, ...(map.focus ? { focus: map.focus } : {}) }), realDt, f.pressed);
      if (hand) view = handedOver(view, realDt);
    }
    if (frozen()) {
      // The simulation stands; what still moves the camera is the rigs' own motion. It is run to its end here.
      const rest = runToRest(view, () => views.update(snapshot, NEUTRAL_CAMERA_INPUT, CAMERA_REST_STEP), cameraKey, CAMERA_REST_STEPS);
      view = rest.value;
      cameraAtRest = rest.atRest;
      cameraRestSteps = rest.steps;
    } else {
      cameraAtRest = true;
      cameraRestSteps = 0;
    }
    timings.mark('views');
    // The HUD belongs to the flight: while the menu has the view it is hidden and not updated, and while the
    // flight menu stands over the flight its panels make room (the flight itself stays in view and runs on).
    if (menu && !menuCamera) {
      if (menu.flightMenuOpen && hudUnderMenu === null) {
        hudUnderMenu = hud.visible;
        hud.setVisible(false);
      } else if (!menu.flightMenuOpen && hudUnderMenu !== null) {
        hud.setVisible(hudUnderMenu);
        hudUnderMenu = null;
      }
    }
    if (!menuCamera) {
      hud.update(snapshot, view.camera, realDt);
      status.update({ paused, pilotPhase: pilot.engaged ? (pilot.pilot?.phase ?? null) : null, hudVisible: hud.visible });
    }
    timings.mark('hud');
    audio.update({ snapshot: shown, listener: view.listener, realDt, warpFactor: snapshot.warp.factor, paused: paused || held });
    timings.mark('audio');
    renderer.render(shown, view.camera, view.observers, realDt);
    timings.mark('render');
    // The shell's own frame (its screens read the stores; ARCHITECTURE 17.2), inside the CPU line.
    if (menu) menu.update(realDt, flightMenuPressed && !held);
    graphics?.frame(realDt);
    if (graphics && menu && !held) firstCalibration(graphics, menu);
    timings.mark('shell');
    timings.end(frames, frameNote);
    ctx.perf.cpuEnd('frame');
    if (held) {
      if (loading.fading) loading.frame(now);
      else whileLoading(realDt);
      // The game begins with the first frame after the screen has gone (on the menu path: the title; the
      // scripted pilot then takes the craft where the transit hands it over).
      if (!loading.active && settings.pilot && !menu) pilot.start();
    }
    if (frames === 0) bootTimeline.firstFrame = performance.now();
    frames++;
    deps.onFrameDone();
  };

  /**
   * THE FIRST PLAY'S CALIBRATION (ARCHITECTURE 23, 24: "entered at the first Play ... and only when its data is
   * resident"). When the record of this adapter says a first run is due: the shots' data is streamed from the
   * moment Play is offered (never before the title: it must not share the link with what the title waits for),
   * and once the title's key has opened the hub, the data is resident and the scene has nothing left to load,
   * the shell is asked to begin (`Shell.calibrate()`: its plate, its result card; the run is graphics.ts's).
   * The hub is the player's meanwhile: a launch begun before the data is in is not interrupted, and the check
   * then waits for the next time the hub is in view. One attempt a page: an interrupted run stays due and is
   * offered by Settings, never begun again unasked. `&calibrate=0`: none is begun.
   */
  let calibrationWarmed = false;
  const firstCalibration = (g: AppGraphics, m: MenuHost): void => {
    const c = g.calibration;
    if (!settings.firstCalibration || !c.firstRunDue()) return;
    // (Its data after the sites' body's heights: a craft on the turntable is wanted before a check is.)
    if (!calibrationWarmed && (homeHeights?.ready() ?? true)) {
      calibrationWarmed = true;
      c.runner.warm().catch((e: unknown) => reportError(`calibration: its data could not be read: ${e instanceof Error ? e.message : String(e)}`));
    }
    if (m.shell.machine.state().main !== 'hub' || !c.runner.resident() || !renderer.isIdle()) return;
    if (m.shell.calibrate()) c.firstRunTried();
  };

  /** One frame of the hand-over: the menu's last pose, held about the craft, blended into the flight rigs' camera. */
  const handedOver = (v: ViewFrame, realDt: number): ViewFrame => {
    const h = hand!;
    const vessel = followedVesselOf(snapshot);
    h.t = Math.min(1, h.t + Math.max(0, realDt) / h.seconds);
    if (!vessel || h.t >= 1) {
      hand = null;
      h.arrived();
      return v;
    }
    const pivot = vesselComRoot(vessel);
    const pose = mixAbout(pivot, { positionRoot: v3.add(pivot, h.offset), qViewToRoot: h.q }, v.camera, smoothBlend(h.t));
    const camera: CameraState = { ...v.camera, positionRoot: pose.positionRoot, qViewToRoot: pose.qViewToRoot };
    return { camera, target: v.target, observers: buildLodObservers(defs, snapshot, camera, terrain), listener: buildAudioListener(defs, snapshot, camera) };
  };

  /** What the timings keep with a slow or traced frame. */
  const frameNote = (): string => {
    const r = snapshot.readouts;
    return `${view.camera.kind} thr ${snapshot.appliedControls.throttle.toFixed(2)} thrust ${(r.thrust / 1000).toFixed(0)} kN warp ${snapshot.warp.factor} alt ${(r.altitudeAsl / 1000).toFixed(1)} km vessels ${snapshot.vessels.length}`;
  };

  const loop = (now: number): void => {
    if (!running) return;
    if (renderer.holding) {
      // A frame-exact capture is being made or is on screen: nothing of the game moves (the core calls `frame`
      // itself for the frames of the capture); the display's frames still count for `waitFrames`.
      last = now;
      deps.onFrameDone();
      requestAnimationFrame(loop);
      return;
    }
    try {
      frame(now);
      // What the frame left to run after it in this task (promise continuations: a launch that was seated inside
      // `advance` is acted on there by the session and by the shell): the time to the end of a chain of
      // microtasks, each hop letting one generation of continuations run before it (timing.ts `after`).
      const ended = performance.now();
      const frameNumber = frames - 1;
      let hops = AFTER_FRAME_HOPS;
      const hop = (): void => {
        if (--hops > 0) queueMicrotask(hop);
        else timings.after(frameNumber, performance.now() - ended);
      };
      queueMicrotask(hop);
    } catch (e) {
      running = false;
      const message = `frame: ${e instanceof Error ? e.message : String(e)}`;
      reportError(message);
      deps.onFatal(message);
      // The game draws no more: its session is let go here (its terrain holds are given back).
      sim.dispose();
      return;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return {
    defs,
    scenarioId,
    sim,
    terrain,
    renderer,
    features,
    views,
    chase,
    cockpitRig,
    hud,
    navball,
    input,
    controller,
    audio,
    pilot,
    timings,
    get menu() {
      return menu;
    },
    get graphics() {
      return graphics;
    },
    ballast,
    arriving() {
      const h = homeHeights?.progress();
      return [...features.list.filter((f) => f.isIdle !== undefined && !f.isIdle()).map((f) => f.id), ...(core.meshes.isIdle() ? [] : ['models']), ...(h && h.done < h.total ? [`ground heights ${h.done} of ${h.total}`] : [])];
    },
    snapshot: () => snapshot,
    camera: () => view.camera,
    get paused() {
      return paused;
    },
    setPaused,
    setDeterministic(on) {
      deterministic = on;
      renderer.setDeterministic(on);
    },
    setTestControls(partial) {
      if (partial.throttle !== undefined) controller.setThrottle(Math.min(1, Math.max(0, partial.throttle)));
      if (partial.pitch !== undefined) testAxes.pitch = partial.pitch;
      if (partial.yaw !== undefined) testAxes.yaw = partial.yaw;
      if (partial.roll !== undefined) testAxes.roll = partial.roll;
      if (partial.translate !== undefined) testAxes.translate = { ...partial.translate };
    },
    setView: (mode) => views.setMode(mode, snapshot),
    setCameraOrbit(yaw, pitch, distance) {
      const rig = views.rig(views.mode) as { setOrbit?: (az: number, el: number, d: number) => void } | undefined;
      rig?.setOrbit?.(yaw, pitch, distance);
    },
    get frames() {
      return frames;
    },
    get loading() {
      return loading.active;
    },
    revealed: loading.revealed,
    loadingReport: () => loading.report(),
    featureInitMs,
    warmMs,
    bootTimeline: () => structuredClone(bootTimeline),
    cameraRest: () => ({ frozen: frozen(), atRest: cameraAtRest, steps: cameraRestSteps }),
    renderExact(frames) {
      if (loading.active) return Promise.reject(new Error('renderExact: the loading screen is still up (wait for window.__test.ready)'));
      return renderer.renderExact(frames, () => frame(performance.now()));
    },
    setPictureStops: (stops) => pictureStops.set(stops),
    pictureStop: () => (pictureStop ? { ...pictureStop } : null),
    resumeFromPictureStop() {
      pictureStop = null;
    },
    pictureStopsFired: () => pictureStops.fired(),
    toggleKeyboardCapture,
    inFlight,
    stop() {
      running = false;
      removeGuard();
      unsubscribeLock();
      resizeObserver.disconnect();
      window.removeEventListener('keydown', resumeAudio, true);
      window.removeEventListener('pointerdown', resumeAudio, true);
      menu?.dispose();
      // (A shot that was in flight when the page went: its session is let go with the rest.)
      graphics?.calibration.runner.end();
      graphics?.dispose();
      homeHeights?.release();
      input.dispose();
      hud.dispose();
      audio.dispose();
      renderer.dispose();
      // The flight is let go (`FlightSession.dispose`): its terrain holds are given back, so that the next flight of
      // this page's terrain authority is refused nothing for them. Last: nothing above reads the session any more.
      sim.dispose();
    },
  };
}
