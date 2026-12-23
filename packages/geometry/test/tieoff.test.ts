/**
 * The tie-off of a wound body: where its turns lie, on what, what they press
 * down, the surface after them, and each place where a body has none.
 *
 * What it should be is worked out here on its own, from the readings O1 to O5
 * in the header of tieoff.ts, not with the package's helpers. How the turns are
 * wound and shaped is whip.test.ts's to ask. Every rule has a body that is tied
 * off by it, and one beside it that is not.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  fiberWrap,
  herlWrap,
  PROFILE_SAMPLES,
  stackSteps,
  stepSeed,
  TIE_OFF_TURNS,
  tieOffAt,
  type FiberBundle,
  type FiberWrapParams,
  type HerlWrapParams,
  type KeepOut,
  type RadiusProfile,
  type ShellResult,
  type StepOutcome,
  type TieOff,
} from "../src/index";
import { accepted, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_HERL, materials, nymph, NYMPH_BEAD, patterns, withBeads } from "./fixtures";

const THREAD = "thread_8_0_black";
/** The size 14 hook's tying length and bare radius, the thread's width and thickness, a fiber's radius, and how far apart two samples of the surface are. */
const ZONE = 11.5;
const BARE = 0.24;
const W = 0.12;
const T = 0.03;
const FIBER = 0.04;
const last = PROFILE_SAMPLES - 1;
const SAMPLE = ZONE / last;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;

const hook = buildArmature(nymph, "14");
const bare = bareRadiusProfile(hook);
const at = (mm: number): number => mm / ZONE;

/** A round surface that is so high in each of these stretches, given in millimetres, and bare elsewhere. */
const surfaceWith = (...stretches: readonly (readonly [from_mm: number, to_mm: number, radius_mm: number])[]): RadiusProfile => {
  const radii_mm = bare.radii_mm.map((r, i) => stretches.reduce((high, [from, to, radius]) => (i * SAMPLE >= from - EPS && i * SAMPLE <= to + EPS ? Math.max(high, radius) : high), r));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};

/** A body 0.8 mm thick between two places in millimetres, wound on a surface with no beads known to it, and its tie-off. */
const tiedOff = (from_mm: number, to_mm: number, under: RadiusProfile = bare, keepOuts: readonly KeepOut[] = [], thread = THREAD, lib: MaterialLibrary = materials): { readonly shell: ShellResult; readonly off: TieOff | undefined } => {
  const params: FiberWrapParams = { material: LIBRARY_FIBERS, from: at(from_mm), to: at(to_mm), turns: 3, profile: { type: "constant", r_mm: 0.8 } };
  const shell = fiberWrap(params, hook, under, 0, materials);
  return { shell, off: tieOffAt(params, hook, shell, FIBER, lib, thread, keepOuts) };
};

/** Whether two buffers hold the same numbers. */
const same = (a: Float32Array, b: Float32Array): boolean => a.length === b.length && a.every((value, i) => value === b[i]);

/** The samples of a surface that are not another's. */
const changed = (before: RadiusProfile, after: RadiusProfile): number[] => [...after.radii_mm.keys()].filter((i) => before.radii_mm[i] !== after.radii_mm[i] || before.cornerRadii_mm[i] !== after.cornerRadii_mm[i]);

const NYMPH = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
type Body = Extract<StepOutcome, { kind: "shell" }>;
/** The nymph with its own bead or another, in its own size or another, its steps as built. */
const nymphWith = (bead = NYMPH_BEAD, size = "14", lib: MaterialLibrary = materials) => {
  const steps = NYMPH.steps.map((step) => (step.op === "bead" ? { ...step, params: { ...step.params, material: bead } } : step));
  const geometry = buildArmature(library[NYMPH.armature.model]!, size);
  return { ...stackSteps({ seed: NYMPH.seed, steps: accepted({ ...NYMPH.armature, size }, steps, lib).steps }, geometry, lib), zone_mm: geometry.tyingZone.length_mm };
};
const own = nymphWith();
const bodyOf = (steps: readonly StepOutcome[], id: string): Body => {
  const outcome = steps.find(({ step }) => step.id === id);
  if (outcome?.status !== "built" || outcome.kind !== "shell") throw new Error(`${id} is not a built body`);
  return outcome;
};
/** The surface that a step of the nymph finds. */
const foundAt = (id: string): RadiusProfile => stackSteps({ seed: NYMPH.seed, steps: NYMPH.steps.slice(0, NYMPH.steps.findIndex((step) => step.id === id)) }, hook, materials).surface;
const offOf = (body: Body): TieOff => {
  if (!body.ties?.off) throw new Error(`${body.step.id} is not tied off`);
  return body.ties.off;
};

