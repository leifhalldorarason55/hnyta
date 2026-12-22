/**
 * What the step runner hands each generator: the pattern's own seed,
 * unchanged, the surface the steps before it left, and the step's own params
 * object unless seating moved one of its stations. A coil of wire is handed
 * the surface inside the beads instead. No generator reads a seed yet, so
 * this is seen by watching the calls: all five generators are wrapped in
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
vi.mock("../src/wire", async (original) => {
  const actual = await original<typeof import("../src/wire")>();
  return { ...actual, wireWrap: vi.fn(actual.wireWrap) };
});
vi.mock("../src/shell", async (original) => {
  const actual = await original<typeof import("../src/shell")>();
  return { ...actual, fiberWrap: vi.fn(actual.fiberWrap), herlWrap: vi.fn(actual.herlWrap) };
});

const { bareRadiusProfile, buildArmature, stackSteps } = await import("../src/index");
const { threadWrap } = await import("../src/wrap");
const { bead } = await import("../src/bead");
const { wireWrap } = await import("../src/wire");
const { fiberWrap, herlWrap } = await import("../src/shell");
const { beadThenThread, library, materials, patterns } = await import("./fixtures");

const byId = (id: string) => {
  const pattern = patterns.find((candidate) => candidate.id === id);
  if (!pattern) throw new Error(`the library has no pattern ${id}`);
  return { pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size) };
};
const surface = (profile: { radii_mm: Float64Array; cornerRadii_mm: Float64Array }) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

/** The made-up pattern's two steps: the nymph's bead, and the thread base it had from station 0.08, under the bead. */
const former = () => {
  const geometry = buildArmature(library[beadThenThread.armature.model]!, beadThenThread.armature.size);
  const beadStep = beadThenThread.steps.find((step) => step.op === "bead")!;
  const base = beadThenThread.steps.find((step) => step.op === "thread_wrap")!;
  if (base.op !== "thread_wrap") throw new Error("base is a thread wrap");
  return { geometry, beadStep, base };
};

describe("the seed", () => {
  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))("$name: every generator is given the pattern's seed, unchanged", ({ pattern }) => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const wires = vi.mocked(wireWrap);
    const fibers = vi.mocked(fiberWrap);
    const herls = vi.mocked(herlWrap);
    for (const spy of [threads, beads, wires, fibers, herls]) spy.mockClear();
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    stackSteps(pattern, geometry, materials);
    expect(threads).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "thread_wrap").length);
    expect(beads).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "bead").length);
    expect(wires).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "wire_wrap").length);
    expect(fibers).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "fiber_wrap").length);
    expect(herls).toHaveBeenCalledTimes(pattern.steps.filter((step) => step.op === "herl_wrap").length);
    // The nymph calls all five, so no generator's seed goes unwatched.
    if (pattern.id === "pheasant-tail-nymph-bh") expect([threads, beads, wires, fibers, herls].map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1, 1, 1]);
    for (const [, g, , seed, library_] of [...threads.mock.calls, ...beads.mock.calls, ...wires.mock.calls, ...fibers.mock.calls, ...herls.mock.calls]) {
      expect(g).toBe(geometry);
      expect(seed).toBe(pattern.seed);
      expect(library_).toBe(materials);
    }
  });

  it("is the same for every step of a pattern with a bead, a coil, two bodies and more than one thread, and a seed of 0 stays 0", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const wires = vi.mocked(wireWrap);
    const fibers = vi.mocked(fiberWrap);
    const herls = vi.mocked(herlWrap);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const weight = pattern.steps.find((step) => step.op === "wire_wrap")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    const abdomen = pattern.steps.find((step) => step.op === "fiber_wrap")!;
    const thorax = pattern.steps.find((step) => step.op === "herl_wrap")!;
    // The schema takes any whole number from 0 up, so seeds past 32 bits are passed on too.
    for (const seed of [0, 1, 4127, 2 ** 31 - 1, 2 ** 31, 2 ** 32, Number.MAX_SAFE_INTEGER]) {
      for (const spy of [threads, beads, wires, fibers, herls]) spy.mockClear();
      stackSteps({ seed, steps: [beadStep, weight, base, { ...base, id: "again" }, { ...base, id: "third" }, abdomen, thorax] }, geometry, materials);
      expect(beads.mock.calls.map((call) => call[3])).toEqual([seed]);
      expect(wires.mock.calls.map((call) => call[3])).toEqual([seed]);
      expect(threads.mock.calls.map((call) => call[3])).toEqual([seed, seed, seed]);
      expect(fibers.mock.calls.map((call) => call[3])).toEqual([seed]);
      expect(herls.mock.calls.map((call) => call[3])).toEqual([seed]);
    }
  });
});

