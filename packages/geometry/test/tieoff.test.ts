/**
 * The tie-off of a wound body and of a rib: where its turns lie, on what, what
 * they press down, the surface after them, and each place where there is none.
 *
 * What it should be is worked out here on its own, from the readings O1 to O8
 * in the header of tieoff.ts, not with the package's helpers. How the turns are
 * wound and shaped is whip.test.ts's to ask, and where a rib's wire goes under
 * them rib.test.ts's. Every rule has a body or a rib that is tied off by it, and
 * one beside it that is not.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  fiberWrap,
  herlWrap,
  profileRadiusAt,
  PROFILE_SAMPLES,
  ribHelix,
  stackSteps,
  stepSeed,
  TIE_OFF_TURNS,
  tieOffAt,
  type FiberBundle,
  type FiberWrapParams,
  type HerlWrapParams,
  type KeepOut,
  type RadiusProfile,
  type RibHelixParams,
  type ShellResult,
  type StepOutcome,
  type TieOff,
} from "../src/index";
import { ribBandAt, tiedOver } from "../src/tieoff";
import { accepted, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_WIRE, materials, nymph, NYMPH_BEAD, NYMPH_THREAD, NYMPH_FROM_TIPS as NYMPH, plasticTube, reachOut, vec, withBeads, withWires } from "./fixtures";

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

  it("go to the rear, a body's and a rib's, though a whip finish's go to the front: they begin at the front edge of their band and end at its rear edge", () => {
    for (const { band_mm, geometry, toward } of [tiedOff(7, 4).off!.wrap, tiedOff(4, 7).off!.wrap, ribTied().off!.wrap]) {
      expect(toward).toBe("rear");
      const xs = geometry.positions.filter((_, i) => i % 3 === 0);
      // The turns come one after another in the mesh, so what is written first is the first turn's and what is written last the last one's.
      const quarter = Math.floor(xs.length / 4);
      const middle = (part: Float32Array): number => (part.reduce((least, x) => Math.min(least, x), Infinity) + part.reduce((most, x) => Math.max(most, x), -Infinity)) / 2;
      expect(middle(xs.slice(0, quarter))).toBeLessThan((band_mm[0] + band_mm[1]) / 2 - W / 2);
      expect(middle(xs.slice(-quarter))).toBeGreaterThan((band_mm[0] + band_mm[1]) / 2 + W / 2);
    }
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
    // The abdomen ends at 5.52 mm, between samples 122 and 123, and the turns end at the sample in front of those. The lead is 0.38 mm of wire on a hook of 0.24.
    expect(abdomen.wrap.band_mm).toEqual([expect.closeTo(121 * SAMPLE - 3 * W, 6), expect.closeTo(121 * SAMPLE, 6)]);
    expect(abdomen.wrap.level_mm).toBeCloseTo(0.62, 9);
    // The lead, the end of the fibers pressed flat under the thread, to 0.0437 mm, and the thread.
    expect(abdomen.over.radii_mm[116]).toBeCloseTo(0.62 + 0.043693 + 0.03, 6);
    expect(thorax.past).toBe(false);
    // The bead keeps the zone as far as sample 51.
    expect(thorax.wrap.band_mm).toEqual([expect.closeTo(51 * SAMPLE, 6), expect.closeTo(51 * SAMPLE + 3 * W, 6)]);
    // On the thread of the base over the lead, and the thread that was led ahead over that.
    expect(thorax.wrap.level_mm).toBeCloseTo(0.62 + 2 * T, 7);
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

/** A rib from 9 mm to 4, wound over a surface that is so high as far as 4 and lower in front of it, and what places its turns: how far its wire stands out, 0.105 mm for the library's, and what is in the way. */
interface Asked {
  readonly under?: RadiusProfile;
  readonly params?: Partial<RibHelixParams>;
  readonly thread?: string | undefined;
  readonly lib?: MaterialLibrary;
  readonly keepOuts?: readonly KeepOut[];
  readonly others?: readonly { readonly from: number; readonly to: number }[];
}
const STANDS = 0.7 * 0.15;
const RIBBED = surfaceWith([4, 9, 0.6], [0, 4, 0.5]);
const ribParams = (changes: Partial<RibHelixParams> = {}): RibHelixParams => ({ material: LIBRARY_WIRE, from: at(9), to: at(4), turns: 4, direction: "counter", embed: 0.3, ...changes });
const bandOf = ({ under = RIBBED, params = {}, lib = materials, keepOuts = [], others = [], ...rest }: Asked = {}) => {
  const [asked, wire] = [ribParams(params), lib[params.material ?? LIBRARY_WIRE]!];
  if (wire.kind !== "wire") throw new Error("a rib is of wire");
  return ribBandAt(asked, hook, under, (1 - asked.embed!) * wire.diameter_mm, lib, "thread" in rest ? rest.thread : THREAD, keepOuts, others);
};
/** The same rib wound, and tied off. */
const ribTied = (asked: Asked = {}) => {
  const { under = RIBBED, params = {}, lib = materials } = asked;
  const level = bandOf(asked)!;
  const rib = ribHelix(ribParams(params), hook, under, 0, lib, undefined, level);
  return { level, rib, off: tiedOver(level, rib, lib) };
};
/** Where the band of a rib that ends at 4 mm lies: one sample of the surface clear of the one at or in front of its end. */
const EDGE = (Math.floor(4 / SAMPLE) - 1) * SAMPLE;

