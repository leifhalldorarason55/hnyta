/**
 * What the step runner hands each generator: its own step's seed, the surface
 * the steps before it left, and the step's own params object unless seating
 * moved one of its stations. A coil of wire is handed the surface inside the
 * beads instead, a tail, a bunch and a wire that is tied in the thread they are
 * pinned with, that wire the surface on the hook's underside too, a rib the
 * wire it takes, a wing case the thread and the bunch it folds, a whip finish
 * the thread, its place and the legs it holds, and a head cement the turns it
 * is put on. Most generators do not read their seed, so this is seen by
 * watching the calls: all twelve generators are wrapped in spies that still
 * build, and so is what holds a body: its tie-in, which is handed its step's
 * seed, the thread and how high the surface is on each side, its free end, and
 * what ties it off, which is handed the body as built, the thread and the
 * beads. So is what ties a rib off: the place for its turns, which is handed the
 * turns that tie off what was wound before it too, and the turns drawn over its
 * wire. seed.test.ts has what a step's seed is.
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
vi.mock("../src/tail", async (original) => {
  const actual = await original<typeof import("../src/tail")>();
  return { ...actual, tailTieIn: vi.fn(actual.tailTieIn) };
});
vi.mock("../src/tiein", async (original) => {
  const actual = await original<typeof import("../src/tiein")>();
  return { ...actual, tieIn: vi.fn(actual.tieIn) };
});
vi.mock("../src/waist", async (original) => {
  const actual = await original<typeof import("../src/waist")>();
  return { ...actual, waistTieIn: vi.fn(actual.waistTieIn) };
});
vi.mock("../src/wiretie", async (original) => {
  const actual = await original<typeof import("../src/wiretie")>();
  return { ...actual, wireTieIn: vi.fn(actual.wireTieIn) };
});
vi.mock("../src/rib", async (original) => {
  const actual = await original<typeof import("../src/rib")>();
  return { ...actual, ribHelix: vi.fn(actual.ribHelix) };
});
vi.mock("../src/wingcase", async (original) => {
  const actual = await original<typeof import("../src/wingcase")>();
  return { ...actual, wingCase: vi.fn(actual.wingCase) };
});
vi.mock("../src/wingbutts", async (original) => {
  const actual = await original<typeof import("../src/wingbutts")>();
  return { ...actual, wingFromButts: vi.fn(actual.wingFromButts) };
});

vi.mock("../src/whip", async (original) => {
  const actual = await original<typeof import("../src/whip")>();
  return { ...actual, whipFinish: vi.fn(actual.whipFinish) };
});
vi.mock("../src/cement", async (original) => {
  const actual = await original<typeof import("../src/cement")>();
  return { ...actual, headCement: vi.fn(actual.headCement) };
});
vi.mock("../src/tieoff", async (original) => {
  const actual = await original<typeof import("../src/tieoff")>();
  return { ...actual, tieOffAt: vi.fn(actual.tieOffAt), ribBandAt: vi.fn(actual.ribBandAt), tiedOver: vi.fn(actual.tiedOver) };
});

vi.mock("../src/hold", async (original) => {
  const actual = await original<typeof import("../src/hold")>();
  return { ...actual, holdAt: vi.fn(actual.holdAt) };
});
vi.mock("../src/strand", async (original) => {
  const actual = await original<typeof import("../src/strand")>();
  return { ...actual, strandOf: vi.fn(actual.strandOf) };
});

const { bareRadiusProfile, buildArmature, profileRadiusAt, stackSteps, stepSeed } = await import("../src/index");
const { threadWrap } = await import("../src/wrap");
const { bead } = await import("../src/bead");
const { wireWrap } = await import("../src/wire");
const { fiberWrap, herlWrap } = await import("../src/shell");
const { tailTieIn } = await import("../src/tail");
const { tieIn } = await import("../src/tiein");
const { waistTieIn } = await import("../src/waist");
const { wireTieIn } = await import("../src/wiretie");
const { ribHelix } = await import("../src/rib");
const { wingCase } = await import("../src/wingcase");
const { wingFromButts } = await import("../src/wingbutts");
const { whipFinish } = await import("../src/whip");
const { headCement } = await import("../src/cement");
const { ribBandAt, tiedOver, tieOffAt } = await import("../src/tieoff");
const { holdAt } = await import("../src/hold");
const { strandOf } = await import("../src/strand");
const { whereOver } = await import("../src/surface");
const { beadThenThread, library, materials, NYMPH_FROM_TIPS, NYMPH_THREAD, patterns } = await import("./fixtures");
const { fromTips } = await import("./fromTips");

const byId = (id: string) => {
  const pattern = patterns.find((candidate) => candidate.id === id);
  if (!pattern) throw new Error(`the library has no pattern ${id}`);
  return { pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size) };
};
/** The library's nymph, and the same one with its wing case folded from the tips of its bunch and a thorax up to the bead (fromTips.ts): the runner has more to move and less to look out for there. */
const NYMPHS = [
  { fly: "Pheasant Tail Nymph", waist: true, nymph: () => byId("pheasant-tail-nymph-bh") },
  { fly: "The nymph folded from tips", waist: false, nymph: () => ({ ...byId("pheasant-tail-nymph-bh"), pattern: fromTips(byId("pheasant-tail-nymph-bh").pattern) }) },
] as const;
const surface = (profile: { radii_mm: Float64Array; cornerRadii_mm: Float64Array }) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

