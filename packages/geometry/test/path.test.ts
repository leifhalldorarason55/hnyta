/**
 * The path builder on its own, with hand-made paths. The hook tests cover it
 * through `buildArmature`; these cover what no hook reaches.
 */
import { describe, expect, it } from "vitest";
import { arc, evaluate, line, makePath, radiusAlongPath, reverse, samplePath, type Pen } from "../src/path";
import type { Segment, Vec3 } from "../src/index";
import { cross, dist, vec } from "./fixtures";

const origin: Pen = { position: [0, 0, 0], heading: [1, 0, 0] };
const Z: Vec3 = [0, 0, 1];

/** A quarter turn from +X to +Y on a radius of 2, then 5 mm straight on. */
function quarterThenLine(): Segment[] {
  const turn = arc(origin, "eye", Z, 2, Math.PI / 2);
  const straight = line(turn.pen, "shank", 5);
  return [turn.segment, straight.segment];
}

/** Three straight pieces along +X, 4, 6 and 5 mm long, so the joints sit at 4 and 10 and the end at 15. */
function threeLines(): Segment[] {
  const a = line(origin, "eye", 4);
  const b = line(a.pen, "shank", 6);
  const c = line(b.pen, "bend", 5);
  return [a.segment, b.segment, c.segment];
}

