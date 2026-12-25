/**
 * The wire_wrap generator: the coil's tube and how it is cut, how many turns
 * it makes and which way they go round, the surface it lies on and the one
 * it leaves, and what it refuses.
 *
 * Where the coil should lie is worked out here on its own, from the readings
 * in the header of wire.ts, not with the package's helpers, so the two have
 * to agree. seating.test.ts has the coil meeting a bead, and stack.test.ts
 * the coil in a pattern.
 */
import type { Armature, MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  coilReach,
  frameAtStation,
  MAX_WRAP_SEGMENTS,
  MAX_WRAP_TURNS,
  PROFILE_SAMPLES,
  profileRadiusAt,
  stackSteps,
  WIRE_SECTIONS_PER_TURN,
  WIRE_SIDES,
  wireWrap,
  type ArmatureGeometry,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
  type WireGeometry,
  type WireWrapParams,
  type WireWrapResult,
} from "../src/index";
import {
  accepted,
  checked,
  cross,
  dot,
  hexTube,
  library as armatures,
  LIBRARY_BEAD,
  LIBRARY_LEAD,
  materials,
  norm,
  nymph,
  plasticTube,
  sub,
  vec,
  wireCases,
  withWires,
  type WireWrapStep,
} from "./fixtures";

/** The lead wire's diameter, and the size 14 hook's tying length and bare radius. */
const D = 0.38;
const zone_mm = 11.5;
const BARE = 0.24;
/**
 * Float32 positions a few millimetres from the origin are good to about a
 * millionth of a millimetre. No distance measured from them is good to the
 * billionth a profile's own numbers are.
 */
const EPS = 1e-6;
const last = PROFILE_SAMPLES - 1;

const wind = (
  params: Partial<WireWrapParams>,
  armature: Armature = nymph,
  size = "14",
  under?: RadiusProfile,
  library: MaterialLibrary = materials,
): { g: ArmatureGeometry; under: RadiusProfile; params: WireWrapParams; result: WireWrapResult } => {
  const g = buildArmature(armature, size);
  const surface = under ?? bareRadiusProfile(g);
  const full: WireWrapParams = { material: LIBRARY_LEAD, from: 0.2, to: 0.6, ...params };
  return { g, under: surface, params: full, result: wireWrap(full, g, surface, 0, library) };
};

const refusal = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("expected a refusal, but the coil was built");
};

/** A profile of PROFILE_SAMPLES round samples, its radius given at each station. */
const roundProfile = (radius: (station: number) => number): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => radius(i / last));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};

/** Where a point is: its station on the tying zone, and its coordinates across the zone, along N and B. */
function placeOf(g: ArmatureGeometry, p: Vec3): { station: number; n: number; b: number } {
  const start = frameAtStation(g, 0);
  const d = sub(p, start.position);
  return { station: dot(d, start.tangent) / g.tyingZone.length_mm, n: dot(d, start.normal), b: dot(d, start.binormal) };
}

/** The largest radius of a profile between two stations, looked for at every sample and at both ends. */
function highestIn(profile: RadiusProfile, from: number, to: number): number {
  const count = profile.radii_mm.length - 1;
  let highest = Math.max(profileRadiusAt(profile, from), profileRadiusAt(profile, to));
  for (let i = 0; i <= count; i++) if (i / count > from && i / count < to) highest = Math.max(highest, profile.radii_mm[i]!);
  return highest;
}

/** The middle of section k: the mean of its vertices. */
function middleOf(geometry: WireGeometry, k: number): Vec3 {
  const sum = [0, 0, 0];
  for (let j = 0; j < geometry.sides; j++) for (let i = 0; i < 3; i++) sum[i]! += geometry.positions[3 * (k * geometry.sides + j) + i]!;
  return [sum[0]! / geometry.sides, sum[1]! / geometry.sides, sum[2]! / geometry.sides];
}

/** Volume enclosed by the tube's triangles. Positive only when they are counter-clockwise from outside. */
function signedVolume(geometry: WireGeometry): number {
  let six = 0;
  for (let t = 0; t < geometry.indices.length; t += 3) {
    six += dot(vec(geometry.positions, geometry.indices[t]!), cross(vec(geometry.positions, geometry.indices[t + 1]!), vec(geometry.positions, geometry.indices[t + 2]!)));
  }
  return six / 6;
}

/**
 * What W1 to W4 make of a step, worked out from the step alone: its turns,
 * its pitch, and for a number of turns gone where the wire's middle is along
 * the zone and what it rests on.
 */
function readingOf(params: WireWrapParams, under: RadiusProfile, length_mm: number, diameter = D) {
  const lowest = Math.min(params.from, params.to);
  const highest = Math.max(params.from, params.to);
  const sign = params.to > params.from ? 1 : -1;
  const travel = (highest - lowest) * length_mm - diameter;
  const turns = params.turns ?? travel / diameter;
  const pitch = travel / turns;
  const first = params.from * length_mm + (sign * diameter) / 2;
  const alongAt = (gone: number): number => first + sign * pitch * gone;
  const restAt = (along_mm: number): number =>
    highestIn(under, Math.max(lowest, (along_mm - diameter / 2) / length_mm), Math.min(highest, (along_mm + diameter / 2) / length_mm));
  return { lowest, highest, sign, turns, pitch, alongAt, restAt };
}

/**
 * The turn the wire makes at a section whose middle is at `middle`, worked out
 * from the readings: out from the axis, and the way the wire runs on a level
 * surface of that radius, along the axis by the pitch for each time round.
 * `along` is 1 toward station 1 and -1 toward station 0, and `turning` 1 for
 * the standard sense and -1 for counter. In the armature's coordinates the
 * zone runs along +X, with +Y up.
 */
function turnAt(g: ArmatureGeometry, middle: Vec3, along: number, pitch: number, turning: number): { out: Vec3; direction: Vec3 } {
  const { n, b } = placeOf(g, middle);
  const radius = Math.hypot(n, b);
  const out: Vec3 = [0, n / radius, b / radius];
  const round = turning * 2 * Math.PI * radius;
  const run = Math.hypot(pitch, round);
  // Round the axis in the standard sense is from +Y toward +Z: at right angles to `out`.
  return { out, direction: [(along * pitch) / run, (round * -out[2]) / run, (round * out[1]) / run] };
}

/** The turns made before section k: a section every 32nd of a turn, and the last one at the coil's end. */
const goneAt = (result: WireWrapResult, k: number): number => (k === result.geometry.sectionCount - 1 ? result.totalTurns : k / WIRE_SECTIONS_PER_TURN);

/** The bare size 14 hook with a round body on part of it: 0.55 mm from the axis from station 0.3 to 0.45, a rise of 0.31 mm either end. */
const stepped = roundProfile((s) => (s >= 0.3 && s <= 0.45 ? 0.55 : BARE));
/** The surface the nymph's bead leaves: the sphere from station 0 to 0.2145, then the bare shank. */
const beadSurface = (() => {
  const g = buildArmature(nymph, "14");
  return bead({ material: LIBRARY_BEAD, station: 0 }, g, bareRadiusProfile(g), 0, materials).over;
})();

interface Coil {
  readonly name: string;
  readonly params: Partial<WireWrapParams>;
  readonly armature?: Armature;
  readonly size?: string;
  readonly under?: RadiusProfile;
  /** The wire's diameter, where it is not the lead's. */
  readonly diameter?: number;
}

/** Coils on a surface that is the same all along. */
const LEVEL: readonly Coil[] = [
  { name: "the nymph's lead on the bare hook, between the stations the pattern gives", params: { from: 0.08, to: 0.5 } },
  { name: "lead wound toward the eye, counter", params: { from: 0.9, to: 0.3, direction: "counter" } },
  { name: "5 open turns of lead over 4 mm", params: { from: 0.2, to: 0.2 + 4 / zone_mm, turns: 5 } },
  { name: "7.5 open turns of lead toward the eye", params: { from: 0.8, to: 0.3, turns: 7.5 } },
  { name: "copper wire on the round tube", params: { material: "copper_wire_small", from: 0.1, to: 0.3 }, armature: plasticTube, size: "25mm", diameter: 0.15 },
];
/** Coils on a surface that changes under them. */
const UNEVEN: readonly Coil[] = [
  { name: "lead over a body 0.31 mm high, up one end and down the other", params: { from: 0.1, to: 0.8 }, under: stepped },
  { name: "lead toward the eye over the same body, counter", params: { from: 0.8, to: 0.1, direction: "counter" }, under: stepped },
  { name: "lead down the back of a bead's sphere onto the shank", params: { from: 0.1, to: 0.6 }, under: beadSurface },
];
const COILS: readonly Coil[] = [...LEVEL, ...UNEVEN];
const windCoil = ({ params, armature, size, under }: Coil) => wind(params, armature, size, under);

describe("the sizes these tests are written with", () => {
  it("are the library's and the generator's", () => {
    const lead = materials[LIBRARY_LEAD]!;
    expect(lead.kind === "wire" && lead.diameter_mm).toBe(D);
    expect(buildArmature(nymph, "14").tyingZone.length_mm).toBe(zone_mm);
    expect(buildArmature(nymph, "14").bareRadius_mm).toBe(BARE);
    expect([WIRE_SIDES, WIRE_SECTIONS_PER_TURN]).toEqual([12, 32]);
    expect(wireCases.map(({ name }) => name)).toEqual(["pheasant-tail-nymph-bh weight"]);
    expect(wireCases[0]!.step.params).toEqual({ material: LIBRARY_LEAD, from: 0.5, to: 0.08 });
  });
});

