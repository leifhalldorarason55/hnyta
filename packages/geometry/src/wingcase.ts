/**
 * The wing_case operation: a bunch of fibers that an earlier tie_in left
 * pointing to the rear (tiein.ts) is folded forward over the body, tied down
 * in front, and the outermost of its tips are swept back as legs. What is left
 * over is cut away. A bunch that was bound by its middle has its tips in front
 * already, and its butts are folded: wingbutts.ts makes that case, with
 * `foldedCase` from here.
 *
 * WHAT IT MAKES
 * The same fibers, in their place, as a FiberBundle (fibers.ts). They are not
 * new ones: each has the thickness, the colours and the barbules it had. And
 * the turns that tie them down, the collar, as a thread_wrap makes them
 * (wrap.ts). A fiber gets a point wherever the case has a corner, besides
 * those it had, so that every piece of it is exactly as long folded as it was
 * tied in. Its example is the Pheasant Tail Nymph as it was tied until its steps
 * followed the reference video (test/fromTips.ts), and that fly is meant below
 * by "the nymph". Its 12 fibers come forward from station 0.52, and all of them
 * end as legs, 6 on either side. The library's own nymph has its case folded
 * from butts (wingbutts.ts).
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - W1. The span. `from` is where the bunch was tied in, and `to` is the front
 *   of the case. The bunch is where it is, so a `from` up to FROM_WITHIN to
 *   either side of the tie_in's own station is taken for that station, and one
 *   further from it is refused.
 * - W2. The case. Each fiber stays in the plane through the armature's axis
 *   that it was tied in, so the bunch goes forward side by side as it lay. It
 *   turns back over itself where it leaves the body, round FOLD_RADIUS_MM, or
 *   round more where the body begins higher than that. Then it goes over the
 *   body, pulled tight: straight over a hollow, and not down into it. `arch`
 *   is how high it stands over the body halfway between the collar and the
 *   fold, as a share of the body's radius there, because it lies on flue and
 *   presses it down, and does not lie on the bare shell. It stands less to
 *   either side of that, and not at all at the two ends. Without one it is
 *   DEFAULT_ARCH. On the nymph the body is 1.16 mm there and the case stands
 *   0.08 mm over it. The highest it reaches is 1.33 mm from the axis, under
 *   the bead's 1.4. In the case the fibers lie packed, in one another's
 *   shadow, so there they are nearly as dark as at the core of the bunch, and
 *   the case is one dark sheet with a fine light line along each fiber.
 * - W3. The collar. It is COLLAR_TURNS turns of the last thread laid before
 *   the step, touching, pulled tight over the fibers as a bind is (bind.ts).
 *   It is level: as high all along as the highest of what it lies on, because
 *   on a slope two flat turns that touch show what is between them. It begins
 *   and ends under the hook, where the thread hangs, so on top it is one even
 *   band. Its front is a little more than one fiber's thickness behind `to`:
 *   in that groove the tips come up from under it. On the nymph it lies from
 *   2.39 to 2.75 mm along the zone, and the bead's place ends at 2.30.
 * - W4. The legs. `legsFromTips` is how many there are on each side: the
 *   outermost fibers of the bunch. Without one there are none. A leg comes up
 *   in the groove, goes round to its own side and then back along the body,
 *   outside of the collar and of what is behind it. It is LEG_LENGTH of the
 *   tying zone long from the collar, or up to LEG_VARIES less, and never
 *   longer than what the fiber has left. On the nymph that is 5.9 to 6.4 mm,
 *   a little more than twice the bead, and 5.0 to 5.5 mm of it is past the
 *   turns of the whip finish. A side's legs lie in a fan, from the side and
 *   from above: the outermost of the bunch goes lowest and furthest out, and
 *   the innermost highest and furthest back. Seen from above that is about 53
 *   and 34 degrees, and the middle of them a little under 45. So the tips lie
 *   5.0 to 6.9 mm along the zone as this step leaves them, beside the rear
 *   end of the thorax and the front end of the abdomen. Once a whip finish
 *   holds the legs down they lie 5.5 to 7.3 mm along it (W8). The other
 *   fibers are cut at the collar.
 * - W5. The moves. There are three, one after another, and a WingPose says how
 *   far each has gone. The bunch folds over: it lies down on the body from the
 *   place it was tied in forward, and what does not lie yet swings with the
 *   part that does. It is never let down on what is behind it first. It is
 *   held by its tips and pulled, so it is nearly straight: its fibers are soft,
 *   and only the tips trail a little. Butts (wingbutts.ts) are rolled over
 *   instead: they bend where they leave the body, and their ends stay as they
 *   lay until the bend comes to them. So they pass low over the fly, and in no
 *   window out of the picture. Over the last of that it is pulled down
 *   into the groove, and the tips are left standing up and forward. Then the
 *   collar is wound. Then the legs part to their two sides and go back. In
 *   no pose is a fiber longer or shorter than in another, and in none does its
 *   middle go into the body or into what is in front of it.
 * - W6. What lies under it. The case and the collar press down the fibers and
 *   flue of the bodies wound since the bunch was tied in: under the case below
 *   its fibers, and beside it less and less. A barbule whose foot goes down
 *   beside a bead stands up against the bead, and does not go through its edge.
 *   A herl_wrap knows nothing of the wing case that follows it, so
 *   `pressedUnder` makes those fibers anew from the ones the herl_wrap gave,
 *   for any pose.
 * - W7. What it leaves. `over` is round: over the case, the case's own height
 *   all the way round, at the collar the collar's, and in the groove in front
 *   of it the height of the fibers that come up there. In front of the groove
 *   it is the surface before the step. It holds nothing of the legs.
 * - W8. Under later turns. A whip_finish may be wound over the groove and the
 *   collar (whip.ts). The legs then go down under it, one after another,
 *   each just before the thread first comes round to it. A held leg goes up
 *   in the groove and round to its own side, HELD_ROUND parts round for each
 *   part up. From there it goes back over the collar, under the thread, and
 *   HELD_ASIDE aside for each part back. It leaves from the rear edge of the
 *   turns, where the first of them lies, and within HELD_BEND_MM it bends
 *   into the way it was swept. So the first turn holds all the legs, and
 *   each one after it covers a width more of their roots, which lie bare in
 *   front of it until then. A leg is as long as it was, piece by piece, and
 *   as long as a piece of it begins in front of that edge it ends no higher
 *   than the thread lies. On the nymph the legs come out 1.15 mm from the
 *   axis, 32 to 66 degrees round from the top on either side. The barbules
 *   on the case and the legs go under the thread too, and none is left in
 *   front of the band. Beside the turns they rise, and behind them less and
 *   less is pressed from half of COLLAR_REACH_MM on, so that none springs up
 *   as its leg goes back past the end of that. The step's own result does
 *   not change: `wingCaseAt` makes this pose when it is told which turns
 *   hold the case, and how many are on.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - `from` or `to` is not a station, `from` is not where the bunch was tied in
 *   (W1), or `to` is not in front of that.
 * - `arch` is not from 0 to 1.
 * - `legsFromTips` is not a whole number from 0 up, or makes more legs than the
 *   bunch has fibers.
 * - No thread was laid before the step, or what is given for it is no thread.
 * - The bunch was tied in pointing to the front, and has no butts to fold.
 * - `under` is not a profile the armature could have, or is not round
 *   somewhere from `to` to the bunch.
 * - The span has no room for the collar, the groove in front of it and
 *   LEAST_OPEN_MM of case.
 * - The body stands so high at the place the bunch leaves it that a fold round
 *   MOST_FOLD_MM would not clear it.
 * - A fiber is too short to reach the collar and LEAST_TIP_MM past it, or
 *   LEAST_LEG_MM where it is to be a leg.
 * The step runner refuses the rest (stack.ts): a `tieIn` that is no step before
 * this one, or no tie_in, or was refused, or whose fibers another wing case
 * has folded, and a span that lies under a bead or runs across one (seating.ts,
 * seatSpan).
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { drawnTight, halfRound, isStation, isWithin, pinningWidth } from "./bind";
import { clearOf, clearOfSurface, laidClear, type Clear } from "./clear";
import { BARBULE_POINTS, roomForEach, roomFrom, type FiberBundle, type FiberSet } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, clearOfWalls, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import type { TieInResult } from "./tiein";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, addScaled, at3, combine, cross, dot, length, normalize, orthonormalize, put3, scale, smooth, sub, type Vec3 } from "./vec3";
import type { FromButts } from "./wingbutts";
import { comesDown, comesOver, coveredAt, passesAt, type Band } from "./whip";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** The parameters of a wing_case step, as the schema defines them. */
export type WingCaseParams = Extract<Step, { op: "wing_case" }>["params"];

/** How far each of a wing case's three moves has gone, from 0 to 1. They are made one after another. */
export interface WingPose {
  /** From as the bunch was tied in, to lying in its place with its tips standing up in front of the collar. */
  readonly fold: number;
  /** How much of the collar is wound. */
  readonly collar: number;
  /** How far the legs are swept back. */
  readonly sweep: number;
  /** Of a case folded from butts alone (wingbutts.ts), and 1 where it is left out: how far its tips are parted to the two sides, how far the ends of its butts are lifted, and how far they are cut away. */
  readonly part?: number;
  readonly lift?: number;
  readonly trim?: number;
}

/** Turns of thread that a later step winds over a wing case (W8), and how many of them are on. They are a whip finish's, and the first of them is the rearmost. */
export interface Held {
  readonly by: Band;
  readonly wound: number;
}

/** A finished wing case. */
export const WING_DONE: WingPose = { fold: 1, collar: 1, sweep: 1 };

