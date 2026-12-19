import { describe, expect, it } from "vitest";
import { buildArmature, frameAt, samplePath } from "../src/index";
import { angle, cases, cross, dist, dot, norm, nymph, sub, vec } from "./fixtures";

describe("frames", () => {
  it.each(cases)("$name: every sampled frame is orthonormal and right-handed", ({ hook, size }) => {
    const samples = samplePath(buildArmature(hook, size).paths[0]!);
    for (let i = 0; i < samples.count; i++) {
      const t = vec(samples.tangents, i);
      const n = vec(samples.normals, i);
      const b = vec(samples.binormals, i);
      expect(Math.abs(norm(t) - 1)).toBeLessThan(1e-12);
      expect(Math.abs(norm(n) - 1)).toBeLessThan(1e-12);
      expect(Math.abs(dot(t, n))).toBeLessThan(1e-12);
      expect(dist(b, cross(t, n))).toBeLessThan(1e-12);
    }
  });

  it.each(cases)("$name: the frame is rotation-minimizing: the normal never turns about the tangent", ({ hook, size }) => {
    // Checked from the definition, by finite differences, not from how the frames are built:
    // a rotation-minimizing normal changes only along the tangent, so dN/ds has no part along B.
    const path = buildArmature(hook, size).paths[0]!;
    const h = 1e-4;
    for (let i = 1; i < 1000; i++) {
      const s = (path.length_mm * i) / 1000;
      const here = frameAt(path, s);
      const dN = sub(frameAt(path, s + h).normal, frameAt(path, s - h).normal);
      expect(Math.abs(dot(dN, here.binormal)) / (2 * h)).toBeLessThan(1e-6);
    }
  });

  it.each(cases)("$name: frames are continuous around the bend and through the eye, with no flips", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
    const samples = samplePath(path);
    for (let i = 1; i < samples.count; i++) {
      const turnOfTangent = angle(vec(samples.tangents, i - 1), vec(samples.tangents, i));
      const turnOfNormal = angle(vec(samples.normals, i - 1), vec(samples.normals, i));
      // The normal never turns more than the curve itself does between two samples.
      expect(turnOfNormal).toBeLessThanOrEqual(turnOfTangent + 1e-9);
      expect(turnOfTangent).toBeLessThanOrEqual(Math.PI / 24 + 1e-9);
      expect(dot(vec(samples.normals, i - 1), vec(samples.normals, i))).toBeGreaterThan(0.99);
    }
    // And between samples too: a fine walk along the whole path never sees the normal jump.
    let previous = frameAt(path, 0).normal;
    for (let i = 1; i <= 5000; i++) {
      const normal = frameAt(path, (path.length_mm * i) / 5000).normal;
      expect(dot(previous, normal)).toBeGreaterThan(0.9999);
      previous = normal;
    }
  });

  it.each(cases)("$name: 'up' stays up along the shank and the hook's plane stays the frame's plane around the bend", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
    const samples = samplePath(path);
    for (let i = 0; i < samples.count; i++) {
      const part = path.segments[samples.segments[i]!]!.part;
      if (part === "shank") expect(vec(samples.normals, i)).toEqual([0, 1, 0]);
      if (part !== "eye") expect(dist(vec(samples.binormals, i), [0, 0, 1])).toBeLessThan(1e-12);
    }
    // Around the bend the normal turns with the wire: at the tip it points at the shank's underside.
    expect(dist(frameAt(path, path.length_mm).normal, [0, -1, 0])).toBeLessThan(1e-12);
  });

  it("the frame on the shank does not depend on the eye in front of it", () => {
    const eyes = [{ type: "down", angle_deg: 30 }, { type: "up", angle_deg: 25 }, { type: "straight" }, { type: "down", angle_deg: 45 }] as const;
    for (const eye of eyes) {
      const g = buildArmature({ ...nymph, eye }, "14");
      const frame = frameAt(g.paths[0]!, g.tyingZone.start_mm + 3);
      expect(frame.tangent).toEqual([1, 0, 0]);
      expect(frame.normal).toEqual([0, 1, 0]);
      expect(frame.binormal).toEqual([0, 0, 1]);
    }
  });

  it("clamps arc lengths outside the path to its ends", () => {
    const path = buildArmature(nymph, "14").paths[0]!;
    expect(frameAt(path, -5)).toEqual(frameAt(path, 0));
    expect(frameAt(path, path.length_mm + 5)).toEqual(frameAt(path, path.length_mm));
    expect(() => frameAt(path, Number.NaN)).toThrow(/arc length/);
  });
});
