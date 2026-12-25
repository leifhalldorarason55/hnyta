/**
 * The fiber_wrap and herl_wrap operations: fibers or herl wound over a stretch
 * of the tying zone, the shape they build up, and the surface it leaves. A
 * nymph's abdomen is one, and its thorax another. This file makes the shape,
 * a plain solid. What lies on it is made from the solid and the step's own
 * seed, and changes nothing about it: the fibers of a fiber_wrap in winding.ts,
 * and the herl of a herl_wrap, its quills and its flue, in flue.ts.
 *
 * THE SHELL
 * The shape is a closed surface of revolution round the tying zone: rings of
 * SHELL_SIDES vertices, the first of each on top, going round in the standard
 * way (types.ts, FRAMES). There is a ring exactly at each end of the span and
 * one at every sample of the surface profile strictly between them, so the
 * shell bends only where the surface under it can. A sample closer to an end
 * than a thousandth of the way between two samples is left out, so no band of
 * triangles is a sliver. The rings run from `from` to `to`, whichever way that
 * is, and the triangles are counter-clockwise seen from outside either way.
 * A ring's normals follow the outline's slope: half way between the slopes of
 * the piece before the ring and the piece after it, and at an end the one
 * piece's own. Each end is closed by a flat disc across the axis, whose
 * vertices are the end ring's again with a normal along the axis, so the rim
 * of a disc is a crease. A disc always has area, because the surface a shell
 * lies on is never thinner than the armature. Every edge is shared by exactly
 * two triangles.
 * The Pheasant Tail Nymph's abdomen, as the step runner builds it, has 134
 * rings: 6528 vertices and 12860 triangles. Its thorax has 83 rings: 4080
 * vertices and 7964 triangles.
 *
 * DRAWING IT PART OF THE WAY
 * The indices hold the disc at the start first, then the side, 6 * SHELL_SIDES
 * of them for each piece between two rings in the order the shell grows, and
 * then the disc at the end. So the first `disc + 6 * sides * k` indices, with
 * `disc` the 3 * (sides - 2) of one disc, draw the shell as far as ring k with
 * its start closed. Every vertex of a ring carries the ring's `u`: the share
 * of the span behind it, 0 at `from` and 1 at `to`.
 * Drawn part of the way, a shell is open at its moving front, and there a
 * player draws a disc of its own. Between two rings the side is straight, and
 * its station, its radius and its `u` all go evenly from the one to the other.
 * So for a front at share p, between ring k with u at most p and ring k + 1,
 * the disc stands at the station p of the way from `from` to `to`, and its
 * radius is as far between the two rings' `radii_mm` as p is between their u.
 * A disc with SHELL_SIDES corners, the first on top, meets the side exactly.
 * Where a shell has no thickness (S4) it is drawn at the very depth of what
 * is under it, or a hair behind it. `level` says if a shell has such a
 * stretch, so a player can pull that one forward and leave the others alone.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say all of how they are measured,
 * and the readings are the owner's to change)
 * - S1. The span. `from` and `to` are where the shell's ends stop, exactly. The
 *   step runner may have moved one to rest against a bead (seating.ts), and
 *   then it is the moved one.
 * - S2. The profile runs over the span as built. Its t is 0 at `from` and 1 at
 *   `to`, so a step whose end was moved keeps its whole shape on a shorter
 *   span. `linear` goes straight from `r0_mm` at `from` to `r1_mm` at `to`, and
 *   `constant` is `r_mm` all along. The schema says as much of both.
 * - S3. The named shapes. The schema gives `bulb` and `cigar` only their
 *   largest radius. Both start and end on the surface under them and reach
 *   `rMax_mm` in the middle: r = base + (rMax - base) * s(t), with `base` on
 *   the straight line from the surface's radius under the one end to its
 *   radius under the other. Only the two ends count, so a shape keeps its
 *   outline whatever is under it. A thorax that starts on the edge of an
 *   abdomen rises from that edge, and does not first drop to what is in front
 *   of it.
 *   - `bulb` is half an ellipse, s = 2 * sqrt(t * (1 - t)): plump, with round
 *     shoulders. A quarter of the way along it is at 0.87 of its height.
 *   - `cigar` is a parabola, s = 4 * t * (1 - t): slimmer toward both ends. A
 *     quarter of the way along it is at 0.75 of its height.
 *   - `spline` is a smooth curve through its points, a monotone cubic (Fritsch
 *     and Carlson): between two points it goes from the one radius to the
 *     other without passing either. At a point its slope is the mean of the
 *     slopes to the points either side, but never more than three times
 *     either of them, and none where those two do not go the same way. At its
 *     first and last points it is the slope to the only neighbour. Before the
 *     first point and after the last the radius stays at that point's.
 * - S4. The floor. The schema's own rule: a radius below the surface under it
 *   is raised to that surface. So a shell can have no thickness along part of
 *   its way, and it never sinks into what is under it.
 * - S5. What it leaves. `over` is a new profile, and `under` is never written
 *   to. The samples it reaches are the thread's (wrap.ts, raise): from the one
 *   at or before the shell's front end to the one at or after its rear end,
 *   because the profile is read between samples. Each takes the shell's radius
 *   at that sample, or at the shell's nearer end for the two that may lie
 *   outside the span, and is round. An end that falls between two samples
 *   raises both of them to the shell's radius at that end: without that, a
 *   shell that is thickest at its end would stand a little out of the straight
 *   line between them. No sample is left lower than it was, and the rest are
 *   copied. So `over` holds every vertex of the shell (docs/ARCHITECTURE.md,
 *   section 5, rule 3).
 * - S6. The turns. `turns` is how many times the material goes round, and
 *   paces the player: it is `totalTurns`. The front moves evenly along the
 *   axis as it goes on. The shape does not show separate turns, and is the
 *   same whatever `turns` is. The fibers on it do (winding.ts, A1 and A2), and
 *   the herl (flue.ts, H2). `count` and `strands` are read there too (A1 and
 *   H1), and so is `direction`: a shell has no way round.
 * - S7. What is tied in under it. The fibers are tied in where the body starts,
 *   and the thread is led on to where it ends. A caller that lays them there
 *   gives `floorOf`, which is told the body's outline and the fibers it is
 *   wound with, and gives back the surface with them on it: the floor. The
 *   shape is worked out on the surface as the step finds it, so S2, S3 and R8
 *   are asked of that one. Then the shell goes over the floor where that is
 *   higher, as S4 says of the surface, and `under` is the floor. Without one
 *   the two are the same.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - R1. The material is missing from the library, or is not of the operation's
 *   kind: a fiber_bundle for fiber_wrap, a herl for herl_wrap. Or its fibers,
 *   its herls or their flue have no size.
 * - R2. `from` or `to` is not a station, or the two are the same or closer
 *   than a thousandth of the way between two samples of the surface.
 * - R3. `turns` is not a positive number, or is more than MAX_WRAP_TURNS.
 * - R4. The profile has a radius that is not a positive finite number, or is a
 *   spline whose points are not from t = 0 to t = 1, each further than the one
 *   before it, or has fewer than two points or a type the schema does not have.
 * - R5. `under` is not a profile the armature could have. This is the thread's
 *   and the wire's own check (surface.ts).
 * - R6. `under` is not round somewhere over the span, from the sample at or
 *   before its front end to the one at or after its rear end.
 * - R7. The shell would have more than MAX_SHELL_RINGS rings.
 * - R8. The shell has no thickness at any of its rings, so nothing would show.
 * - R9. `strands` is given and is not a whole number from 1 up.
 * - R10. `direction` is given and is neither "standard" nor "counter".
 * - R11. `count` is given and is not a whole number from 1 to MAX_BUNCH_FIBERS,
 *   or `twistFibers` is given with it: a twisted band has as many fibers as its
 *   ropes take.
 *
 * WHAT IT DOES NOT DO YET
 * - A hex surface. A body on a hex tube follows its flats and corners. That
 *   waits for a pattern that needs one, and until then the step is refused
 *   (R6).
 * - A round outline close up. A ring has SHELL_SIDES corners on the shell's
 *   radius, so between two of them it is up to 0.2 percent nearer the axis.
 *   Where the shell has no thickness that is inside what it lies on.
 * The shape uses no randomness. What is wound on it is varied by the step's
 * seed.
 */
