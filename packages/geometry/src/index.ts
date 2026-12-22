/**
 * @hnyta/geometry: armature centerlines, frames, radius profiles and meshes,
 * the bead placed, the thread wrapped, the wire wound, the tail tied in and
 * the body shells grown on them with their fibers, and a runner that builds a
 * pattern's steps one on another and seats the later ones against a bead, or
 * into its bore.
 *
 * Pure functions over plain data. No three.js, React or DOM imports, and no
 * Math.random or clock, so a renderer can be swapped without touching this
 * package. See types.ts for the coordinate system.
 */
export { arcLengthToStation, bareRadiusProfile, buildArmature, cornerRadiusAt, frameAtStation, profileRadiusAt, PROFILE_SAMPLES, stationToArcLength } from "./armature";
export {
  bead,
  BEAD_SEGMENTS,
  beadFrameAt,
  COUNTERSINK_DEPTH,
  COUNTERSINK_MAX_OF_OD,
  COUNTERSINK_MOUTH,
  type BeadGeometry,
  type BeadParams,
  type BeadResult,
  type KeepOutEdges,
} from "./bead";
export {
  BARBULE_LENGTH_MM,
  BARBULE_POINTS,
  BARBULE_RADIUS_MM,
  BARBULES_PER_MM,
  FIBER_TIP,
  MAX_BARBULES,
  type FiberBundle,
  type FiberMaterial,
  type FiberSet,
} from "./fibers";
export { bendRadii, HOOK_SHAPE_PLACEHOLDERS, type HookShape } from "./hook";
export { armatureMesh, type MeshOptions } from "./mesh";
export { DEFAULT_MAX_TURN_RAD, frameAt, frameBeyond, radiusAlongPath, samplePath, type RadiusSide, type SampleOptions } from "./path";
export { heldClear, pushOf, seatSlidSpan, seatSpan, type BeadRoom, type KeepOut, type Seated, type SeatedSpan } from "./seating";
export { childSeed, randomFrom, stepSeed } from "./seed";
export {
  fiberWrap,
  herlWrap,
  MAX_SHELL_RINGS,
  SHELL_SIDES,
  type FiberWrapParams,
  type HerlWrapParams,
  type ShellGeometry,
  type ShellResult,
} from "./shell";
export { stackSteps, type SteppedPattern, type StepOutcome } from "./stack";
export {
  BIND_PITCH,
  BIND_TURNS,
  DEFAULT_SPLAY_DEG,
  LENGTH_VARIES,
  MAX_TAIL_FIBERS,
  tailTieIn,
  type TailResult,
  type TailTieInParams,
} from "./tail";
export { sinCos } from "./trig";
export { HEX_FLATS_PER_CORNERS } from "./tube";
export { MAX_BAND_FIBERS, MAX_BAND_SEGMENTS, MAX_OVER_SHELL_MM, MIN_BAND_FIBERS } from "./winding";
export { WIRE_SECTIONS_PER_TURN, WIRE_SIDES, wireWrap, type WireGeometry, type WireWrapParams, type WireWrapResult } from "./wire";
export { MAX_WRAP_SEGMENTS, MAX_WRAP_TURNS, threadWrap, type ThreadWrapParams, type ThreadWrapResult } from "./wrap";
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
  WrapGeometry,
} from "./types";
export type { Vec3 } from "./vec3";
