/**
 * Plain-data shapes returned by this package. No classes and no rendering
 * types: a renderer reads the typed arrays and builds whatever it needs.
 *
 * COORDINATES (right-handed, millimetres)
 * - The origin is station 0 on the armature's axis: just behind the hook eye.
 * - +X runs rearward along the tying zone, so station u sits at (u * L, 0, 0)
 *   where L is the tying length.
 * - +Y points away from the hook point ("up" in the vise). A single hook's
 *   point is at y = -gap.
 * - +Z = X x Y. A right-handed tier, who has the eye on the right, looks at
 *   the fly from -Z.
 *
 * FRAMES
 * - Every point on a path has a frame: tangent T (toward increasing arc
 *   length), normal N and binormal B = T x N. The frame is rotation-minimizing
 *   (parallel transport), anchored with N = +Y on the tying zone.
 * - A point on a surface of radius R around the path is
 *   P + R * (cos(a) * N + sin(a) * B). On the tying zone, increasing `a` goes
 *   over the top and away from the tier, which is the schema's "standard"
 *   wrap sense.
 */
import type { Vec3 } from "./vec3";

/** Which part of the armature a segment belongs to. */
export type Part = "eye" | "shank" | "bend" | "point" | "tube";

export interface LineSegment {
  readonly kind: "line";
  readonly part: Part;
  readonly start: Vec3;
  /** Unit direction of travel. */
  readonly dir: Vec3;
  readonly length_mm: number;
}

/**
 * A circular arc. At angle a (0..sweep_rad) from its start:
 *   point   = center + radius_mm * (cos(a) * u + sin(a) * v)
 *   tangent = -sin(a) * u + cos(a) * v
 */
export interface ArcSegment {
  readonly kind: "arc";
  readonly part: Part;
  readonly center: Vec3;
  /** Unit vector from the centre to the start point. */
  readonly u: Vec3;
  /** Unit tangent at the start point. */
  readonly v: Vec3;
  /** u x v: the axis the arc turns about. */
  readonly axis: Vec3;
  readonly radius_mm: number;
  readonly sweep_rad: number;
  readonly length_mm: number;
}

export type Segment = LineSegment | ArcSegment;

/**
 * One centerline: straight lines and circular arcs joined tangent to tangent.
 * Because every piece has a closed-form length, arc length along a path is
 * exact, not looked up from samples.
 */
export interface Path {
  readonly segments: readonly Segment[];
  /** Arc length at the start of each segment, plus the total at the end (segments.length + 1 entries). */
  readonly starts_mm: Float64Array;
  /** The frame's normal at the start of each segment (3 numbers per segment). */
  readonly startNormals: Float64Array;
  readonly length_mm: number;
  /**
   * The bare radius of the wire or tube along the path, as [arc length, radius]
   * pairs joined by straight lines. Arc lengths strictly increase, and every
   * knot lies on a joint between two segments or at an end of the path, because
   * sampling and meshing read the radius only there. A step in radius (two knots
   * at one arc length) is not supported yet: it arrives with doubles and
   * trebles, whose shank is thicker than their bends.
   */
  readonly radiusKnots: readonly (readonly [s_mm: number, r_mm: number])[];
  /**
   * Where this path branches off another one, or null for a path that stands
   * alone. Single hooks and tubes have one path. Doubles and trebles add one
   * path per extra bend, leaving the first path at the rear of the tying zone.
   */
  readonly parent: { readonly path: number; readonly s_mm: number } | null;
}

export interface Frame {
  readonly position: Vec3;
  readonly tangent: Vec3;
  readonly normal: Vec3;
  readonly binormal: Vec3;
}

/** The span of a path that stations 0..1 cover. Always straight. */
export interface TyingZone {
  /** Index into `ArmatureGeometry.paths`. */
  readonly path: number;
  /** Arc length of station 0 on that path. */
  readonly start_mm: number;
  /** Distance from station 0 to station 1. Equals the schema's tyingLength_mm(). */
  readonly length_mm: number;
}

export interface ArmatureGeometry {
  readonly kind: "hook" | "tube";
  readonly crossSection: "round" | "hex";
  /** paths[tyingZone.path] carries the tying zone. Read every path; do not assume there is only one. */
  readonly paths: readonly Path[];
  readonly tyingZone: TyingZone;
  /** Radius of the bare armature in the tying zone. Equals the schema's armatureRadius_mm(). */
  readonly bareRadius_mm: number;
}

/** A path sampled into frames, as a struct of arrays. Vectors take 3 numbers per sample. */
export interface PathSamples {
  readonly count: number;
  readonly s_mm: Float64Array;
  readonly positions: Float64Array;
  readonly tangents: Float64Array;
  readonly normals: Float64Array;
  readonly binormals: Float64Array;
  readonly radii_mm: Float64Array;
  /** Index of the segment each sample lies on. A sample on a joint belongs to the segment that starts there. */
  readonly segments: Uint32Array;
}

/**
 * Radius of a surface around the tying zone, sampled at evenly spaced stations:
 * entry i is at station i / (radii_mm.length - 1). This is the height field
 * that layers stack on (docs/ARCHITECTURE.md, section 5).
 */
export interface RadiusProfile {
  readonly radii_mm: Float64Array;
}

/** Triangle mesh buffers, ready to hand to any renderer. */
export interface Mesh {
  readonly vertexCount: number;
  /** 3 per vertex, millimetres. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length, pointing out of the surface. */
  readonly normals: Float32Array;
  /** Triangles, counter-clockwise when seen from outside. */
  readonly indices: Uint32Array;
  /** One contiguous range of `indices` per path. */
  readonly groups: readonly { readonly path: number; readonly start: number; readonly count: number }[];
}
