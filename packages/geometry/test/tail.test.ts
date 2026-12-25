/**
 * The tail_tie_in operation: where its fibers lie and stand, the turns that
 * pin them, the surface it leaves, its barbules, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings T1 to T8
 * in the header of tail.ts and B1 to B4 in that of butts.ts, not with the package's helpers. stack.test.ts has
 * what the step runner does with a tail, seating.test.ts the rule about beads
 * (heldClear), and golden.test.ts its fingerprints.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  BARBULE_POINTS,
  BIND_PITCH,
  BIND_TURNS,
  buildArmature,
  DEFAULT_SPLAY_DEG,
  LENGTH_VARIES,
  MAX_TAIL_FIBERS,
  profileRadiusAt,
  samplePath,
  tailTieIn,
  threadWrap,
  wireWrap,
  type ArmatureGeometry,
  type FiberSet,
  type RadiusProfile,
  type TailResult,
  type TailTieInParams,
  type Vec3,
} from "../src/index";
import { tailWaits } from "../src/tail";
import { branched, dot, hexTube, LIBRARY_FIBERS, LIBRARY_LEAD, materials, norm, nymph, plasticTube, sub, vec, withFibers } from "./fixtures";

const DEG = 180 / Math.PI;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const FIBER_R = 0.04;
const THREAD = "thread_8_0_black";
/** Five turns of the library's thread, 0.12 mm wide, a width and a quarter apart, and the width the last of them has itself. */
const BIND_MM = 0.87;
/** The thickest fibers in the library: 0.12 mm in radius, and up to 36 mm long. */
const STEMS = "hackle_stems_ginger";
const STEM_R = 0.12;

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");
/** The hook with thread over all of it, as the nymph's tail finds it: its surface is at 0.27 mm. */
const threaded = (g: ArmatureGeometry): RadiusProfile => threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, g, bareRadiusProfile(g), 0, materials).over;
const under = threaded(hook);

const asks = (changes: Partial<TailTieInParams> = {}): TailTieInParams => ({ material: LIBRARY_FIBERS, station: 1, count: 6, length: { mm: 9 }, splay_deg: 8, ...changes });
const tie = (changes: Partial<TailTieInParams> = {}, seed = 4127, library: MaterialLibrary = materials, thread: string | undefined = THREAD): TailResult =>
  tailTieIn(asks(changes), hook, under, seed, library, thread);

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
/** The part of a fiber behind a place along the axis. The station is a point of every fiber. */
const behind = (points: readonly Vec3[], x: number): Vec3[] => points.filter((point) => point[0] >= x - EPS);
const tipsOf = ({ fibers }: TailResult): Vec3[] => fibersOf(fibers.barbs).map((points) => points[points.length - 1]!);

/**
 * How far a point is from the nearest of an armature's wire, less the wire's
 * radius there: under 0 is inside. Walked along the sampled middle lines, piece
 * by piece, past the tying zone, where the surface says nothing.
 */
const outOfWire = (g: ArmatureGeometry): ((at: Vec3) => number) => {
  const zone = g.tyingZone;
  const pieces: number[] = [];
  g.paths.forEach((path, index) => {
    const { count, s_mm, positions, radii_mm } = samplePath(path);
    for (let k = 0; k + 1 < count; k++) {
      const [a, along] = [vec(positions, k), sub(vec(positions, k + 1), vec(positions, k))];
      if (norm(along) === 0 || (index === zone.path && s_mm[k + 1]! <= zone.start_mm + zone.length_mm + EPS)) continue;
      pieces.push(...a, ...along, dot(along, along), Math.min(radii_mm[k]!, radii_mm[k + 1]!));
    }
  });
  const wires = Float64Array.from(pieces);
  return ([x, y, z]) => {
    let nearest = Infinity;
    for (let w = 0; w < wires.length; w += 8) {
      const [ox, oy, oz] = [x - wires[w]!, y - wires[w + 1]!, z - wires[w + 2]!];
      const [dx, dy, dz] = [wires[w + 3]!, wires[w + 4]!, wires[w + 5]!];
      const share = Math.min(1, Math.max(0, (ox * dx + oy * dy + oz * dz) / wires[w + 6]!));
      const [px, py, pz] = [ox - share * dx, oy - share * dy, oz - share * dz];
      nearest = Math.min(nearest, Math.sqrt(px * px + py * py + pz * pz) - wires[w + 7]!);
    }
    return nearest;
  };
};

/**
 * How far the barbs of a tail stay out of an armature and of what is on it, at
 * the nearest: their middle lines, all along every piece and not only at its
 * two ends. Under 0 one goes through it.
 */
function nearestOf({ fibers, span }: TailResult, g: ArmatureGeometry, surface: RadiusProfile): number {
  const outside = outOfWire(g);
  const zone_mm = g.tyingZone.length_mm;
  let nearest = Infinity;
  for (const points of fibersOf(fibers.barbs)) {
    const free = behind(points, span.to * zone_mm);
    for (let k = 1; k < free.length; k++) {
      const [a, b] = [free[k - 1]!, free[k]!];
      const steps = Math.ceil(norm(sub(b, a)) / 0.05);
      for (let i = 0; i <= steps; i++) {
        const at = [0, 1, 2].map((axis) => a[axis]! + ((b[axis]! - a[axis]!) * i) / steps) as unknown as Vec3;
        nearest = Math.min(nearest, at[0] > zone_mm ? outside(at) : offAxis(at) - profileRadiusAt(surface, Math.max(span.to, at[0] / zone_mm)));
      }
    }
  }
  return nearest;
}

describe("the sets", () => {
  it.each([
    ["the nymph's", {}],
    ["one fiber", { count: 1 }],
    ["two dozen, spread wide", { count: 24, splay_deg: 40 }],
    ["no splay", { splay_deg: 0 }],
    ["short, in the middle of the hook", { station: 0.5, length: { mm: 2 } }],
    ["very short", { length: { mm: 0.3 } }],
  ] as const)("%s: every fiber has its points, every number is one, and no segment is without length", (_, changes) => {
    const { barbs, barbules } = tie(changes).fibers;
    expect(barbs.fiberCount).toBe(asks(changes).count);
    for (const set of [barbs, barbules]) {
      expect(set.starts).toHaveLength(set.fiberCount + 1);
      expect([set.starts[0], set.starts[set.fiberCount]]).toEqual([0, set.pointCount]);
      expect(set.positions).toHaveLength(3 * set.pointCount);
      for (const values of [set.positions, set.radii_mm, set.u, set.along, set.shade, set.depth]) expect(values.every(Number.isFinite)).toBe(true);
      for (const values of [set.radii_mm, set.u, set.along, set.shade, set.depth]) expect(values).toHaveLength(set.pointCount);
      for (const values of [set.along, set.shade, set.depth]) expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(set.radii_mm.every((r) => r > 0)).toBe(true);
      // Laid on in one piece.
      expect(set.u.every((value) => value === 0)).toBe(true);
      for (const points of fibersOf(set)) {
        expect(points.length).toBeGreaterThanOrEqual(2);
        for (let k = 1; k < points.length; k++) expect(norm(sub(points[k]!, points[k - 1]!))).toBeGreaterThan(0.005);
      }
    }
  });

  it("a tail like the nymph's: 8 fibers of 24 points and about 2200 barbules", () => {
    const { barbs, barbules } = tie({ count: 8, length: { ratio: 0.67 } }).fibers;
    expect([barbs.fiberCount, barbs.pointCount]).toEqual([8, 192]);
    expect(barbules.fiberCount).toBeGreaterThan(2100);
    expect(barbules.fiberCount).toBeLessThan(2300);
    // Drawn with four triangles for each piece of a barb, and two for each of a barbule.
    expect(4 * (barbs.pointCount - barbs.fiberCount) + 2 * (barbules.pointCount - barbules.fiberCount)).toBeLessThan(10_000);
  });
});

