/**
 * Minimal 3D vector helpers on plain tuples, and the one curve the generators
 * share. Millimetres throughout.
 * Kept tiny on purpose: this package must not depend on a math or rendering
 * library. Only + - * / and Math.sqrt are used, so results are the same on
 * every JavaScript engine (see trig.ts).
 */
export type Vec3 = readonly [x: number, y: number, z: number];

/** The `k`th of the points or the ways that a buffer holds, three numbers each. */
export const at3 = (values: ArrayLike<number>, k: number): Vec3 => [values[3 * k]!, values[3 * k + 1]!, values[3 * k + 2]!];

/** From 0 to 1, gently at both ends. */
export const smooth = (t: number): number => {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
};

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));

/** a + b * k */
export const addScaled = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** a * ka + b * kb */
export const combine = (a: Vec3, ka: number, b: Vec3, kb: number): Vec3 => [
  a[0] * ka + b[0] * kb,
  a[1] * ka + b[1] * kb,
  a[2] * ka + b[2] * kb,
];

export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  if (!(l > 0)) throw new Error("cannot normalize a zero-length vector");
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Removes from `v` its component along the unit vector `t`, then normalizes. */
export function orthonormalize(v: Vec3, t: Vec3): Vec3 {
  return normalize(addScaled(v, t, -dot(v, t)));
}
