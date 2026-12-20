import { describe, expect, it } from "vitest";
import { armatureMesh, buildArmature, samplePath, stationToArcLength, type ArmatureGeometry, type Mesh, type Path, type PathSamples } from "../src/index";
import { line, makePath } from "../src/path";
import { cases, cross, dist, dot, norm, nymph, stepped, sub, vec } from "./fixtures";

type Group = Mesh["groups"][number];

/** Volume enclosed by the triangles of one group. Positive only when they are counter-clockwise from outside. */
function signedVolume(mesh: Mesh, group: Group = { path: 0, start: 0, count: mesh.indices.length }): number {
  let six = 0;
  for (let t = group.start; t < group.start + group.count; t += 3) {
    six += dot(vec(mesh.positions, mesh.indices[t]!), cross(vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)));
  }
  return six / 6;
}

/** Area of a regular polygon with `sides` corners on a circle of radius r. */
const polygonArea = (sides: number, r: number): number => (sides / 2) * r * r * Math.sin((2 * Math.PI) / sides);

interface Layout {
  readonly path: Path;
  readonly samples: PathSamples;
  /** First vertex of the path: the hub of its start cap. */
  readonly first: number;
  /** First vertex of each sample's ring. */
  readonly rings: readonly number[];
  /** The two rims of each shoulder, and the samples either side of it. */
  readonly shoulders: readonly { readonly near: number; readonly far: number; readonly before: number; readonly after: number }[];
  /** One past the path's last vertex. */
  readonly end: number;
}

/**
 * Where every vertex of a hook's mesh should be, worked out from the samples
 * alone: per path a start cap (hub and rim), a ring per sample, and two more
 * rings ahead of the second sample of each step. A hook's paths end in a
 * point, so there is no end cap.
 */
function layoutOf(g: ArmatureGeometry, sides: number): Layout[] {
  let vertex = 0;
  return g.paths.map((path) => {
    const samples = samplePath(path);
    const first = vertex;
    vertex += 1 + sides;
    const rings: number[] = [];
    const shoulders: Layout["shoulders"][number][] = [];
    for (let i = 0; i < samples.count; i++) {
      if (i > 0 && samples.s_mm[i] === samples.s_mm[i - 1]) {
        shoulders.push({ near: vertex, far: vertex + sides, before: i - 1, after: i });
        vertex += 2 * sides;
      }
      rings.push(vertex);
      vertex += sides;
    }
    return { path, samples, first, rings, shoulders, end: vertex };
  });
}

/** Length of the taper at the end of a path: the span between its last two radius knots. */
const taperOf = (path: Path): number => path.radiusKnots[path.radiusKnots.length - 1]![0] - path.radiusKnots[path.radiusKnots.length - 2]![0];