describe("makePath", () => {
  it("carries the frame frontward from the anchor, undoing each earlier segment's rotation", () => {
    // Anchored on the line with a normal that is neither in the arc's plane nor along its axis.
    const path = makePath(quarterThenLine(), { segment: 1, normal: [1, 0, 1] }, [[0, 1]]);
    const h = Math.SQRT1_2;
    expect(dist([path.startNormals[3]!, path.startNormals[4]!, path.startNormals[5]!], [h, 0, h])).toBeLessThan(1e-15);
    // A quarter turn back about +Z takes the in-plane part from +X to -Y and leaves the Z part alone.
    expect(dist([path.startNormals[0]!, path.startNormals[1]!, path.startNormals[2]!], [0, -h, h])).toBeLessThan(1e-15);
  });

  it("refuses a segment too short to register on the path's length", () => {
    const first = line(origin, "shank", 10);
    const speck = line(first.pen, "point", 1e-16);
    expect(() => makePath([first.segment, speck.segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1]])).toThrow(/segment 1 \(point, 1e-16 mm\) is too short/);
  });

  it("accepts radius knots on joints and refuses the ones sampling could not draw", () => {
    const segments = quarterThenLine();
    const anchor = { segment: 1, normal: [0, 0, 1] } as const;
    const joint = Math.PI;
    const end = Math.PI + 5;
    expect(makePath(segments, anchor, [[0, 1], [joint, 1], [end, 0]]).radiusKnots).toHaveLength(3);
    // Rounding in the caller's own sum is forgiven.
    expect(makePath(segments, anchor, [[0, 1], [joint + 1e-12, 1], [end, 0]]).length_mm).toBe(end);

    expect(() => makePath(segments, anchor, [])).toThrow(/at least one radius knot/);
    expect(() => makePath(segments, anchor, [[0, 1], [joint + 2, 0.5], [end, 0]])).toThrow(/radius knot 1 is at .* not a joint/);
    expect(() => makePath(segments, anchor, [[joint, 1], [0, 1]])).toThrow(/radius knot 1 is at 0 mm, before the knot ahead of it/);
    expect(() => makePath(segments, anchor, [[0, -1]])).toThrow(/radius of 0 or more/);
    expect(() => makePath(segments, anchor, [[0, Number.NaN]])).toThrow(/radius of 0 or more/);
    expect(() => makePath(segments, { segment: 2, normal: [0, 0, 1] }, [[0, 1]])).toThrow(/anchor segment/);
  });

  it("moves every knot onto its joint, so the knots a path carries are the path's own arc lengths", () => {
    const segments = quarterThenLine();
    const path = makePath(segments, { segment: 1, normal: [0, 0, 1] }, [[1e-10, 1], [Math.PI - 4e-10, 1], [Math.PI + 4e-10, 0.5], [Math.PI + 5 + 1e-12, 0.5]]);
    expect(path.radiusKnots).toEqual([[0, 1], [path.starts_mm[1], 1], [path.starts_mm[1], 0.5], [path.starts_mm[2], 0.5]]);
    // The caller's own arrays are left as they were.
    const given: [number, number][] = [[1e-10, 1], [Math.PI + 5, 0]];
    makePath(segments, { segment: 1, normal: [0, 0, 1] }, given);
    expect(given).toEqual([[1e-10, 1], [Math.PI + 5, 0]]);
  });

  it("puts a knot on the joint nearest to it, even where two joints are closer together than rounding is forgiven", () => {
    // A speck of a segment between two long ones: its two ends are a million times closer than the tolerance.
    const a = line(origin, "eye", 4);
    const speck = line(a.pen, "eye", 1e-15 * 1024);
    const b = line(speck.pen, "shank", 6);
    const segments = [a.segment, speck.segment, b.segment];
    const anchor = { segment: 2, normal: [0, 1, 0] } as const;
    const [, near, far, end] = makePath(segments, anchor, [[0, 1]]).starts_mm;
    expect(far! - near!).toBeGreaterThan(0);
    expect(far! - near!).toBeLessThan(1e-11);
    // A step given at the second of the two lands on the second, not on the first one within reach.
    expect(makePath(segments, anchor, [[0, 1], [far!, 1], [far!, 2], [end!, 2]]).radiusKnots).toEqual([[0, 1], [far, 1], [far, 2], [end, 2]]);
    expect(makePath(segments, anchor, [[0, 1], [near!, 1], [near!, 2], [end!, 2]]).radiusKnots).toEqual([[0, 1], [near, 1], [near, 2], [end, 2]]);
    // One knot on each is no step: the radius changes across the speck.
    expect(makePath(segments, anchor, [[0, 1], [near!, 1], [far!, 2], [end!, 2]]).radiusKnots).toEqual([[0, 1], [near, 1], [far, 2], [end, 2]]);
  });

  it("takes two knots on one joint as a step in radius, and refuses the steps it could not draw", () => {
    const segments = threeLines();
    const anchor = { segment: 1, normal: [0, 1, 0] } as const;
    const up = makePath(segments, anchor, [[0, 1], [4, 1], [4, 2], [10, 2], [10, 1], [15, 1]]);
    expect(up.radiusKnots).toEqual([[0, 1], [4, 1], [4, 2], [10, 2], [10, 1], [15, 1]]);
    // Two knots a rounding error apart, either side of one joint, are a step on that joint.
    expect(makePath(segments, anchor, [[0, 1], [4 - 5e-10, 1], [4 + 5e-10, 2], [15, 2]]).radiusKnots).toEqual([[0, 1], [4, 1], [4, 2], [15, 2]]);
    expect(() => makePath(segments, anchor, [[0, 1], [4, 1], [4, 2], [4, 3], [15, 3]])).toThrow(/radius knots 1 to 3 all sit at 4 mm: a step is two knots, not three/);
    expect(() => makePath(segments, anchor, [[0, 1], [0, 2], [15, 2]])).toThrow(/radius knots 0 and 1 make a step at an end of the path/);
    expect(() => makePath(segments, anchor, [[0, 1], [15, 1], [15, 2]])).toThrow(/radius knots 1 and 2 make a step at an end of the path/);
    expect(() => makePath(segments, anchor, [[0, 1], [4, 1], [4, 1], [15, 1]])).toThrow(/radius knots 1 and 2 make a step that does not change the radius/);
    expect(() => makePath(segments, anchor, [[0, 1], [4, 1], [4, 0], [15, 0]])).toThrow(/radius knots 1 and 2 make a step to or from radius 0/);
    expect(() => makePath(segments, anchor, [[0, 0], [4, 0], [4, 1], [15, 1]])).toThrow(/radius knots 1 and 2 make a step to or from radius 0/);
    // Out of order by a whole joint is still refused, step or no step.
    expect(() => makePath(segments, anchor, [[0, 1], [10, 1], [10, 2], [4, 2]])).toThrow(/radius knot 3 is at 4 mm, before the knot ahead of it/);
  });
});

