/**
 * The wire_wrap operation: a round wire wound on the tying zone in close
 * turns, from one station to another, and the surface it leaves. A lead
 * underbody is one.
 *
 * THE TUBE
 * The wire is drawn as a closed tube: WIRE_SIDES vertices round the wire in
 * each cross-section, a cross-section every 1 / WIRE_SECTIONS_PER_TURN of a
 * turn, and one exactly at each end. The normals are smooth round the tube
 * and along it. Each end is closed by a flat cap, whose vertices are the end
 * section's again with the cap's own normal, so the rim of a cap is a crease.
 * Every edge is shared by exactly two triangles, and the triangles are
 * counter-clockwise seen from outside.
 * The indices hold the tube's side first, 6 * WIRE_SIDES of them for each
 * segment in the order the wire goes on, and then the two caps. So a player
 * can draw the coil as far as a section by a draw range, as it does the
 * thread. Every vertex of a section carries that section's `u`: the turns
 * made before it over all the step's turns, 0 at `from` and 1 at the far end.
 * The Pheasant Tail Nymph's lead wire, as the step runner builds it, has 326
 * sections: 3936 vertices and 7820 triangles.
 * One function builds the tube from a middle line and a radius, `tubeAlong`.
 * A wire that is tied in (wiretie.ts) and a rib (rib.ts) are built with it too.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - W1. The span. `from` and `to` are where the coil's ends stop, as for
 *   thread. The wire's middle runs from half a diameter inside one to half a
 *   diameter inside the other, so over a span L a wire of diameter d makes
 *   (L - d) / pitch turns. Ten touching turns of a 0.38 mm wire are 4.18 mm
 *   long, not 3.8.
 * - W2. The pitch. With `turns`, the coil makes exactly that many over the
 *   span. A pitch under the wire's diameter would lay turns on each other,
 *   and is refused. Without `turns`, the turns touch: the pitch is the
 *   diameter. A coil of less than one whole turn is refused, as a thread of
 *   less than one turn is.
 * - W3. The sense. "standard", the default, is the thread's: over the top and
 *   away from the tier, a positive rotation about +X, whichever way the coil
 *   travels along the axis. "counter" is the other way, and is its mirror
 *   image in the plane through the axis and +Y. The first turn starts on top,
 *   at +Y. The wire travels from `from` to `to`, so `u` is 0 at `from`.
 * - W4. The surface it lies on. A cross-section whose middle is x millimetres
 *   along the zone rests on the highest point of `under` from x - d/2 to
 *   x + d/2, and never past the span's ends, where no wire lies. Its middle
 *   is that height plus half a diameter from the axis. So the wire never
 *   sinks into what is under it, unless its turns are very open (WHAT IT DOES
 *   NOT DO YET).
 * - W5. What it leaves. `over` is a new profile, and `under` is never written
 *   to. The samples it reaches are the thread's (wrap.ts, raise): from the
 *   sample at or before the coil's front end to the one at or after its rear
 *   end, because the profile is read between samples. Each becomes the
 *   highest point of `under` within one diameter and one sample spacing of
 *   it, and never past the span's ends, plus a whole diameter. The surface
 *   there is round. No sample is left lower than it was. Samples the coil
 *   does not reach are copied. Why a whole diameter either way: a vertex of
 *   the tube lies up to half a diameter along the axis from its section's
 *   middle, and that section rests on what lies up to half a diameter either
 *   side of its middle. So `over` holds every vertex of the tube
 *   (docs/ARCHITECTURE.md, section 5, rule 3).
 *   The valleys between turns are not recorded: a later layer rests on the
 *   crests. With open turns that is higher than a thread would really lie
 *   between them.
 * - W6. Its ends. The wire is cut square: a flat cap at each end, across the
 *   wire's own direction. That direction slants by the turn's pitch, so the
 *   tube's last point stops a little short of the station: by 0.002 mm on
 *   the nymph's lead, a hundredth of the wire's radius.
 * - W7. It is a free coil. A wire wrap is wound and can then be slid along
 *   the armature, which is why the step runner seats it into a bead's bore
 *   (seating.ts, seatSlidSpan). A wire that stays where it is wound is a rib.
 *   The coil is built in the place it ends up in. How far from there it was
 *   wound is the runner's to say (seating.ts, pushOf): this generator does not
 *   know about beads.
 * On a surface that is the same all along, the wire's middle line is a helix.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - V1. The material is missing from the library, or is not a wire.
 * - V2. The wire's `diameter_mm` is not a positive finite number.
 * - V3. `from` or `to` is not a station, the two are the same, the span is no
 *   longer than the wire is thick, or the coil would make less than one turn.
 * - V4. `turns` is given and the pitch would be under the diameter. A pitch
 *   under it by less than a billionth of it is rounding, not overlap. The
 *   schema's own check uses the same expression and the same tolerance on
 *   the stations the pattern gives. This one is made on the stations the
 *   coil is built at, which seating may have moved.
 * - V5. The coil would make more than MAX_WRAP_TURNS turns, or have more than
 *   MAX_WRAP_SEGMENTS / WIRE_SIDES segments along the wire, rounded down. A
 *   segment of the wire has WIRE_SIDES times the triangles of a segment of
 *   thread, so the side of a coil has no more triangles than a thread may
 *   have. At 32 sections a turn the second limit comes first, at 130 turns.
 * - V6. `under` is not round somewhere over the span, from the sample at or
 *   before its front end to the one at or after its rear end.
 * - V7. `under` is not a profile the armature could have: fewer than two
 *   samples, corner radii that do not match the radii, or a sample inside the
 *   bare armature. The thread makes the same check (surface.ts).
 * A step that reached this generator without being parsed is refused too: a
 * `turns` that is not a positive number, or a `direction` the schema does not
 * have.
 *
 * WHAT IT DOES NOT DO YET
 * - A hex surface. A wire on a hex tube runs straight across the flats and
 *   bends at the corners. That waits for a pattern that needs one, and until
 *   then the step is refused (V6).
 * - The way soft lead flattens where it is pressed. The wire is round from end
 *   to end. Its two ends past the coil, which the tier nips off, are not part of
 *   it: they are built by themselves, in any pose until they are gone
 *   (coilends.ts).
 * - A climb drawn at full thickness. Every cross-section is cut across the
 *   turn the wire would make on a level surface. Where `under` rises or falls
 *   steeply under the coil, the tube is therefore drawn thinner across its
 *   climb than the wire is. On a level surface, as under the nymph's lead, it
 *   is the wire's own thickness. Each vertex's normal is its cross-section's
 *   own, too. At a cliff, where the wire rises further in one section than it
 *   goes round, a triangle of the climb can lean more than a right angle from
 *   one of those normals, as the thread's can (wrap.ts). Its winding still
 *   faces out, and the tube is still closed.
 * - Very open turns over a step. Neighbouring cross-sections of turns more
 *   than 16 wire diameters apart stand more than half a diameter apart along
 *   the armature, which is as far as each one looks (W4). A step in `under`
 *   between two of them can then be missed, and the straight tube between
 *   them cuts through it. Touching turns, and any others up to 16 diameters
 *   apart, follow every step to within the sag of a chord.
 * - A round outline close up. The wire has WIRE_SIDES sides, so in a close
 *   view the edge of a turn shows as short flats with corners between them.
 * The seed is accepted because every operation takes one
 * (docs/ARCHITECTURE.md, section 4), and a coil of wire uses no randomness.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { frameAtStation, profileRadiusAt } from "./armature";
import { figure, shown } from "./shown";
import { checkEnds, checkProfile, checkRound, materialNamed, positive, senseOf } from "./surface";
import { sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { cross, normalize, type Vec3 } from "./vec3";
import { MAX_WRAP_SEGMENTS, MAX_WRAP_TURNS } from "./wrap";

/** The parameters of a wire_wrap step, as the schema defines them. */
export type WireWrapParams = Extract<Step, { op: "wire_wrap" }>["params"];

