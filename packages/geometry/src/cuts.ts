/**
 * Where what is cut off is cut, and how the scissors lie there: for the loose
 * end a thread starts with (threadend.ts), the butts of a tail (butts.ts), the
 * free end of a body (strand.ts), the leftover ends of a wing case
 * (wingbutts.ts) and the thread in hand itself (inhand.ts). Each of them gives
 * its `Cut` with what else it makes, so whoever draws the scissors works nothing
 * out. A pattern says nothing of any of it: it follows from the end that is there
 * and from what is around it. Wire of lead or copper is broken and never cut, so
 * it has none.
 *
 * HOW A CUT IS READ (working assumptions, and the owner's to change. All the
 * lengths and angles are chosen for the eye, not measured at a vise.)
 * - C1. Ends that are held up. The scissors come from the front, over the bead
 *   or whatever else is there, as near to RISES degrees over level as the lower
 *   blade stays clear. They are turned toward the tier, or cut a little further
 *   out, only where nothing nearer to that is clear: a degree of rise costs 1, a
 *   degree aside ASIDE_COSTS, and a millimetre FURTHER_COSTS. The lower blade
 *   stays, and the upper one comes down.
 * - C2. A loose end of thread. The scissors come from the end of the armature it
 *   leans away from, the front for one that points back and up, and lie as square
 *   to it as they are clear. Their tips are just past it.
 * - C3. The thread that hangs. From the front and from below, at least 26 degrees
 *   under level, as one holds the scissors for it, and steeper only where they are
 *   not clear so. It is cut UNDER_TURNS_MM under the turns. The tips end just past
 *   it, and not in among the legs.
 * - C4. A rope. It is pulled down and back, toward the tier (strand.ts, L10), and
 *   cut from below, 53 degrees under level, from behind the thread that hangs in
 *   front of it. So the front blade stays, and the tier sees the thread beside the
 *   blades all the time. Any steeper, the handles went into the bobbin. Beside a
 *   thick body it is cut further out, by up to two millimetres.
 * - C5. One blade never moves, the one that is nearest to what may not be cut or
 *   touched: the turns the end comes out of, or the thread. The other opens twice
 *   as far, OPENS_DEG in all. The blades are rolled by ROLLED degrees about their
 *   own length, or one saw them edge on from the tier's side and did not see them
 *   open. Of the two ways to roll them it is the one that is more open to the tier,
 *   with the face that he sees up to the light, and the other one only where the
 *   blade that moves would go into something, and never one that is more edge on
 *   than EDGE_ON.
 * - C6. Clear is CLEAR_MM from the surface the step leaves, and in front of the
 *   tying zone from the armature's own wire: for the blade that stays, as thick and
 *   as wide as it is drawn, from its tip up to LOOKS_MM behind that, and for the tip
 *   of the other all the way from open to shut. That surface has the bead in it.
 *   The tips reach no more than TIPS_MM past the middle of what is cut: further,
 *   and with the scissors turned up, they went into the hook or the body behind it.
 *   Where nothing that is looked through is clear, as beside a body that is much
 *   thicker than the turns next to it, it is the one that has the most room.
 *   Nothing here refuses a step.
 * - C7. What is cut off of ends that are held up goes with the hand that holds
 *   them, up and a little toward the tier (`goesUp`), and a loose end goes the same
 *   way in the app. It does not fall. The thread in hand and a rope do.
 */
import { cornerRadiusAt, profileRadiusAt } from "./armature";
import { clearOf, roomPast, type Clear } from "./clear";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { addScaled, combine, cross, dot, normalize, scale, sub, type Vec3 } from "./vec3";

/** One cut, and how the scissors lie for it. The ways are of unit length. */
export interface Cut {
  /** The middle of what is cut, where it is cut. */
  readonly at: Vec3;
  /** The way the end goes from there, away from what it is cut off. */
  readonly end: Vec3;
  /** The way the scissors lie, from their tips to the hand. */
  readonly lies: Vec3;
  /** The way they open, square to that: from the blade that stays where it is to the one that moves (C5). */
  readonly opens: Vec3;
  /** How far their tips reach past `at`. */
  readonly past_mm: number;
}

