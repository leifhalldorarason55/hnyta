/**
 * The tie_in operation, for a bunch of fibers that is bound by its middle: the
 * tips stand free in front of the turns and the butts behind them, and nothing
 * is cut. A step with a `buttLength` ties one in. A later wing_case folds the
 * butts over the body and makes legs of the tips (wingbutts.ts). A bunch whose
 * butts end under the thread is made in tiein.ts.
 *
 * WHAT IT MAKES
 * A TieInResult for the tips, with a second one in it, `butts`, for the other
 * end. The two are the same fibers, and share the turns and the surface after
 * them. A tip's fiber begins where the turns do, at the rear, and goes under
 * them to the front. A butt's begins at that same point and goes to the rear.
 * So the two meet under the thread, and no fiber is drawn twice.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - M1. The two edges. `station` is the edge the tips leave the turns over, as
 *   for any bunch (tiein.ts, B1), and `tagTo`, behind it, is where the butts
 *   leave what they lie on. Between the two the fibers are on the armature.
 * - M2. The turns. They are BIND_PITCH of the thread's widths apart, as in every
 *   bind, and go forward to `station`. They begin where the thread hangs, if
 *   that is more than a width of the thread in front of `tagTo` and leaves room
 *   for a turn between it and the station, and else at `tagTo`. So the thread
 *   goes straight on from the step before, and leaves no strip bare that is
 *   narrower than itself. On the Pheasant Tail Nymph it hangs 5.80 mm behind the
 *   eye, a width in front of the abdomen, and makes 22.1 turns from the abdomen
 *   forward to 2.54. A body that ends at `tagTo` lies on them there.
 * - M3. What the fibers lie on. They lie on the top of the armature, side by
 *   side and one layer deep, touching. Where what is under them steps down they
 *   come down with it, as a tail's butts do that are bound along (tail.ts, T8).
 *   Where the end of a wire is bound under the hook the turns go over that
 *   (bind.ts, overWire).
 * - M4. How long. `length` is how much of the longest tip stands free, and
 *   `buttLength` how much of the longest butt does, each from its own edge along
 *   the fiber. The others are up to TIE_IN_VARIES shorter. The tips are the
 *   nymph's 6.35 to 6.67 mm, and laid flat the longest ends one length of the
 *   bead past the eye. Its butts are 5.95 to 6.44. Without a `length` a fiber is
 *   the middle of what the material comes in from its tip to `tagTo`. The butts
 *   are not counted against how long the material comes, as a tail's are not:
 *   with them the nymph's fibers are 16.5 mm from end to end, where the library
 *   has 14 at the most.
 * - M5. The tips stand up steeply, TIPS says how, and fan out a little, so they
 *   are over the bead and clear of it. The butts rise less, as BUTTS says, and
 *   lie back over the body behind them.
 * - M6. How wide. The butt is the thick end of a fiber. Here a butt is drawn
 *   BUTTS_WIDER times as wide as its tip, which is by eye beside the owner's
 *   reference video. It is the fiber's own width under the thread, and gets that
 *   wide on the way from the turns to `tagTo`, where the butts spread to lie side
 *   by side again. The colours run along the whole fiber, so the butts are the
 *   dark end and the tips the light one.
 * - M7. The barbules. A tip has those of any tied-in fiber. A butt has BUTTS_FUZZ
 *   of them, and none within BUTTS_CLEAR_MM of its edge. They point to the
 *   fiber's tip all along it, so on the butts they point to the turns.
 * - M8. What it leaves. `over` and `below` are as a bunch's are (tiein.ts, B7).
 *   From the turns to `tagTo` the surface is as high as the butts. In front of
 *   the station and behind `tagTo` nothing changes.
 *
 * WHERE IT IS HELD
 * Its station is moved back where it leaves less than ROOM_WIDTHS widths of the
 * thread between it and a bead, for the turns that tie the wing case down go
 * there. That is the runner's to do (seating.ts, seatWaist).
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library or is no bundle of fibers, no
 *   thread was laid before the step or what is given for it is none, `count` is
 *   not a whole number from 1 up to MAX_BUNCH_FIBERS, or so many do not fit side
 *   by side: as in tiein.ts.
 * - `pointing` is not "front". Only that way round is built.
 * - `station` or `tagTo` is no station, there is no `tagTo`, or not room for one
 *   turn between the two.
 * - `length` or `buttLength` is not more than nothing. The longest fiber from its
 *   tip to `tagTo` is longer than the longest the material comes in, or its butt
 *   alone is.
 * - A tip would be shorter than LEAST_FREE_MM.
 * - `under` is not a profile the armature could have, or is not round somewhere
 *   from `station` to `tagTo`.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { BIND_PITCH, checkCount, drawnTightOver, isStation, nearerDown, overWire, pinningWidth, sideBySide, undersideOf, type Lies, type UnderHook } from "./bind";
import { clearOf, laidClear, turnedRound } from "./clear";
import { barbulesOf, barbulesOn, FIBER_TIP, fiberBundleNamed, ownShade, roomFor, shadeAt, type FiberBundle, type FiberMaterial } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, highestBetween, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { comingDown } from "./tail";
import { CLEAR_MM, CROWDED_MM, DEFAULT_TIE_IN_COUNT, endsAt, FREE_PIECES, LEAST_FREE_MM, lengthIn, LOOSE, movedOut, ROOT_DEPTH, standsAt, standsBeside, TIE_IN_VARIES, tooLong, type TieInParams, type TieInResult } from "./tiein";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { put3, type Vec3 } from "./vec3";
import { threadWrap } from "./wrap";

/** How many widths of the thread there are at least between a bead and the tips: room for the turns that tie a wing case down (wingcase.ts, COLLAR_TURNS). */
export const ROOM_WIDTHS = 2;

