/**
 * The wing_case operation for a bunch that is bound by its middle: its butts
 * folded forward as the case, its tips parted and stroked back as the legs, the
 * turns that hold both, the ends that are cut and the last turns over them, the
 * poses on the way, a whip finish over it all, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings P1 to P9
 * in the header of wingbutts.ts, not with the package's helpers.
 * wingcase.test.ts has the case itself, how it is folded and what it presses,
 * waist.test.ts the bunch, inhand.test.ts the thread between its turns, and
 * golden.test.ts the fingerprints.
 */
import type { Pattern } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  buildArmature,
  profileRadiusAt,
  SECURE_TURNS,
  stackSteps,
  threadsInHand,
  WING_DONE,
  wingCaseAt,
  wingFromButts,
  wingLineAt,
  type FiberBundle,
  type FiberSet,
  type FromButts,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
  type WhipFinishResult,
  type WingCaseResult,
  type WingPose,
  type WrapGeometry,
} from "../src/index";
import { LIBRARY_BEAD, materials, norm, nymph, NYMPH_BEAD, NYMPH_THREAD, NYMPH_TO_WHIP, sub, vec } from "./fixtures";

/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const FIBER_R = 0.04;
const [THREAD_W, THREAD_T] = [0.12, 0.03];
/** From a station's place to the next sample of a surface, the most by which a height read between two may differ from the one it was built with. */
const SAMPLE_MM = 0.05;

/** The nymph's last steps with a bunch bound by its middle, whatever the library's own has. */
const LAST_STEPS = {
  thorax_base: { material: "thread_8_0_dark_brown", from: 0.2, to: 0.51, pitch_mm: 0.12, layers: 1 },
  wingcase_tiein: { material: "pt_fibers_natural", station: 0.221, tagTo: 0.52, count: 12, pointing: "front", length: { ratio: 0.58 }, buttLength: { ratio: 0.56 } },
  thorax: { material: "peacock_herl", strands: 3, from: 0.52, to: 0.226, turns: 4, profile: { type: "bulb", rMax_mm: 1.17 }, direction: "counter" },
  wingcase: { tieIn: "wingcase_tiein", from: 0.52, to: 0.1, arch: 0.07, legsFromTips: 6 },
  whip: { station: 0.08, turns: 4 },
} as const;
type Changed = Partial<Record<keyof typeof LAST_STEPS, object>>;
interface Fly {
  readonly size?: "14" | "16";
  readonly bead?: string;
  readonly change?: Changed;
  readonly seed?: number;
}
const patternOf = ({ bead = NYMPH_BEAD, change = {}, seed = NYMPH_TO_WHIP.seed }: Fly): Pattern => ({
  ...NYMPH_TO_WHIP,
  seed,
  steps: NYMPH_TO_WHIP.steps.map((step) => {
    if (step.op === "bead") return { ...step, params: { ...step.params, material: bead } };
    const id = step.id as keyof typeof LAST_STEPS;
    return id in LAST_STEPS ? ({ ...step, params: { ...LAST_STEPS[id], ...change[id] } } as typeof step) : step;
  }),
});
type Built = Extract<StepOutcome, { readonly status: "built" }>;
const stackOf = (fly: Fly) => stackSteps(patternOf(fly), buildArmature(nymph, fly.size ?? "14"), materials);
const reasonOf = (fly: Fly, id = "wingcase"): string => {
  const outcome = stackOf(fly).steps.find(({ step }) => step.id === id)!;
  if (outcome.status !== "refused") throw new Error(`${id} is ${outcome.status}`);
  return outcome.reason;
};

/** A fly built, and what the tests ask of it. */
function tie(fly: Fly = {}) {
  const { steps, keepOuts } = stackOf(fly);
  const built = <K extends Built["kind"]>(id: string, kind: K): Extract<Built, { readonly kind: K }> => {
    const outcome = steps.find((each) => each.step.id === id);
    if (outcome?.status !== "built" || outcome.kind !== kind) throw new Error(`${id} was not built as a ${kind}: ${outcome?.status === "refused" ? outcome.reason : outcome?.status}`);
    return outcome as Extract<Built, { readonly kind: K }>;
  };
  const made = built("wingcase", "wing_case").wingCase;
  if (!made.fromButts) throw new Error("the case is folded from butts");
  const tied = built("wingcase_tiein", "tie_in").tieIn;
  if (!tied.butts) throw new Error("the bunch has two ends");
  const bead = built("bead", "bead").bead;
  const zone_mm = buildArmature(nymph, fly.size ?? "14").tyingZone.length_mm;
  const at = (surface: RadiusProfile, x: number) => profileRadiusAt(surface, Math.min(1, Math.max(0, x / zone_mm)));
  return { outcomes: steps, geometry: buildArmature(nymph, fly.size ?? "14"), made, own: made.fromButts, tied, butts: tied.butts, whip: built("whip", "whip").whip, bead_mm: keepOuts[0]!.rear! * zone_mm, ball: { middle_mm: bead.seat.frame.position[0], r_mm: Math.max(...bead.over.radii_mm) }, zone_mm, at };
}
const own = tie();

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
const xs = ({ positions }: WrapGeometry): number[] => Array.from(positions).filter((_, i) => i % 3 === 0);
const reachOf = (wrap: WrapGeometry): readonly [number, number] => [Math.min(...xs(wrap)), Math.max(...xs(wrap))];
const outsideOf = ({ positions }: WrapGeometry): number => Math.max(...Array.from({ length: positions.length / 3 }, (_, i) => offAxis(vec(positions, i))));