/** What a wing_case makes. */
export interface WingCaseResult {
  /** What is there when it is finished: the case, and the fibers whose tips are the legs. Every `u` is 0, as in the bunch it was. */
  readonly fibers: FiberBundle;
  /** What is cut away: the other fibers' tips, where they are when the legs are in their places, and what a leg's fiber had left. A player shows it until then and lets it go. */
  readonly spare: FiberBundle;
  /** The id of the fibers' material, in the materials library. */
  readonly material: string;
  /** The collar: the turns of thread that tie the case down. */
  readonly wrap: ThreadWrapResult;
  /** The stations of the case's two ends as built, front first: the front of the collar, and the place the bunch was tied in. */
  readonly span: { readonly from: number; readonly to: number };
  /** The case in the plane through the axis and one of its fibers, the same for each: along the axis and out from it, in millimetres, two for each point of the fiber's middle from where it leaves the body to the groove in front of the collar. */
  readonly line_mm: Float64Array;
  /** The surface after this step, for the next step to stack on. */
  readonly over: RadiusProfile;
  /** What the poses are made from (wingCaseAt, pressedUnder). */
  readonly motion: WingMotion;
  /** What a case folded from the butts of a bunch has besides (wingbutts.ts). */
  readonly fromButts?: FromButts;
}

/** What the poses of a wing case are made from, as plain arrays. A fiber's points are numbered over all of them, whole fiber after whole fiber. */
export interface WingMotion {
  /** One more entry than there are fibers: the first point of each. */
  readonly starts: Uint32Array;
  /** 3 per point, in millimetres: the fibers as they were tied in. */
  readonly positions_mm: Float64Array;
  /** 1 per point: how thick the fiber is there, and how deep it lay in the bunch. */
  readonly radii_mm: Float64Array;
  readonly depth: Float32Array;
  /** 1 per fiber: how deep it lies in the case, beside the others. */
  readonly packed: Float64Array;
  /** 1 per fiber: its angle round the armature from the top. */
  readonly around: Float64Array;
  /** 1 per fiber: the points where it leaves the body to be folded, where it goes from the body straight over to what is in front of it, where the collar holds it, and where it is cut. */
  readonly leavesAt: Uint32Array;
  readonly crossesAt: Uint32Array;
  readonly heldAt: Uint32Array;
  readonly cutAt: Uint32Array;
  /** For the piece from each point to the next: how long it is, and the way it goes tied in, folded and swept back, 3 each. */
  readonly long_mm: Float64Array;
  readonly tied: Float64Array;
  readonly folded: Float64Array;
  readonly swept: Float64Array;
  /** For each point the fiber lies down after another: how far the fold has gone round when it does, and the turn, as a cosine and a sine, that has taken the rest of the fiber there. */
  readonly pace: Float64Array;
  readonly turns: Float64Array;
  /** For each point of a barbule, those that are kept first: the piece it goes with, where it is from the start of that along the piece, out of its bend and to its side, how thick it is, and how deep it lay in the bunch. */
  readonly goesWith: Uint32Array;
  readonly offsets_mm: Float64Array;
  readonly fuzz_mm: Float32Array;
  readonly fuzzDepth: Float32Array;
  /** How many of those points are kept. */
  readonly keptFuzz: number;
  /** The surface the case was folded over, and the length of the tying zone. */
  readonly under: RadiusProfile;
  readonly zone_mm: number;
  /** Where the collar is along the zone, front first. */
  readonly collar_mm: readonly [front: number, rear: number];
  /** A fiber's radius where it was tied in. */
  readonly fiber_mm: number;
  /** How far from the axis the highest of what lies under the collar is, without the fibers it holds. */
  readonly level_mm: number;
  /** What the fibers are past the collar: legs, which go back to their own side, or ends that are lifted and cut (Ends). */
  readonly ends: "legs" | "cut";
}

/** How a case is made whose fibers have no legs at their tips, because their other ends are the legs (wingbutts.ts). */
export interface Ends {
  /** How much of each fiber is left past the collar once it is cut, in millimetres, and how far over what the collar lies on that may stand. Where there is less room it is cut shorter. */
  readonly stub_mm: number;
  readonly over_mm: number;
  /** How far round from the top there are fibers under the collar, in radians. */
  readonly spread: number;
}

/** How high a case stands whose step gives no arch (W2). */
export const DEFAULT_ARCH = 0.25;

/** How many turns the collar is (W3). They touch. */
export const COLLAR_TURNS = 2;

/** How far `from` may be from the station the bunch was tied in at (W1). */
export const FROM_WITHIN = 0.01;

/** How long the longest leg is from the collar, as a share of the tying zone, and how much shorter another may be, as a share of that (W4). */
export const LEG_LENGTH = 0.56;
export const LEG_VARIES = 0.12;

/** The least of a fiber that has to be left past the collar: for a leg, and for one that is cut there, in millimetres. */
const LEAST_LEG_MM = 1;
const LEAST_TIP_MM = 0.2;

/** The least of the case that has to show between the collar and the place it is folded at, in millimetres. */
const LEAST_OPEN_MM = 0.5;

/** The radius of the fold, in millimetres: as tight as it is where nothing is in its way, and the largest it may be to go over the edge of the body in front of it (W2). */
const FOLD_RADIUS_MM = 0.1;
const MOST_FOLD_MM = 0.4;

/** How much more room the tips have between the collar and what is in front of it than they need, in millimetres. */
const SLACK_MM = 0.01;

/** How many pieces what is past the collar is drawn in, and the shortest piece of a fiber, in millimetres. */
const TIP_PIECES = 26;
const LEAST_PIECE_MM = 1e-3;

/** By what share of the fold the bunch has gone round, and from what share on it is pulled down into the groove. */
const ROUND_BY = 0.72;
const DOWN_FROM = 0.55;

/** How far behind the rest of the bunch its ends are as it swings, as the tangent of half that angle, and by what share of the fold. A case that ends as legs is pulled by its tips, and hardly bends. Butts are short and stiff ends that a finger rolls over (W5). */
const TRAILS = { legs: 0.15, cut: 3 } as const;
const TRAILS_BY = 0.4;

/** How far the fold goes on, on the scale its turns are counted on, for each millimetre that lies down straight. */
const HARDLY_WAITS = 0.05;

/** How far past the place a fiber lies down to it goes side by side with the others again, in millimetres. */
const TOGETHER_MM = 1.2;

/** How far out to their own side the legs go on their way back, beside where they come from and go to. */
const SWEEPS_OUT = 2.6;

/** How far up a flue rises beside the case for each part it stands aside of it, and beside the collar. */
const BESIDE_CASE = 1.5;
export const BESIDE_COLLAR = 2;

/** How far a held leg goes round to its own side for each part it comes up in the groove, and for each part it goes back under the thread (W8). */
const HELD_ROUND = 1.4;
export const HELD_ASIDE = 0.5;

/** How much of a turn before the thread is there a leg begins to go down, and how long it takes to bend from the thread's edge into the way it goes from there, in millimetres (W8). */
export const HELD_LEAD = 0.4;
export const HELD_BEND_MM = 0.35;

/** From how far past the collar on a leg that is swept back has made its bend, in millimetres. */
const BENT_BY_MM = 1.4;

/** How often a piece that is brought down under the thread is put back at its own length. */
const HELD_MOVES = 6;

/** How far each side of the collar the flue is pressed too, in millimetres. */
export const COLLAR_REACH_MM = 0.4;

/** Over how much of the way to the front edge of a later band a barbule that comes in there goes down in front of it, in millimetres. */
const COMES_IN_MM = 0.1;

/** How much of that the turns of a later band do so far behind it: all of it up to half as far, and from there less and less. A barbule goes back with its leg, and would spring up where it all ended at once. */
export const reachesBehind = (behind_mm: number): number => smooth(2 - (2 * behind_mm) / COLLAR_REACH_MM);

/** How dark what lies under the case is, as depth, and how far under the fibers' middles that begins, in millimetres. */
const SHADED = 0.95;
const SHADED_FROM_MM = 0.4;

/** How deep a fiber of the case lies, as depth: from the least to the most (W2). */
const PACKED: readonly [least: number, most: number] = [0.85, 1];

/** The streams of random numbers the legs' lengths and the fibers' depths in the case come from, apart from the fibers' own. */
const LENGTHS = 1_000_000;
const DEPTHS = 2_000_000;

/** Closer than this, two distances along the zone are the same one: rounding only, in millimetres. */
const SAME_MM = 1e-9;

/** A place or a way in the plane through the axis and one fiber: along the axis, and out from it. */
type Plane = readonly [along: number, out: number];

/** The path of a fiber pulled tight over some points, given from the rear to the front: the corners it touches. */
function pulledOver(points: readonly Plane[]): Plane[] {
  const path: Plane[] = [];
  for (const point of points) {
    while (path.length > 1) {
      const [a, b] = [path[path.length - 2]!, path[path.length - 1]!];
      if ((b[0] - a[0]) * (point[1] - b[1]) - (b[1] - a[1]) * (point[0] - b[0]) > 0) break;
      path.pop();
    }
    path.push(point);
  }
  return path;
}

/** The case in the plane of one fiber, and where the collar goes. */
interface Line {
  /** From where the fiber leaves the body, round the fold and over the body, to the groove in front of the collar. */
  readonly points: readonly Plane[];
  /** How far along that each point is, in millimetres. */
  readonly gone_mm: readonly number[];
  /** The number of the last point that is touched on the way straight over to what is in front. */
  readonly crosses: number;
  readonly collar_mm: readonly [front: number, rear: number];
}

