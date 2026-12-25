/**
 * The two ends of a coil's wire past the coil: the short one it is started from,
 * and the one it is wound with, which is nipped off after it. They are only there
 * to be shown while their step goes on. No surface counts them, and no later step
 * lies on them.
 *
 * `coilEndsAt` gives both in any pose, and depends on nothing but the coil and
 * the pose. The coil itself is not touched: once both ends are gone it is the one
 * the generator built (wire.ts).
 *
 * A POSE
 * `wound` is how much of the coil is wound, and `nip` how much of the nipping is
 * done, both from 0 to 1. The one comes after the other.
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operation
 * implies the ends, and the readings are the owner's to change)
 * - N1. Every wire wrap has them. A wire is wound from a length of it, and what
 *   is over is nipped off, whatever the coil is for. So no pattern says it.
 * - N2. The first end is FIRST_MM long. It leaves the first turn back along the
 *   wire, and bends over BENDS_MM until it stands up out of the way. The first
 *   turn starts on top, so on a coil that is wound the standard way it leans
 *   toward the tier.
 * - N3. The last end is LAST_MM long, and is where the coil has got to. It is
 *   the wire in the tier's hand, held tight: it goes on straight, the way the
 *   winding goes there.
 * - N4. Both are square to the armature from SETS_OFF_MM on. A turn slopes along
 *   the armature, and with that slope the end of a coil that begins or stops
 *   right beside a bead would go on into the bead.
 * - N5. They are nipped off one after the other, the first in the first half of
 *   `nip`. Each parts right at the coil. It goes OFF_MM off along the way it
 *   leaves the coil and falls FALLS_MM meanwhile, slowly at first, and gets
 *   thinner from THINS_FROM of its way on. The two are alike, so that it never
 *   falls back into the coil.
 * All of these lengths were chosen for the eye.
 */
import type { WireGeometry } from "./wire";
import { add, addScaled, at3, combine, normalize, scale, smooth, sub, type Vec3 } from "./vec3";
import { wireAlong } from "./wiretie";

/** How far on a coil's ends are: how much of it is wound, and how much of the nipping is done, both from 0 to 1. */
export interface CoilEndsPose {
  readonly wound: number;
  readonly nip: number;
}

/** One end of a coil's wire past the coil: a closed tube, and how thick it is drawn, as a share of the wire's own thickness. That is 1 until it is nipped off, and 0 once it is gone. */
export interface CoilEnd {
  readonly wire: WireGeometry;
  readonly thick: number;
}

/** How long the end is that the coil is started from, and how long the one it is wound with, in millimetres (N2, N3). */
export const FIRST_MM = 2;
export const LAST_MM = 4;

/** Over how many millimetres of it the first end bends, in how many pieces it is drawn, and how far each goes on with the turn's slope, in millimetres (N2, N4). */
const BENDS_MM = 0.9;
const PIECES = 12;
const SETS_OFF_MM = 0.05;

/** Which way the first end stands: so much out from the armature, and so much back the way it came (N2). */
const STANDS_OUT = 0.85;
const STANDS_BACK = 0.4;

/** How far a nipped end goes off and falls, in millimetres, and from what share of its way on it gets thinner (N5). */
const OFF_MM = 4;
const FALLS_MM = 4;
const THINS_FROM = 0.5;

const ALONG: Vec3 = [1, 0, 0];

/** The two ends of a coil's wire, the one it is started from first, in any pose. `radius_mm` is the wire's. */
export function coilEndsAt(coil: WireGeometry, radius_mm: number, { wound, nip }: CoilEndsPose): readonly [first: CoilEnd, last: CoilEnd] {
  const { sectionCount, sides, positions, normals, u } = coil;
  /** The middle of a section: a radius in from a vertex of it, against its normal. */
  const middleOf = (section: number): Vec3 => addScaled(at3(positions, section * sides), at3(normals, section * sides), -radius_mm);
  // The sections stand evenly over the wire but for the last, which is at its end (wire.ts).
  const k = Math.min(sectionCount - 2, Math.floor(wound / u[sides]!));
  const [before, after] = [middleOf(k), middleOf(k + 1)];
  const share = (wound - u[k * sides]!) / (u[(k + 1) * sides]! - u[k * sides]!);

  const starts = middleOf(0);
  const back = normalize(sub(starts, middleOf(1)));
  const stands = normalize(combine(at3(normals, 0), STANDS_OUT, squareOf(back), STANDS_BACK));
  // Its first piece goes the wire's own way, so that its flat face lies on the coil's.
  const first: Vec3[] = [starts, addScaled(starts, back, SETS_OFF_MM)];
  const piece_mm = (FIRST_MM - SETS_OFF_MM) / PIECES;
  for (let i = 0; i < PIECES; i++) {
    const bent = smooth(((i + 0.5) * piece_mm) / BENDS_MM);
    first.push(addScaled(first[i + 1]!, normalize(combine(squareOf(back), 1 - bent, stands, bent)), piece_mm));
  }

  const on = normalize(sub(after, before));
  const cut = addScaled(before, sub(after, before), share);
  const setsOff = addScaled(cut, on, SETS_OFF_MM);
  const last = [cut, setsOff, addScaled(setsOff, squareOf(on), LAST_MM - SETS_OFF_MM)];

  return [partedAt(first, squareOf(back), radius_mm, 2 * nip), partedAt(last, squareOf(on), radius_mm, 2 * nip - 1)];
}

/** A way without what of it goes along the armature. */
const squareOf = (way: Vec3): Vec3 => normalize([0, way[1], way[2]]);

/** An end that leaves the coil this way, once so much of its parting is done: not yet at 0 or under it, and all at 1 or over it (N5). */
function partedAt(line: readonly Vec3[], leaves: Vec3, radius_mm: number, parted: number): CoilEnd {
  const gone = Math.min(1, Math.max(0, parted));
  const off: Vec3 = addScaled(scale(leaves, OFF_MM * gone), [0, 1, 0], -FALLS_MM * gone * gone * gone);
  const thick = Math.min(1, (1 - gone) / (1 - THINS_FROM));
  // An end that is gone keeps a hair of its thickness, so that its normals stay what they are. Nobody draws it.
  return { wire: wireAlong(line.map((at) => add(at, off)), ALONG, radius_mm * Math.max(thick, 1e-3)), thick };
}