import type { MaterialLibrary, Profile, Step } from "@hnyta/schema";
import { frameAtStation, profileRadiusAt } from "./armature";
import { checkCount } from "./bind";
import { fiberBundleNamed, type FiberBand, type FiberBundle } from "./fibers";
import { bandOf as herlBandOf, DEFAULT_STRANDS, woundHerl } from "./flue";
import { figure, shown } from "./shown";
import { checkEnds, checkProfile, checkRound, materialNamed, positive, sampleAtOrAfter, sampleAtOrBefore, senseOf } from "./surface";
import { sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { bandOf, woundFibers } from "./winding";
import { MAX_WRAP_TURNS } from "./wrap";

/** The parameters of a fiber_wrap step, as the schema defines them. */
export type FiberWrapParams = Extract<Step, { op: "fiber_wrap" }>["params"];

/** The parameters of a herl_wrap step, as the schema defines them. */
export type HerlWrapParams = Extract<Step, { op: "herl_wrap" }>["params"];

/**
 * A closed shell round the tying zone, ready to hand to any renderer. The
 * buffers are Float32, as a mesh's are.
 *
 * It is cut into rings, in the order the shell grows. Ring k is vertices
 * k * sides to k * sides + sides - 1, going round the armature from the top.
 * After the rings come the two discs, the one at the start first: each is its
 * end ring's vertices again, with the disc's normal, and sides - 2 triangles.
 * The indices hold the start's disc first, 3 * (sides - 2) of them, then
 * 6 * sides for each piece that joins ring k to ring k + 1, and then the end's
 * disc.
 */
export interface ShellGeometry {
  readonly vertexCount: number;
  /** 3 per vertex, millimetres, in the armature's coordinates. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length, pointing out of the shell. */
  readonly normals: Float32Array;
  /** 1 per vertex: the share of the span behind the vertex's ring, 0 at the step's `from` and 1 at its `to`. Along the rings it never decreases. */
  readonly u: Float32Array;
  /** Triangles, counter-clockwise when seen from outside. */
  readonly indices: Uint32Array;
  readonly ringCount: number;
  /** How many vertices go round the armature in each ring. */
  readonly sides: number;
  /** Where each ring is and how far it reaches from the axis, in the order the shell grows. */
  readonly rings: { readonly stations: Float64Array; readonly radii_mm: Float64Array };
}

/** What a fiber_wrap or a herl_wrap makes. */
export interface ShellResult {
  /** The shell. */
  readonly geometry: ShellGeometry;
  /** The id of the material it is drawn in, in the materials library. */
  readonly material: string;
  /** The stations of the shell's two ends as built, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** The surface it was built on: the one that was given, or that one with what is tied in under the body on it (S7). It is as high all the way round as the highest thing on it: a player that shows a body half wound brings its front down to the outcome's `core` (stack.ts), which is not. */
  readonly under: RadiusProfile;
  /** The surface after this step: `under`, raised to the shell where it lies, for the next step to stack on. */
  readonly over: RadiusProfile;
  /** How many times the material goes round. A player paces the shell by it. */
  readonly totalTurns: number;
  /** Which way round the material goes: 1 the thread's way, and -1 the other. A player winds it on that way. */
  readonly sense: 1 | -1;
  /** Whether the shell lies on the surface under it, with no thickness, at two rings next to each other. An end that only starts or stops there does not count. */
  readonly level: boolean;
  /** The fibers or herls that are wound side by side. */
  readonly band: FiberBand;
  /** What is wound on it: a fiber_wrap's fibers and their barbules (winding.ts), or a herl_wrap's quills and their flue (flue.ts). The two operations always give it. */
  readonly fibers?: FiberBundle;
}

/**
 * Lays what is tied in under a body on the surface it is wound on (S7).
 * `outlineAt` is how far the body reaches from the axis at a station of its
 * span, were nothing tied in there, and `band` what it is wound with. The
 * surface it gives back is nowhere lower than the one the step was given.
 */
export type FloorOf = (outlineAt: (station: number) => number, band: FiberBand) => RadiusProfile;

/** How many vertices go round the armature in each ring. */
export const SHELL_SIDES = 48;

/** The most rings a shell may have. A profile of PROFILE_SAMPLES samples gives far fewer: this is for one that a caller made. */
export const MAX_SHELL_RINGS = 4096;

/** A sample closer to an end of the shell than this fraction of the way between two samples has no ring of its own, so no band of triangles is a sliver. */
const SLIVER = 1e-3;

/** A shell that is nowhere more than this above the surface under it, in millimetres, has no thickness: rounding only. */
const NO_THICKNESS_MM = 1e-9;

const TWO_PI = 2 * Math.PI;

/**
 * Winds fibers on the armature: the shape they build up, and the surface
 * after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library as a last argument, where the step's fibers are looked up
 * by their id. `under` is the surface before the step: for the first step on
 * an armature, `bareRadiusProfile(geometry)`. `floorOf` is for a caller that
 * ties the fibers in under it (S7).
 */
export function fiberWrap(params: FiberWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary, floorOf?: FloorOf): ShellResult {
  const material = fiberBundleNamed(params.material, materials, "fiber_wrap winds fibers");
  const { from, to, turns, twistFibers, count: asked } = params;
  const twist = twistFibers === true;
  // R11.
  if (asked !== undefined) {
    checkCount(asked);
    if (twist) throw new Error("count is of fibers that lie side by side, and a band with twistFibers has as many as its ropes take, so there can be only one of the two");
  }
  const built = shell("fiber_wrap", params, geometry, under, (over) => bandOf({ from, to, turns, twist, asked, over }, geometry, material), floorOf);
  return { ...built, fibers: woundFibers({ from, to, turns, twist, asked, sense: built.sense, over: built.over }, built.band, geometry, material, seed) };
}

/** Winds herl on the armature: the shape it builds up, and the surface after it. The contract is fiberWrap's, with a herl for the material. */
export function herlWrap(params: HerlWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary, floorOf?: FloorOf): ShellResult {
  const material = materialNamed(params.material, materials);
  if (material.kind !== "herl") throw new Error(`herl_wrap winds herl, but ${shown(params.material)} is a material of kind ${shown(material.kind)}`);
  positive(material.strandRadius_mm, "the material's strandRadius_mm");
  positive(material.flueLength_mm, "the material's flueLength_mm");
  const { from, to, turns, strands = DEFAULT_STRANDS } = params;
  // R9.
  if (!(typeof strands === "number" && Number.isInteger(strands) && strands >= 1)) throw new Error(`strands is a whole number of herls from 1 up, got ${shown(strands)}`);
  const built = shell("herl_wrap", params, geometry, under, () => herlBandOf({ turns, strands }, material), floorOf);
  return { ...built, fibers: woundHerl({ from, to, turns, strands, sense: built.sense, over: built.over, twisted: params.twistWithThread === true }, geometry, material, seed) };
}

/** The shell of either operation, its material already looked up. `found` is the surface the step finds, and `bandFor` says what is wound on it once it leaves so much. */
function shell(op: "fiber_wrap" | "herl_wrap", params: FiberWrapParams | HerlWrapParams, geometry: ArmatureGeometry, found: RadiusProfile, bandFor: (over: RadiusProfile) => FiberBand, floorOf?: FloorOf): ShellResult {
  const { from, to, turns } = params;
  // R2: its stations.
  checkEnds(params);
  if (from === to) throw new Error(`from and to are the same station (${figure(from)}), so there is nothing to wrap`);
  // R3: its turns.
  positive(turns, "turns");
  if (turns > MAX_WRAP_TURNS) throw new Error(`this step makes ${figure(turns)} turns, more than the ${MAX_WRAP_TURNS} one step may make`);
  // R10: which way round.
  const sense = senseOf(params.direction);
  // R4: its shape.
  const shape = shapeOf(params.profile);
  // R5: the surface.
  checkProfile(found, geometry);

  const lowest = Math.min(from, to);
  const highest = Math.max(from, to);
  const last = found.radii_mm.length - 1;
  const sliver = SLIVER / last;
  if (!(highest - lowest > sliver)) {
    throw new Error(`from and to are ${figure((highest - lowest) * geometry.tyingZone.length_mm)} mm apart, less than a thousandth of the way between two samples of the surface, so there is nothing to wrap`);
  }
  // R6: a round surface, at every sample the shell reaches.
  const frontSample = sampleAtOrBefore(lowest, last);
  const rearSample = sampleAtOrAfter(highest, last);
  checkRound(found, frontSample, rearSample, "the shell", `A ${op} is built on a round surface only: a body that follows flats and corners is not built yet`);

  // The shell's outline. S2: how far along the span a station is, from `from` to `to`. S4: never below the surface.
  const shareAt = (station: number): number => (station === from ? 0 : station === to ? 1 : (station - from) / (to - from));
  const foundFrom = profileRadiusAt(found, from);
  const foundTo = profileRadiusAt(found, to);
  const radiusOver = (station: number, floor_mm: number): number => {
    const t = shareAt(station);
    return Math.max(floor_mm, shape(t, between(foundFrom, foundTo, t)));
  };

  // The rings, in the order the shell grows: one at `from`, one at each sample inside the span, one at `to`.
  const samples: number[] = [];
  for (let i = frontSample; i <= rearSample; i++) if (i / last - lowest >= sliver && highest - i / last >= sliver) samples.push(i);
  if (to < from) samples.reverse();
  const ringCount = samples.length + 2;
  // R7: its size.
  if (ringCount > MAX_SHELL_RINGS) throw new Error(`this shell would have ${ringCount} rings, more than the ${MAX_SHELL_RINGS} one step may have; use a shorter span, or a surface with fewer samples`);
  const stations = Float64Array.of(from, ...samples.map((i) => i / last), to);

  /** How high a surface is under each ring, and how far the shell reaches there when it is built on it (S4). */
  const ringsOn = (under: RadiusProfile): { readonly floors: readonly number[]; readonly radii_mm: Float64Array } => {
    const floors = [profileRadiusAt(under, from), ...samples.map((i) => under.radii_mm[i]!), profileRadiusAt(under, to)];
    return { floors, radii_mm: Float64Array.from(floors, (floor_mm, k) => radiusOver(stations[k]!, floor_mm)) };
  };
  /** Which rings of a shell have no thickness. */
  const thinOf = ({ floors, radii_mm }: ReturnType<typeof ringsOn>): boolean[] => floors.map((floor_mm, k) => !(radii_mm[k]! - floor_mm > NO_THICKNESS_MM));
  /** S5: the surface after a shell that is built on `under`. */
  const surfaceAfter = (under: RadiusProfile, { radii_mm }: ReturnType<typeof ringsOn>): RadiusProfile => {
    const over = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
    const raise = (i: number, radius_mm: number): void => {
      const radius = Math.max(over.radii_mm[i]!, radius_mm);
      over.radii_mm[i] = radius;
      over.cornerRadii_mm[i] = radius;
    };
    const [atFrom, atTo] = [radii_mm[0]!, radii_mm[ringCount - 1]!];
    const [atFront, atRear] = from < to ? [atFrom, atTo] : [atTo, atFrom];
    for (let i = frontSample; i <= rearSample; i++) {
      const station = i / last;
      raise(i, station <= lowest ? atFront : station >= highest ? atRear : radiusOver(station, under.radii_mm[i]!));
    }
    // An end between two samples: the one inside the span is raised to it too, so the line between the two is nowhere under it.
    if (frontSample / last < lowest) raise(frontSample + 1, atFront);
    if (rearSample / last > highest) raise(rearSample - 1, atRear);
    return over;
  };

  const asFound = ringsOn(found);
  // R8: something of it shows.
  if (thinOf(asFound).every((none) => none)) {
    throw new Error(
      `the shell would have no thickness anywhere from station ${figure(from)} to station ${figure(to)}, so nothing would show: ` +
        `at each of its ${ringCount} rings the profile is no higher than the surface under it, which reaches ${figure(Math.max(...asFound.floors))} mm`,
    );
  }
  const plain = surfaceAfter(found, asFound);
  const band = bandFor(plain);
  // S7: what is tied in under it.
  const under = floorOf ? floorOf((station) => radiusOver(station, profileRadiusAt(found, station)), band) : found;
  const rings = under === found ? asFound : ringsOn(under);
  const thin = thinOf(rings);

  return {
    geometry: revolve(geometry, stations, rings.radii_mm),
    material: params.material,
    span: { from: lowest, to: highest },
    under,
    over: under === found ? plain : surfaceAfter(under, rings),
    totalTurns: turns,
    sense,
    level: thin.some((none, k) => none && thin[k + 1] === true),
    band,
  };
}

/** From `a` at 0 to `b` at 1, exactly at both. */
const between = (a: number, b: number, share: number): number => (share === 1 ? b : a + (b - a) * share);

/**
 * A step's profile (S2, S3): the radius it asks for at a share t of the way
 * from `from` to `to`, where the line between the surface under its two ends
 * is at `base_mm`. It may be less than the surface under it there: the floor
 * is the caller's.
 */
function shapeOf(profile: Profile): (t: number, base_mm: number) => number {
  // The schema allows only these types. Anything else reached here without being parsed.
  switch (profile?.type) {
    case "constant": {
      const { r_mm } = profile;
      positive(r_mm, "the profile's r_mm");
      return () => r_mm;
    }
    case "linear": {
      const { r0_mm, r1_mm } = profile;
      positive(r0_mm, "the profile's r0_mm");
      positive(r1_mm, "the profile's r1_mm");
      return (t) => between(r0_mm, r1_mm, t);
    }
    case "bulb":
    case "cigar": {
      const { type, rMax_mm } = profile;
      positive(rMax_mm, "the profile's rMax_mm");
      return (t, base_mm) => between(base_mm, rMax_mm, type === "bulb" ? 2 * Math.sqrt(t * (1 - t)) : 4 * t * (1 - t));
    }
    case "spline":
      return splineOf(profile.points);
    default:
      throw new Error(`the profile's type is "constant", "linear", "bulb", "cigar" or "spline", got ${shown((profile as { type?: unknown } | undefined)?.type)}`);
  }
}

/** A monotone cubic through the points [t, r_mm], level before the first and after the last (S3). */
function splineOf(points: readonly (readonly [t: number, r_mm: number])[]): (t: number) => number {
  if (!(Array.isArray(points) && points.length >= 2)) throw new Error(`a spline profile needs at least 2 points, got ${shown(points)}`);
  points.forEach(([t, r_mm], k) => {
    if (!(typeof t === "number" && t >= 0 && t <= 1)) throw new Error(`a spline profile's t runs from 0 to 1, got ${shown(t)} at point ${k + 1}`);
    if (k > 0 && !(t > points[k - 1]![0])) throw new Error(`a spline profile's t must rise from point to point, and point ${k + 1} has t ${t} after ${points[k - 1]![0]}`);
    positive(r_mm, `the radius of the spline profile's point ${k + 1}`);
  });
  const slopes = points.slice(1).map(([t, r_mm], k) => (r_mm - points[k]![1]) / (t - points[k]![0]));
  // Three times the slope of a piece at either end of it is the most a cubic can have and still not turn back inside it.
  const tangents = points.map((_, k) => {
    const before = slopes[k - 1];
    const after = slopes[k];
    if (before === undefined || after === undefined) return (before ?? after)!;
    if (!((before > 0 && after > 0) || (before < 0 && after < 0))) return 0;
    const steepest = Math.min(Math.abs(before + after) / 2, 3 * Math.abs(before), 3 * Math.abs(after));
    return before > 0 ? steepest : -steepest;
  });
  return (t) => {
    const k = points.findIndex((point) => point[0] >= t);
    // At the first point or before it, or past the last.
    if (k <= 0) return points[k === 0 ? 0 : points.length - 1]![1];
    const [t0, r0] = points[k - 1]!;
    const [t1, r1] = points[k]!;
    const long = t1 - t0;
    const s = (t - t0) / long;
    // The cubic from r0 to r1 with a tangent at each end, as its distance from r0.
    const rise = s * s * (3 - 2 * s) * (r1 - r0) + s * (1 - s) * long * ((1 - s) * tangents[k - 1]! - s * tangents[k]!);
    // The curve does not pass either radius. Its rounding does not either.
    return s === 1 ? r1 : Math.min(Math.max(r0, r1), Math.max(Math.min(r0, r1), r0 + rise));
  };
}

/** The closed surface of revolution round the tying zone through rings at these stations with these radii, in the order given. ShellGeometry says how the buffers are laid out. */
function revolve(geometry: ArmatureGeometry, stations: Float64Array, radii_mm: Float64Array): ShellGeometry {
  const sides = SHELL_SIDES;
  const ringCount = stations.length;
  const zone_mm = geometry.tyingZone.length_mm;
  const sign = stations[ringCount - 1]! > stations[0]! ? 1 : -1;
  // Unit circle, tabulated once: [cos, sin] of each vertex's place round the armature, from +Y toward +Z.
  const circle = new Float64Array(2 * sides);
  for (let j = 0; j < sides; j++) {
    const [s, c] = sinCos((TWO_PI * j) / sides);
    circle[2 * j] = c;
    circle[2 * j + 1] = s;
  }
  // Each piece of the outline's direction out of the shell: [toward the rear, away from the axis], unit length.
  const facing = Array.from({ length: ringCount - 1 }, (_, k) => {
    const along = sign * (stations[k + 1]! - stations[k]!) * zone_mm;
    const out = radii_mm[k + 1]! - radii_mm[k]!;
    const long = Math.sqrt(along * along + out * out);
    return [(-sign * out) / long, along / long] as const;
  });

  const vertexCount = (ringCount + 2) * sides;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  for (let k = 0; k < ringCount; k++) {
    const { position: p, tangent: t, normal: nn, binormal: bb } = frameAtStation(geometry, stations[k]!);
    const before = facing[Math.max(0, k - 1)]!;
    const after = facing[Math.min(ringCount - 2, k)]!;
    // Neither piece runs backward, so the two never face opposite ways and their sum has a length.
    const [alongSum, outSum] = [before[0] + after[0], before[1] + after[1]];
    const long = Math.sqrt(alongSum * alongSum + outSum * outSum);
    const [toRear, outward] = [alongSum / long, outSum / long];
    const share = k === 0 ? 0 : k === ringCount - 1 ? 1 : (stations[k]! - stations[0]!) / (stations[ringCount - 1]! - stations[0]!);
    // The disc at the start faces back along the way the shell grows, and the one at the end along it: out of the solid.
    const disc = k === 0 ? ringCount : k === ringCount - 1 ? ringCount + 1 : -1;
    const discFacing = k === 0 ? -sign : sign;
    const radius_mm = radii_mm[k]!;
    for (let j = 0; j < sides; j++) {
      const c = circle[2 * j]!;
      const s = circle[2 * j + 1]!;
      const v = k * sides + j;
      u[v] = share;
      for (let i = 0; i < 3; i++) {
        const out = c * nn[i]! + s * bb[i]!;
        positions[3 * v + i] = p[i]! + radius_mm * out;
        normals[3 * v + i] = toRear * t[i]! + outward * out;
      }
      if (disc < 0) continue;
      const w = disc * sides + j;
      u[w] = share;
      for (let i = 0; i < 3; i++) {
        positions[3 * w + i] = positions[3 * v + i]!;
        normals[3 * w + i] = discFacing * t[i]!;
      }
    }
  }

  const indices = new Uint32Array(6 * (sides - 2) + 6 * sides * (ringCount - 1));
  let at = 0;
  /** Adds a triangle that is counter-clockwise seen from outside on a shell that grows toward the rear, turned round on one that grows toward the front. */
  const triangle = (a: number, b: number, c: number): void => {
    indices[at++] = a;
    indices[at++] = sign > 0 ? b : c;
    indices[at++] = sign > 0 ? c : b;
  };
  const start = ringCount * sides;
  const end = start + sides;
  for (let j = 1; j < sides - 1; j++) triangle(start, start + j + 1, start + j);
  for (let k = 0; k < ringCount - 1; k++) {
    for (let j = 0; j < sides; j++) {
      // Two neighbours on this ring, and the same two on the next.
      const a = k * sides + j;
      const b = k * sides + ((j + 1) % sides);
      triangle(a, b, a + sides);
      triangle(b, b + sides, a + sides);
    }
  }
  for (let j = 1; j < sides - 1; j++) triangle(end, end + j, end + j + 1);

  return { vertexCount, positions, normals, u, indices, ringCount, sides, rings: { stations, radii_mm } };
}
