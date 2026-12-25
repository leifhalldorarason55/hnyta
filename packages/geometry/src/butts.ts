/**
 * The butts of a bunch of fibers, in front of the turns that bind it: held out
 * of the way while the thread is wound, lifted straight up when it is, and cut.
 * A tail that is bound along the armature has them (tail.ts, T8). They are for a
 * player, which shows them move by move. The step's own buffers, its turns and
 * the surface it leaves are the same whatever the player asks for.
 *
 * HOW THEY ARE READ (working assumptions, and the owner's to change: no field
 * says any of it)
 * - B1. While the bunch is laid on and bound, each butt stands forward and up
 *   from the first turn, HELD_SLOPE high for each millimetre along, or steeper
 *   where something higher than the armature lies in front of the turns: it
 *   never goes through that. It is up to HELD_MM long, and up to BUTTS_VARY of
 *   that shorter, by the seed. That is not counted against the longest fiber the
 *   material comes in, as a body's free end is not.
 * - B2. Lifted, they stand all but straight up.
 * - B3. They are cut `left_mm` from the first turn. What is cut off goes with the
 *   tier's fingers for a moment, up and toward the tier, and then falls past that
 *   side of the armature. It ends FALLS_MM under where it was. The butts that lay
 *   on the far side go over the armature on the way, and not through it, however
 *   thick it is and however short they are cut. Whoever draws them lets them get
 *   thinner as they fall.
 * - B4. In the second half of the cut what is left lies down on what is under it,
 *   and stays there: its end is where the bunch reaches to, and the surface after
 *   the step has counted it from there on.
 * That is so for butts on the upper half of the armature, as the nymph's are. Of
 * a bunch that goes further round than that, the lowest come up through it, as
 * they do when they are laid on (tail.ts, T7).
 * All these lengths and slopes are chosen for the eye, not measured at a vise.
 */
import { roomFor, shadeAt, type FiberBundle } from "./fibers";
import type { RadiusProfile } from "./types";
import { combine, normalize, put3, smooth, type Vec3 } from "./vec3";

/** How far on the lifting of the butts is, and their cutting, each from 0 to 1. */
export interface ButtsPose {
  readonly lift: number;
  readonly trim: number;
}

/** The butts of a bunch in front of its turns. */
export interface Butts {
  /** Where the turns begin, in millimetres along the tying zone. They are free in front of that. */
  readonly begins_mm: number;
  /** How much of each is left there when they are cut, in millimetres. */
  readonly left_mm: number;
  /** What stays of them, and what is cut off, in a pose. What is cut off is in the second set from the first, and has fallen when `trim` is 1. */
  readonly at: (pose: ButtsPose) => { readonly left: FiberBundle; readonly cut: FiberBundle };
}

/** One fiber of the bunch: where round the armature it lies, as the sine and the cosine of its angle from the top, its own shade, how far along it the turns begin, from its butt and as a share of all of it, and how much of HELD_MM the butt has. */
export interface ButtOf {
  readonly s: number;
  readonly c: number;
  readonly own: number;
  readonly along: number;
  readonly long: number;
}

/** How long a butt is before it is cut, in millimetres, and how much of that it may be shorter (B1). */
const HELD_MM = 4.5;
export const BUTTS_VARY = 0.25;

/** How steeply they are held, as millimetres up for each one along, and how they stand once they are lifted (B1, B2). */
const HELD_SLOPE = 0.325;
const LIFTED: Vec3 = [-0.07, 1, 0];
const LEVEL: Vec3 = [-1, 0, 0];

/** How much further apart they are for each millimetre out from the turns, as a share. */
const PART_BY = 0.25;

/** How far down what is cut off ends, and how far toward the tier, in millimetres: at least, and more for each one that the butts lie from the axis. And how fast it goes up at first (B3). */
const FALLS_MM = 4;
const ASIDE_MM = 1.5;
const ASIDE_FOR_EACH = 3;
const UP_FIRST = 2.2;

/** How many pieces a butt is drawn in, on either side of the cut. */
const PIECES = 8;

/** The crowding between them where they come out of the turns, as depth. It is gone at their ends. */
const DEPTH = 0.4;