/** How high over its place the bunch is held before it is laid there, in millimetres. That is lower than HELD_UP of its length (tiein.ts), for its tips stand up already, and came down from outside a low and wide picture. */
const HELD_OVER_MM = 1.2;

/** How much wider than its tip a butt is drawn (M6). */
export const BUTTS_WIDER = 1.35;

/** The share of a tip's barbules that a butt has, and how far from the edge the butts leave over the first of them stands, in millimetres (M7). */
const BUTTS_FUZZ = 0.7;
const BUTTS_CLEAR_MM = 0.35;

/** How one of the two ends stands (M5): how steeply its fibers rise where they leave and at their ends, and how far one may be to either side of that, how far the outermost lean out to their own side, and how far any may besides, all in degrees. */
interface Stance {
  readonly rises: readonly [leaving: number, end: number];
  readonly risesBy: number;
  readonly fans: number;
  readonly fansBy: number;
}
const TIPS: Stance = { rises: [36, 22], risesBy: 4, fans: 7, fansBy: 3 };
const BUTTS: Stance = { rises: [20, 7], risesBy: 2, fans: 3.5, fansBy: 1.5 };

/** How far past its edge a fiber has bent to that, in millimetres. */
const BEND_UP_MM = 0.8;

/** The longest piece a fiber is drawn in under the thread, in millimetres, and how far it comes down for each it goes along (M3). */
const UNDER_PIECE_MM = 0.2;
const DOWN = 0.2;

/** How far behind `tagTo` the surface is looked at for the edge the butts leave over, in millimetres. */
const EDGE_MM = 0.12;

/** The streams of random numbers a bunch draws from, apart from the fibers' own: the lengths of its tips and of its butts, the barbules of an end, and all else of its butts. */
const TIP_LENGTHS = 3_000_000;
const BUTT_LENGTHS = 7_000_000;
const BARBULES = 5_000_000;
const BUTT_END = 8_000_000;

