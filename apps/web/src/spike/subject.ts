/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The test subject: the library's nymph hook and its thread base, built as
 * the app builds them, and the parameters of the three fiber sets on top.
 *
 * The hook and the thread base are those of the library's Pheasant Tail
 * Nymph: its armature (nymph_2xl_2xh, size 14) and the one step of it the
 * geometry package builds today, the thread base. They are read from
 * content/ and go through buildArmature and stackSteps exactly as in
 * src/scene/sceneArmature.ts. The fibers are not a pattern: nothing is added
 * to content/, and their parameters are the library's material fields where
 * it has them and the spike's own numbers (NUMBERS in fibers.ts) where not.
 *
 * The thread head in front of the collar is the same thread, laid by the
 * geometry package's threadWrap on the surface the thread base left: touching
 * turns, in a few passes. Only where it sits is the spike's own.
 *
 * No three.js, React or DOM, so tests can build the subject plainly.
 */
import { armatureMesh, buildArmature, sinCos, stackSteps, threadWrap, type ArmatureGeometry, type Mesh, type RadiusProfile, type WrapGeometry } from "@hnyta/geometry";
import type { Armature, Material } from "@hnyta/schema";
import type { Content } from "../content";
import { boundsOf, type Box } from "../scene/framing";
import { bodyShell, dubbingFuzz, hackleCollar, marabouTail, NUMBERS, rampColor, type BodyParams, type BodySet, type CollarParams, type CollarSet, type ShellMesh, type Surface, type TailParams, type TailSet } from "./fibers";

/** What the subject is made from, all of it in content/. */
export const SUBJECT = {
  pattern: "pheasant-tail-nymph-bh.json",
  armature: "nymph_2xl_2xh",
  size: "14",
  hackle: "hackle_cock_ginger",
  dubbing: "dubbing_wool_red",
  thread: "thread_8_0_black",
} as const;

export type PartName = "tail" | "body" | "collar";
/** The order the parts go on, which is the order the progress slider reveals them in. */
export const PARTS: readonly PartName[] = ["tail", "body", "collar"];

export interface SubjectThread {
  /** "base" is the pattern's own thread, which is on before any fiber. "head" goes on last, in front of the collar. */
  readonly part: "base" | "head";
  readonly wrap: WrapGeometry;
  readonly color: string;
  readonly totalTurns: number;
}

export interface Subject {
  /** The library's entry for the hook, for its look. */
  readonly armature: Armature;
  readonly geometry: ArmatureGeometry;
  readonly mesh: Mesh;
  /** The pattern's built thread wraps, in step order, and then the thread head. */
  readonly threads: readonly SubjectThread[];
  /** The surface the fibers are built on: what the thread base left. */
  readonly on: Surface;
  /** The pattern's own seed, which the page starts with. */
  readonly seed: number;
  /** The body's shell. Nothing in it is random or follows the density. */
  readonly shell: ShellMesh;
  /** A colour from the dubbing's own ramp, for the shell. */
  readonly shellColor: string;
  /** The parameters of the three sets at a density, 1 being 100%. */
  readonly params: (density: number) => { readonly tail: TailParams; readonly body: BodyParams; readonly collar: CollarParams };
  /**
   * What the fixed views frame, in mm. They do not follow the density or the
   * seed, so a view is the same every time. The whole box is a generous one,
   * for the camera's limits; the whole-fly view itself is fitted to the fly as
   * measured (fitWhole below).
   */
  readonly frames: { readonly whole: Box; readonly close: Box; readonly tail: Box };
}

function materialOfKind<K extends Material["kind"]>(content: Content, id: string, kind: K): Extract<Material, { kind: K }> {
  const material = content.materials[id];
  if (!material || material.kind !== kind) throw new Error(`the library has no ${kind} called ${id}`);
  return material as Extract<Material, { kind: K }>;
}

