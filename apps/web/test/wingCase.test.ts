/**
 * The wing case as the app draws it, with what it takes over and what it
 * presses down: the bunch an earlier step tied in is drawn once at every
 * moment, by one of the two, and the herl is under the case while there is one.
 * Where the fibers are in a pose is the geometry package's, and tested there.
 */
import { pressedUnder, WING_DONE, wingCaseAt, type FiberBundle, type WingPose } from "@hnyta/geometry";
import { Raycaster, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { loadContent } from "../src/content";
import { initialPlay, progressAt, revealAt } from "../src/play";
import { makeBody } from "../src/scene/BodyMesh";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { onChange, wingPoseOf, type Pressing } from "../src/scene/poses";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { stripsOf } from "../src/scene/strips";
import { makeTail } from "../src/scene/TailMesh";
import { makeWingCase, spareWideAt } from "../src/scene/WingCaseMesh";

const content = loadContent(armaturesJson, materialsJson, { "frances.json": francesJson, "nymph.json": nymphJson });
const [frances, nymph] = content.patterns.map((entry) => {
  if (!entry.ok) throw new Error(`${entry.file} loads`);
  return scenePatternOf(entry, content.materials);
}) as [ReturnType<typeof scenePatternOf>, ReturnType<typeof scenePatternOf>];
const { layers, timeline } = nymph;
const layerOf = <K extends SceneLayer["kind"]>(kind: K, step: number) => layers.find((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind && layer.step === step)!;
/** Steps 8, 9 and 10 of the nymph: the bunch, the herl and the wing case. */
const [bunch, herl, wing] = [layerOf("tail", 7), layerOf("body", 8), layerOf("wing_case", 9)];
/** How the herl goes down: under the case first, and then under the turns of the whip finish. */
const [byCase, byWhip] = herl.presses as [Pressing, Pressing];

type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;
const childrenOf = ({ mesh }: { readonly mesh: Drawable }) => mesh.children as Drawable[];
/** Where the points of a mesh of fibers are. */
const placesOf = (mesh: Drawable) => mesh.geometry.getAttribute("position").array as Float32Array;
/** Where they are to be for a bundle: as its own strips would be made. */
const stripsFor = (bundle: FiberBundle) => stripsOf(bundle, wing.fibers.ramp).positions;
/** Whether two buffers hold the same bytes. Comparing them number by number takes much longer. */
const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
/** Whether a mesh is drawn: neither it nor what it hangs on is hidden. */
const isDrawn = (mesh: Drawable): boolean => mesh.visible && (mesh.parent === null || isDrawn(mesh.parent as Drawable));

describe("the pose of a wing case", () => {
  it("is the fold, then the collar as it is tied down, then the tips as they are set", () => {
    expect(wingPoseOf({ fold: 0.3, tie: 0, set: 0 })).toEqual({ fold: 0.3, collar: 0, sweep: 0 });
    expect(wingPoseOf({ fold: 1, tie: 0.5, set: 0 })).toEqual({ fold: 1, collar: 0.5, sweep: 0 });
    expect(wingPoseOf({ fold: 1, tie: 1, set: 0.25 })).toEqual({ fold: 1, collar: 1, sweep: 0.25 });
    // A move that is left out is done.
    expect(wingPoseOf({})).toEqual(WING_DONE);
  });

  it("is acted on when it is a new one, and not again for every frame drawn", () => {
    const seen: (readonly number[])[] = [];
    const act = onChange((fold: number, collar: number) => seen.push([fold, collar]), [1, 1]);
    for (const [fold, collar] of [[1, 1], [0.5, 0], [0.5, 0], [0.5, 0.1], [1, 1], [1, 1]] as const) act(fold, collar);
    expect(seen).toEqual([[0.5, 0], [0.5, 0.1], [1, 1]]);
  });
});

describe("a wing case made ready to draw", () => {
  const drawn = makeWingCase(wing);
  const [solid, faint, spareSolid, spareFaint] = childrenOf(drawn) as [Drawable, Drawable, Drawable, Drawable];

  it("has its fibers and what is cut away where the geometry package says, in each of its moves, there and back", () => {
    for (const [reveal, pose] of [
      [{ fold: 0.3, tie: 0, set: 0 }, { fold: 0.3, collar: 0, sweep: 0 }],
      [{ fold: 1, tie: 0.5, set: 0 }, { fold: 1, collar: 0.5, sweep: 0 }],
      [{ fold: 1, tie: 1, set: 0.6 }, { fold: 1, collar: 1, sweep: 0.6 }],
      [{ fold: 1, tie: 1, set: 1 }, WING_DONE],
      [{ fold: 0.8, tie: 0, set: 0 }, { fold: 0.8, collar: 0, sweep: 0 }],
    ] as const) {
      drawn.show(reveal);
      const { fibers, spare } = wing.at(pose);
      expect([same(placesOf(solid), stripsFor(fibers)), same(placesOf(spareSolid), stripsFor(spare))], JSON.stringify(pose)).toEqual([true, true]);
      expect([solid.visible, faint.visible]).toEqual([true, true]);
      expect(placesOf(faint)).toBe(placesOf(solid));
      expect(placesOf(spareFaint)).toBe(placesOf(spareSolid));
    }
  });

  it("is not there before its step begins, and its turns are wound only once it is folded over", () => {
    drawn.show({ fold: 0, tie: 0, set: 0 });
    expect(drawn.mesh.visible).toBe(false);
    const turnsAt = (tie: number) => {
      drawn.show({ fold: 1, tie, set: 0 });
      return drawn.mesh.geometry.drawRange.count;
    };
    drawn.show({ fold: 0.5, tie: 0, set: 0 });
    expect([drawn.mesh.visible, drawn.mesh.geometry.drawRange.count]).toEqual([true, 0]);
    expect([turnsAt(0), turnsAt(1)]).toEqual([0, wing.thread.wrap.indices.length]);
    expect(turnsAt(0.5)).toBeGreaterThan(0.4 * turnsAt(1));
    expect(turnsAt(0.5)).toBeLessThan(0.6 * turnsAt(1));
  });

  it("has its spare ends whole until the legs are half way back, thinner and thinner from there, and gone before the legs are in place", () => {
    expect([0, 0.45, 0.625, 0.8, 1].map(spareWideAt)).toEqual([1, 1, expect.closeTo(0.5, 12), 0, 0]);
    for (const set of [0, 0.4, 0.7, 0.8, 1]) {
      drawn.show({ fold: 1, tie: 1, set });
      expect([spareSolid.visible, spareFaint.visible, solid.visible], `${set}`).toEqual([set < 0.8, set < 0.8, true]);
    }
    // Back at the start they are there again.
    drawn.show({ fold: 0.2, tie: 0, set: 0 });
    expect(spareSolid.visible).toBe(true);
  });

  it("asks for a pose once, however many frames of it are drawn, and for the finished one never: that is how it was made", () => {
    let asked = 0;
    const counted = makeWingCase({ ...wing, at: (pose: WingPose) => (asked++, wing.at(pose)) });
    for (let i = 0; i < 5; i++) counted.show({ fold: 1, tie: 1, set: 1 });
    expect(asked).toBe(0);
    for (let i = 0; i < 5; i++) counted.show({ fold: 0.5, tie: 0, set: 0 });
    expect(asked).toBe(1);
    // Before its step it is not drawn, and so not moved.
    for (let i = 0; i < 5; i++) counted.show({ fold: 0, tie: 0, set: 0 });
    expect(asked).toBe(1);
  });

  it("carries the ring that marks a station once it lies down, and its turns as they are wound", () => {
    const [front, rear] = wing.span_mm;
    const middle = (front + rear) / 2;
    const collar = front + 0.25;
    expect(drawn.reachAt(middle, { fold: 0.9, tie: 0, set: 0 })).toBe(0);
    expect(drawn.reachAt(middle, { fold: 1, tie: 0, set: 0 })).toBe(wing.thread.radiusAt(middle));
    expect(drawn.reachAt(collar, { fold: 1, tie: 1, set: 1 })).toBe(wing.thread.radiusAt(collar));
    expect(wing.thread.radiusAt(middle)).toBeGreaterThan(herl.radiusAt(middle) + 0.15);
    for (const x_mm of [front - 0.3, rear + 0.3]) expect(drawn.reachAt(x_mm, { fold: 1, tie: 1, set: 1 })).toBe(0);
  });

  it("frees its thread, its fibers and its spare ends", () => {
    const made = makeWingCase(wing);
    let freed = 0;
    for (const { geometry, material } of [made.mesh, ...childrenOf(made)]) {
      geometry.addEventListener("dispose", () => freed++);
      material.addEventListener("dispose", () => freed++);
    }
    made.dispose();
    // And the sheet that takes a tap.
    expect(freed).toBe(12);
  });

  it("takes a tap once it lies down: on its own height over the body, where it is, and nowhere else", () => {
    const made = makeWingCase(wing);
    const [front, rear] = wing.span_mm;
    /** Where a tap from the tier's side meets it, so far along and so high, or from right above. */
    const tapAt = (x_mm: number, y_mm: number) => new Raycaster(new Vector3(x_mm, y_mm, -30), new Vector3(0, 0, 1)).intersectObject(made.mesh, true);
    const tapOver = (x_mm: number) => new Raycaster(new Vector3(x_mm, 30, 0), new Vector3(0, -1, 0)).intersectObject(made.mesh, true);
    const middle = (front + rear) / 2;
    const top_mm = wing.thread.radiusAt(middle);
    made.mesh.updateMatrixWorld(true);
    for (const reveal of [{ fold: 0, tie: 0, set: 0 }, { fold: 0.5, tie: 0, set: 0 }, { fold: 0.99, tie: 0, set: 0 }]) {
      made.show(reveal);
      expect([tapAt(middle, top_mm - 0.05), tapOver(middle)], JSON.stringify(reveal)).toEqual([[], []]);
    }
    for (const reveal of [{ fold: 1, tie: 0, set: 0 }, { fold: 1, tie: 1, set: 1 }]) {
      made.show(reveal);
      const [above] = tapOver(middle);
      expect(above!.point.y).toBeCloseTo(top_mm, 1);
      expect(above!.point.x).toBeCloseTo(middle, 6);
      // From the side: over the body's own height, where there is nothing else to take it.
      expect(top_mm - 0.05).toBeGreaterThan(herl.radiusAt(middle) + 0.1);
      expect(tapAt(middle, top_mm - 0.05).length).toBeGreaterThan(0);
      expect(tapAt(middle, top_mm + 0.05)).toEqual([]);
      for (const x_mm of [front - 0.3, rear + 0.3]) expect(tapOver(x_mm)).toEqual([]);
    }
    // It is never drawn.
    expect(childrenOf(made).filter(({ visible }) => !visible)).toHaveLength(3);
    expect(childrenOf(made).at(-1)!.visible).toBe(false);
    made.dispose();
  });
});

describe("the herl under a wing case", () => {
  it("is as it was wound until the case is folded, pressed down as it comes, and as it was wound again when the tying goes back", () => {
    const drawn = makeBody(herl);
    const [solid] = childrenOf(drawn) as [Drawable];
    const wound = stripsOf(herl.fibers.bundle, herl.fibers.ramp).positions;
    const at = (later: Record<string, number>) => {
      drawn.show({ grow: 1 }, later);
      return placesOf(solid);
    };
    expect(same(at({ fold: 0, tie: 0, set: 0 }), wound)).toBe(true);
    const half = { fold: 0.7, collar: 0, sweep: 0 };
    expect(same(at({ fold: 0.7, tie: 0, set: 0 }), wound)).toBe(false);
    expect(same(placesOf(solid), stripsOf(byCase.at(half.fold, half.collar), herl.fibers.ramp).positions)).toBe(true);
    const finished = stripsOf(byCase.at(WING_DONE.fold, WING_DONE.collar), herl.fibers.ramp).positions;
    for (const set of [0, 0.5, 1]) expect(same(at({ fold: 1, tie: 1, set }), finished)).toBe(true);
    expect(same(at({ fold: 0, tie: 0, set: 0 }), wound)).toBe(true);
    drawn.dispose();
  });

  it("is pressed down, by the case and then the whip finish, when the finished fly is the first thing shown, as it is with reduced motion", () => {
    expect(initialPlay(true).progress).toBe(1);
    const drawn = playLayers(layers, timeline, null);
    showLayers(drawn, revealAt(timeline, initialPlay(true).progress));
    const body = drawn[layers.indexOf(herl)]!;
    expect(same(placesOf(childrenOf(body)[0]!), stripsOf(byWhip.at(1), herl.fibers.ramp).positions)).toBe(true);
  });

  it("is pressed once for each pose of the fold and the collar, and not again as the legs go back or the view is turned", () => {
    let pressed = 0;
    const drawn = makeBody({ ...herl, presses: [{ ...byCase, at: (fold, collar) => (pressed++, byCase.at(fold, collar)) }] });
    for (let i = 0; i < 4; i++) drawn.show({ grow: 0.5 }, { fold: 0, tie: 0, set: 0 });
    expect(pressed).toBe(0);
    for (let i = 0; i < 4; i++) drawn.show({ grow: 1 }, { fold: 0.5, tie: 0, set: 0 });
    expect(pressed).toBe(1);
    for (let i = 0; i <= 10; i++) drawn.show({ grow: 1 }, { fold: 1, tie: 1, set: i / 10 });
    expect(pressed).toBe(2);
    drawn.dispose();
  });
});

describe("the bunch a wing case is folded from", () => {
  it("is where it was tied in when the case takes it over, so nothing jumps", () => {
    const { fibers, spare } = wing.at({ fold: 0, collar: 0, sweep: 0 });
    /** The middle points of some fibers, each as text, to a thousandth of a millimetre. */
    const pointsOf = (...bundles: readonly FiberBundle[]) =>
      new Set(bundles.flatMap(({ barbs: { positions, pointCount } }) => Array.from({ length: pointCount }, (_, p) => Array.from(positions.subarray(3 * p, 3 * p + 3), (value) => value.toFixed(3)).join())));
    const [before, after] = [pointsOf(bunch.fibers.bundle), pointsOf(fibers, spare)];
    // Every point of the bunch past its bind is a point of the case or of what is cut away, give or take the points where it is cut.
    const missing = [...before].filter((point) => !after.has(point));
    expect(before.size).toBeGreaterThan(250);
    expect(missing.length).toBeLessThan(0.02 * before.size);
  });

  it("is hidden from the case's first moment on, and its turns of thread are not", () => {
    const drawn = makeTail(bunch);
    const seen = (later?: Record<string, number>) => {
      drawn.show({ lay: 1, wind: 1 }, ...(later ? [later] : []));
      return [drawn.mesh.visible, ...childrenOf(drawn).map(({ visible }) => visible)];
    };
    expect(seen()).toEqual([true, true, true]);
    expect(seen({ fold: 0, tie: 0, set: 0 })).toEqual([true, true, true]);
    for (const later of [{ fold: 1e-9, tie: 0, set: 0 }, { fold: 1, tie: 1, set: 1 }]) expect(seen(later)).toEqual([true, false, false]);
    drawn.dispose();
  });
});

describe("the layers of a pattern as they are played", () => {
  const drawn = playLayers(layers, timeline, null);
  const [tiedIn, folded] = [7, 9].map((step) => drawn[layers.findIndex((layer) => layer.step === step)]!) as [(typeof drawn)[number], (typeof drawn)[number]];
  const startOf = (step: number) => timeline.parts.find((part) => part.step === step)!.start_s;

  it("each go by their own part, the bunch and the herl by the wing case's too, the wire and the abdomen by the rib's, and the herl and the wing case by the whip finish's, in that order", () => {
    expect(drawn.map(({ part }) => part)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(drawn.map(({ laterParts }) => laterParts)).toEqual([[], [], [], [], [6], [6], [], [9], [9, 10], [10], []]);
    expect(playLayers(frances.layers, frances.timeline, null).map(({ part, laterParts }) => [part, laterParts])).toEqual([[0, []], [1, []]]);
  });

  it("draw the wing case's fibers once at every moment, as the bunch until the fold begins and as the case from then on", () => {
    let [byBunch, byCase] = [0, 0];
    // Most of them in the last steps, where the bunch and the case are.
    const late_s = startOf(7);
    const moments = [...Array.from({ length: 40 }, (_, i) => (late_s * i) / 40), ...Array.from({ length: 201 }, (_, i) => late_s + ((timeline.total_s - late_s) * i) / 200), startOf(9), startOf(9) + 1e-6, startOf(9) - 1e-6, startOf(9) + 1.5, startOf(9) + 2.1];
    for (const time_s of moments) {
      showLayers(drawn, revealAt(timeline, progressAt(timeline, time_s)));
      const [bunchDrawn, caseDrawn] = [childrenOf(tiedIn).some(isDrawn), childrenOf(folded).some(isDrawn)];
      const [begun, over] = [time_s > startOf(7) + 1e-9, time_s > startOf(9) + 1e-9];
      expect([bunchDrawn, caseDrawn], `${time_s} s`).toEqual([begun && !over, over]);
      if (bunchDrawn) byBunch++;
      if (caseDrawn) byCase++;
    }
    expect(byBunch).toBeGreaterThan(90);
    expect(byCase).toBeGreaterThan(50);
  });

  it("are the same at a moment however it was reached: played, sought or stepped back to", () => {
    /** All that a pose decides: what is shown, how much of it, and where its fibers are. */
    const pictureAt = (progress: number) => {
      showLayers(drawn, revealAt(timeline, progress));
      return drawn.flatMap(({ mesh }) => [mesh, ...(mesh.children as Drawable[])]).map((each) => (isDrawn(each) ? [each.geometry.drawRange.start, Buffer.from(placesOf(each).buffer).toString("latin1").length, placesOf(each).reduce((sum, value) => sum + value, 0)].join() : "hidden"));
    };
    const stops = [...timeline.parts.slice(1).map(({ start_s }) => progressAt(timeline, start_s)), 1];
    // And in the middle of the moves that a layer's own buffers follow: the rib's two, the wing case's, and the whip finish's first turn and its third.
    stops.push(...[startOf(6) + 0.3, startOf(6) + 2.1, startOf(9) + 0.8, startOf(9) + 1.7, startOf(10) + 0.3, startOf(10) + 1.8].map((time_s) => progressAt(timeline, time_s)));
    const first = new Map(stops.map((progress) => [progress, pictureAt(progress)]));
    for (const progress of [...stops].reverse()) expect(pictureAt(progress)).toEqual(first.get(progress));
  });

  it("end with all 11 steps drawn, the whip finish the last of them", () => {
    expect(layers).toHaveLength(11);
    expect(nymph.steps.filter((outcome) => outcome.status !== "built")).toEqual([]);
    expect(layers.at(-1)).toMatchObject({ kind: "thread", step: 10 });
  });

  it("stay inside the budget at every moment: at most 90,000 triangles of fibers, with every piece of them drawn, and 125,000 in all", () => {
    const wholeOf = ({ geometry }: Drawable) => geometry.getIndex()!.count / 3;
    /** What is drawn of a mesh: of a wire a rib has taken, the tag alone. */
    const trianglesOf = ({ geometry }: Drawable) => Math.min(geometry.drawRange.count, geometry.getIndex()!.count) / 3;
    const [hasFibers, isTied] = [new Set(["tail", "body", "wing_case"]), (i: number) => layers[i]!.kind === "tied_wire"];
    let [mostFibers, mostOfAll] = [0, 0];
    // The wing case begins with the most on the hook, and ends with its spare ends gone. The whip finish comes after it.
    const late_s = startOf(9);
    const moments = [...Array.from({ length: 24 }, (_, i) => (late_s * i) / 24), ...Array.from({ length: 41 }, (_, i) => late_s - 1 + ((timeline.total_s - late_s + 1) * i) / 40)];
    for (const time_s of moments) {
      showLayers(drawn, revealAt(timeline, progressAt(timeline, time_s)));
      const shown = drawn.flatMap(({ mesh }, i) => (isDrawn(mesh) ? [{ i, mesh }] : []));
      // Of each pair of a set's meshes, one draws the pieces that the other leaves out.
      const fibers = shown.flatMap(({ i, mesh }) => (hasFibers.has(layers[i]!.kind) ? (mesh.children as Drawable[]).filter((child, k) => isDrawn(child) && k % 2 === 0) : [])).reduce((sum, mesh) => sum + wholeOf(mesh), 0);
      const others = shown.flatMap(({ i, mesh }) => (isTied(i) ? [mesh, ...(mesh.children as Drawable[])] : [mesh])).reduce((sum, mesh) => sum + trianglesOf(mesh), nymph.armature.mesh.indices.length / 3);
      mostFibers = Math.max(mostFibers, fibers);
      mostOfAll = Math.max(mostOfAll, fibers + others);
    }
    expect(mostFibers).toBeLessThanOrEqual(90_000);
    expect(mostFibers).toBeGreaterThan(75_000);
    expect(mostOfAll).toBeLessThanOrEqual(125_000);
  });
});

describe("where the fibers of a wing case are", () => {
  it("is asked of the geometry package alone", () => {
    const outcome = nymph.steps[9]!;
    if (outcome.status !== "built" || outcome.kind !== "wing_case") throw new Error("the nymph's tenth step is its wing case");
    const pose = { fold: 0.5, collar: 0, sweep: 0 };
    expect(same(stripsFor(wing.at(pose).fibers), stripsFor(wingCaseAt(outcome.wingCase, pose).fibers))).toBe(true);
    expect(same(stripsFor(byCase.at(pose.fold, pose.collar)), stripsFor(pressedUnder(outcome.wingCase, herl.fibers.bundle, pose)))).toBe(true);
  });
});
