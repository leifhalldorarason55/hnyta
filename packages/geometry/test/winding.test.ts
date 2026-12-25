/**
 * The fibers of a fiber_wrap: how many there are, the way they go, how high
 * they lie on the shell, how a twisted band differs from a flat one, and the
 * barbules on them.
 *
 * What they should be is worked out here on its own, from the readings A1 to
 * A6 in the header of winding.ts and F1 to F5 in that of fibers.ts, not with
 * the package's helpers. shell.test.ts has the shell under them, which they do
 * not change, and stack.test.ts and golden.test.ts the nymph's as the step
 * runner builds them.
 */
import type { MaterialLibrary, Profile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  BARBULE_LENGTH_MM,
  BARBULE_POINTS,
  BARBULE_RADIUS_MM,
  BARBULES_PER_MM,
  bareRadiusProfile,
  buildArmature,
  fiberWrap,
  FLATTENS,
  MAX_BAND_FIBERS,
  MAX_BAND_SEGMENTS,
  MAX_BARBULES,
  MAX_OVER_SHELL_MM,
  MAX_WRAP_TURNS,
  MIN_BAND_FIBERS,
  type ArmatureGeometry,
  type FiberSet,
  type FiberWrapParams,
  type ShellResult,
  type Vec3,
} from "../src/index";
import { LIBRARY_FIBERS, materials, norm, nymph, plasticTube, sub, vec, withFibers } from "./fixtures";

const TAU = 2 * Math.PI;
/** Float32 numbers a few millimetres from 0 are good to about a millionth. */
const EPS = 1e-6;
const FIBER_R = 0.04;

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");

interface Body {
  readonly name: string;
  readonly g: ArmatureGeometry;
  readonly params: FiberWrapParams;
}
const taper: Profile = { type: "linear", r0_mm: 0.45, r1_mm: 0.8 };
const body = (name: string, g: ArmatureGeometry, params: Partial<FiberWrapParams>): Body => ({ name, g, params: { material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: taper, ...params } });

const BODIES: readonly Body[] = [
  body("a taper of six turns to station 0.4, twisted", hook, { twistFibers: true }),
  body("the same, flat", hook, { twistFibers: false }),
  body("a taper wound to the rear, twisted", hook, { from: 0.31, to: 0.87, turns: 4.3, twistFibers: true }),
  body("a bulb over the whole tube, flat", tube, { from: 0, to: 1, turns: 12, profile: { type: "bulb", rMax_mm: 2.5 } }),
  body("a cigar over the whole tube, twisted", tube, { from: 1, to: 0, turns: 12, profile: { type: "cigar", rMax_mm: 2.5 }, twistFibers: true }),
  body("close turns, twisted", hook, { turns: 40, twistFibers: true }),
  body("half a turn, flat", hook, { turns: 0.5 }),
  body("eight fibers by count, nine turns to station 0.48", hook, { to: 0.48, turns: 9, count: 8 }),
];
/** The last of them, whose fibers are counted out. */
const COUNTED = BODIES.at(-1)!;

/** The number of the fiber each barbule stands on: they come in the fibers' order, and u starts over with each. */
function fiberOfBarbule({ barbules }: ShellResult["fibers"] & object): number[] {
  let f = 0;
  return Array.from({ length: barbules.fiberCount }, (_, j) => {
    if (j > 0 && barbules.u[BARBULE_POINTS * j]! < barbules.u[BARBULE_POINTS * (j - 1)]! - 0.5) f++;
    return f;
  });
}

const build = ({ g, params }: Body, seed = 4127, library: MaterialLibrary = materials): ShellResult & Required<Pick<ShellResult, "fibers">> => {
  const result = fiberWrap(params, g, bareRadiusProfile(g), seed, library);
  if (!result.fibers) throw new Error("a fiber_wrap has fibers");
  return { ...result, fibers: result.fibers };
};

/** The points of fiber f, in order. */
const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);

