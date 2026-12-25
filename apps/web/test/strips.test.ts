import { buildArmature, stackSteps, type FiberBundle, type FiberSet } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import type { ColorRamp } from "../src/scene/look";
import { BARBULE_LIGHT, CORE_LIGHT, moveStrips, rampAt, solidAt, stripsOf, type Strips } from "../src/scene/strips";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const nymph = Pattern.parse(nymphJson);
const steps = stackSteps(nymph, buildArmature(armatures[nymph.armature.model]!, nymph.armature.size), materials).steps;
const [tail] = steps.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "tail" ? [outcome.tail.fibers] : []));
const [abdomen] = steps.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "shell" && outcome.shell.fibers ? [outcome.shell.fibers] : []));
const RAMP: ColorRamp = ["#3b2a1a", "#8a5a2b", "#c79a5b"];

/** A set of fibers with these points, and every other number in its simplest form unless it is given. */
function setOf(fibers: readonly (readonly (readonly [x: number, y: number, z: number])[])[], given: Partial<Record<"radii_mm" | "u" | "along" | "shade" | "depth", readonly number[]>> = {}): FiberSet {
  const points = fibers.flat();
  const starts = [0];
  for (const fiber of fibers) starts.push(starts.at(-1)! + fiber.length);
  const each = (name: keyof typeof given, value: number) => Float32Array.from(points, (_, p) => given[name]?.[p] ?? value);
  return {
    fiberCount: fibers.length,
    pointCount: points.length,
    starts: Uint32Array.from(starts),
    positions: Float32Array.from(points.flat()),
    radii_mm: each("radii_mm", 0.04),
    u: each("u", 0),
    along: each("along", 0),
    shade: each("shade", 0),
    depth: each("depth", 0),
  };
}
const NONE = setOf([]);

/** The vertices of every piece, in the order they are drawn: two at one point and two at the next. */
function piecesOf({ indices, pieceCount }: Strips): readonly (readonly [a: number, b: number, c: number, d: number])[] {
  return Array.from({ length: pieceCount }, (_, k) => {
    const [a, b, c, d, e, f] = indices.subarray(6 * k, 6 * k + 6) as unknown as [number, number, number, number, number, number];
    // Two triangles that share the edge from b to c.
    expect([d, f]).toEqual([b, c]);
    return [a, b, c, e] as const;
  });
}

