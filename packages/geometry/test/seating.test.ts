/**
 * Seating: how a later thread wrap meets a bead. First the rule on its own,
 * as the one pure function it lives in, then the step runner applying it on a
 * hook and on a tube.
 *
 * A seated thread is compared, buffer for buffer, with the generator called
 * by hand: on the surface the bead left, with the moved stations, and on the
 * surface without the bead, over the same span.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  seatSpan,
  stackSteps,
  threadWrap,
  type ArmatureGeometry,
  type KeepOut,
  type RadiusProfile,
  type Seated,
  type StepOutcome,
  type ThreadWrapParams,
  type ThreadWrapResult,
} from "../src/index";
import { accepted, LIBRARY_BEAD, library, nymph, patterns, plasticTube, withBeads, type BeadStep, type ThreadWrapStep } from "./fixtures";

const beads: MaterialLibrary = withBeads({
  // Wide enough to go on the library's tubes, which are 3 mm across.
  tube_bead: { od_mm: 5.0, bore_mm: 3.2 },
  // Smaller than the library's bead: 2.0 mm across, 1.732 mm long.
  small_bead: { od_mm: 2.0, bore_mm: 1.0 },
  // 0.8 mm long: on the size 14 hook it ends in front of the nymph's thread.
  tiny_bead: { od_mm: 1.0, bore_mm: 0.6 },
});

/* ------------------------------------------------------------------ */
/* The rule                                                            */
/* ------------------------------------------------------------------ */

const span = (from: number, to: number): ThreadWrapParams => ({ material: "thread_8_0_black", from, to, pitch_mm: 0.2, layers: 2 });
const middle: KeepOut = { by: "bead", front: 0.2, rear: 0.4 };
const atFront: KeepOut = { by: "head", front: null, rear: 0.25 };
const atRear: KeepOut = { by: "butt", front: 0.8, rear: null };

describe("seating a span against one bead", () => {
  it.each([
    { name: "from under the bead, to behind it", from: 0.3, to: 0.9, field: "from", at: 0.4 },
    { name: "from under the bead, to in front of it", from: 0.3, to: 0.1, field: "from", at: 0.2 },
    { name: "to under the bead, from behind it", from: 0.9, to: 0.3, field: "to", at: 0.4 },
    { name: "to under the bead, from in front of it", from: 0.1, to: 0.3, field: "to", at: 0.2 },
    { name: "from just inside the front edge, to behind", from: 0.2001, to: 0.9, field: "from", at: 0.4 },
    { name: "to just inside the rear edge, from in front", from: 0, to: 0.3999, field: "to", at: 0.2 },
    // The other end is at the edge itself, which is not under the bead: the moved end joins it there.
    { name: "from under the bead, to on its rear edge", from: 0.3, to: 0.4, field: "from", at: 0.4 },
    { name: "to under the bead, from on its front edge", from: 0.2, to: 0.3, field: "to", at: 0.2 },
  ] as const)("$name: the end under it moves to the edge on the other end's side", ({ from, to, field, at }) => {
    const params = span(from, to);
    const before = structuredClone(params);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBeUndefined();
    expect(result.seated).toEqual([{ field, asked: field === "from" ? from : to, at, against: "bead", by: "bead" }]);
    // A copy with that one station moved, and everything else the step's own.
    expect(result.params).toEqual({ ...before, [field]: at });
    expect(result.params).not.toBe(params);
    expect(params).toEqual(before);
  });

  it.each([
    { name: "both in front of it", from: 0.05, to: 0.15 },
    { name: "both behind it", from: 0.9, to: 0.5 },
    { name: "one on its front edge, one in front", from: 0.2, to: 0 },
    { name: "one on its rear edge, one behind", from: 0.4, to: 1 },
    { name: "both on its rear edge", from: 0.4, to: 0.4 },
  ])("$name: the step is not touched, and is handed its own params object", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.params).toBe(params);
    expect(result.seated).toEqual([]);
    expect(result).not.toHaveProperty("refused");
  });

  it.each([
    { name: "both ends under it", from: 0.25, to: 0.35 },
    { name: "both ends under it, the other way", from: 0.39, to: 0.21 },
    { name: "both ends at one station under it", from: 0.3, to: 0.3 },
  ])("$name: nothing is left, and the step is refused", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBe(
      `from ${from} to ${to} lies under the bead "bead", which keeps the tying zone from station 0.2 to station 0.4: nothing is wound on a bead, so nothing of this step is left`,
    );
    expect(result.seated).toEqual([]);
    expect(result.params).toBe(params);
  });

  it.each([
    { name: "from in front of it, to behind", from: 0.1, to: 0.9 },
    { name: "from behind it, to in front", from: 0.9, to: 0.1 },
    { name: "from one edge to the other", from: 0.2, to: 0.4 },
    { name: "from the rear edge to the front one", from: 0.4, to: 0.2 },
  ])("$name: the span runs across the bead, and the step is refused with the advice to split it", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBe(
      `from ${from} to ${to} runs across the bead "bead", which keeps the tying zone from station 0.2 to station 0.4: ` +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it",
    );
    expect(result.seated).toEqual([]);
    expect(result.params).toBe(params);
  });
});

