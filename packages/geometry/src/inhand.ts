/**
 * The thread in hand: from its first turn to its cut the thread of a fly is one
 * line, and this file puts it together from what the steps have made. Part of it
 * lies on the hook. The rest is the free thread, which goes round with the turns
 * while they are wound and hangs down between them, so that a tier sees at every
 * moment where the thread is. It ends in the mouth of a bobbin, which bobbin.ts puts
 * on it. Nothing here is asked of a pattern: all of it
 * follows from the turns that are built, and no step names a place.
 *
 * WHAT IT MAKES
 * - `threadsInHand` gives the line, in pieces, in the order they are made: the
 *   turns of the steps, and what the thread does between them. With it comes the
 *   ribbon of what those pieces between leave on the hook. Most flies have one
 *   line. One whose thread is started anew after a whip finish, or that goes on
 *   with another thread, has one for each.
 * - `freeThreadAt` gives the free thread in any pose: where it leaves the hook,
 *   which way it goes and how long it is. It depends on nothing but its two
 *   arguments.
 * - `wayAhead` and `hangsAfter` are the step runner's (stack.ts, THE THREAD IN
 *   HAND). The first lays a long way, for only the runner knows how high it is on
 *   each side of the hook there.
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operations
 * imply the thread between them, and the readings are the owner's to change. That
 * the thread hangs behind the hook is the owner's own answer.)
 * - H1. One line. The turns of thread that the steps make follow each other in
 *   the pattern's order: a thread_wrap's, those that bind a tail, a bunch or a
 *   wire, a body's bind and lead, those that tie a body or a rib off, a wing
 *   case's and a whip finish's. A wing case folded from butts has a second run,
 *   over its first: the thread hangs at the front of the first while the ends in
 *   front of that are cut. Between two runs the line goes on over the hook,
 *   always the same way round.
 * - H2. Where it hangs: a quarter of a turn from the top, on the far side, where
 *   a thread that comes over the top points straight down. After some turns it
 *   goes on round to there beside its own last turn, as far out as that, and
 *   climbs on to it only as its middle comes over it. A whole thickness further
 *   out it stood clear of a tube that was bare there, and one saw in under it.
 *   Where they end between there and straight under the hook it is let back to
 *   the quarter it has just passed, for a thread that is let go hangs from there.
 *   So the turns that tie something off, which end under the hook, are not
 *   covered by another part of a turn.
 * - H3. A body's lead goes on to where the body is tied off. The quarter of a
 *   turn after it goes along the hook to where those turns will begin, and the
 *   thread hangs there while the body is wound. On the Pheasant Tail Nymph's
 *   abdomen that is 5.16 mm along the zone, on the rear end of the lead, just in
 *   front of the body. Where the lead ends, the body would be wound over it.
 * - H4. The way to the next turns. From where it hangs the thread goes round to
 *   where they start: three quarters of a turn to those that start on top, and
 *   one quarter to those that start under the hook. It comes along the armature
 *   in the first WITHIN of a turn, so that on the hook it is in front of whatever
 *   is tied in on the tier's side before it passes there. A body's free end
 *   that hangs there is held aside meanwhile (strand.ts, L8). It is as far out as
 *   the turns it leaves and, once it is along, as those it comes to, and never
 *   further in than both.
 * - H5. A long way is made in open turns. Where the next turns start more than
 *   one open turn away (tight.ts, OPEN_PITCH), the thread is taken there first,
 *   in as many whole turns as come nearest to that pitch, and hangs there while
 *   the step brings what it ties in. These turns are made and stay. Under a body
 *   that has no tie-in of its own the way is laid from one width of the thread on,
 *   for the body is wound over it. So it is where the thread hangs in the span of
 *   the rib that the step winds: left there the wire would go round through it, so
 *   it is taken out of the way first, however short that is.
 *   Where the next turns begin in the hole of a bead (seating.ts, seatInHole) the
 *   way ends beside the bead, and the thread slips in as those turns begin.
 * - H6. No way over what is not known. Where a step between is not built, or is
 *   refused, nobody knows what the thread does in it. Nor is a way laid across a
 *   bead, or on a surface that is not round, as no body is. There the thread
 *   hangs where the next turns start from the first moment of their step.
 * - H7. Held. While it is wound the free thread is AT_HAND_MM long, as a body's
 *   free end is (strand.ts, L4), and points along the tangent. It leans along the
 *   armature as the thread it goes on from does, by LEANS_MOST at the most, and
 *   not at all where a piece begins or ends, so it never turns with a jerk. Where
 *   the rest of the armature leaves less room than that and CLEARS_MM, it is
 *   shorter. A bead, and the end of a coil, it is not kept clear of: where the
 *   next turns are right beside one it can lean into it on its way there. But it
 *   leans no further than past the rim of the bead's hole, and where it winds turns
 *   in there it leans out of it, or it would come out through the metal, also
 *   while it is taken up to be wound there. Off a
 *   hexagon it points LATE of a turn further out, as it comes off the corner
 *   behind the flat it is on: else it went through the next corner.
 * - H8. Hanging: straight down, HANGS_MM long to the mouth of the bobbin, whose tube
 *   goes on the same way. Where a part of the armature lies under it, it leans by as
 *   little as keeps the thread and that tube PASSES_MM clear of that, away from the
 *   tier where both are alike. On the nymph that is 9 degrees over the lower part of
 *   its hook, which the tube hangs behind, and nothing anywhere else. The free end of a rib's wire
 *   goes round the hook while the thread hangs, and comes past it as it is laid
 *   forward to its tie-off. So until then the thread leans from the wire's way as
 *   well. The wire of a rib that goes the other way round than the thread comes
 *   past on the tier's side, and 7 degrees straight away from the tier are enough,
 *   who hardly sees it. One that goes the thread's way, as the nymph's, comes down
 *   on the far side, where the thread hangs. Where more than WIRE_LEANS would be
 *   needed, as there, it hangs as if there were no wire, and that goes through it:
 *   on the nymph for a hundredth of the winding, 0.04 mm deep.
 * - H9. From one to the other. Taken up, it comes away from where it hangs first and
 *   then goes round. Let hang, it goes round first and then down. It has turned to its
 *   new direction before it gets as long as it hangs. The point of a hook is why: a
 *   bobbin that swings on a thread goes through it. And until it points along the
 *   tangent it is shorter than when it is held, by as much as leaves its end no
 *   further from the axis: turned down, from a place under the hook, it reached
 *   further out there, and touched the lower point of a treble.
 * - H10. What a way leaves. A long one is pulled tight over all that is there, as
 *   a body's lead is (tight.ts), and shows until something goes over it. But
 *   nothing between the steps' own turns raises the surface that the next step is
 *   built on: those turns are pulled flat over it, as over the loose end the
 *   thread starts with (threadend.ts), and open turns leave far more bare than
 *   they cover. Counted as one more layer all the way, six of them under the
 *   nymph's abdomen made that thicker at the bend, and there the turns that tie
 *   its fibers in no longer fitted inside it.
 * - H11. The cut. After the whip finish the thread hangs for a moment, is cut
 *   right under the turns, where it is out from behind them, and what hangs from
 *   there falls, with the bobbin. It hangs from the last turn of the whip finish,
 *   the one in front, so beside a bead it is cut right behind that. `cut` says
 *   where that is and how the scissors lie (cuts.ts, C3).
 *   The third of a millimetre between the turns and the blades is not shown after
 *   that. Where a later step goes on with the same
 *   thread without starting one, it is not cut. A fly whose whip finish is not
 *   built ends with the thread hanging, which is true.
 * - H12. Where there is none: before the first thread is wound, and after the cut.
 * - H13. A loop. Where a body is wound with a rope (strand.ts, L9) the thread is let
 *   hang where its bind ends, as after any turns, and the loop is drawn out beside
 *   it. Then it goes once round there, over the ends of the loop, before it is led
 *   on. A tier who saw it held out straight on the far side did not see what the
 *   loop is made of.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { materialOf } from "./bind";
import { clearOf } from "./clear";
import { cutHanging, type Cut } from "./cuts";
import { samplePath } from "./path";
import { freeWireAt, type RibResult } from "./rib";
import { heldClear, type KeepOut } from "./seating";
import type { StepOutcome } from "./stack";
import { besideAt } from "./strand";
import { highestBetween, isRoundAt, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { cordRadius } from "./threadend";
import { layTight, LEANS_MOST, OPEN_PITCH, pulledTight, type Found } from "./tight";
import { TUBE_RADIUS_MM } from "./toolshapes";
import { sinCos, turnOf } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, addScaled, at3, combine, normalize, put3, putTriangle, scale, smooth, sub, type Vec3 } from "./vec3";
import type { ThreadWrapResult } from "./wrap";

/** How long the free thread is while it is held, and how long while it hangs, from the hook to the mouth of the bobbin, in millimetres (H7, H8). */
export const AT_HAND_MM = 4;
export const HANGS_MM = 3;