/** How large the tools are drawn, as a share of their true size: at that size as much of them is in the picture as shows what they are, and they hide little of the fly. */
export const TOOL_SIZE = 0.5;

/** Half a pair of scissors from its tip to the pin it turns on, in true millimetres: how far behind the tip, how far out the back of the blade is there, how thick it is, and where its cutting edge is, a little past the middle. */
export const BLADE: readonly (readonly [behind_mm: number, back_mm: number, thick_mm: number, edge_mm: number])[] = [
  [0, 0.12, 0.1, -0.06],
  [0.6, 0.34, 0.25, -0.08],
  [3, 0.8, 0.45, -0.1],
  [8, 1.4, 0.7, -0.12],
  [15, 2.2, 1, -0.15],
  [22, 2.8, 1.3, -0.3],
  [27, 3.2, 1.5, -2.6],
];

/** The corners of a blade's section besides its edge, as shares of how far out its back is and of how thick it is: the back, where it goes over into the outer side, and the ridge of that. */
export const BLADE_CORNERS: readonly (readonly [out: number, thick: number])[] = [[1, 0], [1, 0.45], [0.55, 1]];

/** C1: how far over level the scissors lie best, what else is looked through, in degrees and millimetres, and what each costs. */
const RISES = { best: 12, least: 4, most: 40, step: 4 } as const;
const ASIDES = { most: 50, step: 10 } as const;
const FURTHER = { most: 15, step_mm: 0.1 } as const;
const ASIDE_COSTS = 0.5;
const FURTHER_COSTS = 60;

/** C6: how clear they are, how far behind their tips it is looked, and in which steps, in millimetres. */
const CLEAR_MM = 0.04;
const LOOKS_MM = 9.25;
const LOOKS_EACH_MM = 0.25;

/** C6: how far past what they cut the tips reach, and C2: how far past a loose end of thread, and C3: how far under the turns the thread is cut, and how far they reach past that, in millimetres. */
const TIPS_MM = 0.3;
const PAST_THREAD_MM = 0.15;
const UNDER_TURNS_MM = 0.35;

/** C2 and C3: which ways the scissors may lie to thread, in degrees over level. For thread that hangs the first is the best. */
const LOOSE_RISES: readonly number[] = Array.from({ length: 19 }, (_, k) => 4 * k);
const HANGING_RISES: readonly number[] = Array.from({ length: 25 }, (_, k) => -26 - 2 * k);

/** C4: how the scissors lie to a rope, and how much further out than asked it may be cut, in how many steps. */
const ROPE_FURTHER = { most: 20, step_mm: 0.1 } as const;
const ROPE_LIES: Vec3 = normalize([0.6, -0.8, 0]);

const HALF_ROOT_3 = Math.sqrt(3) / 2;

/** C5: how far the blades are rolled, and how far open they are before they shut, in degrees: a millimetre and a tenth to either side of what is cut, as they are drawn. */
const ROLLED = 45;
export const OPENS_DEG = 9.3;
/** How much of the way they open may go straight to or from the tier, as a share. */
const EDGE_ON = 0.8;
/** How much the light on the face that is seen counts against how open the blades are to the tier. */
const LIGHT_COUNTS = 0.3;

/** C7: how far up what is cut off ends, and how far toward the tier, in millimetres. */
const UP_MM = 3.4;
const TOWARD_MM = 1.2;

/** How far what is cut off of ends that are held up has gone with the hand: up, and toward the tier (C7). It is off at once by more than a bunch is deep as the camera sees it from a little above: near ends seem to reach up over the stumps of the far ones. */
export const goesUp = (trim: number): readonly [up_mm: number, toward_mm: number] => [UP_MM * trim * Math.sqrt(Math.sqrt(trim)), TOWARD_MM * trim * trim];

/** How far along the way the ends go they are cut, from a place where they come out of what holds them. */
export const cutFrom = ({ at, end }: Cut, root: Vec3): number => dot(sub(at, root), end);

/** What the blade that stays has to be clear of: the surface the step leaves, and the armature's own wire past the end of the zone that the scissors come from. */
interface Around {
  readonly over: RadiusProfile;
  readonly zone_mm: number;
  readonly past: Clear;
  /** Whether `past` is seen from the rear end, as clear.ts sees what is in front of the zone. */
  readonly turned: boolean;
  /** The number of the last section of a blade that was not clear, where the next look starts. */
  failed: number;
}