/** The shell's own radius at a place along the zone, read off its rings, which are joined by straight lines. */
const shellRadius = ({ geometry }: ShellResult, g: ArmatureGeometry) => {
  const { stations, radii_mm } = geometry.rings;
  const order = Array.from(stations, (station, k) => [station * g.tyingZone.length_mm, radii_mm[k]!] as const).sort((a, b) => a[0] - b[0]);
  return (x: number): number => {
    const k = Math.min(order.length - 1, Math.max(1, order.findIndex(([at]) => at >= x)));
    const [[x0, r0], [x1, r1]] = [order[k - 1]!, order[k]!];
    return r0 + (r1 - r0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  };
};
/** The highest the shell is between two places. */
const highest = (radiusAt: (x: number) => number, a: number, b: number): number => Math.max(...Array.from({ length: 41 }, (_, i) => radiusAt(a + ((b - a) * i) / 40)));

describe("the sets", () => {
  it.each(BODIES)("$name: every fiber has its points, every number is one, and no segment is without length", (case_) => {
    const { barbs, barbules } = build(case_).fibers;
    for (const set of [barbs, barbules]) {
      expect(set.starts).toHaveLength(set.fiberCount + 1);
      expect([set.starts[0], set.starts[set.fiberCount]]).toEqual([0, set.pointCount]);
      expect(set.positions).toHaveLength(3 * set.pointCount);
      for (const values of [set.positions, set.radii_mm, set.u, set.along, set.shade, set.depth]) expect(values.every(Number.isFinite)).toBe(true);
      for (const values of [set.radii_mm, set.u, set.along, set.shade, set.depth]) expect(values).toHaveLength(set.pointCount);
      for (const values of [set.u, set.along, set.shade, set.depth]) expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(set.radii_mm.every((r) => r > 0)).toBe(true);
      let shortest = Infinity;
      for (const points of fibersOf(set)) {
        expect(points.length).toBeGreaterThanOrEqual(2);
        for (let k = 1; k < points.length; k++) shortest = Math.min(shortest, norm(sub(points[k]!, points[k - 1]!)));
      }
      expect(shortest).toBeGreaterThan(0.01);
    }
  });

  it("the taper of six turns: 24 fibers 25.6 mm long and about 2200 barbules", () => {
    const { barbs, barbules } = build(BODIES[0]!).fibers;
    expect([barbs.fiberCount, barbs.pointCount]).toEqual([24, 24 * 209]);
    for (const points of fibersOf(barbs)) expect(lengthOf(points)).toBeCloseTo(25.6, 0);
    expect(barbules.fiberCount).toBeGreaterThan(2100);
    expect(barbules.fiberCount).toBeLessThan(2300);
    expect(barbules.pointCount).toBe(BARBULE_POINTS * barbules.fiberCount);
    // Drawn with four triangles for each piece of a barb, and two for each of a barbule.
    expect(4 * (barbs.pointCount - barbs.fiberCount) + 2 * (barbules.pointCount - barbules.fiberCount)).toBeLessThan(29_500);
  });
});

describe("A1: the band", () => {
  const countOf = (params: Partial<FiberWrapParams>, g = hook, library = materials): number => build(body("", g, params), 0, library).fibers.barbs.fiberCount;

  it("has as many fibers as cover the pitch, each its own width, and when it is twisted a rope of three for each two widths", () => {
    // Spans of 6.9 mm, and fibers 0.08 mm wide.
    for (const turns of [3, 4, 5, 6, 7, 10]) {
      expect(countOf({ turns })).toBe(Math.ceil(6.9 / turns / 0.08));
      expect(countOf({ turns, twistFibers: true })).toBe(3 * Math.ceil(6.9 / turns / 0.16));
    }
    expect([countOf({ turns: 6 }), countOf({ turns: 6, twistFibers: true })]).toEqual([15, 24]);
  });

  it("has at least 6 and at most 48, however close or open the turns are", () => {
    expect([MIN_BAND_FIBERS, MAX_BAND_FIBERS]).toEqual([6, 48]);
    for (const twistFibers of [true, false]) {
      expect(countOf({ turns: 40, twistFibers })).toBe(6);
      expect(countOf({ turns: 0.5, twistFibers })).toBe(48);
    }
  });

  it("has fewer of a thicker fiber", () => {
    const thick = withFibers({ thick: { fiberRadius_mm: 0.08 } });
    expect(countOf({ material: "thick" }, hook, thick)).toBe(Math.ceil(1.15 / 0.16));
  });

  /** The slivers of the shell that show between fibers, in millimetres, along lines on the body looked at from straight above. */
  const slivers = ({ fibers, band }: Pick<ShellResult, "fibers" | "band">, x0: number, x1: number, lines: number): number[] =>
    Array.from({ length: lines }, (_, line) => {
      const angle = (TAU * (line + 0.5)) / lines;
      // The band stops with a fiber on either end.
      const crossings: number[] = [x0, x1];
      for (const points of fibersOf(fibers!.barbs)) {
        let round = Math.atan2(points[0]![2], points[0]![1]);
        for (let k = 1; k < points.length; k++) {
          const [a, b] = [points[k - 1]!, points[k]!];
          const turned = Math.atan2(a[1] * b[2] - a[2] * b[1], a[1] * b[1] + a[2] * b[2]);
          for (let n = Math.ceil((round - angle) / TAU); angle + n * TAU < round + turned; n++) crossings.push(a[0] + ((b[0] - a[0]) * (angle + n * TAU - round)) / turned);
          round += turned;
        }
      }
      crossings.sort((a, b) => a - b);
      return crossings.slice(1).flatMap((x, i) => (x - crossings[i]! > 2 * band.radius_mm + EPS ? [x - crossings[i]! - 2 * band.radius_mm] : []));
    }).flat();

  it("leaves no bare shell between its turns: none when flat, and a hundredth of it between ropes, in slivers under half a fiber wide", () => {
    expect(slivers(build(BODIES[1]!), 4.6, 11.5, 48)).toEqual([]);
    for (const seed of [0, 1, 4127]) {
      const between = slivers(build(BODIES[0]!, seed), 4.6, 11.5, 48);
      expect(Math.max(...between)).toBeLessThan(FIBER_R);
      expect(between.reduce((sum, sliver) => sum + sliver, 0)).toBeLessThan(0.01 * 48 * 6.9);
    }
  });

  /** How much faster than an even pace a band with a count goes once it has started: it takes 0.85 of a turn at half its pace. */
  const paceOf = (turns: number): number => (turns - 0.425) / (turns - 0.85);

  it("with a count has that many, however close or open the turns are, side by side at even ways from each other", () => {
    for (const count of [1, 2, 8, 15, 64]) for (const turns of [3, 9, 15]) expect(countOf({ count, turns })).toBe(count);
    const { barbs } = build(COUNTED).fibers;
    const [pitch_mm, x] = [((0.52 * 11.5) / 9) * paceOf(9), 8.4];
    // Where each crosses the top of the body, an eighth of the pitch after the one before it.
    const crossings = fibersOf(barbs).flatMap((points) =>
      points.slice(1).flatMap((point, k) => {
        const before = points[k]!;
        return before[2] < 0 !== point[2] < 0 && point[1] > 0 ? [before[0] + ((point[0] - before[0]) * before[2]) / (before[2] - point[2])] : [];
      }),
    ).filter((at) => Math.abs(at - x) < pitch_mm).sort((a, b) => a - b);
    expect(crossings.length).toBeGreaterThan(14);
    for (let i = 1; i < crossings.length; i++) expect(crossings[i]! - crossings[i - 1]!).toBeCloseTo(pitch_mm / 8, 3);
  });

  it("with a count draws each fiber wider where so many are thinner than the pitch, a quarter at the most, and says so to what lies on the body", () => {
    const widthOf = (params: Partial<FiberWrapParams>): number => {
      const { band, fibers } = build(body("", hook, { from: 1, to: 0.4, ...params }));
      // The number a caller has is what the fibers are drawn with.
      expect(new Set(fibers.barbs.radii_mm)).toEqual(new Set([Math.fround(band.radius_mm)]));
      return band.radius_mm / FIBER_R;
    };
    expect(FLATTENS).toBe(1.25);
    // Eight of them are 0.64 mm: as wide as they are where the pitch is less than that, and as wide as it takes until a quarter more is not enough.
    expect(widthOf({ count: 8, turns: 12 })).toBe(1);
    expect(widthOf({ count: 8, turns: 10 })).toBeCloseTo((paceOf(10) * 0.69) / 0.64, 9);
    expect(widthOf({ count: 8, turns: 9.5 })).toBeCloseTo((paceOf(9.5) * 6.9) / 9.5 / 0.64, 9);
    expect(widthOf({ count: 8, turns: 9 })).toBe(1.25);
    expect(widthOf({ turns: 7 })).toBe(1);
  });

  it("with a count leaves no bare shell as long as they reach, and turns that stand apart where they do not", () => {
    expect(slivers(build(COUNTED), 0.48 * 11.5, 11.5, 48)).toEqual([]);
    // Seven turns are 0.91 mm apart once they have started, and eight fibers reach 0.8.
    const between = slivers(build(body("", hook, { to: 0.48, turns: 7, count: 8 })), 0.48 * 11.5, 11.5, 48);
    expect(between.length).toBeGreaterThan(200);
    for (const sliver of between) expect(sliver).toBeLessThan((paceOf(7) * 0.52 * 11.5) / 7 / 8 - 0.1 + 1e-3);
  });

  it("with a count starts closer: half as far along for the first 0.7 of a turn, and as far as the rest from one turn on, on every fiber and whichever way it goes", () => {
    const { turns } = COUNTED.params;
    for (const changes of [{}, { from: COUNTED.params.to, to: COUNTED.params.from }] as const) {
      const case_ = body("", hook, { ...COUNTED.params, ...changes });
      const { barbs } = build(case_).fibers;
      const span_mm = 11.5 * (case_.params.to - case_.params.from);
      for (const points of fibersOf(barbs)) {
        // How far along it is after each piece, in turns at an even pace.
        const goneAt = (turn: number): number => ((points[Math.round((turn / turns) * (points.length - 1))]![0] - points[0]![0]) / span_mm) * turns;
        const perTurn = turns / (points.length - 1);
        const paceFrom = (turn: number): number => (goneAt(turn + perTurn) - goneAt(turn)) / perTurn;
        for (const turn of [0, 0.3, 0.6]) expect(paceFrom(turn)).toBeCloseTo(0.5, 3);
        for (const turn of [1.1, 2, 5, 8]) expect(paceFrom(turn)).toBeCloseTo(paceOf(turns), 3);
      }
    }
    // One without goes at an even pace all the way.
    for (const points of fibersOf(build(body("", hook, { ...COUNTED.params, count: undefined })).fibers.barbs)) {
      const n = points.length - 1;
      for (const k of [0, 5, 80]) expect(((points[k + 1]![0] - points[k]![0]) * n) / (points[n]![0] - points[0]![0])).toBeCloseTo(1, 3);
    }
  });
});

describe("A2: the way it goes", () => {
  it.each(BODIES)("$name: every fiber starts and stops at the shell's ends, goes round as often as the step says, over the top and away from the tier", (case_) => {
    const { g, params } = case_;
    const { barbs } = build(case_).fibers;
    const length_mm = g.tyingZone.length_mm;
    const starts: number[] = [];
    for (const points of fibersOf(barbs)) {
      expect(points[0]![0]).toBeCloseTo(params.from * length_mm, 5);
      expect(points[points.length - 1]![0]).toBeCloseTo(params.to * length_mm, 5);
      let round = 0;
      for (let k = 1; k < points.length; k++) {
        const [, y0, z0] = points[k - 1]!;
        const [, y1, z1] = points[k]!;
        // From +Y toward +Z is more than 0. An even pace: every piece turns alike, and no more than a sixteenth of a turn.
        const turned = Math.atan2(y0 * z1 - z0 * y1, y0 * y1 + z0 * z1);
        const even = (TAU * params.turns) / (points.length - 1);
        // In the turn next to either end a strand of a rope makes up for its place in it, up to half a rope's of the band.
        const fromEnd = (Math.min(k - 1, points.length - 1 - k) / (points.length - 1)) * params.turns;
        const makingUp = params.twistFibers === true && fromEnd < 1 ? (1.5 * even) / barbs.fiberCount : 0;
        expect(Math.abs(turned - even)).toBeLessThan(makingUp + 1e-4);
        expect(turned).toBeLessThanOrEqual(TAU / 16 + 1e-4);
        round += turned;
      }
      expect(Math.abs(round / TAU - params.turns)).toBeLessThan(params.twistFibers === true ? 3 / barbs.fiberCount : 1e-4);
      starts.push((Math.atan2(points[0]![2], points[0]![1]) / TAU + 1) % 1);
    }
    // Evenly spaced round the armature, from the first one on top: each fiber of a flat band, and the middle of each rope of a
    // twisted one, whose three strands start within half a rope's place of it to either side.
    const strands = params.twistFibers === true ? 3 : 1;
    for (let f = 0; f < barbs.fiberCount; f += strands) {
      const offs = starts.slice(f, f + strands).map((start) => ((start - f / barbs.fiberCount + 1.5) % 1) - 0.5);
      expect(Math.abs(offs.reduce((sum, off) => sum + off, 0))).toBeLessThan(1e-4);
      for (const off of offs) expect(Math.abs(off)).toBeLessThan(strands === 1 ? 1e-4 : 1.5 / barbs.fiberCount);
    }
  });

  it.each(BODIES)("$name: with \"counter\" it goes the other way round, the mirror of itself to the last barbule, on the same shell, and \"standard\" is what a step that does not say has", (case_) => {
    const wound = (direction: "standard" | "counter") => build({ ...case_, params: { ...case_.params, direction } });
    const [given, standard, counter] = [build(case_), wound("standard"), wound("counter")];
    expect(standard).toEqual(given);
    expect([standard.sense, counter.sense]).toEqual([1, -1]);
    const flipped = (set: FiberSet): FiberSet => ({ ...set, positions: set.positions.map((value, i) => (i % 3 === 2 ? -value : value)) });
    expect(counter).toEqual({ ...standard, sense: -1, fibers: { barbs: flipped(standard.fibers.barbs), barbules: flipped(standard.fibers.barbules) } });
    // It is no shape that is its own mirror: up the far side and toward the tier over the top.
    const round = fibersOf(counter.fibers.barbs)[0]!.slice(1).reduce((sum, [, y, z], k) => {
      const [, y0, z0] = fibersOf(counter.fibers.barbs)[0]![k]!;
      return sum + Math.atan2(y0 * z - z0 * y, y0 * y + z0 * z);
    }, 0);
    expect(round / TAU).toBeCloseTo(-case_.params.turns, 0);
  });

  it.each(BODIES)("$name: a point's u is the shell's at its place along the axis, and never falls along a fiber", (case_) => {
    const { g, params } = case_;
    const { barbs } = build(case_).fibers;
    const [x0, x1] = [params.from * g.tyingZone.length_mm, params.to * g.tyingZone.length_mm];
    for (let f = 0; f < barbs.fiberCount; f++) {
      const [first, end] = [barbs.starts[f]!, barbs.starts[f + 1]! - 1];
      expect([barbs.u[first], barbs.u[end]]).toEqual([0, 1]);
      for (let p = first; p <= end; p++) {
        expect(Math.abs(barbs.u[p]! - (barbs.positions[3 * p]! - x0) / (x1 - x0))).toBeLessThan(EPS);
        // More than never falling: even a strand on its way back in its rope goes forward.
        if (p > first) expect(barbs.u[p]!).toBeGreaterThan(barbs.u[p - 1]!);
      }
    }
  });
});

describe("A3: the height", () => {
  it.each(BODIES)("$name: no fiber's middle is in the shell, at a point or between two, and none is higher than the reading says", (case_) => {
    const result = build(case_);
    const radiusAt = shellRadius(result, case_.g);
    const { radius_mm } = result.band;
    let lowest = Infinity;
    let deepest = Infinity;
    let top = 0;
    for (const points of fibersOf(result.fibers.barbs)) {
      points.forEach((point, k) => {
        const [before, after] = [points[Math.max(0, k - 1)]!, points[Math.min(points.length - 1, k + 1)]!];
        lowest = Math.min(lowest, offAxis(point) - radiusAt(point[0]));
        top = Math.max(top, offAxis(point) + radius_mm - highest(radiusAt, before[0], after[0]));
        for (const share of [0.25, 0.5, 0.75]) {
          const between: Vec3 = [0, 1, 2].map((i) => point[i]! + share * (after[i]! - point[i]!)) as unknown as Vec3;
          deepest = Math.min(deepest, offAxis(between) - radiusAt(between[0]));
        }
      });
    }
    // A tenth of a fiber's radius over it at the least, and the chord between two points dips by no more than that.
    expect(lowest).toBeGreaterThan(radius_mm / 10 - EPS);
    expect(deepest).toBeGreaterThan(-EPS);
    // The surface the fibers lie on is the shell's, but for the sample an end falls short of: there it is a hair higher (shell.ts, S5).
    expect(top).toBeLessThan(2.2 * radius_mm + 3e-3);
    expect(top).toBeLessThan(MAX_OVER_SHELL_MM);
    expect(MAX_OVER_SHELL_MM).toBe(0.1);
  });

  it("a fiber too thick to stay within 0.1 mm lies with its middle on the shell, as low as one can", () => {
    const thick = withFibers({ rod: { fiberRadius_mm: 0.12 } });
    const result = build(body("", hook, { material: "rod", twistFibers: true }), 1, thick);
    const radiusAt = shellRadius(result, hook);
    for (const points of fibersOf(result.fibers.barbs)) {
      for (const point of points) {
        const over = offAxis(point) - radiusAt(point[0]);
        expect(over).toBeGreaterThan(0.012 - EPS);
        // The taper rises by less than 0.02 mm from one point to the next.
        expect(over).toBeLessThan(0.012 + 0.02);
      }
    }
  });
});

describe("A4: twistFibers", () => {
  const [twisted, flat] = [build(BODIES[0]!), build(BODIES[1]!)];
  const taperAt = (x: number): number => 0.8 + ((0.45 - 0.8) * (x / 11.5 - 0.4)) / 0.6;
  /** How far the points of a fiber are from the shell, and from where an even pace would put them along the axis. */
  const travels = ({ fibers }: Pick<ShellResult, "fibers">) =>
    fibersOf(fibers!.barbs).map((points) => ({
      heights: points.map((point) => offAxis(point) - taperAt(point[0])),
      aside: points.map((point, k) => point[0] - (11.5 - (6.9 * k) / (points.length - 1))),
    }));

  it("makes the fibers of a rope go over and under each other, and to either side", () => {
    for (const { heights, aside } of travels(twisted)) {
      // From the bottom of the rope to the top, many times on the way: 6 turns of 1.3 twists.
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.04);
      const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
      const crossings = heights.filter((height, k) => k > 0 && height > middle !== heights[k - 1]! > middle).length;
      expect(crossings).toBeGreaterThanOrEqual(13);
      expect(crossings).toBeLessThanOrEqual(18);
      expect(Math.max(...aside)).toBeGreaterThan(0.055);
      expect(Math.min(...aside)).toBeLessThan(-0.055);
      expect([aside[0], aside[aside.length - 1]!].every((a) => Math.abs(a!) < EPS)).toBe(true);
    }
  });

  it("gives each rope a place of its own in its twist to start from", () => {
    // How high the first strand of each rope lies at the start: the ropes differ, and the seed says how.
    const startsOf = ({ fibers }: Pick<ShellResult, "fibers">) => Array.from({ length: 8 }, (_, rope) => offAxis(pointsOf(fibers!.barbs, 3 * rope)[0]!) - 0.45);
    const heights = startsOf(twisted);
    expect(new Set(heights.map((height) => height.toFixed(4))).size).toBeGreaterThan(5);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.02);
    expect(startsOf(build(BODIES[0]!, 5))).not.toEqual(heights);
  });

  it("not given, or false, leaves them flat and side by side", () => {
    expect(build(body("", hook, {})).fibers).toEqual(flat.fibers);
    for (const { heights, aside } of travels(flat)) {
      expect(Math.max(...aside.map(Math.abs))).toBeLessThan(5 * EPS);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.03);
    }
  });

  it("makes the barbules stand up more", () => {
    const reach = ({ fibers }: ShellResult): number => {
      const tips = fibersOf(fibers!.barbules).map((points) => offAxis(points[BARBULE_POINTS - 1]!) - taperAt(Math.min(11.5, Math.max(4.6, points[BARBULE_POINTS - 1]![0]))));
      return tips.reduce((sum, tip) => sum + tip, 0) / tips.length;
    };
    expect(reach(twisted)).toBeGreaterThan(1.4 * reach(flat));
    // As the fuzz on the owner's pictures: most of it within 0.3 mm of the body.
    expect(reach(twisted)).toBeGreaterThan(0.1);
    expect(reach(twisted)).toBeLessThan(0.3);
  });

  it("puts the lowest strand of a rope deepest, and the highest at no depth", () => {
    const { barbs } = twisted.fibers;
    const points = Array.from({ length: barbs.pointCount }, (_, p) => ({ depth: barbs.depth[p]!, over: offAxis(vec(barbs.positions, p)) - taperAt(barbs.positions[3 * p]!) }));
    const [shallow, deep] = [points.filter(({ depth }) => depth < 0.1), points.filter(({ depth }) => depth > 0.75)];
    expect(Math.min(...shallow.map(({ over }) => over))).toBeGreaterThan(Math.max(...deep.map(({ over }) => over)));
  });
});

