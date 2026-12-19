/**
 * The path builder on its own, with hand-made paths. The hook tests cover it
 * through `buildArmature`; these cover what no single-point hook reaches.
 */
import { describe, expect, it } from "vitest";
import { arc, evaluate, line, makePath, radiusAlongPath, reverse, samplePath, type Pen } from "../src/path";
import type { Segment, Vec3 } from "../src/index";
import { cross, dist } from "./fixtures";

const origin: Pen = { position: [0, 0, 0], heading: [1, 0, 0] };
const Z: Vec3 = [0, 0, 1];

/** A quarter turn from +X to +Y on a radius of 2, then 5 mm straight on. */
function quarterThenLine(): Segment[] {
  const turn = arc(origin, "eye", Z, 2, Math.PI / 2);
  const straight = line(turn.pen, "shank", 5);
  return [turn.segment, straight.segment];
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
    expect(() => makePath(segments, anchor, [[0, 1], [joint, 1], [joint, 0.5], [end, 0.5]])).toThrow(/radius knot 2 .* a step in radius is not supported yet/);
    expect(() => makePath(segments, anchor, [[joint, 1], [0, 1]])).toThrow(/radius knot 1 .* not beyond the knot before it/);
    // A step dressed up as two knots a rounding error apart, either side of one joint, is still a step.
    expect(() => makePath(segments, anchor, [[0, 1], [joint - 5e-10, 1], [joint + 5e-10, 0.5], [end, 0.5]])).toThrow(/radius knot 2 .* a step in radius is not supported yet/);
    expect(() => makePath(segments, anchor, [[0, -1]])).toThrow(/radius of 0 or more/);
    expect(() => makePath(segments, { segment: 2, normal: [0, 0, 1] }, [[0, 1]])).toThrow(/anchor segment/);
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

  it("is what samplePath reports at every sample", () => {
    const path = makePath(quarterThenLine(), { segment: 1, normal: [0, 0, 1] }, [[0, 2], [Math.PI, 2], [Math.PI + 5, 1]]);
    const samples = samplePath(path);
    // A quarter turn in 7.5 degree steps is 12 steps, plus one for the line.
    expect(samples.count).toBe(14);
    for (let i = 0; i < samples.count; i++) expect(samples.radii_mm[i]).toBe(radiusAlongPath(path, samples.s_mm[i]!));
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
