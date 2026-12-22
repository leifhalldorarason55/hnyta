/**
 * FIBER SPIKE, backlog task 4. Throwaway code on its own branch. It never
 * merges into main, and nothing here is an operation of the real stack.
 *
 * Three sets of fibers for one test fly, each a pure function of a parameter
 * object and a seed, returned as plain typed arrays: a marabou tail in loose
 * clumps, the strands of a dubbed body (with the plain shell under it), and a
 * hackle collar with its wound stem and webby base.
 *
 * No three.js, React or DOM. No Math.random and no clock. Trigonometry goes
 * through the geometry package's sinCos, and the only other Math members used
 * are exact ones (sqrt, round, floor, min, max, abs). The seeded generator
 * multiplies 32-bit integers by hand, without Math.imul, so this file stays
 * inside the list packages/geometry/test/purity.test.ts allows. The same
 * parameters and seed therefore give the same bytes every time.
 *
 * EVERY FIBER IS ONE STRIP along its centerline: two vertices at each point,
 * one for each edge, widened to the side in the vertex shader so the strip
 * faces the camera. A vertex holds
 *   position  the centerline point, in mm, in the armature's coordinates
 *   tangent   the fiber's unit direction there
 *   params    side (-1 or +1), t (0 at the root, 1 at the tip),
 *             half width in mm at that point (already tapered to the tip),
 *             u (progress, 0..1, in the order the material goes on)
 *   colors    the fiber's colour as sRGB bytes, and its depth in the bundle
 *             as a byte: 0 at the outside, 255 at the core
 *
 * The order of the strips in a set is the order they are drawn in. It is not
 * the order they are revealed in: that is `u`.
 *
 * NUMBERS below is the one table of every number this test invents. The
 * library's own fields are used wherever it has them (subject.ts).
 */
import { profileRadiusAt, sinCos, type RadiusProfile } from "@hnyta/geometry";

/* ------------------------------------------------------------------ */
/* The numbers this test invents                                        */
/* ------------------------------------------------------------------ */

type Value = number | string | readonly [number, number];
export type InventedPart = "placement" | "hackle" | "dubbing" | "marabou" | "shading" | "drawing" | "view";

export interface Invented {
  readonly id: string;
  readonly part: InventedPart;
  readonly value: Value;
  readonly unit: string;
  /** One line: why the test needs the number, or where it comes from. */
  readonly why: string;
}

const n = <V extends Value>(part: InventedPart, value: V, unit: string, why: string) => ({ part, value, unit, why });

/**
 * Every number the spike invents that sets a size, a count, an angle, a
 * colour or a view, with a one-line reason. The generators, the shader and
 * the fixed views read their values from here, so the table on the page is
 * what was drawn. None of them is measured, and none is a decision.
 */