const aroundOf = (geometry: ArmatureGeometry, over: RadiusProfile, comes: "front" | "rear"): Around => ({ over, zone_mm: geometry.tyingZone.length_mm, past: clearOf(geometry, over, 0, comes), turned: comes === "front", failed: 0 });

/** The ways the scissors can open that lie so on an end that goes so, when the blade on the side that `stays` points to does not move, the better one first (C5). */
function opensOf(lies: Vec3, end: Vec3, stays: Vec3): readonly Vec3[] {
  const square = normalize(cross(lies, end));
  const [s, c] = sinCos(ROLLED * DEG_TO_RAD);
  return [1, -1]
    .map((hand) => {
      const way = combine(square, c, cross(lies, square), hand * s);
      const face = cross(lies, way);
      return { way: dot(way, stays) > 0 ? scale(way, -1) : way, dark: Math.abs(way[2]) - LIGHT_COUNTS * face[1] * (face[2] < 0 ? 1 : -1) };
    })
    .sort((a, b) => a.dark - b.dark)
    .filter(({ way }, n) => n === 0 || Math.abs(way[2]) < EDGE_ON)
    .map(({ way }) => way);
}

/** How far a place across the armature is from the outside of a surface at a station, less than nothing inside it: of a circle, or of a hexagon with a flat on top and rounded corners (types.ts, RadiusProfile). */
function roomOver(over: RadiusProfile, station: number, y: number, z: number): number {
  const [radius_mm, corner_mm] = [profileRadiusAt(over, station), cornerRadiusAt(over, station)];
  const side_mm = radius_mm - corner_mm;
  if (!(side_mm > 0)) return Math.sqrt(y * y + z * z) - radius_mm;
  // All twelve half sides are alike, so it is looked at beside the one on top.
  let [up, out] = [Math.abs(y), Math.abs(z)];
  const past = HALF_ROOT_3 * out - up / 2;
  if (past > 0) [up, out] = [up + past, Math.abs(out - 2 * HALF_ROOT_3 * past)];
  const [over_mm, beside_mm] = [up - HALF_ROOT_3 * side_mm, Math.max(0, out - side_mm / 2)];
  return (over_mm > 0 ? Math.sqrt(over_mm * over_mm + beside_mm * beside_mm) : over_mm) - corner_mm;
}

/** How far a place is out of what is there (C6). */
function roomAt({ over, zone_mm, past, turned }: Around, x: number, y: number, z: number): number {
  if (x >= 0 && x <= zone_mm) return roomOver(over, x / zone_mm, y, z);
  // Past the end they do not come from there is nothing that the scissors reach.
  return turned === x < 0 ? roomPast(past, [turned ? zone_mm - x : x, y, z]) : Infinity;
}

/** The blade's sections that are looked at, from its tip on: how far behind it each is, how far out its back is there and how thick it is, as it is drawn. */
const SECTIONS: readonly (readonly [behind_mm: number, back_mm: number, thick_mm: number])[] = Array.from({ length: LOOKS_MM / LOOKS_EACH_MM + 1 }, (_, k) => {
  const behind_mm = k * LOOKS_EACH_MM;
  const row = BLADE.findIndex(([far_mm], n) => n + 1 < BLADE.length && far_mm * TOOL_SIZE <= behind_mm && BLADE[n + 1]![0] * TOOL_SIZE > behind_mm);
  const [a, b] = [BLADE[row]!, BLADE[row + 1]!];
  const share = (behind_mm / TOOL_SIZE - a[0]) / (b[0] - a[0]);
  return [behind_mm, TOOL_SIZE * (a[1] + (b[1] - a[1]) * share), TOOL_SIZE * (a[2] + (b[2] - a[2]) * share)];
});

/** How far the blade that moves is open where it is looked at on its way, as the sine and the cosine of that angle, and how many of its sections are: it turns about its pin, so it is its tip that comes near to anything. */
const ON_THE_WAY = [1, 0.75, 0.5, 0.35, 0.2, 0.1, 0].map((share) => sinCos(share * OPENS_DEG * DEG_TO_RAD));
const TIP_SECTIONS = 7;
const PIN_MM = BLADE[BLADE.length - 1]![0] * TOOL_SIZE;

