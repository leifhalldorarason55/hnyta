/**
 * The whip_finish operation: the last turns of the thread, wound at the front
 * of the fly to tie it off.
 *
 * WHAT IT MAKES
 * One layer of touching turns, wound level round all that lies under them, as
 * a WrapGeometry (types.ts) with WHIP_SECTION vertices to a cross-section, and
 * the surface it leaves. On the Pheasant Tail Nymph four turns stand against
 * the bead. They cover the open groove beside it, the turns that tie the wing
 * case down and the roots of the legs, and the legs leave from their rear edge
 * (wingcase.ts, W8). On the Red Frances five turns are the fly's small head.
 * The turns that tie a wound body or a rib off are made here too, at a place of
 * their own (tieoff.ts).
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - K1. The station is the rear edge of the turns. They lie in front of it, as
 *   a tail's bind does (tail.ts, T1). A body that ends at the same station has
 *   its height on the last sample of the surface at or in front of it, so the
 *   turns end on the sample before that one, and the body is not under them.
 * - K2. Where there is no room in front of the station the turns go as near to
 *   it as there is: right behind a bead, or at the front end of the tying zone
 *   (seating.ts, seatTurns). A body does not move them. Where a bead and a body
 *   leave less room than they need, they lie over the body. On the nymph
 *   station 0.08 is under the bead, and the turns lie from 2.30 to 2.78 mm
 *   along the zone. On the Red Frances they lie from 0.03 to 0.63 mm.
 * - K3. The turns. There are `turns` of them, or DEFAULT_WHIP_TURNS, in one
 *   layer, touching, and n turns are n widths of the thread wide. They go from
 *   the front edge back, and begin and end under the hook, where the thread
 *   hangs. The first half turn and the last go round in place, so both edges of
 *   the band are square to the armature, and the first turn closes the groove
 *   against a bead: a thread that climbs evenly would leave a wedge of it open.
 *   Each turn reaches OVERLAP of a width in under the next.
 * - K4. The band is level all the way round, as the turns that tie a wing case
 *   down are (wingcase.ts, W3). It lies on the highest of what is under it, and
 *   on the legs it holds where there are any: they are as thick as two of a
 *   fiber's radii. On a hexagon it follows the flats. It is not drawn tight
 *   between the legs, for there they would show through it. Over the end of a rib
 *   under the hook, with nothing round that yet, the runner winds it on what is
 *   there on top, and draws it out over the wire (ridge.ts). The first turn lies
 *   FIRST_LOWER of the thread's thickness lower than the last, and those between
 *   go evenly from the one to the other, so that no two that overlap lie at one
 *   height.
 * - K5. The shape of a turn. Pulled tight, a flat thread's two edges lie lower
 *   than its middle: by EDGE_FALLS of its thickness, over SHOULDER of its width
 *   on either side. So the turns can be told apart, and the band's own two edges
 *   are a little rounded. An edge falls no lower than the top of what the band
 *   holds, so nothing shows between two turns. Every turn has a wall at each of
 *   its edges, straight in to the surface below, because until the last one is
 *   on the band is seen from behind. Where the band ends right beside something
 *   that stands up from there, as the rim of a bead does, its edge goes on to
 *   that. A bead's place ends a little behind its rim, and else the lead and the
 *   herl were seen in between. In front it goes on up what stands there, until
 *   that is nearly as high as the thread, or for CLIMBS widths: pulled tight,
 *   the first turn is drawn out on to a bead and leaves no ledge beside it. It
 *   lies no further out from there than a thread's edge does. On the nymph it
 *   ends 0.23 mm in front of the band, and what is seen of the thread is 0.71 mm
 *   long. Over the band it stays as far out as its edge is, so on a bead much
 *   lower than what the turns lie on it ends above the bead, with a wall down to
 *   it. Behind the band it does not go on up, for what the turns hold comes out
 *   there. A face that is drawn out falls less steeply than one to an edge does,
 *   and its normals lean by as much less.
 * - K6. What it leaves. `over` is as high as the last turn over the band's own
 *   width, from the last sample at or in front of its front edge to the first at
 *   or behind its rear edge, and as high as the first turn where that goes on in
 *   front of the band. It is unchanged elsewhere. The thread it is wound with is
 *   the last thread for the steps after it.
 *
 * WHAT IT PRESSES DOWN
 * The flue and the fibers of the bodies under the turns, or beside them, go
 * down as the thread comes over them (pressedByTurns): under the band on to the
 * surface it lies on, and beside it less and less. A barbule whose foot stands
 * behind the front edge does not come out in front of it.
 *
 * WHAT IT DOES NOT DO YET
 * - Beside a bead that is drilled straight through, whose round side falls away
 *   to its hole, nothing stands up right beside the band, and its front wall
 *   stands free. The library's bead is countersunk.
 * - The knot itself, the thread's end drawn in under its own turns, is out of
 *   sight, and is not made. The thread in hand is cut after it (inhand.ts, H11).
 *   The cement is a step of its own (cement.ts).
 * - A band over the middle of a wing case, behind the turns that tie it down,
 *   holds nothing of it: the case and its legs pass outside of the thread. One
 *   that ends just in front of the groove the legs come up in leaves the legs
 *   that lean out over it alone. And of two bands over the roots of the same
 *   legs the first holds them, so where the second is the wider, they come
 *   through it.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - `station` is not a station, or `turns` not a whole number from 1 to
 *   MAX_WRAP_TURNS.
 * - The step names no thread and none was laid before it, or what is named is
 *   not in the library, or is no thread.
 * - There is no room for the turns: they reach past the rear end of the zone,
 *   or do not fit between two beads.
 * - `under` is not a profile the armature could have.
 * - The turns would have more segments than MAX_WRAP_SEGMENTS.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { cornerRadiusAt, profileRadiusAt } from "./armature";
import { isStation, materialOf, pinningWidth } from "./bind";
import type { FiberBundle, FiberSet } from "./fibers";
import { seatTurns, type KeepOut, type SeatedTurns } from "./seating";
import { figure, shown } from "./shown";
import { checkProfile, positive, sampleAtOrAfter, sampleAtOrBefore, WALL_MM } from "./surface";
import { turnOf } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { putTriangle, smooth } from "./vec3";
import { MAX_WRAP_SEGMENTS, MAX_WRAP_TURNS, onceRound, restingOn, ringed, type Shape, type ThreadWrapResult } from "./wrap";

/** The parameters of a whip_finish step, as the schema defines them. */
export type WhipFinishParams = Extract<Step, { op: "whip_finish" }>["params"];

