/**
 * The fiber_wrap and herl_wrap generators: the shell's surface and how it is
 * cut, the shapes the profile types give, the surface it leaves, how it is
 * drawn part of the way, and what it refuses.
 *
 * What the shapes should be is worked out here on its own, from the readings
 * in the header of shell.ts, not with the package's helpers, so the two have
 * to agree. winding.test.ts has the fibers that lie on a fiber_wrap's shell.
 * stack.test.ts has the shells in a pattern: the nymph's abdomen
 * over its lead, its thorax behind the bead, and a thread laid on a shell.
 */
import type { Armature, MaterialLibrary, Profile, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  fiberWrap,
  frameAtStation,
  herlWrap,
  MAX_SHELL_RINGS,
  MAX_WRAP_TURNS,
  PROFILE_SAMPLES,
  profileRadiusAt,
  SHELL_SIDES,
  stackSteps,
  type ArmatureGeometry,
  type FiberWrapParams,
  type HerlWrapParams,
  type RadiusProfile,
  type ShellGeometry,
  type ShellResult,
  type StepOutcome,
  type Vec3,
} from "../src/index";
import {
  accepted,
  checked,
  cross,
  dot,
  hexTube,
  library as armatures,
  LIBRARY_FIBERS,
  LIBRARY_HERL,
  LIBRARY_LEAD,
  materials,
  norm,
  nymph,
  plasticTube,
  shellCases,
  sub,
  vec,
  type FiberWrapStep,
  type HerlWrapStep,
} from "./fixtures";

/** The size 14 hook's tying length and bare radius. */
const zone_mm = 11.5;
const BARE = 0.24;
const last = PROFILE_SAMPLES - 1;
/** Float32 positions a few millimetres from the origin are good to about a millionth of a millimetre. */
const EPS = 1e-6;

type AnyParams = Partial<FiberWrapParams>;

const TAPER: Profile = { type: "linear", r0_mm: 0.45, r1_mm: 0.8 };

const wrap = (params: AnyParams, armature: Armature = nymph, size = "14", under?: RadiusProfile, library: MaterialLibrary = materials) => {
  const g = buildArmature(armature, size);
  const surface = under ?? bareRadiusProfile(g);
  const full: FiberWrapParams = { material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: TAPER, ...params };
  return { g, under: surface, params: full, result: fiberWrap(full, g, surface, 0, library) };
};
const wrapHerl = (params: Partial<HerlWrapParams>, under?: RadiusProfile, library: MaterialLibrary = materials): ShellResult => {
  const g = buildArmature(nymph, "14");
  return herlWrap({ material: LIBRARY_HERL, from: 0.4, to: 0.2, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 }, ...params }, g, under ?? bareRadiusProfile(g), 0, library);
};

const refusal = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("expected a refusal, but the shell was built");
};

/** A round profile with this many samples, its radius given at each station. */
const roundProfile = (radius: (station: number) => number, samples = PROFILE_SAMPLES): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: samples }, (_, i) => radius(i / (samples - 1)));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};
/** A bare size 14 shank read at every hundredth of the zone, so a share of a shell over the whole zone is a sample. */
const HUNDREDTHS = roundProfile(() => BARE, 101);

/** Where a point is: its station on the tying zone, and its coordinates across the zone, along N and B. */
function placeOf(g: ArmatureGeometry, p: Vec3): { station: number; n: number; b: number } {
  const start = frameAtStation(g, 0);
  const d = sub(p, start.position);
  return { station: dot(d, start.tangent) / g.tyingZone.length_mm, n: dot(d, start.normal), b: dot(d, start.binormal) };
}

/** Volume enclosed by the triangles from index `from` to `to`. Positive only when they are counter-clockwise from outside. */
function signedVolume({ positions, indices }: Pick<ShellGeometry, "positions" | "indices">): number {
  let six = 0;
  for (let t = 0; t < indices.length; t += 3) six += dot(vec(positions, indices[t]!), cross(vec(positions, indices[t + 1]!), vec(positions, indices[t + 2]!)));
  return six / 6;
}

/** The largest of `count` numbers, each worked out from its place: checked once, not once for each, because a shell has thousands. */
function worst(count: number, of: (i: number) => number): number {
  let largest = -Infinity;
  for (let i = 0; i < count; i++) {
    const value = of(i);
    // NaN is worse than any number, and Math.max would not say which it was.
    if (Number.isNaN(value)) return Infinity;
    largest = Math.max(largest, value);
  }
  return largest;
}

/** How many times each edge of these triangles is used, its two ends welded by position. */
function edgeUses(positions: Float32Array, indices: ArrayLike<number>): { uses: Map<string, number>; welded: number } {
  const points = new Map<string, number>();
  const weld = (i: number): number => {
    const key = `${positions[3 * i]},${positions[3 * i + 1]},${positions[3 * i + 2]}`;
    if (!points.has(key)) points.set(key, points.size);
    return points.get(key)!;
  };
  const uses = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [weld(indices[t]!), weld(indices[t + 1]!), weld(indices[t + 2]!)];
    for (let e = 0; e < 3; e++) {
      const [a, b] = [corners[e]!, corners[(e + 1) % 3]!];
      if (a === b) throw new Error(`triangle ${t / 3} has two corners in one place`);
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return { uses, welded: points.size };
}

/** How many indices one disc has, and where they all start: the disc at the start comes first. */
const DISC = 3 * (SHELL_SIDES - 2);

/** The bare size 14 hook with a round body on part of it: 0.55 mm from the axis from station 0.5 to 0.7, a rise of 0.31 mm either end. */
const stepped = roundProfile((s) => (s >= 0.5 && s <= 0.7 ? 0.55 : BARE));

/** The bare size 14 hook with a round body from station 0.4 back, 0.8 mm from the axis at its front edge, as an abdomen leaves it for a thorax. */
const edged = roundProfile((s) => (s >= 0.4 ? 0.8 - 0.5 * (s - 0.4) : BARE));

/**
 * What S2 to S4 make of a step at a station of its span, worked out from the
 * step and the surface under it alone. No spline: those have tests of their
 * own.
 */
function radiusOf(params: FiberWrapParams | HerlWrapParams, station: number, under: RadiusProfile): number {
  const t = (station - params.from) / (params.to - params.from);
  const p = params.profile;
  /** What a bulb and a cigar stand on: the line from the surface under the one end to the surface under the other. */
  const base_mm = (1 - t) * profileRadiusAt(under, params.from) + t * profileRadiusAt(under, params.to);
  const asked =
    p.type === "constant"
      ? p.r_mm
      : p.type === "linear"
        ? (1 - t) * p.r0_mm + t * p.r1_mm
        : p.type === "bulb"
          ? // Half an ellipse, from x = -1 to 1 along it.
            base_mm + (p.rMax_mm - base_mm) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))
          : p.type === "cigar"
            ? base_mm + (p.rMax_mm - base_mm) * (1 - (2 * t - 1) ** 2)
            : Number.NaN;
  return Math.max(profileRadiusAt(under, station), asked);
}

interface Body {
  readonly name: string;
  readonly params: AnyParams;
  readonly armature?: Armature;
  readonly size?: string;
  readonly under?: RadiusProfile;
}

const BODIES: readonly Body[] = [
  { name: "a taper on the bare hook, wound toward the eye", params: {} },
  { name: "the same taper wound toward the bend", params: { from: 0.4, to: 1 } },
  { name: "a constant body between two samples", params: { from: 0.3019, to: 0.7003, profile: { type: "constant", r_mm: 0.6 } } },
  { name: "a bulb", params: { from: 0.4, to: 55 / 255, profile: { type: "bulb", rMax_mm: 1.1 } } },
  { name: "a cigar over a step up and down", params: { from: 0.15, to: 0.95, profile: { type: "cigar", rMax_mm: 0.9 } }, under: stepped },
  { name: "a taper that sinks into the step and out of it", params: { from: 0.9, to: 0.3, profile: { type: "linear", r0_mm: 0.4, r1_mm: 0.6 } }, under: stepped },
  { name: "a spline with a waist", params: { from: 0.05, to: 0.85, profile: { type: "spline", points: [[0, 0.5], [0.3, 0.9], [0.6, 0.55], [0.9, 0.8]] } } },
  { name: "a bulb over the whole 25 mm round tube", params: { from: 0, to: 1, profile: { type: "bulb", rMax_mm: 3 } }, armature: plasticTube, size: "25mm" },
  { name: "a bulb from the edge of a higher body", params: { from: 0.4, to: 0.2, profile: { type: "bulb", rMax_mm: 1.1 } }, under: edged },
];
const wrapBody = ({ params, armature, size, under }: Body) => wrap(params, armature, size, under);

describe("the sizes these tests are written with", () => {
  it("are the library's and the generator's", () => {
    expect(buildArmature(nymph, "14").tyingZone.length_mm).toBe(zone_mm);
    expect(buildArmature(nymph, "14").bareRadius_mm).toBe(BARE);
    expect([SHELL_SIDES, MAX_SHELL_RINGS, PROFILE_SAMPLES]).toEqual([48, 4096, 256]);
    expect(shellCases.map(({ name }) => name)).toEqual(["pheasant-tail-nymph-bh abdomen", "pheasant-tail-nymph-bh thorax"]);
    expect(shellCases.map(({ step }) => step.op)).toEqual(["fiber_wrap", "herl_wrap"]);
    expect(materials[LIBRARY_FIBERS]!.kind).toBe("fiber_bundle");
    expect(materials[LIBRARY_HERL]!.kind).toBe("herl");
  });
});