/**
 * A round wire as a closed tube, ready to hand to any renderer. The buffers
 * are Float32, as a mesh's are.
 *
 * It is cut into cross-sections, in the order the wire goes on. Section k is
 * vertices k * sides to k * sides + sides - 1, going round the wire from the
 * side away from the armature. Segment k joins section k to section k + 1
 * with 2 * sides triangles, indices 6 * sides * k to 6 * sides * (k + 1) - 1,
 * and uses no other vertices. So the first 6 * sides * k indices draw the
 * wire's side as far as section k. After the side come the two caps, the one
 * at the start first: each is its end section's vertices again, with the
 * cap's normal, and sides - 2 triangles.
 */
export interface WireGeometry {
  readonly vertexCount: number;
  /** 3 per vertex, millimetres, in the armature's coordinates. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length, pointing out of the wire. */
  readonly normals: Float32Array;
  /**
   * 1 per vertex, as WrapGeometry's: the turns the wire has made before the
   * vertex's section, over all the step's turns. Every vertex of a section
   * has the same u, the start cap's have 0 and the end cap's 1. Along the
   * sections it never decreases.
   */
  readonly u: Float32Array;
  /** Triangles, counter-clockwise when seen from outside. */
  readonly indices: Uint32Array;
  readonly sectionCount: number;
  /** One less than sectionCount. */
  readonly segmentCount: number;
  /** How many vertices go round the wire in each section. */
  readonly sides: number;
}

