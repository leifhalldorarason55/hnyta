import { armatureRadius_mm, tyingLength_mm } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { bendAngles_deg } from "../src/hook";
import {
  arcLengthToStation,
  bareRadiusProfile,
  cornerRadiusAt,
  bendRadii,
  buildArmature,
  frameAt,
  frameAtStation,
  HOOK_SHAPE_PLACEHOLDERS,
  profileRadiusAt,
  PROFILE_SAMPLES,
  radiusAlongPath,
  samplePath,
  stationToArcLength,
} from "../src/index";
import { HookArmature } from "@hnyta/schema";
import { angle, branched, cases, cross, dist, dot, expectedBendAngles_deg, library, norm, nymph, nymph14With, nymphWith, stepsOf, sub, turn, vec, type Hook } from "./fixtures";

/** Length of the straight run after the bend, read from the built path. */
const spearOf = (path: { segments: readonly { part: string; length_mm: number }[] }): number =>
  path.segments.filter((segment) => segment.part === "point").reduce((sum, segment) => sum + segment.length_mm, 0);

/** Distance along the shank axis from the rearmost point of the bend forward to the tip, found by scanning the curve. */
function scannedThroat(path: Parameters<typeof frameAt>[0]): number {
  let rearmost = -Infinity;
  for (let i = 0; i <= 20000; i++) rearmost = Math.max(rearmost, frameAt(path, (path.length_mm * i) / 20000).position[0]);
  return rearmost - frameAt(path, path.length_mm).position[0];
}

describe("tying zone and station mapping", () => {
  it.each(cases)("$name: the zone is the schema's tying length, on a straight line from the origin", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const L = tyingLength_mm(hook, size);
    expect(g.tyingZone.path).toBe(0);
    expect(g.tyingZone.length_mm).toBe(L);
    expect(frameAtStation(g, 0).position).toEqual([0, 0, 0]);
    for (const u of [0, 0.1, 0.25, 0.5, 0.9, 1]) {
      const { position, tangent } = frameAtStation(g, u);
      expect(dist(position, [u * L, 0, 0])).toBeLessThan(1e-12);
      expect(tangent).toEqual([1, 0, 0]);
    }
    // The zone ends where the schema says: the wire is already turning just outside it.
    const path = g.paths[0]!;
    expect(frameAt(path, g.tyingZone.start_mm - 0.01).tangent[0]).toBeLessThan(1);
    expect(frameAt(path, g.tyingZone.start_mm + L + 0.01).tangent[0]).toBeLessThan(1);
  });

  it.each(cases)("$name: arc-length mapping error is under 1 percent of the tying length", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const L = tyingLength_mm(hook, size);
    // Measure the distance from station 0 to station t independently, by walking the curve in small chords.
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const from = stationToArcLength(g.tyingZone, 0);
      const to = stationToArcLength(g.tyingZone, t);
      const steps = 2000;
      let walked = 0;
      let previous = frameAt(path, from).position;
      for (let i = 1; i <= steps; i++) {
        const here = frameAt(path, from + ((to - from) * i) / steps).position;
        walked += dist(previous, here);
        previous = here;
      }
      expect(Math.abs(walked - t * L)).toBeLessThan(0.01 * L);
      expect(Math.abs(walked - t * L)).toBeLessThan(1e-9 * L);
      expect(arcLengthToStation(g.tyingZone, to)).toBeCloseTo(t, 12);
    }
  });

  it.each(cases)("$name: every path moves at unit speed, so its parameter is arc length", ({ hook, size }) => {
    for (const path of buildArmature(hook, size).paths) {
      const h = 1e-4;
      const probes: number[] = [];
      for (let i = 1; i < 500; i++) probes.push((path.length_mm * i) / 500);
      // Also probe on every joint, where a segment that starts in the wrong place would show as a jump,
      // and just inside the segments either side of it, however short they are.
      for (let i = 1; i < path.segments.length; i++) probes.push(path.starts_mm[i]! - 2 * h, path.starts_mm[i]!, path.starts_mm[i]! + 2 * h);
      for (const s of probes) {
        const speed = dist(frameAt(path, s + h).position, frameAt(path, s - h).position) / (2 * h);
        expect(Math.abs(speed - 1)).toBeLessThan(1e-6);
      }
    }
  });

  it.each(cases)("$name: sampled chords add up to the analytic length within 1 percent of the tying length", ({ hook, size }) => {
    const L = tyingLength_mm(hook, size);
    for (const path of buildArmature(hook, size).paths) {
      const samples = samplePath(path);
      const steps = stepsOf(path);
      let chords = 0;
      let worst = 0;
      let doubled = 0;
      for (let i = 1; i < samples.count; i++) {
        chords += dist(vec(samples.positions, i - 1), vec(samples.positions, i));
        // Arc length only ever stands still at a step in radius, and there for exactly one pair of samples.
        if (samples.s_mm[i] === samples.s_mm[i - 1]) expect(samples.s_mm[i]).toBe(steps[doubled++]);
        else expect(samples.s_mm[i]!).toBeGreaterThan(samples.s_mm[i - 1]!);
        worst = Math.max(worst, Math.abs(chords - samples.s_mm[i]!));
      }
      expect(doubled).toBe(steps.length);
      expect(worst).toBeLessThan(0.01 * L);
      expect(samples.s_mm[0]).toBe(0);
      expect(samples.s_mm[samples.count - 1]).toBe(path.length_mm);
    }
  });

  it("station helpers are a straight-line formula and reject stations outside 0..1 where a frame is asked for", () => {
    const g = buildArmature(nymph, "14");
    expect(stationToArcLength(g.tyingZone, 0)).toBe(g.tyingZone.start_mm);
    expect(stationToArcLength(g.tyingZone, 1)).toBe(g.tyingZone.start_mm + 11.5);
    expect(arcLengthToStation(g.tyingZone, g.tyingZone.start_mm + 5.75)).toBeCloseTo(0.5, 12);
    expect(() => frameAtStation(g, 1.01)).toThrow(/station/);
    expect(() => frameAtStation(g, -0.01)).toThrow(/station/);
    expect(() => frameAtStation(g, Number.NaN)).toThrow(/station/);
  });

  it("the two mapping helpers do not clamp: stations outside 0..1 continue the straight line", () => {
    const zone = buildArmature(nymph, "14").tyingZone;
    expect(stationToArcLength(zone, 1.5)).toBe(zone.start_mm + 17.25);
    expect(stationToArcLength(zone, -0.5)).toBe(zone.start_mm - 5.75);
    expect(arcLengthToStation(zone, zone.start_mm - 1.15)).toBeCloseTo(-0.1, 12);
    expect(arcLengthToStation(zone, zone.start_mm + 23)).toBeCloseTo(2, 12);
  });

  it.each(cases)("$name: one path per point, the first standing alone and the rest leaving it at station 1", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const L = tyingLength_mm(hook, size);
    expect(g.kind).toBe("hook");
    expect(g.crossSection).toBe("round");
    expect(g.paths).toHaveLength(hook.points);
    expect(g.paths[0]!.parent).toBeNull();
    expect(g.paths[0]!.segments.map((segment) => segment.part).join(" ")).toMatch(/^(eye )+shank bend bend( point)+$/);
    for (const branch of g.paths.slice(1)) {
      expect(branch.parent).toEqual({ path: 0, s_mm: g.tyingZone.start_mm + L });
      expect(branch.segments.map((segment) => segment.part).join(" ")).toMatch(/^bend bend( point)+$/);
      // It starts on the first path, at the rear end of the tying zone, heading the way the shank does.
      const start = frameAt(branch, 0);
      expect(dist(start.position, frameAt(g.paths[0]!, branch.parent!.s_mm).position)).toBe(0);
      expect(dist(start.position, [L, 0, 0])).toBeLessThan(1e-12);
      expect(dist(start.tangent, [1, 0, 0])).toBeLessThan(1e-15);
    }
    for (const path of g.paths) {
      for (const segment of path.segments) {
        if (segment.kind === "arc") expect(dist(segment.axis, cross(segment.u, segment.v))).toBeLessThan(1e-12);
      }
    }
  });
});