describe("the shell's surface", () => {
  it.each(BODIES)("$name: buffers have the promised types and sizes, every value is finite and every normal is unit", (body) => {
    const { geometry, material, totalTurns } = wrapBody(body).result;
    const { positions, normals, u, indices, vertexCount, ringCount, sides, rings } = geometry;
    expect(positions).toBeInstanceOf(Float32Array);
    expect(normals).toBeInstanceOf(Float32Array);
    expect(u).toBeInstanceOf(Float32Array);
    expect(indices).toBeInstanceOf(Uint32Array);
    expect(rings.stations).toBeInstanceOf(Float64Array);
    expect(rings.radii_mm).toBeInstanceOf(Float64Array);
    expect(sides).toBe(SHELL_SIDES);
    // Every ring, and each end's ring again for its disc.
    expect(vertexCount).toBe((ringCount + 2) * sides);
    expect(positions).toHaveLength(3 * vertexCount);
    expect(normals).toHaveLength(3 * vertexCount);
    expect(u).toHaveLength(vertexCount);
    expect(rings.stations).toHaveLength(ringCount);
    expect(rings.radii_mm).toHaveLength(ringCount);
    // Two triangles for each side of each piece, and a fan of 46 in each disc.
    expect(indices).toHaveLength(3 * (2 * sides * (ringCount - 1) + 2 * (sides - 2)));
    expect(indices.every((index) => index < vertexCount)).toBe(true);
    expect(positions.every(Number.isFinite)).toBe(true);
    expect(worst(vertexCount, (i) => Math.abs(norm(vec(normals, i)) - 1))).toBeLessThan(1e-6);
    expect(material).toBe(LIBRARY_FIBERS);
    expect(totalTurns).toBe(6);
  });

  it.each(BODIES)("$name: is closed: after welding the rims of the discs, every edge belongs to exactly two triangles", (body) => {
    const { positions, indices, vertexCount, sides } = wrapBody(body).result.geometry;
    const { uses, welded } = edgeUses(positions, indices);
    for (const count of uses.values()) expect(count).toBe(2);
    // The creases are the only vertices welded: the rim of each disc.
    expect(vertexCount - welded).toBe(2 * sides);
  });

  it.each(BODIES)("$name: every triangle has area and faces out, and the shell encloses a volume the right way out", (body) => {
    const { geometry } = wrapBody(body).result;
    const { positions, normals, indices } = geometry;
    let smallest = Infinity;
    let least = Infinity;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      const face = cross(sub(vec(positions, b), vec(positions, a)), sub(vec(positions, c), vec(positions, a)));
      smallest = Math.min(smallest, norm(face) / 2);
      // Counter-clockwise from outside: the face's normal agrees with each of its vertices' normals.
      for (const v of [a, b, c]) least = Math.min(least, dot(face, vec(normals, v)) / norm(face));
    }
    expect(smallest).toBeGreaterThan(1e-6);
    expect(least).toBeGreaterThan(0);
    expect(signedVolume(geometry)).toBeGreaterThan(0);
  });

  it.each(BODIES)("$name: ring k has 48 vertices at its station and radius, the first on top, going round from +Y toward +Z", (body) => {
    const { g, result } = wrapBody(body);
    const { positions, ringCount, sides, rings } = result.geometry;
    const off = (v: number): number => {
      const [k, j] = [Math.floor(v / sides), v % sides];
      const { station, n, b } = placeOf(g, vec(positions, v));
      const angle = (2 * Math.PI * j) / sides;
      const along = (station - rings.stations[k]!) * g.tyingZone.length_mm;
      return Math.hypot(along, n - rings.radii_mm[k]! * Math.cos(angle), b - rings.radii_mm[k]! * Math.sin(angle));
    };
    expect(worst(ringCount * sides, off)).toBeLessThan(2 * EPS);
  });

  it.each(BODIES)("$name: there is a ring at each end and one at every sample strictly between them, in the order the shell grows", (body) => {
    const { params, result } = wrapBody(body);
    const { stations } = result.geometry.rings;
    const [lowest, highest] = [Math.min(params.from, params.to), Math.max(params.from, params.to)];
    const inside = Array.from({ length: PROFILE_SAMPLES }, (_, i) => i / last).filter((station) => station > lowest && station < highest);
    if (params.to < params.from) inside.reverse();
    expect(Array.from(stations)).toEqual([params.from, ...inside, params.to]);
    expect(result.span).toEqual({ from: lowest, to: highest });
  });

  it.each(BODIES)("$name: the normals follow the outline: at a ring half way between those of its two pieces, at an end the one piece's, and on a disc straight along the axis", (body) => {
    const { g, params, result } = wrapBody(body);
    const { normals, ringCount, sides, rings } = result.geometry;
    const along = params.to > params.from ? 1 : -1;
    const start = frameAtStation(g, 0);
    /** The piece from ring k to the next one: its normal as an angle from straight out, positive toward the rear. */
    const leanOf = (k: number): number => {
      const run = Math.abs(rings.stations[k + 1]! - rings.stations[k]!) * g.tyingZone.length_mm;
      return Math.atan2(-along * (rings.radii_mm[k + 1]! - rings.radii_mm[k]!), run);
    };
    // The sum of two unit vectors points half way between them.
    const leans = Array.from({ length: ringCount }, (_, k) => (leanOf(Math.max(0, k - 1)) + leanOf(Math.min(ringCount - 2, k))) / 2);
    const off = (v: number): number => {
      const lean = leans[Math.floor(v / sides)]!;
      const angle = (2 * Math.PI * (v % sides)) / sides;
      const normal = vec(normals, v);
      return Math.hypot(
        dot(normal, start.tangent) - Math.sin(lean),
        dot(normal, start.normal) - Math.cos(lean) * Math.cos(angle),
        dot(normal, start.binormal) - Math.cos(lean) * Math.sin(angle),
      );
    };
    expect(worst(ringCount * sides, off)).toBeLessThan(1e-6);
    // The disc at the start faces back along the way the shell grows, and the one at the end along it.
    for (let j = 0; j < sides; j++) {
      expect(dot(vec(normals, ringCount * sides + j), start.tangent)).toBeCloseTo(-along, 6);
      expect(dot(vec(normals, (ringCount + 1) * sides + j), start.tangent)).toBeCloseTo(along, 6);
    }
  });

  it.each(BODIES)("$name: u is the share of the span behind a ring, the same round it, 0 at from and 1 at to, and it rises at every ring", (body) => {
    const { params, result } = wrapBody(body);
    const { u, ringCount, sides, rings } = result.geometry;
    for (let k = 0; k < ringCount; k++) {
      for (let j = 1; j < sides; j++) expect(u[k * sides + j]).toBe(u[k * sides]);
      expect(u[k * sides]!).toBeCloseTo((rings.stations[k]! - params.from) / (params.to - params.from), 6);
      if (k > 0) expect(u[k * sides]!).toBeGreaterThan(u[(k - 1) * sides]!);
    }
    expect(u[0]).toBe(0);
    expect(u[(ringCount - 1) * sides]).toBe(1);
    for (let j = 0; j < sides; j++) {
      expect(u[ringCount * sides + j]).toBe(0);
      expect(u[(ringCount + 1) * sides + j]).toBe(1);
    }
  });

  it("wound the other way with its profile turned round, a shell is the same solid: the same rings the other way about, facing the same way out, with u counted from the other end", () => {
    const pairs: readonly [AnyParams, AnyParams, RadiusProfile | undefined][] = [
      [{ from: 1, to: 0.4 }, { from: 0.4, to: 1, profile: { type: "linear", r0_mm: 0.8, r1_mm: 0.45 } }, undefined],
      [{ from: 0.2, to: 0.9, profile: { type: "bulb", rMax_mm: 1 } }, { from: 0.9, to: 0.2, profile: { type: "bulb", rMax_mm: 1 } }, stepped],
      [{ from: 0.123, to: 0.877, profile: { type: "cigar", rMax_mm: 0.7 } }, { from: 0.877, to: 0.123, profile: { type: "cigar", rMax_mm: 0.7 } }, stepped],
      [
        { from: 0.1, to: 0.6, profile: { type: "spline", points: [[0, 0.4], [0.25, 0.9], [0.5, 0.5], [1, 0.6]] } },
        { from: 0.6, to: 0.1, profile: { type: "spline", points: [[0, 0.6], [0.5, 0.5], [0.75, 0.9], [1, 0.4]] } },
        undefined,
      ],
    ];
    for (const [there, back, under] of pairs) {
      const a = wrap(there, nymph, "14", under).result;
      const b = wrap(back, nymph, "14", under).result;
      const { ringCount, sides } = a.geometry;
      expect(b.geometry.ringCount).toBe(ringCount);
      expect(b.span).toEqual(a.span);
      expect(Array.from(b.geometry.rings.stations)).toEqual(Array.from(a.geometry.rings.stations).reverse());
      let [moved, turned, counted] = [0, 0, 0];
      // Ring k of the one is ring n - 1 - k of the other, and the disc at the start of the one the disc at the end of the other.
      for (let k = 0; k < ringCount + 2; k++) {
        const other = k < ringCount ? ringCount - 1 - k : 2 * ringCount + 1 - k;
        for (let j = 0; j < sides; j++) {
          const [v, w] = [k * sides + j, other * sides + j];
          for (let i = 0; i < 3; i++) {
            moved = Math.max(moved, Math.abs(b.geometry.positions[3 * w + i]! - a.geometry.positions[3 * v + i]!));
            turned = Math.max(turned, Math.abs(b.geometry.normals[3 * w + i]! - a.geometry.normals[3 * v + i]!));
          }
          counted = Math.max(counted, Math.abs(b.geometry.u[w]! - (1 - a.geometry.u[v]!)));
        }
      }
      expect(moved).toBeLessThan(EPS);
      expect(turned).toBeLessThan(1e-5);
      expect(counted).toBeLessThan(1e-6);
      expect(signedVolume(b.geometry)).toBeCloseTo(signedVolume(a.geometry), 5);
      expect(signedVolume(b.geometry)).toBeGreaterThan(0);
      for (let i = 0; i <= last; i++) expect(b.over.radii_mm[i]!).toBeCloseTo(a.over.radii_mm[i]!, 12);
    }
  });
});