describe("the coil's tube", () => {
  it.each(COILS)("$name: buffers have the promised types and sizes, every value is finite and every normal is unit", (coil) => {
    const { geometry } = windCoil(coil).result;
    const { positions, normals, u, indices, vertexCount, sectionCount, segmentCount, sides } = geometry;
    expect(positions).toBeInstanceOf(Float32Array);
    expect(normals).toBeInstanceOf(Float32Array);
    expect(u).toBeInstanceOf(Float32Array);
    expect(indices).toBeInstanceOf(Uint32Array);
    expect(sides).toBe(WIRE_SIDES);
    expect(segmentCount).toBe(sectionCount - 1);
    // Every section, and each end's section again for its cap.
    expect(vertexCount).toBe((sectionCount + 2) * sides);
    expect(positions).toHaveLength(3 * vertexCount);
    expect(normals).toHaveLength(3 * vertexCount);
    expect(u).toHaveLength(vertexCount);
    // Two triangles for each side of each segment, and a fan of six in each cap.
    expect(indices).toHaveLength(3 * (2 * sides * segmentCount + 2 * (sides - 2)));
    for (const index of indices) expect(index).toBeLessThan(vertexCount);
    for (const x of positions) expect(Number.isFinite(x)).toBe(true);
    for (let i = 0; i < vertexCount; i++) expect(Math.abs(norm(vec(normals, i)) - 1)).toBeLessThan(1e-6);
  });

  it.each(COILS)("$name: the side comes first, segment by segment in the order the wire goes on, and then the two caps", (coil) => {
    const { indices, sectionCount, segmentCount, sides } = windCoil(coil).result.geometry;
    for (let k = 0; k < segmentCount; k++) {
      const expected: number[] = [];
      for (let j = 0; j < sides; j++) {
        const a = k * sides + j;
        const a1 = k * sides + ((j + 1) % sides);
        expected.push(a, a1, a + sides, a1, a1 + sides, a + sides);
      }
      // So the first 6 * sides * k indices draw the wire as far as section k, with no vertex of a later section.
      expect(Array.from(indices.subarray(6 * sides * k, 6 * sides * (k + 1)))).toEqual(expected);
    }
    const start = sectionCount * sides;
    const end = start + sides;
    const caps: number[] = [];
    for (let j = 1; j < sides - 1; j++) caps.push(start, start + j + 1, start + j);
    for (let j = 1; j < sides - 1; j++) caps.push(end, end + j, end + j + 1);
    expect(Array.from(indices.subarray(6 * sides * segmentCount))).toEqual(caps);
  });

  it.each(COILS)("$name: is closed: after welding the caps' rims, every edge belongs to exactly two triangles", (coil) => {
    const { positions, indices, vertexCount, sides } = windCoil(coil).result.geometry;
    const welded = new Map<string, number>();
    const weld = (i: number): number => {
      const key = `${positions[3 * i]},${positions[3 * i + 1]},${positions[3 * i + 2]}`;
      if (!welded.has(key)) welded.set(key, welded.size);
      return welded.get(key)!;
    };
    const uses = new Map<string, number>();
    for (let t = 0; t < indices.length; t += 3) {
      const corners = [weld(indices[t]!), weld(indices[t + 1]!), weld(indices[t + 2]!)];
      for (let e = 0; e < 3; e++) {
        const a = corners[e]!;
        const b = corners[(e + 1) % 3]!;
        expect(a).not.toBe(b);
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    }
    for (const count of uses.values()) expect(count).toBe(2);
    // The creases are the only vertices welded: the rim of each cap.
    expect(vertexCount - welded.size).toBe(2 * sides);
  });

  it.each(COILS)("$name: every triangle has area and faces out of the wire, and the tube encloses a volume the right way out", (coil) => {
    const { geometry } = windCoil(coil).result;
    const { positions, normals, indices } = geometry;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      const face = cross(sub(vec(positions, b), vec(positions, a)), sub(vec(positions, c), vec(positions, a)));
      expect(norm(face) / 2).toBeGreaterThan(1e-6);
      // Counter-clockwise from outside: the face's normal agrees with each of its vertices' normals.
      for (const v of [a, b, c]) expect(dot(face, vec(normals, v))).toBeGreaterThan(0);
    }
    expect(signedVolume(geometry)).toBeGreaterThan(0);
  });

  it.each(COILS)("$name: u is the turns made before each section over all the turns, the same round a section, 0 at from and 1 at the far end", (coil) => {
    const { result, g, params } = windCoil(coil);
    const { u, positions, sectionCount, sides } = result.geometry;
    for (let k = 0; k < sectionCount; k++) {
      for (let j = 1; j < sides; j++) expect(u[k * sides + j]).toBe(u[k * sides]);
      expect(u[k * sides]!).toBeCloseTo(goneAt(result, k) / result.totalTurns, 6);
      // It rises at every section, so a search over it finds where the wire has got to.
      if (k > 0) expect(u[k * sides]!).toBeGreaterThan(u[(k - 1) * sides]!);
    }
    expect(u[0]).toBe(0);
    expect(u[(sectionCount - 1) * sides]).toBe(1);
    // The caps carry their sections' u.
    for (let j = 0; j < sides; j++) {
      expect(u[sectionCount * sides + j]).toBe(0);
      expect(u[(sectionCount + 1) * sides + j]).toBe(1);
    }
    // u is 0 at the end the step calls from: the first section is the one nearest it.
    const firstAt = placeOf(g, middleOf(result.geometry, 0)).station;
    const lastAt = placeOf(g, middleOf(result.geometry, sectionCount - 1)).station;
    expect(Math.abs(firstAt - params.from)).toBeLessThan(Math.abs(lastAt - params.from));
    expect(positions[0]).toBeCloseTo(firstAt * g.tyingZone.length_mm, 6);
  });

  it.each(COILS)("$name: each section is a regular twelve-sided figure half a diameter from its middle, cut across the turn the wire makes there, its first vertex the one farthest from the axis", (coil) => {
    const { result, g, params } = windCoil(coil);
    const { positions, normals, sectionCount, sides } = result.geometry;
    const d = coil.diameter ?? D;
    const length = g.tyingZone.length_mm;
    const { sign, pitch } = readingOf(params, bareRadiusProfile(g), length, d);
    const turning = params.direction === "counter" ? -1 : 1;
    for (let k = 0; k < sectionCount; k++) {
      const middle = middleOf(result.geometry, k);
      const { out, direction } = turnAt(g, middle, sign, pitch, turning);
      const side = cross(direction, out);
      for (let j = 0; j < sides; j++) {
        const v = k * sides + j;
        const spoke = sub(vec(positions, v), middle);
        const angle = (2 * Math.PI * j) / sides;
        // Vertex j lies round the wire from `out` toward direction x out.
        for (let i = 0; i < 3; i++) expect(spoke[i]!).toBeCloseTo((d / 2) * (Math.cos(angle) * out[i]! + Math.sin(angle) * side[i]!), 5);
        expect(Math.abs(dot(spoke, direction))).toBeLessThan(2 * EPS);
        // Smooth: each vertex's normal is its own spoke.
        for (let i = 0; i < 3; i++) expect(normals[3 * v + i]!).toBeCloseTo(spoke[i]! / (d / 2), 4);
      }
    }
  });

  it.each(COILS)("$name: the wire is cut square: each cap is its end section again, flat, facing along the wire and out of it", (coil) => {
    const { result, g, params } = windCoil(coil);
    const { positions, normals, sectionCount, sides } = result.geometry;
    const { sign, pitch } = readingOf(params, bareRadiusProfile(g), g.tyingZone.length_mm, coil.diameter ?? D);
    for (const [cap, section, facing] of [[sectionCount, 0, -1], [sectionCount + 1, sectionCount - 1, 1]] as const) {
      const middle = middleOf(result.geometry, section);
      const first = vec(normals, cap * sides);
      // The start cap faces back along the wire and the end cap along it.
      const { direction } = turnAt(g, middle, sign, pitch, params.direction === "counter" ? -1 : 1);
      for (let i = 0; i < 3; i++) expect(first[i]!).toBeCloseTo(facing * direction[i]!, 5);
      for (let j = 0; j < sides; j++) {
        const v = cap * sides + j;
        expect(vec(positions, v)).toEqual(vec(positions, section * sides + j));
        // One normal for the whole cap, at right angles to every spoke: the cap is flat, across the wire.
        expect(vec(normals, v)).toEqual(first);
        expect(Math.abs(dot(first, sub(vec(positions, v), middle)))).toBeLessThan(EPS);
        // A crease: the section's own normal there points out sideways.
        expect(Math.abs(dot(first, vec(normals, section * sides + j)))).toBeLessThan(1e-6);
      }
      // Away from the rest of the wire: toward the neighbouring section's middle is the other way.
      const neighbour = middleOf(result.geometry, section === 0 ? 1 : sectionCount - 2);
      expect(dot(first, sub(neighbour, middle))).toBeLessThan(0);
    }
  });

  it.each(LEVEL)("$name: encloses the volume of a twelve-sided figure inside the wire's circle, run along the wire's middle line, to within 2 percent", (coil) => {
    const { result, g, params } = windCoil(coil);
    const d = coil.diameter ?? D;
    const { pitch } = readingOf(params, bareRadiusProfile(g), g.tyingZone.length_mm, d);
    // The middle line is a helix half a diameter out from the surface: its length is worked out here, from the readings.
    const helix_mm = result.totalTurns * Math.hypot(2 * Math.PI * (g.bareRadius_mm + d / 2), pitch);
    const section_mm2 = 3 * (d / 2) * (d / 2);
    const enclosed = signedVolume(result.geometry);
    expect(enclosed).toBeGreaterThan(0);
    expect(Math.abs(enclosed / (section_mm2 * helix_mm) - 1)).toBeLessThan(0.02);
    // Twelve sides inside the wire's circle have 0.9549 of its area, so the tube holds a twentieth less than the wire.
    expect(section_mm2 / (Math.PI * (d / 2) * (d / 2))).toBeCloseTo(0.9549, 4);
    expect(enclosed).toBeLessThan(0.975 * Math.PI * (d / 2) * (d / 2) * helix_mm);
  });

  it("has a section every 32nd of a turn and one at its end, and none closer to the end than a thousandth of a step", () => {
    // 12.92 touching turns: 413 whole steps, the last of them 0.47 of a step short of the end, and the end itself.
    const touching = wind({ from: 0.08, to: 0.54 }).result;
    expect(touching.totalTurns * WIRE_SECTIONS_PER_TURN).toBeCloseTo(413.47, 2);
    expect(touching.geometry.sectionCount).toBe(415);
    // A whole number of turns ends on a step: that step is the end section, once.
    expect(wind({ from: 0.2, to: 0.6, turns: 5 }).result.geometry.sectionCount).toBe(5 * WIRE_SECTIONS_PER_TURN + 1);
    // A step 0.0003 of a step short of the end is left out, so no segment is a sliver, and one 0.003 short is kept.
    expect(wind({ from: 0.2, to: 0.6, turns: (160 + 3e-4) / WIRE_SECTIONS_PER_TURN }).result.geometry.sectionCount).toBe(161);
    expect(wind({ from: 0.2, to: 0.6, turns: (160 + 3e-3) / WIRE_SECTIONS_PER_TURN }).result.geometry.sectionCount).toBe(162);
  });

  it("returns the wire's id and the stations of its two ends, front first, whichever way it was wound", () => {
    const rearward = wind({ from: 0.2, to: 0.6 }).result;
    const frontward = wind({ from: 0.6, to: 0.2 }).result;
    expect(rearward.material).toBe(LIBRARY_LEAD);
    expect(rearward.span).toEqual({ from: 0.2, to: 0.6 });
    expect(frontward.span).toEqual({ from: 0.2, to: 0.6 });
    expect(wind({ material: "copper_wire_small", from: 0.9, to: 0.5 }).result.material).toBe("copper_wire_small");
  });
});