describe("O6: where a rib's turns lie", () => {
  const rib = own.steps.find(({ step }) => step.id === "rib")!;
  if (rib.status !== "built" || rib.kind !== "rib" || !rib.off) throw new Error("the nymph's rib is tied off");
  const { wrap } = rib.off;

  it("on the nymph three of the thread in hand, touching, on the lead, right past the rib's end, and well clear of those that tie the abdomen off: from 4.19 to 4.55 mm", () => {
    expect([wrap.turns, wrap.totalTurns, wrap.material, wrap.level_mm]).toEqual([3, 3, NYMPH_THREAD, expect.closeTo(0.62, 9)]);
    const [front] = offOf(bodyOf(own.steps, "abdomen")).wrap.band_mm;
    // The rib ends at 4.6 mm, between samples 101 and 102.
    expect(wrap.band_mm).toEqual([expect.closeTo(101 * SAMPLE - 3 * W, 6), expect.closeTo(101 * SAMPLE, 6)]);
    expect(wrap.band_mm.map((x) => x.toFixed(2))).toEqual(["4.19", "4.55"]);
    expect(front - wrap.band_mm[1]).toBeGreaterThan(0.5);
  });

  it("right past the rib's end where nothing else is tied off there, as past a body's", () => {
    const { level } = ribTied();
    expect(level.band_mm).toEqual([expect.closeTo(EDGE - 3 * W, 9), expect.closeTo(EDGE, 9)]);
    expect(level.level_mm).toBe(0.5);
  });

  it("past every band in its way, one after another, whatever order they come in, and past none that is not", () => {
    const [near, far, behind, before] = [[3.7, 3.95], [3.2, 3.4], [5, 5.4], [1, 1.36]].map(([from, to]) => ({ from: at(from!), to: at(to!) })) as [{ from: number; to: number }, { from: number; to: number }, { from: number; to: number }, { from: number; to: number }];
    const rearOf = (others: Asked["others"]) => bandOf({ others: others! })!.band_mm[1];
    const clearOf = (front_mm: number) => expect.closeTo((Math.floor(front_mm / SAMPLE) - 1) * SAMPLE, 9);
    expect(rearOf([behind, before])).toEqual(expect.closeTo(EDGE, 9));
    expect(rearOf([near])).toEqual(clearOf(3.7));
    for (const others of [[near, far], [far, near], [before, far, behind, near]]) expect(rearOf(others)).toEqual(clearOf(3.2));
  });

  it("the other way about for a rib that is wound to the rear", () => {
    const mirrored = ({ radii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm).reverse(), cornerRadii_mm: Float64Array.from(radii_mm).reverse() });
    const others = [{ from: at(3.7), to: at(3.9) }];
    const [front, rear] = [bandOf({ others })!, bandOf({ under: mirrored(RIBBED), params: { from: at(ZONE - 9), to: at(ZONE - 4) }, others: others.map(({ from, to }) => ({ from: 1 - to, to: 1 - from })) })!];
    expect(rear.band_mm).toEqual([expect.closeTo(ZONE - front.band_mm[1], 9), expect.closeTo(ZONE - front.band_mm[0], 9)]);
  });
});