describe("the volume it encloses", () => {
  /** A regular figure of 48 corners against the circle through them: how much smaller its area is. */
  const FIGURE = (SHELL_SIDES / (2 * Math.PI)) * Math.sin((2 * Math.PI) / SHELL_SIDES);

  it("a linear profile's is a cone frustum's", () => {
    const length = 0.6 * zone_mm;
    const frustum = ((Math.PI * length) / 3) * (0.45 ** 2 + 0.45 * 0.8 + 0.8 ** 2);
    expect(FIGURE).toBeCloseTo(0.9971, 4);
    // Each flat side of the frustum is a plane, so nothing but the 48 corners tells it from the round one.
    expect(signedVolume(wrap({}).result.geometry)).toBeCloseTo(frustum * FIGURE, 5);
    expect(signedVolume(wrap({ from: 0.4, to: 1 }).result.geometry)).toBeCloseTo(frustum * FIGURE, 5);
  });

  it("a constant profile's is a cylinder's, on the hook and on the tube", () => {
    expect(signedVolume(wrap({ from: 0.2, to: 0.7, profile: { type: "constant", r_mm: 0.6 } }).result.geometry)).toBeCloseTo(Math.PI * 0.36 * 0.5 * zone_mm * FIGURE, 5);
    expect(signedVolume(wrap({ from: 0.1, to: 0.9, profile: { type: "constant", r_mm: 2 } }, plasticTube, "25mm").result.geometry)).toBeCloseTo(Math.PI * 4 * 0.8 * 25 * FIGURE, 3);
  });

  it("a bulb's is half an ellipse's turned round the shank, and a cigar's a parabola's", () => {
    // With r = a + (R - a) * s(t), the mean of r * r over the span is a * a + 2 * a * (R - a) * mean(s) + (R - a)^2 * mean(s * s).
    // For half an ellipse those means are pi / 4 and 2 / 3, and for a parabola 2 / 3 and 8 / 15.
    const [a, R] = [BARE, 1.1];
    const volume = (meanS: number, meanSS: number): number => Math.PI * zone_mm * (a * a + 2 * a * (R - a) * meanS + (R - a) ** 2 * meanSS);
    const bulb = signedVolume(wrap({ from: 0, to: 1, profile: { type: "bulb", rMax_mm: R } }).result.geometry) / FIGURE;
    const cigar = signedVolume(wrap({ from: 0, to: 1, profile: { type: "cigar", rMax_mm: R } }).result.geometry) / FIGURE;
    // Straight pieces between 256 rings lie a little inside a curve that bulges out: under a thousandth part.
    for (const [made, exact] of [[bulb, volume(Math.PI / 4, 2 / 3)], [cigar, volume(2 / 3, 8 / 15)]] as const) {
      expect(made).toBeLessThan(exact);
      expect(made).toBeGreaterThan(0.999 * exact);
    }
    // The bulb is the plumper of the two.
    expect(bulb).toBeGreaterThan(1.15 * cigar);
  });
});

describe("S1 and S2: the span, and the profile over it", () => {
  it("the ends are exactly the step's own, on a sample or between two", () => {
    for (const [from, to] of [[1, 0.4], [0.4, 1], [0, 1], [1, 0], [0.31234, 0.78901], [55 / 255, 0.4]] as const) {
      const { result } = wrap({ from, to });
      const { stations, radii_mm } = result.geometry.rings;
      expect([stations[0], stations[stations.length - 1]]).toEqual([from, to]);
      // `linear` has r0_mm at `from` and r1_mm at `to`, whichever way the shell grows.
      expect([radii_mm[0], radii_mm[radii_mm.length - 1]]).toEqual([0.45, 0.8]);
      expect(result.span).toEqual({ from: Math.min(from, to), to: Math.max(from, to) });
    }
  });

  it("a shorter span has the same shape, squeezed: a share of the way along it, the radius is what it was", () => {
    const at = (from: number, to: number, share: number, profile: Profile): number => profileRadiusAt(wrap({ from, to, profile }, nymph, "14", HUNDREDTHS).result.over, from + (to - from) * share);
    for (const profile of [TAPER, { type: "bulb", rMax_mm: 1.1 }, { type: "cigar", rMax_mm: 1.1 }] as const) {
      for (const share of [0.25, 0.5, 0.75]) {
        const whole = at(0, 1, share, profile);
        expect(at(0.8, 0.4, share, profile)).toBeCloseTo(whole, 12);
        expect(at(0.2, 0.6, share, profile)).toBeCloseTo(whole, 12);
      }
    }
  });

  it("a sample closer to an end than a thousandth of the way to the next one has no ring, and one a little further has", () => {
    const stationsOf = (from: number, to: number) => Array.from(wrap({ from, to }).result.geometry.rings.stations);
    expect(stationsOf(99.9995 / last, 110 / last).slice(0, 3)).toEqual([99.9995 / last, 101 / last, 102 / last]);
    expect(stationsOf(99.998 / last, 110 / last).slice(0, 3)).toEqual([99.998 / last, 100 / last, 101 / last]);
    expect(stationsOf(110 / last, 99.9995 / last).slice(-3)).toEqual([102 / last, 101 / last, 99.9995 / last]);
    expect(stationsOf(90 / last, 100.0005 / last).slice(-2)).toEqual([99 / last, 100.0005 / last]);
    expect(stationsOf(90 / last, 100.002 / last).slice(-2)).toEqual([100 / last, 100.002 / last]);
    // Two ends between the same two samples: a ring at each, and none between.
    expect(stationsOf(100.2 / last, 100.7 / last)).toEqual([100.2 / last, 100.7 / last]);
  });

  it("every sample's own station is that sample, so an end seated on one has no second ring beside it", () => {
    for (let i = 0; i < last; i++) {
      const to = i + 1 < last ? 1 : 0;
      const { stations } = wrap({ from: i / last, to }).result.geometry.rings;
      expect(stations[1]).toBe((i + (to === 1 ? 1 : -1)) / last);
    }
  });
});