export const NUMBERS = {
  // Where the parts sit. The test fly is not a pattern, so nothing in content/ says.
  tailStation: n("placement", 1, "station", "The tail is tied in at the rear end of the tying zone."),
  bodyFrom: n("placement", 0.97, "station", "The body starts just in front of the tail's tie-in."),
  bodyTo: n("placement", 0.18, "station", "The body stops at the rear edge of the collar's stem, so no thread shows between them."),
  bodyRearRadius_mm: n("placement", 0.45, "mm", "Outer radius of the body's shell at its rear end: the rear radius of the abdomen of the library's Pheasant Tail Nymph, which is tied on this hook. A test holds the two equal."),
  bodyFrontRadius_mm: n("placement", 0.65, "mm", "Outer radius of the shell at its front end: the front radius of that same abdomen, 1.3 mm across on a wire of 0.48 mm. The profile between is a straight line."),
  bodyShoulder_mm: n("placement", 0.5, "mm", "Each end of the body rounds down to the thread over this length, so the shell has no step."),
  collarStation: n("placement", 0.17, "station", "Where the stem's first turn sits, right in front of the body. The stem winds forward from here."),
  collarTurns: n("placement", 5, "turns", "Turns of hackle, touching. A dense collar, so the collar is a fair load."),
  collarSweep_deg: n("placement", 26, "degrees", "How far the barbs lean back from square to the shank, on average: a little, as a collar stroked back."),
  headLength_mm: n("placement", 0.7, "mm", "Length of the thread head, from the front edge of the collar towards the eye: about five touching turns of the library's 8/0 thread in each pass."),
  headLayers: n("placement", 3, "passes", "Passes of thread in the head, back and forth, so it stands a little proud of the shank. The geometry package's thread_wrap lays them."),
  headProgress: n("placement", 0.2, "of a part's share", "How much of the progress slider the head takes, against 1 for each of the tail, the body and the collar. It goes on last."),

  // Hackle. The library gives stem radius, barb length, barbs per mm and a colour ramp.
  barbRadius_mm: n("hackle", 0.028, "mm", "The library's hackle has no barb thickness. A guess for a cock hackle barb."),
  barbSides: n("hackle", 2, "sides", "The library does not say whether barbsPerMm counts one side of the stem or both. Read as each side: 4 barbs per mm on each of the feather's two sides, so 8 for each mm of stem."),
  barbSpacingJitter: n("hackle", 0.6, "of a spacing", "How unevenly the barbs sit along the stem."),
  barbSideSplay_deg: n("hackle", 10, "degrees", "Barbs come off the stem's two sides in turn. One side leans this much less than the collar's lean and the other this much more, as the two sides of a wound feather part."),
  barbSweepSpread_deg: n("hackle", 20, "degrees", "Spread of the lean from barb to barb, so the collar is not a perfect cone."),
  barbAroundSpread_deg: n("hackle", 30, "degrees", "Spread of each barb's direction round the shank."),
  barbLengthTaper: n("hackle", 0.4, "of the library's range", "Barbs shorten by this share of the library's range from the first turn to the last, as they do along a feather."),
  barbLengthJitter: n("hackle", 0.4, "of the library's range", "Spread of a barb's length about that, from barb to barb. Every barb stays inside the library's range."),
  barbBend: n("hackle", [0.06, 0.3], "of its length", "How far a barb curves rearward along its length."),
  barbBendSide: n("hackle", 0.16, "of its length", "How far a barb's outer half may curl to either side round the shank, so no two barbs make the same arc."),
  barbTipWidth: n("hackle", 0.25, "of the root's", "Width of a barb at its tip."),
  barbSegments: n("hackle", 12, "pieces", "Pieces a barb's strip is cut into."),
  webShare: n("hackle", 0.22, "of a barb", "The webby base: the part of a barb next to the stem that carries barbules."),
  webPerMm: n("hackle", 16, "per mm of barb", "Barbules along the webby base. No counted source."),
  webLength_mm: n("hackle", [0.18, 0.5], "mm", "Length of a web barbule next to the stem. At the outer end of the web it is half this."),
  webRadius_mm: n("hackle", 0.008, "mm", "Thickness of a web barbule, as a marabou barbule's."),
  webAngle_deg: n("hackle", [25, 50], "degrees", "Angle between a web barbule and its barb. They leave to the two sides in turn, towards the barbs beside it."),
  webTurn_deg: n("hackle", 25, "degrees", "How far a web barbule may turn about its barb, out of the feather's flat, either way."),
  webTipWidth: n("hackle", 0.4, "of the root's", "Width of a web barbule at its tip."),
  webSegments: n("hackle", 1, "pieces", "Pieces a web barbule's strip is cut into: it is short and straight."),
  stemSegmentsPerTurn: n("hackle", 32, "pieces", "Pieces of the wound stem's strip in one turn."),
  stemMinPieces: n("hackle", 8, "pieces", "The wound stem's strip is never cut into fewer pieces than this. With 5 turns of 32 pieces it does not come into play."),
  stemDarken: n("hackle", 0.8, "of the ramp's dark end", "The stem is drawn a little darker than the darkest barb."),
  collarGrow: n("hackle", 0.12, "of the collar's progress", "How long a barb takes to grow as the stem passes it."),
  collarDepth_mm: n("hackle", 2, "mm", "Depth in the bundle falls from 1 at the stem to 0 this far out."),

  // Dubbing. The library gives fiber radius, fuzz and a colour ramp.
  strandsPerMm2: n("dubbing", 90, "per mm2 of shell", "The library's dubbing has no amount. A drawing budget, not a count of real fibers."),
  strandHaloPerFuzz: n("dubbing", 0.4, "share for each 1 of fuzz", "The library does not say what fuzz means. Here it sets how many strands stand out from the body: this share of them times the fuzz, so 1 in 5 at the library's 0.5. The rest lie on the body."),
  strandLength_mm: n("dubbing", [0.4, 1.8], "mm", "The library's dubbing has no fiber length. A lying strand is the visible piece of a fiber: the shortest, plus the range times two random shares, so most are short."),
  haloLength_mm: n("dubbing", [0.3, 2.2], "mm", "Length of a strand that stands out. It starts lying and rises. The shortest, plus the range times two random shares: most are short fuzz at the outline, and a few are long and make the halo."),
  strandLay_deg: n("dubbing", 55, "degrees", "A strand sets off round the body, either way, turned towards the shank's line by up to this much: dubbing is wound on, so its fibers mostly go round."),
  strandCrimp_deg: n("dubbing", 24, "degrees", "The crimp of a lying strand. Each piece turns from the one before by half the turn before it plus up to this, either way, so a strand curls one way for a while and then the other."),
  strandClimb_deg: n("dubbing", 7, "degrees", "Each piece of a lying strand may rise or dip by up to this, so strands cross over and under."),
  haloCrimp_deg: n("dubbing", 14, "degrees", "The crimp of a standing strand, made the same way. Its pieces are shorter, so the turns are smaller. How steeply each piece stands is kinked by up to this too."),
  haloStand_deg: n("dubbing", [25, 80], "degrees", "How steeply a standing strand stands out from the body at its tip. It rises evenly from lying to this."),
  strandMat_mm: n("dubbing", [0.015, 0.12], "mm", "Lying strands start between these heights above the shell, the lowest first in the buffer, so a strand drawn later lies on top. The lower one is the library's fiber radius, and no strand goes below it."),
  strandTipWidth: n("dubbing", 0.5, "of the root's", "Width of a strand at its tip."),
  strandSegments: n("dubbing", 6, "pieces", "Pieces a lying strand's strip is cut into."),
  haloSegments: n("dubbing", 8, "pieces", "Pieces a standing strand's strip is cut into: more, because it stands clear where its curve shows."),
  bodyGrow: n("dubbing", 0.08, "of the body's progress", "How long a strand takes to grow as the body's front passes it."),
  bodyDepth_mm: n("dubbing", 0.15, "mm", "Depth in the bundle falls from 1 on the shell to 0 this far out from it: just past the top of the lying strands, so what stands clear of them is drawn at full brightness."),
  shellRampAt: n("dubbing", 0.5, "of the ramp", "The shell under the strands takes its colour from the middle of the dubbing's own ramp."),
  shellShade: n("dubbing", 0.65, "of that colour", "The shell is drawn at this share of that colour, about as dark as the lowest strands are shaded, so a gap between strands reads as more dubbing in shadow."),
  shellRoughness: n("dubbing", 0.95, "0..1", "The shell under the strands is drawn matte."),
  shellRings: n("dubbing", 48, "rings", "Rings of the shell's mesh along the body, the shoulders' among them."),
  shellShoulderRings: n("dubbing", 8, "rings", "Of those, the rings on each rounded shoulder, in equal steps of the quarter turn that rounds it: closest together at the body's end, where the shoulder is steepest, so it shows no steps."),
  shellSides: n("dubbing", 32, "sides", "Sides of the shell's mesh round the body."),
  strandAreaSlices: n("dubbing", 64, "slices", "The shell's area is added up in this many slices along the body, to spread the strands evenly over it."),

  // Marabou. The library has no marabou and fiber_bundle has no barbule length, so all of it is invented.
  tailBarbs: n("marabou", 30, "barbs", "Barbs in the tail at 100% density."),
  tailLength: n("marabou", 1, "of the tying length", "Length of the tail, like the schema's length ratio."),
  tailLengthSpread: n("marabou", [0.78, 1.12], "of that length", "Barbs are not all the same length."),
  tailSplay_deg: n("marabou", 12, "degrees", "Half angle of the cone the clumps spread in."),
  tailClumps: n("marabou", 6, "clumps", "The barbs hang together in this many loose clumps, each with a direction and a curl of its own."),
  tailClumpSpread_deg: n("marabou", 7, "degrees", "Half angle of the cone a clump's barbs spread in about its direction. The depth in the bundle falls from 1 on the tail's axis to 0 this far off it."),
  tailRise: n("marabou", 0.06, "share", "The tail lifts slightly above the shank's line."),
  tailTieIn_mm: n("marabou", 0.22, "mm", "Radius of the spot on top of the shank the barbs leave from."),
  tailTieInAlong_mm: n("marabou", 0.4, "mm", "Length of shank the barbs' roots are spread along."),
  tailTieInLift_mm: n("marabou", 0.05, "mm", "The barbs' roots sit this far above the thread."),
  tailCurl: n("marabou", [0.15, 0.7], "share", "How far a barb's direction has turned by its tip. The turning grows with the square of the way along, so a barb is straight at the root and curls towards the tip."),
  tailCurlOwn: n("marabou", 0.35, "of a turn", "A barb curls the way its clump does, give or take half of this."),
  tailWobble: n("marabou", 0.05, "share", "Each piece of a barb also turns at random by up to this, times the way along, so tips wander."),
  tailBarbRadius_mm: n("marabou", 0.022, "mm", "Thickness of a marabou barb at its root."),
  tailBarbTipWidth: n("marabou", 0.2, "of the root's", "Width of a barb at its tip."),
  tailBarbSegments: n("marabou", 16, "pieces", "Pieces a barb's strip is cut into."),
  tailBarbShare: n("marabou", 0.8, "of the tail's progress", "The barbs grow over this share of the tail's progress; each barbule takes the rest."),
  barbulesPerMm: n("marabou", 20, "per mm of barb", "No counted source. A real plume may carry up to twice this."),
  barbuleLength_mm: n("marabou", [1.2, 3], "mm", "Barbules are long at the base of a barb and short at its tip."),
  barbuleLengthSpread: n("marabou", [0.45, 1.5], "of that length", "Barbules are not all the same length."),
  barbuleRadius_mm: n("marabou", 0.008, "mm", "Thickness of a barbule: far under a pixel at phone size, which is the point of the test."),
  barbuleTipWidth: n("marabou", 0.4, "of the root's", "Width of a barbule at its tip."),
  barbuleSegments: n("marabou", 4, "pieces", "Pieces a barbule's strip is cut into."),
  barbuleTurn_deg: n("marabou", 137.5, "degrees", "Each barbule leaves the barb this far round from the one before, so they stand out on all sides."),
  barbuleTurnSpread_deg: n("marabou", 150, "degrees", "Spread of that direction: wide, so the barbules do not read as a spiral."),
  barbuleLift_deg: n("marabou", [15, 62], "degrees", "Angle between a barbule and its barb."),
  barbuleDroop: n("marabou", [-0.15, 0.8], "of its length", "How far a barbule curves towards the barb's tip. Under nothing, it curves back."),
  barbuleSway: n("marabou", 0.45, "of its length", "How far a barbule may curve to either side."),
  tailShadeSpread: n("marabou", 0.35, "of the ramp", "How far a barbule's colour may differ from its barb's."),
  tailCore_mm: n("marabou", 0.25, "mm", "Radius of the shadowed middle of the bundle at the tie-in, for the depth in the bundle."),
  tailRamp: n("marabou", "#3d4419 #6f7a2c #a3a85a", "colours", "Olive. The library has no marabou to take a ramp from."),
  tailSideSwitch: n("marabou", 0.8, "of 1", "The two sideways directions of a barb or a clump, which curl and barbules are counted from, are built against the upright axis. Once the square of its upward share reaches this, they are built against the axis towards the tier instead."),

  // Shading, in strands.ts. Colour comes from the material's ramp; these only darken it.
  rampPick: n("shading", "one random place on the ramp for each fiber", "reading", "The library's colour ramps have no direction. The same reading for all three parts."),
  shadeRoot: n("shading", 0.55, "of the colour", "Brightness of a fiber at its root."),
  shadeRootUntil: n("shading", 0.6, "of its length", "The root's darkening has faded out this far along a fiber."),
  shadeCore: n("shading", 0.45, "of the colour", "Brightness of a fiber at the core of its bundle, standing in for self-shadowing."),
  shadeAmbient: n("shading", 0.55, "of the colour", "Brightness of a fiber that points straight at the key light."),
  shadeKey: n("shading", 0.6, "of the colour", "Added for a fiber square to the key light (lighting along the fiber)."),

  // Drawing.
  minWidth_px: n("drawing", 1, "pixel", "A thinner fiber is drawn this wide and faded to match, except in the No fade mode."),
  turn_degPerSecond: n("drawing", 20, "degrees a second", "How fast the fly turns when Turn slowly is on."),

  // The fixed views, in subject.ts and stage.ts. The field of view and the side-on direction are the app's.
  wholeMargin: n("view", 0.06, "of the picture", "The whole-fly view stands back until the fly, as measured at 100%, leaves this share of the picture clear on each side at the turn angle where it reaches furthest."),
  closeAlong: n("view", [0.02, 0.6], "of the tying length", "The close view's box along the shank: the collar and the front half of the body."),
  closeHalfHeight_mm: n("view", 2.6, "mm", "The close view's box reaches this far above and below the shank's line."),
  closeHalfDepth_mm: n("view", 1, "mm", "The close view's box reaches this far towards and away from the tier."),
  tailAlong: n("view", [0.95, 1.5], "of the tying length", "The box of the close view of the tail along the shank. That view is for pictures only: no button leads to it."),
  tailViewHeight_mm: n("view", [-2.6, 3.4], "mm", "That box from below the shank's line to above it."),
  tailViewHalfDepth_mm: n("view", 1, "mm", "That box towards and away from the tier."),
} as const;

