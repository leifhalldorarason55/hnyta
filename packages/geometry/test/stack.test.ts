/**
 * The step runner: steps in the pattern's order, each bead and each thread
 * built on the surface the steps before it left, a thread seated against the
 * beads built before it, and steps with no generator yet and steps their
 * generator refuses leaving the surface as it was.
 *
 * What the runner builds is compared, buffer for buffer, with the generators
 * called by hand on the surface they should have been given. seating.test.ts
 * has the cases of seating.
 */
import { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  stackSteps,
  threadWrap,
  type ArmatureGeometry,
  type BeadResult,
  type RadiusProfile,
  type StepOutcome,
  type ThreadWrapResult,
} from "../src/index";
import { library, LIBRARY_BEAD, materials, nymph, patterns, type BeadStep, type ThreadWrapStep } from "./fixtures";

const g = buildArmature(nymph, "14");

const thread = (id: string, params: Partial<ThreadWrapStep["params"]>): ThreadWrapStep => ({
  id,
  op: "thread_wrap",
  params: { material: "thread_8_0_black", from: 0.1, to: 0.9, pitch_mm: 0.3, ...params },
});
const tieIn: Step = { id: "rib_tiein", op: "tie_in", params: { material: "copper_wire_small", station: 0.9 } };
const whip: Step = { id: "whip", op: "whip_finish", params: { station: 0.07 } };

/** Every buffer and count of a thread, and the surface it leaves, as plain arrays, so two can be compared with toEqual. */
const plain = (result: ThreadWrapResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  counts: [result.geometry.vertexCount, result.geometry.sectionCount, result.geometry.segmentCount],
  over: surface(result.over),
});
const surface = (profile: RadiusProfile) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

/** Everything a bead step made, as plain values, so two can be compared with toEqual. */
const plainBead = (result: BeadResult) => ({
  material: result.material,
  sizes: [result.geometry.length_mm, result.geometry.od_mm, result.geometry.bore_mm],
  positions: Array.from(result.geometry.mesh.positions),
  normals: Array.from(result.geometry.mesh.normals),
  indices: Array.from(result.geometry.mesh.indices),
  groups: result.geometry.mesh.groups,
  vertexCount: result.geometry.mesh.vertexCount,
  seat: result.seat,
  span: result.span,
  keepOut: result.keepOut,
  over: surface(result.over),
});

/** The thread a built thread_wrap step laid; fails the test for any other outcome. */
function built(outcome: StepOutcome | undefined): ThreadWrapResult {
  if (outcome?.status !== "built" || outcome.kind !== "thread") throw new Error(`expected a built thread, got ${outcome?.status ?? "nothing"}`);
  return outcome.wrap;
}

/** The bead a built bead step placed; fails the test for any other outcome. */
function builtBead(outcome: StepOutcome | undefined): BeadResult {
  if (outcome?.status !== "built" || outcome.kind !== "bead") throw new Error(`expected a built bead, got ${outcome?.status ?? "nothing"}`);
  return outcome.bead;
}

const beadAt = (station: number, id = "bead"): BeadStep => ({ id, op: "bead", params: { material: LIBRARY_BEAD, station } });

const run = (steps: readonly Step[], geometry: ArmatureGeometry = g, seed = 0) => stackSteps({ seed, steps: [...steps] }, geometry, materials);

