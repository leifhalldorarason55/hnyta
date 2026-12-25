/**
 * The tie_in operation, for a bundle of fibers: where its fibers lie and
 * stand, the turns that pin them, the surface it leaves, its barbules, what
 * waits for a generator of its own, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings B1 to B8
 * in the header of tiein.ts, not with the package's helpers. stack.test.ts has
 * what the step runner does with a bunch, seating.test.ts the rule about beads
 * (heldClear), and golden.test.ts its fingerprints. tail.test.ts has the bind
 * in full, which the two share.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  BARBULE_POINTS,
  bareRadiusProfile,
  buildArmature,
  DEFAULT_TIE_IN_COUNT,
  profileRadiusAt,
  samplePath,
  stackSteps,
  threadWrap,
  TIE_IN_VARIES,
  tieIn,
  type ArmatureGeometry,
  type FiberSet,
  type RadiusProfile,
  type TieInParams,
  type TieInResult,
  type Vec3,
} from "../src/index";
import { overWire } from "../src/bind";
import { whereOver } from "../src/surface";
import { tieInWaits } from "../src/tiein";
import { hexTube, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_LEAD, materials, norm, nymph, NYMPH_FROM_TIPS, plasticTube, reachOut, sub, vec, withFibers } from "./fixtures";

const DEG = 180 / Math.PI;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const FIBER_R = 0.04;
const THREAD = "thread_8_0_black";
/** Five turns of the library's thread, 0.12 mm wide, a width and a quarter apart, and the width the last of them has itself. */
const BIND_MM = 0.87;
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");
/** The armature with thread over all of it. On the hook that is a level surface at 0.27 mm. */
const threaded = (g: ArmatureGeometry): RadiusProfile => threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, g, bareRadiusProfile(g), 0, materials).over;
const level = threaded(hook);
/** The same with a body on it from a sample on, as the nymph's abdomen is behind the station of its wing case. */
const bodyFrom = (sample: number, r_mm: number, on = level): RadiusProfile => ({
  radii_mm: on.radii_mm.map((r, i) => (i >= sample ? r_mm : r)),
  cornerRadii_mm: on.cornerRadii_mm.map((r, i) => (i >= sample ? r_mm : r)),
});
const turned = ({ radii_mm, cornerRadii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm).reverse(), cornerRadii_mm: Float64Array.from(cornerRadii_mm).reverse() });

const asks = (changes: Partial<TieInParams> = {}): TieInParams => ({ material: LIBRARY_FIBERS, station: 0.6, ...changes });
interface On {
  readonly g?: ArmatureGeometry;
  readonly under?: RadiusProfile;
  readonly seed?: number;
  readonly library?: MaterialLibrary;
}
const tie = (changes: Partial<TieInParams> = {}, { g = hook, under = g === hook ? level : threaded(g), seed = 4127, library = materials }: On = {}): TieInResult => tieIn(asks(changes), g, under, seed, library, THREAD);

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);

describe("the sets", () => {
  it("a bunch whose step gives no count: 10 fibers of 26 points, one more where they go up over an edge, and about 4,300 barbules", () => {
    const flat = tie();
    expect(DEFAULT_TIE_IN_COUNT).toBe(10);
    expect([flat.fibers.barbs.fiberCount, flat.fibers.barbs.pointCount]).toEqual([10, 260]);
    expect(tie({}, { under: bodyFrom(153, 0.8) }).fibers.barbs.pointCount).toBe(270);
    expect(flat.fibers.barbules.fiberCount).toBeGreaterThan(4200);
    expect(flat.fibers.barbules.fiberCount).toBeLessThan(5200);
    for (const set of [flat.fibers.barbs, flat.fibers.barbules]) {
      expect(set.starts).toHaveLength(set.fiberCount + 1);
      expect([set.positions.length / 3, set.radii_mm.length, set.u.length, set.along.length, set.shade.length, set.depth.length]).toEqual(Array(6).fill(set.pointCount));
      expect(set.positions.every(Number.isFinite)).toBe(true);
      expect(new Set(set.u)).toEqual(new Set([0]));
    }
  });
});