/** Where the case goes (W2, W3), or the reason it cannot. */
function lineOf(params: WingCaseParams, arch: number, under: RadiusProfile, zone_mm: number, width_mm: number, tied: TieInResult): Line {
  const last = under.radii_mm.length - 1;
  const { barbs } = tied.fibers;
  const fiber_mm = barbs.radii_mm[tied.leavesAt]!;
  const surfaceAt = (x: number): number => profileRadiusAt(under, Math.min(1, Math.max(0, x / zone_mm)));
  const front_mm = params.to * zone_mm;
  const leaves_mm = tied.station * zone_mm;
  const groove_mm = front_mm + fiber_mm + SLACK_MM / 2;
  const collar_mm = [front_mm + 2 * fiber_mm + SLACK_MM, front_mm + 2 * fiber_mm + SLACK_MM + (COLLAR_TURNS + 1) * width_mm] as const;
  if (!(collar_mm[1] + LEAST_OPEN_MM <= leaves_mm)) {
    throw new Error(
      `from station ${figure(tied.station)}, where the bunch was tied in, to ${figure(params.to)} is ${figure(leaves_mm - front_mm)} mm, and a wing case needs ${figure(collar_mm[1] + LEAST_OPEN_MM - front_mm)}: ` +
        `${figure(collar_mm[1] - front_mm)} for the turns that tie it down and the tips in front of them, and ${LEAST_OPEN_MM} to show; use a longer span`,
    );
  }
  // The fold: round a small circle from the way the fiber comes up to the station until it goes to the front. Where the body begins higher than that, a larger one, which comes back to the station over it.
  const before = tied.leavesAt - 1;
  const [s0, c0] = sinCos(tied.around[0]!);
  const up = normalize([leaves_mm - barbs.positions[3 * before]!, tied.leaves_mm - barbs.positions[3 * before + 1]! * c0 - barbs.positions[3 * before + 2]! * s0, 0]);
  const stands_mm = surfaceAt(leaves_mm) + fiber_mm - tied.leaves_mm;
  const radius_mm = Math.max(FOLD_RADIUS_MM, stands_mm / (2 * up[0]));
  if (radius_mm > MOST_FOLD_MM) {
    throw new Error(
      `the body wound since the bunch was tied in stands ${figure(stands_mm)} mm over it where it leaves, at station ${figure(tied.station)}, and a wing case is folded over an edge of at most ${figure(2 * up[0] * MOST_FOLD_MM)}; give the body a thinner end there`,
    );
  }
  const middle: Plane = [leaves_mm - radius_mm * up[1], tied.leaves_mm + radius_mm * up[0]];
  const fold: Plane[] = [[leaves_mm, tied.leaves_mm]];
  for (let deg = 15; deg <= 180; deg += 15) {
    const [s, c] = sinCos(deg * DEG_TO_RAD);
    if (up[0] * s - up[1] * c > 0.05) fold.push([middle[0] + radius_mm * s, middle[1] - radius_mm * c]);
  }
  const rearmost = fold.reduce((best, point, i) => (point[0] > fold[best]![0] ? i : best), 0);

  // Over the body, standing over it as the arch says, and down under the collar on to the body itself.
  const high_mm = arch * surfaceAt((leaves_mm + collar_mm[1]) / 2);
  const down: Plane[] = [];
  const held: Plane[] = [[collar_mm[1], surfaceAt(collar_mm[1]) + fiber_mm]];
  for (let i = Math.ceil(tied.station * last) - 1; (i / last) * zone_mm > groove_mm; i--) {
    const x = (i / last) * zone_mm;
    const share = Math.max(0, (x - collar_mm[1]) / (leaves_mm - collar_mm[1]));
    (x > collar_mm[1] ? down : held).push([x, under.radii_mm[i]! + fiber_mm + 4 * high_mm * share * (1 - share)]);
  }
  held.push([groove_mm, surfaceAt(groove_mm) + fiber_mm]);
  // The end of the fold lies over the body's first samples, and a fiber never goes back, so it is pulled over both in the order they lie.
  const over = [...fold.slice(rearmost), ...down].sort((a, b) => b[0] - a[0]);
  // The collar holds the fibers down where it begins, so they are pulled tight behind it and again under it.
  const points = [...fold.slice(0, rearmost), ...pulledOver([...over, held[0]!]), ...pulledOver(held).slice(1)];
  const gone_mm = [0];
  for (let k = 1; k < points.length; k++) {
    const [along, out] = [points[k]![0] - points[k - 1]![0], points[k]![1] - points[k - 1]![1]];
    gone_mm.push(gone_mm[k - 1]! + Math.sqrt(along * along + out * out));
  }

  // Pulled straight on over what is in front, it would leave this line at the last corner the two have in common.
  const ahead: Plane[] = [];
  for (let i = Math.floor((groove_mm / zone_mm) * last); i >= 0; i--) ahead.push([(i / last) * zone_mm, under.radii_mm[i]! + fiber_mm]);
  const straight = pulledOver([...points.slice(rearmost), ...ahead]);
  let crosses = rearmost;
  while (crosses + 2 < points.length && straight[crosses + 1 - rearmost] === points[crosses + 1]) crosses++;
  return { points, gone_mm, crosses, collar_mm };
}

/** A wing case before it is put in any pose: the fibers it keeps and those that are cut away have no places yet. */
export type FoldedCase = Omit<WingCaseResult, "fromButts">;

/** Where a fiber gets a point: so far along it from where it leaves the body, between the bunch's own point `on` and the next. */
interface Cut {
  readonly gone_mm: number;
  readonly on: number;
  readonly share: number;
}

/**
 * Folds a bunch of fibers over the body as a wing case, ties it down and
 * sweeps its outermost tips back as legs.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, the id of the thread it is tied down with, which is the
 * last one laid before the step or undefined if none was, and what the tie_in
 * made whose fibers it folds. `under` is the surface before the step.
 */
export function wingCase(
  params: WingCaseParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  tied: TieInResult,
): WingCaseResult {
  const made = foldedCase(params, geometry, under, seed, materials, thread, tied);
  return { ...made, ...wingCaseAt(made, WING_DONE) };
}