describe("the nymph's lead wire, from where the cone of its bead stops it", () => {
  // The bead is 2.8 / 1.1 and countersunk (bead.ts, B3): its mouth is 0.7 of its radius, its cone 0.4 of its length deep.
  const R = 1.4;
  const b = 0.55;
  const mouth = 0.7 * R;
  const beadLength = Math.sqrt(R * R - b * b) + Math.sqrt(R * R - mouth * mouth);
  const depth = 0.4 * beadLength;
  // The coil on the shank is 0.24 + 0.38 from the axis, and stops where the cone is as narrow as that.
  const inside_mm = (depth * (mouth - (BARE + D))) / (mouth - b);
  const from = (beadLength - inside_mm) / zone_mm;

  it("starts at station 0.132285, 0.7660 mm inside the bead's rear rim", () => {
    expect(inside_mm).toBeCloseTo(0.766, 4);
    expect(depth).toBeCloseTo(0.9149, 4);
    expect(from).toBeCloseTo(0.132285, 6);
  });

  it("has the counts the header states: 326 sections, 3936 vertices and 7820 triangles", () => {
    const { geometry, totalTurns } = wind({ from, to: 0.5 }).result;
    expect(geometry.sectionCount).toBe(326);
    expect(geometry.segmentCount).toBe(325);
    expect(geometry.vertexCount).toBe(3936);
    expect(geometry.indices.length / 3).toBe(7820);
    expect(totalTurns).toBeCloseTo(10.13, 2);
    // 2.02 of them are in front of the bead's rear rim, out of sight.
    expect((beadLength - from * zone_mm) / D).toBeCloseTo(2.02, 2);
  });

  it("makes 10.13 turns for a to of 0.5, two hundredths in front of where the abdomen and the thorax meet: the two-decimal station that comes closest to 10, and within the 10 to 12 turns of the owner's reference", () => {
    const turnsTo = (to: number): number => wind({ from, to }).result.totalTurns;
    expect(turnsTo(0.5)).toBeCloseTo(10.1282, 4);
    let best = 0.6;
    for (let hundredths = 30; hundredths <= 80; hundredths++) if (Math.abs(turnsTo(hundredths / 100) - 10) < Math.abs(turnsTo(best) - 10)) best = hundredths / 100;
    expect(best).toBe(0.5);
    expect(turnsTo(0.49)).toBeCloseTo(9.83, 2);
    expect(turnsTo(0.51)).toBeCloseTo(10.43, 2);
  });
});

describe("how many turns the coil makes, and where its ends are", () => {
  it.each([
    { name: "from 0.08 to 0.54 on the size 14 hook", from: 0.08, to: 0.54 },
    { name: "from 0.2 to 0.9", from: 0.2, to: 0.9 },
    { name: "from 0.75 back to 0.25", from: 0.75, to: 0.25 },
  ])("touching turns, $name: the span over the diameter, less one", ({ from, to }) => {
    const { result } = wind({ from, to });
    expect(result.totalTurns).toBeCloseTo((Math.abs(to - from) * zone_mm) / D - 1, 12);
  });

  it("ten touching turns of the 0.38 mm wire are 4.18 mm long, not 3.8", () => {
    expect(wind({ from: 0.2, to: 0.2 + 4.18 / zone_mm }).result.totalTurns).toBeCloseTo(10, 9);
    expect(wind({ from: 0.2, to: 0.2 + 3.8 / zone_mm }).result.totalTurns).toBeCloseTo(9, 9);
  });

  it("makes exactly the turns the step gives", () => {
    expect(wind({ from: 0.2, to: 0.2 + 4 / zone_mm, turns: 5 }).result.totalTurns).toBe(5);
    expect(wind({ from: 0.8, to: 0.3, turns: 7.5 }).result.totalTurns).toBe(7.5);
    // Also where the pitch they make, divided back into the travel, would not give them back.
    for (const [from, to, turns] of [[0.12, 0.82, 7], [0, 1, 9], [0.13, 0.71, 11]] as const) expect(wind({ from, to, turns }).result.totalTurns).toBe(turns);
  });

  it.each(LEVEL)("$name: the wire's middle runs from half a diameter inside from to half a diameter inside to, by the pitch for each turn, at half a diameter above the surface", (coil) => {
    const { result, g, params, under } = windCoil(coil);
    const d = coil.diameter ?? D;
    const length = g.tyingZone.length_mm;
    const reading = readingOf(params, under, length, d);
    expect(result.totalTurns).toBeCloseTo(reading.turns, 12);
    const { sectionCount } = result.geometry;
    for (let k = 0; k < sectionCount; k++) {
      const { station, n, b } = placeOf(g, middleOf(result.geometry, k));
      expect(Math.abs(station * length - reading.alongAt(goneAt(result, k)))).toBeLessThan(EPS);
      expect(Math.abs(Math.hypot(n, b) - (g.bareRadius_mm + d / 2))).toBeLessThan(EPS);
    }
    const lastAt = placeOf(g, middleOf(result.geometry, sectionCount - 1)).station * length;
    expect(Math.abs(lastAt - (params.to * length - (reading.sign * d) / 2))).toBeLessThan(EPS);
  });

  it.each(LEVEL)("$name: the tube stops at from and at to, short of each only by the slant of its square cut", (coil) => {
    const { result, g, params } = windCoil(coil);
    const d = coil.diameter ?? D;
    const length = g.tyingZone.length_mm;
    const { lowest, highest, pitch } = readingOf(params, bareRadiusProfile(g), length, d);
    const { positions, vertexCount } = result.geometry;
    let front = Infinity;
    let rear = -Infinity;
    for (let i = 0; i < vertexCount; i++) {
      const x = placeOf(g, vec(positions, i)).station * length;
      front = Math.min(front, x);
      rear = Math.max(rear, x);
    }
    // The cut is across the wire, which slants by the pitch: its farthest corner is half a diameter times the cosine of that slant from the middle.
    const round = 2 * Math.PI * (g.bareRadius_mm + d / 2);
    const short = (d / 2) * (1 - round / Math.hypot(round, pitch));
    expect(Math.abs(front - (lowest * length + short))).toBeLessThan(EPS);
    expect(Math.abs(rear - (highest * length - short))).toBeLessThan(EPS);
    expect(short).toBeLessThan(0.02 * d);
  });

  it("the square cut of the nymph's lead stops 0.002 mm short of the station, as the header says", () => {
    const round = 2 * Math.PI * (BARE + D / 2);
    expect((D / 2) * (1 - round / Math.hypot(round, D))).toBeCloseTo(0.0019, 4);
  });
});