/** Where round the armature it hangs, in turns from the top (H2). */
export const FAR_SIDE = 0.25;

/** In how much of a turn it has come along to where the next turns start (H4). */
const WITHIN = 0.3;

/** Over how much of a turn to either side its lean is read, and over how much it comes on and goes off (H7). */
const LEANS_OVER = 0.25;
const LEANS_IN = 0.5;

/** How far round behind the place it leaves a hexagon at it still points, in turns: half a flat (H7). */
const LATE = 1 / 12;

/** How far its end stays from the rest of the armature while it is held, and how far all of it does while it hangs, in millimetres (H7, H8). */
const CLEARS_MM = 0.3;
const PASSES_MM = 0.15;

/** The shortest it is held, whatever the armature leaves it (H7). */
const LEAST_HELD_MM = 0.5;

/** What is nearer to the axis than this is the armature the thread hangs on, and nothing it hangs past, in millimetres (H8). */
const ON_IT_MM = 1;

/** How near a rib's free wire may come past it, in millimetres (H8): less than the armature may, for each degree that the thread leans shows, and the wire is past in a moment. */
const WIRE_PASSES_MM = 0.03;

/** The most it leans out of that wire's way, for each millimetre down (H8). */
const WIRE_LEANS = 0.25;

/** At how many moments of each turn of a rib its free wire is looked at, and in which planes beside the thread: how far aside each is, as a share of the room the two need, and how much of that they need there (H8). */
const WIRE_MOMENTS = 24;
const BESIDE: readonly (readonly [aside: number, across: number])[] = [-1, -0.6, 0, 0.6, 1].map((aside) => [aside, Math.sqrt(1 - aside * aside)]);

/** Over how much of a turn it comes to lie as its own last turn has it, where it goes on after that (H2). */
const CLIMBS_OVER = 0.25;

/** In how many pieces a turn is cut that is made between two steps' own. */
const PER_TURN = 32;

/** How far it falls once it is cut, in millimetres (H11). */
const FALLS_MM = 14;

/** Two numbers of turns this close are the same: a buffer holds places in 32 bits. */
const SAME_TURNS = 1e-5;

const TWO_PI = 2 * Math.PI;

/**
 * What a piece of the line is:
 * - "turns": turns that a step makes;
 * - "waits": the thread hangs where the next turns start, and how it came there
 *   is not known (H6);
 * - "ahead": a long way, in open turns that stay (H5);
 * - "reach": the way to where the next turns start (H4);
 * - "rest": on, or back, to where it hangs (H2, H3);
 * - "cut": it hangs, is cut there and falls (H11).
 */
export type HandPieceKind = "turns" | "waits" | "ahead" | "reach" | "rest" | "cut";

/** Which of its step's turns a piece is, leads to or comes after: those that wind or bind, a body's lead, or those that tie something off or down. "loop" is where a loop of the thread is made between a body's bind and its lead (H13). */
export type HandRun = "wind" | "bind" | "loop" | "lead" | "tie";

/** One piece of the line. */
export interface HandPiece {
  /** The number of its step, among the pattern's steps. */
  readonly step: number;
  readonly kind: HandPieceKind;
  readonly run: HandRun;
  /** Turns from the top of the armature, one for each place, going on from piece to piece. They fall where the thread is let back. */
  readonly turns: Float64Array;
  /** Three numbers for each place: the middle of the thread's outer face. */
  readonly line: Float64Array;
  /** There for the turns of a whip finish. They are a knot: the thread goes round over its own end, and what it comes out of does not go round with it (bobbin.ts). */
  readonly knot?: true;
  /** How far away from the tier it goes for each millimetre down, where it hangs as this piece begins and as it ends, and 0 where it does not (H8). */
  readonly leans: readonly [begins: number, ends: number];
  /** How many numbers of `laid.indices` are there once this piece is made. */
  readonly laidTo: number;
}

/** What the pieces between the steps' turns leave on the hook, as one ribbon in as many parts: two vertices to a place, as a thread_wrap's. `u` is the number of the piece, and how much of its turns are made. */
export interface LaidThread {
  readonly vertexCount: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly u: Float32Array;
  readonly indices: Uint32Array;
}

/** One end of the hole through a bead: where its rim is along the zone, how wide it is there, and which way along the zone is out of it. */
export interface HoleEnd {
  readonly rim_mm: number;
  readonly radius_mm: number;
  readonly out: 1 | -1;
}

/** The part of a hook that is far from its shank, as one that comes past in front of it meets it: how far along the zone its foremost place is, its point, how far from the axis that is, how thick the wire is there, and on which side of the shank it all is, in turns from the top. */
export interface HookPoint {
  readonly x_mm: number;
  readonly out_mm: number;
  readonly wire_mm: number;
  readonly around: number;
}

