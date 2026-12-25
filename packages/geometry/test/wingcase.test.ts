/**
 * The wing_case operation: where the case, the collar and the legs lie, what
 * is cut away, the poses it goes through on the way there, the herl it presses
 * down, the surface it leaves, its legs under the turns of a later step, and
 * each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings W1 to W8
 * in the header of wingcase.ts, not with the package's helpers. stack.test.ts
 * has what the step runner does with a wing case and what it refuses itself,
 * whip.test.ts whether anything shows through the turns that hold its legs, and
 * golden.test.ts its fingerprints.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  BARBULE_POINTS,
  bareRadiusProfile,
  buildArmature,
  COLLAR_TURNS,
  DEFAULT_ARCH,
  FROM_WITHIN,
  herlWrap,
  LEG_LENGTH,
  LEG_VARIES,
  pressedUnder,
  profileRadiusAt,
  stackSteps,
  threadWrap,
  tieIn,
  WING_DONE,
  wingCase,
  wingCaseAt,
  wingLineAt,
  type FiberBundle,
  type FiberSet,
  type RadiusProfile,
  type TieInParams,
  type TieInResult,
  type Vec3,
  type WingCaseParams,
  type WingCaseResult,
  type WingPose,
} from "../src/index";
import { LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_LEAD, materials, norm, nymph, NYMPH_FROM_TIPS, plasticTube, sub, vec, withFibers } from "./fixtures";

/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const FIBER_R = 0.04;
const THREAD = "thread_8_0_black";
const THREAD_W = 0.12;
const THREAD_T = 0.03;
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
/** The hook with thread over all of it: a level surface at 0.27 mm. */
const level = threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, hook, bareRadiusProfile(hook), 0, materials).over;
/** A surface that is another between two stations. */
const withBody = (from: number, to: number, r_mm: (station: number) => number, on = level): RadiusProfile => {
  const of = (radii: Float64Array) => radii.map((r, i) => (i / 255 >= from && i / 255 <= to ? r_mm(i / 255) : r));
  return { radii_mm: of(on.radii_mm), cornerRadii_mm: of(on.cornerRadii_mm) };
};

const TIED = 0.6;
const FRONT = 0.25;
const bunchOf = (changes: Partial<TieInParams> = {}, seed = 4127, library: MaterialLibrary = materials): TieInResult => tieIn({ material: LIBRARY_FIBERS, station: TIED, ...changes }, hook, level, seed, library, THREAD);
const bunch = bunchOf();
/** A body wound since, from the bunch to the front of the case: as thick all the way unless it is given another shape. */
const bodied = (r_mm: number | ((station: number) => number) = 0.7, on = bunch.over): RadiusProfile => withBody(FRONT, TIED, typeof r_mm === "number" ? () => r_mm : r_mm, on);
interface On {
  readonly under?: RadiusProfile;
  readonly tied?: TieInResult;
  readonly seed?: number;
  readonly library?: MaterialLibrary;
}
const asks = (changes: Partial<WingCaseParams> = {}): WingCaseParams => ({ tieIn: "bunch", from: TIED, to: FRONT, legsFromTips: 3, ...changes });
const fold = (changes: Partial<WingCaseParams> = {}, { under = bodied(), tied = bunch, seed = 4127, library = materials }: On = {}): WingCaseResult => wingCase(asks(changes), hook, under, seed, library, THREAD, tied);

/** The nymph as the step runner builds it: its thorax and its wing case. Its thorax is given with its herl as it was wound, and `tiedOff` is that herl under the turns that tie it off. Its thorax may be given another thickness, and it may be tied on another size of the hook. */
const nymphs = (seed?: number, { size = "14", thorax_mm = undefined as number | undefined, further = undefined as number | undefined } = {}) => {
  const own = NYMPH_FROM_TIPS;
  const pattern = structuredClone(seed === undefined ? own : { ...own, seed });
  for (const step of pattern.steps) if (thorax_mm !== undefined && step.op === "herl_wrap" && step.params.profile.type === "bulb") step.params.profile.rMax_mm = thorax_mm;
  // The bunch tied in further to the front, at the station given, with the body behind it and the thorax and its base in front, and its case arched by a quarter of the thorax.
  if (further !== undefined) {
    for (const step of pattern.steps) {
      if (step.op === "fiber_wrap" || step.op === "rib_helix") step.params.to = further;
      if (step.op === "tie_in" && step.id === "wingcase_tiein") step.params.station = further;
      if (step.op === "herl_wrap") step.params.from = further;
      if (step.op === "thread_wrap" && step.id === "thorax_base") step.params.to = further - 0.01;
      if (step.op === "wing_case") Object.assign(step.params, { from: further, arch: 0.25 });
    }
  }
  const on = buildArmature(nymph, size);
  const { steps, keepOuts } = stackSteps(pattern, on, materials);
  const at = (id: string) => steps[pattern.steps.findIndex((step) => step.id === id)]!;
  const [bead, tied, thorax, made] = [at("bead"), at("wingcase_tiein"), at("thorax"), at("wingcase")];
  if (bead.status !== "built" || bead.kind !== "bead") throw new Error("the nymph's bead is built");
  if (tied.status !== "built" || tied.kind !== "tie_in") throw new Error("the fibers of the nymph's wing case are tied in");
  if (thorax.status !== "built" || thorax.kind !== "shell" || !thorax.wound || !thorax.shell.fibers) throw new Error("the nymph's thorax is built");
  if (made.status !== "built" || made.kind !== "wing_case") throw new Error("the nymph's wing case is built");
  const whip = at("whip");
  if (whip.status !== "built" || whip.kind !== "whip") throw new Error("the nymph's whip finish is built");
  return { whip: whip.whip, tied: tied.tieIn, thorax: { ...thorax.shell, fibers: thorax.wound }, tiedOff: thorax.shell.fibers, made: made.wingCase, presses: made.presses, zone: on.tyingZone.length_mm, bead: keepOuts[0]!.rear! * on.tyingZone.length_mm, ball: { middle_mm: bead.bead.seat.frame.position[0]!, r_mm: Math.max(...bead.bead.over.radii_mm) } };
};
const whole = nymphs();

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
const surfaceAt = (surface: RadiusProfile, x: number): number => profileRadiusAt(surface, Math.min(1, Math.max(0, x / ZONE)));
/** The case's line, as places along the axis and out from it. */
const lineOf = ({ line_mm }: WingCaseResult): (readonly [number, number])[] => Array.from({ length: line_mm.length / 2 }, (_, k) => [line_mm[2 * k]!, line_mm[2 * k + 1]!] as const);
/** How high the case's line is over a place, on its way to the front. */
const caseAt = (result: WingCaseResult, x: number): number => {
  const line = lineOf(result);
  for (let k = line.length - 1; k > 0; k--) {
    const [[ax, ar], [bx, br]] = [line[k - 1]!, line[k]!];
    if (bx < ax && x <= ax && x >= bx) return ar + ((br - ar) * (ax - x)) / (ax - bx);
  }
  throw new Error(`the case does not go over ${x}`);
};
/**
 * How far the nearest place on any fiber's middle lies outside the surface the wing case was built on, in a pose: over all that is not under the thread, at its points and between them, and only behind a place if one is given.
 * Where the ground behind the station is hardly higher than the bind, as on the nymph, the bind ends at the station itself or less than a sample in front of it (tiein.ts, B3). The surface then has the thread's height up to the first sample past the station, and comes down to the ground over the one
 * after that. The fibers come out from under the thread there, so in that stretch, 0.06 mm on the nymph, they are under the thread's height, as they have to be: by 0.085 mm. It is not asked about. From its end on they are 0.11 mm clear.
 */
const clearIn = (made: WingCaseResult, tied: TieInResult, pose: WingPose, zone_mm = ZONE, behind_mm = 0): number => {
  const { fibers, spare } = wingCaseAt(made, pose);
  const written = Math.ceil(tied.span.to * 255);
  const behindBind = written / 255 >= tied.station ? (written + 1) / 255 : tied.station;
  let least = Infinity;
  for (const set of [fibers.barbs, spare.barbs]) {
    fibersOf(set).forEach((points) => {
      // What is under the thread stays where it was.
      const free = set === fibers.barbs ? points.slice(tied.leavesAt) : points;
      for (let k = 1; k < free.length; k++) {
        const [a, b] = [free[k - 1]!, free[k]!];
        for (const share of [0, 0.25, 0.5, 0.75]) {
          const x = a[0] + share * (b[0] - a[0]);
          if (x < behind_mm || x > zone_mm || (x > (tied.station - 1e-6) * zone_mm && x < behindBind * zone_mm)) continue;
          least = Math.min(least, Math.hypot(a[1] + share * (b[1] - a[1]), a[2] + share * (b[2] - a[2])) - profileRadiusAt(made.motion.under, x / zone_mm));
        }
      }
    });
  }
  return least;
};
/** The legs of a finished wing case: the part of each past the place it is held at, and the number of its fiber. */
const legsOf = (result: WingCaseResult) =>
  fibersOf(result.fibers.barbs).flatMap((points, j) => {
    const held = result.motion.heldAt[j]! - result.motion.starts[j]!;
    return points.length - 1 > held ? [{ j, points: points.slice(held) }] : [];
  });