describe("O1 and O4: the turns", () => {
  it("are three of the thread in hand, touching, level, and as far out as what they lie on, one pressed layer of the body and the thread", () => {
    const { wrap } = tiedOff(7, 4).off!;
    expect([wrap.turns, wrap.totalTurns, wrap.material, TIE_OFF_TURNS]).toEqual([3, 3, THREAD, 3]);
    expect(wrap.band_mm[1] - wrap.band_mm[0]).toBeCloseTo(3 * W, 9);
    expect(wrap.level_mm).toBeCloseTo(BARE, 12);
    const furthest = wrap.geometry.positions.reduce((most, _, i, p) => (i % 3 === 1 && p[i - 1]! > wrap.band_mm[0] && p[i - 1]! < wrap.band_mm[1] ? Math.max(most, Math.hypot(p[i]!, p[i + 1]!)) : most), 0);
    expect(furthest).toBeCloseTo(BARE + FIBER + T, 6);
  });

  it("are left out with a material that is no thread, with none by that name, and with a thread whip.ts refuses: the body is there all the same", () => {
    const thin = { ...materials, thin: { ...materials[THREAD]!, thickness_mm: 1e-9 } } as MaterialLibrary;
    expect(tiedOff(7, 4, bare, [], "thin", thin).off).toBeUndefined();
    expect(tiedOff(7, 4, bare, [], "nothing").off).toBeUndefined();
    expect(tiedOff(7, 4, bare, [], LIBRARY_FIBERS).off).toBeUndefined();
  });
});

describe("O2: past the body's end", () => {
  it("one sample clear of the last one the body raised, on what is beside the body, which is as it was", () => {
    // The end at 4 mm lies between two samples, and the body raises the one in front of it too.
    const { shell, off } = tiedOff(7, 4);
    const raised = changed(bare, shell.over);
    const edge = raised[0]! * SAMPLE;
    expect(edge).toBeLessThan(4);
    expect(off!.past).toBe(true);
    expect(off!.wrap.band_mm[1]).toBeCloseTo(edge - SAMPLE, 9);
    expect(off!.wrap.level_mm).toBeCloseTo(BARE, 12);
    expect(off!.flat_mm).toBe(0);
    // Nothing of the body itself is changed.
    for (const i of raised) expect(off!.over.radii_mm[i]).toBe(shell.over.radii_mm[i]);
    for (const i of changed(shell.over, off!.over)) expect(off!.over.radii_mm[i]).toBeGreaterThan(shell.over.radii_mm[i]!);
    expect(off!.over).toEqual(off!.wrap.over);
  });

  it("on something under them that is as high as the body's end, and on the body itself where it is higher", () => {
    const beside = tiedOff(7, 4, surfaceWith([3, 3.8, 0.8])).off!;
    expect([beside.past, beside.wrap.level_mm]).toEqual([true, 0.8]);
    const higher = tiedOff(7, 4, surfaceWith([3, 3.8, 0.81])).off!;
    expect([higher.past, higher.wrap.band_mm[0]]).toEqual([false, expect.closeTo(4, 9)]);
  });

  it("right up to a bead's place and to the end of the zone, and on the body itself with a sample less", () => {
    const [edge, place] = [Math.floor(4 / SAMPLE) - 1, 3 * W];
    const keepOut = (rear_mm: number): readonly KeepOut[] => [{ by: "bead", front: null, rear: at(rear_mm) }];
    expect(tiedOff(7, 4, bare, keepOut(edge * SAMPLE - place - 1e-6)).off!.past).toBe(true);
    expect(tiedOff(7, 4, bare, keepOut(edge * SAMPLE - place + SAMPLE)).off!.past).toBe(false);
    // The band needs 0.36 mm, and a sample or two between it and the body.
    expect(tiedOff(5, 0.36 + 2 * SAMPLE).off!.past).toBe(true);
    expect(tiedOff(5, 0.36).off!.past).toBe(false);
  });
});

