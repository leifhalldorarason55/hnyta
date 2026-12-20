/**
 * The centerline of a hook, built from an armature library entry.
 *
 * One tangent-continuous curve of lines and circular arcs, in this order:
 *   eye ring -> neck -> eye fillet -> shank -> bend (two arcs) -> spear -> point
 * A double or treble has one such curve, plus one more bend, spear and point
 * for each further hook point, branching off where the shank ends.
 *
 * HOW THE SCHEMA FIELDS ARE READ
 * The schema names these fields but does not say how they are measured. The
 * readings below are this package's working assumptions until the owner
 * confirms them and real hooks are measured (docs/DECISIONS.md, Open item 7).
 * - shankLength_mm: the straight shank, from behind the eye (station 0) to the
 *   start of the bend (station 1). This one the schema does define.
 * - gap_mm: from the shank's centerline to the point's centerline, at right
 *   angles to the shank. On a double or treble it is measured in each bend's
 *   own plane, from the shank's axis to that bend's point.
 * - wire_mm: wire diameter of the eye, of every bend and of every point, and
 *   of the shank too unless shankDia_mm says otherwise.
 * - shankDia_mm: diameter of the shank between station 0 and station 1, on a
 *   hook with any number of points. The shank is drawn as one round rod of
 *   that diameter, with a flat shoulder at each end where it meets the wire.
 *   The schema takes the same number as the bare diameter of the tying zone.
 *   A value below wire_mm is drawn as given: a shank thinner than its wire.
 * - points: 1, 2 or 3 bends, each a copy of the same bend turned about the
 *   shank's axis. Every bend starts on the shank's axis where the shank ends,
 *   so near the shank the wires of a double or treble run through each other
 *   before they part. A treble has one bend straight down and the other two
 *   120 degrees to either side of it.
 * - pointSpread_deg: on a double, the angle between the planes of its two
 *   bends, half to either side of straight down. Without it the double gets
 *   `HookShape.defaultPointSpread_deg`. It is ignored on other hooks, as the
 *   schema's own warning says.
 * - eyeOD_mm: outside diameter of the eye ring, wire included. It must be more
 *   than two wire diameters, or the eye would have no hole.
 * - eye.type and eye.angle_deg: the eye tilts in the plane a one-point hook
 *   lies in (z = 0), toward the point for "down" and away from it for "up".
 *   On a double that plane runs midway between the two bends. "straight"
 *   ignores the angle.
 * - bend.type: see `HookShape.bends`.
 * - bend.throatDepthRatio: throat = ratio x gap, measured along the shank from
 *   the rearmost point of the bend forward to the tip of the point. The
 *   straight spear after the bend is never shorter than one wire diameter, so
 *   a throat shorter than the bend's own depth plus one wire diameter is
 *   lengthened to that.
 * - pointLengthRatio: the tapered part of the point = ratio x gap, measured
 *   back from the tip. The taper is never longer than the straight spear, so
 *   a larger value is cut to the spear and has no further effect.
 * - barb: not drawn. The schema gives it no size.
 *
 * Every arc of the centerline must have a radius larger than half the wire,
 * or the wire's surface would fold through itself on the inside of the turn.
 * The point must clear a shank thicker than the wire wherever it reaches beside
 * it, and a double's two points must clear each other. A hook that breaks any
 * of these is refused with an error that names the fields.
 */
import type { Armature } from "@hnyta/schema";
import { arc, line, makePath, reverse, type Pen } from "./path";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { Path, Segment, TyingZone } from "./types";
import { cross, scale, type Vec3 } from "./vec3";

type HookArmature = Extract<Armature, { kind: "hook" }>;

/**
 * Shape numbers the armature library does not carry. Every value here is a
 * placeholder chosen to look right, not a measurement.
 */
export interface HookShape {
  /** Radius of the small arc where the wire turns toward a down or up eye, in wire diameters. */
  readonly eyeFilletPerWire: number;
  /** Eye tilt used when a down or up eye gives no angle_deg. */
  readonly defaultEyeAngle_deg: number;
  /** Used when bend.throatDepthRatio is absent. */
  readonly defaultThroatDepthRatio: number;
  /** Used when pointLengthRatio is absent. */
  readonly defaultPointLengthRatio: number;
  /** Angle between the two bends of a double that gives no pointSpread_deg. */
  readonly defaultPointSpread_deg: number;
  /**
   * Each bend is two tangent arcs that together turn the wire through 180
   * degrees. The first turns `firstArc_deg` on a radius `radiusRatio` times the
   * second's. The radii are then solved so the bend closes the gap exactly.
   * Round is a semicircle; sproat and limerick start wide and tighten toward
   * the point.
   */
  readonly bends: Readonly<Record<HookArmature["bend"]["type"], { readonly firstArc_deg: number; readonly radiusRatio: number }>>;
}