/** The case's fibers, which are the butts, and the legs after them, each from where it leaves the turns that bound the bunch, as wingCaseAt gives what is kept. */
const caseOf = (made: WingCaseResult, { barbs }: FiberBundle): Vec3[][] => fibersOf(barbs).slice(0, made.motion.around.length);
const legsOf = (made: WingCaseResult, { barbs }: FiberBundle): Vec3[][] =>
  fibersOf(barbs)
    .slice(made.motion.around.length)
    .map((points) => points.slice(made.fromButts!.tips.leavesAt));
/** Whether every point is on the line through the others, to within `EPS` and what is lost by it being written down twice. */
const liesOn = (point: Vec3, line: readonly Vec3[]): boolean =>
  line.some((end, k) => {
    if (k === 0) return false;
    const [from, along] = [line[k - 1]!, sub(end, line[k - 1]!)];
    const to = sub(point, from);
    const share = Math.min(1, Math.max(0, (to[0] * along[0] + to[1] * along[1] + to[2] * along[2]) / norm(along) ** 2));
    return norm(sub(to, [share * along[0], share * along[1], share * along[2]])) < 1e-4;
  });

/** The bunch as it was tied in, and then each move on its own, one after another (P8). */
const TIED_IN: Required<WingPose> = { part: 0, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 };
const ORDER = ["part", "fold", "sweep", "collar", "lift", "trim"] as const;
/** The pose in which every move before this one is done, and this one so far. */
const during = (move: (typeof ORDER)[number], share: number): Required<WingPose> => {
  const pose = { ...TIED_IN };
  for (const each of ORDER) {
    if (each === move) return { ...pose, [each]: share };
    pose[each] = 1;
  }
  return pose;
};
/** Every move at a few places, but for the last, in which what is cut falls. */
const ON_THE_WAY = ORDER.filter((move) => move !== "trim").flatMap((move) => [0.15, 0.4, 0.7, 1].map((share) => ({ name: `${move} ${share}`, pose: during(move, share) })));

/**
 * How far out a wrap stands, by its triangles, at a place along the axis and
 * round it: 0 where it has nothing there. It is asked at the places between a
 * fiber's points too.
 */
function standsAt(wrap: WrapGeometry): (point: Vec3) => number {
  const [ROUND, ALONG, SPLIT] = [360, 16, 12];
  const [front, rear] = reachOf(wrap);
  const out = new Float64Array(ROUND * ALONG);
  const cell = (x: number, angle: number): number => {
    const along = Math.floor(((x - front) / (rear - front)) * ALONG);
    return along < 0 || along >= ALONG ? -1 : (((Math.round((angle / (2 * Math.PI)) * ROUND) % ROUND) + ROUND) % ROUND) * ALONG + along;
  };
  for (let t = 0; t < wrap.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => vec(wrap.positions, wrap.indices[t + k]!)) as [Vec3, Vec3, Vec3];
    for (let i = 0; i <= SPLIT; i++) {
      for (let j = 0; i + j <= SPLIT; j++) {
        const p = [0, 1, 2].map((k) => (a[k]! * i + b[k]! * j + c[k]! * (SPLIT - i - j)) / SPLIT) as unknown as Vec3;
        const n = cell(p[0], Math.atan2(p[2], p[1]));
        if (n >= 0) out[n] = Math.max(out[n]!, offAxis(p));
      }
    }
  }
  return (point) => {
    const n = cell(point[0], Math.atan2(point[2], point[1]));
    return n < 0 ? 0 : out[n]!;
  };
}
/** The most by which anything of a bundle stands out through a wrap, between its points too: under 0 where the wrap covers all that is there. */
function throughOf(wrap: WrapGeometry, bundle: FiberBundle): { readonly most_mm: number; readonly asked: number } {
  const stands = standsAt(wrap);
  let [most_mm, asked] = [-Infinity, 0];
  for (const set of [bundle.barbs, bundle.barbules]) {
    for (const points of fibersOf(set)) {
      for (let k = 1; k < points.length; k++) {
        for (let i = 0; i <= 6; i++) {
          const p = [0, 1, 2].map((d) => points[k - 1]![d]! + ((points[k]![d]! - points[k - 1]![d]!) * i) / 6) as unknown as Vec3;
          const over = stands(p);
          if (over === 0) continue;
          asked++;
          most_mm = Math.max(most_mm, offAxis(p) - over);
        }
      }
    }
  }
  return { most_mm, asked };
}

