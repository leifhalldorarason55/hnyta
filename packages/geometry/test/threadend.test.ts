/**
 * The loose end a fly's thread is started over: where it lies, how much of it
 * the turns go over, what it keeps clear of, which step has one, and that the
 * thread itself knows nothing of it.
 *
 * What it should be is worked out here on its own, from the reading E1 in the
 * header of threadend.ts. golden.test.ts has its fingerprints.
 */
import type { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  stackSteps,
  threadStart,
  threadWrap,
  WIRE_SIDES,
  type ArmatureGeometry,
  type RadiusProfile,
  type StepOutcome,
  type ThreadEnd,
  type ThreadWrapParams,
  type Vec3,
} from "../src/index";
import { hexTube, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_LEAD, materials, middlesOf, norm, nymph, patterns, sub, vec } from "./fixtures";

const THREAD = "thread_8_0_black";
/** The thread's width, and the radius of a round cord with as much thread in it. */
const W = 0.12;
const R = Math.sqrt((0.12 * 0.03) / Math.PI);
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
const bare = bareRadiusProfile(hook);
const tube = buildArmature(hexTube, "10mm");
/** A thread as the nymph's: from station 0.51, behind its lead, to the bend. */
const wrapped = (changes: Partial<ThreadWrapParams>): ThreadWrapParams => ({ material: THREAD, from: 0.51, to: 1, pitch_mm: 0.15, ...changes });
/** The end of a thread laid by hand, and the turns the thread makes in each layer. */
const started = (changes: Partial<ThreadWrapParams>, on: ArmatureGeometry = hook, under: RadiusProfile = bareRadiusProfile(on)): ThreadEnd => {
  const params = wrapped(changes);
  return threadStart(params, on, under, materials, threadWrap(params, on, under, 0, materials));
};
/** The middles of the cord's cross-sections. */
const lineOf = ({ cord }: ThreadEnd): Vec3[] => middlesOf(cord);
const thread = (id: string, changes: Partial<ThreadWrapParams> = {}): Step => ({ id, op: "thread_wrap", params: wrapped(changes) });
const run = (steps: readonly Step[]) => stackSteps({ seed: 0, steps: [...steps] }, hook, materials).steps;
const builtThread = (outcome: StepOutcome) => {
  if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error(`expected a built thread, got ${outcome.status}`);
  return outcome;
};

