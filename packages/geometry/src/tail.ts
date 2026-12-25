/**
 * The tail_tie_in operation: a bunch of fibers laid on top of the armature,
 * pinned there with a few turns of thread, and left standing out to the rear
 * as a tail.
 *
 * WHAT IT MAKES
 * The fibers, as a FiberBundle (fibers.ts), and the turns that pin them, as a
 * thread_wrap makes them (wrap.ts). A fiber starts at its butt, in front, and
 * ends at its tip. It is straight under the thread, in BUTT_PIECES pieces or, if
 * it is bound far along the armature, in one for each BUTT_PIECE_MM, and curved
 * behind it, in FREE_PIECES, shorter near the thread where it bends.
 * The Pheasant Tail Nymph's tail, as the step runner builds it, is 8 fibers of
 * 45 points each, 24 of those pieces under the thread.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - T1. The station is the rearmost place the fibers are held. They leave the
 *   armature there and go to the rear. The turns that pin them, and the butts
 *   under those turns, lie in front of it.
 * - T2. The bind of a step without a `tagTo`. It is BIND_TURNS turns of the
 *   last thread laid before the step, BIND_PITCH of its widths apart, so that
 *   each of them shows. That and the width the last one has itself is its
 *   length (wrap.ts), and it ends at the station: 0.87 mm with the nymph's
 *   thread. The butts are as long as the bind and lie on the top of the
 *   armature, side by side in one layer, touching, on the highest of the
 *   surface under the bind.
 *   The turns are pulled tight. They lie on the butts where the butts are, run
 *   straight from the outermost of them down to the armature on either side,
 *   and lie on the armature below. On one layer of thread on the nymph's hook
 *   that is at 0.27 mm, the butts reach 0.35 mm, and the turns 0.38 mm over the
 *   butts and 0.30 mm under the hook.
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
 *   that far off them there. `below` says how high they really are under the
 *   hook, for a wire that is laid along it there (wiretie.ts): 0.27 mm on the
 *   nymph's bare shank, where `over` is 0.35. The surface is read between samples, so the
 *   sample after the station is raised too where the station falls between
 *   two. Behind that nothing changes: later steps are wound under the tail,
 *   and not over it.
 * - T7. The held pose. `held_mm` is how far the tail is from its place before
 *   it is laid on: straight up, HELD_UP of its length. Move all the fibers by
 *   it, as one piece, to see them held over the hook. They then come straight
 *   down on it. A tail whose butts all lie on the upper half of the armature,
 *   as the nymph's do, passes through nothing on the way. The lowest of one
 *   that goes further round come up through the armature.
 * - T8. `tagTo`, for a tail that is bound along the armature. The butts reach
 *   forward to that station, and lie on what is under them there, side by side
 *   and one layer deep as in T2. Where that steps down they come down
 *   BUTTS_DOWN for each millimetre, and no steeper. The turns go to the rear,
 *   BIND_PITCH widths apart as in T2, as many as there is room for: from where
 *   the thread hangs, if that is over the butts and has room behind it for a
 *   turn, and else from `tagTo`. So the thread goes straight on from the turns
 *   before the step, and no turn of it lies on the bare armature. On the nymph
 *   it hangs 6.95 mm behind the eye, and makes 29.9 turns from there to 11.5.
 *   In front of the turns the butts are free. They are lifted, cut and lie down
 *   up to `tagTo` (butts.ts): 1.03 mm of them on the nymph. `over` counts them
 *   from `tagTo` on.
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
 * - `tagTo` is not a station, or not so far in front of `station` that one turn
 *   of thread has room between them.
 * - `count` is not a whole number from 1 up to MAX_TAIL_FIBERS, or so many
 *   butts do not fit side by side round the armature.
 * - The length is not a positive number, or a fiber with its butt, up to `tagTo`
 *   where there is one, would be longer than the longest the material comes in.
 * - `splay_deg` is not from 0 to 90.
 * - `under` is not a profile the armature could have, or is not round
 *   somewhere under the bind.
 * The step runner refuses one more: a bind that would lie under a bead
 * (seating.ts, heldClear).
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { BIND_PITCH, BIND_TURNS, bindLength, checkCount, drawnTight, drawnTightOver, isStation, materialOf, MAX_BUNCH_FIBERS, pinningWidth, sideBySide, undersideOf, type Lies } from "./bind";
import { BUTTS_VARY, buttsOf, type ButtOf, type Butts } from "./butts";
import { barbuleClear, clearOf, laidClear, type Clear } from "./clear";
import { BARBULE_RADIUS_MM, barbulesOf, barbulesOn, FIBER_TIP, fiberBundleNamed, ownShade, roomFor, shadeAt, writeCombined, type BarbulePlace, type BarbulePose, type FiberBundle } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, highestBetween, isRoundAt, positive, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { cross, put3, squareTo, type Vec3 } from "./vec3";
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
  /** How high that surface really is under the hook, where the butts do not lie (T6). `over` is no lower anywhere. */
  readonly below: RadiusProfile;
  /** Its butts in front of the turns, in any pose, where the step has a `tagTo` (T8). */
  readonly butts?: Butts;
}

