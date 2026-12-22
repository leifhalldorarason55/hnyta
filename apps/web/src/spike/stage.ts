/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The drawing and the measuring: one WebGL canvas, the hook and thread with
 * the app's own look, the three fiber sets, touch turning and zooming with
 * the controls the app uses, and a frame loop that draws every frame while
 * the page is visible, so a reading always measures real work.
 *
 * THE CANVAS IS OPAQUE. three.js 0.187 always asks the browser for a canvas
 * with an alpha channel, whatever its `alpha` option says, and faint fibers
 * would leave partial alpha in it and let the page show through. So the page
 * makes its own WebGL 2 context without alpha and hands it to the renderer,
 * and the stage's colour is painted inside the canvas as the scene's
 * background.
 *
 * THE FRAME LOOP MAKES NOTHING NEW. The one exception is the app's own frame
 * counter, countFrame, which returns two small objects each frame. Buffers
 * are rebuilt only when the density or the seed changes, and the old ones are
 * freed. Anything that builds text or objects happens on a change, at most
 * about once a second.
 */
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Frustum,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { revealOf } from "../play";
import { toBufferGeometry } from "../scene/ArmatureMesh";
import { cameraLimits, centerOf, fitDistance, SIDE_VIEW } from "../scene/framing";
import { lookOf, PLATE } from "../scene/look";
import { addReveal, type RevealUniform } from "../scene/reveal";
import { makeThread } from "../scene/ThreadMesh";
import { NUMBERS, type ShellMesh } from "./fibers";
import {
  afterOwnMeasurement,
  baselineValue,
  bestStretch,
  clockIsFine,
  cutOver_ms,
  DISPLAY_STRETCH_MS,
  DISPLAY_STRETCHES,
  fmtDensity,
  frameIsTimed,
  INTERRUPT_MS,
  LADDER,
  LATE_OVER_MS,
  lateOf,
  lateShare,
  LATE_WINDOW_MS,
  limitGoesOn,
  limitSteps,
  LIVE_MS,
  LONG_BLOCK_MS,
  markFrame,
  measuredAgain,
  newMark,
  newWindow,
  raiseDisplay,
  RATIO_DENSITY,
  RECORD_MS,
  resetWindow,
  SETTLE_MS,
  STEP_MS,
  STEP_RESTARTS,
  tallyFrame,
  timingOf,
  TOUCH_WAIT_MS,
  windowFrame,
  type Baseline,
  type LimitEnd,
  type LimitResult,
  type LimitRow,
  type LongEntry,
  type RatioResult,
  type Reading,
  type Readout,
  type Tally,
} from "./measure";
import { describeSettings, lawful, partModes, ratioOf, referenceSettings, referenceState, thinFibersText, type Device, type Settings, type TestOptions, type ViewName } from "./settings";
import { makeStrands, sharedUniforms, type StrandHandle } from "./strands";
import { buildSets, fitWhole, fixedTriangles, PARTS, turningDistance, type FiberSets, type PartName, type Subject } from "./subject";

/** Vertical field of view, in degrees: the app's (src/scene/Scene.tsx). */
const FOV_DEG = 35;
/** The direction to the app's key light: its directional light at (-20, 30, -40), aimed at the origin. */
const KEY_LIGHT: readonly [number, number, number] = [-20, 30, -40];
/** Frames kept for the share of late frames: five seconds at up to about 400 frames a second. */
const RING = 2048;

export interface Counts {
  readonly tail: { readonly fibers: number; readonly barbs: number; readonly barbules: number; readonly vertices: number; readonly triangles: number };
  readonly body: { readonly fibers: number; readonly vertices: number; readonly triangles: number };
  readonly collar: { readonly fibers: number; readonly barbs: number; readonly vertices: number; readonly triangles: number };
  /** All three sets, whether switched on or not. */
  readonly fibers: number;
  readonly fiberVertices: number;
  readonly fiberTriangles: number;
  readonly hookTriangles: number;
  /** The thread base and the thread head. */
  readonly threadTriangles: number;
  readonly shellTriangles: number;
  /** Bytes of the three sets' typed arrays. */
  readonly bufferBytes: number;
  /** How long the last rebuild took, in milliseconds. */
  readonly generate_ms: number;
  readonly density: number;
  readonly seed: number;
}

export interface RunState {
  readonly kind: "display" | "limit" | "ratio" | "record";
  /** What is being measured now, for the page to show. */
  readonly step: string;
  readonly stepIndex: number;
  readonly steps: number;
}

/**
 * What the page shows, apart from the readout's numbers. A new object on
 * every change; parts that did not change keep their identity.
 */
export interface Snapshot {
  /** The settings the controls show. While a run is under way the page draws the run's own settings, and these come back after. */
  readonly settings: Settings;
  /** What is being drawn right now. */
  readonly drawn: Settings;
  readonly samples: number;
  readonly counts: Counts;
  readonly baseline: Baseline | null;
  readonly run: RunState | null;
  readonly limit: LimitResult | null;
  /** The rows measured so far while Find the limit runs. */
  readonly limitRows: readonly LimitRow[];
  readonly ratio: RatioResult | null;
  readonly readings: { readonly whole: Reading | null; readonly close: Reading | null };
  readonly longRun: readonly LongEntry[];
  /** Stretches of the long run started again because a frame in them took longer than a second. */
  readonly longCut: number;
  /** What became of the last press of Record this reading when it stored nothing, or null. */
  readonly recordNote: string | null;
  /** The view has been turned or zoomed by hand since a view button was last pressed. */
  readonly moved: boolean;
  /** The graphics context was lost. */
  readonly lost: boolean;
}

