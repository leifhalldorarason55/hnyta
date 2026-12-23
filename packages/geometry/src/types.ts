/**
 * Plain-data shapes returned by this package. No classes and no rendering
 * types: a renderer reads the typed arrays and builds whatever it needs.
 * What only one operation returns stands with its generator: a bead's
 * geometry in bead.ts, a wire's tube, WireGeometry, in wire.ts, a body's
 * shell, ShellGeometry, in shell.ts, and fibers, FiberSet, in fibers.ts, for
 * the operations that make them.
 *
 * COORDINATES (right-handed, millimetres)
 * - The origin is station 0 on the armature's axis: just behind the hook eye,
 *   or at the front end of a tube.
 * - +X runs rearward along the tying zone, so station u sits at (u * L, 0, 0)
 *   where L is the tying length.
 * - +Y points away from the hook point ("up" in the vise). A single hook's
 *   point is at y = -gap, in the plane z = 0. So is a treble's first point.
 *   A double's two points sit at equal angles either side of the plane z = 0,
 *   each gap_mm from the shank's axis. A hex tube has one flat facing +Y.
 * - +Z = X x Y. A right-handed tier, who has the eye on the right, looks at
 *   the fly from -Z.
 *
 * FRAMES
 * - Every point on a path has a frame: tangent T (toward increasing arc
 *   length), normal N and binormal B = T x N. The frame is rotation-minimizing
 *   (parallel transport), anchored with N = +Y on the tying zone. A path that
 *   branches off another starts with the frame its parent has at that place.
 * - A point on a round surface of radius R around the path is
 *   P + R * (cos(a) * N + sin(a) * B); on a hex tube, or on thread laid on
 *   one, the surface is a rounded hexagon instead (RadiusProfile). On the
 *   tying zone, increasing `a` goes over the top and away from the tier,
 *   which is the schema's "standard" wrap sense. A thread wrap always goes
 *   round that way, and a wire wrap does unless its step says "counter".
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
   * pairs joined by straight lines. Arc lengths never decrease, and every knot
   * lies exactly on a joint between two segments or at an end of the path,
   * because sampling and meshing read the radius only there.
   *
   * Two knots at one arc length are a step: the radius before it, then the
   * radius after it. That is how a shank thicker than its wire meets the eye
   * and the bend. A step sits on a joint inside the path, changes the radius,
   * and has more than zero on both sides.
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

/** What every armature's geometry carries. */
interface GeometryBase {
  /** paths[tyingZone.path] carries the tying zone. Read every path; do not assume there is only one. */
  readonly paths: readonly Path[];
  readonly tyingZone: TyingZone;
  /**
   * Radius of the bare armature in the tying zone. Equals the schema's
   * armatureRadius_mm(). On a hex tube this is the radius of its corners.
   */
  readonly bareRadius_mm: number;
}

/** A hook with one, two or three points, drawn as round wire. */
export interface HookGeometry extends GeometryBase {
  readonly kind: "hook";
  readonly crossSection: "round";
}

/**
 * A tube: one straight path, drawn hollow. The outside is round, or a regular
 * hexagon with one flat facing +Y. The bore is round and on the path.
 */
export interface TubeGeometry extends GeometryBase {
  readonly kind: "tube";
  readonly crossSection: "round" | "hex";
  /** Radius of the hole along the tube's axis: half the schema's bore_mm. */
  readonly boreRadius_mm: number;
}

export type ArmatureGeometry = HookGeometry | TubeGeometry;

/**
 * A path sampled into frames, as a struct of arrays. Vectors take 3 numbers per sample.
 *
 * Arc length never decreases from one sample to the next. Two neighbouring
 * samples share an arc length only where the radius steps. They then share
 * their position and frame too. The first carries the radius before the step
 * and belongs to the segment that ends there, and the second carries the
 * radius after it and belongs to the segment that starts there.
 */
export interface PathSamples {
  readonly count: number;
  readonly s_mm: Float64Array;
  readonly positions: Float64Array;
  readonly tangents: Float64Array;
  readonly normals: Float64Array;
  readonly binormals: Float64Array;
  readonly radii_mm: Float64Array;
  /** Index of the segment each sample lies on. A sample on a joint belongs to the segment that starts there, except the first of the two at a step. */
  readonly segments: Uint32Array;
}