describe("T1 and T2: the bind", () => {
  it("is 5 turns of the thread that end at the station, a width and a quarter apart, with the butts under them in one layer on the top, touching", () => {
    for (const station of [1, 0.7]) {
      const { wrap, span, fibers } = tie({ station });
      expect([BIND_TURNS, BIND_PITCH]).toEqual([5, 1.25]);
      expect(wrap.totalTurns).toBeCloseTo(5, 9);
      expect(span.to).toBe(station);
      expect((span.to - span.from) * 11.5).toBeCloseTo(BIND_MM, 9);
      const [front, rear] = [span.from * 11.5, station * 11.5];
      const butts = fibersOf(fibers.barbs).map((points) => points.filter((point) => point[0] <= rear + EPS));
      for (const butt of butts) {
        expect(butt[0]![0]).toBeCloseTo(front, 5);
        expect(butt[butt.length - 1]![0]).toBeCloseTo(rear, 5);
        // On the thread, which is at 0.27 mm, and straight.
        for (const point of butt) {
          expect(offAxis(point)).toBeCloseTo(0.27 + FIBER_R, 6);
          expect(Math.hypot(point[1] - butt[0]![1], point[2] - butt[0]![2])).toBeLessThan(EPS);
          expect(point[1]).toBeGreaterThan(0);
        }
      }
      // From -Z to +Z, each a hair clear of the next, and as many on one side as on the other.
      const [first, last] = [butts[0]![0]!, butts[5]![0]!];
      expect(first[2]).toBeCloseTo(-last[2], 6);
      for (let j = 1; j < 6; j++) {
        const [a, b] = [butts[j - 1]![0]!, butts[j]![0]!];
        expect(b[2]).toBeGreaterThan(a[2]);
        expect(norm(sub(b, a))).toBeGreaterThan(2 * FIBER_R - EPS);
        expect(norm(sub(b, a))).toBeLessThan(2.03 * FIBER_R);
      }
    }
  });

  it("the turns are what a thread_wrap makes over the butts, pulled tight: on the butts at the top, and on the thread under the hook", () => {
    const { wrap, span } = tie();
    const raised = { radii_mm: under.radii_mm.map((r, i) => (i >= Math.floor(span.from * 255) ? 0.35 : r)), cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i >= Math.floor(span.from * 255) ? 0.35 : r)) };
    const { positions, vertexCount, ...round } = threadWrap({ material: THREAD, from: span.from, to: 1, turns: 5 }, hook, raised, 0, materials).geometry;
    expect([wrap.geometry.vertexCount, wrap.geometry.u, wrap.geometry.indices]).toEqual([vertexCount, round.u, round.indices]);
    const seen = { top: 0, side: 0, under: 0 };
    for (let v = 0; v < vertexCount; v++) {
      const [before, after, normal] = [vec(positions, v), vec(wrap.geometry.positions, v), vec(wrap.geometry.normals, v)];
      // As far along the hook and as far round it as before.
      expect(after[0]).toBe(before[0]);
      expect(Math.atan2(after[2], after[1])).toBeCloseTo(Math.atan2(before[2], before[1]), 5);
      expect(norm(normal)).toBeCloseTo(1, 6);
      const round = Math.abs(Math.atan2(after[2], after[1])) * DEG;
      // The outermost butts are 37 degrees to either side of the top. A line from the top of one touches the thread below at 79.
      if (round < 37) expect([offAxis(after), ++seen.top > 0]).toEqual([expect.closeTo(0.38, 5), true]);
      else if (round > 80) expect([offAxis(after), ++seen.under > 0]).toEqual([expect.closeTo(0.3, 5), true]);
      else {
        seen.side++;
        expect(offAxis(after)).toBeGreaterThan(0.3 - EPS);
        expect(offAxis(after)).toBeLessThan(0.38 + EPS);
      }
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(20);
  });

  it.each([1, 2, 6, 12, 18, 24])("the turns over %i butts lie in none of them and not in the armature, and touch both", (count) => {
    const { wrap, fibers } = tie({ count });
    const butts = fibersOf(fibers.barbs).map((points) => points[0]!);
    const [offButt, offThread] = [Infinity, Infinity].map(() => [] as number[]) as [number[], number[]];
    const { positions, vertexCount, normals } = wrap.geometry;
    for (let v = 0; v < vertexCount; v += 2) {
      // The inner face of the thread is its thickness further in, the way its normal says.
      const [, y, z] = sub(vec(positions, v), vec(normals, v).map((value) => 0.03 * value) as unknown as Vec3);
      offButt.push(Math.min(...butts.map((butt) => Math.hypot(y - butt[1], z - butt[2]))) - FIBER_R);
      offThread.push(Math.hypot(y, z) - 0.27);
    }
    // Less than the sag of the turns' own straight pieces, a quarter of the thread's thickness.
    expect(Math.min(...offButt)).toBeGreaterThan(-0.0075);
    expect(Math.min(...offThread)).toBeGreaterThan(-0.0075);
    // One of its places can be over the furrow between two butts, as it is where there are only two.
    expect(Math.min(...offButt)).toBeLessThan(count === 2 ? 0.0155 : 0.0075);
    // So many butts that there is no room for the thread to come down between the last two.
    if (count < 18) expect(Math.min(...offThread)).toBeLessThan(EPS);
  });

  it("on a surface that steps up under it, the butts lie on the highest of it", () => {
    const stepped: RadiusProfile = { radii_mm: under.radii_mm.map((r, i) => (i === 245 ? 0.5 : r)), cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i === 245 ? 0.5 : r)) };
    const { fibers } = tailTieIn(asks(), hook, stepped, 0, materials, THREAD);
    for (const points of fibersOf(fibers.barbs)) expect(offAxis(points[0]!)).toBeCloseTo(0.54, 6);
  });
});