/** Touching turns wound level round the armature, as what lies under them or beside them meets them. */
export interface Band {
  /** Where its two edges are along the tying zone, front first, in millimetres. */
  readonly band_mm: readonly [front: number, rear: number];
  /** How far from the axis the highest of what it lies on is, without the legs it holds. */
  readonly level_mm: number;
  /** How wide each turn is. */
  readonly width_mm: number;
  readonly turns: number;
}

/** What a whip_finish makes. */
export interface WhipFinishResult extends ThreadWrapResult, Band {
  /** The stations of the band's two edges, front first. */
  readonly span: { readonly from: number; readonly to: number };
}

/** Where a turn's edge goes on to, past the band's own: the sample of the surface it ends at, where that is along the zone, and the shape of the thread there, at its edge and at the foot of the wall under it. `steep` is how steeply the turn's face falls to it from the shoulder, as a share of how it falls to an edge that does not go on. */
interface Beyond {
  readonly sample: number;
  readonly x: number;
  readonly edge: Shape;
  readonly foot: Shape;
  readonly steep: number;
}

/** How many turns a whip finish makes whose step gives none (K3). */
export const DEFAULT_WHIP_TURNS = 4;

/** By what share of the thread's thickness the first turn lies lower than the last (K4). */
const FIRST_LOWER = 0.25;

