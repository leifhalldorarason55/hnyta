/**
 * The bead operation: a bead on the armature, with its front rim at a station.
 *
 * A bead is rigid. Thread lies on whatever is under it, but a bead keeps its
 * own shape, and nothing is wound on it. So this generator returns four
 * things a thread wrap does not: where the bead sits (`seat`), how it gets
 * there (`slide`), the part of the tying zone it keeps later steps out of
 * (`keepOut`), and the room inside it (`bore`). The step runner uses the last
 * two to seat the steps that come after it (seating.ts): a thread wrap or a
 * body rests against the bead, and a wire wrap, which is slid along the
 * armature, goes into its bore as far as it fits. A player uses `slide`.
 *
 * HOW THE STEP AND THE MATERIAL ARE READ (working assumptions, like the hook
 * readings: the schema names these fields but does not say how they are
 * measured, and the readings are the owner's to change)
 * - B1. Where it sits. `station` is where the bead's front rim sits: the rim
 *   of the small hole, nearest station 0. The bead reaches back from there by
 *   its own length.
 * - B2. Its shape. A sphere `od_mm` across, centred on the armature's axis,
 *   with a round bore `bore_mm` across along the axis. With R = od / 2,
 *   b = bore / 2 and h = sqrt(R^2 - b^2), the front rim is the circle of radius
 *   b at x = -h from the sphere's centre, where the bore meets the sphere. A
 *   bead has rims, not flat faces.
 * - B3. Bore styles.
 *   - `plain`, or no style: the rear rim is at x = +h, with radius b. The bead
 *     is 2h long.
 *   - `countersunk`: the rear of the bore widens into a cone. The cone's mouth
 *     has radius rm = min(COUNTERSINK_MOUTH * b, COUNTERSINK_MAX_OF_OD * R).
 *     If rm is not more than b, the bead is lathed plain. Otherwise the rear
 *     rim is where a circle of radius rm lies on the sphere, at
 *     xm = sqrt(R^2 - rm^2), and the cone runs from (xm, rm) forward to
 *     (xm - depth, b), with depth = COUNTERSINK_DEPTH * (h + xm). The bead is
 *     h + xm long, shorter than a plain one. The library gives no countersink
 *     size, so the three constants are placeholders.
 *   - `slotted`: lathed as countersunk. The slot is not modelled, like the
 *     hook's barb.
 *   `length_mm`, `span`, `keepOut` and `over` all come from the length as
 *   built. The library's 3.0 mm bead (3.0 / 1.1, countersunk) has a mouth
 *   2.1 mm across and is 2.467 mm long, 0.2145 of the size 14 hook's tying
 *   zone. Its 2.8 mm bead (2.8 / 1.1, countersunk), which the Pheasant Tail
 *   Nymph has, has a mouth 1.96 mm across and is 2.287 mm long, 0.1989 of
 *   that zone.
 * - B4. Which way it faces. The small hole faces the front (the pattern's
 *   text says "small hole first"). A countersink opens to the rear.
 * - B5. In its place it is centred on the armature's axis. A real bead hangs
 *   on the wire with play, which is not modelled. Nor is the bead checked as
 *   a rigid body on its way round a hook's bend: only radii are compared (see
 *   X4 below).
 * - B6. Nothing is wound on a bead. See SEATING. A coil that was wound
 *   behind it can be slid into its bore: see THE ROOM INSIDE IT.
 * - B7. How it gets there. On a hook it goes on over the point and round the
 *   bend. On a tube it goes on over the front end. `slide` gives the way as
 *   two arc lengths on the path the bead is seated on: where the sphere's
 *   centre starts and where it stops, which is the seat.
 *   - It starts one bead's width (`od_mm`) off the armature: that far beyond
 *     the tip of the hook's point, or in front of the tube's front end. So it
 *     starts clear of the armature, with a gap of between half a bead's width
 *     and a whole one to the rim that goes on first. Nothing in the pattern
 *     says where a bead comes from. This is a reading, chosen so that the bead
 *     is seen whole before it goes on, and the owner's to change.
 *   - Off the armature it moves straight along the line the armature ends in
 *     (frameBeyond, in path.ts), and on a straight stretch of it the sphere's
 *     centre follows the armature's axis.
 *   - In a hook's bend a bead is a straight thing on a bent wire. It is held
 *     by its two rims: the wire's middle goes through the middle of each, or
 *     within a few hundredths of a millimetre of it, and the bead lies along
 *     the straight line between them. So its centre passes inside the bend.
 *     Held by its centre instead, the library's 3.0 mm bead would have the wire come
 *     out through its side, up to 0.15 mm past the edge of the small hole on
 *     the size 14 hook. Held by its rims it has the wire well inside both
 *     holes. Between them, where the wire bows furthest from the bead's axis
 *     and nobody sees it, the two can still overlap: by 0.013 mm on that hook
 *     and 0.042 mm on the size 16.
 *   - It turns with the armature's frame, so it does not roll about its axis.
 *   - It faces the same way all along (B4). So on a hook the small hole leads,
 *     as the nymph's own text says, and on a tube, where the bead comes from
 *     the other end, the countersink does.
 *   On the size 14 hook the library's 3.0 mm bead slides 22.63 mm to station
 *   0, and its 2.8 mm bead 22.54 mm.
 *   How fast it goes is the player's business.
 *
 * SEATING (a working assumption for the owner to confirm or replace)
 * A built bead reports the stations either side of it where a later step may
 * rest: the station of the last profile sample in front of it that it did not
 * write, and of the first one behind it. Between the two, the tying zone is
 * under the bead. The runner moves an end of a later thread wrap that lies
 * under a bead out to one of those stations, and refuses a wrap that lies
 * wholly under a bead or runs across one (seating.ts has the cases). A body
 * shell, a fiber_wrap or a herl_wrap, is seated as a thread wrap is. An end
 * of a later wire wrap is taken into the bore instead, where it fits (THE
 * ROOM INSIDE IT, below).
 * - A station keeps its meaning: a place along the tying zone. Where a later
 *   step is built can differ from the station it names by up to the bead's
 *   length, and the step's outcome records the move. The alternative that
 *   moves nothing is to refuse any step whose station lies under a bead, and
 *   to correct the pattern's stations.
 * - Why whole samples: a thread seated on a sample the bead did not write
 *   rests on exactly the surface that was there before the bead, with no
 *   slope to climb. Such a thread is bit for bit the thread on the surface
 *   without the bead over the same span. The cost is a gap of at most one
 *   sample between the bead's rim and the thread: the tying length over the
 *   profile's samples less one. That is 0.045 mm on the size 14 hook, under
 *   half a thread's width, and 0.098 mm on the library's 25 mm tube. The gap
 *   is that small where the thread starts, on top of the armature. A wrap's
 *   first turn is a helix, here as at the start of any thread wrap, so round
 *   the armature the bare stretch between the rim and the thread widens by
 *   one turn's pitch: to about 0.16 mm on the size 14 hook for turns 0.15 mm
 *   apart.
 * - What is seated so far is the span of a step that is wound after a bead and
 *   the turns of a whip_finish, against these edges, and the span of a
 *   wire_wrap, into the bore where it fits and against these edges where it
 *   does not. A step that ties something in at one station (`station`,
 *   `tagTo`) is not moved, and is refused where any of it lies under the bead.
 *   Bead steps are not seated. The header of seating.ts names the operations
 *   and gives the rule of each.
 * - A limit worth knowing: a step is seated because one of its ends lies
 *   under the bead, as the `from` of the nymph's lead wire does. A bead far
 *   enough back that both `from` and `to` are clear of it, one either side,
 *   has the step refused as running across it.
 *
 * THE ROOM INSIDE IT (a working assumption for the owner, like seating)
 * A built bead also reports its bore: the free radius round the axis from its
 * front rim to its rear rim, as points joined by straight lines. A plain bead
 * gives its two rims, both at half its `bore_mm`. A countersunk one gives
 * three points: the front rim, the place where the cone starts, and the rear
 * rim at the radius of the cone's mouth. These are the bore and the cone of
 * B3, as lathed. The runner reads them to slide a wire wrap into the bead as
 * far as it fits (seating.ts, seatSlidSpan). The library's 3.0 mm bead gives
 * station 0 at 0.55 mm, station 0.1287 at 0.55 mm and station 0.2145 at
 * 1.05 mm on the size 14 hook, and its 2.8 mm bead station 0 at 0.55 mm,
 * station 0.1193 at 0.55 mm and station 0.1989 at 0.98 mm. The countersink's
 * size is a placeholder, so how far a coil goes into a bead is one too.
 *
 * THE MESH
 * The outline of B2 and B3 turned about the axis in BEAD_SEGMENTS steps, in
 * the bead's own frame: the sphere's centre at the origin and +X to the rear.
 * The sphere's arc is cut in steps of the same angle, a full turn over
 * BEAD_SEGMENTS, out from the equator each way. This package has no inverse
 * trigonometry, so the rims do not fall on a step: the arc stops at the last
 * step inside each rim, and the rim's own ring is placed exactly. A step
 * nearer a rim than a thousandth of a step is left out, so no band of
 * triangles is a sliver. Then come the cone, if there is one, and the bore.
 * The rims and the cone's inner edge are creases, with their vertices there
 * twice, once for each face. The sphere is smooth. Normals point out of the
 * solid, so on the bore they point at the axis. The surface is closed: every
 * edge is shared by exactly two triangles. The library's 3.0 mm bead has 22
 * rings of 48 vertices, 1056 in all, and 19 bands of 96 triangles, 1824 in
 * all, and its 2.8 mm bead 21 rings, 1008 vertices, and 18 bands, 1728. No
 * bead has more than 29 rings and 26 bands, 1392 vertices and 2496 triangles:
 * the arc has at most 11 steps either side of the equator.
 * A bead whose wall is thinner than about a ten-millionth of its width can
 * collapse in the Float32 buffers, as types.ts says of every mesh.
 *
 * THE SURFACE AFTER IT
 * `over` is a new profile with as many samples as `under`, which is never
 * written to. Every sample whose station lies in `span`, a sample exactly on
 * a rim included, becomes the larger of what was there and the sphere's
 * radius at that sample, in its radius and in its corner radius alike: a
 * bead is round, on a hex tube too. Samples outside the span are copied.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - X1. The material is missing from the library, or is not a bead.
 * - X2. `od_mm` or `bore_mm` is not a positive finite number, or the bore is
 *   as wide as the bead or wider.
 * - X3. The bead does not fit in the tying zone: its rear rim would pass
 *   station 1. A rear rim within a millionth of a micron of station 1, short
 *   of it or past it, is on it: whether the bead reaches the zone's rear end
 *   does not turn on the last bit of a sum.
 * - X5. The hook has more than one point. A bead cannot pass the bends of a
 *   double or treble. This is checked before X4.
 * - X4. The bore does not clear what it must pass over. Half the bore must be
 *   more than (a) the bare armature's radius along the bead's way on, from
 *   the end it comes over to its far rim, and (b) the largest radius of
 *   `under` over the stations it passes and covers: on a hook from its front
 *   rim's station to station 1, on a tube from station 0 to its rear rim's
 *   station. So a second bead in the place of a first is refused here, with
 *   no rule of its own: the first is in its way. The surface runs straight
 *   between its samples, so (b) is good to one profile sample either way.
 *   Something tall that ends one sample from the bead's far rim is taken to
 *   reach under it, and the bead is refused. Two beads can overlap by less
 *   than a sample (0.034 mm at most for two plain 3.0 / 1.1 beads on the size
 *   14 hook). And a bead shorter than one sample that lies between two
 *   samples writes none, so a second one builds in the same place.
 * A step that reached this generator without being parsed is refused too, as
 * the other generators do: a station outside 0 to 1, a bore style the schema
 * does not have, or a profile that is not one.
 *
 * The seed is accepted because every operation takes one
 * (docs/ARCHITECTURE.md, section 4), and a bead uses no randomness.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { profileRadiusAt, stationToArcLength } from "./armature";
import { frameAt, frameBeyond, radiusAlongPath } from "./path";
import { figure, shown } from "./shown";
import { checkSampleCounts, materialNamed, positive } from "./surface";
import { sinCos } from "./trig";
import type { ArmatureGeometry, Frame, Mesh, Path, RadiusProfile } from "./types";
import { addScaled, cross, distance, length, normalize, orthonormalize, sub } from "./vec3";

/** The parameters of a bead step, as the schema defines them. */
export type BeadParams = Extract<Step, { op: "bead" }>["params"];