describe("where a rib has no turns, each beside one that has", () => {
  it("without a thread in hand, with a material that is no thread or is not there, and with one whip.ts refuses", () => {
    expect(bandOf()).toBeDefined();
    const thin = { ...materials, thin: { ...materials[THREAD]!, thickness_mm: 1e-9 } } as MaterialLibrary;
    for (const asked of [{ thread: undefined }, { thread: "nothing" }, { thread: LIBRARY_FIBERS }, { thread: "thin", lib: thin }]) expect(bandOf(asked)).toBeUndefined();
  });

  it("with no room up to a bead or to the end of the zone", () => {
    const keepOut = (rear_mm: number): readonly KeepOut[] => [{ by: "bead", front: null, rear: at(rear_mm) }];
    expect(bandOf({ keepOuts: keepOut(EDGE - 3 * W - 1e-6) })).toBeDefined();
    expect(bandOf({ keepOuts: keepOut(EDGE - 3 * W + 1e-6) })).toBeUndefined();
    const ends = (to_mm: number) => bandOf({ under: surfaceWith([0, 9, 0.5]), params: { to: at(to_mm) } });
    expect(ends(9 * SAMPLE + 1e-6)).toBeDefined();
    expect(9 * SAMPLE - SAMPLE).toBeGreaterThan(3 * W);
    expect(ends(9 * SAMPLE - 1e-6)).toBeUndefined();
  });

  it("where the surface past its end stands higher than the wire does at that", () => {
    const beside = (radius_mm: number) => bandOf({ under: surfaceWith([4 - SAMPLE, 9, 0.6], [0, 4 - 2 * SAMPLE, radius_mm]) });
    expect(beside(0.6 + STANDS)).toBeDefined();
    expect(beside(0.6 + STANDS + 0.001)).toBeUndefined();
  });

  it("where it is so low that the wire is not down on it by the middle of the turns, 2 mm down for each along", () => {
    const middle_mm = 4 - (EDGE - 1.5 * W);
    const drop = (by_mm: number) => bandOf({ under: surfaceWith([4 - SAMPLE, 9, 0.3 + by_mm], [0, 4, 0.3]) });
    expect(drop(2 * middle_mm - 1e-6)).toBeDefined();
    expect(drop(2 * middle_mm + 1e-6)).toBeUndefined();
  });

  it("on a surface that is not round under them", () => {
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: RIBBED.radii_mm, cornerRadii_mm: RIBBED.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(bandOf({ under: flatAt(60) })).toBeDefined();
    expect(bandOf({ under: flatAt(84) })).toBeUndefined();
  });

  it("the runner builds such a rib all the same, as its generator makes it, and leaves what it always left: one that ends against the bead, and one that is wound before any thread", () => {
    const [bead, , base] = NYMPH.steps;
    const wound = (id: string, op: "fiber_wrap" | "rib_helix", from: number, to: number): Step =>
      op === "fiber_wrap" ? { id, op, params: { material: LIBRARY_FIBERS, from, to, turns: 8, profile: { type: "constant", r_mm: 0.6 } } } : { id, op, params: { ...ribParams(), from, to } };
    for (const [name, steps, to] of [
      // Seated behind the bead, which keeps the zone as far as station 0.2.
      ["against the bead", [bead!, base!, wound("body", "fiber_wrap", 0.8, 0.1), wound("rib", "rib_helix", 0.8, 0.1)], 51 / last],
      ["before any thread", [wound("body", "fiber_wrap", 0.8, 0.4), wound("rib", "rib_helix", 0.8, 0.4)], 0.4],
    ] as const) {
      const made = stackSteps(accepted(NYMPH.armature, [...steps]), hook, materials);
      const end = made.steps.at(-1)!;
      if (end.status !== "built" || end.kind !== "rib") throw new Error(`the rib ${name} is built`);
      expect(end, name).not.toHaveProperty("off");
      const { shell } = bodyOf(made.steps, "body");
      const plain = ribHelix({ ...ribParams(), from: 0.8, to }, hook, shell.over, 0, materials);
      expect(same(end.rib.geometry.positions, plain.geometry.positions), name).toBe(true);
      expect(end.rib.over, name).toEqual(plain.over);
      expect(made.surface, name).toEqual(plain.over);
      expect(end.rib.motion, name).not.toHaveProperty("ends");
    }
    // The same two with room, and with a thread, have them.
    const roomy = stackSteps(accepted(NYMPH.armature, [bead!, base!, wound("body", "fiber_wrap", 0.8, 0.4), wound("rib", "rib_helix", 0.8, 0.4)]), hook, materials).steps.at(-1)!;
    expect(roomy).toHaveProperty("off");
  });
});

