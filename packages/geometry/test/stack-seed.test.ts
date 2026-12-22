/**
 * What the step runner hands each generator: the pattern's own seed,
 * unchanged, the surface the steps before it left, and the step's own params
 * object unless seating moved one of its stations. No generator reads a seed
 * yet, so this is seen by watching the calls: both generators are wrapped in
 * spies that still build.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/wrap", async (original) => {
  const actual = await original<typeof import("../src/wrap")>();
  return { ...actual, threadWrap: vi.fn(actual.threadWrap) };
});
vi.mock("../src/bead", async (original) => {
  const actual = await original<typeof import("../src/bead")>();
  return { ...actual, bead: vi.fn(actual.bead) };
});

const { bareRadiusProfile, buildArmature, stackSteps } = await import("../src/index");
const { threadWrap } = await import("../src/wrap");
const { bead } = await import("../src/bead");
const { library, materials, patterns } = await import("./fixtures");

const byId = (id: string) => {
  const pattern = patterns.find((candidate) => candidate.id === id);
  if (!pattern) throw new Error(`the library has no pattern ${id}`);
  return { pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size) };
};
const surface = (profile: { radii_mm: Float64Array; cornerRadii_mm: Float64Array }) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

describe("the seed", () => {
  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))("$name: every generator is given the pattern's seed, unchanged", ({ pattern }) => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    threads.mockClear();
    beads.mockClear();
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    stackSteps(pattern, geometry, materials);
    expect(threads).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "thread_wrap").length);
    expect(beads).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "bead").length);
    for (const [, g, , seed, library_] of [...threads.mock.calls, ...beads.mock.calls]) {
      expect(g).toBe(geometry);
      expect(seed).toBe(pattern.seed);
      expect(library_).toBe(materials);
    }
  });

  it("is the same for every step of a pattern with a bead and more than one thread, and a seed of 0 stays 0", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    // The schema takes any whole number from 0 up, so seeds past 32 bits are passed on too.
    for (const seed of [0, 1, 4127, 2 ** 31 - 1, 2 ** 31, 2 ** 32, Number.MAX_SAFE_INTEGER]) {
      threads.mockClear();
      beads.mockClear();
      stackSteps({ seed, steps: [beadStep, base, { ...base, id: "again" }, { ...base, id: "third" }] }, geometry, materials);
      expect(beads.mock.calls.map((call) => call[3])).toEqual([seed]);
      expect(threads.mock.calls.map((call) => call[3])).toEqual([seed, seed, seed]);
    }
  });
});

describe("the params and the surface each generator is given", () => {
  it("Red Frances: no bead, so the thread generator gets the step's own params object, on the bare armature", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    threads.mockClear();
    beads.mockClear();
    const { pattern, geometry } = byId("red-frances-tube");
    stackSteps(pattern, geometry, materials);
    const threadSteps = pattern.steps.filter((step) => step.op === "thread_wrap");
    expect(threadSteps).toHaveLength(1);
    expect(beads).not.toHaveBeenCalled();
    expect(threads).toHaveBeenCalledTimes(1);
    const [params, , under] = threads.mock.calls[0]!;
    expect(params).toBe(threadSteps[0]!.params);
    expect(surface(under)).toEqual(surface(bareRadiusProfile(geometry)));
  });

  it("Pheasant Tail Nymph: the bead gets its step's own params on the bare armature, and the thread a copy with its start moved, on the surface the bead left", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    threads.mockClear();
    beads.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    const before = structuredClone(base.params);

    expect(beads).toHaveBeenCalledTimes(1);
    const [beadParams, , beadUnder] = beads.mock.calls[0]!;
    expect(beadParams).toBe(beadStep.params);
    expect(surface(beadUnder)).toEqual(surface(bareRadiusProfile(geometry)));

    expect(threads).toHaveBeenCalledTimes(1);
    const [params, , under] = threads.mock.calls[0]!;
    // Seating moved `from`, so the generator gets a copy, and the pattern's own params are as they were.
    expect(params).not.toBe(base.params);
    expect(params).toEqual({ ...before, from: 55 / 255 });
    expect(base.params).toEqual(before);
    // The surface is the very one the bead returned.
    const placed = steps[0]!;
    if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the nymph's bead is built");
    expect(under).toBe(placed.bead.over);
    expect(beads.mock.results[0]!.value).toBe(placed.bead);
  });

  it("a thread that seating does not move gets its step's own params object, bead or no bead", () => {
    const threads = vi.mocked(threadWrap);
    threads.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    if (base.op !== "thread_wrap") throw new Error("base is a thread wrap");
    const clear = { ...base, id: "clear", params: { ...base.params, from: 0.5 } };
    stackSteps({ seed: 0, steps: [beadStep, clear, base] }, geometry, materials);
    expect(threads).toHaveBeenCalledTimes(2);
    expect(threads.mock.calls[0]![0]).toBe(clear.params);
    expect(threads.mock.calls[1]![0]).not.toBe(base.params);
    // With no bead before it, the nymph's own thread step is not moved either.
    threads.mockClear();
    stackSteps({ seed: 0, steps: [base] }, geometry, materials);
    expect(threads.mock.calls[0]![0]).toBe(base.params);
  });

  it("a step that seating refuses never reaches the generator", () => {
    const threads = vi.mocked(threadWrap);
    threads.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    if (base.op !== "thread_wrap") throw new Error("base is a thread wrap");
    const under = { ...base, params: { ...base.params, from: 0.05, to: 0.15 } };
    const { steps } = stackSteps({ seed: 0, steps: [beadStep, under] }, geometry, materials);
    expect(steps[1]!.status).toBe("refused");
    expect(threads).not.toHaveBeenCalled();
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

  it("the same for a bead: refused with what was thrown, no keep-out, and the thread after it built where the pattern puts it", () => {
    const spy = vi.mocked(bead);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    spy.mockClear();
    spy.mockImplementationOnce(() => {
      throw "not an Error";
    });
    const { steps, keepOuts } = stackSteps({ seed: 0, steps: [beadStep, base] }, geometry, materials);
    expect(steps[0]).toEqual({ status: "refused", step: beadStep, reason: "not an Error" });
    expect(keepOuts).toEqual([]);
    expect(steps[1]!.status).toBe("built");
    expect(steps[1]).not.toHaveProperty("seated");
  });
});
