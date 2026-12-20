/**
 * Turns an armature's paths into one triangle mesh. Plain typed arrays only.
 *
 * A hook's wire is swept along each of its paths as a solid rod, closed at
 * both ends. A tube is drawn hollow: an outside, a bore and a flat ring at
 * each end.
 *
 * Each path is its own closed surface and its own group. Where the paths of a
 * double or treble leave the shank together, their wires overlap instead of
 * being fused into one skin.
 *
 * VERTEX LAYOUT OF ONE PATH OF A HOOK, in order:
 * - start cap, unless the path starts at a point: one hub vertex, then a rim
 *   of `radialSegments` vertices;
 * - one ring of `radialSegments` vertices per sample;
 * - where the radius steps (two samples in one place), two more rings between
 *   those samples' rings: the shoulder's rim at the radius before the step,
 *   then its rim at the radius after;
 * - end cap, unless the path tapers to a point: a hub, then a rim.
 *
 * VERTEX LAYOUT OF A TUBE, in order:
 * - the outside: one rim per sample of the path. A round tube's rim is a ring
 *   of `radialSegments` vertices. A hex tube's rim runs face by face, starting
 *   with the face on top (+Y) and going around the way a ring does, each face
 *   from corner to corner with the face's own normal, so every corner is
 *   there twice;
 * - the bore: one ring per sample;
 * - the front end, facing back along the path: its outer edge, then its edge
 *   around the bore, one vertex per angle;
 * - the rear end, facing forward along it: the same.
 * The outside, the bore and both ends share their angles around the axis:
 * the bore's `radialSegments` and, on a hex tube, the six corners as well.
 */
import { DEFAULT_MAX_TURN_RAD, samplePath } from "./path";
import { sinCos } from "./trig";
import { HEX_FLATS_PER_CORNERS } from "./tube";
import type { ArmatureGeometry, Mesh, PathSamples, TubeGeometry } from "./types";

export interface MeshOptions {
  /**
   * Vertices around the wire, around a round tube and around a tube's bore.
   * Default 12. A hex tube's outside has its six flat faces whatever this is,
   * and its bore takes a vertex at each corner's angle as well, where it has
   * none there already.
   */
  readonly radialSegments?: number;
  /** Largest turn between two rings on an arc, in radians. Default pi / 24. */
  readonly maxTurn_rad?: number;
}