describe("O7: what a rib's turns lie on", () => {
  /** The least room between the turns and the wire under them, asked at places all along the band and all the way round, and how many of those have both. */
  const roomOf = ({ level: { band_mm: [front, rear] }, rib, off }: ReturnType<typeof ribTied>) => {
    let [least, seen] = [Infinity, 0];
    for (let x = front + 0.003; x < rear; x += 0.0317) {
      // The wire ends this far round from under the hook, and is no wider than 60 degrees to either side.
      for (let aside = -60; aside < 60; aside += 1.9) {
        const degrees = 360 * rib.totalTurns + aside;
        const wire = reachOut(rib.geometry, x, degrees);
        if (wire === 0) continue;
        least = Math.min(least, reachOut(off.wrap.geometry, x, degrees) - wire);
        seen++;
      }
    }
    return { least, seen };
  };

  it("they are over the wire everywhere, wherever that ends round the hook, and however thick it is", () => {
    const lib = withWires({ thin: 0.09, thick: 0.4 });
    for (const params of [{}, { turns: 1 }, { turns: 5.25 }, { turns: 5.5 }, { turns: 5.9 }, { material: "thin" }, { material: "thick" }, { embed: 0 }, { embed: 1 }]) {
      const { least, seen } = roomOf(ribTied({ params, lib }));
      expect(seen, JSON.stringify(params)).toBeGreaterThan(50);
      expect(least, JSON.stringify(params)).toBeGreaterThan(0.002);
    }
  });

  it("nor does a wire slip through on a thick body, where a piece of a turn is long: thin ones and the library's, on a tube, wherever they end round it", () => {
    const [tube, lib] = [buildArmature(plasticTube, "15mm"), withWires({ thin: 0.05, fine: 0.09 })];
    const zone_mm = tube.tyingZone.length_mm;
    for (const [r_mm, material] of [[1.6, "thin"], [1.6, "fine"], [2.2, LIBRARY_WIRE], [2.8, "thin"], [2.8, LIBRARY_WIRE]] as const) {
      const under = { radii_mm: bareRadiusProfile(tube).radii_mm.map((_, i) => (i / last >= 0.4 ? r_mm : r_mm - 0.05)) };
      const surface: RadiusProfile = { ...under, cornerRadii_mm: Float64Array.from(under.radii_mm) };
      const wire = lib[material]!;
      if (wire.kind !== "wire") throw new Error("a rib is of wire");
      for (let turns = 4; turns < 5; turns += 0.0417) {
        const params: RibHelixParams = { material, from: 0.9, to: 0.4, turns, direction: "counter", embed: 0.3 };
        const level = ribBandAt(params, tube, surface, 0.7 * wire.diameter_mm, lib, THREAD, [], [])!;
        const rib = ribHelix(params, tube, surface, 0, lib, undefined, level);
        const off = tiedOver(level, rib, lib);
        const x = (level.band_mm[0] + level.band_mm[1]) / 2;
        // Across the end of the wire, which is as wide as this many degrees at the most.
        const wide = (wire.diameter_mm / 2 / r_mm) * (180 / Math.PI);
        let seen = 0;
        for (let aside = -wide; aside <= wide; aside += wide / 8) {
          const degrees = 360 * turns + aside;
          const out = reachOut(rib.geometry, x, degrees);
          if (out === 0) continue;
          seen++;
          expect(reachOut(off.wrap.geometry, x, degrees) - out, `${material} on ${r_mm} mm, ${turns.toFixed(2)} turns, ${(x / zone_mm).toFixed(2)}`).toBeGreaterThan(0.002);
        }
        expect(seen).toBeGreaterThan(8);
      }
    }
  }, 30_000);

  it("level on top, a thread's thickness over the surface, and drawn tight over the wire under the hook: straight from it to the surface, and no further out than that takes", () => {
    const under = surfaceWith([0, 9, 0.5]);
    const { level, rib, off } = ribTied({ under });
    const x = level.band_mm[0] + 1.5 * W;
    const reach = (degrees: number) => reachOut(off.wrap.geometry, x, degrees);
    const flat = (degrees: number) => reachOut(level.geometry, x, degrees);
    for (const degrees of [70, 90, 135, 180, -135, -90, -70]) expect(reach(degrees)).toBeCloseTo(flat(degrees), 9);
    expect(flat(180)).toBeCloseTo(0.5 + T, 2);
    // Straight down it is as far out as the wire there, and the thread: less what a turn falls to its edge, and the first lies lower than the last (whip.ts, K4 and K5).
    const lowest = reachOut(rib.geometry, x, 0);
    expect(lowest).toBeCloseTo(0.5 + STANDS, 3);
    expect(reach(0) - lowest).toBeGreaterThan(T / 4);
    expect(reach(0) - lowest).toBeLessThan(T + EPS);
    // Between the two it goes straight, in cross-section, square to the way it faces.
    const places = [18, 22, 26, 30].map((degrees) => [reach(degrees) * Math.cos((degrees * Math.PI) / 180), reach(degrees) * Math.sin((degrees * Math.PI) / 180)] as const);
    const ways = places.slice(1).map(([y, z], k) => Math.atan2(z - places[k]![1], y - places[k]![0]));
    for (const way of ways) expect(Math.abs(way - ways[0]!)).toBeLessThan(0.05);
  });

  it("only the turns' faces are lifted, straight out: their edges stay where they are along the hook, the feet of their walls on the surface, and their normals as long as they were and out from the hook", () => {
    const { level, off } = ribTied();
    const [was, now] = [level.geometry, off.wrap.geometry];
    expect([now.vertexCount, now.sectionCount, now.indices, now.u]).toEqual([was.vertexCount, was.sectionCount, was.indices, was.u]);
    let lifted = 0;
    let leaning = 0;
    for (let v = 0; v < now.vertexCount; v++) {
      const [a, b, n] = [vec(was.positions, v), vec(now.positions, v), vec(now.normals, v)];
      expect(b[0]).toBe(a[0]);
      expect(Math.hypot(...n)).toBeCloseTo(1, 5);
      const more = Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]);
      expect(more).toBeGreaterThan(-EPS);
      if (more <= EPS) continue;
      lifted++;
      // A section is the foot of a wall, four corners of the face and the foot of the other wall.
      expect([1, 2, 3, 4]).toContain(v % 6);
      expect(Math.abs(a[1] * b[2] - a[2] * b[1])).toBeLessThan(1e-6);
      expect(n[1] * b[1] + n[2] * b[2]).toBeGreaterThan(0);
      // Square to the way the thread goes there, from the section before to the one after, and leaning as far along the hook as it did.
      expect(n[0]).toBe(was.normals[3 * v]);
      if (v < 6 || v + 6 >= now.vertexCount) continue;
      const [before, after] = [vec(now.positions, v - 6), vec(now.positions, v + 6)];
      const way = [after[1] - before[1], after[2] - before[2]] as const;
      expect(Math.abs((n[1] * way[0] + n[2] * way[1]) / (Math.hypot(n[1], n[2]) * Math.hypot(...way)))).toBeLessThan(0.03);
      if (Math.abs(n[1] * b[2] - n[2] * b[1]) / (Math.hypot(n[1], n[2]) * Math.hypot(b[1], b[2])) > 0.3) leaning++;
    }
    expect(lifted).toBeGreaterThan(50);
    // Beside the wire the thread runs down from it at a slant, and it is lit so.
    expect(leaning).toBeGreaterThan(5);
    // The turns that were given are not written to.
    expect(same(was.positions, bandOf()!.geometry.positions)).toBe(true);
  });

  it("they are cut about twice as finely as a body's", () => {
    const rib = own.steps.find(({ step }) => step.id === "rib")!;
    if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the nymph's rib is built");
    const [body, turns] = [offOf(bodyOf(own.steps, "abdomen")).wrap.geometry, rib.off!.wrap.geometry];
    expect([body.segmentCount, turns.segmentCount, turns.indices.length / 3]).toEqual([72, 126, 1260]);
  });
});