describe("O3: in a notch, on the body's own end", () => {
  const collar = surfaceWith([3, 3.95, 1]);

  it("from the body's end back over it, on what was under the body there, and as much of it pressed flat", () => {
    const { shell, off } = tiedOff(7, 4, collar);
    expect(off!.past).toBe(false);
    expect(off!.wrap.band_mm).toEqual([expect.closeTo(4, 9), expect.closeTo(4 + 3 * W, 9)]);
    expect(off!.flat_mm).toBeCloseTo(3 * W, 9);
    expect(shell.over.radii_mm[Math.round(4.2 / SAMPLE)]).toBeCloseTo(0.8, 12);
    expect(off!.wrap.level_mm).toBeCloseTo(BARE, 12);
    // The body is pressed flat behind the band too, so the last turn's edge goes straight down and not out on to it.
    const { geometry: turns } = off!.wrap;
    expect(turns.positions.reduce((most, x, i) => (i % 3 === 0 ? Math.max(most, x) : most), 0)).toBeCloseTo(4 + 3 * W, 6);
  });

  it("where it takes at most a third of the body: one of 1.08 mm has it, one of 1.0 has none", () => {
    expect(tiedOff(4 + 1.08, 4, collar).off!.past).toBe(false);
    expect(tiedOff(4 + 1.07, 4, collar).off).toBeUndefined();
    expect(tiedOff(4 + 1, 4, collar).off).toBeUndefined();
    // With room past its end a body has it however short it is.
    expect(tiedOff(4 + 0.3, 4).off!.past).toBe(true);
  });

  it("leaves the body's own outline, or the top of the turns where that is higher, strictly inside the band alone", () => {
    const { shell, off } = tiedOff(7, 4, collar);
    expect(changed(shell.over, off!.over)).toEqual([]);
    // A body no higher than what it is wound on but at its other end: here the turns stand over it.
    const low = fiberWrap({ material: LIBRARY_FIBERS, from: at(7), to: at(4), turns: 3, profile: { type: "linear", r0_mm: 0.8, r1_mm: BARE } }, hook, collar, 0, materials);
    const over = tieOffAt({ from: at(7), to: at(4) }, hook, low, FIBER, materials, THREAD, [])!;
    expect(over.past).toBe(false);
    const inside = changed(low.over, over.over);
    expect(inside.length).toBeGreaterThan(3);
    for (const i of inside) {
      expect(i * SAMPLE).toBeGreaterThan(over.wrap.band_mm[0]);
      expect(i * SAMPLE).toBeLessThan(over.wrap.band_mm[1]);
      expect(over.over.radii_mm[i]).toBe(over.wrap.over.radii_mm[i]);
      expect(over.over.cornerRadii_mm[i]).toBe(over.over.radii_mm[i]);
    }
  });
});

