/**
 * The loose end the first thread of a pattern is started over, as the app draws
 * it: there from the first moment, covered piece by piece as the turns go over
 * it, and trimmed once it is held. Where it lies is the geometry package's, and
 * tested there.
 */
import { DoubleSide, ShaderLib, Raycaster, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { progressAt, revealAt } from "../src/play";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { cutAt } from "../src/scene/poses";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { endAt, makeEnd, type SceneThreadEnd } from "../src/scene/threadEnd";
import { makeThread, type SceneThread } from "../src/scene/ThreadMesh";

/** The nymph with its thread wound on to the bend, so that it has turns enough to trim its loose end on the way. */
const longJson = { ...nymphJson, id: "long", steps: nymphJson.steps.map((step) => (step.id === "base" ? { ...step, params: { ...step.params, to: 1 } } : step)) };
const content = loadContent(armaturesJson, materialsJson, { "frances.json": francesJson, "long.json": longJson, "nymph.json": nymphJson });
const [frances, long, nymph] = content.patterns.map((entry) => {
  if (!entry.ok) throw new Error(`${entry.file} loads`);
  return scenePatternOf(entry, content.materials);
}) as [ReturnType<typeof scenePatternOf>, ReturnType<typeof scenePatternOf>, ReturnType<typeof scenePatternOf>];
const threadsOf = (layers: readonly SceneLayer[]) => layers.filter((layer): layer is SceneThread => layer.kind === "thread");
const [ofHook, ofTube] = [long, frances].map(({ layers }) => threadsOf(layers)[0]!.start!) as [SceneThreadEnd, SceneThreadEnd];

type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;
/** How much of the thread is on when so many of its turns are. */
const after = ({ turns }: SceneThreadEnd, count: number): number => count / turns;

describe("the pose of a thread's loose end", () => {
  it("is covered by a piece with each turn, is cut once six turns hold it, and is gone five turns later", () => {
    for (const start of [ofHook, ofTube]) {
      expect(start.end.heldPieces).toBe(6);
      const at = (turns: number) => endAt(start, after(start, turns));
      expect([0, 0.9, 1.01, 3.5, 5.99].map((turns) => at(turns))).toEqual([0, 0, 1, 3, 5].map((covered) => ({ covered, cut: false, moved_mm: [0, 0, 0], thick: 1 })));
      const half = at(8.5);
      expect(half).toMatchObject({ covered: 6, cut: true, moved_mm: [0, expect.closeTo(-0.625, 6), expect.closeTo(-1.6 * start.end.leaves_mm[1], 6)], thick: expect.closeTo(1, 6) });
      expect(at(10).thick).toBeCloseTo(0.5, 6);
      for (const turns of [11, 11.5, 20, start.turns]) expect(at(turns).thick, `${turns}`).toBeCloseTo(0, 9);
      expect(endAt(start, 1).thick).toBe(0);
    }
  });

  it("falls faster and faster past the side that faces the tier, and at no moment does any of it go into the hook or the tube, or into the thread on it", () => {
    // The hook's wire is 0.48 mm, and the tube 3 mm over its corners, with one on either side of the top.
    const flats = [0, 1, 2, 3, 4, 5].map((k) => (k * Math.PI) / 3);
    const depths: readonly (readonly [SceneThreadEnd, (y: number, z: number) => number])[] = [
      [ofHook, (y, z) => Math.hypot(y, z) - 0.24],
      [ofTube, (y, z) => Math.max(...flats.map((angle) => y * Math.cos(angle) + z * Math.sin(angle))) - 1.5 * Math.cos(Math.PI / 6)],
    ];
    for (const [start, off] of depths) {
      const { cord, heldPieces, radius_mm } = start.end;
      const middles = Array.from({ length: cord.segmentCount + 1 - heldPieces }, (_, k) => {
        const middle = new Vector3();
        for (let j = 0; j < cord.sides; j++) middle.add(new Vector3().fromArray(cord.positions, 3 * ((heldPieces + k) * cord.sides + j)).divideScalar(cord.sides));
        return middle;
      });
      let [last, step] = [0, 0];
      for (let k = 1; k <= 100; k++) {
        const [, y_mm, z_mm] = endAt(start, after(start, 6 + k / 20)).moved_mm;
        expect(-y_mm - last).toBeGreaterThan(step);
        [last, step] = [-y_mm, -y_mm - last];
        // Round, it is always as far off as it lay. Over a flat it comes down on the flat itself, by less than the 0.03 mm it is thick, before it is past the edge.
        for (const { y, z } of middles) expect(off(y + y_mm, z + z_mm)).toBeGreaterThan(start === ofHook ? radius_mm - 1e-6 : 0);
      }
      expect(last).toBeCloseTo(5, 6);
    }
  });

  it("of a thread of few turns is trimmed in what there is left of them, its last turn at the least, and is always gone at the end", () => {
    for (const [turns, heldPieces] of [[3, 3], [6, 6], [8, 6], [1, 1], [0.6, 1]] as const) {
      const start = { turns, end: { ...ofHook.end, heldPieces } };
      const from = Math.max(0, Math.min(heldPieces, turns - 1));
      expect(endAt(start, 0)).toMatchObject({ covered: 0, thick: 1, moved_mm: [0, 0, 0] });
      expect(endAt(start, (from + 0.25 * (turns - from)) / turns), `${turns} turns`).toMatchObject({ cut: true, covered: heldPieces, moved_mm: [0, expect.closeTo(-5 / 64, 6), expect.closeTo(-0.8 * start.end.leaves_mm[1], 6)] });
      if (from > 0) expect(endAt(start, (0.99 * from) / turns).cut, `${turns} turns`).toBe(false);
      expect(endAt(start, 1).thick).toBe(0);
    }
  });
});

describe("the loose end of a thread too short to trim it on the way", () => {
  // The nymph's base is 7 turns.
  const { layers, timeline } = nymph;
  const thread = threadsOf(layers)[0]!;

  it("is covered as the turns go on, stays as it was when they are all on, and goes on the way it stood while it is trimmed, a fifth of the way at once, for the scissors have met", () => {
    const start = thread.start!;
    expect(start.turns).toBeCloseTo(6.87, 1);
    expect([0, 3.5, 6.5, start.turns].map((turns) => endAt(start, after(start, turns), 0))).toEqual([0, 3, 6, 6].map((covered) => ({ covered, cut: false, moved_mm: [0, 0, 0], thick: 1 })));
    const { end } = start.end.cut;
    /** Along its own way, and toward the tier. */
    const gone = (on_mm: number, toward_mm: number) => [0, 1, 2].map((axis) => expect.closeTo(end[axis]! * on_mm - (axis === 2 ? toward_mm : 0), 4));
    expect(end[1]).toBeGreaterThan(0.5);
    expect(endAt(start, 1, 0.5)).toEqual({ covered: 6, cut: true, moved_mm: gone(3.4 * 0.6 ** 1.25, 1.2 * 0.6 ** 2), thick: expect.closeTo(1, 9) });
    expect(endAt(start, 1, 0.75).thick).toBeCloseTo(0.5, 9);
    expect(endAt(start, 1, 1e-6)).toMatchObject({ cut: true, moved_mm: gone(3.4 * 0.2 ** 1.25, 1.2 * 0.2 ** 2), thick: 1 });
    expect(endAt(start, 1, 1)).toMatchObject({ cut: true, moved_mm: gone(3.4, 1.2), thick: 0 });
  });

  it("is drawn so in the step's own time: it stands while the thread is let hang and the scissors come, and is gone at the end and in every step after", () => {
    const part = timeline.parts[2]!;
    expect(part.stretches.map(({ move }) => move)).toEqual(["wind", "rest", "snip", "trim"]);
    const drawn = makeThread(thread);
    const loose = drawn.mesh.children[0] as Drawable;
    const at = (time_s: number) => {
      drawn.show(revealAt(timeline, progressAt(timeline, time_s))[2]!);
      return [loose.visible, loose.position.y];
    };
    const trims_s = part.end_s - part.stretches[3]!.duration_s;
    for (const time_s of [part.start_s + 0.2, trims_s - 1.45, trims_s - 0.45, trims_s]) expect(at(time_s)).toEqual([true, expect.closeTo(0, 12)]);
    const [seen, y] = at(trims_s + 0.4) as [boolean, number];
    expect([seen, y]).toEqual([true, expect.closeTo(3.4 * cutAt(0.5) ** 1.25 * thread.start!.end.cut.end[1], 9)]);
    expect(at(part.end_s)[0]).toBe(false);
    expect(at(part.end_s + 5)[0]).toBe(false);
    drawn.dispose();
  });
});

describe("a loose end made ready to draw", () => {
  /** The corners of every triangle drawn of a mesh, three for each. */
  const drawnOf = ({ geometry }: Drawable) => {
    const { start, count } = geometry.drawRange;
    const at = geometry.getAttribute("position").array as Float32Array;
    return Array.from(geometry.getIndex()!.array.slice(start, start + count), (v) => ({ v, at: new Vector3().fromArray(at, 3 * v) }));
  };

  it("is closed at both its ends however much of it is covered, what is covered is not drawn, and once it is cut it begins at the cut", () => {
    const drawn = makeEnd(ofHook, "#111");
    const { cord, heldPieces } = ofHook.end;
    for (const turns of [0, 1.1, 4.1, 7]) {
      drawn.show(after(ofHook, turns));
      const corners = drawnOf(drawn.mesh);
      // It is cut on the way once six turns hold it, a piece past them.
      const first = turns > heldPieces ? heldPieces + 1 : Math.floor(turns);
      expect(Math.min(...corners.map(({ v }) => v))).toBe(first * cord.sides);
      // Each edge of a closed surface is gone along once each way. The discs that lie inside it have the others.
      const outer = corners.length / 3 - (cord.segmentCount - first - 1) * (cord.sides - 2);
      expect(outer).toBe(2 * cord.sides * (cord.segmentCount - first) + 2 * (cord.sides - 2));
      const ends = [first, cord.segmentCount].map((section) => {
        let disc = 0;
        for (let i = 0; i < corners.length; i += 3) if (corners.slice(i, i + 3).every(({ v }) => Math.floor(v / cord.sides) === section)) disc++;
        return disc;
      });
      expect(ends).toEqual([cord.sides - 2, cord.sides - 2]);
      // The first disc faces back along the cord, and the last one on.
      const facing = (i: number) => {
        const [a, b, c] = corners.slice(i, i + 3).map(({ at }) => at) as [Vector3, Vector3, Vector3];
        return b.clone().sub(a).cross(c.clone().sub(a));
      };
      expect(facing(0).x).toBeLessThan(0);
      expect(facing(corners.length - 3).x).toBeGreaterThan(0);
    }
    drawn.dispose();
  });

  it("falls as it says it does, gets thinner from its own middle out, and is then no longer drawn", () => {
    const drawn = makeEnd(ofHook, "#111");
    const shaders = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader } as Shaders;
    drawn.mesh.material.onBeforeCompile(shaders as never, null as never);
    expect(shaders.vertexShader).toContain("transformed -= thinner * normal;");
    const at = (turns: number) => {
      drawn.show(after(ofHook, turns));
      return [drawn.mesh.visible, ...drawn.mesh.position.toArray(), (shaders.uniforms.thinner as { value: number }).value];
    };
    expect(at(3).map(Number)).toEqual([1, 0, 0, 0, 0].map((value) => expect.closeTo(value, 12)));
    const { moved_mm, thick } = endAt(ofHook, after(ofHook, 10));
    expect(at(10)).toEqual([true, ...moved_mm, expect.closeTo(ofHook.end.radius_mm * (1 - thick), 9)]);
    // The tier is at -Z.
    expect(-moved_mm[2]).toBeGreaterThan(0.6);
    expect(at(11.01)[0]).toBe(false);
    expect(at(0)[0]).toBe(true);
    drawn.dispose();
  });

  it("leaves behind the piece that is held: nothing before the first turn, then a piece more with each turn, and all of it from when it is cut to the end", () => {
    for (const start of [ofHook, ofTube]) {
      const { kept, show, dispose } = makeEnd(start, "#111");
      const { cord, heldPieces } = start.end;
      const at = (turns: number) => {
        show(after(start, turns));
        return drawnOf(kept);
      };
      for (const turns of [0, 0.99]) expect(at(turns)).toEqual([]);
      for (const [turns, pieces] of [[1.01, 1], [2.5, 2], [5.99, 5], [6.01, heldPieces], [8, heldPieces], [11, heldPieces], [start.turns, heldPieces]] as const) {
        const corners = at(turns);
        // From its very beginning to the last cross-section that is held, and no further.
        expect([Math.min(...corners.map(({ v }) => v)), Math.max(...corners.map(({ v }) => v))], `${turns} turns`).toEqual([0, (pieces + 1) * cord.sides - 1]);
        // Its sides, a disc before each piece, and the one over the end of the last.
        expect(corners.length / 3).toBe(2 * cord.sides * pieces + (pieces + 1) * (cord.sides - 2));
        // It stays where it was laid, while the rest falls away.
        expect(kept.position.toArray()).toEqual([0, 0, 0]);
      }
      // The same again when the tying goes back.
      expect(at(2.5)).toHaveLength(3 * (2 * cord.sides * 2 + 3 * (cord.sides - 2)));
      expect(at(0)).toEqual([]);
      dispose();
    }
  });

  it("is in the thread's own colour and finish, lets a tap go past, and is freed", () => {
    const drawn = makeEnd(ofHook, "#b3141b");
    for (const { material } of [drawn.mesh, drawn.kept]) {
      expect(material.color.getHexString()).toBe("b3141b");
      expect([material.metalness, material.roughness]).toEqual([0, 0.8]);
    }
    // The disc that closes the held piece faces back, so it is seen only if both sides are drawn.
    expect(drawn.kept.material.side).toBe(DoubleSide);
    drawn.show(0);
    drawn.mesh.updateMatrixWorld(true);
    expect(new Raycaster(new Vector3(8, 0.8, -30), new Vector3(0, 0, 1)).intersectObject(drawn.mesh)).toEqual([]);
    let freed = 0;
    for (const part of [drawn.mesh.geometry, drawn.mesh.material, drawn.kept.geometry, drawn.kept.material]) part.addEventListener("dispose", () => freed++);
    drawn.dispose();
    expect(freed).toBe(4);
  });
});

