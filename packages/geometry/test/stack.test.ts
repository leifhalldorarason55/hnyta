/**
 * The step runner: steps in the pattern's order, each bead, each thread, each
 * coil of wire, each tail, each bunch and each wire tied in, each body shell,
 * each rib, each wing case, each whip finish and each head cement built on the
 * surface the steps before it left, a thread, a shell, a rib, a wing case and a
 * whip finish seated against the beads built before them and a coil taken into a
 * bead's bore, a wing case given the bunch it folds, a rib the wire it takes and
 * a wire what is really under the hook, the first thread started over its loose
 * end, and steps with no generator yet and steps their generator refuses leaving
 * the surface as it was.
 *
 * What the runner builds is compared, buffer for buffer, with the generators
 * called by hand on the surface they should have been given. seating.test.ts
 * has the cases of seating.
 */
import { createHash } from "node:crypto";
import { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  caughtUnder,
  DEFAULT_EMBED,
  fiberWrap,
  FILM_MM,
  herlWrap,
  pressedByTurns,
  profileRadiusAt,
  RIB_DONE,
  ribHelix,
  stackSteps,
  stepSeed,
  tailTieIn,
  threadWrap,
  tieIn as tieFibersIn,
  tieOffAt,
  waistTieIn,
  whipFinish,
  wingCase as foldWingCase,
  wireTieIn,
  wireWrap,
  type ArmatureGeometry,
  type BeadResult,
  type CementResult,
  type FiberBundle,
  type KeepOut,
  type RadiusProfile,
  type RibResult,
  type ShellResult,
  type StepOutcome,
  type TailResult,
  type ThreadWrapResult,
  type TieInResult,
  type Vec3,
  type WhipFinishResult,
  type WingCaseResult,
  type WireTieInResult,
  type WireWrapResult,
} from "../src/index";
import { hangsAfter } from "../src/inhand";
import { whereOver } from "../src/surface";
import { ribBandAt, tiedOver } from "../src/tieoff";
import {
  accepted,
  beadThenThread,
  hexTube,
  library,
  LIBRARY_BEAD,
  LIBRARY_CEMENT,
  LIBRARY_FIBERS,
  LIBRARY_HERL,
  LIBRARY_LEAD,
  LIBRARY_WIRE,
  materials,
  middlesOf,
  nymph,
  NYMPH_FROM_TIPS,
  NYMPH_THREAD,
  patterns,
  type BeadStep,
  type FiberWrapStep,
  type HeadCementStep,
  type HerlWrapStep,
  type RibHelixStep,
  type TailTieInStep,
  type ThreadWrapStep,
  type TieInStep,
  type WingCaseStep,
  type WhipFinishStep,
  type WireWrapStep,
} from "./fixtures";

const g = buildArmature(nymph, "14");

const thread = (id: string, params: Partial<ThreadWrapStep["params"]>): ThreadWrapStep => ({
  id,
  op: "thread_wrap",
  params: { material: "thread_8_0_black", from: 0.1, to: 0.9, pitch_mm: 0.3, ...params },
});
/** A tie_in with no generator yet: one of tinsel. */
const tieIn: Step = { id: "rib_tiein", op: "tie_in", params: { material: "tinsel_oval_gold_small", station: 0.9 } };
/** A step whose operation has no generator yet. */
const hackle: Step = { id: "hackle", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.07, turns: 3 } };
const whipAt = (id: string, station: number, more: Partial<WhipFinishStep["params"]> = {}): WhipFinishStep => ({ id, op: "whip_finish", params: { station, ...more } });
const cementOn = (id: string, on: string, material = LIBRARY_CEMENT): HeadCementStep => ({ id, op: "head_cement", params: { material, on } });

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
  slide: result.slide,
  span: result.span,
  keepOut: result.keepOut,
  bore: result.bore,
  over: surface(result.over),
});

/** Every buffer and number of a coil, and the surface it leaves, as plain arrays, so two can be compared with toEqual. */
const plainWire = (result: WireWrapResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  span: result.span,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  counts: [result.geometry.vertexCount, result.geometry.sectionCount, result.geometry.segmentCount, result.geometry.sides],
  over: surface(result.over),
});

/** Every buffer and number of a body shell, and the surface it leaves, as plain arrays, so two can be compared with toEqual. */
const plainShell = (result: ShellResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  level: result.level,
  span: result.span,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  rings: { stations: Array.from(result.geometry.rings.stations), radii: Array.from(result.geometry.rings.radii_mm) },
  counts: [result.geometry.vertexCount, result.geometry.ringCount, result.geometry.sides],
  over: surface(result.over),
  fibers: result.fibers && plainFibers(result.fibers),
});

/** What a body is wound on: its own tie-in, which is made while its generator runs (shell.ts, S7). hold.test.ts says what that leaves. */
const onItsHold = (shell: ShellResult) => (): RadiusProfile => shell.under;

/** A body as it is once it is tied off with this thread, by hand: the generator's own, wound between these stations, with what tieoff.ts makes of it. */
const tiedOff = (shell: ShellResult, span: { readonly from: number; readonly to: number }, geometry: ArmatureGeometry = g, keepOuts: readonly KeepOut[] = [], thread = "thread_8_0_black"): ShellResult => {
  const off = tieOffAt(span, geometry, shell, shell.band.radius_mm, materials, thread, keepOuts);
  if (!off) throw new Error("the body has no tie-off");
  return { ...shell, over: off.over, fibers: pressedByTurns(off.wrap, shell.fibers!, off.wrap.turns) };
};

/** A rib of the library's fine wire as it is once it is tied off with this thread, by hand: the turns where tieoff.ts places them, past any at `others`, the generator's own rib led under them, and those turns drawn over it. */
const tiedRib = (params: RibHelixStep["params"], under: RadiusProfile, seed: number, wire: WireTieInResult | undefined, geometry: ArmatureGeometry = g, others: readonly { readonly from: number; readonly to: number }[] = [], keepOuts: readonly KeepOut[] = [], thread = "thread_8_0_black") => {
  const band = ribBandAt(params, geometry, under, (1 - (params.embed ?? DEFAULT_EMBED)) * 0.15, materials, thread, keepOuts, others);
  if (!band) throw new Error("the rib has no tie-off");
  const rib = ribHelix(params, geometry, under, seed, materials, wire, band);
  const off = tiedOver(band, rib, materials);
  return { off, rib: { ...rib, over: off.over } };
};

/** The counts of some fibers and their barbules, and a fingerprint of each of their buffers, so two can be compared with toEqual. There are too many numbers to show where they differ. */
const plainFibers = ({ barbs, barbules }: FiberBundle) =>
  [barbs, barbules].map((set) => ({
    counts: [set.fiberCount, set.pointCount],
    buffers: [set.starts, set.positions, set.radii_mm, set.u, set.along, set.shade, set.depth].map((values) =>
      createHash("sha256").update(Buffer.from(values.buffer, values.byteOffset, values.byteLength)).digest("hex"),
    ),
  }));

/** Everything a tail_tie_in step made, as plain values, so two can be compared with toEqual. */
const plainTail = (result: TailResult) => ({
  material: result.material,
  fibers: plainFibers(result.fibers),
  wrap: plain(result.wrap),
  span: result.span,
  held_mm: result.held_mm,
  length_mm: result.length_mm,
  over: surface(result.over),
  below: surface(result.below),
});

/** Everything a tie_in step made, as plain values, so two can be compared with toEqual. */
const plainBunch = (result: TieInResult) => ({
  ...result,
  fibers: plainFibers(result.fibers),
  wrap: plain(result.wrap),
  around: Array.from(result.around),
  stands: Array.from(result.stands),
  over: surface(result.over),
  below: surface(result.below),
});

/** The buffers and counts of a wire's tube, as plain values. */
const plainTube = ({ positions, normals, u, indices, ...counts }: WireWrapResult["geometry"]) => ({ ...counts, positions: Array.from(positions), normals: Array.from(normals), u: Array.from(u), indices: Array.from(indices) });

/** Everything a tie_in step of a wire made, as plain values, so two can be compared with toEqual. */
const plainTied = (result: WireTieInResult) => ({ ...result, geometry: plainTube(result.geometry), wrap: plain(result.wrap), free_mm: Array.from(result.free_mm), over: surface(result.over) });

/** Everything a rib_helix step made, as plain values, so two can be compared with toEqual. The poses are rib.test.ts's. */
const plainRib = ({ geometry, over, low, motion, ...rest }: RibResult) => ({
  ...rest,
  geometry: plainTube(geometry),
  over: surface(over),
  low: low && surface(low),
  motion: Object.fromEntries(Object.entries(motion).map(([name, value]) => [name, name === "ends" || typeof value === "number" ? value : Array.from(value)])),
});

/** Everything a wing_case step made, as plain values, so two can be compared with toEqual. The poses are wingcase.test.ts's. */
const plainCase = (result: WingCaseResult) => ({
  fibers: plainFibers(result.fibers),
  spare: plainFibers(result.spare),
  material: result.material,
  wrap: plain(result.wrap),
  span: result.span,
  line_mm: Array.from(result.line_mm),
  over: surface(result.over),
});

/** Everything a whip_finish step made, as plain values, so two can be compared with toEqual. */
const plainWhip = (result: WhipFinishResult) => ({ ...plain(result), span: result.span, band_mm: result.band_mm, level_mm: result.level_mm, width_mm: result.width_mm, turns: result.turns });