describe("P1 and P2: which end is which", () => {
  it("the 12 butts are the case and the 12 tips the legs, six on each side, and every one of them is there once", () => {
    const { made } = own;
    expect(caseOf(made, made.fibers)).toHaveLength(12);
    const legs = legsOf(made, made.fibers);
    expect(legs).toHaveLength(12);
    const ends = legs.map((points) => points[points.length - 1]!);
    expect(ends.filter(([, , z]) => z < 0)).toHaveLength(6);
    expect(ends.filter(([, , z]) => z > 0)).toHaveLength(6);
    // A side is a side all the way back from the collar.
    for (const points of legs) for (const [x, , z] of points) if (x > made.motion.collar_mm[1]) expect(Math.sign(z)).toBe(Math.sign(points[points.length - 1]![2]));
    // Nothing of a butt is a leg: what is cut away is their ends.
    expect(made.spare.barbs.fiberCount).toBe(12);
  });

  it("tied in, both ends together are the bunch as its own step left it, to the last barbule", () => {
    const { made, tied, butts } = own;
    const now = wingCaseAt(made, TIED_IN);
    // The tips are the same points. A butt has more of them here, where the fold may bend it, on the same line.
    expect(fibersOf(now.fibers.barbs).slice(12)).toEqual(fibersOf(tied.fibers.barbs));
    fibersOf(butts.fibers.barbs).forEach((points, j) => {
      const line = [...fibersOf(now.fibers.barbs)[j]!, ...fibersOf(now.spare.barbs)[j]!];
      for (const point of points) expect(liesOn(point, line)).toBe(true);
      expect(norm(sub(line[line.length - 1]!, points[points.length - 1]!))).toBeLessThan(1e-4);
    });
    const barbules = (bundles: readonly FiberBundle[]) => bundles.flatMap((bundle) => fibersOf(bundle.barbules).map((points) => points.map((point) => point.map((v) => v.toFixed(3)).join(" ")).join(", "))).sort();
    const [mine, theirs] = [barbules([now.fibers, now.spare]), barbules([tied.fibers, butts.fibers])];
    expect(mine).toHaveLength(theirs.length);
    expect(theirs.length).toBeGreaterThan(1000);
  });

  it("the legs come out at the rear edge of the turns and are whole: 5 to 6 mm of each is past them, back and out to its side", () => {
    const { made } = own;
    const rear = made.motion.collar_mm[1];
    for (const points of legsOf(made, made.fibers)) {
      const first = points.findIndex(([x]) => x > rear);
      expect(points[first]![0] - rear).toBeLessThan(0.25);
      const past = lengthOf(points.slice(first));
      expect(past).toBeGreaterThan(5);
      expect(past).toBeLessThan(6);
      const [from, to] = [points[first]!, points[points.length - 1]!];
      const way = sub(to, from);
      expect(way[0] / norm(way)).toBeGreaterThan(Math.cos((62 * Math.PI) / 180));
      expect(Math.abs(way[2]) / norm(way)).toBeGreaterThan(0.3);
    }
  });

  it("the innermost legs of a side come out highest and the outermost lowest, and none under the hook", () => {
    const { made } = own;
    const rear = made.motion.collar_mm[1];
    const angles = legsOf(made, made.fibers).map((points) => {
      const [, y, z] = points.find(([x]) => x > rear)!;
      return (Math.atan2(Math.abs(z), y) * 180) / Math.PI;
    });
    for (const side of [angles.slice(0, 6), angles.slice(6).reverse()]) {
      for (let k = 1; k < 6; k++) expect(side[k]!).toBeLessThan(side[k - 1]!);
      expect(side[0]!).toBeLessThan(90);
      expect(side[5]!).toBeGreaterThan(25);
    }
  });

  it("a bunch with fewer legs than tips has the others cut with the butts: laid forward under the turns, and gone behind them", () => {
    const { made } = tie({ change: { wingcase: { legsFromTips: 4 } } });
    expect(legsOf(made, made.fibers)).toHaveLength(8);
    expect(made.spare.barbs.fiberCount).toBe(12 + 4);
    // The legs are the outermost of the tips, so the four in the middle are cut.
    expect(Array.from(made.fromButts!.tips.isLeg)).toEqual([1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1]);
    const lifted = wingCaseAt(made, during("lift", 1));
    for (const points of fibersOf(lifted.spare.barbs).slice(12)) {
      expect(Math.max(...points.slice(made.fromButts!.tips.leavesAt).map(([x]) => x))).toBeLessThan(made.motion.collar_mm[1]);
      expect(points[points.length - 1]![1]).toBeGreaterThan(3);
      const leaves = points[made.fromButts!.tips.leavesAt]!;
      expect(points[made.fromButts!.tips.leavesAt + 1]![0]).toBeLessThan(leaves[0]);
      // Up in front of the turns, as the butts are that are cut with them.
      for (const [x, y] of points) if (y > 1.5) expect(x).toBeLessThan(made.motion.collar_mm[0] + 2 * FIBER_R);
    }
    expect(legsOf(tie({ change: { wingcase: { legsFromTips: 0 } } }).made, tie({ change: { wingcase: { legsFromTips: 0 } } }).made.fibers)).toHaveLength(0);
  });
});

