/**
 * The tail_tie_in operation: a bunch of fibers laid on top of the armature,
 * pinned there with a few turns of thread, and left standing out to the rear
 * as a tail.
 *
 * WHAT IT MAKES
 * The fibers, as a FiberBundle (fibers.ts), and the turns that pin them, as a
 * thread_wrap makes them (wrap.ts). A fiber starts at its butt, in front, and
 * ends at its tip. It is straight under the thread, in BUTT_PIECES pieces, and
 * curved behind it, in FREE_PIECES, shorter near the thread where it bends.
 * The Pheasant Tail Nymph's tail, as the step runner builds it, is 6 fibers of
 * 24 points each.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - T1. The station is the rearmost place the fibers are held. They leave the
 *   armature there and go to the rear. The turns that pin them, and the butts
 *   under those turns, lie in front of it.
 * - T2. The bind. It is BIND_TURNS turns of the last thread laid before the
 *   step, BIND_PITCH of its widths apart, so that each of them shows. That and
 *   the width the last one has itself is its length (wrap.ts), and it ends at
 *   the station: 0.87 mm on the nymph. The butts are as long as the bind and
 *   lie on the top of the armature, side by side in one layer, touching, on
 *   the highest of the surface under the bind.
 *   The turns are pulled tight. They lie on the butts where the butts are, run
 *   straight from the outermost of them down to the armature on either side,
 *   and lie on the armature below. On the nymph the thread under the bind is
 *   at 0.27 mm, the butts reach 0.35 mm, and the turns 0.38 mm over the butts
 *   and 0.30 mm under the hook.
 * - T3. The length. It is measured along the fibers from the station to their
 *   tips. The longest fiber is as long as the step asks, as a tier measures a
 *   tail by its tips, and the others up to LENGTH_VARIES shorter. A ratio is
 *   of the tying zone.
 * - T4. The splay. `splay_deg` is the most any fiber leans away from the
 *   tail's own axis, which is the armature's direction at the station and not
 *   the bend's. Without it the tail has DEFAULT_SPLAY_DEG. The directions
 *   fill that cone evenly, on a sunflower's spiral, and are then moved a
 *   little by the seed. Their mean is the axis, so no tail hangs to one side.
 *   Side by side on the hook the fibers are sorted by how far they lean to
 *   one side, so they seldom cross. A fiber's own bow can still put its tip
 *   on the other side of its neighbour's.
 * - T5. The shape. A fiber leaves the last turn along the armature. It bends
 *   toward its own direction over the first BEND_OUT_MM, about half way, and
 *   goes on opening more slowly to its tip, with a slight bow of its own. No
 *   part of it lies in the armature, or in what is on it behind the station:
 *   it goes round that, and is as long as it was. Only there may it lean more
 *   than the splay, as the lowest of a tail tied in all the way round do at
 *   the bend. On the nymph nothing is in a fiber's way. Of a barbule, which is
 *   shorter than most wire is thick, only its points are kept clear.
 * - T6. What it leaves. `over` is round under the bind: the highest of the
 *   turns, all the way round. So under the hook, where they lie lower, it is
 *   up to a fiber's diameter over them, and what is wound on the bind stands
 *   that far off them there. The surface is read between samples, so the
 *   sample after the station is raised too where the station falls between
 *   two. Behind that nothing changes: later steps are wound under the tail,
 *   and not over it.
 * - T7. The held pose. `held_mm` is how far the tail is from its place before
 *   it is laid on: straight up, HELD_UP of its length. Move all the fibers by
 *   it, as one piece, to see them held over the hook. They then come straight
 *   down on it. A tail whose butts all lie on the upper half of the armature,
 *   as the nymph's do, passes through nothing on the way. The lowest of one
 *   that goes further round come up through the armature.
 *
 * ITS BARBULES lie close along the fibers and open a little toward the tips,
 * from 3 to 6 degrees at the thread and from 5 to 8 at the tip. They bend less
 * than those of a wound fiber (LOOSE), so each fiber has a soft edge to both
 * sides, and no thorns. There are none under the turns.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library, or is not a fiber_bundle. Hair
 *   has no fibers of its own here yet.
 * - No thread was laid before the step, or the material given for it is
 *   missing or is no thread. threadWrap says the rest of what is wrong with a
 *   thread.
 * - `station` is not a station, or has no room in front of it for the bind.
 * - `count` is not a whole number from 1 up to MAX_TAIL_FIBERS, or so many
 *   butts do not fit side by side round the armature.
 * - The length is not a positive number, or a fiber with its butt would be
 *   longer than the longest the material comes in.
 * - `splay_deg` is not from 0 to 90.
 * - `under` is not a profile the armature could have, or is not round
 *   somewhere under the bind.
 * The step runner refuses one more: a bind that would lie under a bead
 * (seating.ts, heldClear).
 */