/** A thread of a fly, from its first turn to its cut. */
export interface ThreadInHand {
  readonly material: string;
  /** The radius of the round cord that has as much thread in it as the flat one, as the loose end's (threadend.ts). */
  readonly radius_mm: number;
  /** The pieces of its line, in the order they are made. */
  readonly pieces: readonly HandPiece[];
  readonly laid: LaidThread;
  /** How long it is while it is held (H7). */
  readonly held_mm: number;
  /** How far round behind the place it leaves at it points while it is held, in turns. */
  readonly late: number;
  /** Both ends of the hole of each bead, front first: turns can begin in there. Absent on a fly without a bead. */
  readonly holes?: readonly (readonly [front: HoleEnd, rear: HoleEnd])[];
  /** The points of the hook it is on: one, two on a double, three on a treble. Absent on a tube. */
  readonly points?: readonly HookPoint[];
  /** The number of the step from which another thread is in hand, where one is. */
  readonly until?: number;
  /** Where it is cut in the end, and how the scissors lie there. Absent on one that is not cut (H11). */
  readonly cut?: Cut;
}

/** How far the thread is: the number of the piece that is being made, and how much of that is, from 0 to 1. */
export interface HandPose {
  readonly piece: number;
  readonly share: number;
}

/** The free thread in a pose. */
export interface FreeThread {
  /** Where it leaves the hook, or where its upper end is once it is cut, and which way it goes from there. */
  readonly at: Vec3;
  readonly way: Vec3;
  readonly long_mm: number;
  /** 1 while it is held, 0 while it hangs, and between the two on the way from one to the other. */
  readonly held: number;
  /** Up to which `u` the ribbon of `laid` is there. */
  readonly laid: number;
  /** How far it has fallen once it is cut, from 0 to 1. */
  readonly gone: number;
}

/** Turns of thread a step makes without a break. */
interface Run {
  readonly kind: "wind" | "hold" | "tie";
  readonly wrap: ThreadWrapResult;
  /** For a body's hold: how many of them bind, and how high it is to the sides of what the body is wound on. */
  readonly bindTurns?: number;
  readonly core?: RadiusProfile;
  /** For a hold after whose bind a loop of the thread is made (H13). */
  readonly loops?: true;
  /** For turns that tie a body off: how far from the axis the highest of what they lie on is, without what they hold. */
  readonly level_mm?: number;
}

/** The turns of thread a step makes, in order. */
function runsOf(outcome: StepOutcome): readonly Run[] {
  if (outcome.status !== "built") return [];
  switch (outcome.kind) {
    case "thread":
      return [{ kind: "wind", wrap: outcome.wrap }];
    case "tail":
      return [{ kind: "wind", wrap: outcome.tail.wrap }];
    case "tie_in":
    case "wire_tie_in":
      return [{ kind: "wind", wrap: outcome.tieIn.wrap }];
    case "shell": {
      const { hold, off, strand } = outcome.ties ?? {};
      return [
        ...(hold ? [{ kind: "hold", wrap: hold.wrap, bindTurns: hold.bindTurns, core: hold.core, ...(strand?.loop && ({ loops: true } as const)) } as const] : []),
        ...(off ? [{ kind: "tie", wrap: off.wrap, level_mm: off.wrap.level_mm } as const] : []),
      ];
    }
    case "rib":
      return outcome.off ? [{ kind: "tie", wrap: outcome.off.wrap }] : [];
    case "wing_case":
      // One folded from butts has more turns over the collar, once what stands in front of that is cut.
      return [{ kind: "tie", wrap: outcome.wingCase.wrap }, ...(outcome.wingCase.fromButts ? [{ kind: "wind", wrap: outcome.wingCase.fromButts.secure } as const] : [])];
    case "whip":
      return [{ kind: "wind", wrap: outcome.whip }];
    case "bead":
    case "wire":
    case "cement":
      return [];
    default:
      // A new kind of built step does not compile until it says what thread it winds.
      return outcome satisfies never;
  }
}

/** A stretch of the line: turns from the top, and three numbers for each place. */
interface Line {
  readonly turns: Float64Array;
  readonly line: Float64Array;
}

/** The middle of the thread's outer face at one of its cross-sections: between the two vertices in the middle of it. */
function faceOf({ geometry: { positions, vertexCount, sectionCount } }: ThreadWrapResult, section: number): Vec3 {
  const per = vertexCount / sectionCount;
  const at = per * section + per / 2;
  return scale(add(at3(positions, at - 1), at3(positions, at)), 0.5);
}

/** How far round some turns begin or end, as a share of a turn from the top. */
function roundAt(wrap: ThreadWrapResult, section: number): number {
  const [, y, z] = faceOf(wrap, section);
  const share = turnOf(y, z);
  return share > 1 - SAME_TURNS ? 0 : share;
}

/** The first number of turns from `after` on that is so far round. */
const nextRound = (after: number, share: number): number => share + Math.ceil(after - share - SAME_TURNS);

/** The line of some turns, the first of them so many turns from the top. */
function lineOf(wrap: ThreadWrapResult, begins: number): Line {
  const { sectionCount, vertexCount, u } = wrap.geometry;
  const per = vertexCount / sectionCount;
  const line = new Float64Array(3 * sectionCount);
  const turns = new Float64Array(sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    put3(line, k, faceOf(wrap, k));
    turns[k] = begins + u[per * k]! * wrap.totalTurns;
  }
  return { turns, line };
}

/** Whether a thread that ends so far round is let back to where it hangs, and does not go on to there (H2). */
const isLetBack = (share: number): boolean => share > FAR_SIDE - SAME_TURNS && share < 0.5 + SAME_TURNS;

/** Which two places a number of turns lies between, and how far from the first to the second. */
function between({ turns }: Line, at: number): readonly [first: number, share: number] {
  const last = turns.length - 1;
  const falls = turns[last]! < turns[0]!;
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (falls ? turns[middle]! > at : turns[middle]! < at) low = middle;
    else high = middle;
  }
  const step = turns[high]! - turns[low]!;
  return [low, step === 0 ? 1 : Math.min(1, Math.max(0, (at - turns[low]!) / step))];
}

/** The place of the line after so many turns. */
function placeAt(line: Line, at: number): Vec3 {
  const [k, share] = between(line, at);
  return share === 0 ? at3(line.line, k) : combine(at3(line.line, k), 1 - share, at3(line.line, Math.min(k + 1, line.turns.length - 1)), share);
}

/** How far from the axis a place is. */
const offAxis = ([, y, z]: Vec3): number => Math.sqrt(y * y + z * z);

/** A place so much further out. */
function outBy(at: Vec3, more_mm: number): Vec3 {
  const k = 1 + more_mm / offAxis(at);
  return [at[0], at[1] * k, at[2] * k];
}

/** The two parts of some turns' line: up to so many turns, and from there. */
function splitAt({ turns, line }: Line, at: number): readonly [Line, Line] {
  let k = 0;
  while (k < turns.length - 1 && turns[k]! < at - SAME_TURNS) k++;
  return [
    { turns: turns.slice(0, k + 1), line: line.slice(0, 3 * (k + 1)) },
    { turns: turns.slice(k), line: line.slice(3 * k) },
  ];
}

