/**
 * The tie_in operation, for a bunch of fibers that is bound by its middle:
 * where its turns begin and end, what the fibers lie on, how its two ends stand
 * and how they meet, the surface it leaves, its place behind a bead, what it
 * keeps later steps out of, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings M1 to M8
 * in the header of waist.ts, not with the package's helpers. tiein.test.ts has
 * the bunch whose butts are cut, tail.test.ts the bind in full, seating.test.ts
 * the rule about beads by itself, and golden.test.ts the fingerprints.
 */
import type { MaterialLibrary, Pattern, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { bareRadiusProfile, buildArmature, profileRadiusAt, samplePath, stackSteps, threadWrap, type FiberSet, type RadiusProfile, type StepOutcome, type TieInParams, type TieInResult, type Vec3 } from "../src/index";
import { whereOver } from "../src/surface";
import { BUTTS_WIDER, waistTieIn } from "../src/waist";
import { hexTube, library, LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_LEAD, materials, norm, nymph, NYMPH_FROM_TIPS, plasticTube, sub, vec, withFibers } from "./fixtures";

const DEG = 180 / Math.PI;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const FIBER_R = 0.04;
const THREAD = "thread_8_0_black";
const [WIDTH, PITCH] = [0.12, 0.15];
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
/** The hook with thread over all of it: a level surface at 0.27 mm. */
const level = threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: WIDTH }, hook, bareRadiusProfile(hook), 0, materials).over;
/** The same raised to `r_mm` between two places along the zone, in millimetres. */
const raised = (from_mm: number, to_mm: number, r_mm: number): RadiusProfile => {
  const radii_mm = level.radii_mm.map((r, i) => ((i / 255) * ZONE >= from_mm && (i / 255) * ZONE <= to_mm ? r_mm : r));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};

const asks = (changes: Partial<TieInParams> = {}): TieInParams => ({ material: LIBRARY_FIBERS, station: 0.3, tagTo: 0.6, count: 12, pointing: "front", length: { mm: 6 }, buttLength: { mm: 5 }, ...changes });
interface On {
  readonly under?: RadiusProfile;
  readonly seed?: number;
  readonly library?: MaterialLibrary;
  readonly hangs_mm?: number;
}
const tie = (changes: Partial<TieInParams> = {}, { under = level, seed = 4127, library = materials, hangs_mm }: On = {}) => waistTieIn(asks(changes), hook, under, seed, library, THREAD, hangs_mm);

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
/** How long each fiber of an end is past the edge it leaves over. */
const freeOf = ({ fibers, leavesAt }: TieInResult): number[] => fibersOf(fibers.barbs).map((points) => lengthOf(points.slice(leavesAt)));
/** Where the turns of a bind lie along the zone, front first. */
const reachOf = ({ wrap }: TieInResult): readonly [number, number] => {
  const x = wrap.geometry.positions.filter((_, i) => i % 3 === 0);
  return [Math.min(...x), Math.max(...x)];
};

/** The nymph with its third bunch bound by its middle and a thorax that ends where it says, up to the thorax. */
const TIED: TieInParams = { material: LIBRARY_FIBERS, station: 0.221, tagTo: 0.52, count: 12, pointing: "front", length: { ratio: 0.58 }, buttLength: { ratio: 0.56 } };
const fly = (thoraxTo = 0.226, tied: TieInParams = TIED): Pattern => ({
  ...NYMPH_FROM_TIPS,
  steps: NYMPH_FROM_TIPS.steps.flatMap((step) => {
    if (step.id === "wingcase_tiein" && step.op === "tie_in") return [{ ...step, params: tied }];
    if (step.id === "thorax" && step.op === "herl_wrap") return [{ ...step, params: { ...step.params, to: thoraxTo } }];
    return step.id === "wingcase" || step.id === "whip" ? [] : [step];
  }),
});
type Built = Extract<StepOutcome, { readonly status: "built" }>;
const built = <K extends Built["kind"]>(steps: readonly StepOutcome[], id: string, kind: K): Extract<Built, { readonly kind: K }> => {
  const outcome = steps.find((each) => each.step.id === id);
  if (outcome?.status !== "built" || outcome.kind !== kind) throw new Error(`${id} was not built as a ${kind}: ${outcome?.status === "refused" ? outcome.reason : outcome?.status}`);
  return outcome as Extract<Built, { readonly kind: K }>;
};