describe("the library's patterns", () => {
  const byId = (id: string) => {
    const pattern = patterns.find((candidate) => candidate.id === id);
    if (!pattern) throw new Error(`the library has no pattern ${id}`);
    return { pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size) };
  };
  const statusesOf = (ops: readonly Step["op"][]) => ops.map((op) => (op === "bead" || op === "thread_wrap" ? "built" : "not_built"));

  it("are the two these tests are written for", () => {
    expect(patterns.map((pattern) => pattern.id)).toEqual(["pheasant-tail-nymph-bh", "red-frances-tube"]);
  });

  it("Pheasant Tail Nymph: one outcome for each step, in the pattern's order: the bead built, the thread built, the rest not built yet", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    expect(steps).toHaveLength(pattern.steps.length);
    steps.forEach((outcome, i) => expect(outcome.step).toBe(pattern.steps[i]));
    expect(pattern.steps.slice(0, 2).map((step) => step.op)).toEqual(["bead", "thread_wrap"]);
    expect(steps.map((outcome) => outcome.status)).toEqual(statusesOf(pattern.steps.map((step) => step.op)));
    expect(steps.map((outcome) => (outcome.status === "built" ? outcome.kind : outcome.status))).toEqual(["bead", "thread", ...pattern.steps.slice(2).map(() => "not_built")]);
  });

  it("Pheasant Tail Nymph: the bead is the generator's own on the bare armature, from station 0 to 0.2145, and its keep-out is the runner's", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[0]!;
    if (step.op !== "bead") throw new Error("the nymph starts with its bead");
    const expected = bead(step.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    const placed = builtBead(steps[0]);
    expect(plainBead(placed)).toEqual(plainBead(expected));
    expect(placed.geometry.length_mm).toBeCloseTo(2.467, 3);
    expect(placed.span.from).toBe(0);
    expect(placed.span.to).toBeCloseTo(0.2145, 4);
    expect(placed.keepOut).toEqual({ front: null, rear: 55 / 255 });
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 55 / 255 }]);
    expect(steps[0]).not.toHaveProperty("seated");
  });

  it("Pheasant Tail Nymph: the thread, which the pattern starts under the bead, is seated behind it at sample 55 and makes 59.33 turns", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, surface: after } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[1]!;
    if (step.op !== "thread_wrap") throw new Error("the nymph's second step is its thread base");
    const outcome = steps[1]!;
    if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error("the thread base is built");
    expect(step.params.from).toBe(0.08);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 55 / 255, against: "bead", by: "bead" }]);
    // It is the generator's own thread from the seat, on the surface the bead left.
    const seatedParams = { ...step.params, from: 55 / 255 };
    const expected = threadWrap(seatedParams, geometry, builtBead(steps[0]).over, pattern.seed, materials);
    expect(plain(outcome.wrap)).toEqual(plain(expected));
    expect(surface(after)).toEqual(surface(expected.over));
    expect(outcome.wrap.totalTurns).toBeCloseTo(59.33, 2);
    expect(outcome.wrap.totalTurns).toBe(((1 - 55 / 255) * 11.5 - 0.12) / 0.15);
    // Seated on a sample the bead did not write, the thread is bit for bit the thread on the bare armature over the same
    // span. Only the surface after it differs: it keeps the bead.
    const onBare = threadWrap(seatedParams, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    expect({ ...plain(outcome.wrap), over: undefined }).toEqual({ ...plain(onBare), over: undefined });
    for (let i = 0; i < 256; i++) expect(after.radii_mm[i]).toBe((i < 55 ? builtBead(steps[0]).over : onBare.over).radii_mm[i]);
    expect(Math.max(...after.radii_mm)).toBeGreaterThan(1.49);
    // It does not climb the bead: no part of it is further from the axis than the bare shank and one layer of thread.
    const { positions } = outcome.wrap.geometry;
    for (let i = 0; i < positions.length; i += 3) expect(Math.hypot(positions[i + 1]!, positions[i + 2]!)).toBeLessThan(0.24 + 0.03 + 1e-6);
    // Built where the pattern puts it, with no bead in the way, it would make 69.73 turns and start 1.56 mm further forward.
    expect(threadWrap(step.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials).totalTurns).toBeCloseTo(69.73, 2);
    // The pattern still says 0.08.
    expect(pattern.steps[1]).toBe(step);
    expect(step.params.from).toBe(0.08);
  });

  it("Red Frances: no bead and no keep-out, so its thread is built on the bare armature at the stations the pattern gives, as it was before there were beads", () => {
    const { pattern, geometry } = byId("red-frances-tube");
    const { steps, surface: after, keepOuts } = stackSteps(pattern, geometry, materials);
    expect(steps).toHaveLength(pattern.steps.length);
    steps.forEach((outcome, i) => expect(outcome.step).toBe(pattern.steps[i]));
    expect(pattern.steps.some((step) => step.op === "bead")).toBe(false);
    expect(steps.map((outcome) => outcome.status)).toEqual(pattern.steps.map((step) => (step.op === "thread_wrap" ? "built" : "not_built")));
    expect(keepOuts).toEqual([]);
    // It has one thread step, and nothing before it is built, so it lies on the bare armature.
    const threadSteps = pattern.steps.filter((step): step is ThreadWrapStep => step.op === "thread_wrap");
    expect(threadSteps).toHaveLength(1);
    const outcome = steps.find((o) => o.step.op === "thread_wrap");
    const expected = threadWrap(threadSteps[0]!.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    expect(plain(built(outcome))).toEqual(plain(expected));
    expect(surface(after)).toEqual(surface(expected.over));
    for (const o of steps) expect(o).not.toHaveProperty("seated");
  });
});