describe("which way the coil goes round", () => {
  /** The first vertex of each section, the one farthest from the axis: where the wire is, round the armature. */
  const outermost = (g: ArmatureGeometry, result: WireWrapResult) =>
    Array.from({ length: result.geometry.sectionCount }, (_, k) => placeOf(g, vec(result.geometry.positions, k * result.geometry.sides)));

  it.each([
    { name: "toward the bend", from: 0.2, to: 0.6 },
    { name: "toward the eye", from: 0.6, to: 0.2 },
  ])("standard, $name: over the top and away from the tier, a 32nd of a turn at each section, and the first turn starts on top", ({ from, to }) => {
    const { g, result } = wind({ from, to });
    const at = outermost(g, result);
    // Seen from the rear looking forward (along -X), +Y up and +Z to the left: standard turns go from +Y toward +Z.
    for (let k = 1; k < at.length; k++) expect(at[k - 1]!.n * at[k]!.b - at[k - 1]!.b * at[k]!.n).toBeGreaterThan(0);
    expect(at[0]!.b).toBe(0);
    expect(at[0]!.n).toBeCloseTo(BARE + D, 6);
    for (let k = 0; k < at.length - 1; k++) {
      const angle = (2 * Math.PI * k) / WIRE_SECTIONS_PER_TURN;
      expect(at[k]!.n).toBeCloseTo((BARE + D) * Math.cos(angle), 6);
      expect(at[k]!.b).toBeCloseTo((BARE + D) * Math.sin(angle), 6);
    }
    // Every turn starts on top, exactly, and the tops are one diameter apart along the axis: the turns touch.
    for (let k = 0; k < at.length - 1; k += WIRE_SECTIONS_PER_TURN) {
      expect(at[k]!.b).toBe(0);
      expect(at[k]!.n).toBeGreaterThan(0);
      if (k > 0) expect((at[k]!.station - at[k - WIRE_SECTIONS_PER_TURN]!.station) * zone_mm).toBeCloseTo(Math.sign(to - from) * D, 5);
    }
  });

  it("the default is standard, and it is the thread's sense whichever way the coil travels", () => {
    const plain = wind({ from: 0.2, to: 0.6 }).result.geometry;
    const named = wind({ from: 0.2, to: 0.6, direction: "standard" }).result.geometry;
    expect(Array.from(named.positions)).toEqual(Array.from(plain.positions));
    expect(Array.from(named.normals)).toEqual(Array.from(plain.normals));
  });

  it.each([
    { name: "touching turns toward the bend", params: { from: 0.2, to: 0.6 } },
    { name: "touching turns toward the eye", params: { from: 0.7, to: 0.25 } },
    { name: "6.3 open turns", params: { from: 0.1, to: 0.9, turns: 6.3 } },
    { name: "over the body 0.31 mm high", params: { from: 0.1, to: 0.8 }, under: stepped },
  ])("counter, $name: the mirror image of standard in the plane through the axis and +Y", ({ params, under }) => {
    const { g, result: standard } = wind(params, nymph, "14", under);
    const { result: counter } = wind({ ...params, direction: "counter" }, nymph, "14", under);
    expect(counter.totalTurns).toBe(standard.totalTurns);
    expect(counter.geometry.sectionCount).toBe(standard.geometry.sectionCount);
    expect(Array.from(counter.geometry.u)).toEqual(Array.from(standard.geometry.u));
    expect(Array.from(counter.over.radii_mm)).toEqual(Array.from(standard.over.radii_mm));
    const { sides, sectionCount } = standard.geometry;
    let turnedBack = 0;
    for (let k = 0; k < sectionCount; k++) {
      for (let j = 0; j < sides; j++) {
        // Vertex j of a counter section is the mirror image of the vertex as far round the other way.
        const mirrored = k * sides + ((sides - j) % sides);
        const a = placeOf(g, vec(counter.geometry.positions, k * sides + j));
        const b = placeOf(g, vec(standard.geometry.positions, mirrored));
        // The same station and the same distance from the axis, and the angle's sign flipped.
        expect(a.station).toBeCloseTo(b.station, 6);
        expect(a.n).toBeCloseTo(b.n, 6);
        expect(a.b).toBeCloseTo(-b.b, 6);
        expect(Math.hypot(a.n, a.b)).toBeCloseTo(Math.hypot(b.n, b.b), 6);
        const na = vec(counter.geometry.normals, k * sides + j);
        const nb = vec(standard.geometry.normals, mirrored);
        expect(na[0]).toBeCloseTo(nb[0], 6);
        expect(na[1]).toBeCloseTo(nb[1], 6);
        expect(na[2]).toBeCloseTo(-nb[2], 6);
      }
      if (k > 0) {
        const before = placeOf(g, vec(counter.geometry.positions, (k - 1) * sides));
        const here = placeOf(g, vec(counter.geometry.positions, k * sides));
        if (before.n * here.b - before.b * here.n < 0) turnedBack++;
      }
    }
    // It goes round the other way at every section.
    expect(turnedBack).toBe(sectionCount - 1);
  });
});