describe("hook shape", () => {
  it("matches hand-computed numbers for the nymph hook", () => {
    // Eye: 30 degree fillet on 1.5 wire, 60 degree neck and 300 degree ring on (eyeOD - wire) / 2.
    // Size 14: 0.72 * pi/6 + 0.56 * pi/3 + 0.56 * 5pi/3.
    const g14 = buildArmature(nymph, "14");
    expect(g14.tyingZone.start_mm).toBeCloseTo(0.72 * (Math.PI / 6) + 0.56 * 2 * Math.PI, 9);
    // Round bend: half a circle of radius gap / 2. Spear: throat (1.0 * gap) minus that radius.
    expect(g14.paths[0]!.length_mm).toBeCloseTo(g14.tyingZone.start_mm + 11.5 + Math.PI * 2.3 + 2.3, 9);
    const tip14 = frameAt(g14.paths[0]!, Infinity).position;
    expect(dist(tip14, [11.5 + 2.3 - 4.6, -4.6, 0])).toBeLessThan(1e-12);

    const g16 = buildArmature(nymph, "16");
    const tip16 = frameAt(g16.paths[0]!, Infinity).position;
    expect(dist(tip16, [9.8 + 1.95 - 3.9, -3.9, 0])).toBeLessThan(1e-12);
  });

  it.each(cases)("$name: every bend closes the gap in its own plane, and its point honours the throat", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const { gap_mm, shankLength_mm } = hook.sizes[size]!;
    const angles = expectedBendAngles_deg(hook);
    g.paths.forEach((path, k) => {
      // Turned back by its own angle, each bend is a one-point hook's bend: straight below the shank.
      const tip = frameAt(path, path.length_mm);
      const position = turn(tip.position, -angles[k]!);
      expect(position[1]).toBeCloseTo(-gap_mm, 12);
      expect(position[2]).toBeCloseTo(0, 12);
      // Said without the angle: the point is one gap from the shank's axis.
      expect(Math.hypot(tip.position[1], tip.position[2])).toBeCloseTo(gap_mm, 12);
      // The point runs parallel to the shank, heading back toward the eye.
      expect(dist(tip.tangent, [-1, 0, 0])).toBeLessThan(1e-12);

      // Throat: from the rearmost point of the bend forward to the tip, found by scanning the curve.
      const throat = (hook.bend.throatDepthRatio ?? HOOK_SHAPE_PLACEHOLDERS.defaultThroatDepthRatio) * gap_mm;
      expect(scannedThroat(path)).toBeCloseTo(throat, 5);
      expect(tip.position[0] + scannedThroat(path)).toBeGreaterThan(shankLength_mm);

      // The whole bend lies in one plane through the shank's axis.
      const samples = samplePath(path);
      for (let i = 0; i < samples.count; i++) {
        const part = path.segments[samples.segments[i]!]!.part;
        if (part === "bend" || part === "point") expect(Math.abs(turn(vec(samples.positions, i), -angles[k]!)[2])).toBeLessThan(1e-12);
      }
    });
  });

  it.each(cases)("$name: every bend is the two arcs its type's placeholder asks for", ({ hook, size }) => {
    const angles = expectedBendAngles_deg(hook);
    buildArmature(hook, size).paths.forEach((path, k) => {
      const bend = path.segments.filter((segment) => segment.part === "bend");
      const [first, second] = bend;
      if (bend.length !== 2 || first?.kind !== "arc" || second?.kind !== "arc") throw new Error("the bend should be two arcs");
      const { firstArc_deg, radiusRatio } = HOOK_SHAPE_PLACEHOLDERS.bends[hook.bend.type];
      expect(first.sweep_rad).toBeCloseTo((firstArc_deg * Math.PI) / 180, 12);
      expect(second.sweep_rad).toBeCloseTo(((180 - firstArc_deg) * Math.PI) / 180, 12);
      expect(first.radius_mm / second.radius_mm).toBeCloseTo(radiusRatio, 12);
      // Both turn the same way, in the bend's own plane, away from the shank and round to the point.
      const axis = turn([0, 0, -1], angles[k]!);
      expect(dist(first.axis, axis)).toBeLessThan(1e-12);
      expect(dist(second.axis, axis)).toBeLessThan(1e-12);
    });
  });

  it("the three bend types are three different shapes", () => {
    const radii = (["round", "sproat", "limerick"] as const).map((type) => {
      const bend = buildArmature(nymphWith({ bend: { type } }), "14").paths[0]!.segments.filter((segment) => segment.part === "bend");
      return bend.map((segment) => (segment.kind === "arc" ? segment.radius_mm : Number.NaN));
    });
    expect(radii[0]![0]).toBeCloseTo(2.3, 12);
    expect(radii[0]![1]).toBeCloseTo(2.3, 12);
    expect(radii[1]![0]).toBeCloseTo(2.76, 12);
    expect(radii[1]![1]).toBeCloseTo(1.84, 12);
    // Limerick: r2 = gap / (3 * (1 - cos 75) + 1 + cos 75), r1 = 3 * r2.
    const c75 = Math.cos((75 * Math.PI) / 180);
    expect(radii[2]![1]).toBeCloseTo(4.6 / (3 * (1 - c75) + 1 + c75), 12);
    expect(radii[2]![0]).toBeCloseTo(3 * radii[2]![1]!, 12);
  });

  it("uses the shape it is given, and keeps the throat when the first arc passes the rearmost point", () => {
    for (const firstArc_deg of [75, 120, 150]) {
      const shape = { ...HOOK_SHAPE_PLACEHOLDERS, bends: { ...HOOK_SHAPE_PLACEHOLDERS.bends, round: { firstArc_deg, radiusRatio: 2 } } };
      const path = buildArmature(nymph, "14", shape).paths[0]!;
      const first = path.segments.find((segment) => segment.part === "bend");
      if (first?.kind !== "arc") throw new Error("the bend should start with an arc");
      expect(first.sweep_rad).toBeCloseTo((firstArc_deg * Math.PI) / 180, 12);
      const tip = frameAt(path, path.length_mm);
      expect(tip.position[1]).toBeCloseTo(-4.6, 12);
      expect(scannedThroat(path)).toBeCloseTo(4.6, 5);
    }
  });

  it("bend radii always close the gap, whatever the two shape numbers", () => {
    for (const first of [30, 60, 75, 90, 120]) {
      for (const ratio of [0.5, 1, 1.5, 3]) {
        const { r1_mm, r2_mm } = bendRadii(5, first, ratio);
        const c = Math.cos((first * Math.PI) / 180);
        expect(r1_mm * (1 - c) + r2_mm * (1 + c)).toBeCloseTo(5, 12);
        expect(r1_mm / r2_mm).toBeCloseTo(ratio, 12);
      }
    }
    expect(bendRadii(4.6, 90, 1)).toEqual({ r1_mm: 2.3, r2_mm: 2.3 });
    expect(() => bendRadii(5, 180, 1)).toThrow(/firstArc_deg/);
    expect(() => bendRadii(5, 90, 0)).toThrow(/radiusRatio/);
  });

  it.each(cases)("$name: every joint is continuous in position and direction", ({ hook, size }) => {
    for (const path of buildArmature(hook, size).paths) {
      for (let i = 1; i < path.segments.length; i++) {
        const s = path.starts_mm[i]!;
        const before = frameAt(path, s - 1e-9);
        const after = frameAt(path, s + 1e-9);
        expect(dist(before.position, after.position)).toBeLessThan(1e-8);
        expect(dot(before.tangent, after.tangent)).toBeGreaterThan(1 - 1e-12);
      }
    }
  });

  it.each(cases)("$name: the eye is a ring of the stated diameter, centred on the wire's line, at right angles to the hook's plane", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const { wire_mm, eyeOD_mm } = hook.sizes[size]!;
    const ring = path.segments[0]!;
    const neck = path.segments[1]!;
    expect(ring.kind).toBe("arc");
    expect(ring.part).toBe("eye");
    if (ring.kind !== "arc" || neck.kind !== "arc") throw new Error("the eye should start with two arcs");

    // Outside diameter, wire included.
    expect(2 * ring.radius_mm + wire_mm).toBeCloseTo(eyeOD_mm, 12);
    // The ring's plane holds Z, so it is square to the hook's plane (z = 0).
    expect(Math.abs(ring.axis[2])).toBeLessThan(1e-12);
    // The wire's line is the tangent where the neck meets the rest of the hook. The ring's centre lies on it.
    const joint = frameAt(path, path.starts_mm[2]!);
    const toCenter = sub(ring.center, joint.position);
    const along = dot(toCenter, joint.tangent);
    expect(norm(sub(toCenter, [joint.tangent[0] * along, joint.tangent[1] * along, joint.tangent[2] * along]))).toBeLessThan(1e-12);
    // The eye is in front of station 0 and never reaches into the tying zone.
    const samples = samplePath(path);
    for (let i = 0; i < samples.count; i++) {
      if (path.segments[samples.segments[i]!]!.part === "eye") expect(samples.positions[3 * i]!).toBeLessThanOrEqual(1e-12);
    }
    // Down eyes drop toward the point, up eyes rise, straight eyes stay level.
    const centreY = ring.center[1];
    if (hook.eye.type === "down") expect(centreY).toBeLessThan(-1e-3);
    if (hook.eye.type === "up") expect(centreY).toBeGreaterThan(1e-3);
    if (hook.eye.type === "straight") expect(Math.abs(centreY)).toBeLessThan(1e-12);
  });

  it("tilts the eye by its angle: toward the point for down, away for up, not at all for straight", () => {
    // The tilt is the direction of the wire where the neck ends, measured from the shank's axis in the hook's plane.
    const tilt_deg = (eye: Record<string, unknown>): number => {
      const path = buildArmature(nymphWith({ eye }), "14").paths[0]!;
      const { tangent } = frameAt(path, path.starts_mm[2]!);
      expect(Math.abs(tangent[2])).toBeLessThan(1e-12);
      return (Math.atan2(tangent[1], tangent[0]) * 180) / Math.PI;
    };
    expect(tilt_deg({ type: "down", angle_deg: 10 })).toBeCloseTo(10, 9);
    expect(tilt_deg({ type: "down", angle_deg: 45 })).toBeCloseTo(45, 9);
    expect(tilt_deg({ type: "up", angle_deg: 25 })).toBeCloseTo(-25, 9);
    expect(tilt_deg({ type: "down" })).toBeCloseTo(HOOK_SHAPE_PLACEHOLDERS.defaultEyeAngle_deg, 9);
    expect(tilt_deg({ type: "straight", angle_deg: 40 })).toBe(0);
    expect(tilt_deg({ type: "down", angle_deg: 0 })).toBe(0);
  });

  it.each(cases)("$name: a tilted eye turns on a fillet of 1.5 wire diameters", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
    const eye = path.segments.filter((segment) => segment.part === "eye");
    expect(eye).toHaveLength(hook.eye.type === "straight" ? 2 : 3);
    const fillet = eye[2];
    if (fillet) expect(fillet.kind === "arc" && fillet.radius_mm).toBeCloseTo(1.5 * hook.sizes[size]!.wire_mm, 12);
  });

  it.each(cases)("$name: off the shank the wire keeps its radius, and it tapers to nothing over each point", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const { wire_mm, gap_mm, shankDia_mm } = hook.sizes[size]!;
    const shankStart = g.tyingZone.start_mm;
    const shankEnd = shankStart + g.tyingZone.length_mm;
    g.paths.forEach((path, k) => {
      // The taper is ratio x gap, cut to the straight spear when the spear is shorter.
      const taper = Math.min((hook.pointLengthRatio ?? HOOK_SHAPE_PLACEHOLDERS.defaultPointLengthRatio) * gap_mm, spearOf(path));
      // Three knots, and four more on the first path when its shank has a thickness of its own.
      const hasSteps = k === 0 && (shankDia_mm ?? wire_mm) !== wire_mm;
      expect(path.radiusKnots).toHaveLength(hasSteps ? 7 : 3);
      const [taperStart, tip] = path.radiusKnots.slice(-2);
      expect(tip![0] - taperStart![0]).toBeCloseTo(taper, 12);
      expect(tip).toEqual([path.length_mm, 0]);
      expect(radiusAlongPath(path, 0)).toBe(wire_mm / 2);
      expect(radiusAlongPath(path, path.length_mm - taper - 1e-6)).toBe(wire_mm / 2);
      expect(radiusAlongPath(path, path.length_mm - taper / 2)).toBeCloseTo(wire_mm / 4, 9);
      expect(radiusAlongPath(path, path.length_mm)).toBe(0);
      let previous = Infinity;
      for (let i = 0; i <= 400; i++) {
        const s = (path.length_mm * i) / 400;
        if (k === 0 && s >= shankStart && s <= shankEnd) continue;
        const r = radiusAlongPath(path, s);
        expect(r).toBeLessThanOrEqual(previous);
        // In front of the shank and up to the taper it is the wire, exactly.
        if (s < path.length_mm - taper) expect(r).toBe(wire_mm / 2);
        previous = r;
      }
    });
  });

  it.each(cases)("$name: the shank is drawn at the schema's bare radius, from station 0 to station 1 and no further", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const { wire_mm } = hook.sizes[size]!;
    const bare = armatureRadius_mm(hook, size);
    const from = stationToArcLength(g.tyingZone, 0);
    const to = stationToArcLength(g.tyingZone, 1);
    for (let i = 1; i < 200; i++) expect(radiusAlongPath(path, from + ((to - from) * i) / 200)).toBe(bare);
    // On the two ends the shank is the side that faces into the zone.
    expect(radiusAlongPath(path, from)).toBe(bare);
    expect(radiusAlongPath(path, from, "after")).toBe(bare);
    expect(radiusAlongPath(path, to, "before")).toBe(bare);
    // And the wire is the other side, and everything just outside.
    expect(radiusAlongPath(path, from, "before")).toBe(wire_mm / 2);
    expect(radiusAlongPath(path, to)).toBe(wire_mm / 2);
    expect(radiusAlongPath(path, from - 1e-6)).toBe(wire_mm / 2);
    expect(radiusAlongPath(path, to + 1e-6)).toBe(wire_mm / 2);
    expect(stepsOf(path)).toEqual(bare === wire_mm / 2 ? [] : [from, to]);
    // Only the first path has a shank.
    for (const branch of g.paths.slice(1)) expect(stepsOf(branch)).toEqual([]);
  });

  it("keeps a short spear when the throat is shorter than the bend allows", () => {
    const shallow = { ...nymph, bend: { ...nymph.bend, throatDepthRatio: 0.1 } };
    const path = buildArmature(shallow, "14").paths[0]!;
    expect(spearOf(path)).toBeCloseTo(nymph.sizes["14"]!.wire_mm, 12);
    // The throat that was built is the bend's own depth plus that one wire diameter, not the 0.46 mm asked for.
    expect(scannedThroat(path)).toBeCloseTo(2.3 + 0.48, 5);
  });

  it("cuts the taper to the straight spear when pointLengthRatio asks for more", () => {
    // Round bend, default throat: the spear is 4.6 - 2.3 = 2.3 mm, and 0.8 x gap would be 3.68 mm.
    const path = buildArmature(nymphWith({ pointLengthRatio: 0.8 }), "14").paths[0]!;
    expect(path.segments.filter((segment) => segment.part === "point")).toHaveLength(1);
    expect(spearOf(path)).toBeCloseTo(2.3, 12);
    expect(radiusAlongPath(path, path.length_mm - 2.3)).toBe(0.24);
    expect(radiusAlongPath(path, path.length_mm - 1.15)).toBeCloseTo(0.12, 12);
    // Asking for still more changes nothing.
    expect(buildArmature(nymphWith({ pointLengthRatio: 1 }), "14")).toEqual(buildArmature(nymphWith({ pointLengthRatio: 0.8 }), "14"));
  });
});

