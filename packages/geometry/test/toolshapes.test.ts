/**
 * The shapes of the tools: closed, lit from outside, no larger than they are
 * said to be, with their working ends where they are put in place by, the
 * blades within what the cuts are made clear of, and the bobbin's tube within what
 * is kept out of a hook's way.
 */
import { describe, expect, it } from "vitest";
import { BLADE, BLADE_CORNERS, bobbinShape, needleShape, PIN_MM, scissorHalf, TOOL_PARTS, TOOL_SIZE, TUBE_LONG_MM, TUBE_RADIUS_MM, type ToolShape } from "../src/index";
import { cross, dot, length, sub, type Vec3 } from "../src/vec3";

/** The third is how thick each is where it begins: the point of a blade or a needle, and the round lip that the thread comes out through. */
const SHAPES = [["half a pair of scissors", scissorHalf(), 0.16], ["a needle", needleShape(), 0.16], ["a bobbin", bobbinShape(), 0.81]] as const;
const at = (values: Float32Array, v: number): Vec3 => [values[3 * v]!, values[3 * v + 1]!, values[3 * v + 2]!];
const trianglesOf = ({ indices }: ToolShape): readonly (readonly [number, number, number])[] => Array.from({ length: indices.length / 3 }, (_, t) => [indices[3 * t]!, indices[3 * t + 1]!, indices[3 * t + 2]!]);