/** The same without its fibers' places, which a pose gives (wingCaseAt), and with `ends` a case that has no legs. */
export function foldedCase(
  params: WingCaseParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  tied: TieInResult,
  ends?: Ends,
): FoldedCase {
  const { from, to, arch = DEFAULT_ARCH } = params;
  const { legsFromTips: legs = 0 } = ends ? {} : params;
  if (!isStation(from)) throw new Error(`from is a station from 0 to 1, got ${shown(from)}`);
  if (!isStation(to)) throw new Error(`to is a station from 0 to 1, got ${shown(to)}`);
  if (!(typeof arch === "number" && arch >= 0 && arch <= 1)) throw new Error(`arch is from 0 to 1, got ${shown(arch)}`);
  const { barbs } = tied.fibers;
  const count = barbs.fiberCount;
  if (!(typeof legs === "number" && Number.isInteger(legs) && legs >= 0)) throw new Error(`legsFromTips is a whole number from 0 up, got ${shown(legs)}`);
  if (2 * legs > count) throw new Error(`legsFromTips ${legs} makes ${2 * legs} legs, ${legs} on each side, and the bunch has only ${count} fibers`);
  const width_mm = pinningWidth(thread, materials, "a wing case is tied down");
  if (!isWithin(from, tied.station, FROM_WITHIN)) {
    throw new Error(`from ${figure(from)} is not where the ${ends ? "butts of the bunch leave its turns" : "bunch was tied in"}, which is station ${figure(tied.station)}; it may be up to ${FROM_WITHIN} to either side of that`);
  }
  if (tied.pointing !== "rear") throw new Error("the bunch was tied in pointing to the front; a wing case folds one that points to the rear forward");
  if (!(to < tied.station)) throw new Error(`to ${figure(to)} is not in front of station ${figure(tied.station)}, where the bunch was tied in, and a wing case is folded forward`);
  checkProfile(under, geometry);
  const zone_mm = geometry.tyingZone.length_mm;
  const last = under.radii_mm.length - 1;
  checkRound(under, sampleAtOrBefore(to, last), sampleAtOrAfter(tied.station, last), "the wing case", "A wing_case is built on a round surface only: fibers laid on a flat are not built yet");

  const line = lineOf(params, arch, under, zone_mm, width_mm, tied);
  const { points, gone_mm: lineGone, collar_mm } = line;
  const toCollar_mm = lineGone[lineGone.length - 1]!;
  const fiber_mm = barbs.radii_mm[tied.leavesAt]!;
  // How high the collar lies: on the highest of what is under it.
  const [first, end] = [sampleAtOrBefore(collar_mm[0] / zone_mm, last), sampleAtOrAfter(collar_mm[1] / zone_mm, last)];
  const highest_mm = Math.max(...under.radii_mm.slice(first, end + 1));
  const stub_mm = ends ? Math.max(LEAST_PIECE_MM, Math.min(ends.stub_mm, highest_mm + ends.over_mm - points[points.length - 1]![1])) : 0;
  const isLeg = (j: number): boolean => j < legs || j >= count - legs;

  // Each fiber gets a point wherever the case has a corner and wherever it had one itself, so that its pieces are as long folded as they were tied in.
  const barbGone = new Float64Array(barbs.pointCount);
  for (let j = 0; j < count; j++) {
    for (let p = barbs.starts[j]! + tied.leavesAt + 1; p < barbs.starts[j + 1]!; p++) barbGone[p] = barbGone[p - 1]! + length(sub(at3(barbs.positions, p), at3(barbs.positions, p - 1)));
  }
  const places = { crosses: [] as number[], held: [] as number[], cut: [] as number[] };
  const cuts = Array.from({ length: count }, (_, j): Cut[] => {
    const first = barbs.starts[j]! + tied.leavesAt;
    const tip = barbs.starts[j + 1]! - 1;
    const free_mm = barbGone[tip]!;
    const least_mm = isLeg(j) ? LEAST_LEG_MM : LEAST_TIP_MM;
    if (!(free_mm >= toCollar_mm + least_mm)) {
      throw new Error(
        `the bunch's ${ends ? "butts" : "fibers"} are too short: one is ${figure(free_mm)} mm from where it ${ends ? "leaves the turns to where it was cut" : "was tied in to its tip"}, and it is ${figure(toCollar_mm)} mm over the body to the collar, past which ${least_mm} mm ${isLeg(j) ? "are needed for a leg" : "are needed to hold it by"}`,
      );
    }
    const left_mm = free_mm - toCollar_mm;
    const shorter = LEG_VARIES * randomFrom(childSeed(childSeed(seed, LENGTHS), j))();
    const cut_mm = isLeg(j) ? toCollar_mm + Math.min(left_mm, LEG_LENGTH * zone_mm * (1 - shorter)) : toCollar_mm + stub_mm;
    const corners = [...lineGone, cut_mm];
    const others = new Float64Array(tip - first + TIP_PIECES);
    others.set(barbGone.subarray(first, tip + 1));
    for (let k = 1; k < TIP_PIECES; k++) others[tip - first + k] = toCollar_mm + left_mm * (k / TIP_PIECES) * (0.3 + 0.7 * (k / TIP_PIECES));
    others.sort();
    const kept: number[] = [];
    // The corners first, and of the rest what is not next to one. Both go on from the root to the tip.
    for (let a = 0, b = 0; a < corners.length || b < others.length; ) {
      const corner = b >= others.length || (a < corners.length && corners[a]! <= others[b]!);
      const gone_mm = corner ? corners[a++]! : others[b++]!;
      const before = kept[kept.length - 1];
      if (before === undefined || gone_mm - before >= LEAST_PIECE_MM) kept.push(gone_mm);
      else if (corner && !corners.includes(before)) kept[kept.length - 1] = gone_mm;
    }
    const nearest = (gone_mm: number): number => kept.reduce((best, each, i) => (Math.abs(each - gone_mm) < Math.abs(kept[best]! - gone_mm) ? i : best), 0);
    places.crosses.push(tied.leavesAt + nearest(lineGone[line.crosses]!));
    places.held.push(tied.leavesAt + nearest(toCollar_mm));
    places.cut.push(tied.leavesAt + nearest(cut_mm));
    let on = first;
    return [
      ...Array.from({ length: tied.leavesAt }, (_, k): Cut => ({ gone_mm: -1, on: barbs.starts[j]! + k, share: 0 })),
      ...kept.map((gone_mm): Cut => {
        while (on + 1 < tip && barbGone[on + 1]! <= gone_mm) on++;
        return { gone_mm, on, share: Math.min(1, (gone_mm - barbGone[on]!) / (barbGone[on + 1]! - barbGone[on]!)) };
      }),
    ];
  });

  const whole = roomForEach(cuts.map((list) => list.length));
  const { starts } = whole;
  const numbered = (each: readonly number[]): Uint32Array => Uint32Array.from(each, (at, j) => starts[j]! + at);
  const leavesAt = Uint32Array.from({ length: count }, (_, j) => starts[j]! + tied.leavesAt);
  const [crossesAt, heldAt, cutAt] = [numbered(places.crosses), numbered(places.held), numbered(places.cut)];
  const total = whole.pointCount;
  const positions_mm = new Float64Array(3 * total);
  const radii_mm = new Float64Array(total);
  const gone_mm = new Float64Array(total);
  const long_mm = new Float64Array(total);
  const [tiedWays, folded, swept] = [new Float64Array(3 * total), new Float64Array(3 * total), new Float64Array(3 * total)];
  cuts.forEach((list, j) => {
    const first = starts[j]!;
    list.forEach(({ gone_mm: gone, on, share }, k) => {
      const q = first + k;
      const between = (values: Float32Array): number => (share === 0 ? values[on]! : values[on]! * (1 - share) + values[on + 1]! * share);
      gone_mm[q] = gone;
      radii_mm[q] = between(barbs.radii_mm);
      whole.radii_mm[q] = radii_mm[q]!;
      whole.along[q] = between(barbs.along);
      whole.shade[q] = between(barbs.shade);
      whole.depth[q] = between(barbs.depth);
      put3(positions_mm, q, share === 0 ? at3(barbs.positions, on) : combine(at3(barbs.positions, on), 1 - share, at3(barbs.positions, on + 1), share));
    });
    for (let q = first; q + 1 < starts[j + 1]!; q++) {
      const piece = sub(at3(positions_mm, q + 1), at3(positions_mm, q));
      put3(tiedWays, q, normalize(piece));
      long_mm[q] = q < leavesAt[j]! ? length(piece) : gone_mm[q + 1]! - gone_mm[q]!;
    }
  });

  // W3: the collar, wound over the round surface that holds the fibers, which gives the surface it leaves, turned to begin and end under the hook, and then drawn tight.
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  const level_mm = highest_mm + 2 * fiber_mm;
  laid.radii_mm.fill(level_mm, first, end + 1);
  laid.cornerRadii_mm.fill(level_mm, first, end + 1);
  const round = threadWrap({ material: thread!, from: collar_mm[1] / zone_mm, to: collar_mm[0] / zone_mm, turns: COLLAR_TURNS }, geometry, laid, seed, materials);
  const wrap = { ...round, geometry: drawnTight(halfRound(round.geometry), (off_mm) => off_mm - 2 * fiber_mm, fiber_mm, ends?.spread ?? Math.abs(tied.around[0]!)) };

  // What the case and the collar leave. The bead's place, and the groove's own front, are as they were.
  const over = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  /** What the legs may not lie in: the body with the collar on it. What is in front of the collar they leave behind them. */
  const behind = { radii_mm: new Float64Array(last + 1), cornerRadii_mm: new Float64Array(last + 1) };
  for (let i = 0; i <= last; i++) {
    const x = (i / last) * zone_mm;
    const collared_mm = x > collar_mm[0] - zone_mm / last && x < collar_mm[1] + zone_mm / last && i / last > to ? wrap.over.radii_mm[i]! : 0;
    if (x >= collar_mm[0]) behind.radii_mm[i] = behind.cornerRadii_mm[i] = Math.max(under.radii_mm[i]!, collared_mm);
    let top_mm = Math.max(over.radii_mm[i]!, collared_mm);
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1]!;
      const b = points[k]!;
      if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) top_mm = Math.max(top_mm, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) + fiber_mm);
    }
    if (top_mm > over.radii_mm[i]!) over.radii_mm[i] = over.cornerRadii_mm[i] = top_mm;
  }

  // The way each piece goes when it is folded, and when the legs are swept back.
  const clear = clearOf(geometry, behind, 0);
  const clearAll = clearOfSurface(zone_mm, under);
  const middle = (count - 1) / 2;
  for (let j = 0; j < count; j++) {
    const [s, c] = sinCos(tied.around[j]!);
    const outward: Vec3 = [0, c, s];
    const aside: Vec3 = [0, -s, c];
    const random = randomFrom(childSeed(seed, j));
    const own = Array.from({ length: 4 }, () => 2 * random() - 1);
    const hand = j < middle ? -1 : 1;
    // Which of its side's legs it is, from -1 for the outermost to 1 for the innermost.
    const rank = legs > 1 ? (2 * Math.min(j, count - 1 - j)) / (legs - 1) - 1 : 0;
    for (let q = starts[j]!; q < leavesAt[j]!; q++) for (const ways of [folded, swept]) put3(ways, q, at3(tiedWays, q));
    for (let q = leavesAt[j]!, k = 1; q < heldAt[j]!; q++) {
      const half_mm = (gone_mm[q]! + gone_mm[q + 1]!) / 2;
      while (k + 1 < points.length && lineGone[k]! < half_mm) k++;
      const [along, out] = [points[k]![0] - points[k - 1]![0], points[k]![1] - points[k - 1]![1]];
      const way = normalize([along, out * c, out * s]);
      put3(folded, q, way);
      put3(swept, q, way);
    }
    const [grooveAlong, grooveOut] = points[points.length - 1]!;
    let at: Vec3 = [grooveAlong, grooveOut * c, grooveOut * s];
    let stood = at;
    for (let q = heldAt[j]!; q + 1 < starts[j + 1]!; q++) {
      const past_mm = (gone_mm[q]! + gone_mm[q + 1]!) / 2 - toCollar_mm;
      const ahead_mm = past_mm < GROOVE_MM ? 0 : undefined;
      const up = laidClear(stood, standing(past_mm, outward, aside, middle > 0 ? (j - middle) / middle : 0, own), long_mm[q]!, radii_mm[q]!, clearAll, ahead_mm);
      const stands = normalize(sub(up, stood));
      stood = up;
      put3(folded, q, stands);
      if (!isLeg(j)) {
        put3(swept, q, ends ? lifted(past_mm, outward, middle > 0 ? (j - middle) / middle : 0, own) : stands);
        continue;
      }
      const next = laidClear(at, sweptBack(past_mm, LEG_LENGTH * zone_mm, outward, aside, hand, rank, own), long_mm[q]!, radii_mm[q]!, clear, ahead_mm);
      put3(swept, q, normalize(sub(next, at)));
      at = next;
    }
  }

  const { pace, turns } = pacedOver({ starts, around: tied.around, leavesAt, crossesAt, long_mm, tied: tiedWays, folded });
  const spares = Array.from({ length: count }, (_, j) => j).filter((j) => cutAt[j]! + 1 < starts[j + 1]!);
  const packed = Float64Array.from({ length: count }, (_, j) => PACKED[0] + (PACKED[1] - PACKED[0]) * randomFrom(childSeed(childSeed(seed, DEPTHS), j))());
  const { order, kept, ...fuzz } = fuzzOf(tied, barbGone, gone_mm, { starts, positions_mm, leavesAt, cutAt, tied: tiedWays });
  const motion: WingMotion = {
    starts,
    positions_mm,
    radii_mm,
    depth: whole.depth,
    packed,
    around: tied.around,
    leavesAt,
    crossesAt,
    heldAt,
    cutAt,
    long_mm,
    tied: tiedWays,
    folded,
    swept,
    pace,
    turns,
    ...fuzz,
    keptFuzz: BARBULE_POINTS * kept,
    under,
    zone_mm,
    collar_mm,
    fiber_mm,
    level_mm: highest_mm,
    ends: ends ? "cut" : "legs",
  };
  const { barbules } = tied.fibers;
  const fuzzOnly = (some: Uint32Array): FiberSet => partsOf(barbules, some.map((f) => barbules.starts[f]!), some.map((f) => barbules.starts[f + 1]! - 1));
  return {
    fibers: { barbs: partsOf(whole, starts.subarray(0, count), cutAt), barbules: fuzzOnly(order.slice(0, kept)) },
    spare: { barbs: partsOf(whole, spares.map((j) => cutAt[j]!), spares.map((j) => starts[j + 1]! - 1)), barbules: fuzzOnly(order.slice(kept)) },
    material: tied.material,
    wrap,
    span: { from: collar_mm[0] / zone_mm, to: tied.station },
    line_mm: Float64Array.from(points.flat()),
    over,
    motion,
  };
}