describe("bare radius profile", () => {
  it.each(cases)("$name: 256 samples, all equal to the schema's bare radius", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const profile = bareRadiusProfile(g);
    expect(PROFILE_SAMPLES).toBe(256);
    expect(profile.radii_mm).toBeInstanceOf(Float64Array);
    expect(profile.radii_mm.length).toBe(256);
    const expected = armatureRadius_mm(hook, size);
    expect(g.bareRadius_mm).toBe(expected);
    for (const r of profile.radii_mm) expect(r).toBe(expected);
    // A hook is round, so its corners are rounded all the way: the corner radius is the radius.
    expect(profile.cornerRadii_mm).toBeInstanceOf(Float64Array);
    expect(profile.cornerRadii_mm).toEqual(profile.radii_mm);
    expect(profile.cornerRadii_mm.buffer).not.toBe(profile.radii_mm.buffer);
    // A flat profile reads back flat, exactly, between its samples as well as on them.
    for (let i = 0; i <= 1000; i++) expect(profileRadiusAt(profile, i / 1000)).toBe(expected);
    expect(bareRadiusProfile(g, 5).radii_mm).toEqual(Float64Array.from([expected, expected, expected, expected, expected]));
  });

  it.each(cases)("$name: the profile is the radius the tying zone is drawn with", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const { wire_mm, shankDia_mm } = hook.sizes[size]!;
    expect(g.bareRadius_mm).toBe((shankDia_mm ?? wire_mm) / 2);
    g.paths.forEach((path, k) => {
      // The samples the mesh is swept from carry the path's radius, not a copy that could drift.
      const samples = samplePath(path);
      let onShank = 0;
      for (let i = 0; i < samples.count; i++) {
        // Of the two samples at a step, the first is the side the path arrives on.
        const side = samples.s_mm[i + 1] === samples.s_mm[i] ? "before" : "after";
        expect(samples.radii_mm[i]).toBe(radiusAlongPath(path, samples.s_mm[i]!, side));
        // Every sample that belongs to the shank is drawn at the bare radius, its two ends included.
        if (path.segments[samples.segments[i]!]!.part !== "shank") continue;
        expect(samples.radii_mm[i]).toBe(g.bareRadius_mm);
        onShank++;
      }
      // The shank is one straight piece, sampled at its two ends. Its rear end belongs to the shank only
      // where the radius steps there: without a step that one sample is the first of the bend.
      expect(onShank).toBe(k > 0 ? 0 : stepsOf(path).length === 2 ? 2 : 1);
    });
  });

  it("interpolates between samples and rejects stations outside 0..1", () => {
    const profile = { radii_mm: Float64Array.from([1, 3, 2]) };
    expect(profileRadiusAt(profile, 0.25)).toBeCloseTo(2, 12);
    expect(profileRadiusAt(profile, 0.75)).toBeCloseTo(2.5, 12);
    expect(profileRadiusAt(profile, 1)).toBe(2);
    expect(() => profileRadiusAt(profile, 1.5)).toThrow(/station/);
    expect(() => bareRadiusProfile(buildArmature(nymph, "14"), 1)).toThrow(/at least 2/);
    // The plain blend a + (b - a) * 1 gives 0.9000000000000001 for this pair. Station 1 must give the sample itself.
    expect(profileRadiusAt({ radii_mm: Float64Array.from([0.3, 0.9]) }, 1)).toBe(0.9);
    expect(profileRadiusAt({ radii_mm: Float64Array.from([0.24, 2.4]) }, 1)).toBe(2.4);
    expect(() => profileRadiusAt({ radii_mm: Float64Array.from([1]) }, 0.5)).toThrow(/at least 2 samples, got 1/);
    expect(() => profileRadiusAt({ radii_mm: new Float64Array(0) }, 0)).toThrow(/at least 2 samples, got 0/);
    // Corner radii read the same way, from their own array.
    const corners = { radii_mm: Float64Array.from([9, 9, 9]), cornerRadii_mm: Float64Array.from([0, 2, 1]) };
    expect(cornerRadiusAt(corners, 0.25)).toBeCloseTo(1, 12);
    expect(cornerRadiusAt(corners, 0.75)).toBeCloseTo(1.5, 12);
    expect(cornerRadiusAt(corners, 1)).toBe(1);
    expect(profileRadiusAt(corners, 0.75)).toBe(9);
    expect(() => cornerRadiusAt(corners, -0.1)).toThrow(/station/);
    expect(() => cornerRadiusAt({ cornerRadii_mm: Float64Array.from([1]) }, 0.5)).toThrow(/at least 2 samples, got 1/);
  });
});