/** Everything a head_cement step made, as plain values, so two can be compared with toEqual. */
const plainCement = ({ coat, over, indices, motion, ...rest }: CementResult) => ({
  ...rest,
  coat: { vertexCount: coat.vertexCount, positions: Array.from(coat.positions), normals: Array.from(coat.normals), wet: Array.from(coat.wet) },
  indices: Array.from(indices),
  over: surface(over),
  motion: Object.fromEntries(Object.entries(motion).map(([name, value]) => [name, typeof value === "number" ? value : Array.from(value)])),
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

/** The coil a built wire_wrap step wound; fails the test for any other outcome. */
function builtWire(outcome: StepOutcome | undefined): WireWrapResult {
  if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error(`expected a built wire, got ${outcome?.status ?? "nothing"}`);
  return outcome.wrap;
}

/** Which of a pattern's steps this one is, counted from 0. */
const nth = (pattern: { readonly steps: readonly Step[] }, id: string): number => pattern.steps.findIndex((step) => step.id === id);

/** The shell a built fiber_wrap or herl_wrap step made; fails the test for any other outcome. */
function builtShell(outcome: StepOutcome | undefined): ShellResult {
  if (outcome?.status !== "built" || outcome.kind !== "shell") throw new Error(`expected a built shell, got ${outcome?.status ?? "nothing"}`);
  return outcome.shell;
}

/** The tail a built tail_tie_in step tied in; fails the test for any other outcome. */
function builtTail(outcome: StepOutcome | undefined): TailResult {
  if (outcome?.status !== "built" || outcome.kind !== "tail") throw new Error(`expected a built tail, got ${outcome?.status ?? "nothing"}`);
  return outcome.tail;
}

/** The bunch a built tie_in step tied in; fails the test for any other outcome. */
function builtBunch(outcome: StepOutcome | undefined): TieInResult {
  if (outcome?.status !== "built" || outcome.kind !== "tie_in") throw new Error(`expected a built tie_in, got ${outcome?.status ?? "nothing"}`);
  return outcome.tieIn;
}

/** The wire a built tie_in step tied in; fails the test for any other outcome. */
function builtTied(outcome: StepOutcome | undefined): WireTieInResult {
  if (outcome?.status !== "built" || outcome.kind !== "wire_tie_in") throw new Error(`expected a built tie_in of a wire, got ${outcome?.status ?? "nothing"}${outcome?.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return outcome.tieIn;
}

/** A built rib_helix step's whole outcome; fails the test for any other. */
function builtRib(outcome: StepOutcome | undefined) {
  if (outcome?.status !== "built" || outcome.kind !== "rib") throw new Error(`expected a built rib_helix, got ${outcome?.status ?? "nothing"}${outcome?.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return outcome;
}

/** A built wing_case step's whole outcome; fails the test for any other. */
function builtCase(outcome: StepOutcome | undefined) {
  if (outcome?.status !== "built" || outcome.kind !== "wing_case") throw new Error(`expected a built wing_case, got ${outcome?.status ?? "nothing"}${outcome?.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return outcome;
}

/** A built whip_finish step's whole outcome; fails the test for any other. */
function builtWhip(outcome: StepOutcome | undefined) {
  if (outcome?.status !== "built" || outcome.kind !== "whip") throw new Error(`expected a built whip_finish, got ${outcome?.status ?? "nothing"}${outcome?.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return outcome;
}

/** Why a step was refused; fails the test for any other outcome. */
function reasonOf(outcome: StepOutcome | undefined): string {
  if (outcome?.status !== "refused") throw new Error(`expected a refused step, got ${outcome?.status ?? "nothing"}`);
  return outcome.reason;
}

const kindsOf = (steps: readonly StepOutcome[]): string[] => steps.map((outcome) => (outcome.status === "built" ? outcome.kind : outcome.status));

const beadAt = (station: number, id = "bead"): BeadStep => ({ id, op: "bead", params: { material: LIBRARY_BEAD, station } });
const lead = (id: string, from: number, to: number, more: Partial<WireWrapStep["params"]> = {}): WireWrapStep => ({ id, op: "wire_wrap", params: { material: LIBRARY_LEAD, from, to, ...more } });

const fibers = (id: string, from: number, to: number, more: Partial<FiberWrapStep["params"]> = {}): FiberWrapStep => ({
  id,
  op: "fiber_wrap",
  params: { material: LIBRARY_FIBERS, from, to, turns: 6, profile: { type: "linear", r0_mm: 0.45, r1_mm: 0.8 }, ...more },
});
const herl = (id: string, from: number, to: number, more: Partial<HerlWrapStep["params"]> = {}): HerlWrapStep => ({
  id,
  op: "herl_wrap",
  params: { material: LIBRARY_HERL, from, to, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 }, ...more },
});

const tailAt = (id: string, station: number, more: Partial<TailTieInStep["params"]> = {}): TailTieInStep => ({
  id,
  op: "tail_tie_in",
  params: { material: LIBRARY_FIBERS, station, count: 6, length: { mm: 8 }, ...more },
});

const bunchAt = (id: string, station: number, more: Partial<TieInStep["params"]> = {}): TieInStep => ({ id, op: "tie_in", params: { material: LIBRARY_FIBERS, station, ...more } });
const wireAt = (id: string, station: number, more: Partial<TieInStep["params"]> = {}): TieInStep => bunchAt(id, station, { material: LIBRARY_WIRE, ...more });
const ribOf = (id: string, from: number, to: number, more: Partial<RibHelixStep["params"]> = {}): RibHelixStep => ({ id, op: "rib_helix", params: { material: LIBRARY_WIRE, from, to, turns: 4, ...more } });
const caseOf = (id: string, bunch: string, from: number, to: number, more: Partial<WingCaseStep["params"]> = {}): WingCaseStep => ({ id, op: "wing_case", params: { tieIn: bunch, from, to, legsFromTips: 3, ...more } });

const run = (steps: readonly Step[], geometry: ArmatureGeometry = g, seed = 0) => stackSteps({ seed, steps: [...steps] }, geometry, materials);

describe("the library's patterns", () => {
  const byId = (id: string) => {
    const pattern = patterns.find((candidate) => candidate.id === id);
    if (!pattern) throw new Error(`the library has no pattern ${id}`);
    return { pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size) };
  };
  /** The operations with a generator. A tail_tie_in's builds tails of fiber bundles on a round surface: the nymph's, and neither of the Red Frances's. A tie_in's does the same, and builds the wire of the nymph's rib too. */
  const BUILT: readonly Step["op"][] = ["bead", "thread_wrap", "wire_wrap", "tail_tie_in", "tie_in", "fiber_wrap", "herl_wrap", "rib_helix", "wing_case", "whip_finish", "head_cement"];
  const statusesOf = (steps: readonly Step[]) => steps.map((step) => (BUILT.includes(step.op) ? "built" : "not_built"));

  it("are the two these tests are written for", () => {
    expect(patterns.map((pattern) => pattern.id)).toEqual(["pheasant-tail-nymph-bh", "red-frances-tube"]);
  });

  it("Pheasant Tail Nymph: one outcome for each step, in the pattern's order: the bead, the lead wire, the thread, the tail, the rib's wire, the abdomen, the rib, the thread under the thorax, the wing case's fibers, the thorax, the wing case, the whip finish and the head cement built", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    expect(steps).toHaveLength(pattern.steps.length);
    expect(steps).toHaveLength(13);
    steps.forEach((outcome, i) => expect(outcome.step).toBe(pattern.steps[i]));
    expect(pattern.steps.slice(0, 3).map((step) => step.op)).toEqual(["bead", "wire_wrap", "thread_wrap"]);
    expect(steps.map((outcome) => outcome.status)).toEqual(statusesOf(pattern.steps));
    // The two shells are steps 6 and 10, with the rib, the base for the thorax and the wing case's fibers between them and the wing case after them.
    expect(pattern.steps.slice(3).map((step) => step.op)).toEqual(["tail_tie_in", "tie_in", "fiber_wrap", "rib_helix", "thread_wrap", "tie_in", "herl_wrap", "wing_case", "whip_finish", "head_cement"]);
    expect(kindsOf(steps)).toEqual(["bead", "wire", "thread", "tail", "wire_tie_in", "shell", "rib", "thread", "tie_in", "shell", "wing_case", "whip", "cement"]);
  });

  it("Pheasant Tail Nymph: the bead is the generator's own on the bare armature, from station 0 to 0.1989, and its keep-out is the runner's", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[0]!;
    if (step.op !== "bead") throw new Error("the nymph starts with its bead");
    const expected = bead(step.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    const placed = builtBead(steps[0]);
    expect(plainBead(placed)).toEqual(plainBead(expected));
    expect(placed.geometry.length_mm).toBeCloseTo(2.287, 3);
    expect(placed.span.from).toBe(0);
    expect(placed.span.to).toBeCloseTo(0.1989, 4);
    expect(placed.keepOut).toEqual({ front: null, rear: 51 / 255 });
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 51 / 255 }]);
    expect(steps[0]).not.toHaveProperty("seated");
  });

  it("Pheasant Tail Nymph: the lead wire, which the pattern ends under the bead, is taken into the bead's bore, and makes 10.13 turns of which 2.02 are inside the bead", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[1]!;
    if (step.op !== "wire_wrap") throw new Error("the nymph's second step is its lead wire");
    const outcome = steps[1]!;
    if (outcome.status !== "built" || outcome.kind !== "wire") throw new Error("the lead wire is built");
    expect(step.params).toEqual({ material: LIBRARY_LEAD, from: 0.5, to: 0.08 });
    expect(outcome.seated).toHaveLength(1);
    const move = outcome.seated![0]!;
    expect(move).toMatchObject({ field: "to", asked: 0.08, against: "bore", by: "bead" });
    expect(move.at).toBeCloseTo(0.132285, 6);
    // It is the generator's own coil up to where the cone stops it, on the surface inside the bead: the bare shank.
    const expected = wireWrap({ ...step.params, to: move.at }, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    expect(plainWire(outcome.wrap)).toEqual(plainWire(expected));
    expect(outcome.wrap.span).toEqual({ from: move.at, to: 0.5 });
    // Between 10 and 12 touching turns, as the owner's reference shows.
    expect(outcome.wrap.totalTurns).toBeGreaterThan(10);
    expect(outcome.wrap.totalTurns).toBeLessThan(12);
    expect(outcome.wrap.totalTurns).toBeCloseTo(10.13, 2);
    expect(outcome.wrap.totalTurns).toBe(((0.5 - move.at) * 11.5 - 0.38) / 0.38);
    const rearRim = builtBead(steps[0]).span.to;
    expect(((rearRim - move.at) * 11.5) / 0.38).toBeCloseTo(2.02, 2);
    expect([outcome.wrap.geometry.sectionCount, outcome.wrap.geometry.vertexCount, outcome.wrap.geometry.indices.length / 3]).toEqual([326, 3936, 7820]);
    // Wound where the pattern puts it, with no bead to go into, it would make 11.71 turns and end 0.60 mm further forward.
    expect(wireWrap(step.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials).totalTurns).toBeCloseTo(11.71, 2);
    // The pattern still says 0.08.
    expect(pattern.steps[1]).toBe(step);
    expect(step.params.to).toBe(0.08);
  });

  it("Pheasant Tail Nymph: the thread starts behind the lead, at station 0.51, is not moved, and rests on the bare shank from its first turn", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts } = stackSteps(pattern, geometry, materials);
    // The surface right after the thread, before the body is wrapped over it.
    const { surface: after } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 3) }, geometry, materials);
    const step = pattern.steps[2]!;
    if (step.op !== "thread_wrap") throw new Error("the nymph's third step is its thread base");
    const outcome = steps[2]!;
    if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error("the thread base is built");
    expect(step.params).toEqual({ material: NYMPH_THREAD, from: 0.51, to: 0.61, pitch_mm: 0.15, layers: 1 });
    // Its start is behind the bead's keep-out, so nothing is moved.
    expect(outcome).not.toHaveProperty("seated");
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 51 / 255 }]);
    // It is the generator's own thread on the surface the bead and the coil left.
    const before = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 2) }, geometry, materials).surface;
    const expected = threadWrap(step.params, geometry, before, pattern.seed, materials);
    expect(plain(outcome.wrap)).toEqual(plain(expected));
    expect(surface(after)).toEqual(surface(expected.over));
    expect(outcome.wrap.totalTurns).toBe(((0.61 - 0.51) * 11.5 - 0.12) / 0.15);
    expect(outcome.wrap.totalTurns).toBeCloseTo(6.8667, 4);
    // From its first turn it rests on the bare shank: it is bit for bit the thread on the bare armature over the same span,
    // and no part of it is further from the axis than the shank and one layer of thread. Only the surface after it differs.
    const onBare = threadWrap(step.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    expect({ ...plain(outcome.wrap), over: undefined }).toEqual({ ...plain(onBare), over: undefined });
    const { positions } = outcome.wrap.geometry;
    for (let i = 0; i < positions.length; i += 3) expect(Math.hypot(positions[i + 1]!, positions[i + 2]!)).toBeLessThan(0.24 + 0.03 + 1e-6);
    // The surface after it: the sphere at the bead's samples, the coil's crests behind it to the sample after the coil's
    // rear end, one bare sample, the thread from the sample at or before its start to the one at or after its end, and the bare shank behind it.
    const sphere = builtBead(steps[0]).over;
    expect([Math.ceil(0.5 * 255), Math.floor(0.51 * 255), Math.ceil(0.61 * 255)]).toEqual([128, 130, 156]);
    for (let i = 0; i < 256; i++) {
      const expectedRadius = i <= 50 ? sphere.radii_mm[i]! : i <= 128 ? 0.24 + 0.38 : i === 129 || i > 156 ? 0.24 : 0.24 + 0.03;
      expect(after.radii_mm[i]).toBeCloseTo(expectedRadius, 12);
    }
    expect(Math.max(...after.radii_mm)).toBeGreaterThan(1.39);
  });

  it("Pheasant Tail Nymph: the tail is the generator's own on the surface the thread left, bound with that thread from where it hangs back to the bend, and reaches 0.38 mm from the axis, under the abdomen", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[3]!;
    if (step.op !== "tail_tie_in") throw new Error("the nymph's fourth step is its tail");
    expect(step.params).toEqual({ material: LIBRARY_FIBERS, station: 1, count: 8, length: { ratio: 0.67 }, splay_deg: 8, tagTo: 0.51 });
    const before = built(steps[2]).over;
    const tail = builtTail(steps[3]);
    expect(plainTail(tail)).toEqual(plainTail(tailTieIn(step.params, geometry, before, stepSeed(pattern.seed, "tail"), materials, NYMPH_THREAD, hangsAfter(steps[2]!, undefined)!.along_mm)));
    // About two thirds as long as the shank, 0.67 of its 11.5 mm. From the bead's rear rim to the bend it is 9.21 mm.
    expect(tail.length_mm).toBeCloseTo(7.705, 9);
    expect((1 - builtBead(steps[0]).span.to) * 11.5).toBeCloseTo(9.21, 2);
    // It lies on the shank from right behind the lead to the bend. The thread hung at 6.95 mm, on the base's last turns, and goes back from there side by side.
    expect(tail.span).toEqual({ from: 0.51, to: 1 });
    expect(tail.wrap.totalTurns).toBeCloseTo((11.5 - 0.06 - hangsAfter(steps[2]!, undefined)!.along_mm) / 0.15, 5);
    expect(tail.wrap.totalTurns).toBeCloseTo(29.9, 2);
    expect(tail.wrap.material).toBe(NYMPH_THREAD);
    // The surface with the butts on it, and the turns where there are any, from sample 152 on. The base goes on to sample 156, and the thread comes down from it as gently as it lies.
    const [first, winds] = [Math.floor(0.51 * 255), 152];
    const onBase = [0.38, 0.3] as const;
    for (const [i, radius_mm] of tail.over.radii_mm.entries()) {
      const [over_mm, below_mm] = [radius_mm, tail.below.radii_mm[i]!];
      if (i < first) expect([over_mm, below_mm]).toEqual([before.radii_mm[i], before.radii_mm[i]]);
      else if (i < winds) expect([over_mm, below_mm], `sample ${i}`).toEqual([expect.closeTo(0.27 + 0.08, 9), expect.closeTo(0.27, 9)]);
      else if (i <= 160) expect([over_mm, below_mm], `sample ${i}`).toEqual(onBase.map((mm) => expect.closeTo(mm, 9)));
      else if (i < 165) expect(over_mm).toBeLessThan(tail.over.radii_mm[i - 1]!);
      // On the bare shank: the butts and one thread on top, and that thread alone under the hook.
      else expect([over_mm, below_mm], `sample ${i}`).toEqual([expect.closeTo(0.24 + 0.08 + 0.03, 9), expect.closeTo(0.24 + 0.03, 9)]);
    }
    // The abdomen covers all of it.
    expect(builtShell(steps[5]).geometry.rings.radii_mm[0]).toBeGreaterThan(0.45);
  });

  it("Pheasant Tail Nymph: the rib's wire is the generator's own on the surface the tail left and on what is really under the hook there, bound with the thread in hand, and raises the abdomen by next to nothing", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[4]!;
    if (step.op !== "tie_in") throw new Error("the nymph's fifth step ties its wire in");
    expect(step.params).toEqual({ material: LIBRARY_WIRE, station: 1, tagTo: 0.51, threadTo: 0.87 });
    const tail = builtTail(steps[3]);
    const tied = builtTied(steps[4]);
    expect(plainTied(tied)).toEqual(plainTied(wireTieIn(step.params, geometry, tail.over, tail.below, stepSeed(pattern.seed, "rib_tiein"), materials, NYMPH_THREAD)));
    expect(tied.span).toEqual({ from: 0.51, to: 1 });
    // Before it: the lead's crests to sample 128, thread from there to the tail, and the tail. Its wire is bound as far as the lead and no further.
    expect(tied.over.radii_mm[128]).toBeCloseTo(0.62, 12);
    // On the base and the tail's turns, which come to 0.3 mm under the hook, the wire beds one thread deep, and two threads go over it where they go out and home: 0.48 mm. On the tail's turns alone 0.45, and 0.42 behind sample 222, where the thread is left.
    expect(Math.max(...tied.over.radii_mm.slice(130))).toBeCloseTo(0.48, 9);
    expect([180, 222, 223, 245].map((i) => tied.over.radii_mm[i])).toEqual([0.45, 0.45, 0.42, 0.42].map((mm) => expect.closeTo(mm, 9)));
    // The abdomen lies over it as it did without the wire, but for two samples: there the thread, which turns back over the wire at 0.87, is a thousandth of a millimetre higher than the taper.
    const without = stackSteps({ seed: pattern.seed, steps: pattern.steps.filter((_, i) => i !== 4) }, geometry, materials);
    const [thick, thin] = [builtShell(steps[5]).over.radii_mm, builtShell(without.steps[4]).over.radii_mm];
    thick.forEach((r, i) => (i === 221 || i === 222 ? expect(r - thin[i]!).toBeLessThan(0.001) : expect(r, `sample ${i}`).toBe(thin[i])));
    // Its outline is a taper: it gets thinner toward the bend from every sample to the next, but for those, and no sample is a step.
    for (let i = 124; i < 256; i++) expect(thick[i - 1]! - thick[i]!, `sample ${i}`).toBeGreaterThan(i === 222 ? -1e-12 : 0);
    for (let i = 124; i < 256; i++) expect(thick[i - 1]! - thick[i]!).toBeLessThan(0.01);
  });

  it("Pheasant Tail Nymph: the rib is the generator's own on the abdomen, takes the end of the wire that was tied in, is tied off past the abdomen's own turns, and lays down the abdomen's fibers and no others", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts, kept } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[6]!;
    if (step.op !== "rib_helix") throw new Error("the nymph's seventh step is its rib");
    expect(step.params).toEqual({ material: LIBRARY_WIRE, from: 1, to: 0.4, turns: 6, direction: "standard", embed: 0.3 });
    const outcome = builtRib(steps[6]);
    const abdomen = builtShell(steps[5]);
    const body = steps[5]!;
    if (body.status !== "built" || body.kind !== "shell") throw new Error("the nymph's abdomen is built");
    const byHand = tiedRib(step.params, abdomen.over, stepSeed(pattern.seed, "rib"), builtTied(steps[4]), geometry, [body.ties!.off!.wrap.span], keepOuts, NYMPH_THREAD);
    expect(plainRib(outcome.rib)).toEqual(plainRib(byHand.rib));
    expect(plainWhip(outcome.off!.wrap)).toEqual(plainWhip(byHand.off.wrap));
    expect([surface(outcome.off!.over), surface(outcome.off!.top)]).toEqual([surface(byHand.off.over), surface(byHand.off.top)]);
    expect(outcome).not.toHaveProperty("seated");
    expect(outcome.takes).toBe(4);
    expect(outcome.presses.map((pressed) => pressed.step)).toEqual([5]);
    // The turns that tie it off are clear of the abdomen, and what is beside them went down under the abdomen's own.
    expect(plainFibers(outcome.presses[0]!.fibers)).toEqual(plainFibers(caughtUnder(outcome.rib, abdomen.fibers!, RIB_DONE)));
    // The thread under the thorax lies on what the rib left on top. The fibers of the wing case are tied in on that thread, and their own goes over the end of the rib's wire under the hook as well, with the two layers of thread that are on that by then.
    const [base, bunch] = [pattern.steps[7]!, pattern.steps[8]!];
    if (base.op !== "thread_wrap" || bunch.op !== "tie_in") throw new Error("the nymph's eighth step winds its thorax's base, and its ninth ties in its wing case's fibers");
    const wound = built(steps[7]);
    const before = kept.steps[7]!.left;
    expect(before.top.radii_mm[96]).toBeCloseTo(outcome.off!.top.radii_mm[96]! + 0.03, 9);
    expect(wound.material).toBe(NYMPH_THREAD);
    // A wire of 0.15 mm with two layers of thread round it, and half a piece of a turn of the second (ridge.ts, thickens). The thread hangs half a width in front of the end of that base.
    expect(before.ridge_mm).toBeCloseTo(0.075 + 2 * 0.03 + 0.0985, 4);
    const { along_mm } = hangsAfter(steps[7]!, undefined)!;
    expect(along_mm).toBeCloseTo(0.51 * 11.5 - 0.06, 6);
    expect(plainBunch(builtBunch(steps[8]))).toEqual(plainBunch(waistTieIn(bunch.params, geometry, before.top, stepSeed(pattern.seed, bunch.id), materials, NYMPH_THREAD, along_mm, { heights: whereOver(before.below, before.top), radius_mm: before.ridge_mm })));
  });

  it("Pheasant Tail Nymph: the abdomen is not moved, and is the generator's own on the surface the wire left, tied off, fibers and all: 134 rings from the bend to station 0.48", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps } = stackSteps(pattern, geometry, materials);
    const step = pattern.steps[5]!;
    if (step.op !== "fiber_wrap") throw new Error("the nymph's sixth step is its abdomen");
    expect(step.params).toEqual({ material: LIBRARY_FIBERS, from: 1, to: 0.48, turns: 9, profile: { type: "spline", points: [[0, 0.48], [0.92, 0.64], [1, 0.7]] }, twistFibers: false, count: 8, direction: "counter" });
    // Both its ends are behind the bead's keep-out, so nothing is moved.
    expect(steps[5]).not.toHaveProperty("seated");
    const { surface: before } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 5) }, geometry, materials);
    const abdomen = builtShell(steps[5]);
    expect(plainShell(abdomen)).toEqual(plainShell(tiedOff(fiberWrap(step.params, geometry, before, stepSeed(pattern.seed, step.id), materials, onItsHold(abdomen)), step.params, geometry, [{ by: "bead", front: null, rear: 51 / 255 }], NYMPH_THREAD)));
    // It is wound on the thread that ties it in and is led ahead of it, and nowhere else: from the bind, which the body hides 0.05 mm in from the bend, so behind sample 254, to the end of its span between samples 122 and 123.
    // Where the thread is led round 0.03 mm steps in what is there it lies a little lower than one thickness over them.
    for (let i = 0; i < 256; i++) expect(abdomen.under.radii_mm[i]! - before.radii_mm[i]! > 0.01, `sample ${i}`).toBe(i > 122 && i < 255);
    expect(abdomen.span).toEqual({ from: 0.48, to: 1 });
    expect(abdomen.totalTurns).toBe(9);
    const { rings, ringCount, vertexCount, indices } = abdomen.geometry;
    expect([ringCount, vertexCount, indices.length / 3]).toEqual([134, 6528, 12860]);
    // Its own taper ends at 0.48 mm, and nothing under it is higher there: the tail's turns at 0.27, the wire's 0.15, bedded a thread deep, and the thread that binds it come to 0.42, and 0.002 more at the very bend.
    expect(rings.radii_mm[0]).toBeCloseTo(0.48, 12);
    expect(abdomen.under.radii_mm[245]).toBeCloseTo(0.45, 12);
    expect(abdomen.under.radii_mm[255]).toBeCloseTo(0.4217, 4);
    expect(rings.radii_mm[ringCount - 1]).toBe(0.7);
    // On the way it goes through the profile's middle point, 0.64 mm at 0.92 of the way from the bend, right behind the lead, and up over the lead's end from there.
    expect(profileRadiusAt(abdomen.over, 1 - 0.92 * 0.52)).toBeCloseTo(0.64, 3);
    // The surface after it: the taper from station 0.48, between samples 122 and 123, to the bend, or what it is wound on; the turns that tie it off, from the next
    // sample to the front on, half the band's thickness, flat fibers of 0.087 mm, and a thread out from the lead at 0.62; and what was there in front of those.
    const outline = (station: number): number => {
      const k = Math.max(1, rings.stations.findIndex((at) => at <= station));
      const share = (rings.stations[k - 1]! - station) / (rings.stations[k - 1]! - rings.stations[k]!);
      return rings.radii_mm[k - 1]! + share * (rings.radii_mm[k]! - rings.radii_mm[k - 1]!);
    };
    const { surface: after } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 6) }, geometry, materials);
    for (let i = 0; i < 256; i++) {
      if (i < 113) expect(after.radii_mm[i]).toBe(before.radii_mm[i]);
      else if (i < 122) expect(after.radii_mm[i]).toBeCloseTo(0.62 + 0.04369 + 0.03, 5);
      else if (i < 124) expect(after.radii_mm[i]).toBeCloseTo(0.7, 12);
      else expect(after.radii_mm[i]).toBeCloseTo(Math.max(abdomen.under.radii_mm[i]!, outline(i / 255)), 9);
      expect(after.cornerRadii_mm[i]).toBe(after.radii_mm[i]);
    }
  });

  it("Pheasant Tail Nymph with a thorax up to the bead (fromTips.ts): the abdomen ends over the rear end of the lead wire, and the thorax covers the lead everywhere it lies on it, by 0.12 mm and more behind the turns that tie the thorax off, and lies on it at the bead's back, under those", () => {
    const { pattern, geometry } = { ...byId("pheasant-tail-nymph-bh"), pattern: NYMPH_FROM_TIPS };
    const { surface: before } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 3) }, geometry, materials);
    const { steps } = stackSteps(pattern, geometry, materials);
    const [abdomen, thorax] = [builtShell(steps[nth(pattern, "abdomen")]), builtShell(steps[nth(pattern, "thorax")])];
    // The lead's crests go as far as sample 128.
    expect(abdomen.span.from).toBeLessThan(123 / 255);
    expect(thorax.span.to).toBeGreaterThan(128 / 255);
    const { rings } = thorax.geometry;
    const cover = Array.from(rings.stations, (station, k) => ({ station, over_mm: rings.radii_mm[k]! - profileRadiusAt(before, station) }));
    const least = cover.reduce((a, b) => (b.over_mm < a.over_mm ? b : a));
    // The least is at the bead's back, where it ends on the base of thread, 0.03 mm over the lead, under the turns that tie it off.
    expect(least.over_mm).toBeCloseTo(0.03, 6);
    expect(least.station).toBe(51 / 255);
    // At every other ring, so between two of them as well: the shell and the surface under it are both straight from ring to ring.
    for (const { station, over_mm } of cover) if (station !== least.station) expect(over_mm).toBeGreaterThan(0.12);
    // The coil itself, not only the surface it left: no vertex of it reaches through the thorax, nor nearer to its shell than that but in the one sample at the bead's back.
    const coil = builtWire(steps[1]).geometry;
    for (let v = 0; v < coil.vertexCount; v++) {
      const station = coil.positions[3 * v]! / 11.5;
      const covered_mm = station > 52 / 255 ? 0.12 : -1e-6;
      if (station >= thorax.span.from) expect(Math.hypot(coil.positions[3 * v + 1]!, coil.positions[3 * v + 2]!) + covered_mm).toBeLessThan(profileRadiusAt(thorax.over, station));
    }
  });

  it("Pheasant Tail Nymph: its own thorax is not moved, and ends behind the tips of the bunch that is bound under it, tied off there; between it and the bead the thread that binds the bunch covers the lead", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    const { steps, keepOuts } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 10) }, geometry, materials);
    const step = pattern.steps[9]!;
    if (step.op !== "herl_wrap") throw new Error("the nymph's tenth step is its thorax");
    expect(step.params).toEqual({ material: LIBRARY_HERL, strands: 3, from: 0.52, to: 0.226, turns: 4, profile: { type: "bulb", rMax_mm: 1.17 }, direction: "counter", twistWithThread: true });
    expect(steps[9]).not.toHaveProperty("seated");
    const [bunch, thorax] = [builtBunch(steps[8]), builtShell(steps[9])];
    const before = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 9) }, geometry, materials).surface;
    // Its tie-off keeps behind the tips as behind a bead: the bead alone would let it go 0.3 mm further forward, over them.
    const tips: KeepOut = { by: "wingcase_tiein", front: null, rear: bunch.span.from, tips: true };
    expect(plainShell(thorax)).toEqual(plainShell(tiedOff(herlWrap(step.params, geometry, before, stepSeed(pattern.seed, step.id), materials, onItsHold(thorax)), step.params, geometry, [...keepOuts, tips], NYMPH_THREAD)));
    const off = steps[9]!;
    if (off.status !== "built" || off.kind !== "shell") throw new Error("the nymph's thorax is built");
    expect(off.ties!.off!.wrap.band_mm[0]).toBeGreaterThan(bunch.station * 11.5);
    expect(thorax.span).toEqual({ from: 0.226, to: 0.52 });
    expect(thorax.totalTurns).toBe(4);
    // The lead's crest is at 0.62 mm all the way to the bead's back at sample 51, and what lies on it is the base of thread, the 12 fibers and their thread.
    for (let i = 52; i < 0.226 * 255; i++) expect(before.radii_mm[i]! - 0.62, `sample ${i}`).toBeGreaterThan(i > 0.221 * 255 ? 0.13 : 0.029);
  });

  it("Pheasant Tail Nymph with a thorax up to the bead (fromTips.ts): the thorax, which the pattern ends under the bead, is seated to end at the bead's back, and keeps its whole shape between there and the abdomen", () => {
    const { pattern, geometry } = { ...byId("pheasant-tail-nymph-bh"), pattern: NYMPH_FROM_TIPS };
    // As far as the thorax: the wing case after it is folded over it.
    const { steps, surface: after, keepOuts } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 10) }, geometry, materials);
    const step = pattern.steps[9]!;
    if (step.op !== "herl_wrap") throw new Error("the nymph's tenth step is its thorax");
    expect(step.params).toEqual({ material: LIBRARY_HERL, strands: 3, from: 0.52, to: 0.1, turns: 4, profile: { type: "bulb", rMax_mm: 1.17 }, direction: "counter" });
    expect(steps[9]).toHaveProperty("seated", [{ field: "to", asked: 0.1, at: 51 / 255, against: "bead", by: "bead" }]);
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 51 / 255 }]);
    const { surface: before } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 9) }, geometry, materials);
    const thorax = builtShell(steps[9]);
    const params = { ...step.params, to: 51 / 255 };
    expect(plainShell(thorax)).toEqual(plainShell(tiedOff(herlWrap(params, geometry, before, stepSeed(pattern.seed, step.id), materials, onItsHold(thorax)), params, geometry, keepOuts, NYMPH_THREAD)));
    // The pattern still says 0.1.
    expect(step.params.to).toBe(0.1);
    expect(thorax.span).toEqual({ from: 51 / 255, to: 0.52 });
    expect((thorax.span.to - thorax.span.from) * 11.5).toBeCloseTo(3.68, 3);
    expect(thorax.totalTurns).toBe(4);
    const { rings, ringCount, vertexCount, indices } = thorax.geometry;
    expect([ringCount, vertexCount, indices.length / 3]).toEqual([83, 4080, 7964]);
    // It starts on the thread that ties its herl in, over the abdomen's front end, stands 1.17 mm from the axis in the middle, and ends at the bead on the thread over the lead.
    expect(rings.radii_mm[0]).toBeCloseTo(0.945, 12);
    expect(Math.max(...rings.radii_mm)).toBeCloseTo(1.17, 3);
    expect(rings.stations[rings.radii_mm.indexOf(Math.max(...rings.radii_mm))]).toBeCloseTo((0.52 + 51 / 255) / 2, 2);
    expect(profileRadiusAt(after, (0.52 + 51 / 255) / 2)).toBeCloseTo(1.17, 3);
    expect(rings.radii_mm[ringCount - 1]).toBeCloseTo(0.65, 7);
    // The thorax has some thickness everywhere, on the fibers of the wing case where it starts too. The abdomen has, but for the two samples where the thread turned back over the rib's wire, at 0.87: there it is level with that.
    expect([builtShell(steps[5]).level, thorax.level]).toEqual([true, false]);
    // From the abdomen's edge it rises at once, by more than 0.05 mm in the first sample and a half: no groove runs round the fly between the two.
    expect(rings.stations[2]! * 255).toBeCloseTo(131, 9);
    expect(rings.radii_mm[2]).toBeGreaterThan(0.995);
    // It is taller than all it lies on, and lower than the bead.
    expect(Math.max(...rings.radii_mm)).toBeLessThan(1.4);
    // The surface after it: the bead's sphere, the thorax, and the abdomen behind it.
    const sphere = builtBead(steps[0]).over;
    for (let i = 0; i < 256; i++) {
      expect(after.radii_mm[i]).toBe(i <= 50 ? sphere.radii_mm[i] : i > 133 ? before.radii_mm[i] : thorax.over.radii_mm[i]);
      expect(after.cornerRadii_mm[i]).toBe(after.radii_mm[i]);
    }
    // Samples 51 to 132 are its own rings, from the bead to station 0.52, which is a little over half a sample behind the last of them. At the first two behind the bead, where it is lowest,
    // the turns that tie it off stand a hair over it: a herl's radius and a thread out from the second layer of thread on the lead, at 0.68.
    for (let k = 1; k < ringCount; k++) if (133 - k !== 52 && 133 - k !== 53) expect(after.radii_mm[133 - k]).toBe(rings.radii_mm[k]);
    expect(rings.radii_mm[133 - 52]).toBeCloseTo(0.7672, 4);
    expect(after.radii_mm[52]).toBeCloseTo(0.68 + 0.12 + 0.03, 6);
    expect(after.radii_mm[53]).toBeCloseTo(0.68 + 0.12 + 0.03, 6);
    expect(rings.radii_mm[133 - 53]).toBeCloseTo(0.8158, 4);
  });

  it("Pheasant Tail Nymph: 0.51 is the first two-decimal station whose thread rests on the bare shank from its first turn; from 0.5 it would start on the ledge the coil leaves", () => {
    const { pattern, geometry } = byId("pheasant-tail-nymph-bh");
    /** How far from the axis the thread's first turn reaches, with the thread started at another station. */
    const firstTurnFrom = (from: number): number => {
      const steps = pattern.steps.slice(0, 3).map((step) => (step.op === "thread_wrap" ? { ...step, params: { ...step.params, from } } : step));
      const outcome = stackSteps({ seed: pattern.seed, steps }, geometry, materials).steps[2];
      const { positions, u, sectionCount } = built(outcome).geometry;
      const turns = built(outcome).totalTurns;
      let highest = 0;
      for (let k = 0; k < sectionCount && u[2 * k]! * turns <= 1; k++) {
        for (const v of [2 * k, 2 * k + 1]) highest = Math.max(highest, Math.hypot(positions[3 * v + 1]!, positions[3 * v + 2]!));
      }
      return highest;
    };
    // The coil's surface reaches the first sample behind its rear end: sample 128, station 0.5020. A thread that starts
    // on it, or on the slope down from it, starts on the coil's crests: 0.24 + 0.38 + 0.03 from the axis.
    expect(firstTurnFrom(0.49)).toBeCloseTo(0.65, 5);
    expect(firstTurnFrom(0.5)).toBeCloseTo(0.65, 5);
    expect(firstTurnFrom(0.51)).toBeCloseTo(0.27, 5);
    expect(firstTurnFrom(0.52)).toBeCloseTo(0.27, 5);
  });

  it("A bead, then a thread from under it, as the nymph's first two steps were before its lead wire: the thread is seated behind the bead at sample 55 and makes 59.33 turns", () => {
    const pattern = beadThenThread;
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps, surface: after } = stackSteps(pattern, geometry, materials);
    expect(steps.map((candidate) => (candidate.status === "built" ? candidate.kind : candidate.status))).toEqual(["bead", "thread"]);
    const step = pattern.steps[1]!;
    if (step.op !== "thread_wrap") throw new Error("the made-up pattern's second step is its thread base");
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

  it("Red Frances: no bead and no keep-out, so its thread and its whip finish are built on the bare armature at the stations the pattern gives, as they would be if there were no beads", () => {
    const { pattern, geometry } = byId("red-frances-tube");
    const { steps, surface: after, keepOuts } = stackSteps(pattern, geometry, materials);
    expect(steps).toHaveLength(pattern.steps.length);
    steps.forEach((outcome, i) => expect(outcome.step).toBe(pattern.steps[i]));
    expect(pattern.steps.some((step) => step.op === "bead")).toBe(false);
    expect(steps.map((outcome) => outcome.status)).toEqual(pattern.steps.map((step) => (step.op === "thread_wrap" || step.op === "whip_finish" ? "built" : "not_built")));
    expect(keepOuts).toEqual([]);
    // It has one thread step, and nothing before it is built, so it lies on the bare armature.
    const threadSteps = pattern.steps.filter((step): step is ThreadWrapStep => step.op === "thread_wrap");
    expect(threadSteps).toHaveLength(1);
    const outcome = steps.find((o) => o.step.op === "thread_wrap");
    const expected = threadWrap(threadSteps[0]!.params, geometry, bareRadiusProfile(geometry), pattern.seed, materials);
    expect(plain(built(outcome))).toEqual(plain(expected));
    // The head is clear of that thread, on the bare armature in front of it, and is wound with the thread the pattern names there.
    const head = pattern.steps.at(-1)!;
    if (head.op !== "whip_finish") throw new Error("the Red Frances ends with its head");
    const wound = whipFinish(head.params, geometry, expected.over, stepSeed(pattern.seed, head.id), materials, "thread_8_0_red");
    expect(plainWhip(builtWhip(steps.at(-1)).whip)).toEqual(plainWhip(wound));
    expect(surface(after)).toEqual(surface(wound.over));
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

  it("builds a coil on the surface a thread left, and a thread on the surface that coil left: with no bead built, each is given the very surface the step before returned", () => {
    const first = thread("first", { from: 0.3, to: 0.9, layers: 2 });
    const weight = lead("weight", 0.2, 0.6);
    const second = thread("second", { from: 0.1, to: 0.8 });
    const { steps, surface: after, keepOuts } = run([first, weight, second]);
    const a = threadWrap(first.params, g, bareRadiusProfile(g), 0, materials);
    const b = wireWrap(weight.params, g, a.over, 0, materials);
    const c = threadWrap(second.params, g, b.over, 0, materials);
    expect(plain(built(steps[0]))).toEqual(plain(a));
    expect(plainWire(builtWire(steps[1]))).toEqual(plainWire(b));
    expect(plain(built(steps[2]))).toEqual(plain(c));
    expect(surface(after)).toEqual(surface(c.over));
    expect(keepOuts).toEqual([]);
    for (const outcome of steps) expect(outcome).not.toHaveProperty("seated");
    // The coil lies on the two layers of thread where they are, and on the bare shank in front of them.
    expect(b.over.radii_mm[Math.round(0.5 * 255)]).toBeCloseTo(0.24 + 0.06 + 0.38, 12);
    expect(b.over.radii_mm[Math.round(0.25 * 255)]).toBeCloseTo(0.24 + 0.38, 12);
    // And the last thread lies on the coil where the coil is: stacking makes a difference.
    expect(c.over.radii_mm[Math.round(0.5 * 255)]).toBeCloseTo(0.24 + 0.06 + 0.38 + 0.03, 12);
    // With no bead, the surface after a coil that is the last step is the very one its generator returned.
    const alone = run([weight]);
    expect(alone.surface).toBe(builtWire(alone.steps[0]).over);
  });

  it("inside a bead that was put on thread, a coil lies on that thread: what the bead was put on, not the bare armature", () => {
    const base = thread("base", { from: 0, to: 1, pitch_mm: undefined, layers: 2 });
    const { steps } = run([base, beadAt(0), lead("weight", 0.08, 0.54)]);
    const a = threadWrap(base.params, g, bareRadiusProfile(g), 0, materials);
    const coil = builtWire(steps[2]);
    expect(steps[2]).toHaveProperty("seated.0.against", "bore");
    // The first section is well inside the bead: its lowest vertex, the seventh of twelve, lies on two layers of thread.
    expect(coil.span.from * 11.5).toBeLessThan(builtBead(steps[1]).span.to * 11.5 - 0.5);
    expect(a.over.radii_mm[Math.round(coil.span.from * 255)]).toBeCloseTo(0.24 + 0.06, 12);
    const { positions } = coil.geometry;
    expect(Math.hypot(positions[3 * 6 + 1]!, positions[3 * 6 + 2]!)).toBeCloseTo(0.24 + 0.06, 6);
    expect(plainWire(coil)).toEqual(plainWire(wireWrap({ ...lead("weight", 0.08, 0.54).params, from: coil.span.from }, g, a.over, 0, materials)));
  });

  it.each([
    { name: "from behind", copper: { from: 0.5, to: 0.95 }, base: { from: 0.05, to: 0.45 } },
    // Here the pattern's `to` lies past the rear rim, at 0.6155, and still under the bead, whose keep-out ends at 0.6157.
    { name: "from in front", copper: { from: 0.05, to: 0.6156 }, base: { from: 0.5, to: 1 } },
  ])("a coil that goes right through a bead $name leaves the surface past the bead's far rim as it was, so a thread seated on that side does not climb a wire that is not there", ({ copper, base }) => {
    // The library's bead from station 0.401, so that neither rim falls on a sample, and wire thin enough for its small hole.
    const beadOn = beadAt(0.401);
    const wire = lead("copper", copper.from, copper.to, { material: "copper_wire_small" });
    const later = thread("later", { ...base, pitch_mm: 0.15 });
    const { steps, surface: after, keepOuts } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadOn, wire]), g, materials);
    const placed = builtBead(steps[0]);
    const coil = builtWire(steps[1]);
    const behind = copper.to > 0.9;
    // The coil stops at the far rim, and its own surface reaches the sample past it: the keep-out's edge on that side.
    expect(coil.span).toEqual(behind ? { from: 0.401, to: 0.95 } : { from: 0.05, to: placed.span.to });
    const edge = behind ? keepOuts[0]!.front! : keepOuts[0]!.rear!;
    const sample = Math.round(edge * 255);
    expect(sample).toBe(behind ? 102 : 157);
    expect(coil.over.radii_mm[sample]).toBeCloseTo(0.24 + 0.15, 12);
    // The runner's surface keeps what the bead left there and everywhere further on, and the coil's crests on the coil's own side.
    for (let i = 0; i < 256; i++) {
      const far = behind ? i <= sample : i >= sample;
      const under = i / 255 >= placed.span.from && i / 255 <= placed.span.to;
      if (far || under) {
        expect(after.radii_mm[i], `sample ${i}`).toBe(placed.over.radii_mm[i]);
        expect(after.cornerRadii_mm[i], `sample ${i}`).toBe(placed.over.cornerRadii_mm[i]);
      }
    }
    expect(after.radii_mm[sample]).toBe(0.24);
    expect(after.radii_mm[behind ? 200 : 50]).toBeCloseTo(0.24 + 0.15, 12);
    // No part of the coil outside the bead lies above the surface the runner keeps.
    const { positions, vertexCount } = coil.geometry;
    for (let v = 0; v < vertexCount; v++) {
      const station = positions[3 * v]! / 11.5;
      if (station >= placed.span.from && station <= placed.span.to) continue;
      expect(Math.hypot(positions[3 * v + 1]!, positions[3 * v + 2]!)).toBeLessThan(profileRadiusAt(after, station) + 1e-6);
    }
    // So the thread seated against the bead on that side is the one it would be without the coil, on the bare shank.
    const laid = run([beadOn, wire, later]).steps[2];
    expect(laid).toHaveProperty("seated.0.at", edge);
    expect(plain({ ...built(laid), over: bareRadiusProfile(g) })).toEqual(plain({ ...built(run([beadOn, later]).steps[1]), over: bareRadiusProfile(g) }));
    const ribbon = built(laid).geometry.positions;
    for (let i = 0; i < ribbon.length; i += 3) expect(Math.hypot(ribbon[i + 1]!, ribbon[i + 2]!)).toBeCloseTo(0.24 + 0.03, 6);
  });

  it("a thread wound up to a bead that holds a coil: it goes on into the bead's hole over the wire, sinks into nothing, and leaves the coil by a clean step", () => {
    // A made-up pattern. The nymph's first thread starts behind its lead and never lies on it. Here it starts under the bead.
    // Until a thread went on into the hole of such a bead (hole.test.ts) this one rested at the keep-out's edge, station 55 / 255.
    const weight = lead("weight", 0.08, 0.54);
    const base = thread("base", { from: 0.08, to: 1, pitch_mm: 0.15 });
    const pattern = accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadAt(0), weight, base]);
    const { steps, surface: after } = stackSteps(pattern, g, materials);
    expect(steps.map((outcome) => (outcome.status === "built" ? outcome.kind : outcome.status))).toEqual(["bead", "wire", "thread"]);
    const outcome = steps[2]!;
    if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error("the thread is built");
    const from = outcome.seated![0]!.at;
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.08, at: from, against: "hole", by: "bead" }]);
    // The bead's rear rim is 2.467 mm along the zone, and 1.05 mm in radius.
    expect(from * 11.5).toBeCloseTo(2.467 - Math.sqrt(1.05 ** 2 - 0.65 ** 2) / 2, 3);
    // It is the generator's own thread from there, on the surface inside the bead with the coil on it.
    const before = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 2) }, g, materials);
    const under = builtWire(before.steps[1]).over;
    const expected = threadWrap({ ...base.params, from }, g, under, pattern.seed, materials);
    expect(plain(outcome.wrap)).toEqual(plain(expected));
    // Outside the bead it leaves what that leaves, and the bead is as it was.
    for (const of of ["radii_mm", "cornerRadii_mm"] as const) expect(Array.from(after[of])).toEqual(Array.from(expected.over[of], (value, i) => (i < 55 ? before.surface[of][i]! : value)));
    expect(outcome.wrap.totalTurns).toBeCloseTo(((1 - from) * 11.5 - 0.12) / 0.15, 9);
    // It sinks into nothing: every vertex is one thickness or more above the surface under it at its own station, and so is
    // the middle of every edge between two sections, less the quarter of a thickness a straight edge may dip.
    const { positions, vertexCount, segmentCount } = outcome.wrap.geometry;
    const above = (x: number, y: number, z: number): number => Math.hypot(y, z) - profileRadiusAt(under, Math.min(1, Math.max(0, x / 11.5)));
    let lowest = Infinity;
    for (let v = 0; v < vertexCount; v++) lowest = Math.min(lowest, above(positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!));
    expect(lowest).toBeGreaterThan(0.03 - 3e-6);
    for (let k = 0; k < segmentCount; k++) {
      for (const edge of [0, 1]) {
        const a = 2 * k + edge;
        const b = a + 2;
        const middle = [0, 1, 2].map((i) => (positions[3 * a + i]! + positions[3 * b + i]!) / 2);
        expect(above(middle[0]!, middle[1]!, middle[2]!)).toBeGreaterThan(0.75 * 0.03 - 3e-6);
      }
    }
    // On the coil it lies one thickness above the crests, and behind the coil one thickness above the shank. The step
    // between the two is clean: it takes the thread no more room than the coil's own last sample and a turn of thread.
    const radiusAtStation = (lo: number, hi: number): number[] => {
      const radii: number[] = [];
      for (let v = 0; v < vertexCount; v++) {
        const station = positions[3 * v]! / 11.5;
        if (station >= lo && station <= hi) radii.push(Math.hypot(positions[3 * v + 1]!, positions[3 * v + 2]!));
      }
      return radii;
    };
    const onCoil = radiusAtStation(55 / 255, 0.53);
    const behind = radiusAtStation(0.56, 1);
    expect(Math.min(...onCoil)).toBeCloseTo(0.24 + 0.38 + 0.03, 5);
    expect(Math.max(...onCoil)).toBeCloseTo(0.24 + 0.38 + 0.03, 5);
    expect(Math.min(...behind)).toBeCloseTo(0.24 + 0.03, 5);
    expect(Math.max(...behind)).toBeCloseTo(0.24 + 0.03, 5);
    for (const radius of radiusAtStation(0.53, 0.56)) {
      expect(radius).toBeGreaterThan(0.24 + 0.03 - 3e-6);
      expect(radius).toBeLessThan(0.24 + 0.38 + 0.03 + 3e-6);
    }
    // The surface after it: the sphere, then the thread on the coil, then the thread on the shank.
    expect(after.radii_mm[54]).toBe(builtBead(steps[0]).over.radii_mm[54]);
    expect(after.radii_mm[100]).toBeCloseTo(0.24 + 0.38 + 0.03, 12);
    expect(after.radii_mm[200]).toBeCloseTo(0.24 + 0.03, 12);
    // And it is quick enough to play: the median of 9 builds is under 50 ms.
    const times: number[] = [];
    for (let k = 0; k < 9; k++) {
      const started = performance.now();
      threadWrap({ ...base.params, from }, g, under, pattern.seed, materials);
      times.push(performance.now() - started);
    }
    times.sort((x, y) => x - y);
    expect(times[4]!).toBeLessThan(50);
  });

  it("builds a body shell on the surface the thread before it left, and a thread on the surface that shell left: the thread climbs the taper and lies one thickness above it", () => {
    // A made-up pattern: the nymph's abdomen without its lead, with a thread wound back over its rear half.
    const base = thread("base", { from: 0.2, to: 1 });
    const body = fibers("body", 1, 0.4);
    const tie = thread("tie", { from: 0.6, to: 0.95, pitch_mm: 0.15 });
    const pattern = accepted({ model: "nymph_2xl_2xh", size: "14" }, [base, body, tie]);
    const { steps, surface: after, keepOuts } = stackSteps(pattern, g, materials);
    expect(kindsOf(steps)).toEqual(["thread", "shell", "thread"]);
    const seedOf = (step: Step): number => stepSeed(pattern.seed, step.id);
    const a = threadWrap(base.params, g, bareRadiusProfile(g), seedOf(base), materials);
    const b = tiedOff(fiberWrap(body.params, g, a.over, seedOf(body), materials, onItsHold(builtShell(steps[1]))), body.params);
    const c = threadWrap(tie.params, g, b.over, seedOf(tie), materials);
    expect(plain(built(steps[0]))).toEqual(plain(a));
    expect(plainShell(builtShell(steps[1]))).toEqual(plainShell(b));
    expect(plain(built(steps[2]))).toEqual(plain(c));
    expect(surface(after)).toEqual(surface(c.over));
    expect(keepOuts).toEqual([]);
    for (const outcome of steps) expect(outcome).not.toHaveProperty("seated");
    // With no bead, the surface after a shell that is the last step is the very one its generator returned.
    const alone = run([body]);
    expect(alone.surface).toBe(builtShell(alone.steps[0]).over);
    // The thread sinks into no part of the shell: each vertex is a thickness or more above the taper at its own station,
    // and no more than the taper's rise over the ribbon's width above that.
    const { positions, vertexCount } = built(steps[2]).geometry;
    const taperAt = (x: number): number => 0.8 + ((0.45 - 0.8) * (x / 11.5 - 0.4)) / 0.6;
    for (let v = 0; v < vertexCount; v++) {
      const above = Math.hypot(positions[3 * v + 1]!, positions[3 * v + 2]!) - taperAt(positions[3 * v]!);
      expect(above).toBeGreaterThan(0.03 - 3e-6);
      expect(above).toBeLessThan(0.03 + 0.02);
    }
    expect(profileRadiusAt(after, 0.8)).toBeGreaterThan(taperAt(0.8 * 11.5) + 0.03 - 1e-9);
  });

  it("a shell on a coil and one on another shell: each lies on what is there, and the second keeps what it does not reach", () => {
    const weight = lead("weight", 0.2, 0.6);
    const body = fibers("body", 1, 0.4);
    const collar = herl("collar", 0.5, 0.2);
    const { steps, surface: after } = run([weight, body, collar]);
    const a = wireWrap(weight.params, g, bareRadiusProfile(g), 0, materials);
    const b = fiberWrap(body.params, g, a.over, stepSeed(0, body.id), materials);
    const c = herlWrap(collar.params, g, b.over, stepSeed(0, collar.id), materials);
    expect(plainShell(builtShell(steps[1]))).toEqual(plainShell(b));
    expect(plainShell(builtShell(steps[2]))).toEqual(plainShell(c));
    expect(surface(after)).toEqual(surface(c.over));
    // A bulb starts on the surface under it, so its first ring tells what that was: the taper at 0.5, and the lead at 0.2.
    const { radii_mm } = c.geometry.rings;
    expect(radii_mm[0]).toBeCloseTo(0.8 - (0.35 * 0.1) / 0.6, 3);
    expect(radii_mm[radii_mm.length - 1]).toBeCloseTo(0.62, 12);
    expect(after.radii_mm[200]).toBe(b.over.radii_mm[200]);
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
    expect(run([tieIn, hackle]).keepOuts).toEqual([]);
  });

  it("leaves the bare armature when no step is built", () => {
    const { steps, surface: after } = run([tieIn, hackle]);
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
    const between = run([first, tieIn, hackle, second]);
    const without = run([first, second]);
    expect(between.steps.map((outcome) => outcome.status)).toEqual(["built", "not_built", "not_built", "built"]);
    expect(between.steps[1]!.step).toBe(tieIn);
    expect(between.steps[2]!.step).toBe(hackle);
    expect(plain(built(between.steps[3]))).toEqual(plain(built(without.steps[1])));
    expect(surface(between.surface)).toEqual(surface(without.surface));
  });

  it("include every operation but bead, thread_wrap, wire_wrap, tail_tie_in, tie_in, fiber_wrap, herl_wrap, rib_helix, wing_case, whip_finish and head_cement, and a tie_in, a rib and a wing case where what they are made of has none", () => {
    const others: Step[] = [
      tieIn,
      { id: "body", op: "dubbing_body", params: { material: "dubbing_wool_red", from: 1, to: 0.2, profile: { type: "constant", r_mm: 0.6 } } },
      { id: "rib", op: "rib_helix", params: { material: "tinsel_oval_gold_small", from: 1, to: 0.4, turns: 5 } },
      { id: "hackle", op: "hackle_palmer", params: { material: "hackle_cock_ginger", from: 1, to: 0.2, turns: 5 } },
      { id: "collar", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.1, turns: 3 } },
      { id: "wingcase", op: "wing_case", params: { tieIn: "rib_tiein", from: 0.4, to: 0.1 } },
    ];
    // Each is a step the schema accepts, and together they are every operation it has but the eight that are always built,
    // so a new operation makes this list, and the runner, need a look. The tie_in and the rib are of tinsel, and the wing case waits for the one.
    for (const step of others) expect(Step.parse(step)).toEqual(step);
    const schemaOps = Step.options.map((option) => option.shape.op.value);
    expect(others.map((step) => step.op).sort()).toEqual(schemaOps.filter((op) => !["bead", "thread_wrap", "wire_wrap", "tail_tie_in", "fiber_wrap", "herl_wrap", "whip_finish", "head_cement"].includes(op)).sort());
    expect(others).toHaveLength(6);
    expect(schemaOps).toHaveLength(14);
    const { steps, surface: after, keepOuts } = run(others);
    expect(steps.map((outcome) => outcome.status)).toEqual(others.map(() => "not_built"));
    expect(surface(after)).toEqual(surface(bareRadiusProfile(g)));
    expect(keepOuts).toEqual([]);
    // The eleven that have one are built: the two bodies as shells, and each of the others as its own kind.
    const withGenerator: Step[] = [beadAt(0), lead("weight", 0.3, 0.6), thread("base", { from: 0.3 }), tailAt("tail", 1), fibers("abdomen", 1, 0.4), herl("thorax", 0.4, 0.1), whipAt("whip", 0.08), cementOn("cement", "whip")];
    for (const step of withGenerator) expect(Step.parse(step)).toEqual(step);
    expect([...withGenerator, ...others].map((step) => step.op).sort()).toEqual([...schemaOps].sort());
    expect(kindsOf(run(withGenerator).steps)).toEqual(["bead", "wire", "thread", "tail", "shell", "shell", "whip", "cement"]);
    const folds = run([...withGenerator.slice(0, 5), ribOf("rib", 1, 0.4), bunchAt("bunch", 0.4), withGenerator[5]!, caseOf("case", "bunch", 0.4, 0.1), ...withGenerator.slice(6)]);
    expect(kindsOf(folds.steps)).toEqual(["bead", "wire", "thread", "tail", "shell", "rib", "tie_in", "shell", "wing_case", "whip", "cement"]);
  });

  it("include a tail of hair, and a tail on a surface that is not round: by the kind of the material and the surface, and by nothing else", () => {
    const base = thread("base", { to: 1 });
    const hair = tailAt("hair", 1, { material: "calf_tail_brown" });
    const round = run([base, tailAt("tail", 1), hair]);
    expect(kindsOf(round.steps)).toEqual(["thread", "tail", "not_built"]);
    expect(round.steps[2]).toEqual({ status: "not_built", step: hair });
    // It leaves the surface as it was.
    expect(surface(round.surface)).toEqual(surface(builtTail(round.steps[1]).over));
    // A hex tube is not round, and neither is thread wound on one. Bound on a round body on the same tube, the same tail is built.
    const tube = buildArmature(hexTube, "10mm");
    expect(kindsOf(run([base, tailAt("tail", 1)], tube).steps)).toEqual(["thread", "not_built"]);
    expect(kindsOf(run([tailAt("tail", 1)], tube).steps)).toEqual(["not_built"]);
    expect(kindsOf(run([tailAt("tail", 1)]).steps)).toEqual(["refused"]);
    // Hair waits whether or not the step would be refused for something else, and so does a tail on a flat. Fibers on a round hook do not.
    expect(kindsOf(run([{ ...hair, params: { ...hair.params, station: 0.01 } }, tailAt("tail", 0.01)]).steps)).toEqual(["not_built", "refused"]);
    // A material that is in no library, or that no tail is made of, is refused and not left waiting.
    expect(kindsOf(run([base, tailAt("tail", 1, { material: "no_such_fibers" }), tailAt("wire", 1, { material: LIBRARY_LEAD })]).steps)).toEqual(["thread", "refused", "refused"]);
  });
});

