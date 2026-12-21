/**
 * The step runner hands every generator the pattern's own seed, unchanged.
 * No generator reads a seed yet, so this is seen by watching the calls: the
 * thread wrap generator is wrapped in a spy that still builds the thread.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/wrap", async (original) => {
  const actual = await original<typeof import("../src/wrap")>();
  return { ...actual, threadWrap: vi.fn(actual.threadWrap) };
});

const { bareRadiusProfile, buildArmature, stackSteps } = await import("../src/index");
const { threadWrap } = await import("../src/wrap");
const { library, materials, patterns } = await import("./fixtures");

describe("the seed", () => {
  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))("$name: every generator is given the pattern's seed, unchanged", ({ pattern }) => {
    const spy = vi.mocked(threadWrap);
    spy.mockClear();
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    stackSteps(pattern, geometry, materials);
    const threadSteps = pattern.steps.filter((step) => step.op === "thread_wrap");
    expect(spy).toHaveBeenCalledTimes(threadSteps.length);
    spy.mock.calls.forEach(([params, g, under, seed, library_], i) => {
      expect(params).toBe(threadSteps[i]!.params);
      expect(g).toBe(geometry);
      expect(seed).toBe(pattern.seed);
      expect(library_).toBe(materials);
      if (i === 0) expect(Array.from(under.radii_mm)).toEqual(Array.from(bareRadiusProfile(geometry).radii_mm));
    });
  });

  it("is the same for every step of a pattern with more than one thread, and a seed of 0 stays 0", () => {
    const spy = vi.mocked(threadWrap);
    // The schema takes any whole number from 0 up, so seeds past 32 bits are passed on too.
    for (const seed of [0, 1, 4127, 2 ** 31 - 1, 2 ** 31, 2 ** 32, Number.MAX_SAFE_INTEGER]) {
      spy.mockClear();
      const pattern = patterns[0]!;
      const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
      stackSteps({ seed, steps: [base, { ...base, id: "again" }, { ...base, id: "third" }] }, buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials);
      expect(spy.mock.calls.map((call) => call[3])).toEqual([seed, seed, seed]);
    }
  });
});

describe("a generator that throws something other than an Error", () => {
  it("still has its step refused, with what it threw as the reason, and the next step built", () => {
    const spy = vi.mocked(threadWrap);
    const pattern = patterns[0]!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    spy.mockClear();
    spy.mockImplementationOnce(() => {
      throw "not an Error";
    });
    const { steps } = stackSteps({ seed: 0, steps: [base, { ...base, id: "next" }] }, buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials);
    expect(steps[0]).toEqual({ status: "refused", step: base, reason: "not an Error" });
    expect(steps[1]!.status).toBe("built");
  });
});