describe("P3 to P5: parted, stroked back and held", () => {
  it("parted, six tips stand out on each side, in a flat fan that does not reach over the bead", () => {
    const { made } = own;
    const { fibers } = wingCaseAt(made, during("part", 1));
    const legs = legsOf(made, fibers);
    legs.forEach((points, j) => {
      const [root, end] = [points[0]!, points[points.length - 1]!];
      expect(Math.sign(end[2])).toBe(j < 6 ? -1 : 1);
      // Straight out from the hook, no more than half a right angle forward or back.
      expect(Math.abs(end[2] - root[2])).toBeGreaterThan(4);
      expect(Math.abs(end[0] - root[0])).toBeLessThan(Math.abs(end[2] - root[2]));
    });
    // Fanned: the ends of a side are apart from each other.
    for (const side of [legs.slice(0, 6), legs.slice(6)]) {
      const ends = side.map((points) => points[points.length - 1]![0]).sort((a, b) => a - b);
      expect(ends[5]! - ends[0]!).toBeGreaterThan(1.5);
    }
  });

  it("parted, a side's six can be counted from where the tier looks: turned 40 degrees toward him, no two next to each other are less than 7 degrees apart on either size, nor less than 4 with eight other seeds", () => {
    // The app turns the fly so far while the tips are parted (apps/web/src/play.ts, TURNED_DEG).
    const [sin, cos] = [Math.sin((-40 * Math.PI) / 180), Math.cos((-40 * Math.PI) / 180)];
    const leastGap = (fly: Fly): number => {
      const { made } = tie(fly);
      const ways = legsOf(made, wingCaseAt(made, during("part", 1)).fibers).map((points) => {
        const [x, y, z] = sub(points[points.length - 1]!, points[0]!);
        return (Math.atan2(x, Math.sign(z) * (y * cos - z * sin)) * 180) / Math.PI;
      });
      return Math.min(...[ways.slice(0, 6), ways.slice(6)].flatMap((side) => side.sort((a, b) => a - b).slice(1).map((way, k) => way - side[k]!)));
    };
    for (const size of ["14", "16"] as const) {
      expect(leastGap({ size }), `size ${size}`).toBeGreaterThan(7);
      for (const seed of [1, 2, 3, 10, 14, 17, 33, 99]) expect(leastGap({ size, seed }), `size ${size}, seed ${seed}`).toBeGreaterThan(4);
    }
  });

  it("while the butts are rolled over, each barbule stays at its own fiber: none hangs down from a bundle that is still in the air", () => {
    const furthest = (made: WingCaseResult, fold: number): number => {
      const { fibers } = wingCaseAt(made, during("fold", fold));
      const count = made.motion.around.length;
      const lines = fibersOf(fibers.barbs).slice(0, count);
      const least = (point: Vec3): number =>
        Math.min(
          ...lines.flatMap((line) =>
            line.slice(1).map((end, k) => {
              const [from, along] = [line[k]!, sub(end, line[k]!)];
              const to = sub(point, from);
              const share = Math.min(1, Math.max(0, (to[0] * along[0] + to[1] * along[1] + to[2] * along[2]) / norm(along) ** 2));
              return norm(sub(to, [share * along[0], share * along[1], share * along[2]]));
            }),
          ),
        );
      // The butts' own barbules come before the legs'. Every fourth point of them is asked, which is every place on a barbule in turn.
      const fuzz = Math.min(...made.fromButts!.tips.fuzzAt);
      return Math.max(...Array.from({ length: Math.floor(fuzz / 4) }, (_, k) => least(vec(fibers.barbules.positions, 4 * k))));
    };
    // Tied in, none ends more than 0.19 mm from the middles of the fibers. On its way over none is further out than in the finished case, which is pressed together.
    expect(furthest(own.made, 0)).toBeLessThan(0.19);
    for (const fold of [0.5, 0.6, 0.7]) expect(furthest(own.made, fold), `fold ${fold}`).toBeLessThan(0.26);
    expect(furthest(tie({ size: "16" }).made, 0.55)).toBeLessThan(0.26);
  });

  it("stroked back and held, no two legs come closer than 0.05 mm past the thread, middle to middle and all along both of them, on both sizes, with the nymph's own seed and with others", () => {
    /** How near two legs of a finished nymph come to each other: at the points they are drawn with and half way between those, as wingcase.test.ts measures legs that are the ends of the case. */
    const nearest = (fly: Fly, pastOnly: boolean): number => {
      const { made, whip } = tie(fly);
      const rear = Math.max(made.motion.collar_mm[1], whip.band_mm[1]);
      const lines = legsOf(made, wingCaseAt(made, WING_DONE, { by: whip, wound: whip.turns }).fibers).map((points) =>
        points.slice(1).flatMap((end, k) => [0, 0.5].map((share) => points[k]!.map((at, axis) => at + (end[axis]! - at) * share) as unknown as Vec3)).filter(([x]) => !pastOnly || x > rear),
      );
      expect(lines).toHaveLength(12);
      let least = Infinity;
      lines.forEach((line, a) => lines.slice(a + 1).forEach((other) => line.forEach((p) => other.forEach((q) => (least = Math.min(least, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))))));
      return least;
    };
    for (const size of ["14", "16"] as const) for (const seed of [undefined, 1, 2, 16, 17, 99]) expect(nearest({ size, ...(seed !== undefined && { seed }) }, true), `size ${size}, seed ${seed ?? "its own"}`).toBeGreaterThan(0.05);
    // Under the thread that holds them their roots lie closer, side by side: 0.042 and 0.046 mm with the nymph's own seed.
    expect(nearest({}, false)).toBeCloseTo(0.042, 3);
    expect(nearest({ size: "16" }, false)).toBeCloseTo(0.046, 3);
  });

  it("each move changes what is its own and nothing else: the tips are parted and stroked back, the butts folded and lifted", () => {
    const { made } = own;
    const [tips, butts] = [(b: { fibers: FiberBundle }) => legsOf(made, b.fibers), (b: { fibers: FiberBundle }) => caseOf(made, b.fibers)];
    const change = (move: (typeof ORDER)[number]) => {
      const [before, after] = [wingCaseAt(made, during(move, 0)), wingCaseAt(made, during(move, 1))];
      const most = (a: Vec3[][], b: Vec3[][]) => Math.max(...a.flatMap((points, f) => points.map((point, k) => norm(sub(point, b[f]![k]!)))));
      return { tips: most(tips(before), tips(after)), butts: most(butts(before), butts(after)), ends: most(fibersOf(before.spare.barbs), fibersOf(after.spare.barbs)) };
    };
    const part = change("part");
    expect(part.tips).toBeGreaterThan(3);
    expect([part.butts, part.ends]).toEqual([0, 0]);
    const folded = change("fold");
    expect(folded.tips).toBe(0);
    expect(folded.butts).toBeGreaterThan(3);
    const swept = change("sweep");
    expect(swept.tips).toBeGreaterThan(3);
    expect([swept.butts, swept.ends]).toEqual([0, 0]);
    expect(change("collar")).toEqual({ tips: 0, butts: 0, ends: 0 });
    const lifted = change("lift");
    expect(lifted.tips).toBe(0);
    expect(lifted.ends).toBeGreaterThan(1);
    // Of what is kept only the stubs stand up.
    expect(lifted.butts).toBeLessThan(0.3);
  });

  it("the same turns lie over the case and over the root of every leg", () => {
    const { made } = own;
    const stands = standsAt(made.wrap.geometry);
    const [front, rear] = made.motion.collar_mm;
    const between = (points: readonly Vec3[]): Vec3[] => points.flatMap((point, k) => (k === 0 ? [] : Array.from({ length: 8 }, (_, i) => [0, 1, 2].map((d) => points[k - 1]![d]! + ((point[d]! - points[k - 1]![d]!) * (i + 1)) / 8) as unknown as Vec3)));
    const underIt = (points: readonly Vec3[]) => between(points).filter((point) => point[0] > front && point[0] < rear && stands(point) > 0);
    for (const points of [...caseOf(made, made.fibers), ...legsOf(made, made.fibers)]) {
      const covered = underIt(points);
      expect(covered.length).toBeGreaterThan(0);
      for (const point of covered) expect(offAxis(point)).toBeLessThan(stands(point) - 0.5 * FIBER_R);
    }
  });

  it.each(ON_THE_WAY)("nothing goes into the body, into the bead or through the hook, and no fiber gets longer: $name", ({ pose }) => {
    const { made, at, ball, bead_mm, butts } = own;
    const { under } = made.motion;
    const [tiedIn, now] = [wingCaseAt(made, TIED_IN), wingCaseAt(made, pose)];
    for (const [set, before] of [[now.fibers.barbs, tiedIn.fibers.barbs], [now.spare.barbs, tiedIn.spare.barbs]] as const) {
      for (let f = 0; f < set.fiberCount; f++) {
        const [points, was] = [pointsOf(set, f), pointsOf(before, f)];
        for (let k = 1; k < points.length; k++) expect(Math.abs(norm(sub(points[k]!, points[k - 1]!)) - norm(sub(was[k]!, was[k - 1]!)))).toBeLessThan(20 * EPS);
      }
    }
    // The tips from where they leave the turns on, at their points and between them.
    const [tips, ends] = [legsOf(made, now.fibers), [...caseOf(made, now.fibers).map((points) => points.slice(butts.leavesAt)), ...fibersOf(now.spare.barbs)]];
    let [nearest, bead] = [Infinity, Infinity];
    for (const points of [...tips, ...ends]) {
      for (let k = 1; k < points.length; k++) {
        const middle = [0, 1, 2].map((d) => (points[k - 1]![d]! + points[k]![d]!) / 2) as unknown as Vec3;
        for (const point of [middle, points[k]!]) {
          // The bead is a ball with a hollow end, and nothing of it is behind its rear edge.
          if (point[0] < bead_mm) bead = Math.min(bead, norm(sub(point, [ball.middle_mm, 0, 0])) - ball.r_mm);
          // Where the surface is lower a sample on, a fiber is on its way down to that: the lowest within one is asked for.
          if (point[0] > 0 && point[0] < own.zone_mm) nearest = Math.min(nearest, offAxis(point) - Math.min(...[-1, 0, 1].map((side) => at(under, point[0] + side * SAMPLE_MM))));
        }
      }
    }
    expect(nearest).toBeGreaterThan(0.5 * FIBER_R);
    expect(bead).toBeGreaterThan(0);
  });

  it("nothing jumps: in a fiftieth of a move no place of it goes further than it can swing in that, and at the roots the barbules lie down little by little", () => {
    const { made } = own;
    const [front, rear] = made.motion.collar_mm;
    // The fold is the case's own, and wingcase.test.ts has it.
    for (const move of ["part", "sweep", "collar", "lift"] as const) {
      let before = wingCaseAt(made, during(move, 0));
      let [most, atRoots] = [0, 0];
      for (let k = 1; k <= 50; k++) {
        const now = wingCaseAt(made, during(move, k / 50));
        for (const [set, was] of [[now.fibers.barbules.positions, before.fibers.barbules.positions], [now.fibers.barbs.positions, before.fibers.barbs.positions], [now.spare.barbs.positions, before.spare.barbs.positions]] as const) {
          for (let p = 0; p < set.length; p += 3) {
            const gone = Math.hypot(set[p]! - was[p]!, set[p + 1]! - was[p + 1]!, set[p + 2]! - was[p + 2]!);
            most = Math.max(most, gone);
            if (was[p]! > front && was[p]! < rear && Math.hypot(was[p + 1]!, was[p + 2]!) < made.motion.level_mm + 0.3) atRoots = Math.max(atRoots, gone);
          }
        }
        before = now;
      }
      expect(most, move).toBeLessThan(0.75);
      if (move === "part" || move === "sweep") expect(atRoots, `${move}, at the roots`).toBeLessThan(0.12);
    }
  });

  it("its last pose is the one the step is built in, and a pose left out is a move that is done", () => {
    const { made } = own;
    const done = wingCaseAt(made, WING_DONE);
    expect(done).toEqual({ fibers: made.fibers, spare: made.spare });
    expect(wingCaseAt(made, during("trim", 1))).toEqual(done);
  });

  it.each([{ name: "tied in", pose: TIED_IN }, ...ON_THE_WAY.slice(0, 16), { name: "done", pose: WING_DONE }])("its middles alone are where the whole pose has them: $name", ({ pose }) => {
    const { made } = own;
    const line = wingLineAt(made, pose);
    const { fibers, spare } = wingCaseAt(made, pose);
    // What is cut goes with the hand, and the middles alone say where it was lifted to.
    const seen = new Set(Array.from({ length: line.length / 3 }, (_, k) => Array.from(line.subarray(3 * k, 3 * k + 3), (v) => v.toFixed(4)).join(" ")));
    for (const set of pose.trim === 0 ? [fibers.barbs, spare.barbs] : [fibers.barbs]) for (const point of fibersOf(set).flat()) expect(seen.has(point.map((v) => v.toFixed(4)).join(" "))).toBe(true);
  });
});

