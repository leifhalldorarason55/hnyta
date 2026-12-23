/**
 * How far the fly reaches from the armature's axis at one place along it, as
 * far as it has been tied. The focus ring goes round that: it hugs the bare
 * armature until something is on at its station, and then what is on. Plain
 * math on the layers' own buffers, so it is tested without a renderer.
 * Millimetres, in the armature's coordinates.
 */
import { profileRadiusAt, type RadiusProfile } from "@hnyta/geometry";
import { boundsOf, focusRingReach_mm, stationAtX, type V3 } from "./framing";

/** How far along the armature each part of a wrap has come: for each of its cross-sections, the least and the greatest x of all those up to it. */
export interface WoundSpans {
  readonly least: Float32Array;
  readonly greatest: Float32Array;
}

/** The spans of a wrap whose cross-sections are `perSection` vertices each, in the order they are wound: two for a ribbon of thread, a coil's `sides` for a wire, a shell's `sides` for its rings. */
export function woundSpans(positions: ArrayLike<number>, sectionCount: number, perSection: number): WoundSpans {
  const least = new Float32Array(sectionCount);
  const greatest = new Float32Array(sectionCount);
  let [from, to] = [Infinity, -Infinity];
  for (let i = 0; i < sectionCount; i++) {
    for (let j = 0; j < perSection; j++) {
      const x = positions[3 * (perSection * i + j)]!;
      from = Math.min(from, x);
      to = Math.max(to, x);
    }
    least[i] = from;
    greatest[i] = to;
  }
  return { least, greatest };
}

/** Whether a wrap lies at `x_mm` when so many of its segments are drawn (play.ts, segmentsFor). */
export function isWound({ least, greatest }: WoundSpans, segments: number, x_mm: number): boolean {
  return segments > 0 && x_mm >= least[segments]! && x_mm <= greatest[segments]!;
}

/** A bead as the ring sees it: a ball, cut off at its two rims. */
export interface CutBall {
  readonly radius_mm: number;
  /** Where its two rims are along its own axis, from the ball's centre: the front one, less than 0, and the rear one. */
  readonly front_mm: number;
  readonly rear_mm: number;
}

export function cutBallOf(positions: ArrayLike<number>, radius_mm: number): CutBall {
  const { min, max } = boundsOf(positions);
  return { radius_mm, front_mm: min[0], rear_mm: max[0] };
}

/**
 * How far a bead whose centre is at `centre` reaches from the armature's axis
 * at `x_mm`, or 0 when the axis does not go through it there: past its rims,
 * or while the bead is on a hook's point or low in its bend.
 */
export function ballReach({ radius_mm, front_mm, rear_mm }: CutBall, [x, y, z]: V3, x_mm: number): number {
  const along = x_mm - x;
  if (along < front_mm || along > rear_mm) return 0;
  const section = Math.sqrt(Math.max(0, radius_mm * radius_mm - along * along));
  const off = Math.hypot(y, z);
  return section > off ? section + off : 0;
}

/** How far to either side of its station the ring looks for what it has to go round: as far as the thickest ring reaches (framing.ts, focusRing). */
export const BESIDE_MM = 0.06;

/** How many equal parts that stretch is looked at in, on each side: closer together than the samples a surface is kept at. */
const BESIDE_PARTS = 3;

/**
 * The furthest something reaches from the axis at a place and right beside it.
 * The ring has a thickness, so what steps up beside its station, as the turns
 * of a whip finish do from what they are wound on, can run into it.
 */
export function mostBeside(reachAt: (x_mm: number) => number, x_mm: number): number {
  let most_mm = 0;
  for (let i = -BESIDE_PARTS; i <= BESIDE_PARTS; i++) most_mm = Math.max(most_mm, reachAt(x_mm + (i * BESIDE_MM) / BESIDE_PARTS));
  return most_mm;
}

/** The radius that the ring at a station goes round on the finished fly, and that the camera stands off: the surface's, at the station and right beside it. */
export const finishedReach = (surface: RadiusProfile, station: number, tyingLength_mm: number): number =>
  mostBeside((x_mm) => profileRadiusAt(surface, stationAtX(x_mm, tyingLength_mm)), station * tyingLength_mm);

/**
 * The surface the ring goes round when the fly reaches `now_mm` from the axis
 * at its station and the finished fly `finished_mm`, or null when the ring is
 * out of sight. A bead on its way to its seat slides over a ring that is round
 * the bare wire, and covers it. The ring does not open for it: from the closest
 * zoom a ring as wide as the bead would be right in front of the camera, which
 * is kept clear of the finished surface's ring and of no wider one
 * (framing.ts, cameraLimits).
 */
export function ringSurface(now_mm: number, finished_mm: number): number | null {
  return now_mm > focusRingReach_mm(finished_mm) ? null : Math.min(now_mm, finished_mm);
}
