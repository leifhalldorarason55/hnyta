/**
 * How the two ends of a wound body are drawn, as far as more than one place
 * has to know it. The band of fibers that winds a body ends in a slant, and
 * the finished body comes down at both its ends, round as a quarter circle.
 * Whoever draws the body does both (the app's windingFront.ts). What is tied in
 * under a body's start has to lie inside that round end (hold.ts), and the free
 * end of its fibers has to leave from under that slant (strand.ts). So the
 * numbers are here, once.
 *
 * Both are in turns of the body: a length along it of one turn is its pitch.
 *
 * And where round the armature a body with a free end starts: what it is wound
 * with is held on the tier's side (hold.ts), its free end hangs there and is
 * taken up there (strand.ts), so the band's front begins there too.
 */
import { smooth } from "./vec3";

/** How long the slanted end of the band is: over so much of a turn behind its front its edge comes forward from one turn back to where the front is. */
export const BAND_END = 0.22;

/** Over how much of the body's length each of its ends is rounded off. */
export const ENDS = 0.4;

/** Where the tier's own side of the armature is, in turns round it from the top, the standard way. */
export const TIERS_SIDE = 0.75;

/** How much of its thickness a finished body has so many turns in from its nearer end: none at the end, and all of it from ENDS on. */
export function roundedEnd(turns: number): number {
  const near = Math.min(1, Math.max(0, 1 - turns / ENDS));
  return Math.sqrt(1 - near * near);
}

/** How often `slantAt` halves the stretch its answer is in: enough for the last bits of a double not to matter to a fiber. */
const HALVINGS = 30;

/** How far round behind the band's front its slanted edge is so much of the band's width back from it, in turns: 0 at the very front, and BAND_END a whole width back. */
export function slantAt(back: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (smooth(middle) < back) low = middle;
    else high = middle;
  }
  return (BAND_END * (low + high)) / 2;
}