describe("the two ends", () => {
  it("are the same fibers, of the same material and with the same turns: 12 tips to the front and 12 butts to the rear", () => {
    const { butts, ...tips } = tie();
    expect([tips.pointing, tips.station, butts.pointing, butts.station]).toEqual(["front", 0.3, "rear", 0.6]);
    expect([butts.wrap, butts.over, butts.below, butts.material]).toEqual([tips.wrap, tips.over, tips.below, tips.material]);
    for (const { fibers, leavesAt } of [tips, butts]) {
      expect([fibers.barbs.fiberCount, fibers.barbs.pointCount]).toEqual([12, 12 * (leavesAt + 23)]);
      for (const set of [fibers.barbs, fibers.barbules]) {
        expect([set.positions.length / 3, set.radii_mm.length, set.u.length, set.along.length, set.shade.length, set.depth.length]).toEqual(Array(6).fill(set.pointCount));
        expect(set.positions.every(Number.isFinite)).toBe(true);
        expect(new Set(set.u)).toEqual(new Set([0]));
      }
    }
  });

  it("M6: meet under the thread, each butt where its own tip begins, in the same colour and as thick, and get 1.35 times as thick by the edge they leave over", () => {
    // The thread hangs a millimetre in front of tagTo, so the butts have that far to spread.
    const { butts, ...tips } = tie({}, { hangs_mm: 5.9 });
    const [front, back] = [tips.fibers.barbs, butts.fibers.barbs];
    for (let j = 0; j < 12; j++) {
      const [a, b] = [front.starts[j]!, back.starts[j]!];
      expect(norm(sub(vec(front.positions, a), vec(back.positions, b)))).toBeLessThan(EPS);
      expect(vec(front.positions, a)[0]).toBeCloseTo(5.96, 5);
      expect(back.radii_mm[b]).toBe(front.radii_mm[a]);
      expect(back.along[b]).toBeCloseTo(front.along[a]!, 6);
      expect(back.shade[b]).toBeCloseTo(front.shade[a]!, 6);
      // From the butt's end, 0, to the tip's, 1, and always on.
      const whole = [...Array.from(back.along.subarray(b, back.starts[j + 1]!)).reverse(), ...Array.from(front.along.subarray(a + 1, front.starts[j + 1]!))];
      expect(whole[0]).toBeCloseTo(0, 6);
      expect(whole[whole.length - 1]).toBeCloseTo(1, 6);
      whole.slice(1).forEach((each, k) => expect(each).toBeGreaterThan(whole[k]!));
      // The butt is the dark end, and the tip the light one.
      expect(back.shade[back.starts[j + 1]! - 1]).toBeLessThan(front.shade[front.starts[j + 1]! - 1]! - 0.3);
      const thick = Array.from(back.radii_mm.subarray(b, back.starts[j + 1]!));
      thick.slice(1).forEach((each, k) => expect(each).toBeGreaterThanOrEqual(thick[k]!));
      expect(thick[butts.leavesAt]).toBeCloseTo(BUTTS_WIDER * FIBER_R, 7);
      expect(thick[thick.length - 1]).toBeCloseTo(BUTTS_WIDER * FIBER_R, 7);
      // And the tip gets thinner to its end.
      expect(front.radii_mm[front.starts[j + 1]! - 1]).toBeLessThan(0.5 * FIBER_R);
    }
    expect(BUTTS_WIDER).toBe(1.35);
    // Side by side again at their edge, their middles as far apart as they are wide.
    const edges = fibersOf(back).map((points) => points[butts.leavesAt]!);
    edges.slice(1).forEach((edge, j) => {
      const apart = norm(sub(edge, edges[j]!));
      expect(apart).toBeGreaterThan(2 * BUTTS_WIDER * FIBER_R - EPS);
      expect(apart).toBeLessThan(2.05 * BUTTS_WIDER * FIBER_R);
    });
  });
});