/** How many steps the bead's outline is turned in, round the axis. Its sphere is cut in steps of the same angle from front to rear. */
export const BEAD_SEGMENTS = 48;

// The size of a countersink, which the materials library does not carry. Each of the three values below is a
// placeholder chosen to look right, not a measurement.
/** The radius of a countersink's mouth, in bore radii. A placeholder. */
export const COUNTERSINK_MOUTH = 2;
/** The most a countersink's mouth may be, as a fraction of the bead's own radius. A placeholder. */
export const COUNTERSINK_MAX_OF_OD = 0.7;
/** How far the countersink's cone reaches into the bead from its mouth, as a fraction of the bead's length. A placeholder. */
export const COUNTERSINK_DEPTH = 0.4;

/** A step of the sphere's arc closer to a rim than this fraction of a step is left out. */
const SLIVER = 1e-3;

/** How near station 1 the rear rim counts as on it, in millimetres, short of it or past it: rounding only. */
const FIT_TOLERANCE_MM = 1e-9;

/**
 * The stations either side of a bead where a later step may rest: the nearest
 * profile samples the bead did not write. A station x is under the bead when
 * (front === null || x > front) && (rear === null || x < rear).
 */
export interface KeepOutEdges {
  /** The station of the last profile sample in front of the bead that it did not write, or null when there is none: the bead reaches the zone's front end. */
  readonly front: number | null;
  /** The station of the first profile sample behind the bead that it did not write, or null when there is none: the bead reaches the zone's rear end. */
  readonly rear: number | null;
}

