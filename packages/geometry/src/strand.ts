/**
 * The free end of a wound body: the rest of the fibers or herls it is wound
 * with, from where they leave the body's front to where they are cut. It hangs
 * by the tie-in (hold.ts) until it is taken up, goes round the armature once a
 * turn while the body grows out of it, goes under the turns that tie the body
 * off (tieoff.ts), and is trimmed there. It is on no finished fly, and no later
 * step lies on it. It is only there to be shown while its step goes on.
 *
 * `strandOf` works out once what does not change, as plain data. `strandAt`
 * gives the fibers in any pose, and depends on nothing but the two.
 *
 * A POSE
 * `take` is how far it is taken up, `wound` how many turns of the body are on,
 * `tie` how much of the tie-off is, `lift` how far it is lifted to be cut, and
 * `trim` how far what is cut off is gone. All but `wound` go from 0 to 1. They come
 * one after another: a pose with one of them above 0 has those before it at their
 * ends, and one that is trimmed and says nothing of `lift` is lifted all the way.
 * `aside` goes with any of
 * them: how far it is held aside, from 0 to 1, and 0 where a pose does not say.
 * Herls that are twisted up with a loop of the thread have two more, before
 * `take`: `loop` is how much of the loop is drawn out, and `twist` how far it and
 * the herls are twisted into one rope. They are at their ends where a pose does
 * not say, and nothing else asks for them.
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operation
 * implies the free end, and the readings are the owner's to change)
 * - L1. Where it leaves the body. The band the body is wound with ends in a
 *   slant (front.ts), and each fiber has its own place across the band
 *   (winding.ts, A1; flue.ts, H1). A fiber leaves where its place is when so
 *   many turns are on, on the tier's side when none is, and once round for each
 *   turn from there. So at every whole turn all of it points straight up on
 *   the tier's side, and straight down there where the body goes the other way
 *   round (winding.ts, A2). A few points of each fiber lie on the body before that,
 *   from under the fibers that are wound already. They lie on the tie-in's
 *   thread and on what else is really there (hold.ts, `core`), because whoever
 *   draws the body brings its open front down to there. Until the first turn has
 *   gone over the tie-in they come from the held fibers instead, out from under
 *   the thread, and as far from the axis as those.
 * - L2. How it goes on: straight, along the tangent, as something held tight
 *   does. The fibers gather over GATHERS_MM into a round bundle, that lies beside
 *   the body and not in it. It leaves with the slope the winding has there, which
 *   comes on over the first quarter of a turn and goes off as it is tied down.
 *   A band that is twisted has its bundle turn too, the same way round.
 * - L3. Before it is wound it hangs straight down beside the armature, on the
 *   tier's side. It is taken up in half a circle, out toward the tier. Where the
 *   body goes the other way round it sets off straight down, so it hangs as it
 *   will go already: there taking it up draws it out toward the tier, by
 *   DRAWN_OUT of a turn, and lets it down again.
 * - L4. How long it is. At most FREE_END_MM, which is far less than a feather's:
 *   the tier's hand is there, and it is not shown. And short enough to go past
 *   whatever of the armature is beside the body, a hook's point above all, with
 *   CLEARS_MM to spare, while it is taken up and while it goes round. It
 *   leaves along a tangent, so going round its end is further from the axis
 *   than it is long. The fibers differ in length by up to
 *   LENGTHS_VARY, and thin out at their ends. A herl's quill thins from where
 *   it leaves the body.
 * - L5. Beside a bead the bundle keeps its own radius and a fiber clear of it,
 *   and no fiber goes past the edge of its part of the zone on the way there.
 * - L6. The end. During the first ROOTS_UNDER of `tie` the fibers go in under
 *   the middle of the turns that tie them off, and lie no higher there than what
 *   those turns lie on. What is cut off then is L11's.
 * - L7. The fuzz. Barbules stand on the free part alone, and lean back toward
 *   the fiber's tip, which is on the body's side. They are made once and carried
 *   along with their fiber.
 * - L8. Held aside. A thread that is wound round the armature beside it would go
 *   through it once a turn, so the tier's hand holds it out of the way. It leans
 *   ASIDE_DEG along the armature from where it leaves the body, toward where the
 *   body starts: away from the turns that tie the body off, and from what is in
 *   front of those. L5 holds there too. A body that starts where a hook bends
 *   has it lean past the side of the bend, nearer to that than L4 has it be, but
 *   not into it.
 * - L9. A rope (flue.ts, H7; the numbers are guesses). The herls hang in a loose
 *   bundle, and a loop of the thread in hand is drawn out beside them, where that
 *   hangs when they are bound: two sides and a round bottom, as thick as a thread
 *   that is not pressed flat, and LOOP_LONGER than the longest herl can be, so that
 *   its bottom stands clear of their tips, though it goes aside on its way. Both
 *   its ends come out from under the bind. It is held BESIDE_MM from the herls on
 *   the side the body is wound to, which is as far as their flue reaches, or it
 *   could not be seen, and open by OPEN_MM to either side. Twisting brings it in among them, and turns all
 *   of them round each other from where they leave the hook on, the way the body's
 *   rope goes (flue.ts), ROPE_TURNS radians on each millimetre. It draws them
 *   together, and they get no longer: what goes round reaches less far. All the
 *   herls leave the body at one place then and not spread over the band, and what
 *   comes after goes for the rope as one: it is taken up, wound, held aside, tied
 *   down and cut. The thread is cut with the herls there, for its ends are under
 *   the bind.
 * - L10. Lifted. The tier's hand takes the free end out of the way of the thread
 *   that hangs there and holds it tight to be cut: fibers up, all but straight and
 *   a little to the front and toward the tier (LIFTED), and a rope down and back,
 *   and toward the tier (PULLED), where it stands clear under the body and is
 *   seen. It turns about where it comes out from under the turns, and nothing on
 *   the body moves. Where it hung down and goes up, it goes round by the tier's
 *   side, as when it is taken up.
 * - L11. Cut. Fibers are cut FIBERS_CUT_MM from the turns, or a little further out
 *   where the scissors need that, and a rope ROPE_CUT_MM: nearer to them there is no
 *   room for the blades under the body it was wound into. `cut` says where, and how the
 *   scissors lie (cuts.ts). What is cut off of fibers goes up with the hand, and a
 *   rope's end on along its own way, and down. What is left is `stub`, a few short
 *   lines from the turns to the cut. It slips in under them between SLIPS_IN of
 *   `trim`, with its fuzz, for the next turns press it flat, and no later step knows
 *   of it. The two sides of a rope's loop are cut there too, and are not drawn in
 *   the stub, where the herls hide them.
 *
 * WHERE THERE IS NONE
 * Nothing here refuses anything. A body whose armature leaves less than
 * LEAST_FREE_MM of room for it has no free end to show.
 */