export const HOOK_SHAPE_PLACEHOLDERS: HookShape = Object.freeze({
  eyeFilletPerWire: 1.5,
  defaultEyeAngle_deg: 30,
  defaultThroatDepthRatio: 1.0,
  defaultPointLengthRatio: 0.35,
  defaultPointSpread_deg: 60,
  bends: Object.freeze({
    round: Object.freeze({ firstArc_deg: 90, radiusRatio: 1 }),
    sproat: Object.freeze({ firstArc_deg: 90, radiusRatio: 1.5 }),
    limerick: Object.freeze({ firstArc_deg: 75, radiusRatio: 3 }),
  }),
});

// Frozen, and never handed out: every vector that leaves this module is a fresh array.
const X: Vec3 = Object.freeze([1, 0, 0] as const);
const Y: Vec3 = Object.freeze([0, 1, 0] as const);
const Z: Vec3 = Object.freeze([0, 0, 1] as const);

/** The two radii of a bend that turns 180 degrees and drops exactly `gap_mm`. */
export function bendRadii(gap_mm: number, firstArc_deg: number, radiusRatio: number): { r1_mm: number; r2_mm: number } {
  if (!(firstArc_deg > 0 && firstArc_deg < 180)) throw new Error(`firstArc_deg must be between 0 and 180, got ${firstArc_deg}`);
  if (!(radiusRatio > 0)) throw new Error(`radiusRatio must be positive, got ${radiusRatio}`);
  const c = sinCos(firstArc_deg * DEG_TO_RAD)[1];
  // Drop of arc 1 is r1 * (1 - c) and of arc 2 is r2 * (1 + c); together they equal the gap.
  const r2_mm = gap_mm / (radiusRatio * (1 - c) + 1 + c);
  return { r1_mm: radiusRatio * r2_mm, r2_mm };
}

/** Turns a vector about the shank's axis (+X) by the angle whose sine and cosine are given. */
const turned = (v: Vec3, s: number, c: number): Vec3 => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];

/** Turns a whole segment about the shank's axis. The axis runs through the origin, so points and directions turn alike. */
function turnedSegment(segment: Segment, s: number, c: number): Segment {
  if (segment.kind === "line") return { ...segment, start: turned(segment.start, s, c), dir: turned(segment.dir, s, c) };
  return { ...segment, center: turned(segment.center, s, c), u: turned(segment.u, s, c), v: turned(segment.v, s, c), axis: turned(segment.axis, s, c) };
}

/**
 * A number the hook may leave out, with the name an error gives it: the field when the hook gives it, otherwise the
 * placeholder used in its place. Left out means undefined or null, as `??` reads it.
 */
function orPlaceholder(given: number | undefined, field: string, placeholder: string, fallback: number): { value: number; name: string } {
  return given == null ? { value: fallback, name: `${placeholder} (${fallback}), used because ${field} is not given,` } : { value: given, name: `${field} (${given})` };
}

/** A double's spread, from pointSpread_deg or the placeholder. */
function spreadOf(armature: HookArmature, shape: HookShape): { value: number; name: string } {
  return orPlaceholder(armature.pointSpread_deg, "pointSpread_deg", "HookShape.defaultPointSpread_deg", shape.defaultPointSpread_deg);
}

/**
 * An unparsed value as an error shows it, never as one of the values it is refused for: a string in quotes, so "2"
 * does not read as 2, a bigint with its n, an object as JSON where JSON can write it out and by its kind where not,
 * and anything else as String gives it.
 */
function shown(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "object" && value !== null) {
    let json: string | undefined;
    try {
      json = JSON.stringify(value);
    } catch {
      json = undefined;
    }
    return json ?? Object.prototype.toString.call(value);
  }
  return String(value);
}

/**
 * Where each bend of a hook sits around the shank, as an angle in degrees
 * from straight down (-Y). A positive angle swings the bend toward the tier's
 * side (-Z). The first entry is the bend that `paths[0]` carries: the one
 * straight down where there is one, and a double's bend on the tier's side.
 */
export function bendAngles_deg(armature: HookArmature, shape: HookShape = HOOK_SHAPE_PLACEHOLDERS): readonly number[] {
  if (armature.points === 1) return [0];
  if (armature.points === 2) {
    const spread = spreadOf(armature, shape);
    if (!(spread.value > 0 && spread.value <= 180)) throw new Error(`${spread.name} must be more than 0 and at most 180 degrees`);
    return [spread.value / 2, -spread.value / 2];
  }
  // The schema allows only 1, 2 and 3. Anything else reached here without being parsed.
  if (armature.points !== 3) throw new Error(`a hook has 1, 2 or 3 points, got ${shown(armature.points)}`);
  return [0, 120, -120];
}