describe("O8: what a rib's turns leave", () => {
  const rib = own.steps.find(({ step }) => step.id === "rib")!;
  if (rib.status !== "built" || rib.kind !== "rib" || !rib.off) throw new Error("the nymph's rib is tied off");
  const { wrap, over, top } = rib.off;
  const inside = Array.from({ length: PROFILE_SAMPLES }, (_, i) => i).filter((i) => i * SAMPLE > wrap.band_mm[0] && i * SAMPLE < wrap.band_mm[1]);

  it("on the nymph 0.755 mm under the hook and 0.65 on top, round, and that is the surface the rib leaves", () => {
    expect(inside.length).toBe(7);
    for (const i of inside) {
      expect(over.radii_mm[i]).toBeCloseTo(0.755, 3);
      expect(top.radii_mm[i]).toBeCloseTo(0.65, 9);
      expect([over.cornerRadii_mm[i], top.cornerRadii_mm[i]]).toEqual([over.radii_mm[i], top.radii_mm[i]]);
    }
    expect(rib.rib.over).toBe(over);
    expect(wrap.over).toBe(over);
  });

  it("over both the turns are nowhere higher, under the hook and on top", () => {
    for (let x = wrap.band_mm[0] + 0.01; x < wrap.band_mm[1]; x += 0.02) {
      expect(reachOut(wrap.geometry, x, 0)).toBeLessThan(profileRadiusAt(over, at(x)) + EPS);
      for (const degrees of [60, 90, 180, -90, -60]) expect(reachOut(wrap.geometry, x, degrees)).toBeLessThan(profileRadiusAt(top, at(x)) + EPS);
    }
  });

  it("where the wire ends on top of the hook or beside it there is one surface, as high all round as over that", () => {
    for (const [turns, isUnder] of [[4, true], [4.1, true], [4.2, false], [4.25, false], [4.5, false], [3.9, true]] as const) {
      const { off } = ribTied({ params: { turns } });
      expect(off.top === off.over, `${turns} turns`).toBe(!isUnder);
    }
  });

  it("the fibers under them go down with them, a body's in front of the rib's end too, on the way as well", () => {
    const [, , base] = NYMPH.steps;
    const wrapped = (id: string, from: number, to: number): Step => ({ id, op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from, to, turns: 8, profile: { type: "constant", r_mm: 0.6 } } });
    for (const bodies of [[wrapped("body", 0.9, 0.3)], [wrapped("body", 0.9, 0.6), wrapped("front", 0.6, 0.3)]]) {
      const { steps } = stackSteps(accepted(NYMPH.armature, [base!, ...bodies, { id: "rib", op: "rib_helix", params: { ...ribParams(), from: 0.9, to: 0.6 } }]), hook, materials);
      const end = steps.at(-1)!;
      if (end.status !== "built" || end.kind !== "rib" || !end.off) throw new Error("the rib is tied off");
      const { band_mm: [front, rear], level_mm } = end.off.wrap;
      expect(rear).toBeLessThan(0.6 * ZONE);
      const outermost = ({ barbs, barbules }: FiberBundle) => [barbs, barbules].reduce((most, { positions, radii_mm }) => radii_mm.reduce((high, r, p) => (positions[3 * p]! > front && positions[3 * p]! < rear ? Math.max(high, Math.hypot(positions[3 * p + 1]!, positions[3 * p + 2]!) + r) : high), most), 0);
      expect(end.presses.map(({ step }) => step)).toEqual(bodies.map((_, k) => k + 1));
      const under = end.presses.at(-1)!;
      expect(outermost(under.fibers)).toBeLessThanOrEqual(level_mm + EPS);
      expect(outermost(bodyOf(steps, bodies.at(-1)!.id).shell.fibers!)).toBeGreaterThan(level_mm + T);
    }
  });
});