import type { Material } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import type { KeepOutEdges } from "./bead";
import { clearOf, type Clear } from "./clear";
import { cutFrom, cutHeldUp, cutRope, goesUp, type Cut } from "./cuts";
import { barbulesOf, barbulesOn, goingRound, ownShade, roomFor, shadeAt, write, writeCombined, type BarbuleKind, type BarbulePlace, type BarbulePose, type FiberBundle, type FiberSet } from "./fibers";
import { FLUE_PER_MM, FLUE_RADIUS_MM, FLUE_TIP, ropeMiddle } from "./flue";
import { slantAt, TIERS_SIDE } from "./front";
import type { Hold } from "./hold";
import { alongAt, EVEN_PACE, type BandPace } from "./pace";
import { childSeed, randomFrom } from "./seed";
import type { ShellResult } from "./shell";
import { highestBetween, senseOf } from "./surface";
import type { TieOff } from "./tieoff";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, addScaled, at3, combine, cross, distance, dot, normalize, orthonormalize, put3, putTurn, scale, smooth, sub, turnedBy, type Vec3 } from "./vec3";

/** The longest a free end is, in millimetres, how far it stays from the rest of the armature, and the least of it there is room for where it is shown at all (L4). */
export const FREE_END_MM = 4;
const CLEARS_MM = 0.3;
const LEAST_FREE_MM = 1;

/** How much shorter than the longest a fiber may be, as a share (L4). */
const LENGTHS_VARY = 0.3;

/** How many points of a fiber lie on the body, and how many are free. */
const ON_BODY = 8;
const FREE = 9;
export const STRAND_POINTS = ON_BODY + FREE;

/** A rope (L9): how many points of a herl in it are free, and of the loop's sides and of half its bottom. */
const ROPE_FREE = 18;
const LOOP_FREE = [16, 5] as const;

/** How much longer than the herls the loop is, how far beside them it hangs, how far open to either side, and how far beside them and from each other its two ends leave the hook, in millimetres (L9). */
const LOOP_LONGER = 1.17;
const BESIDE_MM = 0.95;
const OPEN_MM = 0.22;
const LEAVES_MM = [0.2, 0.05] as const;

/** How far a rope turns on each millimetre, in radians, how far from its middle its herls and the thread are, in bundles, and how much further the herls are before it is twisted (L9). */
const ROPE_TURNS = 3.2;
const ROPE_WIDE = 0.9;
const LOOSE = 1.6;

/** How far under the fibers wound already it begins, in turns behind the slant of the band's end, and how far under the thread that holds it before that, in millimetres (L1). */
const UNDER_FRONT = 0.04;
const UNDER_THREAD_MM = 0.06;

/** Over how much of a turn it lets go of the tie-in, once the winding is past the place it was held at, and how many turns on the winding has left the bind behind (L1). */
const LETS_GO = 0.25;
const PAST_BIND = 0.6;

/** How far over what the body is wound on the middle of a quill lies, in its radii. A fiber lies on it (L1). */
const QUILL_OVER = 0.4;

/** Over how many millimetres the fibers gather, and how far on the first free point is (L2). */
const GATHERS_MM = 1.6;
const SETS_OFF_MM = 0.05;

/** The bundle's radius: so many times that of its fibers packed side by side, or so many herls (L2). */
const BUNDLED = 1.05;
const HERLS_WIDE = 1.3;

/** The most herls that lie in one row across the bundle. More lie in three. */
const ONE_ROW = 3;

/** How far a twisted band's bundle turns on each millimetre, in radians, and over how much of a turn the winding's slope comes on (L2). */
const TWISTS = 0.5;
const SLOPES_IN = 0.25;

/** How much of a fiber's and of a quill's radius is left at the end, from where on it thins, and how fast a quill does (L4). */
const END_THIN = 0.3;
const THINS_FROM = 0.6;
const QUILL_THIN = 0.45;
const QUILL_THINS = 3;

/** How far out toward the tier it is drawn as it is taken up where it hangs the way it will go already, in turns (L3). */
const DRAWN_OUT = 0.12;

/** Over how much of `tie` it goes under the thread (L6). */
const ROOTS_UNDER = 0.4;

/** How far it leans along the armature where it is held aside, in degrees (L8). */
const ASIDE_DEG = 40;

/** The way fibers are held to be cut, and a rope, and the way round that something goes that hung the other way (L10). */
const LIFTED: Vec3 = normalize([-0.22, 1, -0.2]);
const PULLED: Vec3 = normalize([0.63, -0.6, -0.5]);
const TOWARD_TIER: Vec3 = [0, 0, -1];
/** How far out toward the tier it goes on that way, against how far it goes at its two ends: as much as has it turn at about one pace. */
const GOES_ROUND = 3;

/** How far from the turns each is cut, in millimetres (L11). */
const FIBERS_CUT_MM = 0.3;
const ROPE_CUT_MM = 0.8;
/** How far a rope's end goes on along its own way once it is cut, at once and by the end, how far down by then, and how far toward the tier for each millimetre of that. */
const ROPE_GOES_MM = [0.15, 1.6] as const;
const ROPE_FALLS_MM = 2;
const ROPE_FALLS_TOWARD = 0.4;
/** Between which shares of `trim` what is left slips in under the turns, and how many points each of its lines has. */
const SLIPS_IN = [0.3, 0.8] as const;
const STUB_POINTS = 5;
/** How far apart the points are that a fiber has no more use for once it is cut, in millimetres: at its cut end, one behind the other. */
const SPENT_MM = 0.003;

/** The pose the barbules are made in: taken up, and a turn and a quarter on (L7). */
const COMBED: StrandPose = { take: 1, wound: 1.25, tie: 0, trim: 0 };

/** How far a barbule stands off its fiber, least and most, in degrees, how freely it bends aside, and the share of them there are, for fibers and for herl (L7). */
const FIBER_FUZZ = { opens_deg: [14, 28], loose: 0.6, free: 0.2 } as const;
const HERL_FUZZ = { opens_deg: [45, 70], loose: 0.5, free: 1 } as const;

/** How much of a barbule of a herl shows on the free end, as shares of its length, least and most: more than on a body, where each turn lies on the flue of the one before (flue.ts, H4). */
const FLUE_SHOWS = [0.2, 0.85] as const;

/** How deep the fibers lie among the others, on the body and free. A quill is at the core of its flue. */
const DEPTH_ON_BODY = 0.15;
const DEPTH_FREE = 0.25;

/** The stream of random numbers its barbules draw from. */
const BARBULES = 8_000_000;

const TWO_PI = 2 * Math.PI;