describe("armature mesh", () => {
  it.each(cases)("$name: buffers have the promised types and sizes, every value is finite, and each path is its own group", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const mesh = armatureMesh(g);
    expect(mesh.positions).toBeInstanceOf(Float32Array);
    expect(mesh.normals).toBeInstanceOf(Float32Array);
    expect(mesh.indices).toBeInstanceOf(Uint32Array);
    expect(mesh.vertexCount).toBeGreaterThan(0);
    expect(mesh.positions.length).toBe(3 * mesh.vertexCount);
    expect(mesh.normals.length).toBe(3 * mesh.vertexCount);
    expect(mesh.indices.length % 3).toBe(0);
    for (const index of mesh.indices) expect(index).toBeLessThan(mesh.vertexCount);
    for (const x of mesh.positions) expect(Number.isFinite(x)).toBe(true);
    for (let i = 0; i < mesh.vertexCount; i++) expect(Math.abs(norm(vec(mesh.normals, i)) - 1)).toBeLessThan(1e-5);

    // One group per path, in order, end to end, and each drawing only its own path's vertices.
    const layout = layoutOf(g, 12);
    expect(mesh.groups.map((group) => group.path)).toEqual(g.paths.map((_, k) => k));
    let next = 0;
    mesh.groups.forEach((group, k) => {
      expect(group.start).toBe(next);
      expect(group.count).toBeGreaterThan(0);
      expect(group.count % 3).toBe(0);
      next += group.count;
      for (let t = group.start; t < next; t++) {
        expect(mesh.indices[t]!).toBeGreaterThanOrEqual(layout[k]!.first);
        expect(mesh.indices[t]!).toBeLessThan(layout[k]!.end);
      }
    });
    expect(next).toBe(mesh.indices.length);
  });

  it.each(cases)("$name: every triangle has area and faces outward", ({ hook, size }) => {
    const mesh = armatureMesh(buildArmature(hook, size));
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t]!, mesh.indices[t + 1]!, mesh.indices[t + 2]!];
      const face = cross(sub(vec(mesh.positions, b), vec(mesh.positions, a)), sub(vec(mesh.positions, c), vec(mesh.positions, a)));
      expect(norm(face) / 2).toBeGreaterThan(1e-9);
      const na = vec(mesh.normals, a);
      const nb = vec(mesh.normals, b);
      const nc = vec(mesh.normals, c);
      // Counter-clockwise from outside: the face normal agrees with the vertex normals.
      expect(dot(face, [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]])).toBeGreaterThan(0);
    }
  });

  it.each(cases)("$name: each path's wire is closed: after welding, every edge belongs to exactly two triangles", ({ hook, size }) => {
    const mesh = armatureMesh(buildArmature(hook, size));
    for (const group of mesh.groups) {
      // Weld vertices that share a position (cap rims, shoulder rims, the tip), then count how often each edge is used.
      const welded = new Map<string, number>();
      const id = (i: number): number => {
        const key = `${mesh.positions[3 * i]},${mesh.positions[3 * i + 1]},${mesh.positions[3 * i + 2]}`;
        if (!welded.has(key)) welded.set(key, welded.size);
        return welded.get(key)!;
      };
      const uses = new Map<string, number>();
      for (let t = group.start; t < group.start + group.count; t += 3) {
        const corners = [id(mesh.indices[t]!), id(mesh.indices[t + 1]!), id(mesh.indices[t + 2]!)];
        for (let e = 0; e < 3; e++) {
          const a = corners[e]!;
          const b = corners[(e + 1) % 3]!;
          expect(a).not.toBe(b);
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          uses.set(key, (uses.get(key) ?? 0) + 1);
        }
      }
      for (const count of uses.values()) expect(count).toBe(2);
    }
  });

  it.each(cases)("$name: vertices sit on the wire's surface around each centerline", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const sides = 8;
    const mesh = armatureMesh(g, { radialSegments: sides });
    const layout = layoutOf(g, sides);
    // Layout per path: start cap (hub + rim), one ring per sample, two more per shoulder, and no end cap
    // because the point closes the wire.
    expect(mesh.vertexCount).toBe(layout[layout.length - 1]!.end);
    for (const { samples, rings, shoulders, first } of layout) {
      expect(dist(vec(mesh.positions, first), vec(samples.positions, 0))).toBeLessThan(1e-6);
      const ringsToCheck = [
        { vertex: first + 1, sample: 0, radius: samples.radii_mm[0]! },
        ...rings.map((vertex, i) => ({ vertex, sample: i, radius: samples.radii_mm[i]! })),
        // A shoulder's two rims lie in one plane, at the radius either side of the step.
        ...shoulders.flatMap(({ near, far, before, after }) => [
          { vertex: near, sample: before, radius: samples.radii_mm[before]! },
          { vertex: far, sample: after, radius: samples.radii_mm[after]! },
        ]),
      ];
      for (const { vertex, sample, radius } of ringsToCheck) {
        const centre = vec(samples.positions, sample);
        const side = 2 * radius * Math.sin(Math.PI / sides);
        for (let j = 0; j < sides; j++) {
          const here = vec(mesh.positions, vertex + j);
          expect(dist(here, centre)).toBeCloseTo(radius, 5);
          // Square to the centerline, and evenly spaced around it, wrap included.
          expect(Math.abs(dot(sub(here, centre), vec(samples.tangents, sample)))).toBeLessThan(1e-5);
          expect(dist(here, vec(mesh.positions, vertex + ((j + 1) % sides)))).toBeCloseTo(side, 5);
        }
      }
      // The tip is a true point.
      expect(samples.radii_mm[samples.count - 1]).toBe(0);
    }
  });

  it.each(cases)("$name: the wire and the shank are as thick as the hook says, and each path's mesh encloses the volume of its wire", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const sides = 12;
    const mesh = armatureMesh(g);
    const { wire_mm, shankDia_mm } = hook.sizes[size]!;
    const shank_mm = shankDia_mm ?? wire_mm;
    layoutOf(g, sides).forEach(({ path, samples, rings }, k) => {
      for (let i = 0; i < samples.count - 1; i++) {
        const part = path.segments[samples.segments[i]!]!.part;
        // The taper is the last straight piece. Everything before it is the wire, or the shank.
        if (i === samples.count - 2 && samples.radii_mm[i + 1] === 0 && part === "point") continue;
        // Each side of a step belongs to its own part, so every ring is checked, the ones at a step included.
        const expected = part === "shank" ? shank_mm / 2 : wire_mm / 2;
        expect(samples.radii_mm[i]).toBe(expected);
        for (let j = 0; j < sides; j++) expect(dist(vec(mesh.positions, rings[i]! + j), vec(samples.positions, i))).toBeCloseTo(expected, 5);
      }
      // A 12-sided wire along the whole path, the shank at its own thickness, and a cone over the taper.
      const taper = taperOf(path);
      const shankLength = k === 0 ? g.tyingZone.length_mm : 0;
      const expected = polygonArea(sides, wire_mm / 2) * (path.length_mm - shankLength - taper + taper / 3) + polygonArea(sides, shank_mm / 2) * shankLength;
      const volume = signedVolume(mesh, mesh.groups[k]!);
      // Positive: the triangles face outward. Within 1 percent: straight chords cut a little off every arc.
      expect(volume).toBeGreaterThan(0.99 * expected);
      expect(volume).toBeLessThan(1.0001 * expected);
    });
  });

  it.each(cases)("$name: normals point out of the surface, checked against the centerline and not against the triangles", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const sides = 12;
    const mesh = armatureMesh(g);
    layoutOf(g, sides).forEach(({ path, samples, first, rings, shoulders }, k) => {
      const last = samples.count - 1;
      const tangentAt = (i: number) => vec(samples.tangents, i);

      // Start cap: hub and rim face straight back along the wire, and so do the cap's triangles.
      for (let v = first; v <= first + sides; v++) expect(dot(vec(mesh.normals, v), tangentAt(0))).toBeCloseTo(-1, 6);
      const group = mesh.groups[k]!;
      for (let t = group.start; t < group.start + 3 * sides; t += 3) {
        const [a, b, c] = [vec(mesh.positions, mesh.indices[t]!), vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)];
        expect(dot(cross(sub(b, a), sub(c, a)), tangentAt(0))).toBeLessThan(0);
      }

      // Side rings. The radius is constant on either side of a step and up to the ring where the taper starts,
      // so the normals are purely radial there. The last two rings lie on the taper's cone and lean toward the
      // tip by its slope.
      const radius = hook.sizes[size]!.wire_mm / 2;
      const taper = taperOf(path);
      const lean = radius / Math.hypot(radius, taper);
      for (let i = 0; i <= last; i++) {
        const onTaper = i >= last - 1;
        for (let j = 0; j < sides; j++) {
          const v = rings[i]! + j;
          const normal = vec(mesh.normals, v);
          expect(dot(normal, tangentAt(i))).toBeCloseTo(onTaper ? lean : 0, 6);
          if (i < last) {
            const outward = sub(vec(mesh.positions, v), vec(samples.positions, i));
            expect(dot(normal, outward) / norm(outward)).toBeCloseTo(onTaper ? Math.sqrt(1 - lean * lean) : 1, 5);
          }
        }
      }

      // Shoulders: flat, facing along the wire toward whichever side is thinner.
      for (const { near, far, before, after } of shoulders) {
        const facing = samples.radii_mm[before]! > samples.radii_mm[after]! ? 1 : -1;
        for (let v = near; v < far + sides; v++) expect(dot(vec(mesh.normals, v), tangentAt(before))).toBeCloseTo(facing, 6);
      }
    });
  });

  it.each(cases)("$name: cut across, the mesh is as thick as the schema's bare radius all along the tying zone, and as the wire just behind it", ({ hook, size }) => {
    // Read from the triangles alone, with no samples and no vertex layout: a shank drawn as a cone, or a
    // shoulder with a chamfer, would pass every check that takes its expectations from the sampler.
    const g = buildArmature(hook, size);
    const mesh = armatureMesh(g);
    const { gap_mm, wire_mm } = hook.sizes[size]!;
    const L = g.tyingZone.length_mm;
    /** How far from the shank's axis the first path's surface reaches where it crosses the plane x = at, looking only near the axis. */
    const reach = (at: number): number => {
      let most = 0;
      const group = mesh.groups[0]!;
      for (let t = group.start; t < group.start + group.count; t += 3) {
        const corners = [0, 1, 2].map((e) => vec(mesh.positions, mesh.indices[t + e]!));
        for (let e = 0; e < 3; e++) {
          const a = corners[e]!;
          const b = corners[(e + 1) % 3]!;
          if ((a[0] - at) * (b[0] - at) >= 0) continue;
          const f = (at - a[0]) / (b[0] - a[0]);
          const d = Math.hypot(a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2]));
          if (d < gap_mm / 2) most = Math.max(most, d);
        }
      }
      return most;
    };
    for (const u of [0.001, 0.25, 0.5, 0.75, 0.999]) expect(reach(u * L)).toBeCloseTo(g.bareRadius_mm, 5);
    expect(reach(L + 0.001)).toBeCloseTo(wire_mm / 2, 3);
  });

  it.each(stepped)("$name: the shank ends in two flat shoulders, each the ring between the shank and the wire, facing the thinner side", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const sides = 12;
    const mesh = armatureMesh(g);
    const { wire_mm, shankDia_mm } = hook.sizes[size]!;
    const [{ shoulders, samples }] = layoutOf(g, sides) as [Layout, ...Layout[]];
    expect(shoulders).toHaveLength(2);
    expect(samples.s_mm[shoulders[0]!.before]).toBe(stationToArcLength(g.tyingZone, 0));
    expect(samples.s_mm[shoulders[1]!.before]).toBe(stationToArcLength(g.tyingZone, 1));
    // Only the first path has a shank, so only it has shoulders.
    for (const { shoulders: none } of layoutOf(g, sides).slice(1)) expect(none).toEqual([]);

    const ring = Math.abs(polygonArea(sides, shankDia_mm! / 2) - polygonArea(sides, wire_mm / 2));
    // A thick shank's shoulders face outward from it, frontward at station 0 and rearward at station 1.
    // A thin shank sits in a groove, and the shoulders face each other across it.
    const outward = shankDia_mm! > wire_mm ? 1 : -1;
    shoulders.forEach(({ near, far }, which) => {
      const x = which === 0 ? 0 : g.tyingZone.length_mm;
      let area = 0;
      let triangles = 0;
      for (let t = 0; t < mesh.groups[0]!.count; t += 3) {
        const corners = [mesh.indices[t]!, mesh.indices[t + 1]!, mesh.indices[t + 2]!];
        if (!corners.every((v) => v >= near && v < far + sides)) continue;
        const [a, b, c] = corners.map((v) => vec(mesh.positions, v)) as [ReturnType<typeof vec>, ReturnType<typeof vec>, ReturnType<typeof vec>];
        for (const corner of [a, b, c]) expect(corner[0]).toBeCloseTo(x, 5);
        const face = cross(sub(b, a), sub(c, a));
        // Flat across the shank's axis, and facing the way it should.
        expect(Math.hypot(face[1], face[2])).toBeLessThan(1e-6);
        expect(Math.sign(face[0])).toBe(which === 0 ? -outward : outward);
        area += norm(face) / 2;
        triangles++;
      }
      expect(triangles).toBe(2 * sides);
      expect(area).toBeCloseTo(ring, 5);
    });
  });

  it("leans each ring beside a step by the slope of its own side, never by the step", () => {
    // Straight along +X: a taper from radius 1 to 2 over 4 mm, a step down to 1, then a taper from 1 to 0.5 over 6 mm,
    // a step up to 1.5 and 5 mm straight. The lean on each side of a step comes from that side's taper.
    const a = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "shank", 4);
    const b = line(a.pen, "shank", 6);
    const c = line(b.pen, "shank", 5);
    const path = makePath([a.segment, b.segment, c.segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1], [4, 2], [4, 1], [10, 0.5], [10, 1.5], [15, 1.5]]);
    const g: ArmatureGeometry = { kind: "hook", crossSection: "round", paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: 15 }, bareRadius_mm: 1 };
    const sides = 12;
    const mesh = armatureMesh(g);
    const [{ samples, rings, shoulders }] = layoutOf(g, sides) as [Layout];
    // layoutOf assumes no end cap, which only moves vertices after the last ring.
    expect(Array.from(samples.radii_mm)).toEqual([1, 2, 1, 0.5, 1.5, 1.5]);
    expect(shoulders).toHaveLength(2);
    // Slope of the radius along +X on the band each ring belongs to: the taper in front of a step for its near
    // ring, the taper behind it for its far ring.
    const slopes = [0.25, 0.25, -1 / 12, -1 / 12, 0, 0];
    for (let i = 0; i < samples.count; i++) {
      const lean = -slopes[i]! / Math.sqrt(1 + slopes[i]! * slopes[i]!);
      for (let j = 0; j < sides; j++) {
        const v = rings[i]! + j;
        const normal = vec(mesh.normals, v);
        expect(normal[0]).toBeCloseTo(lean, 6);
        const radial = sub(vec(mesh.positions, v), vec(samples.positions, i));
        expect(dot(normal, radial) / norm(radial)).toBeCloseTo(Math.sqrt(1 - lean * lean), 5);
      }
    }
    expect(signedVolume(mesh)).toBeCloseTo(
      ((polygonArea(sides, 1) + polygonArea(sides, 2) + Math.sqrt(polygonArea(sides, 1) * polygonArea(sides, 2))) * 4) / 3 +
        ((polygonArea(sides, 1) + polygonArea(sides, 0.5) + Math.sqrt(polygonArea(sides, 1) * polygonArea(sides, 0.5))) * 6) / 3 +
        polygonArea(sides, 1.5) * 5,
      4,
    );
  });

  it("draws a step on a hand-made path as a flat shoulder, up or down, and keeps the wire closed", () => {
    // Straight along +X: 4 mm at radius 1, 6 mm at radius 2, 5 mm at radius 1.5. Blunt at both ends.
    const a = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "shank", 4);
    const b = line(a.pen, "shank", 6);
    const c = line(b.pen, "shank", 5);
    const path = makePath([a.segment, b.segment, c.segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1], [4, 1], [4, 2], [10, 2], [10, 1.5], [15, 1.5]]);
    const stepped: ArmatureGeometry = { kind: "hook", crossSection: "round", paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: 15 }, bareRadius_mm: 1 };
    const sides = 12;
    const mesh = armatureMesh(stepped);
    // Four joints and two of them doubled: six rings. Two shoulders of two rims each. Two caps.
    expect(samplePath(path).count).toBe(6);
    expect(mesh.vertexCount).toBe(6 * sides + 4 * sides + 2 * (1 + sides));
    // Three stretches of wire, two shoulders and two caps.
    expect(mesh.indices.length / 3).toBe(3 * 2 * sides + 2 * 2 * sides + 2 * sides);
    expect(signedVolume(mesh)).toBeCloseTo(polygonArea(sides, 1) * 4 + polygonArea(sides, 2) * 6 + polygonArea(sides, 1.5) * 5, 3);

    // Triangles standing at x = 4 and x = 10 are the shoulders. Each faces the thinner side.
    for (const [x, facing, inner] of [[4, -1, 1], [10, 1, 1.5]] as const) {
      let area = 0;
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const corners = [0, 1, 2].map((e) => vec(mesh.positions, mesh.indices[t + e]!));
        if (!corners.every((corner) => corner[0] === x)) continue;
        const face = cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!));
        expect(Math.sign(face[0])).toBe(facing);
        for (let e = 0; e < 3; e++) expect(dist(vec(mesh.normals, mesh.indices[t + e]!), [facing, 0, 0])).toBe(0);
        area += norm(face) / 2;
      }
      expect(area).toBeCloseTo(polygonArea(sides, 2) - polygonArea(sides, inner), 4);
    }
  });

  it("closes a path that does not taper with a cap facing forward along it", () => {
    // No hook ends blunt, so this path is made by hand and swept as a hook's wire is: 11.5 mm straight, radius 1.5
    // throughout. A tube is drawn hollow instead; see tube.test.ts.
    const { segment } = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "shank", 11.5);
    const path = makePath([segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1.5]]);
    const blunt: ArmatureGeometry = { kind: "hook", crossSection: "round", paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: 11.5 }, bareRadius_mm: 1.5 };
    const sides = 12;
    const mesh = armatureMesh(blunt);
    // Start cap, two rings, end cap.
    expect(mesh.vertexCount).toBe(2 * (1 + sides) + 2 * sides);
    expect(mesh.indices.length / 3).toBe(4 * sides);
    expect(signedVolume(mesh)).toBeCloseTo(polygonArea(sides, 1.5) * 11.5, 4);
    // The last hub and rim face +X, and the cap's triangles with them.
    for (let v = mesh.vertexCount - 1 - sides; v < mesh.vertexCount; v++) expect(vec(mesh.normals, v)).toEqual([1, 0, 0]);
    for (let t = mesh.indices.length - 3 * sides; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [vec(mesh.positions, mesh.indices[t]!), vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)];
      expect(cross(sub(b, a), sub(c, a))[0]).toBeGreaterThan(0);
    }
  });

  it("rejects options it cannot honour", () => {
    const g = buildArmature(nymph, "14");
    expect(() => armatureMesh(g, { radialSegments: 2 })).toThrow(/radialSegments/);
    expect(() => armatureMesh(g, { radialSegments: 6.5 })).toThrow(/radialSegments/);
    expect(() => armatureMesh(g, { maxTurn_rad: 0 })).toThrow(/maxTurn_rad/);
  });

  it("uses finer rings on arcs when asked", () => {
    const g = buildArmature(nymph, "14");
    const coarse = armatureMesh(g, { maxTurn_rad: Math.PI / 8 });
    const fine = armatureMesh(g, { maxTurn_rad: Math.PI / 48 });
    expect(fine.vertexCount).toBeGreaterThan(coarse.vertexCount);
  });
});
