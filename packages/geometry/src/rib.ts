/**
 * The rib_helix operation: a wire wound over a body in open, even turns, sunk
 * a little into it, and left there. It takes the free end of a wire that an
 * earlier tie_in laid under the body (wiretie.ts), where there is one.
 *
 * WHAT IT MAKES
 * The wire as one closed tube (wire.ts), WIRE_SECTIONS_PER_TURN sections to a
 * turn and LEAD_PIECES pieces for its way out from under the body. The indices
 * hold the side first, in the order the wire goes on, and every vertex carries
 * the turns made before it over all the step's turns, as a coil's does. The
 * Pheasant Tail Nymph's rib, as the step runner builds it, has 206 sections:
 * 2496 vertices and 4940 triangles.
 * What it looks like on its way there is ribAt, a function of the share done,
 * and what it does to the fibers it is wound over is caughtUnder. The turns of
 * thread that tie it off are tieoff.ts's.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - R1. The span and the pitch. They are a coil's (wire.ts, W1 and W2): the
 *   wire's middle runs from half a diameter inside `from` to half a diameter
 *   inside `to`, in exactly `turns` turns, all at one pitch.
 * - R2. The sense. "standard", the default, is the thread's, and "counter" its
 *   mirror image, as a coil's (W3). A rib starts under the hook and not on top,
 *   because that is where its wire is tied in, whether or not one was.
 * - R3. The height. A section rests on the highest the surface is within half
 *   a diameter along the armature (W4), and is then sunk in by `embed` of the
 *   wire's diameter, DEFAULT_EMBED of it where the step does not say. Turns so
 *   open that two sections are further apart than that, more than 16 of the
 *   wire's diameters, rest on the highest as far as the next section. So where
 *   the surface changes along its length the wire is nowhere sunk in deeper.
 *   It never sinks into the armature itself. On the nymph the wire stands
 *   0.105 mm over the abdomen, whose fibers reach up to 0.089 mm over it.
 * - R4. Its start. The wire comes from under the body. It goes out past `from`
 *   as far as it has to go up, bends round and over the body's edge, and is on
 *   the helix LEAD_TURNS of a turn on. On the nymph it bends no tighter than
 *   about its own radius. A thicker wire, or one on a slimmer body, bends as
 *   tight as half of that, and its tube then folds a little into itself on the
 *   inside of the bend. The edge is taken to come down at 45 degrees past
 *   `from`, to whatever is there. Past the end of the zone the wire stays out
 *   of the armature as it really is there: a hook bends down right behind its
 *   shank. With a wire tied in at `from`, which may be RIB_WITHIN of the zone
 *   to either side of it, that is where it comes from. Without one it starts
 *   inside the body, just under its surface, a diameter in from the edge. Where
 *   the body is thinner than the wire it cannot start inside, and lies on the
 *   armature.
 * - R5. Its end, tied off. Where turns of thread are to tie it off (tieoff.ts,
 *   O6) the wire is on its helix up to END_TURNS of a turn before its end. From
 *   there it bends off to lie straight along the armature, and is under its own
 *   last turn's end when it comes to `to`. So it makes as many turns as the step
 *   says. It goes straight on past `to`, over what is there and in under the
 *   turns, and ends STUB_MM in front of them, cut square. It is sunk in by
 *   `embed` as everywhere (R3). Over what stands up between the body and its own
 *   turns, as those that tie the body off do, it is drawn tight and lies one
 *   thickness of the thread deeper. Where what is in front is lower than the
 *   body it goes down to it at about FALLS, and has no corner. On the
 *   nymph its outside is 0.76 mm from the axis at the body's front end, 0.765
 *   over the abdomen's turns, and 0.725 where it is cut. It bends no tighter
 *   there than 1.5 times its own radius on size 14, and 1.4 times on size 16, so
 *   no side of it folds back into itself.
 *   Its end, not tied off. Over the last TUCK_TURNS of a turn the wire goes down
 *   into the body, until it is wholly under what is in front of `to` and under
 *   the body's own surface, TUCKED_MM below the lower of the two. So nothing
 *   shows of its end where the body stands higher than what is in front of it.
 *   As at the start, it stays out of the armature, and shows where there is no
 *   body to go into. This is the one place where it is sunk in deeper than
 *   `embed`. A known limit of such a rib: where the body is the lower of the
 *   two, the wire lies so little under it that close up some copper shows
 *   between the last fibers from below, and at the body's front edge.
 * - R6. What it leaves. `over` is round, and at every sample as high as the
 *   wire's outside is within half a diameter and one sample of it. So later
 *   steps rest on its crests, and not in the valleys between them, as on a
 *   coil (W5). At `to` the wire has gone down into the body, and in front of
 *   that the surface is as it was: on the nymph 0.65 mm. It is the same for a
 *   rib that is tied off: where its turns come out even, or nearly so, the end of
 *   its wire is under the hook alone, and on top and to the sides nothing is
 *   there (tieoff.ts, O8). `low` is `over` with that end on it, past `to`. What is
 *   behind `to` is as `over` has it.
 * - R7. The poses. First the free end is taken from where it stands to the line
 *   on which the winding starts. It swings to the side the winding sets off to,
 *   and turns evenly on the way. If it stood on the other side it crosses
 *   below, in front of a hook's bend, between the shank and the point. It is
 *   then laid round the body's edge, where only a treble's points are in its
 *   way. Then the wire is wound. What is not wound yet stands straight out from
 *   the front of the winding, the way the wire goes there, and gets shorter
 *   until nothing is left at `to`. It keeps most of its length until the last
 *   turn, because a wire that runs to a tier's hand looks as long all the way,
 *   and is then gone. Its way round the edge is taken from the free end's own
 *   length, and on the nymph that leaves 3.37 mm of 5. When the winding starts
 *   at least FREE_LEFT of it still stands free, for a tier has more wire in hand
 *   than is drawn. A rib without a tied-in wire has FREE_MM of it, as if it had
 *   been tied in.
 *   The free end of a rib that is tied off gets no shorter than HELD_MM. As the
 *   wire is laid straight under the hook that end swings forward and out, until
 *   it stands HELD_LEANS on along the armature for each out from it, 45 degrees.
 *   Where something in front stands higher, or the zone ends close by, it leans
 *   less, down to straight out, so that its circles stay clear of that too. So it is held while the turns go
 *   over the wire, which move nothing of it. Then it is broken off: it goes
 *   round in BREAK_CIRCLES circles, 15 degrees to each side, which grow over the
 *   first of them. After BREAKS_AT of the move it parts at the thread, goes
 *   BROKEN_MM off the way it points, and gets thinner from THINS_AFTER of the
 *   rest on, until it is gone. The rib itself does not move.
 * - R8. The fuzz. A barbule that would cross the wire is laid beside it, on the
 *   side it stands on, and one that stands under it is caught there. So is one
 *   that would cross the end of a rib that is tied off, where the wire goes along
 *   the armature: a barbule is laid aside along that, and there is no such way.
 *   What is near the wire lies lower the nearer it is, so that the wire shows as
 *   a clean line. The barbs the wire is wound over are pressed down along its
 *   sides, and no further than to the body itself: what is left of them inside
 *   the wire does not show. Both are darker right beside the wire. All of that
 *   happens as the front of the winding comes by, LIES_AHEAD of a turn before
 *   it. What the turns that tie the rib off press besides is theirs (whip.ts,
 *   pressedByTurns).
 *
 * WHAT WAITS FOR A GENERATOR
 * Tinsel, and a surface that is not round. `ribWaits` tells them from what is
 * refused.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library, or is neither wire nor tinsel,
 *   or its `diameter_mm` is not a positive number.
 * - `from` or `to` is not a station, the two are the same, or the span is no
 *   longer than the wire is thick.
 * - `turns` is not a number from 1 up, or the pitch would be under the wire's
 *   diameter, or the rib would have more turns or segments than a coil may
 *   (wire.ts, V5).
 * - `direction` is neither sense, or `embed` is not from 0 to 1.
 * - `under` is not a profile the armature could have.
 * The step runner seats an end that lies under a bead against it, as a
 * thread's, and refuses a rib that lies wholly under one or runs across one
 * (seating.ts, seatSpan).
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { isWithin, materialOf } from "./bind";
import { clearOf, laidClear, pointClear, roomPast } from "./clear";
import type { FiberBundle, FiberSet } from "./fibers";
import { figure, shown } from "./shown";
import { checkEnds, checkProfile, checkRound, highestBetween, isRoundAt, materialNamed, positive, sampleAtOrAfter, sampleAtOrBefore, WALL_MM } from "./surface";
import { FALLS } from "./tieoff";
import { sinCos, turnOf } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, addScaled, at3, combine, cross, distance, dot, length, normalize, orthonormalize, put3, smooth, sub, type Vec3 } from "./vec3";
import { MAX_WIRE_SEGMENTS, PITCH_TOLERANCE, tubeAlong, WIRE_SECTIONS_PER_TURN, WIRE_SIDES, type MiddlePoint, type WireGeometry } from "./wire";
import type { WhipFinishResult } from "./whip";
import { FREE_MM, wireAlong, type WireTieInResult } from "./wiretie";
import { MAX_WRAP_TURNS } from "./wrap";

/** The parameters of a rib_helix step, as the schema defines them. */
export type RibHelixParams = Extract<Step, { op: "rib_helix" }>["params"];