const POSES: readonly WingPose[] = [
  ...[0, 0.05, 0.15, 0.3, 0.45, 0.6, 0.7, 0.8, 0.9, 1].map((far) => ({ fold: far, collar: 0, sweep: 0 })),
  { fold: 1, collar: 0.5, sweep: 0 },
  ...[0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((far) => ({ fold: 1, collar: 1, sweep: far })),
];

describe("the sets", () => {
  it("the nymph's: 12 fibers come forward, all of them end as legs, and what is cut away is every fiber's tip", () => {
    const { made, tied } = whole;
    expect([made.fibers.barbs.fiberCount, made.spare.barbs.fiberCount]).toEqual([12, 12]);
    expect(made.fibers.barbules.fiberCount + made.spare.barbules.fiberCount).toBe(tied.fibers.barbules.fiberCount);
    const legs = fibersOf(made.fibers.barbs).filter((points) => points.at(-1)![0] > 5);
    expect(legs).toHaveLength(12);
    expect(made.material).toBe(LIBRARY_FIBERS);
    for (const bundle of [made.fibers, made.spare]) {
      for (const set of [bundle.barbs, bundle.barbules]) {
        expect(set.starts).toHaveLength(set.fiberCount + 1);
        expect([set.positions.length / 3, set.radii_mm.length, set.u.length, set.along.length, set.shade.length, set.depth.length]).toEqual(Array(6).fill(set.pointCount));
        expect(set.positions.every(Number.isFinite)).toBe(true);
        expect(new Set(set.u)).toEqual(new Set([0]));
      }
    }
  });

  it("they are the bunch's own fibers: as thick, as light and as far along at each place as they were, and together as long", () => {
    // A short span, so that every leg has a tip to cut away too.
    const made = fold({ to: 0.45 }, { under: withBody(0.45, TIED, () => 0.6, bunch.over) });
    const { barbs, barbules } = bunch.fibers;
    expect([made.fibers.barbs.fiberCount, made.spare.barbs.fiberCount]).toEqual([10, 10]);
    let [longBefore, longAfter] = [0, 0];
    for (let j = 0; j < 10; j++) {
      const before = pointsOf(barbs, j);
      const parts = [made.fibers.barbs, made.spare.barbs].map((set) => ({ set, points: pointsOf(set, j) }));
      longBefore += lengthOf(before);
      longAfter += parts.reduce((sum, { points }) => sum + lengthOf(points), 0);
      expect(parts.reduce((sum, { points }) => sum + lengthOf(points), 0)).toBeCloseTo(lengthOf(before), 4);
      // The kept part ends where the spare one begins, and nothing is said twice or left out.
      const [kept, spare] = parts.map(({ set }) => [set.starts[j]!, set.starts[j + 1]! - 1] as const);
      expect(norm(sub(vec(made.fibers.barbs.positions, kept![1]), vec(made.spare.barbs.positions, spare![0])))).toBeLessThan(EPS);
      for (const key of ["along", "shade", "radii_mm"] as const) {
        expect(made.fibers.barbs[key][kept![0]]).toBe(barbs[key][barbs.starts[j]!]);
        expect(made.fibers.barbs[key][kept![1]]).toBe(made.spare.barbs[key][spare![0]]);
        expect(made.spare.barbs[key][spare![1]]).toBeCloseTo(barbs[key][barbs.starts[j + 1]! - 1]!, 6);
      }
    }
    expect(longAfter).toBeCloseTo(longBefore, 4);
    const shades = (set: FiberSet) => Array.from({ length: set.fiberCount }, (_, f) => set.shade[BARBULE_POINTS * f]!);
    expect([...shades(made.fibers.barbules), ...shades(made.spare.barbules)].sort()).toEqual(shades(barbules).sort());
  });
});

describe("W1: the span", () => {
  it("from is where the bunch was tied in: a little to either side of that is taken for it", () => {
    expect(FROM_WITHIN).toBe(0.01);
    const made = fold();
    expect(made.span.to).toBe(TIED);
    for (const from of [TIED - 0.0099, TIED + 0.0099]) {
      const other = fold({ from });
      expect(other.span).toEqual(made.span);
      expect(Buffer.from(other.fibers.barbs.positions.buffer).equals(Buffer.from(made.fibers.barbs.positions.buffer))).toBe(true);
    }
  });
});

describe("W2: the case", () => {
  it("each fiber stays in its own plane through the axis, side by side with the others, all the way to the collar", () => {
    const { fibers } = fold();
    fibersOf(fibers.barbs).forEach((points, j) => {
      const [s, c] = [Math.sin(bunch.around[j]!), Math.cos(bunch.around[j]!)];
      const over = points.filter(([x], k) => k >= bunch.leavesAt && x > FRONT * ZONE + 0.1 && points.slice(0, k).every((before) => before[0] > FRONT * ZONE + 0.1)).slice(0, 20);
      expect(over.length).toBeGreaterThan(10);
      for (const [, y, z] of over) {
        expect(z * c - y * s).toBeCloseTo(0, 5);
        expect(y * c + z * s).toBeGreaterThan(0);
      }
    });
  });

  it("stands over the body half way between the collar and the fold by the arch's share of the body's radius there, and by a quarter without one", () => {
    expect(DEFAULT_ARCH).toBe(0.25);
    const collar_mm = FRONT * ZONE + 2 * FIBER_R + 0.01 + 3 * THREAD_W;
    const half = (collar_mm + TIED * ZONE) / 2;
    for (const [arch, share] of [[undefined, 0.25], [0, 0], [0.1, 0.1], [0.6, 0.6], [1, 1]] as const) {
      const made = fold(arch === undefined ? {} : { arch });
      expect(caseAt(made, half)).toBeCloseTo(0.7 + FIBER_R + 0.7 * share, 3);
      // Less to either side, and on the body at the collar.
      expect(caseAt(made, collar_mm)).toBeCloseTo(0.7 + FIBER_R, 5);
      if (share > 0) for (const x of [collar_mm + 0.4, TIED * ZONE - 0.4]) expect(caseAt(made, x)).toBeLessThan(caseAt(made, half) - 0.2 * share);
    }
  });

  it("goes straight over a hollow, and lies on what stands out", () => {
    // Two humps with a hollow between them.
    const humps = (station: number): number => 0.6 + 0.35 * Math.max(0, 1 - Math.abs(station - 0.35) / 0.05) + 0.35 * Math.max(0, 1 - Math.abs(station - 0.53) / 0.05);
    const under = bodied(humps);
    const made = fold({ arch: 0 }, { under });
    const [front, rear] = [0.35 * ZONE, 0.53 * ZONE];
    for (const x of [front, rear]) expect(caseAt(made, x)).toBeCloseTo(0.95 + FIBER_R, 1);
    for (const share of [0.25, 0.5, 0.75]) {
      const x = front + (rear - front) * share;
      expect(caseAt(made, x)).toBeCloseTo(caseAt(made, front) + (caseAt(made, rear) - caseAt(made, front)) * share, 2);
      expect(caseAt(made, x)).toBeGreaterThan(surfaceAt(under, x) + FIBER_R + 0.2);
    }
  });

  it("turns back over itself round a tenth of a millimetre, or round more where the body begins higher than that", () => {
    const back = (under: RadiusProfile): number => Math.max(...lineOf(fold({}, { under })).map(([x]) => x)) - TIED * ZONE;
    // A body that begins no higher than the bunch leaves: 0.31 mm.
    expect(back(bodied((station) => Math.min(0.8, 0.27 + 4 * (TIED - station))))).toBeCloseTo(0.1, 2);
    // One that stands 0.43 mm over the fibers' place: a circle that comes back to the station over it is half that in radius.
    expect(back(bodied(0.7))).toBeCloseTo((0.7 - 0.27) / 2, 2);
    // Tied in at the end of a body the fibers come up to its edge at 45 degrees. The circle they go on in is larger, so that it still comes back to the station at the height of the body in front.
    const behind = withBody(TIED, 1, () => 0.5);
    const tied = tieIn({ material: LIBRARY_FIBERS, station: TIED }, hook, behind, 4127, materials, THREAD);
    const made = fold({}, { under: bodied(0.9, tied.over), tied });
    const line = lineOf(made);
    const rearmost = line.reduce((best, [x], k) => (x > line[best]![0] ? k : best), 0);
    const [up, r_mm] = [Math.SQRT1_2, (0.9 - 0.5) / Math.SQRT2];
    expect(line[rearmost]![0] - TIED * ZONE).toBeCloseTo(r_mm * (1 - up), 2);
    expect(Math.abs(caseAt(made, TIED * ZONE) - (0.9 + FIBER_R))).toBeLessThan(0.02);
  });

  it("the nymph's stands 0.08 mm over the thorax, which is 1.16 mm there, and is nowhere more than 1.33 mm out: under the bead's 1.4", () => {
    const { made, thorax } = whole;
    const half = (made.motion.collar_mm[1] + made.span.to * ZONE) / 2;
    expect(surfaceAt(thorax.over, half)).toBeCloseTo(1.164, 2);
    expect(caseAt(made, half) - FIBER_R - surfaceAt(thorax.over, half)).toBeCloseTo(0.082, 2);
    const [low, high] = [0, 1].map((side) => Math.max(...Array.from(made.over.radii_mm.slice(52), (r) => r)) + side * 0);
    expect(low).toBe(high);
    expect(high).toBeGreaterThan(1.3);
    expect(high).toBeLessThan(1.34);
    expect(high).toBeLessThan(whole.ball.r_mm);
  });
});

describe("W3: the collar", () => {
  it("is two turns of the thread in hand, touching, tight over the fibers and on the body beside them, a little more than a fiber behind the front of the case", () => {
    const { wrap, span, motion } = fold();
    expect(COLLAR_TURNS).toBe(2);
    expect(wrap.totalTurns).toBeCloseTo(2, 9);
    expect(span.from * ZONE).toBeCloseTo(FRONT * ZONE + 2 * FIBER_R + 0.01, 6);
    expect(span.from * ZONE).toBeCloseTo(motion.collar_mm[0], 9);
    // Two turns of thread cover one width more than they travel.
    expect(motion.collar_mm[1] - motion.collar_mm[0]).toBeCloseTo(3 * THREAD_W, 9);
    const along = Array.from({ length: wrap.geometry.vertexCount }, (_, v) => wrap.geometry.positions[3 * v]!);
    expect([Math.min(...along), Math.max(...along)]).toEqual([expect.closeTo(motion.collar_mm[0], 5), expect.closeTo(motion.collar_mm[1], 5)]);
    const heights = Array.from({ length: wrap.geometry.vertexCount }, (_, v) => offAxis(vec(wrap.geometry.positions, v)));
    expect(Math.max(...heights)).toBeCloseTo(0.7 + 2 * FIBER_R + THREAD_T, 5);
    expect(Math.min(...heights)).toBeCloseTo(0.7 + THREAD_T, 5);
  });

  it("begins and ends under the hook, where a tier's thread hangs, so that no end of it shows on the case", () => {
    const { wrap, motion } = fold();
    const { positions, vertexCount } = wrap.geometry;
    const points = Array.from({ length: vertexCount }, (_, v) => vec(positions, v));
    /** The mean of the places in its first and in its last cross-section: they come in the order it is wound in, from the rear to the front. */
    const middle = (some: readonly Vec3[]) => some.reduce(([x, y, z], at) => [x + at[0] / some.length, y + at[1] / some.length, z + at[2] / some.length] as const, [0, 0, 0] as const);
    for (const [end, x_mm] of [[points.slice(0, 4), motion.collar_mm[1] - THREAD_W / 2], [points.slice(-4), motion.collar_mm[0] + THREAD_W / 2]] as const) {
      const [x, y, z] = middle(end);
      expect(x).toBeCloseTo(x_mm, 1);
      expect(y).toBeLessThan(-0.6);
      expect(Math.abs(z)).toBeLessThan(0.1);
    }
    // On the top it covers its whole width: a turn on each side of the middle.
    const top = points.filter(([, y, z]) => y > 0 && Math.abs(z) < 0.1).map(([x]) => x);
    expect(Math.min(...top)).toBeLessThan(motion.collar_mm[0] + 0.07);
    expect(Math.max(...top)).toBeGreaterThan(motion.collar_mm[1] - 0.07);
  });

  it("is level on a body that goes down to the front, as high all along as the highest of what it lies on, so that no gap shows between its turns", () => {
    // Under the collar this body goes from 0.7 mm down to 0.52, which is 6 times the thread's thickness.
    const slopes = fold({}, { under: bodied((s) => Math.min(0.7, 0.7 - 0.5 * (2.96 + 0.36 - s * ZONE))) });
    const { wrap, over, motion } = slopes;
    const [front, rear] = motion.collar_mm;
    expect(surfaceAt(motion.under, rear) - surfaceAt(motion.under, front)).toBeGreaterThan(0.15);
    const highest = surfaceAt(motion.under, rear + ZONE / 255);
    const below = Array.from({ length: wrap.geometry.vertexCount }, (_, v) => vec(wrap.geometry.positions, v)).filter(([, y]) => y < -0.5);
    // Beside the fibers and below them each of its points is on that one round or a thread's thickness over it, at both its ends.
    for (const [x, y, z] of below) {
      const over_mm = Math.hypot(y, z) - highest;
      expect(Math.min(Math.abs(over_mm - THREAD_T), Math.abs(over_mm)), `at ${x}`).toBeLessThan(0.006);
    }
    // Half a turn on from the top, where it began, the front turn is half a width further back.
    expect(Math.min(...below.map(([x]) => x))).toBeLessThan(front + 0.07);
    for (let i = Math.ceil((front / ZONE) * 255); i / 255 < rear / ZONE; i++) expect(over.radii_mm[i]!).toBeCloseTo(highest + 2 * FIBER_R + THREAD_T, 2);
  });

  it("the fibers go under it on the body, and are held in the groove in front of it", () => {
    const { fibers, motion } = fold({ legsFromTips: 0 });
    for (const points of fibersOf(fibers.barbs)) {
      const end = points.at(-1)!;
      expect(end[0]).toBeCloseTo(FRONT * ZONE + FIBER_R + 0.005, 4);
      expect(offAxis(end)).toBeCloseTo(0.7 + FIBER_R, 5);
    }
    // At any arch: the thread holds them down from where it begins.
    for (const arch of [0, 0.25, 1]) {
      const made = fold({ arch });
      for (const share of [0, 0.25, 0.5, 0.75, 1]) expect(caseAt(made, motion.collar_mm[0] + (motion.collar_mm[1] - motion.collar_mm[0]) * share)).toBeCloseTo(0.7 + FIBER_R, 6);
    }
  });
});

describe("W4: the legs", () => {
  it("are the outermost fibers of the bunch, as many on each side as the step says, and none without a number", () => {
    for (const [legsFromTips, fibers] of [[undefined, []], [0, []], [1, [0, 9]], [3, [0, 1, 2, 7, 8, 9]], [5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]]] as const) {
      const params = asks();
      const made = wingCase(legsFromTips === undefined ? { tieIn: "bunch", from: params.from, to: params.to } : { ...params, legsFromTips }, hook, bodied(), 1, materials, THREAD, bunch);
      expect(legsOf(made).map(({ j }) => j)).toEqual(fibers);
    }
  });

  it("are 0.56 of the tying zone long from the collar, or up to 0.12 of that less, and never longer than what the fiber has left", () => {
    expect([LEG_LENGTH, LEG_VARIES]).toEqual([0.56, 0.12]);
    // The longest a leg may be is 6.44 mm. A span of 4 mm leaves the shortest of this bunch no more than that.
    const near = { ...asks(), to: 0.45 };
    const under = withBody(0.45, TIED, () => 0.6, bunch.over);
    let [shortest, longest] = [Infinity, 0];
    for (const seed of [0, 1, 2, 3, 4]) {
      const long = legsOf(wingCase(near, hook, under, seed, materials, THREAD, bunch)).map(({ points }) => lengthOf(points));
      expect(long).toHaveLength(6);
      [shortest, longest] = [Math.min(shortest, ...long), Math.max(longest, ...long)];
    }
    expect(longest).toBeLessThanOrEqual(LEG_LENGTH * ZONE + EPS);
    expect(longest).toBeGreaterThan(0.98 * LEG_LENGTH * ZONE);
    expect(shortest).toBeGreaterThan((1 - LEG_VARIES) * LEG_LENGTH * ZONE - EPS);
    expect(shortest).toBeLessThan((1 - 0.8 * LEG_VARIES) * LEG_LENGTH * ZONE);
    // The nymph's own are 5.9 to 6.4 mm long.
    const own = legsOf(whole.made).map(({ points }) => lengthOf(points));
    expect(Math.min(...own)).toBeCloseTo(5.93, 2);
    expect(Math.max(...own)).toBeCloseTo(6.41, 2);
    // With 8 mm of fiber, and most of it over the body, a leg is all that is left of its fiber, and only the four others have a tip to cut.
    const short = withFibers({ made: { fiberLength_mm: [8, 8] } });
    const tied = bunchOf({ material: "made" }, 1, short);
    const made = fold({}, { tied, library: short });
    expect(made.spare.barbs.fiberCount).toBe(4);
    expect(legsOf(made)).toHaveLength(6);
    for (const { j, points } of legsOf(made)) {
      expect(lengthOf(points)).toBeLessThan(3);
      expect(lengthOf(pointsOf(made.fibers.barbs, j))).toBeCloseTo(lengthOf(pointsOf(tied.fibers.barbs, j)), 4);
    }
  });

  it("go out to their own side and back along the body, outside of the collar and of the body, in a fan with its middle at about 45 degrees as it is seen from above", () => {
    for (const seed of [undefined, 1, 2, 99]) {
      const { made } = seed === undefined ? whole : nymphs(seed);
      const legs = legsOf(made);
      expect(legs).toHaveLength(12);
      /** How far from straight back each side's legs go, as they are seen from above, the outermost of the bunch first. */
      const fans: readonly [number[], number[]] = [[], []];
      for (const { j, points } of legs) {
        const side = j < 6 ? -1 : 1;
        const tip = points.at(-1)!;
        expect(Math.sign(tip[2])).toBe(side);
        // The tips lie beside the rear of the thorax and the front end of the abdomen, which begins 5.98 mm along the zone, more than twice as far out to the side as the thorax, and not under it.
        expect(tip[0]).toBeGreaterThan(4.6);
        expect(tip[0]).toBeLessThan(7);
        expect(side * tip[2]).toBeGreaterThan(3.1);
        const collar = points.findIndex((at, k) => k > 3 && at[0] > made.motion.collar_mm[0]);
        const angle = (Math.atan2(side * (tip[2] - points[collar]![2]), tip[0] - points[collar]![0]) * 180) / Math.PI;
        if (side < 0) fans[0].push(angle);
        else fans[1].unshift(angle);
        // Back all the way once they are out of the groove.
        for (let k = 1; k < points.length; k++) if (lengthOf(points.slice(0, k + 1)) > 1.2) expect(points[k]![0]).toBeGreaterThan(points[k - 1]![0]);
        for (const at of points.slice(1)) {
          const over_mm = at[0] >= made.motion.collar_mm[0] && at[0] <= made.motion.collar_mm[1] ? surfaceAt(made.wrap.over, at[0]) : 0;
          if (over_mm > 0) expect(offAxis(at)).toBeGreaterThan(over_mm + 0.1);
        }
      }
      for (const fan of fans) {
        expect(fan).toHaveLength(6);
        // From the collar to the tip the legs go out about as far as they go back, taken together.
        const mean = fan.reduce((sum, angle) => sum + angle, 0) / 6;
        expect(mean).toBeGreaterThan(41);
        expect(mean).toBeLessThan(47);
        // The outermost goes furthest out, and the innermost furthest back: they are not one behind another.
        expect(fan[0]!).toBeGreaterThan(49);
        expect(fan[0]!).toBeLessThan(57);
        expect(fan[5]!).toBeGreaterThan(32);
        expect(fan[5]!).toBeLessThan(39);
        for (const angle of fan.slice(1, 5)) {
          expect(angle).toBeGreaterThan(32);
          expect(angle).toBeLessThan(57);
        }
      }
    }
  });
});