describe("doubles and trebles", () => {
  /** Unit direction from the shank's axis to a path's point, seen from the eye. */
  const pointDirection = (path: Parameters<typeof frameAt>[0]) => {
    const [, y, z] = frameAt(path, path.length_mm).position;
    return [0, y / Math.hypot(y, z), z / Math.hypot(y, z)] as const;
  };

  it("matches hand-computed numbers for the library's double and treble", () => {
    // Treble size 12: shank 8, gap 4.4, round bend, default throat. Every point is 8 + 2.2 - 4.4 behind station 0.
    const treble = buildArmature(library.treble_salmon!, "12");
    const h = 4.4 * Math.sin((120 * Math.PI) / 180);
    expect(dist(frameAt(treble.paths[0]!, Infinity).position, [5.8, -4.4, 0])).toBeLessThan(1e-12);
    expect(dist(frameAt(treble.paths[1]!, Infinity).position, [5.8, 2.2, -h])).toBeLessThan(1e-12);
    expect(dist(frameAt(treble.paths[2]!, Infinity).position, [5.8, 2.2, h])).toBeLessThan(1e-12);
    // Its shank is 1.3 thick on a 0.65 wire.
    expect(treble.bareRadius_mm).toBe(0.65);
    expect(radiusAlongPath(treble.paths[0]!, 0)).toBe(0.325);

    // Double size 8: shank 16, gap 6.5, limerick bend (75 degrees on 3 x r2, then 105 on r2), spread 60.
    const double = buildArmature(library.double_salmon!, "8");
    const c75 = Math.cos((75 * Math.PI) / 180);
    const r2 = 6.5 / (3 * (1 - c75) + 1 + c75);
    const x = 16 + 2 * r2 * Math.sin((75 * Math.PI) / 180) + r2 - 6.5;
    const down = 6.5 * Math.cos(Math.PI / 6);
    expect(dist(frameAt(double.paths[0]!, Infinity).position, [x, -down, -3.25])).toBeLessThan(1e-12);
    expect(dist(frameAt(double.paths[1]!, Infinity).position, [x, -down, 3.25])).toBeLessThan(1e-12);
    expect(double.bareRadius_mm).toBe(0.85);
    // The second bend is as long as the first path is behind the shank.
    expect(double.paths[1]!.length_mm).toBeCloseTo(double.paths[0]!.length_mm - double.paths[1]!.parent!.s_mm, 12);
  });

  it.each(branched.filter(({ hook }) => hook.points === 2))("$name: the two bends stand the spread apart, half to either side of straight down", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const spread_deg = hook.pointSpread_deg ?? HOOK_SHAPE_PLACEHOLDERS.defaultPointSpread_deg;
    const [near, far] = g.paths.map(pointDirection);
    expect((angle(near!, far!) * 180) / Math.PI).toBeCloseTo(spread_deg, 9);
    // Mirror images of each other in the plane a one-point hook lies in, the first on the tier's side.
    expect(near![1]).toBeCloseTo(far![1], 12);
    expect(near![2]).toBeCloseTo(-far![2], 12);
    expect(near![2]).toBeLessThan(0);
    expect(near![1]).toBeCloseTo(-Math.cos((spread_deg * Math.PI) / 360), 12);
    // The two points end clear of each other.
    const { gap_mm, wire_mm } = hook.sizes[size]!;
    const apart = dist(frameAt(g.paths[0]!, Infinity).position, frameAt(g.paths[1]!, Infinity).position);
    expect(apart).toBeCloseTo(2 * gap_mm * Math.sin((spread_deg * Math.PI) / 360), 12);
    expect(apart).toBeGreaterThan(wire_mm);
  });

  it.each(branched.filter(({ hook }) => hook.points === 3))("$name: the three bends stand 120 degrees apart, the first straight down", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const [down, near, far] = g.paths.map(pointDirection);
    expect(dist(down!, [0, -1, 0])).toBeLessThan(1e-12);
    for (const [a, b] of [[down!, near!], [near!, far!], [far!, down!]] as const) expect((angle(a, b) * 180) / Math.PI).toBeCloseTo(120, 9);
    // The second is on the tier's side, the third on the far side.
    expect(near![2]).toBeLessThan(0);
    expect(far![2]).toBeGreaterThan(0);
    // pointSpread_deg belongs to doubles. A treble that carries one is built as if it did not.
    expect(buildArmature(HookArmature.parse({ ...hook, pointSpread_deg: 77 }), size)).toEqual(g);
  });

  it.each(branched)("$name: every bend is the same bend, turned about the shank", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const angles = expectedBendAngles_deg(hook);
    const first = g.paths[0]!;
    const rear = stationToArcLength(g.tyingZone, 1);
    g.paths.slice(1).forEach((branch, i) => {
      expect(branch.length_mm).toBeCloseTo(first.length_mm - rear, 12);
      expect(branch.segments).toHaveLength(first.segments.filter((segment) => segment.part === "bend" || segment.part === "point").length);
      for (let j = 0; j <= 300; j++) {
        const t = (branch.length_mm * j) / 300;
        const here = frameAt(branch, t);
        const there = frameAt(first, rear + t);
        // Turn each back to straight below the shank: the two curves then coincide.
        expect(dist(turn(here.position, -angles[i + 1]!), turn(there.position, -angles[0]!))).toBeLessThan(1e-12);
        expect(dist(turn(here.tangent, -angles[i + 1]!), turn(there.tangent, -angles[0]!))).toBeLessThan(1e-12);
        expect(radiusAlongPath(branch, t)).toBeCloseTo(radiusAlongPath(first, rear + t), 12);
      }
    });
  });

  it("says where the bends go: one straight down, a double's either side of it, a treble's 120 degrees apart", () => {
    expect(bendAngles_deg(nymph)).toEqual([0]);
    expect(bendAngles_deg(library.double_salmon as Hook)).toEqual([30, -30]);
    expect(bendAngles_deg(library.treble_salmon as Hook)).toEqual([0, 120, -120]);
    for (const { hook } of cases) expect(bendAngles_deg(hook)).toEqual(expectedBendAngles_deg(hook));
    // A one-point hook ignores a spread too.
    expect(bendAngles_deg(nymphWith({ pointSpread_deg: 90 }))).toEqual([0]);
    expect(buildArmature(nymphWith({ pointSpread_deg: 90 }), "14")).toEqual(buildArmature(nymph, "14"));
  });

  it("gives a double without pointSpread_deg the placeholder's spread, and refuses a placeholder it cannot use", () => {
    const double = HookArmature.parse({ ...library.double_salmon, pointSpread_deg: undefined });
    expect(HOOK_SHAPE_PLACEHOLDERS.defaultPointSpread_deg).toBe(60);
    expect(bendAngles_deg(double)).toEqual([30, -30]);
    expect(buildArmature(double, "8")).toEqual(buildArmature(library.double_salmon!, "8"));
    const wide = { ...HOOK_SHAPE_PLACEHOLDERS, defaultPointSpread_deg: 100 };
    expect(bendAngles_deg(double, wide)).toEqual([50, -50]);
    expect(buildArmature(double, "8", wide)).toEqual(buildArmature(HookArmature.parse({ ...double, pointSpread_deg: 100 }), "8"));
    // A hook that states its spread never reads the placeholder.
    expect(bendAngles_deg(library.double_salmon as Hook, wide)).toEqual([30, -30]);
    for (const defaultPointSpread_deg of [0, -60, 181, Number.NaN]) {
      expect(() => buildArmature(double, "8", { ...HOOK_SHAPE_PLACEHOLDERS, defaultPointSpread_deg })).toThrow(
        `HookShape.defaultPointSpread_deg (${defaultPointSpread_deg}), used because pointSpread_deg is not given, must be more than 0 and at most 180 degrees`,
      );
    }
    expect(bendAngles_deg(double, { ...HOOK_SHAPE_PLACEHOLDERS, defaultPointSpread_deg: 180 })).toEqual([90, -90]);
  });

  it("changes nothing but the bends: the eye, the shank and the tying zone of a double are a one-point hook's", () => {
    const double = library.double_salmon as Hook;
    const single = HookArmature.parse({ ...double, points: 1, pointSpread_deg: undefined });
    for (const size of ["8", "10"]) {
      const two = buildArmature(double, size);
      const one = buildArmature(single, size);
      expect(two.tyingZone).toEqual(one.tyingZone);
      expect(two.bareRadius_mm).toBe(one.bareRadius_mm);
      expect(two.paths[0]!.starts_mm).toEqual(one.paths[0]!.starts_mm);
      expect(two.paths[0]!.radiusKnots).toEqual(one.paths[0]!.radiusKnots);
      const shank = one.paths[0]!.segments.findIndex((segment) => segment.part === "shank");
      expect(two.paths[0]!.segments.slice(0, shank + 1)).toEqual(one.paths[0]!.segments.slice(0, shank + 1));
      expect(two.paths[0]!.startNormals.slice(0, 3 * (shank + 1))).toEqual(one.paths[0]!.startNormals.slice(0, 3 * (shank + 1)));
    }
    // And a treble's first path is a one-point hook's whole path, bend included.
    const treble = library.treble_salmon as Hook;
    expect(buildArmature(treble, "12").paths[0]).toEqual(buildArmature(HookArmature.parse({ ...treble, points: 1 }), "12").paths[0]);
  });

  it("draws the shank at wire_mm when a double or treble gives no shankDia_mm", () => {
    for (const base of [library.double_salmon as Hook, library.treble_salmon as Hook]) {
      const size = Object.keys(base.sizes)[0]!;
      const { shankDia_mm: _dropped, ...dims } = base.sizes[size]!;
      const bare = HookArmature.parse({ ...base, sizes: { [size]: dims } });
      const g = buildArmature(bare, size);
      expect(g.bareRadius_mm).toBe(dims.wire_mm / 2);
      expect(g.bareRadius_mm).toBe(armatureRadius_mm(bare, size));
      expect(g.paths).toHaveLength(base.points);
      for (const path of g.paths) expect(stepsOf(path)).toEqual([]);
    }
  });
});