describe("M2: where the turns begin and end", () => {
  it("they begin where the thread hangs, go forward a width and a quarter apart, and end at the station", () => {
    const made = tie({}, { hangs_mm: 6 });
    const [front, rear] = reachOf(made);
    expect([front, rear]).toEqual([expect.closeTo(0.3 * ZONE, 5), expect.closeTo(6 + WIDTH / 2, 5)]);
    const { positions } = made.wrap.geometry;
    expect(positions[0]).toBeGreaterThan(positions[positions.length - 3]!);
    expect(made.wrap.totalTurns).toBeCloseTo((6 + WIDTH / 2 - 0.3 * ZONE - WIDTH) / PITCH, 6);
    expect(made.span).toEqual({ from: 0.3, to: expect.closeTo((6 + WIDTH / 2) / ZONE, 12) });
  });

  it("where nobody knows where it hangs, or it hangs behind tagTo, less than its width in front of that or with no room for a turn, they begin at tagTo", () => {
    for (const hangs_mm of [undefined, 6.9, 8, 2, 0.3 * ZONE + 1.7 * WIDTH, 0.6 * ZONE - 1.45 * WIDTH]) {
      const made = tie({}, { hangs_mm });
      expect(reachOf(made)[1], String(hangs_mm)).toBeCloseTo(0.6 * ZONE, 5);
      expect(made.wrap.totalTurns).toBeCloseTo((0.3 * ZONE - WIDTH) / PITCH, 6);
    }
    // A hair further in front is where it hangs.
    expect(reachOf(tie({}, { hangs_mm: 0.6 * ZONE - 1.55 * WIDTH }))[1]).toBeCloseTo(0.6 * ZONE - 1.05 * WIDTH, 5);
    // A hair more room than that is enough.
    expect(tie({}, { hangs_mm: 0.3 * ZONE + 1.8 * WIDTH }).wrap.totalTurns).toBeCloseTo((2.3 * WIDTH - WIDTH) / PITCH, 6);
  });
});

describe("M3: what the fibers lie on", () => {
  it("they lie side by side on top, touching, all the way under the thread, and the thread lies on them there and on the hook below", () => {
    const made = tie({}, { hangs_mm: 6 });
    const under = fibersOf(made.fibers.barbs).map((points) => points.slice(0, made.leavesAt + 1));
    under.forEach((points, j) => {
      expect(points[0]![0]).toBeCloseTo(6.06, 5);
      expect(points[made.leavesAt]![0]).toBeCloseTo(0.3 * ZONE, 5);
      for (const point of points) {
        expect(offAxis(point)).toBeCloseTo(0.27 + FIBER_R, 6);
        expect(Math.atan2(point[2], point[1])).toBeCloseTo(made.around[j]!, 5);
      }
      if (j === 0) return;
      const apart = norm(sub(points[0]!, under[j - 1]![0]!));
      expect(apart).toBeGreaterThan(2 * FIBER_R - EPS);
      expect(apart).toBeLessThan(2.05 * FIBER_R);
    });
    const { positions, vertexCount } = made.wrap.geometry;
    let [lowest, highest] = [Infinity, 0];
    for (let v = 0; v < vertexCount; v++) {
      const [, y, z] = vec(positions, v);
      if (y > 0 && Math.abs(z) < 0.1) lowest = Math.min(lowest, Math.hypot(y, z));
      if (y < 0 && Math.abs(z) < 0.1) highest = Math.max(highest, Math.hypot(y, z));
    }
    expect(lowest).toBeGreaterThan(0.27 + 2 * FIBER_R - EPS);
    expect(highest).toBeLessThan(0.27 + 0.03 + EPS);
  });

  it("where that steps down they come down with it, 0.2 mm for each along, and are never in it", () => {
    const under = raised(5, 5.5, 0.6);
    const made = tie({}, { under, hangs_mm: 6.5 });
    const rests = (x: number): number => Math.max(0.27, 0.6 - 0.2 * Math.max(0, 5 - x, x - 5.5));
    for (const points of fibersOf(made.fibers.barbs)) {
      for (const point of points.slice(0, made.leavesAt + 1)) {
        // To a sample of the surface, and never lower.
        expect(offAxis(point) - FIBER_R).toBeGreaterThan(profileRadiusAt(under, point[0] / ZONE) - 1e-4);
        expect(Math.abs(offAxis(point) - FIBER_R - rests(point[0]))).toBeLessThan((0.2 * ZONE) / 255 + 1e-4);
      }
    }
  });

  it("the turns go out over the end of a wire that is bound under the hook, and lie elsewhere where they lie without it", () => {
    const wired = raised(4.4, 4.7, 0.42);
    const over = waistTieIn(asks(), hook, level, 4127, materials, THREAD, undefined, { heights: whereOver(wired, level), radius_mm: 0 }).wrap.geometry;
    const plain = tie().wrap.geometry;
    let lifted = 0;
    for (let v = 0; v < over.vertexCount; v++) {
      const [a, b] = [vec(plain.positions, v), vec(over.positions, v)];
      if (norm(sub(a, b)) === 0) continue;
      lifted++;
      expect(b[1]).toBeLessThan(0);
      expect(b[0]).toBeGreaterThan(4.4 - 0.11);
      expect(b[0]).toBeLessThan(4.7 + 0.11);
    }
    expect(lifted).toBeGreaterThan(20);
    for (let v = 0; v < over.vertexCount; v++) {
      const [x, y, z] = vec(over.positions, v);
      if (x > 4.41 && x < 4.69 && y < 0 && Math.abs(z) < 0.02) expect(Math.hypot(y, z)).toBeGreaterThan(0.42 - EPS);
    }
  });
});