/**
 * Builds the paths of a hook and its tying zone.
 *
 * `paths[0]` runs from the wire's end in the eye, along the shank and around
 * the first bend to the tip of its point. A double or treble adds one path per
 * further bend, from the rear of the shank to the tip of that bend's point.
 */
export function buildHook(armature: HookArmature, size: string, shape: HookShape = HOOK_SHAPE_PLACEHOLDERS): { paths: Path[]; tyingZone: TyingZone } {
  // An own-property check: "constructor" and the like are not sizes.
  const dims = Object.hasOwn(armature.sizes, size) ? armature.sizes[size] : undefined;
  if (!dims) throw new Error(`hook has no size "${size}"`);
  const { shankLength_mm: shank, gap_mm: gap, wire_mm: wire, eyeOD_mm: eyeOD } = dims;
  const radius = wire / 2;
  const shankRadius = (dims.shankDia_mm ?? wire) / 2;
  const ringRadius = (eyeOD - wire) / 2;
  if (!(ringRadius > radius)) throw new Error(`eyeOD_mm (${eyeOD}) must be more than twice wire_mm (${wire}), or the eye has no hole`);
  const filletRadius = shape.eyeFilletPerWire * wire;
  if (!(filletRadius > radius)) throw new Error(`eyeFilletPerWire must be more than 0.5, got ${shape.eyeFilletPerWire}`);
  const angles_deg = bendAngles_deg(armature, shape);

  /* ---- Eye, drawn frontward from station 0 and reversed afterwards ---- */
  const eye: Segment[] = [];
  let pen: Pen = { position: [0, 0, 0], heading: scale(X, -1) };

  const tilt_deg = armature.eye.type === "straight" ? 0 : (armature.eye.angle_deg ?? shape.defaultEyeAngle_deg);
  if (tilt_deg > 0) {
    // Down eyes turn toward the point (-Y), up eyes away from it.
    const toward = armature.eye.type === "down" ? scale(Y, -1) : Y;
    const step = arc(pen, "eye", cross(pen.heading, toward), filletRadius, tilt_deg * DEG_TO_RAD);
    eye.push(step.segment);
    pen = step.pen;
  }
  // The ring lies in the plane of the wire's heading and Z, at right angles to
  // the hook's plane, as on a real ring eye. A 60 degree neck on the ring's own
  // radius swings the wire aside so the ring, which then turns the other way
  // through 300 degrees, sits centred on the wire's line and its end comes back
  // beside the neck. The end's centerline stops (sqrt(3) - 1) ring radii from
  // the neck's. So the wire's end sinks a little into the neck when eyeOD is
  // under about 3.73 wire diameters, as on the hooks in content, and stands off
  // it, leaving the eye slightly open, above that. A placeholder like the rest.
  const neckAxis = cross(pen.heading, scale(Z, -1));
  const neck = arc(pen, "eye", neckAxis, ringRadius, 60 * DEG_TO_RAD);
  const ring = arc(neck.pen, "eye", scale(neckAxis, -1), ringRadius, 300 * DEG_TO_RAD);
  eye.push(neck.segment, ring.segment);

  const front: Segment[] = eye.reverse().map(reverse);
  const shankIndex = front.length;

  /* ---- Shank, drawn rearward from station 0 ---- */
  pen = { position: [0, 0, 0], heading: [1, 0, 0] };
  const shankLine = line(pen, "shank", shank);
  front.push(shankLine.segment);
  pen = shankLine.pen;

  /* ---- One bend with its spear and point, drawn straight below the shank ---- */
  const rear: Segment[] = [];
  const draw = (step: { segment: Segment; pen: Pen }) => {
    rear.push(step.segment);
    pen = step.pen;
  };

  const bend = shape.bends[armature.bend.type];
  const { r1_mm, r2_mm } = bendRadii(gap, bend.firstArc_deg, bend.radiusRatio);
  if (!(Math.min(r1_mm, r2_mm) > radius)) {
    throw new Error(`gap_mm (${gap}) is too small for wire_mm (${wire}): the ${armature.bend.type} bend would turn tighter than the wire is thick`);
  }
  // Turning about -Z takes the wire from heading rearward, down toward the point side, to heading frontward.
  const bendAxis = scale(Z, -1);
  draw(arc(pen, "bend", bendAxis, r1_mm, bend.firstArc_deg * DEG_TO_RAD));
  draw(arc(pen, "bend", bendAxis, r2_mm, (180 - bend.firstArc_deg) * DEG_TO_RAD));
  const bendEnd = pen;

  // On a double the two points stand 2 x gap x sin(spread / 2) apart. Closer than a wire diameter, the two wires would be one.
  if (angles_deg.length === 2) {
    const apart = 2 * gap * sinCos((Math.abs(angles_deg[0]! - angles_deg[1]!) / 2) * DEG_TO_RAD)[0];
    if (!(apart > wire)) {
      throw new Error(`${spreadOf(armature, shape).name} is too small for gap_mm (${gap}) and wire_mm (${wire}): the two points of this double would run into each other`);
    }
  }

  // How far the rearmost point of the bend lies behind the end of the second arc.
  const overhang = bend.firstArc_deg <= 90 ? r2_mm : r1_mm - (r1_mm - r2_mm) * sinCos(bend.firstArc_deg * DEG_TO_RAD)[0];
  const throatRatio = orPlaceholder(armature.bend.throatDepthRatio, "bend.throatDepthRatio", "HookShape.defaultThroatDepthRatio", shape.defaultThroatDepthRatio);
  const throat = throatRatio.value * gap;
  // A throat shorter than the bend itself would leave no spear. Keep at least one wire diameter.
  const spear = Math.max(throat - overhang, wire);
  const pointLength = (armature.pointLengthRatio ?? shape.defaultPointLengthRatio) * gap;
  /** The straight spear and the tapered point, drawn frontward from the bend's end for a spear of the given length. */
  const spearAndPoint = (spearLength: number): { segment: Segment; pen: Pen }[] => {
    const taper = Math.min(pointLength, spearLength);
    const steps = spearLength - taper > 1e-9 ? [line(bendEnd, "point", spearLength - taper)] : [];
    steps.push(line(steps.at(-1)?.pen ?? bendEnd, "point", taper));
    return steps;
  };
  spearAndPoint(spear).forEach(draw);

  // The point runs frontward from the bend to its tip, gap_mm from the shank's axis, and the mesh draws each of its
  // rings flat across that axis. So it can touch the shank only by reaching beside it, which it does when its tip,
  // its frontmost part, lies no further back than the shank's rear end. There it clears the shank if gap_mm is more
  // than the shank's radius and the wire's together, as it always is on a shank no thicker than the wire. A point
  // that stops behind the shank cannot touch the shank's flat rear end. The taper counts at the wire's full
  // thickness, which errs toward refusing.
  if (!(gap > shankRadius + radius) && !(pen.position[0] > shank)) {
    // A shorter throat would pass only if the shortest, whose spear is one wire diameter, ends the point behind the
    // shank, as it can on a sproat or limerick bend. That point is drawn here to see.
    const shortestTip = spearAndPoint(wire).at(-1)!.pen.position[0];
    const throatToo = shortestTip > shank ? `, and ${throatRatio.name} is too long to end the point behind the shank` : "";
    throw new Error(`gap_mm (${gap}) is too small for shankDia_mm (${dims.shankDia_mm}) and wire_mm (${wire})${throatToo}: the point would run into the shank`);
  }

  /* ---- The same bend, turned about the shank to each place it is wanted ---- */
  // Every bend is that one drawing turned as a whole, so the bends of a double or treble are copies of each other.
  const bends = angles_deg.map((angle_deg) => {
    // A bend straight down is the drawing itself. Turning it by nothing could still flip the sign of a zero,
    // and a one-point hook must come out bit for bit as it did before there were other bends.
    if (angle_deg === 0) return rear;
    const [s, c] = sinCos(angle_deg * DEG_TO_RAD);
    return rear.map((segment) => turnedSegment(segment, s, c));
  });

  /** Arc length at each joint, summed in path order exactly as makePath does, so the radius knots land on the path's own joints. */
  const jointsOf = (segments: readonly Segment[]): number[] => {
    const joints = [0];
    for (const segment of segments) joints.push(joints[joints.length - 1]! + segment.length_mm);
    return joints;
  };

  const first = [...front, ...bends[0]!];
  const at = jointsOf(first);
  const shankStart = at[shankIndex]!;
  const shankEnd = at[shankIndex + 1]!;
  const end = first.length;
  const taperKnots = (joints: readonly number[], count: number): [number, number][] => [
    [joints[count - 1]!, radius],
    [joints[count]!, 0],
  ];
  // The wire keeps its radius up to the taper. A shank of another thickness adds a step at each of its ends.
  const shankKnots: [number, number][] =
    shankRadius === radius
      ? []
      : [
          [shankStart, radius],
          [shankStart, shankRadius],
          [shankEnd, shankRadius],
          [shankEnd, radius],
        ];
  const paths = [makePath(first, { segment: shankIndex, normal: Y }, [[0, radius], ...shankKnots, ...taperKnots(at, end)])];

  // Further bends start where the shank ends, with the shank's own frame, so nothing jumps at the junction.
  for (const segments of bends.slice(1)) {
    paths.push(makePath(segments, { segment: 0, normal: Y }, [[0, radius], ...taperKnots(jointsOf(segments), segments.length)], { path: 0, s_mm: shankEnd }));
  }

  return { paths, tyingZone: { path: 0, start_mm: paths[0]!.starts_mm[shankIndex]!, length_mm: shank } };
}
