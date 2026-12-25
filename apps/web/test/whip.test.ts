/**
 * The whip finish as the app draws it, with what goes down under it: its turns
 * are drawn as any thread is, but from inside too, and from its first moment on
 * the legs of the wing case and the herl beside it follow them. Where the
 * fibers are is the geometry package's, and tested there. What the fly is like
 * before the whip finish is in wingCase.test.ts, and the loose end the thread
 * starts with in threadEnd.test.ts.
 */
import { pressedByTurns, WING_DONE, wingCaseAt, type FiberBundle } from "@hnyta/geometry";
import { DoubleSide, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { initialPlay, progressAt, revealAt, segmentsFor } from "../src/play";
import { makeBody } from "../src/scene/BodyMesh";
import type { Drawn } from "../src/scene/drawn";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { ROUNDED_THREAD_FINISH, THREAD_FINISH } from "../src/scene/look";
import { whipPoseOf } from "../src/scene/poses";
import { scenePatternOf, type ScenePattern } from "../src/scene/sceneArmature";
import { stripsOf } from "../src/scene/strips";
import { makeThread } from "../src/scene/ThreadMesh";
import { makeWingCase } from "../src/scene/WingCaseMesh";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import { bodyParts, wingParts, type Drawable } from "./bodyParts";

/** The nymph's own steps as far as its whip finish: the head cement on it is another step's, and is refused where these tests leave the whip finish out. */
const STEPS = fromTips(nymphJson).steps.filter(({ op }) => op !== "head_cement");

type Steps = readonly { readonly id: string; readonly op: string; readonly params: object }[];
/** The nymph with these steps, as the scene draws it. */
const sceneOf = (steps: Steps): ScenePattern => {
  const content = loadContent(armaturesJson, materialsJson, { "nymph.json": { ...nymphJson, steps } });
  const [entry] = content.patterns;
  if (!entry?.ok) throw new Error("the nymph loads");
  return scenePatternOf(entry, content.materials);
};
const nymph = sceneOf(STEPS);
const { layers, timeline, steps } = nymph;
const layerOf = <K extends SceneLayer["kind"]>(kind: K, step: number, from = nymph) => from.layers.find((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind && layer.step === step)!;
/** Steps 10, 11 and 12 of the nymph: the herl, the wing case, and the whip finish. */
const [herl, wing, turns] = [layerOf("body", 9), layerOf("wing_case", 10), layerOf("thread", 11)];
const whipOf = ({ steps }: ScenePattern, at: number) => {
  const outcome = steps[at];
  if (outcome?.status !== "built" || outcome.kind !== "whip") throw new Error(`step ${at + 1} is a whip finish`);
  return outcome;
};
const built = whipOf(nymph, 11);
const case_ = steps[10]!;
if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's eleventh step is its wing case");
const { wingCase } = case_;

/** Where the fibers of the thorax are drawn, and those of the wing case. */
const herlOf = (drawn: Pick<Drawn, "mesh">) => bodyParts(drawn, herl).wound[0].geometry.getAttribute("position").array as Float32Array;
const legsOf = ({ mesh }: Pick<Drawn, "mesh">) => wingParts({ mesh })[0]!.geometry.getAttribute("position").array as Float32Array;
const stripsFor = (bundle: FiberBundle) => stripsOf(bundle, wing.fibers.ramp).positions;
/** Whether two buffers hold the same bytes. Comparing them number by number takes much longer. */
const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
/** The furthest any point goes from one place to another. */
const furthest = (a: Float32Array, b: Float32Array): number => {
  let most = 0;
  for (let v = 0; v < a.length; v += 3) most = Math.max(most, Math.hypot(a[v]! - b[v]!, a[v + 1]! - b[v + 1]!, a[v + 2]! - b[v + 2]!));
  return most;
};
const swept = { fold: 1, tie: 1, set: 1 };

describe("the turns of a whip finish made ready to draw", () => {
  it("are drawn as far as they are wound, all five faces of every piece, and from inside too, as a plain ribbon is, whose far turns are seen past its edges", () => {
    const drawn = makeThread(turns);
    const { geometry, material } = drawn.mesh;
    const { wrap } = turns;
    expect(wrap).toBe(built.whip.geometry);
    expect(wrap.vertexCount / wrap.sectionCount).toBe(6);
    expect(material.side).toBe(DoubleSide);
    const base = makeThread(layerOf("thread", 2));
    expect(base.mesh.material.side).toBe(DoubleSide);
    drawn.show({ wind: 0 });
    expect(drawn.mesh.visible).toBe(false);
    for (const wind of [0.1, 0.5, 0.77, 1]) {
      drawn.show({ wind });
      expect(drawn.mesh.visible).toBe(true);
      expect(geometry.drawRange).toEqual({ start: 0, count: 30 * segmentsFor(wrap.u, wrap.sectionCount, wind, 6) });
    }
    expect(geometry.drawRange.count).toBe(wrap.indices.length);
    // It has no loose end: that is the first thread's. What goes with it is the faces over its two ends.
    expect(drawn.mesh.children).toHaveLength(1);
    for (const { dispose } of [drawn, base]) dispose();
  });

  it("have a softer finish than a flat ribbon, whose turns have no shape for the light to show", () => {
    const [drawn, base] = [makeThread(turns), makeThread(layerOf("thread", 2))];
    expect([drawn.mesh.material.roughness, drawn.mesh.material.metalness]).toEqual([ROUNDED_THREAD_FINISH.roughness, 0]);
    expect(base.mesh.material.roughness).toBe(THREAD_FINISH.roughness);
    expect(ROUNDED_THREAD_FINISH.roughness).toBeLessThan(THREAD_FINISH.roughness);
    expect(drawn.mesh.material.color.equals(base.mesh.material.color)).toBe(true);
    for (const { dispose } of [drawn, base]) dispose();
  });

  it("are closed at both ends while they are wound, by a face with the thread's own corners there, that looks out of the thread. Once they are all on there is none, and a flat ribbon has none at all", () => {
    const { wrap } = turns;
    const drawn = makeThread(turns);
    const faces = (drawn.mesh.children as Drawable[])[0]!;
    const of = (name: string, face: 0 | 1) => Array.from({ length: 6 }, (_, v) => Array.from(faces.geometry.getAttribute(name).array.slice(3 * (6 * face + v), 3 * (6 * face + v + 1))) as [number, number, number]);
    const cornersOf = (section: number) => Array.from({ length: 6 }, (_, v) => Array.from(wrap.positions.slice(3 * (6 * section + v), 3 * (6 * section + v + 1))));
    const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i]!, 0);
    const less = (a: readonly number[], b: readonly number[]) => a.map((value, i) => value - b[i]!);
    const cross = ([a, b, c]: readonly number[], [d, e, f]: readonly number[]) => [b! * f! - c! * e!, c! * d! - a! * f!, a! * e! - b! * d!];
    const index = Array.from(faces.geometry.getIndex()!.array);
    for (const wind of [0.01, 0.33, 0.8]) {
      drawn.show({ wind });
      expect(faces.visible).toBe(true);
      expect(of("position", 0)).toEqual(cornersOf(0));
      // Between the two cross-sections it has got to, as far as it has.
      const section = segmentsFor(wrap.u, wrap.sectionCount, wind, 6) - 1;
      const share = (wind - wrap.u[6 * section]!) / (wrap.u[6 * (section + 1)]! - wrap.u[6 * section]!);
      const [from, to] = [cornersOf(section), cornersOf(section + 1)];
      of("position", 1).forEach((corner, v) => corner.forEach((at, axis) => expect(at).toBeCloseTo(from[v]![axis]! + share * (to[v]![axis]! - from[v]![axis]!), 5)));
      // The first looks back, against the winding, and the other on, with it, and each triangle is seen from that side.
      for (const [face, way] of [[0, less(cornersOf(0)[2]!, cornersOf(1)[2]!)], [1, less(to[2]!, from[2]!)]] as const) {
        const [at, looks] = [of("position", face), of("normal", face)];
        for (const n of looks) expect(dot(n, way) / Math.hypot(...way)).toBeGreaterThan(0.99);
        const mine = index.filter((v) => Math.floor(v / 6) === face).map((v) => v - 6 * face);
        expect(mine).toHaveLength(12);
        for (let i = 0; i < 12; i += 3) {
          const [a, b, c] = [at[mine[i]!]!, at[mine[i + 1]!]!, at[mine[i + 2]!]!];
          expect(dot(cross(less(b, a), less(c, a)), looks[0]!)).toBeGreaterThan(0);
        }
      }
    }
    for (const wind of [0, 1]) {
      drawn.show({ wind });
      expect(faces.visible, `${wind}`).toBe(false);
    }
    expect(faces.material).toBe(drawn.mesh.material);
    // No shader line ever cuts them.
    expect(Array.from(faces.geometry.getAttribute("u").array)).toEqual(new Array(12).fill(0));
    let freed = 0;
    faces.geometry.addEventListener("dispose", () => freed++);
    drawn.dispose();
    expect(freed).toBe(1);
    const flat = sceneOf(STEPS.slice(0, 3));
    const { start, ...without } = layerOf("thread", 2, flat);
    expect(start).toBeDefined();
    const plain = makeThread(without);
    expect(plain.mesh.children).toEqual([]);
    plain.dispose();
  });

  it("are cut a pixel further on than a flat ribbon is, so that no pinhole is left between the cut and the face over it", () => {
    const [rounded, flat] = [turns, layerOf("thread", 2)].map((layer) => {
      const drawn = makeThread(layer);
      const shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
      drawn.mesh.material.onBeforeCompile(shaders as never, undefined as never);
      drawn.dispose();
      return shaders.fragmentShader.split("\n").find((line) => line.includes("> p"))!.trim();
    });
    expect([rounded, flat]).toEqual(["if (vU - fwidth(vU) > p) discard;", "if (vU > p) discard;"]);
  });

  it("carry the ring that marks a station where they are wound, as high as the surface they leave", () => {
    const drawn = makeThread(turns);
    const [front, rear] = built.whip.band_mm;
    // The first turn is the one at the rear. The last goes on in front of the band, over the bead's rim.
    const [first, last] = [rear - 0.05, front - 0.15];
    expect([first, last].map((x_mm) => drawn.reachAt(x_mm, { wind: 0.25 }))).toEqual([turns.radiusAt(first), 0]);
    expect([first, last].map((x_mm) => drawn.reachAt(x_mm, { wind: 1 }))).toEqual([turns.radiusAt(first), turns.radiusAt(last)]);
    expect(turns.radiusAt(first)).toBeCloseTo(1.2235, 3);
    for (const x_mm of [front - 0.25, rear + 0.15]) expect(drawn.reachAt(x_mm, { wind: 1 })).toBe(0);
    drawn.dispose();
  });
});