describe("radiusAlongPath", () => {
  it("joins the knots with straight lines and holds the end values outside them", () => {
    const path = makePath(quarterThenLine(), { segment: 1, normal: [0, 0, 1] }, [[Math.PI, 2], [Math.PI + 5, 1]]);
    expect(radiusAlongPath(path, 0)).toBe(2);
    expect(radiusAlongPath(path, Math.PI)).toBe(2);
    expect(radiusAlongPath(path, Math.PI + 2.5)).toBeCloseTo(1.5, 12);
    expect(radiusAlongPath(path, Math.PI + 5)).toBe(1);
    expect(radiusAlongPath(path, 99)).toBe(1);
  });

  it("reads a step that is the first or the last pair of knots, and samples it twice like any other", () => {
    const segments = threeLines();
    const anchor = { segment: 1, normal: [0, 1, 0] } as const;
    // Only a step: the radius is 1 in front of the joint at 4 mm and 2 behind it.
    const only = makePath(segments, anchor, [[4, 1], [4, 2]]);
    expect(only.radiusKnots).toEqual([[4, 1], [4, 2]]);
    // A step first, then a step last, with a thick stretch between them.
    const both = makePath(segments, anchor, [[4, 1], [4, 2], [10, 2], [10, 1]]);
    for (const [path, at4, at10] of [[only, [1, 2], [2, 2]], [both, [1, 2], [2, 1]]] as const) {
      expect(radiusAlongPath(path, 4, "before")).toBe(at4[0]);
      expect(radiusAlongPath(path, 4, "after")).toBe(at4[1]);
      expect(radiusAlongPath(path, 4)).toBe(at4[1]);
      expect(radiusAlongPath(path, 10, "before")).toBe(at10[0]);
      expect(radiusAlongPath(path, 10)).toBe(at10[1]);
      expect(radiusAlongPath(path, 2)).toBe(1);
      expect(radiusAlongPath(path, 7)).toBe(2);
    }
    expect(radiusAlongPath(both, 12)).toBe(1);
    // Each step is two samples in one place, as anywhere else.
    expect(Array.from(samplePath(only).radii_mm)).toEqual([1, 1, 2, 2, 2]);
    expect(Array.from(samplePath(both).s_mm)).toEqual([0, 4, 4, 10, 10, 15]);
    expect(Array.from(samplePath(both).radii_mm)).toEqual([1, 1, 2, 2, 1, 1]);
    // A step last, ending the knots on the joint at 10 mm.
    const last = makePath(segments, anchor, [[0, 1], [10, 1], [10, 2]]);
    expect(radiusAlongPath(last, 10, "before")).toBe(1);
    expect(radiusAlongPath(last, 10)).toBe(2);
    expect(Array.from(samplePath(last).radii_mm)).toEqual([1, 1, 1, 2, 2]);
  });

  it("refuses an arc length that is not a number", () => {
    const path = makePath(threeLines(), { segment: 1, normal: [0, 1, 0] }, [[0, 1], [4, 1], [4, 2], [15, 2]]);
    expect(() => radiusAlongPath(path, Number.NaN)).toThrow(/needs a number for the arc length/);
    expect(radiusAlongPath(path, Infinity)).toBe(2);
    expect(radiusAlongPath(path, -Infinity)).toBe(1);
  });

  it("reads either side of a step when asked, the far side when not, and one value everywhere else", () => {
    const path = makePath(threeLines(), { segment: 1, normal: [0, 1, 0] }, [[0, 1], [4, 1], [4, 2], [10, 2], [10, 0.5], [15, 1.5]]);
    expect(radiusAlongPath(path, 4)).toBe(2);
    expect(radiusAlongPath(path, 4, "after")).toBe(2);
    expect(radiusAlongPath(path, 4, "before")).toBe(1);
    expect(radiusAlongPath(path, 10)).toBe(0.5);
    expect(radiusAlongPath(path, 10, "before")).toBe(2);
    // A hair either side of a step there is only one answer, whichever side is asked for.
    for (const side of ["before", "after"] as const) {
      expect(radiusAlongPath(path, 4 - 1e-9, side)).toBe(1);
      expect(radiusAlongPath(path, 4 + 1e-9, side)).toBe(2);
      expect(radiusAlongPath(path, 7, side)).toBe(2);
      expect(radiusAlongPath(path, 12.5, side)).toBeCloseTo(1, 12);
      // The ends of the path and a plain knot have one side.
      expect(radiusAlongPath(path, 0, side)).toBe(1);
      expect(radiusAlongPath(path, 15, side)).toBe(1.5);
      expect(radiusAlongPath(path, -3, side)).toBe(1);
      expect(radiusAlongPath(path, 99, side)).toBe(1.5);
    }
  });

  it("is what samplePath reports at every sample", () => {
    const path = makePath(quarterThenLine(), { segment: 1, normal: [0, 0, 1] }, [[0, 2], [Math.PI, 2], [Math.PI + 5, 1]]);
    const samples = samplePath(path);
    // A quarter turn in 7.5 degree steps is 12 steps, plus one for the line.
    expect(samples.count).toBe(14);
    for (let i = 0; i < samples.count; i++) expect(samples.radii_mm[i]).toBe(radiusAlongPath(path, samples.s_mm[i]!));
  });
});

