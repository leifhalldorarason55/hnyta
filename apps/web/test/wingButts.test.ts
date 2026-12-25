/**
 * A wing case folded from the butts of a bunch that was bound by its middle, as
 * the nymph's is, as the app draws it: its fibers and its ends in each of its
 * moves, the turns that go over it once those are cut, the bunch it takes over,
 * and what the whole fly costs to draw. One folded from tips is held by
 * wingCase.test.ts. Where the fibers are in a pose is the geometry package's,
 * and tested there.
 */
import { createHash } from "node:crypto";
import type { FiberBundle, WingPose } from "@hnyta/geometry";
import { Mesh, ShaderLib, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { progressAt, revealAt, type Reveal } from "../src/play";
import type { Drawn } from "../src/scene/drawn";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { cutAt } from "../src/scene/poses";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { stripsOf } from "../src/scene/strips";
import { makeTail, trimmedWideAt } from "../src/scene/TailMesh";
import { makeWingCase } from "../src/scene/WingCaseMesh";
import { bodyParts, wingParts, type Drawable } from "./bodyParts";

const [entry] = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson }).patterns;
if (!entry?.ok) throw new Error("the nymph loads");
const nymph = scenePatternOf(entry, loadContent(armaturesJson, materialsJson, {}).materials);
const { layers, timeline } = nymph;
const layerOf = <K extends SceneLayer["kind"]>(kind: K, step: number) => layers.find((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind && layer.step === step)!;
const [bunch, wing] = [layerOf("tail", 8), layerOf("wing_case", 10)];

/** A moment of the step: the move that is going on, so much of it done, those before it done and those after it not begun. */
const MOVES = ["part", "fold", "set", "tie", "lift", "trim", "wind"] as const;
const inMove = (move: (typeof MOVES)[number], share: number): Reveal => Object.fromEntries(MOVES.map((each, i) => [each, i < MOVES.indexOf(move) ? 1 : each === move ? share : 0]));
const DONE = inMove("wind", 1);

const meshesOf = ({ mesh }: Pick<Drawn, "mesh">): Drawable[] => {
  const all: Drawable[] = [];
  mesh.traverse((each) => each instanceof Mesh && all.push(each as Drawable));
  return all;
};
const placesOf = (mesh: Drawable) => mesh.geometry.getAttribute("position").array as Float32Array;
const stripsFor = (bundle: FiberBundle) => stripsOf(bundle, wing.fibers.ramp).positions;
const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
const isDrawn = (mesh: Object3D): boolean => mesh.visible && (mesh.parent === null || isDrawn(mesh.parent));

describe("a wing case folded from butts, made ready to draw", () => {
  const drawn = makeWingCase(wing);
  const [solid, faint, endsSolid, endsFaint, sheet, secure] = wingParts(drawn) as [Drawable, Drawable, Drawable, Drawable, Drawable, Drawable];

  it("has its fibers and the ends that are cut off where the geometry package says, in the middle of each of its moves and back again", () => {
    const poses: readonly (readonly [Reveal, Required<WingPose>])[] = [
      [inMove("part", 0.5), { part: 0.5, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 }],
      [inMove("fold", 0.5), { part: 1, fold: 0.5, sweep: 0, collar: 0, lift: 0, trim: 0 }],
      [inMove("set", 0.5), { part: 1, fold: 1, sweep: 0.5, collar: 0, lift: 0, trim: 0 }],
      [inMove("tie", 0.5), { part: 1, fold: 1, sweep: 1, collar: 0.5, lift: 0, trim: 0 }],
      [inMove("lift", 0.5), { part: 1, fold: 1, sweep: 1, collar: 1, lift: 0.5, trim: 0 }],
      [inMove("trim", 0.5), { part: 1, fold: 1, sweep: 1, collar: 1, lift: 1, trim: cutAt(0.5) }],
      [DONE, { part: 1, fold: 1, sweep: 1, collar: 1, lift: 1, trim: 1 }],
    ];
    const shown = new Set<string>();
    for (const [reveal, pose] of [...poses, ...[...poses].reverse()]) {
      drawn.show(reveal);
      const { fibers, spare } = wing.at(pose);
      expect([same(placesOf(solid), stripsFor(fibers)), same(placesOf(endsSolid), stripsFor(spare))], JSON.stringify(pose)).toEqual([true, true]);
      expect([placesOf(faint) === placesOf(solid), placesOf(endsFaint) === placesOf(endsSolid)]).toEqual([true, true]);
      shown.add(createHash("sha256").update(placesOf(solid)).update(placesOf(endsSolid)).digest("hex"));
    }
    // Each of the seven is another picture.
    expect(shown.size).toBe(7);
  });

  it("has its two turns wound once its legs are set, and two more once its ends are cut and not before", () => {
    const wound = (reveal: Reveal): readonly [first: number, second: number] => {
      drawn.show(reveal);
      return [drawn.mesh.geometry.drawRange.count, secure.visible ? secure.geometry.drawRange.count : 0];
    };
    const whole = [wing.thread.wrap.indices.length, wing.secure!.wrap.indices.length] as const;
    expect([wound(inMove("fold", 0.5)), wound(inMove("set", 1))]).toEqual([[0, 0], [0, 0]]);
    expect([wound(inMove("tie", 1)), wound(inMove("lift", 0.5)), wound(inMove("trim", 1))]).toEqual(Array(3).fill([whole[0], 0]));
    const [first, half] = wound(inMove("wind", 0.5));
    expect(first).toBe(whole[0]);
    expect(half).toBeGreaterThan(0.4 * whole[1]);
    expect(half).toBeLessThan(0.6 * whole[1]);
    expect(wound(DONE)).toEqual(whole);
    // And off again as the tying goes back.
    expect(wound(inMove("tie", 0))).toEqual([0, 0]);
  });

  it("has its ends whole until they are cut, thinner and thinner as they fall, and gone before the last turns go on", () => {
    const seen = (reveal: Reveal) => {
      drawn.show(reveal);
      return [endsSolid.visible, endsFaint.visible, solid.visible];
    };
    for (const reveal of [inMove("part", 0.1), inMove("fold", 1), inMove("lift", 1), inMove("trim", 0), inMove("trim", 0.9)]) expect(seen(reveal)).toEqual([true, true, true]);
    for (const reveal of [inMove("trim", 1), inMove("wind", 0.3), DONE]) expect(seen(reveal)).toEqual([false, false, true]);
    expect([0, 0.4, 0.7, 1].map(trimmedWideAt)).toEqual([1, 1, expect.closeTo(0.5, 12), 0]);
    // It is that width that they are drawn with, and not the one of a case folded from tips, whose spare ends are gone when its legs are set.
    const uniforms: { wide?: { value: number } } = {};
    endsSolid.material.onBeforeCompile({ vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms } as never, null as never);
    const widths = (["set", "lift", "trim"] as const).map((move) => {
      drawn.show(inMove(move, 0.7));
      return uniforms.wide!.value;
    });
    expect(widths).toEqual([1, 1, trimmedWideAt(cutAt(0.7))]);
  });

  it("is made with its finished pose, asked for no other while that is shown, and for each of the others once", () => {
    let asked = 0;
    const counted = makeWingCase({ ...wing, at: (pose: WingPose) => (asked++, wing.at(pose)) });
    for (let i = 0; i < 5; i++) counted.show(DONE);
    expect(asked).toBe(0);
    for (const reveal of [inMove("part", 0.4), inMove("set", 0.4), inMove("lift", 0.4), inMove("trim", 0.4)]) for (let i = 0; i < 5; i++) counted.show(reveal);
    expect(asked).toBe(4);
    // The last two turns move no fiber.
    for (let i = 0; i <= 5; i++) counted.show(inMove("wind", i / 5));
    expect(asked).toBe(5);
  });

  it("frees both threads, its fibers and its ends", () => {
    const made = makeWingCase(wing);
    const all = meshesOf(made);
    expect([all.length, wingParts(made).indexOf(sheet), wingParts(made).length]).toEqual([9, -1, 6]);
    let freed = 0;
    for (const { geometry, material } of all) for (const part of [geometry, material]) part.addEventListener("dispose", () => freed++);
    made.dispose();
    // Both threads have a side at their front, in their own material.
    expect(freed).toBe(18);
  });
});

describe("the bunch that is bound by its middle", () => {
  it("is where it was tied in when the case takes it over, to the last barbule, so nothing jumps", () => {
    const { fibers, spare } = wing.at({ part: 0, fold: 0, collar: 0, sweep: 0, lift: 0, trim: 0 });
    const pointsOf = (set: "barbs" | "barbules", ...bundles: readonly FiberBundle[]): readonly (readonly number[])[] =>
      bundles.flatMap((bundle) => Array.from({ length: bundle[set].pointCount }, (_, p) => Array.from(bundle[set].positions.subarray(3 * p, 3 * p + 3))));
    for (const [set, least] of [["barbs", 700], ["barbules", 15_000]] as const) {
      const [before, after] = [pointsOf(set, bunch.fibers.bundle), pointsOf(set, fibers, spare)];
      expect(before.length).toBeGreaterThan(least);
      // By how far along they are, in hundredths of a millimetre, so that each is held against the few beside it.
      const along = new Map<number, (readonly number[])[]>();
      for (const point of after) along.set(Math.round(100 * point[0]!), [...(along.get(Math.round(100 * point[0]!)) ?? []), point]);
      const isThere = ([x, y, z]: readonly number[]) => [-1, 0, 1].some((by) => along.get(Math.round(100 * x!) + by)?.some((other) => Math.hypot(x! - other[0]!, y! - other[1]!, z! - other[2]!) < 0.001));
      expect(before.filter((point) => !isThere(point)), set).toEqual([]);
    }
  });

  it("is hidden from the moment its tips begin to be parted, and its turns of thread are not", () => {
    const drawn = makeTail(bunch);
    const seen = (later?: Reveal) => {
      drawn.show({ lay: 1, wind: 1 }, ...(later ? [later] : []));
      return [drawn.mesh.visible, ...(drawn.mesh.children as Drawable[]).map(({ visible }) => visible)];
    };
    expect([seen(), seen(inMove("part", 0))]).toEqual(Array(2).fill([true, true, true]));
    for (const later of [inMove("part", 1e-9), inMove("fold", 0.5), DONE]) expect(seen(later)).toEqual([true, false, false]);
    drawn.dispose();
  });
});

describe("the nymph as it is played", () => {
  const drawn = playLayers(layers, timeline, null);
  const [tiedIn, folded] = [8, 10].map((step) => drawn[layers.findIndex((layer) => layer.step === step)]!) as [(typeof drawn)[number], (typeof drawn)[number]];
  const partOf = (step: number) => timeline.parts.find((part) => part.step === step)!;
  const show = (time_s: number) => showLayers(drawn, revealAt(timeline, progressAt(timeline, time_s)));

  it("has the fibers of its third bunch once at every moment: as the bunch until the tips are parted, and as the wing case from then on", () => {
    const [from, over] = [partOf(8).start_s, partOf(10).start_s];
    for (const time_s of [from, from + 1e-6, over, over + 1e-6, ...Array.from({ length: 121 }, (_, i) => from - 1 + ((timeline.total_s - from + 1) * i) / 120)]) {
      show(time_s);
      expect([(tiedIn.mesh.children as Drawable[]).some(isDrawn), wingParts(folded).some(isDrawn)], `${time_s} s`).toEqual([time_s > from + 1e-9 && time_s <= over + 1e-9, time_s > over + 1e-9]);
    }
  });

  it("is the same at a moment however it was reached: played, sought or stepped back to, in the middle of every move of the steps 9 to 13", () => {
    const pictureAt = (time_s: number) => {
      show(time_s);
      return drawn.flatMap(meshesOf).map((each) => (isDrawn(each) ? [each.geometry.drawRange.start, each.geometry.drawRange.count, each.position.toArray(), createHash("sha256").update(placesOf(each)).digest("hex")].join() : "hidden"));
    };
    const moments = timeline.parts.slice(8).flatMap(({ start_s, stretches }) => stretches.map(({ duration_s }, i) => start_s + stretches.slice(0, i).reduce((sum, before) => sum + before.duration_s, 0) + 0.4 * duration_s));
    expect(moments).toHaveLength(4 + 14 + 11 + 4 + 2);
    const first = new Map(moments.map((time_s) => [time_s, pictureAt(time_s)]));
    for (const time_s of [...moments].reverse()) expect(pictureAt(time_s)).toEqual(first.get(time_s));
  });

  it("stays inside the budget at every moment: at most 90,000 triangles of fibers, with every piece of them drawn, and 130,000 in all, without the tools, which are no part of the fly (tools.test.ts)", () => {
    const wholeOf = ({ geometry }: Drawable) => geometry.getIndex()!.count / 3;
    const trianglesOf = ({ geometry }: Drawable) => Math.min(geometry.drawRange.count, geometry.getIndex()!.count) / 3;
    /** The solid pieces of each set of fibers a layer has. Of a pair of meshes one draws the pieces that the other leaves out, so the first of them stands for both. */
    const setsOf = (layer: SceneLayer, { mesh }: Pick<Drawn, "mesh">): Drawable[] => {
      if (layer.kind === "body") {
        const { wound, held, free, stub } = bodyParts({ mesh }, layer);
        return [wound, held!, free!, stub!].map(([solid]) => solid);
      }
      if (layer.kind === "wing_case") return [0, 2].map((k) => wingParts({ mesh })[k]!);
      return layer.kind === "tail" ? (mesh.children as Drawable[]).filter((_, k) => k % 2 === 0) : [];
    };
    let [mostFibers, mostOfAll] = [0, 0];
    // Every fifth of a second from the ninth step on, where the most is on the hook, and a look at each step before.
    const late_s = partOf(8).start_s;
    const moments = [...timeline.parts.map(({ end_s }) => end_s), ...Array.from({ length: Math.ceil((timeline.total_s - late_s) * 5) + 1 }, (_, i) => Math.min(timeline.total_s, late_s + i / 5))];
    for (const time_s of moments) {
      show(time_s);
      let [fibers, others] = [0, nymph.armature.mesh.indices.length / 3];
      drawn.forEach((layer, i) => {
        if (layers[i]!.kind === "tools") return;
        const sets = setsOf(layers[i]!, layer);
        const pairs = new Set(sets.map(({ geometry }) => geometry.getIndex()!));
        fibers += sets.filter(isDrawn).reduce((sum, mesh) => sum + wholeOf(mesh), 0);
        others += meshesOf(layer).filter((mesh) => isDrawn(mesh) && !pairs.has(mesh.geometry.getIndex()!)).reduce((sum, mesh) => sum + trianglesOf(mesh), 0);
      });
      [mostFibers, mostOfAll] = [Math.max(mostFibers, fibers), Math.max(mostOfAll, fibers + others)];
    }
    expect(mostFibers).toBeLessThanOrEqual(90_000);
    expect(mostFibers).toBeGreaterThan(75_000);
    expect(mostOfAll).toBeLessThanOrEqual(130_000);
    expect(mostOfAll).toBeGreaterThan(120_000);
  });
});