describe("T3: the length", () => {
  it("is that of the longest fiber, from the station to its tip, and the others are up to a fifth shorter", () => {
    expect(LENGTH_VARIES).toBe(0.2);
    let shortest = 1;
    for (const [changes, length_mm] of [[{}, 9], [{ length: { ratio: 0.78 } }, 0.78 * 11.5], [{ count: 24, length: { mm: 5 }, splay_deg: 30 }, 5], [{ count: 1 }, 9]] as const) {
      for (const seed of [0, 1, 2, 4127]) {
        const result = tie(changes, seed);
        expect(result.length_mm).toBeCloseTo(length_mm, 12);
        const lengths = fibersOf(result.fibers.barbs).map((points) => lengthOf(behind(points, 11.5)));
        expect(Math.max(...lengths)).toBeCloseTo(length_mm, 4);
        expect(Math.min(...lengths)).toBeGreaterThan(0.8 * length_mm - EPS);
        shortest = Math.min(shortest, Math.min(...lengths) / length_mm);
        // Never cut square: the tips are not all in one place.
        if (lengths.length > 1) expect(Math.min(...lengths)).toBeLessThan(0.93 * length_mm);
      }
    }
    expect(shortest).toBeLessThan(0.82);
  });
});

describe("T4: the splay", () => {
  /** The most any piece of a tail leans away from the armature's direction, in degrees. */
  const mostLean = ({ fibers }: TailResult): number =>
    Math.max(...fibersOf(fibers.barbs).flatMap((points) => points.slice(1).map((point, k) => Math.atan2(offAxis(sub(point, points[k]!)), point[0] - points[k]![0]) * DEG)));

  it("is the most a fiber leans away from the armature's direction at the station, and a tail comes near it", () => {
    for (const splay_deg of [4, 8, 20]) {
      for (const seed of [0, 1, 2, 3, 4127]) {
        const lean = mostLean(tie({ splay_deg }, seed));
        expect(lean).toBeLessThan(splay_deg + 1e-3);
        expect(lean).toBeGreaterThan(0.75 * splay_deg);
      }
    }
    expect(mostLean(tie({ splay_deg: 0 }))).toBeLessThan(1e-3);
  });

  it("is 6 degrees for a step that gives none", () => {
    expect(DEFAULT_SPLAY_DEG).toBe(6);
    expect(tie({ splay_deg: undefined }).fibers).toEqual(tie({ splay_deg: 6 }).fibers);
    expect(tie({ splay_deg: undefined }).fibers).not.toEqual(tie({ splay_deg: 8 }).fibers);
  });

  it("the tips are spread all round the tail's middle, whatever the seed: never bunched on one side, and never two together", () => {
    let farthest = 0;
    for (let seed = 0; seed < 200; seed++) {
      const tips = tipsOf(tie({}, seed));
      const middle = [1, 2].map((i) => tips.reduce((sum, tip) => sum + tip[i]!, 0) / 6);
      // The tail's own axis goes through the middle of where the fibers leave the hook.
      farthest = Math.max(farthest, Math.hypot(middle[0]! - 0.29, middle[1]!));
      const round = tips.map((tip) => Math.atan2(tip[2] - middle[1]!, tip[1] - middle[0]!)).sort((a, b) => a - b);
      const widest = Math.max(...round.map((angle, j) => (j === 0 ? angle + 2 * Math.PI - round[5]! : angle - round[j - 1]!)));
      expect(widest * DEG).toBeLessThan(180);
      // A tail 9 mm long that opens 8 degrees is 2.5 mm across at the tips.
      const across = Math.max(...tips.flatMap((a) => tips.map((b) => Math.hypot(a[1] - b[1], a[2] - b[2]))));
      expect(across).toBeGreaterThan(1.1);
      expect(across).toBeLessThan(2.5);
      const nearest = Math.min(...tips.flatMap((a, i) => tips.slice(i + 1).map((b) => Math.hypot(a[1] - b[1], a[2] - b[2]))));
      expect(nearest).toBeGreaterThan(2 * FIBER_R);
    }
    // No more than their own bows and lengths put it there: a tenth of the tail's width.
    expect(farthest).toBeLessThan(0.2);
  });

  it("two fibers part to either side of the tail's axis, whatever the seed, so even they do not hang to one side", () => {
    const off = Array.from({ length: 100 }, (_, seed) => {
      const [a, b] = tipsOf(tie({ count: 2 }, seed)) as [Vec3, Vec3];
      return Math.hypot((a[1] + b[1]) / 2 - 0.3, (a[2] + b[2]) / 2);
    });
    expect(off.reduce((sum, each) => sum + each, 0) / 100).toBeLessThan(0.1);
  });

  it("a fiber on the left of the hook has its tip on the left of the tail", () => {
    const tips = tipsOf(tie({ count: 12, splay_deg: 25 })).map((tip) => tip[2]);
    // Sorted by where they lean; a bow of its own may put two neighbours the other way round.
    for (let j = 3; j < 12; j++) expect(tips[j]!).toBeGreaterThan(tips[j - 3]!);
  });
});

