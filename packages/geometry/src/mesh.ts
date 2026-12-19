/**
 * Turns an armature's paths into one triangle mesh: a tube swept along each
 * path, closed at both ends. Plain typed arrays only.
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

  /** Slope of the radius just after sample i (or just before it, at the last sample). */
  const slope = (i: number): number => {
    const a = Math.min(i, count - 2);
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

  let previous = ring(0, 0);
  for (let i = 1; i < count; i++) {
    const current = ring(i, 0);
    const closesToAPoint = R[i]! === 0;
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      if (closesToAPoint) {
        // The ring has collapsed onto the centerline: one triangle per side, no zero-area ones.
        indices.push(previous + j, previous + j1, current + j);
      } else {
        indices.push(previous + j, previous + j1, current + j);
        indices.push(previous + j1, current + j1, current + j);
      }
    }
    previous = current;
  }

  // Cap at the end, unless the path already tapered to a point there.
  if (R[count - 1]! > 0) {
    const hub = center(count - 1, 1);
    const rim = ring(count - 1, 1);
    for (let j = 0; j < sides; j++) indices.push(hub, rim + j, rim + ((j + 1) % sides));
  }
}