/** How far a body and its free end are. The header says what each number means. */
export interface StrandPose {
  readonly take: number;
  readonly wound: number;
  readonly tie: number;
  readonly lift?: number;
  readonly trim: number;
  readonly aside?: number;
  readonly loop?: number;
  readonly twist?: number;
}

/** What a pose is worked out from, besides the pose: plain data, all of it as the body was built. Lengths are in millimetres, and places along the zone too. */
export interface StrandWay {
  /** Which way round the body goes (surface.ts, senseOf). Everything here that is counted in turns is counted that way round, and `strandAt` gives the mirror of it where that is not the thread's. */
  readonly sense: 1 | -1;
  /** Where the body starts, how far along the zone one turn goes, less than 0 toward the front, at which pace the turns go, and how many there are. */
  readonly from_mm: number;
  readonly pitch_mm: number;
  readonly pace: BandPace;
  readonly turns: number;
  readonly zone_mm: number;
  /** What its open front comes down to, and how far over that a fiber's middle lies. */
  readonly core: RadiusProfile;
  readonly sits_mm: number;
  /** Where the fibers leave the tie-in's thread, and a place just under it. */
  readonly exit_mm: number;
  readonly held_mm: number;
  /** The turns that tie it off: the middle of them, how far to either side of it the fibers go under, and how far from the axis they lie there. Undefined where there are none. */
  readonly under?: { readonly middle_mm: number; readonly aside_mm: number; readonly out_mm: number };
  /** Between which places it has room, front first: up to where a bead is, and else without an end. */
  readonly room_mm: readonly [front: number, rear: number];
  /** The bundle's radius, how far it turns on a millimetre, and how much of the feather a millimetre is. */
  readonly bundle_mm: number;
  readonly twists: number;
  readonly alongEach: number;
  /** The part of a fiber that is wound, and whether each has a shade of its own (fibers.ts, FiberBand). */
  readonly along: readonly [atFrom: number, atTo: number];
  readonly shaded: boolean;
  /** How many points of a fiber are free. */
  readonly free: number;
  /** How far from where it comes out from under the turns it is cut (L11). */
  readonly cut_mm: number;
  /** How far a rope turns on a millimetre once it is twisted, in radians, and how long each side of its loop is, to the middle of the bottom (L9). Undefined where it is none. */
  readonly rope?: { readonly turns: number; readonly loop_mm: number };
  /** One entry for each fiber, and for a rope one more for each side of its loop: how far behind the front it is wound, in turns, how far back round from there its end is, where it was held, in turns from the top and in millimetres from the axis, its length, its place in the bundle, as shares of the bundle's radius, toward the body's end and out, and its shade. */
  readonly behind: Float64Array;
  readonly slants: Float64Array;
  readonly exits: Float64Array;
  readonly heldOut_mm: Float64Array;
  readonly lengths_mm: Float64Array;
  readonly across: Float64Array;
  readonly out: Float64Array;
  readonly shades: Float64Array;
  /** One entry for each barbule: where it stands, as BarbulePlace.on has it. And three numbers for each of its points: how far that is from there, along the armature, along the way the bundle points, and square to both. */
  readonly hosts: Float64Array;
  readonly offsets: Float32Array;
}

/** The free end of a body. */
export interface Strand {
  /** How long the longest of its fibers may be, from where it leaves the body. */
  readonly length_mm: number;
  /** All of it as it hangs before it is taken up. In another pose the points are elsewhere, and there are as many. */
  readonly rest: FiberBundle;
  /** The loop of thread that a rope is twisted with, as one fiber from end to end, in the same pose: none of it is drawn out yet (L9). */
  readonly loop?: FiberSet;
  /** What is left of its fibers when they are cut, before it slips in under the turns (L11). */
  readonly stub: FiberSet;
  /** Where it is cut, and how the scissors lie there. */
  readonly cut: Cut;
  readonly way: StrandWay;
}

/** The free end in a pose, and the loop of a rope with it. Once it is cut, what is left of its fibers is in `stub`, and the rest is what is cut off, but for the fuzz of the stub, which is still among the barbules. */
export interface PosedStrand extends FiberBundle {
  readonly loop?: FiberSet;
  readonly stub?: FiberSet;
}

const unit = (value: number): number => Math.min(1, Math.max(0, value));

/** A value a share of the way between a point and the next. */
const between = (values: Float32Array, on: number, stride = 1, of = 0): number => {
  const a = Math.floor(on);
  const before = values[stride * a + of]!;
  return before + (values[stride * (a + 1) + of]! - before) * (on - a);
};

/** Where the tier's side is, in turns from the top, counted the way a body goes round. */
const sideOf = (sense: 1 | -1): number => (sense > 0 ? TIERS_SIDE : 1 - TIERS_SIDE);

/** How far round behind the way it sets off to the free end points while it is taken up, in turns (L3). */
const drawnBack = (sense: 1 | -1, take: number): number => (sense > 0 ? (1 - take) / 2 : DRAWN_OUT * smooth(1 - Math.abs(1 - 2 * take)));

/** Where the bundle points in a pose, across the armature: the way it goes, and square to that, which is away from the axis once it is taken up. */
function headingOf({ turns, sense }: StrandWay, { take, wound }: StrandPose): { readonly way: Vec3; readonly up: Vec3; readonly out: Vec3 } {
  const leaves = sideOf(sense) + Math.min(turns, Math.max(0, wound));
  const [s, c] = sinCos(TWO_PI * leaves);
  // L3.
  const [ws, wc] = wound > 0 ? [s, c] : sinCos(TWO_PI * (leaves - drawnBack(sense, unit(take))));
  return { way: [0, -ws, wc], up: [0, wc, ws], out: [0, c, s] };
}

/** A set with its points elsewhere, for a pose to fill in. */
const elsewhere = (set: FiberSet): FiberSet => ({ ...set, positions: new Float32Array(3 * set.pointCount), along: new Float32Array(set.pointCount), shade: new Float32Array(set.pointCount) });

