/**
 * The tie_in operation, for a bundle of fibers: a flat bunch laid on top of
 * the armature, pinned there with the thread in hand, and left lying to the
 * rear or to the front for a later step to use. A wing case folds it over
 * (wingcase.ts). A tie_in of a wire is made in wiretie.ts, and one of fibers
 * that has a `buttLength`, whose two ends are both left free, in waist.ts.
 *
 * WHAT IT MAKES
 * The fibers, as a FiberBundle (fibers.ts), and the turns that pin them, as a
 * thread_wrap makes them (wrap.ts). A fiber starts at its butt, under the
 * thread, and ends at its tip. The example below, "the nymph", is the Pheasant
 * Tail Nymph as it was tied until its steps followed the reference video
 * (test/fromTips.ts): its bunch is 12 fibers of 27 points each. The library's own
 * nymph has its bunch bound by the middle, which is made in waist.ts.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - B1. The station is the edge the fibers leave the armature over, toward the
 *   end they point to. The bind and the butts lie on the other side of it.
 *   Without a `pointing` they point to the rear. A bunch that points to the
 *   front is the same thing turned round.
 * - B2. The bind. It is the tail's (bind.ts): BIND_TURNS turns of the last
 *   thread laid before the step, BIND_PITCH of its widths apart. The butts are
 *   as long as the bind and lie on the top of the armature, side by side in
 *   one layer, touching, on the highest of the surface under the bind. With a
 *   `tagTo` the bind and the butts reach to that station instead, and the
 *   turns are as many as that takes at the same distance. Where the end of a
 *   wire is bound under the hook there, the turns go over that and over the
 *   thread that is round it, and run straight from there to what is beside it
 *   (bind.ts, overWire).
 * - B3. The edge. What is past the station may be higher than what is under
 *   the bind, as where a bunch is tied in right in front of a thicker body. The
 *   fibers go up to that edge at 45 degrees and leave over it, so the bind
 *   ends as far from the station as the edge is higher than the bind. Where it
 *   is not higher the bind ends at the station. So it does on the nymph: it lies
 *   on the rear end of the base for the thorax, at 0.84 mm from the axis, from
 *   5.11 to 5.98 mm along the zone, and the station is at 5.98. The surface it
 *   leaves has the thread's height one sample further, so in the picture of that
 *   surface the fibers come out from 0.085 mm under it, over 0.06 mm.
 * - B4. How many. A step that does not say has DEFAULT_TIE_IN_COUNT fibers.
 * - B5. How long. A step with a `length` says how much of the longest fiber
 *   stands free, from the station to its tip. A step without one does not know
 *   what will be made of the bunch, so a fiber is then as long as the middle of
 *   the material's `fiberLength_mm`, butt and all: 12 mm for one of pheasant
 *   tail, of which up to 11.1 stand free. The others are up to TIE_IN_VARIES of
 *   a whole fiber shorter. Whoever uses the bunch trims it.
 * - B6. The free fibers. They leave flat and side by side, and bend up over
 *   the first BEND_UP_MM until they rise as RISES_DEG says, and less toward
 *   their tips. So they are out of the way of what is wound in front of them.
 *   The outermost lean out a little to their sides. No part of them lies in
 *   the body behind the station: they go over it, and are as long as they were.
 *   Their barbules lie level beside them, so the bunch is a flat sheet.
 * - B7. What it leaves. `over` is round: over the bind the highest of the
 *   turns, as a tail's is (tail.ts, T6), and from there to the station the
 *   height of the fibers on their way up. Past the station nothing changes:
 *   later steps are wound under the free fibers, and not over them. `below` is
 *   how high the turns really are under the hook, as a tail's is. Both leave out
 *   a wire that is bound there: what it adds is the runner's to say (stack.ts,
 *   boundOnTop).
 * - B8. The held pose. `held_mm` is how far the bunch is from its place before
 *   it is laid on, as a tail's is (tail.ts, T7): straight up, HELD_UP of its
 *   length. On the nymph that is 3.32 mm.
 *
 * WHAT WAITS FOR A GENERATOR
 * The schema lets a tie_in be of tinsel, herl, hackle or hair too, and on any
 * surface. This one builds fiber bundles on a round surface, and wiretie.ts
 * wire on one. The others are not wrong, and `tieInWaits` tells them from what
 * is refused.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library, or is of a kind that is not tied
 *   in: a thread, a bead or dubbing.
 * - No thread was laid before the step, or the material given for it is
 *   missing or is no thread. threadWrap says the rest of what is wrong with a
 *   thread.
 * - `station` or `tagTo` is not a station, or `pointing` is neither end.
 * - There is no room for the bind between the station and the end of the zone,
 *   or none for one turn between the station and `tagTo`.
 * - `count` is not a whole number from 1 up to MAX_BUNCH_FIBERS, or so many
 *   butts do not fit side by side round the armature.
 * - `length` is not more than nothing, or the longest fiber would be longer
 *   than the longest the material comes in with it.
 * - So much of a fiber would be tied down that less than LEAST_FREE_MM of it
 *   stands free.
 * - `under` is not a profile the armature could have.
 * The step runner refuses one more: a bunch that would be held under a bead
 * (seating.ts, heldClear).
 */