describe("A5: its colour", () => {
  it("gets darker from where the step starts, on every fiber, and no two fibers are the same", () => {
    const { barbs } = build(BODIES[0]!).fibers;
    const ends = Array.from({ length: barbs.fiberCount }, (_, f) => [barbs.starts[f]!, barbs.starts[f + 1]! - 1] as const);
    for (const [first, end] of ends) {
      expect(barbs.shade[first]!).toBeGreaterThan(barbs.shade[end]!);
      expect(barbs.along[first]!).toBeCloseTo(0.63, 6);
      expect(barbs.along[end]!).toBeCloseTo(0.25, 6);
    }
    // On the ramp, 0.85 x 0.63 squared less 0.85 x 0.25 squared is 0.28.
    const darker = ends.reduce((sum, [first, end]) => sum + barbs.shade[first]! - barbs.shade[end]!, 0) / ends.length;
    expect(darker).toBeGreaterThan(0.18);
    expect(darker).toBeLessThan(0.3);
    expect(new Set(ends.map(([first]) => barbs.shade[first])).size).toBe(24);
    expect(barbs.radii_mm.every((r) => r === Math.fround(FIBER_R))).toBe(true);
  });

  it("the ropes of a twisted band are no more unlike than its fibers are, so no rope shows as a stripe of its own once in every turn", () => {
    const shades = Array.from({ length: 40 }, (_, seed) => {
      const { barbs } = build(BODIES[0]!, seed).fibers;
      return Array.from({ length: barbs.fiberCount }, (_, f) => barbs.shade[barbs.starts[f]!]!);
    }).flat();
    const spread = (values: readonly number[]) => {
      const mean = values.reduce((sum, each) => sum + each, 0) / values.length;
      return Math.sqrt(values.reduce((sum, each) => sum + (each - mean) ** 2, 0) / values.length);
    };
    const ropes = Array.from({ length: shades.length / 3 }, (_, g) => (shades[3 * g]! + shades[3 * g + 1]! + shades[3 * g + 2]!) / 3);
    // The mean of three that have nothing to do with each other is spread by one over the square root of three.
    expect(spread(ropes) * Math.sqrt(3)).toBeGreaterThan(0.85 * spread(shades));
    expect(spread(ropes) * Math.sqrt(3)).toBeLessThan(1.15 * spread(shades));
  });
});