/** How far a turn reaches in under the next one, in widths of the thread (K3). */
const OVERLAP = 0.08;

/** How far a turn's edges fall, as a share of the thread's thickness, and over how much of its width at either side (K5). */
const EDGE_FALLS = 0.5;
const SHOULDER = 0.3;

/** How far the first turn's edge goes on up what stands in front of the band, in widths of the thread, and how much of the thread's thickness still stands out over that where it ends (K5). */
const CLIMBS = 2;
const STANDS_OUT = 0.25;

/**
 * A turn's outer face from its front edge to its rear one: how far across it
 * each corner is, how much of the thread's thickness it lies lower, and which
 * way it faces, as the sine of the angle its normal leans to the rear by. They
 * lean further than the face falls, as those of a rounded thread do.
 */
const ACROSS: readonly (readonly [across: number, lower: number, leans: number])[] = [
  [0, EDGE_FALLS, -0.8],
  [SHOULDER, 0, -0.3],
  [1 - SHOULDER, 0, 0.3],
  [1, EDGE_FALLS, 0.8],
];

/** How many vertices a cross-section of the turns has: its face's, and the foot of the wall at each edge, the front one first and the rear one last (K5). */
export const WHIP_SECTION = ACROSS.length + 2;

/** How far up a fiber rises for each part it stands beside the turns. Whatever is drawn under the fibers has to stay lower than that there. */
export const RISES_BESIDE = 2;

/** How far to either side the turns press a fiber, in millimetres. */
const REACH_MM = 0.4;

/** How much of a turn before the thread comes over a fiber of a body it begins to go down. */
const LEAD = 0.15;

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/**
 * How far back the thread has gone when so many turns are on, in widths from
 * where it began (K3): not at all in the first half turn and the last, and a
 * width with each turn between them.
 */
const goneBack = (wound: number, turns: number): number => clamp(wound - 0.5, 0, turns - 1);

/**
 * Where the thread's two edges are where so many turns are on, in widths from
 * the band's front edge. The whole of the first turn begins at that edge, and
 * the whole of the last one ends at the rear edge. So just before it has gone
 * once round the thread is spread wider, and just after that it is drawn in
 * again, and at the band's end the same the other way about.
 */
const frontEdge = (wound: number, turns: number): number => (wound <= 1 ? 0 : Math.min(goneBack(wound, turns), 2 * (wound - 1)));
const rearEdge = (wound: number, turns: number): number => turns - frontEdge(turns - wound, turns);

/** Where along the zone the rear edge of the thread has got to when so many turns are on, in millimetres: what is held leaves from there. */
export const woundTo = ({ band_mm, width_mm, turns }: Band, wound: number): number => band_mm[0] + (goneBack(wound, turns) + 1) * width_mm;

/** How many turns are on when the thread first comes over a place that lies this way from the axis: it begins under the armature and goes over the top away from the tier. */
export function passesAt(y: number, z: number): number {
  const half = turnOf(y, z) + 0.5;
  return half < 1 ? half : half - 1;
}

/**
 * How many turns are on when the thread first comes over a place that is so far
 * along the zone and lies this way from the axis. On the first time round it
 * covers a width of the band or a little more, and with each time after that a
 * width further back. Infinity where the turns never get.
 */
export function comesOver({ band_mm, width_mm, turns }: Band, x: number, y: number, z: number): number {
  const passes = passesAt(y, z);
  for (let by = 0; by < turns; by++) if (x < band_mm[0] + rearEdge(passes + by, turns) * width_mm) return passes + by;
  return Infinity;
}

/** How far down something is, from 0 to 1, that the thread comes over after `passes` turns, once `wound` are on: it begins `lead` of a turn before, and is down when the thread is there. */
export function comesDown(passes: number, wound: number, lead: number): number {
  if (wound >= passes) return 1;
  const begins = Math.max(0, passes - lead);
  return smooth((wound - begins) / (passes - begins));
}