import type { Length, MaterialLibrary, Step } from "@hnyta/schema";
import { BIND_PITCH, bindLength, BIND_TURNS, checkCount, drawnTightOver, isStation, materialOf, nearerDown, overWire, pinningWidth, sideBySide, undersideOf, type UnderHook } from "./bind";
import { barbuleClear, clearOf, laidClear, turnedRound, turnRound, type Clear, type Pointing } from "./clear";
import { BARBULE_RADIUS_MM, barbulesOf, barbulesOn, FIBER_TIP, fiberBundleNamed, ownShade, roomFor, shadeAt, writeCombined, type BarbulePlace, type BarbulePose, type FiberBundle } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, highestBetween, isRoundAt, positive, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { combine, cross, normalize, put3, squareTo, type Vec3 } from "./vec3";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** The parameters of a tie_in step, as the schema defines them. */
export type TieInParams = Extract<Step, { op: "tie_in" }>["params"];

/** What a tie_in of fibers makes. */
export interface TieInResult {
  /** The fibers in their place, and their barbules. Every `u` is 0: they are laid on in one piece. */
  readonly fibers: FiberBundle;
  /** The id of the fibers' material, in the materials library. */
  readonly material: string;
  /** The turns of thread that pin them. */
  readonly wrap: ThreadWrapResult;
  /** The stations of the bind's two ends, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** The station the fibers leave from: the step's own. */
  readonly station: number;
  /** The end of the armature their tips point to. */
  readonly pointing: Pointing;
  /** Where each fiber leaves from, round the armature: its angle from the top toward +Z, in the fibers' own order. */
  readonly around: Float64Array;
  /** How far from the armature's axis the middles of the fibers are where they leave, in millimetres. */
  readonly leaves_mm: number;
  /** The number, in each fiber, of the point where it leaves: the ones before it are under the thread or on the way up from there. */
  readonly leavesAt: number;
  /** Where each barbule stands on its fiber: the number of the point before it in the barbs' set, and the share of the way on to the next. */
  readonly stands: Float64Array;
  /** How far from their place the fibers are held before they are laid on, in the armature's coordinates. */
  readonly held_mm: Vec3;
  /** How long the longest fiber is from the station to its tip, in millimetres. */
  readonly length_mm: number;
  /** The surface after this step, for the next step to stack on. */
  readonly over: RadiusProfile;
  /** How high that surface really is under the hook, where no fiber lies, as a tail's is (tail.ts, T6). */
  readonly below: RadiusProfile;
  /**
   * The other end of the fibers, where the step leaves that free too (waist.ts):
   * the same fibers from the turns to their butts, as a bunch of its own. It has
   * the same turns, and leaves the same surface.
   */
  readonly butts?: TieInResult;
}

