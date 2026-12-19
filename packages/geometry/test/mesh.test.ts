import { describe, expect, it } from "vitest";
import { armatureMesh, buildArmature, samplePath, type ArmatureGeometry, type Mesh } from "../src/index";
import { line, makePath } from "../src/path";
import { cases, cross, dist, dot, norm, nymph, sub, vec } from "./fixtures";

/** Volume enclosed by a closed mesh. Positive only when its triangles are counter-clockwise from outside. */
function signedVolume(mesh: Mesh): number {
  let six = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    six += dot(vec(mesh.positions, mesh.indices[t]!), cross(vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)));
  }
  return six / 6;
}

/** Area of a regular polygon with `sides` corners on a circle of radius r. */
const polygonArea = (sides: number, r: number): number => (sides / 2) * r * r * Math.sin((2 * Math.PI) / sides);

describe("armature mesh", () => {
  it.each(cases)("$name: buffers have the promised types and sizes, and every value is finite", ({ hook, size }) => {
    const mesh = armatureMesh(buildArmature(hook, size));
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
    expect(mesh.groups).toEqual([{ path: 0, start: 0, count: mesh.indices.length }]);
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

  it.each(cases)("$name: the mesh is closed: after welding, every edge belongs to exactly two triangles", ({ hook, size }) => {
    const mesh = armatureMesh(buildArmature(hook, size));
    // Weld vertices that share a position (cap rims, the tip), then count how often each edge is used.
    const welded = new Map<string, number>();
    const id = (i: number): number => {
      const key = `${mesh.positions[3 * i]},${mesh.positions[3 * i + 1]},${mesh.positions[3 * i + 2]}`;
      if (!welded.has(key)) welded.set(key, welded.size);
      return welded.get(key)!;
    };
    const uses = new Map<string, number>();
    for (let t = 0; t < mesh.indices.length; t += 3) {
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
  });

  it.each(cases)("$name: vertices sit on the wire's surface around the centerline", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const sides = 8;
    const mesh = armatureMesh(g, { radialSegments: sides });
    const samples = samplePath(g.paths[0]!);
    // Layout: start cap (hub + rim), one ring per sample, no end cap because the point closes the tube.
    expect(mesh.vertexCount).toBe(1 + sides + samples.count * sides);
    const firstRing = 1 + sides;
    for (let i = 0; i < samples.count; i++) {
      for (let j = 0; j < sides; j++) {
        const vertex = vec(mesh.positions, firstRing + i * sides + j);
        expect(dist(vertex, vec(samples.positions, i))).toBeCloseTo(samples.radii_mm[i]!, 5);
      }
    }
    // The tip is a true point.
    expect(samples.radii_mm[samples.count - 1]).toBe(0);
    // Around each ring the vertices are evenly spaced, wrap included.
    for (let i = 0; i < samples.count; i++) {
      const side = 2 * samples.radii_mm[i]! * Math.sin(Math.PI / sides);
      for (let j = 0; j < sides; j++) {
        const a = vec(mesh.positions, firstRing + i * sides + j);
        const b = vec(mesh.positions, firstRing + i * sides + ((j + 1) % sides));
        expect(dist(a, b)).toBeCloseTo(side, 5);
      }
    }
  });

  it.each(cases)("$name: the wire is as thick as wire_mm says, and the mesh encloses the volume of that wire", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const sides = 12;
    const mesh = armatureMesh(g);
    const samples = samplePath(path);
    const { wire_mm } = hook.sizes[size]!;
    const firstRing = 1 + sides;
    for (let i = 0; i < samples.count; i++) {
      if (path.segments[samples.segments[i]!]!.part !== "shank") continue;
      for (let j = 0; j < sides; j++) expect(dist(vec(mesh.positions, firstRing + i * sides + j), vec(samples.positions, i))).toBeCloseTo(wire_mm / 2, 5);
    }
    // A 12-sided wire of that radius along the whole path, with a cone over the taper.
    const taper = path.radiusKnots[2]![0] - path.radiusKnots[1]![0];
    const expected = polygonArea(sides, wire_mm / 2) * (path.length_mm - taper + taper / 3);
    const volume = signedVolume(mesh);
    // Positive: the triangles face outward. Within 1 percent: straight chords cut a little off every arc.
    expect(volume).toBeGreaterThan(0.99 * expected);
    expect(volume).toBeLessThan(1.0001 * expected);
  });

  it.each(cases)("$name: normals point out of the surface, checked against the centerline and not against the triangles", ({ hook, size }) => {
    const g = buildArmature(hook, size);
    const path = g.paths[0]!;
    const sides = 12;
    const mesh = armatureMesh(g);
    const samples = samplePath(path);
    const last = samples.count - 1;
    const tangentAt = (i: number) => vec(samples.tangents, i);

    // Start cap: hub and rim face straight back along the wire, and so do the cap's triangles.
    for (let v = 0; v <= sides; v++) expect(dot(vec(mesh.normals, v), tangentAt(0))).toBeCloseTo(-1, 6);
    for (let t = 0; t < 3 * sides; t += 3) {
      const [a, b, c] = [vec(mesh.positions, mesh.indices[t]!), vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)];
      expect(dot(cross(sub(b, a), sub(c, a)), tangentAt(0))).toBeLessThan(0);
    }

    // Side rings. The wire has a constant radius up to the ring where the taper starts, so its normals are
    // purely radial there. The last two rings lie on the taper's cone and lean toward the tip by its slope.
    const radius = hook.sizes[size]!.wire_mm / 2;
    const taper = path.radiusKnots[2]![0] - path.radiusKnots[1]![0];
    const lean = radius / Math.hypot(radius, taper);
    const firstRing = 1 + sides;
    for (let i = 0; i <= last; i++) {
      const onTaper = i >= last - 1;
      for (let j = 0; j < sides; j++) {
        const v = firstRing + i * sides + j;
        const normal = vec(mesh.normals, v);
        expect(dot(normal, tangentAt(i))).toBeCloseTo(onTaper ? lean : 0, 6);
        if (i < last) {
          const outward = sub(vec(mesh.positions, v), vec(samples.positions, i));
          expect(dot(normal, outward) / norm(outward)).toBeCloseTo(onTaper ? Math.sqrt(1 - lean * lean) : 1, 5);
        }
      }
    }
  });

  it("closes a path that does not taper with a cap facing forward along it", () => {
    // No single hook ends blunt, so this path is made by hand: 11.5 mm straight, radius 1.5 throughout.
    const { segment } = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "tube", 11.5);
    const path = makePath([segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1.5]]);
    const blunt: ArmatureGeometry = { kind: "tube", crossSection: "round", paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: 11.5 }, bareRadius_mm: 1.5 };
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