/**
 * Where the turns' rear edge is, in millimetres along the zone, at a place the
 * thread first comes over after `passes` turns, once `wound` are on. It is that
 * of the last turn to have come by there, and over the last `lead` of a turn
 * before the next one does, it goes on to that one's.
 */
export function rearEdgeAt({ band_mm, width_mm, turns }: Band, passes: number, wound: number, lead: number): number {
  const since = Math.max(0, wound - passes);
  const by = Math.floor(since);
  const edge = (more: number): number => rearEdge(Math.min(turns, passes + more), turns) + OVERLAP;
  return Math.min(band_mm[1], band_mm[0] + width_mm * (edge(by) + (edge(by + 1) - edge(by)) * smooth((since - by - 1 + lead) / lead)));
}

/** The thread a step is wound with, and how many turns of it, or the reason there are none. */
function turnsOf({ turns = DEFAULT_WHIP_TURNS, material }: WhipFinishParams, materials: MaterialLibrary, thread: string | undefined): { readonly id: string; readonly width_mm: number; readonly thickness_mm: number; readonly turns: number } {
  if (!(typeof turns === "number" && Number.isInteger(turns) && turns >= 1 && turns <= MAX_WRAP_TURNS)) throw new Error(`turns is a whole number from 1 to ${MAX_WRAP_TURNS}, got ${shown(turns)}`);
  const id = material ?? thread;
  const width_mm = pinningWidth(id, materials, "a whip finish is wound");
  const wound = materialOf(id!, materials);
  const thickness_mm = wound?.kind === "thread" ? wound.thickness_mm : 0;
  positive(thickness_mm, `${shown(id)}'s thickness_mm`);
  return { id: id!, width_mm, thickness_mm, turns };
}

/**
 * Where a step's turns go (K1, K2), for the runner to say what is under them.
 * `thread` is the last one laid before the step, or undefined if none was,
 * `samples` how many samples the surface has, and `keepOuts` the parts of the
 * zone that beads keep.
 */
export function whipPlace(params: WhipFinishParams, geometry: ArmatureGeometry, materials: MaterialLibrary, thread: string | undefined, samples: number, keepOuts: readonly KeepOut[] = []): SeatedTurns {
  const { station } = params;
  if (!isStation(station)) throw new Error(`station is from 0 to 1, got ${shown(station)}`);
  const { width_mm, turns } = turnsOf(params, materials, thread);
  const last = samples - 1;
  const place = seatTurns(station, (sampleAtOrBefore(station, last) - 1) / last, (turns * width_mm) / geometry.tyingZone.length_mm, keepOuts);
  if (place === undefined) throw new Error(`${turns} turns of this thread are ${figure(turns * width_mm)} mm wide, and there is no room for them at station ${figure(station)}`);
  return place;
}

/**
 * Winds the turns of a whip finish.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, the id of the last thread laid before the step, where the
 * turns go (whipPlace; without it, where they go with no bead in the way) and
 * how thick the legs are that they hold, 0 for none. `under` is the surface
 * before the step. The seed is accepted because every operation takes one, and
 * nothing here is left to chance. With `finer` a turn is cut into about so many
 * times as many pieces, for turns that are then drawn tight over something no
 * wider than one of them (tieoff.ts, O7).
 */