describe("a tail", () => {
  const base = thread("base", { to: 1 });

  it("is the generator's own, on the surface before it and with its own step's seed, and what comes after lies on the turns that pin it", () => {
    const tail = tailAt("tail", 0.8);
    const after = thread("after", { from: 0.5, to: 1 });
    const { steps } = run([base, tail, after], g, 4127);
    const under = built(steps[0]).over;
    const expected = tailTieIn(tail.params, g, under, stepSeed(4127, "tail"), materials, "thread_8_0_black");
    expect(plainTail(builtTail(steps[1]))).toEqual(plainTail(expected));
    expect(steps[1]).not.toHaveProperty("seated");
    expect(plain(built(steps[2]))).toEqual(plain(threadWrap(after.params, g, expected.over, 0, materials)));
    // Under the pinning turns' surface the thread after it is a fiber and two threads higher than it would be.
    const without = built(run([base, after], g, 4127).steps[1]).over;
    expect(built(steps[2]).over.radii_mm[Math.round(0.77 * 255)]! - without.radii_mm[Math.round(0.77 * 255)]!).toBeCloseTo(0.08 + 0.03, 9);
  });

  it("changes when its own id does, and not when another step is added, changed or moved in front of the thread", () => {
    const [tail, renamed] = [tailAt("tail", 1), tailAt("tail_2", 1)];
    const fibersOf = (...steps: Step[]) => plainFibers(builtTail(run([...steps]).steps.find((o) => o.step.op === "tail_tie_in")).fibers);
    const own = fibersOf(base, tail);
    expect(fibersOf(base, renamed)).not.toEqual(own);
    expect(fibersOf(lead("weight", 0.2, 0.5), base, tail)).toEqual(own);
    expect(fibersOf(base, hackle, tail, fibers("body", 1, 0.4))).toEqual(own);
    expect(fibersOf({ ...base, id: "renamed" }, tail)).toEqual(own);
  });

  it("under a bead is refused with the bead's name and its numbers, and not moved; one tied in clear of the bead is built", () => {
    // A bead in the middle of the hook, and thread in front of it and behind it.
    const placed = [beadAt(0.4), thread("front", { from: 0, to: 0.38 }), thread("rear", { from: 0.65, to: 1 })];
    const keepOut = run(placed).keepOuts[0]!;
    const bind = 0.87 / 11.5;
    const outcomeAt = (station: number) => run([...placed, tailAt("tail", station)]).steps[3]!;
    const reasonAt = (station: number): string => {
      const outcome = outcomeAt(station);
      if (outcome.status !== "refused") throw new Error(`expected the tail at ${station} to be refused`);
      expect(outcome).not.toHaveProperty("seated");
      return outcome.reason;
    };
    expect(kindsOf([outcomeAt(1), outcomeAt(keepOut.front!), outcomeAt(keepOut.rear! + bind + 1e-9)])).toEqual(["tail", "tail", "tail"]);
    // Its station under the bead, and its bind alone.
    expect(reasonAt(0.5)).toBe(
      `the step is held on the armature from station 0.424348 to its own station 0.5, and the bead "bead" keeps the tying zone from station ${Number(keepOut.front!.toPrecision(6))} to station ${Number(keepOut.rear!.toPrecision(6))}: ` +
        "nothing is tied in on a bead, so use a station further from it",
    );
    expect(reasonAt(keepOut.front! + 0.001)).toContain("nothing is tied in on a bead");
    expect(reasonAt(keepOut.rear! + bind - 0.001)).toContain("nothing is tied in on a bead");
    // A refused tail leaves the surface as it was.
    expect(surface(run([...placed, tailAt("tail", 0.5)]).surface)).toEqual(surface(run(placed).surface));
  });
});