describe("seating against a bead at an end of the zone", () => {
  it("a bead at the front end has no front edge: every station short of its rear edge is under it, station 0 too", () => {
    expect(seatSpan(span(0.08, 1), [atFront]).seated).toEqual([{ field: "from", asked: 0.08, at: 0.25, against: "bead", by: "head" }]);
    expect(seatSpan(span(0, 0.6), [atFront]).params).toMatchObject({ from: 0.25, to: 0.6 });
    expect(seatSpan(span(0.9, 0), [atFront]).params).toMatchObject({ from: 0.9, to: 0.25 });
    // Nothing lies in front of it, so no span runs across it, and one that ends on its edge is clear of it.
    const clear = span(0.25, 1);
    expect(seatSpan(clear, [atFront]).params).toBe(clear);
    expect(seatSpan(span(0, 0.2), [atFront]).refused).toContain("which keeps the tying zone from the front end of the tying zone to station 0.25");
    expect(seatSpan(span(0, 0.2), [atFront]).refused).toContain("nothing of this step is left");
  });

  it("a bead at the rear end has no rear edge: every station past its front edge is under it, station 1 too", () => {
    expect(seatSpan(span(0.5, 1), [atRear]).seated).toEqual([{ field: "to", asked: 1, at: 0.8, against: "bead", by: "butt" }]);
    expect(seatSpan(span(1, 0.1), [atRear]).params).toMatchObject({ from: 0.8, to: 0.1 });
    const clear = span(0.8, 0.1);
    expect(seatSpan(clear, [atRear]).params).toBe(clear);
    expect(seatSpan(span(0.9, 1), [atRear]).refused).toContain("which keeps the tying zone from station 0.8 to the rear end of the tying zone");
  });

  it("a bead that fills the zone leaves nothing", () => {
    expect(seatSpan(span(0, 1), [{ by: "all", front: null, rear: null }]).refused).toContain("nothing of this step is left");
  });
});