import type { Material, MaterialLibrary, Step } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { BARBULE_RADIUS_MM, barbulesOn, FIBER_TIP, fiberBundleNamed, ownShade, roomFor, shadeAt, type FiberBundle } from "./fibers";
import { samplePath } from "./path";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, highestBetween, isRoundAt, materialNamed, positive, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile, WrapGeometry } from "./types";
import { addScaled, combine, cross, normalize, orthonormalize, sub, type Vec3 } from "./vec3";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** The parameters of a tail_tie_in step, as the schema defines them. */
export type TailTieInParams = Extract<Step, { op: "tail_tie_in" }>["params"];

/** What a tail_tie_in makes. */
export interface TailResult {
  /** The fibers in their place, and their barbules. Every `u` is 0: they are laid on in one piece. */
  readonly fibers: FiberBundle;
  /** The id of the fibers' material, in the materials library. */
  readonly material: string;
  /** The turns of thread that pin them. */
  readonly wrap: ThreadWrapResult;
  /** The stations of the bind's two ends, front first. The rear one is the step's station. */
  readonly span: { readonly from: number; readonly to: number };
  /** How far from their place the fibers are held before they are laid on, in the armature's coordinates (T7). */
  readonly held_mm: Vec3;
  /** The length of the tail, from the station to the tip of its longest fiber, in millimetres. */
  readonly length_mm: number;
  /** The surface after this step, for the next step to stack on. */
  readonly over: RadiusProfile;
}

/** How many turns of thread pin a tail, and how far apart they are, in widths of the thread (T2). */
export const BIND_TURNS = 5;
export const BIND_PITCH = 1.25;

/** The splay of a tail whose step gives none, in degrees (T4). */
export const DEFAULT_SPLAY_DEG = 6;

/** The most fibers one tail may have. */
export const MAX_TAIL_FIBERS = 64;

/** The shortest fiber of a tail is at most this much shorter than the longest, as a share of the tail's length (T3). */
export const LENGTH_VARIES = 0.2;

/** How far behind the station a fiber has made its first bend, in millimetres (T5). */
const BEND_OUT_MM = 1.2;

/** How much of its lean a fiber has once it has bent out. The rest comes on the way to the tip (T5). */
const BENT_OUT = 0.45;

/** A fiber's bow: how far its direction swings from one side of its own to the other on the way to the tip, as a share of the splay, least and most (T5). */
const BOW: readonly [least: number, most: number] = [0.4, 0.8];

/** How high over its place a tail is held, as a share of its length (T7). */
const HELD_UP = 0.3;

/** How many pieces a fiber is drawn in, under the thread and behind it. */
const BUTT_PIECES = 3;
const FREE_PIECES = 20;

/** The crowding at the root of a tail, as depth, and how far behind the station it is gone, in millimetres. */
const ROOT_DEPTH = 0.8;
const CROWDED_MM = 2.5;

/** How far a barbule opens from its fiber at the thread and at the tip, in degrees: at least. And how much more than that it may. */
const OPENS_DEG: readonly [atThread: number, atTip: number] = [3, 5];
const OPENS_BY_DEG = 3;