/** The fibers in a pose, as they are where the body goes the thread's way, and the loop with them where there is one. What the pose does not change is their own. */
function fibersAt(strand: StrandWay, { rest, loop }: { readonly rest: FiberSet; readonly loop?: FiberSet | undefined }, pose: StrandPose): { readonly barbs: FiberSet; readonly loop?: FiberSet } {
  const { sense, from_mm, pitch_mm, pace, turns, zone_mm, core, sits_mm, exit_mm, held_mm, under, bundle_mm, free, rope, behind, slants, exits, heldOut_mm, lengths_mm, across, out: outs } = strand;
  const count = rest.fiberCount;
  const lines = loop ? count + 2 : count;
  const [barbs, thread] = [elsewhere(rest), loop && elsewhere(loop)];
  const wound = Math.min(turns, Math.max(0, pose.wound));
  const leaves = sideOf(sense) + wound;
  const { way, up, out } = headingOf(strand, pose);
  const coreAt = (along_mm: number): number => profileRadiusAt(core, unit(along_mm / zone_mm)) + sits_mm;
  /** Where along the zone a fiber lies that is so many turns behind the front, at a place the front passed so many turns ago. */
  const woundTo = (j: number, ago: number): number => {
    const gone = alongAt(pace, Math.max(0, wound - behind[j]! - ago));
    return from_mm + pitch_mm * (rope ? ropeMiddle(gone, turns) : gone);
  };
  const early = 1 - Math.min(1, wound / PAST_BIND);
  const goesUnder = smooth(pose.tie / ROOTS_UNDER);
  const slopes = smooth(wound / SLOPES_IN) * (1 - goesUnder);

  // L9: how far it is twisted, and how much further from the middle the herls are until it is. What goes round so far from the middle reaches this much less far.
  const onward = pitch_mm < 0 ? -1 : 1;
  const twisted = rope ? smooth(pose.twist ?? 1) : 1;
  const turned = rope ? rope.turns * twisted : strand.twists;
  const loose = rope ? LOOSE + (1 - LOOSE) * twisted : 1;
  const round = ROPE_WIDE * bundle_mm * turned;
  const reaches = rope ? 1 / Math.sqrt(1 + round * round) : 1;

  // L1 and L6: where each leaves.
  const roots_mm = new Float64Array(lines);
  const rootsOut_mm = new Float64Array(lines);
  let middle_mm = 0;
  for (let j = 0; j < lines; j++) {
    const own_mm = woundTo(j, 0);
    let along_mm = own_mm + (exit_mm - own_mm) * early * early;
    // L9: the loop's ends come out beside the herls until they are twisted.
    if (j >= count) along_mm += (onward * LEAVES_MM[0] + (j === count ? -1 : 1) * LEAVES_MM[1]) * (1 - twisted);
    let out_mm = coreAt(along_mm);
    out_mm += (heldOut_mm[j]! - out_mm) * early * early;
    if (under) {
      along_mm += (under.middle_mm + across[j]! * under.aside_mm - along_mm) * goesUnder;
      out_mm += (under.out_mm - out_mm) * goesUnder;
    }
    roots_mm[j] = along_mm;
    rootsOut_mm[j] = out_mm;
    if (j < count) middle_mm += along_mm / count;
  }
  // L5.
  const [front_mm, rear_mm] = strand.room_mm;
  middle_mm = Math.min(rear_mm - bundle_mm - sits_mm, Math.max(front_mm + bundle_mm + sits_mm, middle_mm));

  // L8: how much of a way along the bundle is along the armature, and how much of it is left across.
  const [leans, stands] = sinCos(ASIDE_DEG * DEG_TO_RAD * smooth(pose.aside ?? 0));
  const back = -onward * leans;
  const front = strand.along[0] + (strand.along[1] - strand.along[0]) * (wound / turns);
  // L9: half as wide as the loop is open, which its bottom is round with, and the straight part of its sides over that.
  const side_mm = rope ? rope.loop_mm * smooth(pose.loop ?? 1) : 0;
  const open_mm = Math.min(OPEN_MM + (ROPE_WIDE * bundle_mm - OPEN_MM) * twisted, side_mm / 2);
  // On its way aside each side goes this much further than straight down: what is longer than the reach of a slope that comes on and goes off again (smooth).
  const goesAside = (BESIDE_MM * (1 - twisted)) / GATHERS_MM;
  const straight_mm = side_mm - (Math.PI / 2) * open_mm - 0.6 * goesAside * goesAside * Math.min(GATHERS_MM, side_mm / 3);
  const bottom_mm = rope ? (roots_mm[count]! + roots_mm[count + 1]!) / 2 : 0;
  for (let j = 0; j < lines; j++) {
    // The loop is one line: down its first side, and up the other.
    const side = j < count ? 0 : j === count ? -1 : 1;
    const { positions, along, shade } = side === 0 ? barbs : thread!;
    let p = side === 0 ? j * (ON_BODY + free) : side < 0 ? 0 : loop!.pointCount - 1;
    const put = (x: number, y: number, z: number, part: number, own: number): void => {
      positions[3 * p] = x;
      positions[3 * p + 1] = y;
      positions[3 * p + 2] = z;
      along[p] = part;
      shade[p] = strand.shaded ? shadeAt(part, own) : 0;
      p += side > 0 ? -1 : 1;
    };
    const own = strand.shades[j]!;
    const [root_mm, rootOut_mm] = [roots_mm[j]!, rootsOut_mm[j]!];
    // On the body: from under the last fibers, or from under the thread that holds them.
    const covered = leaves - slants[j]! - UNDER_FRONT;
    // How far the winding is past where this one is held before it begins, which is nothing for most.
    const past = Math.max(0, covered - wound - exits[j]!);
    const held = 1 - smooth((covered - past - exits[j]!) / LETS_GO);
    const first = Math.max(exits[j]!, covered - past * held);
    const [natural_mm, end_mm] = [woundTo(j, leaves - first), woundTo(j, 0)];
    const [firstOut_mm, endOut_mm] = [coreAt(natural_mm), coreAt(end_mm)];
    for (let k = 0; k < ON_BODY; k++) {
      const share = k / (ON_BODY - 1);
      const at = first + (leaves - first) * share;
      const [s, c] = sinCos(TWO_PI * at);
      const lies_mm = woundTo(j, leaves - at);
      const x = lies_mm + (held_mm - natural_mm) * held * (1 - share) + (root_mm - end_mm) * share;
      const over_mm = coreAt(lies_mm) + (heldOut_mm[j]! - firstOut_mm) * held * (1 - share) + (rootOut_mm - endOut_mm) * share;
      const off_mm = under && k < ON_BODY - 1 ? over_mm + (Math.min(over_mm, under.out_mm) - over_mm) * goesUnder : over_mm;
      put(x, off_mm * c, off_mm * s, front, own);
    }
    // L2.
    const slope = (pitch_mm / (TWO_PI * rootOut_mm)) * slopes;
    // L9: how far from the middle it goes, along the armature and away from it: a side of the loop from beside the other, to its place in the rope.
    const [aside, off] = [across[j]! * bundle_mm * loose, outs[j]! * bundle_mm * loose];
    const [wide_mm, up_mm] = side === 0 ? [aside, off] : [side * OPEN_MM * (1 - twisted) + aside * twisted, off * twisted];
    const goesOn_mm = side === 0 ? middle_mm : middle_mm + onward * BESIDE_MM * (1 - twisted);
    const [straights, bends] = LOOP_FREE;
    const pieces = side === 0 ? free : straights + bends;
    for (let k = 1; k <= pieces; k++) {
      // Down the straight part of it, and round the bottom, where the two sides meet.
      const share = side === 0 ? k / free : Math.min(1, k / straights);
      const [down, closes] = side === 0 || k <= straights ? [0, 1] : k === pieces ? [1, 0] : sinCos(((Math.PI / 2) * (k - straights)) / bends);
      const long_mm = side === 0 ? lengths_mm[j]! : straight_mm;
      const far_mm = SETS_OFF_MM + (long_mm * share * Math.sqrt(Math.sqrt(share)) + open_mm * down) * reaches;
      const t = Math.min(1, far_mm / GATHERS_MM);
      const gathered = smooth(t);
      const [s, c] = turned === 0 ? [0, 1] : sinCos(turned * far_mm);
      const aside_mm = (wide_mm * c - up_mm * s) * closes;
      const over_mm = (wide_mm * s + up_mm * c) * closes * gathered;
      const beside_mm = rootOut_mm + bundle_mm * gathered;
      const leaves_mm = side === 0 ? root_mm : bottom_mm + (root_mm - bottom_mm) * closes;
      const along_mm = leaves_mm + slope * GATHERS_MM * t * (1 - t) * (1 - t) + (goesOn_mm + aside_mm - leaves_mm) * gathered;
      put(
        Math.min(rear_mm - sits_mm * gathered, Math.max(front_mm + sits_mm * gathered, along_mm + back * far_mm)),
        out[1] * beside_mm + up[1] * over_mm + way[1] * stands * far_mm,
        out[2] * beside_mm + up[2] * over_mm + way[2] * stands * far_mm,
        Math.max(0, front - far_mm * strand.alongEach),
        own,
      );
    }
  }
  return { barbs, ...(thread && { loop: thread }) };
}