export function buildSubject(content: Content): Subject {
  const entry = content.patterns.find((pattern) => pattern.file === SUBJECT.pattern);
  if (!entry || !entry.ok) throw new Error(`the library's pattern ${SUBJECT.pattern} did not load`);
  const { model, size } = entry.pattern.armature;
  if (model !== SUBJECT.armature || size !== SUBJECT.size) throw new Error(`expected ${SUBJECT.pattern} on ${SUBJECT.armature} size ${SUBJECT.size}, found ${model} size ${size}`);

  // As the app does (src/scene/sceneArmature.ts): the armature, then the pattern's steps one on another.
  const geometry = buildArmature(entry.armature, size);
  const stacked = stackSteps(entry.pattern, geometry, content.materials);
  const threads = stacked.steps.flatMap((outcome): SubjectThread[] => {
    if (outcome.status !== "built") return [];
    const material = content.materials[outcome.wrap.material];
    if (material?.kind !== "thread") return [];
    return [{ part: "base", wrap: outcome.wrap.geometry, color: material.color, totalTurns: outcome.wrap.totalTurns }];
  });
  if (threads.length === 0) throw new Error("the pattern's thread base was not built");
  const under: RadiusProfile = stacked.surface;
  const on: Surface = { tyingLength_mm: geometry.tyingZone.length_mm, under };
  const mesh = armatureMesh(geometry);

  const hackle = materialOfKind(content, SUBJECT.hackle, "hackle");
  const dubbing = materialOfKind(content, SUBJECT.dubbing, "dubbing");
  const thread = materialOfKind(content, SUBJECT.thread, "thread");
  // The schema lets a dubbing leave fuzz out. The library's has it, and the spike does not invent one.
  const fuzz = dubbing.fuzz;
  if (fuzz === undefined) throw new Error(`the library's ${SUBJECT.dubbing} has no fuzz`);
  const N = NUMBERS;

  // The thread head: the library's thread in touching turns, from the collar's front edge towards the eye, laid by the
  // geometry package on what the thread base left. The stem's touching turns are each two stem radii long, and its
  // strip reaches one radius past the middle of the last.
  const headFrom = N.collarStation.value - ((N.collarTurns.value * 2 + 1) * hackle.stemRadius_mm) / on.tyingLength_mm;
  const head = threadWrap(
    { material: SUBJECT.thread, from: headFrom, to: headFrom - N.headLength_mm.value / on.tyingLength_mm, layers: N.headLayers.value },
    geometry,
    stacked.surface,
    entry.pattern.seed,
    content.materials,
  );
  threads.push({ part: "head", wrap: head.geometry, color: thread.color, totalTurns: head.totalTurns });
  const params = (density: number) => {
    const collar: CollarParams = {
      on,
      density,
      stemRadius_mm: hackle.stemRadius_mm,
      barbLength_mm: hackle.barbLength_mm,
      barbsPerMm: hackle.barbsPerMm,
      colorRamp: hackle.colorRamp,
      station: N.collarStation.value,
      turns: N.collarTurns.value,
      sweep_deg: N.collarSweep_deg.value,
      barbRadius_mm: N.barbRadius_mm.value,
      sides: N.barbSides.value,
      spacingJitter: N.barbSpacingJitter.value,
      sideSplay_deg: N.barbSideSplay_deg.value,
      sweepSpread_deg: N.barbSweepSpread_deg.value,
      aroundSpread_deg: N.barbAroundSpread_deg.value,
      lengthTaper: N.barbLengthTaper.value,
      lengthJitter: N.barbLengthJitter.value,
      bend: N.barbBend.value,
      bendSide: N.barbBendSide.value,
      tipWidth: N.barbTipWidth.value,
      segments: N.barbSegments.value,
      webShare: N.webShare.value,
      webPerMm: N.webPerMm.value,
      webLength_mm: N.webLength_mm.value,
      webRadius_mm: N.webRadius_mm.value,
      webAngle_deg: N.webAngle_deg.value,
      webTurn_deg: N.webTurn_deg.value,
      webTipWidth: N.webTipWidth.value,
      webSegments: N.webSegments.value,
      stemSegmentsPerTurn: N.stemSegmentsPerTurn.value,
      stemMinPieces: N.stemMinPieces.value,
      stemDarken: N.stemDarken.value,
      grow: N.collarGrow.value,
      depth_mm: N.collarDepth_mm.value,
    };
    const body: BodyParams = {
      on,
      density,
      fiberRadius_mm: dubbing.fiberRadius_mm,
      fuzz,
      colorRamp: dubbing.colorRamp,
      from: N.bodyFrom.value,
      to: N.bodyTo.value,
      rFrom_mm: N.bodyRearRadius_mm.value,
      rTo_mm: N.bodyFrontRadius_mm.value,
      shoulder_mm: N.bodyShoulder_mm.value,
      perMm2: N.strandsPerMm2.value,
      haloPerFuzz: N.strandHaloPerFuzz.value,
      length_mm: N.strandLength_mm.value,
      haloLength_mm: N.haloLength_mm.value,
      lay_deg: N.strandLay_deg.value,
      crimp_deg: N.strandCrimp_deg.value,
      climb_deg: N.strandClimb_deg.value,
      haloCrimp_deg: N.haloCrimp_deg.value,
      haloStand_deg: N.haloStand_deg.value,
      mat_mm: N.strandMat_mm.value,
      tipWidth: N.strandTipWidth.value,
      segments: N.strandSegments.value,
      haloSegments: N.haloSegments.value,
      grow: N.bodyGrow.value,
      depth_mm: N.bodyDepth_mm.value,
      rings: N.shellRings.value,
      shoulderRings: N.shellShoulderRings.value,
      sides: N.shellSides.value,
      areaSlices: N.strandAreaSlices.value,
    };
    const tail: TailParams = {
      on,
      density,
      station: N.tailStation.value,
      barbs: N.tailBarbs.value,
      lengthRatio: N.tailLength.value,
      lengthSpread: N.tailLengthSpread.value,
      splay_deg: N.tailSplay_deg.value,
      clumps: N.tailClumps.value,
      clumpSpread_deg: N.tailClumpSpread_deg.value,
      rise: N.tailRise.value,
      tieIn_mm: N.tailTieIn_mm.value,
      tieInAlong_mm: N.tailTieInAlong_mm.value,
      tieInLift_mm: N.tailTieInLift_mm.value,
      curl: N.tailCurl.value,
      curlOwn: N.tailCurlOwn.value,
      wobble: N.tailWobble.value,
      barbRadius_mm: N.tailBarbRadius_mm.value,
      barbTipWidth: N.tailBarbTipWidth.value,
      barbSegments: N.tailBarbSegments.value,
      barbShare: N.tailBarbShare.value,
      barbulesPerMm: N.barbulesPerMm.value,
      barbuleLength_mm: N.barbuleLength_mm.value,
      barbuleLengthSpread: N.barbuleLengthSpread.value,
      barbuleRadius_mm: N.barbuleRadius_mm.value,
      barbuleTipWidth: N.barbuleTipWidth.value,
      barbuleSegments: N.barbuleSegments.value,
      barbuleTurn_deg: N.barbuleTurn_deg.value,
      barbuleTurnSpread_deg: N.barbuleTurnSpread_deg.value,
      barbuleLift_deg: N.barbuleLift_deg.value,
      barbuleDroop: N.barbuleDroop.value,
      barbuleSway: N.barbuleSway.value,
      shadeSpread: N.tailShadeSpread.value,
      core_mm: N.tailCore_mm.value,
      sideSwitch: N.tailSideSwitch.value,
      colorRamp: N.tailRamp.value.split(" "),
    };
    return { tail, body, collar };
  };

  const at1 = params(1);
  const L = on.tyingLength_mm;
  // The whole fly: the hook, the longest the tail can be, and as far out as the longest barb can reach.
  const hook = boundsOf(mesh.positions);
  const reach = N.bodyFrontRadius_mm.value + hackle.barbLength_mm[1];
  // Past the longest barb's tip, the longest barbule that grows there, at its strongest curve towards the tip.
  const pastTip = N.barbuleLength_mm.value[0] * N.barbuleLengthSpread.value[1] * (1 + N.barbuleDroop.value[1]);
  const tailEnd = L * (N.tailStation.value + N.tailLength.value * N.tailLengthSpread.value[1]) + pastTip;
  const whole: Box = {
    min: [hook.min[0], Math.min(hook.min[1], -reach), -reach],
    max: [Math.max(hook.max[0], tailEnd), Math.max(hook.max[1], reach), reach],
  };
  // Close: the collar and the front half of the body, a few millimetres across.
  const close: Box = {
    min: [L * N.closeAlong.value[0], -N.closeHalfHeight_mm.value, -N.closeHalfDepth_mm.value],
    max: [L * N.closeAlong.value[1], N.closeHalfHeight_mm.value, N.closeHalfDepth_mm.value],
  };
  // Close on the tail, for the pictures only: no button leads here.
  const tailBox: Box = {
    min: [L * N.tailAlong.value[0], N.tailViewHeight_mm.value[0], -N.tailViewHalfDepth_mm.value],
    max: [L * N.tailAlong.value[1], N.tailViewHeight_mm.value[1], N.tailViewHalfDepth_mm.value],
  };

  return {
    armature: entry.armature,
    geometry,
    mesh,
    threads,
    on,
    seed: entry.pattern.seed,
    shell: bodyShell(at1.body),
    shellColor: rampColor(dubbing.colorRamp, N.shellRampAt.value, N.shellShade.value),
    params,
    frames: { whole, close, tail: tailBox },
  };
}