describe("M4: how long", () => {
  it("the longest tip and the longest butt are as long as the step says, each from its own edge, and none is more than 0.08 shorter", () => {
    const { butts, ...tips } = tie({ length: { mm: 7 }, buttLength: { ratio: 0.5 } });
    for (const [end, most] of [
      [tips, 7],
      [butts, 0.5 * ZONE],
    ] as const) {
      const free = freeOf(end);
      expect(Math.max(...free)).toBeCloseTo(most, 4);
      expect(Math.min(...free)).toBeGreaterThan(0.92 * most - 1e-4);
      expect(Math.min(...free)).toBeLessThan(0.97 * most);
      expect(end.length_mm).toBeCloseTo(most, 9);
    }
    // Which are the short ones is drawn for each end by itself.
    expect(freeOf(tips).map((each) => each / 7)).not.toEqual(freeOf(butts).map((each) => each / (0.5 * ZONE)));
  });

  it("without a length a tip is the middle of what the material comes in, less what is bound", () => {
    expect(Math.max(...freeOf(tie({ length: undefined })))).toBeCloseTo(12 - 0.3 * ZONE, 4);
  });
});

describe("M5 and M7: how they stand", () => {
  const { butts, ...tips } = tie({ station: 0.4, length: { mm: 7 } });

  it("the tips rise about 36 degrees and less to their ends, the butts about 20 and lie back, and each end lies side by side in the order it was tied in", () => {
    const rises = (end: TieInResult, from: number, to: number): number[] =>
      fibersOf(end.fibers.barbs).map((points) => {
        const [a, b] = [points[Math.round(from * (points.length - 1 - end.leavesAt)) + end.leavesAt]!, points[Math.round(to * (points.length - 1 - end.leavesAt)) + end.leavesAt]!];
        return Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * DEG;
      });
    const within = (list: readonly number[], least: number, most: number): void => list.forEach((each) => (expect(each).toBeGreaterThan(least), expect(each).toBeLessThan(most)));
    within(rises(tips, 0.4, 0.6), 27, 37);
    within(rises(tips, 0.9, 1), 17, 27);
    within(rises(butts, 0.4, 0.6), 11, 20);
    within(rises(butts, 0.9, 1), 4, 11);
    for (const { fibers } of [tips, butts]) {
      const ends = fibersOf(fibers.barbs).map((points) => points[points.length - 1]!);
      // The outer ones lean out to their own side.
      expect(ends[0]![2]).toBeLessThan(-0.55);
      expect(ends[11]![2]).toBeGreaterThan(0.55);
      expect(ends.slice(0, 5).every((end) => end[2] < 0) && ends.slice(7).every((end) => end[2] > 0)).toBe(true);
    }
  });

  it("the tips go to the front and the butts to the rear, and nothing of either lies in the surface or in the hook's eye", () => {
    for (const end of [tips, butts]) {
      for (const points of fibersOf(end.fibers.barbs)) {
        const ahead = points.slice(end.leavesAt).map(([x]) => x);
        ahead.slice(1).forEach((x, k) => (end === tips ? expect(x).toBeLessThan(ahead[k]!) : expect(x).toBeGreaterThan(ahead[k]!)));
      }
      const { barbs, barbules } = end.fibers;
      for (const set of [barbs, barbules]) {
        for (let p = 0; p < set.pointCount; p++) {
          const at = vec(set.positions, p);
          if (at[0] >= 0 && at[0] <= ZONE) expect(offAxis(at)).toBeGreaterThan(profileRadiusAt(level, at[0] / ZONE) - 1e-4);
        }
      }
    }
  });

  it("the barbules stand on the free parts alone, point to the fiber's tip on both ends, and a butt has 0.7 of a tip's, the first at least 0.35 mm past its edge", () => {
    const perMm: number[] = [];
    for (const end of [tips, butts]) {
      const { barbs, barbules } = end.fibers;
      const free = freeOf(end).reduce((sum, each) => sum + each, 0);
      let nearest = Infinity;
      for (let f = 0; f < barbules.fiberCount; f++) {
        const on = end.stands[f]!;
        const point = Math.floor(on);
        const j = barbs.starts.findIndex((_, k) => barbs.starts[k + 1]! > point);
        const foot = vec(barbules.positions, barbules.starts[f]!);
        const edge = vec(barbs.positions, barbs.starts[j]! + end.leavesAt);
        nearest = Math.min(nearest, Math.abs(foot[0] - edge[0]));
        expect(point).toBeGreaterThanOrEqual(barbs.starts[j]! + end.leavesAt);
        // Toward the tip, which on both ends is to the front.
        expect(vec(barbules.positions, barbules.starts[f + 1]! - 1)[0]).toBeLessThan(foot[0]);
      }
      perMm.push(barbules.fiberCount / free);
      expect(nearest).toBeGreaterThan(end === tips ? 0.03 : 0.33);
    }
    expect(perMm[1]! / perMm[0]!).toBeGreaterThan(0.6);
    expect(perMm[1]! / perMm[0]!).toBeLessThan(0.71);
  });
});

