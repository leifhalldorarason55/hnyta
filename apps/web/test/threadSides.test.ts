/**
 * The sides that a plain thread's turns have where one stands higher than the
 * one beside it: without them one sees in between the two to what the thread
 * covers.
 */
import type { WrapGeometry } from "@hnyta/geometry";
import { type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { cornersAt } from "../src/scene/threadFaces";
import { sidesOf } from "../src/scene/threadSides";
import { makeThread, type SceneThread } from "../src/scene/ThreadMesh";

const content = loadContent(armaturesJson, materialsJson, { "frances.json": francesJson, "nymph.json": nymphJson });
const [frances, nymph] = content.patterns.map((entry) => {
  if (!entry.ok) throw new Error(`${entry.file} loads`);
  return scenePatternOf(entry, content.materials);
}) as [ReturnType<typeof scenePatternOf>, ReturnType<typeof scenePatternOf>];
const threadsOf = ({ layers }: typeof nymph) => layers.filter((layer): layer is SceneThread => layer.kind === "thread");
/** The nymph's second base, which goes over the turns that tie off the rib's wire and steps down in front of them, and on over the lead. */
const base = threadsOf(nymph).find(({ key }) => key.endsWith("|thorax_base"))!;
const sides = sidesOf(base.wrap, base.turns!)!;
const at = (from: ArrayLike<number>, v: number) => [from[3 * v]!, from[3 * v + 1]!, from[3 * v + 2]!] as const;
const offAxis = ([, y, z]: readonly [number, number, number]) => Math.hypot(y, z);

/** Every place where an edge of a turn stands so much higher than the edge beside it, on the turn before or after: where it is, and how far the two go. */
function stepsIn(wrap: WrapGeometry, turns: number, higher_mm: number): { readonly x: number; readonly angle: number; readonly top: number; readonly bottom: number }[] {
  return Array.from({ length: wrap.sectionCount }, (_, k) => k).flatMap((k) =>
    [0, 1].flatMap((edge) =>
      [-1, 1].flatMap((next) => {
        const there = wrap.u[2 * k]! + next / turns;
        if (there < 0 || there > 1) return [];
        const [own, other] = [at(wrap.positions, 2 * k + edge), at(cornersAt(wrap, there), 1 - edge)];
        const [top, bottom] = [offAxis(own), offAxis(other)];
        return Math.abs(own[0] - other[0]) < 0.02 && top - bottom > higher_mm ? [{ x: own[0], angle: Math.atan2(own[2], own[1]), top, bottom }] : [];
      }),
    ),
  );
}

describe("the sides of a thread's turns", () => {
  it("are there wherever a turn of the nymph's second base stands higher than the one beside it, from its edge down past the other's", () => {
    const steps = stepsIn(base.wrap, base.turns!, 0.015);
    // Down from the tie-off, up to 0.13 mm in one step, which is four times the thread's thickness.
    expect(steps.length).toBeGreaterThan(60);
    expect(Math.max(...steps.map(({ top, bottom }) => top - bottom))).toBeGreaterThan(0.1);
    const corners = Array.from({ length: sides.positions.length / 3 }, (_, v) => at(sides.positions, v));
    for (const { x, angle, top, bottom } of steps) {
      const here = corners.filter((corner) => Math.abs(corner[0] - x) < 0.021 && Math.abs(Math.atan2(Math.sin(Math.atan2(corner[2], corner[1]) - angle), Math.cos(Math.atan2(corner[2], corner[1]) - angle))) < 1e-3);
      expect(Math.max(...here.map(offAxis)), `at ${x}`).toBeCloseTo(top, 5);
      expect(Math.min(...here.map(offAxis)), `at ${x}`).toBeLessThan(bottom);
    }
  });

  it("stand out no further than the surface the thread leaves, look along the hook, and are turned the way they look", () => {
    for (let v = 0; v < sides.positions.length / 3; v++) {
      const corner = at(sides.positions, v);
      expect(offAxis(corner)).toBeLessThan(base.radiusAt(corner[0]) + 0.005);
      expect(Math.abs(sides.normals[3 * v]!)).toBe(1);
    }
    for (let k = 0; k < sides.indices.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((corner) => at(sides.positions, sides.indices[k + corner]!)) as [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
      const turned = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      expect(turned * sides.normals[3 * sides.indices[k]!]!).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it("come with the later of their two turns, so that none hangs down beside a turn that is not wound yet", () => {
    for (let v = 0; v < sides.u.length; v += 2) {
      const corner = at(sides.positions, v);
      // Where the winding is that far, the thread is at this place, or a turn past it.
      const wound = [0, 1].map((back) => cornersAt(base.wrap, sides.u[v]! - back / base.turns!));
      expect(wound.some((now) => [0, 1].some((edge) => Math.hypot(...at(now, edge).map((value, axis) => value - corner[axis]!)) < 1e-4)), `corner ${v}`).toBe(true);
    }
  });

  it("are not made for a thread that lies level: the nymph's first base and the Red Frances's thread have none, nor has a whip finish, whose turns have walls of their own", () => {
    const [first, ...others] = threadsOf(nymph);
    expect(sidesOf(first!.wrap, first!.turns!)).toBeUndefined();
    const red = threadsOf(frances).filter(({ turns }) => turns !== undefined);
    expect(red).toHaveLength(1);
    expect(sidesOf(red[0]!.wrap, red[0]!.turns!)).toBeUndefined();
    const whip = others.find(({ key }) => key.endsWith("|whip"))!;
    expect(whip.turns).toBeUndefined();
    expect(sidesOf(whip.wrap, 4)).toBeUndefined();
  });

  it("are drawn with the thread and in its material, are not there before it is wound, turn to glass with it, and cost under 300 triangles", () => {
    const drawn = makeThread(base);
    const without = makeThread({ ...base, turns: undefined });
    const mesh = drawn.mesh as Mesh<BufferGeometry, MeshStandardMaterial>;
    expect(mesh.children).toHaveLength(without.mesh.children.length + 1);
    const strip = mesh.children[mesh.children.length - 1] as typeof mesh;
    expect(strip.material).toBe(mesh.material);
    expect(strip.geometry.getAttribute("u").array).toEqual(sides.u);
    expect(sides.indices.length / 3).toBeLessThan(300);
    drawn.show({ wind: 0 });
    expect(strip.visible).toBe(false);
    drawn.show({ wind: 0.5 });
    expect(strip.visible).toBe(true);
    expect(drawn.xray.glass.map((each) => each.mesh)).toEqual(base.covers.length === 0 ? [] : [mesh, strip]);
    let freed = 0;
    strip.geometry.addEventListener("dispose", () => freed++);
    drawn.dispose();
    without.dispose();
    expect(freed).toBe(1);
  });
});