describe("S3: the named shapes", () => {
  /** The radius of a shell over the whole zone of a bare hook, a share of the way from `from`, read at the ring there. */
  const ringAt = (profile: Profile, hundredths: number, direction: 1 | -1 = 1): number => {
    const { rings } = wrap({ from: direction === 1 ? 0 : 1, to: direction === 1 ? 1 : 0, profile }, nymph, "14", HUNDREDTHS).result.geometry;
    expect(rings.stations).toHaveLength(101);
    return rings.radii_mm[hundredths]!;
  };

  it("constant is the same all along", () => {
    for (const k of [0, 25, 37, 50, 100]) expect(ringAt({ type: "constant", r_mm: 0.6 }, k)).toBe(0.6);
  });

  it("linear goes straight from r0_mm at from to r1_mm at to", () => {
    for (const direction of [1, -1] as const) {
      expect([0, 25, 50, 100].map((k) => ringAt(TAPER, k, direction))).toEqual([0.45, 0.5375, 0.625, 0.8]);
      expect(ringAt(TAPER, 37, direction)).toBeCloseTo(0.45 + 0.37 * 0.35, 12);
      expect(ringAt({ type: "linear", r0_mm: 0.8, r1_mm: 0.45 }, 25, direction)).toBeCloseTo(0.7125, 12);
      // Exactly r1_mm at `to`, where 1.1 + (0.3 - 1.1) comes out a rounding step off 0.3.
      expect(1.1 + (0.3 - 1.1)).not.toBe(0.3);
      expect(ringAt({ type: "linear", r0_mm: 1.1, r1_mm: 0.3 }, 100, direction)).toBe(0.3);
    }
  });

  it("bulb starts and ends on the surface under it, is at 0.87 of its height a quarter of the way along, and reaches rMax_mm in the middle", () => {
    const bulb: Profile = { type: "bulb", rMax_mm: 1.1 };
    expect(ringAt(bulb, 0)).toBe(BARE);
    expect(ringAt(bulb, 25)).toBeCloseTo(BARE + (1.1 - BARE) * Math.sqrt(0.75), 12);
    expect(ringAt(bulb, 50)).toBe(1.1);
    expect(ringAt(bulb, 75)).toBeCloseTo(BARE + (1.1 - BARE) * Math.sqrt(0.75), 12);
    expect(ringAt(bulb, 100)).toBe(BARE);
    // Round shoulders: a hundredth of the way along, it is already a fifth of the way up.
    expect(ringAt(bulb, 1)).toBeCloseTo(BARE + (1.1 - BARE) * 0.198997, 6);
  });

  it("cigar starts and ends on the surface under it, is at 0.75 of its height a quarter of the way along, and reaches rMax_mm in the middle", () => {
    const cigar: Profile = { type: "cigar", rMax_mm: 1.1 };
    expect(ringAt(cigar, 0)).toBe(BARE);
    expect(ringAt(cigar, 25)).toBeCloseTo(BARE + (1.1 - BARE) * 0.75, 12);
    expect(ringAt(cigar, 50)).toBe(1.1);
    expect(ringAt(cigar, 100)).toBe(BARE);
    expect(ringAt(cigar, 1)).toBeCloseTo(BARE + (1.1 - BARE) * 0.0396, 12);
    // Slimmer than a bulb everywhere but at its ends and its middle.
    for (let k = 1; k < 100; k++) if (k !== 50) expect(ringAt(cigar, k)).toBeLessThan(ringAt({ type: "bulb", rMax_mm: 1.1 }, k));
  });

  it.each(BODIES.filter(({ params }) => params.profile?.type !== "spline"))("$name: every ring is where the readings put it, on the samples and off them", (body) => {
    const { params, under, result } = wrapBody(body);
    const { stations, radii_mm } = result.geometry.rings;
    for (let k = 0; k < stations.length; k++) expect(radii_mm[k]!).toBeCloseTo(radiusOf(params, stations[k]!, under), 9);
  });

  it("bulb and cigar stand on the line between the surface under their two ends, so from the edge of a higher body they rise at once and never drop to what is in front of it", () => {
    // The body's edge is at sample 102, and the shell goes on in front of it, over the bare hook.
    expect([102, 101].map((i) => edged.radii_mm[i])).toEqual([0.8, BARE]);
    for (const type of ["bulb", "cigar"] as const) {
      const { stations, radii_mm } = wrap({ from: 0.4, to: 0.2, profile: { type, rMax_mm: 1.1 } }, nymph, "14", edged).result.geometry.rings;
      expect([radii_mm[0], radii_mm[radii_mm.length - 1]]).toEqual([0.8, BARE]);
      const middle = Array.from(stations).findIndex((station) => station <= 0.3);
      expect(radii_mm[middle]!).toBeGreaterThan(1.09);
      // Up all the way to the middle, and down all the way after it.
      for (let k = 1; k < stations.length; k++) {
        if (stations[k]! >= 0.305) expect(radii_mm[k]!, `${type}, station ${stations[k]}`).toBeGreaterThan(radii_mm[k - 1]!);
        if (stations[k - 1]! <= 0.295) expect(radii_mm[k]!, `${type}, station ${stations[k]}`).toBeLessThan(radii_mm[k - 1]!);
      }
    }
  });

  describe("spline", () => {
    const spline = (...points: [number, number][]): Profile => ({ type: "spline", points });

    it("goes through its points, and is level before the first and after the last", () => {
      const waist = spline([0.2, 0.5], [0.4, 0.9], [0.6, 0.55], [0.9, 0.8]);
      expect([20, 40, 60, 90].map((k) => ringAt(waist, k))).toEqual([0.5, 0.9, 0.55, 0.8]);
      expect([0, 7, 19].map((k) => ringAt(waist, k))).toEqual([0.5, 0.5, 0.5]);
      expect([91, 100].map((k) => ringAt(waist, k))).toEqual([0.8, 0.8]);
      // Read from the other end when the shell grows the other way: t is 0 at `from`.
      expect(ringAt(waist, 40, -1)).toBe(0.9);
    });

    it("with two points, or with all its points on one line, is a straight line", () => {
      for (const profile of [spline([0, 0.45], [1, 0.8]), spline([0, 0.45], [0.3, 0.45 + 0.3 * 0.35], [1, 0.8])]) {
        for (let k = 0; k <= 100; k++) expect(ringAt(profile, k)).toBeCloseTo(0.45 + 0.0035 * k, 12);
      }
    });

    it("is level at a turning point: an up and down of one height is two mirrored curves, at 0.625 of it a quarter of the way", () => {
      // From 0.5 with the slope to its neighbour, to 1 with none: half way there the cubic is at 1/2 + 1/8.
      const hill = spline([0, 0.5], [0.5, 1], [1, 0.5]);
      expect(ringAt(hill, 25)).toBeCloseTo(0.5 + 0.5 * 0.625, 12);
      expect(ringAt(hill, 75)).toBeCloseTo(0.5 + 0.5 * 0.625, 12);
      for (let k = 0; k <= 50; k++) expect(ringAt(hill, k)).toBeCloseTo(ringAt(hill, 100 - k), 12);
    });

    it("keeps the slope at a point to three times the gentler of the two beside it", () => {
      // Slopes 0, 10 and 0.125. At t = 0.2 the mean of its two is 5.06, and three times the gentler 0.375.
      const steep = spline([0, 0.5], [0.1, 0.5], [0.2, 1.5], [1, 1.6]);
      // Half way from 0.2 to 1, a cubic is half way up, and off that by an eighth of the length times the difference of the end slopes.
      expect(ringAt(steep, 60)).toBeCloseTo(1.55 + (0.8 * (0.375 - 0.125)) / 8, 12);
      // Half way from 0.1, where the slope is none because a level piece ends there, to 0.2.
      expect(ringAt(steep, 15)).toBeCloseTo(1 + (0.1 * (0 - 0.375)) / 8, 12);
      // With slopes that differ less, it is their mean: 1 and 2 give 1.5.
      const gentle = spline([0, 0.5], [0.2, 0.7], [0.4, 1.1]);
      expect(ringAt(gentle, 10)).toBeCloseTo(0.6 + (0.2 * (1 - 1.5)) / 8, 12);
      expect(ringAt(gentle, 30)).toBeCloseTo(0.9 + (0.2 * (1.5 - 2)) / 8, 12);
    });

    it("never passes either radius between two points, and goes one way between them, whatever the points", () => {
      // Points from the golden ratio, so that steep, gentle, level and turning pieces all come up beside each other.
      let checkedPieces = 0;
      for (let round = 0; round < 60; round++) {
        const share = (n: number): number => (n * 0.6180339887498949 + round * 0.7548776662466927) % 1;
        const count = 3 + (round % 5);
        const hundredths = Array.from({ length: count }, (_, k) => Math.floor((100 * (k + share(k) * 0.9)) / count));
        const points = hundredths.map((h, k): [number, number] => [h / 100, 0.3 + (k % 3 === 2 ? 0.02 : 1) * share(3 * k + 1)]);
        const { radii_mm } = wrap({ from: 0, to: 1, profile: { type: "spline", points } }, nymph, "14", HUNDREDTHS).result.geometry.rings;
        for (let k = 1; k < count; k++) {
          const [t0, t1] = [hundredths[k - 1]!, hundredths[k]!];
          const [r0, r1] = [points[k - 1]![1], points[k]![1]];
          for (let t = t0 + 1; t <= t1; t++) {
            expect(radii_mm[t]!).toBeGreaterThanOrEqual(Math.min(r0, r1));
            expect(radii_mm[t]!).toBeLessThanOrEqual(Math.max(r0, r1));
            expect((radii_mm[t]! - radii_mm[t - 1]!) * Math.sign(r1 - r0)).toBeGreaterThanOrEqual(-1e-15);
          }
          checkedPieces++;
        }
      }
      expect(checkedPieces).toBeGreaterThan(200);
    });

    it("is the same curve read from either end", () => {
      const points: [number, number][] = [[0.05, 0.4], [0.2, 0.9], [0.35, 0.95], [0.7, 0.5], [1, 0.6]];
      const turned = points.map(([t, r]): [number, number] => [1 - t, r]).reverse();
      for (let k = 0; k <= 100; k++) expect(ringAt(spline(...turned), 100 - k)).toBeCloseTo(ringAt(spline(...points), k), 12);
    });
  });
});

describe("S4: the floor", () => {
  it("a radius below the surface under it is raised to that surface, so the shell has no thickness there and never sinks", () => {
    const { params, result } = wrapBody(BODIES[5]!);
    const { stations, radii_mm } = result.geometry.rings;
    let level = 0;
    let above = 0;
    for (let k = 0; k < stations.length; k++) {
      const floor = profileRadiusAt(stepped, stations[k]!);
      const asked = 0.4 + (0.2 * (stations[k]! - params.from)) / (params.to - params.from);
      expect(radii_mm[k]!).toBeGreaterThanOrEqual(floor);
      if (asked < floor) {
        expect(radii_mm[k]).toBe(floor);
        level++;
      } else {
        expect(radii_mm[k]!).toBeCloseTo(asked, 12);
        above++;
      }
    }
    // It lies level with the body from the middle of it to its rear end, and stands over the rest.
    expect(level).toBeGreaterThan(20);
    expect(above).toBeGreaterThan(100);
  });

  it("a bulb and a cigar lower than what is under them, somewhere, follow it there and nowhere sink", () => {
    for (const type of ["bulb", "cigar"] as const) {
      const { result } = wrap({ from: 0.1, to: 0.9, profile: { type, rMax_mm: 0.5 } }, nymph, "14", stepped);
      const { stations, radii_mm } = result.geometry.rings;
      for (let k = 0; k < stations.length; k++) expect(radii_mm[k]!).toBeGreaterThanOrEqual(profileRadiusAt(stepped, stations[k]!));
      expect(radii_mm[Array.from(stations).indexOf(150 / last)]).toBe(0.55);
      expect(radii_mm[Array.from(stations).indexOf(110 / last)]!).toBeGreaterThan(0.45);
    }
  });

  it("says that it lies level with what is under it where it has no thickness at two rings running, and not for an end that only starts or stops there", () => {
    // By name: only the taper that sinks into the step does. The cigar goes over the same step, higher than it all the way.
    expect(BODIES.filter((body) => wrapBody(body).result.level).map(({ name }) => name)).toEqual([BODIES[5]!.name]);
    // A taper that starts on the bare hook has no thickness at its first ring, and some at the next.
    expect(wrap({ profile: { type: "linear", r0_mm: BARE, r1_mm: 0.8 } }).result.level).toBe(false);
    // One that starts under it has none until it comes out, whichever way it goes.
    expect(wrap({ profile: { type: "linear", r0_mm: BARE - 0.05, r1_mm: 0.8 } }).result.level).toBe(true);
    expect(wrap({ from: 0.4, to: 1, profile: { type: "linear", r0_mm: 0.8, r1_mm: BARE - 0.05 } }).result.level).toBe(true);
    expect(wrapHerl({ profile: { type: "spline", points: [[0, 0.2], [0.5, 0.2], [1, 0.9]] } }).level).toBe(true);
    // Two rings are enough, at either end: this taper is under the shank for one and a half of the ways between two samples.
    const short = { r0_mm: 0.2, r1_mm: 0.2 + (0.04 * 10) / 1.5 };
    const ends = wrap({ from: 110 / last, to: 100 / last, profile: { type: "linear", ...short } }).result;
    expect(Array.from(ends.geometry.rings.radii_mm, (r) => r > BARE)).toEqual([false, false, ...new Array(9).fill(true)]);
    expect(ends.level).toBe(true);
    const turned = wrap({ from: 100 / last, to: 110 / last, profile: { type: "linear", r0_mm: short.r1_mm, r1_mm: short.r0_mm } }).result;
    expect(Array.from(turned.geometry.rings.radii_mm, (r) => r > BARE)).toEqual([...new Array(9).fill(true), false, false]);
    expect(turned.level).toBe(true);
  });

  it("where it has no thickness it keeps its rings and its area, so it stays closed", () => {
    const { positions, indices } = wrapBody(BODIES[5]!).result.geometry;
    for (const count of edgeUses(positions, indices).uses.values()) expect(count).toBe(2);
  });
});