/** The bead itself. */
export interface BeadGeometry {
  /**
   * The bead in its own frame, in millimetres: the sphere's centre at the
   * origin and +X to the rear, the way arc length grows. A renderer puts a
   * vertex (x, y, z) at seat.frame.position + x * tangent + y * normal +
   * z * binormal, and turns its normal the same way. The mesh has one group,
   * and its `path` is the path the bead is seated on, `seat.path`.
   */
  readonly mesh: Mesh;
  /** From the front rim to the rear rim, as built. */
  readonly length_mm: number;
  readonly od_mm: number;
  readonly bore_mm: number;
}

/** What a bead step makes. */
export interface BeadResult {
  readonly geometry: BeadGeometry;
  /** The id of the bead, in the materials library. */
  readonly material: string;
  /** Where the sphere's centre sits, and the armature's frame there, so a renderer needs no path. */
  readonly seat: { readonly path: number; readonly s_mm: number; readonly frame: Frame };
  /**
   * How it gets to its seat (B7): the arc lengths, on the seat's path, that the sphere's centre starts from and
   * stops at. `from_mm` lies off the path, one bead's width beyond the end the bead comes over: more than the
   * path's length on a hook and less than 0 on a tube. `to_mm` is the seat's `s_mm`. `beadFrameAt` reads the
   * frame part of the way along.
   */
  readonly slide: { readonly from_mm: number; readonly to_mm: number };
  /** The stations of its front rim and its rear rim, as built. */
  readonly span: { readonly from: number; readonly to: number };
  /** Where a later step may be seated. The step runner adds the step's id to these (seating.ts, KeepOut). */
  readonly keepOut: KeepOutEdges;
  /**
   * The room inside the bead, for something slid along the armature: the free radius round the axis, from the
   * front rim to the rear rim, straight between these points. A plain bead gives its two rims, both at the
   * bore's radius. A countersunk one gives the front rim, where the cone starts (both at the bore's radius),
   * and the rear rim at the mouth's radius.
   */
  readonly bore: readonly { readonly station: number; readonly radius_mm: number }[];
  /** The surface after this step: `under`, raised to the sphere where the bead covers it. */
  readonly over: RadiusProfile;
}