/**
 * A place of a thread that goes round beside another turn: `there` is the place
 * on that turn. Where the two part or meet they need not be as far out: the
 * thread is `own_mm` from the axis there, the turn beside it `other_mm`, and
 * `share` of the difference is left at this place. The difference is a height,
 * and is laid on straight out from the axis: carried round as a way it led into
 * the hook. And the thread is never further in than both, for the turn beside it
 * may come down off a coil or a body there.
 */
function besideTurn(there: Vec3, own_mm: number, other_mm: number, share: number, more_mm = 0): Vec3 {
  const out_mm = offAxis(there);
  return outBy(there, Math.max((own_mm - other_mm) * share, Math.min(own_mm, out_mm) - out_mm) + more_mm);
}

/** Where the thread goes that goes on round after some turns, and no further along the armature: on what is left of them, and then beside their last turn, which it climbs on to as its middle comes over that (H2). */
function goesOn(line: Line, width_mm: number, thickness_mm: number): (at: number) => Vec3 {
  const ends = line.turns[line.turns.length - 1]!;
  const end = placeAt(line, ends);
  const [out_mm, before_mm] = [offAxis(end), offAxis(placeAt(line, ends - 1))];
  return (at) => {
    if (at <= ends) return placeAt(line, at);
    const gone = Math.min(1, (at - ends) / CLIMBS_OVER);
    const before = placeAt(line, at - 1);
    const climbs = Math.max(0, 1 - Math.abs(end[0] - before[0]) / (width_mm / 2));
    const [, y, z] = besideTurn(before, out_mm, before_mm, 1 - gone, thickness_mm * climbs * gone);
    return [end[0], y, z];
  };
}

/** Where the thread hangs, and on what it would go on round from there. */
interface Hanging {
  readonly at: Vec3;
  readonly turns: number;
  readonly round: (at: number) => Vec3;
}

/** A stretch of the line cut at every PER_TURN of a turn. `line` gives its places, and `cuts` more numbers of turns to cut it at: a hexagon's corners. */
function cutUp(from: number, to: number, place: (at: number) => Vec3, cuts: readonly number[] = []): Line {
  const count = Math.max(1, Math.ceil((to - from) * PER_TURN - SAME_TURNS));
  const even = Array.from({ length: count + 1 }, (_, k) => from + ((to - from) * k) / count);
  const own = cuts.filter((at) => at > from + SAME_TURNS && at < to - SAME_TURNS);
  const turns = Float64Array.from(own.length === 0 ? even : [...even, ...own].sort((a, b) => a - b));
  const line = new Float64Array(3 * turns.length);
  turns.forEach((at, k) => put3(line, k, place(at)));
  return { turns, line };
}

/** The line's own places over the turn that ends or begins at a number of turns, moved on by whole turns to where another is asked about. */
const cutsOf = ({ turns }: Line, by: number): readonly number[] => Array.from(turns, (at) => at + by);

/** How much of its way along the armature the thread has made so far round (H4). */
const alongBy = (gone: number, all: number): number => smooth(gone / Math.min(WITHIN, all));

/** From some turns on to where the thread hangs after them, and where that is (H2). `to` is the place the next piece begins at, where that is known. */
function restAfter(line: Line, width_mm: number, thickness_mm: number, isHex: boolean, to: Vec3 | undefined): { readonly way: Line; readonly hangs: Hanging } {
  const ends = line.turns[line.turns.length - 1]!;
  const round = goesOn(line, width_mm, thickness_mm);
  if (isLetBack(ends - Math.floor(ends))) {
    // Let back, on its own last turn.
    const back = Math.floor(ends) + FAR_SIDE;
    const [, last] = splitAt(line, back);
    const turns = Float64Array.from([...Array.from(last.turns).reverse(), back].filter((at) => at >= back));
    const own = new Float64Array(3 * turns.length);
    turns.forEach((at, k) => put3(own, k, placeAt(line, at)));
    return { way: { turns, line: own }, hangs: { at: placeAt(line, back), turns: back, round } };
  }
  const on = nextRound(ends, FAR_SIDE);
  const [x_mm] = placeAt(line, ends);
  const found = round(on);
  const at: Vec3 = to ?? [x_mm, found[1], found[2]];
  const more = sub(at, [x_mm, found[1], found[2]]);
  const way = cutUp(
    ends,
    on,
    (turns) => {
      const [, y, z] = round(turns);
      return addScaled([x_mm, y, z], more, smooth((turns - ends) / (on - ends)));
    },
    isHex ? cutsOf(line, 1) : [],
  );
  return { way, hangs: { at, turns: on, round } };
}

/** From a body's lead on to where the body will be tied off (H3): along the armature as it goes round, pulled tight over what is on the way. */
function restBefore(line: Line, tie: Run, core: RadiusProfile, thickness_mm: number, width_mm: number, zone_mm: number): { readonly way: Line; readonly hangs: Hanging } {
  const ends = line.turns[line.turns.length - 1]!;
  const on = nextRound(ends, FAR_SIDE);
  const from = placeAt(line, ends);
  const [x_mm] = faceOf(tie.wrap, 0);
  const lies_mm = (tie.level_mm ?? 0) + thickness_mm;
  const goneAt = (turns: number): number => smooth((turns - ends) / (on - ends));
  const alongAt = (turns: number): number => from[0] + (x_mm - from[0]) * goneAt(turns);
  const station = (along_mm: number): number => Math.min(1, Math.max(0, along_mm / zone_mm));
  const { turns } = cutUp(ends, on, () => from);
  const last = turns.length - 1;
  const heights_mm = Float64Array.from(turns, (at, k) => {
    if (k === 0) return offAxis(from);
    if (k === last) return lies_mm;
    const along_mm = alongAt(at);
    return highestBetween(core, station(along_mm - width_mm / 2), station(along_mm + width_mm / 2)) + thickness_mm * goneAt(at);
  });
  const outs_mm = pulledTight(heights_mm, last / (on - ends));
  const line3 = new Float64Array(3 * turns.length);
  const placeOut = (at: number, along_mm: number, out_mm: number): Vec3 => {
    const [s, c] = sinCos(TWO_PI * (at - Math.floor(at)));
    return [along_mm, out_mm * c, out_mm * s];
  };
  turns.forEach((at, k) => put3(line3, k, placeOut(at, alongAt(at), outs_mm[k]!)));
  return { way: { turns, line: line3 }, hangs: { at: at3(line3, last), turns: on, round: (at) => placeOut(at, x_mm, lies_mm) } };
}

/** From where the thread hangs to where some turns begin (H4). */
function reachTo(hangs: Hanging, next: Line, cuts: readonly number[]): Line {
  const begins = next.turns[0]!;
  const start = at3(next.line, 0);
  const all = begins - hangs.turns;
  // Their first turn again, where it begins. What is under it there may be higher or lower.
  const [out_mm, once_mm] = [offAxis(start), offAxis(placeAt(next, begins + 1))];
  return cutUp(
    hangs.turns,
    begins,
    (at) => {
      const gone = alongBy(at - hangs.turns, all);
      const [, y, z] = combine(hangs.round(at), 1 - gone, besideTurn(placeAt(next, at + 1), out_mm, once_mm, smooth(1 - (begins - at) / all)), gone);
      return [hangs.at[0] + (start[0] - hangs.at[0]) * gone, y, z];
    },
    cuts,
  );
}