describe("A6 and F2 to F4: the barbules", () => {
  it.each(BODIES)("$name: none goes into the shell, or into what the shell lies on beyond its ends", (case_) => {
    const result = build(case_);
    const radiusAt = shellRadius(result, case_.g);
    const { from, to } = result.span;
    const length_mm = case_.g.tyingZone.length_mm;
    for (const points of fibersOf(result.fibers.barbules)) {
      for (const point of points) {
        const station = point[0] / length_mm;
        const floor = station >= from && station <= to ? radiusAt(point[0]) : case_.g.bareRadius_mm;
        expect(offAxis(point)).toBeGreaterThan(floor - 2 * EPS);
      }
    }
  });

  it("there are as many on each millimetre as the density says, spread evenly, and each stands on its barb with the barb's u", () => {
    const { barbs, barbules } = build(BODIES[1]!).fibers;
    const barbLengths = fibersOf(barbs).map(lengthOf);
    // 0.5 of 40 to the millimetre on each of two sides, and 0.13 of those stand free: 5.2.
    expect(barbules.fiberCount).toBe(barbLengths.reduce((sum, length) => sum + Math.floor(length * 2 * 0.5 * BARBULES_PER_MM * 0.13), 0));
    const barbPoints = fibersOf(barbs).flat();
    let j = 0;
    fibersOf(barbs).forEach((points, f) => {
      const count = Math.floor(barbLengths[f]! * 5.2);
      let k = 1;
      for (const last = j + count; j < last; j++) {
        const foot = vec(barbules.positions, BARBULE_POINTS * j);
        const u = barbules.u[BARBULE_POINTS * j]!;
        // All of a barbule has one u: the barb's where it stands.
        for (let i = 1; i < BARBULE_POINTS; i++) expect(barbules.u[BARBULE_POINTS * j + i]).toBe(u);
        const start = barbs.starts[f]!;
        while (k < points.length - 1 && barbs.u[start + k]! < u - EPS) k++;
        const [a, b] = [barbPoints[start + k - 1]!, barbPoints[start + k]!];
        const share = (u - barbs.u[start + k - 1]!) / (barbs.u[start + k]! - barbs.u[start + k - 1]!);
        const middle: Vec3 = [a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1]), a[2] + share * (b[2] - a[2])];
        // Its foot is inside the barb, on the outer half of it.
        expect(norm(sub(foot, middle))).toBeLessThan(FIBER_R);
        expect(offAxis(foot)).toBeGreaterThan(offAxis(middle));
      }
    });
    expect(j).toBe(barbules.fiberCount);
  });

  it("of a twisted band, those on a strand low in its rope are caught there and not made: a third of them", () => {
    const { barbs, barbules } = build(BODIES[0]!).fibers;
    const all = fibersOf(barbs).reduce((sum, points) => sum + Math.floor(lengthOf(points) * 5.2), 0);
    // A strand is lower than a quarter of its rope's height for a third of each twist.
    expect(barbules.fiberCount / all).toBeGreaterThan(0.64);
    expect(barbules.fiberCount / all).toBeLessThan(0.71);
    const deepest = Math.max(...barbs.depth);
    for (let p = 0; p < barbules.pointCount; p += BARBULE_POINTS) expect(barbules.depth[p]!).toBeLessThan(0.87 * deepest);
  });

  it("are 0.14 to 0.6 mm long before they bend, more often short than long, thin, and point to both sides and both ways along the fiber, most of them back", () => {
    const { barbules } = build(BODIES[0]!).fibers;
    expect([BARBULE_LENGTH_MM[0], BARBULE_LENGTH_MM[1]]).toEqual([0.14, 0.6]);
    const lengths = fibersOf(barbules).map((points) => norm(sub(points[BARBULE_POINTS - 1]!, points[0]!)));
    // A bend may add or take a quarter of the length along each axis.
    expect(Math.min(...lengths)).toBeGreaterThan(0.14 * (1 - Math.sqrt(3) / 4));
    expect(Math.max(...lengths)).toBeLessThan(0.6 * (1 + Math.sqrt(3) / 4));
    const sorted = [...lengths].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]!).toBeLessThan((0.14 + 0.6) / 2);
    let [forward, rearward] = [0, 0];
    for (const points of fibersOf(barbules)) {
      const [foot, tip] = [points[0]!, points[BARBULE_POINTS - 1]!];
      // Round the body is the way the fiber goes, near enough, and along the axis is across it.
      if (foot[1] * tip[2] - foot[2] * tip[1] > 0) forward++;
      if (tip[0] > foot[0]) rearward++;
    }
    // Back along the fiber, toward the tip it is tied in by, and back toward where the step starts, which is the rear here.
    expect(forward / barbules.fiberCount).toBeGreaterThan(0.2);
    expect(forward / barbules.fiberCount).toBeLessThan(0.4);
    expect(rearward / barbules.fiberCount).toBeGreaterThan(0.6);
    expect(rearward / barbules.fiberCount).toBeLessThan(0.97);
    for (let p = 0; p < barbules.pointCount; p += BARBULE_POINTS) {
      expect(barbules.radii_mm[p]).toBe(Math.fround(BARBULE_RADIUS_MM));
      expect(barbules.radii_mm[p + BARBULE_POINTS - 1]!).toBeLessThan(BARBULE_RADIUS_MM / 2);
      expect([barbules.along[p], barbules.along[p + BARBULE_POINTS - 1]]).toEqual([0, 1]);
      expect(barbules.depth[p + BARBULE_POINTS - 1]).toBe(0);
    }
  });

  it("of a twisted band are swept back toward where the step starts, whichever way it is wound; of a flat one they lean to both sides alike", () => {
    /** The share of the barbules whose tip is nearer to the step's start than their foot. */
    const back = (case_: Body): number => {
      const tips = fibersOf(build(case_).fibers.barbules).map((points) => (points[BARBULE_POINTS - 1]![0] - points[0]![0]) * (case_.params.from - case_.params.to));
      return tips.filter((each) => each > 0).length / tips.length;
    };
    for (const case_ of [BODIES[0]!, BODIES[2]!, COUNTED]) expect(back(case_)).toBeGreaterThan(0.6);
    expect(Math.abs(back(BODIES[1]!) - 0.5)).toBeLessThan(0.1);
  });

  it("of a band with a count stand up as a twisted one's do, a fifth of them free, and of the same band without one they lie flat", () => {
    /** How far each barbule leans over to its side, in degrees, and how many there are on a millimetre of fiber. */
    const of = (params: Partial<FiberWrapParams>) => {
      const { barbs, barbules } = build(body("", hook, { to: 0.48, turns: 9, ...params })).fibers;
      // One that stands on a body leaves it, and one that lies on it does not: how far its tip is out over its foot, for its length.
      const rises = fibersOf(barbules).map((points) => (offAxis(points[BARBULE_POINTS - 1]!) - offAxis(points[0]!)) / norm(sub(points[BARBULE_POINTS - 1]!, points[0]!)));
      return { rise: rises.reduce((sum, each) => sum + each, 0) / rises.length, perMm: barbules.fiberCount / fibersOf(barbs).reduce((sum, points) => sum + lengthOf(points), 0) };
    };
    const [counted, flat, twisted] = [of({ count: 8 }), of({}), of({ twistFibers: true })];
    expect(counted.rise).toBeGreaterThan(0.95 * twisted.rise);
    expect(counted.rise).toBeGreaterThan(1.4 * flat.rise);
    expect(counted.perMm / flat.perMm).toBeCloseTo(0.2 / 0.13, 1);
  });

  it("stand in tufts, 1.7 to a turn, which the fibers of a rope share", () => {
    const { barbules, barbs } = build(BODIES[0]!).fibers;
    const barb = fiberOfBarbule({ barbs, barbules });
    // For each rope, the mean length in each tenth of a tuft along it. Where on the rope its tufts are full is its own.
    for (let rope = 0; rope < barbs.fiberCount / 3; rope++) {
      const bins = Array.from({ length: 10 }, () => [0, 0] as [sum: number, count: number]);
      fibersOf(barbules).forEach((points, j) => {
        if (Math.floor(barb[j]! / 3) !== rope) return;
        const tufts = 1.7 * 6 * barbules.u[BARBULE_POINTS * j]!;
        const bin = bins[Math.floor(10 * (tufts - Math.floor(tufts)))]!;
        bin[0] += lengthOf(points);
        bin[1]++;
      });
      const means = bins.map(([sum, count]) => sum / count);
      expect(Math.max(...means)).toBeGreaterThan(1.25 * Math.min(...means));
    }
  });

  it("a material without a density, or with 0, has none, and half the density half as many", () => {
    const library = withFibers({ bare: {}, none: { barbuleDensity: 0 }, half: { barbuleDensity: 0.25 } });
    const of = (material: string) => build(body("", hook, { material, twistFibers: true }), 4127, library).fibers;
    const full = build(BODIES[0]!).fibers;
    for (const id of ["bare", "none"]) {
      const { barbs, barbules } = of(id);
      expect([barbules.fiberCount, barbules.pointCount, Array.from(barbules.starts)]).toEqual([0, 0, [0]]);
      // The fibers themselves are the same.
      expect(barbs).toEqual(full.barbs);
    }
    expect(of("half").barbules.fiberCount / full.barbules.fiberCount).toBeCloseTo(0.5, 2);
  });
});