describe("W4: what the legs go round", () => {
  it("a body behind the collar that is thicker than they are wide: they go over it, as long as they were", () => {
    const thin = withBody(0.45, TIED, () => 0.6, bunch.over);
    const thick = withBody(0.66, 1, () => 5, thin);
    const made = fold({ to: 0.45 }, { under: thick });
    let nearest = Infinity;
    for (const { points } of legsOf(made)) for (const at of points.slice(1)) nearest = Math.min(nearest, offAxis(at) - surfaceAt(made.motion.under, at[0]));
    expect(nearest).toBeGreaterThan(FIBER_R / 4 - 1e-3);
    // They do meet it: over the thin body behind it alone, one would go through.
    const free = legsOf(fold({ to: 0.45 }, { under: thin }));
    expect(Math.min(...free.flatMap(({ points }) => points.slice(1).map((at) => offAxis(at) - surfaceAt(thick, at[0]))))).toBeLessThan(-0.1);
    legsOf(made).forEach(({ points }, k) => expect(lengthOf(points)).toBeCloseTo(lengthOf(free[k]!.points), 4));
  });
});

describe("W5: the moves", () => {
  it("starts as the bunch was tied in, and ends as the finished wing case", () => {
    // The rule is that every point the fiber had is on the line it now has. How near, 1e-4 mm, is close to what the fibers give:
    // 0.2e-4 with the nymph's own seed, which is what is asked here, and 1.06e-4 and 1.14e-4 with the seeds 99 and 1234.
    const { made, tied } = whole;
    const start = wingCaseAt(made, { fold: 0, collar: 0, sweep: 0 });
    // What is cut away is read by the fiber's number below, which is right while every fiber has a tip that is cut, as all 12 have here.
    expect(start.spare.barbs.fiberCount).toBe(12);
    for (let j = 0; j < 12; j++) {
      const before = pointsOf(tied.fibers.barbs, j);
      const now = [...pointsOf(start.fibers.barbs, j), ...pointsOf(start.spare.barbs, j)];
      // Every point the fiber had is on the line it now has, but for those next to a new one.
      for (const at of before) {
        const nearest = Math.min(...now.slice(1).map((b, k) => {
          const [a, way] = [now[k]!, sub(b, now[k]!)];
          const long2 = way[0] ** 2 + way[1] ** 2 + way[2] ** 2;
          const share = long2 === 0 ? 0 : Math.min(1, Math.max(0, ((at[0] - a[0]) * way[0] + (at[1] - a[1]) * way[1] + (at[2] - a[2]) * way[2]) / long2));
          return norm(sub(at, [a[0] + share * way[0], a[1] + share * way[1], a[2] + share * way[2]]));
        }));
        expect(nearest).toBeLessThan(1e-4);
      }
    }
    // The barbules are where they were, though they are in another order: the ones that are kept come first.
    const tips = ({ barbules }: FiberBundle) => Array.from({ length: barbules.fiberCount }, (_, f) => vec(barbules.positions, BARBULE_POINTS * (f + 1) - 1));
    const key = ([x, y, z]: Vec3) => x + 3 * y + 7 * z;
    const [before, now] = [tips(tied.fibers), [...tips(start.fibers), ...tips(start.spare)]].map((all) => all.map(key).sort((a, b) => a - b));
    expect(Math.max(...before!.map((value, f) => Math.abs(value - now![f]!)))).toBeLessThan(1e-4);
    const end = wingCaseAt(made, WING_DONE);
    expect(Buffer.from(end.fibers.barbs.positions.buffer).equals(Buffer.from(made.fibers.barbs.positions.buffer))).toBe(true);
    expect(Buffer.from(end.fibers.barbules.positions.buffer).equals(Buffer.from(made.fibers.barbules.positions.buffer))).toBe(true);
  });

  it("where its fibers are can be asked for alone, and is where they are with their barbules, in every pose and under later turns", () => {
    const { made, whip } = whole;
    const asked: readonly { readonly pose: WingPose; readonly wound: number }[] = [...POSES.map((pose) => ({ pose, wound: 0 })), { pose: WING_DONE, wound: 0.6 }, { pose: WING_DONE, wound: 4 }];
    for (const { pose, wound } of asked) {
      const { fibers, spare } = wingCaseAt(made, pose, { by: whip, wound });
      const [line, places] = [wingLineAt(made, pose, { by: whip, wound }), [fibers.barbs.positions, spare.barbs.positions]];
      const inAll = (positions: Float32Array): string[] => Array.from({ length: positions.length / 3 }, (_, p) => positions.subarray(3 * p, 3 * p + 3).join());
      // The place a fiber is cut at is in both bundles, and once in the line.
      expect(new Set(inAll(line))).toEqual(new Set(places.flatMap(inAll)));
    }
  });

  it("the fibers lie deeper in the case as it comes down, each by as much as its own, and nowhere else", () => {
    const { made, tied } = whole;
    const at = (fold: number) => wingCaseAt(made, { fold, collar: 0, sweep: 0 });
    const start = at(0);
    // As they were tied in: crowded where they leave the body, and on their own from half a millimetre on.
    const sorted = (...sets: readonly FiberSet[]) => sets.flatMap(({ depth }) => Array.from(depth)).sort((a, b) => a - b);
    expect(sorted(start.fibers.barbules, start.spare.barbules)).toEqual(sorted(tied.fibers.barbules));
    /** The depths of one fiber's middle: at the points of the case where the bunch was no longer crowded, and at those past the collar. */
    const depthsOf = ({ fibers }: { readonly fibers: FiberBundle }, j: number) => {
      const { starts, depth, positions } = fibers.barbs;
      const [from, to, held] = [starts[j]!, starts[j + 1]!, starts[j]! + made.motion.heldAt[j]! - made.motion.starts[j]!];
      const inside = Array.from({ length: held - from + 1 }, (_, k) => from + k).filter((p) => start.fibers.barbs.depth[p] === 0);
      expect(inside.length).toBeGreaterThan(10);
      expect(positions.length).toBe(3 * depth.length);
      return { inside: inside.map((p) => depth[p]!), past: Array.from(depth.subarray(held + 1, to)) };
    };
    const [half, end] = [at(0.5), at(1)];
    const own = Array.from({ length: 12 }, (_, j) => {
      const [first, middle, last] = [start, half, end].map((each) => depthsOf(each, j)) as [ReturnType<typeof depthsOf>, ReturnType<typeof depthsOf>, ReturnType<typeof depthsOf>];
      const deep = last.inside[0]!;
      expect(first.inside.every((value) => value === 0)).toBe(true);
      expect(last.inside.every((value) => value === deep)).toBe(true);
      for (const value of middle.inside) expect(value).toBeCloseTo(deep / 2, 6);
      // A leg is out in the light, past the collar.
      expect([...first.past, ...last.past].every((value) => value === 0)).toBe(true);
      return deep;
    });
    // One dark sheet: packed as they are they lie nearly as deep as the core of a bunch does, which is 1.
    expect(Math.min(...own)).toBeGreaterThanOrEqual(0.85);
    expect(Math.max(...own)).toBeLessThanOrEqual(1);
    expect(Math.max(...own) - Math.min(...own)).toBeGreaterThan(0.08);
    expect(new Set(own).size).toBe(12);
    // Their barbules lie as deep, and what is cut away is as it was, but for the end it is held by.
    expect(Math.max(...end.fibers.barbules.depth)).toBeCloseTo(Math.max(...own), 6);
    const { starts, depth } = end.spare.barbs;
    expect(Array.from(depth).every((value, p) => starts.includes(p) || value === start.spare.barbs.depth[p])).toBe(true);
  });

  it("no piece of a fiber is longer or shorter in one pose than in another", () => {
    const { made } = whole;
    const pieces = ({ fibers, spare }: { fibers: FiberBundle; spare: FiberBundle }) => [fibers.barbs, spare.barbs].flatMap((set) => fibersOf(set).flatMap((points) => points.slice(1).map((point, k) => norm(sub(point, points[k]!)))));
    const first = pieces(made);
    let worst = 0;
    for (const pose of POSES) pieces(wingCaseAt(made, pose)).forEach((long, k) => (worst = Math.max(worst, Math.abs(long - first[k]!))));
    // Two float32 numbers' last digits: a millionth of a millimetre or so, where the specification lets a fiber be 2 percent out.
    expect(worst).toBeLessThan(5e-6);
  });

  it.each([undefined, 1, 99])("on the nymph no fiber's middle goes into the body or the bead's place in any pose, and no barbule (seed %s)", (seed) => {
    const { made, tied } = seed === undefined ? whole : nymphs(seed);
    const { under } = made.motion;
    let [barbs, barbules] = [Infinity, Infinity];
    for (const pose of POSES) {
      barbs = Math.min(barbs, clearIn(made, tied, pose));
      const { fibers, spare } = wingCaseAt(made, pose);
      for (const bundle of [fibers, spare]) {
        for (let p = 0; p < bundle.barbules.pointCount; p++) {
          const at = vec(bundle.barbules.positions, p);
          if (pose.fold > 0 && at[0] >= 0 && at[0] <= ZONE) barbules = Math.min(barbules, offAxis(at) - surfaceAt(under, at[0]));
        }
      }
    }
    expect(barbs).toBeGreaterThan(FIBER_R / 4 - 1e-3);
    expect(barbules).toBeGreaterThan(-EPS);
  });

  it.each([
    ["on size 16", { size: "16" }],
    ["with a thorax of 1.2 mm", { thorax_mm: 1.2 }],
    ["with its bunch tied in at 0.395 and a thorax of 1.25 mm", { thorax_mm: 1.25, further: 0.395 }],
    ["on size 16 with its bunch tied in at 0.395 and a thorax of 1.2 mm", { size: "16", thorax_mm: 1.2, further: 0.395 }],
  ] as const)("the case's line goes to the front all the way from the fold, and the bunch swings over the fly and not under it: the nymph %s", (_, changes) => {
    // With the bunch tied in at 0.395 a sample of the body lies nearer to the station than the end of the fold's circle does: 0.03 and 0.04 mm in front of it on the two sizes, and the circle ends 0.07 in front. Pulled over it in the wrong order, the case went a hair back to the rear, and the bunch right round the hook.
    const { made, tied, zone } = nymphs(undefined, changes);
    const line = lineOf(made);
    const rearmost = line.reduce((best, [x], k) => (x > line[best]![0] ? k : best), 0);
    for (let k = rearmost + 1; k < line.length; k++) expect(line[k]![0], `point ${k} of the line`).toBeLessThan(line[k - 1]![0]);
    let before = -Infinity;
    for (let far = 0; far <= 1; far += 1 / 16) {
      const pose = { fold: far, collar: 0, sweep: 0 };
      expect(clearIn(made, tied, pose, zone), `at ${far}`).toBeGreaterThan(FIBER_R / 4 - 1e-3);
      const tip = pointsOf(wingCaseAt(made, pose).spare.barbs, 4).at(-1)!;
      expect(tip[1], `the tip at ${far}`).toBeGreaterThan(2);
      // Over to the front, and there it is drawn down into the groove, with the tips left standing.
      if (far <= 0.6) expect(-tip[0], `the tip at ${far}`).toBeGreaterThan(before);
      else expect(tip[0], `the tip at ${far}`).toBeLessThan(0);
      before = -tip[0];
    }
  });

  it("rises from the first moment, over a body no higher than the bunch too, and is never let down on what is behind it", () => {
    for (const under of [bunch.over, bodied(0.35), bodied(0.7)]) {
      const made = fold({}, { under });
      const tips = (far: number): number[] => fibersOf(wingCaseAt(made, { fold: far, collar: 0, sweep: 0 }).spare.barbs).map((points) => points.at(-1)![1]);
      let before = tips(0);
      for (const far of [0.01, 0.02, 0.04, 0.06, 0.08, 0.1]) {
        const now = tips(far);
        now.forEach((y, j) => expect(y, `fiber ${j} at ${far}`).toBeGreaterThan(before[j]! - 1e-6));
        expect(clearIn(made, bunch, { fold: far, collar: 0, sweep: 0 }, ZONE, TIED * ZONE + 0.05), `at ${far}`).toBeGreaterThan(FIBER_R / 4 - 1e-3);
        before = now;
      }
      expect(before[0]! - tips(0)[0]!).toBeGreaterThan(1);
    }
  });

  it("the barbules go with the fibers they stand on, at every pose", () => {
    const { made } = whole;
    for (const pose of [{ fold: 0.3, collar: 0, sweep: 0 }, { fold: 1, collar: 1, sweep: 0.4 }, WING_DONE]) {
      const { fibers, spare } = wingCaseAt(made, pose);
      for (const { barbs, barbules } of [fibers, spare]) {
        const lines = fibersOf(barbs).flatMap((points) => points.slice(1).map((b, k) => [points[k]!, sub(b, points[k]!)] as const));
        let furthest = 0;
        // Every eleventh is enough: they are in the fibers' order.
        for (let f = 0; f < barbules.fiberCount; f += 11) {
          const root = vec(barbules.positions, BARBULE_POINTS * f);
          let nearest = Infinity;
          for (const [a, way] of lines) {
            const [x, y, z] = [root[0] - a[0], root[1] - a[1], root[2] - a[2]];
            const share = Math.min(1, Math.max(0, (x * way[0] + y * way[1] + z * way[2]) / (way[0] * way[0] + way[1] * way[1] + way[2] * way[2])));
            nearest = Math.min(nearest, Math.hypot(x - share * way[0], y - share * way[1], z - share * way[2]));
          }
          furthest = Math.max(furthest, nearest);
        }
        // On it, or as far aside as the collar and the body press what lies between them.
        expect(furthest).toBeLessThan(2 * FIBER_R);
      }
    }
  });

  it("folds from the place it was tied in forward: what lies down stays, and the rest swings over the top", () => {
    const { made } = whole;
    const tipOf = (far: number): Vec3 => pointsOf(wingCaseAt(made, { fold: far, collar: 0, sweep: 0 }).spare.barbs, 4).at(-1)!;
    const tips = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7, 1].map(tipOf);
    // From behind the bunch to in front of it, and highest on the way.
    expect(tips[0]![0]).toBeGreaterThan(12);
    expect(tips.at(-1)![0]).toBeLessThan(0);
    for (let k = 1; k < 7; k++) expect(tips[k]![0]).toBeLessThan(tips[k - 1]![0]);
    expect(Math.max(...tips.map(([, y]) => y))).toBeGreaterThan(8);
    expect(tips.at(-1)![1]).toBeLessThan(8);
    // At the end the tips stand up and forward in front of the collar: legs and the rest alike.
    const { fibers, spare } = wingCaseAt(made, { fold: 1, collar: 1, sweep: 0 });
    for (const points of [...fibersOf(fibers.barbs).slice(0, 3), ...fibersOf(spare.barbs)]) {
      expect(points.at(-1)![0]).toBeLessThan(made.motion.collar_mm[0]);
      expect(points.at(-1)![1]).toBeGreaterThan(1.6);
    }
  });

  it("is pulled over nearly straight, as if held by its tips: they trail behind by 10 to 20 degrees and no more", () => {
    const { made } = whole;
    /** The way a fiber that is cut goes at its middle and at its tip, beside the way it goes 6 mm from its tip, in degrees, as it is seen from the side. */
    const bends = (far: number): { readonly middle: number; readonly tip: number } => {
      const { fibers, spare } = wingCaseAt(made, { fold: far, collar: 0, sweep: 0 });
      const points = [...pointsOf(fibers.barbs, 4), ...pointsOf(spare.barbs, 4).slice(1)];
      const angle = (left_mm: number) => {
        let k = points.length - 1;
        for (let left = left_mm; left > 0 && k > 1; k--) left -= norm(sub(points[k]!, points[k - 1]!));
        const [x, y] = sub(points[k]!, points[k - 1]!);
        return (Math.atan2(y, x) * 180) / Math.PI;
      };
      return { middle: angle(3) - angle(6), tip: angle(0) - angle(6) };
    };
    const [before, half] = [bends(0), bends(0.45)];
    // The bunch goes round from the rear up and over to the front, so what is behind points further to the rear: at a smaller angle.
    expect(half.tip - before.tip).toBeLessThan(-8);
    expect(half.tip - before.tip).toBeGreaterThan(-20);
    expect(half.middle - before.middle).toBeLessThan(-1);
    expect(half.middle - before.middle).toBeGreaterThan(half.tip - before.tip);
    // It is 11.13 mm long from 0.87 mm over the axis, so standing straight up it would reach 12.0. It leans a little to the rear where it leaves.
    const highest = Math.max(...[0.3, 0.35, 0.4, 0.45, 0.5, 0.55].map((far) => Math.max(...pointsOf(wingCaseAt(made, { fold: far, collar: 0, sweep: 0 }).spare.barbs, 4).map(([, y]) => y))));
    expect(highest).toBeGreaterThan(10.9);
    expect(highest).toBeLessThan(11.85);
  });

  it("goes smoothly: no point goes further in a hundredth of a move than the tip of a bunch that turns right round", () => {
    const { made } = whole;
    let most = 0;
    for (const [move, from] of [["fold", 0.05], ["fold", 0.3], ["fold", 0.6], ["fold", 0.75], ["fold", 0.98], ["sweep", 0.01], ["sweep", 0.5], ["sweep", 0.98]] as const) {
      const at = (far: number) => wingCaseAt(made, move === "fold" ? { fold: far, collar: 0, sweep: 0 } : { fold: 1, collar: 1, sweep: far });
      const [a, b] = [at(from), at(from + 0.01)];
      for (const part of ["fibers", "spare"] as const) {
        for (const set of ["barbs", "barbules"] as const) {
          for (let p = 0; p < a[part][set].pointCount; p++) most = Math.max(most, norm(sub(vec(b[part][set].positions, p), vec(a[part][set].positions, p))));
        }
      }
    }
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThan(0.6);
  });
});