/** The line of a long way, begun where the thread hangs: that can be lower than the way lies, or higher, where the thread was let back along its last turn. */
function begunAt({ turns, line }: Line, from: Vec3): Line {
  const off = sub(from, at3(line, 0));
  const begins = turns[0]!;
  const own = Float64Array.from(line);
  for (let k = 0; k < turns.length && turns[k]! < begins + CLIMBS_OVER; k++) put3(own, k, addScaled(at3(line, k), off, 1 - smooth((turns[k]! - begins) / CLIMBS_OVER)));
  return { turns, line: own };
}

/** Leans the hanging thread may not have, from one to the other. */
type Kept = readonly [from: number, to: number];

/**
 * The leans that would put a hanging thread in the way of a rib's wire while
 * that is wound (H8). Where the wire crosses the plane that the thread hangs in,
 * its way through that plane goes on evenly, so all from the least to the most
 * of it is in the way.
 */
function inWayOf({ totalTurns, motion }: RibResult, x_mm: number, z_mm: number, radius_mm: number): readonly Kept[] {
  const clear_mm = motion.wire_mm + radius_mm + WIRE_PASSES_MM;
  const moments = Math.ceil(totalTurns * WIRE_MOMENTS);
  const lines = Array.from({ length: moments + 1 }, (_, k) => freeWireAt(motion, k / moments, x_mm, clear_mm));
  // Neither is thin: beside the plane it hangs in the wire has to stay clear of the thread too, by less the further it is to the side.
  return BESIDE.flatMap(([aside, across]) => {
    const [plane_mm, room_mm] = [x_mm + aside * clear_mm, across * clear_mm];
    const kept: Kept[] = [];
    let now: Kept | undefined;
    for (const line of lines) {
      let met: Kept | undefined;
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1]!, line[k]!];
        if (a[0] < plane_mm === b[0] < plane_mm) continue;
        const [, y, z] = combine(a, (b[0] - plane_mm) / (b[0] - a[0]), b, (plane_mm - a[0]) / (b[0] - a[0]));
        if (-y > ON_IT_MM) met = [Math.min(met?.[0] ?? Infinity, (z - room_mm - z_mm) / -y), Math.max(met?.[1] ?? -Infinity, (z + room_mm - z_mm) / -y)];
      }
      if (met && now) now = [Math.min(met[0], now[0]), Math.max(met[1], now[1])];
      else {
        if (now) kept.push(now);
        now = met;
      }
    }
    return now ? [...kept, now] : kept;
  });
}

/**
 * How far the hanging thread leans from the tier for each millimetre down, from
 * a place on (H8): as little as keeps it clear of every part of the armature it
 * comes past, and of the wires of `ribs` that are wound while it hangs there. A
 * part it could go past on both sides alike it goes behind.
 */
function leansAt(geometry: ArmatureGeometry, [x_mm, , z_mm]: Vec3, radius_mm: number, ribs: readonly RibResult[]): number {
  const kept: Kept[] = [];
  for (const path of geometry.paths) {
    const { count, positions, radii_mm } = samplePath(path);
    for (let k = 0; k + 1 < count; k++) {
      const a = at3(positions, k);
      const b = at3(positions, k + 1);
      // Down there it is the bobbin's tube that comes past, and above it the thread alone.
      const comesPast_mm = Math.max(-a[1], -b[1]) > HANGS_MM - TUBE_RADIUS_MM ? TUBE_RADIUS_MM : radius_mm;
      const clear_mm = Math.max(radii_mm[k]!, radii_mm[k + 1]!) + comesPast_mm + PASSES_MM;
      if (Math.max(a[0], b[0]) < x_mm - clear_mm || Math.min(a[0], b[0]) > x_mm + clear_mm) continue;
      for (const [, y, z] of [a, b]) if (-y > ON_IT_MM) kept.push([(z - clear_mm - z_mm) / -y, (z + clear_mm - z_mm) / -y]);
    }
  }
  /** The least lean that is none of these. One is there: past the last of them all. */
  const least = (all: readonly Kept[]): number =>
    [0, ...all.flatMap(([from, to]) => [to, from])].filter((lean) => all.every(([from, to]) => lean <= from || lean >= to)).reduce((best, lean) => (Math.abs(lean) < Math.abs(best) ? lean : best), Infinity);
  const past = least([...kept, ...ribs.flatMap((rib) => inWayOf(rib, x_mm, z_mm, radius_mm))]);
  return Math.abs(past) > WIRE_LEANS ? least(kept) : past;
}

/** The points of a hook. */
function pointsOf(geometry: ArmatureGeometry): readonly HookPoint[] {
  return geometry.paths.flatMap((path): HookPoint[] => {
    const { count, positions, radii_mm } = samplePath(path);
    let first: number | undefined;
    for (let k = 0; k < count; k++) {
      const [x, y, z] = at3(positions, k);
      if (x > 0 && offAxis([x, y, z]) > ON_IT_MM && x < (first === undefined ? Infinity : positions[3 * first]!)) first = k;
    }
    if (first === undefined) return [];
    const [x_mm, y, z] = at3(positions, first);
    return [{ x_mm, out_mm: offAxis([x_mm, y, z]), wire_mm: radii_mm.reduce((most, r) => Math.max(most, r), 0), around: turnOf(y, z) }];
  });
}

/** How long the thread can be held while some turns are wound (H7). */
function heldBy(geometry: ArmatureGeometry, { wrap }: Run, line: Line, width_mm: number): number {
  let [front, rear, out_mm] = [Infinity, -Infinity, 0];
  for (let k = 0; k < line.turns.length; k++) {
    const at = at3(line.line, k);
    front = Math.min(front, at[0]);
    rear = Math.max(rear, at[0]);
    out_mm = Math.max(out_mm, offAxis(at));
  }
  const room_mm = besideAt(clearOf(geometry, wrap.over, 0), front - width_mm, rear + width_mm, 0, (off_mm) => off_mm > out_mm) - CLEARS_MM;
  return Math.max(LEAST_HELD_MM, Math.sqrt(Math.max(0, room_mm * room_mm - out_mm * out_mm)));
}

/** Whether some turns are wound with a new thread, and do not go on with the one the turns before them left hanging. */
const startsNew = (outcome: StepOutcome, material: string, before: { readonly material: string; readonly finished: boolean }): boolean =>
  material !== before.material || (before.finished && outcome.status === "built" && outcome.kind === "thread");

/** Where the thread in hand hangs once a step is done, as the step runner keeps it. */
export interface HangsAt {
  readonly along_mm: number;
  readonly material: string;
  /** Whether its last turns are a whip finish's. */
  readonly finished: boolean;
}