describe("P6 and P7: the cut, and the last turns", () => {
  const FLIES = [
    { name: "size 14, the nymph's bead", fly: {} },
    { name: "size 14, a 3.0 mm bead", fly: { bead: LIBRARY_BEAD } },
    { name: "size 16, the nymph's bead", fly: { size: "16" } },
    { name: "size 16, a 3.0 mm bead", fly: { size: "16", bead: LIBRARY_BEAD } },
  ] as const;

  it.each(FLIES)("12 short stubs with a pale cut end are left in front of the turns, no higher than those stand: $name", ({ fly }) => {
    const { made, own: butts, whip, bead_mm } = tie(fly);
    const collar = outsideOf(made.wrap.geometry);
    const stubs = caseOf(made, made.fibers).map((points, j) => points.slice(made.motion.heldAt[j]! - made.motion.starts[j]!));
    expect(stubs).toHaveLength(12);
    for (const points of stubs) {
      expect(lengthOf(points)).toBeGreaterThan(0.05);
      expect(lengthOf(points)).toBeLessThan(0.2 + EPS);
      for (const point of points) expect(offAxis(point) + FIBER_R).toBeLessThan(collar - THREAD_T);
      expect(points[points.length - 1]![0]).toBeGreaterThan(bead_mm - 0.5);
      // The whip finish lies over all of it.
      expect(offAxis(points[points.length - 1]!) + FIBER_R).toBeLessThan(outsideOf(whip.geometry) - THREAD_T);
    }
    const [before, after] = [butts.uncut, made.fibers.barbs.shade];
    for (let j = 0; j < 12; j++) expect(after[made.fibers.barbs.starts[j + 1]! - 1]! - before[made.fibers.barbs.starts[j + 1]! - 1]!).toBeCloseTo(0.25, 5);
    // Before they are cut nothing of them is pale.
    expect(wingCaseAt(made, during("lift", 1)).fibers.barbs.shade).toBe(before);
  });

  it("a stub is cut shorter where it would else stand further out than the turns", () => {
    // With a thorax that ends further back, nothing of its tie-off is under the turns that hold the case, so they lie lower.
    const { made } = tie({ change: { thorax: { to: 0.3 } } });
    for (const points of caseOf(made, made.fibers).map((each, j) => each.slice(made.motion.heldAt[j]! - made.motion.starts[j]!))) {
      expect(lengthOf(points)).toBeLessThan(0.1);
      expect(lengthOf(points)).toBeGreaterThan(0.05);
      expect(offAxis(points[points.length - 1]!)).toBeLessThan(made.motion.level_mm + THREAD_T + EPS);
    }
  });

  it.each(FLIES)("nothing shows through the turns that hold it, through the last turns or through the whip finish, and no barbule either: $name", ({ fly }) => {
    const { made, own: butts, whip } = tie(fly);
    const done = wingCaseAt(made, WING_DONE).fibers;
    for (const wrap of [made.wrap.geometry, butts.secure.geometry]) {
      const { most_mm, asked } = throughOf(wrap, done);
      expect(asked).toBeGreaterThan(200);
      expect(most_mm).toBeLessThan(0);
    }
    const { most_mm, asked } = throughOf(whip.geometry, wingCaseAt(made, WING_DONE, { by: whip, wound: whip.turns }).fibers);
    expect(asked).toBeGreaterThan(200);
    expect(most_mm).toBeLessThan(0);
  });

  it("the check sees what does show: the case before the turns are on it", () => {
    expect(throughOf(own.made.wrap.geometry, wingCaseAt(own.made, during("fold", 0.9)).fibers).most_mm).toBeGreaterThan(0.1);
  });

  it("two more turns go over the ones that hold it, from their front back, and are the outside of what the step leaves", () => {
    const { made, own: butts, at } = own;
    expect(SECURE_TURNS).toBe(2);
    expect(butts.secure.totalTurns).toBeCloseTo(2, 6);
    const [collar, secure] = [reachOf(made.wrap.geometry), reachOf(butts.secure.geometry)];
    expect(secure[0]).toBeCloseTo(collar[0], 1);
    expect(secure[1]).toBeCloseTo(collar[1], 1);
    // From the front back, against the stubs.
    const along = xs(butts.secure.geometry);
    expect(along[0]!).toBeLessThan(along[along.length - 1]!);
    const [low, high] = [standsAt(made.wrap.geometry), standsAt(butts.secure.geometry)];
    const middle_mm = (collar[0] + collar[1]) / 2;
    for (let k = 0; k < 24; k++) {
      const point: Vec3 = [middle_mm, Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)];
      expect(high(point)).toBeGreaterThan(low(point) + 0.5 * THREAD_T);
      expect(high(point)).toBeLessThan(low(point) + 4 * THREAD_T);
    }
    expect(at(made.over, middle_mm)).toBeGreaterThan(at(made.wrap.over, middle_mm) + 0.5 * THREAD_T);
    expect(at(made.over, middle_mm)).toBeCloseTo(outsideOf(butts.secure.geometry), 1);
  });

  it("the thread hangs in front of the turns that hold it while the ends are cut, and goes back over them from there", () => {
    const { outcomes, geometry } = own;
    const step = outcomes.findIndex(({ step: { id } }) => id === "wingcase");
    const pieces = threadsInHand(outcomes, geometry, materials)[0]!.pieces.filter((piece) => piece.step === step);
    const xOf = ({ line }: { readonly line: Float64Array | Float32Array }, k: number) => line[k < 0 ? line.length + 3 * k : 3 * k]!;
    // To the collar, its turns, down to where it hangs, to the last turns, those, and down again.
    expect(pieces.map(({ kind }) => kind)).toEqual(["reach", "turns", "rest", "reach", "turns", "rest"]);
    const [front, rear] = own.made.motion.collar_mm;
    expect(xOf(pieces[2]!, -1)).toBeGreaterThan(own.bead_mm);
    expect(xOf(pieces[2]!, -1)).toBeLessThan((front + rear) / 2);
    expect(xOf(pieces[5]!, -1)).toBeGreaterThan((front + rear) / 2);
    expect(xOf(pieces[5]!, -1)).toBeLessThan(rear + THREAD_W);
  });

  it("what is cut off goes up with the hand and toward the tier from where the blades met, and what stands under that goes down to the stubs while nothing else that is kept moves", () => {
    const { made, own: butts } = own;
    const { at: middle, end } = butts.cut;
    const past = (point: Vec3): number => sub(point, middle).reduce((sum, value, i) => sum + value * end[i]!, 0);
    const lifted = wingCaseAt(made, during("lift", 1));
    const [ends, kept] = [fibersOf(lifted.spare.barbs), fibersOf(lifted.fibers.barbs)];
    // The blades meet a little over the stubs, and in the middle of what stands there.
    expect(-ends.reduce((sum, [foot]) => sum + past(foot!), 0) / ends.length).toBeGreaterThan(0.14);
    expect(ends.reduce((sum, [foot]) => sum + foot![2], 0) / ends.length).toBeCloseTo(middle[2], 2);
    for (const [trim, up, toward] of [[0.2, 0.455, 0.048], [0.6, 1.795, 0.432], [1, 3.4, 1.2]] as const) {
      const now = wingCaseAt(made, during("trim", trim));
      fibersOf(now.spare.barbs).forEach((points, j) => {
        const [was, is] = [ends[j]!.at(-1)!, points.at(-1)!];
        expect([is[0], is[1] - was[1], was[2] - is[2]]).toEqual([expect.closeTo(was[0], 5), expect.closeTo(up, 2), expect.closeTo(toward, 3)]);
        // Nothing of the piece is from under the blades.
        for (const [x, y, z] of points) expect(past([x, y - up, z + toward])).toBeGreaterThan(-0.05);
      });
      fibersOf(now.fibers.barbs).forEach((points, j) => {
        expect(points.slice(0, -1)).toEqual(kept[j]!.slice(0, -1));
        const stands = past(points.at(-1)!) - past(kept[j]!.at(-1)!);
        // After the case's own fibers come the tips, which are legs, and those are not cut.
        if (trim === 1 || j >= ends.length) expect(stands).toBeCloseTo(0, 6);
        else if (trim === 0.2) expect(past(points.at(-1)!)).toBeCloseTo(0, 4);
        else expect(stands).toBeGreaterThan(0.01);
      });
    }
  });
});

