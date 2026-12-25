/**
 * Turns of thread over a wire that is bound under the hook alone (ridge.ts):
 * how thick such a wire is taken to be, where thread that is pulled tight over
 * it lies, and what a tier may wind right in front of a rib. The turns that tie
 * the rib off are tieoff.test.ts's, and those that bind a bunch tiein.test.ts's.
 *
 * What it should be is worked out here on its own: nothing comes out through the
 * turns that go over it, and on top, where no wire is, they lie where they would
 * without one.
 */
import type { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { bareRadiusProfile, buildArmature, profileRadiusAt, PROFILE_SAMPLES, stackSteps, threadWrap, type ArmatureGeometry, type RadiusProfile, type StepOutcome, type WrapGeometry } from "../src/index";
import { overWire, roundUnder } from "../src/bind";
import { drawnOver } from "../src/ridge";
import { highestBetween, highestOnStretch } from "../src/surface";
import { library, LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_LEAD, LIBRARY_WIRE, materials, nymph, plasticTube, reachOut, vec } from "./fixtures";

const THREAD = "thread_8_0_black";
/** The thread's width and thickness, and the size 14 hook's tying length. */
const [W, T] = [0.12, 0.03];
const ZONE = 11.5;
const last = PROFILE_SAMPLES - 1;
const hook = buildArmature(nymph, "14");

const thread = (id: string, from: number, to: number, more = {}): Step => ({ id, op: "thread_wrap", params: { material: THREAD, from, to, ...more } });
const whip = (id: string, station: number, turns: number): Step => ({ id, op: "whip_finish", params: { station, turns } });
const body = (id: string, from: number, to: number, r_mm: number): Step => ({ id, op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from, to, turns: 8, profile: { type: "constant", r_mm } } });
const rib = (material = LIBRARY_WIRE, to = 0.4): Step => ({ id: "rib", op: "rib_helix", params: { material, from: 1, to, turns: 6, direction: "counter" } });
const BASE = thread("base", 0, 1, { pitch_mm: 0.15 });

/** The thread a step wound, whichever step it is. */
const turnsOf = (outcome: StepOutcome): WrapGeometry => {
  if (outcome.status === "built" && outcome.kind === "whip") return outcome.whip.geometry;
  if (outcome.status === "built" && outcome.kind === "thread") return outcome.wrap.geometry;
  throw new Error(`${outcome.step.id} should be turns of thread`);
};
/** A ribbed fly with some steps after its rib, and that rib. */
const ribbed = (more: readonly Step[], { g = hook, material = LIBRARY_WIRE, r_mm = 0.5 }: { g?: ArmatureGeometry; material?: string; r_mm?: number } = {}) => {
  const { steps, kept } = stackSteps({ seed: 5, steps: [BASE, body("body", 1, 0.4, r_mm), rib(material), ...more] }, g, materials);
  const wound = steps[2]!;
  if (wound.status !== "built" || wound.kind !== "rib" || !wound.off) throw new Error("the rib is tied off");
  for (const outcome of steps) if (outcome.status !== "built") throw new Error(`${outcome.step.id} should be built`);
  return { steps, kept, wire: wound.rib.geometry, off: wound.off };
};

describe("the highest of what stands out on one side alone", () => {
  const stretch = (first: number, end: number) => ({ radii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => (i >= first && i <= end ? 0.4 + 0.1 * Math.sin(i) : 0)) });

  it.each([{ first: 100, end: 140 }, { first: 0, end: 3 }, { first: last - 2, end: last }, { first: 200, end: 200 }])("is what it is asked sample by sample, up to both ends of the stretch and past them: $first to $end", ({ first, end }) => {
    const heights = stretch(first, end);
    const highest = highestOnStretch(heights);
    let found = 0;
    for (let from = Math.max(0, first - 3); from <= Math.min(last, end + 3); from += 0.25) for (const wide of [0, 0.25, 0.5, 1, 2.75, 60]) {
      const to = Math.min(last, from + wide);
      const is = highest(from / last, to / last);
      expect(is).toBe(highestBetween(heights, from / last, to / last));
      if (is > 0) found++;
    }
    expect(found).toBeGreaterThan(10);
    expect([highest(0, 0.001), highest(0.999, 1)]).toEqual([highestBetween(heights, 0, 0.001), highestBetween(heights, 0.999, 1)]);
  });

  it("is 0 everywhere where nothing stands out", () => {
    const highest = highestOnStretch({ radii_mm: new Float64Array(PROFILE_SAMPLES) });
    expect([highest(0, 1), highest(0.5, 0.5)]).toEqual([0, 0]);
  });
});