describe("B1 to B3: the station, the bind and the edge", () => {
  it("on a level surface the bind is a tail's: 5 turns that end at the station, over butts side by side on the top, touching", () => {
    const { wrap, span, fibers, station, pointing, around, leaves_mm, leavesAt } = tie();
    expect(wrap.totalTurns).toBeCloseTo(5, 9);
    expect([station, pointing, span.to]).toEqual([0.6, "rear", 0.6]);
    expect((span.to - span.from) * ZONE).toBeCloseTo(BIND_MM, 9);
    expect(leaves_mm).toBeCloseTo(0.27 + FIBER_R, 9);
    const butts = fibersOf(fibers.barbs).map((points) => points.slice(0, leavesAt + 1));
    butts.forEach((butt, j) => {
      expect(butt[0]![0]).toBeCloseTo(0.6 * ZONE - BIND_MM, 5);
      expect(butt[leavesAt]![0]).toBeCloseTo(0.6 * ZONE, 5);
      for (const point of butt) {
        expect(offAxis(point)).toBeCloseTo(0.31, 6);
        expect(Math.atan2(point[2], point[1])).toBeCloseTo(around[j]!, 5);
      }
      if (j === 0) return;
      const apart = norm(sub(butt[0]!, butts[j - 1]![0]!));
      expect(apart).toBeGreaterThan(2 * FIBER_R - EPS);
      expect(apart).toBeLessThan(2.03 * FIBER_R);
    });
    expect(around[0]).toBeCloseTo(-around[9]!, 12);
    // The turns lie on the butts at the top and on the thread under the hook.
    const heights = Array.from({ length: wrap.geometry.vertexCount }, (_, v) => offAxis(vec(wrap.geometry.positions, v)));
    expect(Math.max(...heights)).toBeCloseTo(0.27 + 2 * FIBER_R + 0.03, 5);
    expect(Math.min(...heights)).toBeCloseTo(0.27 + 0.03, 5);
  });

  it("where a body begins at the station, the fibers go up to its edge at 45 degrees and leave over it, and the bind ends that far in front", () => {
    for (const r_mm of [0.5, 0.8, 1]) {
      const { wrap, span, fibers, leavesAt, leaves_mm } = tie({}, { under: bodyFrom(153, r_mm) });
      const stands_mm = r_mm - 0.27;
      expect((0.6 - span.to) * ZONE).toBeCloseTo(stands_mm, 9);
      expect((span.to - span.from) * ZONE).toBeCloseTo(BIND_MM, 9);
      expect(wrap.totalTurns).toBeCloseTo(5, 9);
      expect(leaves_mm).toBeCloseTo(r_mm + FIBER_R, 9);
      for (const points of fibersOf(fibers.barbs)) {
        const [foot, edge] = [points[leavesAt - 1]!, points[leavesAt]!];
        expect(offAxis(foot)).toBeCloseTo(0.31, 5);
        expect(offAxis(edge)).toBeCloseTo(r_mm + FIBER_R, 5);
        expect(edge[0] - foot[0]).toBeCloseTo(offAxis(edge) - offAxis(foot), 5);
      }
    }
  });

  it("lies on what is under it at a station between two of the surface's samples too, whichever way it points: a body that ends there raises the sample to each side of its end", () => {
    for (let k = 0; k < 9; k++) {
      const station = 0.6 + (k / 8) * (1 / 255);
      // A body shell from the station on, as herl_wrap or fiber_wrap leaves it.
      const last = Math.floor(station * 255 + 1e-9);
      const under = bodyFrom(last, 0.8);
      for (const [pointing, on, at] of [["rear", under, station], ["front", turned(under), 1 - station]] as const) {
        const { fibers, wrap, leaves_mm, leavesAt } = tie({ station: at, pointing }, { under: on });
        const where = `${pointing} from ${at}`;
        expect(leaves_mm, where).toBeCloseTo(0.8 + FIBER_R, 9);
        for (const points of fibersOf(fibers.barbs)) {
          expect(offAxis(points[0]!), where).toBeCloseTo(0.27 + FIBER_R, 5);
          expect(offAxis(points[leavesAt - 1]!), where).toBeCloseTo(0.27 + FIBER_R, 5);
        }
        const lowest = Array.from({ length: wrap.geometry.vertexCount }, (_, v) => offAxis(vec(wrap.geometry.positions, v))).reduce((least, r) => Math.min(least, r), Infinity);
        expect(lowest, where).toBeCloseTo(0.27 + 0.03, 5);
      }
    }
  });

  it("the butts lie over all of what the bind's turns cross, and that is as far as the samples just past its ends", () => {
    // A ridge a hair in front of the bind, between its end and the sample before that.
    const flat = tie();
    const before = Math.floor(flat.span.from * 255);
    expect(flat.span.from * 255 - before).toBeGreaterThan(0.1);
    const ridge = (radii: Float64Array) => radii.map((r, i) => (i === before ? r + 0.05 : r));
    const under = { radii_mm: ridge(level.radii_mm), cornerRadii_mm: ridge(level.cornerRadii_mm) };
    expect(offAxis(vec(tie({}, { under }).fibers.barbs.positions, 0))).toBeCloseTo(0.27 + 0.05 + FIBER_R, 5);
  });

  it("on the Pheasant Tail Nymph, where its third bunch is tied in at one place as it once was (fromTips.ts): the bind lies on the thread under the thorax and what that goes over, at 0.835 mm from 5.11 to 5.98 mm along the zone, and the fibers leave level with it, over the abdomen's end and its rib", () => {
    const outcome = stackSteps(NYMPH_FROM_TIPS, hook, materials).steps[8]!;
    if (outcome.status !== "built" || outcome.kind !== "tie_in") throw new Error("the fibers of the nymph's wing case are tied in");
    const { span, leaves_mm, leavesAt, fibers } = outcome.tieIn;
    // Of each fiber 10.55 to 11.13 mm stand free.
    const free = fibersOf(fibers.barbs).map((points) => lengthOf(points.slice(leavesAt)));
    expect(Math.min(...free)).toBeCloseTo(10.55, 2);
    expect(Math.max(...free)).toBeCloseTo(11.13, 2);
    expect(span.from * ZONE).toBeCloseTo(5.11, 2);
    expect(span.to * ZONE).toBeCloseTo(5.98, 2);
    // The station is no higher than the bind: 0.777 mm with the thread there.
    expect(leaves_mm).toBeCloseTo(0.835 + FIBER_R, 5);
    // The bind is level, on the highest of what it lies on: the thread on the rib's crest at 5.75 mm. The front of it is over the thread on the lead, at 0.65, and 0.185 clear of that.
    expect(offAxis(vec(fibers.barbs.positions, 0))).toBeCloseTo(0.835 + FIBER_R, 5);
  });

  it("with a tagTo the bind and the butts reach to that station, in as many turns as that takes at the same distance", () => {
    const { wrap, span, fibers } = tie({ tagTo: 0.3 });
    expect(span).toEqual({ from: 0.3, to: 0.6 });
    // 3.45 mm of thread, one width more than its turns travel.
    expect(wrap.totalTurns).toBeCloseTo((0.3 * ZONE - 0.12) / 0.15, 9);
    for (const points of fibersOf(fibers.barbs)) expect(points[0]![0]).toBeCloseTo(0.3 * ZONE, 5);
    // A longer butt leaves less of the same fiber free.
    expect(tie().length_mm - tie({ tagTo: 0.3 }).length_mm).toBeCloseTo(0.3 * ZONE - BIND_MM, 9);
  });

  it("a bunch that points to the front is the one that points to the rear, turned round", () => {
    // The tube is the same from both ends, and the surface on it is not.
    const g = tube;
    const zone_mm = g.tyingZone.length_mm;
    const bare = bareRadiusProfile(g);
    const high: RadiusProfile = { radii_mm: bare.radii_mm.map((r, i) => (i >= 128 ? r + 0.4 : r)), cornerRadii_mm: bare.cornerRadii_mm.map((r, i) => (i >= 128 ? r + 0.4 : r)) };
    for (const tag of [undefined, 0.25] as const) {
      const rear = tie({ station: 0.51, pointing: "rear", ...(tag === undefined ? {} : { tagTo: tag }) }, { g, under: high });
      const front = tie({ station: 1 - 0.51, pointing: "front", ...(tag === undefined ? {} : { tagTo: 1 - tag }) }, { g, under: turned(high) });
      expect([front.pointing, front.station]).toEqual(["front", 0.49]);
      expect([front.span.from, front.span.to]).toEqual([expect.closeTo(1 - rear.span.to, 12), expect.closeTo(1 - rear.span.from, 12)]);
      expect([front.length_mm, front.leaves_mm]).toEqual([expect.closeTo(rear.length_mm, 9), expect.closeTo(rear.leaves_mm, 9)]);
      let furthest = 0;
      for (const set of ["barbs", "barbules"] as const) {
        const [a, b] = [rear.fibers[set], front.fibers[set]];
        expect(b.pointCount).toBe(a.pointCount);
        // The barbs are mirrored point for point. The barbules stand to their own sides again.
        if (set === "barbules") continue;
        for (let p = 0; p < a.pointCount; p++) furthest = Math.max(furthest, norm(sub(vec(b.positions, p), [zone_mm - a.positions[3 * p]!, a.positions[3 * p + 1]!, a.positions[3 * p + 2]!])));
      }
      expect(furthest).toBeLessThan(1e-5);
      expect(Math.max(...rear.over.radii_mm.map((r, i) => Math.abs(r - front.over.radii_mm[255 - i]!)))).toBeLessThan(1e-9);
      expect(front.over.radii_mm.some((r, i) => r > turned(high).radii_mm[i]!)).toBe(true);
    }
  });
});