describe("before and after the fold", () => {
  it("a body in front of the roots is moved behind the tips while they stand there, and left where it asks once they are legs", () => {
    const pattern = patternOf({});
    const thorax = pattern.steps.find((step) => step.op === "herl_wrap")!;
    const collar = { ...thorax, id: "collar", params: { ...thorax.params, from: 0.27, to: 0.205, turns: 1, profile: { type: "constant", r_mm: 1.3 } } } as typeof thorax;
    const withCollar = (at: number): StepOutcome => {
      const steps = [...pattern.steps.slice(0, at), collar, ...pattern.steps.slice(at)];
      return stackSteps({ ...pattern, steps }, buildArmature(nymph, "14"), materials).steps[at]!;
    };
    const folds = pattern.steps.findIndex(({ op }) => op === "wing_case");
    const [before, after] = [withCollar(folds), withCollar(folds + 1)];
    if (before.status !== "built" || before.kind !== "shell" || after.status !== "built" || after.kind !== "shell") throw new Error("a collar was not built");
    expect(before.seated).toEqual([{ field: "to", asked: 0.205, at: 0.221, against: "tips", by: "wingcase_tiein" }]);
    expect(before.shell.span.from).toBeCloseTo(0.221, 9);
    expect(after.seated).toBeUndefined();
    expect(after.shell.span.from).toBeCloseTo(0.205, 9);
  });
});