describe("the loose end as the fly is tied", () => {
  it("is the first thread's of each fly and no other's, with that thread's own turns", () => {
    for (const { layers, steps } of [nymph, frances]) {
      const [first, ...others] = threadsOf(layers);
      const outcome = steps[first!.step]!;
      if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error("a fly's thread starts with a thread wrap");
      expect(first!.start).toEqual({ end: outcome.start, turns: outcome.wrap.totalTurns });
      // The nymph's others are the base for its thorax and its whip finish.
      expect(others).toHaveLength(layers === nymph.layers ? 2 : 1);
      for (const other of others) expect(other).not.toHaveProperty("start");
    }
  });

  it("changes nothing else of its thread: how much of that is drawn, and where the ring goes", () => {
    const thread = threadsOf(nymph.layers)[0]!;
    const { start, ...plain } = thread;
    expect(start).toBeDefined();
    const [with_, without] = [makeThread(thread), makeThread(plain)];
    // The end, and the piece of it that is held.
    expect([with_, without].map(({ mesh }) => mesh.children.length)).toEqual([2, 0]);
    for (const wind of [0, 0.1, 0.5, 1]) {
      for (const drawn of [with_, without]) drawn.show({ wind });
      expect(with_.mesh.geometry.drawRange).toEqual(without.mesh.geometry.drawRange);
      expect(with_.mesh.visible).toBe(without.mesh.visible);
      for (const x_mm of [6.4, 7, 9]) expect(with_.reachAt(x_mm, { wind })).toBe(without.reachAt(x_mm, { wind }));
    }
    for (const { dispose } of [with_, without]) dispose();
  });

  it("is in its own thread's colour, and is freed with it", () => {
    const thread = { ...threadsOf(nymph.layers)[0]!, color: "#b3141b" };
    const drawn = makeThread(thread);
    const end = drawn.mesh.children[0] as Drawable;
    expect(end.material.color.getHexString()).toBe("b3141b");
    expect(end.material.color.equals(drawn.mesh.material.color)).toBe(true);
    let freed = 0;
    for (const part of [end.geometry, end.material]) part.addEventListener("dispose", () => freed++);
    drawn.dispose();
    expect(freed).toBe(2);
  });

  it.each([
    { name: "of a long thread, after 11 turns, the first of them slow", scene: long, gone_s: 3.2 },
    { name: "of the nymph's own, once the scissors have cut it after the last of its 7", scene: nymph, gone_s: 4.67 },
  ])("is there from the step's first moment, and is gone $gone_s seconds into it for good: $name", ({ scene, gone_s }) => {
    const drawn = playLayers(scene.layers, scene.timeline, null);
    const { start_s } = scene.timeline.parts[2]!;
    const thread = drawn[2]!.mesh;
    const end = thread.children[0] as Drawable;
    const isThere = (time_s: number) => {
      showLayers(drawn, revealAt(scene.timeline, progressAt(scene.timeline, time_s)));
      return thread.visible && end.visible;
    };
    expect([-0.6, 0, 1e-3, 1, gone_s - 0.05, gone_s + 0.01, 5].map((past_s) => isThere(start_s + past_s))).toEqual([false, false, true, true, true, false, false]);
    for (const { start_s: later } of scene.timeline.parts.slice(3)) expect(isThere(later + 0.5)).toBe(false);
  });
});