/** The barbules carried along with their fibers. */
function fuzzAt(strand: StrandWay, barbules: FiberSet, before: FiberSet, now: FiberSet, pose: StrandPose): FiberSet {
  const { way, up } = headingOf(strand, pose);
  const { hosts, offsets } = strand;
  const positions = new Float32Array(barbules.positions.length);
  const shade = new Float32Array(barbules.shade);
  for (let f = 0; f < barbules.fiberCount; f++) {
    const on = hosts[f]!;
    const x = between(now.positions, on, 3, 0);
    const y = between(now.positions, on, 3, 1);
    const z = between(now.positions, on, 3, 2);
    const lighter = strand.shaded ? between(now.shade, on) - between(before.shade, on) : 0;
    for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) {
      const b = offsets[3 * p + 1]!;
      const c = offsets[3 * p + 2]!;
      positions[3 * p] = x + offsets[3 * p]!;
      positions[3 * p + 1] = y + b * way[1] + c * up[1];
      positions[3 * p + 2] = z + b * way[2] + c * up[2];
      shade[p] = unit(shade[p]! + lighter);
    }
  }
  return { ...barbules, positions, shade };
}

/** The turn that has something that goes `from` go so far on the way `to` (L10): in two, so that it never rolls over about itself where the two are all but opposite. */
function swung(from: Vec3, to: Vec3, share: number): Float64Array {
  const opposite = (1 - dot(from, to)) / 2;
  const goes = (at: number): Vec3 => normalize(add(combine(from, 1 - at, to, at), scale(TOWARD_TIER, GOES_ROUND * at * (1 - at) * opposite * opposite)));
  const turns = new Float64Array(27);
  const half = goes(Math.min(share, 0.5));
  putTurn(turns, 0, from, half);
  putTurn(turns, 1, half, goes(share));
  for (let k = 0; k < 3; k++) {
    const column = turnedBy(turns, 1, [turns[k]!, turns[3 + k]!, turns[6 + k]!]);
    for (let row = 0; row < 3; row++) turns[18 + 3 * row + k] = column[row]!;
  }
  return turns.subarray(18);
}

/** One of its lines from where it comes out from under the turns on: the number of the point there, which way the numbers go from it, and how many points there are after it. */
type FreeLine = readonly [first: number, on: 1 | -1, points: number];

/** The free lines of its fibers, and of the two sides of a loop, each up to the bottom of it. */
const freeLines = ({ fiberCount, starts }: FiberSet): readonly FreeLine[] => Array.from({ length: fiberCount }, (_, j) => [starts[j]! + ON_BODY - 1, 1, starts[j + 1]! - starts[j]! - ON_BODY]);
const loopLines = ({ pointCount }: FiberSet): readonly FreeLine[] => {
  const side = (pointCount - 1) / 2 - ON_BODY + 1;
  return [[ON_BODY - 1, 1, side], [pointCount - ON_BODY, -1, side]];
};

/** Whether a point of a line has been moved with another one already: both sides of a loop have the point at its bottom, and it goes with the first. */
const isShared = (k: number, points: number, on: 1 | -1): boolean => k === points && on < 0;

/** Where all of it comes out from under the turns, and which way it goes from there: the middle of its fibers'. */
function rootOf(barbs: FiberSet): { readonly root: Vec3; readonly goes: Vec3 } {
  let [root, goes]: [Vec3, Vec3] = [[0, 0, 0], [0, 0, 0]];
  for (const [first, on, points] of freeLines(barbs)) {
    const from = at3(barbs.positions, first);
    root = addScaled(root, from, 1 / barbs.fiberCount);
    goes = add(goes, normalize(sub(at3(barbs.positions, first + on * points), from)));
  }
  return { root, goes: normalize(goes) };
}

/** Turns the free lines of a set about `root`, each from its own place under the turns on, so that they end up side by side as they were (L10). */
function turnLines(positions: Float32Array, lines: readonly FreeLine[], turn: Float64Array, root: Vec3): void {
  for (const [first, on, points] of lines) {
    const own = at3(positions, first);
    const aside = sub(own, add(root, turnedBy(turn, 0, sub(own, root))));
    for (let k = 1; k <= points; k++) {
      if (isShared(k, points, on)) continue;
      const at = at3(positions, first + on * k);
      put3(positions, first + on * k, addScaled(add(root, turnedBy(turn, 0, sub(at, root))), aside, 1 - smooth(distance(at, own) / GATHERS_MM)));
    }
  }
}