/** The made-up pattern's two steps: the nymph's bead, and the thread base it had from station 0.08, under the bead. */
const former = () => {
  const geometry = buildArmature(library[beadThenThread.armature.model]!, beadThenThread.armature.size);
  const beadStep = beadThenThread.steps.find((step) => step.op === "bead")!;
  const base = beadThenThread.steps.find((step) => step.op === "thread_wrap")!;
  if (base.op !== "thread_wrap") throw new Error("base is a thread wrap");
  return { geometry, beadStep, base };
};

/** Every generator's spy, by the operation it builds. A tie_in has three: one for fibers, one for fibers bound by their middle, and one for wire. A wing_case has one for each end of a bunch it can be folded from. */
const spies = {
  bead: vi.mocked(bead),
  wire_wrap: vi.mocked(wireWrap),
  thread_wrap: vi.mocked(threadWrap),
  tail_tie_in: vi.mocked(tailTieIn),
  tie_in: vi.mocked(tieIn),
  "tie_in by the middle": vi.mocked(waistTieIn),
  "tie_in of wire": vi.mocked(wireTieIn),
  fiber_wrap: vi.mocked(fiberWrap),
  rib_helix: vi.mocked(ribHelix),
  herl_wrap: vi.mocked(herlWrap),
  wing_case: vi.mocked(wingCase),
  "wing_case of butts": vi.mocked(wingFromButts),
  whip_finish: vi.mocked(whipFinish),
  head_cement: vi.mocked(headCement),
};
const OPS = Object.keys(spies) as (keyof typeof spies)[];
/** The generator that builds a step of a pattern. */
const generatorOf = (step: { readonly op: string; readonly params: object }, { steps }: { readonly steps: readonly { readonly id: string; readonly params: object }[] }) => {
  const { material, buttLength, tieIn: folds } = step.params as { material?: string; buttLength?: object; tieIn?: string };
  if (step.op === "wing_case") return steps.some(({ id, params }) => id === folds && "buttLength" in params) ? "wing_case of butts" : step.op;
  if (step.op !== "tie_in") return step.op;
  return materials[material!]?.kind === "wire" ? "tie_in of wire" : buttLength ? "tie_in by the middle" : step.op;
};
/** The calls the runner made to the generator of an operation, in order. A tail, a bunch, a wire that is tied in and a wing case wind the turns that pin them with threadWrap too, and pull them tight themselves, and a body and a rib are tied off with turns of whipFinish: those calls are theirs, known by the surface they leave, and are left out. */
// A thread_wrap that comes over the end of a rib is wound twice, on what is there all round and on what is there on top (stack.ts, woundRound): only the second call counts.
const callsTo = (op: keyof typeof spies): readonly (readonly unknown[])[] => {
  const bands = vi.mocked(ribBandAt).mock.results.map((result) => (result.type === "return" ? result.value?.over : undefined));
  const secured = vi.mocked(wingFromButts).mock.results.map((result) => (result.type === "return" ? result.value.fromButts!.secure.over : undefined));
  const pins = [tailTieIn, tieIn, waistTieIn, wireTieIn, wingCase, wingFromButts, tieOffAt].flatMap((pinned) => (vi.mocked(pinned) as (typeof spies)["tie_in"]).mock.results.map((result) => (result.type === "return" ? (result.value as { wrap: { over: object } } | undefined)?.wrap.over : undefined))).concat(bands, secured);
  const { calls, results } = spies[op].mock;
  if (op !== "thread_wrap" && op !== "whip_finish") return calls;
  const own = (calls as readonly (readonly unknown[])[]).filter((_, i) => results[i]!.type !== "return" || !pins.includes((results[i]!.value as { over: (typeof pins)[number] }).over));
  return own.filter(([params, , , seed], i) => op !== "thread_wrap" || own[i + 1]?.[0] !== params || own[i + 1]?.[3] !== seed);
};

/** The seed and the library a call was given. The generator of a wire's tie_in has the surface on the underside before them. */
const seedAndLibrary = (op: keyof typeof spies, call: readonly unknown[]) => (op === "tie_in of wire" ? call.slice(4, 6) : call.slice(3, 5));