describe("a body wound to the rear", () => {
  const mirrored = ({ radii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm).reverse(), cornerRadii_mm: Float64Array.from(radii_mm).reverse() });

  it.each([
    { name: "past its end", under: surfaceWith([3, 3.8, 0.6]) },
    { name: "in a notch", under: surfaceWith([3, 3.8, 1], [4, 5, 0.3]) },
  ])("has the turns where the same body wound to the front has them, the other way about: $name", ({ name, under }) => {
    const [front, rear] = [tiedOff(7, 4, under).off!, tiedOff(ZONE - 7, ZONE - 4, mirrored(under)).off!];
    expect([front.past, rear.past]).toEqual(name === "in a notch" ? [false, false] : [true, true]);
    expect(rear.wrap.band_mm).toEqual([expect.closeTo(ZONE - front.wrap.band_mm[1], 9), expect.closeTo(ZONE - front.wrap.band_mm[0], 9)]);
    expect(rear.wrap.level_mm).toBeCloseTo(front.wrap.level_mm, 9);
    expect(rear.flat_mm).toBeCloseTo(front.flat_mm, 9);
  });

  it("to the very end of the zone is tied off on itself", () => {
    const { wrap, past } = tiedOff(8, ZONE).off!;
    expect([past, ...wrap.band_mm]).toEqual([false, expect.closeTo(ZONE - 3 * W, 9), expect.closeTo(ZONE, 9)]);
  });
});