/** How freely a barbule bends aside, beside those of a wound fiber (fibers.ts). */
const LOOSE = 0.4;

/** How far behind the station the first barbule stands, in millimetres: clear of the last turn. */
const CLEAR_MM = 0.1;

/** The angle between two neighbours on a sunflower's spiral, as a share of a turn. */
const GOLDEN_TURN = (3 - Math.sqrt(5)) / 2;

/** The streams of random numbers a tail draws from, apart from the fibers' own. */
const SPIRAL = 1_000_000;
const DIRECTIONS = 2_000_000;
const LENGTHS = 3_000_000;
const PLANES = 4_000_000;
const BARBULES = 5_000_000;

const TWO_PI = 2 * Math.PI;

/**
 * Whether a tail_tie_in step waits for a generator that does not exist yet,
 * and is not one that this one refuses: its fibers are hair, or it is tied to
 * a surface that is not round. The kind of its material and the surface where
 * it would be bound decide that, and nothing else does. Where the step has no
 * thread to bind it with, the surface is looked at in the station alone.
 */
export function tailWaits(params: TailTieInParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary, thread: string | undefined): boolean {
  if (materialOf(params.material, materials)?.kind === "hair") return true;
  const { station } = params;
  if (!isStation(station)) return false;
  const pinned = thread === undefined ? undefined : materialOf(thread, materials);
  const long_mm = pinned?.kind === "thread" ? bindLength(pinned.flatWidth_mm) : 0;
  const last = under.radii_mm.length - 1;
  for (let i = sampleAtOrBefore(Math.max(0, station - long_mm / geometry.tyingZone.length_mm), last); i <= sampleAtOrAfter(station, last); i++) {
    if (!isRoundAt(under, i)) return true;
  }
  return false;
}

const materialOf = (id: string, materials: MaterialLibrary): Material | undefined => (Object.prototype.hasOwnProperty.call(materials, id) ? materials[id] : undefined);

const isStation = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

/** How long the bind is, in millimetres: a pass of thread covers one width more than its turns travel (T2). */
const bindLength = (width_mm: number): number => (BIND_TURNS * BIND_PITCH + 1) * width_mm;

/** Whether so many fibers fit side by side round the armature, their middles this far from its axis: next to each other, two middles are a chord of that circle apart. */
const fitsRound = (count: number, middle_mm: number, radius_mm: number): boolean => count < 2 || sinCos(Math.PI / count)[0] * middle_mm >= radius_mm;

/**
 * The stations of the two ends of the bind, front first. Refused without a
 * thread to make it with, and where it has no room in front of the station.
 */