/** How far past the collar a tip is still in the groove in front of it, and how much further it has turned to where it goes from there, in millimetres. */
const GROOVE_MM = 0.15;
const TURNS_MM = 0.7;

/** The way a tip goes that stands up in front of the collar, so far past it: up out of the groove, and then forward over what is in front (W5). `side` is the fiber's place in the bunch, -1 to 1, and `own` its own chances, each -1 to 1. */
function standing(past_mm: number, outward: Vec3, aside: Vec3, side: number, own: readonly number[]): Vec3 {
  const up: Vec3 = [-0.12, outward[1], outward[2]];
  const forward = add([-0.77 - 0.05 * own[1]! - 0.03 * past_mm, 0.78 - 0.05 * past_mm, 0], scale(aside, 0.1 * side + 0.08 * own[0]!));
  const turned = smooth((past_mm - GROOVE_MM) / TURNS_MM);
  return normalize(combine(up, 1 - turned, forward, turned));
}

/** The way an end goes that is lifted to be cut, so far past the collar: up out of the groove as it stood, and straight up from there. */
function lifted(past_mm: number, outward: Vec3, side: number, own: readonly number[]): Vec3 {
  const turned = smooth((past_mm - GROOVE_MM) / TURNS_MM);
  return normalize(combine([-0.12, outward[1], outward[2]], 1 - turned, [-0.1 - 0.05 * own[1]!, 1, 0.1 * side + 0.08 * own[0]!], turned));
}

/** The way a leg goes, so far past the collar: up out of the groove, out round the body to its own side, and back along it, bending a little further back to its tip (W4). `rank` is its place among its side's legs, -1 to 1: the higher it is, the higher and the further back the leg goes. */
export function sweptBack(past_mm: number, leg_mm: number, outward: Vec3, aside: Vec3, hand: 1 | -1, rank: number, own: readonly number[]): Vec3 {
  const round = normalize(add([0.05, 0, 0], combine(outward, 0.3, aside, hand)));
  const back = normalize([0.62 + 0.16 * rank + 0.06 * own[1]!, -0.36 + 0.2 * rank + 0.08 * own[2]!, hand * (0.72 - 0.1 * rank)]);
  const tip = normalize([0.8 + 0.1 * rank, -0.42 + 0.16 * rank + 0.12 * own[3]!, hand * (0.6 - 0.12 * rank)]);
  const out = smooth((past_mm - 0.12) / 0.25);
  const along = smooth((past_mm - 0.45) / 0.9);
  const bent = Math.min(1, Math.max(0, (past_mm - 0.6) / (leg_mm - 0.6)));
  const leaves = normalize(combine(outward, 1 - out, round, out));
  return normalize(combine(leaves, 1 - along, normalize(combine(back, 1 - bent, tip, bent)), along));
}

/** A way in the plane through the axis and a fiber, and out of it to the fiber's side. */
const inPlane = ([x, y, z]: Vec3, s: number, c: number): Vec3 => [x, y * c + z * s, z * c - y * s];

/**
 * How the fold goes round (W5). A fiber lies down piece by piece, and the rest
 * of it is turned with the piece it lies down with. For each point the fiber
 * lies down after another: the turn that has taken the rest there, and how far
 * the fold has then gone. It goes at an even pace round the bends, and hardly
 * waits where the case is straight. What was bent up along the body as it was
 * tied in would bend down into it when it is turned over, so the rest is
 * turned only as far as its steepest piece lets it.
 */
function pacedOver({ starts, around, leavesAt, crossesAt, long_mm, tied, folded }: Pick<WingMotion, "starts" | "around" | "leavesAt" | "crossesAt" | "long_mm" | "tied" | "folded">): Pick<WingMotion, "pace" | "turns"> {
  const total = starts[starts.length - 1]!;
  const pace = new Float64Array(total);
  const turns = new Float64Array(2 * total);
  around.forEach((angle, j) => {
    const [s, c] = sinCos(angle);
    // The turn that takes the steepest of a piece and those after it to where that piece lies.
    let [along, out] = [1, -1];
    for (let q = starts[j + 1]! - 2; q >= leavesAt[j]!; q--) {
      const a = inPlane(at3(tied, q), s, c);
      if (along * a[1] - out * a[0] > 0) [along, out] = [a[0], a[1]];
      if (q >= crossesAt[j]!) continue;
      const b = inPlane(at3(folded, q), s, c);
      const [x, r] = [along * b[0] + out * b[1], along * b[1] - out * b[0]];
      const l = Math.sqrt(x * x + r * r);
      // Never down: what would first be let down on to the body stays where it is until the fold lifts it.
      turns.set(r < 0 && x > 0 ? [1, 0] : [x / l, r / l], 2 * (q + 1));
    }
    turns.set([1, 0], 2 * leavesAt[j]!);
    for (let q = leavesAt[j]!; q < crossesAt[j]!; q++) {
      const [x, r] = [turns[2 * q + 2]! - turns[2 * q]!, turns[2 * q + 3]! - turns[2 * q + 1]!];
      pace[q + 1] = pace[q]! + Math.sqrt(x * x + r * r) + HARDLY_WAITS * long_mm[q]!;
    }
  });
  return { pace, turns };
}

/** Some stretches of a set's points, each a fiber of its own, given by the numbers of their first and last points: everything but where they are, which a pose says. */
function partsOf(set: FiberSet, first: ArrayLike<number>, last: ArrayLike<number>): FiberSet {
  const starts = new Uint32Array(first.length + 1);
  for (let f = 0; f < first.length; f++) starts[f + 1] = starts[f]! + last[f]! - first[f]! + 1;
  const made = roomFrom(starts);
  for (const name of ["radii_mm", "u", "along", "shade", "depth"] as const) {
    const from = set[name];
    const to = made[name];
    let q = 0;
    for (let f = 0; f < first.length; f++) for (let p = first[f]!; p <= last[f]!; p++) to[q++] = from[p]!;
  }
  return made;
}

/** The bunch's barbules, as the poses need them, and their numbers in the bunch in the order they are then in: the ones that are kept first, and how many those are. */
function fuzzOf(
  tied: TieInResult,
  barbGone: Float64Array,
  gone_mm: Float64Array,
  { starts, positions_mm, leavesAt, cutAt, tied: ways }: Pick<WingMotion, "starts" | "positions_mm" | "leavesAt" | "cutAt" | "tied">,
): Pick<WingMotion, "goesWith" | "offsets_mm" | "fuzz_mm" | "fuzzDepth"> & { readonly order: Uint32Array; readonly kept: number } {
  const { barbs, barbules } = tied.fibers;
  const last = new Uint32Array(ways.length / 3);
  const frames = new Float64Array(3 * ways.length);
  tied.around.forEach((angle, j) => {
    const [s, c] = sinCos(angle);
    for (let q = leavesAt[j]!; q + 1 < starts[j + 1]!; q++) {
      framed(frames, q, at3(ways, q), s, c);
      last[q] = starts[j + 1]! - 2;
    }
  });
  // The piece each one stands on, and with that if it is kept.
  const foot = new Uint32Array(barbules.fiberCount);
  const [kept, spare]: [number[], number[]] = [[], []];
  // They come fiber by fiber, and in order along each, so the piece is sought from the one before on.
  for (let f = 0, j = 0, q = leavesAt[0]!; f < barbules.fiberCount; f++) {
    const on = Math.floor(tied.stands[f]!);
    while (barbs.starts[j + 1]! <= on) q = leavesAt[++j]!;
    const at_mm = barbGone[on]! + (barbGone[on + 1]! - barbGone[on]!) * (tied.stands[f]! - on);
    while (q < last[q]! && gone_mm[q + 1]! <= at_mm) q++;
    foot[f] = q;
    (q < cutAt[j]! ? kept : spare).push(f);
  }
  const order = Uint32Array.from([...kept, ...spare]);
  const goesWith = new Uint32Array(barbules.pointCount);
  const offsets_mm = new Float64Array(3 * barbules.pointCount);
  const fuzz_mm = new Float32Array(barbules.pointCount);
  const fuzzDepth = new Float32Array(barbules.pointCount);
  let b = 0;
  for (const f of order) {
    let q = foot[f]!;
    for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++, b++) {
      const x = barbules.positions[3 * p]!;
      const y = barbules.positions[3 * p + 1]!;
      const z = barbules.positions[3 * p + 2]!;
      // On to the piece it lies beside, so that a barbule bends with its fiber.
      while (q < last[q]! && (x - positions_mm[3 * q + 3]!) * ways[3 * q]! + (y - positions_mm[3 * q + 4]!) * ways[3 * q + 1]! + (z - positions_mm[3 * q + 5]!) * ways[3 * q + 2]! > 0) q++;
      const dx = x - positions_mm[3 * q]!;
      const dy = y - positions_mm[3 * q + 1]!;
      const dz = z - positions_mm[3 * q + 2]!;
      goesWith[b] = q;
      fuzz_mm[b] = barbules.radii_mm[p]!;
      fuzzDepth[b] = barbules.depth[p]!;
      for (let a = 0; a < 3; a++) offsets_mm[3 * b + a] = dx * frames[9 * q + 3 * a]! + dy * frames[9 * q + 3 * a + 1]! + dz * frames[9 * q + 3 * a + 2]!;
    }
  }
  return { order, kept: kept.length, goesWith, offsets_mm, fuzz_mm, fuzzDepth };
}