describe("B2: the turns over the end of a wire that is bound under the hook", () => {
  /** A wire as thick as 0.15 mm that is bound under the hook from 6.3 to 6.6 mm along the zone: that high there, and on top as the thread is. */
  const [from_mm, to_mm] = [6.3, 6.6];
  const wired = (on = level, high_mm = 0.42): RadiusProfile => {
    const radii_mm = on.radii_mm.map((r, i) => ((i / 255) * ZONE >= from_mm && (i / 255) * ZONE <= to_mm ? high_mm : r));
    return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
  };
  const over = (lowest: RadiusProfile, changes: Partial<TieInParams> = {}, under = level) => tieIn(asks(changes), hook, under, 4127, materials, THREAD, { heights: whereOver(lowest, under), radius_mm: 0 });

  it("the thread's place over such a wire: as far out as the wire right under it, straight from there to the surface on the line that touches both, and on the surface from there", () => {
    const [beside, lowest] = [0.27, 0.42];
    const at = (degrees: number) => overWire(beside, lowest, 0, Math.cos(degrees / DEG));
    expect(at(0)).toBe(lowest);
    expect([at(180), at(90), overWire(beside, beside, 0, 1), overWire(beside, 0.2, 0, 1)]).toEqual([beside, beside, beside, beside]);
    // The wire is a circle 0.075 mm thick from its middle, 0.345 mm out. The line that touches it and the surface faces this far round from it.
    const faces = Math.acos((beside - 0.075) / 0.345) * DEG;
    expect(faces).toBeCloseTo(55.6, 1);
    expect(at(faces + 0.01)).toBe(beside);
    expect(at(faces - 0.01)).toBeCloseTo(beside, 6);
    let straight = 0;
    for (let degrees = 0; degrees < faces; degrees += 1) {
      const [out, c, s] = [at(degrees), Math.cos(degrees / DEG), Math.sin(degrees / DEG)];
      // Over the wire itself and over the surface, and on that line where it is not held in by the wire.
      const aside = 0.345 * s;
      expect(out).toBeGreaterThan(Math.max(beside, aside < 0.075 ? 0.345 * c + Math.sqrt(0.075 * 0.075 - aside * aside) : 0) - 1e-12);
      if (out === lowest) continue;
      straight++;
      expect(out * Math.cos((degrees - faces) / DEG)).toBeCloseTo(beside, 9);
    }
    expect(straight).toBeGreaterThan(30);
    // Asked at 72 and 79.5 hundredths, as on the nymph.
    expect(overWire(0.72, 0.795, 0, 1)).toBe(0.795);
    expect(overWire(0.72, 0.795, 0, 0.5)).toBe(0.72);
  });

  it("they go over it with a thread's thickness, wherever it is under them, and lie elsewhere where they lie without it, bit for bit", () => {
    const [plain, made] = [tie(), over(wired())];
    const [was, now] = [plain.wrap.geometry, made.wrap.geometry];
    let lifted = 0;
    for (let v = 0; v < now.vertexCount; v++) {
      const [a, b] = [vec(was.positions, v), vec(now.positions, v)];
      expect(b[0]).toBe(a[0]);
      if (norm(sub(a, b)) === 0) continue;
      lifted++;
      expect(b[1]).toBeLessThan(0);
      expect(offAxis(b)).toBeGreaterThan(offAxis(a));
      // Half the thread's width past either end of the wire, and a sample of the surface.
      expect(b[0]).toBeGreaterThan(from_mm - 0.06 - ZONE / 255);
      expect(b[0]).toBeLessThan(to_mm + 0.06 + ZONE / 255);
    }
    expect(lifted).toBeGreaterThan(10);
    for (let x = from_mm + ZONE / 255; x < to_mm - ZONE / 255; x += 0.02) {
      const out = reachOut(now, x, 0);
      // The turns are a width and a quarter apart, and between two of them there is none.
      if (out > 0) expect(out).toBeGreaterThan(0.42 + 0.025);
      expect(out).toBeLessThan(0.42 + 0.03 + EPS);
      expect(reachOut(now, x, 90)).toBeCloseTo(reachOut(was, x, 90), 9);
    }
    // The fibers and the surface it says it leaves are the same.
    expect(made.fibers.barbs.positions).toEqual(plain.fibers.barbs.positions);
    expect([made.over, made.below]).toEqual([plain.over, plain.below]);
  });

  it("over a wire thicker than the hook too, round which the thread leaves it above the middle of that: every place of the turns is a number, and over the wire", () => {
    const thick = over(wired(level, 0.27 + 0.8));
    expect([...thick.wrap.geometry.positions, ...thick.wrap.geometry.normals].every(Number.isFinite)).toBe(true);
    for (const x of [6.4, 6.45, 6.5]) for (const degrees of [0, 15, 30]) {
      const [out, s] = [reachOut(thick.wrap.geometry, x, degrees), Math.sin(degrees / DEG)];
      // The wire is 0.4 mm thick from its middle, and that is 0.67 mm out.
      if (out > 0) expect(out).toBeGreaterThan(0.67 * Math.cos(degrees / DEG) + Math.sqrt(0.16 - 0.67 * 0.67 * s * s) + 0.01);
    }
  });

  it("without a wire there, or with one as low as what is beside it, nothing is changed, also where the bunch points to the front", () => {
    for (const changes of [{}, { pointing: "front" }] as const) {
      const plain = tie(changes);
      for (const lowest of [{ ...level }, wired(level, 0.27), wired(level, 0.2)]) expect(over(lowest, changes).wrap.geometry.positions).toEqual(plain.wrap.geometry.positions);
    }
    // And over a wire a bunch that points to the front goes over it as one that points to the rear does, turned round.
    const [rear, front] = [over(wired(), { station: 0.6 }), over(turned(wired()), { station: 0.4, pointing: "front" })];
    for (const x of [6.35, 6.45, 6.55]) for (const degrees of [0, 20, 40]) {
      const [a, b] = [reachOut(rear.wrap.geometry, x, degrees), reachOut(front.wrap.geometry, ZONE - x, degrees)];
      // Each cross-section is out as far as halfway to the next, and the two are not cut at the same places.
      if (a > 0 && b > 0) expect(Math.abs(a - b)).toBeLessThan(0.012);
    }
  });
});