describe("E1: where the end lies", () => {
  it("the nymph's lies along the top under its thread's first six turns, from 5.925 to 6.825 mm, and stands 4 mm out from there, 35 degrees up", () => {
    const { heldPieces, leaves_mm, radius_mm, cord } = started({});
    const line = lineOf(started({}));
    expect(radius_mm).toBeCloseTo(R, 12);
    expect(radius_mm).toBeCloseTo(0.034, 3);
    expect(heldPieces).toBe(6);
    expect(line).toHaveLength(6 + 1 + 3);
    // From the middle of the first turn on, a turn's pitch to a piece.
    for (let k = 0; k <= 6; k++) {
      expect(line[k]![0]).toBeCloseTo(0.51 * ZONE + W / 2 + k * 0.15, 3);
      expect(line[k]![1]).toBeCloseTo(0.24 + R, 5);
      expect(line[k]![2]).toBeCloseTo(0, 6);
    }
    expect(line[0]![0]).toBeCloseTo(5.925, 3);
    expect(leaves_mm[0]).toBeCloseTo(6.825, 3);
    const out = sub(line.at(-1)!, line[6]!);
    expect(norm(out)).toBeCloseTo(4, 5);
    expect((Math.atan2(out[1], out[0]) * 180) / Math.PI).toBeCloseTo(35, 3);
    expect(cord.sides).toBe(WIRE_SIDES);
    expect(cord.indices).toHaveLength(3 * 236);
  });

  it("each piece is under the thread when one more turn is on: the thread's middle comes over the top at every one of the places the pieces begin at", () => {
    const params = wrapped({});
    const { geometry } = threadWrap(params, hook, bare, 0, materials);
    const line = lineOf(started({}));
    const over: number[] = [];
    for (let k = 0; k < geometry.sectionCount; k++) {
      const [a, b] = [vec(geometry.positions, 2 * k), vec(geometry.positions, 2 * k + 1)];
      if (a[1] > 0 && Math.abs(a[2]) < 1e-6) over.push((a[0] + b[0]) / 2);
    }
    line.slice(0, 7).forEach(([x], k) => expect(over[k]!).toBeCloseTo(x, 3));
  });

  it.each([
    { name: "three turns: it lies under all of them", changes: { pitch_mm: undefined, turns: 3 }, held: 3, each: (0.49 * ZONE - W) / 3 },
    { name: "one and a half turns: under the one that is whole", changes: { pitch_mm: undefined, turns: 1.5 }, held: 1, each: (0.49 * ZONE - W) / 1.5 },
    { name: "six turns", changes: { pitch_mm: undefined, turns: 6 }, held: 6, each: (0.49 * ZONE - W) / 6 },
    { name: "three layers of four turns: under the four of the first", changes: { pitch_mm: undefined, turns: 4, layers: 3 }, held: 4, each: (0.49 * ZONE - W) / 4 },
  ])("a thread of $name", ({ changes, held, each }) => {
    const end = started(changes);
    expect(end.heldPieces).toBe(held);
    lineOf(end).slice(0, held + 1).forEach(([x], k) => expect(x).toBeCloseTo(0.51 * ZONE + W / 2 + k * each, 3));
  });

  it("goes the way the thread goes: to the front when it is wound to the front, as the mirror image of one wound to the rear", () => {
    const [toRear, toFront] = [lineOf(started({ from: 0.3, to: 0.9 })), lineOf(started({ from: 0.7, to: 0.1 }))];
    toFront.forEach(([x, y, z], k) => {
      expect(x).toBeCloseTo(ZONE - toRear[k]![0], 4);
      expect([y, z]).toEqual([expect.closeTo(toRear[k]![1], 5), expect.closeTo(toRear[k]![2], 5)]);
    });
    expect(toFront.at(-1)![0]).toBeLessThan(toFront[0]![0]);
  });

  it("on a hex tube it lies on the flat that is on top, and not out where the corners are", () => {
    const line = lineOf(started({ from: 0.5, material: "thread_8_0_red", pitch_mm: undefined }, tube));
    for (const [, y] of line.slice(0, 7)) expect(y).toBeCloseTo(1.5 * Math.cos(Math.PI / 6) + R, 5);
  });

  it("no part of it goes into what is under it or in its way: over a step in the surface, up to a body behind it, and down a hook's bend", () => {
    const stepped = (r_mm: (station: number) => number): RadiusProfile => {
      const radii_mm = bare.radii_mm.map((_, i) => r_mm(i / 255));
      return { radii_mm, cornerRadii_mm: radii_mm };
    };
    const cases: readonly (readonly [RadiusProfile, Partial<ThreadWrapParams>])[] = [
      [stepped((s) => (s < 0.6 ? 0.62 : 0.24)), {}],
      [stepped((s) => (s > 0.58 ? 0.62 : 0.24)), {}],
      [stepped((s) => (s > 0.67 ? 2.2 : 0.24)), { to: 0.66 }],
      [bare, { from: 0.95 }],
    ];
    for (const [under, changes] of cases) {
      const line = lineOf(started(changes, hook, under));
      line.slice(1).forEach((b, k) => {
        const a = line[k]!;
        for (let i = 0; i <= 20; i++) {
          const at = a.map((x, axis) => x + (b[axis]! - x) * (i / 20)) as unknown as Vec3;
          if (at[0] > ZONE) continue;
          const sample = (at[0] / ZONE) * 255;
          const [low, high] = [under.radii_mm[Math.floor(sample)]!, under.radii_mm[Math.min(255, Math.ceil(sample))]!];
          expect(Math.hypot(at[1], at[2])).toBeGreaterThan(low + (high - low) * (sample - Math.floor(sample)) + R - 1e-4);
        }
      });
      expect(line.slice(line.length - 3).reduce((sum, at, k) => sum + norm(sub(at, line[line.length - 4 + k]!)), 0)).toBeCloseTo(4, 4);
    }
  });
});