/** The splay of a tail whose step gives none, in degrees (T4). */
export const DEFAULT_SPLAY_DEG = 6;

/** The most fibers one tail may have. */
export const MAX_TAIL_FIBERS = MAX_BUNCH_FIBERS;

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

/** How long a piece is at the most under the thread of a tail with a `tagTo`, and how steeply its butts come down where what is under them does, in millimetres for each one along (T8). */
const BUTT_PIECE_MM = 0.2;
const BUTTS_DOWN = 0.2;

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
const BUTTS = 6_000_000;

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
  const { station, tagTo } = params;
  if (!isStation(station)) return false;
  const pinned = thread === undefined ? undefined : materialOf(thread, materials);
  const long_mm = pinned?.kind === "thread" ? bindLength(pinned.flatWidth_mm) : 0;
  const last = under.radii_mm.length - 1;
  const from = tagTo === undefined || long_mm === 0 ? station - long_mm / geometry.tyingZone.length_mm : tagTo;
  if (from > station || Number.isNaN(from)) return false;
  for (let i = sampleAtOrBefore(Math.max(0, from), last); i <= sampleAtOrAfter(station, last); i++) {
    if (!isRoundAt(under, i)) return true;
  }
  return false;
}

/**
 * The stations between which a tail lies on the armature, front first: the two
 * ends of its bind, or `tagTo` and the station. Refused without a thread to bind
 * it with, and where that has no room in front of the station.
 */