describe("M8: what it leaves", () => {
  it("a fiber and a thread over the surface under the turns, the butts from there to tagTo, and nothing else; under the hook the thread alone", () => {
    const { over, below, butts } = tie({}, { hangs_mm: 5.5 });
    expect(butts.over).toBe(over);
    for (let i = 0; i <= 255; i++) {
      const x = (i / 255) * ZONE;
      if (x < 0.3 * ZONE - 0.05 || x > 0.6 * ZONE + 0.05) expect([over.radii_mm[i], below.radii_mm[i]]).toEqual([level.radii_mm[i], level.radii_mm[i]]);
      if (x > 0.3 * ZONE + 0.05 && x < 5.5) {
        expect(over.radii_mm[i]).toBeCloseTo(0.27 + 2 * FIBER_R + 0.03, 6);
        // So many fibers on so thin a hook reach nearly round it, and the thread leaves them close to its underside.
        expect(below.radii_mm[i]).toBeGreaterThan(0.3 - EPS);
        expect(below.radii_mm[i]).toBeLessThan(0.301);
      }
      if (x > 5.65 && x < 0.6 * ZONE - 0.05) expect(over.radii_mm[i]).toBeCloseTo(0.27 + 2 * BUTTS_WIDER * FIBER_R, 6);
    }
  });

  it("another seed gives other fibers, and the turns and the surface are the same with any", () => {
    const [a, b, again] = [tie(), tie({}, { seed: 1 }), tie()];
    expect(again.fibers.barbules.positions).toEqual(a.fibers.barbules.positions);
    expect(b.fibers.barbs.positions).not.toEqual(a.fibers.barbs.positions);
    expect(b.butts.fibers.barbs.positions).not.toEqual(a.butts.fibers.barbs.positions);
    expect([b.over, b.below]).toEqual([a.over, a.below]);
    expect(b.wrap.geometry.positions).toEqual(a.wrap.geometry.positions);
  });
});