describe("S5: the surface it leaves", () => {
  it.each(BODIES)("$name: holds every vertex of the shell, is nowhere inside the surface under it, and is round where the shell lies", (body) => {
    const { g, params, under, result } = wrapBody(body);
    const { over, geometry } = result;
    // It keeps the surface it was built on as it was given, for whoever shows it half on.
    expect(result.under).toBe(under);
    expect(over.radii_mm).toHaveLength(PROFILE_SAMPLES);
    const out = (v: number): number => {
      const { station, n, b } = placeOf(g, vec(geometry.positions, v));
      return Math.hypot(n, b) - profileRadiusAt(over, Math.min(1, Math.max(0, station)));
    };
    expect(worst(geometry.vertexCount, out)).toBeLessThan(3 * EPS);
    // At the rings' own stations, which are not rounded, it reaches them exactly.
    geometry.rings.stations.forEach((station, k) => expect(profileRadiusAt(over, station)).toBeGreaterThanOrEqual(geometry.rings.radii_mm[k]! - 1e-12));
    const front = Math.floor(Math.min(params.from, params.to) * last + 1e-9);
    const rear = Math.ceil(Math.max(params.from, params.to) * last - 1e-9);
    for (let i = 0; i <= last; i++) {
      expect(over.radii_mm[i]!).toBeGreaterThanOrEqual(under.radii_mm[i]!);
      if (i < front || i > rear) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([under.radii_mm[i], under.cornerRadii_mm[i]]);
      else expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
    }
  });

  it("the samples inside the span take the shell's radius there, and with the ends on samples no other is touched", () => {
    const { result } = wrap({ from: 100 / last, to: 150 / last, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.7 } });
    for (let i = 0; i <= last; i++) expect(result.over.radii_mm[i]!).toBeCloseTo(i < 100 || i > 150 ? BARE : 0.5 + (0.2 * (i - 100)) / 50, 12);
    // The seat behind the nymph's bead is sample 51. Multiplied back by 255 a station may fall a rounding step short of its
    // sample, and the sample in front, which is the bead's, must still be left alone.
    for (let i = 1; i < last; i++) {
      const { over } = wrap({ from: 1, to: i / last, profile: { type: "constant", r_mm: 0.6 } }).result;
      expect([over.radii_mm[i - 1], over.radii_mm[i]]).toEqual([BARE, 0.6]);
      const back = wrap({ from: 0, to: i / last, profile: { type: "constant", r_mm: 0.6 } }).result.over;
      expect([back.radii_mm[i], back.radii_mm[i + 1]]).toEqual([0.6, BARE]);
    }
  });

  it("a station that is a sample is read as that sample whatever the number of samples, though multiplying it back may fall a rounding step to either side", () => {
    // With 101 samples 0.29 * 100 comes out under 29 and 0.07 * 100 over 7. With the package's own 256 no station does.
    expect([Math.floor(0.29 * 100), Math.ceil(0.07 * 100)]).toEqual([28, 8]);
    expect(Array.from({ length: PROFILE_SAMPLES }, (_, i) => (i / last) * last === i).every(Boolean)).toBe(true);
    const profile: Profile = { type: "constant", r_mm: 0.6 };
    for (let i = 1; i < 100; i++) {
      const rear = wrap({ from: 1, to: i / 100, profile }, nymph, "14", HUNDREDTHS).result.over.radii_mm;
      expect([rear[i - 1], rear[i]]).toEqual([BARE, 0.6]);
      const front = wrap({ from: 0, to: i / 100, profile }, nymph, "14", HUNDREDTHS).result.over.radii_mm;
      expect([front[i], front[i + 1]]).toEqual([0.6, BARE]);
    }
  });

  it("an end between two samples raises both to the shell's radius there, so the shell's thicker end does not stand out of the surface", () => {
    const { result } = wrap({ from: 100.4 / last, to: 150.6 / last, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.7 } });
    const { radii_mm } = result.over;
    expect(radii_mm[99]).toBe(BARE);
    expect(radii_mm[100]).toBe(0.5);
    expect(radii_mm[101]).toBeCloseTo(0.5 + (0.2 * 0.6) / 50.2, 12);
    // At the rear the shell is 0.7 between samples 150 and 151, and only 0.6976 at sample 150.
    expect(radii_mm[149]).toBeCloseTo(0.7 - (0.2 * 1.6) / 50.2, 12);
    expect(radii_mm[150]).toBe(0.7);
    expect(radii_mm[151]).toBe(0.7);
    expect(radii_mm[152]).toBe(BARE);
    expect(profileRadiusAt(result.over, 150.6 / last)).toBeCloseTo(0.7, 12);
  });

  it("keeps a sample outside the span that is higher than the shell's end, and does not write to the surface it was given", () => {
    const under = roundProfile((s) => (s >= 0.8 ? 1.2 : BARE));
    const before = structuredClone(under);
    // Station 0.8 is sample 204, where the surface under it steps up to 1.2 mm. The shell ends half way up that step.
    const { over } = wrap({ from: 0.4, to: 203.5 / last, profile: { type: "constant", r_mm: 0.6 } }, nymph, "14", under).result;
    expect(under).toEqual(before);
    expect(over.radii_mm).not.toBe(under.radii_mm);
    expect(over.cornerRadii_mm).not.toBe(under.cornerRadii_mm);
    expect([over.radii_mm[204], over.radii_mm[205]]).toEqual([1.2, 1.2]);
    // Its end lies on the step there, at 0.72 mm, and the sample inside the span is raised to that.
    expect(over.radii_mm[203]!).toBeCloseTo((BARE + 1.2) / 2, 9);
    expect(over.radii_mm[150]).toBe(0.6);
  });

  it("keeps the flats and corners of a surface outside the span, and is as many samples as the surface it was given", () => {
    // A round body on the middle of the hex tube, with the bare tube either side.
    const g = buildArmature(hexTube, "10mm");
    const under = bareRadiusProfile(g);
    for (let i = 60; i <= 200; i++) under.radii_mm[i] = under.cornerRadii_mm[i] = 1.8;
    const { over } = wrap({ from: 180 / last, to: 80 / last, profile: { type: "constant", r_mm: 2.2 } }, hexTube, "10mm", under).result;
    for (const i of [0, 59, 201, last]) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([1.5, 0]);
    for (const i of [60, 79, 181, 200]) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([1.8, 1.8]);
    for (const i of [80, 130, 180]) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([2.2, 2.2]);
    expect(wrap({}, nymph, "14", HUNDREDTHS).result.over.radii_mm).toHaveLength(101);
  });
});

/** A shell without what is wound on it: the fibers are winding.test.ts's, and the herl is flue.test.ts's. */
const solidOf = ({ fibers: _fibers, band: _band, ...solid }: ShellResult): Omit<ShellResult, "fibers" | "band"> => solid;

describe("S7: what is tied in under it", () => {
  const params: AnyParams = { from: 0.7, to: 0.4, profile: { type: "bulb", rMax_mm: 0.9 } };
  /** The surface with a bind 0.2 mm high on the first third of the body, and a thread on the rest. */
  const tiedIn = (under: RadiusProfile): RadiusProfile => roundProfile((s) => profileRadiusAt(under, s) + (s >= 0.6 && s <= 0.7 ? 0.2 : s >= 0.4 && s < 0.6 ? 0.03 : 0));

  it("the shape is the one it has on the surface as found, raised to what is laid there, which is the shell's `under`", () => {
    for (const under of [roundProfile(() => BARE), stepped]) {
      const { g, params: full, result: plain } = wrap(params, nymph, "14", under);
      const floor = tiedIn(under);
      const built = fiberWrap(full, g, under, 0, materials, () => floor);
      expect(built.under).toBe(floor);
      const { stations, radii_mm } = built.geometry.rings;
      expect(stations).toEqual(plain.geometry.rings.stations);
      radii_mm.forEach((radius_mm, k) => expect(radius_mm).toBe(Math.max(profileRadiusAt(floor, stations[k]!), plain.geometry.rings.radii_mm[k]!)));
      // It lies on what is laid there at its end, and is as it was in the middle.
      expect(radii_mm.at(-1)! - plain.geometry.rings.radii_mm.at(-1)!).toBeCloseTo(0.03, 9);
      const middle = Math.floor(radii_mm.length / 2);
      expect(radii_mm[middle]).toBe(plain.geometry.rings.radii_mm[middle]);
      // So is what it leaves, and beside it that is the floor. The samples next to its ends are the ends' own (S5).
      built.over.radii_mm.forEach((radius_mm, i) => {
        if (Math.min(Math.abs(i / last - 0.4), Math.abs(i / last - 0.7)) > 1.5 / last) expect(radius_mm).toBe(Math.max(floor.radii_mm[i]!, plain.over.radii_mm[i]!));
      });
    }
  });

  it("whoever lays it is told the outline the body would have, and what it is wound with", () => {
    const { g, under, params: full, result: plain } = wrap(params, nymph, "14", stepped);
    let asked = 0;
    const same = fiberWrap(full, g, under, 0, materials, (outlineAt, band) => {
      asked++;
      const { stations, radii_mm } = plain.geometry.rings;
      stations.forEach((station, k) => expect(outlineAt(station)).toBe(radii_mm[k]));
      expect(band).toEqual(plain.band);
      return under;
    });
    expect(asked).toBe(1);
    // A floor that is the surface as found changes nothing.
    expect(same.geometry.positions).toEqual(plain.geometry.positions);
    expect(same.over).toEqual(plain.over);
    expect(same.fibers!.barbs.positions).toEqual(plain.fibers!.barbs.positions);
  });

  it("a body with no thickness on the surface as found is refused, whatever would be laid there, and one with some of it is built though all of it is under what is laid there", () => {
    const g = buildArmature(nymph, "14");
    const [under, floor] = [roundProfile(() => 0.5), roundProfile(() => 0.7)];
    const body = (r_mm: number): FiberWrapParams => ({ material: LIBRARY_FIBERS, from: 0.7, to: 0.4, turns: 6, profile: { type: "constant", r_mm } });
    let laid = 0;
    const lay = (): RadiusProfile => {
      laid++;
      return floor;
    };
    expect(refusal(() => fiberWrap(body(0.5), g, under, 0, materials, lay))).toContain("no thickness anywhere");
    expect(laid).toBe(0);
    const built = fiberWrap(body(0.6), g, under, 0, materials, lay);
    expect(built.geometry.rings.radii_mm.every((radius_mm) => radius_mm === 0.7)).toBe(true);
    expect(built.level).toBe(true);
  });
});