describe("T5: the shape", () => {
  const directions = (points: readonly Vec3[]): Vec3[] =>
    points.slice(1).map((point, k) => {
      const d = sub(point, points[k]!);
      const long = norm(d);
      return [d[0] / long, d[1] / long, d[2] / long];
    });

  it("a fiber leaves the thread along the armature, has made about half its bend a little over a millimetre behind it, and is gently bowed after that", () => {
    const { barbs } = tie().fibers;
    let bowed = 0;
    for (const points of fibersOf(barbs)) {
      const free = behind(points, 11.5);
      const ways = directions(free);
      expect(Math.acos(Math.min(1, ways[0]![0])) * DEG).toBeLessThan(2);
      // No kink: a piece never turns more than 3 degrees from the one before it, on a tail that opens 8.
      for (let k = 1; k < ways.length; k++) expect(Math.acos(Math.min(1, dot(ways[k]!, ways[k - 1]!))) * DEG).toBeLessThan(3);
      // The bow: how far the fiber's middle is off the straight line from 1.2 mm behind the thread to the tip.
      const [a, z] = [free.find((point) => point[0] > 12.7)!, free[free.length - 1]!];
      const middle = free.find((point) => point[0] > (a[0] + z[0]) / 2)!;
      const share = (middle[0] - a[0]) / (z[0] - a[0]);
      bowed = Math.max(bowed, Math.hypot(middle[1] - a[1] - share * (z[1] - a[1]), middle[2] - a[2] - share * (z[2] - a[2])));
    }
    expect(bowed).toBeGreaterThan(0.05);
    expect(bowed).toBeLessThan(0.4);
  });

  it("narrows to a quarter of its radius at the tip, slowly at first, gets lighter on the way, and is deepest in the bunch at the thread", () => {
    const { barbs } = tie().fibers;
    for (let f = 0; f < 6; f++) {
      const [first, end] = [barbs.starts[f]!, barbs.starts[f + 1]!];
      const station = first + 3;
      expect(barbs.positions[3 * station]).toBeCloseTo(11.5, 5);
      expect(barbs.radii_mm[first]).toBe(Math.fround(FIBER_R));
      expect(barbs.radii_mm[station]).toBe(Math.fround(FIBER_R));
      expect(barbs.radii_mm[end - 1]).toBeCloseTo(0.25 * FIBER_R, 7);
      const middle = Array.from({ length: end - station }, (_, k) => station + k).find((p) => barbs.along[p]! > 0.55)!;
      expect(barbs.radii_mm[middle]).toBeGreaterThan(0.75 * FIBER_R);
      expect([barbs.along[first], barbs.along[end - 1]]).toEqual([0, 1]);
      for (let p = first + 1; p < end; p++) {
        expect(barbs.along[p]!).toBeGreaterThan(barbs.along[p - 1]!);
        expect(barbs.shade[p]!).toBeGreaterThanOrEqual(barbs.shade[p - 1]!);
        expect(barbs.radii_mm[p]!).toBeLessThanOrEqual(barbs.radii_mm[p - 1]!);
        expect(barbs.depth[p]!).toBeLessThanOrEqual(barbs.depth[p - 1]!);
      }
      expect(barbs.depth[first]).toBe(1);
      expect(barbs.depth[end - 1]).toBe(0);
      expect(barbs.shade[end - 1]! - barbs.shade[first]!).toBeGreaterThan(0.4);
    }
    // No two are the same colour.
    expect(new Set(Array.from({ length: 6 }, (_, f) => barbs.shade[barbs.starts[f + 1]! - 1])).size).toBe(6);
  });

  // Each fiber's middle line stays its own radius out, all along each of its pieces, and its barbules' points stay out too.
  describe.each([
    ["the nymph's", {}],
    ["one all the way round", { count: 21, splay_deg: 25 }],
    ["one spread flat", { count: 24, splay_deg: 90, length: { mm: 5 } }],
    ["one in the middle of the hook", { station: 0.6, count: 24, splay_deg: 15 }],
    ["one there, spread wide", { station: 0.5, count: 12, splay_deg: 20 }],
  ] as const)("%s", (_, changes) => {
    it.each([0, 1, 2])("goes through nothing: not the bend, and not the surface behind its station (seed %i)", (seed) => {
      const outside = outOfWire(hook);
      const tail = tie(changes, seed);
      expect(nearestOf(tail, hook, under)).toBeGreaterThan(FIBER_R - 1e-4);
      const { positions, pointCount } = tail.fibers.barbules;
      let nearest = Infinity;
      for (let p = 0; p < pointCount; p++) {
        const at = vec(positions, p);
        nearest = Math.min(nearest, at[0] <= 11.5 ? offAxis(at) - 0.27 : outside(at));
      }
      expect(nearest).toBeGreaterThan(-1e-3);
    });
  });

  it("goes over a body that lies behind its station, and is as long as it was", () => {
    const hump: RadiusProfile = { radii_mm: under.radii_mm.map((r, i) => (i > 150 && i < 200 ? 1 : r)), cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i > 150 && i < 200 ? 1 : r)) };
    const tail = tailTieIn(asks({ station: 0.5 }), hook, hump, 1, materials, THREAD);
    expect(nearestOf(tail, hook, hump)).toBeGreaterThan(FIBER_R - 1e-4);
    const flat = tailTieIn(asks({ station: 0.5 }), hook, under, 1, materials, THREAD);
    const lengths = ({ fibers }: TailResult) => fibersOf(fibers.barbs).map((points) => lengthOf(behind(points, 5.75)));
    lengths(tail).forEach((each, f) => expect(each).toBeCloseTo(lengths(flat)[f]!, 4));
  });

  it("goes round the end of a tube that is tied in its middle, and not through its rim", () => {
    const short = buildArmature(plasticTube, "15mm");
    const surface = threaded(short);
    for (let seed = 0; seed < 10; seed++) {
      const tail = tailTieIn(asks({ station: 0.5, length: { mm: 12 }, splay_deg: 25 }), short, surface, seed, materials, THREAD);
      expect(nearestOf(tail, short, surface)).toBeGreaterThan(FIBER_R - 1e-4);
    }
  });

  it.each(branched)("$name: goes through no bend, though its fibers are long and its pieces longer than the wire is thick", ({ hook: branching, size }) => {
    const { points } = branching;
    const g = buildArmature(branching, size);
    const surface = threaded(g);
    // A treble's side bends stand beside the shank, where thick stems meet them. A double's are both below, and only a tail tied in all the way round does.
    const round = Math.floor(Math.PI / Math.asin(FIBER_R / (surface.radii_mm[255]! + FIBER_R)) + 1e-6);
    const changes = points === 3 ? { material: STEMS, count: 6, length: { mm: 30 }, splay_deg: 25 } : { count: Math.min(64, round), length: { mm: 12 }, splay_deg: 35 };
    const radius_mm = points === 3 ? STEM_R : FIBER_R;
    // The same hook without its side bends: a tail that would go through one of them is moved aside for it.
    const alone = { ...g, paths: [g.paths[g.tyingZone.path]!], tyingZone: { ...g.tyingZone, path: 0 } } as ArmatureGeometry;
    let moved = 0;
    for (let seed = 0; seed < 4; seed++) {
      const made = (on: ArmatureGeometry) => tailTieIn(asks(changes), on, surface, seed, materials, THREAD);
      expect(nearestOf(made(g), g, surface)).toBeGreaterThan(radius_mm - 1e-4);
      if (nearestOf(made(alone), g, surface) < 0) moved++;
    }
    expect(moved).toBeGreaterThan(0);
  });
});

describe("T6 and T7: what it leaves, and where it comes from", () => {
  it("leaves a round surface 0.38 mm out over the bind, and changes nothing behind the station or in front of the bind", () => {
    for (const station of [1, 0.7]) {
      const { over, wrap, span } = tie({ station });
      expect(over).toBe(wrap.over);
      const [first, last] = [Math.floor(span.from * 255 + 1e-9), Math.ceil(station * 255 - 1e-9)];
      for (let i = 0; i < 256; i++) {
        if (i < first || i > last) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([under.radii_mm[i], under.cornerRadii_mm[i]]);
        else if (i > first && i < last) expect([over.radii_mm[i], over.cornerRadii_mm[i]]).toEqual([expect.closeTo(0.38, 9), expect.closeTo(0.38, 9)]);
      }
    }
  });

  it("is held straight over its place, 0.3 of its length up, so it comes down through nothing", () => {
    const { held_mm } = tie();
    expect([held_mm[0], held_mm[2]]).toEqual([0, 0]);
    expect(held_mm[1]).toBeCloseTo(2.7, 12);
    // On its way down it is over its place, where it goes through nothing. The hook is under it all the way.
    for (const points of fibersOf(tie().fibers.barbs)) for (const point of points) if (point[0] <= 11.5) expect(point[1]).toBeGreaterThan(0);
  });
});