describe("what the nymph's next steps wind over the end of its rib", () => {
  it.each(["14", "16"])("size %s: the turns that bind the wing case's fibers go over the rib's turns and its wire, and the thread that ties the herl in goes over all of those, under the hook and all round", (size) => {
    const { steps, zone_mm } = nymphWith(NYMPH_BEAD, size);
    const [rib, bunch, thorax] = ["rib", "wingcase_tiein", "thorax"].map((id) => steps.find(({ step }) => step.id === id)!) as [StepOutcome, StepOutcome, StepOutcome];
    if (rib.status !== "built" || rib.kind !== "rib" || !rib.off || bunch.status !== "built" || bunch.kind !== "tie_in" || thorax.status !== "built" || thorax.kind !== "shell") throw new Error("the nymph's rib, its bunch and its thorax are built");
    const layers = [rib.rib.geometry, rib.off.wrap.geometry, bunch.tieIn.wrap.geometry, thorax.ties!.hold!.wrap.geometry];
    const least = [Infinity, Infinity];
    let covered = 0;
    for (let x = rib.off.wrap.band_mm[0] - 0.02; x < 0.52 * zone_mm; x += 0.031) {
      for (let degrees = -180; degrees < 180; degrees += Math.abs(degrees) < 45 ? 3.1 : 11) {
        const [wire, own, bind, held] = layers.map((mesh) => reachOut(mesh, x, degrees)) as [number, number, number, number];
        const under = Math.max(wire, own);
        if (under === 0) continue;
        // Between two of its turns a bind shows what is under it.
        if (bind > 0) least[0] = Math.min(least[0]!, bind - under);
        if (held > 0) least[1] = Math.min(least[1]!, held - Math.max(under, bind));
        if (bind > 0 && wire > 0) covered++;
      }
    }
    expect(covered).toBeGreaterThan(40);
    expect(least[0]).toBeGreaterThan(0.02);
    expect(least[1]).toBeGreaterThan(0.003);
  });

  it.each(["14", "16"])("size %s: and so do the turns that bind a bunch on a fly with no lead, thin and thick, though there the wire stands out far more than on the nymph", (size) => {
    const g = buildArmature(nymph, size);
    for (const r_mm of [0.45, 0.8]) {
      for (const to of [0.4, 0.4625, 0.5625]) {
        const { steps } = stackSteps({ seed: 5, steps: [
          { id: "base", op: "thread_wrap", params: { material: THREAD, from: 0, to: 1, pitch_mm: 0.15 } },
          { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 1, to, turns: 8, profile: { type: "constant", r_mm } } },
          { id: "rib", op: "rib_helix", params: { material: LIBRARY_WIRE, from: 1, to, turns: 5, direction: "counter" } },
          { id: "bunch", op: "tie_in", params: { material: LIBRARY_FIBERS, station: to, count: 12 } },
        ] }, g, materials);
        const [rib, bunch] = [steps[2]!, steps[3]!];
        if (rib.status !== "built" || rib.kind !== "rib" || !rib.off || bunch.status !== "built" || bunch.kind !== "tie_in") throw new Error("the rib is tied off and the bunch tied in");
        let [least, seen] = [Infinity, 0];
        for (let x = rib.off.wrap.band_mm[0] + 0.004; x < rib.off.wrap.band_mm[1]; x += 0.02) {
          for (let degrees = -72; degrees <= 72; degrees += 4) {
            const [bind, own] = [reachOut(bunch.tieIn.wrap.geometry, x, degrees), reachOut(rib.off.wrap.geometry, x, degrees)];
            if (bind === 0 || own === 0) continue;
            seen++;
            least = Math.min(least, bind - own);
          }
        }
        expect(seen).toBeGreaterThan(100);
        expect(least, `a body of ${r_mm} mm to ${to}`).toBeGreaterThan(0.01);
      }
    }
  });
});