describe("the seed", () => {
  it.each([...patterns, { ...NYMPH_FROM_TIPS, id: "the nymph folded from tips" }].map((pattern) => ({ name: pattern.id, pattern })))("$name: every generator is given its own step's seed, the armature and the library", ({ pattern }) => {
    for (const op of OPS) spies[op].mockClear();
    for (const tied of [vi.mocked(tieOffAt), vi.mocked(ribBandAt)]) tied.mockClear();
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, geometry, materials);
    // The nymph and the one folded from tips call all fourteen between them, so no generator's seed goes unwatched. On the Red Frances's hex tube neither tail reaches the generator, nor does a tie_in or a rib.
    const built = steps.filter((outcome) => outcome.status === "built").map((outcome) => outcome.step);
    const [bunch, wing] = pattern.id === "pheasant-tail-nymph-bh" ? (["tie_in by the middle", "wing_case of butts"] as const) : (["tie_in", "wing_case"] as const);
    const nymph = ["bead", "wire_wrap", "thread_wrap", "tail_tie_in", "tie_in of wire", "fiber_wrap", "rib_helix", "thread_wrap", bunch, "herl_wrap", wing, "whip_finish"];
    expect(built.map((step) => generatorOf(step, pattern))).toEqual(pattern.id === "red-frances-tube" ? ["thread_wrap", "whip_finish"] : pattern.id === "pheasant-tail-nymph-bh" ? [...nymph, "head_cement"] : nymph);
    for (const op of OPS) {
      const own = built.filter((step) => generatorOf(step, pattern) === op);
      expect(callsTo(op)).toHaveLength(own.length);
      own.forEach((step, i) => {
        const call = callsTo(op)[i]!;
        const [seed, library_] = seedAndLibrary(op, call);
        const g = call[1];
        expect(g).toBe(geometry);
        expect(seed).toBe(stepSeed(pattern.seed, step.id));
        expect(library_).toBe(materials);
      });
    }
  });

  it("is one of its own for every step of a pattern with a bead, a coil, a tail, two bodies, a rib, a wing case and more than one thread, whatever the pattern's seed", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const [beadStep, weight, base, tail, bunch, wire, abdomen, rib, thorax, wingcase] = (["bead", "wire_wrap", "thread_wrap", "tail_tie_in", "tie_in by the middle", "tie_in of wire", "fiber_wrap", "rib_helix", "herl_wrap", "wing_case of butts"] as const).map((op) => pattern.steps.find((step) => generatorOf(step, pattern) === op)!);
    const steps = [beadStep!, weight!, base!, { ...base!, id: "again" }, { ...base!, id: "third" }, tail!, wire!, abdomen!, rib!, bunch!, thorax!, wingcase!];
    // The schema takes any whole number from 0 up, so seeds past 32 bits count too.
    for (const seed of [0, 1, 4127, 2 ** 31 - 1, 2 ** 31, 2 ** 32, Number.MAX_SAFE_INTEGER]) {
      for (const op of OPS) spies[op].mockClear();
      for (const tied of [vi.mocked(tieOffAt), vi.mocked(ribBandAt)]) tied.mockClear();
      stackSteps({ seed, steps }, geometry, materials);
      const given = OPS.flatMap((op) => callsTo(op).map((call) => seedAndLibrary(op, call)[0]));
      const wanted = OPS.flatMap((op) => steps.filter((step) => generatorOf(step, { steps }) === op).map((step) => stepSeed(seed, step.id)));
      expect(given).toEqual(wanted);
      expect(new Set(given).size).toBe(12);
    }
  });
});

describe("the nymph with its rib tied off, beside the same one whose rib is not", () => {
  const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
  const tied = stackSteps(pattern, geometry, materials);
  vi.mocked(ribBandAt).mockReturnValueOnce(undefined);
  const untied = stackSteps(pattern, geometry, materials);
  /** Every buffer and number of what a step made, by its name, but for the step itself. */
  const all = (made: unknown, name = ""): readonly (readonly [string, unknown])[] =>
    // The butts of the tail are given pose by pose.
    typeof made === "function" ? all(made({ lift: 0.5, trim: 0.5 }), name) : ArrayBuffer.isView(made) || typeof made !== "object" || made === null ? [[name, made]] : Object.entries(made).flatMap(([key, value]) => (key === "step" ? [] : all(value, `${name}.${key}`)));
  const same = (a: unknown, b: unknown) => (ArrayBuffer.isView(a) && ArrayBuffer.isView(b) ? Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength)) : Object.is(a, b));
  /** What differs between the two in a step. */
  const differs = (step: number) => {
    const [one, other] = [all(tied.steps[step]), all(untied.steps[step])];
    expect(one.map(([name]) => name)).toEqual(other.map(([name]) => name));
    return one.flatMap(([name, value], i) => (same(value, other[i]![1]) ? [] : [name]));
  };

  /** The number of one of the nymph's steps, counted from 0. */
  const nth = (id: string): number => pattern.steps.findIndex((step) => step.id === id);

  it("nothing that is seen of the fly is moved by it: the wing case, its fibers, the thorax's herl, the legs, the whip finish and the cement are where they are without, to the last bit", () => {
    expect([tied, untied].map(({ steps }) => steps[nth("rib")]).map((rib) => rib?.status === "built" && rib.kind === "rib" && rib.off !== undefined)).toEqual([true, false]);
    for (const id of ["bead", "weight", "base", "tail", "rib_tiein", "abdomen", "wingcase", "whip", "cement"]) expect(differs(nth(id)), id).toEqual([]);
    expect(surface(tied.surface)).toEqual(surface(untied.surface));
    // The turns are under the base of thread for the thorax. Of what comes over that, the bunch leaves another surface and is bound by another thread, and the thorax lies on another, and has another way back to where it starts, over those turns: its herl, its shell and its tie-off are the same.
    const bunch = differs(nth("wingcase_tiein"));
    expect(bunch.length).toBeGreaterThan(0);
    expect(bunch.filter((name) => !/\.(over|below)\.|^\.tieIn(\.butts)?\.wrap\.geometry\./.test(name))).toEqual([]);
    const thorax = differs(nth("thorax"));
    expect(thorax.length).toBeGreaterThan(0);
    expect(thorax.filter((name) => !/^\.(ahead\.geometry|shell\.under|core|ties\.hold|ties\.strand\.way\.core)\./.test(name))).toEqual([]);
  });

  it("and of those two threads what goes over the turns that tie it off, 0.03 mm further out, and over the end of its wire under the hook, up to 0.135 mm", () => {
    for (const [id, most_mm, points] of [["thorax_base", 0.135, 386], ["wingcase_tiein", 0.135, 344]] as const) {
      const [now, was] = [tied, untied].map(({ steps }) => all(steps[nth(id)]).find(([name]) => name.endsWith("wrap.geometry.positions"))![1] as Float32Array) as [Float32Array, Float32Array];
      let [moved, most] = [0, 0];
      for (let v = 0; v < now.length; v += 3) {
        const further = Math.hypot(now[v + 1]!, now[v + 2]!) - Math.hypot(was[v + 1]!, was[v + 2]!);
        expect(now[v]).toBe(was[v]);
        for (const axis of [1, 2]) if (now[v + axis] !== was[v + axis]) moved++;
        most = Math.max(most, further);
        expect(further).toBeGreaterThan(-1e-6);
      }
      expect(most, id).toBeCloseTo(most_mm, 4);
      expect(moved, id).toBe(points);
    }
  });
});

