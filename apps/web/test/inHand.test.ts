/**
 * The thread in hand as it is played and drawn: when it is there, what the
 * steps' timeline does with it, how wide it is on a screen, where it fades, that
 * neither the view nor a tap knows of it, and what it goes through on the way:
 * nothing but what its step is just tying. Where it is, is the geometry
 * package's to say, and its inhand.test.ts holds that.
 */
import { AT_HAND_MM, buildArmature, freeThreadAt, HANGS_MM, type FiberSet, type FreeThread, type StepOutcome, type ThreadInHand, type Vec3 } from "@hnyta/geometry";
import { ArmatureLibraryFile, type Step } from "@hnyta/schema";
import { BufferGeometry, Mesh, Raycaster, ShaderLib, Vector3, type Intersection, type Material } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { CUT_FROM, initialPlay, isOn, nextPlay, notchFrom, progressAt, revealAt, timelineOf, type Move, type Reveal } from "../src/play";
import { addHand, makeHand, pointsOf, type DrawnHand, type HandUniforms, type SceneHand } from "../src/scene/InHandMesh";
import { playLayers, reachOf, showLayers, type SceneLayer } from "../src/scene/layers";
import { HAND_PT } from "../src/scene/look";
import { handPoseOf, ribPoseOf, strandPoseOf, whipPoseOf, wingPoseOf } from "../src/scene/poses";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { sceneBox } from "../src/scene/sceneBox";
import { surfaceReach } from "../src/scene/framing";
import { setXray } from "../src/scene/xray";

/** A pattern as the app opens it, with other steps where they are given. */
function open(json: typeof nymphJson | typeof francesJson, steps?: readonly unknown[]) {
  const content = loadContent(armaturesJson, materialsJson, { "fly.json": steps ? { ...json, steps } : json });
  const entry = content.patterns[0]!;
  if (!entry.ok) throw new Error(entry.issues.map(({ message }) => message).join());
  const scene = scenePatternOf(entry, content.materials);
  const hands = scene.layers.filter((layer): layer is SceneHand => layer.kind === "hand");
  /** How far a step is so many seconds in. */
  const revealsAt = (time_s: number) => {
    const reveals = revealAt(scene.timeline, progressAt(scene.timeline, time_s));
    return (step: number): Reveal => reveals[scene.timeline.parts.findIndex((part) => part.step === step)] ?? {};
  };
  /** The free thread so many seconds in, or nothing where there is none. */
  const freeAt = (time_s: number, hand: ThreadInHand = hands[0]!.hand): FreeThread | undefined => {
    const pose = handPoseOf(hand, revealsAt(time_s));
    return pose && freeThreadAt(hand, pose);
  };
  return { ...scene, hands, revealsAt, freeAt };
}
const [ptn, frances] = [open(nymphJson), open(francesJson)];
const { timeline, freeAt } = ptn;
const partOf = (step: number) => timeline.parts.find((part) => part.step === step - 1)!;
const movesOf = (steps: ReturnType<typeof open>["timeline"], step: number): readonly string[] => steps.parts.find((part) => part.step === step - 1)!.stretches.map(({ move }) => move);
/** When a move of a step begins and ends. */
const spanOf = (step: number, move: Move): readonly [from_s: number, to_s: number] => {
  const { stretches, start_s } = partOf(step);
  const at = stretches.findIndex((stretch) => stretch.move === move);
  if (at < 0) throw new Error(`step ${step} has no ${move}`);
  const from_s = stretches.slice(0, at).reduce((sum, { duration_s }) => sum + duration_s, start_s);
  return [from_s, from_s + stretches[at]!.duration_s];
};