/** What a wire_wrap makes. */
export interface WireWrapResult {
  /** The coil. */
  readonly geometry: WireGeometry;
  /** The id of the wire it is drawn in, in the materials library. */
  readonly material: string;
  /** The stations of the coil's two ends as built, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** The surface after this step: `under`, raised where the coil lies, for the next step to stack on. */
  readonly over: RadiusProfile;
  /** How many times the wire goes round. */
  readonly totalTurns: number;
}

/** How many vertices go round the wire in each cross-section. Twelve sides inside the wire's circle have 0.95 of its area. */
export const WIRE_SIDES = 12;

/** How many cross-sections one turn of the wire is cut into. */
export const WIRE_SECTIONS_PER_TURN = 32;

/** The most segments a coil may have along the wire: its side then has no more triangles than a thread may have. */
export const MAX_WIRE_SEGMENTS = Math.floor(MAX_WRAP_SEGMENTS / WIRE_SIDES);

/** A pitch this much under the wire's diameter, as a fraction of it, still counts as touching turns: rounding, not overlap. */
export const PITCH_TOLERANCE = 1e-9;

/** A cross-section on the grid closer to the wire's end than this fraction of a grid step is left out, so no segment is a sliver. */
const SLIVER = 1e-3;

const TWO_PI = 2 * Math.PI;

/** One point of a wire's middle line. */
export interface MiddlePoint {
  readonly position: Vec3;
  /** Unit: the way the wire runs here. A section is cut across it. */
  readonly direction: Vec3;
  /** Unit, at right angles to `direction`: where the section's first vertex lies, seen from the middle. */
  readonly out: Vec3;
  /** How far along the wire, from 0 to 1. */
  readonly u: number;
}

/**
 * A closed tube round a middle line: a section of `sides` vertices at every
 * point, `radius_mm` from it, across its direction, and a flat cap at each
 * end. A section's vertices go round from `out` toward direction x out, which
 * is counter-clockwise seen from ahead, looking back along the wire. The
 * section is an exact copy of the one before only if two points are, so give
 * it points that differ. WireGeometry says how the buffers are laid out.
 */
export function tubeAlong(middle: readonly MiddlePoint[], radius_mm: number, sides: number): WireGeometry {
  const sectionCount = middle.length;
  if (sectionCount < 2) throw new Error(`a tube needs at least 2 sections, got ${sectionCount}`);
  const segmentCount = sectionCount - 1;
  // Unit circle, tabulated once: [cos, sin] of each vertex's place round the wire.
  const circle = new Float64Array(2 * sides);
  for (let j = 0; j < sides; j++) {
    const [s, c] = sinCos((TWO_PI * j) / sides);
    circle[2 * j] = c;
    circle[2 * j + 1] = s;
  }

  const vertexCount = (sectionCount + 2) * sides;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  for (let k = 0; k < sectionCount; k++) {
    const { position, direction, out, u: gone } = middle[k]!;
    const side = cross(direction, out);
    // The start cap faces back along the wire and the end cap along it: out of the solid.
    const cap = k === 0 ? sectionCount : k === segmentCount ? sectionCount + 1 : -1;
    const facing = k === 0 ? -1 : 1;
    for (let j = 0; j < sides; j++) {
      const c = circle[2 * j]!;
      const s = circle[2 * j + 1]!;
      const v = k * sides + j;
      u[v] = gone;
      for (let i = 0; i < 3; i++) {
        const normal = c * out[i]! + s * side[i]!;
        positions[3 * v + i] = position[i]! + radius_mm * normal;
        normals[3 * v + i] = normal;
      }
      if (cap < 0) continue;
      const w = cap * sides + j;
      u[w] = gone;
      for (let i = 0; i < 3; i++) {
        positions[3 * w + i] = positions[3 * v + i]!;
        normals[3 * w + i] = facing * direction[i]!;
      }
    }
  }

  // Each index is written by itself: there are thousands of triangles, and to make an array of each and copy it in took as long as all the vertices.
  const indices = new Uint32Array(6 * sides * segmentCount + 6 * (sides - 2));
  let at = 0;
  for (let k = 0; k < segmentCount; k++) {
    for (let j = 0; j < sides; j++) {
      const a = k * sides + j;
      const a1 = k * sides + ((j + 1) % sides);
      // This section's two vertices and the next one's, counter-clockwise seen from outside.
      indices[at++] = a;
      indices[at++] = a1;
      indices[at++] = a + sides;
      indices[at++] = a1;
      indices[at++] = a1 + sides;
      indices[at++] = a + sides;
    }
  }
  const start = sectionCount * sides;
  const end = start + sides;
  for (let j = 1; j < sides - 1; j++) {
    indices[at++] = start;
    indices[at++] = start + j + 1;
    indices[at++] = start + j;
  }
  for (let j = 1; j < sides - 1; j++) {
    indices[at++] = end;
    indices[at++] = end + j;
    indices[at++] = end + j + 1;
  }

  return { vertexCount, positions, normals, u, indices, sectionCount, segmentCount, sides };
}