describe("stacking", () => {
  it("builds each thread on the surface the thread before it left, and leaves the last one's", () => {
    const first = thread("first", {});
    const second = thread("second", { from: 0.9, to: 0.1, pitch_mm: 0.5 });
    const third = thread("third", { from: 0.3, to: 0.6, layers: 2 });
    const { steps, surface: after } = run([first, second, third]);
    const a = threadWrap(first.params, g, bareRadiusProfile(g), 0, materials);
    const b = threadWrap(second.params, g, a.over, 0, materials);
    const c = threadWrap(third.params, g, b.over, 0, materials);
    expect(steps.map(built).map(plain)).toEqual([a, b, c].map(plain));
    expect(surface(after)).toEqual(surface(c.over));
    // Stacking makes a difference: on the bare armature, the second thread would lie lower.
    const alone = threadWrap(second.params, g, bareRadiusProfile(g), 0, materials);
    expect(plain(alone).positions).not.toEqual(plain(b).positions);
    expect(Math.max(...b.over.radii_mm)).toBeGreaterThan(Math.max(...a.over.radii_mm));
  });

  it("builds a bead on the surface a thread left, and a thread on the surface that bead left", () => {
    const first = thread("first", { from: 0.6, to: 0.9, layers: 2 });
    const second = thread("second", { from: 0.25, to: 0.5 });
    const { steps, surface: after, keepOuts } = run([first, beadAt(0), second]);
    const a = threadWrap(first.params, g, bareRadiusProfile(g), 0, materials);
    const b = bead(beadAt(0).params, g, a.over, 0, materials);
    const c = threadWrap(second.params, g, b.over, 0, materials);
    expect(plain(built(steps[0]))).toEqual(plain(a));
    expect(plainBead(builtBead(steps[1]))).toEqual(plainBead(b));
    expect(plain(built(steps[2]))).toEqual(plain(c));
    expect(surface(after)).toEqual(surface(c.over));
    // The bead keeps the first thread's surface behind it, and no thread before the bead is seated against it.
    expect(b.over.radii_mm[200]).toBe(a.over.radii_mm[200]);
    expect(steps[0]).not.toHaveProperty("seated");
    expect(steps[2]).not.toHaveProperty("seated");
    expect(keepOuts).toEqual([{ by: "bead", ...b.keepOut }]);
  });

  it("returns the keep-out of every built bead, in the order the beads were built, each with its step's id", () => {
    const { steps, keepOuts } = run([beadAt(0, "head"), tieIn, beadAt(0.5, "second")]);
    expect(keepOuts).toEqual([
      { by: "head", ...builtBead(steps[0]).keepOut },
      { by: "second", ...builtBead(steps[2]).keepOut },
    ]);
    expect(keepOuts.map((keepOut) => [keepOut.front, keepOut.rear])).toEqual([
      [null, 55 / 255],
      [127 / 255, 183 / 255],
    ]);
    expect(run([tieIn, whip]).keepOuts).toEqual([]);
  });

  it("leaves the bare armature when no step is built", () => {
    const { steps, surface: after } = run([tieIn, whip]);
    expect(steps.map((outcome) => outcome.status)).toEqual(["not_built", "not_built"]);
    expect(surface(after)).toEqual(surface(bareRadiusProfile(g)));
  });

  it("builds on a hex tube's flats as well", () => {
    const tube = buildArmature(library["tube_tungsten_hex"]!, "10mm");
    const first = thread("first", { material: "thread_8_0_red", pitch_mm: undefined });
    const second = thread("second", { material: "thread_8_0_red", from: 0.9, to: 0.1 });
    const { steps } = run([first, second], tube);
    const a = threadWrap(first.params, tube, bareRadiusProfile(tube), 0, materials);
    expect(steps.map(built).map(plain)).toEqual([a, threadWrap(second.params, tube, a.over, 0, materials)].map(plain));
  });
});