describe("B5: how long", () => {
  it("the longest fiber is as long as the middle of the material's, butt and all, and the others up to 0.08 shorter", () => {
    expect(TIE_IN_VARIES).toBe(0.08);
    for (const [library, material, whole_mm] of [[materials, LIBRARY_FIBERS, 12], [withFibers({ made: { fiberLength_mm: [4, 6] } }), "made", 5]] as const) {
      let shortest = 1;
      for (const seed of [0, 1, 2, 3]) {
        const result = tie({ material }, { library, seed });
        const lengths = fibersOf(result.fibers.barbs).map(lengthOf);
        expect(Math.max(...lengths)).toBeCloseTo(whole_mm, 4);
        shortest = Math.min(shortest, Math.min(...lengths) / whole_mm);
        expect(result.length_mm).toBeCloseTo(whole_mm - BIND_MM, 9);
      }
      expect(shortest).toBeGreaterThan(0.92 - 1e-6);
      expect(shortest).toBeLessThan(0.94);
    }
  });

  it("with a length the longest stands that far free, whichever way it points and however it is bound, and nothing of the bind is changed", () => {
    for (const changes of [{}, { tagTo: 0.4 }, { pointing: "front" }] as const) {
      const [plain, made] = [tie(changes), tie({ ...changes, length: { ratio: 0.5 } })];
      const free = fibersOf(made.fibers.barbs).map((points) => lengthOf(points.slice(made.leavesAt)));
      expect(Math.max(...free)).toBeCloseTo(0.5 * ZONE, 4);
      expect(made.length_mm).toBeCloseTo(0.5 * ZONE, 9);
      expect([made.wrap, made.over, made.below, made.span, made.around]).toEqual([plain.wrap, plain.over, plain.below, plain.span, plain.around]);
      expect(fibersOf(made.fibers.barbs).map((points) => points.slice(0, made.leavesAt + 1))).toEqual(fibersOf(plain.fibers.barbs).map((points) => points.slice(0, plain.leavesAt + 1)));
    }
  });
});