export function whipFinish(
  params: WhipFinishParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  { from, to }: Pick<SeatedTurns, "from" | "to"> = whipPlace(params, geometry, materials, thread, under.radii_mm.length),
  legs_mm = 0,
  finer = 1,
): WhipFinishResult {
  void seed;
  checkProfile(under, geometry);
  const { id, width_mm, thickness_mm, turns } = turnsOf(params, materials, thread);
  const zone_mm = geometry.tyingZone.length_mm;
  const last = under.radii_mm.length - 1;
  const [front_mm, rear_mm] = [from * zone_mm, to * zone_mm];
  const rest = restingOn(under, from, to);
  const lies = { sharp: rest.sharp, round: rest.round + legs_mm };
  const places = onceRound(lies, thickness_mm / (finer * finer));
  const segmentCount = turns * places.length;
  if (segmentCount > MAX_WRAP_SEGMENTS) throw new Error(`${turns} turns of this thread would have ${segmentCount} segments, more than the ${MAX_WRAP_SEGMENTS} one step may have; use fewer turns, or a thicker thread`);

  const topAt = (wound: number): number => lies.round + thickness_mm * (1 - FIRST_LOWER * (1 - wound / turns));
  const fall_mm = EDGE_FALLS * thickness_mm;
  const xOf = (sample: number): number => (sample / last) * zone_mm;
  /** Where an edge of the band goes on to when something stands up right beside it, at the sample next to it: that sample, or as far as it climbs from there. Nothing where the surface only goes on (K5). */
  const beyond = (edge_mm: number, next: number, climbs: boolean): Beyond | undefined => {
    const radii_mm = under.radii_mm;
    if (!(radii_mm[next]! - profileRadiusAt(under, edge_mm / zone_mm) > WALL_MM)) return undefined;
    const least_mm = lies.sharp + topAt(0) - fall_mm;
    let sample = next;
    while (climbs && radii_mm[sample - 1]! > radii_mm[sample]! && radii_mm[sample - 1]! <= least_mm - STANDS_OUT * thickness_mm && edge_mm - xOf(sample - 1) <= CLIMBS * width_mm) sample--;
    const [x, stands_mm, corner_mm] = [xOf(sample), radii_mm[sample]!, under.cornerRadii_mm[sample]!];
    const stands = { sharp: stands_mm - corner_mm, round: corner_mm };
    // On its way there from the turn's shoulder the thread is no lower over the band than the turn's own edge would be, so that it covers what the band holds. That is where the turn is widest and its shoulder furthest in. Nor does it end further out than that edge.
    const [away_mm, shoulder_mm] = [Math.abs(edge_mm - x), SHOULDER * Math.min(turns, rearEdge(1, turns) + OVERLAP) * width_mm];
    const holds_mm = lies.sharp + topAt(0) - (fall_mm * (away_mm + shoulder_mm)) / shoulder_mm;
    const out_mm = Math.min(least_mm, Math.max(stands_mm + fall_mm, holds_mm));
    const edge = out_mm === stands_mm + fall_mm ? { ...stands, round: corner_mm + fall_mm } : { sharp: lies.sharp, round: out_mm - lies.sharp };
    // The wall under it goes down to what stands there, or that much inside it.
    const foot = stands_mm < out_mm - fall_mm ? stands : { sharp: edge.sharp, round: edge.round - fall_mm };
    // Drawn out so, the face is nearly level, and the light must not find it leaning as an edge does. It falls from the first turn's shoulder in front, and from the last one's behind.
    const steep = Math.min(1, ((lies.sharp + topAt(climbs ? 0 : turns) - out_mm) * shoulder_mm) / (fall_mm * (away_mm + shoulder_mm)));
    return { sample, x, edge, foot, steep };
  };
  const inFront = beyond(front_mm, sampleAtOrAfter(from, last) - 1, true);
  const behind = beyond(rear_mm, sampleAtOrBefore(to, last) + 1, false);

  const sectionCount = segmentCount + 1;
  const positions = new Float32Array(3 * WHIP_SECTION * sectionCount);
  const normals = new Float32Array(3 * WHIP_SECTION * sectionCount);
  const u = new Float32Array(WHIP_SECTION * sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    const { turn, at, normal } = places[k % places.length]!;
    const wound = Math.floor(k / places.length) + turn;
    const front = front_mm + frontEdge(wound, turns) * width_mm;
    const rear = Math.min(rear_mm, front_mm + (rearEdge(wound, turns) + OVERLAP) * width_mm);
    /** Writes a vertex: so far along the zone, on a surface of this shape, facing out and leaning so far to the rear. */
    const put = (v: number, x: number, sharp: number, round: number, leans: number): void => {
      const out = Math.sqrt(1 - leans * leans);
      const i = 3 * (WHIP_SECTION * k + v);
      positions[i] = x;
      positions[i + 1] = sharp * at[0] + round * normal[0];
      positions[i + 2] = sharp * at[1] + round * normal[1];
      normals[i] = leans;
      normals[i + 1] = out * normal[0];
      normals[i + 2] = out * normal[1];
    };
    const top_mm = topAt(wound);
    const onFront = front === front_mm ? inFront : undefined;
    const onRear = rear === rear_mm ? behind : undefined;
    for (let v = 0; v < ACROSS.length; v++) {
      const [across, lower, leans] = ACROSS[v]!;
      put(v + 1, front + (rear - front) * across, lies.sharp, top_mm - lower * thickness_mm, leans * ((leans < 0 ? onFront : onRear)?.steep ?? 1));
    }
    /** The wall at an edge, straight in to the surface before the step. An edge that goes on past the band is written again, where it ends. */
    const wall = (foot: number, edge: number, x: number, faces: 1 | -1, on: Beyond | undefined): void => {
      const corner_mm = cornerRadiusAt(under, x / zone_mm);
      put(foot, on?.x ?? x, on?.foot.sharp ?? profileRadiusAt(under, x / zone_mm) - corner_mm, on?.foot.round ?? corner_mm, faces);
      if (on) put(edge, on.x, on.edge.sharp, on.edge.round, faces * -ACROSS[0]![2] * on.steep);
    };
    wall(0, 1, front, -1, onFront);
    wall(WHIP_SECTION - 1, WHIP_SECTION - 2, rear, 1, onRear);
    u.fill(wound / turns, WHIP_SECTION * k, WHIP_SECTION * (k + 1));
  }
  const indices = new Uint32Array(6 * (WHIP_SECTION - 1) * segmentCount);
  for (let k = 0, i = 0; k < segmentCount; k++) {
    // From the front foot to the rear one, counter-clockwise seen from outside, as a ribbon of thread is (wrap.ts).
    for (let v = 0; v + 1 < WHIP_SECTION; v++, i += 2) {
      const a = WHIP_SECTION * k + v;
      const b = a + WHIP_SECTION;
      putTriangle(indices, i, a, b, a + 1);
      putTriangle(indices, i + 1, a + 1, b, b + 1);
    }
  }
  let over = ringed(under, sampleAtOrBefore(from, last), sampleAtOrAfter(to, last), { sharp: lies.sharp, round: lies.round + thickness_mm });
  if (inFront) {
    // From where the first turn ends in front of the band, up to where it is level.
    const { sample, x, edge } = inFront;
    const level_mm = front_mm + SHOULDER * width_mm;
    for (let i = sample; xOf(i) < front_mm; i++) {
      const share = (xOf(i) - x) / (level_mm - x);
      over = ringed(over, i, i, { sharp: edge.sharp + (lies.sharp - edge.sharp) * share, round: edge.round + (topAt(1) - edge.round) * share });
    }
  }
  return {
    geometry: { vertexCount: WHIP_SECTION * sectionCount, positions, normals, u, indices, sectionCount, segmentCount },
    material: id,
    totalTurns: turns,
    over,
    span: { from, to },
    band_mm: [front_mm, rear_mm],
    level_mm: rest.sharp + rest.round,
    width_mm,
    turns,
  };
}