/** Builds the mesh of a bare armature. */
export function armatureMesh(geometry: ArmatureGeometry, options: MeshOptions = {}): Mesh {
  const sides = options.radialSegments ?? 12;
  if (!(Number.isInteger(sides) && sides >= 3)) throw new Error(`radialSegments must be a whole number of at least 3, got ${sides}`);
  const maxTurn_rad = options.maxTurn_rad ?? DEFAULT_MAX_TURN_RAD;
  if (geometry.kind === "tube") return hollowTube(geometry, sides, maxTurn_rad);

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
    sweepWire(samplePath(path, { maxTurn_rad }), sides, circle, positions, normals, indices);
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

function sweepWire(samples: PathSamples, sides: number, circle: Float64Array, positions: number[], normals: number[], indices: number[]): void {
  const { count, s_mm, positions: P, tangents: T, normals: N, binormals: B, radii_mm: R } = samples;
  if (count < 2) throw new Error("a wire needs at least two samples");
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
   * wire's surface, where the rings are apart, and a shoulder, where they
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

/* ------------------------------------------------------------------ */
/* Tubes                                                               */
/* ------------------------------------------------------------------ */

/**
 * One vertex of a rim around the axis. It sits at `at[0] * N + at[1] * B` from
 * the sample's position, in millimetres, and faces `facing[0] * N + facing[1] * B`.
 * The ends' vertices take their normal from the tangent instead (see `rimAt`),
 * so their `facing` is never read.
 */
interface RimVertex {
  readonly at: readonly [n_mm: number, b_mm: number];
  readonly facing: readonly [cos: number, sin: number];
}

/**
 * The mesh of a tube: a hollow prism swept along its one path. The outside is
 * round or hexagonal at `bareRadius_mm`, the bore round at `boreRadius_mm`,
 * and each end is a flat ring between the two.
 */
function hollowTube(geometry: TubeGeometry, sides: number, maxTurn_rad: number): Mesh {
  const path = geometry.paths[0];
  if (!path || geometry.paths.length !== 1) throw new Error(`a tube has one path, got ${geometry.paths.length}`);
  const R = geometry.bareRadius_mm;
  const r = geometry.boreRadius_mm;
  for (const [s_mm, r_mm] of path.radiusKnots) {
    if (r_mm !== R) throw new Error(`a tube keeps one radius from end to end, but its path has ${r_mm} mm at ${s_mm} mm where bareRadius_mm is ${R} mm`);
  }
  const hex = geometry.crossSection === "hex";
  // Where the outside comes nearest the axis: a round tube's radius, or the middle of a hex tube's flats.
  const nearest = hex ? R * HEX_FLATS_PER_CORNERS : R;
  if (!(r > 0 && r < nearest)) throw new Error(`boreRadius_mm (${r}) must be more than 0 and less than ${nearest} mm, or the ${geometry.crossSection} tube has no wall`);
  const samples = samplePath(path, { maxTurn_rad });

  // Angles around the axis, as whole steps of 1 / turn of a full turn: the bore's `sides` angles and, on a hex
  // tube, its six corners. Every rim below uses only these, so the outside, the bore and the ends meet edge to edge.
  const turn = hex ? 12 * sides : sides;
  const used = new Array<boolean>(turn).fill(false);
  for (let j = 0; j < sides; j++) used[(j * turn) / sides] = true;
  if (hex) for (let k = 0; k < 6; k++) used[((2 * k + 1) * turn) / 12] = true;
  const steps: number[] = [];
  used.forEach((isUsed, m) => {
    if (isUsed) steps.push(m);
  });
  const angle = new Map<number, readonly [cos: number, sin: number]>();
  for (const m of steps) {
    const [s, c] = sinCos((2 * Math.PI * m) / turn);
    angle.set(m, [c, s]);
  }

  /** How far the outside is from the axis at step m. A hex tube's corners are at R, and its flats nearer. */
  const outsideAt = (m: number): number => {
    if (!hex) return R;
    // Steps from the middle of the nearest face, whose outward normal lies at a whole multiple of 60 degrees.
    const fromMiddle = ((m + turn / 12) % (turn / 6)) - turn / 12;
    return nearest / sinCos((2 * Math.PI * fromMiddle) / turn)[1];
  };
  const placed = (m: number, radius: number): readonly [number, number] => {
    const [c, s] = angle.get(m)!;
    return [radius * c, radius * s];
  };

  // The outside's rim and the pairs of rim vertices its wall joins.
  const rim: RimVertex[] = [];
  const edges: [number, number][] = [];
  if (hex) {
    for (let face = 0; face < 6; face++) {
      const [ns, nc] = sinCos((2 * Math.PI * face) / 6);
      const middle = (face * turn) / 6;
      const first = rim.length;
      for (let d = -turn / 12; d <= turn / 12; d++) {
        const m = (middle + d + turn) % turn;
        if (!used[m]) continue;
        if (rim.length > first) edges.push([rim.length - 1, rim.length]);
        rim.push({ at: placed(m, outsideAt(m)), facing: [nc, ns] });
      }
    }
  } else {
    steps.forEach((m, j) => {
      rim.push({ at: placed(m, R), facing: angle.get(m)! });
      edges.push([j, (j + 1) % steps.length]);
    });
  }
  const bore: RimVertex[] = steps.map((m) => {
    const [c, s] = angle.get(m)!;
    return { at: [r * c, r * s], facing: [-c, -s] };
  });

  const { count, positions: P, tangents: T, normals: N, binormals: B } = samples;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  /** Adds a rim's vertices at sample i and returns the index of the first. `along` gives them all the normal along T times it instead of their own. */
  const rimAt = (i: number, vertices: readonly RimVertex[], along: 0 | 1 | -1): number => {
    const first = positions.length / 3;
    for (const { at, facing } of vertices) {
      for (let k = 0; k < 3; k++) positions.push(P[3 * i + k]! + at[0] * N[3 * i + k]! + at[1] * B[3 * i + k]!);
      for (let k = 0; k < 3; k++) normals.push(along === 0 ? facing[0] * N[3 * i + k]! + facing[1] * B[3 * i + k]! : along * T[3 * i + k]!);
    }
    return first;
  };

  // The outside, then the bore, each joined from one sample to the next. A band faces out of the tube's wall:
  // outward on the outside and toward the axis in the bore.
  const outside: number[] = [];
  for (let i = 0; i < count; i++) outside.push(rimAt(i, rim, 0));
  for (let i = 1; i < count; i++) {
    const [from, to] = [outside[i - 1]!, outside[i]!];
    for (const [a, b] of edges) indices.push(from + a, from + b, to + a, from + b, to + b, to + a);
  }
  const inside: number[] = [];
  for (let i = 0; i < count; i++) inside.push(rimAt(i, bore, 0));
  for (let i = 1; i < count; i++) {
    const [from, to] = [inside[i - 1]!, inside[i]!];
    for (let a = 0; a < steps.length; a++) {
      const b = (a + 1) % steps.length;
      indices.push(from + a, to + a, from + b, from + b, to + a, to + b);
    }
  }

  // The two ends: flat rings between the outside's edge and the bore's, facing away from the tube.
  const edge: RimVertex[] = steps.map((m) => ({ at: placed(m, outsideAt(m)), facing: [0, 0] }));
  for (const [i, facing] of [
    [0, -1],
    [count - 1, 1],
  ] as const) {
    const o = rimAt(i, edge, facing);
    const h = rimAt(i, bore, facing);
    for (let a = 0; a < steps.length; a++) {
      const b = (a + 1) % steps.length;
      if (facing === -1) indices.push(o + a, h + a, o + b, o + b, h + a, h + b);
      else indices.push(o + a, o + b, h + a, o + b, h + b, h + a);
    }
  }

  return {
    vertexCount: positions.length / 3,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint32Array.from(indices),
    groups: [{ path: 0, start: 0, count: indices.length }],
  };
}