describe("T8: a tail bound along the armature", () => {
  /** The lead, wound where the nymph has it, and a base of 7 turns of thread right behind it. The base is at 0.27 mm up to 7.01 mm, and the bare shank behind it at 0.24. */
  const lead = wireWrap({ material: LIBRARY_LEAD, from: 0.5, to: 0.2 }, hook, bareRadiusProfile(hook), 0, materials).over;
  const base = threadWrap({ material: THREAD, from: 0.51, to: 0.61, pitch_mm: 0.15 }, hook, lead, 0, materials);
  const ground = base.over;
  const HANGS_MM = 6.95;
  const along = (changes: Partial<TailTieInParams> = {}, hangs_mm: number | null = HANGS_MM, seed = 4127, surface = ground): TailResult =>
    tailTieIn(asks({ count: 8, length: { ratio: 0.67 }, tagTo: 0.51, ...changes }), hook, surface, seed, materials, THREAD, hangs_mm ?? undefined);
  /** Where the middle of its thread is at each of its cross-sections, along the tying zone. */
  const middlesOf = ({ wrap: { geometry } }: TailResult): number[] => Array.from({ length: geometry.sectionCount }, (_, k) => (geometry.positions[6 * k]! + geometry.positions[6 * k + 3]!) / 2);
  const groundAt = (x_mm: number): number => profileRadiusAt(ground, x_mm / 11.5);

  it("its turns begin where the thread hangs and go back to the station, a width and a quarter apart", () => {
    const tail = along();
    const middles = middlesOf(tail);
    expect(middles[0]).toBeCloseTo(HANGS_MM, 5);
    expect(middles.at(-1)).toBeCloseTo(11.5 - 0.06, 5);
    for (let k = 1; k < middles.length; k++) expect(middles[k]!).toBeGreaterThan(middles[k - 1]! - EPS);
    expect(tail.wrap.totalTurns).toBeCloseTo((11.44 - HANGS_MM) / 0.15, 9);
    expect(tail.span).toEqual({ from: 0.51, to: 1 });
  });

  it("and begin at tagTo where the thread hangs in front of that, behind it with no room for a turn, or where nobody knows", () => {
    for (const hangs_mm of [null, 0, 3, 5.92, 11.5 - 0.27 + 0.06 + 1e-6, 11.44, 12]) {
      const middles = middlesOf(along({}, hangs_mm));
      expect(middles[0], `hangs at ${hangs_mm}`).toBeCloseTo(0.51 * 11.5 + 0.06, 5);
      expect(middles.at(-1)).toBeCloseTo(11.44, 5);
    }
    for (const hangs_mm of [5.93, 9, 11.5 - 0.27 + 0.06 - 1e-6]) expect(middlesOf(along({}, hangs_mm))[0]).toBeCloseTo(hangs_mm, 5);
    // A step that says nothing of tagTo asks nobody.
    expect(tailTieIn(asks(), hook, under, 4127, materials, THREAD, HANGS_MM).wrap).toEqual(tie().wrap);
    expect(tie().butts).toBeUndefined();
  });

  it("the butts lie on what is under them, side by side, and come down with it gently", () => {
    const { fibers } = along();
    const butts = fibersOf(fibers.barbs).map((points) => points.filter((point) => point[0] <= 11.5 + EPS));
    for (const [j, butt] of butts.entries()) {
      expect(butt).toHaveLength(25);
      expect(butt[0]![0]).toBeCloseTo(HANGS_MM - 0.06, 5);
      for (const [k, point] of butt.entries()) {
        // A piece can cut the corner where the base ends, by less than a tenth of the fiber.
        expect(offAxis(point) - FIBER_R - groundAt(point[0])).toBeGreaterThan(-EPS);
        if (point[0] < 7 || point[0] > 7.3) expect(offAxis(point) - FIBER_R - groundAt(point[0])).toBeLessThan(EPS);
        if (k > 0) expect(Math.abs(offAxis(point) - offAxis(butt[k - 1]!)) / (point[0] - butt[k - 1]![0])).toBeLessThan(0.2 + 1e-4);
        if (j > 0) expect(norm(sub(point, butts[j - 1]![k]!))).toBeGreaterThan(2 * FIBER_R - EPS);
      }
    }
  });

  it("and come down as gently from a real step, as behind a lead they are bound on: by no more than 0.2 mm on each millimetre", () => {
    const { fibers } = along({ tagTo: 0.45, length: { ratio: 0.3 } }, null);
    for (const butt of fibersOf(fibers.barbs).map((points) => points.filter((point) => point[0] <= 11.5 + EPS))) {
      const outs = butt.map((point) => offAxis(point));
      // From on the lead, 0.62 mm from the axis, to the shank.
      expect(outs[0]).toBeCloseTo(0.62 + FIBER_R, 2);
      expect(outs.at(-1)).toBeCloseTo(0.24 + FIBER_R, 5);
      for (let k = 1; k < butt.length; k++) expect((outs[k - 1]! - outs[k]!) / (butt[k]![0] - butt[k - 1]![0])).toBeLessThan(0.2 + 1e-4);
    }
  });

  it("the turns lie on the butts at the top and on the hook or the base below, and go through neither", () => {
    const { wrap, fibers } = along();
    const butts = fibersOf(fibers.barbs);
    const { positions, normals, vertexCount } = wrap.geometry;
    const [offButts, below]: [number[], number[]] = [[], []];
    for (let v = 0; v < vertexCount; v++) {
      const at = vec(positions, v);
      const [x, y, z] = sub(at, vec(normals, v).map((value) => 0.03 * value) as unknown as Vec3);
      expect(Math.hypot(y, z) - groundAt(x)).toBeGreaterThan(-0.0075);
      offButts.push(
        Math.min(
          ...butts.map((points) => {
            const k = Math.max(1, points.findIndex((point) => point[0] >= x));
            const [a, b] = [points[k - 1]!, points[k]!];
            const share = (x - a[0]) / (b[0] - a[0]);
            return Math.hypot(y - a[1] - (b[1] - a[1]) * share, z - a[2] - (b[2] - a[2]) * share);
          }),
        ) - FIBER_R,
      );
      if (at[1] < 0 && Math.abs(at[2]) < -0.5 * at[1] && x > 7.3) below.push(offAxis(at));
    }
    expect(Math.min(...offButts)).toBeGreaterThan(-0.0075);
    expect(below.length).toBeGreaterThan(100);
    for (const off_mm of below) expect(off_mm).toBeCloseTo(0.24 + 0.03, 5);
  });

  it("leaves the butts from tagTo on, with the thread over them from its first turn, and under the hook the thread alone", () => {
    const { over, below, wrap } = along();
    expect(over).toBe(wrap.over);
    for (let i = 0; i < 256; i++) {
      const x_mm = (i / 255) * 11.5;
      const [was, is, under_mm] = [ground.radii_mm[i]!, over.radii_mm[i]!, below.radii_mm[i]!];
      if (x_mm < 5.82) expect([is, under_mm]).toEqual([was, was]);
      else if (x_mm > 5.9 && x_mm < 6.8) expect([is, under_mm]).toEqual([expect.closeTo(was + 0.08, 9), was]);
      else if (x_mm > 7.4 + 0.03) expect([is, under_mm]).toEqual([expect.closeTo(0.24 + 0.08 + 0.03, 9), expect.closeTo(0.24 + 0.03, 9)]);
      expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
    }
  });

  describe("its butts in front of the turns", () => {
    const { butts } = along();
    const [LEFT, BEGINS] = [HANGS_MM - 0.06 - 0.51 * 11.5, HANGS_MM - 0.06];
    const at = (lift: number, trim: number) => {
      const { left, cut } = butts!.at({ lift, trim });
      return { left: fibersOf(left.barbs), cut: fibersOf(cut.barbs) };
    };
    const POSES: readonly (readonly [number, number])[] = [...Array.from({ length: 11 }, (_, k) => [k / 10, 0] as const), ...Array.from({ length: 20 }, (_, k) => [1, (k + 1) / 20] as const)];

    it("are one straight piece from the first turn until they are cut a millimetre from it", () => {
      expect([butts!.begins_mm, butts!.left_mm]).toEqual([expect.closeTo(BEGINS, 9), expect.closeTo(LEFT, 9)]);
      expect(LEFT).toBeCloseTo(1.025, 9);
      const bound = fibersOf(along().fibers.barbs);
      for (const lift of [0, 0.4, 1]) {
        const { left, cut } = at(lift, 0);
        expect([left.length, cut.length]).toEqual([8, 8]);
        left.forEach((points, j) => {
          expect(norm(sub(points[0]!, bound[j]![0]!))).toBeLessThan(EPS);
          expect(norm(sub(points.at(-1)!, cut[j]![0]!))).toBeLessThan(EPS);
          const [a, b, c] = [points[0]!, cut[j]![0]!, cut[j]!.at(-1)!];
          expect(b[1]).toBeGreaterThan(a[1]);
          expect((b[1] - a[1]) / (a[0] - b[0])).toBeCloseTo((c[1] - a[1]) / (a[0] - c[0]), 3);
          // From three quarters of 4.5 mm to all of it.
          const long = norm([c[0] - a[0], c[1] - a[1], 0]);
          expect(long).toBeGreaterThan(0.75 * 4.5 - 1e-4);
          expect(long).toBeLessThan(4.5 + 1e-4);
        });
      }
    });

    it("are held forward over the lead, and stand all but straight up once they are lifted", () => {
      const slopes = (lift: number): number[] => at(lift, 0).cut.map((points) => (points.at(-1)![1] - points[0]![1]) / (points[0]![0] - points.at(-1)![0]));
      for (const slope of slopes(0)) {
        expect(slope).toBeGreaterThan(0.32);
        expect(slope).toBeLessThan(0.5);
      }
      for (const slope of slopes(1)) expect(slope).toBeGreaterThan(14);
      // No higher than they have to be: over a bare shank they are lower than over the lead.
      const bare = tailTieIn(asks({ count: 8, length: { ratio: 0.67 }, tagTo: 0.51 }), hook, bareRadiusProfile(hook), 4127, materials, THREAD, HANGS_MM).butts!.at({ lift: 0, trim: 0 }).cut.barbs;
      expect(vec(bare.positions, 8)[1] - vec(bare.positions, 0)[1]).toBeLessThan(at(0, 0).cut[0]!.at(-1)![1] - at(0, 0).cut[0]![0]![1] - 0.01);
    });

    it.each([
      ["the nymph's ground", ground, HANGS_MM],
      ["a bead's worth of something high right in front", { radii_mm: ground.radii_mm.map((r, i) => (i < 125 ? 1.4 : r)), cornerRadii_mm: ground.cornerRadii_mm.map((r, i) => (i < 125 ? 1.4 : r)) }, HANGS_MM],
      ["butts that go over the lead's own end", lead, 5.5],
    ] as const)("on %s go through nothing in any pose", (_, surface, hangs_mm) => {
      const [tagTo, posed] = [0.46, tailTieIn(asks({ count: 8, length: { mm: 7 }, tagTo: hangs_mm < 6 ? 0.46 : 0.51 }), hook, surface, 4127, materials, THREAD, hangs_mm).butts!];
      expect(posed.left_mm).toBeGreaterThan(hangs_mm < 6 ? 5.44 - tagTo * 11.5 - 1e-6 : 1);
      for (const [lift, trim] of POSES) {
        const { left, cut } = posed.at({ lift, trim });
        for (const points of [...fibersOf(left.barbs), ...(trim < 1 ? fibersOf(cut.barbs) : [])]) {
          for (let k = 1; k < points.length; k++) {
            for (const share of [0, 0.5, 1]) {
              const [x, y, z] = [0, 1, 2].map((axis) => points[k - 1]![axis]! * (1 - share) + points[k]![axis]! * share) as unknown as Vec3;
              // What is so far out that it only passes by does not count as lying on it. A chord can dip a little where the butts come down with the ground.
              expect(Math.hypot(y, z) - FIBER_R - profileRadiusAt(surface, x / 11.5), `lift ${lift}, trim ${trim}, at ${x.toFixed(2)}`).toBeGreaterThan(-0.004);
            }
          }
        }
      }
    });

    it("are cut right over what is left of them, and the cut lies in the middle of them", () => {
      const { at: middle, end } = butts!.cut;
      const standing = at(1, 0).cut;
      // How far past the cut each fiber is where it is told to be cut: a twentieth of a millimetre before it.
      const past = standing.map(([foot]) => sub(foot!, middle).reduce((sum, value, i) => sum + value * end[i]!, 0));
      expect(past.reduce((sum, value) => sum + value, 0) / 8).toBeCloseTo(-0.05, 4);
      expect(standing.reduce((sum, [foot]) => sum + foot![2], 0) / 8).toBeCloseTo(middle[2], 3);
      expect(end[1]).toBeGreaterThan(0.99);
    });

    it("what is cut off goes up with the hand and toward the tier, with a gap at once, and what is left lies down up to tagTo and on what is there", () => {
      const [standing, met, half, done] = [at(1, 0), at(1, 0.2), at(1, 0.5), at(1, 1)];
      half.left.forEach((points, j) => expect(points).toEqual(standing.left[j]));
      done.cut.forEach((points, j) => {
        expect(points.at(-1)![0]).toBeCloseTo(standing.cut[j]!.at(-1)![0], 5);
        expect(points.at(-1)![1]).toBeCloseTo(standing.cut[j]!.at(-1)![1] + 3.4, 5);
        expect(points.at(-1)![2]).toBeCloseTo(standing.cut[j]!.at(-1)![2] - 1.2, 5);
        expect(met.cut[j]![0]![1] - standing.left[j]!.at(-1)![1]).toBeGreaterThan(0.4);
        expect(half.cut[j]!.at(-1)![1] - standing.cut[j]!.at(-1)![1]).toBeLessThan(1.5);
      });
      for (const points of done.left) {
        expect(points.at(-1)![0]).toBeCloseTo(0.51 * 11.5, 5);
        for (const point of points) expect(offAxis(point)).toBeCloseTo(groundAt(point[0]) + FIBER_R, 4);
      }
    });

    it("cut where the turns begin, none is left", () => {
      const flush = along({}, null).butts!;
      expect(flush.left_mm).toBe(0);
      const { left, cut } = flush.at({ lift: 0, trim: 0 });
      expect([left.barbs.fiberCount, left.barbs.pointCount, cut.barbs.fiberCount]).toEqual([0, 0, 8]);
    });

    it("are as long as the seed says, and change nothing else", () => {
      const [once, again, other] = [along(), along(), along({}, HANGS_MM, 5)];
      expect(once.butts!.at({ lift: 0.3, trim: 0.7 })).toEqual(again.butts!.at({ lift: 0.3, trim: 0.7 }));
      expect(once.butts!.at({ lift: 0, trim: 0 }).cut).not.toEqual(other.butts!.at({ lift: 0, trim: 0 }).cut);
      expect(once.wrap).toEqual(other.wrap);
    });
  });

  it("has its barbules from right behind the station on, as many as a tail that is pinned there, wherever its turns begin", () => {
    const feet = ({ fibers: { barbules } }: TailResult): number[] => Array.from({ length: barbules.fiberCount }, (_, i) => barbules.positions[3 * barbules.starts[i]!]!);
    const pinned = feet(along({ tagTo: undefined }));
    for (const hangs_mm of [HANGS_MM, 9.5, null]) {
      const bound = feet(along({}, hangs_mm));
      expect(Math.min(...bound)).toBeGreaterThan(11.5 + 0.05);
      expect(Math.min(...bound)).toBeLessThan(11.5 + 0.15);
      expect(Math.abs(bound.length - pinned.length)).toBeLessThan(0.01 * pinned.length);
    }
  });

  it("is refused where one turn has no room, on flats anywhere between, and for fibers too short to reach tagTo", () => {
    const refused = (changes: Partial<TailTieInParams>, reason: string | RegExp) => expect(() => along(changes)).toThrow(reason);
    for (const tagTo of [-0.1, 1.2, Number.NaN]) refused({ tagTo }, "tagTo is a station from 0 to 1, got");
    refused({ tagTo: 0.977 }, "the tail is bound along the armature from tagTo to its station behind it, and one turn of thread takes 0.27 mm: from 0.977 to 1 there are 0.2645 mm");
    refused({ tagTo: 1 }, "there are 0 mm");
    refused({ station: 0.6, tagTo: 0.8 }, "there are -2.3 mm");
    expect(along({ tagTo: 0.976 }).wrap.totalTurns).toBeCloseTo(1.04, 9);
    // 7.705 mm behind the station, and 14 at the most: 6.295 are left in front of it.
    refused({ tagTo: 0.45 }, 'a tail 7.705 mm long needs a fiber of 14.03 mm, with 6.325 mm of it in front of station 1, and "pt_fibers_natural" comes no longer than 14 mm');
    expect(along({ tagTo: 0.46 }).butts!.left_mm).toBeCloseTo(6.89 - 0.46 * 11.5, 9);
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: ground.radii_mm, cornerRadii_mm: ground.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(() => along({}, HANGS_MM, 0, flatAt(140))).toThrow("A tail_tie_in is built on a round surface only");
    expect(along({}, HANGS_MM, 0, flatAt(120)).fibers.barbs.fiberCount).toBe(8);
    for (const [sample, waits] of [[140, true], [120, false]] as const) expect(tailWaits(asks({ tagTo: 0.51 }), hook, flatAt(sample), materials, THREAD)).toBe(waits);
    // One that tailTieIn refuses does not wait.
    for (const tagTo of [2, Number.NaN]) expect(tailWaits(asks({ tagTo }), hook, flatAt(140), materials, THREAD)).toBe(false);
  });
});