describe("what the thread does between a step's own moves", () => {
  it("is taken up before turns and let hang after them, brought over what is tied off, taken ahead first where the way is long, and cut at the end", () => {
    expect(timeline.parts.map(({ step }) => movesOf(timeline, step + 1).join(" "))).toEqual([
      "slide",
      "wind nip push",
      "wind rest trim",
      "lay reach wind rest lift trim",
      "bring reach wind rest",
      "lay reach bind lead rest take grow over tie trim",
      "ahead take wind over tie break",
      "ahead reach wind rest",
      "lay reach wind rest",
      "lay reach bind loop lead rest twist take grow over tie trim",
      "part fold set over tie lift trim reach wind rest",
      "reach wind cut",
      "touch spread",
    ]);
    expect(frances.timeline.parts.map(({ step }) => movesOf(frances.timeline, step + 1).join(" "))).toEqual(["wind rest", "reach wind cut"]);
  });

  it("takes 9.9 s more of the nymph's, 93.5 in all: 0.3 to be taken up, 0.5 to hang, 0.9 to be cut, and the way ahead at the thread's own pace with a turn's time at either end", () => {
    const own = timelineOf(ptn.steps);
    expect([own.total_s, timeline.total_s]).toEqual([expect.closeTo(83.59, 2), expect.closeTo(93.49, 2)]);
    const lengths = new Map(timeline.parts.flatMap(({ stretches }) => stretches.map(({ move, duration_s, turns, eased, notches }) => [move, [duration_s, turns, eased, notches]] as const)));
    expect([lengths.get("reach"), lengths.get("over"), lengths.get("rest"), lengths.get("cut")]).toEqual([[0.3, 0, true, 1], [0.3, 0, true, 1], [0.5, 0, true, 1], [0.9, 0, true, 1]]);
    // One turn ahead of the rib, and two ahead of the base for the thorax. The thorax's herls are bound from where the thread hangs then.
    const ways = timeline.parts.flatMap(({ step, stretches }) => stretches.filter(({ move }) => move === "ahead").map(({ duration_s, turns, eased, notches }) => [step, duration_s, turns, eased, notches]));
    expect(ways).toEqual([[6, expect.closeTo(3 / 5, 9), expect.closeTo(1, 5), false, undefined], [7, expect.closeTo(4 / 5, 9), expect.closeTo(2, 5), false, undefined]]);
  });

  it("has a word of its own for each, so that no part makes one move twice, also for a body with a way ahead and nothing to trim", () => {
    // The abdomen's fibers, tied in by a step of their own at its start.
    const steps = nymphJson.steps.slice(0, 5) as unknown as Step[];
    const abdomen = nymphJson.steps[5] as unknown as Extract<Step, { op: "fiber_wrap" }>;
    const bunch: Step = { id: "own", op: "tie_in", params: { material: abdomen.params.material, station: 1, count: 8, pointing: "rear" } };
    const short = open(nymphJson, [...steps, bunch, abdomen]);
    expect(movesOf(short.timeline, 7)).toEqual(["ahead", "grow", "over", "tie", "hang"]);
    for (const { stretches } of [...timeline.parts, ...frances.timeline.parts, ...short.timeline.parts]) expect(new Set(stretches.map(({ move }) => move)).size).toBe(stretches.length);
    // It hangs once it is done, and not before.
    const { end_s } = short.timeline.parts.at(-1)!;
    expect([short.freeAt(end_s)!.held, short.freeAt(end_s - 0.5)!.held]).toEqual([0, 1]);
  });

  it("is one press of an arrow key each, but for the way ahead, which has one for each turn", () => {
    const notchesOf = (step: number, move: Move): number => {
      const [from_s, to_s] = spanOf(step, move);
      let [at, many] = [progressAt(timeline, from_s), 0];
      for (; at < progressAt(timeline, to_s) - 1e-9; many++) at = notchFrom(timeline, at, 1);
      return many;
    };
    expect([notchesOf(4, "reach"), notchesOf(4, "rest"), notchesOf(6, "over"), notchesOf(12, "cut"), notchesOf(7, "ahead"), notchesOf(8, "ahead"), notchesOf(4, "lay")]).toEqual([1, 1, 1, 1, 1, 2, 10]);
  });
});

describe("when it is there", () => {
  it("from the first turn of the thread to its cut, and at no other moment", () => {
    const [first] = spanOf(3, "wind");
    const [cut, over] = spanOf(12, "cut");
    for (const time_s of [0, 1, partOf(2).end_s, first]) expect(freeAt(time_s), `${time_s} s`).toBeUndefined();
    expect(freeAt(first + 0.01)).toMatchObject({ held: 1, long_mm: AT_HAND_MM });
    for (let time_s = first + 0.01; time_s < cut; time_s += 0.05) expect(freeAt(time_s)?.gone, `${time_s} s`).toBe(0);
    // It is let hang first, falls, and is gone.
    const cutAt = (share: number) => freeAt(cut + share * (over - cut))!;
    expect([cutAt(0.4).gone, cutAt(0.4).at[0]]).toEqual([0, expect.closeTo(2.72, 1)]);
    expect(CUT_FROM).toBe(0.4);
    expect(cutAt(0.7).gone).toBeGreaterThan(0);
    for (const time_s of [over, partOf(13).start_s + 1, timeline.total_s]) expect(freeAt(time_s)!.gone, `${time_s} s`).toBe(1);
  });

  it("hangs still at the end of every step from the third to the eleventh, where reduced motion stops, and while anything else is brought, taken up, wound, parted, folded, set or broken", () => {
    let state = initialPlay(true);
    const stops: number[] = [];
    for (let i = 0; i < 13; i++) {
      state = nextPlay(state, { type: "step", way: -1, timeline, reducedMotion: true });
      stops.push(state.progress * timeline.total_s);
    }
    const at = stops.reverse().slice(2, 11).map((time_s) => freeAt(time_s)!);
    expect(at.map(({ held, long_mm }) => [held, long_mm])).toEqual(Array(9).fill([0, HANGS_MM]));
    expect(at.map(({ at: [x] }) => Number(x.toFixed(2)))).toEqual([6.95, 11.44, 9.95, 5.4, 4.49, 5.8, 2.6, 2.9, 2.69]);
    for (const [step, move] of [[4, "lay"], [5, "bring"], [6, "lay"], [6, "take"], [6, "grow"], [7, "take"], [9, "lay"], [10, "grow"], [11, "part"], [11, "fold"], [11, "set"]] as const) {
      const [from_s, to_s] = spanOf(step, move);
      for (const share of [0.01, 0.5, 0.99]) expect(freeAt(from_s + share * (to_s - from_s)), `step ${step}, ${move}`).toEqual(freeAt(from_s));
      expect(freeAt(from_s)!.held).toBe(0);
    }
    // While the rib is wound it hangs too, and leans out of the wire's way: that goes round behind it.
    const [from_s, to_s] = spanOf(7, "wind");
    for (const share of [0.01, 0.5, 0.99]) expect(freeAt(from_s + share * (to_s - from_s)), `the rib, ${share}`).toMatchObject({ held: 0, long_mm: HANGS_MM, at: freeAt(from_s)!.at });
  });

  it("is let hang in the first half of what comes after a tie: the trimming, the wire breaking, the ends being lifted", () => {
    for (const [step, move] of [[6, "trim"], [7, "break"], [10, "trim"], [11, "lift"]] as const) {
      const [from_s, to_s] = spanOf(step, move);
      expect([freeAt(from_s)!.held, freeAt((from_s + to_s) / 2)!.held], `step ${step}`).toEqual([1, 0]);
    }
  });

  it("goes round with the turns: where they are drawn to, the thread leaves them", () => {
    const layer = ptn.layers.find(({ kind }) => kind === "thread") as Extract<SceneLayer, { kind: "thread" }>;
    const [from_s, to_s] = spanOf(3, "wind");
    for (const share of [0.1, 0.35, 0.8]) {
      const { at } = freeAt(from_s + share * (to_s - from_s))!;
      // Between the two cross-sections that the thread is cut between, on the straight line from the middle of the one to that of the other.
      const section = Math.floor(layer.wrap.u.findIndex((u) => u >= share) / 2);
      const [before, after] = [section - 1, section].map((k) => new Vector3(...[0, 1, 2].map((axis) => (layer.wrap.positions[6 * k + axis]! + layer.wrap.positions[6 * k + 3 + axis]!) / 2)));
      const place = new Vector3(...at);
      expect(place.distanceTo(before!) + place.distanceTo(after!)).toBeCloseTo(before!.distanceTo(after!), 5);
    }
  });
});