describe.each(SHAPES)("%s", (_, shape, begins_mm) => {
  it("is plain data: a place, a normal of length 1 and a part for each vertex, and no triangle without a face", () => {
    const { vertexCount, positions, normals, parts, indices } = shape;
    expect([positions.length, normals.length, parts.length]).toEqual([3 * vertexCount, 3 * vertexCount, vertexCount]);
    expect(Math.max(...indices)).toBeLessThan(vertexCount);
    expect([...positions, ...normals].every(Number.isFinite)).toBe(true);
    for (let v = 0; v < vertexCount; v++) expect(length(at(normals, v))).toBeCloseTo(1, 5);
    for (const [a, b, c] of trianglesOf(shape)) expect(length(cross(sub(at(positions, b), at(positions, a)), sub(at(positions, c), at(positions, a))))).toBeGreaterThan(1e-6);
    expect(Math.max(...parts)).toBeLessThan(TOOL_PARTS.length);
  });

  it("is closed, and every face of it looks out, as its normals do", () => {
    const { positions, normals } = shape;
    // Each edge is gone along once each way. Vertices that lie at one place are one here.
    const name = (v: number): string => at(positions, v).map((value) => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join(" ");
    const edges = new Map<string, number>();
    for (const [a, b, c] of trianglesOf(shape)) {
      for (const [from, to] of [[a, b], [b, c], [c, a]] as const) {
        const key = `${name(from)}|${name(to)}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
      const facing = cross(sub(at(positions, b), at(positions, a)), sub(at(positions, c), at(positions, a)));
      for (const v of [a, b, c]) expect(dot(facing, at(normals, v))).toBeGreaterThan(0);
    }
    for (const [key, times] of edges) expect(edges.get(key.split("|").reverse().join("|")), key).toBe(times);
    // The faces round something solid come to its volume, and to less than nothing if they look in.
    expect(trianglesOf(shape).reduce((sum, [a, b, c]) => sum + dot(at(positions, a), cross(at(positions, b), at(positions, c))) / 6, 0)).toBeGreaterThan(100);
  });

  it("has its working end at the origin and lies along +X from there", () => {
    const { positions, vertexCount } = shape;
    const places = Array.from({ length: vertexCount }, (_each, v) => at(positions, v));
    expect(Math.min(...places.map(([x]) => x))).toBe(0);
    for (const [x, y, z] of places) if (x === 0) expect(Math.hypot(y, z)).toBeLessThan(begins_mm);
  });
});

describe("the size of them", () => {
  it("is a few hundred triangles each, so that all of them together are little beside a fly", () => {
    expect(SHAPES.map(([, { indices }]) => indices.length / 3)).toEqual([578, 300, 848]);
  });

  it("is that of the real things, in millimetres", () => {
    const reach = ({ positions }: ToolShape, axis: number) => Array.from(positions).filter((_, i) => i % 3 === axis).reduce(([least, most], value) => [Math.min(least!, value), Math.max(most!, value)], [Infinity, -Infinity]);
    const [half, needle, bobbin] = SHAPES.map(([, shape]) => shape) as [ToolShape, ToolShape, ToolShape];
    expect(reach(half, 0)).toEqual([0, expect.closeTo(88.4, 1)]);
    expect(reach(needle, 0)).toEqual([0, 135]);
    expect(reach(bobbin, 0)).toEqual([0, expect.closeTo(100.5, 1)]);
    expect(reach(bobbin, 1)).toEqual([expect.closeTo(-17.8, 1), expect.closeTo(17.8, 1)]);
    // The other half is this one turned half round, so the two lie face to face and nothing of one is in the other.
    expect(reach(half, 2)[0]).toBeCloseTo(-1, 1);
    const blade = Array.from({ length: half.vertexCount }, (_, v) => at(half.positions, v)).filter(([x]) => x <= PIN_MM);
    expect(Math.min(...blade.map(([, , z]) => z))).toBe(0);
  });
});

describe("the bobbin's tube", () => {
  it("is as thick and as long as what is kept clear of a hook, with a dark hole at its mouth that the thread comes out of", () => {
    const { positions, parts, vertexCount } = bobbinShape();
    const places = Array.from({ length: vertexCount }, (_, v) => at(positions, v));
    const long_mm = TUBE_LONG_MM / TOOL_SIZE;
    expect([TUBE_LONG_MM, TUBE_RADIUS_MM, TOOL_SIZE]).toEqual([14, 0.6, 0.5]);
    const outs = (from_mm: number, to_mm: number) => places.filter(([x]) => x >= from_mm && x <= to_mm).map(([, y, z]) => Math.hypot(y, z));
    expect(Math.max(...outs(0, long_mm - 0.01)) * TOOL_SIZE).toBeCloseTo(TUBE_RADIUS_MM, 6);
    // The block starts right after it, and then the legs.
    expect(Math.max(...outs(long_mm + 0.01, 35))).toBeCloseTo(5, 5);
    // The end of the hole is dark, and as far in as nothing lit reaches.
    const dark = places.filter((_, v) => TOOL_PARTS[parts[v]!] === "dark" && places[v]![0] < 1);
    expect(dark.length).toBeGreaterThan(20);
    for (const [x, y, z] of dark) expect([x, Math.hypot(y, z) <= 0.5 + 1e-6]).toEqual([expect.closeTo(0.36, 5), true]);
  });

  it("its spool is wound with thread, which is a part of its own and so can have the colour of the fly's", () => {
    const { positions, parts, vertexCount } = bobbinShape();
    const thread = Array.from({ length: vertexCount }, (_, v) => v).filter((v) => TOOL_PARTS[parts[v]!] === "thread").map((v) => at(positions, v));
    expect(thread.length).toBeGreaterThan(40);
    for (const [x, , z] of thread) expect(Math.hypot(x - 88, z)).toBeLessThan(10.5 + 1e-4);
    for (const [name, shape] of SHAPES) if (name !== "a bobbin") expect(Array.from(shape.parts).some((part) => TOOL_PARTS[part] === "thread" || TOOL_PARTS[part] === "dark")).toBe(false);
  });
});

describe("a blade", () => {
  it("has the outline that a cut is made clear of, up to its pin", () => {
    const { positions, vertexCount } = scissorHalf();
    const places = Array.from({ length: vertexCount }, (_, v) => at(positions, v));
    for (const [along, back, thick, edge] of BLADE.slice(0, -1)) {
      const section = places.filter(([x]) => Math.abs(x - along) < 1e-5);
      expect(Math.max(...section.map(([, y]) => y))).toBeCloseTo(back, 5);
      expect(Math.min(...section.map(([, y]) => y))).toBeCloseTo(edge, 5);
      expect(Math.max(...section.map(([, , z]) => z))).toBeCloseTo(thick, 5);
      for (const [out, up] of BLADE_CORNERS) expect(section.some(([, y, z]) => Math.hypot(y - out * back, z - up * thick) < 1e-5)).toBe(true);
    }
    expect(PIN_MM).toBe(27);
  });
});