describe("steps with no generator yet", () => {
  it("are reported as not built, and a thread after one lies as it would without it", () => {
    const first = thread("first", {});
    const second = thread("second", { from: 0.9, to: 0.2 });
    const between = run([first, tieIn, whip, second]);
    const without = run([first, second]);
    expect(between.steps.map((outcome) => outcome.status)).toEqual(["built", "not_built", "not_built", "built"]);
    expect(between.steps[1]!.step).toBe(tieIn);
    expect(between.steps[2]!.step).toBe(whip);
    expect(plain(built(between.steps[3]))).toEqual(plain(built(without.steps[1])));
    expect(surface(between.surface)).toEqual(surface(without.surface));
  });

  it("include every operation but bead and thread_wrap", () => {
    const others: Step[] = [
      { id: "tail", op: "tail_tie_in", params: { material: "pt_fibers_natural", station: 1, count: 6, length: { mm: 4 } } },
      tieIn,
      { id: "abdomen", op: "fiber_wrap", params: { material: "pt_fibers_natural", from: 1, to: 0.4, turns: 6, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.7 } } },
      { id: "thorax", op: "herl_wrap", params: { material: "peacock_herl", from: 0.4, to: 0.1, turns: 5, profile: { type: "bulb", rMax_mm: 0.8 } } },
      { id: "body", op: "dubbing_body", params: { material: "dubbing_wool_red", from: 1, to: 0.2, profile: { type: "constant", r_mm: 0.6 } } },
      { id: "rib", op: "rib_helix", params: { material: "copper_wire_small", from: 1, to: 0.4, turns: 5 } },
      { id: "hackle", op: "hackle_palmer", params: { material: "hackle_cock_ginger", from: 1, to: 0.2, turns: 5 } },
      { id: "collar", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.1, turns: 3 } },
      { id: "wingcase", op: "wing_case", params: { tieIn: "rib_tiein", from: 0.4, to: 0.1 } },
      whip,
    ];
    // Each is a step the schema accepts, and together they are every operation it has but the two with a generator,
    // so a new operation makes this list, and the runner, need a look.
    for (const step of others) expect(Step.parse(step)).toEqual(step);
    const schemaOps = Step.options.map((option) => option.shape.op.value);
    expect(others.map((step) => step.op).sort()).toEqual(schemaOps.filter((op) => op !== "bead" && op !== "thread_wrap").sort());
    expect(schemaOps).toHaveLength(12);
    const { steps, surface: after, keepOuts } = run(others);
    expect(steps.map((outcome) => outcome.status)).toEqual(others.map(() => "not_built"));
    expect(surface(after)).toEqual(surface(bareRadiusProfile(g)));
    expect(keepOuts).toEqual([]);
    // The two that have one are built, each as its own kind.
    const both = run([beadAt(0), thread("base", { from: 0.3 })]);
    expect(Step.parse(beadAt(0))).toEqual(beadAt(0));
    expect(both.steps.map((outcome) => (outcome.status === "built" ? outcome.kind : outcome.status))).toEqual(["bead", "thread"]);
  });
});