describe("B6: the free fibers", () => {
  /** How a piece goes: its rise in degrees, and how far it goes to +Z. */
  const ways = (points: readonly Vec3[]) => points.slice(1).map((point, k) => sub(point, points[k]!)).map((way) => ({ rises: Math.asin(way[1] / norm(way)) * DEG, aside: way[2] / norm(way) }));

  it("leave flat, stand up about 20 degrees within a millimetre and less toward their tips, and fan out a little to either side", () => {
    for (const seed of [0, 1, 2]) {
      const { fibers, leavesAt } = tie({}, { seed });
      const all = fibersOf(fibers.barbs);
      const tips = all.map((points) => {
        const free = ways(points.slice(leavesAt));
        expect(free[0]!.rises).toBeLessThan(5);
        expect(Math.max(...free.map(({ rises }) => rises))).toBeGreaterThan(14);
        expect(Math.max(...free.map(({ rises }) => rises))).toBeLessThan(22);
        expect(free.at(-1)!.rises).toBeGreaterThan(4);
        expect(free.at(-1)!.rises).toBeLessThan(11);
        return free.at(-1)!.aside;
      });
      // The first fiber is the one furthest to -Z.
      expect(tips[0]! + tips[1]!).toBeLessThan(0);
      expect(tips[8]! + tips[9]!).toBeGreaterThan(0);
      for (const aside of tips) expect(Math.abs(aside)).toBeLessThan(Math.sin(5.1 / DEG));
      // The tips are over the hook and out of the way of what is wound in front of them.
      for (const points of all) expect(points.at(-1)![1]).toBeGreaterThan(1.5);
    }
  });

  it.each([
    { name: "a body that begins at the station", under: bodyFrom(153, 0.8) },
    { name: "a body that stands far over the station, some way behind it", under: bodyFrom(190, 2) },
    { name: "a level surface", under: level },
  ])("$name: no fiber and no barbule goes into it, and the fibers are as long as they were", ({ under }) => {
    const { fibers, station } = tie({}, { under });
    let nearest = Infinity;
    for (const [set, radius_mm] of [[fibers.barbs, FIBER_R], [fibers.barbules, 0]] as const) {
      for (let p = 0; p < set.pointCount; p++) {
        const at = vec(set.positions, p);
        if (at[0] < station * ZONE - EPS || at[0] > ZONE) continue;
        nearest = Math.min(nearest, offAxis(at) - (set === fibers.barbs ? set.radii_mm[p]! : radius_mm) - profileRadiusAt(under, Math.max(station, at[0] / ZONE)));
      }
    }
    expect(nearest).toBeGreaterThan(-1e-5);
    expect(Math.max(...fibersOf(fibers.barbs).map(lengthOf))).toBeCloseTo(12, 4);
  });

  it("a bunch that points to the front keeps clear of the hook's own eye, and not of a mirror image of its bend", () => {
    // The double hook's eye stands up in front of the zone, where fibers tied in at station 0 go.
    const double = buildArmature(library.double_salmon!, "10");
    const on = threaded(double);
    const wire = double.paths.flatMap((path) => {
      const { count, positions, radii_mm } = samplePath(path);
      return Array.from({ length: count }, (_, k) => ({ at: vec(positions, k), r_mm: radii_mm[k]! }));
    });
    let nearest = Infinity;
    for (const seed of [1, 2]) {
      const { fibers } = tie({ station: 0, pointing: "front" }, { g: double, under: on, seed });
      for (const points of fibersOf(fibers.barbs)) {
        for (let k = 1; k < points.length; k++) {
          for (const share of [0, 0.25, 0.5, 0.75]) {
            const at = [0, 1, 2].map((axis) => points[k - 1]![axis]! * (1 - share) + points[k]![axis]! * share) as unknown as Vec3;
            if (at[0] < 0) for (const { at: middle, r_mm } of wire) nearest = Math.min(nearest, norm(sub(at, middle)) - r_mm);
          }
        }
      }
    }
    expect(nearest).toBeGreaterThan(FIBER_R / 2);
    expect(nearest).toBeLessThan(0.1);
  });

  it("their barbules stand on the free part alone and lie level beside it, so the bunch is a flat sheet, and each knows its place on its fiber", () => {
    const { fibers, stands, station } = tie();
    const { barbs, barbules } = fibers;
    expect(stands).toHaveLength(barbules.fiberCount);
    let [up, aside] = [0, 0];
    let furthest = 0;
    for (let f = 0; f < barbules.fiberCount; f++) {
      const [root, tip] = [vec(barbules.positions, BARBULE_POINTS * f), vec(barbules.positions, BARBULE_POINTS * (f + 1) - 1)];
      expect(root[0]).toBeGreaterThan(station * ZONE);
      const on = Math.floor(stands[f]!);
      const [a, b] = [vec(barbs.positions, on), vec(barbs.positions, on + 1)];
      const at: Vec3 = [0, 1, 2].map((axis) => a[axis]! + (stands[f]! - on) * (b[axis]! - a[axis]!)) as unknown as Vec3;
      furthest = Math.max(furthest, norm(sub(root, at)));
      const along = norm(sub(b, a));
      const way = sub(tip, root);
      const [t, w] = [sub(b, a).map((value) => value / along) as unknown as Vec3, norm(way)];
      const on_mm = way[0] * t[0] + way[1] * t[1] + way[2] * t[2];
      // Along the fiber to its tip, and more to the side than up or down.
      expect(on_mm / w).toBeGreaterThan(0.8);
      up += Math.abs(way[1] - on_mm * t[1]);
      aside += Math.abs(way[2] - on_mm * t[2]);
    }
    expect(furthest).toBeLessThan(FIBER_R + EPS);
    expect(up).toBeLessThan(0.6 * aside);
  });
});

