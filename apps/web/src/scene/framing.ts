/**
 * Camera framing for the scene, as plain math so it can be tested without a
 * renderer. Millimetres, in the geometry package's coordinates: +X runs
 * rearward along the tying zone, +Y points away from the hook point, and a
 * right-handed tier looks from -Z, so the side view puts the eye on the right.
 */

export type V3 = readonly [number, number, number];

export interface Box {
  readonly min: V3;
  readonly max: V3;
}

/** The camera's orientation: unit vectors for screen right, screen up, and the direction it looks. */
export interface Basis {
  readonly right: V3;
  readonly up: V3;
  readonly forward: V3;
}

/** The side view from the tier's seat: looking along +Z with +Y up, so +X (rearward) is to the left. */
export const SIDE_VIEW: Basis = { right: [-1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };

/** Room left around what is framed, as a factor on its half size. */
export const FIT_MARGIN = 1.12;

/**
 * Time constant of camera moves, in milliseconds: each frame closes the gap to
 * the goal by 1 - exp(-dt / tau), so a move is 95% done after about three tau,
 * whatever the frame rate, and a new goal mid-move just bends the path.
 */
export const MOVE_TAU_MS = 110;

/** The share of the remaining gap a camera move closes in a frame that took dt_ms. */
export function approach(dt_ms: number, tau_ms = MOVE_TAU_MS): number {
  return dt_ms <= 0 ? 0 : 1 - Math.exp(-dt_ms / tau_ms);
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The axis-aligned box around packed x, y, z positions. */
export function boundsOf(positions: ArrayLike<number>): Box {
  if (positions.length < 3 || positions.length % 3 !== 0) throw new Error(`positions must hold whole x, y, z triples, got ${positions.length} numbers`);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
  }
  return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
}

export function centerOf(box: Box): V3 {
  return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
}

/** Half the vertical and horizontal fields of view, in radians, for a vertical fov in degrees and a width / height aspect. */
export function halfFov(fovDeg: number, aspect: number): { vertical: number; horizontal: number } {
  if (!(fovDeg > 0 && fovDeg < 180)) throw new Error(`a field of view runs between 0 and 180 degrees, got ${fovDeg}`);
  if (!(aspect > 0)) throw new Error(`an aspect ratio must be positive, got ${aspect}`);
  const vertical = (fovDeg * Math.PI) / 360;
  return { vertical, horizontal: Math.atan(Math.tan(vertical) * aspect) };
}

/**
 * How far from the box's centre a camera looking along `basis.forward` must
 * stand for every corner of the box to fit on screen with `margin` to spare.
 * It uses whichever field of view is narrower, so a portrait phone backs the
 * camera off until the whole length fits across.
 */
export function fitDistance(box: Box, basis: Basis, fovDeg: number, aspect: number, margin = FIT_MARGIN): number {
  const { vertical, horizontal } = halfFov(fovDeg, aspect);
  const tanH = Math.tan(horizontal);
  const tanV = Math.tan(vertical);
  const c = centerOf(box);
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    const corner: V3 = [
      (i & 1 ? box.max[0] : box.min[0]) - c[0],
      (i & 2 ? box.max[1] : box.min[1]) - c[1],
      (i & 4 ? box.max[2] : box.min[2]) - c[2],
    ];
    const x = Math.abs(dot(corner, basis.right)) * margin;
    const y = Math.abs(dot(corner, basis.up)) * margin;
    const z = dot(corner, basis.forward); // how much nearer the camera's far side this corner is
    distance = Math.max(distance, x / tanH - z, y / tanV - z);
  }
  return distance;
}

/** How close and how far the tier may zoom, and the camera's clipping planes, for a window of this aspect. */
export interface Limits {
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly near: number;
  readonly far: number;
}

export function cameraLimits(box: Box, bareRadius_mm: number, fovDeg: number, aspect: number): Limits {
  const fit = fitDistance(box, SIDE_VIEW, fovDeg, aspect);
  const minDistance = Math.max(3 * bareRadius_mm, fit / 40);
  return { minDistance, maxDistance: fit * 4, near: Math.max(0.01, minDistance / 20), far: fit * 20 };
}