/** How many fibers a bunch has whose step does not say. */
export const DEFAULT_TIE_IN_COUNT = 10;

/** The shortest fiber of a bunch is at most this much shorter than the longest, as a share of a whole fiber. */
export const TIE_IN_VARIES = 0.08;

/** The least of a fiber that has to stand free, in millimetres. */
export const LEAST_FREE_MM = 1;

/** How far past the station the surface is looked at for the height of the edge the fibers leave over, in millimetres. */
const EDGE_MM = 0.12;

/** How steeply the free fibers stand up once they have left, and at their tips, in degrees. And how far one may be to either side of that. */
const RISES_DEG: readonly [leaving: number, tip: number] = [20, 7];
const RISES_BY_DEG = 2;

/** How far past the station a fiber has bent to that, in millimetres. */
const BEND_UP_MM = 1;

/** How far the outermost fibers lean out to their own side, in degrees, and how far any may lean besides. */
const FANS_DEG = 3.5;
const FANS_BY_DEG = 1.5;

/** How high over its place a bunch is held, as a share of the length of its free fibers. */
export const HELD_UP = 0.3;

/** How many pieces a fiber is drawn in, under the thread and past the station. */
const BUTT_PIECES = 3;
export const FREE_PIECES = 22;

/** The crowding where the fibers leave, as depth, and how far past the station it is gone, in millimetres. */
export const ROOT_DEPTH = 0.6;
export const CROWDED_MM = 0.6;

/** How far a barbule opens from its fiber at its root and at its tip, in degrees: at least. And how much more than that it may. */
const OPENS_DEG: readonly [root: number, tip: number] = [9, 7];
const OPENS_BY_DEG = 7;

/** How far a barbule may be turned round its fiber from lying level beside it, in degrees. */
const LEVEL_DEG = 25;

/** How freely a barbule bends aside, beside those of a wound fiber (fibers.ts). */
export const LOOSE = 0.4;

/** How far past the station the first barbule stands, in millimetres. */
export const CLEAR_MM = 0.05;

/** The streams of random numbers a bunch draws from, apart from the fibers' own. */
const LENGTHS = 3_000_000;
const BARBULES = 5_000_000;

/** The kinds of material a tie_in may be of that have no generator yet. */
const NOT_BUILT_YET: ReadonlySet<string> = new Set(["tinsel", "herl", "hackle", "hair"]);

/** Where a bunch is bound, seen the way its tips point (clear.ts): the bind in front, then the way up to the edge, then the station. */
interface Place {
  /** The surface before the step, seen that way. */
  readonly seen: RadiusProfile;
  readonly station: number;
  /** The bind's own two ends. */
  readonly from: number;
  readonly to: number;
  readonly turns: number;
  /** How high the surface under the bind is, and the edge at the station: no less. */
  readonly rest_mm: number;
  readonly edge_mm: number;
}

function placeOf({ station: asked, tagTo, pointing }: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, width_mm: number): Place {
  const zone_mm = geometry.tyingZone.length_mm;
  const toFront = pointing === "front";
  const seen = toFront ? turnedRound(under) : under;
  const turned = (station: number): number => (toFront ? 1 - station : station);
  const last = seen.radii_mm.length - 1;
  const station = turned(asked);
  const top = highestBetween(seen, station, Math.min(1, station + EDGE_MM / zone_mm));
  /** The last sample that is the bind's alone. A body that begins at the station writes the one it falls on, or the one to either side of it (shell.ts, S5). */
  const own = (toFront ? last - sampleAtOrAfter(asked, last) : sampleAtOrBefore(asked, last)) - 1;
  const before = Math.max(0, own / last);
  /** The highest of the surface from a station on, up to that sample. */
  const highestFrom = (from: number): number => highestBetween(seen, Math.min(from, before), before);
  const long = bindLength(width_mm) / zone_mm;
  const first = tagTo === undefined ? station - long : turned(tagTo);
  const stands_mm = top - highestFrom(Math.max(0, first));
  // The fibers go up to the edge at 45 degrees, so the bind ends as far from the station as the edge is higher (B3).
  const back = stands_mm > 0 ? stands_mm / zone_mm : 0;
  const to = station - back;
  const from = tagTo === undefined ? to - long : first;
  let rest_mm = 0;
  if (from >= 0 && from <= to) {
    rest_mm = highestBetween(seen, from, to);
    for (let i = sampleAtOrBefore(from, last); i <= Math.min(sampleAtOrAfter(to, last), own); i++) rest_mm = Math.max(rest_mm, seen.radii_mm[i]!);
  }
  return { seen, station, from, to, turns: ((to - from) * zone_mm) / (BIND_PITCH * width_mm) - 1 / BIND_PITCH, rest_mm, edge_mm: Math.max(top, rest_mm) };
}