/** How far each of a rib's moves has gone, from 0 to 1. They are made one after another (R7). A rib that is not tied off makes the first two alone. */
export interface RibPose {
  /** How far the free end is on its way from where it stood to where the winding starts. */
  readonly take: number;
  /** How much of the rib is wound. */
  readonly wind: number;
  /** How far the rest of the wire is on its way to be broken off and gone, once the rib is wound and tied off. Done where it is left out. The turns that tie it off come before it, and are no part of this pose: they move nothing of the wire. */
  readonly break?: number;
}

/** A finished rib. */
export const RIB_DONE: RibPose = { take: 1, wind: 1 };

/** What a rib_helix makes. */
export interface RibResult {
  /** The finished rib. */
  readonly geometry: WireGeometry;
  /** The id of the wire, in the materials library. */
  readonly material: string;
  /** The stations of the rib's two ends as built, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** How many times the wire goes round. */
  readonly totalTurns: number;
  /** The surface after this step, for the next step to stack on. */
  readonly over: RadiusProfile;
  /** The same with the end of the wire on it that goes on past the rib, under the turns that tie it off (R6). Absent on a rib that is not tied off. */
  readonly low?: RadiusProfile;
  /** What the poses are made from (ribAt, caughtUnder). */
  readonly motion: RibMotion;
}

/** What the poses of a rib are made from, as plain arrays. Those with a row for each section have it in the order the wire goes on. */
export interface RibMotion {
  /** 3 per section: its middle in millimetres, the way the wire goes there, and where the section's first vertex lies, seen from the middle. */
  readonly middles_mm: Float64Array;
  readonly ways: Float64Array;
  readonly outs: Float64Array;
  /** 1 per section: the turns made before it, how far from the axis its middle would be if its end did not go down into the body, and how much of it stands out there, from 0 to 1. */
  readonly gone: Float64Array;
  readonly rides_mm: Float64Array;
  readonly stands: Float64Array;
  /** The number of the section where the way out from under the body ends, and the helix begins. */
  readonly leads: number;
  /** 3 for each piece between two sections: the way it goes before the free end is taken. Empty where there was none to take. */
  readonly stood: Float64Array;
  /** How much of the wire stands free when the winding starts, in millimetres. And how long the wire was before it was taken, as a share of what it is then. */
  readonly free_mm: number;
  readonly stoodLong: number;
  readonly turns: number;
  /** The way round: 1 for the thread's sense, and -1 for the other. */
  readonly sense: 1 | -1;
  /** The wire's radius, and how deep it is sunk in. */
  readonly wire_mm: number;
  readonly sunk_mm: number;
  /** How its wire ends under the turns that tie it off. Absent on a rib that is not tied off. */
  readonly ends?: RibEnds;
}

/** How the wire of a rib that is tied off ends, and how its free end is held and broken off (R5, R7). */
export interface RibEnds {
  /** The number of the section where the wire leaves the helix, to go under the turns. */
  readonly first: number;
  /** The share of the winding after which the front is there. It goes along the wire at one speed, and the way from there is a little longer than the rest of the turn. */
  readonly begins: number;
  /** Which way the free end points while the turns go over the wire. And the two ways square to that and to each other in which its circles go round. */
  readonly held: Vec3;
  readonly aside: Vec3;
  readonly up: Vec3;
}

/** How deep a rib is sunk in whose step does not say, as a share of the wire's diameter (R3). */
export const DEFAULT_EMBED = 0.3;

/** How far from `from` the wire may have been tied in, in stations (R4). A wing case's bunch may be as far from its own (wingcase.ts). */
export const RIB_WITHIN = 0.01;

/** How far on the wire is on its helix, in turns, and in how many pieces its way there is drawn (R4). */
export const LEAD_TURNS = 14 / WIRE_SECTIONS_PER_TURN;
const LEAD_PIECES = 16;

/** How far past what it has to clear the wire goes before it turns back, in its radii. And how long the bend back is drawn out, as a share of the way round. */
const LEAD_CLEARS = 0.6;
const LEAD_BENDS = 0.2;

/** By what share of its way to the helix it has turned back and lies on the edge, and how often the way up over that is evened out. */
const LEAD_BACK = 0.6;
const LEAD_EASES = 4;

/** How often a section of it is moved out of the armature past the zone, at the most. Each time leaves less to do. */
const MOST_CLEARS = 12;

/** How far off the armature past the zone its wire is laid as it stood, in millimetres. It lies against a hook's bend there, and with so much room it comes clear of that as it sets off as well. */
const STANDS_OFF_MM = 1e-3;

/** How much less room than the place it sets off from has a piece of it is asked for, in millimetres, so that rounding does not put that place in the armature. */
const A_HAIR_MM = 1e-6;

/** How much of the free end is left when the winding starts, at the least, as a share of its length. On a thick body the way round the edge takes more, and more wire comes out of the tier's hand. */
const FREE_LEFT = 0.5;

/** Over how much of its way the free end only swings to the side, before it is laid round the body's edge (R7). */
const SWINGS = 0.4;

/**
 * Which way a free end points when it has to cross to the other side: how far
 * toward `to`, how far down, and how far out to the side it stood on and then to
 * the side it goes to. A hook's bend is right behind the wire and its point
 * comes forward under it, so the wire goes round the point on one side and
 * crosses between the point and the shank. Half as far out it goes through the
 * point of a small double hook, less far toward `to` through the nymph hook's
 * point, and half as far again toward `to` into a thick body.
 */
const SWINGS_PAST = { toward: 7.7, down: 7, aside: 14 } as const;

/** Over how much of its last turn the wire goes down into the body (R5). */
export const TUCK_TURNS = 0.25;

/** Over how much of its last turn a wire that is tied off leaves its helix, and in how many pieces that is drawn, and the straight way on from there (R5). */
export const END_TURNS = 0.25;
const BEND_PIECES = 10;
const STRAIGHT_PIECES = 9;

/** How the bend is drawn, as a cubic: over what share of that part of a turn it still sets off the way the helix goes, and from what share of the way back to there it comes in straight. */
const BEND_SETS_OFF = 0.4;
const BEND_COMES_IN = 0.9;

/** How often the way up and down of that end is evened out. */
const END_EASES = 3;

/** How far in front of the turns the wire's cut end stands, in millimetres: flush to the eye, and not in one plane with their wall (R5). */
const STUB_MM = 0.01;

/** How long the free end is once the rib is wound, in millimetres, and over how much of that it bends to the way it is held (R7). */
export const HELD_MM = 2.5;
const HELD_BENDS_MM = 0.2;

/** In how many pieces it is drawn. The first PARTS of them are PARTS_MM long each: the wire parts there, and nothing that can be seen changes as it does. */
export const HELD_PIECES = 13;
const PARTS = 3;
const PARTS_MM = 1e-3;

/** How far on along the armature it is held for each millimetre out from it (R7). */
const HELD_LEANS = 1;

/** How it is broken off: in so many circles, whose half angle has this tangent, over so much of the move. The piece then goes so far, and gets thinner from so much of the rest on (R7). */
export const BREAK_CIRCLES = 3;
export const CIRCLES_WIDE = 0.27;
export const BREAKS_AT = 0.8;
const BROKEN_MM = 1.5;
const THINS_AFTER = 0.3;

/** How far below what hides it the wire's end lies, in millimetres. */
const TUCKED_MM = 0.01;