describe("a large step", () => {
  it("is thinned, and not refused: fewer barbules, and then fewer fibers", () => {
    const long = build(BODIES[3]!).fibers;
    expect(long.barbules.fiberCount).toBeGreaterThan(0.99 * MAX_BARBULES);
    expect(long.barbules.fiberCount).toBeLessThanOrEqual(MAX_BARBULES);
    // Evenly: every fiber has its share, by its length.
    const lengths = fibersOf(long.barbs).map(lengthOf);
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const counts = new Array<number>(long.barbs.fiberCount).fill(0);
    for (const f of fiberOfBarbule(long)) counts[f]!++;
    lengths.forEach((length, f) => expect(Math.abs(counts[f]! - (MAX_BARBULES * length) / total)).toBeLessThan(2));

    const many = build(body("", hook, { turns: 500, twistFibers: true })).fibers;
    expect(many.barbs.fiberCount).toBeLessThan(MIN_BAND_FIBERS);
    expect(many.barbs.pointCount - many.barbs.fiberCount).toBeLessThanOrEqual(MAX_BAND_SEGMENTS);
    const most = build(body("", hook, { turns: MAX_WRAP_TURNS, twistFibers: true })).fibers;
    expect(most.barbs.fiberCount).toBe(1);
    expect(most.barbules.fiberCount).toBeLessThanOrEqual(MAX_BARBULES);
    // A step that says how many is thinned too.
    const asked = build(body("", hook, { turns: 500, count: 8 })).fibers;
    expect(asked.barbs.fiberCount).toBeLessThan(8);
    expect(asked.barbs.pointCount - asked.barbs.fiberCount).toBeLessThanOrEqual(MAX_BAND_SEGMENTS);
  });
});

