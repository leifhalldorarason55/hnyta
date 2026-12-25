/**
 * The fibers of a fiber_wrap: a band of them wound side by side round the
 * body shell (shell.ts), turn after turn. The shell is the solid under them
 * and the surface later steps lie on, and is not changed by them.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - A1. The band. With `count` it is flat and has that many fibers side by
 *   side. The way from one turn of the band to the next is the pitch, which is
 *   the span over `turns`, and a little more past its start (A2). Where so many
 *   fibers are thinner than the pitch, each is drawn wider, by as much as that
 *   takes and up to FLATTENS times: a fiber pulled tight flattens out, and what
 *   is under a band of a few fibers is not seen between them. Where that is not
 *   enough the turns stand apart.
 *   Without `count` there are as many fibers as it takes for one turn to reach
 *   the next. A flat band needs the pitch by a fiber's diameter. In a twisted
 *   one the fibers lie partly over each other, so it needs more: a rope of
 *   STRANDS fibers for each ROPE_COVERS fiber radii (A4). Both are rounded up,
 *   and there are at least MIN_BAND_FIBERS and at most MAX_BAND_FIBERS.
 *   On the Pheasant Tail Nymph the pitch is 0.66 mm, a fiber is 0.08 mm thick
 *   and the step has 8 of them, so each is drawn 9 percent wider.
 * - A2. The way it goes. Every fiber goes round `turns` times, the way
 *   `direction` says, at an even pace along the axis from `from` to `to`.
 *   "standard", and a step that does not say, is the thread's way (types.ts,
 *   FRAMES). "counter" is its mirror, barbule for barbule: the Pheasant Tail
 *   Nymph's abdomen goes that way, and its rib the thread's, so the wire
 *   crosses every fiber. The first of them, or the first rope, starts on top,
 *   and the others evenly spaced round the armature from it. So the band starts
 *   and stops square to the axis, at the shell's two ends. A point's `u` is
 *   the shell's `u` at the point's own place along the axis. So fibers and
 *   shell can be cut at one place.
 *   A band with a `count` starts closer: it goes half as fast along the axis for
 *   the first STARTS_FOR of a turn, is at the pace of the rest after STARTED,
 *   and goes that much faster than an even one from there on, 5 percent on the
 *   nymph (pace.ts). A body's
 *   end is drawn round and goes on past where the step starts it, down to the
 *   armature (front.ts), so the way over it is up to twice as long as along the
 *   axis. A few fibers at an even pace stood apart there, and what is under them
 *   showed as dark stripes. A tier lays the first turn partly over itself too.
 * - A3. The height. The shell's radius is the body's outer radius (shell.ts,
 *   S2), so the fibers lie in its surface and not a layer above it: a fiber's
 *   middle is between a tenth of its radius and 1.2 times its radius over the
 *   shell. The outside of a barb is never more than MAX_OVER_SHELL_MM over
 *   the highest the shell is between the points before and after. A fiber too
 *   thick for that lies with its middle on the shell, as low as one can.
 *   Between two points a fiber is drawn straight, and so dips toward the axis
 *   by the sagitta. The points are close enough for that to be no more than
 *   the height of the lowest middle: a tenth of the fiber's radius, 0.004 mm
 *   on the nymph. So no fiber's middle goes into the shell. A body so thick
 *   that a turn would need more points than POINTS_PER_TURN allows, 7.5 mm for
 *   the pheasant tail, has its lowest middles that much higher instead.
 * - A4. `twistFibers`. A twisted band is ropes of STRANDS fibers that wind
 *   round each other, TWISTS_PER_TURN times for each turn round the body, a
 *   little faster and slower along the way. So the fibers cross over and
 *   under, and the turns read as ridges. Each rope has a place of its own in
 *   its twist to start from. In the furrow between two ropes a sliver of the
 *   shell can show, up to half a fiber wide. A band that is not twisted lies
 *   flat, each fiber beside the next at a height of its own, and hides the
 *   shell.
 * - A5. Its colour. The fibers are tied in by their tips at `from` and wound
 *   toward their roots, so a body is lighter where it starts and darker where
 *   it ends. What shows is from WOUND_ALONG[0] to [1] of a fiber's length:
 *   the tips are tied in and the butts cut off. Each fiber lies to one side
 *   of the ramp or the other as a loose one does (F4), and has nothing of that
 *   in common with the rest of its rope: ropes in shades of their own showed
 *   as broad stripes, once in every turn. Their length is not checked against
 *   the library's: a fiber that goes round the nymph's abdomen 9 times is
 *   32 to 33 mm long, and its pheasant tail comes in 10 to 14 mm.
 * - A6. The barbules stand on the outer half of the fibers, to either side of
 *   them. Each turn lies on most of the barbules of the one before, so only a
 *   share of FREE stands out. They lean along their fiber by up to 45 degrees,
 *   more of them back toward its tip than forward. On a flat band they lean
 *   well over onto the neighbours. Twisting turns them up, so there they lean
 *   over by 31 degrees at most, and most of them back toward `from`. Where a
 *   strand is low in its rope its barbules are caught between the others and
 *   not made: a third of them. In a band with a `count` they stand up too, and
 *   lean over by up to 42 degrees: a few fibers that are counted out are laid
 *   on side by side, not pressed together, and a body of them is as rough as a
 *   twisted one. A share of COUNTED_FREE of them stands out, for no fiber of
 *   the same band lies on another's. They stand in tufts, TUFTS_PER_TURN to a turn
 *   of a rope, so the body's outline is uneven. None goes into the shell.
 *
 * A LARGE STEP IS THINNED
 * One step makes at most MAX_BAND_SEGMENTS pieces of fiber, or one fiber if
 * even that needs more. A step of so many turns that its band would need more
 * is wound with fewer fibers, and shows more of the shell. A step the shell
 * accepts is never refused for its fibers. How many there are is settled on the
 * shell as it lies on the surface the step finds (bandOf), before the same
 * fibers are tied in under its start: that may make the shell a little
 * thicker, and its turns a few points longer than was reckoned with.
 */