/** Where the thread hangs after a step that found it hanging as `before` says. Undefined where nobody knows (H6), and before the first thread. */
export function hangsAfter(outcome: StepOutcome, before: HangsAt | undefined): HangsAt | undefined {
  if (outcome.status !== "built") return undefined;
  const wrap = runsOf(outcome).at(-1)?.wrap;
  if (!wrap) return before;
  // H2: it goes on round in place, or is let back along its last turn.
  const share = roundAt(wrap, wrap.geometry.segmentCount);
  const back = isLetBack(share) ? share - FAR_SIDE : 0;
  return { along_mm: placeAt(lineOf(wrap, 0), wrap.totalTurns - back)[0], material: wrap.material, finished: outcome.kind === "whip" };
}

/** Where a way ends to turns that begin at `starts_mm`: there, or right beside a bead they begin in the hole of (H5). */
function besideHole(from_mm: number, starts_mm: number, width_mm: number, zone_mm: number, keepOuts: readonly KeepOut[]): number {
  for (const { front, rear, tips } of keepOuts) {
    const [front_mm, rear_mm] = [front === null ? -Infinity : front * zone_mm, rear === null ? Infinity : rear * zone_mm];
    if (tips || !(starts_mm > front_mm && starts_mm < rear_mm)) continue;
    if (from_mm >= rear_mm) return rear_mm + width_mm / 2;
    if (from_mm <= front_mm) return front_mm - width_mm / 2;
  }
  return starts_mm;
}

/**
 * The open turns that take the thread from where it hangs to where the turns of
 * a step begin (H5). `outcome` is that step as it is built, and `found` what it
 * was built on. Its `over` is the surface with them on it, for whoever draws them:
 * the step is not built on that (H10). Undefined where there are none to lay:
 * where it is near enough, or no way is known (H6).
 */
export function wayAhead(outcome: StepOutcome, hangs: HangsAt | undefined, found: Found, geometry: ArmatureGeometry, materials: MaterialLibrary, keepOuts: readonly KeepOut[]): ThreadWrapResult | undefined {
  const [next] = runsOf(outcome);
  if (!next || !hangs || startsNew(outcome, next.wrap.material, hangs)) return undefined;
  const material = materialOf(hangs.material, materials);
  if (material?.kind !== "thread") return undefined;
  const { flatWidth_mm: width_mm, thickness_mm } = material;
  const zone_mm = geometry.tyingZone.length_mm;
  const [from_mm, starts_mm] = [hangs.along_mm, faceOf(next.wrap, 0)[0]];
  const to_mm = besideHole(from_mm, starts_mm, width_mm, zone_mm, keepOuts);
  const far_mm = Math.abs(to_mm - from_mm);
  const isUnderBody = outcome.status === "built" && outcome.kind === "shell" && next.kind === "tie";
  const isInRib = outcome.status === "built" && outcome.kind === "rib" && from_mm > outcome.rib.span.from * zone_mm && from_mm < outcome.rib.span.to * zone_mm;
  if (!(far_mm > (isUnderBody || isInRib ? width_mm : OPEN_PITCH * width_mm))) return undefined;

  const { surface } = found;
  const last = surface.radii_mm.length - 1;
  const [front, rear] = [Math.max(0, (Math.min(from_mm, to_mm) - width_mm / 2) / zone_mm), Math.min(1, (Math.max(from_mm, to_mm) + width_mm / 2) / zone_mm)];
  // The two ends are where turns lie already, or will: nothing there is in the way.
  if (heldClear({ from: Math.min(from_mm, to_mm) / zone_mm, to: Math.max(from_mm, to_mm) / zone_mm }, keepOuts) !== undefined) return undefined;
  for (let i = sampleAtOrBefore(front, last); i <= sampleAtOrAfter(rear, last); i++) if (!isRoundAt(surface, i)) return undefined;
  const turns = Math.max(1, Math.round(far_mm / (OPEN_PITCH * width_mm)));
  const way = {
    turns,
    quarters: 1,
    alongAt: (gone: number): number => from_mm + ((to_mm - from_mm) * gone) / turns,
    front,
    rear,
    widest_mm: highestBetween(surface, front, rear) + thickness_mm,
  } as const;
  const laid = layTight(way, found, { width_mm, thickness_mm }, zone_mm, materials);
  if (laid === undefined) return undefined;

  const [radii_mm, cornerRadii_mm] = [Float64Array.from(surface.radii_mm), Float64Array.from(surface.cornerRadii_mm)];
  for (let i = sampleAtOrAfter(front, last); i <= sampleAtOrBefore(rear, last); i++) radii_mm[i] = cornerRadii_mm[i] = surface.radii_mm[i]! + thickness_mm;
  return { geometry: laid.geometry, material: hangs.material, totalTurns: turns, over: { radii_mm, cornerRadii_mm } };
}

/** The ribbon that the pieces between the steps' turns leave, in as many parts as there are of them, and up to where each piece has made it. */
function ribbonOf(pieces: readonly (Line & Pick<HandPiece, "kind">)[], width_mm: number): { readonly laid: LaidThread; readonly laidTo: readonly number[] } {
  /** A thread that is let back lies there already, and one that hangs or is cut lays nothing. */
  const isLaid = ({ kind, turns }: Line & Pick<HandPiece, "kind">): boolean => (kind === "ahead" || kind === "reach" || kind === "rest") && turns[turns.length - 1]! > turns[0]!;
  const places = pieces.reduce((sum, piece) => sum + (isLaid(piece) ? piece.turns.length : 0), 0);
  const parts = pieces.filter(isLaid).length;
  const positions = new Float32Array(6 * places);
  const normals = new Float32Array(6 * places);
  const u = new Float32Array(2 * places);
  const indices = new Uint32Array(6 * (places - parts));
  const laidTo: number[] = [];
  let v = 0;
  let n = 0;
  pieces.forEach((piece, number) => {
    if (isLaid(piece)) {
      const { turns, line } = piece;
      const last = turns.length - 1;
      for (let k = 0; k <= last; k++, v += 2) {
        const [x, y, z] = at3(line, k);
        const [, goesY, goesZ] = sub(at3(line, Math.min(last, k + 1)), at3(line, Math.max(0, k - 1)));
        // Square to the way the thread goes there, and out of the armature.
        const long = Math.sqrt(goesY * goesY + goesZ * goesZ);
        for (const side of [0, 1]) {
          put3(positions, v + side, [x + (side - 0.5) * width_mm, y, z]);
          put3(normals, v + side, [0, goesZ / long, -goesY / long]);
          u[v + side] = number + (turns[k]! - turns[0]!) / (turns[last]! - turns[0]!);
        }
        if (k === last) continue;
        putTriangle(indices, n++, v, v + 2, v + 1);
        putTriangle(indices, n++, v + 1, v + 2, v + 3);
      }
    }
    laidTo.push(3 * n);
  });
  return { laid: { vertexCount: 2 * places, positions, normals, u, indices }, laidTo };
}

/**
 * The threads of a fly, each from its first turn to its cut, from what became of
 * each of its steps. `geometry` and `materials` are what the steps were built
 * with. Most flies have one, and one without thread has none.
 */