export function tailBind({ station }: TailTieInParams, geometry: ArmatureGeometry, materials: MaterialLibrary, thread: string | undefined): { readonly from: number; readonly to: number } {
  if (!isStation(station)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  if (thread === undefined) throw new Error("a tail is pinned with the thread laid before it, and no thread is laid before this step");
  const pinned = materialNamed(thread, materials);
  if (pinned.kind !== "thread") throw new Error(`a tail is pinned with thread, but ${shown(thread)} is a material of kind ${shown(pinned.kind)}`);
  positive(pinned.flatWidth_mm, `${shown(thread)}'s flatWidth_mm`);
  const zone_mm = geometry.tyingZone.length_mm;
  const long_mm = bindLength(pinned.flatWidth_mm);
  const from = station - long_mm / zone_mm;
  if (from < 0) {
    throw new Error(
      `the ${BIND_TURNS} turns that pin the tail take ${figure(long_mm)} mm in front of station ${figure(station)}, and there are only ${figure(station * zone_mm)} mm; tie it in further back`,
    );
  }
  return { from, to: station };
}

/**
 * Ties a tail in: its fibers, the turns that pin them, and the surface after
 * it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, where the step's fibers are looked up by their id, and
 * the id of the thread the tail is pinned with: the last one laid before the
 * step, or undefined if none was. `under` is the surface before the step.
 */
export function tailTieIn(
  params: TailTieInParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
): TailResult {
  const material = fiberBundleNamed(params.material, materials, "tail_tie_in ties in fiber bundles");
  const span = tailBind(params, geometry, materials, thread);
  const { count } = params;
  if (!(typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= MAX_TAIL_FIBERS)) {
    throw new Error(`count is a whole number of fibers from 1 to ${MAX_TAIL_FIBERS}, got ${shown(count)}`);
  }
  const splay_deg = params.splay_deg ?? DEFAULT_SPLAY_DEG;
  if (!(typeof splay_deg === "number" && splay_deg >= 0 && splay_deg <= 90)) throw new Error(`splay_deg is from 0 to 90, got ${shown(splay_deg)}`);
  const zone_mm = geometry.tyingZone.length_mm;
  const length_mm = "mm" in params.length ? params.length.mm : params.length.ratio * zone_mm;
  positive(length_mm, "the tail's length");
  checkProfile(under, geometry);
  const last = under.radii_mm.length - 1;
  const frontSample = sampleAtOrBefore(span.from, last);
  const rearSample = sampleAtOrAfter(span.to, last);
  checkRound(under, frontSample, rearSample, "the tail", "A tail_tie_in is built on a round surface only: fibers laid on a flat are not built yet");

  // T2: the butts, side by side on the highest of what is under them.
  const radius_mm = material.fiberRadius_mm;
  let rest_mm = highestBetween(under, span.from, span.to);
  for (let i = frontSample; i <= rearSample; i++) rest_mm = Math.max(rest_mm, under.radii_mm[i]!);
  const middle_mm = rest_mm + radius_mm;
  if (!fitsRound(count, middle_mm, radius_mm)) {
    let most = count;
    while (!fitsRound(most, middle_mm, radius_mm)) most--;
    throw new Error(`${count} fibers ${figure(2 * radius_mm)} mm thick do not fit side by side round a surface of ${figure(rest_mm)} mm: at most ${most} do`);
  }
  // Two of them touch at twice the angle whose sine is their radius over their middles'. Twice its tangent is a little more, and
  // exact on every engine. So they lie a hair apart, or evenly spaced where that is more than there is room for.
  const sine = radius_mm / middle_mm;
  const apart = Math.min((2 * sine) / Math.sqrt(1 - sine * sine), TWO_PI / count);

  // T3: how long each one is.
  const longer = Array.from({ length: count }, (_, j) => randomFrom(childSeed(childSeed(seed, LENGTHS), j))());
  const most = Math.max(...longer);
  const lengths = longer.map((each) => length_mm * (1 - LENGTH_VARIES * (most - each)));
  const butt_mm = (span.to - span.from) * zone_mm;
  const longest_mm = length_mm + butt_mm;
  if (!(longest_mm <= material.fiberLength_mm[1])) {
    throw new Error(
      `a tail ${figure(length_mm)} mm long needs a fiber of ${figure(longest_mm)} mm, with ${figure(butt_mm)} mm of it under the thread, and ${shown(params.material)} comes no longer than ${figure(material.fiberLength_mm[1])} mm`,
    );
  }

  const clear = clearOf(geometry, under, span.to);
  const barbs = roomFor(count, BUTT_PIECES + FREE_PIECES + 1);
  directionsOf(count, seed).forEach((toward, j) => {
    const random = randomFrom(childSeed(seed, j));
    const own = ownShade(random);
    const [s, c] = sinCos((j - (count - 1) / 2) * apart);
    const [bowOut, bowUp] = sinCos(TWO_PI * random());
    const bow = BOW[0] + (BOW[1] - BOW[0]) * random();
    const free_mm = lengths[j]!;
    let p = barbs.starts[j]!;
    /** Writes the fiber's next point, so far behind the station: less than 0 in front of it. */
    const put = (at: Vec3, behind_mm: number): void => {
      barbs.positions.set(at, 3 * p);
      const along = Math.min(1, (butt_mm + behind_mm) / (butt_mm + free_mm));
      const share = Math.max(0, behind_mm / free_mm);
      barbs.radii_mm[p] = radius_mm * (1 - (1 - FIBER_TIP) * share * share);
      barbs.along[p] = along;
      barbs.shade[p] = shadeAt(along, own);
      barbs.depth[p] = behind_mm < 0 ? 1 : ROOT_DEPTH * Math.max(0, 1 - behind_mm / CROWDED_MM);
      p++;
    };
    for (let k = 0; k < BUTT_PIECES; k++) {
      const share = k / BUTT_PIECES;
      put([span.from * zone_mm + butt_mm * share, middle_mm * c, middle_mm * s], butt_mm * (share - 1));
    }
    let at: Vec3 = [span.to * zone_mm, middle_mm * c, middle_mm * s];
    let behind_mm = 0;
    put(at, 0);
    for (let k = 1; k <= FREE_PIECES; k++) {
      // Pieces grow toward the tip: the bends are near the thread.
      const share = k / FREE_PIECES;
      const next_mm = free_mm * share * (0.45 + 0.55 * share);
      const piece_mm = next_mm - behind_mm;
      const way = wayAt((behind_mm + next_mm) / 2, free_mm, toward, [bow * bowUp, bow * bowOut], splay_deg * DEG_TO_RAD);
      at = laidClear(at, way, piece_mm, radius_mm, clear);
      behind_mm = next_mm;
      put(at, behind_mm);
    }
  });

  // The two sides of a barb its barbules stand on, as a turn round it, for each fiber.
  const planes = Array.from({ length: count }, (_, j) => randomFrom(childSeed(childSeed(seed, PLANES), j))());
  const barbules = barbulesOn(
    barbs,
    material,
    butt_mm + CLEAR_MM,
    childSeed(seed, BARBULES),
    ({ fiber, tangent, side, along }, random) => {
      const a = orthonormalize(Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], tangent);
      const [s, c] = sinCos(TWO_PI * (planes[fiber]! + (side > 0 ? 0 : 0.5)) + 0.9 * (random() - 0.5));
      const out = combine(a, c, cross(tangent, a), s);
      const [ls, lc] = sinCos((OPENS_DEG[0] + (OPENS_DEG[1] - OPENS_DEG[0]) * along * along + OPENS_BY_DEG * random()) * DEG_TO_RAD);
      return { out, way: combine(tangent, lc, out, ls), loose: LOOSE };
    },
    (at) => clear.point(at, BARBULE_RADIUS_MM, 0),
  );

  // T2, T6: the turns. They are wound over the round surface that holds the butts, which gives the surface they leave, and then drawn tight.
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  for (let i = frontSample; i <= rearSample; i++) {
    laid.radii_mm[i] = rest_mm + 2 * radius_mm;
    laid.cornerRadii_mm[i] = rest_mm + 2 * radius_mm;
  }
  const round = threadWrap({ material: thread!, from: span.from, to: span.to, turns: BIND_TURNS }, geometry, laid, seed, materials);
  const wrap = { ...round, geometry: drawnTight(round.geometry, rest_mm, radius_mm, ((count - 1) / 2) * apart) };

  return {
    fibers: { barbs, barbules },
    material: params.material,
    wrap,
    span,
    held_mm: [0, HELD_UP * length_mm, 0],
    length_mm,
    over: wrap.over,
  };
}