/**
 * The bead's outline, in millimetres, in its own frame: x along the axis from
 * the sphere's centre, rearward, and r from the axis.
 */
interface Outline {
  /** The sphere's radius. */
  readonly R: number;
  /** The bore's radius. */
  readonly b: number;
  /** The front rim is at x = -h, with radius b. */
  readonly h: number;
  /** The rear rim: at (h, b) on a plain bead, at the cone's mouth on a countersunk one. */
  readonly rear: { readonly x: number; readonly r: number };
  /** Where the cone's inner edge meets the bore, or null on a bead lathed plain. */
  readonly coneFrom_x: number | null;
  /** From the front rim to the rear rim. */
  readonly length_mm: number;
}

function outlineOf(od_mm: number, bore_mm: number, countersunk: boolean): Outline {
  const R = od_mm / 2;
  const b = bore_mm / 2;
  const h = Math.sqrt(R * R - b * b);
  const rm = Math.min(COUNTERSINK_MOUTH * b, COUNTERSINK_MAX_OF_OD * R);
  // A mouth no wider than the bore is no countersink: such a bead is lathed plain.
  if (!countersunk || !(rm > b)) return { R, b, h, rear: { x: h, r: b }, coneFrom_x: null, length_mm: 2 * h };
  const xm = Math.sqrt(R * R - rm * rm);
  const length_mm = h + xm;
  return { R, b, h, rear: { x: xm, r: rm }, coneFrom_x: xm - COUNTERSINK_DEPTH * length_mm, length_mm };
}