export function tailBind({ station, tagTo }: TailTieInParams, geometry: ArmatureGeometry, materials: MaterialLibrary, thread: string | undefined): { readonly from: number; readonly to: number } {
  if (!isStation(station)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  const width_mm = pinningWidth(thread, materials, "a tail is pinned");
  const zone_mm = geometry.tyingZone.length_mm;
  if (tagTo !== undefined) {
    if (!isStation(tagTo)) throw new Error(`tagTo is a station from 0 to 1, got ${shown(tagTo)}`);
    const least_mm = (BIND_PITCH + 1) * width_mm;
    if (!((station - tagTo) * zone_mm >= least_mm)) {
      throw new Error(`the tail is bound along the armature from tagTo to its station behind it, and one turn of thread takes ${figure(least_mm)} mm: from ${figure(tagTo)} to ${figure(station)} there are ${figure((station - tagTo) * zone_mm)} mm`);
    }
    return { from: tagTo, to: station };
  }
  const long_mm = bindLength(width_mm);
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
 * step, or undefined if none was. `under` is the surface before the step, and
 * `hangs_mm` where along the tying zone that thread hangs, if anyone knows (T8).
 */
export function tailTieIn(
  params: TailTieInParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  hangs_mm?: number,
): TailResult {
  const material = fiberBundleNamed(params.material, materials, "tail_tie_in ties in fiber bundles");
  const span = tailBind(params, geometry, materials, thread);
  const { count } = params;
  checkCount(count);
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

  // T2, T8: what the butts lie on, side by side: the highest of what is under them, or all of it as they come down with it.
  const radius_mm = material.fiberRadius_mm;
  let rest_mm = highestBetween(under, span.from, span.to);
  for (let i = frontSample; i <= rearSample; i++) rest_mm = Math.max(rest_mm, under.radii_mm[i]!);
  const isAlong = params.tagTo !== undefined;
  const rests_mm = isAlong ? comingDown(under.radii_mm.subarray(frontSample, rearSample + 1), (BUTTS_DOWN * zone_mm) / last) : new Float64Array(rearSample - frontSample + 1).fill(rest_mm);
  const restAt = isAlong
    ? (x_mm: number): number => {
        const at = Math.min(rearSample, Math.max(frontSample, (x_mm / zone_mm) * last)) - frontSample;
        const i = Math.min(rests_mm.length - 2, Math.floor(at));
        return rests_mm[i]! + (rests_mm[i + 1]! - rests_mm[i]!) * (at - i);
      }
    : (): number => rest_mm;
  // They are next to each other where what they lie on is thinnest, and a hair apart where it is thicker.
  const apart = sideBySide(count, rests_mm.reduce((least, each) => Math.min(least, each)), radius_mm);
  const width_mm = pinningWidth(thread, materials, "a tail is pinned");
  // T8: where the turns begin. Their first one lies where the thread hangs.
  const hung = ((hangs_mm ?? 0) - width_mm / 2) / zone_mm;
  const begins = isAlong && hung > span.from && (span.to - hung) * zone_mm >= (BIND_PITCH + 1) * width_mm ? hung : span.from;
  const begins_mm = begins * zone_mm;
  const bound_mm = (span.to - begins) * zone_mm;

  // T3: how long each one is.
  const longer = Array.from({ length: count }, (_, j) => randomFrom(childSeed(childSeed(seed, LENGTHS), j))());
  const most = Math.max(...longer);
  const lengths = longer.map((each) => length_mm * (1 - LENGTH_VARIES * (most - each)));
  const butt_mm = (span.to - span.from) * zone_mm;
  const longest_mm = length_mm + butt_mm;
  if (!(longest_mm <= material.fiberLength_mm[1])) {
    throw new Error(
      `a tail ${figure(length_mm)} mm long needs a fiber of ${figure(longest_mm)} mm, with ${figure(butt_mm)} mm of it ${isAlong ? `in front of station ${figure(span.to)}` : "under the thread"}, and ${shown(params.material)} comes no longer than ${figure(material.fiberLength_mm[1])} mm`,
    );
  }

  const clear = clearOf(geometry, under, span.to);
  const buttPieces = isAlong ? Math.max(BUTT_PIECES, Math.ceil(bound_mm / BUTT_PIECE_MM)) : BUTT_PIECES;
  const barbs = roomFor(count, buttPieces + FREE_PIECES + 1);
  const buttsOut: ButtOf[] = [];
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
      put3(barbs.positions, p, at);
      const along = Math.min(1, (butt_mm + behind_mm) / (butt_mm + free_mm));
      const share = Math.max(0, behind_mm / free_mm);
      barbs.radii_mm[p] = radius_mm * (1 - (1 - FIBER_TIP) * share * share);
      barbs.along[p] = along;
      barbs.shade[p] = shadeAt(along, own);
      barbs.depth[p] = behind_mm < 0 ? 1 : ROOT_DEPTH * Math.max(0, 1 - behind_mm / CROWDED_MM);
      p++;
    };
    for (let k = 0; k < buttPieces; k++) {
      const share = k / buttPieces;
      const x_mm = begins_mm + bound_mm * share;
      const middle_mm = restAt(x_mm) + radius_mm;
      put([x_mm, middle_mm * c, middle_mm * s], bound_mm * (share - 1));
    }
    if (isAlong) buttsOut.push({ s, c, own, along: (butt_mm - bound_mm) / (butt_mm + free_mm), long: 1 - BUTTS_VARY * randomFrom(childSeed(childSeed(seed, BUTTS), j))() });
    const leaves_mm = restAt(span.to * zone_mm) + radius_mm;
    let at: Vec3 = [span.to * zone_mm, leaves_mm * c, leaves_mm * s];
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
  const barbules = barbulesOn(barbs, barbulesOf(material, LOOSE), bound_mm + CLEAR_MM, childSeed(seed, BARBULES), { planes, clear }, standsOut, movedOut);

  // T2, T6, T8: the turns. They are wound over the round surface that holds the butts, which gives the surface they leave, and then drawn tight.
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  for (let i = frontSample; i <= rearSample; i++) {
    laid.radii_mm[i] = laid.cornerRadii_mm[i] = rests_mm[i - frontSample]! + 2 * radius_mm;
  }
  const turns = isAlong ? (bound_mm - width_mm) / (BIND_PITCH * width_mm) : BIND_TURNS;
  const round = threadWrap({ material: thread!, from: begins, to: span.to, turns }, geometry, laid, seed, materials);
  const spread = ((count - 1) / 2) * apart;
  const half = width_mm / 2 / zone_mm;
  /** Beside butts that go along with the armature a turn lies on the highest there is under its width. */
  const lies = (x_mm: number, off_mm: number): Lies => {
    const at = x_mm / zone_mm;
    const down_mm = restAt(x_mm);
    return { rest_mm: down_mm, beside_mm: highestBetween(under, Math.max(span.from, at - half), Math.min(span.to, at + half)), over_mm: off_mm - (down_mm + 2 * radius_mm) };
  };
  const wrap = { ...round, geometry: isAlong ? drawnTightOver(round.geometry, lies, radius_mm, spread) : drawnTight(round.geometry, restAt, radius_mm, spread) };

  return {
    fibers: { barbs, barbules },
    material: params.material,
    wrap,
    span,
    held_mm: [0, HELD_UP * length_mm, 0],
    length_mm,
    over: wrap.over,
    below: undersideOf(under, wrap.over, wrap.over, rest_mm, radius_mm, spread),
    ...(isAlong && {
      butts: buttsOf(buttsOut, { begins_mm, left_mm: begins_mm - span.from * zone_mm, radius_mm, restAt, under, over: wrap.over, geometry }),
    }),
  };
}

/** How far from the axis butts lie that come down with what is under them, by `down_mm` at the most from one sample of it to the next, and are never in it. */
export function comingDown(under_mm: Float64Array, down_mm: number): Float64Array {
  const rests_mm = Float64Array.from(under_mm);
  for (let i = 1; i < rests_mm.length; i++) rests_mm[i] = Math.max(rests_mm[i]!, rests_mm[i - 1]! - down_mm);
  for (let i = rests_mm.length - 2; i >= 0; i--) rests_mm[i] = Math.max(rests_mm[i]!, rests_mm[i + 1]! - down_mm);
  return rests_mm;
}

/** What the barbules of a tail need to know: the plane of each fiber's, and what none may lie in. */
interface Fuzz {
  readonly planes: readonly number[];
  readonly clear: Clear;
}

/** Stands a barbule on its fiber: to one side of it, in the fiber's own plane, and opening toward the tip. */
function standsOut({ planes }: Fuzz, { fiber, tangent, side, along }: BarbulePlace, random: () => number, { out, way }: BarbulePose): boolean {
  const a = squareTo(tangent);
  const [s, c] = sinCos(TWO_PI * (planes[fiber]! + (side > 0 ? 0 : 0.5)) + 0.9 * (random() - 0.5));
  writeCombined(out, a, c, cross(tangent, a), s);
  const [ls, lc] = sinCos((OPENS_DEG[0] + (OPENS_DEG[1] - OPENS_DEG[0]) * along * along + OPENS_BY_DEG * random()) * DEG_TO_RAD);
  writeCombined(way, tangent, lc, out, ls);
  return true;
}

/** Moves a barbule's points out of the hook. */
const movedOut = ({ clear }: Fuzz, points: Float64Array): void => barbuleClear(clear, points, BARBULE_RADIUS_MM);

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