/**
 * The turns that pin the tail, drawn tight (T2): each of their points is
 * brought in toward the axis as far as thread pulled tight round the armature
 * and the butts lies there. `wrap` goes round `rest_mm` and a fiber's
 * diameter over it, and the butts' middles are from `-spread` to `spread`, as
 * angles from the top.
 *
 * Over the butts that is where the thread already is. From the outermost butt
 * on either side it runs straight to where it meets the armature, on the line
 * that touches both, and from there it lies on the armature.
 */
function drawnTight(wrap: WrapGeometry, rest_mm: number, radius_mm: number, spread: number): WrapGeometry {
  const positions = Float32Array.from(wrap.positions);
  const normals = Float32Array.from(wrap.normals);
  const middle_mm = rest_mm + radius_mm;
  const [outerSin, outerCos] = sinCos(spread);
  // The line that touches both circles, the armature's and the outermost butt's, faces this far round from that butt, as a cosine and a sine.
  const faces = (rest_mm - radius_mm) / middle_mm;
  const facesSin = Math.sqrt(1 - faces * faces);
  for (let v = 0; v < wrap.vertexCount; v++) {
    const [y, z] = [positions[3 * v + 1]!, positions[3 * v + 2]!];
    const off = Math.sqrt(y * y + z * z);
    const [c, s] = [y / off, Math.abs(z) / off];
    if (c >= outerCos) continue;
    // How far round from the outermost butt on its side.
    const past = c * outerCos + s * outerSin;
    const thickness_mm = off - (rest_mm + 2 * radius_mm);
    let at_mm = rest_mm + thickness_mm;
    let normal: readonly [number, number] = [c, s];
    if (past > faces) {
      const pastSin = s * outerCos - c * outerSin;
      const reach_mm = at_mm / (past * faces + pastSin * facesSin);
      // Next to the butt the thread still goes round it.
      if (reach_mm >= off) continue;
      at_mm = reach_mm;
      normal = [outerCos * faces - outerSin * facesSin, outerSin * faces + outerCos * facesSin];
    }
    const side = z < 0 ? -1 : 1;
    positions[3 * v + 1] = at_mm * c;
    positions[3 * v + 2] = side * at_mm * s;
    normals[3 * v + 1] = normal[0];
    normals[3 * v + 2] = side * normal[1];
  }
  return { ...wrap, positions, normals };
}

