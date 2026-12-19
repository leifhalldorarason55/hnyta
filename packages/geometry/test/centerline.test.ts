import { armatureRadius_mm, tyingLength_mm } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  arcLengthToStation,
  bareRadiusProfile,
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
import { cases, cross, dist, dot, library, norm, nymph, nymph14With, nymphWith, sub, vec } from "./fixtures";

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

  it.each(cases)("$name: the whole path moves at unit speed, so its parameter is arc length", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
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
  });

  it.each(cases)("$name: sampled chords add up to the analytic length within 1 percent of the tying length", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
    const samples = samplePath(path);
    const L = tyingLength_mm(hook, size);
    let chords = 0;
    let worst = 0;
    for (let i = 1; i < samples.count; i++) {
      chords += dist(vec(samples.positions, i - 1), vec(samples.positions, i));
      expect(samples.s_mm[i]!).toBeGreaterThan(samples.s_mm[i - 1]!);
      worst = Math.max(worst, Math.abs(chords - samples.s_mm[i]!));
    }
    expect(worst).toBeLessThan(0.01 * L);
    expect(samples.s_mm[0]).toBe(0);
    expect(samples.s_mm[samples.count - 1]).toBe(path.length_mm);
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

  it.each(cases)("$name: a single hook is one path that stands alone, and every arc's axis is u x v", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    expect(g.kind).toBe("hook");
    expect(g.crossSection).toBe("round");
    expect(g.paths).toHaveLength(1);
    expect(g.paths[0]!.parent).toBeNull();
    for (const segment of g.paths[0]!.segments) {
      if (segment.kind === "arc") expect(dist(segment.axis, cross(segment.u, segment.v))).toBeLessThan(1e-12);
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

  it.each(cases)("$name: the bend closes the gap and the point honours the throat", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const { gap_mm, shankLength_mm } = hook.sizes[size]!;
    const tip = frameAt(path, path.length_mm);
    expect(tip.position[1]).toBeCloseTo(-gap_mm, 12);
    expect(tip.position[2]).toBeCloseTo(0, 12);
    // The point runs parallel to the shank, heading back toward the eye.
    expect(dist(tip.tangent, [-1, 0, 0])).toBeLessThan(1e-12);

    // Throat: from the rearmost point of the bend forward to the tip, found by scanning the curve.
    const throat = (hook.bend.throatDepthRatio ?? HOOK_SHAPE_PLACEHOLDERS.defaultThroatDepthRatio) * gap_mm;
    expect(scannedThroat(path)).toBeCloseTo(throat, 5);
    expect(tip.position[0] + scannedThroat(path)).toBeGreaterThan(shankLength_mm);
  });

  it.each(cases)("$name: the bend is the two arcs its type's placeholder asks for", ({ hook, size }) => {
    const bend = buildArmature(hook, size).paths[0]!.segments.filter((segment) => segment.part === "bend");
    const [first, second] = bend;
    if (bend.length !== 2 || first?.kind !== "arc" || second?.kind !== "arc") throw new Error("the bend should be two arcs");
    const { firstArc_deg, radiusRatio } = HOOK_SHAPE_PLACEHOLDERS.bends[hook.bend.type];
    expect(first.sweep_rad).toBeCloseTo((firstArc_deg * Math.PI) / 180, 12);
    expect(second.sweep_rad).toBeCloseTo(((180 - firstArc_deg) * Math.PI) / 180, 12);
    expect(first.radius_mm / second.radius_mm).toBeCloseTo(radiusRatio, 12);
    // Both turn the same way, in the hook's plane, down toward the point.
    expect(dist(first.axis, [0, 0, -1])).toBeLessThan(1e-12);
    expect(dist(second.axis, [0, 0, -1])).toBeLessThan(1e-12);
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
    const path = buildArmature(hook, size).paths[0]!;
    for (let i = 1; i < path.segments.length; i++) {
      const s = path.starts_mm[i]!;
      const before = frameAt(path, s - 1e-9);
      const after = frameAt(path, s + 1e-9);
      expect(dist(before.position, after.position)).toBeLessThan(1e-8);
      expect(dot(before.tangent, after.tangent)).toBeGreaterThan(1 - 1e-12);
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

  it.each(cases)("$name: the wire keeps its radius and tapers to nothing over the point", ({ hook, size }) => {
    const path = buildArmature(hook, size).paths[0]!;
    const { wire_mm, gap_mm } = hook.sizes[size]!;
    // The taper is ratio x gap, cut to the straight spear when the spear is shorter.
    const taper = Math.min((hook.pointLengthRatio ?? HOOK_SHAPE_PLACEHOLDERS.defaultPointLengthRatio) * gap_mm, spearOf(path));
    expect(path.radiusKnots).toHaveLength(3);
    expect(path.radiusKnots[2]![0] - path.radiusKnots[1]![0]).toBeCloseTo(taper, 12);
    expect(radiusAlongPath(path, 0)).toBe(wire_mm / 2);
    expect(radiusAlongPath(path, path.length_mm - taper - 1e-6)).toBe(wire_mm / 2);
    expect(radiusAlongPath(path, path.length_mm - taper / 2)).toBeCloseTo(wire_mm / 4, 9);
    expect(radiusAlongPath(path, path.length_mm)).toBe(0);
    let previous = Infinity;
    for (let i = 0; i <= 200; i++) {
      const r = radiusAlongPath(path, (path.length_mm * i) / 200);
      expect(r).toBeLessThanOrEqual(previous);
      previous = r;
    }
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
    // A flat profile reads back flat, exactly, between its samples as well as on them.
    for (let i = 0; i <= 1000; i++) expect(profileRadiusAt(profile, i / 1000)).toBe(expected);
    expect(bareRadiusProfile(g, 5).radii_mm).toEqual(Float64Array.from([expected, expected, expected, expected, expected]));
  });

  it.each(cases)("$name: the profile is the radius the tying zone is drawn with", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    expect(g.bareRadius_mm).toBe(hook.sizes[size]!.wire_mm / 2);
    for (const station of [0, 0.25, 0.5, 0.75, 1]) {
      expect(radiusAlongPath(path, stationToArcLength(g.tyingZone, station))).toBe(g.bareRadius_mm);
    }
    // And the samples the mesh is swept from carry the path's radius, not a copy that could drift.
    const samples = samplePath(path);
    for (let i = 0; i < samples.count; i++) expect(samples.radii_mm[i]).toBe(radiusAlongPath(path, samples.s_mm[i]!));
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
  });
});

describe("what stage 1 does not build yet", () => {
  it("names the stage that adds doubles, trebles and tubes", () => {
    expect(() => buildArmature(library.double_salmon!, "8")).toThrow(/2 points are not supported yet.*stage 2/);
    expect(() => buildArmature(library.treble_salmon!, "12")).toThrow(/3 points are not supported yet.*stage 2/);
    expect(() => buildArmature(library.tube_tungsten_hex!, "10mm")).toThrow(/tube armatures are not supported yet.*stage 3/);
    expect(() => buildArmature(library.tube_plastic_3mm!, "15mm")).toThrow(/tube armatures are not supported yet.*stage 3/);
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

  it("accepts shankDia_mm on a one-point hook only when it equals the wire", () => {
    const same = buildArmature(nymph14With({ shankDia_mm: 0.48 }), "14");
    expect(same.bareRadius_mm).toBe(0.24);
    expect(same.paths).toEqual(buildArmature(nymph, "14").paths);
    // The schema would call the bare radius 0.6 here, and this package cannot draw that shank yet.
    const thick = nymph14With({ shankDia_mm: 1.2 });
    expect(armatureRadius_mm(thick, "14")).toBe(0.6);
    expect(() => buildArmature(thick, "14")).toThrow(/shankDia_mm \(1\.2\) differs from wire_mm \(0\.48\).*not supported yet/);
  });

  it("refuses dimensions so small they would vanish into rounding, where it used to return NaN normals", () => {
    expect(() => buildArmature(nymphWith({ eye: { type: "down", angle_deg: 1e-14 } }), "14")).toThrow(/too short to register/);
    expect(() => buildArmature(nymphWith({ pointLengthRatio: 1e-16 }), "14")).toThrow(/too short to register/);
    // The smallest values that do register still build cleanly.
    expect(buildArmature(nymphWith({ eye: { type: "down", angle_deg: 1e-12 } }), "14").paths[0]!.segments).toHaveLength(8);
  });

  it("the shared placeholder shape cannot be edited by a caller", () => {
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS)).toBe(true);
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS.bends)).toBe(true);
    expect(Object.isFrozen(HOOK_SHAPE_PLACEHOLDERS.bends.round)).toBe(true);
  });
});