export function threadsInHand(steps: readonly StepOutcome[], geometry: ArmatureGeometry, materials: MaterialLibrary): readonly ThreadInHand[] {
  const isHex = geometry.crossSection === "hex";
  const zone_mm = geometry.tyingZone.length_mm;
  const points = pointsOf(geometry);
  const holes = steps.flatMap((outcome): NonNullable<ThreadInHand["holes"]>[number][] => {
    if (outcome.status !== "built" || outcome.kind !== "bead") return [];
    const { bore } = outcome.bead;
    const [front, rear] = [bore[0]!, bore[bore.length - 1]!];
    return [[{ rim_mm: front.station * zone_mm, radius_mm: front.radius_mm, out: -1 }, { rim_mm: rear.station * zone_mm, radius_mm: rear.radius_mm, out: 1 }]];
  });
  /** Every step with turns of thread, in the pattern's order. */
  const made = steps.flatMap((outcome, step) => {
    const runs = runsOf(outcome);
    return runs.length > 0 ? [{ outcome, step, runs, ahead: outcome.status === "built" && "ahead" in outcome ? outcome.ahead : undefined }] : [];
  });
  const threads: { readonly material: string; readonly steps: (typeof made)[number][] }[] = [];
  made.forEach((step, n) => {
    const { material } = step.runs[0]!.wrap;
    const before = made[n - 1];
    const isNew = !before || startsNew(step.outcome, material, { material: before.runs.at(-1)!.wrap.material, finished: before.outcome.status === "built" && before.outcome.kind === "whip" });
    if (isNew) threads.push({ material, steps: [step] });
    else threads.at(-1)!.steps.push(step);
  });

  return threads.flatMap(({ material: id, steps: own }, thread): readonly ThreadInHand[] => {
    const material = materialOf(id, materials);
    if (material?.kind !== "thread") return [];
    const { flatWidth_mm: width_mm, thickness_mm } = material;
    const radius_mm = cordRadius(width_mm, thickness_mm);
    const pieces: (Line & Pick<HandPiece, "step" | "kind" | "run" | "knot" | "leans">)[] = [];
    let held_mm = AT_HAND_MM;
    let hangs: Hanging | undefined;
    let cut: Cut | undefined;
    /** How it leans where it hangs until a step takes it up, which `before` does not. */
    const leansFrom = ({ at }: Hanging, before = 0, until = 0): number =>
      leansAt(geometry, at, radius_mm, steps.slice(before, until).flatMap((outcome) => (outcome.status === "built" && outcome.kind === "rib" ? [outcome.rib] : [])));
    own.forEach(({ outcome, step, runs, ahead }, n) => {
      const next = own[n + 1];
      const [first] = runs;
      let begins = roundAt(first!.wrap, 0);
      if (hangs) {
        const from = own[n - 1]!.step;
        const start = faceOf(first!.wrap, 0);
        const isKnown = steps.slice(from + 1, step).every(({ status }) => status === "built");
        if (ahead) {
          const way = begunAt(lineOf(ahead, hangs.turns), hangs.at);
          const last = way.turns.length - 1;
          const after = { at: at3(way.line, last), turns: way.turns[last]!, round: goesOn(way, width_mm, thickness_mm) };
          pieces.push({ ...way, step, kind: "ahead", run: runNamed(first!), leans: [pieces.at(-1)!.leans[1], leansFrom(after, step, step + 1)] });
          hangs = after;
        } else if (!isKnown || Math.abs(start[0] - hangs.at[0]) > OPEN_PITCH * width_mm) {
          // H6: on what their first turn will lie on, as far round as it hangs.
          const turns = Math.ceil(hangs.turns) + FAR_SIDE;
          const line = lineOf(first!.wrap, nextRound(turns, begins));
          const round = (at: number): Vec3 => placeAt(line, at + 1);
          const [, y, z] = round(turns);
          hangs = { at: [start[0], y, z], turns, round };
          const lean = leansFrom(hangs);
          pieces.push({ turns: Float64Array.of(turns), line: Float64Array.from(hangs.at), step, kind: "waits", run: runNamed(first!), leans: [lean, lean] });
        }
      }
      runs.forEach((run, of) => {
        begins = hangs ? nextRound(hangs.turns, roundAt(run.wrap, 0)) : begins;
        let line = lineOf(run.wrap, begins);
        held_mm = Math.min(held_mm, heldBy(geometry, run, line, width_mm));
        if (hangs) {
          pieces.push({ ...reachTo(hangs, line, isHex ? cutsOf(line, -1) : []), step, kind: "reach", run: runNamed(run), leans: [pieces.at(-1)!.leans[1], 0] });
        }
        if (run.kind === "hold") {
          const [bind, lead] = splitAt(line, begins + run.bindTurns!);
          pieces.push({ ...bind, step, kind: "turns", run: "bind", leans: [0, 0] });
          line = lead;
          if (run.loops) {
            // H13: it hangs there meanwhile, and goes on from there to where it is led on from, a whole turn later.
            const { way, hangs: loops } = restAfter(bind, width_mm, thickness_mm, isHex, undefined);
            const lean = leansFrom(loops);
            const later = nextRound(loops.turns + SAME_TURNS, lead.turns[0]! - Math.floor(lead.turns[0]!)) - lead.turns[0]!;
            line = { turns: lead.turns.map((at) => at + later), line: lead.line };
            pieces.push({ ...way, step, kind: "rest", run: "loop", leans: [0, lean] }, { ...reachTo(loops, line, isHex ? cutsOf(line, -1) : []), step, kind: "reach", run: "loop", leans: [lean, 0] });
          }
          pieces.push({ ...line, step, kind: "turns", run: "lead", leans: [0, 0] });
        } else pieces.push({ ...line, step, kind: "turns", run: run.kind, ...(outcome.status === "built" && outcome.kind === "whip" && { knot: true as const }), leans: [0, 0] });
        const tie = run.kind === "hold" ? runs[of + 1] : undefined;
        const goes = tie ? restBefore(line, tie, run.core!, thickness_mm, width_mm, zone_mm) : restAfter(line, width_mm, thickness_mm, isHex, next?.ahead && faceOf(next.ahead, 0));
        hangs = goes.hangs;
        // It hangs there while the next step with thread brings what that ties in or off, unless it is taken ahead first, and all through the steps between.
        const lean = leansFrom(hangs, step + 1, tie || !next ? 0 : next.step + (next.ahead ? 0 : 1));
        const after = run.kind === "hold" ? "lead" : run.kind;
        pieces.push({ ...goes.way, step, kind: "rest", run: after, leans: [0, lean] });
        if (outcome.status === "built" && outcome.kind === "whip" && !next) {
          pieces.push({ turns: Float64Array.of(hangs.turns), line: Float64Array.from(hangs.at), step, kind: "cut", run: after, leans: [lean, lean] });
          cut = cutHanging(hangs.at, downAt(lean), geometry, outcome.whip.over);
        }
      });
    });
    const { laid, laidTo } = ribbonOf(pieces, width_mm);
    const until = threads[thread + 1]?.steps[0]!.step;
    return [{ material: id, radius_mm, pieces: pieces.map((piece, k) => ({ ...piece, laidTo: laidTo[k]! })), laid, held_mm, late: isHex ? LATE : 0, ...(holes.length > 0 && { holes }), ...(points.length > 0 && { points }), ...(until !== undefined && { until }), ...(cut && { cut }) }];
  });
}