describe("seating against more than one bead", () => {
  const second: KeepOut = { by: "second", front: 0.6, rear: 0.7 };

  it("goes through the keep-outs in the order the beads were built, each seeing what the one before left", () => {
    // From under the first bead to under the second: both ends move, one to each bead.
    const params = span(0.3, 0.65);
    const result = seatSpan(params, [middle, second]);
    expect(result.params).toEqual({ ...params, from: 0.4, to: 0.6 });
    expect(result.seated).toEqual([
      { field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" },
      { field: "to", asked: 0.65, at: 0.6, against: "bead", by: "second" },
    ]);
    // The other order of beads gives the other order of moves.
    expect(seatSpan(params, [second, middle]).seated.map((move) => move.by)).toEqual(["second", "bead"]);
  });

  it("refuses a span that runs across a later bead, and still lists what the earlier one moved", () => {
    const params = span(0.3, 0.9);
    const result = seatSpan(params, [middle, second]);
    expect(result.refused).toBe(
      'from 0.4 to 0.9 runs across the bead "second", which keeps the tying zone from station 0.6 to station 0.7: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it",
    );
    expect(result.seated).toEqual([{ field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" }]);
    expect(result.params).toEqual({ ...params, from: 0.4 });
  });

  it("refuses a span left wholly under a later bead, with the stations as the earlier one left them, and still lists what it moved", () => {
    // Keep-outs that overlap, as those of two beads that touch do: the first bead's rear edge lies under the second.
    const overlapping: KeepOut = { by: "second", front: 0.35, rear: 0.5 };
    const params = span(0.3, 0.45);
    const before = structuredClone(params);
    const result = seatSpan(params, [middle, overlapping]);
    expect(result.refused).toBe(
      'from 0.4 to 0.45 lies under the bead "second", which keeps the tying zone from station 0.35 to station 0.5: nothing is wound on a bead, so nothing of this step is left',
    );
    expect(result.seated).toEqual([{ field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" }]);
    // The params are the moved copy, and the step's own are not written to.
    expect(result.params).toEqual({ ...before, from: 0.4 });
    expect(result.params).not.toBe(params);
    expect(params).toEqual(before);
  });

  it("asked is always the step's own station, also when the same end is moved twice", () => {
    // Keep-outs that overlap, as no two built beads do: the rule still says what it did.
    const overlapping: KeepOut = { by: "second", front: 0.35, rear: 0.5 };
    expect(seatSpan(span(0.3, 0.9), [middle, overlapping]).seated).toEqual([
      { field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" },
      { field: "from", asked: 0.3, at: 0.5, against: "bead", by: "second" },
    ]);
  });

  it("with no bead built, every step is handed its own params object", () => {
    const params = span(0.08, 1);
    expect(seatSpan(params, [])).toEqual({ params, seated: [] });
    expect(seatSpan(params, []).params).toBe(params);
  });
});

describe("stations that are not stations", () => {
  it.each([2, -0.1, Number.NaN, "0.3", undefined])("a from of %s is left for the generator to refuse", (from) => {
    const params = { ...span(0.3, 0.9), from } as unknown as ThreadWrapParams;
    expect(seatSpan(params, [middle])).toEqual({ params, seated: [] });
    expect(seatSpan(params, [middle]).params).toBe(params);
    const reversed = { ...span(0.9, 0.3), to: from } as unknown as ThreadWrapParams;
    expect(seatSpan(reversed, [middle]).params).toBe(reversed);
  });
});

/* ------------------------------------------------------------------ */
/* The runner                                                          */
/* ------------------------------------------------------------------ */

const beadStep = (material: string, station: number, id = "bead"): BeadStep => ({ id, op: "bead", params: { material, station } });
const thread = (from: number, to: number, more: Partial<ThreadWrapParams> = {}): ThreadWrapStep => ({
  id: "thread",
  op: "thread_wrap",
  params: { material: "thread_8_0_black", from, to, pitch_mm: 0.3, ...more },
});

/** Every buffer and count of a thread, as plain arrays, so two can be compared with toEqual. */
const ribbon = (result: ThreadWrapResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  counts: [result.geometry.vertexCount, result.geometry.sectionCount, result.geometry.segmentCount],
});
const surface = (profile: RadiusProfile) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

function builtThread(outcome: StepOutcome | undefined): Extract<StepOutcome, { kind: "thread" }> {
  if (outcome?.status !== "built" || outcome.kind !== "thread") throw new Error(`expected a built thread, got ${outcome?.status ?? "nothing"}`);
  return outcome;
}
function refused(outcome: StepOutcome | undefined): Extract<StepOutcome, { status: "refused" }> {
  if (outcome?.status !== "refused") throw new Error(`expected a refused step, got ${outcome?.status ?? "nothing"}`);
  return outcome;
}

interface Stage {
  readonly name: string;
  readonly armature: { readonly model: string; readonly size: string };
  readonly geometry: ArmatureGeometry;
  readonly bead: BeadStep;
  readonly material: string;
  /** The keep-out's edges, as sample numbers out of 255. */
  readonly front: number;
  readonly rear: number;
}

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");
const STAGES: readonly Stage[] = [
  // The library's bead from station 0.3 to 0.5145 of the size 14 hook.
  { name: "the size 14 hook", armature: { model: "nymph_2xl_2xh", size: "14" }, geometry: hook, bead: beadStep(LIBRARY_BEAD, 0.3), material: "thread_8_0_black", front: 76, rear: 132 },
  // A made-up 5.0 / 3.2 bead from station 0.5 to 0.6537 of the 25 mm round tube.
  { name: "the round tube", armature: { model: "tube_plastic_3mm", size: "25mm" }, geometry: tube, bead: beadStep("tube_bead", 0.5), material: "thread_8_0_red", front: 127, rear: 167 },
];

describe.each(STAGES)("a thread wrap after a bead on $name", ({ armature, geometry, bead: beadOn, material, front, rear }) => {
  const frontEdge = front / 255;
  const rearEdge = rear / 255;
  const under = (frontEdge + rearEdge) / 2;
  /** The bead and one thread after it, in a pattern the schema's own checks accept, and what the runner makes of them. */
  const run = (step: ThreadWrapStep) => {
    const pattern = accepted(armature, [beadOn, step], beads);
    return { ...stackSteps(pattern, geometry, beads), pattern };
  };
  const wrap = (from: number, to: number, more: Partial<ThreadWrapParams> = {}) => thread(from, to, { material, ...more });
  const placed = bead(beadOn.params, geometry, bareRadiusProfile(geometry), 7, beads);

  it("the bead's keep-out is the runner's, with the bead step's id", () => {
    const { keepOuts } = run(wrap(0.05, 0.1));
    expect(keepOuts).toEqual([{ by: "bead", front: frontEdge, rear: rearEdge }]);
    expect(placed.keepOut).toEqual({ front: frontEdge, rear: rearEdge });
  });

  it.each([
    { name: "from under the bead, to behind it", from: under, to: 0.95, field: "from", edge: "rear" },
    { name: "to under the bead, from behind it", from: 0.95, to: under, field: "to", edge: "rear" },
    { name: "from under the bead, to in front of it", from: under, to: 0.05, field: "from", edge: "front" },
    { name: "to under the bead, from in front of it", from: 0.05, to: under, field: "to", edge: "front" },
  ] as const)("$name: the end under it is built at the bead's edge, and the outcome says so", ({ from, to, field, edge }) => {
    const step = wrap(from, to);
    const { steps, surface: after, pattern } = run(step);
    const at = edge === "rear" ? rearEdge : frontEdge;
    const outcome = builtThread(steps[1]);
    const seated: Seated[] = [{ field, asked: field === "from" ? from : to, at, against: "bead", by: "bead" }];
    expect(outcome.seated).toEqual(seated);
    // The outcome carries the pattern's own step, with the stations the pattern gives.
    expect(outcome.step).toBe(pattern.steps[1]);
    expect(outcome.step).toEqual(step);
    // It is the generator's own thread, for the moved stations, on the surface the bead left.
    const moved = { ...step.params, [field]: at };
    const expected = threadWrap(moved, geometry, placed.over, 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(expected));
    expect(surface(outcome.wrap.over)).toEqual(surface(expected.over));
    expect(surface(after)).toEqual(surface(expected.over));
    // Seated on a sample the bead did not write, it is bit for bit the thread on the bare armature over the same span.
    const bare = threadWrap(moved, geometry, bareRadiusProfile(geometry), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
    // And the surface after it is the bead's where the bead is, and that thread's everywhere else.
    for (let i = 0; i <= 255; i++) {
      const source = i > front && i < rear ? placed.over : bare.over;
      expect(outcome.wrap.over.radii_mm[i]).toBe(source.radii_mm[i]);
      expect(outcome.wrap.over.cornerRadii_mm[i]).toBe(source.cornerRadii_mm[i]);
    }
  });

  it("both ends under the bead: refused, and the surface stays the bead's", () => {
    const { steps, surface: after } = run(wrap(under - 0.01, under + 0.01));
    const outcome = refused(steps[1]);
    expect(outcome.reason).toContain('lies under the bead "bead"');
    expect(outcome.reason).toContain("nothing of this step is left");
    expect(outcome).not.toHaveProperty("seated");
    expect(surface(after)).toEqual(surface(placed.over));
  });

  it.each([
    { name: "front to rear", from: 0.05, to: 0.95 },
    { name: "rear to front", from: 0.95, to: 0.05 },
  ])("across the bead, $name: refused, with the advice to split the step", ({ from, to }) => {
    const { steps, surface: after } = run(wrap(from, to));
    const outcome = refused(steps[1]);
    expect(outcome.reason).toContain('runs across the bead "bead"');
    expect(outcome.reason).toContain("split the step in two, one in front of the bead and one behind it");
    expect(outcome).not.toHaveProperty("seated");
    expect(surface(after)).toEqual(surface(placed.over));
  });

  it.each([
    { name: "behind the bead", from: rearEdge + 0.02, to: 0.95 },
    { name: "in front of the bead", from: 0.03, to: frontEdge - 0.02 },
    { name: "starting on the bead's rear edge", from: rearEdge, to: 0.95 },
    { name: "ending on the bead's front edge", from: 0.03, to: frontEdge },
  ])("clear of the bead, $name: not touched, and built as the generator builds it by hand", ({ from, to }) => {
    const step = wrap(from, to);
    const outcome = builtThread(run(step).steps[1]);
    expect(outcome).not.toHaveProperty("seated");
    const expected = threadWrap(step.params, geometry, placed.over, 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(expected));
    expect(surface(outcome.wrap.over)).toEqual(surface(expected.over));
  });

  it("a step that is seated and then refused says what was moved, in its reason and on its outcome", () => {
    // From under the bead to a little behind it: once seated, the span is shorter than the thread is wide.
    const to = rearEdge + 0.05 / geometry.tyingZone.length_mm;
    const { steps, surface: after } = run(wrap(under, to));
    const outcome = refused(steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: under, at: rearEdge, against: "bead", by: "bead" }]);
    // The generator's own reason, word for word, and then the move.
    let generators = "";
    try {
      threadWrap({ ...wrap(under, to).params, from: rearEdge }, geometry, placed.over, 7, beads);
    } catch (error) {
      generators = (error as Error).message;
    }
    expect(generators).toContain("which leaves no room for a thread 0.12 mm wide to travel");
    // The station the runner moved the end to is a profile sample: the generator shows it to six figures, as the runner does.
    expect(generators.startsWith(`from ${Number(rearEdge.toPrecision(6))} to ${Number(to.toPrecision(6))} is `)).toBe(true);
    expect(outcome.reason.startsWith(generators)).toBe(true);
    expect(outcome.reason.slice(generators.length)).toBe(
      ` (the step was seated first: from was moved from station ${Number(under.toPrecision(6))} to station ${Number(rearEdge.toPrecision(6))}, to rest against the bead "bead")`,
    );
    expect(surface(after)).toEqual(surface(placed.over));
  });
});

describe("a thread wrap after two beads", () => {
  const steps = (wrap: ThreadWrapStep) => [beadStep(LIBRARY_BEAD, 0.3), beadStep(LIBRARY_BEAD, 0.6, "second"), wrap];
  const run = (wrap: ThreadWrapStep) => stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, steps(wrap), beads), hook, beads);

  it("both beads build, and each keeps its own stretch of the zone", () => {
    expect(run(thread(0.05, 0.1)).keepOuts).toEqual([
      { by: "bead", front: 76 / 255, rear: 132 / 255 },
      { by: "second", front: 152 / 255, rear: 208 / 255 },
    ]);
  });

  it("between them, an end under each: both are moved, one to each bead, and the thread is the bare armature's over that span", () => {
    const wrap = thread(0.4, 0.7);
    const outcome = builtThread(run(wrap).steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.4, at: 132 / 255, against: "bead", by: "bead" },
      { field: "to", asked: 0.7, at: 152 / 255, against: "bead", by: "second" },
    ]);
    const bare = threadWrap({ ...wrap.params, from: 132 / 255, to: 152 / 255 }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });

  it("moved by the first and then refused by the second: the outcome lists the move, and the reason ends with it", () => {
    const outcome = refused(run(thread(0.4, 0.95)).steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.4, at: 132 / 255, against: "bead", by: "bead" }]);
    expect(outcome.reason).toBe(
      'from 0.517647 to 0.95 runs across the bead "second", which keeps the tying zone from station 0.596078 to station 0.815686: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it " +
        '(the step was seated first: from was moved from station 0.4 to station 0.517647, to rest against the bead "bead")',
    );
  });
});

describe("two beads side by side", () => {
  const N14 = { model: "nymph_2xl_2xh", size: "14" } as const;
  /** The library bead's length, as a share of a tying zone. */
  const lengthOn = (geometry: ArmatureGeometry, material: string): number =>
    bead({ material, station: 0 }, geometry, bareRadiusProfile(geometry), 0, beads).geometry.length_mm / geometry.tyingZone.length_mm;
  const hookLength = lengthOn(hook, LIBRARY_BEAD);

  it("two beads that touch both build, and their keep-outs share a sample", () => {
    const first = bead({ material: LIBRARY_BEAD, station: 0.2 }, hook, bareRadiusProfile(hook), 0, beads);
    const { steps, keepOuts } = stackSteps(accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, first.span.to, "b")], beads), hook, beads);
    expect(steps.map(({ status }) => status)).toEqual(["built", "built"]);
    // The first bead's rear rim lies between samples 105 and 106: 106 is the first it did not write, and 105 the last in front of the second.
    expect(keepOuts).toEqual([
      { by: "a", front: 50 / 255, rear: 106 / 255 },
      { by: "b", front: 105 / 255, rear: 161 / 255 },
    ]);
  });

  it("a thread from under the first to under the second: moved by the first, then refused as lying under the second, with the move still listed", () => {
    const first = bead({ material: LIBRARY_BEAD, station: 0.2 }, hook, bareRadiusProfile(hook), 0, beads);
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, first.span.to, "b"), thread(0.25, first.span.to + 0.05)], beads);
    const { steps, surface: after } = stackSteps(pattern, hook, beads);
    expect(steps.map(({ status }) => status)).toEqual(["built", "built", "refused"]);
    const outcome = refused(steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "a" }]);
    expect(outcome.reason).toBe(
      'from 0.415686 to 0.464499 lies under the bead "b", which keeps the tying zone from station 0.411765 to station 0.631373: ' +
        "nothing is wound on a bead, so nothing of this step is left " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "a")',
    );
    // The refused thread leaves the surface the second bead's.
    const second = steps[1]!;
    if (second.status !== "built" || second.kind !== "bead") throw new Error("the second bead is built");
    expect(after).toBe(second.bead.over);
  });

  it("an end under each of two beads 0.046 mm apart: both are moved, the generator refuses what is left, and the reason lists both moves", () => {
    // Their rims are 0.004 of the zone apart, 0.046 mm, with one sample between them: it is the edge of both keep-outs.
    const secondFrom = 0.2 + hookLength + 0.004;
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, secondFrom, "b"), thread(0.25, secondFrom + 0.05)], beads);
    const { steps, keepOuts } = stackSteps(pattern, hook, beads);
    expect(keepOuts[0]!.rear).toBe(106 / 255);
    expect(keepOuts[1]!.front).toBe(106 / 255);
    // Once seated, both ends are on that one sample, and nothing is left to wrap.
    const outcome = refused(steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "a" },
      { field: "to", asked: secondFrom + 0.05, at: 106 / 255, against: "bead", by: "b" },
    ]);
    expect(outcome.reason).toBe(
      "from and to are the same station (0.415686), so there is nothing to wrap " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "a"; ' +
        `to was moved from station ${Number((secondFrom + 0.05).toPrecision(6))} to station 0.415686, to rest against the bead "b")`,
    );
  });

  // Keep-outs are taken one at a time, in the order the beads were built: two beads side by side are not treated as one.
  // So one thread, from under the front bead to behind the rear one, has three outcomes (the header of seating.ts).
  it("front bead first, touching: the end is moved to the front bead's rear edge, then to the rear bead's, and the thread is built behind both", () => {
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "front"), beadStep(LIBRARY_BEAD, 0.2 + hookLength, "rear"), thread(0.25, 0.2 + 2 * hookLength + 0.1)], beads);
    const outcome = builtThread(stackSteps(pattern, hook, beads).steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "front" },
      { field: "from", asked: 0.25, at: 161 / 255, against: "bead", by: "rear" },
    ]);
    const bare = threadWrap({ ...thread(0.25, 0.2 + 2 * hookLength + 0.1).params, from: 161 / 255 }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });

  it("front bead first, a sample and a half apart: the end is moved once, and the thread is refused as running across the rear bead", () => {
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "front"), beadStep(LIBRARY_BEAD, 0.2 + hookLength + 1.5 / 255, "rear"), thread(0.25, 0.2 + 2 * hookLength + 0.1)], beads);
    const outcome = refused(stackSteps(pattern, hook, beads).steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "front" }]);
    expect(outcome.reason).toBe(
      'from 0.415686 to 0.728999 runs across the bead "rear", which keeps the tying zone from station 0.419608 to station 0.635294: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "front")',
    );
  });

  it("rear bead first, as a tube needs, touching: the thread is refused as running across the rear bead, and nothing is moved", () => {
    const tubeLength = lengthOn(tube, "tube_bead");
    const steps = [beadStep("tube_bead", 0.3 + tubeLength, "rear"), beadStep("tube_bead", 0.3, "front"), thread(0.35, 0.3 + 2 * tubeLength + 0.1, { material: "thread_8_0_red" })];
    const stack = stackSteps(accepted({ model: "tube_plastic_3mm", size: "25mm" }, steps, beads), tube, beads);
    expect(stack.steps.map(({ status }) => status)).toEqual(["built", "built", "refused"]);
    // The two keep-outs share a sample here too.
    expect(stack.keepOuts[1]!.rear!).toBeGreaterThan(stack.keepOuts[0]!.front!);
    const outcome = refused(stack.steps[2]);
    expect(outcome).not.toHaveProperty("seated");
    expect(outcome.reason).toMatch(/^from 0\.35 to 0\.\d+ runs across the bead "rear", which keeps the tying zone from station 0\.\d+ to station 0\.\d+: nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it$/);
  });
});