/** A direction away from the tail's axis: how much toward +Y and how much toward +Z, 1 for the whole splay. */
type Lean = readonly [up: number, out: number];

/** Where the fibers lean, spread over the cone (T4), in the order they lie on the hook: from -Z to +Z. */
function directionsOf(count: number, seed: number): Lean[] {
  const spin = randomFrom(childSeed(seed, SPIRAL))();
  const spots = Array.from({ length: count }, (_, j): Lean => {
    const random = randomFrom(childSeed(childSeed(seed, DIRECTIONS), j));
    const [s, c] = sinCos(TWO_PI * (j * GOLDEN_TURN - Math.floor(j * GOLDEN_TURN) + spin) + 0.5 * (random() - 0.5));
    const far = Math.sqrt((j + 0.5 + 0.7 * (random() - 0.5)) / count);
    return [far * c, far * s];
  });
  const mean = spots.reduce<Lean>((sum, spot) => [sum[0] + spot[0] / count, sum[1] + spot[1] / count], [0, 0]);
  const about = spots.map((spot): Lean => [spot[0] - mean[0], spot[1] - mean[1]]);
  const farthest = Math.max(1, ...about.map(([up, out]) => Math.sqrt(up * up + out * out)));
  return about.map(([up, out]): Lean => [up / farthest, out / farthest]).sort((a, b) => a[1] - b[1]);
}

/** The way a fiber goes so far behind the station: along the armature at first, and toward its own lean (T5). Never more than the splay from the axis. */
function wayAt(gone_mm: number, free_mm: number, toward: Lean, bow: Lean, splay_rad: number): Vec3 {
  const out = Math.min(1, gone_mm / BEND_OUT_MM);
  const share = gone_mm / free_mm;
  const bent = out * out * (3 - 2 * out) * (BENT_OUT + (1 - BENT_OUT) * Math.sqrt(share));
  const y = bent * (toward[0] + bow[0] * (2 * share - 1));
  const z = bent * (toward[1] + bow[1] * (2 * share - 1));
  const lean = Math.sqrt(y * y + z * z);
  if (!(lean > 0)) return [1, 0, 0];
  const [s, c] = sinCos(splay_rad * Math.min(1, lean));
  return [c, (s * y) / lean, (s * z) / lean];
}