/** One free end of the bunch, seen the way it points. */
interface End {
  readonly toFront: boolean;
  /** Where along the zone its fibers leave, how far from the axis, and at which angles from the top. */
  readonly station: number;
  readonly leaves_mm: number;
  readonly around: Float64Array;
  /** How thick a fiber is, and whether it gets thinner to its end. */
  readonly radius_mm: number;
  readonly tapers: boolean;
  /** How long each is, free. */
  readonly lengths: readonly number[];
  readonly stance: Stance;
  /** A fiber's points before it leaves, from the first under the thread on, in the armature's own coordinates: each with how thick the fiber is there, and how far it is before the edge along the zone. */
  readonly before: (fiber: number) => readonly { readonly at: Vec3; readonly radius_mm: number; readonly before_mm: number }[];
  /** How far along the whole fiber, from its butt, a place is that far past the edge, or before it where it is less than 0. */
  readonly alongAt: (fiber: number, past_mm: number) => number;
  /** The share of its barbules it has, and how far past the edge the first may stand. */
  readonly fuzz: number;
  readonly clear_mm: number;
}

/** The fibers of one end, and what a TieInResult says of them. */
function endOf(end: End, geometry: ArmatureGeometry, under: RadiusProfile, material: FiberMaterial, shades: readonly number[], seed: number): Pick<TieInResult, "fibers" | "stands" | "leavesAt" | "around" | "leaves_mm" | "station" | "pointing" | "length_mm"> {
  const { toFront, station, leaves_mm, around, radius_mm, lengths, stance } = end;
  const zone_mm = geometry.tyingZone.length_mm;
  const pointing = toFront ? "front" : "rear";
  const seen = toFront ? 1 - station : station;
  const clear = clearOf(geometry, toFront ? turnedRound(under) : under, seen, pointing);
  const count = around.length;
  const leavesAt = end.before(0).length;
  const barbs = roomFor(count, leavesAt + FREE_PIECES + 1);
  const middle = (count - 1) / 2;
  for (let j = 0; j < count; j++) {
    const random = randomFrom(childSeed(seed, j));
    const [s, c] = sinCos(around[j]!);
    const rises = stance.risesBy * (2 * random() - 1);
    const fans = sinCos((stance.fans * (middle > 0 ? (j - middle) / middle : 0) + stance.fansBy * (2 * random() - 1)) * DEG_TO_RAD)[0];
    const free_mm = lengths[j]!;
    let p = barbs.starts[j]!;
    const put = (at: Vec3, past_mm: number, thick_mm: number): void => {
      put3(barbs.positions, p, at);
      const along = end.alongAt(j, past_mm);
      barbs.radii_mm[p] = thick_mm;
      barbs.along[p] = along;
      barbs.shade[p] = shadeAt(along, shades[j]!);
      barbs.depth[p] = past_mm < 0 ? 1 : ROOT_DEPTH * Math.max(0, 1 - past_mm / CROWDED_MM);
      p++;
    };
    for (const { at, radius_mm: thick_mm, before_mm } of end.before(j)) put(at, -before_mm, thick_mm);
    let at: Vec3 = [seen * zone_mm, leaves_mm * c, leaves_mm * s];
    put(toFront ? [zone_mm - at[0], at[1], at[2]] : at, 0, radius_mm);
    let gone_mm = 0;
    for (let k = 1; k <= FREE_PIECES; k++) {
      const next_mm = free_mm * endsAt(k);
      at = laidClear(at, standsAt((gone_mm + next_mm) / 2, free_mm, [1, 0, 0], stance.rises, BEND_UP_MM, rises, fans), next_mm - gone_mm, radius_mm, clear);
      gone_mm = next_mm;
      const share = gone_mm / free_mm;
      put(toFront ? [zone_mm - at[0], at[1], at[2]] : at, gone_mm, end.tapers ? radius_mm * (1 - (1 - FIBER_TIP) * share * share) : radius_mm);
    }
  }
  const stands: number[] = [];
  const free_mm = heldOf(barbs.positions, leavesAt) + end.clear_mm;
  const barbules = barbulesOn(barbs, barbulesOf(material, LOOSE), free_mm, childSeed(seed, BARBULES), { stands, clear, toFront, toTip: end.tapers ? 1 : -1 }, standsBeside, movedOut, end.fuzz);
  return { fibers: { barbs, barbules }, stands: Float64Array.from(stands), leavesAt, around, leaves_mm, station, pointing, length_mm: Math.max(...lengths) };
}