describe("steps the generator refuses", () => {
  it("are reported with the generator's reason, and a thread after one lies as it would without it", () => {
    const first = thread("first", {});
    const notThread = thread("wire", { material: "copper_wire_small" });
    const tooClose = thread("close", { pitch_mm: 0.05 });
    const missing = thread("missing", { material: "no_such_thread" });
    const last = thread("last", { from: 0.9, to: 0.2 });
    const { steps, surface: after } = run([first, notThread, tooClose, missing, last]);
    const without = run([first, last]);
    expect(steps.map((outcome) => outcome.status)).toEqual(["built", "refused", "refused", "refused", "built"]);
    const reasons = steps.flatMap((outcome) => (outcome.status === "refused" ? [outcome.reason] : []));
    // The reason is the generator's own, word for word.
    const reasonOf = (step: ThreadWrapStep, under: RadiusProfile): string => {
      try {
        threadWrap(step.params, g, under, 0, materials);
      } catch (error) {
        return (error as Error).message;
      }
      throw new Error(`${step.id} should be refused`);
    };
    const firstOver = built(steps[0]).over;
    expect(reasons).toEqual([reasonOf(notThread, firstOver), reasonOf(tooClose, firstOver), reasonOf(missing, firstOver)]);
    expect(reasons[0]).toContain("is a material of kind");
    expect(reasons[1]).toContain("would lie over each other");
    expect(reasons[2]).toContain("is not in the materials library");
    expect(plain(built(steps[4]))).toEqual(plain(built(without.steps[1])));
    expect(surface(after)).toEqual(surface(without.surface));
  });

  it("leave the bare armature when the first step is refused, and the next thread lies on it", () => {
    const refused = thread("refused", { from: 0.5, to: 0.5 });
    const next = thread("next", {});
    const { steps } = run([refused, next]);
    expect(steps[0]).toMatchObject({ status: "refused", step: refused });
    expect(plain(built(steps[1]))).toEqual(plain(threadWrap(next.params, g, bareRadiusProfile(g), 0, materials)));
  });

  it("a refused bead leaves the surface and the keep-outs as they were, like a refused thread", () => {
    // The first bead builds. The second does not fit in the zone. The thread is seated against the first alone.
    const tooFarBack = beadAt(0.9, "too_far_back");
    const base = thread("base", { from: 0.08, to: 0.9 });
    const { steps, surface: after, keepOuts } = run([beadAt(0), tooFarBack, base]);
    const without = run([beadAt(0), base]);
    expect(steps.map((outcome) => outcome.status)).toEqual(["built", "refused", "built"]);
    expect(steps[1]).toEqual({ status: "refused", step: tooFarBack, reason: expect.stringContaining("does not fit in the tying zone") });
    expect(keepOuts).toEqual(without.keepOuts);
    expect(keepOuts).toHaveLength(1);
    expect(plain(built(steps[2]))).toEqual(plain(built(without.steps[1])));
    expect(surface(after)).toEqual(surface(without.surface));
    // The reason is the generator's own, word for word.
    let reason = "";
    try {
      bead(tooFarBack.params, g, builtBead(steps[0]).over, 0, materials);
    } catch (error) {
      reason = (error as Error).message;
    }
    expect((steps[1] as Extract<StepOutcome, { status: "refused" }>).reason).toBe(reason);
  });

  it("a pattern whose only bead is refused is built as if it had none: the thread lies on the bare armature where the pattern puts it", () => {
    const base = thread("base", { from: 0.08, to: 0.9 });
    const { steps, surface: after, keepOuts } = run([beadAt(0.9), base]);
    expect(steps.map((outcome) => outcome.status)).toEqual(["refused", "built"]);
    expect(keepOuts).toEqual([]);
    expect(steps[1]).not.toHaveProperty("seated");
    const expected = threadWrap(base.params, g, bareRadiusProfile(g), 0, materials);
    expect(plain(built(steps[1]))).toEqual(plain(expected));
    expect(surface(after)).toEqual(surface(expected.over));
  });

  it("a bead that reaches the runner unparsed is reported, not thrown", () => {
    const odd = { id: "odd", op: "bead", params: { material: LIBRARY_BEAD, station: 2 } } as unknown as Step;
    const { steps, keepOuts } = run([odd]);
    expect(steps[0]).toEqual({ status: "refused", step: odd, reason: "station is a station from 0 to 1, got 2" });
    expect(keepOuts).toEqual([]);
  });

  it("are reported, not thrown, whatever the generator throws", () => {
    // A step that strays past what the schema allows still reaches the generator, which refuses it.
    const odd = { id: "odd", op: "thread_wrap", params: { material: "thread_8_0_black", from: 2, to: 0.9 } } as unknown as Step;
    const { steps } = run([odd]);
    expect(steps[0]).toMatchObject({ status: "refused", step: odd });
    expect((steps[0] as Extract<StepOutcome, { status: "refused" }>).reason).toContain("from is a station from 0 to 1");
  });
});

describe("the same pattern gives the same steps", () => {
  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))(
    "$name: builds the same buffers every time, and leaves the pattern, armature and library as they were",
    ({ pattern }) => {
      const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
      const before = JSON.stringify([pattern, materials]);
      const untouched = structuredClone(geometry);
      const once = stackSteps(pattern, geometry, materials);
      const twice = stackSteps(pattern, geometry, materials);
      const made = (o: StepOutcome) => (o.status !== "built" ? o.status : o.kind === "thread" ? { thread: plain(o.wrap), seated: o.seated } : { bead: plainBead(o.bead) });
      const result = (o: StepOutcome) => (o.status !== "built" ? undefined : o.kind === "thread" ? o.wrap : o.bead);
      expect(once.steps.map(made)).toEqual(twice.steps.map(made));
      expect(once.steps.some((o) => o.status === "built")).toBe(true);
      // Each call builds its own: no result is shared between the two.
      once.steps.forEach((o, i) => {
        if (o.status === "built") expect(result(o)).not.toBe(result(twice.steps[i]!));
      });
      expect(once.keepOuts).toEqual(twice.keepOuts);
      expect(surface(once.surface)).toEqual(surface(twice.surface));
      expect(JSON.stringify([pattern, materials])).toBe(before);
      expect(geometry).toEqual(untouched);
    },
  );
});
