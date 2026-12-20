/**
 * @hnyta/geometry: armature centerlines, frames, radius profiles and meshes.
 *
 * Pure functions over plain data. No three.js, React or DOM imports, and no
 * Math.random or clock, so a renderer can be swapped without touching this
 * package. See types.ts for the coordinate system.
 */
export { arcLengthToStation, bareRadiusProfile, buildArmature, frameAtStation, profileRadiusAt, PROFILE_SAMPLES, stationToArcLength } from "./armature";
export { bendRadii, HOOK_SHAPE_PLACEHOLDERS, type HookShape } from "./hook";
export { armatureMesh, type MeshOptions } from "./mesh";
export { DEFAULT_MAX_TURN_RAD, frameAt, radiusAlongPath, samplePath, type RadiusSide, type SampleOptions } from "./path";
export { sinCos } from "./trig";
export { HEX_FLATS_PER_CORNERS } from "./tube";
export type {
  ArcSegment,
  ArmatureGeometry,
  Frame,
  HookGeometry,
  LineSegment,
  Mesh,
  Part,
  Path,
  PathSamples,
  RadiusProfile,
  Segment,
  TubeGeometry,
  TyingZone,
} from "./types";
export type { Vec3 } from "./vec3";