describe("a bead at an end of the tying zone", () => {
  it("at the front end of the hook: a thread from station 0 starts behind it", () => {
    const { steps, keepOuts } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadStep(LIBRARY_BEAD, 0), thread(0, 0.9)], beads), hook, beads);
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 55 / 255 }]);
    expect(builtThread(steps[1]).seated).toEqual([{ field: "from", asked: 0, at: 55 / 255, against: "bead", by: "bead" }]);
  });

  it("at the rear end of the hook: a thread to station 1 stops in front of it", () => {
    const length = bead({ material: LIBRARY_BEAD, station: 0 }, hook, bareRadiusProfile(hook), 0, beads).geometry.length_mm;
    const station = 1 - length / 11.5;
    const { steps, keepOuts } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadStep(LIBRARY_BEAD, station), thread(0.1, 1)], beads), hook, beads);
    const front = Math.floor(station * 255) / 255;
    expect(keepOuts).toEqual([{ by: "bead", front, rear: null }]);
    const outcome = builtThread(steps[1]);
    expect(outcome.seated).toEqual([{ field: "to", asked: 1, at: front, against: "bead", by: "bead" }]);
    const bare = threadWrap({ ...thread(0.1, 1).params, to: front }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });
});

describe("re-seating: the Pheasant Tail Nymph with another bead", () => {
  const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
  const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
  /** The nymph's own steps, with its bead step's material changed. */
  const withBead = (material: string): Step[] => pattern.steps.map((step) => (step.op === "bead" ? { ...step, params: { ...step.params, material } } : step));
  const baseOf = (material: string) => {
    const tied = accepted(pattern.armature, withBead(material), beads);
    const { steps, keepOuts } = stackSteps(tied, geometry, beads);
    return { outcome: builtThread(steps.find((outcome) => outcome.step.id === "base")), keepOuts, step: tied.steps.find((step) => step.id === "base")! };
  };

  it("a smaller bead puts the thread's start further forward and gives it more turns", () => {
    const library_ = baseOf(LIBRARY_BEAD);
    const small = baseOf("small_bead");
    expect(library_.outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 55 / 255, against: "bead", by: "bead" }]);
    // A 2.0 / 1.0 bead is 1.732 mm long, 0.1506 of the zone, so sample 39 is the first it does not write.
    expect(small.outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 39 / 255, against: "bead", by: "bead" }]);
    expect(small.keepOuts).toEqual([{ by: "bead", front: null, rear: 39 / 255 }]);
    expect(library_.outcome.wrap.totalTurns).toBeCloseTo(59.33, 2);
    expect(small.outcome.wrap.totalTurns).toBeCloseTo(((1 - 39 / 255) * 11.5 - 0.12) / 0.15, 9);
    expect(small.outcome.wrap.totalTurns).toBeGreaterThan(library_.outcome.wrap.totalTurns + 4);
    // The thread's frontmost edge is where it was seated.
    const frontOf = (result: ThreadWrapResult) => result.geometry.positions.reduce((least, x, i) => (i % 3 === 0 ? Math.min(least, x) : least), Infinity);
    expect(frontOf(small.outcome.wrap)).toBeCloseTo((39 / 255) * 11.5, 5);
    expect(frontOf(library_.outcome.wrap)).toBeCloseTo((55 / 255) * 11.5, 5);
  });

  it("a bead that ends in front of the thread's start leaves the thread where the pattern puts it", () => {
    const tiny = baseOf("tiny_bead");
    // 0.8 mm long: its keep-out ends at sample 18, station 0.0706, in front of the thread's 0.08.
    expect(tiny.keepOuts).toEqual([{ by: "bead", front: null, rear: 18 / 255 }]);
    expect(tiny.outcome).not.toHaveProperty("seated");
    if (tiny.step.op !== "thread_wrap") throw new Error("base is a thread wrap");
    const bare = threadWrap(tiny.step.params, geometry, bareRadiusProfile(geometry), pattern.seed, beads);
    expect(ribbon(tiny.outcome.wrap)).toEqual(ribbon(bare));
    expect(tiny.outcome.wrap.totalTurns).toBeCloseTo(69.73, 2);
  });
});