describe("strips of fibers", () => {
  /** A barb of three points along x, and a barbule of two that stands on it. */
  const bundle: FiberBundle = {
    barbs: setOf([[[0, 0, 0], [1, 0, 0], [2, 1, 0]]], { radii_mm: [0.04, 0.03, 0.02], u: [0.1, 0.2, 0.3], shade: [0, 0.5, 1], depth: [0, 0.5, 1] }),
    barbules: setOf([[[1, 0, 0], [1, 0.3, 0]]], { radii_mm: [0.008, 0.004], u: [0.2, 0.2], shade: [0.25, 0.25] }),
  };
  const strips = stripsOf(bundle, RAMP);

  it("give a barb three vertices at a point and a barbule two, all of them on the middle line", () => {
    expect(strips.vertexCount).toBe(3 * 3 + 2 * 2);
    expect(strips.pieceCount).toBe(2 * 2 + 1);
    expect(Array.from(strips.positions)).toEqual([
      ...[0, 0, 0, 0, 0, 0, 0, 0, 0],
      ...[1, 0, 0, 1, 0, 0, 1, 0, 0],
      ...[2, 1, 0, 2, 1, 0, 2, 1, 0],
      ...[1, 0, 0, 1, 0, 0].map(Math.fround),
      ...[1, 0.3, 0, 1, 0.3, 0].map(Math.fround),
    ]);
  });

  it("say of each vertex how thick the fiber is there, which side it goes to, whether it is a barb, when it goes on, and which way the fiber goes", () => {
    const barb = [0.04, 0.03, 0.02].flatMap((r) => [-1, 0, 1].flatMap((side) => [r, side, 1]));
    const barbule = [0.008, 0.004].flatMap((r) => [-1, 1].flatMap((side) => [r, side, 0]));
    expect(Array.from(strips.asides)).toEqual([...barb, ...barbule].map(Math.fround));
    expect(Array.from(strips.u)).toEqual([0.1, 0.1, 0.1, 0.2, 0.2, 0.2, 0.3, 0.3, 0.3, 0.2, 0.2, 0.2, 0.2].map(Math.fround));
    const wayAt = (v: number) => Array.from(strips.ways.subarray(3 * v, 3 * v + 3));
    // At an end toward its neighbour, and between two points from the one before to the one after.
    expect(wayAt(0)).toEqual([1, 0, 0]);
    expect(wayAt(4)).toEqual([2 / Math.sqrt(5), 1 / Math.sqrt(5), 0].map(Math.fround));
    expect(wayAt(8)).toEqual([Math.SQRT1_2, Math.SQRT1_2, 0].map(Math.fround));
    expect(wayAt(9)).toEqual([0, 1, 0]);
  });

  it("are in the ramp's colours by shade, in linear light, darker the deeper they lie, and a barbule's darker than its barb's", () => {
    const colorAt = (v: number) => Array.from(strips.colors.subarray(3 * v, 3 * v + 3));
    const linear = (hex: string) => new Color(hex).toArray();
    const [dark, middle, light] = RAMP.map(linear) as [number[], number[], number[]];
    const closeTo = (values: readonly number[]) => values.map((value) => expect.closeTo(value, 6));
    // The first point is at the root's colour and on top. The next is half way and half as deep as can be, and the last at the core.
    expect([CORE_LIGHT, BARBULE_LIGHT]).toEqual([0.4, 0.55]);
    expect(colorAt(0)).toEqual(closeTo(dark));
    expect(colorAt(3)).toEqual(closeTo(middle.map((value) => 0.7 * value)));
    expect(colorAt(6)).toEqual(closeTo(light.map((value) => 0.4 * value)));
    expect(colorAt(9)).toEqual(closeTo(dark.map((value, k) => (0.55 * (value + middle[k]!)) / 2)));
    for (let v = 0; v < strips.vertexCount; v++) expect(colorAt(v)).toEqual(colorAt(v - (v < 9 ? v % 3 : (v - 9) % 2)));
  });

  it("join each point to the next of the same fiber, the thickest piece first", () => {
    expect(piecesOf(strips)).toEqual([
      [0, 1, 3, 4],
      [1, 2, 4, 5],
      [3, 4, 6, 7],
      [4, 5, 7, 8],
      [9, 10, 11, 12],
    ]);
    expect(Array.from(strips.mean_mm)).toEqual([0.035, 0.035, 0.025, 0.025, 0.006].map((r) => expect.closeTo(r, 8)));
  });

  it("say of each vertex what its colour is made of: its place on the ramp, the light it keeps, and a number of its own fiber's", () => {
    const litAt = (v: number) => Array.from(strips.lit.subarray(3 * v, 3 * v + 3));
    expect(litAt(0)).toEqual([0, 1, 0]);
    expect(litAt(3)).toEqual([0.5, expect.closeTo(0.7, 6), 0]);
    expect(litAt(9)).toEqual([0.25, expect.closeTo(0.55, 6), 0]);
    // The colour is made of the first two, and a fiber's own number is the same all along it.
    const colorAt = rampAt(RAMP);
    for (let v = 0; v < strips.vertexCount; v++) {
      const [share, light] = litAt(v) as [number, number, number];
      expect(Array.from(strips.colors.subarray(3 * v, 3 * v + 3))).toEqual(colorAt(share).map((value) => expect.closeTo(value * light, 6)));
    }
    // Barbules come along their barb, one side and the other in turn. Six beside each other on a side share a number, so that they glint as one fleck.
    const count = 1200;
    const many = stripsOf({ barbs: NONE, barbules: setOf(Array.from({ length: count }, (_, f) => [[f, 0, 0], [f, 1, 0]] as const)) }, RAMP);
    const own = Array.from({ length: count }, (_, f) => many.lit[3 * 4 * f + 2]!);
    own.forEach((value, f) => {
      for (let v = 4 * f; v < 4 * f + 4; v++) expect(many.lit[3 * v + 2]).toBe(value);
      expect(value, `barbule ${f}`).toBe(own[12 * Math.floor(f / 12) + (f % 2)]);
      // The other side's, and those of the next six, are far from it.
      if (f % 2 === 1) expect(Math.abs(value - own[f - 1]!)).toBeGreaterThan(0.3);
      if (f >= 12) expect(Math.abs(value - own[f - 12]!)).toBeGreaterThan(0.2);
    });
    // All together they lie evenly from 0 to 1.
    for (let tenth = 0; tenth < 10; tenth++) expect(own.filter((value) => Math.floor(10 * value) === tenth).length / count).toBeCloseTo(0.1, 1.4);
  });

  it("are moved to another pose of the same fibers as they would be made for it, and refuse other fibers", () => {
    /** The same two fibers, bent and lying deeper. */
    const bent: FiberBundle = {
      barbs: setOf([[[0, 0, 0], [0, 1, 0], [0, 1, 1]]], { radii_mm: [0.04, 0.03, 0.02], u: [0.1, 0.2, 0.3], shade: [0, 0.5, 1], depth: [0.2, 0, 0.4] }),
      barbules: setOf([[[0, 1, 0], [0.2, 1, 0.1]]], { radii_mm: [0.008, 0.004], u: [0.2, 0.2], shade: [0.25, 0.25], depth: [0.5, 0.5] }),
    };
    const moved = stripsOf(bundle, RAMP);
    const buffers = { ...moved };
    moveStrips(moved, bent, RAMP);
    expect(moved).toEqual(stripsOf(bent, RAMP));
    expect(moved.positions).not.toEqual(strips.positions);
    // The same buffers, which a graphics card has already, written again.
    for (const name of ["positions", "ways", "colors", "lit", "indices"] as const) expect(moved[name]).toBe(buffers[name]);
    moveStrips(moved, bundle, RAMP);
    expect(moved).toEqual(strips);
    expect(() => moveStrips(moved, { barbs: NONE, barbules: bent.barbules }, RAMP)).toThrow(/13 vertices.*need 4/);
  });

  it("have no piece from one fiber to the next, and none at all without fibers", () => {
    const two = stripsOf({ barbs: NONE, barbules: setOf([[[0, 0, 0], [0, 1, 0]], [[5, 0, 0], [5, 1, 0], [5, 2, 0]]]) }, RAMP);
    expect(two.pieceCount).toBe(3);
    expect(piecesOf(two)).toEqual([[0, 1, 2, 3], [4, 5, 6, 7], [6, 7, 8, 9]]);
    const none = stripsOf({ barbs: NONE, barbules: NONE }, RAMP);
    expect([none.vertexCount, none.pieceCount, none.indices.length]).toEqual([0, 0, 0]);
    expect(solidAt(none, 20)).toBe(0);
  });

  it.each([{ name: "tail", bundle: tail!, triangles: 10_128 }, { name: "abdomen", bundle: abdomen!, triangles: 16_896 }])("the nymph's $name: every point once, no number that is none, and the triangles the budget counts", ({ bundle: { barbs, barbules }, triangles }) => {
    const made = stripsOf({ barbs, barbules }, RAMP);
    expect(made.vertexCount).toBe(3 * barbs.pointCount + 2 * barbules.pointCount);
    expect(made.pieceCount).toBe(2 * (barbs.pointCount - barbs.fiberCount) + (barbules.pointCount - barbules.fiberCount));
    expect(made.indices.length / 3).toBe(triangles);
    for (const values of [made.positions, made.ways, made.asides, made.colors, made.u]) expect(values.every(Number.isFinite)).toBe(true);
    expect(made.colors.every((value) => value >= 0 && value <= 1)).toBe(true);
    for (let v = 0; v < made.vertexCount; v++) {
      const [x, y, z] = made.ways.subarray(3 * v, 3 * v + 3) as unknown as [number, number, number];
      if (Math.abs(Math.hypot(x, y, z) - 1) > 1e-5) throw new Error(`the way at vertex ${v} is ${Math.hypot(x, y, z)} long`);
    }
    // At its two ends a fiber goes the way of its own first and last piece, and never that of the fiber before or after it.
    let vertex = 0;
    for (const [set, across] of [[barbs, 3], [barbules, 2]] as const) {
      for (let f = 0; f < set.fiberCount; f++) {
        const [first, last] = [set.starts[f]!, set.starts[f + 1]! - 1];
        for (const [p, from] of [[first, first], [last, last - 1]] as const) {
          const piece = new Vector3().fromArray(set.positions, 3 * from + 3).sub(new Vector3().fromArray(set.positions, 3 * from)).normalize();
          const way = new Vector3().fromArray(made.ways, 3 * (vertex + (p - first) * across));
          if (way.distanceTo(piece) > 1e-4) throw new Error(`fiber ${f} of ${across} vertices a point goes another way at point ${p} than its piece there`);
        }
        vertex += (last - first + 1) * across;
      }
    }
    expect(vertex).toBe(made.vertexCount);
    // Every vertex is drawn, and the pieces go from the thickest to the thinnest.
    expect(new Set(made.indices).size).toBe(made.vertexCount);
    for (let k = 1; k < made.pieceCount; k++) if (made.mean_mm[k]! > made.mean_mm[k - 1]! + 1e-8) throw new Error(`piece ${k} is thicker than the one before it`);
  });
});