/**
 * The surface around the tying zone that layers stack on, sampled at evenly
 * spaced stations: entry i of each array is at station i / (length - 1). This
 * is the height field of docs/ARCHITECTURE.md, section 5.
 *
 * Every cross-section is a regular hexagon with rounded corners and one flat
 * on top (+Y): the points within `f` of a sharp hexagon whose corners are at
 * `R - f` from the axis, where `R` is `radii_mm[i]` and `f` is
 * `cornerRadii_mm[i]`, with 0 <= f <= R.
 * - A round surface (a hook, a round tube, a dubbed body) has f = R: the
 *   hexagon shrinks to a point and the section is a circle of radius R.
 * - A bare hex tube has f = 0: a sharp hexagon with its corners at R.
 * - A thread layer of thickness t adds t to both, which gives exactly the
 *   points within t of the surface below it. So thread follows a hex tube's
 *   flats, and its corners round off a little more with each layer.
 * - A coil of wire of diameter d leaves a round surface, f = R, at the
 *   height of its crests: d above the highest point under it nearby. The
 *   valleys between its turns are not recorded (wire.ts, W5).
 * - A body shell leaves a round surface, f = R, at its own radius: its
 *   profile's, or what is under it where that is higher (shell.ts, S5).
 * - A tail leaves a round surface as high as the thread that pins it is over
 *   the fibers: a fiber and a thread's thickness over the highest point under
 *   them (tail.ts, T6). Below, where there are no fibers, it lies lower. The
 *   fibers wound on a body shell are not recorded: they lie in its surface
 *   and up to MAX_OVER_SHELL_MM over it (winding.ts, A3).
 * - A wire that is tied in leaves one as high as the thread that binds it is
 *   under the hook, and a rib one at the wire's outside: the height of its
 *   crests, as a coil's (wiretie.ts, E6; rib.ts, R6).
 * - A bead leaves a round surface too, the sphere between its rims. Nothing
 *   is wound on it, which the profile alone does not say: the bead reports
 *   that beside it (bead.ts, `keepOut` and `bore`).
 * Its flats lie at (R - f) * sqrt(3) / 2 + f from the axis and are R - f long.
 */
export interface RadiusProfile {
  /** Distance from the axis to the farthest point of the section: a hex's corners, or a circle's radius. */
  readonly radii_mm: Float64Array;
  /** Radius of the rounding of the section's six corners. Equal to `radii_mm` where the section is round. */
  readonly cornerRadii_mm: Float64Array;
}

/**
 * Triangle mesh buffers, ready to hand to any renderer. The buffers are
 * Float32: a wire, shank or tube wall thinner than about a ten-millionth of
 * the armature's size can collapse in them into triangles with no area, or
 * into slivers that face the wrong way.
 */
export interface Mesh {
  readonly vertexCount: number;
  /** 3 per vertex, millimetres. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length, pointing out of the surface. */
  readonly normals: Float32Array;
  /** Triangles, counter-clockwise when seen from outside. */
  readonly indices: Uint32Array;
  /**
   * One contiguous range of `indices` per path, in path order. Each range is a
   * closed surface on its own. The surfaces of a double's or treble's paths
   * run through each other where they leave the shank. A bead's mesh is one
   * closed surface in one group, whose `path` is the path the bead is seated
   * on (bead.ts).
   */
  readonly groups: readonly { readonly path: number; readonly start: number; readonly count: number }[];
}

/**
 * A ribbon of thread, ready to hand to any renderer: one sheet of triangles on
 * the outer face of the thread (wrap.ts). The buffers are Float32, as a mesh's
 * are.
 *
 * It is cut into cross-sections, in the order the thread goes on. Section k is
 * vertices 2k and 2k + 1: the edge toward station 0, then the edge toward
 * station 1, at the same point round the armature, with the same normal and
 * the same `u`. Segment k joins section k to section k + 1 with two triangles,
 * indices 6k to 6k + 5, and uses no other vertices. So the first 6k indices
 * draw the thread as far as section k. Section k's `u` is `u[2k]`, which
 * never falls as k rises: a search over it finds the segment where the thread
 * has got to, and `u` lets a renderer stop partway along that segment.
 *
 * A wire's tube is cut into sections in the same way, with more vertices to
 * a section and the same `u`: WireGeometry, in wire.ts. A body shell is cut
 * into rings, whose `u` goes with the way along the armature: ShellGeometry,
 * in shell.ts. Fibers are middle lines and not triangles: FiberSet, in
 * fibers.ts.
 */
export interface WrapGeometry {
  readonly vertexCount: number;
  /** 3 per vertex, millimetres, in the armature's coordinates. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length, pointing out of the thread. */
  readonly normals: Float32Array;
  /**
   * 1 per vertex: how far along the thread, 0 at the first section and 1 at
   * the last, by turns: the turns the thread has made before the section,
   * over all the step's turns (the wrap's totalTurns). Within a turn it goes
   * with the distance round the surface. Both edges of a section have the
   * same u. Never decreases.
   */
  readonly u: Float32Array;
  /** Triangles, counter-clockwise when seen from outside. */
  readonly indices: Uint32Array;
  readonly sectionCount: number;
  /** One less than sectionCount. */
  readonly segmentCount: number;
}