describe("the legs under a whip finish", () => {
  it("are the wing case's, which goes on drawing them: it knows the step that holds them, and gives them with so much of the turns on", () => {
    expect(built.holds).toBe(10);
    expect(wing.changedBy).toEqual([11]);
    for (const wind of [0.1, 0.4, 1]) {
      const [held, made] = [wing.at(WING_DONE, wind), wingCaseAt(wingCase, WING_DONE, { by: built.whip, wound: 4 * wind })];
      expect(same(held.fibers.barbs.positions, made.fibers.barbs.positions) && same(held.fibers.barbules.positions, made.fibers.barbules.positions), `${wind}`).toBe(true);
    }
    // Without a word of the turns, or with none of them on, they are as they were swept.
    for (const held of [undefined, 0]) expect(same(wing.at(WING_DONE, held).fibers.barbs.positions, wingCase.fibers.barbs.positions)).toBe(true);
  });

  it("go down as the turns come on and up again when the tying goes back, and each pose is asked for once", () => {
    const asked: (readonly [sweep: number, held: number | undefined])[] = [];
    const drawn = makeWingCase({ ...wing, at: (pose, held) => (asked.push([pose.sweep, held]), wing.at(pose, held)) });
    const at = (wind?: number) => {
      for (let i = 0; i < 3; i++) drawn.show(swept, ...(wind === undefined ? [] : [{ wind }]));
      return legsOf(drawn);
    };
    const free = stripsFor(wingCase.fibers);
    expect(same(at(), free) && same(at(0), free)).toBe(true);
    expect(asked).toEqual([]);
    for (const wind of [0.1, 1, 0.3]) expect(same(at(wind), stripsFor(wing.at(WING_DONE, wind).fibers)), `${wind}`).toBe(true);
    expect(same(at(0), free)).toBe(true);
    expect(asked).toEqual([[1, 0.1], [1, 1], [1, 0.3], [1, 0]]);
    // A move that a later step leaves out is done.
    expect([whipPoseOf({}), whipPoseOf({ wind: 0.4 })]).toEqual([1, 0.4]);
    drawn.dispose();
  });

  it("are left alone where no whip finish holds them", () => {
    const without = sceneOf(STEPS.filter(({ op }) => op !== "whip_finish"));
    const alone = layerOf("wing_case", 10, without);
    expect(alone).not.toHaveProperty("changedBy");
    expect(same(alone.at(WING_DONE, 1).fibers.barbs.positions, wingCase.fibers.barbs.positions)).toBe(true);
  });
});