/** Writes a piece's own directions: along it, out of its bend in the fiber's plane, and to the fiber's side. */
function framed(frames: Float64Array, q: number, way: Vec3, s: number, c: number): void {
  const side = orthonormalize([0, -s, c], way);
  put3(frames, 3 * q, way);
  put3(frames, 3 * q + 1, cross(side, way));
  put3(frames, 3 * q + 2, side);
}

/** Turns a piece's own directions the shortest way round to where it goes along another way. */
function turnedTo(frames: Float64Array, q: number, way: Vec3): void {
  const from = at3(frames, 3 * q);
  const cosine = dot(from, way);
  const axis = cross(from, way);
  put3(frames, 3 * q, way);
  if (1 + cosine < 1e-6) {
    // Right round: the side stays, and out of the bend is the other way.
    for (let a = 3; a < 6; a++) frames[9 * q + a]! *= -1;
    return;
  }
  for (const k of [1, 2]) {
    const direction = at3(frames, 3 * q + k);
    const across = cross(axis, direction);
    put3(frames, 3 * q + k, add(add(direction, across), scale(cross(axis, across), 1 / (1 + cosine))));
  }
}

/** The way each piece of one fiber goes in a pose, written into `ways` at its own place. */
function writeWays(ways: Float64Array, m: WingMotion, j: number, { fold, sweep }: Pick<WingPose, "fold" | "sweep">, held?: Holding): void {
  const [first, end] = [m.starts[j]!, m.starts[j + 1]! - 1];
  const [leaves, crosses, collar] = [m.leavesAt[j]!, m.crossesAt[j]!, m.heldAt[j]!];
  const [s, c] = sinCos(m.around[j]!);
  // How far the fiber lies down already, and the turn that has taken the rest of it there.
  const lies = m.pace[crosses]! * Math.min(1, Math.max(0, fold / ROUND_BY));
  let laid = leaves;
  while (laid < crosses && m.pace[laid + 1]! <= lies) laid++;
  const share = laid < crosses ? (lies - m.pace[laid]!) / (m.pace[laid + 1]! - m.pace[laid]!) : 0;
  const next = Math.min(laid + 1, crosses);
  let cosine = m.turns[2 * laid]! * (1 - share) + m.turns[2 * next]! * share;
  let sine = m.turns[2 * laid + 1]! * (1 - share) + m.turns[2 * next + 1]! * share;
  const l = Math.sqrt(cosine * cosine + sine * sine);
  cosine /= l;
  sine /= l;
  const swung = m.pace[crosses]! > 0 ? smooth((3 * lies) / m.pace[crosses]!) : 0;
  const down = smooth((fold - DOWN_FROM) / (1 - DOWN_FROM));
  // On the way down between the body and what is in front of it, a fiber slides over the edges of both.
  const clear = down > 0 && down < 1 ? clearOfSurface(m.zone_mm, m.under) : undefined;
  const moves = m.cutAt[j]! > collar;
  const aside: Vec3 = [0, 0.35, s < 0 ? -0.94 : 0.94];
  // What swings trails behind, until it is pulled down: the tangent of half the angle its tip is behind by.
  const trails = fold < 1 ? TRAILS[m.ends] * smooth(fold / TRAILS_BY) : 0;
  // Butts bend so far that they roll over: an end lies as it was tied in until the bend comes to it, and never further back.
  const turned = m.ends === "cut" ? sine / Math.max(1e-6, 1 + cosine) : Infinity;
  let rest_mm = 0;
  if (trails > 0) for (let q = laid; q < end; q++) rest_mm += m.long_mm[q]!;
  let at = at3(m.positions_mm, first);
  let under: HeldDown | undefined;
  let loose_mm = 0;
  for (let q = first; q < end; q++) {
    let way = at3(m.folded, q);
    if (q >= laid && fold < 1) {
      const [along, out, side] = inPlane(at3(m.tied, q), s, c);
      const [straightX, straightR] = [along * cosine - out * sine, along * sine + out * cosine];
      loose_mm += m.long_mm[q]!;
      const behind = trails > 0 ? Math.min(turned, (trails * loose_mm) / rest_mm) : 0;
      const [backCosine, backSine] = [(1 - behind * behind) / (1 + behind * behind), (2 * behind) / (1 + behind * behind)];
      const [x, r] = [straightX * backCosine + straightR * backSine, straightR * backCosine - straightX * backSine];
      // Free, the fibers go side by side, and not each in its own plane. Where one lies down it goes round with the body.
      const together = 1 - swung * (1 - smooth(loose_mm / TOGETHER_MM));
      const e = (side + (out - r) * s) * together;
      const free = normalize([x, r * c - e * s, r * s + e * c]);
      way = down > 0 ? normalize(combine(free, 1 - down, way, down)) : free;
    }
    if (sweep > 0 && moves && q >= collar) {
      const back = at3(m.swept, q);
      // The legs go out to their own side on their way back. Ends that are lifted go straight up.
      if (sweep >= 1) way = back;
      else if (m.ends === "cut") way = normalize(combine(way, 1 - sweep, back, sweep));
      else way = normalize(add(combine(way, (1 - sweep) * (1 - sweep), aside, SWEEPS_OUT * sweep * (1 - sweep)), scale(back, sweep * sweep)));
    }
    if (held && m.ends === "legs" && moves && q >= collar) {
      if (q === collar) under = heldDown(at, m, j, held);
      if (under!.share > 0) way = normalize(combine(way, 1 - under!.share, at3(under!.ways, q - collar), under!.share));
    }
    if (clear && q >= crosses) way = normalize(sub(laidClear(at, way, m.long_mm[q]!, m.radii_mm[q]!, clear, 0), at));
    at = addScaled(at, way, m.long_mm[q]!);
    put3(ways, q, way);
  }
}

/** What holds the legs down. */
interface Holding {
  readonly by: Band;
  readonly wound: number;
  /** Where the rear edge of the turns is: the first of them lies there, and what is held leaves from it. */
  readonly edge_mm: number;
  readonly clear: Clear;
}

/** The way each piece of a leg goes when it is all the way down, from the collar on, and how far down it is. */
interface HeldDown {
  readonly ways: Float64Array;
  readonly share: number;
}

/** Whether a wing case has turns of a band over it (W8): over the groove its tips come up in, or over the collar behind that. */
export const isHeldBy = ({ motion: m }: Pick<WingCaseResult, "motion">, band_mm: Band["band_mm"]): boolean => band_mm[0] < m.collar_mm[1] && band_mm[1] > m.collar_mm[0] - m.fiber_mm;

/** How thick what such a band goes over is, in millimetres: a leg, and nothing where the case has none. */
export const legsUnder_mm = ({ motion: m }: Pick<WingCaseResult, "motion">): number => (m.ends === "legs" && m.cutAt.some((cut, j) => cut > m.heldAt[j]!) ? 2 * m.fiber_mm : 0);

/**
 * What such a band finds under the hook, where there are no fibers: in front of
 * the collar what the case was folded over, and under the collar the surface
 * its thread is pulled tight on to. The surface the case leaves is higher.
 */
export function floorUnder({ motion: m }: Pick<WingCaseResult, "motion">): RadiusProfile {
  const last = m.under.radii_mm.length - 1;
  const ofCollar = (radii: Float64Array): Float64Array =>
    radii.map((radius_mm, i) => {
      const x = (i / last) * m.zone_mm;
      return x >= m.collar_mm[0] && x <= m.collar_mm[1] ? Math.max(radius_mm, m.level_mm) : radius_mm;
    });
  return { radii_mm: ofCollar(m.under.radii_mm), cornerRadii_mm: ofCollar(m.under.cornerRadii_mm) };
}

/** What holds the legs down (W8), or nothing where no thread is wound over them yet. */
function holdingOf({ wrap, motion: m }: Pick<WingCaseResult, "wrap" | "motion">, held: Held | undefined): Holding | undefined {
  if (!held || !(held.wound > 0)) return undefined;
  const { by, wound } = held;
  // A leg lies on the body with the collar on it, and on the thread's own level as far back as the thread goes. In front of the collar nothing is in its way.
  const last = m.under.radii_mm.length - 1;
  const radii_mm = wrap.over.radii_mm.map((radius_mm, i) => {
    const x = (i / last) * m.zone_mm;
    return x < m.collar_mm[0] ? 0 : x <= by.band_mm[1] ? Math.max(radius_mm, by.level_mm) : radius_mm;
  });
  return { by, wound, edge_mm: by.band_mm[1], clear: clearOfSurface(m.zone_mm, { radii_mm, cornerRadii_mm: radii_mm }) };
}

/** Lays a leg down from where the collar lets it go, held (W8): on the body, and no higher than under the thread as long as a piece begins in front of the turns' rear edge. It is down when the thread first comes over any of it. */
function heldDown(from: Vec3, m: WingMotion, j: number, held: Holding): HeldDown {
  const { by, wound, edge_mm, clear } = held;
  const [first, end] = [m.heldAt[j]!, m.starts[j + 1]! - 1];
  const ways = new Float64Array(3 * (end - first));
  let at = from;
  let passes = Infinity;
  for (let q = first; q < end; q++) {
    const long_mm = m.long_mm[q]!;
    let to = laidClear(at, heldWay(at, m, j, q, held), long_mm, m.radii_mm[q]!, clear, 0);
    passes = Math.min(passes, comesOver(by, at[0], at[1], at[2]));
    if (at[0] < edge_mm - SAME_MM) {
      const most_mm = by.level_mm + m.radii_mm[q]!;
      for (let k = 0; k < HELD_MOVES; k++) {
        const off = Math.sqrt(to[1] * to[1] + to[2] * to[2]);
        if (off <= most_mm) break;
        to = addScaled(at, normalize(sub([to[0], (to[1] * most_mm) / off, (to[2] * most_mm) / off], at)), long_mm);
      }
    }
    // The first turn lies at the edge the leg goes out over, and that is most often between two of its points.
    if (at[0] < edge_mm && to[0] > edge_mm) {
      const [, y, z] = combine(at, (to[0] - edge_mm) / (to[0] - at[0]), to, (edge_mm - at[0]) / (to[0] - at[0]));
      passes = Math.min(passes, comesOver(by, edge_mm, y, z));
    }
    put3(ways, q - first, normalize(sub(to, at)));
    at = to;
  }
  return { ways, share: comesDown(passes, wound, HELD_LEAD) };
}