/** How long the longest of a bunch's fibers is from its first point to where it leaves. The middle ones are the shortest, for the others may spread on the way, so it is that of the first. */
function heldOf(positions: Float32Array, leavesAt: number): number {
  let held_mm = 0;
  for (let p = 1; p <= leavesAt; p++) {
    const [x, y, z] = [positions[3 * p]! - positions[3 * p - 3]!, positions[3 * p + 1]! - positions[3 * p - 2]!, positions[3 * p + 2]! - positions[3 * p - 1]!];
    held_mm += Math.sqrt(x * x + y * y + z * z);
  }
  return held_mm;
}

/** The step's two edges, or the reason it has none. */
function edgesOf({ station, tagTo, pointing }: TieInParams, zone_mm: number, width_mm: number): { readonly from: number; readonly to: number } {
  if (!isStation(station)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  if (tagTo === undefined) throw new Error("a bunch with a buttLength is bound from its station to a tagTo, and its butts are left free past that: give it one");
  if (!isStation(tagTo)) throw new Error(`tagTo is a station from 0 to 1, got ${shown(tagTo)}`);
  if (pointing !== "front") throw new Error(`a bunch with a buttLength points to the "front", got ${shown(pointing)}: the other way round is not built`);
  const least_mm = (BIND_PITCH + 1) * width_mm;
  if (!((tagTo - station) * zone_mm >= least_mm)) {
    throw new Error(`the bunch is bound from its station to tagTo behind it, and one turn of thread takes ${figure(least_mm)} mm: from ${figure(station)} to ${figure(tagTo)} there are ${figure((tagTo - station) * zone_mm)} mm`);
  }
  return { from: station, to: tagTo };
}

/** The stations the step holds the bunch on, front first. Refused without a thread to bind it with, and where it has no room for a turn. */
export const waistHold = (params: TieInParams, geometry: ArmatureGeometry, materials: MaterialLibrary, thread: string | undefined): { readonly from: number; readonly to: number } =>
  edgesOf(params, geometry.tyingZone.length_mm, pinningWidth(thread, materials, "fibers are tied in"));

/**
 * Ties a bunch of fibers in by its middle: its tips, its butts, the turns that
 * bind it, and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, where the step's fibers are looked up by their id, and the
 * id of the thread they are bound with: the last one laid before the step, or
 * undefined if none was. `under` is the surface before the step as it is on top,
 * `hangs_mm` where along the zone that thread hangs, if anyone knows (M2), and
 * `underHook` what stands out under the hook alone (M3).
 */
export function waistTieIn(
  params: TieInParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  hangs_mm?: number,
  underHook?: UnderHook,
): TieInResult & { readonly butts: TieInResult } {
  const material = fiberBundleNamed(params.material, materials, "tie_in ties in fiber bundles and wire so far");
  const width_mm = pinningWidth(thread, materials, "fibers are tied in");
  checkProfile(under, geometry);
  const { count = DEFAULT_TIE_IN_COUNT } = params;
  checkCount(count);
  const zone_mm = geometry.tyingZone.length_mm;
  const edges = edgesOf(params, zone_mm, width_mm);
  const last = under.radii_mm.length - 1;
  const [front, rear] = [sampleAtOrBefore(edges.from, last), sampleAtOrAfter(edges.to, last)];
  checkRound(under, front, rear, "the fibers", "A tie_in is built on a round surface only: fibers laid on a flat are not built yet");

  // M2: where the turns begin. The first lies where the thread hangs.
  const hung = ((hangs_mm ?? zone_mm) + width_mm / 2) / zone_mm;
  const begins = hung < edges.to - width_mm / zone_mm && (hung - edges.from) * zone_mm >= (BIND_PITCH + 1) * width_mm ? hung : edges.to;
  const [front_mm, begins_mm, rear_mm] = [edges.from * zone_mm, begins * zone_mm, edges.to * zone_mm];

  // M4: how long each end is.
  const [shortest_mm, longest_mm] = material.fiberLength_mm;
  const held_mm = rear_mm - front_mm;
  const tips_mm = params.length ? lengthIn(params.length, zone_mm, "length") : (shortest_mm + longest_mm) / 2 - held_mm;
  const butts_mm = lengthIn(params.buttLength!, zone_mm, "buttLength");
  if (!(tips_mm + held_mm <= longest_mm)) throw new Error(tooLong(params.material, tips_mm, held_mm, longest_mm));
  if (!(butts_mm <= longest_mm)) throw new Error(`the butts are to stand ${figure(butts_mm)} mm free, and ${shown(params.material)} comes no longer than ${figure(longest_mm)} mm`);
  if (!(tips_mm * (1 - TIE_IN_VARIES) >= LEAST_FREE_MM)) {
    throw new Error(`the tips would stand ${figure(tips_mm)} mm free, or up to ${100 * TIE_IN_VARIES} percent less, and ${LEAST_FREE_MM} mm is the least; ${params.length ? "give them a longer length" : "move tagTo nearer to the station"}`);
  }
  const lengthsOf = (whole_mm: number, stream: number): number[] => {
    const longer = Array.from({ length: count }, (_, j) => randomFrom(childSeed(childSeed(seed, stream), j))());
    const most = Math.max(...longer);
    return longer.map((each) => whole_mm * (1 - TIE_IN_VARIES * (most - each)));
  };
  const [tipLengths, buttLengths] = [lengthsOf(tips_mm, TIP_LENGTHS), lengthsOf(butts_mm, BUTT_LENGTHS)];
  const wholeOf = (j: number): number => tipLengths[j]! + held_mm + buttLengths[j]!;

  // M3: what the fibers lie on, and how they lie side by side on it.
  const rests_mm = comingDown(under.radii_mm.subarray(front, rear + 1), (DOWN * zone_mm) / last);
  const restAt = (x_mm: number): number => {
    const at = Math.min(rear, Math.max(front, (x_mm / zone_mm) * last)) - front;
    const i = Math.min(rests_mm.length - 2, Math.floor(at));
    return rests_mm[i]! + (rests_mm[i + 1]! - rests_mm[i]!) * (at - i);
  };
  const radius_mm = material.fiberRadius_mm;
  const middle = (count - 1) / 2;
  const roundBy = (apart: number): Float64Array => Float64Array.from({ length: count }, (_, j) => (j - middle) * apart);
  const apart = sideBySide(count, rests_mm.reduce((least, each) => Math.min(least, each)), radius_mm);
  const around = roundBy(apart);
  const placed = (x_mm: number, angle: number, thick_mm: number): Vec3 => {
    const [s, c] = sinCos(angle);
    const off_mm = restAt(x_mm) + thick_mm;
    return [x_mm, off_mm * c, off_mm * s];
  };

  const shades = Array.from({ length: count }, (_, j) => ownShade(randomFrom(childSeed(childSeed(seed, BUTT_END), count + j))));
  const underPieces = Math.ceil((begins_mm - front_mm) / UNDER_PIECE_MM);
  const tips = endOf(
    {
      toFront: true,
      station: edges.from,
      leaves_mm: restAt(front_mm) + radius_mm,
      around,
      radius_mm,
      tapers: true,
      lengths: tipLengths,
      stance: TIPS,
      before: (j) =>
        Array.from({ length: underPieces }, (_, k) => {
          const before_mm = (begins_mm - front_mm) * (1 - k / underPieces);
          return { at: placed(front_mm + before_mm, around[j]!, radius_mm), radius_mm, before_mm };
        }),
      alongAt: (j, past_mm) => (buttLengths[j]! + held_mm + past_mm) / wholeOf(j),
      fuzz: 1,
      clear_mm: CLEAR_MM,
    },
    geometry,
    under,
    material,
    shades,
    seed,
  );
  // M6: from the turns to their edge the butts spread and get as wide as they are.
  const wide_mm = BUTTS_WIDER * radius_mm;
  const edge_mm = Math.max(highestBetween(under, edges.to, Math.min(1, edges.to + EDGE_MM / zone_mm)), restAt(rear_mm));
  const spread = roundBy(sideBySide(count, edge_mm, wide_mm));
  const wayOut_mm = rear_mm - begins_mm;
  const outPieces = Math.max(1, Math.ceil(wayOut_mm / UNDER_PIECE_MM));
  const butts = endOf(
    {
      toFront: false,
      station: edges.to,
      leaves_mm: edge_mm + wide_mm,
      around: spread,
      radius_mm: wide_mm,
      tapers: false,
      lengths: buttLengths,
      stance: BUTTS,
      before: (j) =>
        wayOut_mm > 0
          ? Array.from({ length: outPieces }, (_, k) => {
              const share = k / outPieces;
              const thick_mm = radius_mm + (wide_mm - radius_mm) * share;
              return { at: placed(begins_mm + wayOut_mm * share, around[j]! + (spread[j]! - around[j]!) * share, thick_mm), radius_mm: thick_mm, before_mm: wayOut_mm * (1 - share) };
            })
          : [{ at: placed(rear_mm - UNDER_PIECE_MM / 2, around[j]!, radius_mm), radius_mm, before_mm: UNDER_PIECE_MM / 2 }],
      alongAt: (j, past_mm) => (buttLengths[j]! - past_mm) / wholeOf(j),
      fuzz: BUTTS_FUZZ,
      clear_mm: BUTTS_CLEAR_MM,
    },
    geometry,
    under,
    material,
    shades,
    childSeed(seed, BUTT_END),
  );

  // M2, M8: the turns. They are wound over the round surface that holds the fibers, which gives the surface they leave, and then drawn tight.
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  const toFirst = sampleAtOrAfter(begins, last);
  for (let i = front; i <= toFirst; i++) laid.radii_mm[i] = laid.cornerRadii_mm[i] = rests_mm[i - front]! + 2 * radius_mm;
  const turns = (begins_mm - front_mm - width_mm) / (BIND_PITCH * width_mm);
  const round = threadWrap({ material: thread!, from: begins, to: edges.from, turns }, geometry, laid, seed, materials);
  const near = width_mm / 2 / zone_mm;
  const half = sinCos((Math.PI * round.totalTurns) / (round.geometry.segmentCount - 1));
  /** Beside the fibers a turn lies on the highest there is under its width, and over a wire that is bound under the hook. */
  const lies = (x_mm: number, off_mm: number, facing: number): Lies => {
    const [from, to] = [Math.max(edges.from, x_mm / zone_mm - near), Math.min(begins, x_mm / zone_mm + near)];
    const rest_mm = restAt(x_mm);
    const beside_mm = highestBetween(under, from, to);
    return { rest_mm, beside_mm: underHook ? overWire(beside_mm, highestBetween(underHook.heights, from, to), underHook.radius_mm, nearerDown(-facing, half)) : beside_mm, over_mm: off_mm - (rest_mm + 2 * radius_mm) };
  };
  const bunch_rad = middle * apart;
  const wrap = { ...round, geometry: drawnTightOver(round.geometry, lies, radius_mm, bunch_rad) };
  // From the turns to their edge the butts lie on what is there.
  const over = { radii_mm: Float64Array.from(wrap.over.radii_mm), cornerRadii_mm: Float64Array.from(wrap.over.cornerRadii_mm) };
  for (let i = toFirst; i <= last && i / last < edges.to; i++) {
    const top_mm = rests_mm[i - front]! + 2 * wide_mm;
    if (top_mm > over.radii_mm[i]!) over.radii_mm[i] = over.cornerRadii_mm[i] = top_mm;
  }
  const shared = {
    material: params.material,
    wrap,
    span: { from: edges.from, to: begins },
    held_mm: [0, HELD_OVER_MM, 0] as Vec3,
    over,
    below: undersideOf(under, over, wrap.over, highestBetween(under, edges.from, edges.to), radius_mm, bunch_rad),
  };
  return { ...shared, ...tips, butts: { ...shared, ...butts } };
}