/**
 * Winds wire on the armature: the coil and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library as a last argument, where the step's wire is looked up by
 * its id. `under` is the surface before the step: for the first step on an
 * armature, `bareRadiusProfile(geometry)`.
 */
export function wireWrap(params: WireWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary): WireWrapResult {
  void seed;
  // V1: the material.
  const id = params.material;
  const material = materialNamed(id, materials);
  if (material.kind !== "wire") throw new Error(`wire_wrap winds wire, but ${shown(id)} is a material of kind ${shown(material.kind)}`);
  // V2: its diameter.
  const d = material.diameter_mm;
  positive(d, `${shown(id)}'s diameter_mm`);
  // V3: its stations.
  checkEnds(params);
  if (params.from === params.to) throw new Error(`from and to are the same station (${figure(params.from)}), so there is nothing to wind`);
  if (params.turns !== undefined) positive(params.turns, "turns");
  const turning = senseOf(params.direction);
  // V7: the surface.
  checkProfile(under, geometry);

  const zone_mm = geometry.tyingZone.length_mm;
  const span = Math.abs(params.to - params.from) * zone_mm;
  if (!(span > d)) {
    throw new Error(`from ${figure(params.from)} to ${figure(params.to)} is ${figure(span)} mm, which leaves no room for a wire ${d} mm across to travel`);
  }
  // V4: the pitch. The wire's middle travels the span less a diameter (W1).
  const travel = span - d;
  const pitch = params.turns !== undefined ? travel / params.turns : d;
  if (pitch < d * (1 - PITCH_TOLERANCE)) {
    throw new Error(`turns ${figure(pitch)} mm apart would lie on each other, the wire being ${d} mm across; give fewer turns, or none for touching turns`);
  }
  // A step that gives its turns makes exactly that many, not what dividing by the pitch made of them gives back.
  const turns = params.turns ?? travel / pitch;
  if (turns < 1) {
    throw new Error(`the coil would make ${figure(turns)} turns; a wire_wrap makes at least one, so use a longer span, a thinner wire or more turns`);
  }
  // V5: its size.
  if (turns > MAX_WRAP_TURNS) throw new Error(`this step makes ${figure(turns)} turns, more than the ${MAX_WRAP_TURNS} one step may make`);
  // The sections on the grid that lie inside the coil, short of its end by more than a sliver. Then one at the end itself.
  const onGrid = Math.ceil(turns * WIRE_SECTIONS_PER_TURN - SLIVER) - 1;
  const segmentCount = onGrid + 1;
  if (segmentCount > MAX_WIRE_SEGMENTS) {
    throw new Error(
      `this step would have ${segmentCount} segments along the wire, more than the ${MAX_WIRE_SEGMENTS} one step may have; use fewer turns, a thicker wire or a shorter span`,
    );
  }
  // V6: a round surface, at every sample the coil reaches.
  const lowest = Math.min(params.from, params.to);
  const highest = Math.max(params.from, params.to);
  const last = under.radii_mm.length - 1;
  checkRound(
    under,
    Math.floor(lowest * last),
    Math.ceil(highest * last),
    "the coil",
    "A wire_wrap is wound on a round surface only: a wire that runs straight across flats and bends at corners is not built yet",
  );

  const half = d / 2;
  const sign = params.to > params.from ? 1 : -1;
  const first = params.from * zone_mm + sign * half;
  const second = params.to * zone_mm - sign * half;
  const sectionCount = segmentCount + 1;
  /** The turns made before section k, and how far along the zone its middle is. */
  const goneAt = (k: number): number => (k <= onGrid ? k / WIRE_SECTIONS_PER_TURN : turns);
  const alongAt = (gone: number): number => (gone === turns ? second : first + ((second - first) * gone) / turns);

  // W4: what each section rests on. The sections are taken from the front of the zone to its rear, whichever way the wire
  // travels, so that the stretch each one looks at only ever moves toward station 1. No section looks past the span's ends:
  // its middle is half a diameter inside them. `within` keeps rounding from putting the stretch a hair past one, or past the zone.
  const within = (station: number): number => Math.min(highest, Math.max(lowest, station));
  const rests = new Float64Array(sectionCount);
  {
    const highestOf = slidingHighest(under);
    for (let n = 0; n < sectionCount; n++) {
      const k = sign > 0 ? n : sectionCount - 1 - n;
      const along_mm = alongAt(goneAt(k));
      rests[k] = highestOf(within((along_mm - half) / zone_mm), within((along_mm + half) / zone_mm));
    }
  }

  // One turn's places round the armature, tabulated once, so every turn passes the same ones: [sin, cos] from +Y toward +Z.
  const round = Array.from({ length: WIRE_SECTIONS_PER_TURN }, (_, m) => sinCos((TWO_PI * m) / WIRE_SECTIONS_PER_TURN));
  const middle: MiddlePoint[] = [];
  for (let k = 0; k < sectionCount; k++) {
    const gone = goneAt(k);
    const along_mm = alongAt(gone);
    const [sin, cos] = k <= onGrid ? round[k % WIRE_SECTIONS_PER_TURN]! : sinCos(TWO_PI * (turns - Math.floor(turns)));
    // "counter" goes round the other way: the same places, mirrored in the plane through the axis and +Y.
    const s = turning * sin;
    const radius = rests[k]! + half;
    const { position: p, tangent: t, normal: nn, binormal: bb } = frameAtStation(geometry, along_mm / zone_mm);
    // Out from the axis, and round it in the standard sense.
    const out: Vec3 = [cos * nn[0] + s * bb[0], cos * nn[1] + s * bb[1], cos * nn[2] + s * bb[2]];
    const about: Vec3 = [cos * bb[0] - s * nn[0], cos * bb[1] - s * nn[1], cos * bb[2] - s * nn[2]];
    // The way the wire runs on a level surface: along the axis by the pitch for each time it goes round.
    const forward = sign * pitch;
    const around = turning * TWO_PI * radius;
    const direction = normalize([forward * t[0] + around * about[0], forward * t[1] + around * about[1], forward * t[2] + around * about[2]]);
    middle.push({
      position: [p[0] + radius * out[0], p[1] + radius * out[1], p[2] + radius * out[2]],
      direction,
      out,
      u: k === sectionCount - 1 ? 1 : gone / turns,
    });
  }

  return {
    geometry: tubeAlong(middle, half, WIRE_SIDES),
    material: id,
    span: { from: lowest, to: highest },
    over: raise(under, lowest, highest, d / zone_mm, d),
    totalTurns: turns,
  };
}