/** The way a held leg goes from a place on it: up in the groove and round to its own side, back under the thread, and from the turns' rear edge on into the way it goes swept back. */
function heldWay(at: Vec3, m: WingMotion, j: number, q: number, { by, edge_mm }: Holding): Vec3 {
  const long_mm = m.long_mm[q]!;
  const off = Math.sqrt(at[1] * at[1] + at[2] * at[2]);
  const hand = j < (m.around.length - 1) / 2 ? -1 : 1;
  const outward: Vec3 = [0, at[1] / off, at[2] / off];
  const aside: Vec3 = [0, (-hand * at[2]) / off, (hand * at[1]) / off];
  const back = normalize(add([1, 0, 0], scale(aside, HELD_ASIDE)));
  // How much of the piece goes up to where a leg lies under the thread.
  const up = (by.level_mm + m.radii_mm[q]! - off) / long_mm;
  if (up * long_mm > LEAST_PIECE_MM) {
    const steepest = 1 / Math.sqrt(1 + HELD_ROUND * HELD_ROUND);
    // The last piece on the way up goes on back over the edge of the collar.
    return up > steepest ? add(scale(outward, steepest), scale(aside, HELD_ROUND * steepest)) : add(scale(outward, up), scale(back, Math.sqrt(1 - up * up)));
  }
  if (at[0] < edge_mm) return normalize(add(back, scale(outward, up)));
  let bent = q;
  for (let past_mm = 0, k = m.heldAt[j]!; k < m.cutAt[j]! && past_mm < BENT_BY_MM; k++) {
    past_mm += m.long_mm[k]!;
    bent = Math.max(q, k);
  }
  return normalize(combine(back, 1, sub(at3(m.swept, bent), back), smooth((at[0] - edge_mm + 0.5 * long_mm) / HELD_BEND_MM)));
}

/** The bunch's fibers in a pose, each whole: where the points of their middles are, and which way each piece goes. */
function posed({ motion: m, wrap }: Pick<WingCaseResult, "motion" | "wrap">, pose: WingPose, held: Held | undefined): { readonly line: Float64Array; readonly ways: Float64Array } {
  const line = m.positions_mm.slice();
  const ways = new Float64Array(line.length);
  const holding = holdingOf({ wrap, motion: m }, held);
  for (let j = 0; j < m.around.length; j++) {
    writeWays(ways, m, j, pose, holding);
    for (let q = m.leavesAt[j]!; q + 1 < m.starts[j + 1]!; q++) for (let a = 0; a < 3; a++) line[3 * q + 3 + a] = line[3 * q + a]! + ways[3 * q + a]! * m.long_mm[q]!;
  }
  return { line, ways };
}

/**
 * Where a wing case is in a pose and nothing more: the points of its fibers'
 * middles, three numbers each. They are the same points as in the bundles
 * wingCaseAt gives, of its fibers and its spare ends together, and take a
 * quarter of the time, since most of its time goes to the barbules.
 */
export const wingLineAt = (made: Pick<WingCaseResult, "motion" | "wrap">, pose: WingPose, held?: Held): Float32Array => Float32Array.from(posed(made, pose, held).line);

/**
 * The wing case in a pose: the result's own fibers and spare ends, with their
 * points where they are then. Where the points are, and how deep the fibers
 * lie in the case, is all that changes from one pose to another, and no fiber
 * is longer or shorter in one than in another. In
 * `{ fold: 0, collar: 0, sweep: 0 }` the two together are the bunch as it was
 * tied in. A pose is for a player: the finished one is in the result. `held`
 * says which turns a later step winds over it, and how many are on (W8).
 */
export function wingCaseAt({ fibers, spare, motion: m, wrap }: Pick<WingCaseResult, "fibers" | "spare" | "motion" | "wrap">, pose: WingPose, held?: Held): { readonly fibers: FiberBundle; readonly spare: FiberBundle } {
  const count = m.around.length;
  const total = m.starts[count]!;
  const { line, ways } = posed({ motion: m, wrap }, pose, held);
  const frames = new Float64Array(9 * total);
  const still = pose.sweep > 0 ? new Float64Array(3 * total) : ways;
  for (let j = 0; j < count; j++) {
    const [s, c] = sinCos(m.around[j]!);
    if (still !== ways) writeWays(still, m, j, { fold: pose.fold, sweep: 0 });
    for (let q = m.starts[j]!; q + 1 < m.starts[j + 1]!; q++) {
      framed(frames, q, at3(still, q), s, c);
      if (still !== ways && q >= m.heldAt[j]!) turnedTo(frames, q, at3(ways, q));
    }
  }
  // Between the place they were tied in and the collar the fibers come to lie side by side, in one another's shadow.
  const depth = m.depth.slice();
  const inCase = new Float32Array(total);
  for (let j = 0; j < count; j++) for (let q = m.leavesAt[j]!; q <= m.heldAt[j]!; q++) inCase[q] = m.packed[j]! * smooth(pose.fold);
  for (let q = 0; q < total; q++) depth[q] = Math.max(depth[q]!, inCase[q]!);
  const fuzzDepth = m.fuzzDepth.slice();
  for (let b = 0; b < fuzzDepth.length; b++) fuzzDepth[b] = Math.max(fuzzDepth[b]!, inCase[m.goesWith[b]!]!);
  const spares = Array.from({ length: count }, (_, j) => j).filter((j) => m.cutAt[j]! + 1 < m.starts[j + 1]!);
  /** A set's points, each fiber's from the one of the whole fiber it starts at. What a set has after the case's own fibers is left for its maker (wingbutts.ts). */
  const barbsOf = (set: FiberSet, first: ArrayLike<number>): FiberSet => {
    const placed = { ...set, positions: new Float32Array(3 * set.pointCount), depth: Float32Array.from(set.depth) };
    for (let f = 0; f < first.length; f++) {
      const [from, to] = [first[f]!, first[f]! + set.starts[f + 1]! - set.starts[f]!];
      placed.positions.set(line.subarray(3 * from, 3 * to), 3 * set.starts[f]!);
      placed.depth.set(depth.subarray(from, to), set.starts[f]!);
    }
    return placed;
  };
  const fuzz = fuzzAt(m, line, frames, pose, held);
  /** The barbules of a set, from the one of all of them it starts at. */
  const fuzzIn = (set: FiberSet, from: number, to: number): FiberSet => {
    const placed = { ...set, positions: new Float32Array(3 * set.pointCount), depth: Float32Array.from(set.depth) };
    placed.positions.set(fuzz.subarray(3 * from, 3 * to));
    placed.depth.set(fuzzDepth.subarray(from, to));
    return placed;
  };
  return {
    fibers: { barbs: barbsOf(fibers.barbs, m.starts.subarray(0, count)), barbules: fuzzIn(fibers.barbules, 0, m.keptFuzz) },
    spare: { barbs: barbsOf(spare.barbs, spares.map((j) => m.cutAt[j]!)), barbules: fuzzIn(spare.barbules, m.keptFuzz, m.goesWith.length) },
  };
}

/** How fast a barbule that comes out behind a collar rises there, in millimetres for each along the hook. */
const OUT_BEHIND = 0.5;