describe("W6: the herl under it", () => {
  // The herl as it was wound. The turns that tie the thorax off have pressed the most of what is under the collar already, and what they leave to press is asked about last.
  const { made, thorax, tiedOff } = whole;
  const pressed = pressedUnder(made, thorax.fibers, WING_DONE);

  it("is the herl it was given, in the same number of points and as thick, with only other places and depths", () => {
    let stood = 0;
    for (const set of ["barbs", "barbules"] as const) {
      const [before, after] = [thorax.fibers[set], pressed[set]];
      for (const key of ["starts", "radii_mm", "u", "along", "shade"] as const) expect(Buffer.from(after[key].buffer).equals(Buffer.from(before[key].buffer))).toBe(true);
      for (let p = 0; p < before.pointCount; p++) {
        // Pressed straight in toward the axis, and never out or along it. Only what lay over the bead's edge in front of the collar is stood up behind that edge.
        if (after.positions[3 * p] !== before.positions[3 * p]) {
          expect(p % BARBULE_POINTS).toBeGreaterThan(0);
          expect(before.positions[3 * p]!).toBeLessThan(made.motion.collar_mm[0]);
          expect(after.positions[3 * p]!).toBeGreaterThan(before.positions[3 * p]!);
          expect(after.positions[3 * p]!).toBeLessThan(made.motion.collar_mm[0]);
          stood++;
        }
        expect(offAxis(vec(after.positions, p))).toBeLessThan(offAxis(vec(before.positions, p)) + EPS);
        expect(after.depth[p]!).toBeGreaterThanOrEqual(before.depth[p]!);
      }
    }
    expect(stood).toBeGreaterThan(0);
    expect(stood).toBeLessThan(200);
  });

  it("no barbule goes through the bead: not of the herl as it was wound or pressed, and not of the case and its legs", () => {
    // The bead as it is, a ball with a hollow end, and not the surface's samples of it.
    const { middle_mm, r_mm: R } = whole.ball;
    const through = ({ barbules }: FiberBundle): number => {
      let crossing = 0;
      for (let f = 0; f < barbules.fiberCount; f++) {
        let entered = false;
        for (let p = BARBULE_POINTS * f + 1; p < BARBULE_POINTS * (f + 1); p++) {
          const [a, b] = [vec(barbules.positions, p - 1), vec(barbules.positions, p)];
          for (let k = 0; k <= 10; k++) {
            const [x, y, z] = [0, 1, 2].map((axis) => a[axis]! + (k / 10) * (b[axis]! - a[axis]!)) as unknown as Vec3;
            const inside = x < whole.bead - 1e-3 && Math.hypot(x - middle_mm, y, z) < R - 1e-3;
            if (entered && !inside && Math.hypot(x - middle_mm, y, z) > R + 5e-3) {
              crossing++;
              entered = false;
            }
            if (inside) entered = true;
          }
        }
      }
      return crossing;
    };
    expect(through(thorax.fibers)).toBe(0);
    expect(through(tiedOff)).toBe(0);
    expect(through(pressed)).toBe(0);
    expect(through(made.fibers)).toBe(0);
    for (const pose of [{ fold: 0.5, collar: 0, sweep: 0 }, { fold: 1, collar: 0, sweep: 0 }, { fold: 1, collar: 1, sweep: 0.4 }]) {
      const { fibers, spare } = wingCaseAt(made, pose);
      for (const bundle of [fibers, spare, pressedUnder(made, thorax.fibers, pose), pressedUnder(made, tiedOff, pose)]) expect(through(bundle), JSON.stringify(pose)).toBe(0);
    }
  });

  it("no point of it is over the case, and none is pressed into the body: 700 were over it", () => {
    const spread = Math.abs(whole.tied.around[0]!);
    const overCase = ({ barbules }: FiberBundle): number => {
      let over = 0;
      for (let p = 0; p < barbules.pointCount; p++) {
        const at = vec(barbules.positions, p);
        if (at[0] < made.motion.collar_mm[0] || at[0] > made.span.to * ZONE || Math.abs(Math.atan2(at[2], at[1])) > spread) continue;
        if (offAxis(at) > caseAt(made, at[0]) + EPS) over++;
      }
      return over;
    };
    expect(overCase(thorax.fibers)).toBeGreaterThan(400);
    expect(overCase(pressed)).toBe(0);
    let least = Infinity;
    for (let p = 0; p < pressed.barbules.pointCount; p++) {
      const at = vec(pressed.barbules.positions, p);
      if (p % BARBULE_POINTS > 0 && at[0] >= made.motion.collar_mm[1] + 0.4 && at[0] <= ZONE) least = Math.min(least, offAxis(at) - surfaceAt(thorax.over, at[0]));
    }
    expect(least).toBeGreaterThan(-1e-5);
  });

  it("in the groove in front of the collar it stands no higher than the fibers that are held there", () => {
    // On a body that goes on in front of the case.
    const herl = herlWrap({ material: LIBRARY_HERL, from: TIED, to: 0.15, turns: 7, profile: { type: "bulb", rMax_mm: 1 } }, hook, bunch.over, 5, materials);
    const made = fold({ arch: 0 }, { under: herl.over });
    const [groove_mm, held_mm] = lineOf(made).at(-1)!;
    const highest = ({ barbules }: FiberBundle): number => {
      let most = 0;
      for (let p = 0; p < barbules.pointCount; p++) {
        const at = vec(barbules.positions, p);
        if (at[0] > groove_mm - FIBER_R && at[0] < made.motion.collar_mm[0] && Math.abs(Math.atan2(at[2], at[1])) < bunch.around[9]!) most = Math.max(most, offAxis(at));
      }
      return most;
    };
    expect(highest(herl.fibers!)).toBeGreaterThan(held_mm + 0.2);
    expect(highest(pressedUnder(made, herl.fibers!, WING_DONE))).toBeLessThan(held_mm);
    // Until the fibers are drawn down there nothing holds it: it is the herl as it was wound.
    for (const far of [0, 0.2, 0.5]) {
      const { positions } = pressedUnder(made, herl.fibers!, { fold: far, collar: 0, sweep: 0 }).barbules;
      let moved = 0;
      for (let p = 0; p < positions.length; p += 3) if (positions[p]! < made.motion.collar_mm[0] && positions[p + 1] !== herl.fibers!.barbules.positions[p + 1]) moved++;
      expect(moved, `at ${far}`).toBe(0);
    }
  });

  it("a case of one fiber presses down what is under it, and nothing on the other side of the body", () => {
    const herl = herlWrap({ material: LIBRARY_HERL, from: TIED, to: FRONT, turns: 6, profile: { type: "bulb", rMax_mm: 1 } }, hook, bunch.over, 5, materials);
    const one = fold({ legsFromTips: 0 }, { under: herl.over, tied: bunchOf({ count: 1 }) });
    const after = pressedUnder(one, herl.fibers!, WING_DONE);
    let [above, below] = [0, 0];
    for (let p = 0; p < after.barbules.pointCount; p++) {
      const at = vec(herl.fibers!.barbules.positions, p);
      if (at[0] < one.motion.collar_mm[1] + 0.4 || norm(sub(vec(after.barbules.positions, p), at)) < EPS) continue;
      if (at[1] > 0) above++;
      else below++;
    }
    expect(above).toBeGreaterThan(20);
    expect(below).toBe(0);
  });

  it("under the thorax it stands as it did", () => {
    let below = 0;
    for (let p = 0; p < pressed.barbules.pointCount; p++) {
      const [before, after] = [vec(thorax.fibers.barbules.positions, p), vec(pressed.barbules.positions, p)];
      if (before[1] > 0 || before[0] < made.motion.collar_mm[1] + 0.4) continue;
      below++;
      expect(after).toEqual(before);
    }
    expect(below).toBeGreaterThan(4000);
  });

  it("is as it was while the bunch still lies behind it, and goes down on the way: under the case as that comes, and round the body as the collar is wound", () => {
    const at = (pose: WingPose) => pressedUnder(made, thorax.fibers, pose);
    const same = (a: FiberBundle, b: FiberBundle) => Buffer.from(a.barbules.positions.buffer).equals(Buffer.from(b.barbules.positions.buffer));
    expect(same(at({ fold: 0, collar: 0, sweep: 0 }), thorax.fibers)).toBe(true);
    const moved = (bundle: FiberBundle): number => bundle.barbules.positions.reduce((sum, value, i) => sum + (value === thorax.fibers.barbules.positions[i] ? 0 : 1), 0);
    const counts = [{ fold: 0.4, collar: 0, sweep: 0 }, { fold: 0.7, collar: 0, sweep: 0 }, { fold: 1, collar: 0, sweep: 0 }, { fold: 1, collar: 0.5, sweep: 0 }, { fold: 1, collar: 1, sweep: 0 }].map((pose) => moved(at(pose)));
    for (let k = 1; k < counts.length; k++) expect(counts[k]).toBeGreaterThan(counts[k - 1]!);
    // The legs press nothing.
    expect(same(at({ fold: 1, collar: 1, sweep: 0 }), pressed)).toBe(true);
    // The runner's own is made from the herl as the thorax's tie-off left it. That is nowhere higher than this one.
    expect(whole.presses.map(({ step }) => step)).toEqual([NYMPH_FROM_TIPS.steps.findIndex(({ id }) => id === "thorax")]);
    const own = whole.presses[0]!.fibers;
    expect(same(own, pressedUnder(made, tiedOff, WING_DONE))).toBe(true);
    for (let p = 0; p < own.barbules.pointCount; p++) expect(offAxis(vec(own.barbules.positions, p))).toBeLessThan(offAxis(vec(pressed.barbules.positions, p)) + EPS);
  });
});