describe("B7 and B8: what it leaves, and where it comes from", () => {
  it("raises the bind to a fiber and a thread over the surface, and the way up to the edge as high as the fibers on it, and changes nothing else", () => {
    const under = bodyFrom(153, 0.8);
    const { over, span } = tie({}, { under });
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
      if (x >= 0.6 || x < span.from - 1 / 255) expect(over.radii_mm[i]).toBe(under.radii_mm[i]);
      else if (x > span.from && x < span.to) expect(over.radii_mm[i]).toBeCloseTo(0.27 + 2 * FIBER_R + 0.03, 9);
      else if (x > span.to + 1 / 255) {
        // The fibers go up a millimetre for each they go back, and end on the body's edge.
        expect(over.radii_mm[i]).toBeCloseTo(0.8 + 2 * FIBER_R - (0.6 - x) * ZONE, 9);
      }
    }
  });

  it("a bunch that points to the front leaves the same behind it, turned round: the way up on its own side of the station", () => {
    // The hook's zone is not the same from both ends, but a level surface with a body on it is.
    const under = bodyFrom(153, 0.8);
    const [rear, front] = [tie({}, { under }).over, tie({ station: 0.4, pointing: "front" }, { under: turned(under) }).over];
    let raised = 0;
    for (let i = 0; i < 256; i++) {
      expect(front.radii_mm[255 - i], `sample ${255 - i}`).toBeCloseTo(rear.radii_mm[i]!, 9);
      if (front.radii_mm[255 - i]! > 0.5 && i < 153) raised++;
    }
    expect(raised).toBeGreaterThan(5);
  });

  it("is held straight over its place, 0.3 of its length up", () => {
    const { held_mm, length_mm } = tie();
    expect(held_mm).toEqual([0, 0.3 * length_mm, 0]);
  });
});