/**
 * The fibers of an earlier body, pressed down by the turns that go over them or
 * beside them, once `wound` are on. It is the bundle it was given with other
 * positions, or the very same one where the turns press nothing. Which bodies'
 * fibers it is for is the runner's to know (stack.ts). A set of which nothing
 * moved is the one it was given too.
 *
 * A barbule goes down as one, when the thread comes over the first of it, and a
 * long fiber that is wound point by point. What comes in under the turns from
 * over the surface they lie on does so at their edge: a point that would lie
 * further in is out of sight, and is brought to the edge, so that no straight
 * piece of a barbule cuts across the thread. One that is caught at the front
 * edge lies its own thickness behind it, and so behind the thread's wall.
 */
export function pressedByTurns(by: Band, bundle: FiberBundle, wound: number): FiberBundle {
  const { level_mm } = by;
  const [front, rearmost] = by.band_mm;
  const press = (set: FiberSet, flue: boolean): FiberSet => {
    const { starts, positions: before, radii_mm } = set;
    let positions = before;
    // With all of the turns on, the thread has come over everything, and its rear edge is the band's all the way round.
    const allOn = !(wound < by.turns);
    const lastRear = rearEdgeAt(by, 0, wound, LEAD);
    const offAt = (p: number): number => Math.sqrt(before[3 * p + 1]! * before[3 * p + 1]! + before[3 * p + 2]! * before[3 * p + 2]!);
    /** Whether a point is caught at the front edge if it is in front of that: the tip of a barbule that stands behind the edge is. */
    const isCaught = (first: number): boolean => flue && before[3 * first]! >= front;
    /** Whether any of the points from `first` up to `end` is near the turns. Most fibers are nowhere near. */
    const isNear = (first: number, end: number): boolean => {
      for (let p = first; p < end; p++) if (before[3 * p]! < rearmost + REACH_MM && (isCaught(first) || before[3 * p]! > front - REACH_MM)) return true;
      return false;
    };
    /** Presses the points from `first` up to `end`, all of them together. */
    const lower = (first: number, end: number): void => {
      const caught = isCaught(first);
      const alongAt = (p: number): number => (caught ? Math.max(front + radii_mm[p]!, before[3 * p]!) : before[3 * p]!);
      let passes = allOn ? 0 : 1;
      for (let p = first; p < end && passes > 0; p++) {
        const x = alongAt(p);
        if (x > front - REACH_MM && x < rearmost + REACH_MM) passes = Math.min(passes, passesAt(before[3 * p + 1]!, before[3 * p + 2]!));
      }
      const share = comesDown(passes, wound, LEAD);
      if (!(share > 0)) return;
      const rear = allOn ? lastRear : rearEdgeAt(by, passes, wound, LEAD);
      const besideOf = (x: number): number => Math.max(0, front - x, x - rear);
      for (let p = first; p < end; p++) {
        let x = alongAt(p);
        const beside_mm = besideOf(x);
        if (!(beside_mm < REACH_MM)) continue;
        const off = offAt(p);
        const to = Math.min(off, level_mm + RISES_BESIDE * beside_mm - radii_mm[p]!);
        if (flue && beside_mm === 0) {
          for (let next = p - 1; next <= p + 1; next += 2) if (next >= first && next < end && besideOf(alongAt(next)) > 0 && offAt(next) > level_mm) x = alongAt(next) < front ? front : rear;
        }
        if (x === before[3 * p] && to === off) continue;
        if (positions === before) positions = before.slice();
        const closer = 1 + (to / off - 1) * share;
        positions[3 * p] = before[3 * p]! + (x - before[3 * p]!) * share;
        positions[3 * p + 1] = before[3 * p + 1]! * closer;
        positions[3 * p + 2] = before[3 * p + 2]! * closer;
      }
    };
    for (let f = 0; f < set.fiberCount; f++) {
      const first = starts[f]!;
      const end = starts[f + 1]!;
      if (flue && isNear(first, end)) lower(first, end);
      for (let p = first; p < end && !flue; p++) if (isNear(p, p + 1)) lower(p, p + 1);
    }
    return positions === before ? set : { ...set, positions };
  };
  const pressed = { barbs: press(bundle.barbs, false), barbules: press(bundle.barbules, true) };
  return pressed.barbs === bundle.barbs && pressed.barbules === bundle.barbules ? bundle : pressed;
}