describe("W7: what it leaves", () => {
  it("holds the case and the collar all the way round, nothing of the legs, and in front of the collar and behind the fold what was there", () => {
    const under = bodied();
    const made = fold({}, { under });
    const { over, motion } = made;
    let behind = 0;
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * ZONE;
      expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
      if (x < motion.collar_mm[0] - ZONE / 255 || x > TIED * ZONE + 0.3) {
        expect(over.radii_mm[i]).toBe(under.radii_mm[i]);
        behind++;
      } else if (x > motion.collar_mm[0] && x < motion.collar_mm[1]) expect(over.radii_mm[i]).toBeCloseTo(0.7 + 2 * FIBER_R + THREAD_T, 6);
      else if (x > motion.collar_mm[1] + 0.05 && x < TIED * ZONE) expect(over.radii_mm[i]).toBeGreaterThan(caseAt(made, x) + FIBER_R - 1e-6);
    }
    expect(behind).toBeGreaterThan(150);
    // The legs stand further out than that, and it is the same without them.
    const legs = fibersOf(made.fibers.barbs)[0]!.slice(made.motion.heldAt[0]!);
    expect(Math.max(...legs.map((at) => offAxis(at) - surfaceAt(over, at[0])))).toBeGreaterThan(0.5);
    expect(fold({ legsFromTips: 0 }, { under }).over).toEqual(over);
  });

  it("on a tube, where the surface's samples are further apart than the groove is wide, nothing in front of the case changes either", () => {
    const g = buildArmature(plasticTube, "25mm");
    const bare = bareRadiusProfile(g);
    const thread = threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, g, bare, 0, materials).over;
    const tied = tieIn({ material: LIBRARY_FIBERS, station: 0.4 }, g, thread, 0, materials, THREAD);
    for (const to of [51 / 255, 51.5 / 255]) {
      const { over } = wingCase({ tieIn: "bunch", from: 0.4, to }, g, tied.over, 0, materials, THREAD, tied);
      for (let i = 0; i / 255 <= to; i++) expect(over.radii_mm[i]).toBe(tied.over.radii_mm[i]);
      expect(over.radii_mm[54]).toBeGreaterThan(tied.over.radii_mm[54]!);
    }
  });

  it("the nymph's leaves the bead and its place alone, so a head can still be tied behind it", () => {
    const { made, thorax, bead } = whole;
    for (let i = 0; i <= Math.round((bead / ZONE) * 255); i++) expect(made.over.radii_mm[i]).toBe(thorax.over.radii_mm[i]);
    expect(made.motion.collar_mm[0]).toBeGreaterThan(bead + 2 * FIBER_R);
  });
});