/** The place on a line that is so far from where it comes out, and the number of its first point past that, counted from there. */
function placeOn(positions: Float32Array, [first, on, points]: FreeLine, far_mm: number): { readonly at: Vec3; readonly next: number } {
  const own = at3(positions, first);
  let before = own;
  let gone_mm = 0;
  for (let k = 1; ; k++) {
    const at = at3(positions, first + on * k);
    const reaches_mm = distance(at, own);
    if (reaches_mm >= far_mm || k === points) return { at: combine(before, 1 - Math.min(1, (far_mm - gone_mm) / (reaches_mm - gone_mm)), at, Math.min(1, (far_mm - gone_mm) / (reaches_mm - gone_mm))), next: k };
    [before, gone_mm] = [at, reaches_mm];
  }
}

/** Takes what is cut off of some lines away by `goes`. The points before the cut have no more to show: they lie at the cut end, one behind the other (L11). */
function takeAway(positions: Float32Array, lines: readonly FreeLine[], cut_mm: number, way: Vec3, goes: Vec3): void {
  for (const line of lines) {
    const [first, on, points] = line;
    const { at, next } = placeOn(positions, line, cut_mm);
    for (let k = 1 - ON_BODY; k <= points; k++) {
      const p = first + on * k;
      if (isShared(k, points, on)) continue;
      put3(positions, p, add(goes, k < next ? addScaled(at, way, -SPENT_MM * (next - k)) : at3(positions, p)));
    }
  }
}

/** The free end lifted and cut as a pose has it (L10, L11), from how it is before that. `before` is its own then, and what is not given of it is not asked for. */
function liftedAndCut(strand: StrandWay, before: { readonly barbs: FiberSet; readonly loop?: FiberSet; readonly barbules?: FiberSet }, lift: number, trim: number): { readonly barbs: FiberSet; readonly loop?: FiberSet; readonly barbules?: FiberSet; readonly stub?: FiberSet } {
  const { barbs, loop, barbules } = before;
  const { cut_mm, rope, hosts, free } = strand;
  const to = rope ? PULLED : LIFTED;
  const { root, goes } = rootOf(barbs);
  const turn = swung(goes, to, lift);
  const lines = freeLines(barbs);
  const [stands, side] = [barbs.positions.slice(), loop?.positions.slice()];
  turnLines(stands, lines, turn, root);
  if (loop) turnLines(side!, loopLines(loop), turn, root);

  const isCut = trim > 0;
  const [up_mm, toward_mm] = goesUp(trim);
  const falls_mm = ROPE_FALLS_MM * trim * trim;
  const taken: Vec3 = !isCut ? [0, 0, 0] : rope ? addScaled([0, -falls_mm, -ROPE_FALLS_TOWARD * falls_mm], to, ROPE_GOES_MM[0] + ROPE_GOES_MM[1] * trim * Math.sqrt(trim)) : [0, up_mm, -toward_mm];
  const left = 1 - smooth((trim - SLIPS_IN[0]) / (SLIPS_IN[1] - SLIPS_IN[0]));
  let fuzz: Float32Array | undefined;
  if (barbules) {
    fuzz = new Float32Array(barbules.positions.length);
    for (let f = 0; f < barbules.fiberCount; f++) {
      const on = hosts[f]!;
      const [was, now] = [barbs.positions, stands].map((of): Vec3 => [between(of, on, 3, 0), between(of, on, 3, 1), between(of, on, 3, 2)]) as [Vec3, Vec3];
      const own = at3(stands, lines[Math.floor(on / (ON_BODY + free))]![0]);
      const stays = isCut && distance(now, own) < cut_mm;
      const foot = stays ? combine(own, 1 - left, now, left) : add(now, taken);
      for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) put3(fuzz, p, addScaled(foot, turnedBy(turn, 0, sub(at3(barbules.positions, p), was)), stays ? left : 1));
    }
  }
  const stub = isCut ? stubOf(barbs, stands, cut_mm * left) : undefined;
  if (isCut) {
    takeAway(stands, lines, cut_mm, to, taken);
    if (loop) takeAway(side!, loopLines(loop), cut_mm, to, taken);
  }
  return { barbs: { ...barbs, positions: stands }, ...(loop && { loop: { ...loop, positions: side! } }), ...(barbules && { barbules: { ...barbules, positions: fuzz! } }), ...(stub && { stub }) };
}

/** What is left of the fibers of a set that are where `stands` has them, up to so far from the turns. */
function stubOf(barbs: FiberSet, stands: Float32Array, long_mm: number): FiberSet {
  const stub = roomFor(barbs.fiberCount, STUB_POINTS);
  freeLines(barbs).forEach((line, j) => {
    for (let k = 0; k < STUB_POINTS; k++) {
      const p = j * STUB_POINTS + k;
      put3(stub.positions, p, k === 0 ? at3(stands, line[0]) : placeOn(stands, line, (long_mm * k) / (STUB_POINTS - 1)).at);
      for (const of of ["radii_mm", "along", "shade", "depth"] as const) stub[of][p] = barbs[of][line[0]]!;
    }
  });
  return stub;
}

/** The free end in a pose. */
export function strandAt({ rest, loop, way }: Pick<Strand, "rest" | "loop" | "way">, pose: StrandPose): PosedStrand {
  const posed = fibersAt(way, { rest: rest.barbs, loop }, pose);
  const own = goingRound(way.sense, { barbs: posed.barbs, barbules: fuzzAt(way, rest.barbules, rest.barbs, posed.barbs, pose) });
  const before = { ...own, ...(posed.loop && { loop: goingRound(way.sense, { barbs: posed.loop, barbules: roomFor(0, 0) }).barbs }) };
  const trim = unit(pose.trim);
  const lift = unit(pose.lift ?? (trim > 0 ? 1 : 0));
  if (lift === 0 && trim === 0) return before;
  const cut = liftedAndCut(way, before, lift, trim);
  return { ...cut, barbules: cut.barbules! };
}

/** What the barbules need to know: how far they open, which way the bundle points, and which of them stand (L7). */
interface Fuzz {
  readonly opens_deg: readonly [least: number, most: number];
  /** How many points a fiber has. */
  readonly points: number;
  readonly hosts: number[];
}

/** Stands a barbule on the free part of its fiber, leaning back toward the tip. */
function standsBack({ opens_deg: [least, most], points, hosts }: Fuzz, { on, tangent, side }: BarbulePlace, random: () => number, { out, way }: BarbulePose): boolean {
  if (on % points < ON_BODY) return false;
  const first = orthonormalize([1, 0, 0], tangent);
  const [s, c] = sinCos(TWO_PI * random());
  writeCombined(out, first, c * side, cross(tangent, first), s);
  const [opens, back] = sinCos((least + (most - least) * random()) * DEG_TO_RAD);
  write(way, normalize(combine(tangent, -back, out, opens)));
  hosts.push(on);
  return true;
}

/** The free end is among nothing it could lie in. */
const asItIs = (): void => undefined;