/** The way it hangs that leans so far away from the tier for each millimetre down (H8). */
const downAt = (leans: number): Vec3 => normalize([0, -1, leans]);

/** What a run of turns is called where the free thread comes to it. */
const runNamed = ({ kind }: Run): HandRun => (kind === "hold" ? "bind" : kind);

/** When a way to the next turns is under way, as shares of its piece: when it begins to go round, and when the thread is as short as it is held (H9). The same for the way to where it hangs: when it is round, and when it begins to get long. */
const REACH = { sets_off: 0.2, held: 0.45 } as const;
const REST = { arrives: 0.6, lets_go: 0.35 } as const;

/** How much of its length a thread that is let hang has turned down in, before it is longer than it is held (H9). */
const TURNS_DOWN = 0.3;

/** How much of a piece's turns are made, and how far the thread hangs, 0 while it is held and 1 once it hangs. */
function madeOf({ kind, turns }: HandPiece, share: number): readonly [made: number, hangs: number] {
  switch (kind) {
    case "turns":
      return [share, 0];
    case "ahead": {
      // It takes as long as a turn to take it up, and another to let it hang.
      const all = Math.abs(turns[turns.length - 1]! - turns[0]!) + 2;
      const gone = share * all;
      return [Math.min(1, Math.max(0, (gone - 1) / (all - 2))), Math.max(1 - smooth(gone), smooth(gone - all + 1))];
    }
    case "reach":
      return [Math.max(0, (share - REACH.sets_off) / (1 - REACH.sets_off)), 1 - smooth(share / REACH.held)];
    case "rest":
      return [Math.min(1, share / REST.arrives), smooth((share - REST.lets_go) / (1 - REST.lets_go))];
    case "waits":
    case "cut":
      return [1, 1];
    default:
      return kind satisfies never;
  }
}

/** The way it goes from a place where it would go `own` way: leaning no further into a bead than past the rim of its hole, and where it leaves the hook inside there, out of it (H7). */
function pastRim({ holes = [], radius_mm: cord_mm }: Pick<ThreadInHand, "holes" | "radius_mm">, [x_mm, y_mm, z_mm]: Vec3, own: Vec3): Vec3 {
  let way = own;
  for (const [front, rear] of holes) {
    const { rim_mm, radius_mm, out } = x_mm - front.rim_mm < rear.rim_mm - x_mm ? front : rear;
    const room = radius_mm * radius_mm - y_mm * y_mm - z_mm * z_mm;
    if (!(room > 0)) continue;
    const across = Math.sqrt(way[1] * way[1] + way[2] * way[2]);
    const outward = (y_mm * way[1] + z_mm * way[2]) / across;
    // How far across it is as far out as the rim, and how far along the armature it has to be there.
    const least = ((rim_mm - x_mm) * out + cord_mm) / (Math.sqrt(outward * outward + room) - outward);
    if (out * way[0] < least * across) way = normalize([out * least, way[1] / across, way[2] / across]);
  }
  return way;
}

/** The way the thread is held: along the tangent, and along the armature as the thread it goes on from goes there, and past the rim of a bead (H7). */
function heldWay(hand: Pick<ThreadInHand, "late" | "holes" | "radius_mm">, { turns, line }: HandPiece, at: number, [x, y, z]: Vec3): Vec3 {
  const off_mm = Math.sqrt(y * y + z * z);
  // Square to the way out of the axis, and off a hexagon a little further out than that.
  const [out, on] = sinCos(TWO_PI * hand.late);
  const round: Vec3 = [0, (out * y - on * z) / off_mm, (out * z + on * y) / off_mm];
  const last = turns.length - 1;
  const [first, end] = turns[last]! < turns[0]! ? [turns[last]!, turns[0]!] : [turns[0]!, turns[last]!];
  const [from, to] = [Math.max(first, at - LEANS_OVER), Math.min(end, at + LEANS_OVER)];
  let leans = 0;
  if (to > from) {
    const own = { turns, line };
    const slope = (placeAt(own, to)[0] - placeAt(own, from)[0]) / ((to - from) * TWO_PI * off_mm);
    leans = Math.min(LEANS_MOST, Math.max(-LEANS_MOST, slope)) * smooth(Math.min(at - first, end - at) / Math.min(LEANS_IN, (end - first) / 2));
  }
  return pastRim(hand, [x, y, z], to > from ? normalize([leans, round[1], round[2]]) : round);
}

/** How long a thread is from a place on, this `way`, whose end is as far from the axis as that of one so long that goes `held` from there (H9). */
function asFarOut([, y, z]: Vec3, held: Vec3, held_mm: number, way: Vec3): number {
  const [ends_y, ends_z] = [y + held_mm * held[1], z + held_mm * held[2]];
  const across = way[1] * way[1] + way[2] * way[2];
  const out = y * way[1] + z * way[2];
  return (Math.sqrt(out * out + across * (ends_y * ends_y + ends_z * ends_z - y * y - z * z)) - out) / across;
}

/** The free thread in a pose of its line. */
export function freeThreadAt(hand: ThreadInHand, { piece, share }: HandPose): FreeThread {
  const { pieces, held_mm } = hand;
  const own = pieces[piece]!;
  const { kind, turns, leans } = own;
  const [made, hangs] = madeOf(own, Math.min(1, Math.max(0, share)));
  const at = turns[0]! + (turns[turns.length - 1]! - turns[0]!) * made;
  const place = placeAt(own, at);
  const gone = kind === "cut" ? share : 0;
  // What falls is what hangs under the blades (H11).
  const from = gone > 0 ? (hand.cut?.at ?? place) : place;
  const under = sub(from, place);
  const held = heldWay(hand, own, at, place);
  const down = downAt(leans[made < 0.5 ? 0 : 1]);
  const turned = Math.min(1, hangs / TURNS_DOWN);
  const way = turned === 0 ? held : pastRim(hand, place, normalize(combine(held, 1 - turned, down, turned)));
  const short_mm = turned === 0 ? held_mm : Math.min(held_mm, asFarOut(place, held, held_mm, way));
  const longer = Math.max(0, (hangs - TURNS_DOWN) / (1 - TURNS_DOWN));
  return {
    at: [from[0], from[1] - FALLS_MM * gone * gone, from[2]],
    way,
    long_mm: short_mm + (HANGS_MM - short_mm) * smooth(longer) - Math.sqrt(under[0] * under[0] + under[1] * under[1] + under[2] * under[2]),
    held: 1 - hangs,
    laid: piece + made,
    gone,
  };
}