/** How much room a section of a blade has: its middle, and the corners out from there on `out` and on `thick`. What is less than `least` is as good as none, and is looked at no further. */
function roomOfSection(around: Around, n: number, x: number, y: number, z: number, out: Vec3, hand: 1 | -1, thick: Vec3, least: number): number {
  let room_mm = roomAt(around, x, y, z);
  for (const [far, deep] of BLADE_CORNERS) {
    if (!(room_mm >= least)) return -Infinity;
    const [out_mm, deep_mm] = [hand * far * SECTIONS[n]![1], hand * deep * SECTIONS[n]![2]];
    room_mm = Math.min(room_mm, roomAt(around, x + out[0] * out_mm + thick[0] * deep_mm, y + out[1] * out_mm + thick[1] * deep_mm, z + out[2] * out_mm + thick[2] * deep_mm));
  }
  return room_mm >= least ? room_mm : -Infinity;
}

/** How much room the scissors have from all that is there, the blade that stays and the one that comes to it, as far as they are looked at (C6), or less than any number where it is less than `least`. */
function roomOf(around: Around, { at, lies, opens, past_mm }: Cut, least: number): number {
  const thick = cross(lies, opens);
  let room_mm = Infinity;
  // Where it was not clear a moment ago it is most likely not clear now either.
  for (let k = -1; k < SECTIONS.length; k++) {
    const n = k < 0 ? around.failed : k;
    const on_mm = SECTIONS[n]![0] - past_mm;
    room_mm = Math.min(room_mm, roomOfSection(around, n, at[0] + lies[0] * on_mm, at[1] + lies[1] * on_mm, at[2] + lies[2] * on_mm, opens, -1, thick, least));
    if (room_mm >= least) continue;
    around.failed = n;
    return -Infinity;
  }
  for (const [s, c] of ON_THE_WAY) {
    const out = combine(opens, c, lies, s);
    for (let n = 0; n < TIP_SECTIONS; n++) {
      const ahead_mm = PIN_MM - SECTIONS[n]![0];
      const [back_mm, out_mm] = [PIN_MM - past_mm - c * ahead_mm, s * ahead_mm];
      room_mm = Math.min(room_mm, roomOfSection(around, n, at[0] + lies[0] * back_mm + opens[0] * out_mm, at[1] + lies[1] * back_mm + opens[1] * out_mm, at[2] + lies[2] * back_mm + opens[2] * out_mm, out, 1, thick, least));
      if (!(room_mm >= least)) return -Infinity;
    }
  }
  return room_mm;
}

/** The first of some cuts that is clear, and where none is, the one that has the most room (C6). `cutsOf` gives them, the best one first. */
function firstClear(around: Around, cutsOf: () => Iterable<Cut>): Cut {
  for (const cut of cutsOf()) if (roomOf(around, cut, CLEAR_MM) >= CLEAR_MM) return cut;
  let [best, most_mm]: [Cut | undefined, number] = [undefined, -Infinity];
  for (const cut of cutsOf()) {
    const room_mm = roomOf(around, cut, most_mm);
    if (best === undefined || room_mm > most_mm) [best, most_mm] = [cut, room_mm];
  }
  return best!;
}

/** Straight down, and to the front. */
const DOWN: Vec3 = [0, -1, 0];
const FRONT: Vec3 = [-1, 0, 0];

/** The way the scissors lie that come from the front, so many degrees over level and turned so many toward the tier. */
function fromFront(rise: number, aside: number): Vec3 {
  const [up, level] = sinCos(rise * DEG_TO_RAD);
  const [toward, on] = sinCos(aside * DEG_TO_RAD);
  return [-level * on, up, -level * toward];
}

/** The ways to lie that are looked through for ends that are held up, and what each costs (C1): the ones less turned aside first, of those the ones nearer to the best rise, and of two alike the lower one. */
const WAYS: readonly { readonly lies: Vec3; readonly cost: number }[] = Array.from({ length: ASIDES.most / ASIDES.step + 1 }, (_, k) => k * ASIDES.step).flatMap((aside) =>
  Array.from({ length: (RISES.most - RISES.least) / RISES.step + 1 }, (_, k) => RISES.least + k * RISES.step)
    .sort((a, b) => Math.abs(a - RISES.best) - Math.abs(b - RISES.best) || a - b)
    .map((rise) => ({ lies: fromFront(rise, aside), cost: ASIDE_COSTS * aside + Math.abs(rise - RISES.best) })),
);