describe("a tail that is bound along the armature", () => {
  const L = g.tyingZone.length_mm;
  const short = thread("base", { from: 0.5, to: 0.6 });
  const along = (tagTo: number, station = 1): Step => {
    const tail = tailAt("tail", station);
    return { ...tail, params: { ...tail.params, tagTo } };
  };
  const firstOf = (outcome: StepOutcome | undefined): number => {
    const { positions } = builtTail(outcome).wrap.geometry;
    return (positions[0]! + positions[3]!) / 2;
  };

  it("is bound from where the thread in hand hangs, which the runner tells it", () => {
    const { steps } = run([short, along(0.5)], g, 4127);
    // The turns before it end half a thread in front of 0.6, and it hangs beside the last of them or on it.
    const hangs_mm = hangsAfter(steps[0]!, undefined)!.along_mm;
    expect(Math.abs(hangs_mm - (0.6 * L - 0.06))).toBeLessThan(0.16);
    expect(firstOf(steps[1])).toBeCloseTo(hangs_mm, 5);
    expect(steps[1]).not.toHaveProperty("ahead");
    const expected = tailTieIn(along(0.5).params as Parameters<typeof tailTieIn>[0], g, built(steps[0]).over, stepSeed(4127, "tail"), materials, "thread_8_0_black", hangs_mm);
    expect(plainTail(builtTail(steps[1]))).toEqual(plainTail(expected));
    expect(builtTail(steps[1]).butts!.at({ lift: 0.2, trim: 0.6 })).toEqual(expected.butts!.at({ lift: 0.2, trim: 0.6 }));
    // After a step that is not built nobody knows where it hangs, and the tail is bound from its tagTo.
    expect(firstOf(run([short, hackle, along(0.5)], g, 4127).steps[2])).toBeCloseTo(0.5 * L + 0.06, 5);
  });

  it("is refused where any of its butts would lie under a bead, and built clear of it", () => {
    const placed = [beadAt(0.4), thread("rear", { from: 0.65, to: 0.7 })];
    const keepOut = run(placed).keepOuts[0]!;
    const outcomeAt = (tagTo: number) => run([...placed, along(tagTo)]).steps[2]!;
    expect(outcomeAt(keepOut.rear! + 1e-9).status).toBe("built");
    const outcome = outcomeAt(keepOut.rear! - 0.01);
    expect(outcome.status === "refused" && outcome.reason).toContain("nothing is tied in on a bead");
  });

  it("a wire that is tied in after it lies under the hook, on the tail's turns alone: its butts are all on top", () => {
    const { steps } = run([short, along(0.5), { id: "wire", op: "tie_in", params: { material: LIBRARY_WIRE, station: 1, tagTo: 0.5 } }], g, 4127);
    const [tail, wire] = [builtTail(steps[1]), builtTied(steps[2])];
    expect(wire.span).toEqual({ from: 0.5, to: 1 });
    // The wire's own lowest line: the thread of the base or of the tail's turns, and its own diameter.
    const { positions } = wire.geometry;
    const atUnder = (x_mm: number): number => {
      let most = 0;
      for (let v = 0; v < positions.length / 3; v++) if (Math.abs(positions[3 * v]! - x_mm) < 0.1) most = Math.min(most, positions[3 * v + 1]!);
      return -most;
    };
    // One thread, which the wire of 0.15 mm beds down into. On top there are the butts too.
    expect(tail.below.radii_mm[200]).toBeCloseTo(0.27, 9);
    expect(tail.over.radii_mm[200]).toBeCloseTo(0.35, 9);
    expect(atUnder(9)).toBeCloseTo(0.27 - 0.03 + 0.15, 2);
  });
});