/** What is behind the tail's place that a fiber may not lie in. */
interface Clear {
  /** Moves a point out of it, and gives a point that is clear back as it is. `radius_mm` is the fiber's, and `reach_mm` how far along the zone it runs straight to either side. */
  readonly point: (at: Vec3, radius_mm: number, reach_mm: number) => Vec3;
  /** Where the straight piece between two points is deepest in it: how far along the piece, 0 to 1, and the way out from there. Nothing for a piece that is clear. */
  readonly piece: (from: Vec3, to: Vec3, radius_mm: number) => { readonly share: number; readonly out: Vec3 } | undefined;
}

/** Closer to clear than this, in millimetres, a fiber is left where it is. */
const TOUCHES_MM = 1e-6;

/** How often a piece may be moved to be clear. Each time leaves less to do, and most need none. */
const MOST_MOVES = 200;

/** The end of a piece of fiber that sets off from `at`, as long as it is asked to be, and with the whole piece clear of the armature. */
function laidClear(at: Vec3, way: Vec3, piece_mm: number, radius_mm: number, clear: Clear): Vec3 {
  /** The end of the piece that sets off toward a point, back at its length. */
  const toward = (point: Vec3): Vec3 => addScaled(at, normalize(sub(point, at)), piece_mm);
  let end = addScaled(at, way, piece_mm);
  for (let moves = 0; moves < MOST_MOVES; moves++) {
    const out = clear.point(end, radius_mm, 1.5 * piece_mm);
    const met = clear.piece(at, out, radius_mm);
    if (out === end && met === undefined) break;
    // The piece turns about where it sets off, so its end goes further than the place that has to come out.
    end = toward(met === undefined ? out : addScaled(out, met.out, 1 / Math.max(met.share, 0.1)));
  }
  return end;
}

