/**
 * Tubes: the centerline, the stations and the hollow mesh, round and
 * hexagonal. The checks the hooks get in the other files, on the shape a tube
 * has instead.
 */
import { armatureRadius_mm, checkLibraries, tyingLength_mm } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  arcLengthToStation,
  armatureMesh,
  bareRadiusProfile,
  buildArmature,
  frameAt,
  frameAtStation,
  HEX_FLATS_PER_CORNERS,
  PROFILE_SAMPLES,
  profileRadiusAt,
  radiusAlongPath,
  samplePath,
  stationToArcLength,
  type Mesh,
  type TubeGeometry,
  type Vec3,
} from "../src/index";
import { arc, line, makePath } from "../src/path";
import { cross, dist, dot, hexTube, norm, plasticTube, sub, tubeCases, tubeWith, vec, type Tube } from "./fixtures";

const tubeOf = (tube: Tube, size: string): TubeGeometry => {
  const g = buildArmature(tube, size);
  if (g.kind !== "tube") throw new Error("a tube should build as a tube");
  return g;
};

/** Angles around the axis that a tube's rims use, in degrees from +Y toward +Z: the bore's, and a hex tube's corners. */
function anglesOf(sides: number, hex: boolean): number[] {
  const angles = new Set<number>();
  for (let j = 0; j < sides; j++) angles.add(Math.round(((360 * j) / sides) * 1e6) / 1e6);
  if (hex) for (let k = 0; k < 6; k++) angles.add(30 + 60 * k);
  return [...angles].sort((a, b) => a - b);
}

/** a * ka + b * kb. */
const combine = (a: Vec3, ka: number, b: Vec3, kb: number): Vec3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];

/** The unit vector at `deg` degrees around the axis, from +Y toward +Z. */
const around = (deg: number): Vec3 => [0, Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

/** Where each part of a tube's mesh starts, worked out from the header in mesh.ts. */
function layoutOf(g: TubeGeometry, sides: number) {
  const count = samplePath(g.paths[0]!).count;
  const around = anglesOf(sides, g.crossSection === "hex").length;
  const rim = g.crossSection === "hex" ? around + 6 : around;
  const bore = count * rim;
  const front = bore + count * around;
  const rear = front + 2 * around;
  return { count, around, rim, outside: 0, bore, front, rear, end: rear + 2 * around };
}

/** Volume enclosed by a mesh's triangles. Positive only when they are counter-clockwise from outside. */
function signedVolume(mesh: Mesh): number {
  let six = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    six += dot(vec(mesh.positions, mesh.indices[t]!), cross(vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)));
  }
  return six / 6;
}

/** Area of a polygon with a vertex at each of `angles` degrees on a circle of radius r. */
function polygonArea(angles: readonly number[], r: number): number {
  let area = 0;
  angles.forEach((a, i) => {
    const b = i + 1 < angles.length ? angles[i + 1]! : angles[0]! + 360;
    area += 0.5 * r * r * Math.sin(((b - a) * Math.PI) / 180);
  });
  return area;
}

/** How far a point lies from the axis, measured the way the tube's outside is: round, or to the farthest flat. */
const outsideDistance = (p: Vec3, hex: boolean): number =>
  hex ? Math.max(...[0, 60, 120, 180, 240, 300].map((deg) => dot([0, p[1], p[2]], around(deg)))) : Math.hypot(p[1], p[2]);

