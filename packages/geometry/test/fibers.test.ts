/**
 * Fibers as data: how a material's numbers become fibers and barbules, the
 * same for a tail and for a wound body. The readings are F1 to F5 in the
 * header of fibers.ts, and the numbers here are worked out from them by hand.
 * tail.test.ts and winding.test.ts have where the fibers of each lie.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  BARBULE_POINTS,
  BARBULES_PER_MM,
  buildArmature,
  FIBER_TIP,
  fiberWrap,
  joined,
  MAX_BARBULES,
  tailTieIn,
  threadWrap,
  type FiberBundle,
  type FiberWrapParams,
  type TailTieInParams,
} from "../src/index";
import { LIBRARY_FIBERS, materials, nymph, withFibers } from "./fixtures";

const hook = buildArmature(nymph, "14");
const under = threadWrap({ material: "thread_8_0_black", from: 0, to: 1, pitch_mm: 0.12 }, hook, bareRadiusProfile(hook), 0, materials).over;
/** Straight fibers behind the hook, as long as each other to a hair when there is one of them. */
const tail = (changes: Partial<TailTieInParams> = {}, seed = 0, library: MaterialLibrary = materials): FiberBundle =>
  tailTieIn({ material: LIBRARY_FIBERS, station: 1, count: 1, length: { mm: 9 }, splay_deg: 0, ...changes }, hook, under, seed, library, "thread_8_0_black").fibers;
const body = (changes: Partial<FiberWrapParams> = {}, seed = 0, library: MaterialLibrary = materials): FiberBundle =>
  fiberWrap({ material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: { type: "linear", r0_mm: 0.45, r1_mm: 0.8 }, ...changes }, hook, bareRadiusProfile(hook), seed, library).fibers!;

describe("F1: a barb's radius", () => {
  it("is the material's at the root, and a quarter of that at the tip of a fiber that shows its tip", () => {
    const library = withFibers({ thin: { fiberRadius_mm: 0.02 }, thick: { fiberRadius_mm: 0.06 } });
    expect(FIBER_TIP).toBe(0.25);
    for (const [material, r] of [["thin", 0.02], ["thick", 0.06]] as const) {
      const { barbs } = tail({ material }, 0, library);
      expect(barbs.radii_mm[0]).toBe(Math.fround(r));
      expect(barbs.radii_mm[barbs.pointCount - 1]).toBeCloseTo(0.25 * r, 7);
      expect(body({ material }, 0, library).barbs.radii_mm.every((each) => each === Math.fround(r))).toBe(true);
    }
  });
});

describe("F2: the density", () => {
  it("is a share of 40 barbules on each millimetre of each of two sides", () => {
    expect(BARBULES_PER_MM).toBe(40);
    const library = withFibers({ full: { barbuleDensity: 1 }, half: { barbuleDensity: 0.5 }, none: { barbuleDensity: 0 }, unsaid: {} });
    // 9.01 mm of fiber, less the tenth of a millimetre next to the thread: 8.91 mm by 80 to the millimetre, which is 712.8.
    const length = { mm: 9.01 };
    expect(tail({ material: "full", length }, 0, library).barbules.fiberCount).toBe(712);
    expect(tail({ material: "half", length }, 0, library).barbules.fiberCount).toBe(356);
    for (const material of ["none", "unsaid"]) expect(tail({ material, length }, 0, library).barbules.fiberCount).toBe(0);
    // The library's pheasant tail: 0.5 too.
    expect(tail({ length }).barbules.fiberCount).toBe(356);
  });

  it("they are spread evenly: every millimetre has its share, and they stand on two sides in turn", () => {
    const { barbules } = tail({ material: "full" }, 5, withFibers({ full: { barbuleDensity: 1 } }));
    const feet = Array.from({ length: barbules.fiberCount }, (_, j) => barbules.positions[3 * BARBULE_POINTS * j]! - 11.5);
    for (let mm = 1; mm < 8; mm++) {
      const here = feet.filter((x) => x >= mm && x < mm + 1).length;
      expect(Math.abs(here - 80)).toBeLessThanOrEqual(1);
    }
    for (let j = 1; j < feet.length; j++) expect(feet[j]!).toBeGreaterThan(feet[j - 1]!);
    // How far each foot is off its fiber, which is straight and level here: the odd ones go one way and the even ones the other.
    const [, y0, z0] = [0, 1, 2].map((i) => tail({}, 5).barbs.positions[i]!);
    const off = (j: number) => [barbules.positions[3 * BARBULE_POINTS * j + 1]! - y0!, barbules.positions[3 * BARBULE_POINTS * j + 2]! - z0!] as const;
    for (let j = 1; j < feet.length; j++) {
      const [a, b] = [off(j - 1), off(j)];
      expect(a[0] * b[0] + a[1] * b[1]).toBeLessThan(0);
    }
  });

  it("a step has room for 9000 of them, and is thinned to that", () => {
    expect(MAX_BARBULES).toBe(9_000);
    const library = withFibers({ full: { barbuleDensity: 1 } });
    // 15 fibers of 57 to 76 mm would carry 80 to the millimetre, of which 0.13 stand free: 10,400.
    const { barbules } = body({ material: "full", profile: { type: "linear", r0_mm: 1.5, r1_mm: 2 } }, 0, library);
    expect(barbules.fiberCount).toBeLessThanOrEqual(9_000);
    expect(barbules.fiberCount).toBeGreaterThan(9_000 - 15 - 1);
  });
});