export const INVENTED: readonly Invented[] = Object.entries(NUMBERS).map(([id, entry]) => ({ id, ...entry }));

/* ------------------------------------------------------------------ */
/* Seeded numbers                                                       */
/* ------------------------------------------------------------------ */

const TAU = 6.283185307179586;
const DEG = TAU / 360;

/**
 * a * b modulo 2^32, for 32-bit integers, as Math.imul gives it but unsigned.
 * Each partial product is under 2^48, so every step is exact in a double.
 */
export function mul32(a: number, b: number): number {
  const x = a >>> 0;
  const y = b >>> 0;
  return ((x & 0xffff) * y + (((x >>> 16) * y) & 0xffff) * 65536) >>> 0;
}

/** FNV-1a over a name, started from a seed: the seed of one set. The spike's own derivation; it sets no precedent. */
export function seedOf(seed: number, id: string): number {
  let h = (0x811c9dc5 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < id.length; i++) h = mul32(h ^ id.charCodeAt(i), 0x01000193);
  return h;
}

/** The state of one generator. Kept in an object so a set does not make a closure for each fiber. */
interface Rng {
  a: number;
}

/** Starts fiber `i` of a set afresh, so a fiber does not change when others are added. */
function reseed(r: Rng, setSeed: number, i: number): void {
  r.a = (mul32(setSeed ^ 0x9e3779b9, 0x85ebca6b) + mul32(i + 1, 0xc2b2ae35)) >>> 0;
}

/** mulberry32: 32-bit integer steps only. A number from 0 up to, not including, 1. */
function next(r: Rng): number {
  r.a = (r.a + 0x6d2b79f5) >>> 0;
  let t = r.a;
  t = mul32(t ^ (t >>> 15), t | 1);
  t ^= t + mul32(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The numbers a seed gives, for tests. */
export function sequence(seed: number, count: number): number[] {
  const r: Rng = { a: seed >>> 0 };
  return Array.from({ length: count }, () => next(r));
}

/* ------------------------------------------------------------------ */
/* Colour ramps                                                         */
/* ------------------------------------------------------------------ */

/** A ramp of #rgb or #rrggbb stops as sRGB bytes, 3 for each stop. */
function rampBytes(ramp: readonly string[]): Uint8Array {
  if (ramp.length === 0) throw new Error("a colour ramp needs at least one colour");
  const out = new Uint8Array(3 * ramp.length);
  ramp.forEach((hex, i) => {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}` : h;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`expected a #rgb or #rrggbb colour, got ${hex}`);
    out[3 * i] = parseInt(full.slice(0, 2), 16);
    out[3 * i + 1] = parseInt(full.slice(2, 4), 16);
    out[3 * i + 2] = parseInt(full.slice(4, 6), 16);
  });
  return out;
}

/** The colour at k (0..1) along a ramp, scaled by `gain`, packed as 0xRRGGBB. */
function rampAt(stops: Uint8Array, k: number, gain = 1): number {
  const count = stops.length / 3;
  let r: number;
  let g: number;
  let b: number;
  if (count === 1) {
    r = stops[0]!;
    g = stops[1]!;
    b = stops[2]!;
  } else {
    const x = Math.min(Math.max(k, 0), 1) * (count - 1);
    const i = Math.min(Math.floor(x), count - 2);
    const f = x - i;
    r = stops[3 * i]! + (stops[3 * i + 3]! - stops[3 * i]!) * f;
    g = stops[3 * i + 1]! + (stops[3 * i + 4]! - stops[3 * i + 1]!) * f;
    b = stops[3 * i + 2]! + (stops[3 * i + 5]! - stops[3 * i + 2]!) * f;
  }
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * gain)));
  return byte(r) * 65536 + byte(g) * 256 + byte(b);
}