describe("on the Pheasant Tail Nymph", () => {
  const arm = (size: "14" | "16") => buildArmature(nymph, size);
  const { steps } = stackSteps(fly(), arm("14"), materials);
  const { tieIn, seated } = built(steps, "wingcase_tiein", "tie_in");

  it("its turns go from the front of the abdomen, a width behind the base for the thorax, up to 0.24 mm behind the bead, 22 of them, and it is not moved", () => {
    const [front, rear] = reachOf(tieIn);
    expect([front, rear]).toEqual([expect.closeTo(0.221 * ZONE, 5), expect.closeTo(0.52 * ZONE, 5)]);
    expect((0.52 - 0.51) * ZONE).toBeLessThan(WIDTH);
    expect(Math.round(tieIn.wrap.totalTurns)).toBe(22);
    expect(front - 0.2 * ZONE).toBeGreaterThan(2 * WIDTH);
    expect(seated).toBeUndefined();
    expect(built(steps, "wingcase_tiein", "tie_in").ahead).toBeUndefined();
  });

  it("laid flat, its longest tip ends one length of the bead past the eye, and all of it stands clear of the bead", () => {
    // The front of the eye, with the wire it is bent of: 1.92 mm in front of station 0.
    const eye_mm = Math.min(...hook.paths.flatMap((path) => { const { count, positions, radii_mm } = samplePath(path); return Array.from({ length: count }, (_, i) => positions[3 * i]! - radii_mm[i]!); }));
    expect(eye_mm).toBeCloseTo(-1.92, 2);
    const bead = built(steps, "bead", "bead").bead;
    const past_mm = Math.max(...freeOf(tieIn)) - tieIn.station * ZONE + eye_mm;
    expect(Math.abs(past_mm - (bead.span.to - bead.span.from) * ZONE)).toBeLessThan(0.25);
    for (const set of [tieIn.fibers.barbs, tieIn.fibers.barbules]) {
      for (let p = 0; p < set.pointCount; p++) {
        const at = vec(set.positions, p);
        if (at[0] >= 0 && at[0] <= bead.span.to * ZONE) expect(offAxis(at)).toBeGreaterThan(profileRadiusAt(bead.over, at[0] / ZONE) - 1e-4);
      }
    }
  });

  it("in size 16, whose bead reaches further back, it is moved back to two widths of the thread behind that, and says so", () => {
    const made = stackSteps(fly(), arm("16"), materials);
    const bunch = built(made.steps, "wingcase_tiein", "tie_in");
    const zone_mm = arm("16").tyingZone.length_mm;
    const rear = made.keepOuts[0]!.rear!;
    expect(rear).toBeGreaterThan(0.221);
    expect(bunch.tieIn.station).toBeCloseTo(rear + (2 * WIDTH) / zone_mm, 12);
    expect(bunch.seated).toEqual([{ field: "station", asked: 0.221, at: bunch.tieIn.station, against: "room", by: "bead" }]);
  });

  it("the thorax ends behind the tips, and so do the turns that tie it off, which would lie in front of it and across them if they were not there", () => {
    const { shell, ties, seated: moved } = built(steps, "thorax", "shell");
    expect(shell.span.to).toBeCloseTo(0.52, 9);
    expect(shell.span.from).toBeGreaterThan(tieIn.station);
    expect(ties!.off!.wrap.span.from).toBeGreaterThan(tieIn.station);
    expect(moved).toBeUndefined();
    // One that ends a little further back, where three turns have room between it and the bead, but not between it and the tips. The same without them, on the fly whose bunch points to the rear.
    const [withTips, without] = [fly(0.25), { ...fly(0.25), steps: fly(0.25).steps.map((step) => (step.id === "wingcase_tiein" ? NYMPH_FROM_TIPS.steps.find(({ id }) => id === step.id)! : step)) }].map((pattern) => built(stackSteps(pattern, arm("14"), materials).steps, "thorax", "shell").ties!.off!.wrap.span);
    expect(without!.from).toBeLessThan(0.221);
    expect(withTips!.from).toBeCloseTo(0.25, 6);
  });

  it("a thorax that is to go further ends at the tips, and says so, and one all in front of them is refused", () => {
    const further = built(stackSteps(fly(0.1), arm("14"), materials).steps, "thorax", "shell");
    expect(further.shell.span.from).toBeCloseTo(0.221, 12);
    expect(further.seated).toEqual([
      { field: "to", asked: 0.1, at: 0.2, against: "bead", by: "bead" },
      { field: "to", asked: 0.1, at: 0.221, against: "tips", by: "wingcase_tiein" },
    ]);
    const front = fly(0.205);
    const refused = stackSteps({ ...front, steps: front.steps.map((step) => (step.op === "herl_wrap" ? { ...step, params: { ...step.params, from: 0.215 } } : step)) }, arm("14"), materials).steps.find(({ step }) => step.id === "thorax");
    expect(refused?.status === "refused" && refused.reason).toMatch(/lies under the tips of the bunch "wingcase_tiein".*nothing is wound in front of them/);
  });

  /** What the fly has after its bunch is bound, with one more step in place of the thorax: what became of that step. */
  const afterBunch = (step: Omit<Step, "id">, bead = true): StepOutcome => {
    const pattern = fly();
    const steps = [...pattern.steps.filter(({ id }) => id !== "thorax" && (bead || (id !== "bead" && id !== "weight"))), { ...step, id: "next" } as Step];
    return stackSteps({ ...pattern, steps }, arm("14"), materials).steps.at(-1)!;
  };
  /** Where a mesh begins, in millimetres from the front end of the zone. */
  const frontOf = ({ positions }: { readonly positions: Float32Array }): number => positions.reduce((least, x, i) => (i % 3 === 0 ? Math.min(least, x) : least), Infinity);
  const THREAD_WRAP = { op: "thread_wrap", params: { material: "thread_8_0_dark_brown", from: 0.5, to: 0.1, pitch_mm: 0.12, layers: 1 } } as const;
  const WHIP = { op: "whip_finish", params: { station: 0.08, turns: 4 } } as const;
  const COIL = { op: "wire_wrap", params: { material: "lead_wire_0_38", from: 0.5, to: 0.1 } } as const;
  const wireTo = (tagTo: number) => ({ op: "tie_in", params: { material: "copper_wire_small", station: 0.5, tagTo } }) as const;

  it.each([true, false])("nothing else that is wound after it goes across its tips either: thread, a whip finish and a coil of wire end behind them, with a bead on the hook: %s", (bead) => {
    const tips_mm = tieIn.station * arm("14").tyingZone.length_mm;
    for (const step of [THREAD_WRAP, WHIP, COIL]) {
      const next = afterBunch(step, bead);
      if (next.status !== "built") throw new Error(`${step.op} was not built`);
      expect("seated" in next && next.seated?.at(-1), step.op).toMatchObject({ against: "tips", by: "wingcase_tiein" });
      const mesh = next.kind === "whip" ? next.whip.geometry : next.kind === "thread" || next.kind === "wire" ? next.wrap.geometry : undefined;
      // Its foot may go on to what stands up beside it, by less than half a width of the thread.
      expect(frontOf(mesh!), step.op).toBeGreaterThan(tips_mm - 0.5 * WIDTH);
    }
  });

  it("a wire bound up to its tips is built, and one bound on under them is refused, for a tie-in is not moved", () => {
    const [behind, across] = [afterBunch(wireTo(0.23)), afterBunch(wireTo(0.21))];
    expect(behind).toMatchObject({ status: "built", kind: "wire_tie_in" });
    expect(across.status === "refused" && across.reason).toMatch(/and the tips of the bunch "wingcase_tiein" keep the tying zone from the front end of the tying zone to station 0\.221: nothing is tied in there before a wing case is folded, so use a station further from them/);
  });

  it("a second bunch bound by its middle leaves room behind the first one's tips, as behind a bead", () => {
    const next = afterBunch({ op: "tie_in", params: { ...TIED, length: { mm: 5 }, buttLength: { mm: 5 }, count: 8 } } as Omit<Step, "id">);
    expect(next.status === "built" && next.kind === "tie_in" && next.seated).toEqual([{ field: "station", asked: 0.221, at: expect.closeTo(0.221 + (2 * WIDTH) / arm("14").tyingZone.length_mm, 9), against: "tips", by: "wingcase_tiein" }]);
  });

  it("no body is wound with it, for its butts are there for a wing case", () => {
    const pattern = fly();
    const steps = pattern.steps.map((step) => (step.id === "thorax" && step.op === "herl_wrap" ? { ...step, op: "fiber_wrap" as const, params: { material: LIBRARY_FIBERS, strands: 3, from: 0.221, to: 0.4, turns: 4, profile: { type: "constant" as const, r_mm: 1.1 }, direction: "counter" as const } } : step));
    expect(built(stackSteps({ ...pattern, steps }, arm("14"), materials).steps, "thorax", "shell").takes).toBeUndefined();
  });
});