describe("W8: under later turns", () => {
  const { made, whip } = whole;
  const heldAt = (wound: number) => wingCaseAt(made, WING_DONE, { by: whip, wound });
  /** The number of the first point of each leg past the place the collar holds it at, and of its last. */
  const legs = Array.from(made.motion.heldAt).flatMap((held, j) => (made.motion.cutAt[j]! > held ? [{ j, from: held - made.motion.starts[j]!, to: made.motion.cutAt[j]! - made.motion.starts[j]! }] : []));
  const MOMENTS = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.5, 2, 2.5, 3, 4];

  it("with none of the turns on, it is the finished wing case, byte for byte", () => {
    const before = wingCaseAt(made, WING_DONE);
    const none = heldAt(0);
    for (const [a, b] of [[before.fibers, none.fibers], [before.spare, none.spare]] as const) {
      for (const which of ["barbs", "barbules"] as const) for (const key of ["positions", "depth", "radii_mm"] as const) expect(a[which][key]).toEqual(b[which][key]);
    }
    expect(legs).toHaveLength(12);
  });

  it("only the legs go down: the case, what the collar holds and what is cut away stay as they are, and every piece of a leg is as long as it was", () => {
    const swept = made.fibers.barbs;
    const lengths = (set: FiberSet) => fibersOf(set).map((points) => points.slice(1).map((point, k) => norm(sub(point, points[k]!))));
    const long = lengths(swept);
    for (const wound of MOMENTS) {
      const { fibers, spare } = heldAt(wound);
      fibersOf(fibers.barbs).forEach((points, j) => {
        const from = made.motion.heldAt[j]! - made.motion.starts[j]!;
        expect(points.slice(0, from + 1)).toEqual(pointsOf(swept, j).slice(0, from + 1));
      });
      expect(spare.barbs.radii_mm).toEqual(made.spare.barbs.radii_mm);
      lengths(fibers.barbs).forEach((own, j) => own.forEach((piece, k) => expect(Math.abs(piece - long[j]![k]!)).toBeLessThan(5 * EPS)));
    }
  });

  it("each is down when the thread first comes to it, those on the tier's side first and then over the top, and not before 0.4 of a turn ahead of that", () => {
    /** When the thread first comes over a leg's way under the first turn, which lies at the rear edge of the band: it begins under the hook and goes up on the tier's side. */
    const comesAt = legs.map(({ j, from, to }) => {
      const points = pointsOf(heldAt(1).fibers.barbs, j).slice(from, to + 1);
      const closely = points.slice(1).flatMap((b, k) => Array.from({ length: 50 }, (_, i) => points[k]!.map((at, axis) => at + ((b[axis]! - at) * i) / 50) as unknown as Vec3));
      const under = closely.filter(([x]) => x > whip.band_mm[1] - THREAD_W && x < whip.band_mm[1]);
      return Math.min(...under.map(([, y, z]) => (Math.atan2(z, y) / (2 * Math.PI) + 1.5) % 1));
    });
    legs.forEach(({ j, to }, k) => {
      const tierSide = pointsOf(made.fibers.barbs, j)[to]![2] < 0;
      expect(comesAt[k]!).toBeGreaterThan(tierSide ? 0.25 : 0.5);
      expect(comesAt[k]!).toBeLessThan(tierSide ? 0.5 : 0.75);
    });
    legs.forEach(({ j }, k) => {
      const at = (wound: number) => pointsOf(heldAt(wound).fibers.barbs, j);
      const passes = comesAt[k]!;
      // One the thread comes to sooner than that begins with it.
      expect(at(Math.max(0, passes - 0.41))).toEqual(pointsOf(made.fibers.barbs, j));
      expect(at(Math.max(0.01, passes - 0.37))).not.toEqual(pointsOf(made.fibers.barbs, j));
      // Down, it moves no more: the first turn holds it where it leaves the thread for good, and those that follow lie in front of that.
      const then = at(passes + 0.02);
      expect(then).toEqual(at(whip.turns));
      expect(then).not.toEqual(pointsOf(made.fibers.barbs, j));
    });
  });

  it("goes back under the thread, on what the thread lies on, and comes out from the band's rear edge, where the first turn lies, however many are on", () => {
    const edge = whip.band_mm[1];
    for (const wound of [1, 1.5, 2.5, 3.5, 4]) {
      for (const { j, from, to } of legs) {
        const points = pointsOf(heldAt(wound).fibers.barbs, j).slice(from, to + 1);
        const out = points.findIndex(([x]) => x > edge);
        // Up to there it lies on the collar, a fiber's radius up, and it does not turn back.
        for (const point of points.slice(0, out)) expect(offAxis(point)).toBeLessThan(whip.level_mm + FIBER_R + EPS);
        points.slice(1, out + 1).forEach(([x], k) => expect(x).toBeGreaterThan(points[k]![0] - EPS));
        // Past the edge it bends out, and within half a millimetre it goes the way it was swept.
        const swept = pointsOf(made.fibers.barbs, j).slice(from, to + 1);
        const way = (on: readonly Vec3[], k: number): Vec3 => {
          const step = sub(on[k + 1]!, on[k]!);
          return step.map((x) => x / norm(step)) as unknown as Vec3;
        };
        for (let k = out; k + 1 < points.length; k++) if (points[k]![0] > edge + 1.5) expect(norm(sub(way(points, k), way(swept, k)))).toBeLessThan(1e-3);
      }
    }
  });

  it("the finished nymph's come out 1.15 mm from the axis, 32 to 66 degrees round from the top on either side", () => {
    const { barbs } = heldAt(4).fibers;
    const rear = whip.band_mm[1];
    const out = legs.map(({ j, from, to }) => {
      const points = pointsOf(barbs, j).slice(from, to + 1);
      const k = points.findIndex(([x]) => x > rear);
      const [a, b] = [points[k - 1]!, points[k]!];
      return a.map((at, axis) => at + ((b[axis]! - at) * (rear - a[0])) / (b[0] - a[0])) as unknown as Vec3;
    });
    const round = out.map(([, y, z]) => (Math.atan2(z, y) * 180) / Math.PI);
    expect(round.filter((angle) => angle < 0)).toHaveLength(6);
    for (const angle of round) {
      expect(Math.abs(angle)).toBeGreaterThan(32);
      expect(Math.abs(angle)).toBeLessThan(66.5);
    }
    for (const at of out) expect(offAxis(at)).toBeCloseTo(1.148, 2);
  });

  it("the finished nymph's are 5.0 to 5.5 mm long from where they leave the thread with its own seed, within the 5 to 6 mm its owner's written specification gives them", () => {
    // The 5 to 6 mm are the specification's. That the shortest is 5.01 is a figure of the pattern's seed, 4127: with the seeds
    // 1, 2, 3, 7, 99, 1234, 2026 and 31337 the shortest leg is 4.75 to 4.92 mm long, and the longest 5.36 to 5.51.
    const { barbs } = heldAt(whip.turns).fibers;
    const rear = whip.band_mm[1];
    const long = legs.map(({ j, from, to }) => {
      const points = pointsOf(barbs, j).slice(from, to + 1);
      const k = points.findIndex(([x]) => x > rear);
      const [a, b] = [points[k - 1]!, points[k]!];
      const leaves = a.map((at, axis) => at + ((b[axis]! - at) * (rear - a[0])) / (b[0] - a[0])) as unknown as Vec3;
      return lengthOf([leaves, ...points.slice(k)]);
    });
    expect(long).toHaveLength(12);
    for (const each of long) {
      expect(each).toBeGreaterThan(5);
      expect(each).toBeLessThan(6);
    }
    expect([Math.min(...long), Math.max(...long)]).toEqual([expect.closeTo(5.03, 2), expect.closeTo(5.48, 2)]);
    // From the collar they are 5.9 to 6.4 mm: the rest of each goes up in the groove, round to its side and back under the thread.
    const fromCollar = legs.map(({ j, from, to }) => lengthOf(pointsOf(barbs, j).slice(from, to + 1)));
    expect([Math.min(...fromCollar), Math.max(...fromCollar)]).toEqual([expect.closeTo(5.93, 2), expect.closeTo(6.41, 2)]);
  });

  /** How near two legs of a finished nymph come to each other, middle to middle and all along both of them. */
  const nearestLegs = (each: ReturnType<typeof nymphs>): number => {
    const { barbs } = wingCaseAt(each.made, WING_DONE, { by: each.whip, wound: each.whip.turns }).fibers;
    const { heldAt: from, starts } = each.made.motion;
    const lines = legsOf(each.made).map(({ j }) => {
      const points = pointsOf(barbs, j).slice(from[j]! - starts[j]!);
      return points.slice(1).flatMap((b, k) => [0, 0.5].map((share) => points[k]!.map((at, axis) => at + (b[axis]! - at) * share) as unknown as Vec3));
    });
    expect(lines).toHaveLength(12);
    let nearest = Infinity;
    lines.forEach((line, a) => lines.slice(a + 1).forEach((other) => line.forEach((p) => other.forEach((q) => (nearest = Math.min(nearest, norm(sub(p, q))))))));
    return nearest;
  };

  it("no two of the finished nymph's legs come closer than 0.05 mm, middle to middle and all along both of them, with its own seed and with three others", () => {
    for (const seed of [undefined, 1, 2, 99]) expect(nearestLegs(seed === undefined ? whole : nymphs(seed)), `seed ${seed ?? "its own"}`).toBeGreaterThan(0.05);
  });

  it("does not keep them quite that far apart on the hook's size 16, nor with every seed on size 14: with its own the nearest two are 0.049 mm apart on the smaller hook, and with seed 14 they are 0.025, behind the whip finish (a known limit)", () => {
    // It came with the thorax of 1.17 mm that the fly has under its 2.8 mm bead, and a little more of it with the base of thread
    // under that thorax. Of the seeds 1 to 40, all bring two legs nearer than 0.05 mm on size 16, where 25 did before the base,
    // and one does on size 14, where none did: seed 17, 0.046 mm. With the 3.0 mm bead and the thorax of 1.275 mm that the fly
    // had before, none did on either size. The app ties the pattern on size 14 only. The fan of the legs (W4) is what
    // should keep neighbours apart, whatever the thorax, and when it does this test is to ask the rule on both sizes.
    expect(nearestLegs(nymphs(undefined, { size: "16" }))).toBeCloseTo(0.049, 3);
    expect(nearestLegs(nymphs(14, { size: "16" }))).toBeCloseTo(0.0252, 3);
    expect(nearestLegs(nymphs(17))).toBeCloseTo(0.0461, 3);
    expect(nearestLegs(nymphs(14))).toBeGreaterThan(0.05);
  });

  it("goes smoothly: in a twentieth of a turn no point of a leg moves more than 0.17 mm, nor of its barbules more than 0.26", () => {
    let before = wingCaseAt(made, WING_DONE).fibers;
    const furthest = { barbs: 0, barbules: 0 };
    for (let k = 1; k <= 40; k++) {
      const now = heldAt(k / 20).fibers;
      for (const which of ["barbs", "barbules"] as const) {
        const [a, b] = [before[which].positions, now[which].positions];
        for (let p = 0; p < a.length; p += 3) furthest[which] = Math.max(furthest[which], Math.hypot(a[p]! - b[p]!, a[p + 1]! - b[p + 1]!, a[p + 2]! - b[p + 2]!));
      }
      before = now;
    }
    // Each goes the whole of its way under the first turn. While the turns went to the rear it went a part of that with each of
    // them, and no more than 0.11 mm in a twentieth of a turn, and its barbules 0.2.
    expect(furthest.barbs).toBeLessThan(0.17);
    expect(furthest.barbules).toBeLessThan(0.26);
  });

  it("nothing jumps: in a thousandth of a turn no barbule goes further than 0.03 mm, neither one that goes back past the turns with its leg nor one in front of them as its tip comes in under them", () => {
    // Where the pressing ended all at once behind the turns, a tip sprang up 0.148 mm at 0.0902 of a turn.
    for (const from of [0.05, 0.4]) {
      let before = heldAt(from).fibers.barbules.positions;
      let furthest = 0;
      for (let k = 1; k <= 100; k++) {
        const now = heldAt(from + 0.001 * k).fibers.barbules.positions;
        for (let p = 0; p < now.length; p += 3) furthest = Math.max(furthest, Math.hypot(now[p]! - before[p]!, now[p + 1]! - before[p + 1]!, now[p + 2]! - before[p + 2]!));
        before = now;
      }
      expect(furthest).toBeGreaterThan(0.003);
      expect(furthest).toBeLessThan(0.03);
    }
  });

  it.each([
    { name: "with no bead, at the stations where the band begins a width in front of the legs", size: "14", station: 0.14, turns: 4 },
    { name: "on a size 16 hook, the same", size: "16", station: 0.147, turns: 4 },
    { name: "with no bead, one turn", size: "14", station: 0.12, turns: 1 },
    { name: "with no bead, six turns, the last of which lie in front of all of the legs", size: "14", station: 0.14, turns: 6 },
  ])("goes as smoothly wherever the turns begin: $name", ({ size, station, turns }) => {
    const own = NYMPH_FROM_TIPS;
    const steps = own.steps.filter(({ op }) => op !== "bead").map((step) => (step.op === "whip_finish" ? { ...step, params: { station, turns } } : step));
    const outcomes = stackSteps({ seed: own.seed, steps }, buildArmature(nymph, size), materials).steps;
    const last = outcomes.at(-1)!;
    if (last.status !== "built" || last.kind !== "whip" || last.holds === undefined) throw new Error("the whip finish holds the legs");
    const case_ = outcomes[last.holds]!;
    if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    const at = (wound: number) => wingCaseAt(case_.wingCase, WING_DONE, { by: last.whip, wound }).fibers.barbs.positions;
    let [before, furthest] = [at(0), 0];
    // A step down in one moment is no smaller in a shorter time.
    for (let k = 1; k <= 60 * Math.min(turns, 2); k++) {
      const now = at(k / 60);
      for (let p = 0; p < now.length; p += 3) furthest = Math.max(furthest, Math.hypot(now[p]! - before[p]!, now[p + 1]! - before[p + 1]!, now[p + 2]! - before[p + 2]!));
      before = now;
    }
    expect(furthest).toBeGreaterThan(0.005);
    expect(furthest).toBeLessThan(0.06);
  });

  it("the barbules of a leg go with it, and none is taken for one under the collar when the leg lies low over that", () => {
    let before = heldAt(1).fibers.barbules.positions;
    let furthest = 0;
    for (let k = 1; k <= 100; k++) {
      const now = heldAt(1 + 0.003 * k).fibers.barbules.positions;
      for (let p = 0; p < now.length; p += 3) furthest = Math.max(furthest, Math.hypot(now[p]! - before[p]!, now[p + 1]! - before[p + 1]!, now[p + 2]! - before[p + 2]!));
      before = now;
    }
    expect(furthest).toBeLessThan(0.08);
  });

  it("each leg of six on either side goes down on the side it was swept to", () => {
    const own = NYMPH_FROM_TIPS;
    const steps = own.steps.map((step) => (step.op === "wing_case" ? { ...step, params: { ...step.params, legsFromTips: 6 } } : step));
    const outcomes = stackSteps({ seed: own.seed, steps }, hook, materials).steps;
    const [case_, last] = [outcomes.at(-2)!, outcomes.at(-1)!];
    if (case_.status !== "built" || case_.kind !== "wing_case" || last.status !== "built" || last.kind !== "whip") throw new Error("both are built");
    const { motion, fibers } = case_.wingCase;
    const held = wingCaseAt(case_.wingCase, WING_DONE, { by: last.whip, wound: 4 }).fibers;
    const sides = Array.from(motion.heldAt).map((from, j) => {
      const [a, b] = [from - motion.starts[j]!, motion.cutAt[j]! - motion.starts[j]!];
      // Where it leaves the thread, and at its tip.
      const points = pointsOf(held.barbs, j).slice(a, b + 1);
      const out = points.find(([x]) => x > last.whip.band_mm[1])!;
      return [pointsOf(fibers.barbs, j)[b]![2], out[2], points.at(-1)![2]].map(Math.sign);
    });
    expect(sides).toHaveLength(12);
    for (const [swept, leaves, tip] of sides) expect([leaves, tip]).toEqual([swept, swept]);
    expect(sides.filter(([swept]) => swept! < 0)).toHaveLength(6);
  });

  it("turns that lie over the case behind its collar hold nothing of it: which ones do is by the groove and the collar alone (a known limit)", () => {
    const own = NYMPH_FROM_TIPS;
    const holds = (station: number, turns: number) => {
      const steps = own.steps.filter(({ op }) => op !== "bead").map((step) => (step.op === "whip_finish" ? { ...step, params: { station, turns } } : step));
      const last = stackSteps({ seed: own.seed, steps }, hook, materials).steps.at(-1)!;
      if (last.status !== "built" || last.kind !== "whip") throw new Error("the whip finish is built");
      return last.holds;
    };
    // The number of the wing case in the pattern without its first step, the bead.
    const folded = own.steps.findIndex(({ op }) => op === "wing_case") - 1;
    // Without its bead the nymph's case ends at station 0.1, with the groove from there on and the collar behind it to about 0.14.
    expect(holds(0.12, 4)).toBe(folded);
    expect(holds(0.25, 4)).toBeUndefined();
    expect(holds(0.25, 12)).toBe(folded);
    expect(holds(0.09, 2)).toBeUndefined();
    // The groove is as wide as a fiber: turns that end over it, before the collar, hold the legs that come up there, and turns that end in front of it do not.
    expect(holds(0.111, 4)).toBe(folded);
    expect(holds(0.107, 4)).toBeUndefined();
  });
});