describe("tube centerline and stations", () => {
  it.each(tubeCases)("$name: one straight path along +X from the origin, and all of it is the tying zone", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const L = tyingLength_mm(tube, size);
    expect(L).toBe(tube.sizes[size]!.length_mm);
    expect(g.paths).toHaveLength(1);
    const path = g.paths[0]!;
    expect(path.parent).toBeNull();
    expect(path.segments).toEqual([{ kind: "line", part: "tube", start: [0, 0, 0], dir: [1, 0, 0], length_mm: L }]);
    expect(path.length_mm).toBe(L);
    expect(g.tyingZone).toEqual({ path: 0, start_mm: 0, length_mm: L });
    for (const u of [0, 0.1, 0.25, 0.5, 0.9, 1]) expect(frameAtStation(g, u).position).toEqual([u * L, 0, 0]);
    // The ends of the tube are the ends of the zone: nothing lies in front of station 0 or behind station 1.
    expect(frameAt(path, -1).position).toEqual([0, 0, 0]);
    expect(frameAt(path, L + 1).position).toEqual([L, 0, 0]);
  });

  it.each(tubeCases)("$name: arc-length mapping error is under 1 percent of the tying length", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const path = g.paths[0]!;
    const L = tyingLength_mm(tube, size);
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const to = stationToArcLength(g.tyingZone, t);
      let walked = 0;
      let previous = frameAt(path, 0).position;
      for (let i = 1; i <= 2000; i++) {
        const here = frameAt(path, (to * i) / 2000).position;
        walked += dist(previous, here);
        previous = here;
      }
      expect(Math.abs(walked - t * L)).toBeLessThan(0.01 * L);
      expect(Math.abs(walked - t * L)).toBeLessThan(1e-9 * L);
      expect(arcLengthToStation(g.tyingZone, to)).toBeCloseTo(t, 12);
    }
  });

  it.each(tubeCases)("$name: the frame is +X, +Y, +Z from end to end, so 'up' never turns and nothing jumps", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const path = g.paths[0]!;
    for (let i = 0; i <= 100; i++) {
      const frame = frameAt(path, (path.length_mm * i) / 100);
      expect([frame.tangent, frame.normal, frame.binormal]).toEqual([
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ]);
    }
    const samples = samplePath(path);
    expect(samples.count).toBe(2);
    expect(Array.from(samples.s_mm)).toEqual([0, path.length_mm]);
    expect(Array.from(samples.normals)).toEqual([0, 1, 0, 0, 1, 0]);
  });

  it.each(tubeCases)("$name: the bare radius is od_mm / 2 all along, the profile is 256 samples of it, and the bore is bore_mm / 2", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const dims = tube.sizes[size]!;
    expect(g.bareRadius_mm).toBe(dims.od_mm / 2);
    expect(g.bareRadius_mm).toBe(armatureRadius_mm(tube, size));
    expect(g.boreRadius_mm).toBe(dims.bore_mm / 2);
    expect(g.crossSection).toBe(tube.crossSection ?? "round");
    for (let i = 0; i <= 50; i++) expect(radiusAlongPath(g.paths[0]!, (g.paths[0]!.length_mm * i) / 50)).toBe(g.bareRadius_mm);
    const profile = bareRadiusProfile(g);
    expect(profile.radii_mm).toHaveLength(PROFILE_SAMPLES);
    expect(new Set(profile.radii_mm)).toEqual(new Set([g.bareRadius_mm]));
    for (const u of [0, 0.37, 1]) expect(profileRadiusAt(profile, u)).toBe(g.bareRadius_mm);
    // A round tube's section is a circle; a hex tube's corners are sharp, so thread laid on it follows its flats.
    expect(profile.cornerRadii_mm).toHaveLength(PROFILE_SAMPLES);
    expect(new Set(profile.cornerRadii_mm)).toEqual(new Set([g.crossSection === "hex" ? 0 : g.bareRadius_mm]));
  });

  it("does not change the shape for tubeMaterial: a tube of another material is drawn the same", () => {
    for (const tube of [hexTube, plasticTube]) {
      const size = Object.keys(tube.sizes)[0]!;
      const other = tubeWith(tube, { tubeMaterial: tube.tubeMaterial === "brass" ? "copper" : "brass" });
      expect(buildArmature(other, size)).toEqual(buildArmature(tube, size));
      expect(armatureMesh(buildArmature(other, size))).toEqual(armatureMesh(buildArmature(tube, size)));
    }
  });

  it("draws a tube that leaves out crossSection exactly as one that names round", () => {
    expect(plasticTube.crossSection).toBeUndefined();
    const named = tubeWith(plasticTube, { crossSection: "round" });
    expect(buildArmature(named, "15mm")).toEqual(buildArmature(plasticTube, "15mm"));
  });
});