describe("the barbules", () => {
  it("stand on the free part of the fibers only, close along it, open toward the tip, and point to the tip", () => {
    const { barbs, barbules } = tie().fibers;
    const leans: { along: number; lean: number }[] = [];
    const barbPoints = fibersOf(barbs);
    for (const points of fibersOf(barbules)) {
      const [foot, tip] = [points[0]!, points[BARBULE_POINTS - 1]!];
      expect(foot[0]).toBeGreaterThan(11.5 + 0.05);
      const way = sub(tip, foot);
      expect(way[0]).toBeGreaterThan(0);
      expect(norm(way)).toBeLessThan(0.6 * 1.18);
      // The barb it stands on is the one its foot is inside of.
      let best = { off: Infinity, tangent: [1, 0, 0] as Vec3, along: 0 };
      barbPoints.forEach((barb) => {
        for (let k = 4; k < barb.length; k++) {
          const [a, b] = [barb[k - 1]!, barb[k]!];
          const along = sub(b, a);
          const share = Math.min(1, Math.max(0, dot(sub(foot, a), along) / dot(along, along)));
          const off = norm(sub(foot, [a[0] + share * along[0], a[1] + share * along[1], a[2] + share * along[2]]));
          if (off < best.off) best = { off, tangent: along, along: (k + share) / barb.length };
        }
      });
      expect(best.off).toBeLessThan(FIBER_R);
      leans.push({ along: best.along, lean: Math.acos(Math.min(1, dot(way, best.tangent) / (norm(way) * norm(best.tangent)))) * DEG });
    }
    const mean = (values: { lean: number }[]) => values.reduce((sum, { lean }) => sum + lean, 0) / values.length;
    const [near, far] = [leans.filter(({ along }) => along < 0.4), leans.filter(({ along }) => along > 0.85)];
    // Close along it all the way, so it has a soft edge and no thorns.
    expect(mean(near)).toBeLessThan(7);
    expect(mean(far)).toBeGreaterThan(mean(near) + 0.5);
    expect(mean(far)).toBeLessThan(9);
  });

  it("a material without a density has none, and the fibers are the same", () => {
    const library = withFibers({ bare: {} });
    const bare = tie({ material: "bare" }, 4127, library).fibers;
    expect(bare.barbules.fiberCount).toBe(0);
    expect(bare.barbs).toEqual(tie().fibers.barbs);
  });
});