describe("how high a surface is between two stations", () => {
  // Level, a rise, a peak of one sample, a dip and a fall.
  const heights = [2, 2, 2, 3, 4, 4, 7, 4, 1, 1, 5, 3, 2];
  const samples = heights.length - 1;
  const profile = { radii_mm: Float64Array.from(heights) };

  it("is what is highest of its samples there and of its two ends, wherever those are between two samples", () => {
    const at = (sample: number): number => {
      const i = Math.min(samples - 1, Math.floor(sample));
      return heights[i]! + (heights[i + 1]! - heights[i]!) * (sample - i);
    };
    let atAnEnd = 0;
    for (let from = 0; from <= samples; from += 0.25) for (let to = from; to <= samples; to += 0.25) {
      const inside = heights.filter((_, i) => i >= from && i <= to);
      const ends = Math.max(at(from), at(to));
      expect(highestBetween(profile, from / samples, to / samples), `${from} to ${to}`).toBeCloseTo(Math.max(ends, ...inside), 12);
      if (inside.length > 0 && ends > Math.max(...inside)) atAnEnd++;
    }
    expect(atAnEnd).toBeGreaterThan(50);
  });

  it("is not asked past either end of the armature", () => {
    for (const [from, to] of [[-0.001, 0.5], [0.5, 1.001], [NaN, 0.5], [0.5, NaN]] as const) expect(() => highestBetween(profile, from, to), `${from} to ${to}`).toThrow(/a station runs from 0 to 1/);
  });
});

describe("how thick what is under the hook is taken to be, and where thread over it lies", () => {
  it("no less than would lie on the surface, no less than what is known of it, and for that no thicker than the armature", () => {
    expect(roundUnder(0.3, 0.44, 0)).toBeCloseTo(0.07, 12);
    expect(roundUnder(0.3, 0.44, 0.105)).toBe(0.105);
    expect(roundUnder(0.3, 0.9, 0.105)).toBeCloseTo(0.3, 12);
    expect(roundUnder(0.3, 0.44, 0.5)).toBe(0.3);
    // A wire thicker than the armature it lies on is as thick as it is.
    expect(roundUnder(0.27, 1.07, 0)).toBeCloseTo(0.4, 12);
  });

  it("over the round of the wire, and straight from there on the line that touches both, also where that faces up past the side of the hook", () => {
    for (const [beside, lowest, radius] of [[0.3, 0.44, 0.105], [0.3, 0.44, 0], [0.62, 0.785, 0.105], [0.27, 1.07, 0], [0.27, 0.94, 0.2]] as const) {
      const round = roundUnder(beside, lowest, radius);
      let before = Infinity;
      for (let degrees = 0; degrees <= 180; degrees += 1) {
        const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
        const out = overWire(beside, lowest, radius, c);
        const where = `${beside}, ${lowest}, ${radius} at ${degrees} degrees`;
        expect(Number.isFinite(out), where).toBe(true);
        const [middle, aside] = [lowest - round, (lowest - round) * s];
        const wire = c > 0 && aside < round ? middle * c + Math.sqrt(round * round - aside * aside) : 0;
        expect(out, where).toBeGreaterThan(Math.max(beside, wire) - 1e-9);
        expect(out, where).toBeLessThan(lowest + 1e-12);
        expect(out, where).toBeLessThan(before + 1e-12);
        before = out;
      }
      expect(overWire(beside, lowest, radius, 1)).toBe(lowest);
      expect(overWire(beside, lowest, radius, -1)).toBe(beside);
    }
  });
});