/** The station under a point, clamped to the tying zone: station u sits at x = u * tying length. */
export function stationAtX(x_mm: number, tyingLength_mm: number): number {
  if (!(tyingLength_mm > 0)) throw new Error(`a tying length must be positive, got ${tyingLength_mm}`);
  const u = x_mm / tyingLength_mm;
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** The point on the armature's axis at a station. */
export function stationPoint(station: number, tyingLength_mm: number): V3 {
  return [station * tyingLength_mm, 0, 0];
}

/**
 * The ring that marks a focused station. It hugs the armature with a small
 * gap: on a thin wire the gap is most of the ring, so it still reads, and on a
 * thick tube it stays close, so it never towers over the tube.
 */
export interface FocusRing {
  /** Radius of the ring's centre line, from the armature's axis. */
  readonly radius_mm: number;
  /** Radius of the ring's tube. */
  readonly thickness_mm: number;
}

export function focusRing(bareRadius_mm: number): FocusRing {
  if (!(bareRadius_mm > 0)) throw new Error(`a bare radius must be positive, got ${bareRadius_mm}`);
  const gap = Math.min(0.7 * bareRadius_mm, 0.12);
  const thickness = Math.min(Math.max(0.07 * bareRadius_mm, 0.012), 0.06);
  return { radius_mm: bareRadius_mm + gap, thickness_mm: thickness };
}

/** How far the ring reaches from the armature's axis, its thickness included. */
export function focusRingReach_mm(bareRadius_mm: number): number {
  const ring = focusRing(bareRadius_mm);
  return ring.radius_mm + ring.thickness_mm;
}

/**
 * How much of the armature's length a focus on one station shows across the
 * screen: a third of the tying zone, but never less than two and a half radii.
 */
export function focusSpan_mm(tyingLength_mm: number, bareRadius_mm: number): number {
  return Math.max(tyingLength_mm / 3, 2.5 * bareRadius_mm);
}

/**
 * How far from a station the camera stands to focus on it.
 *
 * The span runs across the horizontal field of view, as the tying zone does in
 * side view. That distance is capped at the whole-armature fit, so on a short
 * tube the camera moves to the station without zooming out. The whole ring must
 * always be in view, from whatever direction the tier is looking, so the
 * camera never comes closer than the ring needs: a sphere of the ring's reach
 * fits both fields of view at that distance. On a short, thick tube in a wide
 * window that is a little further back than the whole fit.
 */
export function focusDistance(
  box: Box,
  tyingLength_mm: number,
  bareRadius_mm: number,
  fovDeg: number,
  aspect: number,
  margin = FIT_MARGIN,
): number {
  const { vertical, horizontal } = halfFov(fovDeg, aspect);
  const across = ((focusSpan_mm(tyingLength_mm, bareRadius_mm) / 2) * margin) / Math.tan(horizontal) + bareRadius_mm;
  // A sphere of radius R seen from distance d spans R / sqrt(d^2 - R^2) in tangent units, so it fits
  // inside the narrower field of view with the margin when d = R * sqrt(1 + (margin / tan)^2).
  const reach = focusRingReach_mm(bareRadius_mm);
  const ring = reach * Math.hypot(1, margin / Math.tan(Math.min(vertical, horizontal)));
  return Math.max(ring, Math.min(across, fitDistance(box, SIDE_VIEW, fovDeg, aspect, margin)));
}

/** A press that travels further than this on screen, in CSS pixels, is a drag, not a tap. */
export const TAP_SLOP_PX = 8;

/**
 * Whether a pointer gesture is a tap: one pointer that has not travelled past
 * the slop. A tap never moves the view; see press.ts.
 */
export function isTap(pointers: number, travel_px: number): boolean {
  return pointers === 1 && travel_px <= TAP_SLOP_PX;
}

/** Two taps count as a double tap when they land this close together in time and on screen. */
export const DOUBLE_TAP_MS = 350;
export const DOUBLE_TAP_PX = 24;

export interface Tap {
  readonly time_ms: number;
  readonly x_px: number;
  readonly y_px: number;
}

export function isDoubleTap(first: Tap | null, second: Tap): boolean {
  if (!first) return false;
  const dt = second.time_ms - first.time_ms;
  return dt >= 0 && dt <= DOUBLE_TAP_MS && Math.hypot(second.x_px - first.x_px, second.y_px - first.y_px) <= DOUBLE_TAP_PX;
}