describe("the seed", () => {
  it("the same gives the same buffers, and another gives others", () => {
    const [once, twice, other] = [tie({}, 7), tie({}, 7), tie({}, 8)];
    expect(twice).toEqual(once);
    for (const key of ["positions", "shade"] as const) expect(other.fibers.barbs[key]).not.toEqual(once.fibers.barbs[key]);
    expect(other.fibers.barbules.positions).not.toEqual(once.fibers.barbules.positions);
    // The thread that pins it is wound the same way whatever the seed.
    expect(other.wrap).toEqual(once.wrap);
  });
});

describe("what is refused, each beside one that is built", () => {
  const builds = (changes: Partial<TailTieInParams>, library = materials, thread: string | undefined = THREAD) => expect(tie(changes, 0, library, thread).fibers.barbs.fiberCount).toBeGreaterThan(0);
  const refused = (changes: Partial<TailTieInParams>, reason: string | RegExp, library = materials) => expect(() => tie(changes, 0, library)).toThrow(reason);

  it("a material that is not in the library, and one that is not a bundle of fibers", () => {
    refused({ material: "no_such_fibers" }, /no_such_fibers/);
    refused({ material: LIBRARY_LEAD }, 'tail_tie_in ties in fiber bundles, but "lead_wire_0_38" is a material of kind "wire"');
    refused({ material: "calf_tail_brown" }, 'tail_tie_in ties in fiber bundles, but "calf_tail_brown" is a material of kind "hair"');
    builds({ material: LIBRARY_FIBERS });
  });

  it("no thread before it, one that is not in the library, and one that is no thread", () => {
    const tieWith = (thread: string | undefined) => () => tailTieIn(asks(), hook, under, 0, materials, thread);
    expect(tieWith(undefined)).toThrow("a tail is pinned with the thread laid before it, and no thread is laid before this step");
    expect(tieWith("no_such_thread")).toThrow(/no_such_thread/);
    expect(tieWith(LIBRARY_LEAD)).toThrow('a tail is pinned with thread, but "lead_wire_0_38" is a material of kind "wire"');
    builds({}, materials, "thread_8_0_red");
  });

  it("a station that is not one, and one without room in front of it for the bind", () => {
    for (const station of [-0.1, 1.1, Number.NaN, "1" as unknown as number]) refused({ station }, "station is a station from 0 to 1, got");
    refused({ station: 0.07 }, "the 5 turns that pin the tail take 0.87 mm in front of station 0.07, and there are only 0.805 mm; tie it in further back");
    builds({ station: 0.076 });
  });

  it("a count that is not a whole number from 1 to 64, and one that does not fit round the armature", () => {
    expect(MAX_TAIL_FIBERS).toBe(64);
    for (const count of [0, -1, 2.5, Number.NaN, 65]) refused({ count }, "count is a whole number of fibers from 1 to 64, got");
    // Round 0.27 mm their middles are at 0.31 mm, and two that touch are 14.8 degrees apart.
    refused({ count: 25 }, "25 fibers 0.08 mm thick do not fit side by side round a surface of 0.27 mm: at most 24 do");
    builds({ count: 24 });
    // Thick stems, with their middles at 0.39 mm: the sine of 18 degrees by that is 0.1205 mm, so 10 of 0.12 mm fit, and 11 do not.
    const stems = { material: STEMS, length: { mm: 20 } };
    refused({ ...stems, count: 11 }, "11 fibers 0.24 mm thick do not fit side by side round a surface of 0.27 mm: at most 10 do");
    builds({ ...stems, count: 10 });
    const butts = fibersOf(tie({ ...stems, count: 10 }).fibers.barbs).map((points) => points[0]!);
    butts.forEach((butt, j) => expect(norm(sub(butt, butts[(j + 1) % 10]!))).toBeGreaterThan(0.24));
    // Round the thicker tube there is room for all of 64.
    const onTube = (count: number) => tailTieIn(asks({ count, length: { mm: 5 } }), tube, threaded(tube), 0, materials, THREAD);
    expect(onTube(64).fibers.barbs.fiberCount).toBe(64);
    expect(() => onTube(65)).toThrow("count is a whole number");
  });

  it("a length that is not one, and one that needs a longer fiber than there is", () => {
    for (const mm of [0, -3, Number.NaN]) refused({ length: { mm } }, "the tail's length must be a number more than 0, got");
    // The longest fiber is as long as is asked for, and 0.87 mm more under the thread. They come up to 14 mm long.
    for (const count of [1, 6]) {
      refused({ count, length: { mm: 13.14 } }, 'a tail 13.14 mm long needs a fiber of 14.01 mm, with 0.87 mm of it under the thread, and "pt_fibers_natural" comes no longer than 14 mm');
      builds({ count, length: { mm: 13.12 } });
    }
    refused({ length: { ratio: 1.2 } }, "comes no longer than 14 mm");
    builds({ length: { ratio: 0.5 } });
  });

  it("a splay outside 0 to 90", () => {
    for (const splay_deg of [-1, 90.5, Number.NaN]) refused({ splay_deg }, "splay_deg is from 0 to 90, got");
    for (const splay_deg of [0, 90]) builds({ splay_deg });
  });

  it("a surface that is not one the armature could have, and one that is not round under the bind", () => {
    const tieOn = (surface: RadiusProfile, station = 1) => () => tailTieIn(asks({ station, length: { mm: 5 } }), hook, surface, 0, materials, THREAD);
    expect(tieOn({ radii_mm: under.radii_mm.slice(1), cornerRadii_mm: under.cornerRadii_mm.slice(2) })).toThrow();
    const hexagon = (from: number): RadiusProfile => ({ radii_mm: under.radii_mm, cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i >= from ? 0.05 : r)) });
    expect(tieOn(hexagon(250))).toThrow("A tail_tie_in is built on a round surface only: fibers laid on a flat are not built yet");
    // Flats behind the bind do not matter.
    expect(tieOn(hexagon(250), 0.9)).not.toThrow();
  });

  it("a fiber with no thickness", () => {
    const broken = (fiberRadius_mm: number): MaterialLibrary => ({ ...materials, broken: { ...materials[LIBRARY_FIBERS]!, fiberRadius_mm } as MaterialLibrary[string] });
    refused({ material: "broken" }, "the material's fiberRadius_mm must be a number more than 0, got 0", broken(0));
    builds({ material: "broken" }, broken(0.03));
  });
});