/** The barbules' points in a pose, those that are kept first: each beside its place on its fiber, out of the body, and not through the collar. */
function fuzzAt(m: WingMotion, line: Float64Array, frames: Float64Array, { fold, sweep }: WingPose, held?: Held): Float32Array {
  const fuzz = new Float32Array(m.offsets_mm.length);
  const [collarFront, collarRear] = m.collar_mm;
  // The collar comes down on the barbules with the fibers they stand on. In front of it they are let up again as the legs part.
  const above_mm = 1 - smooth((fold - DOWN_FROM) / (1 - DOWN_FROM));
  const free_mm = smooth(4 * sweep);
  const turnsOn = held !== undefined && held.wound > 0;
  // Held, a leg lies so low over the collar that how far out its barbules are no longer tells them from what is under the collar. What they stand on does.
  const onLeg = new Uint8Array(line.length / 3);
  // Where the ends are cut and nothing goes back over the collar, all that stands on a fiber up to where that holds it is under it.
  const allUnder = m.ends === "cut";
  if (turnsOn || allUnder) for (let j = 0; j < m.around.length; j++) onLeg.fill(1, m.heldAt[j]!, m.starts[j + 1]!);
  /** Of the point before: how far out it stands without the turns, and how much of the way down under them it is. That is not there for one they do not reach. */
  let last: { readonly stood_mm: number; readonly share?: number } = { stood_mm: 0 };
  for (let b = 0; b < m.goesWith.length; b++) {
    const q = m.goesWith[b]!;
    const along = m.offsets_mm[3 * b]!;
    const out = m.offsets_mm[3 * b + 1]!;
    const side = m.offsets_mm[3 * b + 2]!;
    let x = line[3 * q]! + along * frames[9 * q]! + out * frames[9 * q + 3]! + side * frames[9 * q + 6]!;
    let y = line[3 * q + 1]! + along * frames[9 * q + 1]! + out * frames[9 * q + 4]! + side * frames[9 * q + 7]!;
    let z = line[3 * q + 2]! + along * frames[9 * q + 2]! + out * frames[9 * q + 5]! + side * frames[9 * q + 8]!;
    if (fold > 0 && x > 0 && x < m.zone_mm) {
      const surface_mm = profileRadiusAt(m.under, x / m.zone_mm);
      // While the fold goes over, what stands on a fiber that is still high up is pressed no lower than that fiber is.
      const high_mm = allUnder && fold < 1 ? Math.max(above_mm, Math.sqrt(line[3 * q + 1]! * line[3 * q + 1]! + line[3 * q + 2]! * line[3 * q + 2]!) - surface_mm - m.fiber_mm) : above_mm;
      const off = Math.sqrt(y * y + z * z);
      let to = off;
      const under = turnsOn && x > held.by.band_mm[0] - m.fiber_mm && x < held.by.band_mm[1] + COLLAR_REACH_MM;
      const passes = under ? passesAt(y, z) : 0;
      const down = under ? comesDown(passes, held.wound, HELD_LEAD) : 0;
      if (x > collarFront - 2 * m.fiber_mm && x < collarRear && (off < surface_mm + UNDER_COLLAR_MM || (allUnder && onLeg[q] === 0))) {
        to = Math.min(to, surface_mm + 2 * m.fiber_mm - m.fuzz_mm[b]! + high_mm + (x < collarFront ? free_mm : 0) + (onLeg[q] ? UNDER_COLLAR_MM * down : 0));
      } else if (allUnder && onLeg[q] === 0 && x >= collarRear && fuzz[3 * (b - (b % BARBULE_POINTS))]! < collarRear) {
        // One that stands on what is under the collar and comes out behind it rises from there, and not at once: a straight piece of it would go through the thread's edge.
        to = Math.min(to, surface_mm + 2 * m.fiber_mm - m.fuzz_mm[b]! + high_mm + OUT_BEHIND * (x - collarRear));
      }
      to = Math.max(to, surface_mm + m.fuzz_mm[b]!);
      if (under) {
        // The turns come down on them as they come round, and beside those that are on they rise. None is left in front of the band.
        x += Math.max(0, held.by.band_mm[0] + m.fuzz_mm[b]! - x) * down;
        const [front, rear] = coveredAt(held.by, passes, held.wound, HELD_LEAD);
        const before = b % BARBULE_POINTS > 0 ? 3 * (b - 1) : -1;
        // One that goes in under the turns from in front of them does not rise there, or a straight piece of it would go through the thread's edge. Those that stand on a leg point back, so it is the point before that is in front. It comes down as this one comes to the edge.
        const arrives = smooth(1 + (x - front) / COMES_IN_MM);
        if (before >= 0 && fuzz[before]! < front && arrives > 0) {
          const { stood_mm, share = down } = last;
          const lower_mm = stood_mm + Math.min(0, held.by.level_mm + m.fuzz_mm[b - 1]! + BESIDE_COLLAR * (front - fuzz[before]!) * (1 - arrives) - stood_mm) * share;
          const closer = lower_mm / Math.sqrt(fuzz[before + 1]! * fuzz[before + 1]! + fuzz[before + 2]! * fuzz[before + 2]!);
          fuzz[before + 1]! *= closer;
          fuzz[before + 2]! *= closer;
        }
        const most_mm = held.by.level_mm + m.fuzz_mm[b]! + BESIDE_COLLAR * Math.max(0, front - x, x - rear);
        const share = down * reachesBehind(x - held.by.band_mm[1]);
        last = { stood_mm: to, share };
        if (to > most_mm) to += (most_mm - to) * share;
      } else last = { stood_mm: to };
      if (to !== off) {
        y *= to / off;
        z *= to / off;
      }
    }
    fuzz[3 * b] = x;
    fuzz[3 * b + 1] = y;
    fuzz[3 * b + 2] = z;
    if (fold > 0 && x < collarFront && b % BARBULE_POINTS > 0) upAgainstWall(fuzz, b, m);
  }
  return fuzz;
}

/** A piece of a barbule that would go through the edge of a wall in front of the collar, as a bead's is, stands up against it. */
function upAgainstWall(positions: Float32Array, p: number, m: WingMotion): void {
  positions[3 * p] = clearOfWalls(m.under, m.zone_mm, m.collar_mm[0], at3(positions, p - 1), at3(positions, p), -1);
}

/** What is further than this from the body over the collar's place is over the collar, and not under it, in millimetres. */
const UNDER_COLLAR_MM = 0.2;

/** How much of the tips lies over the edge of what is in front of the groove while the fold goes down, in millimetres. */
const OVER_EDGE_MM = 0.5;

/** How many places along the case its height is read at for what lies under it. */
const PLACES = 128;

/**
 * The fibers of an earlier step, pressed down by a wing case in a pose (W6):
 * those under the case lower than its fibers, and those under the collar on to
 * the body, as far as the collar is wound. It is the bundle it was given with
 * other positions, and darker where it is covered. Which steps' fibers it is
 * for is the runner's to know (stack.ts).
 */
export function pressedUnder({ motion: m }: Pick<WingCaseResult, "motion">, bundle: FiberBundle, { fold, collar }: WingPose): FiberBundle {
  // The middle fiber, in its plane.
  const j = Math.floor(m.around.length / 2);
  const [s, c] = sinCos(m.around[j]!);
  const ways = new Float64Array(3 * m.starts[m.around.length]!);
  writeWays(ways, m, j, { fold, sweep: 0 });
  const from = at3(m.positions_mm, m.leavesAt[j]!);
  const path: Plane[] = [[from[0], from[1] * c + from[2] * s]];
  let past_mm = 0;
  let groove = path[0]!;
  for (let q = m.leavesAt[j]!; q + 1 < m.starts[j + 1]! && past_mm < OVER_EDGE_MM; q++) {
    const [along, out] = inPlane(at3(ways, q), s, c);
    const [x, r] = path[path.length - 1]!;
    path.push([x + along * m.long_mm[q]!, r + out * m.long_mm[q]!]);
    if (q < m.heldAt[j]!) groove = path[path.length - 1]!;
    else past_mm += m.long_mm[q]!;
  }
  // How high it is over each of a row of places, where it goes to the front over them. Down in the groove it holds what is there.
  const front = m.collar_mm[0] - 4 * m.fiber_mm;
  const rear = path.reduce((most, [x]) => Math.max(most, x), 0);
  const lifted_mm = 1 - smooth((fold - DOWN_FROM) / (1 - DOWN_FROM));
  const heights = new Float64Array(PLACES + 1).fill(Infinity);
  const placeAt = (k: number): number => front + ((rear - front) * k) / PLACES;
  for (let i = 1; i < path.length; i++) {
    const [ax, ar] = path[i - 1]!;
    const [bx, br] = path[i]!;
    if (!(bx < ax)) continue;
    for (let k = 0; k <= PLACES; k++) {
      const at = placeAt(k);
      if (at <= ax && at >= bx) heights[k] = Math.min(heights[k]!, ar + ((br - ar) * (at - ax)) / (bx - ax));
    }
  }
  for (let k = 0; k <= PLACES; k++) if (placeAt(k) < groove[0]) heights[k] = Math.min(heights[k]!, groove[1] + lifted_mm);

  const [outerSin, outerCos] = sinCos(Math.abs(m.around[0]!));
  const [collarFront, collarRear] = m.collar_mm;
  const turn_mm = (collarRear - collarFront) / (COLLAR_TURNS + 1);
  const wound_mm = collar * (collarRear - collarFront + turn_mm);
  const press = (set: FiberSet): FiberSet => {
    const positions = set.positions.slice();
    const depth = set.depth.slice();
    for (let p = 0; p < set.pointCount; p++) {
      const x = positions[3 * p]!;
      if (!(x >= 0 && x <= m.zone_mm)) continue;
      const y = positions[3 * p + 1]!;
      const z = positions[3 * p + 2]!;
      const off = Math.sqrt(y * y + z * z);
      const surface_mm = profileRadiusAt(m.under, x / m.zone_mm);
      let to = off;
      // The collar goes on from the rear, all the way round.
      const beside_mm = Math.max(0, collarFront - x, x - collarRear);
      if (wound_mm > 0 && beside_mm < COLLAR_REACH_MM) {
        const passed = Math.min(1, Math.max(0, (wound_mm - Math.max(0, collarRear - x)) / turn_mm));
        to = Math.min(to, surface_mm + BESIDE_COLLAR * beside_mm + (1 - passed));
      }
      if (x >= front && x <= rear) {
        const k = ((x - front) / (rear - front)) * PLACES;
        const i = Math.min(PLACES - 1, Math.floor(k));
        const height = heights[i]! === Infinity || heights[i + 1]! === Infinity ? Infinity : heights[i]! + (heights[i + 1]! - heights[i]!) * (k - i);
        // How far aside of the outermost fiber it is. What is on the other half of the body is not under the case.
        const facing = y * outerCos + Math.abs(z) * outerSin;
        const aside_mm = Math.max(0, Math.abs(z) * outerCos - y * outerSin - m.fiber_mm);
        if (height < Infinity && facing > 0) {
          const covered = smooth(1 - aside_mm / m.fiber_mm);
          depth[p] = Math.max(depth[p]!, SHADED * covered * smooth(1 - (height - off) / SHADED_FROM_MM));
          to = Math.min(to, Math.max(surface_mm, height - m.fiber_mm - set.radii_mm[p]!) + BESIDE_CASE * aside_mm);
        }
      }
      if (to < off) {
        positions[3 * p + 1] = (y * to) / off;
        positions[3 * p + 2] = (z * to) / off;
      }
    }
    return { ...set, positions, depth };
  };
  const barbules = press(bundle.barbules);
  // A barbule whose foot is held down no longer reaches over the edge of what is in front of it.
  for (let f = 0; f < barbules.fiberCount; f++) {
    for (let p = barbules.starts[f]! + 1, held = false; p < barbules.starts[f + 1]!; p++) {
      held ||= barbules.positions[3 * p - 2] !== bundle.barbules.positions[3 * p - 2] || barbules.positions[3 * p - 1] !== bundle.barbules.positions[3 * p - 1];
      if (held && barbules.positions[3 * p]! < collarFront) upAgainstWall(barbules.positions, p, m);
    }
  }
  return { barbs: press(bundle.barbs), barbules };
}