describe("which step has one", () => {
  it("the first thread of a pattern and no later one: not a second wrap, whether of the same thread or another", () => {
    const steps = run([thread("first"), thread("second", { from: 1, to: 0.6 }), thread("red", { material: "thread_8_0_red" })]);
    expect(builtThread(steps[0]!).start).toBeDefined();
    for (const outcome of steps.slice(1)) expect(builtThread(outcome)).not.toHaveProperty("start");
  });

  it("whatever is put on before the thread, and not a wrap that is refused: then the next one is the first", () => {
    const steps = run([
      { id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0 } },
      { id: "weight", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.3, to: 0.5 } },
      { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.9, to: 0.7, turns: 3, profile: { type: "constant", r_mm: 0.5 } } },
      thread("refused", { pitch_mm: 0.01 }),
      thread("first"),
      thread("second"),
    ]);
    expect(steps.map(({ status }) => status)).toEqual(["built", "built", "built", "refused", "built", "built"]);
    expect(steps[3]).not.toHaveProperty("start");
    expect(builtThread(steps[4]!).start).toBeDefined();
    expect(builtThread(steps[5]!)).not.toHaveProperty("start");
  });

  it("not a thread that comes after another step's own: a whip finish that names its thread has laid one", () => {
    const steps = run([{ id: "head", op: "whip_finish", params: { station: 0.1, material: THREAD } }, thread("after")]);
    expect(steps[0]).not.toHaveProperty("start");
    expect(builtThread(steps[1]!)).not.toHaveProperty("start");
  });

  it("a thread that is moved to rest against a bead starts over its end there", () => {
    const steps = run([{ id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0 } }, thread("first", { from: 0.08 })]);
    const { start, seated } = builtThread(steps[1]!);
    expect(seated).toHaveLength(1);
    expect(lineOf(start!)[0]![0]).toBeCloseTo((55 / 255) * ZONE + W / 2, 3);
  });

  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))("$name: one step has one, its first thread, and the thread, its surface and its turns are what the generator makes without it", ({ pattern }) => {
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, geometry, materials);
    const withOne = steps.filter((outcome) => "start" in outcome);
    expect(withOne.map(({ step }) => step.op)).toEqual(["thread_wrap"]);
    const { wrap, start, step } = builtThread(withOne[0]!);
    if (step.op !== "thread_wrap") throw new Error("a thread is a thread_wrap's");
    const alone = threadWrap(step.params, geometry, bareRadiusProfile(geometry), 0, materials);
    expect(wrap.geometry.positions).toEqual(alone.geometry.positions);
    expect(wrap.totalTurns).toBe(alone.totalTurns);
    expect(start!.heldPieces).toBe(6);
    // The next step lies on the wrap's surface: nothing of the end is in it.
    const last = Math.round(0.9 * 255);
    expect(wrap.over.radii_mm[last]).toBeCloseTo(alone.over.radii_mm[last]!, 12);
  });
});

describe("the operation contract", () => {
  it("the same input gives the same bytes, in fresh arrays, and nothing it was given is written to", () => {
    const params = wrapped({});
    const before = JSON.stringify([params, hook, Array.from(bare.radii_mm), materials]);
    const [once, twice] = [started({}), started({})];
    for (const key of ["positions", "normals", "u", "indices"] as const) {
      expect(once.cord[key]).toEqual(twice.cord[key]);
      once.cord[key].fill(0);
    }
    expect(started({}).cord.positions).toEqual(twice.cord.positions);
    expect(JSON.stringify([params, hook, Array.from(bare.radii_mm), materials])).toBe(before);
  });
});