describe("tube mesh", () => {
  it.each(tubeCases)("$name: buffers have the promised types and sizes, every value is finite, and the tube is one group", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    for (const sides of [3, 8, 12, 16]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      const layout = layoutOf(g, sides);
      expect(mesh.positions).toBeInstanceOf(Float32Array);
      expect(mesh.normals).toBeInstanceOf(Float32Array);
      expect(mesh.indices).toBeInstanceOf(Uint32Array);
      expect(mesh.vertexCount).toBe(layout.end);
      expect(mesh.positions).toHaveLength(3 * layout.end);
      expect(mesh.normals).toHaveLength(3 * layout.end);
      // Two triangles per angle on the outside, in the bore and on each end.
      expect(mesh.indices).toHaveLength(3 * 8 * layout.around);
      expect(mesh.groups).toEqual([{ path: 0, start: 0, count: mesh.indices.length }]);
      for (const value of [...mesh.positions, ...mesh.normals]) expect(Number.isFinite(value)).toBe(true);
      for (const index of mesh.indices) expect(index).toBeLessThan(mesh.vertexCount);
    }
  });

  it.each(tubeCases)("$name: every triangle has area and faces out of the wall, the way its vertices' normals do", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    for (const sides of [3, 5, 8, 12, 24]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((e) => vec(mesh.positions, mesh.indices[t + e]!)) as [Vec3, Vec3, Vec3];
        const face = cross(sub(b, a), sub(c, a));
        expect(norm(face)).toBeGreaterThan(1e-6);
        for (let e = 0; e < 3; e++) expect(dot(face, vec(mesh.normals, mesh.indices[t + e]!))).toBeGreaterThan(0);
      }
    }
  });

  it.each(tubeCases)("$name: the tube is closed: after welding, every edge belongs to exactly two triangles", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    for (const sides of [3, 8, 12, 16]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      const key = (v: number) => vec(mesh.positions, v).join(",");
      const edges = new Map<string, number>();
      for (let t = 0; t < mesh.indices.length; t += 3) {
        for (let e = 0; e < 3; e++) {
          const ends = [key(mesh.indices[t + e]!), key(mesh.indices[t + ((e + 1) % 3)]!)].sort();
          const edge = ends.join("|");
          expect(ends[0]).not.toBe(ends[1]);
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      expect(new Set(edges.values())).toEqual(new Set([2]));
    }
  });

  it.each(tubeCases)("$name: encloses the volume between its outside and its bore, and no more", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const hex = g.crossSection === "hex";
    const L = g.tyingZone.length_mm;
    for (const sides of [3, 8, 12, 16]) {
      const angles = anglesOf(sides, hex);
      const outside = hex ? ((3 * Math.sqrt(3)) / 2) * g.bareRadius_mm ** 2 : polygonArea(angles, g.bareRadius_mm);
      const expected = (outside - polygonArea(angles, g.boreRadius_mm)) * L;
      expect(signedVolume(armatureMesh(g, { radialSegments: sides })) / expected).toBeCloseTo(1, 5);
    }
  });

  it.each(tubeCases)("$name: every vertex lies on the outside, in the bore or on an end, and faces out of the wall there", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const hex = g.crossSection === "hex";
    const R = g.bareRadius_mm;
    const r = g.boreRadius_mm;
    const L = g.tyingZone.length_mm;
    const flats = R * HEX_FLATS_PER_CORNERS;
    for (const sides of [3, 8, 12]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      const layout = layoutOf(g, sides);
      const angles = anglesOf(sides, hex);
      for (let v = 0; v < mesh.vertexCount; v++) {
        const p = vec(mesh.positions, v);
        const n = vec(mesh.normals, v);
        const radial: Vec3 = [0, p[1], p[2]];
        const angle = (((Math.atan2(p[2], p[1]) * 180) / Math.PI + 360) % 360) % 360;
        expect(Math.abs(norm(n) - 1)).toBeLessThan(1e-6);
        // Every vertex stands at one of the rims' angles.
        expect(Math.min(...angles.map((a) => Math.abs(((angle - a + 540) % 360) - 180)))).toBeLessThan(1e-4);
        if (v < layout.bore) {
          // The outside, at one end of the tube or the other.
          expect([0, L]).toContain(p[0]);
          expect(outsideDistance(p, hex)).toBeCloseTo(hex ? flats : R, 5);
          expect(norm(radial)).toBeLessThanOrEqual(R + 1e-6);
          if (hex) {
            // The normal of the flat the vertex lies on.
            expect(dot(radial, n)).toBeCloseTo(flats, 5);
            expect(n[0] === 0).toBe(true);
          } else {
            expect(dist(n, [0, p[1] / R, p[2] / R])).toBeLessThan(1e-6);
          }
        } else if (v < layout.front) {
          // The bore, facing the axis.
          expect([0, L]).toContain(p[0]);
          expect(norm(radial)).toBeCloseTo(r, 6);
          expect(dist(n, [0, -p[1] / r, -p[2] / r])).toBeLessThan(1e-6);
        } else {
          // An end, facing away from the tube: its outer edge first, then its edge around the bore.
          const front = v < layout.rear;
          expect(p[0]).toBe(front ? 0 : L);
          expect(dist(n, [front ? -1 : 1, 0, 0])).toBe(0);
          const onBore = (v - layout.front) % (2 * layout.around) >= layout.around;
          if (onBore) expect(norm(radial)).toBeCloseTo(r, 6);
          else expect(outsideDistance(p, hex)).toBeCloseTo(hex ? flats : R, 5);
        }
      }
    }
  });

  it.each(tubeCases.filter(({ tube }) => tube.crossSection === "hex"))(
    "$name: the outside is six flat faces, one facing +Y, with corners od_mm / 2 and flats od_mm * sqrt(3) / 4 from the axis",
    ({ tube, size }) => {
      const g = tubeOf(tube, size);
      const od = tube.sizes[size]!.od_mm;
      for (const sides of [3, 8, 12, 16]) {
        const mesh = armatureMesh(g, { radialSegments: sides });
        const layout = layoutOf(g, sides);
        // Every vertex of the outside faces one of six directions 60 degrees apart, the first straight up, and all six are used.
        const faces = [0, 60, 120, 180, 240, 300].map(around);
        expect(faces[0]).toEqual([0, 1, 0]);
        const used = new Set<number>();
        let farthest = 0;
        for (let v = 0; v < layout.bore; v++) {
          const n = vec(mesh.normals, v);
          const face = faces.findIndex((f) => dist(f, n) < 1e-6);
          expect(face).toBeGreaterThanOrEqual(0);
          used.add(face);
          farthest = Math.max(farthest, Math.hypot(mesh.positions[3 * v + 1]!, mesh.positions[3 * v + 2]!));
        }
        expect(used.size).toBe(6);
        expect(farthest).toBeCloseTo(od / 2, 6);
        // Measured across the whole mesh: flat to flat straight up and down, corner to corner across +Z.
        const ys = [];
        const zs = [];
        for (let v = 0; v < mesh.vertexCount; v++) {
          ys.push(mesh.positions[3 * v + 1]!);
          zs.push(mesh.positions[3 * v + 2]!);
        }
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo((od * Math.sqrt(3)) / 2, 5);
        expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(od, 5);
      }
    },
  );

  it.each(tubeCases.filter(({ tube }) => tube.crossSection === "hex"))("$name: each flat is shaded flat, every corner included: a vertex's normal is that of the triangles it is drawn in", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    for (const sides of [3, 5, 8, 12, 16]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      const layout = layoutOf(g, sides);
      let outsideTriangles = 0;
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const corners = [0, 1, 2].map((e) => mesh.indices[t + e]!);
        if (!corners.every((v) => v < layout.bore)) continue;
        outsideTriangles += 1;
        const [a, b, c] = corners.map((v) => vec(mesh.positions, v)) as [Vec3, Vec3, Vec3];
        const face = cross(sub(b, a), sub(c, a));
        const unit: Vec3 = [face[0] / norm(face), face[1] / norm(face), face[2] / norm(face)];
        for (const v of corners) expect(dist(vec(mesh.normals, v), unit)).toBeLessThan(1e-6);
      }
      expect(outsideTriangles).toBe(2 * layout.around);
    }
  });

  it.each(tubeCases)("$name: each rim belongs to its own sample; the bore, the ends and a round outside start straight up and run toward +Z, and a hex outside runs face by face from the corner at -30 degrees", ({ tube, size }) => {
    const g = tubeOf(tube, size);
    const hex = g.crossSection === "hex";
    const samples = samplePath(g.paths[0]!);
    /** How far vertices first..first+count-1 of a mesh lie along the path from sample i, at most: 0 when they are its rim. */
    const offAlong = (mesh: Mesh, first: number, count: number, i: number): number => {
      const P = vec(samples.positions, i);
      const T = vec(samples.tangents, i);
      return Math.max(...Array.from({ length: count }, (_, k) => Math.abs(dot(sub(vec(mesh.positions, first + k), P), T))));
    };
    const angleOf = (p: Vec3): number => {
      const deg = (Math.atan2(p[2], p[1]) * 180) / Math.PI;
      return Math.round((deg < -1e-6 ? deg + 360 : Math.max(deg, 0)) * 1e4) / 1e4;
    };
    for (const sides of [3, 8, 12, 16]) {
      const mesh = armatureMesh(g, { radialSegments: sides });
      const layout = layoutOf(g, sides);
      const angles = anglesOf(sides, hex);
      const anglesFrom = (first: number, count: number) => Array.from({ length: count }, (_, k) => angleOf(vec(mesh.positions, first + k)));
      for (let i = 0; i < layout.count; i++) {
        // The outside's rim and the bore's ring for sample i, in that sample's place along the path.
        expect(offAlong(mesh, i * layout.rim, layout.rim, i)).toBeLessThan(1e-6);
        expect(offAlong(mesh, layout.bore + i * layout.around, layout.around, i)).toBeLessThan(1e-6);
        // The bore's ring at each sample, and on a round tube the outside's ring too.
        expect(anglesFrom(layout.bore + i * layout.around, layout.around)).toEqual(angles);
        if (!hex) expect(anglesFrom(i * layout.rim, layout.rim)).toEqual(angles);
      }
      // Each end, at the first sample and the last: its outer edge, then its edge around the bore, at the same angles in the same order.
      for (const [end, i] of [
        [layout.front, 0],
        [layout.rear, layout.count - 1],
      ] as const) {
        expect(offAlong(mesh, end, 2 * layout.around, i)).toBeLessThan(1e-6);
        expect(anglesFrom(end, layout.around)).toEqual(angles);
        expect(anglesFrom(end + layout.around, layout.around)).toEqual(angles);
        for (let k = 0; k < layout.around; k++) {
          const outer = vec(mesh.positions, end + k);
          const inner = vec(mesh.positions, end + layout.around + k);
          expect(Math.hypot(outer[1], outer[2])).toBeGreaterThan(Math.hypot(inner[1], inner[2]));
          expect(Math.hypot(inner[1], inner[2])).toBeCloseTo(g.boreRadius_mm, 6);
        }
      }
      if (!hex) continue;
      // A hex tube's outside: the top face from its corner at -30 degrees to its corner at +30, then the face at 60
      // degrees from 30 to 90, and so on around, each vertex with its own face's normal.
      for (let i = 0; i < layout.count; i++) {
        let v = i * layout.rim;
        for (let face = 0; face < 6; face++) {
          const onFace = angles.filter((a) => a >= 60 * face - 30 && a <= 60 * face + 30);
          if (face === 0) onFace.unshift(...angles.filter((a) => a >= 330).map((a) => a - 360));
          for (const expected of onFace) {
            const p = vec(mesh.positions, v);
            const got = angleOf(p) > 180 + 60 * face ? angleOf(p) - 360 : angleOf(p);
            expect(got).toBeCloseTo(expected, 3);
            expect(dist(vec(mesh.normals, v), around(60 * face))).toBeLessThan(1e-6);
            v += 1;
          }
        }
        expect(v).toBe((i + 1) * layout.rim);
      }
    }
  });

  it("draws a round tube's rings at the angles a hook's wire uses, starting straight up", () => {
    const g = tubeOf(plasticTube, "15mm");
    const mesh = armatureMesh(g);
    for (let j = 0; j < 12; j++) {
      expect(dist(vec(mesh.positions, j), [0, 1.5 * Math.cos((j * Math.PI) / 6), 1.5 * Math.sin((j * Math.PI) / 6)])).toBeLessThan(1e-6);
    }
  });

  it("gives a hex tube's bore a vertex at each corner's angle where radialSegments has none there", () => {
    const g = tubeOf(hexTube, "6mm");
    // 8 sides around the bore put vertices at 0, 45, 90 ... degrees. The corners at 30, 150, 210 and 330 are added.
    const mesh = armatureMesh(g, { radialSegments: 8 });
    const layout = layoutOf(g, 8);
    expect(layout.around).toBe(12);
    const boreAngles = [];
    for (let v = layout.bore; v < layout.bore + layout.around; v++) {
      boreAngles.push(Math.round((((Math.atan2(mesh.positions[3 * v + 2]!, mesh.positions[3 * v + 1]!) * 180) / Math.PI + 360) % 360) * 1000) / 1000 % 360);
    }
    expect(boreAngles).toEqual([0, 30, 45, 90, 135, 150, 180, 210, 225, 270, 315, 330]);
    // With 12 sides the corners are among the bore's own angles, and nothing is added.
    expect(layoutOf(g, 12).around).toBe(12);
    expect(armatureMesh(g).vertexCount).toBe(layoutOf(g, 12).end);
  });

  it("sweeps a hand-made tube along a bend too: closed, facing out, and each rim square to the path at its own sample, the outside and the bore at their own radii", () => {
    const straight = line({ position: [0, 0, 0], heading: [1, 0, 0] }, "tube", 5);
    const bend = arc(straight.pen, "tube", [0, 0, 1], 10, Math.PI / 3);
    const path = makePath([straight.segment, bend.segment], { segment: 0, normal: [0, 1, 0] }, [[0, 1.5]]);
    for (const crossSection of ["round", "hex"] as const) {
      const g: TubeGeometry = { kind: "tube", crossSection, paths: [path], tyingZone: { path: 0, start_mm: 0, length_mm: 5 }, bareRadius_mm: 1.5, boreRadius_mm: 0.6 };
      const mesh = armatureMesh(g);
      const edges = new Map<string, number>();
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((e) => vec(mesh.positions, mesh.indices[t + e]!)) as [Vec3, Vec3, Vec3];
        for (let e = 0; e < 3; e++) expect(dot(cross(sub(b, a), sub(c, a)), vec(mesh.normals, mesh.indices[t + e]!))).toBeGreaterThan(0);
        for (let e = 0; e < 3; e++) {
          const edge = [vec(mesh.positions, mesh.indices[t + e]!).join(","), vec(mesh.positions, mesh.indices[t + ((e + 1) % 3)]!).join(",")].sort().join("|");
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      expect(new Set(edges.values())).toEqual(new Set([2]));
      expect(signedVolume(mesh)).toBeGreaterThan(0);
      const samples = samplePath(path);
      const layout = layoutOf(g, 12);
      expect(samples.count).toBeGreaterThan(2);
      for (let i = 0; i < samples.count; i++) {
        const P = vec(samples.positions, i);
        const T = vec(samples.tangents, i);
        const N = vec(samples.normals, i);
        const B = vec(samples.binormals, i);
        for (let k = 0; k < layout.rim; k++) {
          const q = sub(vec(mesh.positions, i * layout.rim + k), P);
          expect(Math.abs(dot(q, T))).toBeLessThan(1e-5);
          // Measured in the sample's own frame: round at 1.5 mm, or a hex at 1.5 mm to its corners and its flats nearer.
          const out =
            crossSection === "round"
              ? norm(q)
              : Math.max(...[0, 60, 120, 180, 240, 300].map((deg) => dot(q, combine(N, Math.cos((deg * Math.PI) / 180), B, Math.sin((deg * Math.PI) / 180)))));
          expect(out).toBeCloseTo(crossSection === "round" ? 1.5 : 1.5 * HEX_FLATS_PER_CORNERS, 5);
        }
        for (let k = 0; k < layout.around; k++) {
          const q = sub(vec(mesh.positions, layout.bore + i * layout.around + k), P);
          expect(Math.abs(dot(q, T))).toBeLessThan(1e-5);
          expect(norm(q)).toBeCloseTo(0.6, 5);
        }
      }
    }
  });

  it("refuses a hand-made tube it cannot draw", () => {
    const g = tubeOf(hexTube, "6mm");
    const path = g.paths[0]!;
    expect(() => armatureMesh({ ...g, paths: [path, path] })).toThrow("a tube has one path, got 2");
    expect(() => armatureMesh({ ...g, paths: [] })).toThrow("a tube has one path, got 0");
    const tapered = makePath(path.segments, { segment: 0, normal: [0, 1, 0] }, [
      [0, 1.5],
      [6, 1.4],
    ]);
    expect(() => armatureMesh({ ...g, paths: [tapered] })).toThrow("a tube keeps one radius from end to end, but its path has 1.4 mm at 6 mm where bareRadius_mm is 1.5 mm");
    // The bore must lie inside the flats of a hex tube, but only inside the round of a round one.
    const flats = 1.5 * HEX_FLATS_PER_CORNERS;
    expect(() => armatureMesh({ ...g, boreRadius_mm: flats })).toThrow(`boreRadius_mm (${flats}) must be more than 0 and less than ${flats} mm, or the hex tube has no wall`);
    expect(armatureMesh({ ...g, crossSection: "round", boreRadius_mm: flats }).vertexCount).toBeGreaterThan(0);
    expect(() => armatureMesh({ ...g, crossSection: "round", boreRadius_mm: 1.5 })).toThrow("boreRadius_mm (1.5) must be more than 0 and less than 1.5 mm, or the round tube has no wall");
    expect(() => armatureMesh({ ...g, boreRadius_mm: 0 })).toThrow(/boreRadius_mm \(0\) must be more than 0/);
    expect(() => armatureMesh({ ...g, boreRadius_mm: Number.NaN })).toThrow(/boreRadius_mm \(NaN\) must be more than 0/);
  });

  it("checks its options on a tube as on a hook", () => {
    const g = tubeOf(plasticTube, "15mm");
    expect(() => armatureMesh(g, { radialSegments: 2 })).toThrow(/radialSegments/);
    expect(() => armatureMesh(g, { radialSegments: 6.5 })).toThrow(/radialSegments/);
    expect(() => armatureMesh(g, { maxTurn_rad: 0 })).toThrow(/maxTurn_rad/);
  });
});