/** The outline turned about the axis: the sphere from the front rim to the rear rim, then the cone, then the bore. */
function lathe(outline: Outline, path: number): Mesh {
  const { R, b, h, rear, coneFrom_x } = outline;
  // Unit circle, tabulated once. Vertex j of a ring sits at cos along +Y and sin along +Z.
  const circle = new Float64Array(2 * BEAD_SEGMENTS);
  for (let j = 0; j < BEAD_SEGMENTS; j++) {
    const [s, c] = sinCos((2 * Math.PI * j) / BEAD_SEGMENTS);
    circle[2 * j] = c;
    circle[2 * j + 1] = s;
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  /** Adds the ring at (x, r), every vertex facing (nx, nr) in the same plane through the axis, and returns the index of its first vertex. */
  const ring = (x: number, r: number, nx: number, nr: number): number => {
    const first = positions.length / 3;
    for (let j = 0; j < BEAD_SEGMENTS; j++) {
      const c = circle[2 * j]!;
      const s = circle[2 * j + 1]!;
      positions.push(x, r * c, r * s);
      normals.push(nx, nr * c, nr * s);
    }
    return first;
  };
  /**
   * Joins two rings with a band of triangles, `from` being the one nearer the
   * front. The sphere faces away from the axis. The cone and the bore face
   * it, so their triangles go round the other way.
   */
  const band = (from: number, to: number, facesAxis: boolean): void => {
    for (let j = 0; j < BEAD_SEGMENTS; j++) {
      const j1 = (j + 1) % BEAD_SEGMENTS;
      if (facesAxis) indices.push(from + j, to + j, from + j1, from + j1, to + j, to + j1);
      else indices.push(from + j, from + j1, to + j, from + j1, to + j1, to + j);
    }
  };

  // The sphere's arc, cut in equal angle steps out from the equator. Each entry is [sin, cos] of a step that lies inside
  // the rim at (x, r) on its side, the mirror image for the front, and no nearer to it than a sliver.
  const step = (2 * Math.PI) / BEAD_SEGMENTS;
  const nearest = SLIVER * R * step;
  const stepsInside = (x: number, r: number): (readonly [sin: number, cos: number])[] => {
    const steps: (readonly [number, number])[] = [];
    for (let k = 1; k * 4 < BEAD_SEGMENTS; k++) {
      const [s, c] = sinCos(k * step);
      const dx = x - R * s;
      const dr = R * c - r;
      if (!(dx > 0 && dx * dx + dr * dr > nearest * nearest)) break;
      steps.push([s, c]);
    }
    return steps;
  };
  const sphere: number[] = [ring(-h, b, -h / R, b / R)];
  for (const [s, c] of stepsInside(h, b).reverse()) sphere.push(ring(-R * s, R * c, -s, c));
  sphere.push(ring(0, R, 0, 1));
  for (const [s, c] of stepsInside(rear.x, rear.r)) sphere.push(ring(R * s, R * c, s, c));
  sphere.push(ring(rear.x, rear.r, rear.x / R, rear.r / R));
  for (let i = 1; i < sphere.length; i++) band(sphere[i - 1]!, sphere[i]!, false);

  // The cone faces the axis and the rear: at right angles to its own slope, out of the solid.
  let boreEnd_x = rear.x;
  if (coneFrom_x !== null) {
    const along = rear.x - coneFrom_x;
    const out = rear.r - b;
    const slope = Math.sqrt(along * along + out * out);
    band(ring(coneFrom_x, b, out / slope, -along / slope), ring(rear.x, rear.r, out / slope, -along / slope), true);
    boreEnd_x = coneFrom_x;
  }
  band(ring(-h, b, 0, -1), ring(boreEnd_x, b, 0, -1), true);

  return {
    vertexCount: positions.length / 3,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint32Array.from(indices),
    groups: [{ path, start: 0, count: indices.length }],
  };
}

/**
 * Places a bead on the armature: the bead, where it sits, what it keeps later
 * steps out of, and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library as a last argument, where the step's bead is looked up by
 * its id. `under` is the surface before the step: for the first step on an
 * armature, `bareRadiusProfile(geometry)`.
 */
export function bead(params: BeadParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary): BeadResult {
  void seed;
  // X1: the material.
  const id = params.material;
  const material = materialNamed(id, materials);
  if (material.kind !== "bead") throw new Error(`bead places a bead, but ${shown(id)} is a material of kind ${shown(material.kind)}`);
  // X2: its sizes.
  const { od_mm, bore_mm, boreStyle } = material;
  positive(od_mm, `${shown(id)}'s od_mm`);
  positive(bore_mm, `${shown(id)}'s bore_mm`);
  if (!(bore_mm < od_mm)) throw new Error(`${shown(id)}'s bore_mm (${bore_mm}) must be smaller than its od_mm (${od_mm}), or the bead has no wall`);
  // The schema allows only these styles. Anything else reached here without being parsed.
  if (boreStyle !== undefined && boreStyle !== "plain" && boreStyle !== "countersunk" && boreStyle !== "slotted") {
    throw new Error(`${shown(id)}'s boreStyle is "plain", "countersunk" or "slotted", got ${shown(boreStyle)}`);
  }
  const station = params.station;
  if (!(typeof station === "number" && station >= 0 && station <= 1)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  checkNumbers(under);

  const outline = outlineOf(od_mm, bore_mm, boreStyle === "countersunk" || boreStyle === "slotted");
  const { R, b, h, length_mm } = outline;
  const zone = geometry.tyingZone;
  const zone_mm = zone.length_mm;

  // X3: it fits in the tying zone.
  const rear_mm = station * zone_mm + length_mm;
  if (rear_mm > zone_mm + FIT_TOLERANCE_MM) {
    throw new Error(
      `the bead does not fit in the tying zone: it is ${figure(length_mm)} mm long, so with its front rim at station ${figure(station)} ` +
        `its rear rim would be at station ${figure(rear_mm / zone_mm)}, past station 1`,
    );
  }
  // A rear rim within rounding of the zone's end is on it, from either side: the bead then has no rear edge, and writes the last sample.
  const span = { from: station, to: rear_mm >= zone_mm - FIT_TOLERANCE_MM ? 1 : rear_mm / zone_mm };

  // X5: it can get there. Every point of a hook after the first has a path of its own.
  if (geometry.kind === "hook" && geometry.paths.length > 1) {
    throw new Error(`a bead goes on over a hook's point and round its bend, and this hook has ${geometry.paths.length} points: it cannot pass the bends of a double or treble`);
  }

  // X4: its bore clears what it passes over on the way and what it covers where it sits.
  const path = geometry.paths[zone.path];
  if (!path) throw new Error("the tying zone names a path that does not exist");
  const onHook = geometry.kind === "hook";
  const way = onHook ? `over the point and round the bend to station ${figure(span.from)}` : `over the front end to station ${figure(span.to)}`;
  // On a hook the far rim is the front one, and the bead comes from the path's end. On a tube it is the rear one, and the bead comes from the path's start.
  const bare = onHook
    ? bareRadiusBetween(path, stationToArcLength(zone, span.from), path.length_mm)
    : bareRadiusBetween(path, 0, stationToArcLength(zone, span.to));
  if (!(b > bare)) {
    throw new Error(
      `${shown(id)}'s bore_mm (${bore_mm}) does not clear the bare ${geometry.kind}: on the bead's way on, ${way}, the ${geometry.kind} is up to ${figure(2 * bare)} mm across`,
    );
  }
  const [passFrom, passTo] = onHook ? [span.from, 1] : [0, span.to];
  const highest = highestBetween(under, passFrom, passTo);
  if (!(b > highest.radius_mm)) {
    throw new Error(
      `${shown(id)}'s bore_mm (${bore_mm}) does not clear what is already on the ${geometry.kind}: from station ${figure(passFrom)} to station ${figure(passTo)}, ` +
        `which the bead passes and covers, the surface reaches ${figure(highest.radius_mm)} mm from the axis, at station ${figure(highest.station)}, and half the bore is ${figure(b)} mm`,
    );
  }

  // Where the sphere's centre sits: h behind the front rim.
  const s_mm = stationToArcLength(zone, span.from) + h;
  const centre_mm = span.from * zone_mm + h;

  // The surface after it, and the nearest samples either side that it leaves as they were.
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  const last = radii_mm.length - 1;
  let front: number | null = null;
  let rear: number | null = null;
  for (let i = 0; i <= last; i++) {
    const at = i / last;
    if (at < span.from) front = at;
    else if (at > span.to) rear ??= at;
    else {
      const x = at * zone_mm - centre_mm;
      const sphere = Math.sqrt(Math.max(0, R * R - x * x));
      radii_mm[i] = Math.max(radii_mm[i]!, sphere);
      cornerRadii_mm[i] = Math.max(cornerRadii_mm[i]!, sphere);
    }
  }

  // The room inside it, front rim to rear rim. The cone starts h + coneFrom_x behind the front rim.
  const bore = [{ station: span.from, radius_mm: b }];
  if (outline.coneFrom_x !== null) bore.push({ station: span.from + (h + outline.coneFrom_x) / zone_mm, radius_mm: b });
  bore.push({ station: span.to, radius_mm: outline.rear.r });

  return {
    geometry: { mesh: lathe(outline, zone.path), length_mm, od_mm, bore_mm },
    material: id,
    seat: { path: zone.path, s_mm, frame: frameAt(path, s_mm) },
    // On a hook the bead comes over the path's end, the tip of the point, and on a tube over its start.
    slide: { from_mm: onHook ? path.length_mm + od_mm : -od_mm, to_mm: s_mm },
    span,
    keepOut: { front, rear },
    bore,
    over: { radii_mm, cornerRadii_mm },
  };
}

/** How far apart, in millimetres or as a share of a unit vector, two frames may be and count as the same: rounding only. */
const SAME_FRAME = 1e-12;

/**
 * The frame of a bead that is `share` of the way along its slide, by length:
 * at 0 where it starts, off the armature, and at 1 its seat's frame, bit for
 * bit. A renderer places the mesh with it as with the seat's (BeadGeometry).
 * A share outside 0 to 1 is taken to the nearer of the two. `geometry` is the
 * armature the bead was built on.
 */
export function beadFrameAt(geometry: ArmatureGeometry, placed: Pick<BeadResult, "geometry" | "seat" | "slide">, share: number): Frame {
  if (Number.isNaN(share)) throw new Error("beadFrameAt needs a number for the share of the slide");
  const path = geometry.paths[placed.seat.path];
  if (!path) throw new Error("the bead's seat names a path that does not exist");
  const { from_mm, to_mm } = placed.slide;
  if (share >= 1) return frameBeyond(path, to_mm);
  const s_mm = from_mm + (to_mm - from_mm) * Math.max(0, share);
  return heldByRims(path, s_mm, placed.geometry);
}

/**
 * A bead's frame at `s_mm` on its way (B7). The places on the path where its
 * two rims would be if the path were straight give the line the bead lies
 * along. Round a bend those places are nearer to each other than the rims are,
 * so the rims stand past them by the same little at each end.
 */
function heldByRims(path: Path, s_mm: number, { length_mm, od_mm, bore_mm }: BeadGeometry): Frame {
  const centre = frameBeyond(path, s_mm);
  // From the sphere's centre to the front rim.
  const h = Math.sqrt(od_mm * od_mm - bore_mm * bore_mm) / 2;
  const front = frameBeyond(path, s_mm - h).position;
  const between = sub(frameBeyond(path, s_mm - h + length_mm).position, front);
  // A path that turns back on itself inside the bead has no such line, and no bead would go round it.
  if (length(between) < length_mm / 2) return centre;
  const tangent = normalize(between);
  const position = addScaled(addScaled(front, between, 0.5), tangent, h - length_mm / 2);
  // Straight all the way under the bead: the path's own frame, without the rounding above.
  if (distance(position, centre.position) <= SAME_FRAME && distance(tangent, centre.tangent) <= SAME_FRAME) return centre;
  const normal = orthonormalize(centre.normal, tangent);
  return { position, tangent, normal, binormal: cross(tangent, normal) };
}

/**
 * The largest bare radius of a path between two arc lengths. The radius runs
 * straight between the path's knots, so it is largest at one of them or at an
 * end. A step exactly at an end counts with the side that lies between the
 * two: a bead whose rim stops at a shoulder does not pass over it.
 */
function bareRadiusBetween(path: Path, from_mm: number, to_mm: number): number {
  let most = Math.max(radiusAlongPath(path, from_mm, "after"), radiusAlongPath(path, to_mm, "before"));
  for (const [s_mm, r_mm] of path.radiusKnots) if (s_mm > from_mm && s_mm < to_mm) most = Math.max(most, r_mm);
  return most;
}

/**
 * The largest radius of a profile between two stations, and where it is. The
 * profile runs straight between its samples, so it is largest at one of them
 * or at an end.
 */
function highestBetween(profile: RadiusProfile, from: number, to: number): { readonly radius_mm: number; readonly station: number } {
  const last = profile.radii_mm.length - 1;
  let radius_mm = profileRadiusAt(profile, from);
  let station = from;
  const take = (radius: number, at: number): void => {
    if (radius > radius_mm) {
      radius_mm = radius;
      station = at;
    }
  };
  for (let i = 0; i <= last; i++) if (i / last > from && i / last < to) take(profile.radii_mm[i]!, i / last);
  take(profileRadiusAt(profile, to), to);
  return { radius_mm, station };
}

/**
 * A surface to seat a bead on: at least two samples, as many corner radii as
 * radii, and every one of them a number. A bead is not laid on it, so it need
 * not be a surface the armature could have (surface.ts, checkProfile).
 */
function checkNumbers(profile: RadiusProfile): void {
  checkSampleCounts(profile);
  const { radii_mm, cornerRadii_mm } = profile;
  for (let i = 0; i < radii_mm.length; i++) {
    if (!(Number.isFinite(radii_mm[i]) && Number.isFinite(cornerRadii_mm[i]))) {
      throw new Error(`a profile's radii are numbers; sample ${i} has radius ${radii_mm[i]} and corner radius ${cornerRadii_mm[i]}`);
    }
  }
}