export interface FiberSets {
  readonly tail: TailSet;
  readonly body: BodySet;
  readonly collar: CollarSet;
}

/** The three sets at a density and a seed. Pure: the same two numbers give the same bytes. */
export function buildSets(subject: Subject, density: number, seed: number): FiberSets {
  const q = subject.params(density);
  return { tail: marabouTail(q.tail, seed), body: dubbingFuzz(q.body, seed), collar: hackleCollar(q.collar, seed) };
}

/** Triangles of the parts that are not fibers: the hook, the thread base, the thread head and the body's shell. */
export function fixedTriangles(subject: Subject): { readonly hook: number; readonly thread: number; readonly head: number; readonly shell: number } {
  const of = (part: SubjectThread["part"]): number => subject.threads.reduce((sum, thread) => sum + (thread.part === part ? thread.wrap.indices.length / 3 : 0), 0);
  return {
    hook: subject.mesh.indices.length / 3,
    thread: of("base"),
    head: of("head"),
    shell: subject.shell.triangleCount,
  };
}

/* ------------------------------------------------------------------ */
/* Fitting the whole-fly view to the fly as measured                    */
/* ------------------------------------------------------------------ */

const TAU = 6.283185307179586;

/**
 * What the whole-fly view has to hold while the fly turns about an upright
 * axis through `center`: measured from the points that are drawn, not from a
 * box of the largest values the parameters allow.
 */
