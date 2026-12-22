/**
 * Building and querying centerline paths made of lines and circular arcs.
 *
 * A path is drawn with a "pen": a position and a heading. `line` moves the pen
 * straight ahead and `arc` turns it about an axis, so each new segment starts
 * exactly where the previous one ended, pointing the same way. That is what
 * keeps every joint tangent-continuous.
 */
import { sinCos } from "./trig";
import type { ArcSegment, Frame, LineSegment, Part, Path, PathSamples, Segment } from "./types";
import { addScaled, combine, cross, dot, normalize, orthonormalize, scale, type Vec3 } from "./vec3";

/* ------------------------------------------------------------------ */
/* Drawing segments                                                    */
/* ------------------------------------------------------------------ */

export interface Pen {
  readonly position: Vec3;
  /** Unit heading. */
  readonly heading: Vec3;
}

export function line(pen: Pen, part: Part, length_mm: number): { segment: LineSegment; pen: Pen } {
  if (!(length_mm > 0)) throw new Error(`a line segment needs a positive length, got ${length_mm}`);
  const segment: LineSegment = { kind: "line", part, start: pen.position, dir: pen.heading, length_mm };
  return { segment, pen: { position: addScaled(pen.position, pen.heading, length_mm), heading: pen.heading } };
}

/**
 * Turns the pen about `axis` (a unit vector at right angles to the heading) by
 * `sweep_rad`, on a circle of `radius_mm`. The turn is right-handed about the
 * axis, so the centre lies toward axis x heading.
 */
export function arc(pen: Pen, part: Part, axis: Vec3, radius_mm: number, sweep_rad: number): { segment: ArcSegment; pen: Pen } {
  if (!(radius_mm > 0)) throw new Error(`an arc needs a positive radius, got ${radius_mm}`);
  if (!(sweep_rad > 0)) throw new Error(`an arc needs a positive sweep, got ${sweep_rad}`);
  const v = pen.heading;
  const toCenter = normalize(cross(axis, v));
  const u = scale(toCenter, -1);
  const segment: ArcSegment = {
    kind: "arc",
    part,
    center: addScaled(pen.position, toCenter, radius_mm),
    u,
    v,
    axis: cross(u, v),
    radius_mm,
    sweep_rad,
    length_mm: radius_mm * sweep_rad,
  };
  const end = evaluate(segment, segment.length_mm);
  return { segment, pen: { position: end.position, heading: end.tangent } };
}

/** Position and unit tangent at distance `x_mm` along a segment. */
export function evaluate(segment: Segment, x_mm: number): { position: Vec3; tangent: Vec3 } {
  if (segment.kind === "line") {
    // A copy, so that a caller who edits a frame cannot reach into the path.
    return { position: addScaled(segment.start, segment.dir, x_mm), tangent: [segment.dir[0], segment.dir[1], segment.dir[2]] };
  }
  const [s, c] = sinCos(x_mm / segment.radius_mm);
  return {
    position: addScaled(segment.center, combine(segment.u, c, segment.v, s), segment.radius_mm),
    tangent: combine(segment.u, -s, segment.v, c),
  };
}