describe("what is refused, each beside one that is built", () => {
  const builds = (changes: Partial<WingCaseParams>, on: On = {}) => expect(fold(changes, on).fibers.barbs.fiberCount).toBeGreaterThan(0);
  const refused = (changes: Partial<WingCaseParams>, reason: string | RegExp, on: On = {}) => expect(() => fold(changes, on)).toThrow(reason);

  it("a from, a to or an arch that is none", () => {
    for (const station of [-0.1, 1.1, Number.NaN, "1" as unknown as number]) {
      refused({ from: station }, "from is a station from 0 to 1, got");
      refused({ to: station }, "to is a station from 0 to 1, got");
    }
    for (const arch of [-0.1, 1.01, Number.NaN]) refused({ arch }, "arch is from 0 to 1, got");
    for (const arch of [0, 1]) builds({ arch });
  });

  it("a number of legs that is none, and more legs than the bunch has fibers", () => {
    for (const legsFromTips of [-1, 1.5, Number.NaN]) refused({ legsFromTips }, "legsFromTips is a whole number from 0 up, got");
    refused({ legsFromTips: 6 }, "legsFromTips 6 makes 12 legs, 6 on each side, and the bunch has only 10 fibers");
    builds({ legsFromTips: 5 });
    refused({ legsFromTips: 1 }, "makes 2 legs, 1 on each side, and the bunch has only 1 fibers", { tied: bunchOf({ count: 1 }) });
    builds({ legsFromTips: 0 }, { tied: bunchOf({ count: 1 }) });
  });

  it("no thread before it, and one that is no thread", () => {
    const foldWith = (thread: string | undefined) => () => wingCase(asks(), hook, bodied(), 0, materials, thread, bunch);
    expect(foldWith(undefined)).toThrow("a wing case is tied down with the thread laid before it, and no thread is laid before this step");
    expect(foldWith(LIBRARY_LEAD)).toThrow('a wing case is tied down with thread, but "lead_wire_0_38" is a material of kind "wire"');
    expect(foldWith("no_such_thread")).toThrow(/no_such_thread/);
    expect(foldWith("thread_8_0_red")).not.toThrow();
  });

  it("a from that is not where the bunch was tied in", () => {
    // Exactly 0.01 to either side is where it was, though 0.6 less 0.59 comes out a hair more.
    for (const from of [0.59, 0.61]) builds({ from });
    refused({ from: 0.589 }, "from 0.589 is not where the bunch was tied in, which is station 0.6; it may be up to 0.01 to either side of that");
    refused({ from: 0.611 }, "from 0.611 is not where the bunch was tied in");
    for (const from of [0.591, 0.609]) builds({ from });
  });

  it("a bunch that points to the front, and a to that is not in front of it", () => {
    refused({}, "the bunch was tied in pointing to the front; a wing case folds one that points to the rear forward", { tied: bunchOf({ pointing: "front" }) });
    for (const to of [0.6, 0.8]) refused({ to }, /^to 0\.\d is not in front of station 0\.6, where the bunch was tied in, and a wing case is folded forward$/);
    builds({ to: 0.4 });
  });

  it("a surface that is not one the armature could have, and one that is not round under the case", () => {
    const under = bodied();
    refused({}, /./, { under: { radii_mm: under.radii_mm.slice(1), cornerRadii_mm: under.cornerRadii_mm.slice(2) } });
    const flatAt = (sample: number) => ({ under: { radii_mm: under.radii_mm, cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) } });
    refused({}, "A wing_case is built on a round surface only: fibers laid on a flat are not built yet", flatAt(100));
    builds({}, flatAt(200));
  });

  it("a span without room for the collar, the groove in front of it and half a millimetre of case", () => {
    // 0.09 mm of groove, 0.36 of collar and 0.5 to show.
    refused({ to: TIED - 0.94 / ZONE }, "is 0.94 mm, and a wing case needs 0.95: 0.45 for the turns that tie it down and the tips in front of them, and 0.5 to show; use a longer span");
    builds({ to: TIED - 0.96 / ZONE });
  });

  it("a body that stands too high at the place the bunch leaves", () => {
    // A fold round 0.4 mm goes over an edge of 0.8.
    refused({}, "the body wound since the bunch was tied in stands 0.83 mm over it where it leaves, at station 0.6, and a wing case is folded over an edge of at most 0.8; give the body a thinner end there", { under: bodied(1.1) });
    builds({}, { under: bodied(1.06) });
    builds({}, { under: bodied((station) => Math.min(1.1, 0.8 + 4 * (TIED - station))) });
  });

  it("fibers too short to reach the collar and past it, and further for one that is to be a leg", () => {
    const of = (mm: number): On => {
      const library = withFibers({ made: { fiberLength_mm: [mm, mm] } });
      return { library, tied: bunchOf({ material: "made", count: 2 }, 4127, library) };
    };
    /** How long the way to the collar is, and what of a fiber is under the thread. */
    const line = lineOf(fold());
    const way_mm = line.slice(1).reduce((sum, [x, r], k) => sum + Math.hypot(x - line[k]![0], r - line[k]![1]), 0);
    // The shortest fiber may be up to 0.08 shorter than the longest, so each of these leaves that room.
    const needs = (past_mm: number): number => way_mm + past_mm + 0.87;
    refused({ legsFromTips: 0 }, /^the bunch's fibers are too short: one is .* mm from where it was tied in to its tip, and it is .* mm over the body to the collar, past which 0\.2 mm are needed to hold it by$/, of(needs(0.2) - 0.01));
    builds({ legsFromTips: 0 }, of(needs(0.2) / 0.92));
    refused({ legsFromTips: 1 }, /past which 1 mm are needed for a leg$/, of(needs(1) - 0.01));
    builds({ legsFromTips: 1 }, of(needs(1) / 0.92));
    // One long enough to be cut there is too short for a leg.
    builds({ legsFromTips: 0 }, of(needs(1) - 0.01));
  });
});

describe("over a made body, with its own herl", () => {
  it("a bunch, a herl_wrap over its bind and a wing case over that fit together at any arch: nothing goes through anything", () => {
    const herl = herlWrap({ material: LIBRARY_HERL, from: TIED, to: FRONT, turns: 6, profile: { type: "bulb", rMax_mm: 1 } }, hook, bunch.over, 5, materials);
    for (const arch of [0, 0.25, 1]) {
      const made = fold({ arch }, { under: herl.over });
      const line = lineOf(made);
      for (const [x, r] of line) if (x < TIED * ZONE) expect(r).toBeGreaterThan(surfaceAt(herl.over, x) + FIBER_R - 1e-6);
      const pressed = pressedUnder(made, herl.fibers!, WING_DONE);
      let over = 0;
      for (let p = 0; p < pressed.barbules.pointCount; p++) {
        const at = vec(pressed.barbules.positions, p);
        if (at[0] > made.motion.collar_mm[0] && at[0] < TIED * ZONE && Math.abs(Math.atan2(at[2], at[1])) < bunch.around[9]! && offAxis(at) > caseAt(made, at[0]) + EPS) over++;
      }
      expect(over).toBe(0);
    }
  });
});