describe("the band", () => {
  it("is what is wound on the shell: as many fibers as lie there, their radius, and the part of them that shows", () => {
    for (const twistFibers of [true, false]) {
      for (const turns of [0.5, 6, 40, 500]) {
        const { band, fibers } = wrap({ turns, twistFibers }).result;
        const { barbs } = fibers!;
        expect(band).toEqual({ count: barbs.fiberCount, radius_mm: 0.04, along: [expect.closeTo(barbs.along[0]!, 6), expect.closeTo(barbs.along[barbs.starts[1]! - 1]!, 6)], shaded: true });
      }
    }
  });

  it("is a herl_wrap's herls, in the one colour of their quills", () => {
    for (const [params, count] of [[{}, 3], [{ strands: 5 }, 5], [{ strands: 100 }, 12], [{ strands: 12, turns: 100 }, 3]] as const) {
      const { band, fibers } = wrapHerl(params);
      expect(fibers!.barbs.fiberCount).toBe(count);
      expect(band).toEqual({ count, radius_mm: 0.12, along: [0, 1], shaded: false });
      expect(fibers!.barbs.shade.every((shade) => shade === 0)).toBe(true);
    }
  });

  it("is settled before anything is tied in under the body: a floor that makes it thicker leaves the number", () => {
    // A step so long that its fibers are thinned out: the thicker the body, the more points a turn has.
    const { g, under, params: full, result: plain } = wrap({ turns: 60, twistFibers: true });
    const built = fiberWrap(full, g, under, 0, materials, () => roundProfile(() => 1.5));
    expect([built.band, built.fibers!.barbs.fiberCount]).toEqual([plain.band, plain.band.count]);
    expect(built.fibers!.barbs.pointCount).toBeGreaterThan(plain.fibers!.barbs.pointCount);
  });
});

describe("S6: the turns", () => {
  it("are totalTurns, whole or not, and change nothing else about the shell", () => {
    const six = solidOf(wrap({}).result);
    for (const turns of [1, 0.5, 7.25, MAX_WRAP_TURNS]) {
      const other = solidOf(wrap({ turns }).result);
      expect(other.totalTurns).toBe(turns);
      expect({ ...other, totalTurns: 6 }).toEqual(six);
    }
  });
});

describe("what changes nothing about the shell", () => {
  it("twistFibers and the seed, which are the fibers' on it", () => {
    const solid = solidOf(wrap({}).result);
    expect(solidOf(wrap({ twistFibers: true }).result)).toEqual(solid);
    expect(solidOf(wrap({ twistFibers: false }).result)).toEqual(solid);
    const g = buildArmature(nymph, "14");
    const params = wrap({}).params;
    for (const seed of [1, 4127, 2 ** 31, 2 ** 32 - 1]) expect(solidOf(fiberWrap(params, g, bareRadiusProfile(g), seed, materials))).toEqual(solid);
  });

  it("count, which is how many fibers lie on it", () => {
    const solid = solidOf(wrap({}).result);
    for (const count of [1, 8, 64]) expect(solidOf(wrap({ count }).result)).toEqual(solid);
  });

  it("direction, which way round its fibers or its herls go", () => {
    for (const [name, made] of [["fibers", (params: object) => wrap(params).result], ["herls", (params: object) => wrapHerl(params)]] as const) {
      const { sense, ...solid } = solidOf(made({}));
      const [standard, counter] = (["standard", "counter"] as const).map((direction) => solidOf(made({ direction })));
      expect(standard, name).toEqual({ ...solid, sense });
      expect(counter, name).toEqual({ ...solid, sense: -1 });
      expect(sense, name).toBe(1);
    }
  });

  it("strands and the seed of a herl_wrap, which are the herl's on it", () => {
    const solid = solidOf(wrapHerl({}));
    for (const strands of [1, 3, 5, 40]) expect(solidOf(wrapHerl({ strands }))).toEqual(solid);
    const g = buildArmature(nymph, "14");
    const params: HerlWrapParams = { material: LIBRARY_HERL, from: 0.4, to: 0.2, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 } };
    for (const seed of [1, 4127, 2 ** 31, 2 ** 32 - 1]) expect(solidOf(herlWrap(params, g, bareRadiusProfile(g), seed, materials))).toEqual(solid);
  });

  it("which of the two operations it is: of the same span, profile and turns they make the same shell, and only the material and the fibers differ", () => {
    const same = { from: 0.4, to: 0.2, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 } } as const;
    expect({ ...solidOf(wrapHerl(same)), material: LIBRARY_FIBERS }).toEqual(solidOf(wrap(same).result));
    // The one has its band of fibers on it, and the other its three herls.
    expect(wrap(same).result.fibers!.barbs.fiberCount).toBeGreaterThan(3);
    expect(wrapHerl(same).fibers!.barbs.fiberCount).toBe(3);
    expect(wrapHerl(same).material).toBe(LIBRARY_HERL);
  });
});