describe("the runner", () => {
  it("ties off both bodies of the nymph: the abdomen past its end on the lead, and the thorax in a notch behind the bead", () => {
    const [abdomen, thorax] = [offOf(bodyOf(own.steps, "abdomen")), offOf(bodyOf(own.steps, "thorax"))];
    expect(abdomen.past).toBe(true);
    // The abdomen ends at 5.98 mm, between samples 132 and 133, and the turns end at the sample in front of those. The lead is 0.38 mm of wire on a hook of 0.24.
    expect(abdomen.wrap.band_mm).toEqual([expect.closeTo(131 * SAMPLE - 3 * W, 6), expect.closeTo(131 * SAMPLE, 6)]);
    expect(abdomen.wrap.level_mm).toBeCloseTo(0.62, 9);
    expect(abdomen.over.radii_mm[126]).toBeCloseTo(0.69, 6);
    expect(thorax.past).toBe(false);
    // The bead keeps the zone as far as sample 51.
    expect(thorax.wrap.band_mm).toEqual([expect.closeTo(51 * SAMPLE, 6), expect.closeTo(51 * SAMPLE + 3 * W, 6)]);
    // On the thread that was led ahead over the lead.
    expect(thorax.wrap.level_mm).toBeCloseTo(0.62 + T, 7);
  });

  it("gives what comes after the tied off body: its surface with the turns, and its fibers under them, while `wound` keeps them as they were wound", () => {
    for (const id of ["abdomen", "thorax"]) {
      const body = bodyOf(own.steps, id);
      const { shell, wound } = body;
      expect(shell.over).toBe(offOf(body).over);
      const { params, op } = NYMPH.steps.find((step) => step.id === id)! as Extract<Step, { op: "fiber_wrap" | "herl_wrap" }>;
      const span = { from: params.from, to: id === "thorax" ? 51 / last : params.to };
      const make = op === "fiber_wrap" ? (fiberWrap as typeof herlWrap) : herlWrap;
      const plain = make({ ...params, ...span } as HerlWrapParams, hook, foundAt(id), stepSeed(NYMPH.seed, id), materials, () => shell.under);
      expect(same(plain.fibers!.barbs.positions, wound!.barbs.positions) && same(plain.fibers!.barbules.positions, wound!.barbules.positions)).toBe(true);
      expect(shell.geometry.rings).toEqual(plain.geometry.rings);
      expect(shell.fibers).not.toBe(wound);
    }
  });

  it("in the notch it hands on the thorax's own outline: from the sample at its end on toward the bead not a hair is changed", () => {
    const thorax = bodyOf(own.steps, "thorax");
    const [{ shell }, off] = [thorax, offOf(thorax)];
    const { from, to: _to, ...rest } = NYMPH.steps.find(({ id }) => id === "thorax")!.params as HerlWrapParams;
    const plain = herlWrap({ ...rest, from, to: 51 / last }, hook, foundAt("thorax"), 0, materials, () => shell.under);
    const inside = changed(plain.over, shell.over);
    for (const i of inside) expect(i > 51 && i * SAMPLE < off.wrap.band_mm[1]).toBe(true);
    for (const i of inside) expect(shell.over.radii_mm[i]).toBeGreaterThan(plain.over.radii_mm[i]!);
    // The turns' own surface raises the bead's sample there: that one is not handed on.
    expect(off.wrap.over.radii_mm[51]).not.toBe(shell.over.radii_mm[51]);
  });

  /** Every point of a bundle between two places along the zone: how far out its outside is. */
  const reach = ({ barbs, barbules }: FiberBundle, from_mm: number, to_mm: number): number =>
    [barbs, barbules].reduce((most, { positions, radii_mm }) => radii_mm.reduce((high, r, p) => (positions[3 * p]! > from_mm && positions[3 * p]! < to_mm ? Math.max(high, Math.hypot(positions[3 * p + 1]!, positions[3 * p + 2]!) + r) : high), most), 0);

  it("no fiber and no barbule stands through the turns: the thorax's did before, and the abdomen's go down beside them", () => {
    const [abdomen, thorax] = [bodyOf(own.steps, "abdomen"), bodyOf(own.steps, "thorax")];
    for (const body of [abdomen, thorax]) {
      const { band_mm: [front, rear], level_mm } = offOf(body).wrap;
      expect(reach(body.shell.fibers!, front, rear)).toBeLessThanOrEqual(level_mm + EPS);
    }
    const [notch, beside] = [offOf(thorax).wrap, offOf(abdomen).wrap];
    expect(reach(thorax.wound!, ...notch.band_mm)).toBeGreaterThan(notch.level_mm + FIBER + T);
    // The abdomen begins at 5.98 mm, not two samples behind its turns.
    expect(reach(abdomen.wound!, 0, 6.08)).toBeGreaterThan(beside.level_mm + FIBER + T);
    expect(reach(abdomen.shell.fibers!, 0, 6.08)).toBeLessThanOrEqual(beside.level_mm + 2 * (6.08 - beside.band_mm[1]) + EPS);
  });

  it("has a body with no thread in hand as its generator makes it, field for field, and one after a thread tied off", () => {
    const step = NYMPH.steps.find(({ id }) => id === "abdomen")! as Extract<Step, { op: "fiber_wrap" }>;
    const base = NYMPH.steps.find(({ id }) => id === "base")!;
    const [alone] = stackSteps({ seed: NYMPH.seed, steps: [step] }, hook, materials).steps;
    expect(Object.keys(alone!).sort()).toEqual(["core", "kind", "shell", "status", "step"]);
    const plain = fiberWrap(step.params, hook, bare, stepSeed(NYMPH.seed, step.id), materials);
    const { shell } = bodyOf([alone!], step.id);
    expect(Object.keys(shell).sort()).toEqual(Object.keys(plain).sort());
    expect(shell.over.radii_mm).toEqual(plain.over.radii_mm);
    expect(same(shell.fibers!.barbs.positions, plain.fibers!.barbs.positions) && same(shell.fibers!.barbules.positions, plain.fibers!.barbules.positions)).toBe(true);
    expect(bodyOf(stackSteps({ seed: NYMPH.seed, steps: [base, step] }, hook, materials).steps, step.id).ties).toBeDefined();
  });

  it("builds a body with no room for its turns without them: 1.0 mm that ends at the bead, and one of 1.2 has them", () => {
    const [bead, , base] = NYMPH.steps;
    const short = (mm: number): Body => {
      const step: Step = { id: "short", op: "herl_wrap", params: { material: LIBRARY_HERL, from: at(51 * SAMPLE + mm), to: 0.1, turns: 2, profile: { type: "constant", r_mm: 1 } } };
      return bodyOf(stackSteps(accepted(NYMPH.armature, [bead!, base!, step]), hook, materials).steps, "short");
    };
    expect(short(1).ties).not.toHaveProperty("off");
    expect(short(1).wound).toBeUndefined();
    expect(short(1).shell.fibers!.barbs.fiberCount).toBe(3);
    expect(offOf(short(1.2)).past).toBe(false);
  });
});