/** How far ahead of the winding's front the fuzz already lies, and over how much of the way before that it lies down, in turns (R8). */
export const LIES_AHEAD = 0.2;
const LIES_OVER = 0.15;

/** How far round behind the place the wire starts from it is still near what stands there, in turns. */
const BEHIND = 0.2;

/** How far beside the wire a barbule is laid, in millimetres. */
const BESIDE_MM = 0.004;

/** How much higher the fuzz may stand for each part it is further from the wire, and how much higher than the wire's middle it may be right beside it, in the wire's radii. */
const RISES = 1;
const BESIDE_UP = 0.1;

/** How dark the fuzz is beside the wire, as depth, and how far from it that ends, in the wire's radii. */
const SHADED = 0.35;
const SHADED_FROM = 1.2;

const TWO_PI = 2 * Math.PI;

/**
 * Whether a rib_helix step waits for a generator that does not exist yet, and
 * is not one that this one refuses: it is of tinsel, or it is wound on a
 * surface that is not round. The kind of its material and the surface decide
 * that, and nothing else does.
 */
export function ribWaits({ material, from, to }: RibHelixParams, under: RadiusProfile, materials: MaterialLibrary): boolean {
  if (materialOf(material, materials)?.kind === "tinsel") return true;
  if (!(from >= 0 && from <= 1 && to >= 0 && to <= 1)) return false;
  const last = under.radii_mm.length - 1;
  for (let i = sampleAtOrBefore(Math.min(from, to), last); i <= sampleAtOrAfter(Math.max(from, to), last); i++) if (!isRoundAt(under, i)) return true;
  return false;
}

/** Whether a rib takes the free end of a wire that is tied in: the same wire, tied in where the rib starts, and pointing away from where it goes (R4). */
export const takesFrom = ({ material, from, to }: RibHelixParams, tied: WireTieInResult): boolean =>
  tied.material === material && isWithin(tied.station, from, RIB_WITHIN) && tied.pointing === (to < from ? "rear" : "front");

/**
 * Winds a rib: the wire, and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, where the step's wire is looked up by its id, and what
 * the tie_in made whose free end it takes, if there is one (takesFrom).
 * `under` is the surface before the step. `band` are the turns that will tie the
 * rib off, level, as tieoff.ts places them (ribBandAt). Without them the rib is
 * not tied off (R5).
 */