/**
 * Whether a tie_in step waits for a generator that does not exist yet, and is
 * not one that this one refuses: its material is not a bundle of fibers, or it
 * is tied to a surface that is not round. The kind of its material and the
 * surface where it would be bound decide that, and nothing else does.
 */
export function tieInWaits(params: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary, thread: string | undefined): boolean {
  const kind = materialOf(params.material, materials)?.kind;
  if (kind !== undefined && NOT_BUILT_YET.has(kind)) return true;
  if (!isStation(params.station) || (params.tagTo !== undefined && !isStation(params.tagTo))) return false;
  const pinned = thread === undefined ? undefined : materialOf(thread, materials);
  const place = placeOf(params, geometry, under, pinned?.kind === "thread" ? pinned.flatWidth_mm : 0);
  const last = place.seen.radii_mm.length - 1;
  const [from, to] = [Math.max(0, Math.min(place.from, place.station)), Math.max(place.from, place.station)];
  for (let i = sampleAtOrBefore(from, last); i <= sampleAtOrAfter(Math.min(1, to), last); i++) if (!isRoundAt(place.seen, i)) return true;
  return false;
}

/** The place a step's bunch is bound, or the reason there is none. */
function boundAt(params: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, width_mm: number): Place {
  const { station, tagTo, pointing } = params;
  if (!isStation(station)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  if (tagTo !== undefined && !isStation(tagTo)) throw new Error(`tagTo is a station from 0 to 1, got ${shown(tagTo)}`);
  if (pointing !== undefined && pointing !== "front" && pointing !== "rear") throw new Error(`pointing is "front" or "rear", got ${shown(pointing)}`);
  const zone_mm = geometry.tyingZone.length_mm;
  const place = placeOf(params, geometry, under, width_mm);
  const [behind, way] = pointing === "front" ? ["behind", "further forward"] : ["in front of", "further back"];
  const room_mm = place.station * zone_mm;
  if (tagTo === undefined) {
    const needs_mm = (place.station - place.from) * zone_mm;
    if (place.from < 0) {
      throw new Error(`the ${BIND_TURNS} turns that pin the fibers take ${figure(needs_mm)} mm ${behind} station ${figure(station)}, and there are only ${figure(room_mm)} mm; tie them in ${way}`);
    }
  } else if (!(place.turns >= 1)) {
    throw new Error(
      `the fibers are pinned from station ${figure(station)} to tagTo ${figure(tagTo)}, ${behind} it, and there is not room for one turn of thread between them; move tagTo further from the station`,
    );
  }
  return place;
}

/**
 * The stations the step holds the bunch on, front first: from the bind's far
 * end to the step's own station. Refused without a thread to make the bind
 * with, and where it has no room.
 */
export function tieInHold(params: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary, thread: string | undefined): { readonly from: number; readonly to: number } {
  const place = boundAt(params, geometry, under, pinningWidth(thread, materials, "fibers are tied in"));
  return params.pointing === "front" ? { from: params.station, to: 1 - place.from } : { from: place.from, to: params.station };
}

/**
 * Ties a bunch of fibers in: the fibers, the turns that pin them, and the
 * surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, where the step's fibers are looked up by their id, and
 * the id of the thread they are pinned with: the last one laid before the
 * step, or undefined if none was. `under` is the surface before the step as it
 * is on top, and `underHook` what stands out under the hook alone, where the end
 * of a wire may be bound (B2).
 */
export function tieIn(params: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary, thread: string | undefined, underHook?: UnderHook): TieInResult {
  const material = fiberBundleNamed(params.material, materials, "tie_in ties in fiber bundles and wire so far");
  const width_mm = pinningWidth(thread, materials, "fibers are tied in");
  checkProfile(under, geometry);
  const { count = DEFAULT_TIE_IN_COUNT, pointing = "rear" } = params;
  checkCount(count);
  const place = boundAt(params, geometry, under, width_mm);
  const { seen, station, rest_mm, edge_mm } = place;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = seen.radii_mm.length - 1;
  checkRound(seen, sampleAtOrBefore(place.from, last), sampleAtOrAfter(station, last), "the fibers", "A tie_in is built on a round surface only: fibers laid on a flat are not built yet");

  // The butts, side by side on the highest of what is under them, and then up to the edge.
  const radius_mm = material.fiberRadius_mm;
  const apart = sideBySide(count, rest_mm, radius_mm);
  const middle_mm = rest_mm + radius_mm;
  const leaves_mm = edge_mm + radius_mm;
  const butt_mm = (place.to - place.from) * zone_mm;
  const [out_mm, up_mm] = [(station - place.to) * zone_mm, leaves_mm - middle_mm];
  const climb_mm = Math.sqrt(out_mm * out_mm + up_mm * up_mm);
  const climbs = climb_mm > 0;
  const leavesAt = BUTT_PIECES + (climbs ? 1 : 0);

  // How long each fiber is, whole.
  const [shortest_mm, longest_mm] = material.fiberLength_mm;
  const held_mm = butt_mm + climb_mm;
  const asked_mm = params.length && lengthIn(params.length, zone_mm, "length");
  if (asked_mm !== undefined && !(asked_mm + held_mm <= longest_mm)) throw new Error(tooLong(params.material, asked_mm, held_mm, longest_mm));
  const whole_mm = asked_mm === undefined ? (shortest_mm + longest_mm) / 2 : asked_mm + held_mm;
  const longer = Array.from({ length: count }, (_, j) => randomFrom(childSeed(childSeed(seed, LENGTHS), j))());
  const most = Math.max(...longer);
  const lengths = longer.map((each) => whole_mm * (1 - TIE_IN_VARIES * (most - each)));
  if (!(Math.min(...lengths) - held_mm >= LEAST_FREE_MM)) {
    throw new Error(
      `a fiber of ${shown(params.material)} is ${figure(Math.min(...lengths))} mm long here, and ${figure(held_mm)} mm of it would be tied down, which leaves less than ${LEAST_FREE_MM} mm free; move tagTo nearer to the station`,
    );
  }

  const toFront = pointing === "front";
  const clear = clearOf(geometry, seen, station, pointing);
  const barbs = roomFor(count, leavesAt + FREE_PIECES + 1);
  const middle = (count - 1) / 2;
  const around = Float64Array.from({ length: count }, (_, j) => (j - middle) * apart);
  /** A place seen the way the tips point, in the armature's own coordinates. */
  const own = (at: Vec3): Vec3 => (toFront ? [zone_mm - at[0], at[1], at[2]] : at);
  for (let j = 0; j < count; j++) {
    const random = randomFrom(childSeed(seed, j));
    const shade = ownShade(random);
    const [s, c] = sinCos(around[j]!);
    const rises = RISES_BY_DEG * (2 * random() - 1);
    const fans = sinCos((FANS_DEG * (middle > 0 ? (j - middle) / middle : 0) + FANS_BY_DEG * (2 * random() - 1)) * DEG_TO_RAD)[0];
    const full_mm = lengths[j]!;
    const free_mm = full_mm - held_mm;
    let p = barbs.starts[j]!;
    /** Writes the fiber's next point, so far along it. */
    const put = (at: Vec3, gone_mm: number): void => {
      put3(barbs.positions, p, own(at));
      const along = Math.min(1, gone_mm / full_mm);
      const free = (gone_mm - held_mm) / free_mm;
      const share = Math.max(0, free);
      barbs.radii_mm[p] = radius_mm * (1 - (1 - FIBER_TIP) * share * share);
      barbs.along[p] = along;
      barbs.shade[p] = shadeAt(along, shade);
      barbs.depth[p] = gone_mm < held_mm ? 1 : ROOT_DEPTH * Math.max(0, 1 - (gone_mm - held_mm) / CROWDED_MM);
      p++;
    };
    for (let k = 0; k <= BUTT_PIECES; k++) {
      if (k === BUTT_PIECES && !climbs) break;
      const gone_mm = (butt_mm * k) / BUTT_PIECES;
      put([place.from * zone_mm + gone_mm, middle_mm * c, middle_mm * s], gone_mm);
    }
    let at: Vec3 = [station * zone_mm, leaves_mm * c, leaves_mm * s];
    put(at, held_mm);
    const leaves: Vec3 = climbs ? [out_mm / climb_mm, (up_mm / climb_mm) * c, (up_mm / climb_mm) * s] : [1, 0, 0];
    let gone_mm = 0;
    for (let k = 1; k <= FREE_PIECES; k++) {
      const next_mm = free_mm * endsAt(k);
      at = laidClear(at, standsAt((gone_mm + next_mm) / 2, free_mm, leaves, RISES_DEG, BEND_UP_MM, rises, fans), next_mm - gone_mm, radius_mm, clear);
      gone_mm = next_mm;
      put(at, held_mm + gone_mm);
    }
  }

  const stands: number[] = [];
  const barbules = barbulesOn(barbs, barbulesOf(material, LOOSE), held_mm + CLEAR_MM, childSeed(seed, BARBULES), { stands, clear, toFront, toTip: 1 }, standsBeside, movedOut);

  // The turns. They are wound over the round surface that holds the butts, which gives the surface they leave, and then drawn tight.
  const span = toFront ? { from: 1 - place.to, to: 1 - place.from } : { from: place.from, to: place.to };
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  const raise = (surface: { readonly radii_mm: Float64Array; readonly cornerRadii_mm: Float64Array }, i: number, to_mm: number): void => {
    if (!(surface.radii_mm[i]! < to_mm)) return;
    surface.radii_mm[i] = to_mm;
    surface.cornerRadii_mm[i] = to_mm;
  };
  for (let i = sampleAtOrBefore(span.from, last); i <= sampleAtOrAfter(span.to, last); i++) raise(laid, i, rest_mm + 2 * radius_mm);
  const round = threadWrap({ material: thread!, from: span.from, to: span.to, turns: place.turns }, geometry, laid, seed, materials);
  // Under the hook they go over a wire that is bound there. Each edge of a turn reads what is within half its width, so that both are lifted before the wire is under either.
  const near = width_mm / 2 / zone_mm;
  // The straight pieces a turn is cut into clear the wire too, and are all alike but for the last.
  const half = sinCos((Math.PI * round.totalTurns) / (round.geometry.segmentCount - 1));
  const besideAt = (along_mm: number, facing: number): number =>
    underHook ? overWire(rest_mm, highestBetween(underHook.heights, Math.max(span.from, along_mm / zone_mm - near), Math.min(span.to, along_mm / zone_mm + near)), underHook.radius_mm, nearerDown(-facing, half)) : rest_mm;
  const tight = drawnTightOver(round.geometry, (along_mm, off_mm, facing) => ({ rest_mm, beside_mm: besideAt(along_mm, facing), over_mm: off_mm - (rest_mm + 2 * radius_mm) }), radius_mm, middle * apart);
  const wrap = { ...round, geometry: tight };
  // Between the bind and the station the fibers are on their way up to the edge.
  const over = { radii_mm: Float64Array.from(wrap.over.radii_mm), cornerRadii_mm: Float64Array.from(wrap.over.cornerRadii_mm) };
  for (let i = 0; climbs && i <= last; i++) {
    const at = toFront ? 1 - i / last : i / last;
    if (at > place.to && at < station) raise(over, i, middle_mm + (up_mm * (at - place.to)) / (station - place.to) + radius_mm);
  }

  const below = undersideOf(under, over, wrap.over, rest_mm, radius_mm, middle * apart);
  const length_mm = Math.max(...lengths) - held_mm;
  return { fibers: { barbs, barbules }, material: params.material, wrap, span, station: params.station, pointing, around, leaves_mm, leavesAt, stands: Float64Array.from(stands), held_mm: [0, HELD_UP * length_mm, 0], length_mm, over, below };
}

/** A length a step gives, in millimetres. Refused where it is not more than nothing. */
export function lengthIn(length: Length, zone_mm: number, name: string): number {
  const length_mm = "mm" in length ? length.mm : length.ratio * zone_mm;
  positive(length_mm, `the bunch's ${name}`);
  return length_mm;
}

/** Why a bunch cannot have its `length`: it would take a longer fiber than there is. */
export const tooLong = (material: string, length_mm: number, held_mm: number, longest_mm: number): string =>
  `a bunch that stands ${figure(length_mm)} mm free needs a fiber of ${figure(length_mm + held_mm)} mm, with ${figure(held_mm)} mm of it bound, and ${shown(material)} comes no longer than ${figure(longest_mm)} mm`;

/** Where the pieces that the free part of a fiber is drawn in end, as a share of it: they grow away from the thread, for the bend is there. */
export function endsAt(k: number): number {
  const share = k / FREE_PIECES;
  return share * (0.25 + 0.75 * share);
}

/** The way a free fiber goes so far from where it leaves, seen the way the bunch points (B6): from the way it `leaves`, it bends up within `bend_mm` until it rises as `rises_deg` says, there and at its end, `rises` more, and `fans` aside. */
export function standsAt(gone_mm: number, free_mm: number, leaves: Vec3, rises_deg: readonly [leaving: number, tip: number], bend_mm: number, rises: number, fans: number): Vec3 {
  const [up, on] = sinCos((rises_deg[0] + (rises_deg[1] - rises_deg[0]) * (gone_mm / free_mm) + rises) * DEG_TO_RAD);
  const bent = Math.min(1, gone_mm / bend_mm);
  return normalize(combine(leaves, 1 - bent, [on, up, fans], bent));
}

/** What the barbules of a bunch need to know: where each stands on its fiber (TieInResult.stands), which they fill in, and what none may lie in, seen the way the bunch points. A barbule points to its fiber's tip, which is the way the points of the fiber go, 1, or the other way, -1. */
export interface Fuzz {
  readonly stands: number[];
  readonly clear: Clear;
  readonly toFront: boolean;
  readonly toTip: 1 | -1;
}

/** Stands a barbule on its fiber. It is level beside it, to one side of it or the other, so that a flat bunch is a flat sheet. */
export function standsBeside({ stands, toTip }: Fuzz, { tangent, side, along, on }: BarbulePlace, random: () => number, { out, way }: BarbulePose): boolean {
  stands.push(on);
  const up = squareTo(tangent);
  const [s, c] = sinCos(LEVEL_DEG * (2 * random() - 1) * DEG_TO_RAD);
  writeCombined(out, up, s, cross(tangent, up), side * c);
  const [ls, lc] = sinCos((OPENS_DEG[0] + (OPENS_DEG[1] - OPENS_DEG[0]) * along + OPENS_BY_DEG * random()) * DEG_TO_RAD);
  writeCombined(way, tangent, toTip * lc, out, ls);
  return true;
}

/** Moves a barbule's points out of the armature and of what is on it. */
export function movedOut({ clear, toFront }: Fuzz, points: Float64Array): void {
  if (toFront) turnRound(points, clear.zone_mm);
  barbuleClear(clear, points, BARBULE_RADIUS_MM);
  if (toFront) turnRound(points, clear.zone_mm);
}
