/**
 * The step runner: steps in the pattern's order, each thread built on the
 * surface the steps before it left, steps with no generator yet and steps
 * their generator refuses leaving the surface as it was.
 *
 * What the runner builds is compared, buffer for buffer, with the generator
 * called by hand on the surface it should have been given.
 */
import { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { bareRadiusProfile, buildArmature, stackSteps, threadWrap, type ArmatureGeometry, type RadiusProfile, type StepOutcome, type ThreadWrapResult } from "../src/index";
import { library, materials, nymph, patterns, type ThreadWrapStep } from "./fixtures";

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

/** The thread a built step laid; fails the test for any other outcome. */
function built(outcome: StepOutcome | undefined): ThreadWrapResult {
  if (outcome?.status !== "built") throw new Error(`expected a built step, got ${outcome?.status ?? "nothing"}`);
  return outcome.wrap;
}

const run = (steps: readonly Step[], geometry: ArmatureGeometry = g, seed = 0) => stackSteps({ seed, steps: [...steps] }, geometry, materials);

describe("the library's patterns", () => {
  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))(
    "$name: one outcome for each step, in the pattern's order, its thread built on the bare armature",
    ({ pattern }) => {
      const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
      const { steps, surface: after } = stackSteps(pattern, geometry, materials);
      expect(steps).toHaveLength(pattern.steps.length);
      steps.forEach((outcome, i) => expect(outcome.step).toBe(pattern.steps[i]));
      expect(steps.map((outcome) => outcome.status)).toEqual(pattern.steps.map((step) => (step.op === "thread_wrap" ? "built" : "not_built")));
      // Each library pattern has one thread step, and nothing before it is built, so it lies on the bare armature.
      const threadSteps = pattern.steps.filter((step): step is ThreadWrapStep => step.op === "thread_wrap");
      expect(threadSteps).toHaveLength(1);
      const outcome = steps.find((o) => o.step.op === "thread_wrap");
      const expected = threadWrap(threadSteps[0]!.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
      expect(plain(built(outcome))).toEqual(plain(expected));
      expect(surface(after)).toEqual(surface(expected.over));
    },
  );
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

  it("include every operation but thread_wrap", () => {
    const others: Step[] = [
      { id: "bead", op: "bead", params: { material: "tungsten_bead_copper_3_0", station: 0 } },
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
    // Each is a step the schema accepts, and together they are every operation it has but thread_wrap,
    // so a new operation makes this list, and the runner, need a look.
    for (const step of others) expect(Step.parse(step)).toEqual(step);
    const schemaOps = Step.options.map((option) => option.shape.op.value);
    expect(others.map((step) => step.op).sort()).toEqual(schemaOps.filter((op) => op !== "thread_wrap").sort());
    expect(schemaOps).toHaveLength(12);
    const { steps, surface: after } = run(others);
    expect(steps.map((outcome) => outcome.status)).toEqual(others.map(() => "not_built"));
    expect(surface(after)).toEqual(surface(bareRadiusProfile(g)));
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

  it("are reported, not thrown, whatever the generator throws", () => {
    // A step that strays past what the schema allows still reaches the generator, which refuses it.
    const odd = { id: "odd", op: "thread_wrap", params: { material: "thread_8_0_black", from: 2, to: 0.9 } } as unknown as Step;
    const { steps } = run([odd]);
    expect(steps[0]).toMatchObject({ status: "refused", step: odd });
    expect((steps[0] as Extract<StepOutcome, { status: "refused" }>).reason).toContain("from is a station from 0 to 1");
  });
});

describe("the same pattern gives the same steps", () => {
  it("builds the same buffers every time, and leaves the pattern, armature and library as they were", () => {
    const pattern = patterns[0]!;
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const before = JSON.stringify([pattern, materials]);
    const once = stackSteps(pattern, geometry, materials);
    const twice = stackSteps(pattern, geometry, materials);
    expect(built(once.steps.find((o) => o.status === "built"))).not.toBe(built(twice.steps.find((o) => o.status === "built")));
    expect(once.steps.map((o) => (o.status === "built" ? plain(o.wrap) : o.status))).toEqual(twice.steps.map((o) => (o.status === "built" ? plain(o.wrap) : o.status)));
    expect(JSON.stringify([pattern, materials])).toBe(before);
  });
});