describe("how it is drawn", () => {
  const layer = ptn.hands[0]!;
  const at = (step: number, move: Move, share: number): DrawnHand => {
    const drawn = makeHand(layer);
    const [from_s, to_s] = spanOf(step, move);
    const reveals = ptn.revealsAt(from_s + share * (to_s - from_s));
    const [own, ...later] = [layer.step, ...layer.changedBy].map(reveals);
    drawn.show(own!, ...later);
    return drawn;
  };
  const seen = ({ mesh, free }: DrawnHand) => [mesh.visible, mesh.visible && free.visible];

  it("is one layer after all the steps', in the thread's own colour, of the step that starts it, told of every later one that winds it", () => {
    expect(ptn.layers.at(-1)).toBe(layer);
    expect(layer).toMatchObject({ step: 2, changedBy: [3, 4, 5, 6, 7, 8, 9, 10, 11], color: "#3d2817" });
    expect(frances.hands).toHaveLength(1);
    expect(frances.hands[0]).toMatchObject({ step: 0, changedBy: [8], color: "#b3141b", ways: [] });
    const { laid, free } = makeHand(layer);
    for (const { material } of [laid, free]) expect(`#${material.color.getHexString()}`).toBe("#3d2817");
  });

  it("is hidden on the bare hook and until its first turn, and gone on the finished fly, where what it laid stays", () => {
    const drawn = makeHand(layer);
    const show = (time_s: number) => {
      const [own, ...later] = [layer.step, ...layer.changedBy].map(ptn.revealsAt(time_s));
      drawn.show(own!, ...later);
      return seen(drawn);
    };
    expect([0, partOf(2).end_s, spanOf(3, "wind")[0]].map(show)).toEqual([[false, false], [false, false], [false, false]]);
    expect(show(spanOf(3, "wind")[0] + 0.1)).toEqual([true, true]);
    expect(drawn.laid.geometry.drawRange.count).toBe(0);
    expect(show(timeline.total_s)).toEqual([true, false]);
    expect(drawn.laid.geometry.drawRange.count).toBe(drawn.laid.geometry.getIndex()!.count);
  });

  it("lays the way ahead as the thread goes along it", () => {
    const whole = layer.hand.pieces.filter(({ kind }) => kind === "ahead")[1]!;
    const n = layer.hand.pieces.indexOf(whole);
    const uniformOf = ({ laid }: DrawnHand): number => {
      const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
      laid.material.onBeforeCompile(shaders as never, undefined as never);
      return (shaders.uniforms.p as { value: number }).value;
    };
    // Its 2 turns, with the time of one before them and one after.
    for (const share of [0.3, 0.5, 0.7]) {
      const drawn = at(8, "ahead", share);
      expect(drawn.laid.geometry.drawRange.count).toBe(whole.laidTo);
      expect(uniformOf(drawn)).toBeCloseTo(n + (share * 4 - 1) / 2, 4);
    }
  });

  it("is a strip of 14 points that starts where the thread leaves the hook, closer together where it fades, and where it hangs is solid all the way out of the picture", () => {
    const drawn = at(6, "grow", 0.5);
    const { position, normal, aside } = drawn.free.geometry.attributes;
    expect([position!.count, drawn.free.geometry.getIndex()!.count / 3]).toEqual([28, 26]);
    const free = freeAt(spanOf(6, "grow")[0])!;
    expect([0, 1, 2].map((axis) => position!.array[axis])).toEqual(free.at.map((value) => expect.closeTo(value, 5)));
    expect([0, 1, 2].map((axis) => normal!.array[axis])).toEqual(free.way.map((value) => expect.closeTo(value, 5)));
    expect([aside!.getX(0), aside!.getX(1)]).toEqual([-1, 1]);
    const [hanging, held, falling] = [pointsOf({ long_mm: HANGS_MM, gone: 0 }), pointsOf({ long_mm: AT_HAND_MM, gone: 0 }), pointsOf({ long_mm: HANGS_MM, gone: 0.5 })];
    for (const points of [hanging, held]) {
      expect(points[0]).toEqual([0, 1]);
      points.slice(1).forEach(([along_mm], k) => expect(along_mm).toBeGreaterThan(points[k]![0]));
    }
    expect([hanging.at(-1), held.at(-1)]).toEqual([[HANGS_MM, 0], [expect.closeTo(AT_HAND_MM, 9), 0]]);
    // The furthest that a view shows of it under the hook, zoomed right out in a tall narrow window, is 157 mm.
    expect(hanging.filter(([along_mm]) => along_mm < 157.2).every(([, solid]) => solid === 1)).toBe(true);
    expect(hanging.at(-2)![0]).toBeGreaterThan(157);
    expect(held.filter(([along_mm]) => along_mm <= AT_HAND_MM - 1.2).every(([, solid]) => solid === 1)).toBe(true);
    expect(falling.slice(0, -1).every(([, solid]) => Math.abs(solid - 0.4) < 1e-9)).toBe(true);
    expect(pointsOf({ long_mm: 0.5, gone: 0 }).at(-1)).toEqual([expect.closeTo(0.5, 9), 0]);
  });

  it("is a point and a half wide on any screen, and as wide as the thread is where that is more: from 22 points to a millimetre on", () => {
    const uniforms: HandUniforms = { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: layer.hand.radius_mm } };
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addHand(shaders, uniforms);
    expect(HAND_PT).toBe(1.5);
    expect(shaders.vertexShader).toContain("aside.x * max(radius_mm, 0.7500 * dpr * max(vDeep, 1e-4) / pixels)");
    expect(Object.keys(shaders.uniforms).sort()).toEqual(["away", "dpr", "pixels", "radius_mm"]);
    expect(HAND_PT / (2 * layer.hand.radius_mm)).toBeCloseTo(22.2, 1);
    // It is told how large a pixel is, and how far the camera is, just before it is drawn.
    const drawn = at(6, "grow", 0.5);
    const made: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    drawn.free.material.onBeforeCompile(made as never, undefined as never);
    const camera = { projectionMatrix: { elements: [0, 0, 0, 0, 2] .concat(2) }, matrixWorldInverse: drawn.free.matrixWorld.clone().makeTranslation(0, 0, -40) };
    drawn.free.onBeforeRender({ getDrawingBufferSize: (size: { set: (x: number, y: number) => unknown }) => size.set(786, 372), getPixelRatio: () => 2 } as never, null as never, camera as never, null as never, null as never, null as never);
    const now = made.uniforms as unknown as HandUniforms;
    expect([now.pixels.value, now.dpr.value]).toEqual([372, 2]);
    expect(now.away.value).toBeCloseTo(40 - freeAt(spanOf(6, "grow")[0])!.at[2], 4);
  });

  it("fades where it comes at the eye and where it goes away from it, and not from the side, and is gone above the line of words at the foot of the view", () => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addHand(shaders, { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: 1 } });
    const smoothstep = (a: number, b: number, x: number): number => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const near = /smoothstep\(([\d.]+), ([\d.]+), asFar\) \* \(1\.0 - smoothstep\(([\d.]+), ([\d.]+), asFar\)\)/.exec(shaders.fragmentShader)!.slice(1).map(Number) as [number, number, number, number];
    const foot = /smoothstep\(([\d.]+) \* dpr, ([\d.]+) \* dpr, gl_FragCoord\.y\)/.exec(shaders.fragmentShader)!.slice(1).map(Number) as [number, number];
    /** How solid it is where it is so many times as far from the eye as where it leaves the hook. */
    const solidAt = (asFar: number): number => smoothstep(near[0], near[1], asFar) * (1 - smoothstep(near[2], near[3], asFar));
    expect([0.2, 0.7, 1, 1.35, 3].map(solidAt)).toEqual([0, 1, 1, 1, 0]);
    expect(solidAt(2)).toBeGreaterThan(0.3);
    expect(solidAt(2.5)).toBeLessThan(0.5);
    // The hint's line is 20.6 points tall with the room round it, and X-ray's 20.9 (app.css). Its letters begin a few points lower.
    expect(foot).toEqual([20, 30]);
  });

  it("is seen through in X-ray where it lies on the hook, and solid where it is free", () => {
    const drawn = at(6, "grow", 0.5);
    const kinds = () => [drawn.laid, drawn.free].map(({ material }) => (material as Material).type);
    setXray([drawn], true);
    expect(kinds()).toEqual(["MeshBasicMaterial", "MeshStandardMaterial"]);
    expect(seen(drawn)).toEqual([true, true]);
    setXray([drawn], false);
    expect(kinds()).toEqual(["MeshStandardMaterial", "MeshStandardMaterial"]);
  });

  it("is nothing to a tap, and nothing to the view: the fly is as large with it as without", () => {
    const drawn = at(6, "grow", 0.5);
    drawn.mesh.updateMatrixWorld(true);
    const { at: from, way } = freeAt(spanOf(6, "grow")[0])!;
    const target = new Vector3(from[0], from[1] + 3 * way[1], from[2] + 3 * way[2]);
    const ray = new Raycaster(target.clone().add(new Vector3(0, 0, -30)), new Vector3(0, 0, 1));
    expect(ray.intersectObject(drawn.mesh, true)).toEqual([]);
    // Nor is what lies on the hook, which what is under it takes: here the way ahead to the bead, over the lead.
    const laid = at(8, "reach", 0.5);
    laid.mesh.updateMatrixWorld(true);
    const { positions, vertexCount } = ptn.hands[0]!.ways[1]!.wrap;
    const near = Array.from({ length: vertexCount / 2 }, (_, k) => 2 * k).find((v) => positions[3 * v + 2]! < -0.62)!;
    const down = new Raycaster(new Vector3(positions[3 * near]! + 0.06, positions[3 * near + 1]!, -30), new Vector3(0, 0, 1));
    expect(down.intersectObject(laid.mesh, true)).toEqual([]);
    const would: Intersection[] = [];
    Mesh.prototype.raycast.call(laid.laid, down, would);
    expect(would.length).toBeGreaterThan(0);
    for (const { armature, layers, surface } of [ptn, frances]) {
      const without = layers.filter(({ kind }) => kind !== "hand");
      expect(without).toHaveLength(layers.length - 1);
      expect(sceneBox(armature, layers, surfaceReach(surface), 35)).toEqual(sceneBox(armature, without, surfaceReach(surface), 35));
    }
  });

  it("is what the focus ring goes round where a long way is all there is, as far as that is laid", () => {
    const drawn = playLayers(ptn.layers, timeline, null);
    const [from_s, to_s] = spanOf(8, "ahead");
    const reachAt = (time_s: number, x_mm: number) => {
      const reveals = revealAt(timeline, progressAt(timeline, time_s));
      return reachOf(drawn, reveals, x_mm);
    };
    // The lead is 0.62 mm from the axis there, and a turn of the way over it 0.65.
    expect(reachAt(from_s, 3)).toBeCloseTo(0.62, 6);
    expect(reachAt(from_s + 0.5 * (to_s - from_s), 3)).toBeCloseTo(0.62, 6);
    expect(reachAt(to_s, 3)).toBeCloseTo(0.65, 6);
    expect(reachAt(0, 3)).toBe(0);
  });

  it("lets go of all it made once it is no longer drawn", () => {
    const drawn = makeHand(layer);
    const gone: unknown[] = [];
    const parts = [drawn.laid, drawn.free].flatMap(({ geometry, material }) => [geometry, material]).concat(drawn.xray.glass.map(({ worn }) => worn) as never);
    for (const part of parts) (part as BufferGeometry).addEventListener("dispose", () => gone.push(part));
    drawn.dispose();
    expect(new Set(gone)).toEqual(new Set(parts));
    expect(parts).toHaveLength(5);
  });

  it("makes room for another thread: from its first step on the one before is no longer in hand", () => {
    const base = nymphJson.steps[2] as unknown as Step;
    const two = open(nymphJson, [base, { id: "red", op: "whip_finish", params: { material: "thread_8_0_red", station: 0.4 } }]);
    expect(two.hands.map(({ step, changedBy, color }) => [step, changedBy, color])).toEqual([[0, [1], "#3d2817"], [1, [], "#b3141b"]]);
    const drawn = playLayers(two.layers, two.timeline, null).slice(-2) as unknown as DrawnHand[];
    const seenAt = (time_s: number) => {
      showLayers(drawn as never, revealAt(two.timeline, progressAt(two.timeline, time_s)));
      return drawn.map(seen);
    };
    const [first, second] = two.timeline.parts;
    expect(seenAt(first!.end_s)).toEqual([[true, true], [false, false]]);
    expect(seenAt(second!.start_s + 1)).toEqual([[true, false], [true, true]]);
  });
});

