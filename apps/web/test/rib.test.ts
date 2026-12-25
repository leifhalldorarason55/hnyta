/**
 * The copper wire as the app draws it: tied in under the hook by one step, and
 * taken up, wound over the abdomen, tied off with thread and broken away by a
 * later one. Its free end is drawn once at every moment, by one of the two, and
 * the abdomen's fibers lie down beside the wire as it comes by. Where the wire
 * and the fibers are in a pose is the geometry package's, and tested there.
 */
import { caughtUnder, LEAD_TURNS, pressedByTurns, RIB_DONE, ribAt, type FiberBundle, type RibPose } from "@hnyta/geometry";
import { Raycaster, ShaderLib, Vector3, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { initialPlay, progressAt, revealAt, type Reveal } from "../src/play";
import { makeBody } from "../src/scene/BodyMesh";
import type { Drawn } from "../src/scene/drawn";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { ribPoseOf } from "../src/scene/poses";
import { makeRib, type SceneRib } from "../src/scene/RibMesh";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { stripsOf } from "../src/scene/strips";
import { sharedSky } from "../src/scene/sky";
import { makeTiedWire } from "../src/scene/TiedWireMesh";
import { bodyParts, type Drawable } from "./bodyParts";

const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
const [entry] = content.patterns;
if (!entry?.ok) throw new Error("the nymph loads");
const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
const layerOf = <K extends SceneLayer["kind"]>(kind: K, step: number) => layers.find((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind && layer.step === step)!;
/** Steps 5, 6 and 7 of the nymph: the wire tied in, the abdomen wound over it, and the rib wound over that. */
const [tied, abdomen, rib] = [layerOf("tied_wire", 4), layerOf("body", 5), layerOf("rib", 6)];
const built = steps[6]!;
if (built.status !== "built" || built.kind !== "rib") throw new Error("the nymph's seventh step is its rib");
const sky = sharedSky();
const L = 11.5;
/** The nymph with other steps, as the scene draws it. */
const sceneOf = (changed: typeof nymphJson.steps) => {
  const [loaded] = loadContent(armaturesJson, materialsJson, { "nymph.json": { ...nymphJson, steps: changed } }).patterns;
  if (!loaded?.ok) throw new Error("the changed nymph loads");
  return scenePatternOf(loaded, content.materials);
};

const placesOf = (mesh: Drawable) => mesh.geometry.getAttribute("position").array as Float32Array;
/** Whether two buffers hold the same bytes. Comparing them number by number takes much longer. */
const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
const isDrawn = (mesh: Drawable): boolean => mesh.visible && (mesh.parent === null || isDrawn(mesh.parent as Drawable));
/** Every corner of what is drawn of a mesh, where its mesh stands. */
const cornersOf = (mesh: Drawable): readonly Vector3[] => {
  const [at, { array }] = [placesOf(mesh), mesh.geometry.getIndex()!];
  const shown = array.subarray(0, Math.min(array.length, mesh.geometry.drawRange.count));
  return Array.from(shown, (v) => new Vector3(at[3 * v], at[3 * v + 1], at[3 * v + 2]).add(mesh.position));
};
const begun = { take: 1e-6, wind: 0 };

describe("a wire that is tied in, made ready to draw", () => {
  it("comes to its place from where it is held, thicker and thicker at first, and the thread that binds it is wound once it is there", () => {
    const drawn = makeTiedWire(tied, sky);
    const shaders: Shaders = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader } as Shaders;
    drawn.wire.material.onBeforeCompile(shaders as never, null as never);
    expect(shaders.vertexShader).toContain("transformed -= thinner * normal;");
    /** How high it is, how much is taken off its radius of 0.075 mm, and how much thread is on. */
    const at = (bring: number, wind: number) => {
      drawn.show({ bring, wind }, { take: 0, wind: 0 });
      return [drawn.wire.position.y, (shaders.uniforms.thinner as { value: number }).value, drawn.mesh.geometry.drawRange.count];
    };
    at(0, 0);
    expect([drawn.mesh.visible, drawn.wire.visible]).toEqual([false, false]);
    const [low, thin] = at(0.03, 0);
    expect([drawn.mesh.visible, drawn.wire.visible]).toEqual([true, true]);
    expect(low).toBeCloseTo(-1.75 * 0.97, 9);
    expect(thin).toBeCloseTo(0.075 * 0.75, 5);
    expect(at(0.5, 0)).toEqual([expect.closeTo(-0.875, 9), 0, 0]);
    expect(at(1, 0).map(Math.abs)).toEqual([0, 0, 0]);
    expect(at(1, 1)).toEqual([expect.closeTo(0, 12), 0, tied.thread.wrap.indices.length]);
    // A layer that is told nothing is finished.
    drawn.show({});
    expect(drawn.wire.position.length()).toBe(0);
    drawn.dispose();
  });

  it("is not there at all until it is brought, while its step's thread is taken ahead: its two flat ends have their width from the start", () => {
    const drawn = makeTiedWire(tied, sky);
    for (const ahead of [0.01, 0.5, 1]) {
      drawn.show({ ahead, bring: 0, reach: 0, wind: 0, rest: 0 }, { take: 0, wind: 0 });
      expect([drawn.mesh.visible, drawn.wire.visible], `${ahead}`).toEqual([true, false]);
    }
    drawn.show({ ahead: 1, bring: 0.01, reach: 0, wind: 0, rest: 0 }, { take: 0, wind: 0 });
    expect(drawn.wire.visible).toBe(true);
    drawn.dispose();
  });

  it("is the whole wire until the rib begins, each of its triangles once, and from then on its tag alone, closed at its own end", () => {
    const drawn = makeTiedWire(tied, sky);
    const { indices, sides, segmentCount } = tied.wire;
    const trianglesIn = (all: ArrayLike<number>, count: number) => Array.from({ length: count / 3 }, (_, t) => [all[3 * t], all[3 * t + 1], all[3 * t + 2]].join());
    drawn.show({ bring: 1, wind: 1 }, { take: 0, wind: 0 });
    const own = drawn.wire.geometry.getIndex()!.array;
    expect(drawn.wire.geometry.drawRange.count).toBe(indices.length);
    expect(trianglesIn(own, own.length).sort()).toEqual(trianglesIn(indices, indices.length).sort());
    drawn.show({ bring: 1, wind: 1 }, begun);
    const { count } = drawn.wire.geometry.drawRange;
    // The cap at the tag's end, and the tube as far as the station.
    expect(count).toBe(3 * (sides - 2) + 6 * sides * tied.leavesAt);
    expect(trianglesIn(own, count).filter((triangle) => triangle.split(",").every((v) => Number(v) >= (segmentCount + 1) * sides))).toHaveLength(sides - 2);
    const xs = cornersOf(drawn.wire).map(({ x }) => x);
    expect(Math.min(...xs)).toBeCloseTo(0.51 * L, 5);
    // Its last ring leans a little, for the wire sets off down the bend there.
    expect(Math.max(...xs) - L).toBeGreaterThan(-5e-4);
    expect(Math.max(...xs) - L).toBeLessThan(0.003);
    // And the whole wire again when the tying goes back.
    drawn.show({ bring: 1, wind: 1 }, { take: 0, wind: 0 });
    expect(drawn.wire.geometry.drawRange.count).toBe(indices.length);
    drawn.dispose();
  });

  it("carries the focus ring on its turns of thread, and frees all it made", () => {
    const drawn = makeTiedWire(tied, sky);
    expect(drawn.reachAt(0.8 * L, { bring: 1, wind: 0 })).toBe(0);
    expect(drawn.reachAt(0.8 * L, { bring: 1, wind: 1 })).toBeCloseTo(0.45, 6);
    let freed = 0;
    for (const { geometry, material } of [drawn.mesh, drawn.wire]) for (const part of [geometry, material]) part.addEventListener("dispose", () => freed++);
    drawn.dispose();
    expect(freed).toBe(4);
  });
});

describe("a rib made ready to draw", () => {
  /** The nymph's rib as it is with no thread in hand: nothing ties it off. */
  const untied = () => {
    const found = sceneOf(nymphJson.steps.filter(({ op }) => op === "bead" || op === "fiber_wrap" || op === "rib_helix")).layers.find((layer): layer is SceneRib => layer.kind === "rib");
    if (!found) throw new Error("the rib is drawn");
    return found;
  };
  const trianglesOf = ({ geometry }: Drawable) => geometry.getIndex()!.count / 3;

  it("has its pose from how far its moves are, and one that had no end to take has it taken from the first. What a rib does not do is done", () => {
    expect(ribPoseOf({ take: 0.4, wind: 0, tie: 0, break: 0 })).toEqual({ take: 0.4, wind: 0, break: 0 });
    // The turns that tie it off move nothing of the wire.
    expect(ribPoseOf({ take: 1, wind: 1, tie: 0.5, break: 0 })).toEqual({ take: 1, wind: 1, break: 0 });
    expect(ribPoseOf({ wind: 0.3 })).toEqual({ take: 1, wind: 0.3, break: 1 });
    expect(ribPoseOf({})).toEqual({ take: 1, wind: 1, break: 1 });
  });

  it("is where the geometry package says in every pose, there and back, and is not there before its step begins", () => {
    const drawn = makeRib(rib, sky);
    const before = rib.wire.positions.slice();
    for (const pose of [{ take: 0.3, wind: 0, break: 0 }, { take: 1, wind: 0, break: 0 }, { take: 1, wind: 0.6, break: 0 }, { take: 1, wind: 1, break: 0 }, { take: 1, wind: 1, break: 0.5 }, { take: 1, wind: 1, break: 0.9 }, { take: 1, wind: 1, break: 1 }, { take: 1, wind: 0.2, break: 0 }]) {
      drawn.show(pose);
      const { positions, normals } = ribAt(built.rib, pose);
      expect(same(placesOf(drawn.mesh), positions) && same(drawn.mesh.geometry.getAttribute("normal").array as Float32Array, normals), JSON.stringify(pose)).toBe(true);
      expect(drawn.mesh.visible).toBe(true);
    }
    drawn.show({ take: 0, wind: 0, tie: 0, break: 0 });
    expect(drawn.mesh.visible).toBe(false);
    // The finished rib's own buffers are the geometry package's, and are not written to.
    expect(same(rib.wire.positions, before)).toBe(true);
    drawn.dispose();
  });

  it("is drawn with the free end only while there is some of it: finished it is the geometry package's own buffers, not copied, with no triangle more", () => {
    const drawn = makeRib(rib, sky);
    const isOwn = () => placesOf(drawn.mesh) === rib.wire.positions;
    expect([isOwn(), trianglesOf(drawn.mesh)]).toEqual([true, 4940]);
    for (const [reveal, own] of [[{ take: 0.5, wind: 0, tie: 0, break: 0 }, false], [{ take: 1, wind: 1, tie: 0, break: 0 }, false], [{ take: 1, wind: 1, tie: 1, break: 0.999 }, false], [{ take: 1, wind: 1, tie: 1, break: 1 }, true], [{ take: 1, wind: 0.5, tie: 0, break: 0 }, false]] as const) {
      drawn.show(reveal);
      expect([isOwn(), trianglesOf(drawn.mesh)], JSON.stringify(reveal)).toEqual(own ? [true, 4940] : [false, 5252]);
    }
    // One that nothing ties off has as many triangles all the way, and is finished once it is wound.
    const plain = makeRib(untied(), sky);
    expect(plain.mesh.children).toHaveLength(0);
    plain.show({ take: 1, wind: 0.5 });
    expect(trianglesOf(plain.mesh)).toBe(4676);
    plain.show({ take: 1, wind: 1 });
    expect(placesOf(plain.mesh).length).toBe(3 * 2364);
    for (const each of [drawn, plain]) each.dispose();
  });

  it("the turns that tie it off are wound once the wire is, and stay on while the rest of that is broken away", () => {
    const drawn = makeRib(rib, sky);
    const thread = drawn.mesh.children[0] as Drawable;
    const whole = rib.thread!.wrap.indices.length;
    const at = (tie: number, broken = 0, wind = 1) => {
      drawn.show({ take: 1, wind, tie, break: broken });
      return isDrawn(thread) ? thread.geometry.drawRange.count / whole : 0;
    };
    expect([at(0, 0, 0.5), at(0)]).toEqual([0, 0]);
    expect(at(0.5)).toBeCloseTo(0.5, 1);
    expect([at(1), at(1, 0.5), at(1, 1)]).toEqual([1, 1, 1]);
    // They have no part in the picture before the step begins.
    drawn.show({ take: 0, wind: 0, tie: 0, break: 0 });
    expect(isDrawn(thread)).toBe(false);
    drawn.dispose();
  });

  it("asks for a pose once, however many frames of it are drawn, and for the finished one never: that is how it was made", () => {
    const asked: RibPose[] = [];
    const drawn = makeRib({ ...rib, at: (pose) => (asked.push(pose), rib.at(pose)) }, sky);
    // One when it is made, for the room its poses take.
    expect(asked.splice(0)).toEqual([{ take: 1, wind: 0, break: 0 }]);
    for (let i = 0; i < 3; i++) drawn.show({ take: 1, wind: 1 });
    for (let i = 0; i < 3; i++) drawn.show({ take: 0, wind: 0 });
    expect(asked).toEqual([]);
    for (const wind of [0.5, 0.5, 0.6, 0.6]) drawn.show({ take: 1, wind, tie: 0, break: 0 });
    expect(asked.splice(0)).toEqual([{ take: 1, wind: 0.5, break: 0 }, { take: 1, wind: 0.6, break: 0 }]);
    // Nor again for each of the turns that go over it while it is held.
    for (const tie of [0, 0.3, 0.6, 1]) drawn.show({ take: 1, wind: 1, tie, break: 0 });
    expect(asked).toEqual([{ take: 1, wind: 1, break: 0 }]);
    drawn.dispose();
  });

  it("carries the focus ring on what is wound of it, and on nothing while its end is taken up", () => {
    const drawn = makeRib(rib, sky);
    const at = (station: number, pose: RibPose) => drawn.reachAt(station * L, pose);
    for (const station of [0.6, 0.7, 0.95]) {
      expect(at(station, { take: 0.5, wind: 0 })).toBe(0);
      expect(at(station, { take: 1, wind: 1 })).toBe(rib.radiusAt(station * L));
      expect(rib.radiusAt(station * L)).toBeGreaterThan(abdomen.radiusAt(station * L) + 0.1);
    }
    expect([at(0.95, { take: 1, wind: 0.5 }), at(0.6, { take: 1, wind: 0.5 })]).toEqual([rib.radiusAt(0.95 * L), 0]);
    // Where the turns lie that tie it off there is the wire first, and then those over it.
    const [front, rear] = built.off!.wrap.band_mm;
    const middle = (front + rear) / 2;
    const tying = (wind: number, tie: number) => drawn.reachAt(middle, { take: 1, wind, tie, break: 0 });
    expect(tying(0.9, 0)).toBe(0);
    for (const tie of [0, 0.5, 1]) expect(tying(1, tie)).toBeCloseTo(0.755, 3);
    drawn.dispose();
  });

  it("the ring follows the winding from where that starts, which is a part of a turn on: the way out from under the body is laid by then", () => {
    const plain = untied();
    expect(plain.liesTo(0)).toBeCloseTo(LEAD_TURNS / 6, 12);
    expect(plain.liesTo(0.5)).toBeCloseTo((LEAD_TURNS + (6 - LEAD_TURNS) / 2) / 6, 12);
    expect(plain.liesTo(1)).toBe(1);
    // One that is tied off is a little further round at each moment, for the way under the hook at its end takes its time too.
    expect([rib.liesTo(0), rib.liesTo(1)]).toEqual([expect.closeTo(LEAD_TURNS / 6, 12), 1]);
    expect(rib.liesTo(built.rib.motion.ends!.begins)).toBeCloseTo(5.75 / 6, 12);
    expect(rib.liesTo(0.5)).toBeGreaterThan(plain.liesTo(0.5) + 0.01);
    expect(rib.liesTo(0.5)).toBeLessThan(plain.liesTo(0.5) + 0.03);
  });

  it("carries the ring at the turns that tie it off as well, as high as they are, from when the end of the wire is there: that goes under all of them", () => {
    const { band_mm: [front, rear], over } = built.off!.wrap;
    const drawn = makeRib(rib, sky);
    const ringAt = (reveal: Reveal) => [front + 0.03, (front + rear) / 2, rear - 0.03].map((x_mm) => drawn.reachAt(x_mm, { take: 1, ...reveal }));
    const high = Math.max(...over.radii_mm.filter((_, i) => (i / 255) * L > front && (i / 255) * L < rear));
    expect(high).toBeCloseTo(0.755, 3);
    expect(ringAt({ wind: 0.9, tie: 0, break: 0 })).toEqual([0, 0, 0]);
    for (const reveal of [{ wind: 1, tie: 0, break: 0 }, { wind: 1, tie: 0.5, break: 0 }, { wind: 1, tie: 1, break: 0.5 }, {}]) expect(ringAt(reveal)).toEqual(Array(3).fill(expect.closeTo(high, 9)));
    drawn.dispose();
  });

  it("takes a tap on its free end once that is there, far from the finished rib too, and frees all it made", () => {
    const drawn = makeRib(rib, sky);
    const own = drawn.mesh.geometry;
    drawn.mesh.updateMatrixWorld(true);
    const pose = { take: 0.1, wind: 0, tie: 0, break: 0 };
    const { positions, sides, sectionCount } = ribAt(built.rib, pose);
    /** The middle of the wire, a few sections in from its tip. */
    const middle = new Vector3();
    for (let j = 0; j < sides; j++) middle.add(new Vector3().fromArray(positions, 3 * ((sectionCount - 5) * sides + j)).divideScalar(sides));
    const tap = () => new Raycaster(new Vector3(middle.x, middle.y, -30), new Vector3(0, 0, 1)).intersectObject(drawn.mesh);
    // Past the sphere round the finished rib, which three.js looks in for a mesh that is not told otherwise.
    expect(middle.x).toBeGreaterThan(L + 0.5);
    const finished = drawn.mesh.geometry.boundingSphere ?? (drawn.mesh.geometry.computeBoundingSphere(), drawn.mesh.geometry.boundingSphere!);
    expect(Math.hypot(middle.x - finished.center.x, middle.y - finished.center.y)).toBeGreaterThan(finished.radius);
    expect(tap()).toEqual([]);
    drawn.show(pose);
    expect(tap().length).toBeGreaterThan(0);
    // Both its geometries, its material, and the thread's.
    const thread = drawn.mesh.children[0] as Drawable;
    expect(drawn.mesh.geometry).not.toBe(own);
    let freed = 0;
    for (const part of [own, drawn.mesh.geometry, drawn.mesh.material, thread.geometry, thread.material]) part.addEventListener("dispose", () => freed++);
    drawn.dispose();
    expect(freed).toBe(5);
  });

  it("in X-ray its wire is solid, its end under the turns that tie it off too, and those are seen through with the faces that close them", () => {
    const drawn = makeRib(rib, sky);
    const [thread] = drawn.mesh.children as [Mesh];
    expect(drawn.xray.glass.map(({ mesh }) => mesh)).toEqual([thread, thread.children[0]]);
    expect([drawn.xray.plainOnly, drawn.xray.xrayOnly]).toEqual([[], []]);
    const plain = makeRib(untied(), sky);
    expect(plain.xray.glass).toEqual([]);
    for (const each of [drawn, plain]) each.dispose();
  });
});

describe("the abdomen under the rib", () => {
  const stripsFor = (bundle: FiberBundle) => stripsOf(bundle, abdomen.fibers.ramp).positions;
  /** The abdomen's own fibers, their solid pieces: every one of them has the same places. */
  const solid = (drawn: Pick<Drawn, "mesh">, body = abdomen) => bodyParts(drawn, body).wound[0];
  /** How far the abdomen's own step is once it is done, which it is told as it is told of a later one. */
  const own = { grow: 1, tie: 1, trim: 1 };

  it("has its fibers as its tie-off left them until the wire comes by, then beside the wire, and as they were again when the tying goes back", () => {
    const drawn = makeBody(abdomen);
    // The runner's own again: the abdomen's, with the turns on that tie it off.
    const tiedOff = abdomen.presses![0]!.at(1);
    const before = stripsFor(tiedOff);
    const at = (later: RibPose) => {
      drawn.show(own, own, { ...later, tie: 0 });
      return placesOf(solid(drawn));
    };
    expect(same(at({ take: 0, wind: 0 }), before)).toBe(true);
    // The runner's own fibers under the finished rib.
    expect(same(at({ take: 1, wind: 1 }), stripsFor(built.presses[0]!.fibers))).toBe(true);
    const half = { take: 1, wind: 0.5 };
    expect(same(at(half), stripsFor(caughtUnder(built.rib, tiedOff, half)))).toBe(true);
    expect(same(placesOf(solid(drawn)), before)).toBe(false);
    expect(same(at({ take: 0, wind: 0 }), before)).toBe(true);
    drawn.dispose();
  });

  it("is not pressed down before the rib begins where that has no wire to take, though its wire counts as taken from the first", () => {
    const scene = sceneOf(nymphJson.steps.filter(({ id }) => id !== "rib_tiein"));
    const body = scene.layers.find((layer) => layer.kind === "body")!;
    if (body.kind !== "body") throw new Error("the abdomen has fibers");
    const drawn = makeBody(body);
    const before = stripsOf(body.presses![0]!.at(1), body.fibers.ramp).positions;
    drawn.show(own, own, { wind: 0 });
    expect(same(placesOf(solid(drawn, body)), before)).toBe(true);
    drawn.show(own, own, { wind: 0.5 });
    expect(same(placesOf(solid(drawn, body)), before)).toBe(false);
    drawn.dispose();
  });

  it("follows the first of two ribs that are wound over it", () => {
    const steps = structuredClone(nymphJson).steps;
    const at = steps.findIndex(({ id }) => id === "rib");
    const scene = sceneOf([...steps.slice(0, at + 1), { ...steps[at]!, id: "across" }, ...steps.slice(at + 1)]);
    const [first, second] = [scene.steps[at], scene.steps[at + 1]];
    if (first?.status !== "built" || first.kind !== "rib" || second?.status !== "built" || second.kind !== "rib") throw new Error("both ribs are built");
    expect([first, second].map(({ presses }) => presses.map(({ step }) => step))).toEqual([[5], [5]]);
    const body = scene.layers.find((layer) => layer.kind === "body" && layer.step === 5)!;
    if (body.kind !== "body") throw new Error("the abdomen has fibers");
    // Its own step, for its tie-off, and then the one rib.
    expect(body.changedBy).toEqual([5, at]);
    expect(body.presses).toHaveLength(2);
    expect(body.presses![1]!.at(1, 1, 1)).toBe(first.presses[0]!.fibers);
  });

  it("goes down under the turns that tie the rib off too, where those lie on it: once the wire is wound, turn by turn", () => {
    const scene = sceneOf(nymphJson.steps.slice(0, 7).map((step) => (step.id === "rib" ? { ...step, params: { ...step.params, to: 0.7 } } : step)) as typeof nymphJson.steps);
    const short = scene.steps[6]!;
    if (short.status !== "built" || short.kind !== "rib" || !short.off) throw new Error("the rib is tied off on the abdomen");
    const body = scene.layers.find((layer) => layer.kind === "body")!;
    if (body.kind !== "body") throw new Error("the abdomen has fibers");
    const { poseOf, at } = body.presses![1]!;
    expect(poseOf({ take: 1, wind: 1, tie: 0.5, break: 0 })).toEqual([1, 1, 0.5]);
    expect(poseOf({ take: 1, wind: 0.5, tie: 0, break: 0 })).toEqual([1, 0.5, 0]);
    const caught = caughtUnder(short.rib, body.presses![0]!.at(1), RIB_DONE);
    const { wrap } = short.off;
    const moved = [0, 0.3, 0.7, 1].map((tie) => {
      const now = at(1, 1, tie);
      expect(same(now.barbules.positions, pressedByTurns(wrap, caught, tie * wrap.turns).barbules.positions), `${tie}`).toBe(true);
      return now.barbules.positions.reduce((count, value, i) => count + (value === caught.barbules.positions[i] ? 0 : 1), 0);
    });
    expect(moved[0]).toBe(0);
    moved.slice(1).forEach((count, k) => expect(count).toBeGreaterThan(moved[k]!));
    expect(at(1, 1, 1)).toBe(short.presses[0]!.fibers);
  });

  it("stays as the rib left it to the end, and is so when the finished fly is the first thing shown, as with reduced motion", () => {
    const drawn = playLayers(layers, timeline, null);
    showLayers(drawn, revealAt(timeline, initialPlay(true).progress));
    const body = drawn[layers.indexOf(abdomen)]!;
    expect(same(placesOf(solid(body)), stripsFor(built.presses[0]!.fibers))).toBe(true);
  });
});

describe("the wire's free end as the fly is played", () => {
  const drawn = playLayers(layers, timeline, null);
  const [tiedIn, wound] = [tied, rib].map((layer) => drawn[layers.indexOf(layer)]!) as [(typeof drawn)[number], (typeof drawn)[number]];
  const wire = tiedIn.mesh.children[0] as Drawable;
  const [tie, wind] = [4, 6].map((step) => timeline.parts.find((part) => part.step === step)!) as [(typeof timeline.parts)[number], (typeof timeline.parts)[number]];
  const showAt = (time_s: number) => showLayers(drawn, revealAt(timeline, progressAt(timeline, time_s)));

  it("is drawn once at every moment from when it is brought: by the step that ties it in until the rib begins, and by the rib from then on", () => {
    const whole = tied.wire.indices.length;
    const [first] = tie.stretches;
    expect(first!.move).toBe("bring");
    const brought_s = tie.start_s;
    let [byTie, byRib] = [0, 0];
    for (const time_s of [...Array.from({ length: 101 }, (_, i) => (timeline.total_s * i) / 100), tie.start_s, tie.start_s + 0.8, brought_s, brought_s + 0.01, wind.start_s, wind.start_s + 1e-6, wind.start_s + 0.6, wind.end_s]) {
      showAt(time_s);
      const [own, ribs] = [isDrawn(wire) && wire.geometry.drawRange.count === whole, isDrawn(wound.mesh as Drawable)];
      expect([own, ribs], `${time_s} s`).toEqual([time_s > brought_s + 1e-9 && time_s <= wind.start_s + 1e-9, time_s > wind.start_s + 1e-9]);
      // The tag is there all the while.
      expect(isDrawn(wire), `${time_s} s`).toBe(time_s > brought_s + 1e-9);
      if (own) byTie++;
      if (ribs) byRib++;
    }
    expect(byTie).toBeGreaterThan(20);
    expect(byRib).toBeGreaterThan(30);
  });

  it("is not drawn while the thread is still taken ahead for it, where that hangs far from the wire's first turn", () => {
    // The tail pinned at the bend alone, and a wire that is bound from the lead to the bend and not out and back.
    const far = sceneOf(nymphJson.steps.slice(0, 5).map((step) => (step.id === "base" ? { ...step, params: { ...step.params, to: 1 } } : step.id === "tail" ? { ...step, params: { ...step.params, tagTo: undefined } } : step.id === "rib_tiein" ? { ...step, params: { ...step.params, threadTo: undefined } } : step)) as typeof nymphJson.steps);
    const all = playLayers(far.layers, far.timeline, null);
    const brought = all[far.layers.findIndex(({ kind }) => kind === "tied_wire")]!.mesh.children[0] as Drawable;
    const { start_s, stretches } = far.timeline.parts.at(-1)!;
    expect(stretches.map(({ move }) => move)).toEqual(["ahead", "bring", "reach", "wind", "rest"]);
    const drawnAt = (time_s: number) => {
      showLayers(all, revealAt(far.timeline, progressAt(far.timeline, start_s + time_s)));
      return isDrawn(brought);
    };
    const ahead_s = stretches[0]!.duration_s;
    expect(ahead_s).toBeGreaterThan(1);
    expect([0.01, ahead_s / 2, ahead_s - 0.01, ahead_s + 0.01].map(drawnAt)).toEqual([false, false, false, true]);
  });

  it("goes over from the one to the other without a jump, and none of its moves makes one", () => {
    /** The tip of the wire, as whichever step draws it has it: the middle of its last ring. */
    const tipOf = (mesh: Drawable, { sides, sectionCount }: { readonly sides: number; readonly sectionCount: number }) => {
      const at = placesOf(mesh);
      const middle = new Vector3();
      for (let j = 0; j < sides; j++) middle.add(new Vector3().fromArray(at, 3 * ((sectionCount - 1) * sides + j)).divideScalar(sides));
      return middle.add(mesh.position);
    };
    // What still stands free is some sections more than the finished rib has.
    const posed = ribAt(built.rib, { take: 1, wind: 0, break: 0 });
    const tipAt = (time_s: number) => {
      showAt(time_s);
      return tipOf(wound.mesh as Drawable, posed);
    };
    showAt(wind.start_s);
    const before = tipOf(wire, tied.wire);
    expect(tipAt(wind.start_s + 1e-5).distanceTo(before)).toBeLessThan(0.03);
    /** When one of its moves starts, in seconds. */
    const startOf = (move: string): number => wind.stretches.slice(0, wind.stretches.findIndex((stretch) => stretch.move === move)).reduce((sum, { duration_s }) => sum + duration_s, wind.start_s);
    // The wire hangs still while the thread is taken ahead. From that to the taking, from the taking to the winding, a hundredth of a second apart: as far as the
    // wire's tip goes in any other. From the winding to the turns that tie it off, while which it is held still, and from there to its circles, which begin small.
    expect(tipAt(startOf("take")).distanceTo(tipAt(wind.start_s + 1e-5))).toBeLessThan(1e-6);
    for (const [move, most_mm] of [["take", 0.02], ["wind", 0.5], ["over", 0.1], ["break", 0.02]] as const) {
      expect(tipAt(startOf(move) + 0.005).distanceTo(tipAt(startOf(move) - 0.005)), move).toBeLessThan(most_mm);
    }
    expect(tipAt(startOf("break") - 0.1).distanceTo(tipAt(startOf("over") + 0.05))).toBeLessThan(1e-6);
    // Just before the end it has no thickness left, and then it is not drawn.
    showAt(wind.end_s - 0.002);
    const at = placesOf(wound.mesh as Drawable);
    const ring = Array.from({ length: posed.sides }, (_, j) => new Vector3().fromArray(at, 3 * ((posed.sectionCount - 1) * posed.sides + j)));
    expect(Math.max(...ring.map((corner) => corner.distanceTo(ring[0]!)))).toBeLessThan(1e-3);
    showAt(wind.end_s);
    expect(placesOf(wound.mesh as Drawable)).toBe(rib.wire.positions);
  });
});