/**
 * The whip finish lies over the thorax's tie-off, behind the bead, and is not
 * moved by it. Its front edge and its level are given as they come out with a
 * thorax that is not tied off. The front edge is where the thread ends on the bead it
 * climbs, and that is where it would show: a whip finish that finds the bead's
 * own sample raised stops at its band's edge, 0.2 mm short. The last six are
 * beads that stand so little over the body's end that a thread's thickness more
 * at that sample, which the thread led ahead would leave there, hides the climb.
 */
describe("the whip finish over a tied off body is where it was without the tie-off", () => {
  const beads = withBeads({
    sunk_2_0: { od_mm: 2, bore_mm: 0.8, boreStyle: "countersunk" },
    sunk_2_5: { od_mm: 2.5, bore_mm: 0.9, boreStyle: "countersunk" },
    sunk_3_5: { od_mm: 3.5, bore_mm: 1.1, boreStyle: "countersunk" },
    plain_2_5: { od_mm: 2.5, bore_mm: 0.9 },
    plain_3_5: { od_mm: 3.5, bore_mm: 1.1 },
    sunk_1_75: { od_mm: 1.75, bore_mm: 1.1, boreStyle: "countersunk" },
    sunk_1_8: { od_mm: 1.8, bore_mm: 1.1, boreStyle: "countersunk" },
    plain_2_8: { od_mm: 2.8, bore_mm: 1.1 },
    plain_3_0: { od_mm: 3, bore_mm: 1.1 },
    plain_2_45: { od_mm: 2.45, bore_mm: 1.1 },
    plain_3_25: { od_mm: 3.25, bore_mm: 1.1 },
  });
  it.each([
    { size: "14", bead: NYMPH_BEAD, front_mm: 2.07450986, level_mm: 1.10328793 },
    { size: "14", bead: LIBRARY_BEAD, front_mm: 2.34509802, level_mm: 1.11150529 },
    { size: "14", bead: "sunk_2_0", front_mm: 1.44313729, level_mm: 1.07804175 },
    { size: "14", bead: "sunk_2_5", front_mm: 1.84901965, level_mm: 1.09368593 },
    { size: "14", bead: "sunk_3_5", front_mm: 2.93137264, level_mm: 1.14212365 },
    { size: "14", bead: "plain_2_5", front_mm: 2.34509802, level_mm: 1.10529556 },
    { size: "14", bead: "plain_3_5", front_mm: 3.337255, level_mm: 1.15866898 },
    { size: "16", bead: NYMPH_BEAD, front_mm: 2.07529402, level_mm: 1.145892 },
    { size: "16", bead: LIBRARY_BEAD, front_mm: 2.26745105, level_mm: 1.15849693 },
    { size: "16", bead: "sunk_2_5", front_mm: 1.84470594, level_mm: 1.13192107 },
    { size: "14", bead: "sunk_1_75", front_mm: 1.082353, level_mm: 1.0656452 },
    { size: "14", bead: "plain_3_0", front_mm: 2.57058835, level_mm: 1.12718324 },
    { size: "14", bead: "plain_3_25", front_mm: 2.84117651, level_mm: 1.14212365 },
    { size: "16", bead: "sunk_1_8", front_mm: 1.15294123, level_mm: 1.09632148 },
    { size: "16", bead: "plain_2_8", front_mm: 2.34431362, level_mm: 1.16380289 },
    { size: "16", bead: "plain_2_45", front_mm: 1.96000004, level_mm: 1.1387566 },
  ])("size $size, $bead", ({ size, bead, front_mm, level_mm }) => {
    const { steps } = nymphWith(bead, size, beads);
    expect(offOf(bodyOf(steps, "thorax")).past).toBe(false);
    const end = steps.at(-1)!;
    if (end.status !== "built" || end.kind !== "whip") throw new Error("the nymph ends with a whip finish");
    const { positions } = end.whip.geometry;
    expect(positions.reduce((least, x, i) => (i % 3 === 0 ? Math.min(least, x) : least), Infinity)).toBeCloseTo(front_mm, 6);
    expect(end.whip.level_mm).toBeCloseTo(level_mm, 7);
  });
});