/**
 * How near the rest of the armature comes to a place across it, beside a
 * stretch of the zone, in millimetres: to y = 0 and `z_mm`, from what `counts`
 * says yes to. It is told how far from there the nearest place of a piece of
 * wire is, and how far that piece reaches toward the tier's side.
 */
export function besideAt({ wires }: Clear, front_mm: number, rear_mm: number, z_mm: number, counts: (off_mm: number, side_mm: number) => boolean): number {
  let least_mm = Infinity;
  for (let w = 0; w < wires.length; w += 7) {
    const [x, y, z, dx, dy, dz, wire_mm] = Array.from(wires.subarray(w, w + 7)) as [number, number, number, number, number, number, number];
    // The part of the piece that is beside the stretch, as shares of its way.
    const [a, b] = dx !== 0 ? [(front_mm - x) / dx, (rear_mm - x) / dx] : x >= front_mm && x <= rear_mm ? [0, 1] : [2, 2];
    const [first, last] = [Math.max(0, Math.min(a, b)), Math.min(1, Math.max(a, b))];
    if (first > last) continue;
    const across = dy * dy + dz * dz;
    const nearest = across > 0 ? Math.min(last, Math.max(first, -(y * dy + (z - z_mm) * dz) / across)) : first;
    const [ny, nz] = [y + nearest * dy, z + nearest * dz];
    const off_mm = Math.sqrt(ny * ny + (nz - z_mm) * (nz - z_mm)) - wire_mm;
    if (counts(off_mm, nz - wire_mm)) least_mm = Math.min(least_mm, off_mm);
  }
  return least_mm;
}

/** Each fiber's place in the bundle: across it in the order they leave the body in, and out in rows, so that they fill it. */
function placesIn(behind: Float64Array, onward: number): { readonly across: Float64Array; readonly out: Float64Array } {
  const count = behind.length;
  const [across, out] = [new Float64Array(count), new Float64Array(count)];
  Array.from(behind.keys())
    .sort((a, b) => behind[a]! - behind[b]! || a - b)
    .forEach((j, k) => {
      const aside = 1 - (2 * k + 1) / count;
      across[j] = aside * onward;
      out[j] = Math.sqrt(1 - aside * aside) * (count <= ONE_ROW ? (k % 2 === 0 ? -0.6 : 0.6) : 0.8 * ((k % 3) - 1));
    });
  return { across, out };
}

/** Each one's place in a rope (L9): the herls evenly round its middle, and the two sides of the loop in two of the grooves between them, the first and one next to it. */
function ropeOf(herls: number, onward: number): { readonly across: Float64Array; readonly out: Float64Array } {
  const round = Array.from({ length: herls + 2 }, (_, j) => sinCos((TWO_PI * (j < herls ? j : j - herls + 0.5)) / herls));
  return { across: Float64Array.from(round, ([, c]) => ROPE_WIDE * c * onward), out: Float64Array.from(round, ([s]) => ROPE_WIDE * s) };
}

/**
 * The free end of a body that was wound from `from` to `to`, its stations as
 * built, and tied in with `hold`. The seed is the step's, so each fiber has the
 * shade it has in the body. `keepOuts` are the parts of the zone that beads
 * keep, and `cord_mm` the radius of the thread its herls are twisted up with a
 * loop of (L9), where they are. Undefined where there is no room for one.
 */