export interface Stage {
  /** Called when the snapshot changes: a setting, a run's step, a result. Never more than a few times a second. */
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => Snapshot;
  /** Called when the readout has a new rate, about once a second. */
  readonly onTick: (listener: () => void) => () => void;
  /** The readout's numbers as they stand now. */
  readonly readout: () => Readout;
  /** Frames drawn since the page opened. */
  readonly frames: () => number;
  /** Changes settings. Ignored while a run is under way. */
  readonly set: (change: Partial<Settings>) => void;
  /** Frames a fixed view again, square on, even if it is the view already chosen. */
  readonly view: (name: ViewName) => void;
  /** Restores the reference setting. */
  readonly reference: () => void;
  readonly measureDisplay: () => void;
  readonly findLimit: () => void;
  readonly checkRatio: () => void;
  readonly stop: () => void;
  /**
   * Takes a reading of its own and stores it under the current view: turning
   * stopped, the fixed view at its fixed angle, half a second dropped, three
   * seconds measured. False if it could not start. `stop` cancels it.
   */
  readonly record: () => boolean;
  /** The typed arrays being drawn, for checks. */
  readonly sets: () => FiberSets;
  /** The renderer's own counts for the last frame and what it holds, for checks. */
  readonly info: () => {
    readonly triangles: number;
    readonly calls: number;
    readonly geometries: number;
    readonly textures: number;
    readonly programs: number;
    /** Whether the canvas the browser gave has an alpha channel. */
    readonly canvasAlpha: boolean;
    readonly shading: number;
    readonly parts: Readonly<Record<PartName, { readonly visible: boolean; readonly transparent: boolean; readonly alphaToCoverage: boolean; readonly depthWrite: boolean; readonly minPx: number; readonly order: number; readonly p: number }>>;
  };
  /** Where the camera is and how far the fly is turned, for checks. */
  readonly pose: () => { readonly distance: number; readonly azimuth: number; readonly polar: number; readonly turned: number; readonly target: readonly [number, number, number] };
  readonly dispose: () => void;
}

export interface StageInit {
  readonly canvas: HTMLCanvasElement;
  /** The element whose size the canvas follows. */
  readonly holder: HTMLElement;
  readonly subject: Subject;
  readonly device: Device;
  readonly settings: Settings;
  readonly test: TestOptions;
  /** The smallest step of performance.now() the page saw, or null if it never moved. */
  readonly clockStep_ms: number | null;
  /** The date and time as text, for records. */
  readonly when: () => string;
}