describe("a ramp's colours", () => {
  it("are met at even shares, run straight between two of them in linear light, and stop at the ends", () => {
    const at = rampAt(["#000000", "#ffffff", "#ff0000"]);
    expect([0, 0.25, 0.5, 0.75, 1].map(at)).toEqual([[0, 0, 0], [0.5, 0.5, 0.5], [1, 1, 1], [1, 0.5, 0.5], [1, 0, 0]]);
    expect([at(-1), at(2)]).toEqual([[0, 0, 0], [1, 0, 0]]);
  });

  it("are one colour all along for a ramp of one", () => {
    const at = rampAt(["#808080"]);
    for (const share of [0, 0.3, 1]) expect(at(share)).toEqual(new Color("#808080").toArray().map((value) => expect.closeTo(value, 6)));
  });
});

describe("which pieces are solid and which are faint", () => {
  const strips = stripsOf(abdomen!, RAMP);
  const { pieceCount, indices, asides } = strips;
  const radiiOf = (piece: number) => Array.from(indices.subarray(6 * piece, 6 * piece + 6), (v) => asides[3 * v]!);

  it.each([5, 13, 25, 60, 90, 200, 400])("at %i pixels a millimetre: those a pixel wide or more, on the mean of their two ends, and no others", (pixelsPerMm) => {
    const solid = solidAt(strips, pixelsPerMm);
    for (let k = 0; k < pieceCount; k++) {
      const radii = radiiOf(k);
      const wide = (Math.min(...radii) + Math.max(...radii)) * pixelsPerMm;
      if (Math.abs(wide - 1) > 1e-6 && wide >= 1 !== k < solid) throw new Error(`piece ${k} is ${wide} pixels wide and drawn ${k < solid ? "solid" : "faint"}`);
    }
  });

  it("from far away all are faint, from very near all are solid, and at the app's own view of the whole fly the barbs are solid and the barbules faint", () => {
    expect(solidAt(strips, 2)).toBe(0);
    expect(solidAt(strips, 1000)).toBe(pieceCount);
    const barbs = 2 * (abdomen!.barbs.pointCount - abdomen!.barbs.fiberCount);
    expect(solidAt(strips, 30)).toBe(barbs);
  });
});