/** How much further than its wire a coil is still asked what is there, in millimetres: for rounding only. */
const HAIR_MM = 1e-9;

/**
 * How far from the axis a coil's wire reaches at a place, which is what
 * something wound over the coil there lies on. The surface the coil leaves is
 * as high as its crests all the way along and all the way round (W5). This has
 * the valleys between its turns, and its two ends where they really are: one
 * turn is on one side of the armature further on than on the other.
 *
 * It gives a function of a place along the zone, in millimetres, and one round
 * the armature, in turns from the top from 0 up to 1. That says the furthest
 * the wire reaches within `within_mm` of there along the zone, and 0 where
 * there is none.
 */
export function coilReach({ geometry: { positions, sides, sectionCount }, totalTurns }: WireWrapResult, within_mm: number): (along_mm: number, round: number) => number {
  // The middle of a section is half way between two of its vertices that are opposite each other.
  const middle = (k: number, i: number): number => (positions[3 * k * sides + i]! + positions[3 * (k * sides + sides / 2) + i]!) / 2;
  const alongs_mm = Float64Array.from({ length: sectionCount }, (_, k) => middle(k, 0));
  const offs_mm = Float64Array.from({ length: sectionCount }, (_, k) => Math.sqrt(middle(k, 1) * middle(k, 1) + middle(k, 2) * middle(k, 2)));
  const across = [0, 1, 2].map((i) => positions[i]! - middle(0, i));
  const radius_mm = Math.sqrt(across[0]! * across[0]! + across[1]! * across[1]! + across[2]! * across[2]!);
  // The first section is on top. The next one says which way the wire goes round from there (W3).
  const standard = middle(1, 2) > 0;
  // Past its two ends there is none of it, and no turn has to be asked.
  const reach = within_mm + radius_mm + HAIR_MM;
  const front_mm = alongs_mm.reduce((a, b) => Math.min(a, b)) - reach;
  const rear_mm = alongs_mm.reduce((a, b) => Math.max(a, b)) + reach;
  return (along_mm, round) => {
    let reach_mm = 0;
    if (along_mm < front_mm || along_mm > rear_mm) return reach_mm;
    for (let gone = standard || round === 0 ? round : 1 - round; gone <= totalTurns; gone++) {
      const k = Math.min(sectionCount - 2, Math.floor(gone * WIRE_SECTIONS_PER_TURN));
      const from = k / WIRE_SECTIONS_PER_TURN;
      const share = (gone - from) / ((k === sectionCount - 2 ? totalTurns : (k + 1) / WIRE_SECTIONS_PER_TURN) - from);
      const off_mm = Math.max(0, Math.abs(along_mm - (alongs_mm[k]! + (alongs_mm[k + 1]! - alongs_mm[k]!) * share)) - within_mm);
      if (off_mm < radius_mm) reach_mm = Math.max(reach_mm, offs_mm[k]! + (offs_mm[k + 1]! - offs_mm[k]!) * share + Math.sqrt(radius_mm * radius_mm - off_mm * off_mm));
    }
    return reach_mm;
  };
}