describe("the seed", () => {
  it("the same gives the same bunch, and another gives another; the bind and the surface are the same with any", () => {
    const [a, b, c] = [tie({}, { seed: 1 }), tie({}, { seed: 1 }), tie({}, { seed: 2 })];
    const bytes = ({ fibers }: TieInResult) => [fibers.barbs, fibers.barbules].map(({ positions }) => Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength).toString("base64"));
    expect(bytes(a).every((each, i) => each === bytes(b)[i])).toBe(true);
    expect(bytes(a).some((each, i) => each === bytes(c)[i])).toBe(false);
    expect(c.wrap).toEqual(a.wrap);
    expect(c.over).toEqual(a.over);
  });
});

describe("what is refused, each beside one that is built", () => {
  const builds = (changes: Partial<TieInParams>, on: On = {}) => expect(tie(changes, on).fibers.barbs.fiberCount).toBeGreaterThan(0);
  const refused = (changes: Partial<TieInParams>, reason: string | RegExp, on: On = {}) => expect(() => tie(changes, on)).toThrow(reason);

  it("a material that is not in the library, and one that is not a bundle of fibers", () => {
    refused({ material: "no_such_fibers" }, /no_such_fibers/);
    refused({ material: LIBRARY_BEAD }, 'tie_in ties in fiber bundles and wire so far, but "tungsten_bead_copper_3_0" is a material of kind "bead"');
    refused({ material: THREAD }, 'is a material of kind "thread"');
    builds({});
  });

  it("no thread before it, one that is not in the library, and one that is no thread", () => {
    const tieWith = (thread: string | undefined) => () => tieIn(asks(), hook, level, 0, materials, thread);
    expect(tieWith(undefined)).toThrow("fibers are tied in with the thread laid before it, and no thread is laid before this step");
    expect(tieWith("no_such_thread")).toThrow(/no_such_thread/);
    expect(tieWith(LIBRARY_LEAD)).toThrow('fibers are tied in with thread, but "lead_wire_0_38" is a material of kind "wire"');
    expect(tieWith("thread_8_0_red")).not.toThrow();
  });

  it("a station or a tagTo that is not one, and a direction that is neither end", () => {
    for (const station of [-0.1, 1.1, Number.NaN, "1" as unknown as number]) refused({ station }, "station is a station from 0 to 1, got");
    for (const tagTo of [-0.1, 2, Number.NaN]) refused({ tagTo }, "tagTo is a station from 0 to 1, got");
    refused({ pointing: "up" as "front" }, 'pointing is "front" or "rear", got "up"');
    for (const pointing of ["front", "rear"] as const) builds({ pointing });
  });

  it("no room for the bind between the station and the end of the zone, whichever way it points", () => {
    refused({ station: 0.07 }, "the 5 turns that pin the fibers take 0.87 mm in front of station 0.07, and there are only 0.805 mm; tie them in further back");
    refused({ station: 0.93, pointing: "front" }, "the 5 turns that pin the fibers take 0.87 mm behind station 0.93, and there are only 0.805 mm; tie them in further forward");
    builds({ station: 0.076 });
    builds({ station: 0.924, pointing: "front" });
    // A bunch that has to climb needs more: 0.53 mm of it here.
    refused({ station: 0.1 }, "the 5 turns that pin the fibers take 1.4 mm in front of station 0.1", { under: bodyFrom(26, 0.8) });
  });

  it("a tagTo with no room for one turn of thread, or on the wrong side", () => {
    // One turn is a width and a quarter of travel, and the width it has itself: 0.27 mm.
    const reason = /^the fibers are pinned from station 0\.6 to tagTo .*, in front of it, and there is not room for one turn of thread between them; move tagTo further from the station$/;
    for (const tagTo of [0.6 - 0.26 / ZONE, 0.6, 0.8]) refused({ tagTo }, reason);
    builds({ tagTo: 0.6 - 0.28 / ZONE });
    refused({ tagTo: 0.3, pointing: "front" }, /, behind it, and there is not room/);
    builds({ tagTo: 0.8, pointing: "front" });
  });

  it("a count that is not a whole number from 1 to 64, and one that does not fit round the armature", () => {
    for (const count of [0, -1, 2.5, Number.NaN, 65]) refused({ count }, "count is a whole number of fibers from 1 to 64, got");
    refused({ count: 25 }, "25 fibers 0.08 mm thick do not fit side by side round a surface of 0.27 mm: at most 24 do");
    for (const count of [1, 24]) builds({ count });
  });

  it("fibers so short that less than a millimetre of the shortest would stand free", () => {
    const of = (mm: number) => ({ library: withFibers({ made: { fiberLength_mm: [mm, mm] } }) });
    refused({ material: "made", count: 1 }, 'a fiber of "made" is 1.86 mm long here, and 0.87 mm of it would be tied down, which leaves less than 1 mm free; move tagTo nearer to the station', of(1.86));
    builds({ material: "made", count: 1 }, of(1.88));
    refused({ tagTo: 0, station: 0.9 }, "which leaves less than 1 mm free");
    builds({ tagTo: 0.1, station: 0.9 });
    refused({ length: { mm: 0.9 } }, "which leaves less than 1 mm free");
  });

  it("a length that is not more than nothing, and one that with the bind is longer than the material comes in", () => {
    refused({ length: { mm: 0 } }, "the bunch's length");
    refused({ length: { mm: 13.2 } }, 'a bunch that stands 13.2 mm free needs a fiber of 14.07 mm, with 0.87 mm of it bound, and "pt_fibers_natural" comes no longer than 14 mm');
    builds({ length: { mm: 13.1 } });
  });

  it("a surface that is not one the armature could have, and one that is not round where they are bound", () => {
    refused({}, /./, { under: { radii_mm: level.radii_mm.slice(1), cornerRadii_mm: level.cornerRadii_mm.slice(2) } });
    const flatFrom = (sample: number) => ({ under: { radii_mm: level.radii_mm, cornerRadii_mm: level.cornerRadii_mm.map((r, i) => (i >= sample ? 0.05 : r)) } });
    refused({}, "A tie_in is built on a round surface only: fibers laid on a flat are not built yet", flatFrom(150));
    // Flats behind the station do not matter to it.
    builds({}, flatFrom(170));
  });

  it("a fiber with no thickness", () => {
    const broken = (fiberRadius_mm: number): On => ({ library: { ...materials, broken: { ...materials[LIBRARY_FIBERS]!, fiberRadius_mm } as MaterialLibrary[string] } });
    refused({ material: "broken" }, "the material's fiberRadius_mm must be a number more than 0, got 0", broken(0));
    builds({ material: "broken" }, broken(0.03));
  });
});