/** What is behind a station that a fiber may not lie in: the surface, as far as the tying zone goes, and past it the bare armature. */
function clearOf(geometry: ArmatureGeometry, under: RadiusProfile, station: number): Clear {
  const zone = geometry.tyingZone;
  const last = under.radii_mm.length - 1;
  // The armature past the zone, as straight pieces of wire: x, y, z of one end, x, y, z to the other, and the radius of the thicker end.
  const pieces: number[] = [];
  let rearmost_mm = zone.length_mm;
  geometry.paths.forEach((path, index) => {
    const { count, s_mm, positions: p, radii_mm } = samplePath(path);
    const past_mm = index === zone.path ? zone.start_mm + zone.length_mm - TOUCHES_MM : 0;
    for (let k = 0; k + 1 < count; k++) {
      if (s_mm[k]! < past_mm || !(s_mm[k + 1]! > s_mm[k]!)) continue;
      const [ax, ay, az] = [p[3 * k]!, p[3 * k + 1]!, p[3 * k + 2]!];
      const wire_mm = Math.max(radii_mm[k]!, radii_mm[k + 1]!);
      pieces.push(ax, ay, az, p[3 * k + 3]! - ax, p[3 * k + 4]! - ay, p[3 * k + 5]! - az, wire_mm);
      rearmost_mm = Math.max(rearmost_mm, ax + wire_mm, p[3 * k + 3]! + wire_mm);
    }
  });
  const wires = Float64Array.from(pieces);
  const point = (at: Vec3, radius_mm: number, reach_mm: number): Vec3 => {
    const [x, y, z] = at;
    if (x <= zone.length_mm) {
      const front = Math.min(1, Math.max(station, (x - reach_mm) / zone.length_mm));
      const least_mm = highestBetween(under, front, Math.min(1, Math.max(front, (x + reach_mm) / zone.length_mm))) + radius_mm;
      const off = Math.sqrt(y * y + z * z);
      return off < least_mm - TOUCHES_MM ? [x, (y * least_mm) / off, (z * least_mm) / off] : at;
    }
    if (x > rearmost_mm + radius_mm) return at;
    let moved = at;
    let deepest = TOUCHES_MM;
    for (let w = 0; w < wires.length; w += 7) {
      const dx = wires[w + 3]!;
      const dy = wires[w + 4]!;
      const dz = wires[w + 5]!;
      let ox = x - wires[w]!;
      let oy = y - wires[w + 1]!;
      let oz = z - wires[w + 2]!;
      const share = Math.min(1, Math.max(0, (ox * dx + oy * dy + oz * dz) / (dx * dx + dy * dy + dz * dz)));
      ox -= share * dx;
      oy -= share * dy;
      oz -= share * dz;
      const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
      const least_mm = wires[w + 6]! + radius_mm;
      if (!(least_mm - off > deepest) || off === 0) continue;
      deepest = least_mm - off;
      const more = least_mm / off - 1;
      moved = [x + more * ox, y + more * oy, z + more * oz];
    }
    return moved;
  };
  const piece = (from: Vec3, to: Vec3, radius_mm: number): { share: number; out: Vec3 } | undefined => {
    const [ax, ay, az] = from;
    const [bx, by, bz] = sub(to, from);
    let deepest = TOUCHES_MM;
    let met: { share: number; out: Vec3 } | undefined;
    /** Takes note of a place on the piece, so far from the nearest middle of what is there by (ox, oy, oz), where it may not be nearer than `least_mm`. */
    const note = (share: number, ox: number, oy: number, oz: number, least_mm: number): void => {
      const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (!(least_mm - off > deepest) || off === 0) return;
      deepest = least_mm - off;
      const more = least_mm / off - 1;
      met = { share, out: [more * ox, more * oy, more * oz] };
    };
    // The surface, at each of its samples along the piece, and where the piece comes nearest to the axis: between two samples the one is straight, and the other all but.
    const [lowest, highest] = [Math.min(ax, ax + bx), Math.min(zone.length_mm, Math.max(ax, ax + bx))];
    const onZone = (share: number): void => {
      const x = ax + share * bx;
      if (!(share >= 0 && share <= 1) || x > zone.length_mm + TOUCHES_MM) return;
      note(share, 0, ay + share * by, az + share * bz, profileRadiusAt(under, Math.min(1, Math.max(station, x / zone.length_mm))) + radius_mm);
    };
    if (bx !== 0) for (let i = Math.max(0, Math.ceil((lowest / zone.length_mm) * last)); i <= (highest / zone.length_mm) * last; i++) onZone(((i / last) * zone.length_mm - ax) / bx);
    if (by !== 0 || bz !== 0) onZone(-(ay * by + az * bz) / (by * by + bz * bz));
    // The wires past the zone: where two straight pieces come nearest to each other.
    if (Math.max(ax, ax + bx) > zone.length_mm && Math.min(ax, ax + bx) < rearmost_mm + radius_mm) {
      const long2 = bx * bx + by * by + bz * bz;
      for (let w = 0; w < wires.length; w += 7) {
        const [wx, wy, wz, dx, dy, dz] = [wires[w]!, wires[w + 1]!, wires[w + 2]!, wires[w + 3]!, wires[w + 4]!, wires[w + 5]!];
        const [rx, ry, rz] = [ax - wx, ay - wy, az - wz];
        const wire2 = dx * dx + dy * dy + dz * dz;
        const across = bx * dx + by * dy + bz * dz;
        const c = bx * rx + by * ry + bz * rz;
        const f = dx * rx + dy * ry + dz * rz;
        const flat = long2 * wire2 - across * across;
        let share = flat > 1e-12 * long2 * wire2 ? Math.min(1, Math.max(0, (across * f - c * wire2) / flat)) : 1;
        const along = Math.min(1, Math.max(0, (across * share + f) / wire2));
        share = Math.min(1, Math.max(0, (across * along - c) / long2));
        note(share, rx + share * bx - along * dx, ry + share * by - along * dy, rz + share * bz - along * dz, wires[w + 6]! + radius_mm);
      }
    }
    return met;
  };
  return { point, piece };
}