function shellGeometry(shell: ShellMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(shell.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(shell.normals, 3));
  geometry.setAttribute("u", new BufferAttribute(shell.u, 1));
  geometry.setIndex(new BufferAttribute(shell.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** What a step's measurement leads to: once more, the next step, or the end of the run. */
type After = "again" | "next" | "end";

interface Step {
  readonly label: string;
  readonly hookOnly: boolean;
  /** The display's own rate: several short stretches, of which the best counts. Otherwise one window. */
  readonly display: boolean;
  /** How long one window, or one stretch, is measured. */
  readonly full_ms: number;
  /** Sets the scene up for the step. May rebuild buffers. */
  readonly prepare: () => void;
  /** Takes the step's measurement. `interrupted` says there is none: a frame longer than a second cut the step three times. */
  readonly done: (interrupted: boolean) => After;
}

interface Run {
  readonly kind: RunState["kind"];
  readonly steps: readonly Step[];
  index: number;
  /**
   * "draw": the frame that draws the change for the first time has not come.
   * "drawn": it is being drawn; the wait starts at the frame after it, so the
   * time the first drawing took is not part of the wait.
   */
  phase: "prepare" | "draw" | "drawn" | "settle" | "measure";
  since_ms: number;
  /** How often the step in hand has been started again after an interruption. */
  cuts: number;
  /** Called once when the run ends, however it ends. */
  readonly end: (stopped: boolean) => void;
}

export function createStage(init: StageInit): Stage {
  const { canvas, holder, subject, device, test } = init;

  /* ---- The canvas: opaque, with the stage's colour painted inside it ---- */

  const context = canvas.getContext("webgl2", {
    // False always, but for the one check that shows what an alpha canvas would do.
    alpha: test.alphaCanvas,
    antialias: test.antialias,
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("This browser gave the page no WebGL 2 canvas, so the fly cannot be drawn here.");
  const renderer = new WebGLRenderer({ canvas, context });
  // As React Three Fiber sets the app's renderer up: sRGB output and filmic tone mapping.
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  const gl = renderer.getContext();
  const samples = gl.getParameter(gl.SAMPLES) as number;
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const chipRaw: unknown = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const chip = typeof chipRaw === "string" && chipRaw.trim() !== "" ? chipRaw : null;
  const userAgent = navigator.userAgent;

  const scene = new Scene();
  scene.background = new Color(PLATE.light);

  /* ---- The app's lights and camera (src/scene/Scene.tsx) ---- */

  scene.add(new HemisphereLight("#ffffff", "#8a8070", 1.2));
  const key = new DirectionalLight("#ffffff", 1.6);
  key.position.set(KEY_LIGHT[0], KEY_LIGHT[1], KEY_LIGHT[2]);
  const fill = new DirectionalLight("#ffffff", 0.6);
  fill.position.set(30, -10, 30);
  const headlight = new DirectionalLight("#ffffff", 1.1);
  scene.add(key, fill, headlight, headlight.target);
  const keyDirection = new Vector3(KEY_LIGHT[0], KEY_LIGHT[1], KEY_LIGHT[2]).normalize();

  const camera = new PerspectiveCamera(FOV_DEG, 1, 0.02, 2000);
  camera.position.set(0, 0, -60);
  // Turning and zooming are the app's: three.js's orbit controls without damping. One finger turns, two fingers zoom and move.
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  // The controls take any finger's moves as their own once a gesture is under way, even a finger scrolling the panel.
  // As in the app, such moves are kept from them: this listener is on the document before the controls add theirs.
  const fingers = new Set<number>();
  const onCanvasDown = (event: PointerEvent): void => {
    fingers.add(event.pointerId);
  };
  const onAnyMove = (event: PointerEvent): void => {
    if (fingers.size > 0 && !fingers.has(event.pointerId)) event.stopImmediatePropagation();
  };
  const onAnyUp = (event: PointerEvent): void => {
    fingers.delete(event.pointerId);
  };
  canvas.addEventListener("pointerdown", onCanvasDown);
  document.addEventListener("pointermove", onAnyMove);
  document.addEventListener("pointerup", onAnyUp);
  document.addEventListener("pointercancel", onAnyUp);

  /* ---- The subject ---- */

  // The fly turns about an upright axis through the point the fixed view looks at.
  const turntable = new Group();
  const fly = new Group();
  turntable.add(fly);
  scene.add(turntable);

  const hookGeometry = toBufferGeometry(subject.mesh);
  const look = lookOf(subject.armature);
  const hookMaterial = new MeshStandardMaterial({ color: look.color, metalness: look.metalness, roughness: look.roughness });
  fly.add(new Mesh(hookGeometry, hookMaterial));

  const threads = subject.threads.map((thread, i) => makeThread({ key: `thread-${i}`, wrap: thread.wrap, color: thread.color, totalTurns: thread.totalTurns }));
  const threadMeshes = threads.map((thread) => {
    thread.reveal(1);
    return new Mesh(thread.geometry, thread.material);
  });
  for (const mesh of threadMeshes) fly.add(mesh);

  const shellP: RevealUniform = { value: 1 };
  const shellMaterial = new MeshStandardMaterial({ color: subject.shellColor, metalness: 0, roughness: NUMBERS.shellRoughness.value });
  shellMaterial.onBeforeCompile = (shaders) => addReveal(shaders, shellP);
  const shellMesh = new Mesh(shellGeometry(subject.shell), shellMaterial);
  fly.add(shellMesh);

  const shared = sharedUniforms();
  let drawn: Settings = lawful(init.settings);
  let settings: Settings = drawn;
  let sets = buildSets(subject, drawn.density, drawn.seed);
  let generate_ms = 0;
  const strands: Record<PartName, StrandHandle> = {
    tail: makeStrands(sets.tail, shared),
    body: makeStrands(sets.body, shared),
    collar: makeStrands(sets.collar, shared),
  };
  for (const part of PARTS) fly.add(strands[part].mesh);
  const fixed = fixedTriangles(subject);
  // The whole-fly view is fitted to the fly as it is drawn at 100% and this seed, so it is the same at every density.
  const fitFor = (seed: number): ReturnType<typeof fitWhole> => fitWhole(subject, drawn.density === 1 && drawn.seed === seed ? sets : buildSets(subject, 1, seed), FOV_DEG);
  let wholeFit = fitFor(drawn.seed);
  let wholeSeed = drawn.seed;
  const frustum = new Frustum();
  const projection = new Matrix4();

  /* ---- State ---- */

  const listeners = new Set<() => void>();
  const tickers = new Set<() => void>();
  const size = new Vector2();
  let width = 1;
  let height = 1;
  let angle = (test.turned_deg * Math.PI) / 180;
  let fitted = true;
  let moved = false;
  let selfUpdate = false;
  let lost = false;

  let raf = 0;
  let frames = 0;
  let last_ms: number | null = null;
  const mark = newMark();
  const live: Tally = { frames: 0, ms: 0 };
  let liveRate: number | null = null;
  const ringAt = new Float64Array(RING);
  const ringGap = new Float64Array(RING);
  let ringNext = 0;
  let ringFilled = 0;
  let drawnTriangles = 0;
  let drawnCalls = 0;

  let baseline: Baseline | null = null;
  let run: Run | null = null;
  let hookOnly = false;
  /** The measurement a run's step is taking. Changed in place. */
  const win = newWindow();
  /** The stretches of the display measurement under way, and how often one of them has been started again. */
  let stretches: Tally[] = [];
  let stretchRestarts = 0;
  let limit: LimitResult | null = null;
  let limitRows: readonly LimitRow[] = [];
  let ratio: RatioResult | null = null;
  let readings: Snapshot["readings"] = { whole: null, close: null };
  const block: Tally = { frames: 0, ms: 0 };
  let longRun: readonly LongEntry[] = [];
  let longStart_ms = performance.now();
  let longCut = 0;
  /** Find the limit or Pixels or vertices has run since the page opened: the phone is no longer cool. */
  let afterLoad = false;
  let recordNote: string | null = null;
  /** The page has been touched, and the display has not been measured since. */
  let touched = false;
  let touchPending = false;
  let quiet_ms = 0;

  const pixelRatio = (): number => ratioOf(drawn.sharpness, device.pixelRatio);
  const turnRate = (NUMBERS.turn_degPerSecond.value * Math.PI) / 180 / 1000;

  function countsNow(): Counts {
    const { tail, body, collar } = sets;
    const bytes = (set: FiberSets[PartName]) => set.positions.byteLength + set.tangents.byteLength + set.params.byteLength + set.colors.byteLength + set.indices.byteLength;
    return {
      tail: { fibers: tail.fibers, barbs: tail.barbs, barbules: tail.barbules, vertices: tail.vertexCount, triangles: tail.triangleCount },
      body: { fibers: body.fibers, vertices: body.vertexCount, triangles: body.triangleCount },
      collar: { fibers: collar.fibers, barbs: collar.barbs, vertices: collar.vertexCount, triangles: collar.triangleCount },
      fibers: tail.fibers + body.fibers + collar.fibers,
      fiberVertices: tail.vertexCount + body.vertexCount + collar.vertexCount,
      fiberTriangles: tail.triangleCount + body.triangleCount + collar.triangleCount,
      hookTriangles: fixed.hook,
      threadTriangles: fixed.thread + fixed.head,
      shellTriangles: fixed.shell,
      bufferBytes: bytes(tail) + bytes(body) + bytes(collar),
      generate_ms,
      density: drawn.density,
      seed: drawn.seed,
    };
  }
  let counts = countsNow();

  /** Fibers in the parts that are switched on. */
  const fibersShown = (): number => (hookOnly ? 0 : PARTS.reduce((sum, part) => sum + (drawn.parts[part] ? sets[part].fibers : 0), 0));

  /**
   * Those of them in a part that is wholly outside the picture. The renderer
   * leaves such a part out, by this same test, so its triangles and its draw
   * call are not in the counts of the frame.
   */
  function fibersOutside(): number {
    if (hookOnly) return 0;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    let outside = 0;
    for (const part of PARTS) {
      if (drawn.parts[part] && !frustum.intersectsObject(strands[part].mesh)) outside += sets[part].fibers;
    }
    return outside;
  }

  /** Whether the clock can time one frame, so the late frames mean something. */
  const clockFine = clockIsFine(init.clockStep_ms);

  function readoutNow(now_ms: number): Readout {
    const stats = clockFine ? lateOf(ringAt, ringGap, ringFilled, now_ms, LATE_WINDOW_MS, LATE_OVER_MS) : null;
    return {
      rate: liveRate,
      timing: timingOf(init.clockStep_ms, stats),
      baseline,
      measuringDisplay: run !== null && run.steps[run.index]?.hookOnly === true,
      fibers: fibersShown(),
      fibersOutside: fibersOutside(),
      triangles: drawnTriangles,
      drawCalls: drawnCalls,
      // What the browser made, which can be smaller than what the page asked for.
      canvasWidth: gl.drawingBufferWidth,
      canvasHeight: gl.drawingBufferHeight,
      canvasAskedWidth: size.x,
      canvasAskedHeight: size.y,
      pixelRatio: pixelRatio(),
      samples,
      thinFibers: thinFibersText(drawn.mode, samples),
      chip,
      userAgent,
    };
  }

  let stale = false;
  let current!: Snapshot;
  function publish(): void {
    const step = run === null ? null : run.steps[Math.min(run.index, run.steps.length - 1)];
    current = {
      settings,
      drawn,
      samples,
      counts,
      baseline,
      run: run === null || !step ? null : { kind: run.kind, step: step.label, stepIndex: run.index, steps: run.steps.length },
      limit,
      limitRows,
      ratio,
      readings,
      longRun,
      longCut,
      recordNote,
      moved,
      lost,
    };
    for (const listener of listeners) listener();
    tick();
    // The triangle and draw-call counts still belong to the frame before the change: write the readout again after the next one.
    stale = true;
  }

  function tick(): void {
    for (const ticker of tickers) ticker();
  }

  /** Starts every count afresh: after a change, the frames before it say nothing about what is drawn now. */
  function restartCounting(): void {
    last_ms = null;
    live.frames = 0;
    live.ms = 0;
    liveRate = null;
    ringNext = 0;
    ringFilled = 0;
    block.frames = 0;
    block.ms = 0;
  }

  /** Starts the long run's log afresh: its stretches are only comparable at one setting, and not across a load test. */
  function restartLongRun(): void {
    longRun = [];
    longCut = 0;
    longStart_ms = performance.now();
    block.frames = 0;
    block.ms = 0;
  }

  /**
   * The guard on the display's own rate. A reading clearly above it shows it
   * was measured too low, so it is raised to the reading. True if it changed.
   */
  function noteReading(rate: number): boolean {
    const raised = raiseDisplay(baseline, rate);
    if (raised === baseline) return false;
    baseline = raised;
    return true;
  }

  /* ---- Drawing what the settings say ---- */

  function applyVisibility(): void {
    for (const mesh of threadMeshes) mesh.visible = !hookOnly;
    shellMesh.visible = !hookOnly && drawn.parts.body;
    for (const part of PARTS) strands[part].mesh.visible = !hookOnly && drawn.parts[part];
  }

  function applyModes(): void {
    const modes = partModes(drawn.mode, samples);
    PARTS.forEach((part, i) => strands[part].setMode(modes[part], i));
  }

  function applyReveal(): void {
    // One progress over the three parts and then the thread head, in the order they go on, as the app shares one
    // progress over its wraps. The head is a few turns of thread, so it takes a smaller share.
    const each = revealOf(drawn.progress, [...PARTS.map(() => 1), NUMBERS.headProgress.value]);
    PARTS.forEach((part, i) => strands[part].reveal(each[i] ?? 1));
    shellP.value = each[PARTS.indexOf("body")] ?? 1;
    subject.threads.forEach((thread, i) => {
      if (thread.part === "head") threads[i]?.reveal(each[PARTS.length] ?? 1);
    });
  }

  function rebuild(): void {
    const t0 = performance.now();
    sets = buildSets(subject, drawn.density, drawn.seed);
    for (const part of PARTS) strands[part].setFibers(sets[part]);
    generate_ms = performance.now() - t0;
    counts = countsNow();
    if (drawn.seed !== wholeSeed) {
      wholeFit = fitFor(drawn.seed);
      wholeSeed = drawn.seed;
    }
  }

  function applySize(): void {
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(size);
    shared.uViewport.value.copy(size);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function updateControls(): void {
    selfUpdate = true;
    controls.update();
    selfUpdate = false;
    camera.updateMatrixWorld();
  }

  function applyLimits(): void {
    const limits = cameraLimits(subject.frames.whole, subject.geometry.bareRadius_mm, FOV_DEG, width / height);
    controls.minDistance = limits.minDistance;
    controls.maxDistance = limits.maxDistance;
    // The clipping planes are the app's too.
    camera.near = limits.near;
    camera.far = limits.far;
    camera.updateProjectionMatrix();
  }

  /** Frames a fixed view square on, from the tier's side, with the fly turned back to where it started. */
  function frameView(name: ViewName, turned = 0): void {
    const aspect = width / height;
    applyLimits();
    // The whole fly is fitted to its measured extents at every turn angle; a close view to its box, square on.
    const center = name === "whole" ? wholeFit.center : centerOf(subject.frames[name]);
    const distance = name === "whole" ? turningDistance(wholeFit, aspect) : fitDistance(subject.frames[name], SIDE_VIEW, FOV_DEG, aspect);
    controls.target.set(center[0], center[1], center[2]);
    camera.position.set(center[0], center[1], center[2] - distance);
    turntable.position.set(center[0], 0, center[2]);
    fly.position.set(-center[0], 0, -center[2]);
    angle = turned;
    updateControls();
    fitted = true;
    moved = false;
  }

  /** Makes the page draw `next`. Does only the work the difference needs. */
  function draw(next: Settings): void {
    const before = drawn;
    drawn = next;
    if (next.density !== before.density || next.seed !== before.seed) rebuild();
    if (next.mode !== before.mode) applyModes();
    if (next.sharpness !== before.sharpness) applySize();
    if (next.parts !== before.parts) applyVisibility();
    if (next.progress !== before.progress) applyReveal();
    if (next.view !== before.view) frameView(next.view);
    shared.uShading.value = next.shading ? 1 : 0;
    restartCounting();
  }

  /* ---- Runs: the display's own rate, Find the limit, pixels or vertices ---- */

  interface Pose {
    readonly position: Vector3;
    readonly target: Vector3;
    readonly pivot: Vector3;
    readonly angle: number;
    readonly fitted: boolean;
    readonly moved: boolean;
  }
  const poseNow = (): Pose => ({ position: camera.position.clone(), target: controls.target.clone(), pivot: turntable.position.clone(), angle, fitted, moved });
  function restorePose(pose: Pose): void {
    camera.position.copy(pose.position);
    controls.target.copy(pose.target);
    turntable.position.copy(pose.pivot);
    fly.position.copy(pose.pivot).negate();
    angle = pose.angle;
    updateControls();
    fitted = pose.fitted;
    moved = pose.moved;
  }

  const resetWin = (full_ms: number): void => resetWindow(win, full_ms);

  /**
   * The display's own rate: the best of several short stretches with only the
   * hook drawn. The Measure the display button (`byButton`) replaces the stored
   * rate. A measurement the page makes by itself replaces it when it is higher
   * or clearly lower (`afterOwnMeasurement`), so a cap that falls during a
   * visit is not left standing as the old rate.
   */
  const displayStep = (byButton: boolean, onDone: (measured: Baseline | null) => void, prepare: () => void = () => {}): Step => ({
    label: "the display's own rate, with only the hook drawn",
    hookOnly: true,
    display: true,
    full_ms: DISPLAY_STRETCH_MS,
    prepare,
    done: () => {
      const measured = bestStretch(stretches);
      baseline = byButton ? (measured ?? baseline) : afterOwnMeasurement(baseline, measured);
      touchPending = false;
      onDone(measured);
      return "next";
    },
  });

  /** The share of late frames in the step just measured, or null when the clock cannot time one frame. */
  const stepLateShare = (): number | null => (clockFine ? lateShare(win.gaps, win.late) : null);

  function startRun(kind: Run["kind"], steps: readonly Step[], end: (stopped: boolean) => void): void {
    run = { kind, steps, index: 0, phase: "prepare", since_ms: 0, cuts: 0, end };
    controls.enabled = kind === "display";
    publish();
  }

  function endRun(stopped: boolean): void {
    const ended = run;
    if (!ended) return;
    run = null;
    hookOnly = false;
    ended.end(stopped);
    applyVisibility();
    controls.enabled = true;
    restartCounting();
    if (ended.kind === "limit" || ended.kind === "ratio") {
      // A stretch of the long run measured from here on is of a phone the load test has warmed.
      afterLoad = true;
      restartLongRun();
    }
    publish();
  }

  /**
   * Moves a run on. Called after every frame while one is under way. `filled`
   * says the window being measured is complete, and `cut` that this frame took
   * too long to belong in it: an interruption.
   */
  function stepRun(now_ms: number, filled: boolean, cut: boolean): void {
    const r = run;
    if (!r) return;
    const step = r.steps[r.index];
    if (!step) {
      endRun(false);
      return;
    }
    const after = (what: After): void => {
      if (what === "again") {
        resetWin(step.full_ms);
        return;
      }
      r.index++;
      if (what === "end" || r.index >= r.steps.length) endRun(false);
      else {
        r.phase = "prepare";
        publish();
      }
    };
    if (r.phase === "prepare") {
      hookOnly = step.hookOnly;
      step.prepare();
      applyVisibility();
      restartCounting();
      r.phase = "draw";
      r.cuts = 0;
      stretches = [];
      stretchRestarts = 0;
      publish();
    } else if (r.phase === "draw") {
      // This frame drew the change for the first time. How long that took shows at the next frame.
      r.phase = "drawn";
    } else if (r.phase === "drawn") {
      r.since_ms = now_ms;
      r.phase = "settle";
    } else if (r.phase === "settle") {
      if (now_ms - r.since_ms >= SETTLE_MS) {
        resetWin(step.full_ms);
        r.phase = "measure";
      }
    } else if (cut) {
      if (step.display) {
        // The stretch starts again, without a wait: nothing was rebuilt.
        stretchRestarts++;
        resetWin(step.full_ms);
      } else if (r.cuts < STEP_RESTARTS) {
        r.cuts++;
        r.phase = "drawn";
      } else after(step.done(true));
    } else if (filled) {
      if (!step.display) after(step.done(false));
      else {
        stretches.push({ frames: win.frames, ms: win.ms });
        if (stretches.length < DISPLAY_STRETCHES) resetWin(step.full_ms);
        else after(step.done(false));
      }
    }
  }

  function startDisplay(byButton: boolean): void {
    if (run) return;
    startRun("display", [displayStep(byButton, () => {})], () => {});
  }

  const measureDisplay = (): void => startDisplay(true);

  /** The reference setting with turning off, at a density: what Find the limit and the pixel ratio check draw. */
  const fixedSetting = (density: number, sharpness = referenceSettings(settings, device).sharpness): Settings => ({
    ...referenceSettings({ turn: false, seed: settings.seed }, device),
    density,
    sharpness,
  });

  function findLimit(): void {
    if (run) return;
    const pose = poseNow();
    const rows: LimitRow[] = [];
    /** The display's own rate as this run measured it at its start, raised if one of its rows then read clearly above it. */
    let runDisplay: Baseline | null = null;
    let end: LimitEnd = "top";
    // Triangles grow in step with the density, near enough to know which steps stay under the cap.
    const perDensity = counts.fiberTriangles / counts.density;
    const always = fixed.hook + fixed.thread + fixed.head + fixed.shell;
    const densities = limitSteps((density) => always + perDensity * density);
    if (densities.length < LADDER.length) end = "triangles";
    const first = densities[0] ?? LADDER[0]!;
    limit = null;
    limitRows = [];
    type Measured = Pick<LimitRow, "rate" | "lateShare" | "frames" | "ms">;
    const steps: Step[] = [
      displayStep(
        false,
        (measured) => {
          runDisplay = measured;
        },
        () => {
          draw(fixedSetting(first));
          frameView("whole");
        },
      ),
      ...densities.map((density): Step => {
        /** The step's first reading, when it read under a mark and is being measured once more. */
        let before: Measured | null = null;
        const put = (row: LimitRow): After => {
          rows.push(row);
          limitRows = rows.slice();
          if (row.interrupted === true) return "next";
          noteReading(row.rate);
          runDisplay = raiseDisplay(runDisplay, row.rate);
          if (limitGoesOn(row)) return "next";
          end = "floor";
          return "end";
        };
        return {
          label: `${fmtDensity(density)} density`,
          hookOnly: false,
          display: false,
          full_ms: STEP_MS,
          prepare: () => {
            before = null;
            draw(fixedSetting(density));
          },
          done: (interrupted) => {
            const shown = { density, fibers: fibersShown(), triangles: drawnTriangles };
            if (interrupted) return put(before !== null ? { ...shown, ...before } : { ...shown, rate: 0, lateShare: null, frames: 0, ms: 0, interrupted: true });
            const now: Measured = { rate: (win.frames * 1000) / win.ms, lateShare: stepLateShare(), frames: win.frames, ms: win.ms };
            if (before === null) {
              if (measuredAgain(now.rate, runDisplay === null ? null : runDisplay.rate)) {
                before = now;
                return "again";
              }
              return put({ ...shown, ...now });
            }
            // Measured twice: the better reading is kept, and the row says what the other was.
            const better = before.rate > now.rate ? before : now;
            return put({ ...shown, ...better, other: Math.min(before.rate, now.rate) });
          },
        };
      }),
    ];
    startRun("limit", steps, (stopped) => {
      limit = { when: init.when(), baseline: runDisplay, rows: rows.slice(), end: stopped ? "stopped" : end, settings: describeSettings(fixedSetting(1), device, samples).replace("density 100%; ", "") };
      limitRows = [];
      draw(settings);
      restorePose(pose);
    });
  }

  function checkRatio(): void {
    if (run) return;
    const pose = poseNow();
    let runDisplay: Baseline | null = null;
    let at1: number | null = null;
    let at2: number | null = null;
    let interrupted = false;
    const reading = (sharpness: "1" | "2", take: (rate: number) => void): Step => ({
      label: `${fmtDensity(RATIO_DENSITY)} density at pixel ratio ${sharpness}`,
      hookOnly: false,
      display: false,
      full_ms: STEP_MS,
      prepare: () => draw(fixedSetting(RATIO_DENSITY, sharpness)),
      done: (cut) => {
        if (cut) {
          interrupted = true;
          return "end";
        }
        const rate = (win.frames * 1000) / win.ms;
        take(rate);
        noteReading(rate);
        runDisplay = raiseDisplay(runDisplay, rate);
        return "next";
      },
    });
    const steps: Step[] = [
      displayStep(
        false,
        (measured) => {
          runDisplay = measured;
        },
        () => {
          draw(fixedSetting(RATIO_DENSITY, "1"));
          frameView("whole");
        },
      ),
      reading("1", (rate) => {
        at1 = rate;
      }),
      reading("2", (rate) => {
        at2 = rate;
      }),
    ];
    ratio = null;
    startRun("ratio", steps, () => {
      ratio = interrupted ? { when: init.when(), baseline: runDisplay, at1, at2, interrupted } : { when: init.when(), baseline: runDisplay, at1, at2 };
      draw(settings);
      restorePose(pose);
    });
  }

  /**
   * Record this reading. It measures for itself: a run stops any turning, the
   * chosen fixed view is put at its fixed angle, the display's own rate is
   * measured with only the hook drawn, then half a second is dropped and three
   * seconds are measured. The display is measured first so that a reading taken
   * after the display's cap fell is stored beside the rate the display has now,
   * and not the one it had on load. The counts stored are those of that still
   * picture. Turning comes back as it was when the run ends.
   */
  function record(): boolean {
    const view = settings.view;
    // The close view of the tail exists for pictures only: no button leads there, and it has no reading of its own.
    if (run || lost || view === "tail") return false;
    recordNote = null;
    const step: Step = {
      label: "this reading, with the fly still, for three seconds",
      hookOnly: false,
      display: false,
      full_ms: RECORD_MS,
      prepare: () => frameView(view),
      done: (interrupted) => {
        if (interrupted) {
          recordNote = `No reading was stored: a frame longer than a second cut the measurement ${STEP_RESTARTS + 1} times. Press Record this reading again.`;
          return "end";
        }
        const rate = (win.frames * 1000) / win.ms;
        noteReading(rate);
        const readout = readoutNow(performance.now());
        const reading: Reading = {
          view,
          when: init.when(),
          rate,
          frames: win.frames,
          ms: win.ms,
          lateShare: stepLateShare(),
          slowest_ms: clockFine && win.gaps > 0 ? win.slowest_ms : null,
          display: baselineValue(baseline, false),
          fibers: readout.fibers,
          fibersOutside: readout.fibersOutside,
          triangles: readout.triangles,
          drawCalls: readout.drawCalls,
          settings: describeSettings(settings, device, samples, true),
          reference: referenceState(settings, device) !== "other",
        };
        readings = view === "whole" ? { ...readings, whole: reading } : { ...readings, close: reading };
        return "end";
      },
    };
    startRun("record", [displayStep(false, () => {}, () => frameView(view)), step], (stopped) => {
      if (stopped) recordNote = "Cancelled: no reading was stored.";
    });
    return true;
  }

  /* ---- The frame loop ---- */

  function frame(): void {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const last = last_ms;
    last_ms = now;
    const gap = last === null ? 0 : now - last;
    // Every frame goes through the app's counter. Afterwards the mark holds what this frame adds to any tally.
    markFrame(mark, now, last);
    // The late-frame record takes no frame until the rate counter has started, so the page's own hitch after a change is in neither.
    if (frameIsTimed(mark, gap)) {
      ringAt[ringNext] = now;
      ringGap[ringNext] = gap;
      ringNext = (ringNext + 1) % RING;
      if (ringFilled < RING) ringFilled++;
    }
    let filled = false;
    let cut = false;
    let logged: number | null = null;
    let changed = false;
    if (run !== null) {
      if (run.phase === "measure") {
        // A hitch is not the display's rate, and a frame longer than a second is an interruption: neither goes into a window.
        const what = windowFrame(win, mark, gap, cutOver_ms(run.steps[run.index]?.display === true, stretchRestarts));
        cut = what === "cut";
        filled = what === "full";
      }
    } else if (gap > INTERRUPT_MS) {
      // The stretch of the long run starts again: the page was held up, as when it is hidden without saying so.
      block.frames = 0;
      block.ms = 0;
      longCut++;
      changed = true;
    } else {
      logged = tallyFrame(block, mark, LONG_BLOCK_MS);
    }
    const reading = tallyFrame(live, mark, LIVE_MS);

    if (drawn.turn && run === null) angle += turnRate * (gap < 100 ? gap : 100);
    turntable.rotation.y = angle;
    headlight.position.copy(camera.position);
    headlight.target.position.copy(controls.target);
    camera.updateMatrixWorld();
    shared.uKeyView.value.copy(keyDirection).transformDirection(camera.matrixWorldInverse);
    renderer.render(scene, camera);
    drawnTriangles = renderer.info.render.triangles;
    drawnCalls = renderer.info.render.calls;
    frames++;

    // From here on, things that happen at most about once a second.
    if (reading !== null) {
      liveRate = reading;
      // While only the hook is drawn the display is being measured: that measurement speaks for itself.
      if (!hookOnly && noteReading(reading)) changed = true;
    }
    // A change made before this frame was drawn: its counts are now the renderer's own. One made below waits for the next frame.
    const refresh = stale;
    stale = false;
    if (run !== null) stepRun(now, filled, cut);
    else if (touchPending && now - quiet_ms >= TOUCH_WAIT_MS) {
      // The first touch has ended. Some phones hold the display back until the page is touched, so it is measured again.
      touchPending = false;
      startDisplay(false);
    }
    if (logged !== null) {
      noteReading(logged);
      longRun = [...longRun, afterLoad ? { at_ms: now - longStart_ms, rate: logged, afterLoad } : { at_ms: now - longStart_ms, rate: logged }];
      publish();
    } else if (changed) publish();
    else if (reading !== null || frames === 3 || refresh) tick();
  }

  /* ---- Events ---- */

  const onControlsChange = (): void => {
    if (selfUpdate) return;
    fitted = false;
    if (!moved) {
      moved = true;
      publish();
    }
  };
  controls.addEventListener("change", onControlsChange);

  const observer = new ResizeObserver(() => {
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    if (!(w > 0 && h > 0) || (w === width && h === height)) return;
    width = w;
    height = h;
    applySize();
    // A view nobody has moved since it was framed is framed again for the new shape, as in the app.
    if (fitted) frameView(drawn.view, angle);
    else {
      applyLimits();
      updateControls();
    }
    restartCounting();
  });

  const onVisibility = (): void => {
    // Time spent hidden is in no count, and a step that was being measured starts its wait again. A stretch of the display starts again too.
    restartCounting();
    if (run !== null && run.phase !== "prepare") {
      run.phase = "draw";
      resetWin(win.full_ms);
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  // The first touch anywhere on the page. The display is measured again once the touch has been over for a moment.
  const onTouch = (event: PointerEvent): void => {
    if (event.type === "pointermove" && event.buttons === 0) return;
    if (!touched) {
      touched = true;
      touchPending = test.measureOnLoad;
    }
    if (touchPending) quiet_ms = performance.now();
  };
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const) document.addEventListener(type, onTouch, true);

  const onLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    if (run) endRun(true);
    else publish();
  };
  const onRestored = (): void => {
    lost = false;
    restartCounting();
    publish();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  /* ---- Start ---- */

  width = Math.max(1, holder.clientWidth);
  height = Math.max(1, holder.clientHeight);
  applySize();
  applyModes();
  applyVisibility();
  applyReveal();
  shared.uShading.value = drawn.shading ? 1 : 0;
  frameView(drawn.view, angle);
  observer.observe(holder);
  publish();
  if (test.measureOnLoad) startDisplay(false);
  raf = requestAnimationFrame(frame);

  const set = (change: Partial<Settings>): void => {
    if (run) return;
    const next: Settings = lawful({ ...settings, ...change });
    settings = next;
    draw(next);
    restartLongRun();
    publish();
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => current,
    onTick: (listener) => {
      tickers.add(listener);
      return () => tickers.delete(listener);
    },
    readout: () => readoutNow(performance.now()),
    frames: () => frames,
    set,
    view: (name) => {
      if (run) return;
      // Choosing a close view switches turning off: see turnAllowed.
      settings = lawful({ ...settings, view: name });
      const before = drawn;
      drawn = settings;
      if (before.view !== name || !fitted || angle !== 0) frameView(name);
      restartCounting();
      restartLongRun();
      publish();
    },
    reference: () => {
      if (run) return;
      settings = referenceSettings(settings, device);
      draw(settings);
      frameView("whole");
      restartLongRun();
      publish();
    },
    measureDisplay,
    findLimit,
    checkRatio,
    stop: () => endRun(true),
    record,
    sets: () => sets,
    info: () => ({
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      canvasAlpha: gl.getContextAttributes()?.alpha === true,
      shading: shared.uShading.value,
      parts: Object.fromEntries(
        PARTS.map((part) => {
          const { mesh } = strands[part];
          const material = mesh.material;
          return [part, { visible: mesh.visible, transparent: material.transparent, alphaToCoverage: material.alphaToCoverage, depthWrite: material.depthWrite, minPx: material.uniforms.uMinPx?.value as number, order: mesh.renderOrder, p: material.uniforms.p?.value as number }];
        }),
      ) as ReturnType<Stage["info"]>["parts"],
    }),
    pose: () => ({
      distance: controls.getDistance(),
      azimuth: controls.getAzimuthalAngle(),
      polar: controls.getPolarAngle(),
      turned: angle,
      target: [controls.target.x, controls.target.y, controls.target.z],
    }),
    dispose: () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const) document.removeEventListener(type, onTouch, true);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      controls.removeEventListener("change", onControlsChange);
      controls.dispose();
      canvas.removeEventListener("pointerdown", onCanvasDown);
      document.removeEventListener("pointermove", onAnyMove);
      document.removeEventListener("pointerup", onAnyUp);
      document.removeEventListener("pointercancel", onAnyUp);
      for (const part of PARTS) strands[part].dispose();
      for (const thread of threads) thread.dispose();
      hookGeometry.dispose();
      hookMaterial.dispose();
      shellMesh.geometry.dispose();
      shellMaterial.dispose();
      renderer.dispose();
    },
  };
}