describe("the seed", () => {
  it("the same gives the same buffers, and another gives others", () => {
    const [once, twice, other] = [build(BODIES[0]!, 7).fibers, build(BODIES[0]!, 7).fibers, build(BODIES[0]!, 8).fibers];
    expect(twice).toEqual(once);
    expect(other.barbs.positions).not.toEqual(once.barbs.positions);
    expect(other.barbs.shade).not.toEqual(once.barbs.shade);
    expect(other.barbules.positions).not.toEqual(once.barbules.positions);
  });
});

describe("what is refused", () => {
  it("fibers with no thickness; the same with one are built", () => {
    // The library's own schema refuses it, so it can only reach here unparsed.
    const broken = (fiberRadius_mm: number): MaterialLibrary => ({ ...materials, broken: { ...materials[LIBRARY_FIBERS]!, fiberRadius_mm } as MaterialLibrary[string] });
    expect(() => build(body("", hook, { material: "broken" }), 0, broken(0))).toThrow("the material's fiberRadius_mm must be a number more than 0, got 0");
    expect(() => build(body("", hook, { material: "broken" }), 0, broken(Number.NaN))).toThrow("got NaN");
    expect(build(body("", hook, { material: "broken" }), 0, broken(0.04)).fibers.barbs.fiberCount).toBe(15);
  });
});
