/**
 * @hnyta/geometry: armature centerlines, frames, radius profiles and meshes,
 * the bead placed, the thread wrapped, the wire wound with its two ends until
 * they are nipped off, the tail and other bunches of fibers tied in, the butts
 * of a tail until they are cut off, a wire tied in under the hook, the body
 * shells grown on them with their fibers or their herl, what ties a body in,
 * its free end while it is wound and the turns that tie it off, the wire wound
 * over a body as a rib, tied off and broken away, the wing case folded over
 * with its legs, the whip finish that ties the fly off, the drop of head
 * cement on it, the loose end the thread starts with, the thread in hand from
 * its first turn to its cut, the open turns of its long ways, the bobbin that it
 * comes out of, where each end is cut, the shapes of the tools, and a runner that
 * builds a pattern's steps one on another, seats the later ones against a bead,
 * or into its bore, and builds again only from a changed step on.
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
export { BIND_PITCH, BIND_TURNS, type UnderHook } from "./bind";
export {
  CEMENT_DONE,
  cementAt,
  FILM_MM,
  headCement,
  HELD_MM,
  TOUCH_AT,
  type CementCoat,
  type CementMotion,
  type CementPose,
  type CementResult,
  type HeadCementParams,
} from "./cement";
export { type Butts, type ButtsPose } from "./butts";
export { coilEndsAt, type CoilEnd, type CoilEndsPose } from "./coilends";
export { BLADE, BLADE_CORNERS, cutHanging, cutHeldUp, cutLoose, cutRope, goesUp, OPENS_DEG, TOOL_SIZE, type Cut } from "./cuts";
export { bobbinShape, needleShape, PIN_MM, scissorHalf, TOOL_PARTS, TUBE_LONG_MM, TUBE_RADIUS_MM, type ToolPart, type ToolShape } from "./toolshapes";
export {
  BARBULE_LENGTH_MM,
  BARBULE_POINTS,
  BARBULE_RADIUS_MM,
  BARBULES_PER_MM,
  FIBER_TIP,
  joined,
  MAX_BARBULES,
  roomFor,
  type FiberBand,
  type FiberBundle,
  type FiberMaterial,
  type FiberSet,
} from "./fibers";
export { DEFAULT_STRANDS, FLUE_FREE, FLUE_PER_MM, FLUE_RADIUS_MM, MAX_QUILL_SEGMENTS, MAX_STRANDS, type HerlMaterial } from "./flue";
export { BAND_END, ENDS, TIERS_SIDE } from "./front";
export { FREE_END_MM, STRAND_POINTS, strandAt, strandOf, type PosedStrand, type Strand, type StrandPose, type StrandWay } from "./strand";
export { holdAt, takesBunch, type Hold } from "./hold";
export { AT_HAND_MM, FAR_SIDE, freeThreadAt, HANGS_MM, threadsInHand, type FreeThread, type HandPiece, type HandPieceKind, type HandPose, type HandRun, type HookPoint, type LaidThread, type ThreadInHand } from "./inhand";
export { bobbinSeen, FEW_TURNS, goesRound, withBobbin, type ThreadAndBobbin } from "./bobbin";
export { bendRadii, HOOK_SHAPE_PLACEHOLDERS, type HookShape } from "./hook";
export { armatureMesh, type MeshOptions } from "./mesh";
export { DEFAULT_MAX_TURN_RAD, frameAt, frameBeyond, radiusAlongPath, samplePath, type RadiusSide, type SampleOptions } from "./path";
export {
  caughtUnder,
  DEFAULT_EMBED,
  LEAD_TURNS,
  LIES_AHEAD,
  RIB_DONE,
  RIB_WITHIN,
  ribAt,
  ribHelix,
  TUCK_TURNS,
  turnsWound,
  type RibEnds,
  type RibHelixParams,
  type RibMotion,
  type RibPose,
  type RibResult,
} from "./rib";
export { heldClear, pushOf, seatInHole, seatSlidSpan, seatSpan, seatTurns, seatWaist, type BeadHole, type BeadRoom, type KeepOut, type Seated, type SeatedSpan, type SeatedTurns } from "./seating";
export { childSeed, randomFrom, stepSeed } from "./seed";
export {
  fiberWrap,
  herlWrap,
  MAX_SHELL_RINGS,
  SHELL_SIDES,
  type FiberWrapParams,
  type FloorOf,
  type HerlWrapParams,
  type ShellGeometry,
  type ShellResult,
} from "./shell";
export { fibersNow, floorOf, restack, stackSteps, type BodyTies, type KeptBuild, type PressedFibers, type SteppedPattern, type StepOutcome } from "./stack";
export {
  DEFAULT_SPLAY_DEG,
  LENGTH_VARIES,
  MAX_TAIL_FIBERS,
  tailTieIn,
  type TailResult,
  type TailTieInParams,
} from "./tail";
export { threadStart, type ThreadEnd } from "./threadend";
export { layTight, OPEN_PITCH, pulledTight, type Found, type TightThread, type TightWay } from "./tight";
export { TIE_OFF_TURNS, tieOffAt, type RibTie, type TieOff } from "./tieoff";
export { BUTTS_WIDER, ROOM_WIDTHS, waistTieIn } from "./waist";
export { DEFAULT_TIE_IN_COUNT, TIE_IN_VARIES, tieIn, type TieInParams, type TieInResult } from "./tiein";
export { sinCos } from "./trig";
export { HEX_FLATS_PER_CORNERS } from "./tube";
export { alongAt, EVEN_PACE, goneAt, type BandPace } from "./pace";
export { FLATTENS, MAX_BAND_FIBERS, MAX_BAND_SEGMENTS, MAX_OVER_SHELL_MM, MIN_BAND_FIBERS } from "./winding";
export { DEFAULT_WHIP_TURNS, pressedByTurns, RISES_BESIDE, WHIP_SECTION, whipFinish, whipPlace, type Band, type Toward, type WhipFinishParams, type WhipFinishResult } from "./whip";
export {
  COLLAR_TURNS,
  DEFAULT_ARCH,
  FROM_WITHIN,
  LEG_LENGTH,
  LEG_VARIES,
  pressedUnder,
  WING_DONE,
  wingCase,
  type Held,
  type WingCaseParams,
  type WingCaseResult,
  type WingMotion,
  type WingPose,
} from "./wingcase";
export { SECURE_TURNS, wingCaseAt, wingFromButts, wingLineAt, type FromButts, type TipsMotion } from "./wingbutts";
export { coilReach, WIRE_SECTIONS_PER_TURN, WIRE_SIDES, wireWrap, type WireGeometry, type WireWrapParams, type WireWrapResult } from "./wire";
export { FREE_MM, TAG_PITCH, wireTieIn, type WireTieInResult } from "./wiretie";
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
