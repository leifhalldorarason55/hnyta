/**
 * The bobbin that the thread in hand comes out of, as the scene draws it and at
 * the times the steps give it, on every kind of armature: the thread ends in its
 * mouth, it goes into nothing, a tier never sees it end on, it is there when
 * something is cut or tied, and it comes and goes little by little. The rules that it
 * goes by are the geometry package's, and its own bobbin.test.ts holds those.
 */
import { TUBE_LONG_MM, TUBE_RADIUS_MM } from "@hnyta/geometry";
import { Matrix4, Vector3, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import { apart, outOf } from "../../../packages/geometry/test/clearance";
import { progressAt, revealAt, turnedAt, type Move } from "../src/play";
import type { DrawnHand } from "../src/scene/InHandMesh";
import { towardTier } from "../src/scene/framing";
import { showLayers } from "../src/scene/layers";
import { every, FLIES, isSeen, nymph, outsideOf, overOf, spanOf, type Fly } from "./toolFlies";

/** How many moments of each second are looked at. */
const PER_SECOND = 50;

/** The bobbin as it is drawn now: where its mouth is, which way its tube goes, and how much of it is seen. */
interface Drawn {
  readonly mouth: Vector3;
  readonly tube: Vector3;
  readonly seen: number;
}
function drawnOf({ bobbin }: Fly): Drawn {
  if (!isSeen(bobbin)) return { mouth: new Vector3(), tube: new Vector3(), seen: 0 };
  const { matrix, material } = bobbin;
  return { mouth: new Vector3().setFromMatrixPosition(matrix), tube: new Vector3().setFromMatrixColumn(matrix, 0).normalize(), seen: material.opacity };
}

/** The tools at every moment of the tying in which the bobbin is seen, with the step and the move that go on. */
function* moments(fly: Fly, perSecond = PER_SECOND): Generator<Drawn & { readonly time_s: number; readonly step: number; readonly move: Move; readonly said: string }> {
  for (const { step, start_s, stretches } of fly.scene.timeline.parts) {
    let from_s = start_s;
    for (const { move, duration_s } of stretches) {
      for (const time_s of every([from_s, from_s + duration_s], perSecond)) {
        fly.show(time_s);
        const now = drawnOf(fly);
        if (now.seen > 0) yield { ...now, time_s, step, move, said: `step ${step + 1}, ${move}, ${(time_s - from_s).toFixed(2)} s` };
      }
      from_s += duration_s;
    }
  }
}

describe("where the thread ends", () => {
  it.each(FLIES)("$name: in the bobbin's mouth, to a hundredth of a millimetre, at every moment in which any of that is seen", (fly) => {
    const hand = fly.drawn[fly.scene.layers.findIndex(({ kind }) => kind === "hand")] as unknown as DrawnHand & (typeof fly.drawn)[number];
    const { timeline } = fly.scene;
    let seen = 0;
    for (const { mouth, time_s, seen: solid, move, said } of moments(fly, 20)) {
      showLayers([hand], revealAt(timeline, progressAt(timeline, time_s)));
      const [{ array }, { array: aside }] = [hand.free.geometry.getAttribute("position"), hand.free.geometry.getAttribute("aside")];
      expect(hand.free.visible, said).toBe(true);
      expect(new Vector3().fromArray(array, array.length - 3).distanceTo(mouth), said).toBeLessThan(0.01);
      // It goes in there as solid as the bobbin is, and does not fade before it. Once it is cut both fade as they fall.
      if (move !== "cut") expect(aside[aside.length - 1], said).toBeCloseTo(solid, 5);
      seen++;
    }
    expect(seen).toBeGreaterThan(20 * 3);
  });
});

describe("what the bobbin goes into", () => {
  it.each(FLIES)("$name: nothing: not the hook, on any side of it, and not what is wound on it, bead and all", (fly) => {
    const zone_mm = fly.geometry.tyingZone.length_mm;
    let [wire, wound] = [Infinity, Infinity];
    let at = "";
    for (const { mouth, tube, step, said } of moments(fly)) {
      const over = overOf(fly.scene.steps[step]!);
      for (const { a, v, r, long_mm } of fly.wires) {
        if (Math.abs(a[0] - mouth.x) > TUBE_LONG_MM + TUBE_RADIUS_MM + long_mm + r) continue;
        const room = apart(mouth.toArray(), tube.toArray(), TUBE_LONG_MM, a, v) - r - TUBE_RADIUS_MM;
        if (room < wire) [wire, at] = [room, said];
      }
      for (let far_mm = 0; far_mm <= TUBE_LONG_MM; far_mm += 0.25) {
        const { x, y, z } = mouth.clone().addScaledVector(tube, far_mm);
        if (x >= 0 && x <= zone_mm) wound = Math.min(wound, outOf(over, x / zone_mm, y, z) - TUBE_RADIUS_MM);
      }
    }
    expect(wire, at).toBeGreaterThan(-0.05);
    expect(wound).toBeGreaterThan(-0.05);
    // It is looked at where the fly is.
    expect(wound).toBeLessThan(1.5);
  }, 30_000);

  it("the tube is as thick and as long as it is taken to be there", () => {
    const { array } = nymph.bobbin.geometry.getAttribute("position");
    nymph.show(nymph.scene.timeline.total_s / 4);
    const scale = new Vector3().setFromMatrixScale(nymph.bobbin.matrix).x;
    const places = Array.from({ length: array.length / 3 }, (_, i) => new Vector3().fromArray(array, 3 * i).multiplyScalar(scale));
    const tube = places.filter(({ x }) => x < TUBE_LONG_MM - 0.1);
    expect(Math.max(...tube.map(({ y, z }) => Math.hypot(y, z)))).toBeCloseTo(TUBE_RADIUS_MM, 5);
    expect(Math.max(...places.filter(({ x }) => x > TUBE_LONG_MM + 0.1).map(({ y, z }) => Math.hypot(y, z)))).toBeGreaterThan(3 * TUBE_RADIUS_MM);
  });

  it.each(FLIES)("$name: and not the scissors, which come while it hangs, nor do they go into what is behind its tube", (fly) => {
    let least = Infinity;
    for (const { step, goes } of fly.tools.cuts) {
      for (const time_s of every([spanOf(fly, step, "snip")[0], spanOf(fly, step, goes)[1]], PER_SECOND)) {
        fly.show(time_s);
        const { seen } = drawnOf(fly);
        if (seen === 0 || !isSeen(fly.scissors)) continue;
        fly.scissors.updateWorldMatrix(true, true);
        const into = new Matrix4().copy(fly.bobbin.matrix).invert();
        const place = new Vector3();
        for (const half of fly.scissors.children as Mesh[]) {
          const own = new Matrix4().multiplyMatrices(into, half.matrixWorld);
          for (const outside of outsideOf(half, Infinity)) {
            // In the bobbin's own true millimetres: along it, and out from its middle.
            const { x, y, z } = place.copy(outside).applyMatrix4(own);
            if (x < 0) continue;
            // The tube, the block, and past that a box round the legs and the spool.
            const out = x < 28 ? Math.hypot(y, z) - 1.2 : x < 38 ? Math.hypot(y, z) - 5 : Math.max(Math.abs(y) - 18, Math.abs(z) - 12.5);
            least = Math.min(least, out / 2);
          }
        }
      }
    }
    expect(least).toBeGreaterThan(-0.05);
  }, 30_000);
});

describe("how a tier sees it", () => {
  it.each(FLIES)("$name: never within 35 degrees of end on, for one who looks at the fly from its side", (fly) => {
    const { timeline } = fly.scene;
    let least = 180;
    for (const { tube, time_s } of moments(fly, 25)) {
      // In the room: the fly may be turned toward him.
      const turned = tube.applyAxisAngle(new Vector3(1, 0, 0), towardTier(turnedAt(timeline, revealAt(timeline, progressAt(timeline, time_s)))));
      least = Math.min(least, (Math.acos(-turned.z) * 180) / Math.PI);
    }
    expect(least).toBeGreaterThan(35);
    expect(least).toBeLessThan(80);
  });

  it("hangs straight down in the room while the fly is turned toward the tier, from its far side", () => {
    const { timeline } = nymph.scene;
    const turnedTo = (time_s: number) => towardTier(turnedAt(timeline, revealAt(timeline, progressAt(timeline, time_s))));
    let most = 0;
    for (const time_s of every([spanOf(nymph, 10, "part")[0], spanOf(nymph, 10, "set")[1]], PER_SECOND)) {
      nymph.show(time_s);
      const { mouth, tube, seen } = drawnOf(nymph);
      const about = new Vector3(1, 0, 0);
      const [turned, at] = [tube.applyAxisAngle(about, turnedTo(time_s)), mouth.applyAxisAngle(about, turnedTo(time_s))];
      expect([seen, turned.x, turned.y, turned.z], `${time_s} s`).toEqual([1, expect.closeTo(0, 6), expect.closeTo(-1, 6), expect.closeTo(0, 6)]);
      // The turn it hangs from is as far out as that, and the mouth 3 mm under where it comes off.
      expect([at.x, at.y, at.z], `${time_s} s`).toEqual([expect.closeTo(2.9, 1), expect.closeTo(-3, 1), expect.closeTo(0.93, 1)]);
      most = Math.max(most, Math.abs(turnedTo(time_s)));
    }
    expect(most).toBeCloseTo((40 * Math.PI) / 180, 9);
  });

  it.each(FLIES)("$name: comes and goes little by little: never from more than half to nothing, or back, in a sixtieth of a second", (fly) => {
    const { timeline } = fly.scene;
    let before = 0;
    let [fades, whole] = [0, 0];
    for (const time_s of every([0, timeline.total_s], 60)) {
      fly.show(time_s);
      const { seen } = drawnOf(fly);
      expect(Math.min(seen, before) > 0 || Math.max(seen, before) <= 0.5, `${time_s} s: from ${before} to ${seen}`).toBe(true);
      if (seen > 0 && seen < 1) fades++;
      if (seen === 1) whole++;
      before = seen;
    }
    expect(before).toBe(0);
    expect(fades).toBeGreaterThan(10);
    expect(whole).toBeGreaterThan(100);
  });
});

describe("when it is there", () => {
  it.each(FLIES)("$name: whole while anything is cut or tied off or down, and while anything is laid on, folded or wound that is not thread", (fly) => {
    let looked = 0;
    for (const { step, stretches } of fly.scene.timeline.parts) {
      for (const { move, turns } of stretches) {
        if (!["snip", "trim", "tie", "lift", "break", "lay", "bring", "take", "twist", "grow", "part", "fold", "set", "over"].includes(move)) continue;
        // After a whip finish the thread is let hang as the scissors come: they are open, and still, from half of that on.
        const [from_s, to_s] = spanOf(fly, step, move);
        const first_s = move === "snip" && stretches.at(-1)!.move === "cut" ? from_s + 0.3 * (to_s - from_s) : from_s;
        // The first step's own beginning has nothing in hand yet, nor has any before the first thread.
        if (step < fly.tools.threads[0]!.hand.pieces[0]!.step) continue;
        if (move === "tie") expect(turns).toBeLessThanOrEqual(3.2);
        for (const time_s of every([first_s, to_s], 20)) {
          fly.show(time_s);
          expect(drawnOf(fly).seen, `step ${step + 1}, ${move}, ${time_s - from_s} s`).toBe(1);
          looked++;
        }
      }
    }
    expect(looked).toBeGreaterThan(15);
  });

  it("goes round with the first turn of a run of many, and the thread alone with those after it, with a lead and with the whip finish", () => {
    const seenAt = (step: number, move: Move, turn: number): number => {
      const { stretches } = nymph.scene.timeline.parts.find((part) => part.step === step)!;
      const { turns, pace = (share: number) => share } = stretches.find((stretch) => stretch.move === move)!;
      const [from_s, to_s] = spanOf(nymph, step, move);
      // The moment at which so many turns are made.
      let [before, after] = [0, 1];
      for (let look = 0; look < 40; look++) [before, after] = pace((before + after) / 2) * turns < turn ? [(before + after) / 2, after] : [before, (before + after) / 2];
      nymph.show(from_s + after * (to_s - from_s));
      return drawnOf(nymph).seen;
    };
    for (const [step, move] of [[3, "wind"], [4, "wind"], [5, "bind"], [7, "wind"], [8, "wind"], [9, "bind"]] as const) {
      expect([0.01, 0.4, 0.89].map((turn) => seenAt(step, move, turn)), `step ${step + 1}`).toEqual([1, 1, 1]);
      expect([1.41, 2, 4, 6].map((turn) => seenAt(step, move, turn)), `step ${step + 1}`).toEqual([0, 0, 0, 0]);
    }
    // The first turn of the first thread: it comes in.
    expect(seenAt(2, "wind", 0.05)).toBeLessThan(0.5);
    expect(seenAt(2, "wind", 0.2)).toBe(1);
    for (const [step, move] of [[5, "lead"], [9, "lead"], [11, "wind"]] as const) expect([0.05, 0.5, 1, 2.9].map((turn) => seenAt(step, move, turn)), `step ${step + 1}, ${move}`).toEqual([0, 0, 0, 0]);
    // Two turns over the collar once the ends are cut, all the way.
    expect([0.05, 0.5, 1, 1.5, 1.99].map((turn) => seenAt(10, "wind", turn))).toEqual([1, 1, 1, 1, 1]);
  });

  it("no more of it is drawn while it goes round than its working end, and all of it while it hangs", () => {
    const shader = { vertexShader: "", fragmentShader: "", uniforms: {} as { shows?: { value: number } } };
    const own = nymph.bobbin.material;
    // What the lines of its shader read.
    const chunks = ["#include <common>", "#include <project_vertex>", "#include <clipping_planes_fragment>"].join("\n");
    Object.assign(shader, { vertexShader: chunks, fragmentShader: chunks });
    own.onBeforeCompile(shader as never, null as never);
    const { shows } = shader.uniforms;
    const all_mm = Math.max(...Array.from(nymph.bobbin.geometry.getAttribute("position").array).filter((_, i) => i % 3 === 0)) / 2;
    nymph.show(spanOf(nymph, 3, "wind")[0] + 0.5);
    expect(shows!.value).toBe(8);
    nymph.show(spanOf(nymph, 3, "snip")[0]);
    // It fades from 0.55 of that on.
    expect(0.55 * shows!.value).toBeGreaterThan(all_mm);
  });
});