/**
 * The butts of a bunch whose turns begin at `begins_mm`. `under` is the surface
 * the bunch lies on, and `restAt` how far from the axis it lies at a place along
 * the tying zone.
 */
export function buttsOf(
  fibers: readonly ButtOf[],
  { begins_mm, left_mm, radius_mm, restAt, under, zone_mm }: { readonly begins_mm: number; readonly left_mm: number; readonly radius_mm: number; readonly restAt: (x_mm: number) => number; readonly under: RadiusProfile; readonly zone_mm: number },
): Butts {
  const root_mm = restAt(begins_mm) + radius_mm;
  const held: Vec3 = normalize([-1, slopeOver(fibers, begins_mm, root_mm, radius_mm, under, zone_mm), 0]);
  const aside_mm = ASIDE_MM + ASIDE_FOR_EACH * root_mm;
  const up_mm = UP_FIRST * Math.sqrt(root_mm * aside_mm);
  const at = ({ lift, trim }: ButtsPose): { readonly left: FiberBundle; readonly cut: FiberBundle } => {
    // Cut where the turns begin, nothing is left.
    const [left, cut] = [roomFor(left_mm > 0 ? fibers.length : 0, PIECES + 1), roomFor(fibers.length, PIECES + 1)];
    const lies = smooth(Math.max(0, 2 * trim - 1));
    const stands = normalize(combine(held, 1 - lift, LIFTED, lift));
    const goes = normalize(combine(stands, 1 - lies, LEVEL, lies));
    const down_mm = (FALLS_MM + up_mm) * trim * trim * trim - up_mm * trim;
    fibers.forEach(({ s, c, own, along, long }, j) => {
      for (let k = 0; k <= PIECES; k++) {
        const share = k / PIECES;
        if (left_mm > 0) {
          const p = left.starts[j]! + k;
          const gone_mm = left_mm * share;
          const x = begins_mm + goes[0] * gone_mm;
          // Straight while it stands, and along what is under it once it lies.
          const off_mm = root_mm + lies * (restAt(x) + radius_mm - root_mm);
          put3(left.positions, p, [x, off_mm * c + goes[1] * gone_mm, off_mm * s * (1 + (1 - lies) * PART_BY * gone_mm)]);
          left.along[p] = along * (1 - share);
          left.shade[p] = shadeAt(along * (1 - share), own);
          left.radii_mm[p] = radius_mm;
          left.depth[p] = DEPTH;
        }
        const q = cut.starts[j]! + k;
        const out_mm = left_mm + (Math.max(HELD_MM * long, 2 * left_mm) - left_mm) * share;
        put3(cut.positions, q, [begins_mm + stands[0] * out_mm, root_mm * c + stands[1] * out_mm - down_mm, root_mm * s * (1 + PART_BY * out_mm) - aside_mm * trim * trim]);
        cut.shade[q] = shadeAt(0, own);
        cut.radii_mm[q] = radius_mm;
        cut.depth[q] = DEPTH * (1 - share);
      }
    });
    return { left: { barbs: left, barbules: roomFor(0, 0) }, cut: { barbs: cut, barbules: roomFor(0, 0) } };
  };
  return { begins_mm, left_mm, at };
}

/** How steeply the butts have to stand to go over all there is in front of the turns, as far as they reach (B1). */
function slopeOver(fibers: readonly ButtOf[], begins_mm: number, root_mm: number, radius_mm: number, { radii_mm }: RadiusProfile, zone_mm: number): number {
  let slope = HELD_SLOPE;
  const last = radii_mm.length - 1;
  for (let i = Math.max(0, Math.ceil(((begins_mm - HELD_MM) / zone_mm) * last)); (i / last) * zone_mm < begins_mm; i++) {
    const before_mm = begins_mm - (i / last) * zone_mm;
    const clear_mm = radii_mm[i]! + radius_mm;
    // Over what is no higher than the butts lie, level is enough.
    if (clear_mm <= root_mm) continue;
    for (const { s, c } of fibers) {
      const aside_mm = root_mm * s * (1 + PART_BY * before_mm);
      if (Math.abs(aside_mm) >= clear_mm) continue;
      slope = Math.max(slope, (Math.sqrt(clear_mm * clear_mm - aside_mm * aside_mm) - root_mm * c) / before_mm);
    }
  }
  return slope;
}