describe("the params and the surface each generator is given", () => {
  it("Red Frances: no bead and no wire, so the thread generator gets the step's own params object, on the bare armature", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const wires = vi.mocked(wireWrap);
    threads.mockClear();
    beads.mockClear();
    wires.mockClear();
    const { pattern, geometry } = byId("red-frances-tube");
    stackSteps(pattern, geometry, materials);
    const threadSteps = pattern.steps.filter((step) => step.op === "thread_wrap");
    expect(threadSteps).toHaveLength(1);
    expect(beads).not.toHaveBeenCalled();
    expect(wires).not.toHaveBeenCalled();
    expect(threads).toHaveBeenCalledTimes(1);
    const [params, , under] = threads.mock.calls[0]!;
    expect(params).toBe(threadSteps[0]!.params);
    expect(surface(under)).toEqual(surface(bareRadiusProfile(geometry)));
  });

  it("A bead, then a thread from under it: the bead gets its step's own params on the bare armature, and the thread a copy with its start moved, on the surface the bead left", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    threads.mockClear();
    beads.mockClear();
    // The made-up pattern: the nymph's bead and the thread base it had before its lead wire.
    const { geometry, beadStep, base } = former();
    const { steps } = stackSteps(beadThenThread, geometry, materials);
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
    if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the bead is built");
    expect(under).toBe(placed.bead.over);
    expect(beads.mock.results[0]!.value).toBe(placed.bead);
  });

  it("Pheasant Tail Nymph: the lead wire gets a copy of its params with its start moved, on the surface inside the bead, and the thread its step's own params, on the sphere and the coil", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const wires = vi.mocked(wireWrap);
    threads.mockClear();
    beads.mockClear();
    wires.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const weight = pattern.steps.find((step) => step.op === "wire_wrap")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    const before = structuredClone(weight.params);

    // The bead: its step's own params, on the bare armature.
    expect(beads).toHaveBeenCalledTimes(1);
    const [beadParams, , beadUnder] = beads.mock.calls[0]!;
    expect(beadParams).toBe(beadStep.params);
    expect(surface(beadUnder)).toEqual(surface(bareRadiusProfile(geometry)));
    const placed = steps[0]!;
    if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the nymph's bead is built");

    // The coil: seating took `from` into the bore, so the generator gets a copy, and the pattern's own params are as they were.
    expect(wires).toHaveBeenCalledTimes(1);
    const [wireParams, , inside] = wires.mock.calls[0]!;
    const wound = steps[1]!;
    if (wound.status !== "built" || wound.kind !== "wire") throw new Error("the nymph's lead wire is built");
    expect(wireParams).not.toBe(weight.params);
    expect(wireParams).toEqual({ ...before, from: wound.seated![0]!.at });
    expect(weight.params).toEqual(before);
    // Its surface is not the one the bead returned. Where the bead is, it is what the bead was put on: here the bare
    // armature all along. It is a surface of its own, so the bead's result and the bare armature's are not written to.
    expect(inside).not.toBe(placed.bead.over);
    expect(inside).not.toBe(beadUnder);
    expect(surface(inside)).toEqual(surface(bareRadiusProfile(geometry)));
    expect(wires.mock.results[0]!.value).toBe(wound.wrap);

    // The thread: not moved, so its step's own params, on the runner's surface: the bead's sphere and the coil's crests.
    expect(threads).toHaveBeenCalledTimes(1);
    const [threadParams, , under] = threads.mock.calls[0]!;
    expect(threadParams).toBe(base.params);
    expect(under).not.toBe(wound.wrap.over);
    expect(under).not.toBe(placed.bead.over);
    for (let i = 0; i < 256; i++) {
      const source = i <= 54 ? placed.bead.over : wound.wrap.over;
      expect(under.radii_mm[i]).toBe(source.radii_mm[i]);
      expect(under.cornerRadii_mm[i]).toBe(source.cornerRadii_mm[i]);
    }
    expect(under.radii_mm[54]!).toBeGreaterThan(1);
    expect(wound.wrap.over.radii_mm[54]).toBeCloseTo(0.62, 12);
  });

  it("Pheasant Tail Nymph: the abdomen gets its step's own params, on the very surface the thread returned, and the thorax a copy with its end moved, on the very surface the abdomen returned", () => {
    const fibers = vi.mocked(fiberWrap);
    const herls = vi.mocked(herlWrap);
    fibers.mockClear();
    herls.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const abdomenStep = pattern.steps.find((step) => step.op === "fiber_wrap")!;
    const thoraxStep = pattern.steps.find((step) => step.op === "herl_wrap")!;
    const before = structuredClone(thoraxStep.params);
    const result = stackSteps(pattern, geometry, materials);
    const { steps } = result;
    const [laid, abdomen, thorax] = [steps[2]!, steps[5]!, steps[8]!];
    if (laid.status !== "built" || laid.kind !== "thread") throw new Error("the nymph's thread is built");
    if (abdomen.status !== "built" || abdomen.kind !== "shell") throw new Error("the nymph's abdomen is built");
    if (thorax.status !== "built" || thorax.kind !== "shell") throw new Error("the nymph's thorax is built");

    expect(fibers).toHaveBeenCalledTimes(1);
    const [abdomenParams, , underAbdomen] = fibers.mock.calls[0]!;
    expect(abdomenParams).toBe(abdomenStep.params);
    // The tail and the rib's tie-in between the two have no generator yet, and leave the surface as it was.
    expect(underAbdomen).toBe(laid.wrap.over);
    expect(fibers.mock.results[0]!.value).toBe(abdomen.shell);

    expect(herls).toHaveBeenCalledTimes(1);
    const [thoraxParams, , underThorax] = herls.mock.calls[0]!;
    expect(thoraxParams).not.toBe(thoraxStep.params);
    expect(thoraxParams).toEqual({ ...before, to: 55 / 255 });
    expect(thoraxStep.params).toEqual(before);
    expect(underThorax).toBe(abdomen.shell.over);
    expect(herls.mock.results[0]!.value).toBe(thorax.shell);
    expect(result.surface).toBe(thorax.shell.over);
  });

  it("a thread that seating does not move gets its step's own params object, bead or no bead", () => {
    const threads = vi.mocked(threadWrap);
    threads.mockClear();
    const { geometry, beadStep, base } = former();
    const clear = { ...base, id: "clear", params: { ...base.params, from: 0.5 } };
    stackSteps({ seed: 0, steps: [beadStep, clear, base] }, geometry, materials);
    expect(threads).toHaveBeenCalledTimes(2);
    expect(threads.mock.calls[0]![0]).toBe(clear.params);
    expect(threads.mock.calls[1]![0]).not.toBe(base.params);
    // With no bead before it, the thread from 0.08 is not moved either.
    threads.mockClear();
    stackSteps({ seed: 0, steps: [base] }, geometry, materials);
    expect(threads.mock.calls[0]![0]).toBe(base.params);
  });

  it("a coil that seating does not move gets its step's own params object, bead or no bead, and with no bead the very surface the step before it left", () => {
    const threads = vi.mocked(threadWrap);
    const wires = vi.mocked(wireWrap);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const weight = pattern.steps.find((step) => step.op === "wire_wrap")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    if (weight.op !== "wire_wrap") throw new Error("weight is a wire wrap");
    const clear = { ...weight, id: "clear", params: { ...weight.params, from: 0.6, to: 0.9 } };
    wires.mockClear();
    stackSteps({ seed: 0, steps: [beadStep, clear, weight] }, geometry, materials);
    expect(wires).toHaveBeenCalledTimes(2);
    expect(wires.mock.calls[0]![0]).toBe(clear.params);
    expect(wires.mock.calls[1]![0]).not.toBe(weight.params);
    // With no bead before it, the nymph's own lead wire is not moved, and lies on the surface the thread before it returned.
    wires.mockClear();
    threads.mockClear();
    stackSteps({ seed: 0, steps: [base, weight] }, geometry, materials);
    expect(wires.mock.calls[0]![0]).toBe(weight.params);
    expect(wires.mock.calls[0]![2]).toBe(threads.mock.results[0]!.value.over);
  });

  it("a step that seating refuses never reaches the generator", () => {
    const threads = vi.mocked(threadWrap);
    const wires = vi.mocked(wireWrap);
    threads.mockClear();
    wires.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const weight = pattern.steps.find((step) => step.op === "wire_wrap")!;
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    if (base.op !== "thread_wrap" || weight.op !== "wire_wrap") throw new Error("base is a thread wrap and weight a wire wrap");
    const under = { ...base, params: { ...base.params, from: 0.05, to: 0.15 } };
    const coilUnder = { ...weight, params: { ...weight.params, from: 0.05, to: 0.15 } };
    const { steps } = stackSteps({ seed: 0, steps: [beadStep, under, coilUnder] }, geometry, materials);
    expect(steps[1]!.status).toBe("refused");
    expect(steps[2]!.status).toBe("refused");
    expect(threads).not.toHaveBeenCalled();
    expect(wires).not.toHaveBeenCalled();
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
    // The made-up pattern's thread starts under the bead: had the bead been built, the thread would have been moved.
    const { geometry, beadStep, base } = former();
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

  it("the same for a coil: refused with what was thrown and what was moved, the bead still empty, and the coil after it taken into the bore", () => {
    const spy = vi.mocked(wireWrap);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const beadStep = pattern.steps.find((step) => step.op === "bead")!;
    const weight = pattern.steps.find((step) => step.op === "wire_wrap")!;
    spy.mockClear();
    spy.mockImplementationOnce(() => {
      throw "not an Error";
    });
    const { steps, surface: after } = stackSteps({ seed: 0, steps: [beadStep, weight, { ...weight, id: "next" }] }, geometry, materials);
    const first = steps[1]!;
    if (first.status !== "refused") throw new Error("the first coil is refused");
    expect(first.reason).toBe('not an Error (the step was seated first: from was moved from station 0.08 to station 0.140712, into the bore of the bead "bead")');
    expect(first.seated).toHaveLength(1);
    const next = steps[2]!;
    if (next.status !== "built" || next.kind !== "wire") throw new Error("the next coil is built");
    expect(next.seated).toEqual([{ field: "from", asked: 0.08, at: first.seated![0]!.at, against: "bore", by: "bead" }]);
    // The refused coil left the surface as the bead left it: the next one is the first coil the surface holds.
    expect(after.radii_mm[100]).toBeCloseTo(0.62, 12);
  });
});