describe("samplePath", () => {
  it("samples a step twice: one place and one frame, the radius and the segment of either side", () => {
    // A quarter turn, a step up where the straight starts, and a second straight after a step down.
    const turn = arc(origin, "eye", Z, 2, Math.PI / 2);
    const first = line(turn.pen, "shank", 5);
    const second = line(first.pen, "bend", 3);
    const joint = Math.PI;
    const path = makePath([turn.segment, first.segment, second.segment], { segment: 1, normal: [0, 0, 1] }, [[0, 1], [joint, 1], [joint, 2], [joint + 5, 2], [joint + 5, 0.5], [joint + 8, 0.5]]);
    const plain = makePath([turn.segment, first.segment, second.segment], { segment: 1, normal: [0, 0, 1] }, [[0, 1]]);
    const samples = samplePath(path);
    const unstepped = samplePath(plain);
    // Two more samples than the same path without steps: 12 on the turn, the joint, the next joint and the end.
    expect(unstepped.count).toBe(15);
    expect(samples.count).toBe(17);
    expect(Array.from(samples.s_mm.slice(11))).toEqual([(Math.PI * 11) / 12, joint, joint, joint + 5, joint + 5, joint + 8]);
    expect(Array.from(samples.radii_mm.slice(11))).toEqual([1, 1, 2, 2, 0.5, 0.5]);
    expect(Array.from(samples.segments.slice(11))).toEqual([0, 0, 1, 1, 2, 2]);
    for (const [before, after] of [[12, 13], [14, 15]] as const) {
      for (const key of ["positions", "tangents", "normals", "binormals"] as const) expect(vec(samples[key], after)).toEqual(vec(samples[key], before));
    }
    // Leave out the first sample of each pair and it is the unstepped path's sampling, value for value.
    const kept = [...Array(12).keys(), 13, 15, 16];
    expect(kept).toHaveLength(unstepped.count);
    kept.forEach((from, to) => {
      expect(samples.s_mm[from]).toBe(unstepped.s_mm[to]);
      for (const key of ["positions", "tangents", "normals", "binormals"] as const) expect(vec(samples[key], from)).toEqual(vec(unstepped[key], to));
      expect(samples.segments[from]).toBe(unstepped.segments[to]);
    });
  });

  it("refuses to put two samples in one place where there is no step, since that is how a step is told", () => {
    // Far along a path, an arc so small that its 24 samples cannot all have an arc length of their own.
    const run = line(origin, "shank", 100);
    const speck = arc(run.pen, "bend", Z, 1e-14, Math.PI);
    const path = makePath([run.segment, speck.segment], { segment: 0, normal: [0, 0, 1] }, [[0, 1]]);
    expect(path.length_mm).toBeGreaterThan(100);
    expect(() => samplePath(path)).toThrow(/segment 1 \(bend, .* mm\) is too short to sample this finely/);
    // Sampled coarsely enough to tell its two ends apart, it is fine.
    expect(samplePath(path, { maxTurn_rad: Math.PI }).count).toBe(3);
  });

  it("gives a path without steps one sample per step of turn and one at each end, on the curve, with the knots' radius", () => {
    // A quarter turn on a radius of 2, about (0, 2, 0), is pi mm long and takes 12 steps of 7.5 degrees.
    // A straight line needs no step between its ends: it starts at (2, 2, 0) and runs 5 mm along +Y.
    const path = makePath(quarterThenLine(), { segment: 1, normal: [0, 0, 1] }, [[0, 2], [Math.PI, 2], [Math.PI + 5, 1]]);
    const samples = samplePath(path);
    expect(samples.count).toBe(14);
    expect(Array.from(samples.segments)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
    const expected: { s: number; position: Vec3; tangent: Vec3; radius: number }[] = [
      ...Array.from({ length: 12 }, (_, j): { s: number; position: Vec3; tangent: Vec3; radius: number } => {
        const turned = ((Math.PI / 2) * j) / 12;
        return { s: 2 * turned, position: [2 * Math.sin(turned), 2 - 2 * Math.cos(turned), 0], tangent: [Math.cos(turned), Math.sin(turned), 0], radius: 2 };
      }),
      { s: Math.PI, position: [2, 2, 0], tangent: [0, 1, 0], radius: 2 },
      { s: Math.PI + 5, position: [2, 7, 0], tangent: [0, 1, 0], radius: 1 },
    ];
    expected.forEach(({ s, position, tangent, radius }, i) => {
      expect(samples.s_mm[i]).toBeCloseTo(s, 14);
      expect(dist(vec(samples.positions, i), position)).toBeLessThan(1e-14);
      expect(dist(vec(samples.tangents, i), tangent)).toBeLessThan(1e-15);
      // The turn lies in the plane z = 0, so the normal stays on +Z and the binormal is T x N.
      expect(vec(samples.normals, i)).toEqual([0, 0, 1]);
      expect(dist(vec(samples.binormals, i), cross(tangent, [0, 0, 1]))).toBeLessThan(1e-15);
      expect(samples.radii_mm[i]).toBe(radius);
    });
  });
});

describe("reverse", () => {
  it("travels the same points the other way, for a line and for an arc", () => {
    for (const segment of quarterThenLine()) {
      const back = reverse(segment);
      expect(back.length_mm).toBe(segment.length_mm);
      for (const x of [0, 0.3, 1.1, segment.length_mm]) {
        const there = evaluate(segment, x);
        const here = evaluate(back, segment.length_mm - x);
        expect(dist(here.position, there.position)).toBeLessThan(1e-14);
        expect(dist(here.tangent, [-there.tangent[0], -there.tangent[1], -there.tangent[2]])).toBeLessThan(1e-14);
      }
      if (back.kind === "arc") {
        expect(dist(back.axis, cross(back.u, back.v))).toBeLessThan(1e-15);
        // Travelled backwards, the same arc turns the other way.
        expect(dist(back.axis, [0, 0, -1])).toBeLessThan(1e-15);
      }
    }
  });
});