/** The least distance of two straight pieces. */
function apart(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): number {
  const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (value: number): number => Math.min(1, Math.max(0, value));
  const [d1, d2, w] = [minus(q1, p1), minus(q2, p2), minus(p1, p2)];
  const [a, b, c, e, f] = [dot(d1, d1), dot(d1, d2), dot(d1, w), dot(d2, d2), dot(d2, w)];
  const flat = a * e - b * b;
  let s = flat > 1e-12 ? unit((b * f - c * e) / flat) : 0;
  let t = e > 1e-12 ? (b * s + f) / e : 0;
  if (t < 0 || t > 1) {
    t = unit(t);
    s = unit((b * t - c) / a);
  }
  return Math.hypot(...[0, 1, 2].map((axis) => w[axis]! + s * d1[axis]! - t * d2[axis]!));
}

describe("it goes through nothing", () => {
  const ON_SHANK = "tail on the shank";
  /** The same of the wing case's bunch, which lies bound along the whole thorax, and the point of each of its fibers where the turns end: of its tips first, and then of its butts. */
  const BUNCH_ON_SHANK = "bunch on the shank";
  const bunch = ptn.steps[8]!;
  if (bunch.status !== "built" || bunch.kind !== "tie_in" || !bunch.tieIn.butts) throw new Error("the bunch is bound by its middle");
  const { leavesAt, fibers: tips, butts } = bunch.tieIn;
  const BEND_MM = buildArmature(ArmatureLibraryFile.parse(armaturesJson).armatures[nymphJson.armature.model]!, nymphJson.armature.size).tyingZone.length_mm;
  /** Whatever stands free of the hook in a moment, as lines of points with a radius for each, by name. */
  const thingsAt = (reveals: (step: number) => Reveal): readonly { readonly name: string; readonly step: number; readonly lines: readonly { readonly points: readonly Vec3[]; readonly radius_mm: (k: number) => number }[] }[] => {
    const ofFibers = ({ starts, positions, radii_mm, fiberCount }: FiberSet, by: Vec3 = [0, 0, 0]) =>
      Array.from({ length: fiberCount }, (_, fiber) => {
        const [from, to] = [starts[fiber]!, starts[fiber + 1]!];
        return { points: Array.from({ length: to - from }, (_none, k) => [0, 1, 2].map((axis) => positions[3 * (from + k) + axis]! + by[axis]!) as unknown as Vec3), radius_mm: (k: number) => radii_mm[from + k]! };
      });
    const ofWire = ({ positions, sides, sectionCount }: { readonly positions: Float32Array; readonly sides: number; readonly sectionCount: number }, first: number, by: Vec3 = [0, 0, 0]) => {
      const points = Array.from({ length: sectionCount - first }, (_, n) => [0, 1, 2].map((axis) => Array.from({ length: sides }, (_none, j) => positions[3 * ((first + n) * sides + j) + axis]!).reduce((sum, value) => sum + value, 0) / sides + by[axis]!) as unknown as Vec3);
      return [{ points, radius_mm: () => 0.075 }];
    };
    const held = (at: Vec3, laid = 1): Vec3 => [at[0] * (1 - laid), at[1] * (1 - laid), at[2] * (1 - laid)];
    return ptn.layers.flatMap((layer) => {
      const own = reveals(layer.step);
      const taken = "changedBy" in layer && layer.changedBy !== undefined && isOn(reveals(layer.changedBy[0]!));
      if (!isOn(own)) return [];
      const named = (name: string, lines: ReturnType<typeof ofFibers>) => [{ name, step: layer.step, lines }];
      if (layer.kind === "tail" && !taken) {
        const lines = ofFibers(layer.fibers.bundle.barbs, held(layer.held_mm, own.lay));
        if (layer.step !== 3) {
          const ends = lines.map((_, fiber) => (fiber < tips.barbs.fiberCount ? leavesAt : butts.leavesAt));
          const [bound, free] = [lines.map((line, fiber) => ({ ...line, points: line.points.slice(0, ends[fiber]! + 1) })), lines.map(({ points, radius_mm }, fiber) => ({ points: points.slice(ends[fiber]!), radius_mm: (k: number) => radius_mm(ends[fiber]! + k) }))];
          return [...named("bunch", free), ...named(BUNCH_ON_SHANK, bound)];
        }
        // As far as the bend the tail lies bound on the shank, and is what every later turn is wound on. Behind it, it stands free.
        const free = lines.map(({ points, radius_mm }) => {
          const from = points.findIndex(([x]) => x > BEND_MM);
          return { points: points.slice(from), radius_mm: (k: number) => radius_mm(from + k) };
        });
        return [...named("tail", free), ...named(ON_SHANK, lines)];
      }
      if (layer.kind === "tied_wire" && !taken) return named("wire", ofWire(layer.wire, layer.leavesAt, held(layer.held_mm, own.bring)));
      if (layer.kind === "body" && layer.ties?.strand && (own.trim ?? 1) < 1 && (own.lay ?? 1) === 1) return named("strand", ofFibers(layer.ties.strand.at(strandPoseOf(own, layer.turns, true)).barbs));
      if (layer.kind === "rib" && (own.break ?? 1) < 1) {
        const wire = layer.at(ribPoseOf(own));
        return named("rib's end", ofWire(wire, wire.sectionCount - 14));
      }
      if (layer.kind === "wing_case") {
        const { fibers, spare } = layer.at(wingPoseOf(own), whipPoseOf(reveals(11)) * (isOn(reveals(11)) ? 1 : 0));
        return named("wing case", [...ofFibers(fibers.barbs), ...((own.set ?? 1) < 0.8 ? ofFibers(spare.barbs) : [])]);
      }
      return [];
    });
  };

  it("at no moment of the nymph through anything that a step is not about: neither the tail, the wire, the bunch, the strands, the rib's end nor the legs. What a step is just binding, or what is bound on the shank already, it touches where it goes over that, by 0.05 mm at the most. The rib's wire grazes it once as it comes past, a known limit", () => {
    const { hand } = ptn.hands[0]!;
    const RIBS_END = "rib's end in step 7";
    /** The least room to each thing in each step that is not about it, and all the while that the thread hangs, and to what the step's own turns go over while they do. */
    const [least, bound] = [new Map<string, number>(), new Map<string, number>()];
    let [moments, grazes_s] = [0, 0];
    for (const { step, start_s, stretches } of timeline.parts.slice(2)) {
      let from_s = start_s;
      for (const { move, duration_s, turns } of stretches) {
        // Much closer together while the rib's wire goes round, whose end comes past the thread within a hundredth of its winding.
        const many = Math.max(8, Math.ceil(turns * (step === 6 && move === "wind" ? 400 : 8)));
        for (let k = 0; k <= many; k++) {
          const time_s = from_s + (duration_s * k) / many;
          const free = freeAt(time_s);
          if (!free || free.gone > 0) continue;
          moments++;
          const on = (mm: number): Vec3 => [0, 1, 2].map((axis) => free.at[axis]! + mm * free.way[axis]!) as unknown as Vec3;
          // From where it is a thread's width off the hook, to below all there is.
          const [a, b] = [on(0.12), on(Math.min(free.long_mm, 30))];
          let grazed = false;
          for (const { name, step: of, lines } of thingsAt(ptn.revealsAt(time_s))) {
            const [to, key] = [(of === step || name === ON_SHANK || name === BUNCH_ON_SHANK) && free.held > 0 ? bound : least, `${name} in step ${step + 1}`];
            for (const { points, radius_mm } of lines) {
              for (let p = 1; p < points.length; p++) {
                const room_mm = apart(a, b, points[p - 1]!, points[p]!) - hand.radius_mm - radius_mm(p - 1);
                to.set(key, Math.min(to.get(key) ?? Infinity, room_mm));
                grazed ||= to === least && room_mm < 0;
              }
            }
          }
          if (grazed) grazes_s += duration_s / many;
        }
        from_s += duration_s;
      }
    }
    expect(moments).toBeGreaterThan(900);
    // Nothing at all of what a step is not about, nor of anything while the thread hangs still.
    expect(least.size).toBeGreaterThan(8);
    for (const [key, room_mm] of least) if (key !== RIBS_END) expect(room_mm, key).toBeGreaterThan(0);
    // But for the rib's wire. Its end comes down past the thread on the far side, where that leans out of its way, though not as far as it would have to:
    // it goes through the edge of it, 0.04 mm deep, for three hundredths of a second.
    expect(least.get(RIBS_END)!).toBeGreaterThan(-0.05);
    expect(grazes_s).toBeLessThan(0.04);
    expect(bound.size).toBeGreaterThan(6);
    for (const [key, room_mm] of bound) expect(room_mm, key).toBeGreaterThan(key.startsWith("strand") ? -0.13 : -0.05);
    // And it does touch what it binds: this would find a thread that goes through something.
    expect(Math.min(...bound.values())).toBeLessThan(0);
  }, 30_000);

  it("hangs where the herls are bound while a loop of it is drawn out beside them, and is held before and after that", () => {
    const [start_s, end_s] = spanOf(10, "loop");
    const at = (share: number) => {
      const time_s = start_s + share * (end_s - start_s);
      const { loop } = strandPoseOf(ptn.revealsAt(time_s)(9), 4, true);
      const { at: [x], way, held, long_mm } = freeAt(time_s)!;
      return { loop: loop!, x, down: -way[1], held, long_mm };
    };
    expect([at(0.001).held, at(0.999).held]).toEqual([expect.closeTo(1, 2), expect.closeTo(1, 2)]);
    for (const share of [0.25, 0.3, 0.5, 0.7, 0.75]) expect(at(share), `${share}`).toMatchObject({ held: 0, long_mm: 200, x: expect.closeTo(5.65, 2), down: expect.closeTo(1, 2) });
    expect([0, 0.25, 0.5, 0.75, 1].map((share) => at(share).loop)).toEqual([0, 0, 0.5, 1, 1].map((share) => expect.closeTo(share, 9)));
  });

  it("nor through the free end of a body's fibers, at any sixtieth of a second: that is held aside while the thread is wound past it, and is upright again before it is taken up", () => {
    const { hand } = ptn.hands[0]!;
    for (const step of [6, 10]) {
      const body = ptn.layers.find((layer): layer is Extract<SceneLayer, { kind: "body" }> => layer.kind === "body" && layer.step === step - 1)!;
      let [least_mm, most, moments] = [Infinity, 0, 0];
      const [from_s, to_s] = [spanOf(step, "reach")[0], spanOf(step, "trim")[1]];
      for (let time_s = from_s + 1e-6; time_s < to_s; time_s += 1 / 60) {
        const free = freeAt(time_s)!;
        const on = (mm: number): Vec3 => [0, 1, 2].map((axis) => free.at[axis]! + mm * free.way[axis]!) as unknown as Vec3;
        // From beyond the turns it goes into, which the fibers go under, to below all there is.
        const [a, b] = [on(0.5), on(Math.min(free.long_mm, 30))];
        const { lines } = thingsAt(ptn.revealsAt(time_s)).find(({ name, step: of }) => name === "strand" && of === step - 1)!;
        expect(lines).toHaveLength(step === 6 ? 8 : 3);
        // What of it is free: the first 8 points of each lie on the body.
        for (const { points, radius_mm } of lines) for (let p = 9; p < points.length; p++) least_mm = Math.min(least_mm, apart(a, b, points[p - 1]!, points[p]!) - hand.radius_mm - radius_mm(p - 1));
        moments++;
        most = Math.max(most, strandPoseOf(ptn.revealsAt(time_s)(step - 1), body.turns, true).aside!);
      }
      expect(moments).toBeGreaterThan(300);
      // The turn that goes over the ends of the loop, in step 10, comes 0.03 mm past the herls where they leave the hook.
      expect(least_mm, `step ${step}`).toBeGreaterThan(step === 6 ? 0.05 : 0.03);
      expect(most).toBe(1);
      const asideAt = (move: Move, share: number): number => {
        const [start_s, end_s] = spanOf(step, move);
        return strandPoseOf(ptn.revealsAt(start_s + share * (end_s - start_s))(step - 1), body.turns, true).aside!;
      };
      // Upright until the thread comes, from the middle of the way ahead on, as it is taken up and wound, and until the thread comes again.
      for (const [move, share] of [["lay", 1], ["reach", 0], ["lead", 0.5], ["lead", 1], ["rest", 0.5], ["take", 0], ["take", 1], ["grow", 0.5], ["over", 0]] as const) expect(asideAt(move, share), `step ${step}, ${move} ${share}`).toBeCloseTo(0, 9);
      for (const [move, share] of [["bind", 0], ["bind", 1], ["tie", 0], ["tie", 1], ["trim", 0], ["trim", 0.9]] as const) expect(asideAt(move, share), `step ${step}, ${move} ${share}`).toBeCloseTo(1, 9);
      expect(asideAt("reach", 0.5)).toBeCloseTo(0.5, 9);
      expect(asideAt("lead", 0.25)).toBeCloseTo(0.5, 9);
    }
  }, 30_000);

  it("a body whose thread is not led on has it let down as the thread is let hang there, and one that nothing binds or ties never has it held aside", () => {
    const asideOf = (reveal: Reveal): number => strandPoseOf(reveal, 4, true).aside!;
    expect([0, 0.5, 1].map((rest) => asideOf({ lay: 1, reach: 1, bind: 1, rest, take: 0, grow: 0 }))).toEqual([1, 0.5, 0]);
    expect(asideOf({ lay: 1, reach: 1, bind: 0.3, rest: 0 })).toBe(1);
    expect([{ take: 0.5, grow: 0 }, { take: 1, grow: 1, tie: 0.5 }, {}].map(asideOf)).toEqual([0, 0, 0]);
  });
});

describe("a pose of it", () => {
  const { hand } = ptn.hands[0]!;
  it("is the last piece that has begun, however far the steps before it are said to be, and none where no step with thread has", () => {
    expect(handPoseOf(hand, () => ({}))).toBeUndefined();
    expect(handPoseOf(hand, () => ({ wind: 0, rest: 0 }))).toBeUndefined();
    expect(handPoseOf(hand, (step) => (step === 2 ? { wind: 0.4, rest: 0 } : {}))).toEqual({ piece: 0, share: 0.4 });
    const all = Object.fromEntries(ptn.steps.map((outcome: StepOutcome, step) => [step, ptn.revealsAt(timeline.total_s)(step)]));
    expect(handPoseOf(hand, (step) => all[step]!)).toEqual({ piece: hand.pieces.length - 1, share: 1 });
  });
});

it("is made of meshes that hold their buffers in 32 bits", () => {
  for (const each of [makeHand(ptn.hands[0]!).laid, makeHand(ptn.hands[0]!).free]) {
    expect(each).toBeInstanceOf(Mesh);
    for (const attribute of Object.values(each.geometry.attributes)) expect(attribute.array).toBeInstanceOf(Float32Array);
  }
});