describe("the surface the coil lies on", () => {
  /** The nymph's lead as the step runner builds it, with the surface the runner gave it. */
  const inPattern = () => {
    const pattern = accepted({ model: "nymph_2xl_2xh", size: "14" }, [
      { id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0 } },
      { id: "weight", op: "wire_wrap", params: wireCases[0]!.step.params },
    ]);
    const g = buildArmature(nymph, "14");
    const outcome = stackSteps(pattern, g, materials).steps[1];
    if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error("the nymph's lead should be built");
    // Inside the bead the coil lies on what the bead was put on: here the bare shank.
    return { g, under: bareRadiusProfile(g), params: { ...wireCases[0]!.step.params, to: outcome.wrap.span.from } as WireWrapParams, result: outcome.wrap };
  };
  const cases: readonly { name: string; build: () => ReturnType<typeof wind> }[] = [
    ...COILS.map((coil) => ({ name: coil.name, build: () => windCoil(coil) })),
    { name: "the nymph's lead as the step runner builds it, on the shank inside the bead and behind it", build: inPattern },
  ];

  it.each(cases)("$name: every section's middle is half a diameter above the highest point of the surface within half a diameter of it, and never past from or to", ({ name, build }) => {
    const { result, g, params, under } = build();
    const d = COILS.find((coil) => coil.name === name)?.diameter ?? D;
    const length = g.tyingZone.length_mm;
    const reading = readingOf(params, under, length, d);
    for (let k = 0; k < result.geometry.sectionCount; k++) {
      const { station, n, b } = placeOf(g, middleOf(result.geometry, k));
      const along = reading.alongAt(goneAt(result, k));
      expect(Math.abs(station * length - along)).toBeLessThan(EPS);
      expect(Math.abs(Math.hypot(n, b) - (reading.restAt(along) + d / 2))).toBeLessThan(EPS);
    }
  });

  it.each(cases)("$name: it never sinks: no vertex of the tube is closer to the axis than the surface is at its station", ({ build }) => {
    const { result, g, under } = build();
    const { positions, vertexCount } = result.geometry;
    let closest = Infinity;
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      closest = Math.min(closest, Math.hypot(n, b) - profileRadiusAt(under, Math.max(0, Math.min(1, station))));
    }
    expect(closest).toBeGreaterThan(-EPS);
    // And it touches: the innermost vertex of some section lies on the surface.
    expect(closest).toBeLessThan(EPS);
  });

  it.each(cases)("$name: the straight edge between two sections' innermost vertices dips under the surface by no more than the sag of a chord of a 32nd of a turn", ({ name, build }) => {
    const { result, g, params, under } = build();
    const d = COILS.find((coil) => coil.name === name)?.diameter ?? D;
    const length = g.tyingZone.length_mm;
    const reading = readingOf(params, under, length, d);
    const { positions, sectionCount, sides } = result.geometry;
    const innermost = sides / 2;
    const sag = 1 - Math.cos(Math.PI / WIRE_SECTIONS_PER_TURN);
    let deepest = 0;
    for (let k = 0; k + 1 < sectionCount; k++) {
      const a = vec(positions, k * sides + innermost);
      const b = vec(positions, (k + 1) * sides + innermost);
      // What the wire rests on at each of the two sections: the lower of the two is the most the edge may dip under.
      const rest = Math.min(reading.restAt(reading.alongAt(goneAt(result, k))), reading.restAt(reading.alongAt(goneAt(result, k + 1))));
      // The innermost vertex of a section lies on what the section rests on.
      expect(Math.abs(Math.hypot(a[1], a[2]) - reading.restAt(reading.alongAt(goneAt(result, k))))).toBeLessThan(EPS);
      for (let step = 1; step < 8; step++) {
        const t = step / 8;
        const at = placeOf(g, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
        const dip = profileRadiusAt(under, Math.max(0, Math.min(1, at.station))) - Math.hypot(at.n, at.b);
        expect(dip).toBeLessThanOrEqual(rest * sag + EPS);
        deepest = Math.max(deepest, dip / rest);
      }
    }
    // The bound is the edge's own: half way along one, it dips by all of it.
    expect(deepest).toBeGreaterThan(sag - 1e-5);
    expect(deepest).toBeLessThan(sag + 1e-5);
  });

  it("on the bare hook the edges dip 0.0012 mm, a 200th of the shank's radius", () => {
    expect(BARE * (1 - Math.cos(Math.PI / WIRE_SECTIONS_PER_TURN))).toBeCloseTo(0.00116, 5);
  });

  it("climbs onto a body half a diameter before its middle reaches it, and stays on it half a diameter after", () => {
    const { result, g } = wind({ from: 0.1, to: 0.8 }, nymph, "14", stepped);
    // The body's first full sample is 77 (station 0.302) and its last 114 (0.447): the surface slopes over one sample either side.
    const up = (77 / last) * zone_mm;
    const down = (114 / last) * zone_mm;
    let onBody = 0;
    for (let k = 0; k < result.geometry.sectionCount; k++) {
      const { station, n, b } = placeOf(g, middleOf(result.geometry, k));
      const along = station * zone_mm;
      const radius = Math.hypot(n, b);
      if (along > up - D / 2 + EPS && along < down + D / 2 - EPS) {
        expect(radius).toBeCloseTo(0.55 + D / 2, 5);
        onBody++;
      } else if (along < up - D / 2 - zone_mm / last || along > down + D / 2 + zone_mm / last) expect(radius).toBeCloseTo(BARE + D / 2, 5);
      else expect(radius).toBeGreaterThan(BARE + D / 2 - EPS);
    }
    expect(onBody).toBeGreaterThan(4 * WIRE_SECTIONS_PER_TURN);
  });

  it("up a cliff, a body 1.36 mm high that open turns climb in one section: the tube is closed, faces out and sinks into nothing, though a normal can lean from a triangle of the climb", () => {
    // Four turns over 8.8 mm move 0.069 mm along the axis in each section, further than the surface takes to rise from the shank to the body.
    const cliff = roundProfile((s) => (s >= 0.4 && s <= 0.6 ? 1.6 : BARE));
    const { result, g, under } = wind({ from: 0.1, to: 0.9, turns: 4 }, nymph, "14", cliff);
    const { positions, normals, indices, sectionCount, segmentCount, sides, vertexCount } = result.geometry;
    // The wire's middle rises by most of the body's height between two neighbouring sections.
    let rise = 0;
    for (let k = 1; k < sectionCount; k++) {
      const a = placeOf(g, middleOf(result.geometry, k - 1));
      const b = placeOf(g, middleOf(result.geometry, k));
      rise = Math.max(rise, Math.abs(Math.hypot(b.n, b.b) - Math.hypot(a.n, a.b)));
    }
    expect(rise).toBeGreaterThan(1.1);
    // Every triangle of the side faces away from the line between its two sections' middles: the winding faces out.
    let leaning = 0;
    for (let k = 0; k < segmentCount; k++) {
      const a = middleOf(result.geometry, k);
      const b = middleOf(result.geometry, k + 1);
      const axis: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      for (let t = 6 * sides * k; t < 6 * sides * (k + 1); t += 3) {
        const corners = [indices[t]!, indices[t + 1]!, indices[t + 2]!].map((i) => vec(positions, i));
        const face = cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!));
        const centre: Vec3 = [(corners[0]![0] + corners[1]![0] + corners[2]![0]) / 3, (corners[0]![1] + corners[1]![1] + corners[2]![1]) / 3, (corners[0]![2] + corners[1]![2] + corners[2]![2]) / 3];
        expect(norm(face) / 2).toBeGreaterThan(1e-6);
        expect(dot(face, sub(centre, axis))).toBeGreaterThan(0);
        for (const i of [indices[t]!, indices[t + 1]!, indices[t + 2]!]) if (dot(face, vec(normals, i)) <= 0) leaning++;
      }
    }
    // On the climb some normals do lean past a right angle from a triangle: the header says so, and here it is seen.
    expect(leaning).toBeGreaterThan(0);
    expect(leaning).toBeLessThan(40);
    expect(signedVolume(result.geometry)).toBeGreaterThan(0);
    // It still never sinks, and the surface after it still holds every vertex.
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      const at = Math.max(0, Math.min(1, station));
      expect(Math.hypot(n, b)).toBeGreaterThan(profileRadiusAt(under, at) - EPS);
      expect(Math.hypot(n, b)).toBeLessThan(profileRadiusAt(result.over, at) + EPS);
    }
  });

  it("open turns up to 16 diameters apart follow a step to within the sag of a chord, and turns further apart can cut through one, a known limit", () => {
    // Copper wire, 0.15 mm, over a body with a step up at 0.3 and down at 0.6, started at ten stations so that the steps fall
    // at different places between two sections.
    const body = roundProfile((s) => (s >= 0.3 && s <= 0.6 ? 0.62 : BARE));
    /** The deepest any straight edge between two sections' innermost vertices goes under the surface. */
    const deepest = (diametersApart: number): number => {
      let depth = 0;
      for (let start = 0; start < 10; start++) {
        const from = start / 400;
        const turns = ((1 - from) * zone_mm - 0.15) / (diametersApart * 0.15);
        const { result, g } = wind({ material: "copper_wire_small", from, to: 1, turns }, nymph, "14", body);
        const { positions, sectionCount, sides } = result.geometry;
        for (let k = 0; k + 1 < sectionCount; k++) {
          const a = vec(positions, k * sides + sides / 2);
          const b = vec(positions, (k + 1) * sides + sides / 2);
          for (let step = 0; step <= 16; step++) {
            const t = step / 16;
            const at = placeOf(g, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
            depth = Math.max(depth, profileRadiusAt(body, Math.max(0, Math.min(1, at.station))) - Math.hypot(at.n, at.b));
          }
        }
      }
      return depth;
    };
    const sag = 0.62 * (1 - Math.cos(Math.PI / WIRE_SECTIONS_PER_TURN));
    expect(16 / WIRE_SECTIONS_PER_TURN).toBe(1 / 2);
    for (const apart of [1.5, 8, 16]) expect(deepest(apart), `${apart} diameters apart`).toBeLessThan(sag + EPS);
    // Twice as far apart, the wire cuts 0.08 mm into the 0.38 mm step, nearly half its own thickness.
    expect(deepest(32)).toBeGreaterThan(0.05);
  });

  it("rests only on what lies between from and to: a rise that ends short of the coil's end does not lift it, and one that reaches under it does", () => {
    // Something 2 mm high up to sample 50, and the coil from half way between samples 51 and 52: the surface at from is bare.
    const clear = roundProfile((s) => (s <= 50 / last ? 2 : BARE));
    const from = 51.5 / last;
    const lowOnly = wind({ from, to: 0.7 }, nymph, "14", clear);
    for (let k = 0; k < lowOnly.result.geometry.sectionCount; k++) {
      const { n, b } = placeOf(lowOnly.g, middleOf(lowOnly.result.geometry, k));
      expect(Math.hypot(n, b)).toBeCloseTo(BARE + D / 2, 6);
    }
    // The same rise one sample further back slopes down across from, and the coil's first sections rest on that slope.
    const reaching = roundProfile((s) => (s <= 51 / last ? 2 : BARE));
    const lifted = wind({ from, to: 0.7 }, nymph, "14", reaching);
    const first = placeOf(lifted.g, middleOf(lifted.result.geometry, 0));
    expect(Math.hypot(first.n, first.b)).toBeCloseTo((2 + BARE) / 2 + D / 2, 6);
    const later = placeOf(lifted.g, middleOf(lifted.result.geometry, 3 * WIRE_SECTIONS_PER_TURN));
    expect(Math.hypot(later.n, later.b)).toBeCloseTo(BARE + D / 2, 6);
  });
});

describe("the surface after the coil", () => {
  const surface = (profile: RadiusProfile) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

  it.each(LEVEL)("$name: raised by one diameter, and round, from the sample at or before its front end to the one at or after its rear end, and unchanged elsewhere", (coil) => {
    const { result, g, params, under } = windCoil(coil);
    const d = coil.diameter ?? D;
    const before = surface(under);
    const { over } = result;
    const lo = Math.floor(Math.min(params.from, params.to) * last);
    const hi = Math.ceil(Math.max(params.from, params.to) * last);
    expect(over.radii_mm).toHaveLength(PROFILE_SAMPLES);
    expect(over.cornerRadii_mm).toHaveLength(PROFILE_SAMPLES);
    for (let i = 0; i <= last; i++) {
      if (i >= lo && i <= hi) {
        expect(over.radii_mm[i]).toBeCloseTo(g.bareRadius_mm + d, 12);
        expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
      } else {
        expect(over.radii_mm[i]).toBe(before.radii[i]);
        expect(over.cornerRadii_mm[i]).toBe(before.corners[i]);
      }
    }
    // `under` is not written to, and `over` is a new profile.
    expect(surface(under)).toEqual(before);
    expect(over).not.toBe(under);
    expect(over.radii_mm).not.toBe(under.radii_mm);
    expect(over.cornerRadii_mm).not.toBe(under.cornerRadii_mm);
  });

  it.each(COILS)("$name: holds every vertex of the tube, where it is", (coil) => {
    const { result, g } = windCoil(coil);
    const { positions, vertexCount } = result.geometry;
    let farthest = -Infinity;
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      farthest = Math.max(farthest, Math.hypot(n, b) - profileRadiusAt(result.over, Math.max(0, Math.min(1, station))));
    }
    expect(farthest).toBeLessThan(EPS);
    // And no higher than it need be: the crest of some turn lies on it.
    expect(farthest).toBeGreaterThan(-EPS);
  });

  it.each(UNEVEN)("$name: each sample it reaches is one diameter above the highest point of the surface within a diameter and a sample of it, never past from or to, and never lower than it was", (coil) => {
    const { result, params, under } = windCoil(coil);
    const before = surface(under);
    const lowest = Math.min(params.from, params.to);
    const highest = Math.max(params.from, params.to);
    const look = D / zone_mm + 1 / last;
    let raised = 0;
    for (let i = 0; i <= last; i++) {
      const station = i / last;
      if (i < Math.floor(lowest * last) || i > Math.ceil(highest * last)) {
        expect(result.over.radii_mm[i]).toBe(before.radii[i]);
        expect(result.over.cornerRadii_mm[i]).toBe(before.corners[i]);
        continue;
      }
      const crest = highestIn(under, Math.max(lowest, station - look), Math.min(highest, station + look)) + D;
      expect(result.over.radii_mm[i]).toBeCloseTo(Math.max(before.radii[i]!, crest), 12);
      expect(result.over.cornerRadii_mm[i]).toBe(result.over.radii_mm[i]);
      expect(result.over.radii_mm[i]!).toBeGreaterThanOrEqual(before.radii[i]!);
      if (result.over.radii_mm[i]! > before.radii[i]!) raised++;
    }
    expect(surface(under)).toEqual(before);
    // Every sample it reaches is raised: the coil lies on top of whatever is there.
    expect(raised).toBe(Math.ceil(highest * last) - Math.floor(lowest * last) + 1);
  });

  it("looks a whole diameter either way, not half: half a diameter would leave the wire sticking out where it climbs", () => {
    // The body is 0.31 mm high, more than half the wire's 0.38 mm. A section whose middle is half a diameter short of the
    // body already rests on it, and its vertices reach half a diameter further forward still.
    const { result, g } = wind({ from: 0.1, to: 0.8 }, nymph, "14", stepped);
    const look = D / 2 / zone_mm + 1 / last;
    const half = Float64Array.from(stepped.radii_mm);
    for (let i = Math.floor(0.1 * last); i <= Math.ceil(0.8 * last); i++) half[i] = highestIn(stepped, Math.max(0.1, i / last - look), Math.min(0.8, i / last + look)) + D;
    let out = 0;
    const { positions, vertexCount } = result.geometry;
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      out = Math.max(out, Math.hypot(n, b) - profileRadiusAt({ radii_mm: half }, station));
    }
    expect(out).toBeGreaterThan(0.2);
  });

  it("a sample just outside the span that was higher than the coil keeps what it held", () => {
    const under = roundProfile((s) => (s <= 50 / last ? 2 : BARE));
    const { result } = wind({ from: 50.5 / last, to: 0.7 }, nymph, "14", under);
    // Sample 50 is the one at or before the coil's front end. The surface at the coil's front end is half way down the
    // slope from the rise, 1.12 mm from the axis, so the coil there reaches 1.5 mm: lower than the rise itself.
    expect(profileRadiusAt(under, 50.5 / last)).toBeCloseTo(1.12, 12);
    expect(result.over.radii_mm[50]).toBe(2);
    expect(result.over.cornerRadii_mm[50]).toBe(2);
    expect(result.over.radii_mm[49]).toBe(2);
    // Behind it the surface is the coil's: on the slope, and then on the shank.
    expect(result.over.radii_mm[51]).toBeCloseTo(1.12 + D, 12);
    expect(result.over.radii_mm[70]).toBeCloseTo(BARE + D, 12);
  });

  it("has as many samples as the surface it was given", () => {
    const g = buildArmature(nymph, "14");
    for (const count of [2, 64, 100, 1000]) {
      const { over } = wireWrap({ material: LIBRARY_LEAD, from: 0.2, to: 0.6 }, g, bareRadiusProfile(g, count), 0, materials);
      expect(over.radii_mm).toHaveLength(count);
      expect(over.cornerRadii_mm).toHaveLength(count);
      expect(Math.max(...over.radii_mm)).toBeCloseTo(BARE + D, 12);
    }
  });

  it("is worked out in time in proportion to the profile's samples, not to their square", () => {
    // Every section and every sample of the surface after the step looks a diameter or so either way. On a profile of
    // 65,536 samples, looking afresh for each would take seconds. Sliding one stretch along takes milliseconds.
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g, 65_536);
    const build = (): WireWrapResult => wireWrap({ material: LIBRARY_LEAD, from: 0.08, to: 0.9 }, g, under, 0, materials);
    const { over } = build();
    const times: number[] = [];
    for (let k = 0; k < 5; k++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[2]!).toBeLessThan(400);
    for (const i of [Math.ceil(0.08 * 65_535), 32_768, Math.floor(0.9 * 65_535)]) expect(over.radii_mm[i]).toBeCloseTo(BARE + D, 12);
  });
});