describe("what is refused, each beside one that is built", () => {
  const refused = (changes: Partial<TieInParams>, on: On = {}) => expect(() => tie(changes, on));

  it("no tagTo, one that is no station, one in front of the station, and no room for one turn", () => {
    refused({ tagTo: undefined }).toThrow(/is bound from its station to a tagTo.*give it one/);
    refused({ tagTo: 1.2 }).toThrow(/tagTo is a station from 0 to 1, got 1.2/);
    refused({ station: -0.1 }).toThrow(/station is a station from 0 to 1, got -0.1/);
    refused({ tagTo: 0.2 }).toThrow(/one turn of thread takes 0.27 mm: from 0.3 to 0.2 there are -1.15 mm/);
    refused({ tagTo: 0.3 + 0.26 / ZONE }).toThrow(/one turn of thread takes 0.27 mm/);
    expect(tie({ tagTo: 0.3 + 0.28 / ZONE }).wrap.totalTurns).toBeCloseTo(1.07, 1);
  });

  it("one that does not point to the front", () => {
    for (const pointing of ["rear", undefined] as const) refused({ pointing }).toThrow(/points to the "front", got (undefined|"rear"): the other way round is not built/);
  });

  it("tips that with what is bound are longer than the material comes in, butts that are longer than that alone, and lengths of nothing or less", () => {
    // 14 mm is the longest, and 3.45 of it is bound.
    refused({ length: { mm: 10.6 } }).toThrow(/stands 10.6 mm free needs a fiber of 14.05 mm, with 3.45 mm of it bound, and "pt_fibers_natural" comes no longer than 14 mm/);
    expect(tie({ length: { mm: 10.5 } }).length_mm).toBe(10.5);
    refused({ buttLength: { mm: 14.1 } }).toThrow(/the butts are to stand 14.1 mm free, and "pt_fibers_natural" comes no longer than 14 mm/);
    expect(tie({ buttLength: { mm: 13.9 } }).butts.length_mm).toBe(13.9);
    refused({ length: { mm: 0 } }).toThrow(/the bunch's length/);
    refused({ buttLength: { ratio: -0.5 } }).toThrow(/the bunch's buttLength/);
  });

  it("tips so short that one might stand less than a millimetre free", () => {
    refused({ length: { mm: 1.05 } }).toThrow(/the tips would stand 1.05 mm free.*give them a longer length/);
    refused({ length: undefined }, { library: withFibers({ [LIBRARY_FIBERS]: { fiberLength_mm: [4, 5] } }) }).toThrow(/the tips would stand 1.05 mm free.*move tagTo nearer to the station/);
    expect(tie({ length: { mm: 1.1 } }).length_mm).toBe(1.1);
  });

  it("a material that is no bundle of fibers, no thread before it, and a count that is none or does not fit", () => {
    refused({ material: LIBRARY_HERL }).toThrow(/tie_in ties in fiber bundles/);
    refused({ count: 0 }).toThrow(/whole number of fibers from 1 to 64/);
    refused({ count: 40 }).toThrow(/do not fit side by side round a surface of 0.27 mm/);
    for (const thread of [undefined, LIBRARY_LEAD]) expect(() => waistTieIn(asks(), hook, level, 0, materials, thread)).toThrow(/fibers are tied in with (the thread laid before it|thread, but)/);
  });

  it("a surface that is not round where it is bound", () => {
    const hex = buildArmature(hexTube, Object.keys(hexTube.sizes)[0]!);
    expect(() => waistTieIn(asks({ length: { mm: 3 }, buttLength: { mm: 3 } }), hex, bareRadiusProfile(hex), 0, materials, THREAD)).toThrow(/built on a round surface only/);
    const round = buildArmature(plasticTube, "25mm");
    expect(waistTieIn(asks({ station: 0.4, tagTo: 0.5, length: { mm: 3 }, buttLength: { mm: 3 } }), round, bareRadiusProfile(round), 0, materials, THREAD).pointing).toBe("front");
  });

  it("on the fly: one whose tagTo leaves no room for a turn behind the station it is moved to or has", () => {
    const outcome = stackSteps(fly(0.226, { ...TIED, tagTo: 0.23 }), buildArmature(library.nymph_2xl_2xh!, "14"), materials).steps.find(({ step }) => step.id === "wingcase_tiein");
    expect(outcome?.status === "refused" && outcome.reason).toMatch(/one turn of thread takes/);
  });
});