describe("what is refused", () => {
  it("refuses a number of points the schema does not allow, from content that was never parsed", () => {
    const treble = library.treble_salmon as Hook;
    // Objects JSON cannot write out, even ones without a prototype, still get a message, not an error of their own.
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    const bare: Record<string, unknown> = Object.create(null);
    bare.self = bare;
    const given: [unknown, string][] = [
      [0, "0"],
      [4, "4"],
      [2.5, "2.5"],
      [NaN, "NaN"],
      [Infinity, "Infinity"],
      ["2", '"2"'],
      [[2], "[2]"],
      [null, "null"],
      [undefined, "undefined"],
      [2n, "2n"],
      [[2n], "[object Array]"],
      [Symbol("two"), "Symbol(two)"],
      [loop, "[object Object]"],
      [bare, "[object Object]"],
      [{ toJSON: () => undefined }, "[object Object]"],
    ];
    for (const [points, shown] of given) {
      expect(() => buildArmature({ ...treble, points } as unknown as Hook, "12")).toThrow(`a hook has 1, 2 or 3 points, got ${shown}`);
    }
    expect(buildArmature({ ...treble, points: 3 }, "12").paths).toHaveLength(3);
  });

  it("refuses a double whose two points would run into each other", () => {
    // Double size 8: gap 6.5, wire 0.9. The points stand 2 x 6.5 x sin(spread / 2) apart, which passes 0.9 at about 7.94 degrees.
    const double = (pointSpread_deg: number) => HookArmature.parse({ ...library.double_salmon, pointSpread_deg });
    expect(buildArmature(double(8), "8").paths).toHaveLength(2);
    for (const spread of [7.9, 5, 0.5]) {
      expect(() => buildArmature(double(spread), "8")).toThrow(
        `pointSpread_deg (${spread}) is too small for gap_mm (6.5) and wire_mm (0.9): the two points of this double would run into each other`,
      );
    }
    // The placeholder spread is held to the same test.
    const unspread = HookArmature.parse({ ...library.double_salmon, pointSpread_deg: undefined });
    expect(() => buildArmature(unspread, "8", { ...HOOK_SHAPE_PLACEHOLDERS, defaultPointSpread_deg: 5 })).toThrow(
      "HookShape.defaultPointSpread_deg (5), used because pointSpread_deg is not given, is too small for gap_mm (6.5) and wire_mm (0.9)",
    );
    // Unparsed content may hold null where the field is left out. It is read as left out, and named so.
    const nulled = { ...library.double_salmon, pointSpread_deg: null } as unknown as Hook;
    expect(() => buildArmature(nulled, "8", { ...HOOK_SHAPE_PLACEHOLDERS, defaultPointSpread_deg: 5 })).toThrow(
      "HookShape.defaultPointSpread_deg (5), used because pointSpread_deg is not given, is too small",
    );
    expect(buildArmature(nulled, "8").paths).toHaveLength(2);
  });

  it("refuses a gap too small for the point to clear a thick shank", () => {
    // Size 14: wire 0.48. With a shank 4 mm thick the point, gap_mm from the axis, must clear 2 + 0.24.
    expect(buildArmature(nymph14With({ shankDia_mm: 4, gap_mm: 2.3 }), "14").bareRadius_mm).toBe(2);
    expect(() => buildArmature(nymph14With({ shankDia_mm: 4, gap_mm: 2.2 }), "14")).toThrow(/gap_mm \(2\.2\) is too small for shankDia_mm \(4\) and wire_mm \(0\.48\): the point would run into the shank/);
    // A thin shank asks nothing the bend does not already ask.
    expect(buildArmature(nymph14With({ shankDia_mm: 0.2, gap_mm: 0.5 }), "14").bareRadius_mm).toBe(0.1);
  });

  it("holds every point of a double or treble to the same rule", () => {
    // Double size 8: gap 6.5, wire 0.9, so the shank's radius must stay under 6.5 - 0.45 = 6.05.
    const double = (shankDia_mm: number) => HookArmature.parse({ ...library.double_salmon, sizes: { "8": { ...library.double_salmon!.sizes["8"]!, shankDia_mm } } });
    expect(buildArmature(double(12), "8").paths).toHaveLength(2);
    // Its limerick bend ends well behind the shank, so a shorter throat would also do, and the message says so.
    expect(() => buildArmature(double(12.1), "8")).toThrow(
      `gap_mm (6.5) is too small for shankDia_mm (12.1) and wire_mm (0.9), and HookShape.defaultThroatDepthRatio (${HOOK_SHAPE_PLACEHOLDERS.defaultThroatDepthRatio}), used because bend.throatDepthRatio is not given, is too long to end the point behind the shank: the point would run into the shank`,
    );
    // Treble size 12: gap 4.4, wire 0.65, so the radius must stay under 4.4 - 0.325 = 4.075.
    const treble = (shankDia_mm: number) => HookArmature.parse({ ...library.treble_salmon, sizes: { "12": { ...library.treble_salmon!.sizes["12"]!, shankDia_mm } } });
    expect(buildArmature(treble(8), "12").paths).toHaveLength(3);
    // Its round bend ends where the shank ends, so no throat could help, and the message leaves the throat out.
    expect(() => buildArmature(treble(8.3), "12")).toThrow(/^gap_mm \(4\.4\) is too small for shankDia_mm \(8\.3\) and wire_mm \(0\.65\): the point would run into the shank$/);
  });

  it("lets a point that stops behind a thick shank pass, however near its rear end, and names the throat when a shorter one would pass", () => {
    const shortThroat = (type: "sproat" | "limerick", throatDepthRatio: number | undefined, size: Record<string, number>, extra: object = {}) =>
      HookArmature.parse({ kind: "hook", label: { en: "t" }, points: 1, eye: { type: "straight" }, barb: false, bend: { type, throatDepthRatio }, sizes: { "1": { shankLength_mm: 10, ...size } }, ...extra });
    const tipOf = (g: ReturnType<typeof buildArmature>) => {
      const last = g.paths[0]!.segments.at(-1)!;
      if (last.kind !== "line") throw new Error("a point ends in a line");
      return last.start[0] + last.dir[0] * last.length_mm;
    };

    // Sproat, gap 3, on a shank whose radius equals the gap, so the point's line runs along the shank's surface.
    // The bend turns on r1 = 1.8 and r2 = 1.2 and so ends r1 - r2 = 0.6 behind the shank. The throat is ratio x 3 mm,
    // the spear 3 x ratio - r2, and the tip stands 0.6 - (3 x ratio - 1.2) = 1.8 - 3 x ratio behind the shank.
    const sproat = { gap_mm: 3, wire_mm: 0.2, eyeOD_mm: 1, shankDia_mm: 6 };
    for (const ratio of [0.5, 0.56, 0.59]) {
      const g = buildArmature(shortThroat("sproat", ratio, sproat), "1");
      expect(tipOf(g) - 10).toBeCloseTo(1.8 - 3 * ratio, 12);
      expect(g.bareRadius_mm).toBe(3);
    }
    // A shank thicker still puts the point's line inside the shank's radius. Behind the shank, that changes nothing.
    expect(buildArmature(shortThroat("sproat", 0.59, { ...sproat, shankDia_mm: 6.4 }), "1").bareRadius_mm).toBe(3.2);
    // A throat that takes the point beside the shank is refused, and a shorter one would pass, so the error names it.
    expect(() => buildArmature(shortThroat("sproat", 0.7, sproat), "1")).toThrow(
      "gap_mm (3) is too small for shankDia_mm (6) and wire_mm (0.2), and bend.throatDepthRatio (0.7) is too long to end the point behind the shank: the point would run into the shank",
    );
    expect(() => buildArmature(shortThroat("sproat", undefined, sproat), "1")).toThrow(
      `and HookShape.defaultThroatDepthRatio (${HOOK_SHAPE_PLACEHOLDERS.defaultThroatDepthRatio}), used because bend.throatDepthRatio is not given, is too long to end the point behind the shank`,
    );
    // On a gap of 0.8 the sproat bend ends only 0.2 x 0.8 = 0.16 behind the shank, less than the shortest spear, one
    // wire diameter. So every throat reaches beside the shank, none could help, and the error leaves the throat out.
    // The same holds with a taper of 0.1 x 0.8 = 0.08, which draws the shortest point in two pieces, a straight
    // 0.12 ending behind the shank and the taper reaching back beside it.
    const tight = { gap_mm: 0.8, wire_mm: 0.2, eyeOD_mm: 1, shankDia_mm: 1.6 };
    for (const ratio of [0.05, 1]) {
      for (const pointLengthRatio of [undefined, 0.1]) {
        const hook = HookArmature.parse({ ...shortThroat("sproat", ratio, tight), pointLengthRatio });
        expect(() => buildArmature(hook, "1")).toThrow(/^gap_mm \(0\.8\) is too small for shankDia_mm \(1\.6\) and wire_mm \(0\.2\): the point would run into the shank$/);
      }
    }
    // The error asks of the shortest throat's point as it would be drawn. Here the bend ends 0.2 x gap behind the
    // shank, a hair under one wire diameter, yet the shortest point is a hair shorter still, its straight part too
    // short to draw, so it would end behind the shank, and the error names the throat.
    const hair = { gap_mm: 0.999999999, wire_mm: 0.2, eyeOD_mm: 1, shankDia_mm: 1.999999998 };
    const withPoint = (ratio: number) => HookArmature.parse({ ...shortThroat("sproat", ratio, hair), pointLengthRatio: 0.1999999997 });
    expect(tipOf(buildArmature(withPoint(1e-6), "1"))).toBeGreaterThan(10);
    expect(() => buildArmature(withPoint(1), "1")).toThrow("and bend.throatDepthRatio (1) is too long to end the point behind the shank");

    // Limerick, gap 2, shank radius 1.9: the point runs 0.1 outside the shank's surface, closer than the wire's
    // radius, 0.2. Its bend ends about 1.11 behind the shank, and the tip stands about 1.684 - 2 x ratio behind it.
    // A double built the same way is held to the same.
    const limerick = { gap_mm: 2, wire_mm: 0.4, eyeOD_mm: 1.4, shankDia_mm: 3.8 };
    for (const extra of [{}, { points: 2, pointSpread_deg: 90 }]) {
      for (const ratio of [0.6, 0.79, 0.84]) expect(tipOf(buildArmature(shortThroat("limerick", ratio, limerick, extra), "1"))).toBeGreaterThan(10);
      expect(() => buildArmature(shortThroat("limerick", 0.85, limerick, extra), "1")).toThrow(
        "gap_mm (2) is too small for shankDia_mm (3.8) and wire_mm (0.4), and bend.throatDepthRatio (0.85) is too long to end the point behind the shank: the point would run into the shank",
      );
    }
  });

  it("rejects a size the hook does not have, including names every object answers to", () => {
    expect(() => buildArmature(nymph, "99")).toThrow(/no size "99"/);
    for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(() => buildArmature(nymph, name)).toThrow(`hook has no size "${name}"`);
    }
  });

  it("accepts an eye just over two wire diameters and rejects one with no hole", () => {
    // Size 14 has wire 0.48, so the limit is an eye of 0.96.
    expect(buildArmature(nymph14With({ eyeOD_mm: 0.97 }), "14").paths[0]!.segments[0]).toMatchObject({ part: "eye", radius_mm: expect.closeTo(0.245, 12) });
    for (const eyeOD_mm of [0.4, 0.48, 0.72, 0.96]) {
      expect(() => buildArmature(nymph14With({ eyeOD_mm }), "14")).toThrow(/eyeOD_mm \([\d.]+\) must be more than twice wire_mm \(0\.48\)/);
    }
  });

  it("accepts a gap the bend can turn in and rejects one too small for the wire", () => {
    // A round bend turns on gap / 2, which must exceed wire / 2 = 0.24.
    expect(buildArmature(nymph14With({ gap_mm: 0.5 }), "14").paths[0]!.length_mm).toBeGreaterThan(11.5);
    expect(() => buildArmature(nymph14With({ gap_mm: 0.48 }), "14")).toThrow(/gap_mm \(0\.48\) is too small for wire_mm \(0\.48\): the round bend/);
    // A limerick's second arc is tighter, gap / 3.48, so it needs a gap over 0.836 for the same wire.
    const limerick = (gap_mm: number) => nymphWith({ bend: { type: "limerick" }, sizes: { "14": { ...nymph.sizes["14"]!, gap_mm } } });
    expect(buildArmature(limerick(0.85), "14").paths).toHaveLength(1);
    expect(() => buildArmature(limerick(0.8), "14")).toThrow(/gap_mm \(0\.8\) is too small.*limerick bend/);
    // A custom shape may make the first arc the tight one, or the eye fillet too tight.
    const tightFirst = { ...HOOK_SHAPE_PLACEHOLDERS, bends: { ...HOOK_SHAPE_PLACEHOLDERS.bends, round: { firstArc_deg: 90, radiusRatio: 0.05 } } };
    expect(() => buildArmature(nymph, "14", tightFirst)).toThrow(/gap_mm/);
    expect(() => buildArmature(nymph, "14", { ...HOOK_SHAPE_PLACEHOLDERS, eyeFilletPerWire: 0.5 })).toThrow(/eyeFilletPerWire must be more than 0.5/);
  });

  it("draws shankDia_mm on a one-point hook too, thicker or thinner than the wire, and changes nothing else", () => {
    const plain = buildArmature(nymph, "14");
    const same = buildArmature(nymph14With({ shankDia_mm: 0.48 }), "14");
    expect(same).toEqual(plain);
    for (const shankDia_mm of [1.2, 0.3]) {
      const hook = nymph14With({ shankDia_mm });
      const g = buildArmature(hook, "14");
      expect(g.bareRadius_mm).toBe(shankDia_mm / 2);
      expect(g.bareRadius_mm).toBe(armatureRadius_mm(hook, "14"));
      const path = g.paths[0]!;
      // The centerline, the frames and the tying zone are the plain hook's. Only the radius differs.
      expect({ ...path, radiusKnots: null }).toEqual({ ...plain.paths[0]!, radiusKnots: null });
      expect(g.tyingZone).toEqual(plain.tyingZone);
      const from = g.tyingZone.start_mm;
      const to = from + 11.5;
      expect(path.radiusKnots).toEqual([[0, 0.24], [from, 0.24], [from, shankDia_mm / 2], [to, shankDia_mm / 2], [to, 0.24], plain.paths[0]!.radiusKnots[1], plain.paths[0]!.radiusKnots[2]]);
    }
  });

  it("refuses dimensions so small they would vanish into rounding, where it used to return NaN normals", () => {
    expect(() => buildArmature(nymphWith({ eye: { type: "down", angle_deg: 1e-14 } }), "14")).toThrow(/too short to register/);
    expect(() => buildArmature(nymphWith({ pointLengthRatio: 1e-16 }), "14")).toThrow(/too short to register/);
    // The smallest values that do register still build cleanly.
    expect(buildArmature(nymphWith({ eye: { type: "down", angle_deg: 1e-12 } }), "14").paths[0]!.segments).toHaveLength(8);
    // With a thick shank too: the step at station 0 stays on the shank's own joint, not on the one a hair in front of it.
    const thick = HookArmature.parse({ ...nymph14With({ shankDia_mm: 1.2 }), eye: { type: "down", angle_deg: 1e-12 } });
    const g = buildArmature(thick, "14");
    const fillet = g.paths[0]!.starts_mm[2]!;
    expect(g.tyingZone.start_mm).toBeGreaterThan(fillet);
    expect(g.tyingZone.start_mm - fillet).toBeLessThan(1e-12);
    expect(stepsOf(g.paths[0]!)).toEqual([g.tyingZone.start_mm, g.tyingZone.start_mm + 11.5]);
    expect(radiusAlongPath(g.paths[0]!, fillet)).toBe(0.24);
  });

  it("the shared placeholder shape cannot be edited by a caller", () => {
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS)).toBe(true);
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS.bends)).toBe(true);
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS.bends.round)).toBe(true);
  });
});
