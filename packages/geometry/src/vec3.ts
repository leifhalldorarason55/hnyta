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

/** Writes a point or a way into a buffer as its `k`th, where at3 reads it. A buffer's own `set` is made for long lists, and takes much longer over three numbers. */
export function put3(values: Float32Array | Float64Array, k: number, at: Vec3): void {
  values[3 * k] = at[0];
  values[3 * k + 1] = at[1];
  values[3 * k + 2] = at[2];
}

/** Writes the corners of a triangle into a mesh's indices as its `k`th, in the same way. */
export function putTriangle(indices: Uint32Array, k: number, a: number, b: number, c: number): void {
  indices[3 * k] = a;
  indices[3 * k + 1] = b;
  indices[3 * k + 2] = c;
}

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

const UP: Vec3 = [0, 1, 0];
const ASIDE: Vec3 = [0, 0, 1];

/** A unit vector square to the unit vector `t`: as near to straight up as can be, or to straight aside where `t` itself goes nearly up or down. */
export const squareTo = (t: Vec3): Vec3 => orthonormalize(Math.abs(t[1]) < 0.9 ? UP : ASIDE, t);

/** Removes from `v` its component along the unit vector `t`, then normalizes. */
export function orthonormalize(v: Vec3, t: Vec3): Vec3 {
  // Worked out here and not with the helpers above: it is asked for every barbule of a fly.
  const along = -(v[0] * t[0] + v[1] * t[1] + v[2] * t[2]);
  return normalize([v[0] + t[0] * along, v[1] + t[1] * along, v[2] + t[2] * along]);
}

/** Writes the turn that takes one way to another the shortest way round, as a matrix, nine numbers in rows. */
export function putTurn(turns: Float64Array, q: number, from: Vec3, to: Vec3): void {
  const k = 1 + dot(from, to);
  const [x, y, z] = cross(from, to);
  if (k < 1e-6) {
    // Right round: half a turn about anything square to it.
    const [a, b, c] = squareTo(from);
    turns.set([2 * a * a - 1, 2 * a * b, 2 * a * c, 2 * a * b, 2 * b * b - 1, 2 * b * c, 2 * a * c, 2 * b * c, 2 * c * c - 1], 9 * q);
    return;
  }
  const cosine = k - 1;
  turns.set([cosine + (x * x) / k, (x * y) / k - z, (x * z) / k + y, (x * y) / k + z, cosine + (y * y) / k, (y * z) / k - x, (x * z) / k - y, (y * z) / k + x, cosine + (z * z) / k], 9 * q);
}

/** A way or a point turned by the `q`th of the turns that putTurn wrote. */
export const turnedBy = (turns: Float64Array, q: number, [x, y, z]: Vec3): Vec3 => [
  turns[9 * q]! * x + turns[9 * q + 1]! * y + turns[9 * q + 2]! * z,
  turns[9 * q + 3]! * x + turns[9 * q + 4]! * y + turns[9 * q + 5]! * z,
  turns[9 * q + 6]! * x + turns[9 * q + 7]! * y + turns[9 * q + 8]! * z,
];