describe("a tie_in that waits for a generator of its own", () => {
  const hexes = buildArmature(hexTube, Object.keys(hexTube.sizes)[0]!);
  const waits = (changes: Partial<TieInParams>, g = hook, surface = level, thread: string | undefined = THREAD) => tieInWaits(asks(changes), g, surface, materials, thread);

  it("is one of tinsel, herl, hackle or hair, or one on flats, whether there is thread to pin it or not", () => {
    for (const material of ["tinsel_oval_gold_small", LIBRARY_HERL, "hackle_cock_ginger", "calf_tail_brown"]) {
      expect(waits({ material })).toBe(true);
      expect(waits({ material, station: 0 }, hook, level, undefined)).toBe(true);
    }
    expect(waits({}, hexes, bareRadiusProfile(hexes))).toBe(true);
    expect(waits({}, hexes, bareRadiusProfile(hexes), undefined)).toBe(true);
    // Flats that the bind reaches, on the side of the station the fibers do not point to.
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: level.radii_mm, cornerRadii_mm: level.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(waits({}, hook, flatAt(140))).toBe(true);
    expect(waits({}, hook, flatAt(165))).toBe(false);
    expect(waits({ pointing: "front" }, hook, flatAt(140))).toBe(false);
    expect(waits({ pointing: "front" }, hook, flatAt(165))).toBe(true);
    expect(waits({ tagTo: 0.3 }, hook, flatAt(90))).toBe(true);
    // Between the bind and the station, where the fibers go up to the edge of a body: the bind ends half a millimetre in front of it.
    const edge = bodyFrom(153, 0.8);
    const flatUp = { radii_mm: edge.radii_mm, cornerRadii_mm: edge.cornerRadii_mm.map((r, i) => (i === 147 ? 0.05 : r)) };
    expect(tie({}, { under: edge }).span.to * 255).toBeLessThan(146);
    expect(waits({}, hook, edge)).toBe(false);
    expect(waits({}, hook, flatUp)).toBe(true);
  });

  it("is not one that can be tied in, or that tieIn refuses for another reason", () => {
    expect(waits({})).toBe(false);
    for (const changes of [{ material: "no_such_fibers" }, { material: LIBRARY_BEAD }, { material: THREAD }, { station: 2 }, { tagTo: -1 }, { count: 0 }, { station: 0.01 }]) expect(waits(changes)).toBe(false);
    expect(waits({}, hook, level, undefined)).toBe(false);
    expect(waits({}, hook, level, LIBRARY_LEAD)).toBe(false);
  });
});
