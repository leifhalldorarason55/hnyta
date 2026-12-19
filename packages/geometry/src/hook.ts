/**
 * The centerline of a hook, built from an armature library entry.
 *
 * One tangent-continuous curve of lines and circular arcs, in this order:
 *   eye ring -> neck -> eye fillet -> shank -> bend (two arcs) -> spear -> point
 *
 * HOW THE SCHEMA FIELDS ARE READ
 * The schema names these fields but does not say how they are measured. The
 * readings below are this package's working assumptions until the owner
 * confirms them and real hooks are measured (docs/DECISIONS.md, Open item 7).
 * - shankLength_mm: the straight shank, from behind the eye (station 0) to the
 *   start of the bend (station 1). This one the schema does define.
 * - gap_mm: from the shank's centerline to the point's centerline, at right
 *   angles to the shank.
 * - wire_mm: wire diameter everywhere on a single hook.
 * - shankDia_mm: on a one-point hook it is refused unless it equals wire_mm.
 *   The schema takes it as the bare diameter of the tying zone, and this
 *   package cannot draw a shank thicker than its wire until radius steps
 *   arrive with doubles and trebles. Whether a one-point hook should carry the
 *   field at all is for the owner to say.
 * - eyeOD_mm: outside diameter of the eye ring, wire included. It must be more
 *   than two wire diameters, or the eye would have no hole.
 * - eye.type and eye.angle_deg: the eye tilts in the hook's plane, toward the
 *   point for "down" and away from it for "up". "straight" ignores the angle.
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
 * A hook whose eye or gap is too small for its wire is refused with an error
 * that names the fields.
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

/**
 * Builds the path of a single-point hook and its tying zone.
 * The path runs from the wire's end in the eye to the tip of the point.
 */
export function buildSingleHook(armature: HookArmature, size: string, shape: HookShape = HOOK_SHAPE_PLACEHOLDERS): { path: Path; tyingZone: TyingZone } {
  // An own-property check: "constructor" and the like are not sizes.
  const dims = Object.hasOwn(armature.sizes, size) ? armature.sizes[size] : undefined;
  if (!dims) throw new Error(`hook has no size "${size}"`);
  const { shankLength_mm: shank, gap_mm: gap, wire_mm: wire, eyeOD_mm: eyeOD } = dims;
  if (dims.shankDia_mm !== undefined && dims.shankDia_mm !== wire) {
    throw new Error(`shankDia_mm (${dims.shankDia_mm}) differs from wire_mm (${wire}): a one-point hook with a thicker shank is not supported yet`);
  }
  const radius = wire / 2;
  const ringRadius = (eyeOD - wire) / 2;
  if (!(ringRadius > radius)) throw new Error(`eyeOD_mm (${eyeOD}) must be more than twice wire_mm (${wire}), or the eye has no hole`);
  const filletRadius = shape.eyeFilletPerWire * wire;
  if (!(filletRadius > radius)) throw new Error(`eyeFilletPerWire must be more than 0.5, got ${shape.eyeFilletPerWire}`);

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

  const segments: Segment[] = eye.reverse().map(reverse);
  const shankIndex = segments.length;

  /* ---- Shank, bend, spear and point, drawn rearward from station 0 ---- */
  pen = { position: [0, 0, 0], heading: [1, 0, 0] };
  const draw = (step: { segment: Segment; pen: Pen }) => {
    segments.push(step.segment);
    pen = step.pen;
  };

  draw(line(pen, "shank", shank));

  const bend = shape.bends[armature.bend.type];
  const { r1_mm, r2_mm } = bendRadii(gap, bend.firstArc_deg, bend.radiusRatio);
  if (!(Math.min(r1_mm, r2_mm) > radius)) {
    throw new Error(`gap_mm (${gap}) is too small for wire_mm (${wire}): the ${armature.bend.type} bend would turn tighter than the wire is thick`);
  }
  // Turning about -Z takes the wire from heading rearward, down toward the point side, to heading frontward.
  const bendAxis = scale(Z, -1);
  draw(arc(pen, "bend", bendAxis, r1_mm, bend.firstArc_deg * DEG_TO_RAD));
  draw(arc(pen, "bend", bendAxis, r2_mm, (180 - bend.firstArc_deg) * DEG_TO_RAD));

  // How far the rearmost point of the bend lies behind the end of the second arc.
  const overhang = bend.firstArc_deg <= 90 ? r2_mm : r1_mm - (r1_mm - r2_mm) * sinCos(bend.firstArc_deg * DEG_TO_RAD)[0];
  const throat = (armature.bend.throatDepthRatio ?? shape.defaultThroatDepthRatio) * gap;
  // A throat shorter than the bend itself would leave no spear. Keep at least one wire diameter.
  const spear = Math.max(throat - overhang, wire);
  const taper = Math.min((armature.pointLengthRatio ?? shape.defaultPointLengthRatio) * gap, spear);
  if (spear - taper > 1e-9) draw(line(pen, "point", spear - taper));
  draw(line(pen, "point", taper));

  // Summed in path order, exactly as makePath does, so the taper's two knots land on the path's own last two joints.
  const taperStart = segments.slice(0, -1).reduce((sum, segment) => sum + segment.length_mm, 0);
  const path = makePath(segments, { segment: shankIndex, normal: Y }, [
    [0, radius],
    [taperStart, radius],
    [taperStart + taper, 0],
  ]);

  return {
    path,
    tyingZone: { path: 0, start_mm: path.starts_mm[shankIndex]!, length_mm: shank },
  };
}
