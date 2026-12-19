/**
 * The entry point: an armature library entry and a size in, plain geometry out.
 */
import { armatureRadius_mm, tyingLength_mm, type Armature } from "@hnyta/schema";
import { buildSingleHook, HOOK_SHAPE_PLACEHOLDERS, type HookShape } from "./hook";
import { frameAt, radiusAlongPath } from "./path";
import type { ArmatureGeometry, Frame, RadiusProfile, TyingZone } from "./types";

/** How many stations a radius profile samples (docs/ARCHITECTURE.md, section 5). */
export const PROFILE_SAMPLES = 256;

/**
 * Builds the centerline paths and tying zone of an armature.
 *
 * Pure and cheap: it allocates a few small arrays and does no sampling or
 * meshing. Call it again whenever the armature or size changes.
 *
 * Supported so far: hooks with one point. Doubles, trebles and tubes throw
 * until their stages of backlog task 2 land.
 */
export function buildArmature(armature: Armature, size: string, shape: HookShape = HOOK_SHAPE_PLACEHOLDERS): ArmatureGeometry {
  if (armature.kind === "tube") {
    throw new Error("tube armatures are not supported yet: they arrive with stage 3 of backlog task 2");
  }
  if (armature.points !== 1) {
    throw new Error(`hooks with ${armature.points} points are not supported yet: doubles and trebles arrive with stage 2 of backlog task 2`);
  }
  const { path, tyingZone } = buildSingleHook(armature, size, shape);
  // The schema owns these two numbers. Geometry must agree with it, not redefine them.
  const length_mm = tyingLength_mm(armature, size);
  if (tyingZone.length_mm !== length_mm) {
    throw new Error(`tying zone is ${tyingZone.length_mm} mm but the schema says ${length_mm} mm`);
  }
  const bareRadius_mm = armatureRadius_mm(armature, size);
  for (const station of [0, 0.5, 1]) {
    const drawn = radiusAlongPath(path, stationToArcLength(tyingZone, station));
    if (drawn !== bareRadius_mm) {
      throw new Error(`the tying zone is drawn with radius ${drawn} mm at station ${station} but the schema says ${bareRadius_mm} mm`);
    }
  }
  return { kind: "hook", crossSection: "round", paths: [path], tyingZone, bareRadius_mm };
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
 * The radius of the bare armature along the tying zone: the first profile that
 * layers stack on. Entry i is at station i / (count - 1).
 */
export function bareRadiusProfile(geometry: ArmatureGeometry, count: number = PROFILE_SAMPLES): RadiusProfile {
  if (!(Number.isInteger(count) && count >= 2)) throw new Error(`a profile needs at least 2 samples, got ${count}`);
  return { radii_mm: new Float64Array(count).fill(geometry.bareRadius_mm) };
}

/**
 * Radius of a profile at a station, interpolated between its samples. Exactly
 * a sample's value on that sample, and exactly the shared value between two
 * equal samples, so a flat profile reads back flat. A station worked out as
 * i / (count - 1) can be one rounding step off sample i, and then reads the
 * interpolated value for where it really is.
 */
export function profileRadiusAt(profile: RadiusProfile, station: number): number {
  if (!(station >= 0 && station <= 1)) throw new Error(`a station runs from 0 to 1, got ${station}`);
  const radii = profile.radii_mm;
  if (radii.length < 2) throw new Error(`a profile needs at least 2 samples, got ${radii.length}`);
  const x = station * (radii.length - 1);
  const i = Math.min(Math.floor(x), radii.length - 2);
  const f = x - i;
  return f === 1 ? radii[i + 1]! : radii[i]! + (radii[i + 1]! - radii[i]!) * f;
}