describe("a tail that waits for a generator of its own", () => {
  const hexes = buildArmature(hexTube, Object.keys(hexTube.sizes)[0]!);
  const waits = (changes: Partial<TailTieInParams>, g = hook, surface = under, thread: string | undefined = THREAD) => tailWaits(asks(changes), g, surface, materials, thread);

  it("is one of hair, or one tied on flats, whether there is thread to pin it or not", () => {
    expect(waits({ material: "calf_tail_brown" })).toBe(true);
    expect(waits({ material: "calf_tail_brown" }, hook, under, undefined)).toBe(true);
    expect(waits({}, hexes, bareRadiusProfile(hexes))).toBe(true);
    expect(waits({}, hexes, bareRadiusProfile(hexes), undefined)).toBe(true);
    // Flats that the bind reaches, though the station itself is round.
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: under.radii_mm, cornerRadii_mm: under.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(waits({}, hook, flatAt(245))).toBe(true);
    expect(waits({}, hook, flatAt(230))).toBe(false);
  });

  it("is not one that can be tied, or that tailTieIn refuses for another reason", () => {
    expect(waits({})).toBe(false);
    for (const changes of [{ material: "no_such_fibers" }, { material: LIBRARY_LEAD }, { station: 2 }, { count: 0 }, { station: 0.01 }]) expect(waits(changes)).toBe(false);
    expect(waits({}, hook, under, undefined)).toBe(false);
    expect(waits({}, hook, under, LIBRARY_LEAD)).toBe(false);
  });
});