describe("drawing it part of the way", () => {
  it.each(BODIES)("$name: the disc at the start comes first, then the side piece by piece in the order it grows, then the disc at the end", (body) => {
    const { params, result } = wrapBody(body);
    const { indices, ringCount, sides } = result.geometry;
    // Turned round on a shell that grows toward the front, so that it always faces out.
    const triangle = (a: number, b: number, c: number): number[] => (params.to > params.from ? [a, b, c] : [a, c, b]);
    const start = ringCount * sides;
    const end = start + sides;
    const discs: [number[], number[]] = [[], []];
    for (let j = 1; j < sides - 1; j++) {
      discs[0].push(...triangle(start, start + j + 1, start + j));
      discs[1].push(...triangle(end, end + j, end + j + 1));
    }
    expect(DISC).toBe(138);
    expect(Array.from(indices.subarray(0, DISC))).toEqual(discs[0]);
    for (let k = 0; k < ringCount - 1; k++) {
      const piece: number[] = [];
      for (let j = 0; j < sides; j++) {
        const [a, b] = [k * sides + j, k * sides + ((j + 1) % sides)];
        piece.push(...triangle(a, b, a + sides), ...triangle(b, b + sides, a + sides));
      }
      expect(Array.from(indices.subarray(DISC + 6 * sides * k, DISC + 6 * sides * (k + 1)))).toEqual(piece);
    }
    expect(Array.from(indices.subarray(DISC + 6 * sides * (ringCount - 1)))).toEqual(discs[1]);
  });

  it.each(BODIES)("$name: the first disc + 6 * sides * k indices draw it as far as ring k, open there and nowhere else", (body) => {
    const { positions, indices, ringCount, sides } = wrapBody(body).result.geometry;
    for (const k of [1, 2, Math.floor(ringCount / 2), ringCount - 1]) {
      const drawn = indices.subarray(0, DISC + 6 * sides * k);
      // Of the rings, only those up to ring k, and of the discs only the one at the start.
      expect(drawn.every((index) => index < (k + 1) * sides || (index >= ringCount * sides && index < (ringCount + 1) * sides))).toBe(true);
      const { uses } = edgeUses(positions, drawn);
      const open = [...uses.values()].filter((count) => count === 1);
      expect(open).toHaveLength(sides);
      expect([...uses.values()].every((count) => count <= 2)).toBe(true);
    }
  });

  it.each(BODIES)("$name: a disc with 48 corners, placed and sized between the two rings at the front as the header says, meets the side exactly", (body) => {
    const { g, params, result } = wrapBody(body);
    const { positions, u, ringCount, sides, rings } = result.geometry;
    const shares = [1e-4, 0.1, 1 / 3, 0.5, 0.77, 0.9999];
    for (const p of shares) {
      // The ring the front has passed: the last one with u at most p. u is Float32, so it is worked out from the stations.
      const shareOf = (k: number): number => (rings.stations[k]! - params.from) / (params.to - params.from);
      let k = 0;
      while (k + 2 < ringCount && shareOf(k + 1) <= p) k++;
      const q = (p - shareOf(k)) / (shareOf(k + 1) - shareOf(k));
      const radius = rings.radii_mm[k]! + q * (rings.radii_mm[k + 1]! - rings.radii_mm[k]!);
      const station = params.from + p * (params.to - params.from);
      const corner = (j: number): [number, number] => [radius * Math.cos((2 * Math.PI * j) / sides), radius * Math.sin((2 * Math.PI * j) / sides)];
      for (let j = 0; j < sides; j++) {
        /** Where an edge of the side, from a vertex of ring k to one of ring k + 1, is at the front. */
        const crossing = (a: number, b: number) => {
          const [from, to] = [vec(positions, a), vec(positions, b)];
          return placeOf(g, [from[0] + q * (to[0] - from[0]), from[1] + q * (to[1] - from[1]), from[2] + q * (to[2] - from[2])]);
        };
        const straight = crossing(k * sides + j, (k + 1) * sides + j);
        const [n, b] = corner(j);
        expect(Math.abs(straight.station - station) * g.tyingZone.length_mm).toBeLessThan(5 * EPS);
        expect(Math.hypot(straight.n - n, straight.b - b)).toBeLessThan(5 * EPS);
        // The side's other edge, across the piece, crosses the front on the straight line between two of the disc's corners.
        const across = crossing(k * sides + ((j + 1) % sides), (k + 1) * sides + j);
        const [n1, b1] = corner(j + 1);
        const [dn, db] = [n1 - n, b1 - b];
        expect(Math.abs((across.n - n) * db - (across.b - b) * dn) / Math.hypot(dn, db)).toBeLessThan(5 * EPS);
        const alongChord = ((across.n - n) * dn + (across.b - b) * db) / (dn * dn + db * db);
        expect(alongChord).toBeGreaterThan(-1e-4);
        expect(alongChord).toBeLessThan(1 + 1e-4);
        // Every vertex of a ring carries the ring's share, which is what a player cuts by.
        expect(u[(k + 1) * sides + j]!).toBeGreaterThan(p - 1e-6);
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/* What is refused                                                      */
/* ------------------------------------------------------------------ */

const NYMPH_14 = { model: "nymph_2xl_2xh", size: "14" } as const;
const fiberStep = (params: AnyParams = {}): FiberWrapStep => ({ id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: TAPER, ...params } });
const herlStep = (params: Partial<HerlWrapParams> = {}): HerlWrapStep => ({ id: "body", op: "herl_wrap", params: { material: LIBRARY_HERL, from: 0.4, to: 0.2, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 }, ...params } });

/** The outcome of the last of these steps in a pattern the schema's own checks accept, built on its armature. */
function outcomeOf(armature: { readonly model: string; readonly size: string }, ...steps: Step[]): StepOutcome {
  const pattern = accepted(armature, steps);
  return stackSteps(pattern, buildArmature(armatures[armature.model]!, armature.size), materials).steps[steps.length - 1]!;
}
const builtShell = (outcome: StepOutcome): ShellResult => {
  if (outcome.status !== "built" || outcome.kind !== "shell") throw new Error(`expected a built shell, got ${outcome.status}`);
  return outcome.shell;
};
const reasonOf = (outcome: StepOutcome): string => {
  if (outcome.status !== "refused") throw new Error(`expected a refused step, got ${outcome.status}`);
  return outcome.reason;
};
/** The messages of the errors the schema's own checks find in a pattern with this step. */
const errorsOf = (step: Step): string[] => checked(NYMPH_14, [step]).issues.flatMap((issue) => (issue.level === "error" ? [issue.message] : []));

describe("R1: the material is missing or is not of the operation's kind", () => {
  it("builds fibers with fiber_wrap and herl with herl_wrap, in patterns the schema's checks accept", () => {
    expect(builtShell(outcomeOf(NYMPH_14, fiberStep())).material).toBe(LIBRARY_FIBERS);
    expect(builtShell(outcomeOf(NYMPH_14, fiberStep({ material: "hackle_stems_ginger" }))).material).toBe("hackle_stems_ginger");
    expect(builtShell(outcomeOf(NYMPH_14, herlStep())).material).toBe(LIBRARY_HERL);
  });

  it("refuses any other kind, each operation the other's too, which the schema's checks stop first", () => {
    expect(errorsOf(fiberStep({ material: LIBRARY_HERL }))).toEqual(["fiber_wrap cannot use a herl material; expected fiber_bundle"]);
    expect(refusal(() => wrap({ material: LIBRARY_HERL }))).toBe('fiber_wrap winds fibers, but "peacock_herl" is a material of kind "herl"');
    expect(errorsOf(herlStep({ material: LIBRARY_FIBERS }))).toEqual(["herl_wrap cannot use a fiber_bundle material; expected herl"]);
    expect(refusal(() => wrapHerl({ material: LIBRARY_FIBERS }))).toBe('herl_wrap winds herl, but "pt_fibers_natural" is a material of kind "fiber_bundle"');
    // Every material in the library that is not the operation's kind, whatever it is.
    const all = Object.entries(materials);
    for (const [id, { kind }] of all) {
      if (kind !== "fiber_bundle") expect(refusal(() => wrap({ material: id }))).toBe(`fiber_wrap winds fibers, but "${id}" is a material of kind "${kind}"`);
      if (kind !== "herl") expect(refusal(() => wrapHerl({ material: id }))).toBe(`herl_wrap winds herl, but "${id}" is a material of kind "${kind}"`);
    }
    // Among them are the kinds that are nearest to fibers and to herl.
    const kinds = new Set(all.map(([, { kind }]) => kind));
    for (const kind of ["hair", "hackle", "dubbing", "thread", "wire"] as const) expect(kinds.has(kind), kind).toBe(true);
  });

  it("refuses a material the library does not have, and a name every object has", () => {
    expect(refusal(() => wrap({ material: "no_such_fibers" }))).toBe('the step\'s material "no_such_fibers" is not in the materials library');
    expect(refusal(() => wrapHerl({ material: "toString" }))).toBe('the step\'s material "toString" is not in the materials library');
    expect(refusal(() => wrap({}, nymph, "14", undefined, {}))).toMatch(/is not in the materials library$/);
  });
});

describe("R2: from or to is not a station, or the span has no length", () => {
  it("builds from one end of the zone to the other, both ways, and a span shorter than the way between two samples", () => {
    expect(wrap({ from: 0, to: 1 }).result.geometry.ringCount).toBe(256);
    expect(wrap({ from: 1, to: 0 }).result.geometry.ringCount).toBe(256);
    expect(wrap({ from: 0.5, to: 0.5 + 0.002 / last }).result.geometry.ringCount).toBe(2);
  });

  it("refuses two ends at the same station, which the schema's checks stop first, and two closer than a thousandth of the way between two samples", () => {
    expect(errorsOf(fiberStep({ from: 0.4, to: 0.4 }))).toEqual(["from and to are the same station, so the span has no length"]);
    expect(refusal(() => wrap({ from: 0.4, to: 0.4 }))).toBe("from and to are the same station (0.4), so there is nothing to wrap");
    expect(refusal(() => wrapHerl({ from: 55 / 255, to: 55 / 255 }))).toBe("from and to are the same station (0.215686), so there is nothing to wrap");
    // In millimetres: 11.5 * 0.0005 / 255, to six figures.
    expect(refusal(() => wrap({ from: 0.5, to: 0.5 + 0.0005 / last }))).toBe(
      "from and to are 0.000022549 mm apart, less than a thousandth of the way between two samples of the surface, so there is nothing to wrap",
    );
  });

  it.each([-0.1, 1.5, Number.NaN, "0.2", undefined])("refuses a station of %s, which reaches it only unparsed", (station) => {
    expect(refusal(() => wrap({ from: station } as unknown as AnyParams))).toMatch(/^from is a station from 0 to 1, got /);
    expect(refusal(() => wrapHerl({ to: station } as unknown as Partial<HerlWrapParams>))).toMatch(/^to is a station from 0 to 1, got /);
  });
});

describe("R3: turns is not a positive number, or is too many", () => {
  it("builds up to the most a wrap may make", () => {
    expect(builtShell(outcomeOf(NYMPH_14, fiberStep({ turns: MAX_WRAP_TURNS }))).totalTurns).toBe(MAX_WRAP_TURNS);
  });

  it("refuses more, which the schema's checks accept", () => {
    expect(reasonOf(outcomeOf(NYMPH_14, fiberStep({ turns: MAX_WRAP_TURNS + 1 })))).toBe(`this step makes ${MAX_WRAP_TURNS + 1} turns, more than the ${MAX_WRAP_TURNS} one step may make`);
  });

  it.each([0, -1, Number.NaN, Infinity, "6", undefined])("refuses turns of %s, which reach it only unparsed", (turns) => {
    expect(refusal(() => wrap({ turns } as unknown as AnyParams))).toMatch(/^turns must be a number more than 0, got /);
  });
});

describe("R10: a direction that is not one", () => {
  it("builds both, of either material, in patterns the schema's checks accept", () => {
    for (const step of [fiberStep, herlStep])
      for (const [direction, sense] of [["standard", 1], ["counter", -1]] as const) expect(builtShell(outcomeOf(NYMPH_14, step({ direction }))).sense).toBe(sense);
  });

  it.each(["clockwise", "", 1])("refuses %s, which reaches it only unparsed", (direction) => {
    for (const build of [() => wrap({ direction } as unknown as AnyParams), () => wrapHerl({ direction } as unknown as Partial<HerlWrapParams>)]) expect(refusal(build)).toMatch(/^direction is "standard" or "counter", got /);
  });
});

describe("R11: a count that is not one, or that is given with twistFibers", () => {
  it("builds one with 1 to 64 fibers, in patterns the schema's checks accept", () => {
    for (const count of [1, 8, 64]) expect(builtShell(outcomeOf(NYMPH_14, fiberStep({ count }))).band.count).toBe(count);
    expect(builtShell(outcomeOf(NYMPH_14, fiberStep({ count: 8, twistFibers: false }))).band.count).toBe(8);
  });

  it("refuses more, which the schema's checks accept", () => {
    expect(reasonOf(outcomeOf(NYMPH_14, fiberStep({ count: 65 })))).toBe("count is a whole number of fibers from 1 to 64, got 65");
  });

  it.each([0, -1, 2.5, Number.NaN, "8", null])("refuses a count of %s, which reaches it only unparsed", (count) => {
    expect(refusal(() => wrap({ count } as unknown as AnyParams))).toMatch(/^count is a whole number of fibers from 1 to 64, got /);
  });

  it("refuses one for a twisted band, which the schema's checks stop first", () => {
    expect(errorsOf(fiberStep({ count: 8, twistFibers: true }))).toEqual(["count is of fibers that lie side by side in a flat band, and a band with twistFibers has as many as its ropes take; give one or the other"]);
    expect(refusal(() => wrap({ count: 8, twistFibers: true }))).toMatch(/^count is of fibers that lie side by side, and a band with twistFibers has as many as its ropes take/);
  });
});

describe("R4: a profile that is not one", () => {
  const spline = (...points: unknown[]): AnyParams => ({ profile: { type: "spline", points } }) as unknown as AnyParams;

  it("builds each type the schema has, in patterns its checks accept", () => {
    const profiles: Profile[] = [
      { type: "constant", r_mm: 0.6 },
      TAPER,
      { type: "bulb", rMax_mm: 0.9 },
      { type: "cigar", rMax_mm: 0.9 },
      { type: "spline", points: [[0, 0.4], [0.5, 0.9], [1, 0.5]] },
    ];
    for (const profile of profiles) expect(builtShell(outcomeOf(NYMPH_14, fiberStep({ profile }))).geometry.ringCount).toBe(154);
  });

  it.each([0, -0.4, Number.NaN, Infinity, "0.5", undefined])("refuses a radius of %s in any type, which reaches it only unparsed", (r) => {
    const of = (profile: object): string => refusal(() => wrap({ profile } as unknown as AnyParams));
    expect(of({ type: "constant", r_mm: r })).toMatch(/^the profile's r_mm must be a number more than 0, got /);
    expect(of({ type: "linear", r0_mm: r, r1_mm: 0.5 })).toMatch(/^the profile's r0_mm must be a number more than 0, got /);
    expect(of({ type: "linear", r0_mm: 0.5, r1_mm: r })).toMatch(/^the profile's r1_mm must be a number more than 0, got /);
    expect(of({ type: "bulb", rMax_mm: r })).toMatch(/^the profile's rMax_mm must be a number more than 0, got /);
    expect(of({ type: "cigar", rMax_mm: r })).toMatch(/^the profile's rMax_mm must be a number more than 0, got /);
    expect(of({ type: "spline", points: [[0, 0.5], [1, r]] })).toMatch(/^the radius of the spline profile's point 2 must be a number more than 0, got /);
  });

  it("refuses a spline whose t does not rise from point to point, which the schema's checks accept", () => {
    const step = (...points: [number, number][]) => fiberStep({ profile: { type: "spline", points } });
    expect(reasonOf(outcomeOf(NYMPH_14, step([0, 0.5], [0.6, 0.9], [0.4, 0.7], [1, 0.5])))).toBe("a spline profile's t must rise from point to point, and point 3 has t 0.4 after 0.6");
    expect(reasonOf(outcomeOf(NYMPH_14, step([0, 0.5], [0.5, 0.9], [0.5, 0.7])))).toBe("a spline profile's t must rise from point to point, and point 3 has t 0.5 after 0.5");
    expect(builtShell(outcomeOf(NYMPH_14, step([0, 0.5], [0.4, 0.7], [0.6, 0.9], [1, 0.5]))).geometry.ringCount).toBe(154);
  });

  it("refuses a spline with a t outside 0 to 1, or with fewer than two points, which reach it only unparsed", () => {
    expect(refusal(() => wrap(spline([-0.1, 0.5], [1, 0.6])))).toBe("a spline profile's t runs from 0 to 1, got -0.1 at point 1");
    expect(refusal(() => wrap(spline([0, 0.5], [1.2, 0.6])))).toBe("a spline profile's t runs from 0 to 1, got 1.2 at point 2");
    expect(refusal(() => wrap(spline([0, 0.5], ["1", 0.6])))).toMatch(/^a spline profile's t runs from 0 to 1, got /);
    expect(refusal(() => wrap(spline([0, 0.5])))).toMatch(/^a spline profile needs at least 2 points, got /);
    expect(refusal(() => wrap({ profile: { type: "spline" } } as unknown as AnyParams))).toMatch(/^a spline profile needs at least 2 points, got /);
  });

  it("refuses a type the schema does not have, and no profile at all", () => {
    expect(refusal(() => wrap({ profile: { type: "egg", rMax_mm: 1 } } as unknown as AnyParams))).toBe('the profile\'s type is "constant", "linear", "bulb", "cigar" or "spline", got "egg"');
    expect(refusal(() => wrap({ profile: undefined } as unknown as AnyParams))).toMatch(/^the profile's type is "constant", /);
  });
});

describe("R5: the surface is not a profile the armature could have", () => {
  const profile = (radii: number[], corners: number[] = radii): RadiusProfile => ({ radii_mm: Float64Array.from(radii), cornerRadii_mm: Float64Array.from(corners) });

  it("builds on a profile of two samples", () => {
    const { over, geometry } = wrap({ from: 1, to: 0 }, nymph, "14", profile([0.3, 0.3])).result;
    expect(Array.from(over.radii_mm)).toEqual([0.8, 0.45]);
    expect(geometry.ringCount).toBe(2);
  });

  it("refuses, in the words the thread and the wire are refused in, one with a single sample, with corner radii that do not match, or inside the bare hook", () => {
    expect(refusal(() => wrap({}, nymph, "14", profile([0.3])))).toBe("a profile needs at least 2 samples, got 1");
    expect(refusal(() => wrap({}, nymph, "14", profile([0.3, 0.3], [0.3])))).toBe("a profile needs as many corner radii as radii, got 1 and 2");
    expect(refusal(() => wrap({}, nymph, "14", profile([0.3, 0.3, 0.3], [0.3, 0.4, 0.3])))).toBe("a profile's corner radius must be from 0 up to its radius; sample 1 has radius 0.3 and corner radius 0.4");
    expect(refusal(() => wrap({}, nymph, "14", profile([0.3, Number.NaN])))).toMatch(/sample 1 has radius NaN/);
    expect(refusal(() => wrap({}, nymph, "14", bareRadiusProfile(buildArmature(nymph, "16"))))).toBe(
      "sample 0 of the profile lies inside the bare hook: it reaches 0.215 mm at its corners and 0.215 mm at its flats, and the hook reaches 0.24 mm and 0.24 mm",
    );
  });
});

describe("R6: the surface is not round somewhere over the span", () => {
  const thick: Profile = { type: "constant", r_mm: 2.2 };

  it("builds on the round plastic tube, in a pattern the schema's checks accept", () => {
    expect(Math.max(...builtShell(outcomeOf({ model: "tube_plastic_3mm", size: "15mm" }, fiberStep({ profile: thick }))).over.radii_mm)).toBe(2.2);
  });

  it("refuses the same step on the hex tube, which the schema's checks accept, each operation in its own name", () => {
    const HEX = { model: "tube_tungsten_hex", size: "10mm" } as const;
    expect(reasonOf(outcomeOf(HEX, fiberStep({ profile: thick })))).toBe(
      "the surface under the shell is not round at station 0.4: it reaches 1.5 mm at its corners, which are rounded by 0 mm. " +
        "A fiber_wrap is built on a round surface only: a body that follows flats and corners is not built yet",
    );
    expect(reasonOf(outcomeOf(HEX, herlStep({ profile: thick })))).toMatch(/A herl_wrap is built on a round surface only: /);
  });

  it("looks from the sample at or before the front end to the one at or after the rear end, and no further", () => {
    const hexEnds = (from: number, to: number): RadiusProfile => {
      const under = roundProfile(() => 0.4);
      for (let i = 0; i <= last; i++) if (i < from || i > to) under.cornerRadii_mm[i] = 0.1;
      return under;
    };
    expect(wrap({ from: 150 / last, to: 60 / last }, nymph, "14", hexEnds(60, 150)).result.geometry.ringCount).toBe(91);
    expect(refusal(() => wrap({ from: 150 / last, to: 59.5 / last }, nymph, "14", hexEnds(60, 150)))).toMatch(/^the surface under the shell is not round at station 0\.231373: it reaches 0\.4 mm at its corners, which are rounded by 0\.1 mm/);
    expect(refusal(() => wrap({ from: 60 / last, to: 150.5 / last }, nymph, "14", hexEnds(60, 150)))).toMatch(/^the surface under the shell is not round at station 0\.592157/);
  });
});

describe("R7: more rings than one step may have", () => {
  it("builds as many as it may, on a surface made with that many samples, and refuses one more", () => {
    const fine = (samples: number) => roundProfile(() => BARE, samples);
    expect(wrap({ from: 1, to: 0 }, nymph, "14", fine(MAX_SHELL_RINGS)).result.geometry.ringCount).toBe(MAX_SHELL_RINGS);
    expect(refusal(() => wrap({ from: 1, to: 0 }, nymph, "14", fine(MAX_SHELL_RINGS + 1)))).toBe(
      "this shell would have 4097 rings, more than the 4096 one step may have; use a shorter span, or a surface with fewer samples",
    );
  });
});

describe("R8: the shell has no thickness anywhere", () => {
  /** The nymph's lead, wound without a bead: 0.62 mm from the axis from station 0.08 to 0.5. */
  const weight: Step = { id: "weight", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.08, to: 0.5 } };

  it("builds a body that shows on part of its way, in a pattern the schema's checks accept", () => {
    // 0.6 mm is under the lead's crests, and shows on the shank behind them.
    const shell = builtShell(outcomeOf(NYMPH_14, weight, fiberStep({ from: 0.6, to: 0.4, profile: { type: "constant", r_mm: 0.6 } })));
    expect(Math.min(...shell.geometry.rings.radii_mm)).toBe(0.6);
    expect(Math.max(...shell.geometry.rings.radii_mm)).toBeCloseTo(0.62, 12);
  });

  it("refuses one that lies wholly under what is there already, which the schema's checks accept: they know the bare hook only", () => {
    expect(reasonOf(outcomeOf(NYMPH_14, weight, fiberStep({ from: 0.5, to: 0.4, profile: { type: "constant", r_mm: 0.6 } })))).toBe(
      "the shell would have no thickness anywhere from station 0.5 to station 0.4, so nothing would show: at each of its 27 rings the profile is no higher than the surface under it, which reaches 0.62 mm",
    );
    // What it says of the surface is the highest it reaches under the shell, here the lead's crests and not the bare shank behind them.
    expect(reasonOf(outcomeOf(NYMPH_14, weight, fiberStep({ from: 0.6, to: 0.4, profile: { type: "constant", r_mm: 0.2 } })))).toMatch(/no higher than the surface under it, which reaches 0\.62 mm$/);
    // At the surface's own radius nothing shows either, and a bulb that reaches no higher than what it lies on is the same.
    expect(refusal(() => wrap({ profile: { type: "constant", r_mm: BARE } }))).toMatch(/^the shell would have no thickness anywhere from station 1 to station 0\.4/);
    expect(refusal(() => wrapHerl({ profile: { type: "bulb", rMax_mm: 0.2 } }))).toMatch(/^the shell would have no thickness anywhere/);
    expect(wrap({ profile: { type: "constant", r_mm: BARE + 1e-6 } }).result.geometry.ringCount).toBe(154);
  });
});