export function ribHelix(params: RibHelixParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary, tied?: WireTieInResult, band?: WhipFinishResult): RibResult {
  void seed;
  const id = params.material;
  const material = materialNamed(id, materials);
  if (material.kind !== "wire") throw new Error(`rib_helix winds wire so far, but ${shown(id)} is a material of kind ${shown(material.kind)}`);
  const d = material.diameter_mm;
  positive(d, `${shown(id)}'s diameter_mm`);
  checkEnds(params);
  const { from, to, turns, embed = DEFAULT_EMBED } = params;
  if (from === to) throw new Error(`from and to are the same station (${figure(from)}), so there is nothing to wind`);
  positive(turns, "turns");
  const direction = params.direction ?? "standard";
  if (direction !== "standard" && direction !== "counter") throw new Error(`direction is "standard" or "counter", got ${shown(params.direction)}`);
  if (!(typeof embed === "number" && embed >= 0 && embed <= 1)) throw new Error(`embed is from 0 to 1, got ${shown(embed)}`);
  checkProfile(under, geometry);

  // R1: the pitch.
  const zone_mm = geometry.tyingZone.length_mm;
  const span_mm = Math.abs(to - from) * zone_mm;
  if (!(span_mm > d)) throw new Error(`from ${figure(from)} to ${figure(to)} is ${figure(span_mm)} mm, which leaves no room for a wire ${d} mm across to travel`);
  const pitch_mm = (span_mm - d) / turns;
  if (pitch_mm < d * (1 - PITCH_TOLERANCE)) {
    throw new Error(`turns ${figure(pitch_mm)} mm apart would lie on each other, the wire being ${d} mm across; give fewer turns, or a longer span`);
  }
  if (turns < 1) throw new Error(`a rib makes at least one turn, got ${figure(turns)}`);
  if (turns > MAX_WRAP_TURNS || turns * WIRE_SECTIONS_PER_TURN + LEAD_PIECES > MAX_WIRE_SEGMENTS) {
    throw new Error(`a rib of ${figure(turns)} turns would have more than the ${MAX_WIRE_SEGMENTS} segments along the wire that one step may have; use fewer turns`);
  }
  const [lowest, highest] = [Math.min(from, to), Math.max(from, to)];
  const last = under.radii_mm.length - 1;
  checkRound(under, sampleAtOrBefore(lowest, last), sampleAtOrAfter(highest, last), "the rib", "A rib_helix is wound on a round surface only: a wire that runs straight across flats is not built yet");

  const half = d / 2;
  const bare_mm = geometry.bareRadius_mm;
  /** The way along the zone the rib is wound, and the way out of the body at its start, which is the other. */
  const sign = to > from ? 1 : -1;
  const from_mm = from * zone_mm;
  const alongAt = (gone: number): number => from_mm + sign * (half + pitch_mm * gone);
  const within = (station: number): number => Math.min(highest, Math.max(lowest, station));
  /** How far from the axis the middle of a wire is that rests on a surface so high (R3). */
  const middleOver = (rest_mm: number): number => Math.max(bare_mm + half, rest_mm + half - embed * d);
  const restAt = (along_mm: number, near_mm = half): number => highestBetween(under, within((along_mm - near_mm) / zone_mm), within((along_mm + near_mm) / zone_mm));
  /** How near to a section's middle what it rests on is. With very open turns two sections are further apart than the wire is thick, and what is between them counts too. */
  const near_mm = Math.max(half, pitch_mm / WIRE_SECTIONS_PER_TURN);

  // R5: how deep the wire's end goes: under what is just past `to`, and under the body itself.
  const beyond = to + (sign * 1.5) / last;
  const front_mm = Math.min(restAt(to * zone_mm), beyond >= 0 && beyond <= 1 ? highestBetween(under, Math.min(beyond, to + sign / last), Math.max(beyond, to + sign / last)) : bare_mm);
  const tucked_mm = Math.max(bare_mm + half, front_mm - half - TUCKED_MM);
  /** How far from the axis the wire's middle would be if its end did not go down, and how far it goes down from there. */
  const ridesAt = (gone: number): number => middleOver(restAt(alongAt(gone), near_mm));
  const downAt = (gone: number, rides_mm: number): number => Math.max(0, rides_mm - tucked_mm) * smooth((gone - (turns - TUCK_TURNS)) / TUCK_TURNS);
  const sense = direction === "standard" ? 1 : -1;
  /** A place on the wire: so far along the zone, so many turns on from under the hook, and so far from the axis. */
  const placeAt = (along_mm: number, gone: number, radius_mm: number): Vec3 => {
    const [s, c] = sinCos(TWO_PI * (gone - Math.floor(gone)));
    return [along_mm, -radius_mm * c, -sense * radius_mm * s];
  };

  // R4: the way out from under the body, as a curve on the body unrolled: how far out past `from`, and how far round.
  const joins_mm = ridesAt(LEAD_TURNS);
  const round_mm = TWO_PI * joins_mm;
  const starts_mm = tied ? Math.sqrt(tied.free_mm[1]! * tied.free_mm[1]! + tied.free_mm[2]! * tied.free_mm[2]!) : Math.max(bare_mm + half, Math.min(restAt(from_mm) - half, middleOver(restAt(from_mm))));
  const begins_mm = tied ? -sign * (tied.station - from) * zone_mm : -Math.min(d, span_mm / 2);
  const joinsOut_mm = -(half + pitch_mm * LEAD_TURNS);
  const slant = Math.sqrt(pitch_mm * pitch_mm + round_mm * round_mm);
  const bend_mm = LEAD_BENDS * LEAD_TURNS * round_mm;
  const outs = [begins_mm, 0, joinsOut_mm + (bend_mm * pitch_mm) / slant, joinsOut_mm] as const;
  const rounds = [0, 0, LEAD_TURNS - bend_mm / slant, LEAD_TURNS] as const;
  const bezier = (points: readonly [number, number, number, number], t: number): number => {
    const r = 1 - t;
    return r * r * r * points[0] + 3 * r * r * t * points[1] + 3 * r * t * t * points[2] + t * t * t * points[3];
  };
  const furthest = (reach_mm: number): number => {
    let most = begins_mm;
    for (let k = 1; k < 2 * LEAD_PIECES; k++) most = Math.max(most, bezier([outs[0], begins_mm + reach_mm, outs[2], outs[3]], k / (2 * LEAD_PIECES)));
    return most;
  };
  // Its first stretch is as long as it takes for the wire to turn back only when it is clear of the edge.
  const clears_mm = Math.max(begins_mm, Math.max(0, middleOver(restAt(from_mm)) - starts_mm) + LEAD_CLEARS * half);
  let [short_mm, long_mm] = [0, 1];
  while (furthest(long_mm) < clears_mm) long_mm *= 2;
  for (let k = 0; k < 30; k++) {
    const reach_mm = (short_mm + long_mm) / 2;
    if (furthest(reach_mm) < clears_mm) short_mm = reach_mm;
    else long_mm = reach_mm;
  }
  const edge_mm = restAt(from_mm);
  /** How high the surface is so far out from `from`: the body, and past it what is there or the body's edge on its way down. */
  const outside = (out_mm: number): number => {
    const along_mm = from_mm - sign * out_mm;
    if (out_mm <= 0) return restAt(along_mm);
    const there = along_mm / zone_mm;
    return Math.max(there >= 0 && there <= 1 ? highestBetween(under, Math.max(0, there - half / zone_mm), Math.min(1, there + half / zone_mm)) : bare_mm, edge_mm - out_mm, bare_mm);
  };

  const middles: Vec3[] = [];
  const gone: number[] = [];
  const rides: number[] = [];
  const stands: number[] = [];
  const leads = LEAD_PIECES;
  const turnedBack = (t: number): number => smooth(t / LEAD_BACK);
  /** How far out past `from` the way out is, and how far round. */
  const outAt = (t: number): number => bezier([outs[0], begins_mm + long_mm, outs[2], outs[3]], t);
  const roundAt = (t: number): number => bezier(rounds, t);
  const clearAt = clearPast(geometry, under, sign, half);
  /** How near the axis each section may be, but for the first, which is where it is. */
  const least = Array.from({ length: leads }, (_, k) => (k > 0 ? clearAt((radius_mm) => placeAt(from_mm - sign * outAt(k / leads), roundAt(k / leads), radius_mm)) : 0));
  for (let k = 0; k <= leads; k++) {
    const t = k / leads;
    const out_mm = outAt(t);
    // It rises all the way, and once it has turned back it rests on the body's edge.
    const rises_mm = starts_mm + (joins_mm - starts_mm) * smooth(t);
    rides.push(Math.max(rises_mm, starts_mm + (middleOver(outside(out_mm)) - starts_mm) * turnedBack(t), least[k] ?? 0));
  }
  // It is a wire, and has no corner where it meets the edge.
  for (let pass = 0; pass < LEAD_EASES; pass++) {
    let before = rides[0]!;
    for (let k = 1; k < leads; k++) {
      const here = rides[k]!;
      rides[k] = Math.max((before + 2 * here + rides[k + 1]!) / 4, least[k]!);
      before = here;
    }
  }
  rides.length = leads;
  rides.forEach((radius_mm, k) => {
    const t = k / leads;
    middles.push(placeAt(from_mm - sign * outAt(t), roundAt(t), radius_mm));
    gone.push(roundAt(t));
    stands.push(turnedBack(t));
  });
  const helix = middles.length;
  const onGrid = Math.ceil(turns * WIRE_SECTIONS_PER_TURN - 1e-3) - 1;
  for (let k = LEAD_TURNS * WIRE_SECTIONS_PER_TURN; k <= onGrid + 1; k++) {
    const at = k > onGrid ? turns : k / WIRE_SECTIONS_PER_TURN;
    const rides_mm = ridesAt(at);
    const down_mm = downAt(at, rides_mm);
    rides.push(rides_mm);
    middles.push(placeAt(alongAt(at), at, rides_mm - down_mm));
    gone.push(at);
    stands.push(Math.max(0, 1 - down_mm / Math.max(half, (1 - embed) * d)));
  }

  // R6: on top and to the sides a rib leaves the same whether it is tied off or not.
  const [front, rear] = [sampleAtOrBefore(lowest, last), sampleAtOrAfter(highest, last)];
  const over = raisedOver(under, middles, half, zone_mm, front, rear);
  // R5, tied off: the wire leaves the helix, and goes straight on under the hook as far as the turns do.
  let low: RadiusProfile | undefined;
  let ends: RibEnds | undefined;
  if (band) {
    const thread = materialOf(band.material, materials);
    const thread_mm = thread?.kind === "thread" ? thread.thickness_mm : 0;
    // The helix as far as it goes, and then a section right where it ends, which is `first`.
    const leaves = turns - END_TURNS;
    let first = helix;
    while (gone[first]! < leaves - PITCH_TOLERANCE) first++;
    for (const list of [middles, rides, gone, stands]) list.length = first;
    const to_mm = to * zone_mm;
    /** How high the surface is that the wire lies on, half its thickness to either side of a place. */
    const highAt = (along_mm: number): number => highestBetween(under, Math.max(0, (along_mm - half) / zone_mm), Math.min(1, (along_mm + half) / zone_mm));
    /** What it rests on past the body: what is there, or a thread's thickness less where that stands up over what its own turns lie on. And from the body it comes down at FALLS. */
    const pastAt = (along_mm: number): number => Math.max(Math.min(highAt(along_mm), band.level_mm), highAt(along_mm) - thread_mm, restAt(to_mm) - thread_mm - FALLS * Math.abs(along_mm - to_mm));
    const put = (along_mm: number, on: number): void => {
      rides.push(middleOver(sign * (along_mm - to_mm) < 0 ? highAt(along_mm) : pastAt(along_mm)));
      middles.push([along_mm, 0, 0]);
      gone.push(on);
      stands.push(1);
    };
    const setsOff = leaves + BEND_SETS_OFF * END_TURNS;
    const comesIn_mm = to_mm + BEND_COMES_IN * (alongAt(setsOff) - to_mm);
    for (let j = 0; j <= BEND_PIECES; j++) {
      const t = j / BEND_PIECES;
      put(bezier([alongAt(leaves), alongAt(setsOff), comesIn_mm, to_mm], t), bezier([leaves, setsOff, turns, turns], t));
    }
    const stops_mm = band.band_mm[sign < 0 ? 0 : 1] + sign * STUB_MM;
    for (let j = 1; j <= STRAIGHT_PIECES; j++) put(to_mm + ((stops_mm - to_mm) * j) / STRAIGHT_PIECES, turns);
    // It is a wire, and has no corner where it goes up or down.
    for (let pass = 0; pass < END_EASES; pass++) {
      let before = rides[first]!;
      for (let k = first + 1; k < rides.length - 1; k++) {
        const here = rides[k]!;
        rides[k] = Math.max(bare_mm + half, (before + 2 * here + rides[k + 1]!) / 4);
        before = here;
      }
    }
    for (let k = first; k < rides.length; k++) middles[k] = placeAt(middles[k]![0], gone[k]!, rides[k]!);
    // What it leaves under the hook past `to`. Behind that it is under what `over` has already.
    const ended = raisedOver(over, middles.slice(first), half, zone_mm, sampleAtOrBefore(band.span.from, last), sampleAtOrAfter(band.span.to, last));
    const isPast = (i: number): boolean => (sign < 0 ? i <= front : i >= rear);
    const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => over[of].map((value, i) => (isPast(i) ? ended[of][i]! : value));
    low = { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
    const longOf = (from: number, end: number): number => middles.slice(from + 1, end + 1).reduce((sum, at, k) => sum + distance(at, middles[from + k]!), 0);
    const [wound_mm, on_mm] = [longOf(leads, first), longOf(first, middles.length - 1)];
    ends = { first, begins: wound_mm / (wound_mm + on_mm), ...heldAt(under, zone_mm, middles.at(-1)!, sign, half, embed * d) };
  }

  // The way it goes at each section, and where the section's first vertex lies: away from the armature.
  const sections = middles.map((position, k): MiddlePoint => {
    if (ends && k === middles.length - 1) return { position, direction: [sign, 0, 0], out: normalize([0, position[1], position[2]]), u: 1 };
    const way = k === 0 ? ([-sign, 0, 0] as const) : normalize(sub(middles[Math.min(k + 1, middles.length - 1)]!, middles[k - 1]!));
    return { position, direction: way, out: orthonormalize([0, position[1], position[2]], way), u: gone[k]! / turns };
  });

  const lead_mm = middles.slice(1, leads + 1).reduce((sum, at, k) => sum + distance(at, middles[k]!), 0);
  const flat = (each: (section: MiddlePoint) => Vec3): Float64Array => Float64Array.from(sections.flatMap(each));
  const length_mm = tied?.length_mm ?? FREE_MM;
  const free_mm = Math.max(length_mm - lead_mm, FREE_LEFT * length_mm);
  const winds = {
    middles_mm: flat(({ position }) => position),
    ways: flat(({ direction: way }) => way),
    outs: flat(({ out }) => out),
    gone: Float64Array.from(gone),
    rides_mm: Float64Array.from(rides),
    stands: Float64Array.from(stands),
    leads,
    free_mm,
    stoodLong: length_mm / (lead_mm + free_mm),
    turns,
    sense,
    wire_mm: half,
    sunk_mm: embed * d,
    ...(ends && { ends }),
  } as const;
  return {
    geometry: tubeAlong(sections, half, WIRE_SIDES),
    material: id,
    span: { from: lowest, to: highest },
    totalTurns: turns,
    over,
    ...(low && { low }),
    motion: { ...winds, stood: tied ? stoodOf(winds, tied, geometry, sign) : new Float64Array(0) },
  };
}

/**
 * Which way the free end of a rib that is tied off is held, from the wire's end
 * at a place: on along the armature and out from it. Where something in front
 * stands more than WALL_MM higher than what the wire lies on, it leans on less,
 * by enough for the wire to stay clear of that in its circles too: straight out
 * in the end, and right beside a bead even so far back that they reach no
 * further than that. The end of the zone is taken as such a wall, for there are
 * the eye and the bend of a hook.
 */
function heldAt(under: RadiusProfile, zone_mm: number, [x, y, z]: Vec3, sign: 1 | -1, half: number, sunk_mm: number): Pick<RibEnds, "held" | "aside" | "up"> {
  const out_mm = Math.sqrt(y * y + z * z);
  const last = under.radii_mm.length - 1;
  let leans = HELD_LEANS;
  /** Leans on no further than to stay clear of what is so far on and stands so high there. */
  const keepsOff = (on_mm: number, high_mm: number): void => {
    // How far on the wire may be at that height, in the nearest place of its circles, as a tangent, and then less the angle those are wide. It goes on a little before it has bent, and is thicker along the armature than across itself.
    const most = Math.max(0, on_mm - HELD_BENDS_MM / 2 - 1.5 * half) / high_mm;
    leans = Math.min(leans, (most - CIRCLES_WIDE) / (1 + most * CIRCLES_WIDE));
  };
  for (let i = 0; i <= last; i++) {
    const on_mm = sign * ((i / last) * zone_mm - x);
    const over_mm = under.radii_mm[i]! - (out_mm - half + sunk_mm);
    if (on_mm > 0 && over_mm > WALL_MM) keepsOff(on_mm, over_mm);
  }
  keepsOff(sign > 0 ? zone_mm - x : x, HELD_MM);
  const held = normalize([sign * leans, y / out_mm, z / out_mm]);
  const aside: Vec3 = [0, -z / out_mm, y / out_mm];
  return { held, aside, up: cross(held, aside) };
}

/**
 * How near the axis a wire may be past the end of the zone that a rib starts
 * at. A hook bends down right behind its shank, so there it is not enough to
 * be as far from the axis as the shank is thick. It is asked with where the
 * wire would be so far from the axis, and moves it out until it is clear.
 */
function clearPast(geometry: ArmatureGeometry, under: RadiusProfile, sign: 1 | -1, half: number): (placeAt: (radius_mm: number) => Vec3) => number {
  const zone_mm = geometry.tyingZone.length_mm;
  const clear = clearOf(geometry, under, 1, sign < 0 ? "rear" : "front");
  return (placeAt) => {
    let radius_mm = geometry.bareRadius_mm + half;
    for (let moves = 0; moves < MOST_CLEARS; moves++) {
      const [x, y, z] = placeAt(radius_mm);
      const at: Vec3 = [sign < 0 ? x : zone_mm - x, y, z];
      const out = at[0] > zone_mm ? pointClear(clear, at, half, 0) : at;
      if (out === at) break;
      // The nearest way out may go aside, and the wire goes straight out from the axis: further, by as much as the two ways differ.
      const deep = sub(out, at);
      const deep_mm = length(deep);
      radius_mm += deep_mm / Math.max(0.25, (deep[1] * y + deep[2] * z) / (deep_mm * radius_mm));
    }
    return radius_mm;
  };
}

/**
 * The surface after a rib (R6). Every sample that is within half a diameter and
 * one sample of a piece of the wire becomes as high as the wire's outside is
 * there, and round. At the end it is wound to it reaches no further than the
 * step does, and at its start as far as the wire goes out.
 */
function raisedOver(under: RadiusProfile, middles: readonly Vec3[], half: number, zone_mm: number, front: number, rear: number): RadiusProfile {
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  const last = radii_mm.length - 1;
  const spacing_mm = zone_mm / last;
  const toFront = middles[middles.length - 1]![0] < middles[0]![0];
  const [least, most] = toFront ? [front, last] : [0, rear];
  const outside = middles.map(([, y, z]) => Math.sqrt(y * y + z * z) + half);
  for (let k = 1; k < middles.length; k++) {
    const [a, b] = [middles[k - 1]![0], middles[k]![0]];
    const reach_mm = half + spacing_mm;
    const crest = Math.max(outside[k - 1]!, outside[k]!);
    const end = Math.min(most, Math.floor((Math.max(a, b) + reach_mm) / spacing_mm));
    for (let i = Math.max(least, Math.ceil((Math.min(a, b) - reach_mm) / spacing_mm)); i <= end; i++) {
      if (!(crest > radii_mm[i]!)) continue;
      radii_mm[i] = crest;
      cornerRadii_mm[i] = crest;
    }
  }
  return { radii_mm, cornerRadii_mm };
}

/** Where a wire is that is wound so far: how many of its sections are on, where its front is and which way it goes there, and which way what is left of it points. That is the same way, but for the end of a rib that is tied off, which is laid under the hook. */
interface Front {
  readonly on: number;
  readonly at: Vec3;
  readonly way: Vec3;
  readonly out: Vec3;
  readonly points: Vec3;
  readonly left_mm: number;
}

/** What of a rib's motion says where its wire is once so much of it is wound. */
type Winds = Pick<RibMotion, "middles_mm" | "ways" | "outs" | "gone" | "leads" | "free_mm" | "turns" | "ends">;

/** How many turns are on once so much of a rib is wound, from 0 to 1. The way out from under the body is laid by then, and counts. The front goes along the wire at one speed, also where that leaves the helix to be tied off. */
export function turnsWound({ gone, turns, ends }: Pick<RibMotion, "gone" | "turns" | "ends">, wind: number): number {
  if (!ends) return LEAD_TURNS + (turns - LEAD_TURNS) * wind;
  const leaves = gone[ends.first]!;
  return wind < ends.begins ? LEAD_TURNS + (leaves - LEAD_TURNS) * (wind / ends.begins) : leaves + (turns - leaves) * ((wind - ends.begins) / (1 - ends.begins));
}

/** The front of the winding once so many turns are on, which is no less than the way out from under the body. */
function frontAt(m: Winds, gone: number): Front {
  const last = m.gone.length - 1;
  let k = Math.min(last - 1, m.leads + Math.floor((gone - LEAD_TURNS) * WIRE_SECTIONS_PER_TURN));
  let share = Math.min(1, Math.max(0, (gone - m.gone[k]!) / (m.gone[k + 1]! - m.gone[k]!)));
  // Past the helix the wire goes on along the armature and hardly round it. So there it goes by its pieces, which are about alike.
  const { first, held } = m.ends ?? { first: last, held: undefined };
  const ended = held ? Math.min(1, Math.max(0, (gone - m.gone[first]!) / (m.turns - m.gone[first]!))) : 0;
  if (ended > 0) {
    const on = first + ended * (last - first);
    k = Math.min(last - 1, Math.floor(on));
    share = on - k;
  }
  const between = (values: Float64Array): Vec3 => combine(at3(values, k), 1 - share, at3(values, k + 1), share);
  const way = normalize(between(m.ways));
  // It stays long for as long as it can, as a wire that runs to a tier's hand does. One that is not tied off is gone all at once at the end.
  const wound = (gone - LEAD_TURNS) / (m.turns - LEAD_TURNS);
  const twice = wound * wound;
  const gets = twice * twice * twice;
  return {
    on: k,
    at: between(m.middles_mm),
    way,
    out: orthonormalize(between(m.outs), way),
    points: held && ended > 0 ? normalize(combine(way, 1 - smooth(ended), held, smooth(ended))) : way,
    left_mm: held ? m.free_mm + (HELD_MM - m.free_mm) * gets : m.free_mm * (1 - gets),
  };
}

/** The middle of the whole wire, or of what of it is from a section on, up to the last one that is wound: a point for each section that is wound, and for the rest straight on from there. A rib that is tied off has HELD_PIECES points more than its finished wire, and its free end bends to the way it points. */
function lineOf(m: Winds, { on, at, way, points, left_mm }: Front, from = 0): Vec3[] {
  const last = m.gone.length - 1 + (m.ends ? HELD_PIECES : 0);
  let [before, before_mm] = [at, 0];
  return Array.from({ length: last + 1 - from }, (_, n) => {
    const k = from + n;
    if (k <= on) return at3(m.middles_mm, k);
    if (!m.ends) return addScaled(at, way, (left_mm * (k - on)) / (last - on));
    // After the short ones its pieces grow toward the tip, for the bend is at the root.
    const past = Math.max(0, (k - on - PARTS) / (last - on - PARTS));
    const next_mm = PARTS_MM * Math.min(PARTS, k - on) + (left_mm - PARTS * PARTS_MM) * past * (0.2 + 0.8 * past);
    const bent = smooth((before_mm + next_mm) / 2 / HELD_BENDS_MM);
    before = addScaled(before, normalize(combine(way, 1 - bent, points, bent)), next_mm - before_mm);
    before_mm = next_mm;
    return before;
  });
}

/**
 * The middle of what is still free of the wire once so much of a rib is wound,
 * from the last section that is wound on, or nothing where all of it is further
 * than `near_mm` along the zone from `x_mm`: for whoever has to keep clear of it
 * there while it goes round (inhand.ts, H8).
 */
export function freeWireAt(m: RibMotion, wind: number, x_mm: number, near_mm: number): readonly Vec3[] {
  const front = frontAt(m, turnsWound(m, wind));
  return Math.abs(front.at[0] - x_mm) > front.left_mm + near_mm ? [] : lineOf(m, front, front.on);
}

/**
 * The way each piece of the wire goes as it was tied in (RibMotion.stood). The
 * rib's pieces are not the free end's own, and where that lies against a
 * hook's bend they would cut the corner and go a hair into the steel. So each
 * goes on from where the last one ended, the way the free end itself goes
 * there, and is laid clear of the armature past the zone. No piece can be
 * clearer than the place it sets off from, and none is asked to be: it would
 * turn straight away from the steel.
 */
function stoodOf(m: Omit<RibMotion, "stood">, tied: WireTieInResult, geometry: ArmatureGeometry, sign: 1 | -1): Float64Array {
  const line = lineOf(m, frontAt(m, LEAD_TURNS));
  const ways = new Float64Array(3 * (line.length - 1));
  const count = tied.free_mm.length / 3;
  let on = 0;
  let before_mm = 0;
  let piece_mm = distance(at3(tied.free_mm, 1), at3(tied.free_mm, 0));
  let gone_mm = 0;
  /** The place so far along the free end. */
  const placeAt = (at_mm: number): Vec3 => {
    while (on + 2 < count && before_mm + piece_mm < at_mm) {
      before_mm += piece_mm;
      on++;
      piece_mm = distance(at3(tied.free_mm, on + 1), at3(tied.free_mm, on));
    }
    const share = (at_mm - before_mm) / piece_mm;
    return combine(at3(tied.free_mm, on), 1 - share, at3(tied.free_mm, on + 1), share);
  };
  // What is under the wire in the zone is the tie-in's to keep out of. Seen the way the free end points, as clear.ts does.
  const nothing: RadiusProfile = { radii_mm: Float64Array.of(0, 0), cornerRadii_mm: Float64Array.of(0, 0) };
  const clear = clearOf(geometry, nothing, 1, sign < 0 ? "rear" : "front");
  const seen = ([x, y, z]: Vec3): Vec3 => (sign < 0 ? [x, y, z] : [geometry.tyingZone.length_mm - x, y, z]);
  let own = seen(placeAt(0));
  let from = own;
  for (let k = 1; k < line.length; k++) {
    const long_mm = m.stoodLong * distance(line[k]!, line[k - 1]!);
    gone_mm += long_mm;
    const next = seen(placeAt(gone_mm));
    const room_mm = Math.min(m.wire_mm + STANDS_OFF_MM, roomPast(clear, from) - A_HAIR_MM);
    const to = laidClear(from, normalize(sub(next, own)), long_mm, room_mm, clear, 0);
    const way = normalize(sub(to, from));
    put3(ways, k - 1, [-sign * way[0], way[1], way[2]]);
    own = next;
    from = to;
  }
  return ways;
}

/** The angle between two ways, in turns. */
const angleBetween = (a: Vec3, b: Vec3): number => turnOf(dot(a, b), length(cross(a, b)));

/** One way turned toward another by an angle, in turns, and no further than to it. */
function turnedToward(from: Vec3, to: Vec3, angle: number): Vec3 {
  if (!(angle < angleBetween(from, to))) return to;
  const [s, c] = sinCos(TWO_PI * angle);
  return combine(from, c, orthonormalize(to, from), s);
}

/** The first of some ways turned to the last by way of the others, by a share of the whole angle, so that it does not whip round where two of them are far apart. */
function turnedAlong(ways: readonly Vec3[], share: number): Vec3 {
  const angles = ways.slice(1).map((way, k) => angleBetween(ways[k]!, way));
  let angle = share * angles.reduce((sum, each) => sum + each, 0);
  let k = 0;
  while (k < angles.length - 1 && !(angle < angles[k]!)) angle -= angles[k++]!;
  return turnedToward(ways[k]!, ways[k + 1]!, angle);
}

/**
 * The middle of the wire so far on its way from where it was tied in to where
 * the winding starts (R7). First it swings to the side the winding sets off
 * to, by way of below if it stood on the other side. Then it is laid round the
 * body's edge, a piece after another, and what is not laid yet stands straight
 * out, so that it does not go through the body.
 */
function takenSoFar(m: RibMotion, line: readonly Vec3[], share: number): Vec3[] {
  const pieces = line.slice(1).map((to, k) => sub(to, line[k]!));
  const straight = at3(m.ways, m.leads);
  const goes = pieces.map((piece, k) => (k < m.leads ? normalize(piece) : straight));
  const turnsBack = Math.max(1, goes.findIndex((way) => dot(way, goes[0]!) <= 0));
  const swings = smooth(share / SWINGS);
  const laid = share <= SWINGS ? turnsBack : turnsBack + ((m.leads - turnsBack) * (share - SWINGS)) / (1 - SWINGS);
  const on = Math.min(m.leads - 1, Math.floor(laid));
  const out = normalize(combine(goes[on]!, 1 - (laid - on), goes[on + 1]!, laid - on));
  // On a thick body more wire comes out on the way. What is laid down has all of its length, so that it lies where it will.
  const longAt = (k: number): number => m.stoodLong + (1 - m.stoodLong) * Math.max(share, k <= turnsBack ? swings : Math.min(1, Math.max(0, laid - k + 1)));
  let at = line[0]!;
  return [
    at,
    ...pieces.map((piece, k): Vec3 => {
      const to = k <= laid ? goes[k]! : out;
      const stood = at3(m.stood, k);
      // How much it has to cross: nothing where it stands on the side it goes to.
      const over = Math.max(0, -stood[2] * to[2]);
      const midway = combine(stood, 0.5, to, 0.5);
      const past = (z: number): Vec3 => normalize([midway[0] - Math.sign(goes[0]![0]) * over * SWINGS_PAST.toward, midway[1] - over * SWINGS_PAST.down, midway[2] + z * over * SWINGS_PAST.aside]);
      const way = swings < 1 ? turnedAlong([stood, past(stood[2]), past(to[2]), to], swings) : to;
      at = addScaled(at, way, longAt(k) * Math.sqrt(dot(piece, piece)));
      return at;
    }),
  ];
}

/**
 * The wire of a rib in one of its poses (R7), as one closed tube: what is wound,
 * and from the front of that on what still stands free. `RIB_DONE` gives the
 * finished rib itself. A rib that had no wire to take stands where its winding
 * starts from the first. A pose has as many sections as the finished rib and the
 * same triangles. One of a rib that is tied off has HELD_PIECES sections more,
 * until its free end is gone: so the finished one carries nothing that is not
 * seen.
 */
export function ribAt({ geometry, motion: m }: Pick<RibResult, "geometry" | "motion">, { take, wind, break: broken = 1 }: RibPose): WireGeometry {
  const wound = take >= 1 && wind >= 1;
  if (wound && (broken >= 1 || !m.ends)) return geometry;
  if (wound && m.ends) return brokenAt(m, m.ends, Math.max(0, broken), geometry.sides);
  const front = frontAt(m, turnsWound(m, take >= 1 ? Math.max(0, wind) : 0));
  const line = lineOf(m, front);
  const made = take < 1 && m.stood.length > 0 ? wireAlong(takenSoFar(m, line, Math.max(0, take)), at3(m.outs, 0), m.wire_mm) : tubeOf(m, front, line, geometry.sides);
  return m.ends ? made : { ...made, u: geometry.u, indices: geometry.indices };
}

/** The tube round a wire whose front is there. What is wound has the finished rib's own sections, and the rest is cut across the way it goes. */
function tubeOf(m: RibMotion, { on, way, out, points }: Front, line: readonly Vec3[], sides: number): WireGeometry {
  let turned = out;
  const sections = line.map((position, k): MiddlePoint => {
    if (k <= on) return { position, direction: at3(m.ways, k), out: at3(m.outs, k), u: 0 };
    if (points === way) return { position, direction: way, out, u: 0 };
    // It bends here. So its sections face halfway between the pieces beside them, and none is turned about the wire.
    const before = k > on + 1 ? normalize(sub(position, line[k - 1]!)) : way;
    const after = line[k + 1];
    const direction = after ? normalize(add(before, normalize(sub(after, position)))) : before;
    turned = orthonormalize(turned, direction);
    return { position, direction, out: turned, u: 0 };
  });
  return tubeAlong(sections, m.wire_mm, sides);
}

/**
 * The wire of a rib that is tied off, once it is wound: held, and then broken
 * off. What stands free goes round in circles, parts from the rib at the thread,
 * goes off the way it points and gets thinner until it is gone. The two pieces
 * are one tube still, for the sections between them have no thickness.
 */
function brokenAt(m: RibMotion, { held, aside, up }: RibEnds, broken: number, sides: number): WireGeometry {
  const last = m.gone.length - 1;
  const round = BREAK_CIRCLES * Math.min(1, broken / BREAKS_AT);
  const [s, c] = sinCos(TWO_PI * (round - Math.floor(round)));
  const wide = CIRCLES_WIDE * smooth(round);
  const points = normalize(addScaled(addScaled(held, aside, wide * s), up, wide * c));
  const front: Front = { ...frontAt(m, m.turns), on: last, points };
  const line = lineOf(m, front);
  const parted = (broken - BREAKS_AT) / (1 - BREAKS_AT);
  if (!(parted > 0)) return tubeOf(m, front, line, sides);

  const piece = line.map((at, k) => (k > last ? addScaled(at, points, BROKEN_MM * smooth(parted)) : at));
  const made = tubeOf(m, front, piece, sides);
  const { positions, sectionCount } = made;
  const thick = 1 - smooth((parted - THINS_AFTER) / (1 - THINS_AFTER));
  /** Draws the ring of vertices with this number in toward a place: that of section `k`, or of the cap at the tube's end. */
  const drawIn = (ring: number, k: number, to: Vec3, share: number): void => {
    for (let i = 3 * sides * ring; i < 3 * sides * (ring + 1); i++) positions[i] = to[i % 3]! + (positions[i]! - piece[k]![i % 3]!) * share;
  };
  // Past the rib's own end one section closes that, and the next one the piece's.
  drawIn(last + 1, last + 1, piece[last]!, 0);
  drawIn(last + 2, last + 2, piece[last + PARTS]!, 0);
  for (let k = last + PARTS; k < sectionCount; k++) drawIn(k, k, piece[k]!, thick);
  // The caps' own vertices come after every section's, the start's first.
  drawIn(sectionCount + 1, sectionCount - 1, piece[sectionCount - 1]!, thick);
  return made;
}

/** Where the wire passes nearest to a place on the body: so many turns on, how far from the axis its middle is there, how much of it stands out, how far from its middle line the place is on the body, less than 0 toward the front, and whether it goes along the armature there rather than round it. Written over from place to place, because there are tens of thousands of them. */
interface Pass {
  gone: number;
  off_mm: number;
  stands: number;
  aside_mm: number;
  goesOn: boolean;
}
const passed = (): Pass => ({ gone: 0, off_mm: 0, stands: 0, aside_mm: 0, goesOn: false });

/** A rib's wire as it lies down on a body: how it goes, where along the zone its winding starts, how far it goes in a turn, and how far on its front is, in turns. */
interface Laying {
  readonly motion: RibMotion;
  readonly first_mm: number;
  readonly pitch_mm: number;
  readonly front: number;
}

/** How far round a place is from where the wire starts, in turns, the way it goes. */
const roundOf = ({ sense }: RibMotion, y: number, z: number): number => turnOf(-y, -sense * z);

/** Which turn of the wire passes nearest to a place, from where it is along the zone and how far round (roundOf). */
function nearestTurn({ motion: { turns, ends }, first_mm, pitch_mm }: Laying, along_mm: number, round: number): number {
  // Along the zone the wire goes evenly, but for its way out from under the body.
  const g = round + Math.round(LEAD_TURNS + (along_mm - first_mm) / pitch_mm - round);
  return g < -BEHIND ? g + 1 : g > turns + (ends ? BEHIND : 0) ? g - 1 : g;
}

/** The same turn of the wire at another place, so far round from the first. */
const sameTurn = (g: number, round: number, other: number): number => g + (other - round) - Math.round(other - round);

/** Finds where a turn of the wire passes a place so far along the zone, and says whether the wire goes by there at all. */
function passAt({ gone, middles_mm, rides_mm, ways, stands, leads, turns, ends }: RibMotion, along_mm: number, g: number, pass: Pass): boolean {
  if (g > turns + (ends ? BEHIND : 0) || g < -BEHIND) return false;
  /** Whether it is past the helix, where the wire leaves that to be tied off. */
  const isPast = ends !== undefined && g > gone[ends.first]!;
  let on = 0;
  let share = 0;
  pass.goesOn = false;
  if (g >= LEAD_TURNS && !isPast) {
    on = Math.min(gone.length - 2, leads + Math.floor((g - LEAD_TURNS) * WIRE_SECTIONS_PER_TURN));
    share = (g - gone[on]!) / (gone[on + 1]! - gone[on]!);
    const along = ways[3 * on]! + (ways[3 * on + 3]! - ways[3 * on]!) * share;
    const passes_mm = middles_mm[3 * on]! + (middles_mm[3 * on + 3]! - middles_mm[3 * on]!) * share;
    pass.aside_mm = (along_mm - passes_mm) * Math.sqrt(Math.max(0, 1 - along * along));
  } else {
    // On its way out from under the body the wire turns, and past the helix it bends off along the armature. So the nearest of its pieces there is looked for, on the body unrolled.
    const [from, to] = isPast ? [ends.first, gone.length - 1] : [0, leads];
    let nearest_mm = Infinity;
    let side = 1;
    for (let k = from; k < to; k++) {
      const round_mm = TWO_PI * rides_mm[k]!;
      const px = along_mm - middles_mm[3 * k]!;
      const pr = (g - gone[k]!) * round_mm;
      const dx = middles_mm[3 * k + 3]! - middles_mm[3 * k]!;
      const dr = (gone[k + 1]! - gone[k]!) * round_mm;
      const at = Math.min(1, Math.max(0, (px * dx + pr * dr) / (dx * dx + dr * dr)));
      const ox = px - at * dx;
      const or = pr - at * dr;
      const off_mm = Math.sqrt(ox * ox + or * or);
      if (!(off_mm < nearest_mm)) continue;
      nearest_mm = off_mm;
      on = k;
      share = at;
      side = px * dr - pr * dx < 0 ? -1 : 1;
      if (isPast) pass.goesOn = dx * dx > dr * dr;
    }
    pass.aside_mm = side * nearest_mm;
  }
  pass.gone = gone[on]! + (gone[on + 1]! - gone[on]!) * share;
  pass.off_mm = rides_mm[on]! + (rides_mm[on + 1]! - rides_mm[on]!) * share;
  pass.stands = stands[on]! + (stands[on + 1]! - stands[on]!) * share;
  return true;
}

/** How far the fibers have lain down where the wire passes so many turns on, 0 to 1. */
const laidAt = (front: number, g: number): number => smooth((front + LIES_AHEAD + LIES_OVER - g) / LIES_OVER);

/** How dark a place is so far from the wire's middle line. */
const shadeOf = (wire_mm: number, { aside_mm, stands }: Pass): number => SHADED * stands * smooth(1 - (Math.abs(aside_mm) - wire_mm) / (SHADED_FROM * wire_mm));

/**
 * The fibers of a body the rib is wound over, once the rib is so far on (R8):
 * all of them, in the order they had, with those near the wire laid down.
 * `bundle` holds them as they were before the rib, and is not written to.
 */
export function caughtUnder({ motion }: Pick<RibResult, "motion">, bundle: FiberBundle, { take, wind }: RibPose): FiberBundle {
  const { middles_mm, leads } = motion;
  // Where the helix ends: at the rib's end, or where its wire leaves it for the turns that tie it off.
  const helix = motion.ends?.first ?? motion.gone.length - 1;
  const [first_mm, end_mm] = [middles_mm[3 * leads]!, middles_mm[3 * helix]!];
  // Before the free end is taken the front is so far back that nothing has lain down yet.
  const waits = -(LIES_AHEAD + LIES_OVER + BEHIND);
  const front = take < 1 ? waits + (LEAD_TURNS - waits) * Math.max(0, take) : turnsWound(motion, Math.max(0, wind));
  const laying = { motion, first_mm, pitch_mm: (end_mm - first_mm) / (motion.gone[helix]! - LEAD_TURNS), front };
  return { barbs: barbsUnder(laying, bundle.barbs), barbules: barbulesUnder(laying, bundle.barbules) };
}

/** The fibers themselves under the wire. */
function barbsUnder(laying: Laying, set: FiberSet): FiberSet {
  const { motion: m, front } = laying;
  const { wire_mm, sunk_mm } = m;
  const positions = Float32Array.from(set.positions);
  const depth = Float32Array.from(set.depth);
  const pass = passed();
  for (let p = set.starts[0]!; p < set.starts[set.fiberCount]!; p++) {
    const x = positions[3 * p]!;
    const y = positions[3 * p + 1]!;
    const z = positions[3 * p + 2]!;
    if (!passAt(m, x, nearestTurn(laying, x, roundOf(m, y, z)), pass) || !(pass.stands > 0)) continue;
    const share = laidAt(front, pass.gone);
    if (!(share > 0)) continue;
    depth[p] = Math.max(depth[p]!, share * shadeOf(wire_mm, pass));
    const least_mm = wire_mm + set.radii_mm[p]!;
    const under2 = least_mm * least_mm - pass.aside_mm * pass.aside_mm;
    if (!(under2 > 0)) continue;
    // Down along the wire's side, and no further than to the body itself: there the wire hides it.
    const off = Math.sqrt(y * y + z * z);
    const lies_mm = pass.off_mm - Math.min(Math.sqrt(under2), wire_mm - sunk_mm);
    const to = off + Math.min(0, lies_mm - off) * share * pass.stands;
    positions[3 * p + 1] = (y * to) / off;
    positions[3 * p + 2] = (z * to) / off;
  }
  return { ...set, positions, depth };
}

/** The barbules of those fibers under the wire. */
function barbulesUnder(laying: Laying, set: FiberSet): FiberSet {
  const { motion: m, front } = laying;
  const { wire_mm } = m;
  const { starts, radii_mm } = set;
  const positions = Float32Array.from(set.positions);
  const depth = Float32Array.from(set.depth);
  const pass = passed();
  const stood = passed();
  for (let f = 0; f < set.fiberCount; f++) {
    const root = starts[f]!;
    // The point before, as it lies in the end: where it is along the zone and round it, how far from the axis, and which turn of the wire passes nearest to it.
    let beforeAlong_mm = 0;
    let beforeRound = 0;
    let beforeOff_mm = 0;
    let beforeNear = 0;
    for (let p = root; p < starts[f + 1]!; p++) {
      const x = positions[3 * p]!;
      const y = positions[3 * p + 1]!;
      const z = positions[3 * p + 2]!;
      const off = Math.sqrt(y * y + z * z);
      const round = roundOf(m, y, z);
      const least_mm = wire_mm + radii_mm[p]!;
      let along_mm = x;
      let off_mm = off;
      let share = 0;
      // The turn of the wire that passes nearest to this point, and before it the one that did to the point before.
      const near = nearestTurn(laying, x, round);
      const same = p > root ? sameTurn(beforeNear, beforeRound, round) : near;
      for (let turn = Math.abs(same - near) > 0.5 ? 0 : 1; turn < 2; turn++) {
        const g = turn === 0 ? same : near;
        if (!passAt(m, along_mm, g, pass) || !(pass.stands > 0)) continue;
        const laid = laidAt(front, pass.gone);
        share = Math.max(share, laid);
        depth[p] = Math.max(depth[p]!, laid * shadeOf(wire_mm, pass));
        const follows = p > root && passAt(m, beforeAlong_mm, sameTurn(g, round, beforeRound), stood);
        if (follows && Math.abs(stood.aside_mm) >= least_mm && !pass.goesOn) {
          // It stands beside the wire, and is laid down on that side of it, along the armature. Beside a wire that goes along that itself there is no such way, and it is caught under it.
          const side = stood.aside_mm < 0 ? -1 : 1;
          for (let tries = 0; tries < 4 && side * pass.aside_mm < least_mm + BESIDE_MM; tries++) {
            along_mm += side * (least_mm + 2 * BESIDE_MM - side * pass.aside_mm) * pass.stands;
            passAt(m, along_mm, g, pass);
          }
        }
        const beside_mm = Math.abs(pass.aside_mm) - least_mm;
        const lies_mm = pass.off_mm + (beside_mm < 0 ? -least_mm : BESIDE_UP * wire_mm + RISES * beside_mm);
        off_mm = Math.min(off_mm, off_mm + (lies_mm - off_mm) * pass.stands);
        if (follows && Math.abs(stood.aside_mm) < least_mm && beside_mm >= 0) {
          // It starts under the wire, and comes out from under it no steeper than the wire lets it.
          let [low, high] = [Math.min(off_mm, pass.off_mm - least_mm), off_mm];
          for (let k = 0; k < 12 && high > low; k++) {
            const mid = (low + high) / 2;
            if (passesClear(stood.aside_mm, beforeOff_mm - stood.off_mm, pass.aside_mm, mid - pass.off_mm, least_mm)) low = mid;
            else high = mid;
          }
          off_mm = low;
        }
      }
      beforeAlong_mm = along_mm;
      beforeRound = round;
      beforeOff_mm = off_mm;
      beforeNear = along_mm === x ? near : nearestTurn(laying, along_mm, round);
      if (!(share > 0) || (along_mm === x && off_mm === off)) continue;
      const to = off + (off_mm - off) * share;
      positions[3 * p] = x + (along_mm - x) * share;
      positions[3 * p + 1] = (y * to) / off;
      positions[3 * p + 2] = (z * to) / off;
    }
  }
  return { ...set, positions, depth };
}

/** Whether a straight piece between two places beside a wire is clear of it: no part of it is nearer to the wire's middle than `least_mm`, but for rounding. */
function passesClear(ax: number, ay: number, bx: number, by: number, least_mm: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const long2 = dx * dx + dy * dy;
  const share = long2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / long2)) : 0;
  const x = ax + share * dx;
  const y = ay + share * dy;
  return x * x + y * y >= least_mm * least_mm * (1 - 1e-9);
}