/** The same segment travelled the other way. */
export function reverse(segment: Segment): Segment {
  if (segment.kind === "line") {
    return { ...segment, start: addScaled(segment.start, segment.dir, segment.length_mm), dir: scale(segment.dir, -1) };
  }
  const [s, c] = sinCos(segment.sweep_rad);
  const u = combine(segment.u, c, segment.v, s);
  const v = combine(segment.u, s, segment.v, -c);
  return { ...segment, u, v, axis: cross(u, v) };
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

/**
 * Carries a normal along a segment by parallel transport, from its start to
 * distance `x_mm` (negative to go backwards from the start).
 *
 * On a line the normal does not change. On an arc it rotates about the arc's
 * axis by the angle travelled, exactly as the tangent does. Its rate of change
 * is then parallel to the tangent, with no component about it, which is the
 * definition of a rotation-minimizing frame. So the frames here are exact, not
 * integrated step by step.
 */
function transport(segment: Segment, normal: Vec3, x_mm: number): Vec3 {
  if (segment.kind === "line") return normal;
  const [s, c] = sinCos(x_mm / segment.radius_mm);
  const { u, v, axis } = segment;
  const nu = dot(normal, u);
  const nv = dot(normal, v);
  const na = dot(normal, axis);
  // Rotate about `axis`: u -> c*u + s*v, v -> -s*u + c*v, axis stays.
  return [
    (nu * c - nv * s) * u[0] + (nu * s + nv * c) * v[0] + na * axis[0],
    (nu * c - nv * s) * u[1] + (nu * s + nv * c) * v[1] + na * axis[1],
    (nu * c - nv * s) * u[2] + (nu * s + nv * c) * v[2] + na * axis[2],
  ];
}

/**
 * Assembles a path and computes its frames.
 *
 * The frame is pinned on one segment (`anchor.segment`, normally the tying
 * zone) with the given normal and carried from there in both directions. A
 * hook's eye leaves the hook's plane, so a frame carried from the wire end
 * would arrive on the shank rolled by an amount that depends on the eye.
 * Pinning it on the shank keeps "up" the same for every armature, and leaves
 * that roll in the eye, where a round wire hides it.
 *
 * Two things are refused, because sampling and meshing could only draw them
 * wrongly:
 * - a segment so short that it adds nothing to the running arc length, which
 *   would give two samples at the same place without a step to explain them;
 * - radius knots that break the contract of `Path.radiusKnots`: off a joint,
 *   out of order, or a step that is not a clean pair of knots.
 *
 * A knot within rounding of a joint is moved onto the joint nearest to it, so
 * the knots a path carries always sit exactly on its joints.
 */
export function makePath(
  segments: readonly Segment[],
  anchor: { readonly segment: number; readonly normal: Vec3 },
  radiusKnots: readonly (readonly [number, number])[],
  parent: Path["parent"] = null,
): Path {
  const n = segments.length;
  const anchorSegment = segments[anchor.segment];
  if (!anchorSegment) throw new Error(`a path needs an anchor segment; ${anchor.segment} is not one of ${n}`);

  const starts_mm = new Float64Array(n + 1);
  segments.forEach((segment, i) => {
    starts_mm[i + 1] = starts_mm[i]! + segment.length_mm;
    if (!(starts_mm[i + 1]! > starts_mm[i]!)) {
      throw new Error(`segment ${i} (${segment.part}, ${segment.length_mm} mm) is too short to register on a path that is already ${starts_mm[i]} mm long`);
    }
  });

  if (radiusKnots.length === 0) throw new Error("a path needs at least one radius knot");
  const joints = radiusKnots.map(([s_mm, r_mm], i) => {
    if (!(r_mm >= 0)) throw new Error(`radius knot ${i} needs a radius of 0 or more, got ${r_mm}`);
    // The nearest joint, not the first one within rounding: two joints can lie closer together than the tolerance.
    let joint = 0;
    for (let j = 1; j <= n; j++) {
      if (Math.abs(starts_mm[j]! - s_mm) < Math.abs(starts_mm[joint]! - s_mm)) joint = j;
    }
    if (!(Math.abs(starts_mm[joint]! - s_mm) <= KNOT_TOLERANCE_MM)) {
      throw new Error(`radius knot ${i} is at ${s_mm} mm, which is not a joint between segments or an end of the path`);
    }
    return joint;
  });
  joints.forEach((joint, i) => {
    if (i === 0) return;
    if (joint < joints[i - 1]!) throw new Error(`radius knot ${i} is at ${radiusKnots[i]![0]} mm, before the knot ahead of it`);
    if (joint > joints[i - 1]!) return;
    // Two knots on one joint are a step: the radius before it, then the radius after it.
    const before = radiusKnots[i - 1]![1];
    const after = radiusKnots[i]![1];
    if (joints[i - 2] === joint) throw new Error(`radius knots ${i - 2} to ${i} all sit at ${radiusKnots[i]![0]} mm: a step is two knots, not three`);
    if (joint === 0 || joint === n) throw new Error(`radius knots ${i - 1} and ${i} make a step at an end of the path, where it has only one side`);
    if (before === after) throw new Error(`radius knots ${i - 1} and ${i} make a step that does not change the radius`);
    if (!(before > 0 && after > 0)) throw new Error(`radius knots ${i - 1} and ${i} make a step to or from radius 0: end the path there instead`);
  });
  const knots = radiusKnots.map(([, r_mm], i): readonly [number, number] => [starts_mm[joints[i]!]!, r_mm]);

  const startNormals = new Float64Array(3 * n);
  const write = (i: number, normal: Vec3) => startNormals.set(normal, 3 * i);

  let normal = orthonormalize(anchor.normal, evaluate(anchorSegment, 0).tangent);
  write(anchor.segment, normal);
  // Rearward: the normal at the end of one segment starts the next.
  for (let i = anchor.segment; i + 1 < n; i++) {
    const segment = segments[i]!;
    const next = segments[i + 1]!;
    normal = orthonormalize(transport(segment, normal, segment.length_mm), evaluate(next, 0).tangent);
    write(i + 1, normal);
  }
  // Frontward: undo each earlier segment's rotation to find the normal at its start.
  normal = orthonormalize(anchor.normal, evaluate(anchorSegment, 0).tangent);
  for (let i = anchor.segment - 1; i >= 0; i--) {
    const segment = segments[i]!;
    // `normal` is the normal at this segment's end. Travelling -length undoes the segment's rotation.
    normal = orthonormalize(transport(segment, normal, -segment.length_mm), evaluate(segment, 0).tangent);
    write(i, normal);
  }

  return { segments, starts_mm, startNormals, length_mm: starts_mm[n]!, radiusKnots: knots, parent };
}

/** How far a radius knot may sit from a joint and still count as on it. Rounding only: a millionth of a micron. */
const KNOT_TOLERANCE_MM = 1e-9;

/** Index of the segment that holds arc length `s_mm` (already clamped to the path). */
function segmentAt(path: Path, s_mm: number): number {
  const { starts_mm, segments } = path;
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts_mm[mid]! <= s_mm) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function frameOnSegment(path: Path, index: number, x_mm: number): Frame {
  const segment = path.segments[index]!;
  const { position, tangent } = evaluate(segment, x_mm);
  const start: Vec3 = [path.startNormals[3 * index]!, path.startNormals[3 * index + 1]!, path.startNormals[3 * index + 2]!];
  const normal = orthonormalize(transport(segment, start, x_mm), tangent);
  return { position, tangent, normal, binormal: cross(tangent, normal) };
}

/**
 * The frame at arc length `s_mm` along a path. Arc lengths outside the path
 * are clamped to its ends.
 */
export function frameAt(path: Path, s_mm: number): Frame {
  if (Number.isNaN(s_mm)) throw new Error("frameAt needs a number for the arc length");
  const s = clamp(s_mm, 0, path.length_mm);
  const index = segmentAt(path, s);
  return frameOnSegment(path, index, s - path.starts_mm[index]!);
}

/**
 * The frame at arc length `s_mm` along a path that is taken to run straight on
 * past both its ends: outside the path, the end's own frame moved along the
 * end's tangent by the distance past it. On the path it is `frameAt`, bit for
 * bit. This is how something is followed before it is on the armature, as a
 * bead is on its way to a hook's point (bead.ts, `slide`).
 */
export function frameBeyond(path: Path, s_mm: number): Frame {
  if (!Number.isFinite(s_mm)) throw new Error(`frameBeyond needs a finite number for the arc length, got ${s_mm}`);
  const frame = frameAt(path, s_mm);
  const past_mm = s_mm < 0 ? s_mm : s_mm > path.length_mm ? s_mm - path.length_mm : 0;
  return past_mm === 0 ? frame : { ...frame, position: addScaled(frame.position, frame.tangent, past_mm) };
}

/** Which of a step's two radii to read: the one just short of it, or the one just past it. */
export type RadiusSide = "before" | "after";

/**
 * The bare radius of the wire or tube at arc length `s_mm`, from the path's
 * radius knots. Before the first knot and after the last, the radius is theirs.
 *
 * Exactly on a step the radius has two values. `side` picks one: "after"
 * (the default) is the radius just past the step, "before" the radius just
 * short of it. Anywhere else the two sides agree.
 *
 * A hook's tying zone can start and end on a step, so at station 1 the
 * default reads the wire behind the shank, not the shank. For the radius of
 * the tying zone itself, use `ArmatureGeometry.bareRadius_mm` or the profile.
 */
export function radiusAlongPath(path: Path, s_mm: number, side: RadiusSide = "after"): number {
  if (Number.isNaN(s_mm)) throw new Error("radiusAlongPath needs a number for the arc length");
  const knots = path.radiusKnots;
  const first = knots[0];
  const last = knots[knots.length - 1];
  if (!first || !last) throw new Error("a path needs at least one radius knot");
  if (s_mm < first[0]) return first[1];
  if (s_mm > last[0]) return last[1];
  // The last knot at or before s_mm: of a step's two knots, the one after it. A step may be a path's first
  // or last pair of knots, so this looks at every knot, the two ends included.
  let i = knots.length - 1;
  while (i > 0 && knots[i]![0] > s_mm) i--;
  if (knots[i]![0] === s_mm) {
    // On a knot. On a step, the knot ahead of this one shares its arc length and holds the radius before.
    return side === "before" && i > 0 && knots[i - 1]![0] === s_mm ? knots[i - 1]![1] : knots[i]![1];
  }
  // Strictly between knot i and the next one, so s1 > s0 below.
  const [s0, r0] = knots[i]!;
  const [s1, r1] = knots[i + 1]!;
  return r0 + ((r1 - r0) * (s_mm - s0)) / (s1 - s0);
}

/** Whether the radius steps at the joint where segment `index` starts. */
function stepsAtJoint(path: Path, index: number): boolean {
  const s = path.starts_mm[index]!;
  return radiusAlongPath(path, s, "before") !== radiusAlongPath(path, s, "after");
}

/* ------------------------------------------------------------------ */
/* Sampling                                                            */
/* ------------------------------------------------------------------ */

export interface SampleOptions {
  /** Largest turn between two samples on an arc, in radians. Default pi / 24 (7.5 degrees). */
  readonly maxTurn_rad?: number;
}

export const DEFAULT_MAX_TURN_RAD = Math.PI / 24;

/**
 * Samples a path into frames. Every joint between segments is a sample. A
 * line gets no samples between its ends, and an arc is split evenly so that
 * no step turns more than `maxTurn_rad`. With the default, the straight chord
 * between two samples on an arc is about 0.07 percent shorter than the arc it
 * spans (the step angle squared, over 24).
 *
 * The radius is read at the samples and nowhere else, which is why
 * `makePath` insists that every radius knot lies on a joint. A joint where the
 * radius steps gets two samples in the same place: see `PathSamples`.
 */
export function samplePath(path: Path, options: SampleOptions = {}): PathSamples {
  const maxTurn = options.maxTurn_rad ?? DEFAULT_MAX_TURN_RAD;
  if (!(maxTurn > 0)) throw new Error(`maxTurn_rad must be positive, got ${maxTurn}`);

  const steps = path.segments.map((segment) => (segment.kind === "line" ? 1 : Math.max(1, Math.ceil(segment.sweep_rad / maxTurn - 1e-9))));
  const radiusSteps = path.segments.map((_, index) => index > 0 && stepsAtJoint(path, index));
  const count = steps.reduce((sum, k) => sum + k, 0) + 1 + radiusSteps.filter(Boolean).length;

  const out: PathSamples = {
    count,
    s_mm: new Float64Array(count),
    positions: new Float64Array(3 * count),
    tangents: new Float64Array(3 * count),
    normals: new Float64Array(3 * count),
    binormals: new Float64Array(3 * count),
    radii_mm: new Float64Array(count),
    segments: new Uint32Array(count),
  };

  let at = 0;
  const put = (index: number, x_mm: number) => {
    const frame = frameOnSegment(path, index, x_mm);
    const s = path.starts_mm[index]! + x_mm;
    // Two samples may share an arc length only at a step, which putBefore writes. Anywhere else it would
    // read as a step that is not there.
    if (at > 0 && !(s > out.s_mm[at - 1]!)) {
      throw new Error(`segment ${index} (${path.segments[index]!.part}, ${path.segments[index]!.length_mm} mm) is too short to sample this finely: two samples would fall on ${s} mm`);
    }
    out.s_mm[at] = s;
    out.positions.set(frame.position, 3 * at);
    out.tangents.set(frame.tangent, 3 * at);
    out.normals.set(frame.normal, 3 * at);
    out.binormals.set(frame.binormal, 3 * at);
    out.radii_mm[at] = radiusAlongPath(path, s);
    out.segments[at] = index;
    at += 1;
  };
  /** Repeats the sample just written as the near side of a step: same place and frame, the radius before, the segment that ends there. */
  const putBefore = (index: number) => {
    for (const key of ["positions", "tangents", "normals", "binormals"] as const) out[key].copyWithin(3 * at, 3 * (at - 1), 3 * at);
    out.s_mm[at] = out.s_mm[at - 1]!;
    out.radii_mm[at] = out.radii_mm[at - 1]!;
    out.segments[at] = index;
    out.radii_mm[at - 1] = radiusAlongPath(path, out.s_mm[at]!, "before");
    out.segments[at - 1] = index - 1;
    at += 1;
  };

  path.segments.forEach((segment, index) => {
    const k = steps[index]!;
    // Distances are index * length / k, never a running sum, so rounding cannot build up.
    for (let j = 0; j < k; j++) {
      put(index, (segment.length_mm * j) / k);
      if (j === 0 && radiusSteps[index]) putBefore(index);
    }
  });
  const lastIndex = path.segments.length - 1;
  put(lastIndex, path.segments[lastIndex]!.length_mm);
  // The final sample sits exactly on the path's end, whatever the rounding above.
  out.s_mm[count - 1] = path.length_mm;
  out.radii_mm[count - 1] = radiusAlongPath(path, path.length_mm);

  return out;
}