import { profileRadiusAt } from "./armature";
import { barbulesOf, barbulesOn, goingRound, ownShade, roomFor, shadeAt, write, type BarbulePlace, type BarbulePose, type FiberBand, type FiberBundle, type FiberMaterial } from "./fibers";
import { alongAt, EVEN_PACE, type BandPace } from "./pace";
import { childSeed, randomFrom } from "./seed";
import { highestBetween } from "./surface";
import { sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { addScaled, normalize } from "./vec3";

/** The fewest and the most fibers side by side in a band (A1). Both are whole ropes. */
export const MIN_BAND_FIBERS = 6;
export const MAX_BAND_FIBERS = 48;

/** The most pieces of fiber in one step, unless a single fiber needs more. */
export const MAX_BAND_SEGMENTS = 50_000;

/** The most a fiber of a band with a `count` flattens out as it is pulled tight, in its own widths (A1). */
export const FLATTENS = 1.25;

/** How much of an even pace along the axis a band with a `count` starts at, for how many turns it keeps to that, and after how many it is up to the pace of the rest (A2). */
const STARTS_AT = 0.5;
const STARTS_FOR = 0.7;
const STARTED = 1;

/** The most a barb reaches over the shell, in millimetres (A3). A rib of fine wire still stands proud of it. */
export const MAX_OVER_SHELL_MM = 0.1;

/** How many fibers wind round each other in a twisted band, and how many times in one turn round the body (A4). */
const STRANDS = 3;
const TWISTS_PER_TURN = 1.3;

/** The twist runs ahead and falls behind by up to this share of a twist, over WANDER times a turn (A4). */
const TWIST_WANDER = 0.15;
const WANDER = 0.37;

/** A strand goes this far to either side of its rope's middle, in fiber radii (A4). */
const STRAND_ASIDE = 1.45;

/** How much of the body one rope covers, in fiber radii (A4). */
const ROPE_COVERS = 4;

/** The most of its even pace along the axis a strand gives up to its twist, so it always goes forward (A2). */
const MOST_BACKWARD = 0.6;

/** The most a strand goes to either side, as a share of the span: only for a step of a fraction of a turn. */
const MOST_ASIDE = 0.1;

/** The lowest middle and the most a fiber lies above that, in fiber radii (A3). */
const LOWEST = 0.1;
const RISE = 1.1;

/** The part of a fiber that shows, from `from` to `to`, 0 at its root and 1 at its tip (A5). */
const WOUND_ALONG: readonly [atFrom: number, atTo: number] = [0.63, 0.25];

/** The depth of the lowest strand of a rope, and of the lowest fiber of a flat band. A strand deeper than BURIED carries no barbules (A6). */
const ROPE_DEPTH = 0.9;
const BURIED = 0.78;
const FLAT_DEPTH = 0.3;

/** The share of a wound fiber's barbules that are not caught under the next fibers (A6). More than this hides the fibers they stand on. */
const FREE = 0.13;

/** How far a barbule leans over to its side for each part it stands out, at most: 1 is half way over (A6). The less, the further the fuzz stands out of the body. */
const TWISTED_LEAN = 0.3;
const FLAT_LEAN = 3;

/** The same two for a band whose fibers are counted (A6). */
const COUNTED_FREE = 0.2;
const COUNTED_LEAN = 0.6;

/** How far all of a twisted or a counted band's barbules are swept back toward `from`, and how far a barbule leans along its fiber, from back toward the tip to forward, for each part it stands out (A6). */
const SWEPT_BACK = 0.3;
const ALONG: readonly [back: number, forward: number] = [-1, 0.4];

/** How many tufts a rope's barbules make in one turn round the body (A6). No whole number, so the tufts of one turn do not lie beside those of the next. */
const TUFTS_PER_TURN = 1.7;

/** The fewest and the most points in one turn of a fiber. */
const POINTS_PER_TURN: readonly [fewest: number, most: number] = [16, 96];

/** The streams of random numbers a band draws from, apart from the fibers' own. */
const ROPES = 1_000_000;
const BARBULES = 2_000_000;
const TUFTS = 3_000_000;

const TWO_PI = 2 * Math.PI;

/** What the fibers need to know of the shell they lie on. */
export interface Band {
  /** The shell's two stations as built, in the order the step gives them. */
  readonly from: number;
  readonly to: number;
  readonly turns: number;
  readonly twist: boolean;
  /** How many fibers the step asks for, side by side in a flat band (A1). */
  readonly asked?: number | undefined;
  /** Which way round it goes (surface.ts, senseOf). */
  readonly sense: 1 | -1;
  /** The surface the shell leaves. Between the two stations it is the shell's own outline. */
  readonly over: RadiusProfile;
}

/** How each fiber of a band is cut into pieces, which is the same for all of them. */
interface Cut {
  /** How far a strand goes to either side of its rope's middle, as a share of the span, and over how much of it that is given up at either end (A4). */
  readonly aside: number;
  readonly ending: number;
  /** How far from the axis a fiber may lie, and how many points a turn has for it (A3). */
  readonly widest_mm: number;
  readonly perTurn: number;
  readonly pieces: number;
}

function cutOf({ from, to, turns, twist, over }: Omit<Band, "sense">, zone_mm: number, radius_mm: number): Cut {
  const span_mm = Math.abs(to - from) * zone_mm;
  // A4: how far a strand goes to either side of its rope's middle, as a share of the span. Its fastest sideways pace is what the
  // twist gives it. At an end of the band there is no room beside the middle: there the strand is as far ahead or behind round
  // the armature instead, and the one goes over into the other in the turn next to the end, or in half the span.
  const fastest = TWO_PI * TWISTS_PER_TURN * turns * (1 + (TWO_PI * TWIST_WANDER * WANDER) / TWISTS_PER_TURN);
  const aside = twist ? Math.min((STRAND_ASIDE * radius_mm) / span_mm, MOST_BACKWARD / fastest, MOST_ASIDE) : 0;
  const ending = Math.min(0.5, 1 / turns);
  // A3: enough points in a turn for a chord to dip no more than the lowest middle is high.
  // The dip is r (1 - cos(half the angle between two points)), which is less than r angle^2 / 8.
  const widest_mm = highestBetween(over, Math.min(from, to), Math.max(from, to)) + (LOWEST + RISE) * radius_mm;
  const [fewest, most] = POINTS_PER_TURN;
  const perTurn = Math.min(most, Math.max(fewest, Math.ceil(TWO_PI * Math.sqrt(widest_mm / (8 * LOWEST * radius_mm)))));
  return { aside, ending, widest_mm, perTurn, pieces: Math.ceil(perTurn * turns * (1 + aside / ending)) };
}

/** How a band with a `count` goes that goes round so often. */
function paceOf(turns: number): BandPace {
  // A band too short for that gives half its turns to its start.
  const less = Math.min(1, turns / (2 * STARTED));
  const [slow, risen] = [less * STARTS_FOR, less * STARTED];
  return { starts: STARTS_AT, slow, risen, pace: STARTS_AT + ((1 - STARTS_AT) * turns) / (turns - (slow + risen) / 2) };
}

/** How many fibers a strand's rope has, and how much of the body one rope covers, in fiber radii. A fiber that is not twisted is a rope of its own. */
const ropesOf = (twist: boolean): readonly [each: number, covers: number] => (twist ? [STRANDS, ROPE_COVERS] : [1, 2]);

/** The fibers that are wound on a shell: how many side by side and how wide each is drawn (A1), and which part of them (A5). */
export function bandOf(band: Omit<Band, "sense">, geometry: ArmatureGeometry, material: FiberMaterial): FiberBand {
  const zone_mm = geometry.tyingZone.length_mm;
  const { asked } = band;
  const pace = asked === undefined ? EVEN_PACE : paceOf(band.turns);
  const pitch_mm = (Math.abs(band.to - band.from) * zone_mm) / band.turns;
  const radius_mm = material.fiberRadius_mm * (asked === undefined ? 1 : Math.min(FLATTENS, Math.max(1, (pitch_mm * pace.pace) / (2 * asked * material.fiberRadius_mm))));
  // In whole ropes if they are twisted.
  const [each, covers] = ropesOf(band.twist);
  const wanted = asked ?? each * Math.min(MAX_BAND_FIBERS / each, Math.max(MIN_BAND_FIBERS / each, Math.ceil(pitch_mm / (covers * radius_mm))));
  const count = Math.max(1, Math.min(wanted, Math.floor(MAX_BAND_SEGMENTS / cutOf(band, zone_mm, radius_mm).pieces)));
  return { count, radius_mm, along: WOUND_ALONG, shaded: true, ...(asked !== undefined && { pace }) };
}

/** The fibers wound on a shell, as many and as wide as bandOf says. The shell's step is already checked, and so is the material. */
export function woundFibers(band: Band, { count, radius_mm }: Pick<FiberBand, "count" | "radius_mm">, geometry: ArmatureGeometry, material: FiberMaterial, seed: number): FiberBundle {
  const { from, to, turns, twist, asked, sense, over } = band;
  const zone_mm = geometry.tyingZone.length_mm;
  const [each] = ropesOf(twist);
  // A2: a band with a `count` starts closer.
  const paced = asked === undefined ? undefined : paceOf(turns);
  /** The station a share of the way from `from` to `to`, exactly at both. */
  const stationAt = (share: number): number => (share === 1 ? to : from + (to - from) * share);
  const { aside, ending, widest_mm, perTurn, pieces } = cutOf(band, zone_mm, radius_mm);
  // A3: the lowest middle, and how far above that one may lie.
  const lowest_mm = Math.max(LOWEST * radius_mm, (widest_mm * TWO_PI * TWO_PI) / (8 * perTurn * perTurn));
  const rise_mm = Math.max(0, Math.min(RISE * radius_mm, MAX_OVER_SHELL_MM - radius_mm - lowest_mm));

  // A2: how far each point has gone round, the same for every fiber.
  const round = Array.from({ length: pieces + 1 }, (_, k) => sinCos(TWO_PI * ((k / pieces) * turns)));
  // A4: where the strands of a rope are in it.
  const strands = Array.from({ length: STRANDS }, (_, j) => sinCos((TWO_PI * j) / STRANDS));
  const ropeSin = new Float64Array(pieces + 1);
  const ropeCos = new Float64Array(pieces + 1);
  const stations = new Float64Array(pieces + 1);
  const barbs = roomFor(count, pieces + 1);
  // Where the barbules of each rope stand in tufts (A6). In a flat band each fiber is a rope of its own.
  const tufts = Array.from({ length: Math.ceil(count / each) }, (_, r) => randomFrom(childSeed(childSeed(seed, TUFTS), r))());
  for (let j = 0, p = 0; j < count; j++) {
    const random = randomFrom(childSeed(seed, j));
    const own = ownShade(random);
    const lie = random();
    const rope = Math.floor(j / STRANDS);
    const strand = j % STRANDS;
    if (strand === 0) {
      const ropeRandom = randomFrom(childSeed(childSeed(seed, ROPES), rope));
      const start = ropeRandom();
      const wander = ropeRandom();
      for (let k = 0; k <= pieces; k++) {
        const gone = (k / pieces) * turns;
        const turned = sinCos(TWO_PI * (TWISTS_PER_TURN * gone + start + TWIST_WANDER * sinCos(TWO_PI * (WANDER * gone + wander))[0]));
        ropeSin[k] = turned[0];
        ropeCos[k] = turned[1];
      }
    }
    const [strandSin, strandCos] = strands[strand]!;
    /** How far to one side of its rope's middle the strand is at point k, as a share of the span. */
    const sidewaysAt = (k: number): number => aside * (ropeSin[k]! * strandCos + ropeCos[k]! * strandSin);
    const [atStart, atEnd] = [sidewaysAt(0), sidewaysAt(pieces)];
    // How much of that is still round the armature at point k and not along it: all at the two ends, and none a turn from them.
    const ahead = (share: number): number => atStart * Math.max(0, 1 - share / ending) + atEnd * Math.max(0, 1 - (1 - share) / ending);
    for (let k = 0; k <= pieces; k++) {
      const share = k / pieces;
      const at = paced ? (k === pieces ? 1 : alongAt(paced, share * turns) / turns) : Math.min(1, Math.max(0, share + sidewaysAt(k) - ahead(share)));
      barbs.u[p + k] = at;
      stations[k] = stationAt(at);
    }
    // A3: the highest the shell is between two points next to each other.
    const peaks = peaksBetween(over, stations);
    const place = (twist ? STRANDS * rope : j) / count;
    const placed = sinCos(TWO_PI * place);
    for (let k = 0; k <= pieces; k++, p++) {
      const early = ahead(k / pieces);
      const [s0, c0] = early === 0 ? placed : sinCos(TWO_PI * (place - turns * early));
      // How high it lies in the band, 0 to 1.
      const height = twist ? (1 + ropeCos[k]! * strandCos - ropeSin[k]! * strandSin) / 2 : lie * (0.75 + 0.25 * (ropeSin[k]! * strandCos + ropeCos[k]! * strandSin));
      const out_mm = Math.max(peaks[Math.max(0, k - 1)]!, peaks[Math.min(pieces - 1, k)]!) + lowest_mm + rise_mm * height;
      const turned = round[k]!;
      const along = WOUND_ALONG[0] + (WOUND_ALONG[1] - WOUND_ALONG[0]) * barbs.u[p]!;
      barbs.positions[3 * p] = stations[k]! * zone_mm;
      barbs.positions[3 * p + 1] = out_mm * (c0 * turned[1] - s0 * turned[0]);
      barbs.positions[3 * p + 2] = out_mm * (s0 * turned[1] + c0 * turned[0]);
      barbs.radii_mm[p] = radius_mm;
      barbs.along[p] = along;
      barbs.shade[p] = shadeAt(along, own);
      // Only the top of a rope is in the light: a strand at its side is already in the furrow beside it.
      // In a flat band a fiber is at most in its neighbours' shadow.
      barbs.depth[p] = twist ? ROPE_DEPTH * Math.sqrt(1 - height) : FLAT_DEPTH * (1 - height);
    }
  }

  const counted = asked !== undefined;
  const fuzz = { over, zone_mm, turns, upTo: twist ? TWISTED_LEAN : counted ? COUNTED_LEAN : undefined, back: to > from ? SWEPT_BACK : -SWEPT_BACK, each, tufts };
  return goingRound(sense, { barbs, barbules: barbulesOn(barbs, barbulesOf(material), 0, childSeed(seed, BARBULES), fuzz, leansOver, movedOut, counted ? COUNTED_FREE : FREE) });
}

/** What the barbules of a band need to know (A6): the body they lie on and how it is wound, which way they are swept back, and where the tufts of each rope begin. */
interface Fuzz {
  readonly over: RadiusProfile;
  readonly zone_mm: number;
  readonly turns: number;
  /** How far one that stands up leans over to its side at most. Without it they all lie over on their neighbours. */
  readonly upTo: number | undefined;
  readonly back: number;
  /** How many fibers one rope has. */
  readonly each: number;
  readonly tufts: readonly number[];
}

/** Stands a barbule on its fiber (A6), unless the fiber is buried there. */
function leansOver({ turns, upTo, back, each, tufts }: Fuzz, { fiber, at, tangent: t, u, side, depth }: BarbulePlace, random: () => number, pose: BarbulePose): boolean {
  if (depth > BURIED) return false;
  // Out of the body and square to the fiber, and leant over to its own side of it, on to the neighbours.
  const off = Math.sqrt(at[1] * at[1] + at[2] * at[2]);
  const y = at[1] / off;
  const z = at[2] / off;
  const along = y * t[1] + z * t[2];
  const lean = upTo !== undefined ? back + side * upTo * random() : side * FLAT_LEAN * (0.4 + 0.6 * random());
  const out = normalize([lean * (t[1] * z - t[2] * y) - along * t[0], y - along * t[1] - lean * t[0] * z, z - along * t[2] + lean * t[0] * y]);
  write(pose.out, out);
  // And along the fiber, more often back toward its tip than forward.
  write(pose.way, normalize(addScaled(out, t, ALONG[0] + (ALONG[1] - ALONG[0]) * random())));
  const tuft = (1 + sinCos(TWO_PI * (TUFTS_PER_TURN * turns * u + tufts[Math.floor(fiber / each)]!))[0]) / 2;
  pose.full = tuft * tuft;
  return true;
}

/** Moves a barbule's points out of the body, straight away from the axis. */
function movedOut({ over, zone_mm }: Fuzz, points: Float64Array): void {
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i]!;
    const y = points[i + 1]!;
    const z = points[i + 2]!;
    if (x < 0 || x > zone_mm) continue;
    const off = Math.sqrt(y * y + z * z);
    const floor_mm = profileRadiusAt(over, x / zone_mm);
    if (!(off < floor_mm)) continue;
    points[i + 1] = (y * floor_mm) / off;
    points[i + 2] = (z * floor_mm) / off;
  }
}

/**
 * The largest radius of a surface between each of these stations and the
 * next, which all go one way. It is what highestBetween says of each two, but
 * found in one walk along the surface.
 */
function peaksBetween({ radii_mm }: RadiusProfile, stations: Float64Array): Float64Array {
  const last = radii_mm.length - 1;
  const peaks = new Float64Array(stations.length - 1);
  let before = Number.NaN;
  let below = 0;
  for (let k = 0; k < stations.length; k++) {
    const x = stations[k]! * last;
    const i = Math.min(last - 1, Math.floor(x));
    const here = radii_mm[i]! + (radii_mm[i + 1]! - radii_mm[i]!) * (x - i);
    if (k > 0) {
      let peak = Math.max(before, here);
      // The samples strictly between the two.
      for (let m = Math.min(below, i) + 1; m <= Math.max(below, i); m++) peak = Math.max(peak, radii_mm[m]!);
      peaks[k - 1] = peak;
    }
    before = here;
    below = i;
  }
  return peaks;
}