describe("some turns drawn over a wire", () => {
  /** A wire that stands out to 0.42 mm under the hook from 6 mm to 7, on a level surface. */
  const level = threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.15 }, hook, bareRadiusProfile(hook), 0, materials).over;
  const under = { heights: { radii_mm: level.radii_mm.map((_, i) => ((i / last) * ZONE >= 6 && (i / last) * ZONE <= 7 ? 0.42 : 0)) }, radius_mm: 0.105 };
  const passes = threadWrap({ material: THREAD, from: 0.4, to: 0.7, layers: 2 }, hook, level, 0, materials);
  const lies = (thread_mm: number) => (k: number) => ({ inner_mm: Math.hypot(passes.geometry.positions[6 * k + 1]!, passes.geometry.positions[6 * k + 2]!) - T, thread_mm });

  it("moves what is over the wire alone, straight out, and leaves the buffers it was given", () => {
    const before = [passes.geometry.positions.slice(), passes.geometry.normals.slice()];
    const drawn = drawnOver(passes.geometry, 0, ZONE, under, lies(0));
    expect([passes.geometry.positions, passes.geometry.normals]).toEqual(before);
    expect([drawn.vertexCount, drawn.indices, drawn.u]).toEqual([passes.geometry.vertexCount, passes.geometry.indices, passes.geometry.u]);
    let moved = 0;
    for (let v = 0; v < drawn.vertexCount; v++) {
      const [a, b, n] = [vec(passes.geometry.positions, v), vec(drawn.positions, v), vec(drawn.normals, v)];
      expect(b[0]).toBe(a[0]);
      expect(Math.hypot(...n)).toBeCloseTo(1, 5);
      const more = Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]);
      expect(more).toBeGreaterThan(-1e-6);
      if (more < 1e-6) continue;
      moved++;
      expect(b[1]).toBeLessThan(0);
      expect(Math.abs(a[1] * b[2] - a[2] * b[1])).toBeLessThan(1e-6);
      expect(n[1] * b[1] + n[2] * b[2]).toBeGreaterThan(0);
      // A turn reaches half its width past the wire, and is out as far before that as the next cross-section goes.
      expect(b[0]).toBeGreaterThan(6 - 2 * W);
      expect(b[0]).toBeLessThan(7 + 2 * W);
    }
    expect(moved).toBeGreaterThan(50);
  });

  it("lies one thread higher over the wire for each layer that is under it", () => {
    const lowest = (thread_mm: number) => reachOut(drawnOver(passes.geometry, 0, ZONE, under, lies(thread_mm)), 6.5, 0);
    expect(lowest(0)).toBeCloseTo(0.42 + T, 3);
    expect(lowest(T)).toBeCloseTo(0.42 + 2 * T, 3);
  });
});

