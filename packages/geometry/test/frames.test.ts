import { describe, expect, it } from "vitest";
import { buildArmature, frameAt, frameBeyond, samplePath, stationToArcLength } from "../src/index";
import { angle, armatureCases, branched, cases, cross, dist, dot, expectedBendAngles_deg, norm, nymph, sub, turn, vec } from "./fixtures";

describe("frames", () => {
  it.each(cases)("$name: every sampled frame is orthonormal and right-handed", ({ hook, size }) => {
    for (const path of buildArmature(hook, size).paths) {
      const samples = samplePath(path);
      for (let i = 0; i < samples.count; i++) {
        const t = vec(samples.tangents, i);
        const n = vec(samples.normals, i);
        const b = vec(samples.binormals, i);
        expect(Math.abs(norm(t) - 1)).toBeLessThan(1e-12);
        expect(Math.abs(norm(n) - 1)).toBeLessThan(1e-12);
        expect(Math.abs(dot(t, n))).toBeLessThan(1e-12);
        expect(dist(b, cross(t, n))).toBeLessThan(1e-12);
      }
    }
  });

  it.each(cases)("$name: the frame is rotation-minimizing: the normal never turns about the tangent", ({ hook, size }) => {
    // Checked from the definition, by finite differences, not from how the frames are built:
    // a rotation-minimizing normal changes only along the tangent, so dN/ds has no part along B.
    for (const path of buildArmature(hook, size).paths) {
      const h = 1e-4;
      for (let i = 1; i < 1000; i++) {
        const s = (path.length_mm * i) / 1000;
        const here = frameAt(path, s);
        const dN = sub(frameAt(path, s + h).normal, frameAt(path, s - h).normal);
        expect(Math.abs(dot(dN, here.binormal)) / (2 * h)).toBeLessThan(1e-6);
      }
    }
  });

  it.each(cases)("$name: frames are continuous around every bend and through the eye, with no flips", ({ hook, size }) => {
    for (const path of buildArmature(hook, size).paths) {
      const samples = samplePath(path);
      for (let i = 1; i < samples.count; i++) {
        const turnOfTangent = angle(vec(samples.tangents, i - 1), vec(samples.tangents, i));
        const turnOfNormal = angle(vec(samples.normals, i - 1), vec(samples.normals, i));
        // The normal never turns more than the curve itself does between two samples.
        expect(turnOfNormal).toBeLessThanOrEqual(turnOfTangent + 1e-9);
        expect(turnOfTangent).toBeLessThanOrEqual(Math.PI / 24 + 1e-9);
        expect(dot(vec(samples.normals, i - 1), vec(samples.normals, i))).toBeGreaterThan(0.99);
        // Where the radius steps, the two samples are one place seen twice: the frame does not move at all.
        if (samples.s_mm[i] !== samples.s_mm[i - 1]) continue;
        for (const key of ["positions", "tangents", "normals", "binormals"] as const) expect(vec(samples[key], i)).toEqual(vec(samples[key], i - 1));
      }
      // And between samples too: a fine walk along the whole path never sees the normal jump.
      let previous = frameAt(path, 0).normal;
      for (let i = 1; i <= 5000; i++) {
        const normal = frameAt(path, (path.length_mm * i) / 5000).normal;
        expect(dot(previous, normal)).toBeGreaterThan(0.9999);
        previous = normal;
      }
    }
  });

  it.each(cases)("$name: 'up' stays up along the shank, and around each bend the frame only turns in that bend's plane", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const angles = expectedBendAngles_deg(hook);
    g.paths.forEach((path, k) => {
      // A flat curve can only turn the part of the normal that lies in its plane. What sticks out of the plane
      // stays as it was on the shank, where the normal is +Y. For a bend straight below the shank that is nothing.
      const across = turn([0, 0, 1], angles[k]!);
      const samples = samplePath(path);
      for (let i = 0; i < samples.count; i++) {
        const part = path.segments[samples.segments[i]!]!.part;
        if (part === "shank") expect(vec(samples.normals, i)).toEqual([0, 1, 0]);
        if (part === "bend" || part === "point") expect(dot(vec(samples.normals, i), across)).toBeCloseTo(across[1], 12);
        if (part !== "eye" && angles[k] === 0) expect(dist(vec(samples.binormals, i), [0, 0, 1])).toBeLessThan(1e-12);
      }
      // The bend turns the wire half round, so the in-plane part of the normal ends up reversed. On a bend
      // straight below the shank the normal at the tip points at the shank's underside.
      const a = (2 * angles[k]! * Math.PI) / 180;
      expect(dist(frameAt(path, path.length_mm).normal, [0, -Math.cos(a), -Math.sin(a)])).toBeLessThan(1e-12);
    });
  });

  it.each(branched)("$name: a further bend takes over the shank's frame where it leaves, so nothing jumps at the junction", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const junction = frameAt(g.paths[0]!, stationToArcLength(g.tyingZone, 1));
    expect(junction.tangent).toEqual([1, 0, 0]);
    expect(junction.normal).toEqual([0, 1, 0]);
    for (const branch of g.paths.slice(1)) {
      const start = frameAt(branch, 0);
      expect(dist(start.position, junction.position)).toBe(0);
      expect(dist(start.tangent, junction.tangent)).toBe(0);
      expect(dist(start.normal, junction.normal)).toBe(0);
      expect(dist(start.binormal, junction.binormal)).toBe(0);
    }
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

describe("a frame beyond a path's end", () => {
  it.each(armatureCases)("$name: straight on along the end's tangent, turned as the end is, at both ends of every path", ({ armature, size }) => {
    for (const path of buildArmature(armature, size).paths) {
      for (const past_mm of [1e-9, 0.4, 3, 50]) {
        for (const [end_mm, s_mm, along_mm] of [[0, -past_mm, -past_mm], [path.length_mm, path.length_mm + past_mm, past_mm]] as const) {
          const end = frameAt(path, end_mm);
          const frame = frameBeyond(path, s_mm);
          expect([frame.tangent, frame.normal, frame.binormal]).toEqual([end.tangent, end.normal, end.binormal]);
          expect(dist(frame.position, [0, 1, 2].map((c) => end.position[c]! + along_mm * end.tangent[c]!) as [number, number, number])).toBeLessThan(1e-13);
        }
      }
    }
  });

  it("is frameAt's own frame everywhere on the path, both ends included", () => {
    const path = buildArmature(nymph, "14").paths[0]!;
    for (let i = 0; i <= 200; i++) expect(frameBeyond(path, (path.length_mm * i) / 200)).toEqual(frameAt(path, (path.length_mm * i) / 200));
    // Past the ends the two part: frameAt stays on the end.
    expect(frameBeyond(path, path.length_mm + 5)).not.toEqual(frameAt(path, path.length_mm + 5));
    expect(frameBeyond(path, -5)).not.toEqual(frameAt(path, -5));
  });

  it("refuses an arc length that is not a finite number", () => {
    const path = buildArmature(nymph, "14").paths[0]!;
    for (const odd of [Number.NaN, Infinity, -Infinity]) expect(() => frameBeyond(path, odd)).toThrow(/finite number for the arc length/);
  });
});
