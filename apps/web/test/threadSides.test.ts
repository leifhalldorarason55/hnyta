/**
 * The sides that a plain thread's turns have where one stands higher than the
 * one beside it: without them one sees in between the two to what the thread
 * covers. And the one that those have which tie a wing case down, at their
 * front, where the fly is thinner and nothing lies beside them until the whip
 * finish does.
 */
import type { WrapGeometry } from "@hnyta/geometry";
import { ShaderChunk, ShaderLib, type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { FIBER_CHUNKS } from "../src/scene/FiberMesh";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { cornersAt } from "../src/scene/threadFaces";
import { frontSideOf, sidesOf } from "../src/scene/threadSides";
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
    expect(strip.geometry.drawRange.count).toBe(0);
    drawn.show({ wind: 0.5 });
    expect(strip.geometry.drawRange.count).toBe(Infinity);
    expect(drawn.xray.glass.map((each) => each.mesh)).toEqual(base.covers.length === 0 ? [] : [mesh, strip]);
    let freed = 0;
    strip.geometry.addEventListener("dispose", () => freed++);
    drawn.dispose();
    without.dispose();
    expect(freed).toBe(1);
  });
});

describe("the side at the front of the turns that tie a wing case down", () => {
  const wing = nymph.layers.find((layer) => layer.kind === "wing_case")!;
  if (wing.kind !== "wing_case" || !wing.secure) throw new Error("the nymph's wing case is folded from butts, and more turns go over it once those are cut");
  const threads = [wing.thread, wing.secure];
  const sideOf = ({ wrap, floorAt }: SceneThread) => frontSideOf(wrap, floorAt!)!;
  type Place = readonly [number, number, number];
  const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: Place, b: Place): Place => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: Place, b: Place) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  it("goes from their front edge down past what is in front of them, all the way round and as it is wound: on the nymph 0.3 mm, which one would else look in under", () => {
    for (const thread of threads) {
      const { wrap, floorAt } = thread;
      const { positions, u } = sideOf(thread);
      expect(u.length).toBe(2 * (wrap.sectionCount + 4));
      let most = 0;
      for (let k = 0; k < wrap.sectionCount; k++) {
        const edges = [at(wrap.positions, 2 * k), at(wrap.positions, 2 * k + 1)];
        const [top, foot] = [at(positions, 2 * k), at(positions, 2 * k + 1)];
        expect(top).toEqual(edges[0]![0] < edges[1]![0] ? edges[0] : edges[1]);
        expect(foot[0]).toBe(top[0]);
        expect(offAxis(foot)).toBeCloseTo(floorAt!(top[0]) - 0.01, 5);
        expect([u[2 * k], u[2 * k + 1]]).toEqual([wrap.u[2 * k], wrap.u[2 * k]]);
        most = Math.max(most, offAxis(top) - offAxis(foot));
      }
      expect(most).toBeGreaterThan(0.3);
    }
    // In front of them there is the first base of thread on the hook, and they lie on the bunch and the herl.
    expect(wing.thread.floorAt!(wing.span_mm[0])).toBeLessThan(wing.thread.radiusAt(wing.span_mm[0]) - 0.25);
  });

  it("has one at each end of the thread too, over its whole width, that looks away from it", () => {
    for (const thread of threads) {
      const { wrap } = thread;
      const { positions, normals, u } = sideOf(thread);
      for (const [end, k, next] of [[0, 0, 1], [1, wrap.sectionCount - 1, wrap.sectionCount - 2]] as const) {
        const first = 2 * wrap.sectionCount + 4 * end;
        const across = [at(positions, first), at(positions, first + 2)];
        for (const corner of [0, 1]) expect(across.some((place) => Math.hypot(...minus(place, at(wrap.positions, 2 * k + corner))) < 1e-6)).toBe(true);
        for (let v = first; v < first + 4; v++) {
          expect(u[v]).toBe(end);
          expect(dot(at(normals, v), minus(at(wrap.positions, 2 * next), at(wrap.positions, 2 * k)))).toBeLessThan(0);
        }
      }
    }
  });

  it("is turned the way it looks, and lit as it is turned", () => {
    for (const thread of threads) {
      const { positions, normals, indices } = sideOf(thread);
      for (let k = 0; k < indices.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((corner) => at(positions, indices[k + corner]!)) as [Place, Place, Place];
        const face = cross(minus(b, a), minus(c, a));
        for (let corner = 0; corner < 3; corner++) expect(dot(face, at(normals, indices[k + corner]!)) / Math.hypot(...face)).toBeGreaterThan(0.98);
      }
      for (let v = 0; v < normals.length / 3; v++) expect(Math.hypot(...at(normals, v))).toBeCloseTo(1, 5);
    }
  });

  it("mirrors no more at a flat angle than straight on, and nor do walls: else pale marks stood in the groove beside the bead. A plain thread is lit as it was", () => {
    const linesOf = (thread: SceneThread) => {
      const shaders = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
      makeThread(thread).mesh.material.onBeforeCompile(shaders as never, undefined as never);
      return shaders.fragmentShader;
    };
    // three.js gives it what anything that is no metal mirrors straight on, 0.04, and sets it before the light is worked out.
    const dull = `${FIBER_CHUNKS.fragmentLight}\n\tmaterial.specularF90 = 0.0400;`;
    for (const chunk of ["material.specularF90 = 1.0;", "vec3( 0.04 )"]) expect(ShaderChunk.lights_physical_fragment, chunk).toContain(chunk);
    const whips = [threadsOf(nymph), threadsOf(frances)].map((all) => all.at(-1)!);
    for (const thread of [...threads, ...whips]) expect(linesOf(thread).split(dull), thread.key).toHaveLength(2);
    for (const thread of [base, threadsOf(nymph)[0]!, threadsOf(frances)[0]!]) expect(linesOf(thread), thread.key).not.toContain("specularF90");
  });

  it("is made for no thread that has walls of its own, and for no other plain one: there something lies beside it, or it lies on the hook itself", () => {
    const others = [...threadsOf(nymph), ...threadsOf(frances)];
    expect(others.filter(({ floorAt }) => floorAt)).toEqual([]);
    const whip = others.find(({ key }) => key.endsWith("|whip"))!;
    expect(frontSideOf(whip.wrap, () => 0)).toBeUndefined();
  });

  it("is drawn with the thread and in its material, is not there before it is wound, is left out of X-ray, which is for looking in under it, and costs under 200 triangles", () => {
    for (const thread of threads) {
      const drawn = makeThread(thread);
      const mesh = drawn.mesh as Mesh<BufferGeometry, MeshStandardMaterial>;
      const [side, ...more] = mesh.children as (typeof mesh)[];
      expect(more).toEqual([]);
      expect(side!.material).toBe(mesh.material);
      expect(side!.geometry.getAttribute("u").array).toEqual(sideOf(thread).u);
      expect(sideOf(thread).indices.length / 3).toBeLessThan(200);
      drawn.show({ wind: 0 });
      expect(side!.geometry.drawRange.count).toBe(0);
      drawn.show({ wind: 0.5 });
      expect(side!.geometry.drawRange.count).toBe(Infinity);
      expect(drawn.xray.glass.map((each) => each.mesh)).toEqual([mesh]);
      expect(drawn.xray.plainOnly).toEqual([side]);
      let freed = 0;
      side!.geometry.addEventListener("dispose", () => freed++);
      drawn.dispose();
      expect(freed).toBe(1);
    }
  });
});