export function strandOf(
  shell: Pick<ShellResult, "over" | "band">,
  { from, to, turns, twistFibers, direction }: { readonly from: number; readonly to: number; readonly turns: number; readonly twistFibers?: boolean | undefined; readonly direction?: "standard" | "counter" | undefined },
  geometry: ArmatureGeometry,
  hold: Hold,
  off: TieOff | undefined,
  seed: number,
  material: Material,
  keepOuts: readonly KeepOutEdges[],
  cord_mm?: number,
): Strand | undefined {
  if (material.kind !== "fiber_bundle" && material.kind !== "herl") return undefined;
  const herl = material.kind === "herl";
  const twined = herl && cord_mm !== undefined;
  const { core } = hold;
  const { count, radius_mm, along, shaded, pace = EVEN_PACE } = shell.band;
  const zone_mm = geometry.tyingZone.length_mm;
  const onward = to > from ? 1 : -1;
  const sense = senseOf(direction);
  const sits_mm = herl ? QUILL_OVER * radius_mm : radius_mm;
  const bundle_mm = herl ? HERLS_WIDE * radius_mm : BUNDLED * radius_mm * Math.sqrt(count);

  // L4: wound, its end goes round the armature further out than it is long. What is no further out than what the body lies on is the armature it is on.
  const clear = clearOf(geometry, shell.over, 0);
  const [front, rear] = [Math.min(from, to, off?.wrap.span.from ?? 1), Math.max(from, to, off?.wrap.span.to ?? 0)];
  const lowest_mm = highestBetween(core, Math.min(from, to), Math.max(from, to));
  const out_mm = highestBetween(shell.over, front, rear) + 2 * bundle_mm;
  const round_mm = Math.max(0, besideAt(clear, front * zone_mm - 2 * bundle_mm, rear * zone_mm + 2 * bundle_mm, 0, (off_mm) => off_mm > lowest_mm) - CLEARS_MM);
  // Taken up, it turns about where it is held, on the tier's side.
  const [start, end] = [Math.min(from * zone_mm, hold.exit_mm), Math.max(from * zone_mm, hold.exit_mm)];
  const heldOut_mm = profileRadiusAt(core, from) + sits_mm + bundle_mm;
  const swings_mm = besideAt(clear, start - 2 * bundle_mm, end + 2 * bundle_mm, -heldOut_mm, (_, side_mm) => side_mm < -heldOut_mm) - bundle_mm - CLEARS_MM;
  const length_mm = Math.min(FREE_END_MM, swings_mm, Math.sqrt(Math.max(0, round_mm * round_mm - out_mm * out_mm)));
  if (!(length_mm >= LEAST_FREE_MM)) return undefined;

  // L9: a rope leaves the body at one place, and the sides of its loop with it. What they need of a held fiber is the mean of the herls'.
  const lines = twined ? count + 2 : count;
  const free = twined ? ROPE_FREE : FREE;
  const behind = Float64Array.from({ length: lines }, (_, j) => ((twined ? 0 : j / count) + 1 - sideOf(sense)) % 1);
  const withLoop = (herls: Float64Array): Float64Array => {
    if (!twined) return herls;
    const mean = herls.reduce((sum, value) => sum + value, 0) / count;
    return Float64Array.from({ length: lines }, (_, j) => herls[j] ?? mean);
  };
  const randoms = Array.from({ length: count }, (_, j) => {
    const random = randomFrom(childSeed(seed, j));
    // The first of a fiber's numbers is its shade and the second how it lies, as in winding.ts.
    const shade = ownShade(random);
    random();
    return { shade, shorter: LENGTHS_VARY * random() };
  });
  const { positions: heldAt, starts: heldStarts } = hold.fibers;
  const bare = {
    sense,
    from_mm: from * zone_mm,
    pitch_mm: ((to - from) * zone_mm) / turns,
    pace,
    turns,
    zone_mm,
    core,
    sits_mm,
    exit_mm: hold.exit_mm,
    held_mm: hold.exit_mm + onward * UNDER_THREAD_MM,
    ...(off && { under: { middle_mm: ((off.wrap.span.from + off.wrap.span.to) / 2) * zone_mm, aside_mm: off.wrap.width_mm, out_mm: off.wrap.level_mm - sits_mm } }),
    room_mm: [
      Math.max(-Infinity, ...keepOuts.map(({ rear }) => (rear !== null && rear <= Math.min(from, to) ? rear * zone_mm : -Infinity))),
      Math.min(Infinity, ...keepOuts.map(({ front }) => (front !== null && front >= Math.max(from, to) ? front * zone_mm : Infinity))),
    ] as const,
    bundle_mm,
    twists: twistFibers === true && !herl ? -onward * TWISTS : 0,
    free,
    cut_mm: twined ? ROPE_CUT_MM : FIBERS_CUT_MM,
    ...(twined && { rope: { turns: onward * ROPE_TURNS, loop_mm: LOOP_LONGER * length_mm } }),
    alongEach: herl ? 0 : 1 / material.fiberLength_mm[1],
    along,
    shaded,
    behind,
    slants: behind.map((back) => slantAt(1 - back)),
    exits: withLoop(sense > 0 ? hold.exits : hold.exits.map((at) => 1 - at)),
    heldOut_mm: withLoop(
      Float64Array.from({ length: count }, (_, j) => {
        const p = heldStarts[j + 1]! - 1;
        const [y, z] = [heldAt[3 * p + 1]!, heldAt[3 * p + 2]!];
        return Math.sqrt(y * y + z * z);
      }),
    ),
    lengths_mm: Float64Array.from(randoms, ({ shorter }) => length_mm * (1 - shorter)),
    ...(twined ? ropeOf(count, onward) : placesIn(behind, onward)),
    shades: withLoop(Float64Array.from(randoms, ({ shade }) => shade)),
  };

  // What no pose changes: how thick each point is, and how deep it lies.
  const points = ON_BODY + free;
  const blank = roomFor(count, points);
  for (let j = 0, p = 0; j < count; j++) {
    for (let k = 0; k < points; k++, p++) {
      const share = Math.max(0, (k - ON_BODY + 1) / free);
      const thins = 1 - (1 - END_THIN) * smooth((share - THINS_FROM) / (1 - THINS_FROM));
      blank.radii_mm[p] = radius_mm * thins * (herl ? 1 - (1 - QUILL_THIN) * smooth(QUILL_THINS * share) : 1);
      blank.depth[p] = herl ? 1 : k < ON_BODY ? DEPTH_ON_BODY : DEPTH_FREE * (1 - Math.abs(bare.out[j]!));
    }
  }

  // L9: the loop is one line, whose two sides share the point at the bottom.
  const loop = twined ? roomFor(1, 2 * (ON_BODY + LOOP_FREE[0] + LOOP_FREE[1]) - 1) : undefined;
  loop?.radii_mm.fill(cord_mm!);

  // L7: its fuzz, made in one pose and kept as it stands from there.
  const none = { ...bare, hosts: new Float64Array(0), offsets: new Float32Array(0) };
  const combed = fibersAt(none, { rest: blank }, COMBED).barbs;
  const { way, up } = headingOf(none, COMBED);
  const { opens_deg, loose, free: stand } = herl ? HERL_FUZZ : FIBER_FUZZ;
  const kind: BarbuleKind = herl
    ? { perMm: FLUE_PER_MM, length_mm: [FLUE_SHOWS[0] * material.flueLength_mm, FLUE_SHOWS[1] * material.flueLength_mm], radius_mm: FLUE_RADIUS_MM, tip: FLUE_TIP, loose, darker: 0 }
    : barbulesOf(material, loose);
  const hosts: number[] = [];
  const barbules = barbulesOn(combed, kind, 0, childSeed(seed, BARBULES), { opens_deg, points, hosts }, standsBack, asItIs, stand);
  const offsets = new Float32Array(barbules.positions.length);
  for (let f = 0; f < hosts.length; f++) {
    const on = hosts[f]!;
    const atX = between(combed.positions, on, 3, 0);
    const atY = between(combed.positions, on, 3, 1);
    const atZ = between(combed.positions, on, 3, 2);
    for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) {
      const y = barbules.positions[3 * p + 1]! - atY;
      const z = barbules.positions[3 * p + 2]! - atZ;
      offsets[3 * p] = barbules.positions[3 * p]! - atX;
      offsets[3 * p + 1] = y * way[1] + z * way[2];
      offsets[3 * p + 2] = y * up[1] + z * up[2];
    }
  }

  // L11: where it is cut, from how it stands lifted. Fibers may be cut a little further out than asked, where the scissors need that.
  const tiedDown = goingRound(sense, { barbs: fibersAt(none, { rest: blank }, { take: 1, wound: turns, tie: 1, trim: 0 }).barbs, barbules: roomFor(0, 0) });
  const { barbs: stands } = liftedAndCut(none, tiedDown, 1, 0);
  const { root } = rootOf(stands);
  const middleAt = (far_mm: number): Vec3 => freeLines(stands).reduce<Vec3>((sum, line) => addScaled(sum, placeOn(stands.positions, line, far_mm).at, 1 / count), [0, 0, 0]);
  const cut = twined ? cutRope(middleAt, PULLED, ROPE_CUT_MM, geometry, shell.over) : cutHeldUp(root, LIFTED, FIBERS_CUT_MM, geometry, shell.over);
  const cut_mm = twined ? distance(cut.at, root) : cutFrom(cut, root);
  const whole: StrandWay = { ...none, cut_mm, hosts: Float64Array.from(hosts), offsets };
  const hangs: StrandPose = { take: 0, wound: 0, tie: 0, trim: 0, ...(twined && { loop: 0, twist: 0 }) };
  const { loop: drawn, ...rest } = strandAt({ rest: { barbs: { ...blank, positions: combed.positions, shade: combed.shade }, barbules }, ...(loop && { loop }), way: whole }, hangs);
  return { length_mm, rest, ...(drawn && { loop: drawn }), stub: stubOf(stands, stands.positions, cut_mm), cut, way: whole };
}