/* ------------------------------------------------------------------ */
/* Refusals                                                            */
/* ------------------------------------------------------------------ */

const NYMPH_14 = { model: "nymph_2xl_2xh", size: "14" } as const;
const wireStep = (params: Partial<WireWrapParams> = {}, id = "weight"): WireWrapStep => ({ id, op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.2, to: 0.6, ...params } });

/** The outcome of one wire step in a pattern the schema's own checks accept, built on its armature. */
function outcomeOf(armature: { readonly model: string; readonly size: string }, step: WireWrapStep, library: MaterialLibrary = materials): StepOutcome {
  const pattern = accepted(armature, [step], library);
  return stackSteps(pattern, buildArmature(armatures[armature.model]!, armature.size), library).steps[0]!;
}
const reasonOf = (outcome: StepOutcome | undefined): string => {
  if (outcome?.status !== "refused") throw new Error(`expected a refused step, got ${outcome?.status ?? "nothing"}`);
  return outcome.reason;
};
const builtWire = (outcome: StepOutcome | undefined): WireWrapResult => {
  if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error(`expected a built wire, got ${outcome?.status ?? "nothing"}`);
  return outcome.wrap;
};
/** The messages of the errors the schema's own checks find in a pattern with these steps. */
const errorsOf = (steps: readonly Step[], library: MaterialLibrary = materials): string[] =>
  checked(NYMPH_14, steps, library).issues.flatMap((issue) => (issue.level === "error" ? [issue.message] : []));

describe("coilReach: where the wire of a coil really is", () => {
  const coils = [
    { name: "to the rear", params: { from: 0.2, to: 0.6 } },
    { name: "to the front", params: { from: 0.6, to: 0.2 } },
    { name: "the other way round", params: { from: 0.2, to: 0.6, direction: "counter" as const } },
    { name: "in turns of its own number, over a step", params: { from: 0.2, to: 0.6, turns: 6 }, under: roundProfile((station) => (station > 0.4 ? 0.5 : BARE)) },
  ];
  const turnOf = (angle: number): number => (((angle / (2 * Math.PI)) % 1) + 1) % 1;

  it.each(coils)("$name: at the middle of the wire, a wire's radius further out than that middle, all along the coil", ({ params, under }) => {
    const { result } = wind(params, nymph, "14", under);
    const reach = coilReach(result, 0);
    for (let k = 0; k < result.geometry.sectionCount; k++) {
      const [x, y, z] = middleOf(result.geometry, k);
      expect(reach(x, turnOf(Math.atan2(z, y)))).toBeCloseTo(Math.hypot(y, z) + D / 2, 5);
    }
  });

  it.each(coils)("$name: round as the wire is to either side of there, and nothing where there is no wire", ({ params, under }) => {
    const { result } = wind(params, nymph, "14", under);
    const reach = coilReach(result, 0);
    const [x, y, z] = middleOf(result.geometry, 40);
    const round = turnOf(Math.atan2(z, y));
    expect(reach(x + 0.6 * (D / 2), round)).toBeCloseTo(Math.hypot(y, z) + 0.8 * (D / 2), 5);
    // Past the first section on the side the coil goes away from, there is none, though the surface the coil leaves is as high there all round.
    const [ends, next] = [middleOf(result.geometry, 0), middleOf(result.geometry, 0.75 * WIRE_SECTIONS_PER_TURN)];
    const out = Math.sign(ends[0] - next[0]);
    expect(reach(ends[0] + out * 0.1, 0)).toBeGreaterThan(D);
    expect(reach(ends[0] + out * 0.1, turnOf(Math.atan2(next[2], next[1])))).toBe(0);
    expect(reach(ends[0] + out * (D / 2 + 1e-6), 0)).toBe(0);
  });

  it("reaches as far past each end as the wire is thick and what is wound over it is wide, and no further", () => {
    const { result } = wind({ from: 0.6, to: 0.2 });
    const last = result.geometry.sectionCount - 1;
    for (const within_mm of [0, 0.06]) for (const [k, out] of [[0, 1], [last, -1]] as const) {
      const [x, y, z] = middleOf(result.geometry, k);
      const reach = coilReach(result, within_mm);
      expect(reach(x + out * (within_mm + 0.99 * (D / 2)), turnOf(Math.atan2(z, y)))).toBeGreaterThan(D / 2);
      expect(reach(x + out * (within_mm + 1.01 * (D / 2)), turnOf(Math.atan2(z, y)))).toBe(0);
    }
  });

  it("takes the furthest within a reach along the zone, as what is wound over it is that wide", () => {
    const { result } = wind({ from: 0.6, to: 0.2 });
    const [narrow, wide] = [coilReach(result, 0), coilReach(result, 0.06)];
    for (const along_mm of [3, 3.1, 3.17, 3.33, 4.05]) for (const round of [0, 0.3, 0.5, 0.85]) {
      const near = Array.from({ length: 121 }, (_, n) => narrow(along_mm - 0.06 + n * 0.001, round));
      expect(wide(along_mm, round)).toBeCloseTo(Math.max(...near), 4);
    }
  });
});

describe("V1: the material is missing or is not a wire", () => {
  it("builds the library's lead wire, in a pattern the schema's checks accept", () => {
    expect(builtWire(outcomeOf(NYMPH_14, wireStep())).material).toBe(LIBRARY_LEAD);
    expect(builtWire(outcomeOf(NYMPH_14, wireStep({ material: "copper_wire_small" }))).material).toBe("copper_wire_small");
  });

  it("refuses a thread, which the schema's checks stop first, so it reaches the generator only when they are skipped", () => {
    const step = wireStep({ material: "thread_8_0_black" });
    expect(errorsOf([step])).toEqual(["wire_wrap cannot use a thread material; expected wire"]);
    expect(refusal(() => wind({ material: "thread_8_0_black" }))).toBe('wire_wrap winds wire, but "thread_8_0_black" is a material of kind "thread"');
    const g = buildArmature(nymph, "14");
    expect(reasonOf(stackSteps({ seed: 0, steps: [step] }, g, materials).steps[0])).toBe('wire_wrap winds wire, but "thread_8_0_black" is a material of kind "thread"');
    expect(refusal(() => wind({ material: LIBRARY_BEAD }))).toBe('wire_wrap winds wire, but "tungsten_bead_copper_3_0" is a material of kind "bead"');
    // Tinsel is wound like wire, and a rib may be made of it, but it is not a round wire.
    expect(refusal(() => wind({ material: "tinsel_oval_gold_small" }))).toBe('wire_wrap winds wire, but "tinsel_oval_gold_small" is a material of kind "tinsel"');
  });

  it("refuses a material the library does not have, and a name every object has", () => {
    expect(refusal(() => wind({ material: "no_such_wire" }))).toBe('the step\'s material "no_such_wire" is not in the materials library');
    expect(refusal(() => wind({ material: "toString" }))).toBe('the step\'s material "toString" is not in the materials library');
    expect(refusal(() => wind({ material: "constructor" }))).toMatch(/is not in the materials library/);
  });
});

