/**
 * The thread in hand as it is played and drawn: when it is there, what the
 * steps' timeline does with it, how wide it is on a screen, where it fades, that
 * neither the view nor a tap knows of it, and what it goes through on the way:
 * nothing but what its step is just tying. Where it is, is the geometry
 * package's to say, and its inhand.test.ts holds that.
 */
import { AT_HAND_MM, buildArmature, HANGS_MM, withBobbin, type FiberSet, type StepOutcome, type ThreadAndBobbin, type ThreadInHand, type Vec3 } from "@hnyta/geometry";
import { ArmatureLibraryFile, type Step } from "@hnyta/schema";
import { BufferGeometry, Mesh, Raycaster, ShaderLib, Vector3, type Intersection, type Material } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { initialPlay, isOn, nextPlay, notchFrom, progressAt, revealAt, takeAhead, timelineOf, turnedAt, turningParts, type Move, type Reveal } from "../src/play";
import { addHand, makeHand, pointsOf, type DrawnHand, type HandUniforms, type SceneHand } from "../src/scene/InHandMesh";
import { towardTier } from "../src/scene/framing";
import { playLayers, reachOf, showLayers, type SceneLayer } from "../src/scene/layers";
import { HAND_PT } from "../src/scene/look";
import { GONE_AT_ONCE, handPoseOf, heldPoseOf, ribPoseOf, strandPoseOf, whipPoseOf, wingPoseOf } from "../src/scene/poses";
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
  const freeAt = (time_s: number, hand: ThreadInHand = hands[0]!.hand): ThreadAndBobbin | undefined => {
    const pose = heldPoseOf({ hand, turning: turningParts(scene.timeline) }, revealsAt(time_s));
    return pose && withBobbin(hand, pose, pose.toward_deg);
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
      "wind rest snip trim",
      "lay reach wind rest lift snip trim",
      "bring reach wind rest",
      "lay reach bind lead rest take grow over tie lift snip trim",
      "ahead take wind over tie break",
      "ahead reach wind rest",
      "lay reach wind rest",
      "lay reach bind loop lead rest twist take grow over tie lift snip trim",
      "part fold set over tie lift snip trim reach wind rest",
      "reach wind snip cut",
      "touch spread",
    ]);
    expect(frances.timeline.parts.map(({ step }) => movesOf(frances.timeline, step + 1).join(" "))).toEqual(["wind rest", "reach wind snip cut"]);
  });

  // The times are new since the bobbin goes round with the first turns and on a short way ahead: that takes 7.5 s of these, and 3.9 of the steps' own are for ties half as fast as they were.
  it("takes 18.4 s more of the nymph's, 113.5 in all: three quarters of the time of the turn that comes next to be taken up to that, 0.5 to hang, 1.3 for the scissors to come to it and 0.6 to fall, and a short way ahead at the pace of a first turn with a turn's time at either end", () => {
    const own = timelineOf(ptn.steps);
    expect([own.total_s, timeline.total_s]).toEqual([expect.closeTo(95.09, 2), expect.closeTo(113.54, 2)]);
    const lengths = timeline.parts.flatMap(({ step, stretches }) => stretches.map(({ move, duration_s, turns, eased, notches }) => [step + 1, move, [duration_s, turns, eased, notches]] as const));
    /** What each such move takes, by its step. */
    const longs = (moves: readonly Move[]) => lengths.flatMap(([step, move, long]) => (moves.includes(move) ? [[step, move, ...long]] : []));
    // On into the turns at their pace, which is an even one, and gently where the thread goes on alone, into the whip finish.
    const [first, after] = [[0.75, 0, false, 1], [0.375, 0, false, 1]];
    expect(longs(["reach", "over"])).toEqual([[4, "reach", ...first], [5, "reach", ...after], [6, "reach", ...after], [6, "over", ...after], [7, "over", ...after], [8, "reach", ...after], [9, "reach", ...after], [10, "reach", ...after], [10, "over", ...after], [11, "over", ...after], [11, "reach", ...after], [12, "reach", 0.3, 0, true, 1]]);
    expect(longs(["rest", "cut"])).toEqual([...[3, 4, 5, 6, 8, 9, 10, 11].map((step) => [step, "rest", 0.5, 0, true, 1]), [12, "cut", 0.6, 0, true, 1]]);
    // For the thread itself the scissors take their time. That move is the last of its step but one, and as long nowhere else.
    const snips = [...timeline.parts, ...frances.timeline.parts].flatMap(({ step, stretches }) => stretches.filter(({ move }) => move === "snip").map(({ duration_s }) => [step, duration_s]));
    expect(snips).toEqual([[2, 1], [3, 1], [5, 1], [9, 1], [10, 1], [11, 1.3], [8, 1.3]]);
    // One turn ahead of the rib, and two ahead of the base for the thorax. The thorax's herls are bound from where the thread hangs then.
    const ways = timeline.parts.flatMap(({ step, stretches }) => stretches.filter(({ move }) => move === "ahead").map(({ duration_s, turns, eased, notches }) => [step, duration_s, turns, eased, notches]));
    expect(ways).toEqual([[6, expect.closeTo(3 * 0.5, 9), expect.closeTo(1, 5), false, undefined], [7, expect.closeTo(4 * 0.5, 5), expect.closeTo(2, 5), false, undefined]]);
    // A longer one, which the thread goes alone, is as quick as the thread's own turns.
    expect(takeAhead(5).duration_s).toBeCloseTo(7 / 5, 9);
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
    // It is let hang while the scissors come, falls once they have met, and is gone.
    const [comes] = spanOf(12, "snip");
    expect([freeAt(comes)!.held, freeAt(comes + 0.35 * (cut - comes))!.held]).toEqual([1, expect.closeTo(0, 9)]);
    // It hangs from the last turn of the whip finish, the one beside the bead.
    expect(freeAt(cut)).toMatchObject({ gone: 0, held: 0, at: [expect.closeTo(2.36, 3), expect.any(Number), expect.any(Number)] });
    expect(freeAt(cut + 0.01)!.gone).toBeGreaterThanOrEqual(GONE_AT_ONCE);
    expect(freeAt(cut + 0.4 * (over - cut))!.gone).toBeLessThan(1);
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
    // It hangs still in the room: the fly is turned under it as a wing case's tips are parted.
    const inRoom = (time_s: number) => {
      const { at, way, mouth, tube, held, long_mm, seen } = freeAt(time_s)!;
      const turned = towardTier(turnedAt(timeline, revealAt(timeline, progressAt(timeline, time_s))));
      return [held, long_mm, seen, ...[at, way, mouth, tube].flatMap((each) => new Vector3(...each).applyAxisAngle(new Vector3(1, 0, 0), turned).toArray())];
    };
    for (const [step, move] of [[4, "lay"], [5, "bring"], [6, "lay"], [6, "take"], [6, "grow"], [7, "take"], [9, "lay"], [10, "grow"], [11, "part"], [11, "fold"], [11, "set"]] as const) {
      const [from_s, to_s] = spanOf(step, move);
      for (const share of [0.01, 0.5, 0.99]) expect(inRoom(from_s + share * (to_s - from_s)), `step ${step}, ${move}`).toEqual(inRoom(from_s).map((value) => expect.closeTo(value, 9)));
      expect(freeAt(from_s)).toMatchObject({ held: 0, seen: 1 });
    }
    // While the rib is wound it hangs too, and leans out of the wire's way: that goes round behind it.
    const [from_s, to_s] = spanOf(7, "wind");
    for (const share of [0.01, 0.5, 0.99]) expect(freeAt(from_s + share * (to_s - from_s)), `the rib, ${share}`).toMatchObject({ held: 0, long_mm: HANGS_MM, at: freeAt(from_s)!.at });
  });

  it("is let hang in the first half of what comes after a tie: the ends being lifted, or the wire breaking", () => {
    for (const [step, move] of [[6, "lift"], [7, "break"], [10, "lift"], [11, "lift"]] as const) {
      const [from_s, to_s] = spanOf(step, move);
      expect([freeAt(from_s)!.held, freeAt((from_s + to_s) / 2)!.held], `step ${step}`).toEqual([1, 0]);
    }
  });

  it("goes round with the turns: where they are drawn to, the thread leaves them", () => {
    const layer = ptn.layers.find(({ kind }) => kind === "thread") as Extract<SceneLayer, { kind: "thread" }>;
    const [from_s, to_s] = spanOf(3, "wind");
    for (const time of [0.1, 0.35, 0.8]) {
      const time_s = from_s + time * (to_s - from_s);
      const { at } = freeAt(time_s)!;
      // The first turn is slower than the rest, so as much of them is not made as of the time has passed.
      const share = ptn.revealsAt(time_s)(2).wind!;
      expect(share).toBeLessThan(time - 0.02);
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

  it("is a strip of 14 points that starts where the thread leaves the hook, closer together where it fades, and goes into the bobbin's mouth as solid as that is seen", () => {
    const drawn = at(6, "grow", 0.5);
    const { position, normal, aside } = drawn.free.geometry.attributes;
    expect([position!.count, drawn.free.geometry.getIndex()!.count / 3]).toEqual([28, 26]);
    const free = freeAt(spanOf(6, "grow")[0])!;
    expect([0, 1, 2].map((axis) => position!.array[axis])).toEqual(free.at.map((value) => expect.closeTo(value, 5)));
    expect([0, 1, 2].map((axis) => normal!.array[axis])).toEqual(free.way.map((value) => expect.closeTo(value, 5)));
    expect([aside!.getX(0), aside!.getX(1)]).toEqual([-1, 1]);
    /** A thread that goes straight down from the far side: how far along it each point is, and how solid. The first three are where it lies on a fly that is turned. */
    const down = (long_mm: number, seen: number, gone = 0) => {
      const points = pointsOf({ at: [5, 0, 1], way: [0, -1, 0], long_mm, lies: [[5, 0, 1], [5, 0, 1], [5, 0, 1]], gone, seen });
      for (const [place, way] of points) expect([place[0], place[2], way]).toEqual([5, 1, [0, -1, 0]]);
      for (const [place] of points.slice(0, 3)) expect(place[1]).toBe(0);
      return points.slice(3).map(([place, , solid]) => [0 - place[1], solid] as const);
    };
    const [hanging, alone, half, falling] = [down(HANGS_MM, 1), down(AT_HAND_MM, 0), down(AT_HAND_MM, 0.5), down(HANGS_MM, 1, 0.5)];
    for (const points of [hanging, alone, half]) {
      expect(points).toHaveLength(11);
      expect(points[0]).toEqual([0, 1]);
      points.slice(1).forEach(([along_mm], k) => expect(along_mm).toBeGreaterThan(points[k]![0]));
    }
    // It ends at the mouth and nowhere else: whole where all of the bobbin is seen, and faint where the thread goes alone.
    expect([hanging.at(-1), alone.at(-1), half.at(-1)]).toEqual([[HANGS_MM, 1], [expect.closeTo(AT_HAND_MM, 9), 0], [expect.closeTo(AT_HAND_MM, 9), 0.5]]);
    expect(hanging.every(([, solid]) => solid === 1)).toBe(true);
    for (const points of [alone, half]) expect(points.filter(([along_mm]) => along_mm <= AT_HAND_MM - 1.2).every(([, solid]) => solid === 1)).toBe(true);
    expect(falling.every(([, solid]) => Math.abs(solid - 0.4) < 1e-9)).toBe(true);
    expect(down(0.5, 0).at(-1)).toEqual([expect.closeTo(0.5, 9), 0]);
  });

  it("lies on round the far side of a fly that is turned toward the tier, from its last turn to where it comes off", () => {
    const free = freeAt(spanOf(11, "fold")[0] + 0.5)!;
    const round = [...free.lies, free.at].map(([, y, z]) => (Math.atan2(-y, z) * 180) / Math.PI);
    expect(round).toEqual([0, 40 / 3, 80 / 3, 40].map((deg) => expect.closeTo(deg, 3)));
    for (const [, y, z] of free.lies) expect(Math.hypot(y, z)).toBeCloseTo(Math.hypot(free.at[1], free.at[2]), 9);
    // It goes on the way it lay, with no corner.
    const ways = pointsOf(free).map(([, way]) => new Vector3(...way));
    for (const way of ways) expect(way.length()).toBeCloseTo(1, 9);
    [1, 2, 3].forEach((k) => expect(ways[k]!.angleTo(ways[k - 1]!)).toBeCloseTo((40 / 3) * (Math.PI / 180), 3));
    expect(ways[3]!.angleTo(ways.at(-1)!)).toBeLessThan(1e-6);
  });

  it("is a point and a half wide on any screen, and as wide as the thread is where that is more: from 22 points to a millimetre on", () => {
    const uniforms: HandUniforms = { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: layer.hand.radius_mm }, mouth: { value: 1 } };
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addHand(shaders, uniforms);
    expect(HAND_PT).toBe(1.5);
    expect(shaders.vertexShader).toContain("aside.x * max(radius_mm, 0.7500 * dpr * max(vDeep, 1e-4) / pixels)");
    expect(Object.keys(shaders.uniforms).sort()).toEqual(["away", "dpr", "mouth", "pixels", "radius_mm"]);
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

  it("its end fades with the mouth it goes into, where that is near the eye", () => {
    const [from_s, to_s] = spanOf(6, "bind");
    // In the first turn the bobbin goes round with it. An eye 7 mm in front of the axis is so near that the mouth fades before the hook does.
    const solidAt = (eye_mm: number): readonly number[] =>
      Array.from({ length: 20 }, (_, k) => {
        const drawn = at(6, "bind", ((k / 20) * 0.5) / (to_s - from_s));
        const made: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
        drawn.free.material.onBeforeCompile(made as never, undefined as never);
        const camera = { projectionMatrix: { elements: [0, 0, 0, 0, 2, 2] }, matrixWorldInverse: drawn.free.matrixWorld.clone().makeRotationY(Math.PI).setPosition(0, 0, -eye_mm) };
        drawn.free.onBeforeRender({ getDrawingBufferSize: (size: { set: (x: number, y: number) => unknown }) => size.set(786, 372), getPixelRatio: () => 2 } as never, null as never, camera as never, null as never, null as never, null as never);
        return (made.uniforms.mouth as { value: number }).value;
      });
    expect(solidAt(40)).toEqual(Array(20).fill(1));
    const near = solidAt(7);
    expect([Math.max(...near), Math.min(...near)]).toEqual([1, 0]);
    // With no mouth that is seen it is as faint as where it goes alone.
    const points = pointsOf(freeAt(from_s + 0.25)!);
    expect(points.slice(-4).map(([, , solid, alone]) => [solid, alone])).toEqual([0.75, 0.5, 0.25, 0].map((alone) => [1, alone]));
    expect(points.slice(0, -4).every(([, , solid, alone]) => solid === alone)).toBe(true);
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addHand(shaders, { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: 1 }, mouth: { value: 1 } });
    expect(shaders.vertexShader).toContain("vSolid = mix(alone, aside.y, mouth);");
  });

  it("fades where it comes at the eye, and not from the side", () => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addHand(shaders, { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: 1 }, mouth: { value: 1 } });
    const smoothstep = (a: number, b: number, x: number): number => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const near = /diffuseColor\.a = vSolid \* smoothstep\(([\d.]+), ([\d.]+), vDeep \/ away\);/.exec(shaders.fragmentShader)!.slice(1).map(Number) as [number, number];
    // How solid it is where it is so many times as far from the eye as where it leaves the hook. It ends at the bobbin, so it no longer goes far away from the eye, or down to the words at the foot of the view.
    expect([0.2, 0.7, 1, 1.35].map((asFar) => smoothstep(near[0], near[1], asFar))).toEqual([0, 1, 1, 1]);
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
    for (const share of [0.25, 0.3, 0.5, 0.7, 0.75]) expect(at(share), `${share}`).toMatchObject({ held: 0, long_mm: HANGS_MM, x: expect.closeTo(5.65, 2), down: expect.closeTo(1, 2) });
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