/** What a body that is wound behind the tips of the nymph's third bunch keeps behind, besides the bead. */
const tips = (rear: number) => ({ by: "wingcase_tiein", front: null, rear, tips: true });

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

  it("Pheasant Tail Nymph: the lead wire gets a copy of its params with its front end moved, on the surface inside the bead, and the thread its step's own params, on the sphere and the coil", () => {
    const threads = vi.mocked(threadWrap);
    const beads = vi.mocked(bead);
    const wires = vi.mocked(wireWrap);
    for (const op of OPS) spies[op].mockClear();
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

    // The coil: seating took `to` into the bore, so the generator gets a copy, and the pattern's own params are as they were.
    expect(wires).toHaveBeenCalledTimes(1);
    const [wireParams, , inside] = wires.mock.calls[0]!;
    const wound = steps[1]!;
    if (wound.status !== "built" || wound.kind !== "wire") throw new Error("the nymph's lead wire is built");
    expect(wireParams).not.toBe(weight.params);
    expect(wireParams).toEqual({ ...before, to: wound.seated![0]!.at });
    expect(weight.params).toEqual(before);
    // Its surface is not the one the bead returned. Where the bead is, it is what the bead was put on: here the bare
    // armature all along. It is a surface of its own, so the bead's result and the bare armature's are not written to.
    expect(inside).not.toBe(placed.bead.over);
    expect(inside).not.toBe(beadUnder);
    expect(surface(inside)).toEqual(surface(bareRadiusProfile(geometry)));
    expect(wires.mock.results[0]!.value).toBe(wound.wrap);

    // The thread: not moved, so its step's own params, on the runner's surface: the bead's sphere and the coil's crests.
    // The other thread is the one under the thorax.
    expect(callsTo("thread_wrap")).toHaveLength(2);
    const [threadParams, , under] = threads.mock.calls[0]!;
    expect(threadParams).toBe(base.params);
    expect(under).not.toBe(wound.wrap.over);
    expect(under).not.toBe(placed.bead.over);
    for (let i = 0; i < 256; i++) {
      const source = i <= 50 ? placed.bead.over : wound.wrap.over;
      expect(under.radii_mm[i]).toBe(source.radii_mm[i]);
      expect(under.cornerRadii_mm[i]).toBe(source.cornerRadii_mm[i]);
    }
    expect(under.radii_mm[50]!).toBeGreaterThan(1);
    expect(wound.wrap.over.radii_mm[50]).toBeCloseTo(0.62, 12);
  });

  it.each(NYMPHS)("$fly: the abdomen gets its step's own params, on the very surface the rib's wire returned when it was tied in, and the thorax its own too, or a copy with its end moved where that is under the bead, on the surface the wing case's fibers left, with the end of the rib under their thread. Each is then tied off as built, with the thread in hand, clear of the bead and behind the tips of the bunch", ({ waist, nymph }) => {
    const fibers = vi.mocked(fiberWrap);
    const herls = vi.mocked(herlWrap);
    const ties = vi.mocked(tieOffAt);
    fibers.mockClear();
    herls.mockClear();
    ties.mockClear();
    const { pattern, geometry } = nymph();
    const abdomenStep = pattern.steps.find((step) => step.op === "fiber_wrap")!;
    const thoraxStep = pattern.steps.find((step) => step.op === "herl_wrap")!;
    const before = structuredClone(thoraxStep.params);
    const result = stackSteps(pattern, geometry, materials);
    const { steps } = result;
    const [wire, abdomen, rib, bunch, thorax] = [steps[4]!, steps[5]!, steps[6]!, steps[8]!, steps[9]!];
    if (wire.status !== "built" || wire.kind !== "wire_tie_in") throw new Error("the wire of the nymph's rib is tied in");
    if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the nymph's rib is built");
    if (abdomen.status !== "built" || abdomen.kind !== "shell") throw new Error("the nymph's abdomen is built");
    if (bunch.status !== "built" || bunch.kind !== "tie_in") throw new Error("the fibers of the nymph's wing case are tied in");
    if (thorax.status !== "built" || thorax.kind !== "shell") throw new Error("the nymph's thorax is built");

    expect(fibers).toHaveBeenCalledTimes(1);
    const [abdomenParams, , underAbdomen] = fibers.mock.calls[0]!;
    expect(abdomenParams).toBe(abdomenStep.params);
    expect(underAbdomen).toBe(wire.tieIn.over);
    const abdomenAsWound = fibers.mock.results[0]!.value;
    expect(abdomen.shell).toEqual({ ...abdomenAsWound, over: abdomen.shell.over, fibers: abdomen.shell.fibers });
    expect(abdomen.shell.geometry).toBe(abdomenAsWound.geometry);
    expect(abdomen.wound).toBe(abdomenAsWound.fibers);

    expect(herls).toHaveBeenCalledTimes(1);
    const [thoraxParams, , underThorax] = herls.mock.calls[0]!;
    if (waist) expect(thoraxParams).toBe(thoraxStep.params);
    else expect(thoraxParams).not.toBe(thoraxStep.params);
    expect(thoraxParams).toEqual(waist ? before : { ...before, to: 51 / 255 });
    expect(thoraxStep.params).toEqual(before);
    // What the bunch returned, but where the thread under the thorax goes over the rib's wire under the hook, and over the turns that tie that off: there one thread over those. A turn is nearly three samples wide, so it is as high beside them.
    expect(underThorax).toBe(result.kept.steps[8]!.left.surface);
    const lifted = [...underThorax.radii_mm.keys()].filter((i) => underThorax.radii_mm[i] !== bunch.tieIn.over.radii_mm[i]);
    // A bunch that is bound by its middle lies over all of that, and stands higher there than what goes over the wire.
    if (waist) expect(lifted).toEqual([]);
    else {
      expect([lifted[0], lifted.at(-1)]).toEqual([88, 103]);
      for (const i of lifted.slice(1)) expect(underThorax.radii_mm[i]).toBeCloseTo(Math.max(...rib.rib.over.radii_mm.slice(i - 2, i + 5)) + 0.03, 9);
    }
    const thoraxAsWound = herls.mock.results[0]!.value;
    expect(thorax.shell.geometry).toBe(thoraxAsWound.geometry);
    expect(thorax.wound).toBe(thoraxAsWound.fibers);

    expect(ties).toHaveBeenCalledTimes(2);
    // One layer of what they hold, pressed to half as thick as it is: a flat band's 0.0437 mm, eight fibers of 0.04 laid a little wider to fill it, and a herl's of 0.12.
    for (const [call, body, params, asWound, radius_mm] of [[0, abdomen, abdomenParams, abdomenAsWound, 0.04369334], [1, thorax, thoraxParams, thoraxAsWound, 0.12]] as const) {
      const [span, on, given, layer_mm, library_, thread, keepOuts] = ties.mock.calls[call]!;
      expect(span).toBe(params);
      expect(on).toBe(geometry);
      expect(given).toBe(asWound);
      expect(layer_mm).toBeCloseTo(radius_mm, 7);
      expect(library_).toBe(materials);
      expect(thread).toBe(NYMPH_THREAD);
      expect(keepOuts).toEqual(waist && call === 1 ? [...result.keepOuts, tips(bunch.tieIn.span.from)] : result.keepOuts);
      const off = ties.mock.results[call]!.value!;
      expect(body.ties!.off).toBe(off);
      expect(body.shell.over).toBe(off.over);
    }
  });

  it.each(NYMPHS)("$fly: each body's own tie-in gets its step's seed, the thread in hand, and what is there on each side of the hook, and its free end what the body is drawn over, both its ties, and the beads and the tips of a bunch it keeps behind", ({ waist, nymph }) => {
    const [holds, strands] = [vi.mocked(holdAt), vi.mocked(strandOf)];
    holds.mockClear();
    strands.mockClear();
    const { pattern, geometry } = nymph();
    const { steps, keepOuts, kept } = stackSteps(pattern, geometry, materials);
    const [weight, tail, wire, abdomen, thorax] = [steps[1]!, steps[3]!, steps[4]!, steps[5]!, steps[9]!];
    if (weight.status !== "built" || weight.kind !== "wire" || tail.status !== "built" || tail.kind !== "tail" || wire.status !== "built" || wire.kind !== "wire_tie_in") throw new Error("the lead, the tail and the rib's wire are built");
    if (abdomen.status !== "built" || abdomen.kind !== "shell" || thorax.status !== "built" || thorax.kind !== "shell") throw new Error("both bodies are built");
    expect([holds.mock.calls.length, strands.mock.calls.length]).toEqual([2, 2]);
    for (const [call, body, surface] of [[0, abdomen, wire.tieIn.over], [1, thorax, kept.steps[8]!.left.surface]] as const) {
      const [span, on, found, drawnAt, band, seed, library_, thread] = holds.mock.calls[call]!;
      expect([on, library_, thread, seed]).toEqual([geometry, materials, NYMPH_THREAD, stepSeed(pattern.seed, body.step.id)]);
      expect(found.surface).toBe(surface);
      // What its front comes down to is what was there without what is tied in on one side, and its own tie-in on that.
      expect(body.core).toBe(body.ties!.hold!.core);
      expect(body.core.radii_mm.every((radius_mm, i) => radius_mm >= found.flank.radii_mm[i]!)).toBe(true);
      expect(found.coils).toEqual([weight.wrap]);
      expect(band).toEqual(body.shell.band);
      // Where the body starts it is drawn down on what is there, and well inside it as thick as it is.
      expect(drawnAt(span.from)).toBeCloseTo(profileRadiusAt(surface, span.from), 12);
      const inside = span.from + 0.4 * (span.to - span.from);
      expect(drawnAt(inside)).toBeCloseTo(profileRadiusAt(call === 0 ? body.shell.over : (vi.mocked(herlWrap).mock.results.at(-1)!.value as typeof body.shell).over, inside), 3);
      expect(body.ties!.hold).toBe(holds.mock.results[call]!.value);

      const [shell, wound, , hold, off, strandSeed, material, beads] = strands.mock.calls[call]!;
      expect(shell.band).toBe(body.shell.band);
      expect(wound).toBe(span);
      expect([hold, off]).toEqual([body.ties!.hold, body.ties!.off]);
      expect(strandSeed).toBe(seed);
      expect(material).toBe(materials[body.shell.material]);
      expect(beads).toEqual(waist && call === 1 ? [...keepOuts, tips(0.221)] : keepOuts);
      expect(body.ties!.strand).toBe(strands.mock.results[call]!.value);
    }
    // At the bend a tail is bound on top, and then a wire below: on top there are the tail's butts and the thread of both, below the wire, bedded a thread deep, and to the sides the two threads alone.
    const [, , { top, below, flank, surface }] = holds.mock.calls[0]!;
    const at = (profile: Parameters<typeof profileRadiusAt>[0], station: number) => profileRadiusAt(profile, station);
    expect([at(surface, 0.97), at(top, 0.97), at(below, 0.97), at(flank, 0.97)]).toEqual([expect.closeTo(0.42, 9), expect.closeTo(0.24 + 0.08 + 2 * 0.03, 9), expect.closeTo(0.27 + 0.15, 9), expect.closeTo(0.3, 9)]);
    // In front of where the thread was left it goes over all of it twice.
    expect([at(top, 0.75), at(flank, 0.75)]).toEqual([expect.closeTo(0.38 + 0.03, 9), expect.closeTo(0.33, 9)]);
    expect(at(below, 0.75)).toBeCloseTo(at(surface, 0.75), 9);
    expect(at(surface, 0.75)).toBeCloseTo(0.45, 9);
  });

  it("a body with no thread in hand is what its generator returned, and is not tied in or off", () => {
    const [fibers, ties] = [vi.mocked(fiberWrap), vi.mocked(tieOffAt)];
    for (const tied of [fibers, ties, vi.mocked(holdAt), vi.mocked(strandOf)]) tied.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const [body] = stackSteps({ seed: 0, steps: [pattern.steps.find((step) => step.op === "fiber_wrap")!] }, geometry, materials).steps;
    if (body!.status !== "built" || body!.kind !== "shell") throw new Error("the body is built");
    expect(body!.shell).toBe(fibers.mock.results[0]!.value);
    expect(body).not.toHaveProperty("ties");
    expect(body).not.toHaveProperty("wound");
    for (const tied of [ties, holdAt, strandOf]) expect(tied).not.toHaveBeenCalled();
  });

  it("Pheasant Tail Nymph: the rib's wire gets its step's own params, on the very surface the tail returned and the one it left on the underside, and the thread in hand; and the rib its step's own, on the abdomen's, with that very wire, and with the turns that tie it off, which are placed past the abdomen's with the thread in hand and then drawn over that rib", () => {
    const ties = vi.mocked(wireTieIn);
    const ribs = vi.mocked(ribHelix);
    const [bands, drawn] = [vi.mocked(ribBandAt), vi.mocked(tiedOver)];
    for (const spy of [ties, ribs, bands, drawn]) spy.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts } = stackSteps(pattern, geometry, materials);
    const [tail, wire, abdomen, rib] = [steps[3]!, steps[4]!, steps[5]!, steps[6]!];
    if (tail.status !== "built" || tail.kind !== "tail") throw new Error("the nymph's tail is built");
    if (wire.status !== "built" || wire.kind !== "wire_tie_in") throw new Error("the wire of the nymph's rib is tied in");
    if (abdomen.status !== "built" || abdomen.kind !== "shell") throw new Error("the nymph's abdomen is built");
    if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the nymph's rib is built");

    expect(ties).toHaveBeenCalledTimes(1);
    const [wireParams, , underWire, belowWire, , , wireThread] = ties.mock.calls[0]!;
    expect(wireParams).toBe(pattern.steps[4]!.params);
    expect(underWire).toBe(tail.tail.over);
    // Under the hook the tail has left nothing but its thread, and the rest is as it was before the tail.
    expect(surface(belowWire)).toEqual(surface(tail.tail.below));
    expect(wireThread).toBe(NYMPH_THREAD);
    expect(ties.mock.results[0]!.value).toBe(wire.tieIn);

    expect(ribs).toHaveBeenCalledTimes(1);
    const [ribParams, , underRib, , , taken, band] = ribs.mock.calls[0]!;
    expect(ribParams).toBe(pattern.steps[6]!.params);
    expect(underRib).toBe(abdomen.shell.over);
    expect(taken).toBe(wire.tieIn);
    expect(bands).toHaveBeenCalledTimes(1);
    const [bandParams, bandOn, underBand, stands_mm, library_, bandThread, beads, others] = bands.mock.calls[0]!;
    expect([bandParams, bandOn, underBand, library_, bandThread]).toEqual([ribParams, geometry, underRib, materials, NYMPH_THREAD]);
    // What a wire of 0.15 mm that is sunk in by 0.3 of it stands out.
    expect(stands_mm).toBeCloseTo(0.105, 12);
    expect(beads).toEqual(keepOuts);
    expect(others).toEqual([abdomen.ties!.off!.wrap.span]);
    expect(band).toBe(bands.mock.results[0]!.value);
    expect(drawn).toHaveBeenCalledTimes(1);
    const made = ribs.mock.results[0]!.value;
    expect(drawn.mock.calls[0]).toEqual([band, made, materials]);
    expect(rib.off).toBe(drawn.mock.results[0]!.value);
    // It is the generator's own, but for the surface it leaves, which is with those turns on.
    expect(rib.rib).toEqual({ ...made, over: rib.off!.over });
    expect(rib.rib.motion).toBe(made.motion);
  });

  it.each(NYMPHS)("$fly: the wing case's fibers get their step's own params, on the surface the thread under the thorax left as it is on top, and as it is under the hook, and the thread in hand, and where it hangs if they are bound by their middle; and the wing case a copy with its end moved, on the thorax's, with that thread and those very fibers; and the whip finish its own params, on the wing case's, with that thread, its place behind the bead and the thickness of the legs; and the head cement its own params, on the whip finish's, with those very turns", ({ waist, nymph }) => {
    const [bunches, others] = waist ? [vi.mocked(waistTieIn), vi.mocked(tieIn)] : [vi.mocked(tieIn), vi.mocked(waistTieIn)];
    const [cases, otherCases] = waist ? [vi.mocked(wingFromButts), vi.mocked(wingCase)] : [vi.mocked(wingCase), vi.mocked(wingFromButts)];
    const whips = vi.mocked(whipFinish);
    for (const spy of [bunches, others, cases, otherCases]) spy.mockClear();
    whips.mockClear();
    for (const tied of [vi.mocked(tieOffAt), vi.mocked(ribBandAt)]) tied.mockClear();
    const cements = vi.mocked(headCement);
    cements.mockClear();
    const { pattern, geometry } = nymph();
    const [bunchStep, caseStep] = [pattern.steps[8]!, pattern.steps[10]!];
    const before = structuredClone(caseStep.params);
    const result = stackSteps(pattern, geometry, materials);
    const [rib, bunch, thorax, folded] = [result.steps[6]!, result.steps[8]!, result.steps[9]!, result.steps[10]!];
    if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the nymph's rib is built");
    if (bunch.status !== "built" || bunch.kind !== "tie_in") throw new Error("the fibers of the nymph's wing case are tied in");
    if (thorax.status !== "built" || thorax.kind !== "shell") throw new Error("the nymph's thorax is built");
    if (folded.status !== "built" || folded.kind !== "wing_case") throw new Error("the nymph's wing case is built");

    // The tie_in of the rib's wire has a generator of its own, and does not reach this one, and neither does the other kind of bunch or of wing case.
    expect(bunches).toHaveBeenCalledTimes(1);
    for (const spy of [others, otherCases]) expect(spy).not.toHaveBeenCalled();
    const [bunchParams, , underBunch, , , bunchThread, ...rest] = bunches.mock.calls[0]!;
    // The base for the thorax ends at 5.86 mm, and its thread hangs half a width in front of that.
    if (waist) expect(rest.shift()).toBeCloseTo(5.805, 3);
    const [belowBunch] = rest as [Parameters<typeof tieIn>[6]];
    expect(bunchParams).toBe(bunchStep.params);
    // What the thread under the thorax left on top, and the end of the rib's wire under the hook alone, with that thread over it.
    const left = result.kept.steps[7]!.left;
    expect(surface(underBunch)).toEqual(surface(left.top));
    expect(belowBunch!.heights.radii_mm).toEqual(whereOver(left.below, left.top).radii_mm);
    // A wire of 0.15 mm, with the two layers of thread round it, and half a piece of a turn of the second (ridge.ts, thickens).
    expect(belowBunch!.radius_mm).toBeCloseTo(0.075 + 2 * 0.03 + 0.0985, 4);
    expect(bunchThread).toBe(NYMPH_THREAD);
    expect(bunches.mock.results[0]!.value).toBe(bunch.tieIn);

    expect(cases).toHaveBeenCalledTimes(1);
    const [caseParams, , underCase, , , caseThread, tied] = cases.mock.calls[0]!;
    expect(caseParams).not.toBe(caseStep.params);
    expect(caseParams).toEqual({ ...before, to: 51 / 255 });
    expect(caseStep.params).toEqual(before);
    expect(underCase).toBe(thorax.shell.over);
    expect(caseThread).toBe(NYMPH_THREAD);
    if (waist) expect(tied).toEqual(bunch.tieIn);
    else expect(tied).toBe(bunch.tieIn);
    expect(cases.mock.results[0]!.value).toBe(folded.wingCase);

    const [whipStep, whip] = [pattern.steps[11]!, result.steps[11]!];
    if (whip.status !== "built" || whip.kind !== "whip") throw new Error("the nymph's whip finish is built");
    // The first three are the tie-offs of the two bodies and of the rib between them.
    expect(callsTo("whip_finish")).toHaveLength(1);
    expect(whips).toHaveBeenCalledTimes(4);
    const [whipParams, , underWhip, , , whipThread, place, legs_mm] = whips.mock.calls[3]!;
    expect(whipParams).toBe(whipStep.params);
    expect(underWhip).toBe(folded.wingCase.over);
    expect(whipThread).toBe(NYMPH_THREAD);
    expect(place!.from).toBe(51 / 255);
    expect(place!.to).toBeCloseTo(51 / 255 + (4 * 0.12) / 11.5, 12);
    // Two of the 0.04 mm the library's fibers are in radius. The legs of a case folded from butts come out behind the turns, and none of them is in front of the collar.
    expect(legs_mm).toBeCloseTo(waist ? 0 : 0.08, 7);
    expect(whips.mock.results[3]!.value).toBe(whip.whip);

    const [cementStep, cement] = [pattern.steps[12]!, result.steps[12]!];
    if (cement.status !== "built" || cement.kind !== "cement") throw new Error("the nymph's head cement is built");
    expect(cements).toHaveBeenCalledTimes(1);
    const [cementParams, , underCement, , , turns] = cements.mock.calls[0]!;
    expect(cementParams).toBe(cementStep.params);
    expect(underCement).toBe(whip.whip.over);
    expect(turns).toBe(whip.whip);
    expect(cements.mock.results[0]!.value).toBe(cement.cement);
    // It is the last step, so its surface is the finished fly's.
    expect(result.surface).toBe(cement.cement.over);
  });

  it("Pheasant Tail Nymph: the tail gets its step's own params, on the very surface the thread returned, and the id of that thread", () => {
    const tails = vi.mocked(tailTieIn);
    tails.mockClear();
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const [laid, tail] = [steps[2]!, steps[3]!];
    if (laid.status !== "built" || laid.kind !== "thread") throw new Error("the nymph's thread is built");
    if (tail.status !== "built" || tail.kind !== "tail") throw new Error("the nymph's tail is built");
    expect(tails).toHaveBeenCalledTimes(1);
    const [params, , under, , , thread] = tails.mock.calls[0]!;
    expect(params).toBe(pattern.steps.find((step) => step.op === "tail_tie_in")!.params);
    expect(under).toBe(laid.wrap.over);
    expect(thread).toBe(NYMPH_THREAD);
    expect(tails.mock.results[0]!.value).toBe(tail.tail);
  });

  it("a tail is pinned with the last thread built before it: not with one that was refused, nor one that comes later, and not at all with none", () => {
    const tails = vi.mocked(tailTieIn);
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const base = pattern.steps.find((step) => step.op === "thread_wrap")!;
    const tail = pattern.steps.find((step) => step.op === "tail_tie_in")!;
    if (base.op !== "thread_wrap") throw new Error("base is a thread wrap");
    const twoThreads = { ...materials, thread_red: { ...materials["thread_8_0_black"]!, label: { en: "red" } } };
    const red = { ...base, id: "red", params: { ...base.params, material: "thread_red" } };
    const refused = { ...base, id: "refused", params: { ...base.params, material: "no_such_thread" } };
    const given = (...steps: (typeof base | typeof tail)[]) => {
      tails.mockClear();
      stackSteps({ seed: 0, steps }, geometry, twoThreads);
      return tails.mock.calls.map((call) => call[5]);
    };
    expect(given(base, red, tail)).toEqual(["thread_red"]);
    expect(given(red, base, tail)).toEqual([NYMPH_THREAD]);
    expect(given(red, refused, tail)).toEqual(["thread_red"]);
    expect(given(base, tail, red)).toEqual([NYMPH_THREAD]);
    // Without a thread the step is refused before the generator is reached.
    expect(given(tail, base)).toEqual([]);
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
    expect(first.reason).toBe('not an Error (the step was seated first: to was moved from station 0.08 to station 0.132285, into the bore of the bead "bead")');
    expect(first.seated).toHaveLength(1);
    const next = steps[2]!;
    if (next.status !== "built" || next.kind !== "wire") throw new Error("the next coil is built");
    expect(next.seated).toEqual([{ field: "to", asked: 0.08, at: first.seated![0]!.at, against: "bore", by: "bead" }]);
    // The refused coil left the surface as the bead left it: the next one is the first coil the surface holds.
    expect(after.radii_mm[100]).toBeCloseTo(0.62, 12);
  });
});