describe("the herl beside a whip finish", () => {
  const [, byCase, byWhip] = herl.presses!;

  it("goes on from where the wing case left it, hardly moved, as its own tie-off holds it down there already, and finished it is what the runner made", () => {
    // Its own step is the first of them, for the turns that tie it off.
    expect(herl.changedBy).toEqual([9, 10, 11]);
    expect(herl.presses).toHaveLength(3);
    expect(byWhip!.poseOf({ wind: 0.4 })).toEqual([0.4]);
    const left = byCase!.at(1, 1);
    for (const wind of [0.05, 0.6]) {
      const [laid, made] = [byWhip!.at(wind), pressedByTurns(built.whip, left, 4 * wind)];
      expect(same(laid.barbules.positions, made.barbules.positions), `${wind}`).toBe(true);
      expect(furthest(laid.barbules.positions, left.barbules.positions), `${wind}`).toBeLessThan(0.02);
    }
    const [end, runners] = [byWhip!.at(1), built.presses[0]!];
    expect(runners.step).toBe(9);
    expect(same(end.barbules.positions, runners.fibers.barbules.positions) && same(end.barbs.positions, runners.fibers.barbs.positions)).toBe(true);
    // The finished one is made once.
    expect(byWhip!.at(1)).toBe(end);
  });

  it("follows its own tie-off and then the last of its two later steps that has begun, there and back, and is moved once for each pose", () => {
    let moved = 0;
    const counted = herl.presses!.map((press) => ({ ...press, at: (...moves: readonly number[]) => (moved++, press.at(...moves)) }));
    const drawn = makeBody({ ...herl, presses: counted });
    const at = (tie: number, ...later: readonly Record<string, number>[]) => {
      for (let i = 0; i < 3; i++) drawn.show({ grow: 1, tie, trim: 0 }, { grow: 1, tie, trim: 0 }, ...later);
      return herlOf(drawn);
    };
    const wound = stripsOf(herl.fibers.bundle, herl.fibers.ramp).positions;
    const pressed = (by: number, ...moves: readonly number[]) => stripsOf(herl.presses![by]!.at(...moves), herl.fibers.ramp).positions;
    const none = { fold: 0, tie: 0, set: 0 };
    // Its layer is told how far its own step is, as it is told of a later one. Grown and not yet tied off it is as it was wound, and is not moved.
    expect(same(at(0, none, { wind: 0 }), wound)).toBe(true);
    expect(moved).toBe(0);
    expect(same(at(0.5, none, { wind: 0 }), pressed(0, 0.5))).toBe(true);
    expect(same(at(1, none, { wind: 0 }), pressed(0, 1))).toBe(true);
    expect(same(at(1, { fold: 0.8, tie: 0, set: 0 }, { wind: 0 }), pressed(1, 0.8, 0))).toBe(true);
    expect(same(at(1, swept, { wind: 0 }), pressed(1, 1, 1))).toBe(true);
    expect(same(at(1, swept, { wind: 0.3 }), pressed(2, 0.3))).toBe(true);
    expect(same(at(1, swept, { wind: 1 }), pressed(2, 1))).toBe(true);
    expect(moved).toBe(6);
    // Back: to where the case has it, to how it was tied off, and to how it was wound.
    expect(same(at(1, swept, { wind: 0 }), pressed(1, 1, 1))).toBe(true);
    expect(same(at(1, none, { wind: 0 }), pressed(0, 1))).toBe(true);
    expect(same(at(0, none, { wind: 0 }), wound)).toBe(true);
    expect(moved).toBe(8);
    drawn.dispose();
  });

  it("is pressed by the whip finish alone where there is no wing case, and by each of two whip finishes from where the one before left it", () => {
    const own = STEPS.filter(({ id }) => !["wingcase_tiein", "wingcase"].includes(id));
    const last = own.at(-1)!;
    const scene = sceneOf([...own, { ...last, id: "again", params: { ...last.params, turns: 6 } }]);
    const [body, first, second] = [layerOf("body", 8, scene), whipOf(scene, 9), whipOf(scene, 10)];
    expect(body.changedBy).toEqual([8, 9, 10]);
    const left = pressedByTurns(first.whip, body.presses![0]!.at(1), 4);
    expect(same(body.presses![1]!.at(1).barbules.positions, left.barbules.positions)).toBe(true);
    expect(same(body.presses![2]!.at(0.5).barbules.positions, pressedByTurns(second.whip, left, 3).barbules.positions)).toBe(true);
    expect(same(body.presses![2]!.at(1).barbules.positions, second.presses[0]!.fibers.barbules.positions)).toBe(true);
  });

  it("is the abdomen's fibers just as well, once the rib has laid them down: a whip finish wound over them goes on from the rib", () => {
    const scene = sceneOf([...STEPS.slice(0, 7), { id: "whip", op: "whip_finish", params: { station: 0.7, turns: 4 } }]);
    const [body, whip, rib] = [layerOf("body", 5, scene), whipOf(scene, 7), scene.steps[6]!];
    if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the nymph's seventh step is its rib");
    expect(body.changedBy).toEqual([5, 6, 7]);
    expect(whip.holds).toBeUndefined();
    const left = rib.presses[0]!.fibers;
    expect(same(body.presses![2]!.at(0.5).barbules.positions, pressedByTurns(whip.whip, left, 2).barbules.positions)).toBe(true);
    // Here, away from the turns that tie the body off, it lays the fibers down that stand up.
    expect(furthest(body.presses![2]!.at(0.5).barbules.positions, left.barbules.positions)).toBeGreaterThan(0.2);
    expect(same(body.presses![2]!.at(1).barbs.positions, whip.presses[0]!.fibers.barbs.positions)).toBe(true);
  });

  it("follows a rib alone where a wing case is folded over the same body after it, a known limit, and its own tie-off and the whip finish all the same", () => {
    const over = { id: "over_herl", op: "rib_helix", params: { material: "copper_wire_small", from: 0.4, to: 0.1, turns: 3 } };
    const scene = sceneOf([...STEPS.slice(0, 10), over, ...STEPS.slice(10)]);
    const [body, rib, folded] = [layerOf("body", 9, scene), scene.steps[10]!, scene.steps[11]!];
    if (rib.status !== "built" || rib.kind !== "rib" || folded.status !== "built" || folded.kind !== "wing_case") throw new Error("the rib and the wing case should be built");
    expect([rib, folded].map(({ presses }) => presses.some(({ step }) => step === 9))).toEqual([true, true]);
    expect(body.changedBy).toEqual([9, 10, 12]);
    expect(body.presses).toHaveLength(3);
  });
});

