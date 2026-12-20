/**
 * Turns an armature's paths into one triangle mesh: a tube swept along each
 * path, closed at both ends. Plain typed arrays only.
 *
 * Each path is its own closed surface and its own group. Where the paths of a
 * double or treble leave the shank together, their tubes overlap instead of
 * being fused into one skin.
 *
 * VERTEX LAYOUT OF ONE PATH, in order:
 * - start cap, unless the path starts at a point: one hub vertex, then a rim
 *   of `radialSegments` vertices;
 * - one ring of `radialSegments` vertices per sample;
 * - where the radius steps (two samples in one place), two more rings between
 *   those samples' rings: the shoulder's rim at the radius before the step,
 *   then its rim at the radius after;
 * - end cap, unless the path tapers to a point: a hub, then a rim.
 */
import { DEFAULT_MAX_TURN_RAD, samplePath } from "./path";
import { sinCos } from "./trig";
import type { ArmatureGeometry, Mesh, PathSamples } from "./types";

export interface MeshOptions {
  /** Vertices around the wire. Default 12. */
  readonly radialSegments?: number;
  /** Largest turn between two rings on an arc, in radians. Default pi / 24. */
  readonly maxTurn_rad?: number;
}

/** Builds the mesh of a bare armature. */
export function armatureMesh(geometry: ArmatureGeometry, options: MeshOptions = {}): Mesh {
  const sides = options.radialSegments ?? 12;
  if (!(Number.isInteger(sides) && sides >= 3)) throw new Error(`radialSegments must be a whole number of at least 3, got ${sides}`);
  if (geometry.crossSection !== "round") throw new Error("only round cross-sections are supported yet");
  const maxTurn_rad = options.maxTurn_rad ?? DEFAULT_MAX_TURN_RAD;

  // Unit circle, tabulated once. Ring vertex j sits at cos * N + sin * B.
  const circle = new Float64Array(2 * sides);
  for (let j = 0; j < sides; j++) {
    const [s, c] = sinCos((2 * Math.PI * j) / sides);
    circle[2 * j] = c;
    circle[2 * j + 1] = s;
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const groups: { path: number; start: number; count: number }[] = [];

  geometry.paths.forEach((path, pathIndex) => {
    const start = indices.length;
    sweepTube(samplePath(path, { maxTurn_rad }), sides, circle, positions, normals, indices);
    groups.push({ path: pathIndex, start, count: indices.length - start });
  });

  return {
    vertexCount: positions.length / 3,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint32Array.from(indices),
    groups,
  };
}

function sweepTube(samples: PathSamples, sides: number, circle: Float64Array, positions: number[], normals: number[], indices: number[]): void {
  const { count, s_mm, positions: P, tangents: T, normals: N, binormals: B, radii_mm: R } = samples;
  if (count < 2) throw new Error("a tube needs at least two samples");
  const vertexCount = () => positions.length / 3;

  /** Whether sample i is the near side of a radius step, with its far side at sample i + 1. */
  const stepAfter = (i: number): boolean => i + 1 < count && s_mm[i + 1]! === s_mm[i]!;

  /**
   * Slope of the radius just after sample i. At the last sample, and at the
   * near side of a step, there is nothing just after, so it is the slope just before.
   */
  const slope = (i: number): number => {
    const a = stepAfter(i) ? i - 1 : Math.min(i, count - 2);
    return (R[a + 1]! - R[a]!) / (s_mm[a + 1]! - s_mm[a]!);
  };

  /**
   * Adds the ring of vertices at sample i and returns the index of its first vertex.
   * `flat` gives every vertex the same normal, for an end cap: +1 along the tangent, -1 against it.
   */
  const ring = (i: number, flat: 0 | 1 | -1): number => {
    const first = vertexCount();
    const r = R[i]!;
    const dr = slope(i);
    for (let j = 0; j < sides; j++) {
      const c = circle[2 * j]!;
      const s = circle[2 * j + 1]!;
      const radial = [0, 1, 2].map((k) => c * N[3 * i + k]! + s * B[3 * i + k]!);
      for (let k = 0; k < 3; k++) positions.push(P[3 * i + k]! + r * radial[k]!);
      if (flat !== 0) {
        for (let k = 0; k < 3; k++) normals.push(flat * T[3 * i + k]!);
      } else {
        // On a taper the surface leans, so the normal tips along the tangent by the slope.
        const scale = 1 / Math.sqrt(1 + dr * dr);
        for (let k = 0; k < 3; k++) normals.push((radial[k]! - dr * T[3 * i + k]!) * scale);
      }
    }
    return first;
  };

  /** Adds one vertex on the centerline at sample i. */
  const center = (i: number, flat: 1 | -1): number => {
    const index = vertexCount();
    for (let k = 0; k < 3; k++) positions.push(P[3 * i + k]!);
    for (let k = 0; k < 3; k++) normals.push(flat * T[3 * i + k]!);
    return index;
  };

  // Cap at the start of the path, facing back along it.
  if (R[0]! > 0) {
    const hub = center(0, -1);
    const rim = ring(0, -1);
    for (let j = 0; j < sides; j++) indices.push(hub, rim + ((j + 1) % sides), rim + j);
  }

  /**
   * Joins two rings with a band of triangles. The same winding serves the
   * wall of the tube, where the rings are apart, and a shoulder, where they
   * share a centre: the band then faces forward if it narrows and backward
   * if it widens, which is toward the thinner side either way.
   */
  const band = (from: number, to: number, toAPoint: boolean): void => {
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      indices.push(from + j, from + j1, to + j);
      // A ring that has collapsed onto the centerline takes one triangle per side, and no zero-area ones.
      if (!toAPoint) indices.push(from + j1, to + j1, to + j);
    }
  };

  let previous = ring(0, 0);
  for (let i = 1; i < count; i++) {
    if (stepAfter(i - 1)) {
      // A step in radius: a flat shoulder between the two radii, with normals facing the thinner side.
      const facing = R[i - 1]! > R[i]! ? 1 : -1;
      band(ring(i - 1, facing), ring(i, facing), false);
      previous = ring(i, 0);
    } else {
      const current = ring(i, 0);
      band(previous, current, R[i]! === 0);
      previous = current;
    }
  }

  // Cap at the end, unless the path already tapered to a point there.
  if (R[count - 1]! > 0) {
    const hub = center(count - 1, 1);
    const rim = ring(count - 1, 1);
    for (let j = 0; j < sides; j++) indices.push(hub, rim + j, rim + ((j + 1) % sides));
  }
}