describe("P9: under later turns", () => {
  const long: Fly = { change: { whip: { turns: 7 } } };

  it("a whip finish that ends at the rear edge of the collar holds nothing more, and the legs stay as they are", () => {
    const { made, whip } = own;
    expect(whip.band_mm[1]).toBeLessThan(made.motion.collar_mm[1] + 0.05);
    const [before, after] = [wingCaseAt(made, WING_DONE), wingCaseAt(made, WING_DONE, { by: whip, wound: whip.turns })];
    legsOf(made, before.fibers).forEach((points, j) => {
      const now = legsOf(made, after.fibers)[j]!;
      expect(norm(sub(now[now.length - 1]!, points[points.length - 1]!))).toBeLessThan(0.3);
    });
  });

  it.each([{ change: { whip: { turns: 5 } } }, { change: { whip: { turns: 5 } }, size: "16" }, long, { change: { whip: { turns: 12 } } }, { ...long, size: "16" }] as const)("one that goes on past it lays the legs back under its turns, and they leave from its own rear edge: %o", (fly) => {
    const { made, whip } = tie(fly);
    const past = (held: WhipFinishResult) => held.band_mm[1] - made.motion.collar_mm[1];
    expect(past(whip)).toBeGreaterThan(0.5 * THREAD_W);
    const held = wingCaseAt(made, WING_DONE, { by: whip, wound: whip.turns }).fibers;
    expect(throughOf(whip.geometry, held).most_mm).toBeLessThan(0);
    // Nor does anything stand through the turns that are on, on the way.
    const { indices, segmentCount } = whip.geometry;
    for (const wound of [0.3, 0.6, 1, 1.5, 2.5]) {
      const on = { ...whip.geometry, indices: indices.slice(0, (indices.length / segmentCount) * Math.floor((segmentCount * wound) / whip.turns)) };
      // How far out they stand is known to a sixteenth of the turns' width, so a band of twelve is left out: what lies just in front of the first turn is taken for being under it.
      if (whip.turns < 8) expect(throughOf(on, wingCaseAt(made, WING_DONE, { by: whip, wound }).fibers).most_mm, `${wound} turns on`).toBeLessThan(0);
    }
    // As they were stroked back they would stand through it.
    expect(throughOf(whip.geometry, made.fibers).most_mm).toBeGreaterThan(0.02);
    const was = legsOf(made, made.fibers);
    legsOf(made, held).forEach((points, j) => expect(lengthOf(points)).toBeCloseTo(lengthOf(was[j]!), 3));
  });

  it("no barbule springs up as its leg goes back past where the turns press it: in a thousandth of a turn none goes further than 0.04 mm", () => {
    // That is while the legs go back the most. A little later the turns come so near to a few that they go down up to 0.08 mm in that time.
    const { made, whip } = tie({ change: { whip: { station: 0.28 } } });
    const at = (wound: number) => wingCaseAt(made, WING_DONE, { by: whip, wound }).fibers.barbules.positions;
    let [before, furthest] = [at(0.04), 0];
    for (let k = 1; k <= 70; k++) {
      const now = at(0.04 + 0.001 * k);
      for (let p = 0; p < now.length; p += 3) furthest = Math.max(furthest, Math.hypot(now[p]! - before[p]!, now[p + 1]! - before[p + 1]!, now[p + 2]! - before[p + 2]!));
      before = now;
    }
    expect(furthest).toBeGreaterThan(0.003);
    expect(furthest).toBeLessThan(0.04);
  });
});

