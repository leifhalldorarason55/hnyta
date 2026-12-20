/**
 * The entry point: an armature library entry and a size in, plain geometry out.
 */
import { armatureRadius_mm, tyingLength_mm, type Armature } from "@hnyta/schema";
import { buildHook, HOOK_SHAPE_PLACEHOLDERS, type HookShape } from "./hook";
import { frameAt, radiusAlongPath } from "./path";
import { buildTube } from "./tube";
import type { ArmatureGeometry, Frame, Path, RadiusProfile, TyingZone } from "./types";

/** How many stations a radius profile samples (docs/ARCHITECTURE.md, section 5). */
export const PROFILE_SAMPLES = 256;

/**
 * Builds the centerline paths and tying zone of an armature: a hook with one,
 * two or three points, or a round or hexagonal tube.
 *
 * Pure and cheap: it allocates a few small arrays and does no sampling or
 * meshing. Call it again whenever the armature or size changes.
 */
export function buildArmature(armature: Armature, size: string, shape: HookShape = HOOK_SHAPE_PLACEHOLDERS): ArmatureGeometry {
  if (armature.kind === "tube") {
    const { paths, tyingZone, crossSection, boreRadius_mm } = buildTube(armature, size);
    const bareRadius_mm = agreeWithSchema(armature, size, paths, tyingZone);
    return { kind: "tube", crossSection, paths, tyingZone, bareRadius_mm, boreRadius_mm };
  }
  const { paths, tyingZone } = buildHook(armature, size, shape);
  const bareRadius_mm = agreeWithSchema(armature, size, paths, tyingZone);
  return { kind: "hook", crossSection: "round", paths, tyingZone, bareRadius_mm };
}

/**
 * Checks that what was drawn agrees with the two numbers the schema owns, the
 * tying length and the bare radius, and returns the bare radius. Geometry must
 * agree with the schema, not redefine it.
 */
function agreeWithSchema(armature: Armature, size: string, paths: readonly Path[], tyingZone: TyingZone): number {
  const path = paths[tyingZone.path]!;
  const length_mm = tyingLength_mm(armature, size);
  if (tyingZone.length_mm !== length_mm) {
    throw new Error(`tying zone is ${tyingZone.length_mm} mm but the schema says ${length_mm} mm`);
  }
  const bareRadius_mm = armatureRadius_mm(armature, size);
  // The zone's two ends may be steps in radius. The zone lies after the first and before the second.
  for (const station of [0, 0.5, 1]) {
    const drawn = radiusAlongPath(path, stationToArcLength(tyingZone, station), station === 1 ? "before" : "after");
    if (drawn !== bareRadius_mm) {
      throw new Error(`the tying zone is drawn with radius ${drawn} mm at station ${station} but the schema says ${bareRadius_mm} mm`);
    }
  }
  return bareRadius_mm;
}

/**
 * Arc length, on the tying zone's path, of a station. Station 0 is the front
 * of the tying zone and station 1 the rear. The mapping is a straight-line
 * formula with no table behind it, and it does not clamp.
 */
export function stationToArcLength(zone: TyingZone, station: number): number {
  return zone.start_mm + station * zone.length_mm;
}

/** The inverse of `stationToArcLength`. Does not clamp. */
export function arcLengthToStation(zone: TyingZone, s_mm: number): number {
  return (s_mm - zone.start_mm) / zone.length_mm;
}

/** The frame at a station on the tying zone. Stations outside 0..1 are an error. */
export function frameAtStation(geometry: ArmatureGeometry, station: number): Frame {
  if (!(station >= 0 && station <= 1)) throw new Error(`a station runs from 0 to 1, got ${station}`);
  const path = geometry.paths[geometry.tyingZone.path];
  if (!path) throw new Error("the tying zone names a path that does not exist");
  return frameAt(path, stationToArcLength(geometry.tyingZone, station));
}

/**
 * The bare armature along the tying zone: the first profile that layers stack
 * on. Entry i is at station i / (count - 1). Every entry is the bare radius,
 * and the corners are rounded all the way (a circle) unless the armature is a
 * hex tube, whose corners are sharp.
 */
export function bareRadiusProfile(geometry: ArmatureGeometry, count: number = PROFILE_SAMPLES): RadiusProfile {
  if (!(Number.isInteger(count) && count >= 2)) throw new Error(`a profile needs at least 2 samples, got ${count}`);
  const radius = geometry.bareRadius_mm;
  return {
    radii_mm: new Float64Array(count).fill(radius),
    cornerRadii_mm: new Float64Array(count).fill(geometry.crossSection === "hex" ? 0 : radius),
  };
}

/**
 * Radius of a profile at a station, interpolated between its samples. Exactly
 * a sample's value on that sample, and exactly the shared value between two
 * equal samples, so a flat profile reads back flat. A station worked out as
 * i / (count - 1) can be one rounding step off sample i, and then reads the
 * interpolated value for where it really is.
 */
export function profileRadiusAt(profile: Pick<RadiusProfile, "radii_mm">, station: number): number {
  return sampleAt(profile.radii_mm, station);
}

/** Corner radius of a profile at a station, read the way `profileRadiusAt` reads the radius. */
export function cornerRadiusAt(profile: Pick<RadiusProfile, "cornerRadii_mm">, station: number): number {
  return sampleAt(profile.cornerRadii_mm, station);
}

function sampleAt(values: Float64Array, station: number): number {
  if (!(station >= 0 && station <= 1)) throw new Error(`a station runs from 0 to 1, got ${station}`);
  if (values.length < 2) throw new Error(`a profile needs at least 2 samples, got ${values.length}`);
  const x = station * (values.length - 1);
  const i = Math.min(Math.floor(x), values.length - 2);
  const f = x - i;
  return f === 1 ? values[i + 1]! : values[i]! + (values[i + 1]! - values[i]!) * f;
}