/**
 * The largest radius of a profile between two stations, for a stretch that
 * never moves back: in each call, both stations are at least as far toward
 * station 1 as in the call before. The profile runs straight between its
 * samples, so it is largest at one of them or at an end. The samples come in
 * at the rear of the stretch and leave at its front, and a queue keeps the
 * ones that can still be the largest, so sliding the stretch along the whole
 * profile takes time in proportion to its samples, not to their square.
 */
export function slidingHighest(profile: RadiusProfile): (from: number, to: number) => number {
  const radii = profile.radii_mm;
  const last = radii.length - 1;
  // Samples in the stretch that can still be the largest, the front one largest.
  const queue: number[] = [];
  let front = 0;
  let next = 0;
  return (from, to) => {
    const first = Math.ceil(from * last);
    const end = Math.floor(to * last);
    for (next = Math.max(next, first); next <= end; next++) {
      while (queue.length > front && radii[queue[queue.length - 1]!]! <= radii[next]!) queue.pop();
      queue.push(next);
    }
    while (front < queue.length && queue[front]! < first) front++;
    const ends = Math.max(profileRadiusAt(profile, from), profileRadiusAt(profile, to));
    return front < queue.length ? Math.max(ends, radii[queue[front]!]!) : ends;
  };
}

/**
 * The surface after the coil (W5). Every sample from the one at or before
 * `lowest` to the one at or after `highest` becomes the highest point of
 * `under` within `reach` and one sample spacing of it, never past the span's
 * ends, plus `height_mm`, and round. A sample that was higher than that
 * keeps its radius. Every one of these samples is round in `under`: the
 * generator refuses the step otherwise (V6). The rest are copied unchanged.
 */
function raise(under: RadiusProfile, lowest: number, highest: number, reach: number, height_mm: number): RadiusProfile {
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  const last = radii_mm.length - 1;
  const look = reach + 1 / last;
  // Both ends of the stretch move toward station 1 as the sample does.
  const highestOf = slidingHighest(under);
  for (let i = Math.floor(lowest * last); i <= Math.ceil(highest * last); i++) {
    const station = i / last;
    const crest = highestOf(Math.max(lowest, station - look), Math.min(highest, station + look)) + height_mm;
    const radius = Math.max(under.radii_mm[i]!, crest);
    radii_mm[i] = radius;
    cornerRadii_mm[i] = radius;
  }
  return { radii_mm, cornerRadii_mm };
}