describe("F4: the place on the colour ramp", () => {
  it("goes from 0 at a fiber's root to 0.85 at its tip, as the square of the way along it, and each fiber is up to 0.16 to one side of that", () => {
    const own: number[] = [];
    for (let seed = 0; seed < 20; seed++) {
      const { barbs } = tail({ count: 6, splay_deg: 8 }, seed);
      for (let f = 0; f < 6; f++) {
        const [first, end] = [barbs.starts[f]!, barbs.starts[f + 1]!];
        // A little past its middle the fiber is nowhere near an end of the ramp, so it says how far to one side the fiber is.
        const middle = Array.from({ length: end - first }, (_, k) => first + k).find((p) => barbs.along[p]! > 0.6)!;
        const aside = barbs.shade[middle]! - 0.85 * barbs.along[middle]! ** 2;
        own.push(aside);
        for (let p = first; p < end; p++) expect(barbs.shade[p]!).toBeCloseTo(Math.min(1, Math.max(0, 0.85 * barbs.along[p]! ** 2 + aside)), 5);
      }
    }
    for (const aside of own) expect(Math.abs(aside)).toBeLessThanOrEqual(0.16 + 1e-6);
    expect(Math.max(...own)).toBeGreaterThan(0.12);
    expect(Math.min(...own)).toBeLessThan(-0.12);
  });

  it("a barbule has its barb's, or is up to 0.32 darker", () => {
    // One straight fiber along the armature, so a barbule's place along it is its foot's x.
    const { barbs, barbules } = tail({}, 3);
    const x = (p: number) => barbs.positions[3 * p]!;
    const darker = Array.from({ length: barbules.fiberCount }, (_, j) => {
      const p = BARBULE_POINTS * j;
      expect([barbules.shade[p + 1], barbules.shade[p + 2]]).toEqual([barbules.shade[p], barbules.shade[p]]);
      const foot = barbules.positions[3 * p]!;
      const b = Array.from({ length: barbs.pointCount }, (_, i) => i).find((i) => x(i) >= foot)!;
      return barbs.shade[b - 1]! + ((barbs.shade[b]! - barbs.shade[b - 1]!) * (foot - x(b - 1))) / (x(b) - x(b - 1)) - barbules.shade[p]!;
    });
    for (const each of darker) expect(each).toBeGreaterThan(-1e-4);
    for (const each of darker) expect(each).toBeLessThan(0.32 + 1e-4);
    expect(Math.max(...darker)).toBeGreaterThan(0.2);
  });
});

describe("two bundles as one", () => {
  it("has the fibers of the first and then those of the second, point for point, and leaves both as they were", () => {
    const [a, b] = [tail({ count: 2 }), tail({ count: 3, length: { mm: 5 } }, 9)];
    const both = joined(a, b);
    for (const name of ["barbs", "barbules"] as const) {
      const [one, two, all] = [a[name], b[name], both[name]];
      expect([all.fiberCount, all.pointCount]).toEqual([one.fiberCount + two.fiberCount, one.pointCount + two.pointCount]);
      expect(all.starts).toEqual(Uint32Array.from([...one.starts, ...Array.from(two.starts.subarray(1), (start) => one.pointCount + start)]));
      for (const of of ["positions", "radii_mm", "u", "along", "shade", "depth"] as const) {
        expect(all[of].subarray(0, one[of].length)).toEqual(one[of]);
        expect(all[of].subarray(one[of].length)).toEqual(two[of]);
      }
    }
    expect([tail({ count: 2 }), tail({ count: 3, length: { mm: 5 } }, 9)]).toEqual([a, b]);
  });
});

describe("each fiber has a seed of its own", () => {
  it("so no two fibers carry the same barbules", () => {
    // Where each barbule's tip is from its foot: the first ten of each fiber of a tail without splay.
    const { barbules } = tail({ count: 6 }, 2);
    const each = barbules.fiberCount / 6;
    const spans = Array.from({ length: 6 }, (_, f) =>
      Array.from({ length: 10 }, (_, j) => {
        const p = BARBULE_POINTS * (Math.round(each * f) + j);
        return (barbules.positions[3 * p + 6]! - barbules.positions[3 * p]!).toFixed(4);
      }),
    );
    expect(new Set(spans.flat()).size).toBeGreaterThan(50);
  });

  it("so one more fiber in a tail changes no other's colour, and another density changes no fiber", () => {
    const shadesOf = ({ barbs }: FiberBundle) => Array.from({ length: barbs.fiberCount }, (_, f) => barbs.shade[barbs.starts[f + 1]! - 1]!);
    expect(shadesOf(tail({ count: 7, splay_deg: 8 })).slice(0, 6)).toEqual(shadesOf(tail({ count: 6, splay_deg: 8 })));
    const library = withFibers({ sparse: { barbuleDensity: 0.2 } });
    expect(tail({ count: 6, material: "sparse" }, 1, library).barbs).toEqual(tail({ count: 6 }, 1).barbs);
    expect(body({ material: "sparse" }, 1, library).barbs).toEqual(body({}, 1).barbs);
  });
});