describe("the fly as its whip finish is played", () => {
  const drawn = playLayers(layers, timeline, null);
  const { start_s, end_s } = timeline.parts[11]!;
  const showAt = (time_s: number) => {
    showLayers(drawn, revealAt(timeline, progressAt(timeline, time_s)));
    return [herlOf(drawn[layers.indexOf(herl)]!), legsOf(drawn[layers.indexOf(wing)]!)] as const;
  };

  it("nothing of the herl or the legs moves between the end of the wing case and the first turn, and none of it jumps as that begins", () => {
    const before = showAt(timeline.parts[10]!.end_s).map((at) => at.slice()) as [Float32Array, Float32Array];
    for (const time_s of [timeline.parts[10]!.end_s + 0.3, start_s]) showAt(time_s).forEach((at, k) => expect(same(at, before[k]!)).toBe(true));
    // A thousandth of a second on, no point has gone further than a hundredth of a millimetre.
    showAt(start_s + 0.001).forEach((at, k) => expect(furthest(at, before[k]!)).toBeLessThan(0.01));
    // And half way the legs have, while the herl stays where the turns that tie the thorax off hold it.
    const [ofHerl, ofLegs] = showAt((start_s + end_s) / 2);
    expect(furthest(ofLegs, before[1])).toBeGreaterThan(0.2);
    expect(furthest(ofHerl, before[0])).toBeLessThan(0.02);
  });

  it("from one frame to the next, a sixtieth of a second on, no leg goes further than 0.09 mm", () => {
    // While the turns are wound, and not over the whole step: the tool is taken up before that, and the thread cut after it.
    const { stretches } = timeline.parts[11]!;
    const at = stretches.findIndex(({ move }) => move === "wind");
    const from_s = stretches.slice(0, at).reduce((sum, { duration_s }) => sum + duration_s, start_s);
    const { duration_s } = stretches[at]!;
    expect(duration_s).toBeLessThan(0.7 * (end_s - start_s));
    /** Where the middles of the legs are. */
    const legsAt = (time_s: number) => wing.at(WING_DONE, Math.min(1, (time_s - from_s) / duration_s)).fibers.barbs.positions;
    let before = legsAt(from_s);
    let most = 0;
    for (let time_s = from_s + 1 / 60; time_s < from_s + duration_s; time_s += 1 / 60) {
      const now = legsAt(time_s);
      most = Math.max(most, furthest(before, now));
      before = now;
    }
    // The first turn takes all of them down. While each turn took some, it was 0.05 mm.
    expect(most).toBeLessThan(0.09);
    expect(most).toBeGreaterThan(0.05);
  });

  it("is finished at once when that is the first thing shown, as with reduced motion: the legs held, the herl down, and all the turns on", () => {
    const fresh = playLayers(layers, timeline, null);
    showLayers(fresh, revealAt(timeline, initialPlay(true).progress));
    const [ofHerl, ofWing, ofTurns] = [herl, wing, turns].map((layer) => fresh[layers.indexOf(layer)]!) as [(typeof fresh)[number], (typeof fresh)[number], (typeof fresh)[number]];
    expect(same(herlOf(ofHerl), stripsOf(built.presses[0]!.fibers, herl.fibers.ramp).positions)).toBe(true);
    expect(same(legsOf(ofWing), stripsFor(wingCaseAt(wingCase, WING_DONE, { by: built.whip, wound: 4 }).fibers))).toBe(true);
    expect((ofTurns.mesh as Drawable).geometry.drawRange.count).toBe(1200 * 3);
  });
});
