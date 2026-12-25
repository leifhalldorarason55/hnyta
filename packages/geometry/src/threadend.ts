/**
 * The loose end a fly's thread starts with. The first thread_wrap of a pattern
 * is started over its own short end, which holds the thread to the bare hook,
 * and what stands out of the turns is then trimmed.
 *
 * WHAT IT MAKES
 * A cord, as a tube of triangles like a wire's (wire.ts), beside the wrap and
 * not part of it. The wrap's own buffers, its surface and its turns are the
 * same with it as without it, and no later step knows of it: the thread over it
 * is taken to be pulled so tight that the end is flat under it. It is for a
 * player, which shows it when the step begins, leaves out each piece that a
 * turn has gone over, and trims the rest. The finished step shows nothing of
 * it. On the Pheasant Tail Nymph it lies from 5.93 to 6.83 mm along the tying
 * zone, under the first six turns, and stands 4 mm out from there.
 *
 * HOW THE STEP IS READ (a working assumption, like the hook readings: the
 * schema has no field for the end, and the reading is the owner's to change)
 * - E1. The end is the same for every pattern. It lies along the top, where the
 *   first turn starts, the way the wrap goes. The first HELD_TURNS turns go over
 *   it, or as many whole turns as the wrap's first layer has. From the last of
 *   them it stands END_MM out, RISES_DEG up from the armature, or more where
 *   something is in its way. It is a round cord with as much thread in it as
 *   the flat thread has, sqrt(width x thickness / pi) in radius. It lies on the
 *   highest there is within a turn of each place, and on a hexagon on the flat
 *   that is on top.
 * - E2. It is cut at its first bend past the turns, 0.32 mm from them, with the
 *   scissors square to it (`cut`; cuts.ts, C2). What stands between the turns and
 *   the blades is no longer than a thread is wide twice, and is not shown after that.
 *
 * Only the first thread_wrap of a pattern has one, and only where no thread was
 * laid before it by any other step (stack.ts). Nothing is refused here: a wrap
 * that is built can be started.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { clearOf, laidClear, turnedRound } from "./clear";
import { cutLoose, type Cut } from "./cuts";
import { highestBetween, materialNamed } from "./surface";
import { DEG_TO_RAD, sinCos } from "./trig";
import { HEX_FLATS_PER_CORNERS } from "./tube";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { normalize, sub, type Vec3 } from "./vec3";
import type { WireGeometry } from "./wire";
import { wireAlong } from "./wiretie";
import type { ThreadWrapParams, ThreadWrapResult } from "./wrap";

/** The loose end a thread starts with. */
export interface ThreadEnd {
  /** The cord, from the end that lies under the first turn to the one that stands out. */
  readonly cord: WireGeometry;
  readonly radius_mm: number;
  /** How many of the cord's pieces lie under turns, from its first one on: a turn for each. The one after k others is under the thread when k + 1 turns are on. */
  readonly heldPieces: number;
  /** Where the end comes out from under the turns. */
  readonly leaves_mm: Vec3;
  /** Where it is cut, which is where the cord's first piece past the turns ends, and how the scissors lie there (E2). */
  readonly cut: Cut;
}

/** How many turns the end lies under, how far it stands out from there, in millimetres, and how steeply (E1). */
const HELD_TURNS = 6;
const END_MM = 4;
const RISES_DEG = 35;

/** Where the part that stands out is cut into pieces, as shares of its length: a short one first, so that it is seen to bend where it leaves the turns, and where that ends it is cut (E2). */
const FREE_CUTS: readonly number[] = [0.08, 0.3, 1];

/** The radius of a thread that nothing presses flat, in millimetres: that of a round one with as much in it. */
export const cordRadius = (width_mm: number, thickness_mm: number): number => Math.sqrt((width_mm * thickness_mm) / Math.PI);

/**
 * The end of the thread that a wrap starts over. `params` are the ones the wrap
 * was built with, `under` the surface before it, `totalTurns` the wrap's own, and
 * `over` the surface after it.
 */
export function threadStart(params: ThreadWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary, { totalTurns, over }: Pick<ThreadWrapResult, "totalTurns" | "over">): ThreadEnd {
  const thread = materialNamed(params.material, materials);
  const [width_mm, thickness_mm] = thread.kind === "thread" ? [thread.flatWidth_mm, thread.thickness_mm] : [0, 0];
  const radius_mm = cordRadius(width_mm, thickness_mm);
  const zone_mm = geometry.tyingZone.length_mm;
  const pointing = params.to > params.from ? "rear" : "front";
  // Everything is seen the way the end points, and turned round at the end (clear.ts).
  const turned = (along: number, all: number): number => (pointing === "rear" ? along : all - along);
  const [from, to] = [turned(params.from, 1), turned(params.to, 1)];
  const top_mm = under.radii_mm.map((radius, i) => (radius - under.cornerRadii_mm[i]!) * HEX_FLATS_PER_CORNERS + under.cornerRadii_mm[i]!);
  const flat = { radii_mm: top_mm, cornerRadii_mm: top_mm };
  const seen = pointing === "rear" ? flat : turnedRound(flat);

  // Between two layers the thread makes one turn in place (wrap.ts).
  const turns = (totalTurns + 1) / (params.layers ?? 1) - 1;
  const each = (to - from - width_mm / zone_mm) / turns;
  const heldPieces = Math.max(1, Math.min(HELD_TURNS, Math.floor(turns)));
  const line: Vec3[] = [];
  for (let k = 0; k <= heldPieces; k++) {
    const at = from + width_mm / 2 / zone_mm + k * each;
    line.push([at * zone_mm, highestBetween(seen, Math.max(from, at - each), Math.min(to, at + each)) + radius_mm, 0]);
  }
  const clear = clearOf(geometry, seen, from, pointing);
  const [rise, run] = sinCos(RISES_DEG * DEG_TO_RAD);
  FREE_CUTS.forEach((cut, k) => line.push(laidClear(line[heldPieces + k]!, [run, rise, 0], (cut - (FREE_CUTS[k - 1] ?? 0)) * END_MM, radius_mm, clear, 0)));

  const own = line.map(([x, y, z]): Vec3 => [turned(x, zone_mm), y, z]);
  return { cord: wireAlong(own, [0, 0, 1], radius_mm), radius_mm, heldPieces, leaves_mm: own[heldPieces]!, cut: cutLoose(own[heldPieces + 1]!, normalize(sub(own[own.length - 1]!, own[heldPieces + 1]!)), geometry, over) };
}