export interface TurningFit {
  /** The middle of the fly's measured extents, in mm. The view looks here and the fly turns about the upright line through it. */
  readonly center: readonly [number, number, number];
  /** The measured extents themselves. */
  readonly box: Box;
  /** The farthest any point is from that upright line. */
  readonly radius_mm: number;
  /** The tangent of half the upright field of view, divided by the margin. */
  readonly tanHalf: number;
  /** The distance the upright field of view asks for: the largest of a point's height over `tanHalf` plus its distance from the line. */
  readonly upright_mm: number;
}

/**
 * Measures the points in `lists` (x, y, z triples, in mm) for a view that
 * holds them at every turn angle. `fovDeg` is the camera's upright field of
 * view and `margin` how much room to leave: with 1.06 the points reach
 * 1 / 1.06 of the way from the middle of the picture to its edge.
 */
export function turningFit(lists: readonly ArrayLike<number>[], fovDeg: number, margin: number): TurningFit {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const list of lists) {
    for (let i = 0; i + 2 < list.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = list[i + k]!;
        if (v < min[k]!) min[k] = v;
        if (v > max[k]!) max[k] = v;
      }
    }
  }
  if (!(min[0] <= max[0])) throw new Error("there is nothing to fit the whole-fly view to");
  const center: [number, number, number] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const [s, c] = sinCos((fovDeg * TAU) / 720);
  const tanHalf = s / c / margin;
  let radius2 = 0;
  let upright_mm = 0;
  for (const list of lists) {
    for (let i = 0; i + 2 < list.length; i += 3) {
      const dx = list[i]! - center[0];
      const dz = list[i + 2]! - center[2];
      const r2 = dx * dx + dz * dz;
      if (r2 > radius2) radius2 = r2;
      const needs = Math.abs(list[i + 1]! - center[1]) / tanHalf + Math.sqrt(r2);
      if (needs > upright_mm) upright_mm = needs;
    }
  }
  return { center, box: { min, max }, radius_mm: Math.sqrt(radius2), tanHalf, upright_mm };
}

/**
 * How far from the fit's centre a camera stands, looking level at it, to hold
 * every measured point at every turn angle in a picture `aspect` times as
 * wide as it is high.
 *
 * A point r from the turning axis, turned by a, is r sin a to the side and
 * d - r cos a away. It stays inside the sideways field of view, whose
 * tangent is T, when r (|sin a| + T cos a) <= T d for every a, and the left
 * side is at most r sqrt(1 + T T). Upright, the point is nearest, and so
 * largest, when it is r nearer than the centre.
 */
export function turningDistance(fit: TurningFit, aspect: number): number {
  const sideways = fit.tanHalf * aspect;
  return Math.max((fit.radius_mm * Math.sqrt(1 + sideways * sideways)) / sideways, fit.upright_mm);
}

/**
 * The fit of every point the whole fly is drawn from: the hook, the thread,
 * the body's shell and the three fiber sets. It leaves `wholeMargin` of the
 * picture clear on each side.
 */
export function fitWhole(subject: Subject, sets: FiberSets, fovDeg: number): TurningFit {
  return turningFit(
    [subject.mesh.positions, ...subject.threads.map((thread) => thread.wrap.positions), subject.shell.positions, sets.tail.positions, sets.body.positions, sets.collar.positions],
    fovDeg,
    1 / (1 - 2 * NUMBERS.wholeMargin.value),
  );
}