describe("what tubes are refused", () => {
  const sized = (tube: Tube, dims: Record<string, unknown>): Tube => ({ ...tube, sizes: { "6mm": { length_mm: 6, od_mm: 3, bore_mm: 1.3, ...dims } } }) as Tube;

  it("builds a bore narrower than the tube, and refuses one as wide or wider, as the schema's own check does", () => {
    const wide = tubeWith(plasticTube, { sizes: { "15mm": { length_mm: 15, od_mm: 3, bore_mm: 2.99 } } });
    expect(tubeOf(wide, "15mm").boreRadius_mm).toBe(1.495);
    for (const bore of [3, 3.5]) {
      const tube = tubeWith(plasticTube, { sizes: { "15mm": { length_mm: 15, od_mm: 3, bore_mm: bore } } });
      expect(() => buildArmature(tube, "15mm")).toThrow(`bore_mm (${bore}) must be smaller than od_mm (3), or the tube has no wall`);
      expect(checkLibraries({ tube }, {}).map((issue) => issue.message)).toEqual(["bore_mm must be smaller than od_mm"]);
    }
  });

  it("refuses a hex tube's bore as wide as its flats or wider, though a round tube of that size has a wall", () => {
    const flats = 3 * HEX_FLATS_PER_CORNERS;
    expect(flats).toBeCloseTo(2.598, 3);
    const narrower = tubeWith(hexTube, { sizes: { "6mm": { length_mm: 6, od_mm: 3, bore_mm: 2.59 } } });
    expect(tubeOf(narrower, "6mm").boreRadius_mm).toBe(1.295);
    for (const bore of [flats, 2.6, 2.9]) {
      const hex = tubeWith(hexTube, { sizes: { "6mm": { length_mm: 6, od_mm: 3, bore_mm: bore } } });
      expect(() => buildArmature(hex, "6mm")).toThrow(
        `bore_mm (${bore}) must be smaller than the ${flats} mm across the flats of a hex tube with od_mm (3) across its corners, or the tube has no wall at its flats`,
      );
      // The schema does not know a hex tube's flats: it lets this tube through.
      expect(checkLibraries({ hex }, {})).toEqual([]);
      expect(tubeOf(tubeWith(hex, { crossSection: "round" }), "6mm").boreRadius_mm).toBe(bore / 2);
    }
  });

  it("refuses dimensions that are not positive numbers, from content that was never parsed", () => {
    for (const field of ["length_mm", "od_mm", "bore_mm"]) {
      for (const [value, as] of [
        [0, "0"],
        [-1, "-1"],
        [Number.NaN, "NaN"],
        [Number.POSITIVE_INFINITY, "Infinity"],
        ["6", '"6"'],
        [undefined, "undefined"],
      ] as const) {
        expect(() => buildArmature(sized(hexTube, { [field]: value }), "6mm")).toThrow(`${field} must be a positive number of millimetres, got ${as}`);
      }
    }
    // The smallest that pass build cleanly.
    expect(tubeOf(sized(hexTube, { length_mm: 1e-9, od_mm: 1e-9, bore_mm: 1e-10 }), "6mm").bareRadius_mm).toBe(5e-10);
  });

  it("refuses a cross-section the schema does not allow, from content that was never parsed", () => {
    for (const [value, as] of [
      ["square", '"square"'],
      ["Hex", '"Hex"'],
      [6, "6"],
    ] as const) {
      expect(() => buildArmature({ ...hexTube, crossSection: value } as unknown as Tube, "6mm")).toThrow(`a tube's crossSection is "round" or "hex", got ${as}`);
    }
    // A null is read as absent, as the hooks read their optional fields: a round tube.
    expect(tubeOf({ ...hexTube, crossSection: null } as unknown as Tube, "6mm").crossSection).toBe("round");
  });

  it("rejects a size the tube does not have, including names every object answers to", () => {
    expect(() => buildArmature(hexTube, "8mm")).toThrow('tube has no size "8mm"');
    for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(() => buildArmature(hexTube, name)).toThrow(`tube has no size "${name}"`);
    }
  });
});