/** The colour at k (0..1) along a ramp, scaled by `gain`, as #rrggbb, for a renderer's own material. */
export function rampColor(ramp: readonly string[], k: number, gain = 1): string {
  return `#${rampAt(rampBytes(ramp), k, gain).toString(16).padStart(6, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Writing strips                                                       */
/* ------------------------------------------------------------------ */

/** A set of fibers, ready to hand to any renderer. One draw call. */
export interface FiberSet {
  /** Strips in the set. */
  readonly fibers: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  /** 3 per vertex, millimetres: the centerline point. Both edges hold the same point. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length: the fiber's direction at that point. */
  readonly tangents: Float32Array;
  /** 4 per vertex: side (-1 or +1), t (0 root .. 1 tip), half width in mm, u (progress 0..1). */
  readonly params: Float32Array;
  /** 4 per vertex: the colour as sRGB bytes, then the depth in the bundle (0 outside .. 255 core). */
  readonly colors: Uint8Array;
  readonly indices: Uint32Array;
}

interface Writer {
  readonly set: FiberSet;
  /** Next vertex. */
  v: number;
  /** Next index. */
  ix: number;
}

/** Room for `fibers` strips with `points` centerline points and `pieces` pieces in all. */
function writer(fibers: number, points: number, pieces: number): Writer {
  const vertexCount = 2 * points;
  const triangleCount = 2 * pieces;
  return {
    set: {
      fibers,
      vertexCount,
      triangleCount,
      positions: new Float32Array(3 * vertexCount),
      tangents: new Float32Array(3 * vertexCount),
      params: new Float32Array(4 * vertexCount),
      colors: new Uint8Array(4 * vertexCount),
      indices: new Uint32Array(3 * triangleCount),
    },
    v: 0,
    ix: 0,
  };
}

/**
 * Writes one centerline point of a strip: its two vertices, and, unless it is
 * the strip's first point, the two triangles back to the point before.
 * (dx, dy, dz) is the fiber's direction there, of any length but zero.
 */
function put(
  w: Writer,
  first: boolean,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  t: number,
  half_mm: number,
  u: number,
  rgb: number,
  depth: number,
): void {
  const { positions, tangents, params, colors, indices } = w.set;
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const k = l > 1e-12 ? 1 / l : 0;
  const tx = l > 1e-12 ? dx * k : 1;
  const ty = dy * k;
  const tz = dz * k;
  const r = Math.floor(rgb / 65536);
  const g = Math.floor(rgb / 256) % 256;
  const b = rgb % 256;
  const d = Math.min(255, Math.max(0, Math.round(depth * 255)));
  for (let side = -1; side <= 1; side += 2) {
    const v = w.v++;
    positions[3 * v] = x;
    positions[3 * v + 1] = y;
    positions[3 * v + 2] = z;
    tangents[3 * v] = tx;
    tangents[3 * v + 1] = ty;
    tangents[3 * v + 2] = tz;
    params[4 * v] = side;
    params[4 * v + 1] = t;
    params[4 * v + 2] = half_mm;
    params[4 * v + 3] = u;
    colors[4 * v] = r;
    colors[4 * v + 1] = g;
    colors[4 * v + 2] = b;
    colors[4 * v + 3] = d;
  }
  if (!first) {
    const a = w.v - 4;
    const ix = w.ix;
    indices[ix] = a;
    indices[ix + 1] = a + 1;
    indices[ix + 2] = a + 2;
    indices[ix + 3] = a + 2;
    indices[ix + 4] = a + 1;
    indices[ix + 5] = a + 3;
    w.ix = ix + 6;
  }
}

function finish(w: Writer): FiberSet {
  if (w.v !== w.set.vertexCount || w.ix !== w.set.indices.length) throw new Error(`a fiber set was written short: ${w.v} of ${w.set.vertexCount} vertices`);
  return w.set;
}

/** A point between the ends of a range: 0 gives its first number and 1 its second. */
const lerp = (range: readonly [number, number], k: number): number => range[0] + (range[1] - range[0]) * k;

/**
 * Two unit directions square to the unit direction (tx, ty, tz) and to each
 * other, written to `out` as six numbers. They are built against the upright
 * axis, or, once the square of the direction's upward share reaches
 * `sideSwitch`, against the axis towards the tier.
 */
function across(tx: number, ty: number, tz: number, sideSwitch: number, out: Float64Array): void {
  const upright = ty * ty < sideSwitch;
  const along = upright ? ty : tz;
  let ax = -tx * along;
  let ay = (upright ? 1 : 0) - ty * along;
  let az = (upright ? 0 : 1) - tz * along;
  const l = Math.sqrt(ax * ax + ay * ay + az * az);
  ax /= l;
  ay /= l;
  az /= l;
  out[0] = ax;
  out[1] = ay;
  out[2] = az;
  out[3] = ty * az - tz * ay;
  out[4] = tz * ax - tx * az;
  out[5] = tx * ay - ty * ax;
}

/** What a part is built on: the tying zone's length, and the surface below it (here, the thread base). */
export interface Surface {
  readonly tyingLength_mm: number;
  readonly under: Pick<RadiusProfile, "radii_mm">;
}

/* ------------------------------------------------------------------ */
/* Hackle collar                                                        */
/* ------------------------------------------------------------------ */

export interface CollarParams {
  readonly on: Surface;
  /** 1 is 100%: scales the number of barbs. Each barb keeps its web. */
  readonly density: number;
  /** Library fields (kind "hackle"). */
  readonly stemRadius_mm: number;
  readonly barbLength_mm: readonly [number, number];
  readonly barbsPerMm: number;
  readonly colorRamp: readonly string[];
  /** The schema's hackle_collar fields, with the spike's own values. */
  readonly station: number;
  readonly turns: number;
  readonly sweep_deg: number;
  /** Invented: see NUMBERS. */
  readonly barbRadius_mm: number;
  readonly sides: number;
  readonly spacingJitter: number;
  readonly sideSplay_deg: number;
  readonly sweepSpread_deg: number;
  readonly aroundSpread_deg: number;
  readonly lengthTaper: number;
  readonly lengthJitter: number;
  readonly bend: readonly [number, number];
  readonly bendSide: number;
  readonly tipWidth: number;
  readonly segments: number;
  readonly webShare: number;
  readonly webPerMm: number;
  readonly webLength_mm: readonly [number, number];
  readonly webRadius_mm: number;
  readonly webAngle_deg: readonly [number, number];
  readonly webTurn_deg: number;
  readonly webTipWidth: number;
  readonly webSegments: number;
  readonly stemSegmentsPerTurn: number;
  readonly stemMinPieces: number;
  readonly stemDarken: number;
  readonly grow: number;
  readonly depth_mm: number;
}

export interface CollarSet extends FiberSet {
  readonly barbs: number;
  /** The barbules of the webby base, all barbs' together. */
  readonly web: number;
}

/**
 * A wound stem and its barbs. The stem is a helix of touching turns, wound
 * forward from `station` in the standard sense, starting on top.
 *
 * Barbs leave the stem's two sides in turn. Each stands out from the shank,
 * leans back by the sweep, a little less on one side and a little more on the
 * other, curves rearward, and curls to one side or the other over its outer
 * half. Barbs shorten from the first turn to the last, as along a feather,
 * and a barb's strip, measured along its curve, has the barb's length, which
 * is inside the library's range. The part of a barb next to the stem is
 * webby: it carries short barbules that point to the barbs beside it.
 *
 * The first strip is the stem. Then each barb's strip is followed by the
 * strips of its web.
 */
export function hackleCollar(q: CollarParams, seed: number): CollarSet {
  const L = q.on.tyingLength_mm;
  const R = profileRadiusAt(q.on.under, q.station) + q.stemRadius_mm;
  const pitch = 2 * q.stemRadius_mm;
  const x0 = q.station * L;
  const total = TAU * q.turns;
  const round = TAU * R;
  const stemLength = q.turns * Math.sqrt(round * round + pitch * pitch);
  const barbs = Math.round(q.density * q.barbsPerMm * q.sides * stemLength);
  const stemPieces = Math.max(q.stemMinPieces, Math.round(q.turns * q.stemSegmentsPerTurn));
  const setSeed = seedOf(seed, "collar");
  const r: Rng = { a: 0 };

  // Where a barb sits along the stem and how long it is are the first two numbers its generator gives,
  // so the web can be counted before anything is written.
  let along = 0;
  let length = 0;
  const start = (i: number): void => {
    reseed(r, setSeed, i);
    along = (i + 0.5 + (next(r) - 0.5) * q.spacingJitter) / barbs;
    const share = 0.5 + (0.5 - along) * q.lengthTaper + (next(r) - 0.5) * q.lengthJitter;
    length = lerp(q.barbLength_mm, Math.min(Math.max(share, 0), 1));
  };
  const webOf = (barbLength: number): number => Math.round(q.webPerMm * q.webShare * barbLength);
  let web = 0;
  for (let i = 0; i < barbs; i++) {
    start(i);
    web += webOf(length);
  }

  const w = writer(
    barbs + web + 1,
    stemPieces + 1 + barbs * (q.segments + 1) + web * (q.webSegments + 1),
    stemPieces + barbs * q.segments + web * q.webSegments,
  );
  const stops = rampBytes(q.colorRamp);

  const stemColor = rampAt(stops, 0, q.stemDarken);
  for (let k = 0; k <= stemPieces; k++) {
    const t = k / stemPieces;
    const a = total * t;
    const [s, c] = sinCos(a);
    put(w, k === 0, x0 - (pitch * a) / TAU, R * c, R * s, -pitch / TAU, -R * s, R * c, t, q.stemRadius_mm, t * (1 - q.grow), stemColor, 1);
  }

  const depthAt = (y: number, z: number): number => 1 - (Math.sqrt(y * y + z * z) - R) / q.depth_mm;
  // One barb's points, for a barb of length 1 that leaves the origin.
  const shape = new Float64Array(3 * (q.segments + 1));
  for (let i = 0; i < barbs; i++) {
    start(i);
    const a = along * total;
    const [s, c] = sinCos(a);
    const rootX = x0 - (pitch * a) / TAU;
    const rootY = R * c;
    const rootZ = R * s;
    // The stem's two sides in turn: the front side leans less, the rear side more.
    const side = i % 2 === 0 ? -1 : 1;
    const [js, jc] = sinCos(a + (next(r) - 0.5) * q.aroundSpread_deg * DEG);
    const [ss, sc] = sinCos((q.sweep_deg + side * q.sideSplay_deg + (next(r) - 0.5) * q.sweepSpread_deg) * DEG);
    // Out from the shank, leaning back towards the rear (+X). Round the shank there is (0, -js, jc).
    const dirX = ss;
    const dirY = jc * sc;
    const dirZ = js * sc;
    const bend = lerp(q.bend, next(r));
    const curl = (next(r) - 0.5) * 2 * q.bendSide;
    const color = rampAt(stops, next(r));
    const u0 = along * (1 - q.grow);
    // The barb's shape for a length of 1: straight out, a curve rearward, and a curl round the shank over its outer half.
    // Its strip is then scaled so that the strip itself, along its curve, is as long as the barb.
    let drawn = 0;
    for (let k = 0; k <= q.segments; k++) {
      const t = k / q.segments;
      const t2 = t * t;
      shape[3 * k] = t * dirX + bend * t2;
      shape[3 * k + 1] = t * dirY - curl * t2 * t * js;
      shape[3 * k + 2] = t * dirZ + curl * t2 * t * jc;
      if (k > 0) {
        const ax = shape[3 * k]! - shape[3 * k - 3]!;
        const ay = shape[3 * k + 1]! - shape[3 * k - 2]!;
        const az = shape[3 * k + 2]! - shape[3 * k - 1]!;
        drawn += Math.sqrt(ax * ax + ay * ay + az * az);
      }
    }
    const scale = length / drawn;
    for (let k = 0; k <= q.segments; k++) {
      const t = k / q.segments;
      const y = rootY + scale * shape[3 * k + 1]!;
      const z = rootZ + scale * shape[3 * k + 2]!;
      put(
        w,
        k === 0,
        rootX + scale * shape[3 * k]!,
        y,
        z,
        dirX + 2 * bend * t,
        dirY - 3 * curl * t * t * js,
        dirZ + 3 * curl * t * t * jc,
        t,
        q.barbRadius_mm * (1 + (q.tipWidth - 1) * t),
        u0 + q.grow * t,
        color,
        depthAt(y, z),
      );
    }

    // The web: barbules along the part of the barb next to the stem.
    const count = webOf(length);
    for (let j = 0; j < count; j++) {
      const tw = (q.webShare * (j + next(r))) / count;
      const tw2 = tw * tw;
      const baseX = rootX + scale * (tw * dirX + bend * tw2);
      const baseY = rootY + scale * (tw * dirY - curl * tw2 * tw * js);
      const baseZ = rootZ + scale * (tw * dirZ + curl * tw2 * tw * jc);
      // The barb's direction there.
      let tx = dirX + 2 * bend * tw;
      let ty = dirY - 3 * curl * tw2 * js;
      let tz = dirZ + 3 * curl * tw2 * jc;
      let l = Math.sqrt(tx * tx + ty * ty + tz * tz);
      tx /= l;
      ty /= l;
      tz /= l;
      // Across the barb in the feather's flat, which is round the shank, and the direction square to both.
      const lean = -ty * js + tz * jc;
      let ex = -tx * lean;
      let ey = -js - ty * lean;
      let ez = jc - tz * lean;
      l = Math.sqrt(ex * ex + ey * ey + ez * ez);
      ex /= l;
      ey /= l;
      ez /= l;
      const nx = ty * ez - tz * ey;
      const ny = tz * ex - tx * ez;
      const nz = tx * ey - ty * ex;
      const [os, oc] = sinCos((next(r) - 0.5) * 2 * q.webTurn_deg * DEG);
      const to = j % 2 === 0 ? -1 : 1;
      const outX = to * (ex * oc + nx * os);
      const outY = to * (ey * oc + ny * os);
      const outZ = to * (ez * oc + nz * os);
      const [ws, wc] = sinCos(lerp(q.webAngle_deg, next(r)) * DEG);
      const d1x = tx * wc + outX * ws;
      const d1y = ty * wc + outY * ws;
      const d1z = tz * wc + outZ * ws;
      // Longest next to the stem, half that at the outer end of the web.
      const len = lerp(q.webLength_mm, next(r)) * (1 - (0.5 * tw) / q.webShare);
      for (let k = 0; k <= q.webSegments; k++) {
        const t = k / q.webSegments;
        const y = baseY + len * d1y * t;
        const z = baseZ + len * d1z * t;
        put(
          w,
          k === 0,
          baseX + len * d1x * t,
          y,
          z,
          d1x,
          d1y,
          d1z,
          t,
          q.webRadius_mm * (1 + (q.webTipWidth - 1) * t),
          u0 + q.grow * (tw + (1 - tw) * t),
          color,
          depthAt(y, z),
        );
      }
    }
  }
  return { ...finish(w), barbs, web };
}

/* ------------------------------------------------------------------ */
/* Dubbed body: a shell and the strands on it                           */
/* ------------------------------------------------------------------ */

export interface BodyParams {
  readonly on: Surface;
  /** 1 is 100%: scales the number of strands. */
  readonly density: number;
  /** Library fields (kind "dubbing"). */
  readonly fiberRadius_mm: number;
  readonly fuzz: number;
  readonly colorRamp: readonly string[];
  /** The schema's dubbing_body fields with a linear profile: the outer radius at `from` and at `to`. */
  readonly from: number;
  readonly to: number;
  readonly rFrom_mm: number;
  readonly rTo_mm: number;
  /** Invented: see NUMBERS. */
  readonly shoulder_mm: number;
  readonly perMm2: number;
  readonly haloPerFuzz: number;
  readonly length_mm: readonly [number, number];
  readonly haloLength_mm: readonly [number, number];
  readonly lay_deg: number;
  readonly crimp_deg: number;
  readonly climb_deg: number;
  readonly haloCrimp_deg: number;
  readonly haloStand_deg: readonly [number, number];
  readonly mat_mm: readonly [number, number];
  readonly tipWidth: number;
  readonly segments: number;
  readonly haloSegments: number;
  readonly grow: number;
  readonly depth_mm: number;
  readonly rings: number;
  readonly shoulderRings: number;
  readonly sides: number;
  readonly areaSlices: number;
}

/** The body's outer radius at x: the linear profile, never inside the surface below, with each end rounded down to it. */
export function bodyRadius(q: BodyParams, x: number): number {
  const L = q.on.tyingLength_mm;
  const xa = q.from * L;
  const xb = q.to * L;
  const k = (x - xa) / (xb - xa);
  const below = profileRadiusAt(q.on.under, Math.min(Math.max(x / L, 0), 1));
  const r = q.rFrom_mm + (q.rTo_mm - q.rFrom_mm) * k;
  // A quarter-circle shoulder at each end.
  const edge = Math.min(Math.abs(x - xa), Math.abs(x - xb)) / q.shoulder_mm;
  const rounded = edge >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - edge) * (1 - edge)));
  return below + Math.max(r - below, 0) * rounded;
}

/** A plain mesh the renderer can draw as it is. `u` is the progress along the body, from `from` to `to`. */
export interface ShellMesh {
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly u: Float32Array;
  readonly indices: Uint32Array;
}

/**
 * Where the shell's rings stand along the body, from `from` to `to`: on each
 * shoulder `shoulderRings` of them, in equal steps of the quarter turn that
 * rounds it, and the rest evenly spaced between the shoulders.
 */
export function shellRingsAt(q: BodyParams): Float64Array {
  const L = q.on.tyingLength_mm;
  const xa = q.from * L;
  const xb = q.to * L;
  const way = xb > xa ? 1 : -1;
  const span = Math.abs(xb - xa);
  const shoulder = Math.min(q.shoulder_mm, span / 2);
  const each = Math.max(1, Math.min(q.shoulderRings, Math.floor((q.rings - 1) / 2)));
  const between = q.rings - 2 * each;
  const at = new Float64Array(q.rings + 1);
  for (let i = 0; i <= q.rings; i++) {
    if (i <= each) {
      // A quarter turn in `each` steps: the shoulder's radius there is the sine of the angle, its place one less the cosine.
      at[i] = xa + way * shoulder * (1 - sinCos((TAU * i) / (4 * each))[1]);
    } else if (i >= q.rings - each) {
      at[i] = xb - way * shoulder * (1 - sinCos((TAU * (q.rings - i)) / (4 * each))[1]);
    } else {
      at[i] = xa + way * (shoulder + ((span - 2 * shoulder) * (i - each)) / between);
    }
  }
  return at;
}

/** The opaque shell whose outer radius follows the profile (docs/ARCHITECTURE.md, section 4). Nothing in it is random. */
export function bodyShell(q: BodyParams): ShellMesh {
  const L = q.on.tyingLength_mm;
  const xa = q.from * L;
  const xb = q.to * L;
  const { rings, sides } = q;
  const at = shellRingsAt(q);
  const radii = new Float64Array(rings + 1);
  for (let i = 0; i <= rings; i++) radii[i] = bodyRadius(q, at[i]!);
  const vertexCount = (rings + 1) * sides;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  const indices = new Uint32Array(rings * sides * 6);
  for (let i = 0; i <= rings; i++) {
    const x = at[i]!;
    const radius = radii[i]!;
    // The outline's direction at this ring, from the rings either side of it. The normal is square to it, pointing out.
    const before = i > 0 ? i - 1 : 0;
    const after = i < rings ? i + 1 : rings;
    const run = Math.abs(at[after]! - at[before]!);
    const rise = (radii[after]! - radii[before]!) * (at[after]! > at[before]! ? 1 : -1);
    const nl = Math.sqrt(run * run + rise * rise);
    const nx = nl > 0 ? -rise / nl : 0;
    const nr = nl > 0 ? run / nl : 1;
    for (let j = 0; j < sides; j++) {
      const [s, c] = sinCos((TAU * j) / sides);
      const v = i * sides + j;
      positions[3 * v] = x;
      positions[3 * v + 1] = radius * c;
      positions[3 * v + 2] = radius * s;
      normals[3 * v] = nx;
      normals[3 * v + 1] = c * nr;
      normals[3 * v + 2] = s * nr;
      u[v] = (x - xa) / (xb - xa);
    }
  }
  // Counter-clockwise seen from outside, whichever way the body runs along X.
  const flip = xb > xa;
  let ix = 0;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      const quad = flip ? [a, b, c, c, b, d] : [a, c, b, b, c, d];
      for (const index of quad) indices[ix++] = index;
    }
  }
  return { vertexCount, triangleCount: indices.length / 3, positions, normals, u, indices };
}

export interface BodySet extends FiberSet {
  /** Strands that lie on the body. They come first in the buffers, the lowest first. */
  readonly lying: number;
  /** Strands that stand out as the halo. They come last. */
  readonly halo: number;
}

/**
 * The strands on the shell, spread evenly over its area. Dubbing is wound
 * on, so a strand sets off round the body, turned a little along it. It is
 * crimped: each piece turns from the one before by a seeded kink.
 *
 * Most strands are short and lie on the body, following its curve, each at a
 * height of its own above the shell so that they cross over and under. They
 * are written lowest first, so with blending the upper ones are drawn over
 * the lower. The last few, a share set by the library's fuzz, are longer and
 * rise as they go, so their ends stand out as a halo.
 *
 * A strand's depth in the bundle is 1 on the shell and 0 clear of the lying
 * strands.
 */
export function dubbingFuzz(q: BodyParams, seed: number): BodySet {
  const L = q.on.tyingLength_mm;
  const xa = q.from * L;
  const xb = q.to * L;
  const lo = Math.min(xa, xb);
  const hi = Math.max(xa, xb);
  // The shell's area in slices, so strands are spread evenly over it.
  const slices = q.areaSlices;
  const cumulative = new Float64Array(slices + 1);
  for (let i = 0; i < slices; i++) {
    const x = xa + ((xb - xa) * (i + 0.5)) / slices;
    cumulative[i + 1] = cumulative[i]! + (TAU * bodyRadius(q, x) * Math.abs(xb - xa)) / slices;
  }
  const area = cumulative[slices]!;
  const count = Math.round(q.density * q.perMm2 * area);
  const halo = Math.min(count, Math.round(count * q.fuzz * q.haloPerFuzz));
  const lying = count - halo;
  const w = writer(count, lying * (q.segments + 1) + halo * (q.haloSegments + 1), lying * q.segments + halo * q.haloSegments);
  const stops = rampBytes(q.colorRamp);
  const setSeed = seedOf(seed, "body");
  const r: Rng = { a: 0 };
  // One strand's points, and how far above the shell each is.
  const most = Math.max(q.segments, q.haloSegments);
  const node = new Float64Array(3 * (most + 1));
  const above = new Float64Array(most + 1);
  const floor_mm = q.mat_mm[0];
  for (let i = 0; i < count; i++) {
    reseed(r, setSeed, i);
    const target = next(r) * area;
    let low = 0;
    let high = slices;
    while (low + 1 < high) {
      const mid = (low + high) >> 1;
      if (cumulative[mid]! <= target) low = mid;
      else high = mid;
    }
    const k = (low + (target - cumulative[low]!) / (cumulative[low + 1]! - cumulative[low]!)) / slices;
    let x = xa + (xb - xa) * k;
    // Round the shank: out from it at angle a is (0, cos a, sin a).
    let angle = TAU * next(r);
    const standing = i >= lying;
    const pieces = standing ? q.haloSegments : q.segments;
    const pick = next(r);
    const length = lerp(standing ? q.haloLength_mm : q.length_mm, pick * next(r));
    const step = length / pieces;
    // A lying strand keeps near its own height in the mat. A halo strand starts at the bottom of it and rises.
    let h = standing ? floor_mm : lerp(q.mat_mm, (i + 0.5) / lying);
    const sense = next(r) < 0.5 ? -1 : 1;
    let heading = (next(r) - 0.5) * 2 * q.lay_deg * DEG;
    const stand = standing ? lerp(q.haloStand_deg, next(r)) * DEG : 0;
    const crimp = (standing ? q.haloCrimp_deg : q.crimp_deg) * DEG;
    const color = rampAt(stops, next(r));
    let rho = bodyRadius(q, x) + h;
    const [s0, c0] = sinCos(angle);
    node[0] = x;
    node[1] = rho * c0;
    node[2] = rho * s0;
    above[0] = h;
    let turn = 0;
    for (let j = 1; j <= pieces; j++) {
      // The crimp: half the turn before, plus a seeded kink.
      turn = 0.5 * turn + (next(r) - 0.5) * 2 * crimp;
      heading += turn;
      const kink = next(r) - 0.5;
      const climb = standing ? (stand * j) / pieces + kink * 2 * crimp : kink * 2 * q.climb_deg * DEG;
      const [hs, hc] = sinCos(heading);
      const [cs, cc] = sinCos(climb);
      let forward = hs * cc * step;
      // A strand that would run off an end of the body turns back along it.
      if (x + forward < lo || x + forward > hi) {
        forward = -forward;
        heading = -heading;
      }
      x += forward;
      angle += (sense * hc * cc * step) / rho;
      h = Math.max(floor_mm, h + cs * step);
      rho = bodyRadius(q, x) + h;
      const [s, c] = sinCos(angle);
      node[3 * j] = x;
      node[3 * j + 1] = rho * c;
      node[3 * j + 2] = rho * s;
      above[j] = h;
    }
    const u0 = k * (1 - q.grow);
    for (let j = 0; j <= pieces; j++) {
      const t = j / pieces;
      const a = 3 * (j > 0 ? j - 1 : 0);
      const b = 3 * (j < pieces ? j + 1 : pieces);
      put(
        w,
        j === 0,
        node[3 * j]!,
        node[3 * j + 1]!,
        node[3 * j + 2]!,
        node[b]! - node[a]!,
        node[b + 1]! - node[a + 1]!,
        node[b + 2]! - node[a + 2]!,
        t,
        q.fiberRadius_mm * (1 + (q.tipWidth - 1) * t),
        u0 + q.grow * t,
        color,
        1 - above[j]! / q.depth_mm,
      );
    }
  }
  return { ...finish(w), lying, halo };
}

/* ------------------------------------------------------------------ */
/* Marabou tail                                                         */
/* ------------------------------------------------------------------ */

/** Every field but `on` and `density` is invented: the library has no marabou. See NUMBERS. */
export interface TailParams {
  readonly on: Surface;
  /** 1 is 100%: scales the number of barbs. Each barb keeps its barbules. */
  readonly density: number;
  readonly station: number;
  readonly barbs: number;
  /** As a share of the tying length, like the schema's `length: { ratio }`. */
  readonly lengthRatio: number;
  readonly lengthSpread: readonly [number, number];
  readonly splay_deg: number;
  readonly clumps: number;
  readonly clumpSpread_deg: number;
  readonly rise: number;
  readonly tieIn_mm: number;
  readonly tieInAlong_mm: number;
  readonly tieInLift_mm: number;
  readonly curl: readonly [number, number];
  readonly curlOwn: number;
  readonly wobble: number;
  readonly barbRadius_mm: number;
  readonly barbTipWidth: number;
  readonly barbSegments: number;
  readonly barbShare: number;
  readonly barbulesPerMm: number;
  readonly barbuleLength_mm: readonly [number, number];
  readonly barbuleLengthSpread: readonly [number, number];
  readonly barbuleRadius_mm: number;
  readonly barbuleTipWidth: number;
  readonly barbuleSegments: number;
  readonly barbuleTurn_deg: number;
  readonly barbuleTurnSpread_deg: number;
  readonly barbuleLift_deg: readonly [number, number];
  readonly barbuleDroop: readonly [number, number];
  readonly barbuleSway: number;
  readonly shadeSpread: number;
  readonly core_mm: number;
  readonly sideSwitch: number;
  readonly colorRamp: readonly string[];
}

export interface TailSet extends FiberSet {
  readonly barbs: number;
  readonly barbules: number;
}

/**
 * A marabou tail: barbs leaving a spot on top of the shank towards the rear,
 * in a few loose clumps. Each clump has a direction of its own inside the
 * tail's cone and a way it curls; a barb takes its clump's, give or take.
 * A barb is built piece by piece: straight at the root, it turns more and
 * more towards the tip, and wanders a little at random as it goes.
 *
 * Each barb carries barbules, unevenly placed along it, that stand out on all
 * sides at seeded angles and lengths and curve towards its tip or to a side.
 * A barb's strip comes first, then its barbules'. The depth in the bundle is
 * 1 on the tail's axis and falls to 0 one clump's spread away from it, so
 * only the middle of the tail is drawn in shadow.
 */
export function marabouTail(q: TailParams, seed: number): TailSet {
  const L = q.on.tyingLength_mm;
  const top = profileRadiusAt(q.on.under, q.station);
  const setSeed = seedOf(seed, "tail");
  const barbs = Math.round(q.barbs * q.density);
  const r: Rng = { a: 0 };

  // A barb's length is the first number its generator gives, so the barbules can be counted before anything is written.
  let barbules = 0;
  for (let i = 0; i < barbs; i++) {
    reseed(r, setSeed, i);
    const length = q.lengthRatio * L * lerp(q.lengthSpread, next(r));
    barbules += Math.round(q.barbulesPerMm * length);
  }
  const pieces = q.barbSegments;
  const w = writer(barbs + barbules, barbs * (pieces + 1) + barbules * (q.barbuleSegments + 1), barbs * pieces + barbules * q.barbuleSegments);
  const stops = rampBytes(q.colorRamp);

  // The tail's axis, for the depth in the bundle: from the tie-in, rearward and slightly up. The shadow reaches as far
  // from it as one clump spreads.
  const axisL = Math.sqrt(1 + q.rise * q.rise);
  const axisX = 1 / axisL;
  const axisY = q.rise / axisL;
  const originX = q.station * L;
  const originY = top + q.tieInLift_mm;
  const [splaySin, splayCos] = sinCos(q.clumpSpread_deg * DEG);
  const widen = splaySin / splayCos;
  const depthAt = (x: number, y: number, z: number): number => {
    const px = x - originX;
    const py = y - originY;
    const s = px * axisX + py * axisY;
    const off = Math.sqrt(Math.max(0, px * px + py * py + z * z - s * s));
    return 1 - off / (q.core_mm + Math.max(s, 0) * widen);
  };

  // The clumps: for each, its direction inside the tail's cone, and the way round its barbs curl.
  const clumps = Math.max(1, Math.round(q.clumps));
  const clump = new Float64Array(4 * clumps);
  const clumpSeed = seedOf(seed, "tail-clumps");
  for (let c = 0; c < clumps; c++) {
    reseed(r, clumpSeed, c);
    const [cs, cc] = sinCos(q.splay_deg * DEG * Math.sqrt(next(r)));
    const [ws, wc] = sinCos(TAU * next(r));
    const dx = cc;
    const dy = cs * wc + q.rise;
    const dz = cs * ws;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    clump[4 * c] = dx / l;
    clump[4 * c + 1] = dy / l;
    clump[4 * c + 2] = dz / l;
    clump[4 * c + 3] = TAU * next(r);
  }

  // One barb's points and its direction at each, and two directions square to a third.
  const node = new Float64Array(3 * (pieces + 1));
  const heading = new Float64Array(3 * (pieces + 1));
  const side = new Float64Array(6);

  for (let i = 0; i < barbs; i++) {
    reseed(r, setSeed, i);
    const length = q.lengthRatio * L * lerp(q.lengthSpread, next(r));
    const count = Math.round(q.barbulesPerMm * length);
    const [ps, pc] = sinCos(TAU * next(r));
    const spot = q.tieIn_mm * Math.sqrt(next(r));
    const rootX = originX - q.tieInAlong_mm * next(r);
    const rootY = originY + spot * Math.abs(pc);
    const rootZ = spot * ps;
    // The barb's clump, and its own direction in the clump's cone.
    const c = 4 * Math.min(clumps - 1, Math.floor(next(r) * clumps));
    const cx = clump[c]!;
    const cy = clump[c + 1]!;
    const cz = clump[c + 2]!;
    across(cx, cy, cz, q.sideSwitch, side);
    const [os, oc] = sinCos(q.clumpSpread_deg * DEG * Math.sqrt(next(r)));
    const [vs, vc] = sinCos(TAU * next(r));
    let dx = cx * oc + (side[0]! * vc + side[3]! * vs) * os;
    let dy = cy * oc + (side[1]! * vc + side[4]! * vs) * os;
    let dz = cz * oc + (side[2]! * vc + side[5]! * vs) * os;
    // Two directions square to the barb at its root, and the one it curls towards: its clump's, give or take.
    across(dx, dy, dz, q.sideSwitch, side);
    const e1x = side[0]!;
    const e1y = side[1]!;
    const e1z = side[2]!;
    const e2x = side[3]!;
    const e2y = side[4]!;
    const e2z = side[5]!;
    const [bs, bc] = sinCos(clump[c + 3]! + (next(r) - 0.5) * TAU * q.curlOwn);
    const swayX = e1x * bc + e2x * bs;
    const swayY = e1y * bc + e2y * bs;
    const swayZ = e1z * bc + e2z * bs;
    const curl = lerp(q.curl, next(r));
    const shade = next(r);
    const phase = TAU * next(r);
    const barbColor = rampAt(stops, shade);

    // The barb, piece by piece.
    const step = length / pieces;
    node[0] = rootX;
    node[1] = rootY;
    node[2] = rootZ;
    heading[0] = dx;
    heading[1] = dy;
    heading[2] = dz;
    for (let k = 1; k <= pieces; k++) {
      const t = k / pieces;
      // The turning grows with the square of the way along, and adds up to `curl` at the tip.
      const turn = (3 * curl * t * t) / pieces;
      const w1 = (next(r) - 0.5) * 2 * q.wobble * t;
      const w2 = (next(r) - 0.5) * 2 * q.wobble * t;
      dx += swayX * turn + e1x * w1 + e2x * w2;
      dy += swayY * turn + e1y * w1 + e2y * w2;
      dz += swayZ * turn + e1z * w1 + e2z * w2;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dx /= l;
      dy /= l;
      dz /= l;
      node[3 * k] = node[3 * k - 3]! + dx * step;
      node[3 * k + 1] = node[3 * k - 2]! + dy * step;
      node[3 * k + 2] = node[3 * k - 1]! + dz * step;
      heading[3 * k] = dx;
      heading[3 * k + 1] = dy;
      heading[3 * k + 2] = dz;
    }
    for (let k = 0; k <= pieces; k++) {
      const t = k / pieces;
      const x = node[3 * k]!;
      const y = node[3 * k + 1]!;
      const z = node[3 * k + 2]!;
      put(w, k === 0, x, y, z, heading[3 * k]!, heading[3 * k + 1]!, heading[3 * k + 2]!, t, q.barbRadius_mm * (1 + (q.barbTipWidth - 1) * t), q.barbShare * t, barbColor, depthAt(x, y, z));
    }

    for (let j = 0; j < count; j++) {
      // Somewhere in its own stretch of the barb, not at its middle.
      const tj = (j + next(r)) / count;
      const at = tj * pieces;
      const piece = Math.min(pieces - 1, Math.floor(at));
      const f = at - piece;
      const n0 = 3 * piece;
      const baseX = node[n0]! + (node[n0 + 3]! - node[n0]!) * f;
      const baseY = node[n0 + 1]! + (node[n0 + 4]! - node[n0 + 1]!) * f;
      const baseZ = node[n0 + 2]! + (node[n0 + 5]! - node[n0 + 2]!) * f;
      // The barb's direction there, and two directions square to it.
      const tx = heading[n0 + 3]!;
      const ty = heading[n0 + 4]!;
      const tz = heading[n0 + 5]!;
      across(tx, ty, tz, q.sideSwitch, side);
      const [qs, qc] = sinCos(phase + j * q.barbuleTurn_deg * DEG + (next(r) - 0.5) * q.barbuleTurnSpread_deg * DEG);
      const outX = side[0]! * qc + side[3]! * qs;
      const outY = side[1]! * qc + side[4]! * qs;
      const outZ = side[2]! * qc + side[5]! * qs;
      // Square to the barb and to the way out: the side a barbule may sway to.
      const offX = side[3]! * qc - side[0]! * qs;
      const offY = side[4]! * qc - side[1]! * qs;
      const offZ = side[5]! * qc - side[2]! * qs;
      const [ls, lc] = sinCos(lerp(q.barbuleLift_deg, next(r)) * DEG);
      // Unit length already: the barb's direction and the way out are square to each other.
      const d1x = tx * lc + outX * ls;
      const d1y = ty * lc + outY * ls;
      const d1z = tz * lc + outZ * ls;
      // Long near the base of the barb, short at its tip.
      const len = (q.barbuleLength_mm[1] + (q.barbuleLength_mm[0] - q.barbuleLength_mm[1]) * tj) * lerp(q.barbuleLengthSpread, next(r));
      const droop = lerp(q.barbuleDroop, next(r));
      const sway = (next(r) - 0.5) * 2 * q.barbuleSway;
      const bendX = tx * droop + offX * sway;
      const bendY = ty * droop + offY * sway;
      const bendZ = tz * droop + offZ * sway;
      const color = rampAt(stops, shade + (next(r) - 0.5) * q.shadeSpread);
      const u0 = q.barbShare * tj;
      for (let k = 0; k <= q.barbuleSegments; k++) {
        const t = k / q.barbuleSegments;
        const x = baseX + len * (d1x * t + bendX * t * t);
        const y = baseY + len * (d1y * t + bendY * t * t);
        const z = baseZ + len * (d1z * t + bendZ * t * t);
        put(w, k === 0, x, y, z, d1x + 2 * t * bendX, d1y + 2 * t * bendY, d1z + 2 * t * bendZ, t, q.barbuleRadius_mm * (1 + (q.barbuleTipWidth - 1) * t), u0 + (1 - q.barbShare) * t, color, depthAt(x, y, z));
      }
    }
  }
  return { ...finish(w), barbs, barbules };
}

/** The bytes of a set's five buffers in a fixed order, one after another, for comparing two sets or hashing one. */
export function bytesOf(set: FiberSet): Uint8Array {
  const parts = [set.positions, set.tangents, set.params, set.colors, set.indices].map((a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