describe("V2: the wire's diameter is not a positive finite number", () => {
  const sized = (diameter_mm: unknown): MaterialLibrary => ({ ...materials, odd: { ...(materials[LIBRARY_LEAD] as object), diameter_mm } }) as unknown as MaterialLibrary;

  it("builds 0.38 mm, and a made-up wire of another size", () => {
    expect(builtWire(outcomeOf(NYMPH_14, wireStep())).totalTurns).toBeCloseTo((0.4 * zone_mm) / D - 1, 12);
    const thick = withWires({ thick: 0.6 });
    expect(builtWire(outcomeOf(NYMPH_14, wireStep({ material: "thick" }), thick)).totalTurns).toBeCloseTo((0.4 * zone_mm) / 0.6 - 1, 12);
  });

  it.each([0, -1, Number.NaN, Infinity, "0.38", null, undefined])("refuses a made-up wire with a diameter of %s, as a direct call the schema would stop", (value) => {
    expect(refusal(() => wind({ material: "odd" }, nymph, "14", undefined, sized(value)))).toMatch(/^"odd"'s diameter_mm must be a number more than 0, got /);
  });

  it("the schema stops such a wire before any pattern uses it", () => {
    expect(() => withWires({ flat: 0 })).toThrow();
    expect(() => withWires({ negative: -0.2 })).toThrow();
  });
});

describe("V3: from or to is not a station, or the coil would make less than one turn", () => {
  it("builds the nymph's step, in a pattern the schema's checks accept", () => {
    expect(builtWire(outcomeOf(NYMPH_14, wireCases[0]!.step)).totalTurns).toBeCloseTo(11.71, 2);
  });

  it("refuses a span 0.5 mm long for the 0.38 mm wire, which the schema's checks accept: it is room for a third of a turn", () => {
    const step = wireStep({ from: 0.3, to: 0.3 + 0.5 / zone_mm });
    expect(reasonOf(outcomeOf(NYMPH_14, step))).toBe("the coil would make 0.315789 turns; a wire_wrap makes at least one, so use a longer span, a thinner wire or more turns");
    // 0.8 mm is room for 1.1 turns.
    expect(builtWire(outcomeOf(NYMPH_14, wireStep({ from: 0.3, to: 0.3 + 0.8 / zone_mm }))).totalTurns).toBeCloseTo(1.105, 3);
  });

  it("refuses a span no longer than the wire is thick, and one of no length", () => {
    expect(refusal(() => wind({ from: 0.3, to: 0.33 }))).toBe("from 0.3 to 0.33 is 0.345 mm, which leaves no room for a wire 0.38 mm across to travel");
    expect(refusal(() => wind({ from: 0.33, to: 0.3 }))).toBe("from 0.33 to 0.3 is 0.345 mm, which leaves no room for a wire 0.38 mm across to travel");
    expect(refusal(() => wind({ from: 0.4, to: 0.4 }))).toBe("from and to are the same station (0.4), so there is nothing to wind");
    // A station the step runner worked out is shown to six figures.
    expect(refusal(() => wind({ from: 55 / 255, to: 55 / 255 }))).toBe("from and to are the same station (0.215686), so there is nothing to wind");
    expect(errorsOf([wireStep({ from: 0.4, to: 0.4 })])).toEqual(["from and to are the same station, so the span has no length"]);
  });

  it("refuses given turns of less than one, and builds one", () => {
    expect(wind({ turns: 1 }).result.totalTurns).toBe(1);
    for (const turns of [0.5, 0.95, 0.999]) {
      expect(refusal(() => wind({ turns }))).toBe(`the coil would make ${turns} turns; a wire_wrap makes at least one, so use a longer span, a thinner wire or more turns`);
    }
  });

  it.each([-0.1, 1.5, Number.NaN, "0.2", undefined])("refuses a station of %s, which reaches it only unparsed", (station) => {
    expect(refusal(() => wind({ from: station } as unknown as WireWrapParams))).toMatch(/^from is a station from 0 to 1, got /);
    expect(refusal(() => wind({ to: station } as unknown as WireWrapParams))).toMatch(/^to is a station from 0 to 1, got /);
  });

  it("takes from and to in either order, from one end of the zone to the other", () => {
    expect(wind({ from: 0, to: 1 }).result.span).toEqual({ from: 0, to: 1 });
    expect(wind({ from: 1, to: 0 }).result.span).toEqual({ from: 0, to: 1 });
  });
});

describe("V4: turns are given and would lie on each other", () => {
  const over4mm = (turns: number) => wireStep({ from: 0.2, to: 0.2 + 4 / zone_mm, turns });

  it("builds 5 turns over 4 mm, in a pattern the schema's checks accept", () => {
    expect(builtWire(outcomeOf(NYMPH_14, over4mm(5))).totalTurns).toBe(5);
    // (4 - 0.38) / 0.38 = 9.53 touching turns fit: nine build, with a little air between them.
    expect(builtWire(outcomeOf(NYMPH_14, over4mm(9))).totalTurns).toBe(9);
  });

  it("refuses 20 turns over 4 mm, and so do the schema's checks, on the same expression", () => {
    expect(refusal(() => wind(over4mm(20).params))).toBe("turns 0.181 mm apart would lie on each other, the wire being 0.38 mm across; give fewer turns, or none for touching turns");
    expect(errorsOf([over4mm(20)])).toEqual([
      "20 turns of a wire 0.38 mm across would lie on each other in the 4.00 mm from station 0.2 to 0.5478260869565217: touching turns make 9.53 there, so give fewer turns, or none for touching turns",
    ]);
    expect(refusal(() => wind(over4mm(10).params))).toMatch(/^turns 0\.362 mm apart would lie on each other/);
    expect(errorsOf([over4mm(10)])).toHaveLength(1);
    // Skipping the schema's checks, the runner reports the generator's reason.
    const g = buildArmature(nymph, "14");
    expect(reasonOf(stackSteps({ seed: 0, steps: [over4mm(20)] }, g, materials).steps[0])).toMatch(/^turns 0\.181 mm apart would lie on each other/);
  });

  it("a span shorter than the wire is thick is room for no touching turns, and the schema says so, not a number under 0", () => {
    // From 0.3 to 0.32 is 0.23 mm.
    const step = wireStep({ from: 0.3, to: 0.32, turns: 2 });
    expect(errorsOf([step])).toEqual([
      "2 turns of a wire 0.38 mm across would lie on each other in the 0.23 mm from station 0.3 to 0.32: touching turns make 0.00 there, so give fewer turns, or none for touching turns",
    ]);
    expect(refusal(() => wind(step.params))).toMatch(/leaves no room for a wire 0\.38 mm across to travel$/);
  });

  it("the span is measured the same whichever way the wire travels, in the generator and in the schema alike", () => {
    // Ten turns fit between 0.08 and 0.54, and twenty do not.
    for (const [from, to] of [[0.08, 0.54], [0.54, 0.08]] as const) {
      expect(errorsOf([wireStep({ from, to, turns: 10 })])).toEqual([]);
      expect(wind({ from, to, turns: 10 }).result.totalTurns).toBe(10);
      expect(errorsOf([wireStep({ from, to, turns: 20 })])).toHaveLength(1);
      expect(refusal(() => wind({ from, to, turns: 20 }))).toMatch(/would lie on each other/);
    }
  });

  it("touching turns given as a count are built, and so are they accepted by the schema: a pitch a rounding step under the diameter is not overlap", () => {
    // From 0.1 to 0.3 the touching turns are (2.3 - 0.38) / 0.38. Given as a count, the pitch they make comes out a
    // rounding step under the diameter for some spans, and must still be built.
    let under = 0;
    for (let hundredths = 20; hundredths <= 90; hundredths++) {
      const to = hundredths / 100;
      const travel = (to - 0.1) * zone_mm - D;
      const touching = travel / D;
      if (travel / touching < D) under++;
      expect(wind({ from: 0.1, to, turns: touching }).result.totalTurns).toBe(touching);
      expect(errorsOf([wireStep({ from: 0.1, to, turns: touching })])).toEqual([]);
    }
    expect(under).toBeGreaterThan(0);
    // The rounding allowed is far finer than a millionth of the diameter, in the generator and in the schema alike.
    const travel = 0.4 * zone_mm - D;
    const tooMany = travel / (D * (1 - 1e-6));
    expect(refusal(() => wind({ turns: tooMany }))).toMatch(/mm apart would lie on each other/);
    expect(errorsOf([wireStep({ turns: tooMany })])).toHaveLength(1);
  });

  it.each([0, -1, Number.NaN, "5"])("refuses turns of %s, which reach it only unparsed", (turns) => {
    expect(refusal(() => wind({ turns } as unknown as WireWrapParams))).toMatch(/^turns must be a number more than 0, got /);
  });

  it("refuses a direction the schema does not have, and builds the two it has", () => {
    expect(refusal(() => wind({ direction: "sideways" } as unknown as WireWrapParams))).toBe('direction is "standard" or "counter", got "sideways"');
    for (const direction of ["standard", "counter", undefined] as const) expect(wind({ direction }).result.totalTurns).toBeGreaterThan(1);
  });
});

describe("V5: more turns or segments than one step may have", () => {
  const TUBE = { model: "tube_plastic_3mm", size: "25mm" } as const;
  // Made-up wires for a long tube: one a hundredth of a millimetre across, and thicker ones.
  const thin = withWires({ hair: 0.01, fine: 0.05, tenth: 0.1 });

  it("builds the nymph's step: 11.7 turns and 375 segments", () => {
    const { geometry, totalTurns } = builtWire(outcomeOf(NYMPH_14, wireCases[0]!.step));
    expect(totalTurns).toBeLessThan(MAX_WRAP_TURNS);
    expect(geometry.segmentCount).toBe(375);
    expect(geometry.segmentCount).toBeLessThan(MAX_WRAP_SEGMENTS / WIRE_SIDES);
  });

  it("refuses a made-up hair-thin wire over the whole 25 mm tube, which the schema's checks accept: 2499 turns", () => {
    expect(reasonOf(outcomeOf(TUBE, wireStep({ material: "hair", from: 0, to: 1 }), thin))).toBe(`this step makes 2499 turns, more than the ${MAX_WRAP_TURNS} one step may make`);
  });

  it("refuses a wire that makes fewer turns than that and still too many segments: 499 turns are 15,968", () => {
    expect(reasonOf(outcomeOf(TUBE, wireStep({ material: "fine", from: 0, to: 1 }), thin))).toBe(
      "this step would have 15968 segments along the wire, more than the 4166 one step may have; use fewer turns, a thicker wire or a shorter span",
    );
  });

  it("the most segments are a thread's most over the wire's sides, rounded down: 130 turns build, with no more triangles on the tube's side than a thread may have, and 130.4 do not", () => {
    expect(Math.floor(MAX_WRAP_SEGMENTS / WIRE_SIDES)).toBe(4166);
    // 0.1 mm wire: 130 turns take 13.1 mm of the tube.
    const { geometry, totalTurns } = builtWire(outcomeOf(TUBE, wireStep({ material: "tenth", from: 0, to: 0.524 }), thin));
    expect(totalTurns).toBeCloseTo(130, 9);
    expect(geometry.segmentCount).toBeLessThanOrEqual(4166);
    expect(2 * WIRE_SIDES * geometry.segmentCount).toBeLessThanOrEqual(2 * MAX_WRAP_SEGMENTS);
    expect(reasonOf(outcomeOf(TUBE, wireStep({ material: "tenth", from: 0, to: 0.5256 }), thin))).toMatch(/^this step would have 417\d segments along the wire, more than the 4166 one step may have/);
    // Exactly at the limit: 4166 segments build, and one more does not.
    expect(wind({ material: "tenth", from: 0, to: 1, turns: 4166 / WIRE_SECTIONS_PER_TURN }, plasticTube, "25mm", undefined, thin).result.geometry.segmentCount).toBe(4166);
    expect(refusal(() => wind({ material: "tenth", from: 0, to: 1, turns: 4166.5 / WIRE_SECTIONS_PER_TURN }, plasticTube, "25mm", undefined, thin))).toMatch(/^this step would have 4167 segments/);
  });
});

describe("V6: the surface is not round somewhere over the span", () => {
  it("builds on the round plastic tube, in a pattern the schema's checks accept", () => {
    const coil = builtWire(outcomeOf({ model: "tube_plastic_3mm", size: "15mm" }, wireStep()));
    expect(coil.totalTurns).toBeCloseTo((0.4 * 15) / D - 1, 12);
    expect(Math.max(...coil.over.radii_mm)).toBeCloseTo(1.5 + D, 12);
  });

  it("refuses the same step on the hex tube, which the schema's checks accept", () => {
    expect(reasonOf(outcomeOf({ model: "tube_tungsten_hex", size: "10mm" }, wireStep()))).toBe(
      "the surface under the coil is not round at station 0.2: it reaches 1.5 mm at its corners, which are rounded by 0 mm. " +
        "A wire_wrap is wound on a round surface only: a wire that runs straight across flats and bends at corners is not built yet",
    );
  });

  it("looks from the sample at or before the coil's front end to the one at or after its rear end, and no further", () => {
    // The size 14 hook with a hex body in front of sample 60 and behind sample 150.
    const hexEnds = (from: number, to: number): RadiusProfile => {
      const profile = roundProfile(() => 0.5);
      for (let i = 0; i <= last; i++) if (i < from || i > to) profile.cornerRadii_mm[i] = 0.1;
      return profile;
    };
    // The coil from sample 60 to sample 150 exactly: every sample it reaches is round.
    expect(wind({ from: 60 / last, to: 150 / last }, nymph, "14", hexEnds(60, 150)).result.totalTurns).toBeGreaterThan(9);
    // Its front end a little in front of sample 60: the surface there is read between samples 59 and 60, and 59 is not round.
    expect(refusal(() => wind({ from: 59.5 / last, to: 150 / last }, nymph, "14", hexEnds(60, 150)))).toMatch(/^the surface under the coil is not round at station 0\.231373: it reaches 0\.5 mm at its corners, which are rounded by 0\.1 mm/);
    expect(refusal(() => wind({ from: 60 / last, to: 150.5 / last }, nymph, "14", hexEnds(60, 150)))).toMatch(/^the surface under the coil is not round at station 0\.592157/);
    // Wound the other way, the same samples are looked at.
    expect(refusal(() => wind({ from: 150 / last, to: 59.5 / last }, nymph, "14", hexEnds(60, 150)))).toMatch(/^the surface under the coil is not round at station 0\.231373/);
  });

  it("takes a corner radius a rounding step short of the radius as round", () => {
    const nearly = roundProfile(() => 0.5);
    nearly.cornerRadii_mm.fill(0.5 - 1e-12);
    expect(wind({}, nymph, "14", nearly).result.totalTurns).toBeGreaterThan(1);
    const not = roundProfile(() => 0.5);
    not.cornerRadii_mm.fill(0.5 - 1e-6);
    expect(refusal(() => wind({}, nymph, "14", not))).toMatch(/^the surface under the coil is not round/);
  });
});

describe("V7: the surface is not a profile the armature could have", () => {
  const profile = (radii: number[], corners: number[] = radii): RadiusProfile => ({ radii_mm: Float64Array.from(radii), cornerRadii_mm: Float64Array.from(corners) });

  it("builds on a profile of two samples", () => {
    expect(wind({}, nymph, "14", profile([0.3, 0.3])).result.over.radii_mm).toHaveLength(2);
  });

  it("refuses one with a single sample, or with corner radii that do not match its radii", () => {
    expect(refusal(() => wind({}, nymph, "14", profile([0.3])))).toBe("a profile needs at least 2 samples, got 1");
    expect(refusal(() => wind({}, nymph, "14", profile([0.3, 0.3], [0.3])))).toBe("a profile needs as many corner radii as radii, got 1 and 2");
    expect(refusal(() => wind({}, nymph, "14", profile([0.3, 0.3, 0.3], [0.3, 0.4, 0.3])))).toBe("a profile's corner radius must be from 0 up to its radius; sample 1 has radius 0.3 and corner radius 0.4");
    expect(refusal(() => wind({}, nymph, "14", profile([0.3, 0.3], [0.3, -0.1])))).toMatch(/sample 1 has radius 0.3 and corner radius -0.1/);
    expect(refusal(() => wind({}, nymph, "14", profile([0.3, Number.NaN])))).toMatch(/sample 1 has radius NaN/);
    expect(refusal(() => wind({}, nymph, "14", profile([Infinity, 0.3], [0, 0.3])))).toMatch(/sample 0 has radius Infinity/);
  });

  it("refuses a surface that lies inside the bare armature, and builds on one that holds it", () => {
    // The size 16 hook's wire is thinner than the 14's: its surface fits on the 14, but the 14's does not fit on the 16.
    const bare14 = bareRadiusProfile(buildArmature(nymph, "14"));
    const bare16 = bareRadiusProfile(buildArmature(nymph, "16"));
    expect(wind({}, nymph, "16", bare14).result.totalTurns).toBeGreaterThan(1);
    expect(refusal(() => wind({}, nymph, "14", bare16))).toBe(
      "sample 0 of the profile lies inside the bare hook: it reaches 0.215 mm at its corners and 0.215 mm at its flats, and the hook reaches 0.24 mm and 0.24 mm",
    );
    // Both parts of a cross-section count: this first sample reaches the shank's radius at its corners, and its flats lie inside it.
    expect(refusal(() => wind({}, nymph, "14", profile([0.24, 0.24, 0.24], [0.1, 0.24, 0.24])))).toMatch(
      /^sample 0 of the profile lies inside the bare hook: it reaches 0\.24 mm at its corners and 0\.22\d* mm at its flats, and the hook reaches 0\.24 mm and 0\.24 mm$/,
    );
    // A hex tube's own corners do not hold a round surface inside them, and the wire is not wound on its flats either.
    expect(refusal(() => wind({}, hexTube, "10mm", roundProfile(() => 1.45)))).toMatch(/lies inside the bare tube: it reaches 1.45 mm at its corners/);
    expect(wind({}, hexTube, "10mm", roundProfile(() => 1.6)).result.totalTurns).toBeGreaterThan(1);
  });
});

describe("the seed", () => {
  it("is not used: a coil is the same whatever the seed", () => {
    const g = buildArmature(nymph, "14");
    const params = wireCases[0]!.step.params;
    const one = wireWrap(params, g, bareRadiusProfile(g), 0, materials);
    for (const seed of [1, 4127, 2 ** 31, -7]) expect(wireWrap(params, g, bareRadiusProfile(g), seed, materials)).toEqual(one);
  });
});