/** Each of them at each place further out, the cheapest first, so that the first one that is clear is the best. Of two that cost the same it is the one nearer in, and then the earlier of the ways. */
const HELD_UP: readonly { readonly further_mm: number; readonly way: number; readonly cost: number }[] = Array.from({ length: FURTHER.most + 1 }, (_, k) => k * FURTHER.step_mm)
  .flatMap((further_mm) => WAYS.map(({ cost }, way) => ({ further_mm, way, cost: FURTHER_COSTS * further_mm + cost })))
  .sort((a, b) => a.cost - b.cost);

/**
 * The cut through ends that are held up (C1). They come out of what holds them at
 * `root` and go on `end` from there, `from_mm` is how far from there they are cut
 * at the least, and `over` is the surface their step leaves. How far they are cut
 * in the end is `cutFrom`'s to say.
 */
export function cutHeldUp(root: Vec3, end: Vec3, from_mm: number, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  const opens: (readonly Vec3[])[] = [];
  return firstClear(aroundOf(geometry, over, "front"), function* () {
    for (const { further_mm, way } of HELD_UP) {
      const { lies } = WAYS[way]!;
      const at = addScaled(root, end, from_mm + further_mm);
      for (const one of (opens[way] ??= opensOf(lies, end, DOWN))) yield { at, end, lies, opens: one, past_mm: TIPS_MM };
    }
  });
}

/** The first clear one of some ways to lie, in degrees over level. The scissors come from the end of the armature that `hand` says. */
function clearRise(rises: readonly number[], hand: 1 | -1, cut: Omit<Cut, "lies" | "opens">, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  return firstClear(aroundOf(geometry, over, hand > 0 ? "front" : "rear"), function* () {
    for (const rise of rises) {
      const [x, y, z] = fromFront(rise, 0);
      const lies: Vec3 = [hand * x, y, z];
      for (const opens of opensOf(lies, cut.end, scale(cut.end, -1))) yield { ...cut, lies, opens };
    }
  });
}

/** The cut through a loose end of thread, at a place on it from which it goes `end`, up and to one end of the armature (C2). */
export function cutLoose(at: Vec3, end: Vec3, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  const hand = end[0] < 0 ? -1 : 1;
  const slants = (rise: number): number => {
    const [x, y] = fromFront(rise, 0);
    return Math.abs(hand * x * end[0] + y * end[1]);
  };
  const rises = [...LOOSE_RISES].sort((a, b) => slants(a) - slants(b));
  return clearRise(rises, hand, { at, end, past_mm: PAST_THREAD_MM }, geometry, over);
}

/** The cut through the thread in hand, that hangs from `leaves` on `down` (C3): under the turns it comes from, where it is out from behind them. */
export function cutHanging(leaves: Vec3, down: Vec3, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  const out_mm = profileRadiusAt(over, Math.min(1, Math.max(0, leaves[0] / geometry.tyingZone.length_mm)));
  const at = addScaled(leaves, down, Math.max(0, (leaves[1] + out_mm + UNDER_TURNS_MM) / -down[1]));
  return clearRise(HANGING_RISES, 1, { at, end: down, past_mm: UNDER_TURNS_MM }, geometry, over);
}

/**
 * The cut through a rope that comes out from under the turns at `root` and is
 * pulled aside to go `end` (C4), at the least `from_mm` from there. `placeAt` is
 * where the middle of it is so far on.
 */
export function cutRope(placeAt: (far_mm: number) => Vec3, end: Vec3, from_mm: number, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  const ways = opensOf(ROPE_LIES, end, FRONT);
  return firstClear(aroundOf(geometry, over, "rear"), function* () {
    for (let further = 0; further <= ROPE_FURTHER.most; further++) {
      const at = placeAt(from_mm + further * ROPE_FURTHER.step_mm);
      for (const opens of ways) yield { at, end, lies: ROPE_LIES, opens, past_mm: TIPS_MM };
    }
  });
}