describe("a bunch of fibers that is tied in", () => {
  const base = thread("base", { to: 1 });

  it("is the generator's own, on the surface before it, with its own step's seed and the thread in hand, and what comes after lies on it", () => {
    const bunch = bunchAt("bunch", 0.5);
    const after = thread("after", { from: 0.6, to: 0.3 });
    const { steps } = run([base, bunch, after], g, 4127);
    const expected = tieFibersIn(bunch.params, g, built(steps[0]).over, stepSeed(4127, "bunch"), materials, "thread_8_0_black");
    expect(plainBunch(builtBunch(steps[1]))).toEqual(plainBunch(expected));
    expect(steps[1]).not.toHaveProperty("seated");
    expect(plain(built(steps[2]))).toEqual(plain(threadWrap(after.params, g, expected.over, 0, materials)));
  });

  it("of tinsel, herl, hackle or hair, or on a surface that is not round, is not built yet, and one of thread, a bead or dubbing is refused: by the kind of the material and the surface alone", () => {
    const ids = ["tinsel_oval_gold_small", LIBRARY_HERL, "hackle_cock_ginger", "calf_tail_brown"];
    const waiting = run([base, ...ids.map((material) => bunchAt(material, 0.5, { material }))]);
    expect(kindsOf(waiting.steps)).toEqual(["thread", ...ids.map(() => "not_built")]);
    expect(surface(waiting.surface)).toEqual(surface(built(waiting.steps[0]).over));
    // It waits whatever else is wrong with it: here it has no thread, and no room for its bind.
    expect(kindsOf(run([bunchAt("tinsel", 0, { material: "tinsel_oval_gold_small" })]).steps)).toEqual(["not_built"]);
    for (const material of ["thread_8_0_black", LIBRARY_BEAD, "dubbing_wool_red"]) {
      expect(reasonOf(run([base, bunchAt("odd", 0.5, { material })]).steps[1])).toMatch(/^tie_in ties in fiber bundles and wire so far, but ".*" is a material of kind "/);
    }
    expect(reasonOf(run([base, bunchAt("odd", 0.5, { material: "no_such_fibers" })]).steps[1])).toContain("is not in the materials library");
    const tube = buildArmature(hexTube, "10mm");
    expect(kindsOf(run([base, bunchAt("bunch", 0.5)], tube).steps)).toEqual(["thread", "not_built"]);
    expect(kindsOf(run([base, bunchAt("bunch", 0.5)]).steps)).toEqual(["thread", "tie_in"]);
  });

  it("that would be held under a bead is refused with the bead's name and its numbers, whichever way it points, and not moved; one held clear of it is built", () => {
    const placed = [beadAt(0.4), thread("front", { from: 0, to: 0.38 }), thread("rear", { from: 0.65, to: 1 })];
    const { keepOuts } = run(placed);
    const [front, rear] = [keepOuts[0]!.front!, keepOuts[0]!.rear!];
    const bind = 0.87 / 11.5;
    const outcomeAt = (station: number, pointing: "front" | "rear") => run([...placed, bunchAt("bunch", station, { pointing })]).steps[3]!;
    // Pointing to the rear it is held in front of its station, and pointing to the front behind it.
    expect(kindsOf([outcomeAt(front, "rear"), outcomeAt(rear + bind + 1e-9, "rear"), outcomeAt(rear, "front"), outcomeAt(front - bind - 1e-9, "front")])).toEqual(["tie_in", "tie_in", "tie_in", "tie_in"]);
    for (const [station, pointing] of [[front + 0.001, "rear"], [rear + bind - 0.001, "rear"], [rear - 0.001, "front"], [front - bind + 0.001, "front"], [0.5, "rear"], [0.5, "front"]] as const) {
      const outcome = outcomeAt(station, pointing);
      expect(reasonOf(outcome)).toMatch(/^the step is held on the armature from (its own )?station .* nothing is tied in on a bead, so use a station further from it$/);
      expect(reasonOf(outcome)).toContain(pointing === "rear" ? "to its own station" : "from its own station");
      expect(outcome).not.toHaveProperty("seated");
    }
    expect(surface(run([...placed, bunchAt("bunch", 0.5)]).surface)).toEqual(surface(run(placed).surface));
  });
});

describe("a wing case", () => {
  const base = thread("base", { to: 1 });
  const bunch = bunchAt("bunch", 0.5);
  const body = herl("body", 0.5, 0.2, { profile: { type: "bulb", rMax_mm: 0.9 } });
  const over = caseOf("case", "bunch", 0.5, 0.2);

  it("is the generator's own, on the surface before it, with its own step's seed, the thread in hand and the bunch its step names, and what comes after lies on it", () => {
    const after = thread("after", { from: 0.4, to: 0.3 });
    const { steps } = run([base, bunchAt("other", 0.9), bunch, body, over, after], g, 4127);
    const made = builtCase(steps[4]);
    const expected = foldWingCase(over.params, g, builtShell(steps[3]).over, stepSeed(4127, "case"), materials, "thread_8_0_black", builtBunch(steps[2]));
    expect(plainCase(made.wingCase)).toEqual(plainCase(expected));
    expect(made).not.toHaveProperty("seated");
    expect(made.folds).toBe(2);
    expect(plain(built(steps[5]))).toEqual(plain(threadWrap(after.params, g, expected.over, 0, materials)));
    // The bunch's own outcome keeps the fibers as they were tied in.
    expect(plainBunch(builtBunch(steps[2]))).toEqual(plainBunch(builtBunch(run([base, bunchAt("other", 0.9), bunch], g, 4127).steps[2])));
  });

  it("ends against a bead, as a wrap does, and says so", () => {
    const { steps } = run([beadAt(0), thread("base", { to: 1 }), bunch, body, caseOf("case", "bunch", 0.5, 0.1)]);
    expect(kindsOf(steps)).toEqual(["bead", "thread", "tie_in", "shell", "wing_case"]);
    expect(steps[4]).toHaveProperty("seated", [{ field: "to", asked: 0.1, at: 55 / 255, against: "bead", by: "bead" }]);
    expect(builtCase(steps[4]).wingCase.span.from).toBeGreaterThan(55 / 255);
  });

  it("across a bead is refused, and one that is seated and then refused says both", () => {
    const across = run([thread("base", { from: 0.6, to: 1 }), beadAt(0.3), bunchAt("bunch", 0.9), caseOf("case", "bunch", 0.9, 0.1)]);
    expect(kindsOf(across.steps)).toEqual(["thread", "bead", "tie_in", "refused"]);
    expect(reasonOf(across.steps[3])).toMatch(/^from 0\.9 to 0\.1 runs across the bead "bead"/);
    expect(surface(across.surface)).toEqual(surface(builtBunch(across.steps[2]).over));
    const short = run([beadAt(0), base, bunchAt("bunch", 0.295), caseOf("case", "bunch", 0.295, 0.1)]);
    expect(reasonOf(short.steps[3])).toMatch(/use a longer span \(the step was seated first: to was moved from station 0\.1 to station 0\.215686, to rest against the bead "bead"\)$/);
    expect(short.steps[3]).toHaveProperty("seated");
  });

  it("across a bead that also names no bunch is refused for the bunch, which no other span would give it", () => {
    const { steps } = run([thread("base", { from: 0.6, to: 1 }), beadAt(0.3), caseOf("case", "bunch", 0.9, 0.1)]);
    expect(reasonOf(steps[2])).toMatch(/^a wing case folds the fibers of an earlier tie_in, and no step before it has the id "bunch"$/);
  });

  it("whose fibers are not built yet is not built either, and leaves the surface as it was", () => {
    const tinsel = bunchAt("tinsel", 0.5, { material: "tinsel_oval_gold_small" });
    const { steps, surface: after } = run([base, tinsel, caseOf("case", "tinsel", 0.5, 0.2)]);
    expect(kindsOf(steps)).toEqual(["thread", "not_built", "not_built"]);
    expect(surface(after)).toEqual(surface(built(steps[0]).over));
  });

  it("folds an earlier tie_in's fibers, once: any other step, one that was refused and fibers that are folded already refuse it", () => {
    const why = (id: string, ...before: Step[]) => reasonOf(run([...before, caseOf("case", id, 0.5, 0.2)]).steps.at(-1));
    expect(kindsOf(run([base, bunch, over]).steps)).toEqual(["thread", "tie_in", "wing_case"]);
    expect(why("bnuch", base, bunch)).toBe('a wing case folds the fibers of an earlier tie_in, and no step before it has the id "bnuch"');
    expect(why("base", base, bunch)).toBe('a wing case folds the fibers of an earlier tie_in, and the step "base" is a thread_wrap');
    // A step that is not built does not make the wing case wait for it, unless it is a tie_in: it will never have a bunch.
    const rib = ribOf("rib", 0.9, 0.4, { material: "tinsel_oval_gold_small" });
    expect(kindsOf(run([base, bunch, rib]).steps)).toEqual(["thread", "tie_in", "not_built"]);
    expect(why("rib", base, bunch, rib)).toBe('a wing case folds the fibers of an earlier tie_in, and the step "rib" is a rib_helix');
    // A wire is tied in too, and there is nothing in it to fold.
    expect(kindsOf(run([base, wireAt("wire", 0.5)]).steps)).toEqual(["thread", "wire_tie_in"]);
    expect(why("wire", base, wireAt("wire", 0.5))).toBe('a wing case folds fibers, and the step "wire" ties in a wire');
    expect(why("bunch", bunch)).toBe('the step "bunch", whose fibers it folds, was refused, so there are none');
    // The butts of one that points to the front are cut in front of it, unless the step leaves them free.
    expect(why("ahead", base, bunchAt("ahead", 0.5, { pointing: "front" }))).toBe('the tips of "ahead" point to the front and its butts are cut, so there is nothing to fold back over the body; give it a buttLength');
    expect(why("bunch", base, bunch, { ...over, id: "first" })).toBe('the fibers of the step "bunch" are folded already, by the wing case "first"');
    // One that comes later is no step before it.
    expect(reasonOf(run([base, over, bunch]).steps[1])).toContain("no step before it has the id");
    // A wing case that was refused has folded nothing.
    expect(kindsOf(run([base, bunch, caseOf("first", "bunch", 0.5, 0.49), over]).steps)).toEqual(["thread", "tie_in", "refused", "wing_case"]);
  });

  it("gives the fibers of each body between its two steps as it presses them down, and no others", () => {
    const abdomen = fibers("abdomen", 1, 0.5, { profile: { type: "constant", r_mm: 0.5 } });
    const second = fibers("second", 0.45, 0.3, { profile: { type: "bulb", rMax_mm: 1 } });
    const { steps } = run([base, abdomen, bunch, body, second, over]);
    expect(kindsOf(steps)).toEqual(["thread", "shell", "tie_in", "shell", "shell", "wing_case"]);
    const { presses } = builtCase(steps[5]);
    expect(presses.map(({ step }) => step)).toEqual([3, 4]);
    for (const { step, fibers: pressed } of presses) {
      const own = builtShell(steps[step]).fibers!;
      expect([pressed.barbs.pointCount, pressed.barbules.pointCount]).toEqual([own.barbs.pointCount, own.barbules.pointCount]);
      expect(plainFibers(pressed)).not.toEqual(plainFibers(own));
      // The body's own outcome is as it was before the wing case.
      expect(plainFibers(own)).toEqual(plainFibers(builtShell(run([base, abdomen, bunch, body, second]).steps[step]).fibers!));
    }
  });
});

describe("a wire that is tied in, and the rib it becomes", () => {
  const base = thread("base", { to: 1, pitch_mm: 0.12 });
  const wire = wireAt("wire", 0.9);
  const body = fibers("body", 0.9, 0.4, { profile: { type: "constant", r_mm: 0.6 } });
  const rib = ribOf("rib", 0.9, 0.4);
  /** Where the turns lie that tie a body off past its end. */
  const bodyEnd = (outcome: StepOutcome | undefined) => {
    if (outcome?.status !== "built" || outcome.kind !== "shell" || !outcome.ties?.off?.past) throw new Error("the body is tied off past its end");
    return outcome.ties.off.wrap.span;
  };

  it("are the generators' own, each on the surface before it and with its own step's seed, and what comes after lies on them", () => {
    const after = thread("after", { from: 0.8, to: 0.5 });
    const { steps } = run([base, wire, body, rib, after], g, 4127);
    expect(kindsOf(steps)).toEqual(["thread", "wire_tie_in", "shell", "rib", "thread"]);
    const { over } = built(steps[0]);
    const tied = wireTieIn(wire.params, g, over, over, stepSeed(4127, "wire"), materials, "thread_8_0_black");
    expect(plainTied(builtTied(steps[1]))).toEqual(plainTied(tied));
    expect(plainShell(builtShell(steps[2]))).toEqual(plainShell(tiedOff(fiberWrap(body.params, g, tied.over, stepSeed(4127, "body"), materials, onItsHold(builtShell(steps[2]))), body.params)));
    const wound = tiedRib(rib.params, builtShell(steps[2]).over, stepSeed(4127, "rib"), tied, g, [bodyEnd(steps[2])]);
    expect(plainRib(builtRib(steps[3]).rib)).toEqual(plainRib(wound.rib));
    expect(plainWhip(builtRib(steps[3]).off!.wrap)).toEqual(plainWhip(wound.off.wrap));
    expect(builtRib(steps[3]).takes).toBe(1);
    expect(plain(built(steps[4]))).toEqual(plain(threadWrap(after.params, g, wound.rib.over, 0, materials)));
    for (const outcome of steps) expect(outcome).not.toHaveProperty("seated");
  });

  it("a rib with no wire tied in before it is wound all the same, and takes nothing", () => {
    const { steps } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [base, body, rib]), g, materials);
    expect(kindsOf(steps)).toEqual(["thread", "shell", "rib"]);
    expect(builtRib(steps[2])).not.toHaveProperty("takes");
    expect(plainRib(builtRib(steps[2]).rib)).toEqual(plainRib(tiedRib(rib.params, builtShell(steps[1]).over, 0, undefined, g, [bodyEnd(steps[1])]).rib));
    // Nor does it need a body, nor a thread, without which nothing ties it off.
    const alone = run([rib]).steps;
    expect(kindsOf(alone)).toEqual(["rib"]);
    expect(builtRib(alone[0])).not.toHaveProperty("off");
    expect(plainRib(builtRib(alone[0]).rib)).toEqual(plainRib(ribHelix(rib.params, g, bareRadiusProfile(g), 0, materials)));
  });

  it("a second rib over the same body is tied off past the turns of the first, and so is one after that", () => {
    const { steps } = run([base, body, rib, ribOf("across", 0.9, 0.4, { direction: "counter" }), ribOf("third", 0.9, 0.4)]);
    const spans = [bodyEnd(steps[1]), ...[2, 3, 4].map((step) => builtRib(steps[step]).off!.wrap.span)];
    for (let k = 1; k < spans.length; k++) {
      expect(spans[k]!.to).toBeLessThan(spans[k - 1]!.from);
      expect((spans[k - 1]!.from - spans[k]!.to) * 255).toBeLessThan(2);
      // Each on the bare thread, and not on the turns before it.
      expect(builtRib(steps[k + 1]).off!.wrap.level_mm).toBeCloseTo(0.27, 9);
    }
  });

  it("one that ends behind the turns that tie its body off in a notch has none over them: they would stand off the pressed body, as a ring", () => {
    // The body ends against the bead, and its turns are pressed into its last ones there, from 2.30 to 2.66 mm.
    const [bead] = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!.steps;
    const long = fibers("body", 1, 0.1, { turns: 12, profile: { type: "constant", r_mm: 0.5 } });
    const offOf = (to: number) => {
      const { steps } = run([bead!, thread("base", { from: 0.1, to: 1, pitch_mm: 0.12 }), long, ribOf("rib", 1, to)]);
      const body = steps[2]!;
      if (body.status !== "built" || body.kind !== "shell" || body.ties?.off?.past !== false) throw new Error("the body is tied off in a notch");
      return { own: body.ties.off.wrap.span, off: builtRib(steps[3]).off };
    };
    for (const to of [0.236, 0.245, 0.26]) expect(offOf(to).off, `to ${to}`).toBeUndefined();
    // A little further back there is room between the two.
    const { own, off } = offOf(0.27);
    expect(off!.wrap.span.from).toBeGreaterThan(own.to);
    expect(off!.wrap.span.to).toBeLessThan(0.27);
  });

  it("a rib is tied off on what stands higher than the body in front of it as far as its own wire stands out: 0.105 mm at 0.3 of it sunk in, and nothing at all of it", () => {
    const front = fibers("front", 0.39, 0.2, { profile: { type: "constant", r_mm: 0.65 } });
    const offWith = (embed?: number) => builtRib(run([base, front, body, ribOf("rib", 0.9, 0.4, embed === undefined ? {} : { embed })]).steps[3]).off;
    for (const embed of [undefined, 0, 0.3, 0.6]) expect(offWith(embed), `embed ${embed}`).toBeDefined();
    for (const embed of [0.7, 1]) expect(offWith(embed), `embed ${embed}`).toBeUndefined();
  });

  it("a bunch that is tied in over a wire under the hook lies on what is on top, and its turns go over the wire. What it leaves is that high, and as high on top as its own fibers and thread", () => {
    const over = bunchAt("over", 0.8);
    const { steps, kept } = run([base, wire, over]);
    const [before, after] = [kept.steps[1]!.left, kept.steps[2]!.left];
    const without = run([base, over]);
    const alone = builtBunch(without.steps[1]);
    const made = builtBunch(steps[2]);
    const at = (profile: RadiusProfile) => profileRadiusAt(profile, 0.77);
    // The wire and its thread are 0.42 mm out under the hook, and on top there is the thread alone.
    expect([at(before.below), at(before.top)]).toEqual([expect.closeTo(0.42, 9), expect.closeTo(0.3, 9)]);
    expect(plainBunch(made)).toEqual(plainBunch(tieFibersIn(over.params, g, before.top, stepSeed(0, "over"), materials, "thread_8_0_black", { heights: whereOver(before.below, before.top), radius_mm: 0 })));
    expect(at(made.over)).toBeCloseTo(0.3 + 0.08 + 0.03, 9);
    expect([at(after.surface), at(after.below), at(after.top)]).toEqual([expect.closeTo(0.45, 9), expect.closeTo(0.45, 9), expect.closeTo(0.41, 9)]);
    // Behind the bunch the surface is what the wire left, and without a wire it is the bunch's own.
    expect(profileRadiusAt(after.surface, 0.87)).toBe(profileRadiusAt(before.surface, 0.87));
    expect(without.surface).toBe(alone.over);
    // Its fibers are where they are over a wire's thread, and not pushed up by the wire: one thread higher than without either.
    expect(made.leaves_mm - alone.leaves_mm).toBeCloseTo(0.03, 9);
  });

  it("a wire that is tied in over the end of a rib lies on that, and beside it on what is there", () => {
    const { steps, kept } = run([base, body, rib]);
    const { off } = builtRib(steps[2]);
    const middle = (off!.wrap.span.from + off!.wrap.span.to) / 2;
    const { below, top } = kept.steps[2]!.left;
    expect(profileRadiusAt(below, middle)).toBe(profileRadiusAt(off!.over, middle));
    expect(profileRadiusAt(top, middle)).toBeCloseTo(0.27 + 0.03, 9);
    expect(profileRadiusAt(below, middle) - profileRadiusAt(top, middle)).toBeGreaterThan(0.1);
    // In front of the turns nothing is changed.
    expect(profileRadiusAt(below, 0.2)).toBeCloseTo(0.27, 9);
  });

  it("a rib takes the last wire tied in where it starts that no rib has taken, and no wire of another kind, from another place or that points the other way", () => {
    const takenBy = (...steps: Step[]) => run([base, ...steps]).steps.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "rib" ? [outcome.takes] : []));
    expect(takenBy(wire, rib)).toEqual([1]);
    expect(takenBy(wire, { ...wire, id: "second" }, rib)).toEqual([2]);
    // Two wires make two ribs, one across the other, and a third has none left.
    expect(takenBy(wire, { ...wire, id: "second" }, rib, { ...ribOf("across", 0.9, 0.4, { direction: "counter" }) }, { ...rib, id: "third" })).toEqual([2, 1, undefined]);
    expect(takenBy(wireAt("wire", 0.9, { material: LIBRARY_LEAD }), rib)).toEqual([undefined]);
    expect(takenBy(wireAt("wire", 0.88), rib)).toEqual([undefined]);
    expect(takenBy(wireAt("wire", 0.9, { tagTo: 1, pointing: "front" }), rib)).toEqual([undefined]);
    // A wire that comes after it is not there yet, and one that was refused never is.
    expect(takenBy(rib, wire)).toEqual([undefined]);
    expect(takenBy(wireAt("wire", 0.9, { count: 2 }), rib)).toEqual([undefined]);
  });

  it("a wire is laid on what is really under the hook: under a tail and a bunch that are tied on top only their thread, and all of a body that goes round it", () => {
    /** How far from the axis the wire's middle is, at a station of its tag. */
    const liesAt = (station: number, ...before: Step[]): number => {
      const { steps } = run([base, ...before, wireAt("wire", 1, { tagTo: 0.5 })]);
      const { geometry, leavesAt } = builtTied(steps.at(-1));
      const middles = middlesOf(geometry).slice(0, leavesAt + 1);
      const [, y, z] = middles.reduce((near, at) => (Math.abs(at[0] - station * 11.5) < Math.abs(near[0] - station * 11.5) ? at : near));
      expect(y).toBeLessThan(0);
      return Math.hypot(y, z);
    };
    // On thread at 0.27 it is pressed down to the shank, 0.24.
    expect(liesAt(0.77)).toBeCloseTo(0.24 + 0.075, 5);
    for (const onTop of [tailAt("tail", 0.8), bunchAt("bunch", 0.8)]) {
      expect(run([base, onTop]).surface.radii_mm[Math.round(0.77 * 255)]).toBeCloseTo(0.27 + 0.08 + 0.03, 9);
      expect(liesAt(0.77, onTop), onTop.id).toBeCloseTo(0.27 + 0.075, 5);
    }
    // Two bunches one on the other are two turns of thread below, and a second wire lies on the first.
    expect(liesAt(0.77, tailAt("tail", 0.8), bunchAt("bunch", 0.8))).toBeCloseTo(0.3 + 0.075, 5);
    expect(liesAt(0.77, wire)).toBeCloseTo(0.24 + 0.15 + 0.075, 5);
    // A body, a coil and more thread go all the way round.
    const round = fibers("round", 0.9, 0.6, { profile: { type: "constant", r_mm: 0.5 } });
    expect(liesAt(0.77, tailAt("tail", 0.8), round)).toBeCloseTo(0.5 - 0.03 + 0.075, 5);
    // What goes all round is as high below as on top, so the bunch under it counts too: 0.08 of fibers and 0.03 of thread over the base.
    expect(liesAt(0.77, tailAt("tail", 0.8), lead("weight", 0.6, 0.9, { material: LIBRARY_WIRE }))).toBeCloseTo(0.38 + 0.15 - 0.03 + 0.075, 5);
    expect(liesAt(0.77, tailAt("tail", 0.8), ribOf("coils", 0.9, 0.6, { turns: 6 }))).toBeCloseTo(0.38 + 0.7 * 0.15 - 0.03 + 0.075, 5);
    expect(liesAt(0.77, tailAt("tail", 0.8), wire)).toBeCloseTo(0.27 + 0.15 + 0.075, 5);
    expect(liesAt(0.77, bunchAt("bunch", 0.8), thread("more", { from: 0.6, to: 0.9, pitch_mm: 0.12 }))).toBeCloseTo(0.3 + 0.075, 2);
    // The turns of a whip finish are thread, as high below as on top.
    const turns: Step = { id: "turns", op: "whip_finish", params: { station: 0.8, turns: 6 } };
    expect(liesAt(0.77, turns)).toBeCloseTo(0.27 + 0.075, 5);
    // And head cement on them goes all round too, and is as thick below as on top.
    expect(liesAt(0.77, turns, cementOn("cement", "turns"))).toBeCloseTo(0.27 + FILM_MM + 0.075, 5);
  });

  /** A body of 0.2 mm, which has no room for a tie-in of its own: what it says its front comes down to is what was there, on all of the zone. */
  const plainCore = (steps: readonly Step[]): RadiusProfile => {
    const last = run([...steps, fibers("last", 0.55, 0.55 - 0.2 / 11.5, { turns: 1, profile: { type: "constant", r_mm: 0.9 } })]).steps.at(-1);
    if (last?.status !== "built" || last.kind !== "shell" || last.ties?.hold) throw new Error("the last body is built, and nothing ties it in");
    return last.core;
  };

  it("a body says how high the surface it finds is all the way round, without a tail, a bunch or a wire that lies on one side of it alone", () => {
    /** How far from the axis that is at a station, and how far the highest there is. */
    const coreAt = (station: number, ...before: Step[]): readonly [core_mm: number, highest_mm: number] => [profileRadiusAt(plainCore([base, ...before]), station), profileRadiusAt(run([base, ...before]).surface, station)];
    const are = (core_mm: number, highest_mm: number) => [expect.closeTo(core_mm, 9), expect.closeTo(highest_mm, 9)];
    // Nothing on one side: the core is the surface.
    expect(coreAt(0.77)).toEqual(are(0.27, 0.27));
    const round = fibers("round", 0.9, 0.6, { profile: { type: "constant", r_mm: 0.5 } });
    expect(coreAt(0.77, round)).toEqual(are(0.5, 0.5));
    // On top, under the hook, and both: the thread that binds each goes round, one thickness of it. The wire beds into the thread.
    expect(coreAt(0.77, tailAt("tail", 0.8))).toEqual(are(0.3, 0.38));
    expect(coreAt(0.77, bunchAt("bunch", 0.8))).toEqual(are(0.3, 0.38));
    expect(coreAt(0.77, wire)).toEqual(are(0.3, 0.42));
    expect(coreAt(0.77, tailAt("tail", 0.8), wire)).toEqual(are(0.33, 0.45));
    // The turns that bind a tail lie on the highest of what is there, all the way round, so over a wire they are as far out to the sides as below it.
    expect(coreAt(0.77, wire, tailAt("tail", 0.8))).toEqual(are(0.45, 0.53));
    // Beside a bind there is no thread of it.
    expect(coreAt(0.6, tailAt("tail", 0.8))).toEqual(are(0.27, 0.27));
    expect(coreAt(0.55, tailAt("tail", 0.8), wireAt("short", 0.8, { tagTo: 0.6 }))).toEqual(are(0.27, 0.27));
    // What goes all round after it does so at the height of the highest, and beside it the core is as it was.
    expect(coreAt(0.77, wire, round)).toEqual(are(0.5, 0.5));
    expect(coreAt(0.55, wire, round)).toEqual(are(0.27, 0.27));
    expect(coreAt(0.77, bunchAt("bunch", 0.8), thread("more", { from: 0.6, to: 0.9, pitch_mm: 0.12 }))).toEqual(are(0.41, 0.41));
    // Also a body that is no higher than what it covers, the butts at 0.38 and the thread that is led ahead over them, which is still coming down from the turns that bind the body's fibers.
    expect(coreAt(0.77, tailAt("tail", 0.8), fibers("thin", 0.9, 0.6, { profile: { type: "constant", r_mm: 0.41 } }))).toEqual([0.41, 0.41].map((mm) => expect.closeTo(mm, 3)));
    // And one tied in on that starts from there.
    expect(coreAt(0.77, round, bunchAt("bunch", 0.8))).toEqual(are(0.53, 0.61));
  });

  it("a tail, a bunch and a wire raise what a later body's front comes down to by one thread over their bind and nowhere else", () => {
    const coreOf = (...before: Step[]): readonly [core: Float64Array, under: Float64Array] => [plainCore([base, ...before]).radii_mm, run([base, ...before]).surface.radii_mm];
    const [bare] = coreOf();
    for (const step of [tailAt("tail", 0.8), bunchAt("bunch", 0.8), bunchAt("ahead", 0.6, { pointing: "front" }), wireAt("wire", 0.9, { tagTo: 0.6 })]) {
      const [core, under] = coreOf(step);
      const raised = bare.map((radius_mm, i) => Number(under[i]! > radius_mm));
      expect(raised.reduce((sum, one) => sum + one, 0), step.id).toBeGreaterThan(15);
      core.forEach((radius_mm, i) => {
        if (Math.abs(radius_mm - bare[i]! - 0.03 * raised[i]!) > 1e-12) throw new Error(`${step.id}: the core is ${radius_mm} at sample ${i}, over ${bare[i]}`);
      });
    }
  });

  it("a wire whose thread comes back over itself is bound on what is really there: over an earlier wire it is that high under the hook alone", () => {
    const { steps } = run([base, wireAt("wire", 0.9, { tagTo: 0.5 }), wireAt("second", 0.9, { tagTo: 0.5, threadTo: 0.7 })]);
    const { positions } = builtTied(steps[2]).wrap.geometry;
    let [side, under] = [Infinity, 0];
    for (let v = 0; v < positions.length / 3; v++) {
      const [y, z] = [positions[3 * v + 1]!, positions[3 * v + 2]!];
      if (Math.abs(y) < 0.03) side = Math.min(side, Math.hypot(y, z));
      if (y < 0 && Math.abs(z) < 0.03) under = Math.max(under, -y);
    }
    // The base, the turns that bind the first wire, and these. The second wire is bedded a thread deep in what holds the first.
    expect(side).toBeCloseTo(0.24 + 3 * 0.03, 2);
    expect(under).toBeGreaterThan(0.27 + 0.15 + 0.15);
  });

  it("a wire whose thread comes back over itself raises that, and what is on top, by two threads as far as it comes back, and by one behind that", () => {
    const wire = wireAt("wire", 0.9, { tagTo: 0.5, threadTo: 0.7 });
    const bare = plainCore([base]).radii_mm;
    const [first, back, end] = [Math.floor(0.5 * 255), Math.ceil(0.7 * 255), Math.ceil(0.9 * 255)];
    const raisedAt = (i: number): number => (i < first || i > end ? 0 : i <= back ? 0.06 : 0.03);
    plainCore([base, wire]).radii_mm.forEach((radius_mm, i) => expect(radius_mm - bare[i]!, `sample ${i}`).toBeCloseTo(raisedAt(i), 12));
    // A bunch lies on what is on top, and so on those two threads: 0.24 + 3 * 0.03 is where its fibers begin, and one more thread goes over them.
    const heightOver = (station: number): number => {
      const { steps } = run([base, wire, bunchAt("bunch", station)]);
      const bunch = steps[2]!;
      if (bunch.status !== "built" || bunch.kind !== "tie_in") throw new Error("the bunch is built");
      return bunch.tieIn.below.radii_mm[Math.round((station - 0.03) * 255)]!;
    };
    expect(heightOver(0.65) - heightOver(0.85)).toBeCloseTo(0.03, 9);
  });

  it("the turns that bind a tail or a bunch are level also on a body that tapers, and what a later body's front comes down to is as high as they are all along them", () => {
    const taper = fibers("taper", 0.95, 0.6, { profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.8 } });
    for (const step of [tailAt("tail", 0.8), bunchAt("bunch", 0.8)]) {
      const { steps } = run([base, taper, step]);
      const made = steps.at(-1)!;
      const bound = made.status !== "built" ? undefined : made.kind === "tail" ? made.tail : made.kind === "tie_in" ? made.tieIn : undefined;
      if (!bound) throw new Error(`${step.id} is built`);
      const core = plainCore([base, taper, step]);
      const { positions, vertexCount } = bound.wrap.geometry;
      let most = -Infinity;
      for (let v = 0; v < vertexCount; v++) {
        const [x, y, z] = [positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!];
        // On the lower half, where neither has fibers.
        if (y < 0) most = Math.max(most, Math.hypot(y, z) - profileRadiusAt(core, x / 11.5));
      }
      expect(most, step.id).toBeGreaterThan(-0.005);
      expect(most, step.id).toBeLessThan(1e-6);
    }
  });

  it("whatever goes all the way round over a tail raises what a later body's front comes down to as far as the surface itself: a bead, a coil, a rib, a wing case, a whip finish and the head cement on one", () => {
    const [start, tail] = [thread("start", { from: 0.6, to: 1, pitch_mm: 0.12 }), tailAt("tail", 0.8)];
    for (const [station, ...round] of [
      [0.3, beadAt(0.3)],
      [0.77, lead("weight", 0.65, 0.9, { material: LIBRARY_WIRE })],
      [0.77, ribOf("coils", 0.9, 0.65, { turns: 6 })],
      [0.72, bunchAt("bunch", 0.8), caseOf("case", "bunch", 0.8, 0.65)],
      [0.78, whipAt("turns", 0.8, { turns: 6 })],
      [0.78, whipAt("under", 0.8, { turns: 6 }), cementOn("cement", "under")],
    ] as readonly [number, ...Step[]][]) {
      const { steps, surface: after } = run([start, tail, ...round]);
      const name = round.at(-1)!.id;
      expect(steps.map(({ status }) => status), name).toEqual(steps.map(() => "built"));
      const { surface: before } = run([start, tail, ...round.slice(0, -1)]);
      const highest_mm = profileRadiusAt(after, station);
      expect(highest_mm, name).toBeGreaterThan(profileRadiusAt(before, station) + (name === "cement" ? 0.0119 : 0.02));
      expect(profileRadiusAt(plainCore([start, tail, ...round]), station), name).toBeCloseTo(highest_mm, 9);
    }
  });

  it("a wire is laid under the whole of a body, also where that is no thicker than the butts of a tail on top and the thread over them", () => {
    const thin = fibers("thin", 1, 0.5, { profile: { type: "constant", r_mm: 0.41 } });
    const { steps } = run([base, tailAt("tail", 1), thin, wireAt("wire", 1, { tagTo: 0.5 })]);
    expect(kindsOf(steps)).toEqual(["thread", "tail", "shell", "wire_tie_in"]);
    // Over the butts the body only covers what is there, and it is as thick below as on top.
    expect(profileRadiusAt(builtShell(steps[2]).over, 0.97)).toBeCloseTo(profileRadiusAt(builtTail(steps[1]).over, 0.97) + 0.03, 12);
    const { geometry, leavesAt } = builtTied(steps[3]);
    for (const [, y] of middlesOf(geometry).slice(1, leavesAt + 1)) expect(-y).toBeCloseTo(0.41 - 0.03 + 0.075, 4);
  });

  it("a wire is laid under the whole of a wing case, also where the bunch it folds was tied in on top", () => {
    const { steps } = run([base, bunchAt("bunch", 0.8), caseOf("case", "bunch", 0.8, 0.5), wireAt("wire", 1, { tagTo: 0.4 })]);
    expect(kindsOf(steps)).toEqual(["thread", "tie_in", "wing_case", "wire_tie_in"]);
    const { geometry, leavesAt } = builtTied(steps[3]);
    const [x, y] = middlesOf(geometry).slice(0, leavesAt + 1).reduce((near, at) => (Math.abs(at[0] - 0.77 * 11.5) < Math.abs(near[0] - 0.77 * 11.5) ? at : near));
    // As far down as the case is high there, the butts of the bunch under it counted in.
    expect(-y).toBeCloseTo(profileRadiusAt(builtCase(steps[2]).wingCase.over, x / 11.5) - 0.03 + 0.075, 2);
  });

  it("under a wide bunch a wire is laid as low as the thread hangs that holds it, on its way straight down past the hook, and under one that goes all round, on its fibers", () => {
    const lies = (count: number): number => {
      const { steps } = run([base, tailAt("tail", 0.8, { count }), wireAt("wire", 1, { tagTo: 0.5 })]);
      const { geometry, leavesAt } = builtTied(steps.at(-1));
      return -middlesOf(geometry).slice(0, leavesAt + 1).reduce((near, at) => (Math.abs(at[0] - 0.77 * 11.5) < Math.abs(near[0] - 0.77 * 11.5) ? at : near))[1];
    };
    expect([6, 10].map(lies)).toEqual([expect.closeTo(0.345, 5), expect.closeTo(0.345, 5)]);
    expect(lies(16)).toBeCloseTo(0.4066, 3);
    expect(lies(24)).toBeCloseTo(0.425, 5);
  });

  it("of tinsel, or on a surface that is not round, are not built yet, and of anything else they are refused: by the kind of the material and the surface alone", () => {
    const tinsel = [{ ...tieIn, id: "tinsel" }, ribOf("tinsel_rib", 0.9, 0.4, { material: "tinsel_oval_gold_small" })];
    const waiting = run([base, ...tinsel]);
    expect(kindsOf(waiting.steps)).toEqual(["thread", "not_built", "not_built"]);
    expect(surface(waiting.surface)).toEqual(surface(built(waiting.steps[0]).over));
    // A rib of tinsel waits whatever else is wrong with it.
    expect(kindsOf(run([ribOf("tinsel_rib", 0.9, 0.9, { material: "tinsel_oval_gold_small", turns: 0 })]).steps)).toEqual(["not_built"]);
    const tube = buildArmature(hexTube, "10mm");
    expect(kindsOf(run([base, wire, rib], tube).steps)).toEqual(["thread", "not_built", "not_built"]);
    expect(kindsOf(run([base, wire, rib]).steps)).toEqual(["thread", "wire_tie_in", "rib"]);
    expect(reasonOf(run([ribOf("rib", 0.9, 0.4, { material: LIBRARY_FIBERS })]).steps[0])).toBe('rib_helix winds wire so far, but "pt_fibers_natural" is a material of kind "fiber_bundle"');
    expect(reasonOf(run([ribOf("rib", 0.9, 0.4, { material: "no_such_wire" })]).steps[0])).toContain("is not in the materials library");
  });

  it("the wire is refused without thread in hand and under a bead, whichever way it points, and is not moved; one held clear of the bead is built", () => {
    expect(reasonOf(run([wire]).steps[0])).toBe("a wire is tied in with the thread laid before it, and no thread is laid before this step");
    const placed = [beadAt(0.4), thread("front", { from: 0, to: 0.38 }), thread("rear", { from: 0.65, to: 1 })];
    const { keepOuts, surface: before } = run(placed);
    const [front, rear] = [keepOuts[0]!.front!, keepOuts[0]!.rear!];
    const outcomeAt = (station: number, tagTo: number, pointing: "front" | "rear") => run([...placed, wireAt("wire", station, { tagTo, pointing })]).steps[3]!;
    expect(kindsOf([outcomeAt(0.95, rear, "rear"), outcomeAt(front, 0.1, "rear"), outcomeAt(rear, 0.95, "front"), outcomeAt(0.1, front, "front")])).toEqual(["wire_tie_in", "wire_tie_in", "wire_tie_in", "wire_tie_in"]);
    // Its station under the bead, its tag's end, and its tag right through it.
    for (const [station, tagTo, pointing] of [[front + 0.001, 0.1, "rear"], [0.95, rear - 0.001, "rear"], [0.95, 0.1, "rear"], [rear - 0.001, 0.95, "front"], [0.1, front + 0.001, "front"]] as const) {
      const outcome = outcomeAt(station, tagTo, pointing);
      expect(reasonOf(outcome)).toMatch(/^the step is held on the armature from (its own )?station .* nothing is tied in on a bead, so use a station further from it$/);
      expect(outcome).not.toHaveProperty("seated");
    }
    expect(surface(run([...placed, wireAt("wire", 0.95, { tagTo: 0.1 })]).surface)).toEqual(surface(before));
  });

  it("a rib ends against a bead, as a wrap does, and says so; one across a bead or wholly under it is refused, and one that is seated and then refused says both", () => {
    const seated = run([beadAt(0), base, ribOf("rib", 0.9, 0.1)]);
    expect(kindsOf(seated.steps)).toEqual(["bead", "thread", "rib"]);
    expect(seated.steps[2]).toHaveProperty("seated", [{ field: "to", asked: 0.1, at: 55 / 255, against: "bead", by: "bead" }]);
    expect(builtRib(seated.steps[2]).rib.span).toEqual({ from: 55 / 255, to: 0.9 });
    const { surface: before } = run([beadAt(0.4)]);
    const across = run([beadAt(0.4), ribOf("rib", 0.9, 0.1)]);
    expect(reasonOf(across.steps[1])).toMatch(/^from 0\.9 to 0\.1 runs across the bead "bead"/);
    expect(surface(across.surface)).toEqual(surface(before));
    expect(kindsOf(run([beadAt(0), ribOf("rib", 0.15, 0.05)]).steps)).toEqual(["bead", "refused"]);
    const short = run([beadAt(0), ribOf("rib", 0.25, 0.1)]);
    expect(reasonOf(short.steps[1])).toMatch(/give fewer turns, or a longer span \(the step was seated first: to was moved from station 0\.1 to station 0\.215686, to rest against the bead "bead"\)$/);
  });

  it("a rib gives the fibers of each body it is wound over as they lie under it, and no others", () => {
    const [front, middle] = [fibers("front", 0.4, 0.2), fibers("middle", 0.7, 0.4, { profile: { type: "constant", r_mm: 0.6 } })];
    const { steps } = run([base, wire, front, middle, body, ribOf("rib", 0.9, 0.5)]);
    expect(kindsOf(steps)).toEqual(["thread", "wire_tie_in", "shell", "shell", "shell", "rib"]);
    const { presses } = builtRib(steps[5]);
    expect(presses.map(({ step }) => step)).toEqual([3, 4]);
    for (const { step, fibers: caught } of presses) {
      const own = builtShell(steps[step]).fibers!;
      expect([caught.barbs.pointCount, caught.barbules.pointCount]).toEqual([own.barbs.pointCount, own.barbules.pointCount]);
      expect(plainFibers(caught)).not.toEqual(plainFibers(own));
      // The body's own outcome is as it was before the rib.
      expect(plainFibers(own)).toEqual(plainFibers(builtShell(run([base, wire, front, middle, body]).steps[step]).fibers!));
    }
  });

  it("a rib that ends where another body begins, on both sides, presses its own body alone, and where it is tied off the one its turns lie on too", () => {
    const bodies = [fibers("behind", 1, 0.7), fibers("own", 0.7, 0.4), fibers("before", 0.4, 0.2)];
    const untied = run([...bodies, ribOf("rib", 0.7, 0.4)]).steps;
    expect(kindsOf(untied)).toEqual(["shell", "shell", "shell", "rib"]);
    expect(builtRib(untied[3])).not.toHaveProperty("off");
    expect(builtRib(untied[3]).presses.map(({ step }) => step)).toEqual([1]);
    const { steps } = run([base, ...bodies, ribOf("rib", 0.7, 0.4)]);
    expect(kindsOf(steps)).toEqual(["thread", "shell", "shell", "shell", "rib"]);
    expect(builtRib(steps[4]).off!.wrap.span.to).toBeLessThan(0.4);
    expect(builtRib(steps[4]).presses.map(({ step }) => step)).toEqual([2, 3]);
  });

  it("the nymph's abdomen is wound with the very fibers it had before there was a wire, all the way to the bend, to a thousandth of a millimetre: the wire and the threads on it are nowhere higher than its taper by more than that", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const [own, bare] = [pattern.steps, pattern.steps.filter((step) => step.id !== "rib_tiein")].map((steps) => builtShell(stackSteps({ seed: pattern.seed, steps }, geometry, materials).steps.find((outcome) => outcome.step.id === "abdomen")).fibers!);
    const [now, was] = [own!.barbs, bare!.barbs];
    expect([now.fiberCount, now.pointCount]).toEqual([was.fiberCount, was.pointCount]);
    let highest = 0;
    for (let p = 0; p < now.pointCount; p++) {
      const [a, b] = [now, was].map(({ positions }) => [positions[3 * p]!, positions[3 * p + 1]!, positions[3 * p + 2]!] as const) as [Vec3, Vec3];
      highest = Math.max(highest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    }
    // The taper ends 0.48 mm out at the bend. The wire is 0.15 mm thick there, on a base at 0.27, with the thread that binds it and the thread that ties the fibers in on it.
    // Where the thread turned back over the wire, at 0.87, that is a hair higher than the taper, which is 0.51 there.
    expect(highest).toBeLessThan(0.001);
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

  it("a refused wire wrap leaves the surface and the bead's bore as they were, like a refused thread: the coil after it goes into the bore", () => {
    // The first coil's material is a thread, the second has turns that would lie on each other, the third is wound at one
    // station. Then one that builds.
    const notWire = lead("thread", 0.08, 0.5, { material: "thread_8_0_black" });
    const tooClose = lead("close", 0.08, 0.5, { turns: 40 });
    const noLength = lead("none", 0.5, 0.5);
    const weight = lead("weight", 0.08, 0.54);
    const { steps, surface: after, keepOuts } = run([beadAt(0), notWire, tooClose, noLength, weight]);
    const without = run([beadAt(0), weight]);
    expect(steps.map((outcome) => outcome.status)).toEqual(["built", "refused", "refused", "refused", "built"]);
    const reasons = steps.flatMap((outcome) => (outcome.status === "refused" ? [outcome.reason] : []));
    expect(reasons[0]).toBe('wire_wrap winds wire, but "thread_8_0_black" is a material of kind "thread"');
    expect(reasons[1]).toMatch(/^turns 0\.\d+ mm apart would lie on each other, the wire being 0\.38 mm across; .* \(the step was seated first: from was moved from station 0\.08 to station 0\.140712, into the bore of the bead "bead"\)$/);
    expect(reasons[2]).toBe("from and to are the same station (0.5), so there is nothing to wind");
    // The second was taken into the bore before its generator refused it. The bead still holds nothing.
    expect(steps[2]).toHaveProperty("seated");
    expect(steps[4]).toHaveProperty("seated", [{ field: "from", asked: 0.08, at: builtWire(without.steps[1]).span.from, against: "bore", by: "bead" }]);
    expect(plainWire(builtWire(steps[4]))).toEqual(plainWire(builtWire(without.steps[1])));
    expect(surface(after)).toEqual(surface(without.surface));
    expect(keepOuts).toEqual(without.keepOuts);
  });

  it("a wire wrap that reaches the runner unparsed is reported, not thrown", () => {
    const odd = { id: "odd", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 2, to: 0.9 } } as unknown as Step;
    const { steps } = run([beadAt(0), odd]);
    expect(steps[1]).toEqual({ status: "refused", step: odd, reason: "from is a station from 0 to 1, got 2" });
  });

  it("a refused body shell leaves the surface as it was: the step after it is built as it would be without it", () => {
    // Fibers of herl, a body lower than the lead it lies on, and one of no length. Then the nymph's own.
    const notFibers = fibers("herl", 1, 0.4, { material: LIBRARY_HERL });
    const hidden = fibers("hidden", 0.5, 0.4, { profile: { type: "constant", r_mm: 0.6 } });
    const noLength = herl("none", 0.5, 0.5);
    const body = fibers("body", 1, 0.4);
    const before = [beadAt(0), lead("weight", 0.08, 0.54)];
    const { steps, surface: after, keepOuts } = run([...before, notFibers, hidden, noLength, body]);
    const without = run([...before, body]);
    expect(kindsOf(steps)).toEqual(["bead", "wire", "refused", "refused", "refused", "shell"]);
    const reasons = steps.flatMap((outcome) => (outcome.status === "refused" ? [outcome.reason] : []));
    expect(reasons[0]).toBe('fiber_wrap winds fibers, but "peacock_herl" is a material of kind "herl"');
    expect(reasons[1]).toBe(
      "the shell would have no thickness anywhere from station 0.5 to station 0.4, so nothing would show: at each of its 27 rings the profile is no higher than the surface under it, which reaches 0.62 mm",
    );
    expect(reasons[2]).toBe("from and to are the same station (0.5), so there is nothing to wrap");
    expect(plainShell(builtShell(steps[5]))).toEqual(plainShell(builtShell(without.steps[2])));
    expect(surface(after)).toEqual(surface(without.surface));
    expect(keepOuts).toEqual(without.keepOuts);
  });

  it("a body shell across a bead is refused, whichever way it runs, and so is one wholly under it: nothing is wound on a bead", () => {
    const placed = run([beadAt(0.4)]);
    // The bead's keep-out is from sample 101 to 157, so a body from 0.9 to 0.1 would run over it.
    for (const across of [fibers("body", 0.9, 0.1), herl("body", 0.1, 0.9)]) {
      const { steps, surface: after } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadAt(0.4), across]), g, materials);
      expect(kindsOf(steps)).toEqual(["bead", "refused"]);
      expect((steps[1] as Extract<StepOutcome, { status: "refused" }>).reason).toMatch(/bead "bead"/);
      expect(steps[1]).not.toHaveProperty("seated");
      expect(surface(after)).toEqual(surface(placed.surface));
    }
    const under = run([beadAt(0.4), herl("under", 0.45, 0.55)]);
    expect(kindsOf(under.steps)).toEqual(["bead", "refused"]);
    expect((under.steps[1] as Extract<StepOutcome, { status: "refused" }>).reason).toMatch(/under the bead "bead"/);
    expect(surface(under.surface)).toEqual(surface(placed.surface));
    // Up to the bead from either side, it is built.
    const beside = run([beadAt(0.4), fibers("rear", 0.9, 0.5), fibers("front", 0.1, 0.5)]);
    expect(kindsOf(beside.steps)).toEqual(["bead", "shell", "shell"]);
    expect(beside.keepOuts).toHaveLength(1);
    const { front, rear } = beside.keepOuts[0]!;
    expect(beside.steps[1]).toHaveProperty("seated", [{ field: "to", asked: 0.5, at: rear, against: "bead", by: "bead" }]);
    expect(beside.steps[2]).toHaveProperty("seated", [{ field: "to", asked: 0.5, at: front, against: "bead", by: "bead" }]);
  });

  it("a body shell that was seated and then refused says both", () => {
    // Too low for the lead that lies up to the bead's back.
    const low = herl("low", 0.4, 0.1, { profile: { type: "constant", r_mm: 0.5 } });
    const { steps } = run([beadAt(0), lead("weight", 0.08, 0.54), low]);
    expect(kindsOf(steps)).toEqual(["bead", "wire", "refused"]);
    expect(steps[2]).toHaveProperty("seated", [{ field: "to", asked: 0.1, at: 55 / 255, against: "bead", by: "bead" }]);
    expect((steps[2] as Extract<StepOutcome, { status: "refused" }>).reason).toMatch(
      /^the shell would have no thickness anywhere .* \(the step was seated first: to was moved from station 0\.1 to station 0\.215686, to rest against the bead "bead"\)$/,
    );
  });

  it("a body shell that one bead moves and another refuses says both, whichever operation makes it", () => {
    // The end under the front bead is moved to rest behind it, and the body then runs across the rear one, from sample 127 to 183.
    const beads = [beadAt(0, "front"), beadAt(0.5, "rear")];
    for (const body of [herl("body", 0.95, 0.1), fibers("body", 0.95, 0.1)]) {
      const { steps, surface: after } = run([...beads, body]);
      expect(kindsOf(steps)).toEqual(["bead", "bead", "refused"]);
      expect(steps[2]).toEqual({
        status: "refused",
        step: body,
        reason:
          'from 0.95 to 0.215686 runs across the bead "rear", which keeps the tying zone from station 0.498039 to station 0.717647: ' +
          "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it " +
          '(the step was seated first: to was moved from station 0.1 to station 0.215686, to rest against the bead "front")',
        seated: [{ field: "to", asked: 0.1, at: 55 / 255, against: "bead", by: "front" }],
      });
      expect(surface(after)).toEqual(surface(run(beads).surface));
    }
  });

  it("a body shell that reaches the runner unparsed is reported, not thrown", () => {
    const odd = { id: "odd", op: "herl_wrap", params: { material: LIBRARY_HERL, from: 2, to: 0.9, turns: 3 } } as unknown as Step;
    const { steps } = run([beadAt(0), odd]);
    expect(steps[1]).toEqual({ status: "refused", step: odd, reason: "from is a station from 0 to 1, got 2" });
    const shapeless = { id: "shapeless", op: "herl_wrap", params: { material: LIBRARY_HERL, from: 0.5, to: 0.9, turns: 3 } } as unknown as Step;
    expect(run([shapeless]).steps[0]).toMatchObject({ status: "refused", reason: expect.stringMatching(/^the profile's type is /) as string });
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
      const made = (o: StepOutcome) => {
        if (o.status !== "built") return o.status;
        switch (o.kind) {
          case "bead":
            return { bead: plainBead(o.bead) };
          case "wire":
            return { wire: plainWire(o.wrap), seated: o.seated };
          case "thread":
            return { thread: plain(o.wrap), start: o.start && { ...o.start, cord: plainTube(o.start.cord) }, seated: o.seated };
          case "tail":
            return { tail: plainTail(o.tail) };
          case "tie_in":
            return { tieIn: plainBunch(o.tieIn) };
          case "wire_tie_in":
            return { tieIn: plainTied(o.tieIn) };
          case "rib":
            return { rib: plainRib(o.rib), takes: o.takes, presses: o.presses.map((pressed) => ({ step: pressed.step, fibers: plainFibers(pressed.fibers) })), seated: o.seated };
          case "shell":
            return { shell: plainShell(o.shell), seated: o.seated };
          case "wing_case":
            return { wingCase: plainCase(o.wingCase), folds: o.folds, presses: o.presses.map((pressed) => ({ step: pressed.step, fibers: plainFibers(pressed.fibers) })), seated: o.seated };
          case "cement":
            return { cement: plainCement(o.cement), on: o.on };
          case "whip":
            return { whip: plainWhip(o.whip), holds: o.holds, presses: o.presses.map((pressed) => ({ step: pressed.step, fibers: plainFibers(pressed.fibers) })), seated: o.seated };
        }
      };
      const result = (o: StepOutcome) =>
        o.status !== "built" ? undefined : o.kind === "bead" ? o.bead : o.kind === "shell" ? o.shell : o.kind === "tail" ? o.tail : o.kind === "tie_in" || o.kind === "wire_tie_in" ? o.tieIn : o.kind === "rib" ? o.rib : o.kind === "wing_case" ? o.wingCase : o.kind === "whip" ? o.whip : o.kind === "cement" ? o.cement : o.wrap;
      expect(once.steps.map(made)).toEqual(twice.steps.map(made));
      expect(once.steps.some((o) => o.status === "built")).toBe(true);
      // Every kind the pattern builds is compared: the nymph's bead, coil, thread, tail, wire, two shells, rib, second thread, bunch, wing case, whip finish and head cement, and the Red Frances's thread and whip finish.
      expect(once.steps.flatMap((o) => (o.status === "built" ? [o.kind] : []))).toEqual(pattern.id === "pheasant-tail-nymph-bh" ? ["bead", "wire", "thread", "tail", "wire_tie_in", "shell", "rib", "thread", "tie_in", "shell", "wing_case", "whip", "cement"] : ["thread", "whip"]);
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