/**
 * The whip finish lies over the thorax's tie-off, behind the bead, and is not
 * moved by it. Its front edge and its level are given as they come out with a
 * thorax that is not tied off. The front edge is where the thread ends on the bead it
 * climbs, and that is where it would show: a whip finish that finds the bead's
 * own sample raised stops at its band's edge, 0.2 mm short. The last six are
 * beads that stand so little over what is beside them that a thread's thickness
 * more at that sample, which the thread led ahead would leave there, hides the
 * climb.
 *
 * Worked out again when the thread was laid under the thorax, with the step
 * runner made to leave the tie-off out: 0.03 mm of thread is under the herl
 * since, and the band's level is 0.0014 to 0.011 mm higher. Four of the last six
 * beads were let stand lower than that thread, and have a wider bore now.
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
    plain_2_8: { od_mm: 2.8, bore_mm: 1.2 },
    plain_2_9: { od_mm: 2.9, bore_mm: 1.2 },
    plain_3_0: { od_mm: 3, bore_mm: 1.2 },
    plain_3_2: { od_mm: 3.2, bore_mm: 1.2 },
  });
  it.each([
    { size: "14", bead: NYMPH_BEAD, front_mm: 2.07450986, level_mm: 1.11347772 },
    { size: "14", bead: LIBRARY_BEAD, front_mm: 2.29999995, level_mm: 1.12099479 },
    { size: "14", bead: "sunk_2_0", front_mm: 1.44313729, level_mm: 1.07983223 },
    { size: "14", bead: "sunk_2_5", front_mm: 1.84901965, level_mm: 1.09509266 },
    { size: "14", bead: "sunk_3_5", front_mm: 2.93137264, level_mm: 1.1488112 },
    { size: "14", bead: "plain_2_5", front_mm: 2.34509802, level_mm: 1.11531623 },
    { size: "14", bead: "plain_3_5", front_mm: 3.337255, level_mm: 1.16371391 },
    { size: "16", bead: NYMPH_BEAD, front_mm: 2.07529402, level_mm: 1.15347072 },
    { size: "16", bead: LIBRARY_BEAD, front_mm: 2.26745105, level_mm: 1.16488724 },
    { size: "16", bead: "sunk_2_5", front_mm: 1.84470594, level_mm: 1.14075273 },
    { size: "14", bead: "sunk_1_75", front_mm: 1.082353, level_mm: 1.06768353 },
    { size: "14", bead: "plain_3_0", front_mm: 2.52549028, level_mm: 1.13314178 },
    { size: "14", bead: "plain_3_2", front_mm: 2.75098038, level_mm: 1.14415608 },
    { size: "16", bead: "sunk_1_8", front_mm: 1.15294123, level_mm: 1.09910877 },
    { size: "16", bead: "plain_2_8", front_mm: 2.30588245, level_mm: 1.16726549 },
    { size: "16", bead: "plain_2_9", front_mm: 2.42117643, level_mm: 1.17459807 },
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