describe("what is wound right in front of a rib, with no bunch of fibers between", () => {
  const whole = { base: { g: hook, r_mm: 0.5 }, small: { g: buildArmature(nymph, "16"), r_mm: 0.7 }, tube: { g: buildArmature(plasticTube, "15mm"), r_mm: 1.7 }, double: { g: buildArmature(library.double_salmon!, "8"), r_mm: 0.9 } };
  const sets: Record<string, readonly Step[]> = {
    "a whip finish": [whip("one", 0.4, 5)],
    "a thread": [thread("one", 0.41, 0.25)],
    "a thread back and forth, and a whip finish on that": [thread("one", 0.375, 0.25, { layers: 2 }), whip("two", 0.37, 5)],
    "a thread to the rear, and a whip finish on that": [thread("one", 0.25, 0.375), whip("two", 0.37, 4)],
  };

  it.each(Object.entries(sets).flatMap(([name, more]) => [LIBRARY_WIRE, LIBRARY_LEAD].map((material) => ({ name: `${name}, ${material}`, more, material }))))("$name: nothing that is under it comes out through it, on two sizes of hook, a double and a tube", ({ more, material }) => {
    for (const [on, { g, r_mm }] of Object.entries(whole)) {
      const { steps, wire, off } = ribbed(more, { g, material, r_mm });
      const under = [wire, off.wrap.geometry];
      const [front, rear] = off.wrap.band_mm;
      for (const outcome of steps.slice(3)) {
        const turns = turnsOf(outcome);
        let [least, seen] = [Infinity, 0];
        for (let x = front + 0.013; x < rear; x += 0.06) {
          for (let degrees = -180; degrees < 180; degrees += Math.abs(degrees) < 60 ? 5 : 15) {
            const [out, has] = [reachOut(turns, x, degrees), Math.max(...under.map((mesh) => reachOut(mesh, x, degrees)))];
            if (out === 0 || has === 0) continue;
            seen++;
            least = Math.min(least, out - has);
          }
        }
        expect(seen, `${on}, ${outcome.step.id}`).toBeGreaterThan(40);
        expect(least, `${on}, ${outcome.step.id}`).toBeGreaterThan(0);
        under.push(turns);
      }
    }
  }, 30_000);

  it("on top it lies on what is there, as it would with no wire under the hook: a whip finish one thread higher than the turns that tie the rib off, and not 0.3 mm over them", () => {
    const { steps, kept, off } = ribbed([whip("one", 0.4, 5)]);
    const outcome = steps[3]!;
    if (outcome.status !== "built" || outcome.kind !== "whip") throw new Error("the whip finish is built");
    // The thread base is at 0.27 mm. The turns that tie the body off lie on that, and on one layer of the body's fibers, pressed to half: they are the highest that is there.
    expect(off.wrap.level_mm).toBeCloseTo(0.27, 9);
    expect(outcome.whip.level_mm).toBeCloseTo(0.27 + 0.04 + T, 9);
    const x = (off.wrap.band_mm[0] + off.wrap.band_mm[1]) / 2;
    for (const degrees of [180, 150, 120, 100, -100, -120, -150]) {
      // An edge of a turn lies half a thread lower than its middle, and the first turn a quarter of one lower than the last (whip.ts, K4 and K5).
      const out = reachOut(turnsOf(outcome), x, degrees) - outcome.whip.level_mm;
      expect(out, `${degrees} degrees`).toBeGreaterThan(0.25 * T);
      expect(out, `${degrees} degrees`).toBeLessThan(T + 1e-6);
    }
    // What comes after it finds it as high as it is over the wire, and on top as it is there.
    const at = (profile: RadiusProfile) => profileRadiusAt(profile, x / ZONE);
    const { surface, below, top, core } = kept.steps[3]!.left;
    expect(outcome.whip.over).toBe(surface);
    expect(at(surface)).toBeGreaterThan(at(off.over) + T - 1e-9);
    expect(at(below)).toBe(at(surface));
    expect([at(top), at(core)]).toEqual(Array(2).fill(expect.closeTo(outcome.whip.level_mm + T, 9)));
  });

  it("a thread that goes back and forth lies on itself over the wire too: as many of its thicknesses out as it has layers", () => {
    const out = [1, 2, 3].map((layers) => {
      const { steps, off } = ribbed([thread("one", 0.375, 0.25, { layers })]);
      return reachOut(turnsOf(steps[3]!), (off.wrap.band_mm[0] + off.wrap.band_mm[1]) / 2, 0);
    });
    expect(out[1]! - out[0]!).toBeCloseTo(T, 3);
    expect(out[2]! - out[1]!).toBeCloseTo(T, 3);
  });

  it("a head cement goes on such a whip finish as on any, and follows it over the wire", () => {
    const { steps } = ribbed([whip("one", 0.4, 5), { id: "drop", op: "head_cement", params: { material: "head_cement_clear", on: "one" } }]);
    const [turns, film] = [turnsOf(steps[3]!), steps[4]!];
    if (film.status !== "built" || film.kind !== "cement") throw new Error("the cement is built");
    const coat = { positions: film.cement.coat.positions, indices: film.cement.indices.subarray(0, film.cement.filmIndexCount) };
    for (const degrees of [0, 10, 25, 90, 180]) {
      const more = reachOut(coat, 4.3, degrees) - reachOut(turns, 4.3, degrees);
      expect(more, `${degrees} degrees`).toBeGreaterThan(0);
      expect(more, `${degrees} degrees`).toBeLessThan(0.03);
    }
  });

  it("the thread that ties the next body in goes over it, on both sizes", () => {
    for (const { g, r_mm } of [whole.base, whole.small]) {
      const { steps, wire, off } = ribbed([{ id: "front", op: "herl_wrap", params: { material: LIBRARY_HERL, from: 0.4, to: 0.05, strands: 2, turns: 6, profile: { type: "constant", r_mm: 0.9 } } }], { g, r_mm });
      const front = steps[3]!;
      if (front.status !== "built" || front.kind !== "shell" || !front.ties?.hold) throw new Error("the front body is tied in");
      let [least, seen] = [Infinity, 0];
      for (let x = off.wrap.band_mm[0] + 0.004; x < off.wrap.band_mm[1]; x += 0.02) {
        for (let degrees = -72; degrees <= 72; degrees += 4) {
          const [out, has] = [reachOut(front.ties.hold.wrap.geometry, x, degrees), Math.max(reachOut(wire, x, degrees), reachOut(off.wrap.geometry, x, degrees))];
          if (out === 0 || has === 0) continue;
          seen++;
          least = Math.min(least, out - has);
        }
      }
      expect(seen).toBeGreaterThan(200);
      expect(least).toBeGreaterThan(0.003);
    }
  });

  it("a body is round, and as thick all round as the end of the wire is out: one thinner than that is no longer what its step says there", () => {
    const { steps, off } = ribbed([{ id: "slim", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.4, to: 0.2, turns: 5, profile: { type: "constant", r_mm: 0.42 } } }]);
    const slim = steps[3]!;
    if (slim.status !== "built" || slim.kind !== "shell") throw new Error("the slim body is built");
    const [front, rear] = off.wrap.band_mm;
    expect(profileRadiusAt(slim.shell.over, (front + rear) / 2 / ZONE)).toBeGreaterThan(profileRadiusAt(off.over, (front + rear) / 2 / ZONE));
    expect(profileRadiusAt(slim.shell.over, (front - 0.5) / ZONE)).toBeCloseTo(0.42, 9);
  });
});