describe("what is refused, each beside one that is built", () => {
  it("more legs than the bunch has tips, or a number of them that is no count", () => {
    expect(reasonOf({ change: { wingcase: { legsFromTips: 7 } } })).toMatch(/^legsFromTips 7 makes 14 legs, 7 on each side, and the bunch has only 12 tips \(/);
    for (const legsFromTips of [-1, 1.5]) expect(reasonOf({ change: { wingcase: { legsFromTips } } })).toContain("legsFromTips is a whole number from 0 up, got");
    expect(() => tie({ change: { wingcase: { legsFromTips: 5 } } })).not.toThrow();
  });

  it("turns that do not lie over the roots of the tips", () => {
    expect(reasonOf({ change: { wingcase: { to: 0.3 } } })).toMatch(/^the tips leave the armature at station 0\.\d+, and the turns that tie the case down lie from 0\.\d+ to 0\.\d+, not over that, so nothing would hold the legs back; put to nearer to where the tips leave$/);
    expect(() => tie({ change: { wingcase: { to: 0.2 } } })).not.toThrow();
  });

  it("butts that are too short to be held by the turns", () => {
    expect(reasonOf({ change: { wingcase_tiein: { buttLength: { mm: 3 } } } })).toMatch(/^the bunch's butts are too short: one is 2\.\d+ mm from where it leaves the turns to where it was cut, and it is 4\.\d+ mm over the body to the collar, past which 0\.2 mm are needed to hold it by/);
    expect(() => tie({ change: { wingcase_tiein: { buttLength: { mm: 5 } } } })).not.toThrow();
  });

  it("a case that starts somewhere else than where the butts leave their turns", () => {
    expect(reasonOf({ change: { wingcase: { from: 0.45 } } })).toContain("from 0.45 is not where the butts of the bunch leave its turns, which is station 0.52");
    expect(() => tie({ change: { wingcase: { from: 0.525 } } })).not.toThrow();
  });
});

describe("the seed", () => {
  const tipsOf = ({ own: { tips } }: { readonly own: FromButts }) => Array.from(tips.swept);

  it("each step has its own: with the same bunch another seed has other legs", () => {
    const { made, tied, butts, geometry } = own;
    const [one, two] = [1, 2].map((seed) => wingFromButts(LAST_STEPS.wingcase.to === 0.1 ? { ...LAST_STEPS.wingcase, to: made.span.from } : LAST_STEPS.wingcase, geometry, made.motion.under, seed, materials, NYMPH_THREAD, { ...tied, butts }));
    expect(one!.fromButts!.tips.swept).not.toEqual(two!.fromButts!.tips.swept);
  });

  it("gives the same fly each time and another one with another seed", () => {
    const again = tie();
    expect(again.made.fibers).toEqual(own.made.fibers);
    expect(again.made.fromButts!.secure.geometry).toEqual(own.own.secure.geometry);
    expect(tipsOf(tie({ seed: 7 }))).not.toEqual(tipsOf(own));
  });
});
