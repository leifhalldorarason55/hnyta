/**
 * Building only from a change on: restack, which takes an earlier build and
 * starts from the first step that differs (stack.ts).
 *
 * What it gives is compared with a build from nothing, by the plain fields and
 * by a hash of everything each step's outcome holds, for every kind of edit at
 * every step of the patterns in `content` and of two made-up ones. That a step
 * is not built again is seen by its outcome, which is the same object, and by
 * the calls: the generators are wrapped so that each call is written down.
 */
import { createHash } from "node:crypto";
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it, vi } from "vitest";
import type { ArmatureGeometry, SteppedPattern, StepOutcome } from "../src/index";

const { calls, noted } = vi.hoisted(() => {
  const calls: string[] = [];
  /** A generator that writes its name down when it is called. */
  const noted = <F extends (...args: never[]) => unknown>(make: F): F =>
    ((...args) => {
      calls.push(make.name);
      return make(...args);
    }) as F;
  return { calls, noted };
});
vi.mock("../src/bead", async (original) => {
  const actual = await original<typeof import("../src/bead")>();
  return { ...actual, bead: noted(actual.bead) };
});
vi.mock("../src/wrap", async (original) => {
  const actual = await original<typeof import("../src/wrap")>();
  return { ...actual, threadWrap: noted(actual.threadWrap) };
});
vi.mock("../src/wire", async (original) => {
  const actual = await original<typeof import("../src/wire")>();
  return { ...actual, wireWrap: noted(actual.wireWrap) };
});
vi.mock("../src/tail", async (original) => {
  const actual = await original<typeof import("../src/tail")>();
  return { ...actual, tailTieIn: noted(actual.tailTieIn) };
});
vi.mock("../src/tiein", async (original) => {
  const actual = await original<typeof import("../src/tiein")>();
  return { ...actual, tieIn: noted(actual.tieIn) };
});
vi.mock("../src/wiretie", async (original) => {
  const actual = await original<typeof import("../src/wiretie")>();
  return { ...actual, wireTieIn: noted(actual.wireTieIn) };
});
vi.mock("../src/shell", async (original) => {
  const actual = await original<typeof import("../src/shell")>();
  return { ...actual, fiberWrap: noted(actual.fiberWrap), herlWrap: noted(actual.herlWrap) };
});
vi.mock("../src/rib", async (original) => {
  const actual = await original<typeof import("../src/rib")>();
  return { ...actual, ribHelix: noted(actual.ribHelix) };
});
vi.mock("../src/wingcase", async (original) => {
  const actual = await original<typeof import("../src/wingcase")>();
  return { ...actual, wingCase: noted(actual.wingCase) };
});
vi.mock("../src/whip", async (original) => {
  const actual = await original<typeof import("../src/whip")>();
  return { ...actual, whipFinish: noted(actual.whipFinish) };
});
vi.mock("../src/cement", async (original) => {
  const actual = await original<typeof import("../src/cement")>();
  return { ...actual, headCement: noted(actual.headCement) };
});

const { buildArmature, HOOK_SHAPE_PLACEHOLDERS, profileRadiusAt, restack, stackSteps } = await import("../src/index");
const { written } = await import("../src/written");
const { library, LIBRARY_CEMENT, LIBRARY_WIRE, materials: libraryMaterials, nymph, NYMPH_BEAD, NYMPH_FROM_TIPS, patterns, plasticTube, withBeads, withFibers } = await import("./fixtures");

/** The library's materials, and a second cement: another one is all of its own that a head_cement step can be given. */
const materials: MaterialLibrary = { ...libraryMaterials, other_cement: { ...libraryMaterials[LIBRARY_CEMENT]!, label: { en: "Test cement" } } };

/** What a build is made from. */
interface Tying {
  readonly pattern: { readonly seed: number; readonly steps: Step[] };
  readonly geometry: ArmatureGeometry;
  readonly materials: MaterialLibrary;
}
const build = ({ pattern, geometry, materials }: Tying): SteppedPattern => stackSteps(pattern, geometry, materials);
const rebuild = (before: SteppedPattern, { pattern, geometry, materials }: Tying): SteppedPattern => restack(before, pattern, geometry, materials);
/** The names of the generators that something calls, in order. */
const callsOf = (make: () => unknown): string[] => {
  calls.length = 0;
  make();
  return [...calls];
};

/** Everything a value holds, as one hash: every buffer by its kind and its bytes, and every field by its name, one that is absent apart from one that is undefined. */
function print(value: unknown): string {
  const hash = createHash("sha256");
  const add = (inner: unknown): void => {
    if (ArrayBuffer.isView(inner)) {
      hash.update(`${inner.constructor.name} ${inner.byteLength}:`).update(new Uint8Array(inner.buffer, inner.byteOffset, inner.byteLength));
    } else if (inner !== null && typeof inner === "object") {
      const fields = Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1));
      hash.update(`${Array.isArray(inner) ? "list" : "fields"} ${fields.length}:`);
      for (const [name, field] of fields) {
        hash.update(`${JSON.stringify(name)}=`);
        add(field);
      }
    } else {
      hash.update(`${typeof inner} ${Object.is(inner, -0) ? "-0" : typeof inner === "string" ? JSON.stringify(inner) : String(inner)};`);
    }
  };
  add(value);
  return hash.digest("hex");
}

/** An outcome without its step and without its results: the plain fields. */
const plain = (outcome: StepOutcome) => ({
  step: outcome.step.id,
  status: outcome.status,
  ...("kind" in outcome && { kind: outcome.kind }),
  ...("reason" in outcome && { reason: outcome.reason }),
  ...("seated" in outcome && { seated: outcome.seated }),
  ...("push_mm" in outcome && { push_mm: outcome.push_mm }),
  ...("takes" in outcome && { takes: outcome.takes }),
  ...("folds" in outcome && { folds: outcome.folds }),
  ...("holds" in outcome && { holds: outcome.holds }),
  ...("on" in outcome && { on: outcome.on }),
  ...("presses" in outcome && { presses: outcome.presses.map(({ step }) => step) }),
});
/** All of a build, in a form whose differences are short: the plain fields, and a hash of each outcome, of what every step was built from and left, and of the surface. */
const outline = ({ steps, surface, keepOuts, kept }: SteppedPattern) => ({ steps: steps.map((outcome) => ({ ...plain(outcome), all: print(outcome) })), surface: print(surface), keepOuts, kept: print(kept) });
/** What a step made, without the step itself. */
const resultOf = ({ step: _step, ...made }: StepOutcome): string => print(made);

const nymphs = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
const step = (id: string): Step => nymphs.steps.find((candidate) => candidate.id === id)!;
/** A step with some of its params changed. The schema has not seen it. */
const withParams = (of: Step, params: object): Step => ({ ...of, params: { ...of.params, ...params } }) as Step;
const NYMPH: Tying = { pattern: nymphs, geometry: buildArmature(nymph, "14"), materials };

/** The patterns that are edited: those in `content`, and two made-up ones. */
const TYINGS: readonly (Tying & { readonly name: string })[] = [
  ...patterns.map((pattern) => ({ name: pattern.id, pattern, geometry: buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials })),
  {
    name: "steps that are refused or not built among others",
    pattern: {
      seed: 7,
      steps: [
        step("bead"),
        { id: "collar", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.3, turns: 3 } },
        step("weight"),
        { id: "under", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.02, to: 0.1 } },
        step("base"),
        { id: "tinsel", op: "tie_in", params: { material: "tinsel_oval_gold_small", station: 0.9 } },
        { id: "waits", op: "wing_case", params: { tieIn: "tinsel", from: 0.4, to: 0.1 } },
        step("wingcase_tiein"),
        step("wingcase"),
        { ...step("wingcase"), id: "again" },
        step("whip"),
        { ...step("whip"), id: "whip_2" },
        // The second whip finish lies over the first.
        step("cement"),
        { id: "cement_2", op: "head_cement", params: { material: LIBRARY_CEMENT, on: "whip_2" } },
      ],
    },
    geometry: buildArmature(nymph, "14"),
    materials,
  },
  {
    name: "two beads on a tube with three coils, and two ribs over one body",
    pattern: {
      seed: 11,
      steps: [
        { id: "rear", op: "bead", params: { material: "wide", station: 0.6 } },
        { id: "front", op: "bead", params: { material: "wide", station: 0.05 } },
        { id: "coil", op: "wire_wrap", params: { material: LIBRARY_WIRE, from: 0.5, to: 0.65 } },
        { id: "coil_2", op: "wire_wrap", params: { material: LIBRARY_WIRE, from: 0.1, to: 0.3 } },
        // Into the rear bead from its other side: that bead holds the first coil, so this one rests against it.
        { id: "coil_3", op: "wire_wrap", params: { material: LIBRARY_WIRE, from: 0.9, to: 0.7 } },
        { id: "thread", op: "thread_wrap", params: { material: "thread_8_0_red", from: 0.3, to: 0.62 } },
        { id: "tail", op: "tail_tie_in", params: { material: "smooth", station: 0.5, count: 6, length: { mm: 10 } } },
        { id: "wire", op: "tie_in", params: { material: LIBRARY_WIRE, station: 0.5, tagTo: 0.4 } },
        { id: "body", op: "fiber_wrap", params: { material: "smooth", from: 0.5, to: 0.1, turns: 4, profile: { type: "constant", r_mm: 2.2 } } },
        { id: "rib", op: "rib_helix", params: { material: LIBRARY_WIRE, from: 0.5, to: 0.35, turns: 3 } },
        { id: "rib_2", op: "rib_helix", params: { material: LIBRARY_WIRE, from: 0.5, to: 0.35, turns: 2, direction: "counter" } },
        { id: "head", op: "whip_finish", params: { station: 0.65, material: "thread_8_0_black" } },
      ],
    },
    geometry: buildArmature(plasticTube, "25mm"),
    materials: { ...withBeads({ wide: { od_mm: 5, bore_mm: 4.2 } }), ...withFibers({ smooth: {} }) },
  },
];

/** Another armature with the same tying zone and the same radius: a hook whose bend is drawn with other arcs, or a tube with the other cross-section. */
const alikeInItsZone = (geometry: ArmatureGeometry): ArmatureGeometry =>
  geometry.kind === "tube"
    ? { ...geometry, crossSection: geometry.crossSection === "hex" ? "round" : "hex" }
    : buildArmature(nymph, "14", { ...HOOK_SHAPE_PLACEHOLDERS, bends: { ...HOOK_SHAPE_PLACEHOLDERS.bends, round: { firstArc_deg: 90, radiusRatio: 1.2 } } });

/** The step with one of its stations, or the only one, moved a little. A head cement, which has none, is given another cement. */
function nudged(of: Step): Step {
  if (of.op === "head_cement") return withParams(of, { material: "other_cement" });
  const params = of.params as { readonly from?: number; readonly to?: number; readonly station?: number };
  const field = params.station !== undefined ? "station" : "to";
  const at = params[field]!;
  return withParams(of, { [field]: at > 0.5 ? at - 0.03 : at + 0.03 });
}
/** The step with a name in it that nothing has, so that its generator refuses it, where it has one. */
const lost = (of: Step): Step => withParams(of, of.op === "wing_case" ? { tieIn: "no_such_step" } : { material: "no_such_material" });
const ADDED: Step = { id: "added", op: "thread_wrap", params: { material: "thread_8_0_red", from: 0.45, to: 0.35, layers: 2 } };

type Edit = (steps: readonly Step[], at: number) => Step[];
const swap = (by: (of: Step) => Step): Edit => (steps, at) => steps.map((of, index) => (index === at ? by(of) : of));
/** Every kind of edit of one step. */
const EDITS: readonly { readonly name: string; readonly edit: Edit }[] = [
  { name: "changed", edit: swap(nudged) },
  { name: "refused", edit: swap(lost) },
  { name: "given another id", edit: swap((of) => ({ ...of, id: `${of.id}_b` })) },
  { name: "given another text", edit: swap((of) => ({ ...of, text: { en: "Another text." } })) },
  { name: "taken out", edit: (steps, at) => steps.filter((_, index) => index !== at) },
  { name: "moved to the end", edit: (steps, at) => [...steps.filter((_, index) => index !== at), steps[at]!] },
  { name: "moved to the front", edit: (steps, at) => [steps[at]!, ...steps.filter((_, index) => index !== at)] },
  { name: "given a new one before it", edit: (steps, at) => [...steps.slice(0, at), ADDED, ...steps.slice(at)] },
];
const edited = (tying: Tying, steps: Step[]): Tying => ({ ...tying, pattern: { ...tying.pattern, steps } });

describe.each(TYINGS)("$name", (tying) => {
  const before = build(tying);
  const { steps } = tying.pattern;

  it.each(EDITS)("every step $name in turn: the same as from nothing, and the same as before when it is taken back", ({ edit }) => {
    steps.forEach((_, at) => {
      const now = edited(tying, edit(steps, at));
      const after = rebuild(before, now);
      expect(outline(after), `step ${at}`).toEqual(outline(build(now)));
      after.steps.forEach((outcome, index) => expect(outcome.step).toBe(now.pattern.steps[index]));
    });
    // Taken back, from a build that is itself a rebuild. One step stands for all: the way back is an edit like any other.
    const at = Math.floor(steps.length / 2);
    expect(outline(rebuild(rebuild(before, edited(tying, edit(steps, at))), tying))).toEqual(outline(before));
  });

  it("a new one after the last, all of them taken out, and all of them put in", () => {
    const longer = edited(tying, [...steps, ADDED]);
    expect(outline(rebuild(before, longer))).toEqual(outline(build(longer)));
    const none = edited(tying, []);
    const empty = rebuild(before, none);
    expect(outline(empty)).toEqual(outline(build(none)));
    expect(outline(rebuild(empty, tying))).toEqual(outline(before));
  });

  it("another seed, another size, another armature and another library: the same as from nothing", () => {
    const [name, material] = Object.entries(tying.materials).find(([id]) => id === LIBRARY_WIRE)!;
    const others: Tying[] = [
      { ...tying, pattern: { ...tying.pattern, seed: tying.pattern.seed + 1 } },
      { ...tying, geometry: buildArmature(nymph, "16") },
      { ...tying, geometry: buildArmature(plasticTube, "15mm") },
      { ...tying, geometry: alikeInItsZone(tying.geometry) },
      { ...tying, materials: { ...tying.materials, [name]: { ...material, diameter_mm: 0.1 } as typeof material } },
    ];
    expect(others[3]!.geometry).toMatchObject({ tyingZone: tying.geometry.tyingZone, bareRadius_mm: tying.geometry.bareRadius_mm });
    expect(print(others[3]!.geometry)).not.toBe(print(tying.geometry));
    for (const now of others) {
      const after = rebuild(before, now);
      expect(outline(after)).toEqual(outline(build(now)));
      for (const outcome of after.steps) expect(before.steps).not.toContain(outcome);
      expect(outline(rebuild(after, tying))).toEqual(outline(before));
    }
  });

  it("the steps before a change are the earlier build's own, and no generator is called for them", () => {
    steps.forEach((_, at) => {
      const now = edited(tying, swap(nudged)(steps, at));
      const already = callsOf(() => build(edited(tying, steps.slice(0, at)))).length;
      const all = callsOf(() => build(now));
      let after = before;
      expect(callsOf(() => (after = rebuild(before, now)))).toEqual(all.slice(already));
      after.steps.forEach((outcome, index) => {
        if (index < at) expect(outcome).toBe(before.steps[index]);
        else expect(before.steps).not.toContain(outcome);
      });
      // The edit is one that shows: what the step made is not what it was.
      if (before.steps[at]!.status === "built") expect(resultOf(after.steps[at]!), `step ${at}`).not.toBe(resultOf(before.steps[at]!));
    });
  });

  it("nothing that changed: every outcome is the earlier build's own, and no generator is called", () => {
    let after = before;
    expect(callsOf(() => (after = rebuild(before, tying)))).toEqual([]);
    after.steps.forEach((outcome, index) => expect(outcome).toBe(before.steps[index]));
    expect(outline(after)).toEqual(outline(before));
  });

  it("another text for every step, and none: nothing is built again, and the outcomes have the new steps", () => {
    for (const text of [{ en: "Another text.", is: "Annar texti." }, undefined]) {
      const now = edited(tying, steps.map(({ text: _text, ...of }) => (text ? { ...of, text } : of) as Step));
      let after = before;
      expect(callsOf(() => (after = rebuild(before, now)))).toEqual([]);
      after.steps.forEach((outcome, index) => {
        const { step: carried, ...made } = outcome;
        const { step: _was, ...earlier } = before.steps[index]!;
        expect(carried).toBe(now.pattern.steps[index]);
        // The results are the very objects, one for one.
        expect(Object.keys(made)).toEqual(Object.keys(earlier));
        for (const [name, result] of Object.entries(made)) expect(result, name).toBe(earlier[name as keyof typeof earlier]);
      });
      expect(outline(after)).toEqual(outline(build(now)));
    }
  });
});

type Built<K> = Extract<StepOutcome, { readonly status: "built"; readonly kind: K }>;
/** The outcome of the nymph's step by this id, which is built and of this kind. */
function builtOf<K extends Built<string>["kind"]>({ steps }: SteppedPattern, id: string, kind: K): Built<K> {
  const outcome = steps.find((candidate) => candidate.step.id === id);
  if (outcome?.status !== "built" || outcome.kind !== kind) throw new Error(`${id} is not a built ${kind}`);
  return outcome as Built<K>;
}

describe("what a change reaches on the nymph", () => {
  const before = build(NYMPH);
  const change = (id: string, params: object): Tying => edited(NYMPH, nymphs.steps.map((of) => (of.id === id ? withParams(of, params) : of)));

  it("a bead further back seats every later layer that rests against it anew, also a thorax that goes right up to it (fromTips.ts)", () => {
    const upToBead: Tying = { ...NYMPH, pattern: NYMPH_FROM_TIPS };
    const before = build(upToBead);
    const after = rebuild(before, edited(upToBead, upToBead.pattern.steps.map((of) => (of.id === "bead" ? withParams(of, { station: 0.05 }) : of))));
    const edge = (of: SteppedPattern) => of.keepOuts[0]!.rear!;
    expect(edge(after)).toBeGreaterThan(edge(before) + 0.03);
    for (const [id, kind] of [["thorax", "shell"], ["wingcase", "wing_case"]] as const) {
      expect(builtOf(before, id, kind).seated).toEqual([{ field: "to", asked: 0.1, at: edge(before), against: "bead", by: "bead" }]);
      expect(builtOf(after, id, kind).seated).toEqual([{ field: "to", asked: 0.1, at: edge(after), against: "bead", by: "bead" }]);
    }
    expect(builtOf(before, "whip", "whip").whip.span.from).toBe(edge(before));
    expect(builtOf(after, "whip", "whip").whip.span.from).toBe(edge(after));
    // The coil of lead goes with it into the bore.
    const into = (of: SteppedPattern) => builtOf(of, "weight", "wire").seated![0]!;
    expect(into(after)).toMatchObject({ field: "to", against: "bore", by: "bead" });
    expect(into(after).at).toBeGreaterThan(into(before).at + 0.03);
  });

  it("a bead further back takes the thread that goes into its hole along, and also moves a bunch that is bound by its middle, which leaves room for two turns behind it, the thorax that ends behind its tips, the wing case of its butts and the whip finish", () => {
    const after = rebuild(before, change("bead", { station: 0.03 }));
    const edge = after.keepOuts[0]!.rear!;
    const moved = after.steps.slice(7).map((outcome) => (outcome.status === "built" && "seated" in outcome ? outcome.seated!.map(({ field, at }) => [outcome.step.id, field, at]) : []));
    expect(before.steps.slice(7).flatMap((outcome) => (outcome.status === "built" && "seated" in outcome ? [outcome.step.id] : []))).toEqual(["thorax_base", "wingcase", "whip"]);
    // As far into the hole as before.
    const hole = expect.closeTo(builtOf(before, "thorax_base", "thread").seated![0]!.at + edge - before.keepOuts[0]!.rear!, 2);
    const tips = expect.closeTo(edge + 0.24 / 11.5, 9);
    expect(moved.flat()).toEqual([["thorax_base", "from", hole], ["wingcase_tiein", "station", tips], ["thorax", "to", edge], ["thorax", "to", tips], ["wingcase", "to", edge], ["whip", "station", expect.closeTo(edge + (4 * 0.12) / 11.5, 9)]]);
    expect(outline(after)).toEqual(outline(build(change("bead", { station: 0.03 }))));
  });

  it("a thicker abdomen leaves a higher surface, and what is wound or tied in over it lies higher", () => {
    const now = change("abdomen", { profile: { type: "linear", r0_mm: 0.6, r1_mm: 1.0 } });
    const after = rebuild(before, now);
    const at = nymphs.steps.findIndex(({ id }) => id === "abdomen");
    expect(after.steps.slice(0, at).every((outcome, index) => outcome === before.steps[index])).toBe(true);
    const higher = (now: { readonly radii_mm: Float64Array }, was: { readonly radii_mm: Float64Array }, station: number) => profileRadiusAt(now, station) - profileRadiusAt(was, station);
    expect(higher(builtOf(after, "abdomen", "shell").shell.over, builtOf(before, "abdomen", "shell").shell.over, 0.7)).toBeCloseTo(0.289, 3);
    expect(higher(builtOf(after, "rib", "rib").rib.over, builtOf(before, "rib", "rib").rib.over, 0.7)).toBeGreaterThan(0.1);
    expect(higher(after.surface, before.surface, 0.7)).toBeGreaterThan(0.1);
    // The whip finish is clear of the abdomen, and its turns are where they were. The rib took the same wire, which was tied in before.
    expect(builtOf(after, "whip", "whip").whip.span).toEqual(builtOf(before, "whip", "whip").whip.span);
    expect(builtOf(after, "rib", "rib").takes).toBe(4);
  });

  it("an abdomen that ends elsewhere takes the turns that tie the rib off with it, and another thread in hand goes on the rib too", () => {
    // The nymph with a rib that goes to the end of the abdomen and no further.
    const upTo = (to: number): Tying => edited(NYMPH, nymphs.steps.map((of) => (of.id === "abdomen" || of.id === "rib" ? ({ ...of, params: { ...of.params, to: of.id === "rib" ? 0.48 : to } } as Step) : of)));
    const now = upTo(0.46);
    const short = rebuild(before, upTo(0.48));
    const after = rebuild(short, now);
    const [was, is] = [short, after].map((of) => ({ own: builtOf(of, "abdomen", "shell").ties!.off!.wrap.span, rib: builtOf(of, "rib", "rib").off!.wrap.span })) as [{ own: { from: number; to: number }; rib: { from: number; to: number } }, { own: { from: number; to: number }; rib: { from: number; to: number } }];
    // As far in front of the abdomen's own as they were, by as much as those have moved, or a sample of the surface more or less.
    expect(is.own.from).toBeLessThan(was.own.from - 0.015);
    expect(Math.abs(is.rib.to - was.rib.to - (is.own.from - was.own.from))).toBeLessThan(1.01 / 255);
    expect(builtOf(after, "rib", "rib").step.params).toEqual(builtOf(short, "rib", "rib").step.params);
    expect(outline(after)).toEqual(outline(build(now)));
    const black = change("base", { material: "thread_8_0_black" });
    const dark = rebuild(before, black);
    expect(builtOf(dark, "rib", "rib").off!.wrap.material).toBe("thread_8_0_black");
    expect(outline(dark)).toEqual(outline(build(black)));
  });

  it("a change that builds, one that is refused, and back again", () => {
    // Fewer turns of lead: the coil is built again, and all after it.
    const looser = change("weight", { turns: 8 });
    const built = rebuild(before, looser);
    expect(builtOf(built, "weight", "wire").wrap.totalTurns).toBe(8);
    expect(built.steps.every(({ status }) => status === "built")).toBe(true);
    expect(outline(built)).toEqual(outline(build(looser)));
    // Lead that lies wholly under the bead is refused, and what comes after is built on the bare hook.
    const under = change("weight", { from: 0.19 });
    const refused = rebuild(built, under);
    expect(plain(refused.steps[1]!)).toEqual({ step: "weight", status: "refused", reason: expect.stringMatching(/^from 0\.19 to 0\.08 lies under the bead "bead"/) });
    expect(refused.steps.filter(({ status }) => status === "built")).toHaveLength(12);
    expect(outline(refused)).toEqual(outline(build(under)));
    // Back again: the bead has been the same object all along.
    const back = rebuild(refused, NYMPH);
    expect(outline(back)).toEqual(outline(before));
    for (const each of [built, refused, back]) expect(each.steps[0]).toBe(before.steps[0]);
  });

  it("a tail that says how far forward it is bound, and one that says so elsewhere: it is built again, and all that lies on it", () => {
    let before = build(NYMPH);
    for (const tagTo of [0.55, undefined, 0.45, 0.6]) {
      const now = change("tail", { tagTo });
      const after = rebuild(before, now);
      expect(outline(after)).toEqual(outline(build(now)));
      // Too short a fiber for the third.
      expect(after.steps[3]!.status, `${tagTo}`).toBe(tagTo === 0.45 ? "refused" : "built");
      expect(after.steps.slice(0, 3).every((outcome, i) => outcome === before.steps[i])).toBe(true);
      expect(resultOf(after.steps[3]!)).not.toBe(resultOf(before.steps[3]!));
      before = after;
    }
  });

  it("a wire whose thread is left elsewhere: it is built again, and all that lies on it", () => {
    let before = build(NYMPH);
    for (const threadTo of [undefined, 0.7, 0.4, 0.87]) {
      const now = change("rib_tiein", { threadTo });
      const after = rebuild(before, now);
      expect(outline(after)).toEqual(outline(build(now)));
      // In front of the wire's end is not on the wire.
      expect(after.steps[4]!.status, `${threadTo}`).toBe(threadTo === 0.4 ? "refused" : "built");
      expect(after.steps.slice(0, 4).every((outcome, i) => outcome === before.steps[i])).toBe(true);
      expect(resultOf(after.steps[4]!)).not.toBe(resultOf(before.steps[4]!));
      before = after;
    }
    expect(before.steps.map(resultOf)).toEqual(build(NYMPH).steps.map(resultOf));
  });

  it("an abdomen of another number of fibers is built again on the same shell, and so is all after it", () => {
    let was = build(change("abdomen", { count: 5, twistFibers: false }));
    const at = nymphs.steps.findIndex((of) => of.id === "abdomen");
    for (const count of [8, 12]) {
      const now = change("abdomen", { count, twistFibers: false });
      const after = rebuild(was, now);
      expect(outline(after)).toEqual(outline(build(now)));
      expect(after.steps.map((outcome, i) => outcome === was.steps[i])).toEqual(nymphs.steps.map((_, i) => i < at));
      expect(builtOf(after, "abdomen", "shell").shell.fibers!.barbs.fiberCount).toBe(count);
      was = after;
    }
  });

  it.each(["abdomen", "thorax"])("the %s, wound the other way round, is built again on the same shell, and so is all after it", (id) => {
    const [standard, counter] = [change(id, { direction: "standard" }), change(id, { direction: "counter" })];
    const at = nymphs.steps.findIndex((of) => of.id === id);
    const was = build(standard);
    const after = rebuild(was, counter);
    expect(outline(after)).toEqual(outline(build(counter)));
    expect(after.steps.map((outcome, i) => outcome === was.steps[i])).toEqual(nymphs.steps.map((_, i) => i < at));
    const [one, other] = [builtOf(was, id, "shell").shell, builtOf(after, id, "shell").shell];
    expect([one.sense, other.sense, print(other.geometry) === print(one.geometry), print(other.fibers) === print(one.fibers)]).toEqual([1, -1, true, false]);
    expect(outline(rebuild(after, standard))).toEqual(outline(was));
  });

  it("another operation with the same id and the same params is another step", () => {
    const now = edited(NYMPH, nymphs.steps.map((of) => (of.id === "rib" ? ({ ...of, op: "hackle_palmer" } as Step) : of)));
    const after = rebuild(before, now);
    expect(after.steps[6]).toEqual({ status: "not_built", step: now.pattern.steps[6] });
    expect(outline(after)).toEqual(outline(build(now)));
  });

  it("a field that the schema does not have yet is a difference too: the step is built again, and all after it", () => {
    const now = edited(NYMPH, nymphs.steps.map((of) => (of.id === "rib" ? Object.assign({}, of, { hand: "left" }) : of)));
    expect(rebuild(before, now).steps.map((outcome, index) => outcome === before.steps[index])).toEqual(nymphs.steps.map((_, index) => index < 6));
  });

  it("a wing case is built, waits or is refused by what becomes of the bunch it folds, though its own step is as it was", () => {
    const wing = (tying: Tying) => rebuild(before, tying).steps[nymphs.steps.findIndex(({ id }) => id === "wingcase")]!;
    expect(wing(change("wingcase_tiein", { count: 14 }))).toMatchObject({ status: "built", folds: nymphs.steps.findIndex(({ id }) => id === "wingcase_tiein") });
    expect(wing(change("wingcase_tiein", { count: 8 }))).toMatchObject({ status: "refused", reason: expect.stringContaining("8") });
    expect(wing(change("wingcase_tiein", { material: "tinsel_oval_gold_small" }))).toMatchObject({ status: "not_built" });
    expect(wing(change("wingcase_tiein", { material: LIBRARY_WIRE, count: undefined }))).toMatchObject({ status: "refused", reason: expect.stringContaining("ties in a wire") });
  });

  it("a head cement is built again where its whip finish is wound with other turns, and refused where it names another step, though nothing else is", () => {
    const wetted = (of: SteppedPattern) => builtOf(of, "cement", "cement");
    const more = rebuild(before, change("whip", { turns: 6 }));
    expect(wetted(more).step).toBe(wetted(before).step);
    // It starts where the first turn does: six of them reach on to the thorax's edge and lie level with that, so the first climbs the bead a little further.
    const frontOf = (of: SteppedPattern) => builtOf(of, "whip", "whip").whip.geometry.positions.filter((_, i) => i % 3 === 0).reduce((least, x) => Math.min(least, x), Infinity) / 11.5;
    for (const of of [before, more]) expect(wetted(of).cement.span.from).toBeCloseTo(frontOf(of), 9);
    expect(wetted(more).cement.span.to).toBeGreaterThan(wetted(before).cement.span.to + 0.02);
    const now = change("cement", { on: "wingcase" });
    let after = before;
    expect(callsOf(() => (after = rebuild(before, now)))).toEqual([]);
    expect(plain(after.steps.at(-1)!)).toEqual({ step: "cement", status: "refused", reason: expect.stringContaining('the step "wingcase" is a wing_case') });
    expect(outline(after)).toEqual(outline(build(now)));
  });

  it("twenty edits, each on the build before: the last is what a build from nothing is, and holds no more than one", () => {
    const wasBuilt = [before];
    for (let k = 0; k < 20; k++) wasBuilt.push(rebuild(wasBuilt[k]!, k % 5 === 4 ? change("rib", { turns: 5 + k / 10 }) : change("whip", { turns: 1 + (k % 6) })));
    const now = change("whip", { turns: 3 });
    const last = rebuild(wasBuilt[20]!, now);
    const fresh = build(now);
    expect(outline(last)).toEqual(outline(fresh));
    /** Every object that can be reached from a value. */
    const reached = (value: unknown, found = new Set<unknown>()): Set<unknown> => {
      if (value === null || typeof value !== "object" || found.has(value)) return found;
      found.add(value);
      if (!ArrayBuffer.isView(value)) for (const inner of Object.values(value)) reached(inner, found);
      return found;
    };
    const held = reached(last);
    expect(held.size).toBe(reached(fresh).size);
    for (const earlier of wasBuilt) {
      for (const own of [earlier, earlier.steps, earlier.kept, earlier.steps[10]]) expect(held.has(own)).toBe(false);
    }
  });
});

describe("what a caller may do with what it gave", () => {
  /** A copy with the keys of every object in the opposite order. */
  const turned = <T>(value: T): T => {
    if (value === null || typeof value !== "object" || ArrayBuffer.isView(value)) return value;
    if (Array.isArray(value)) return value.map(turned) as T;
    return Object.fromEntries(Object.entries(value).reverse().map(([key, inner]) => [key, turned(inner)])) as T;
  };
  const copied = (tying: Tying): Tying => structuredClone({ pattern: { seed: tying.pattern.seed, steps: tying.pattern.steps }, geometry: tying.geometry, materials: tying.materials });

  it("give new objects that are equal, their keys in any order: nothing is built again", () => {
    const before = build(NYMPH);
    for (const now of [copied(NYMPH), turned(copied(NYMPH))]) {
      let after = before;
      expect(callsOf(() => (after = rebuild(before, now)))).toEqual([]);
      after.steps.forEach((outcome, index) => expect(outcome.step).toBe(now.pattern.steps[index]));
      expect(outline(after)).toEqual(outline(build(now)));
    }
  });

  it("change what it gave before in place: the change is seen", () => {
    const own = copied(NYMPH);
    const { pattern, geometry, materials } = own as { pattern: { seed: number; steps: Step[] }; geometry: ArmatureGeometry; materials: MaterialLibrary };
    let before = build(own);
    const bead = before.steps[0]!;
    const inPlace: readonly (() => unknown)[] = [
      () => Object.assign(pattern.steps[5]!.params, { turns: 6 }),
      () => Object.assign((pattern.steps[5]!.params as { profile: object }).profile, { r1_mm: 0.9 }),
      () => pattern.steps.splice(3, 1),
      () => pattern.steps.push(structuredClone(ADDED)),
      () => pattern.steps.reverse(),
      () => (pattern.seed = 5),
      () => Object.assign(materials[NYMPH_BEAD]!, { od_mm: 2.6 }),
      () => Object.assign(geometry, buildArmature(nymph, "16")),
    ];
    inPlace.forEach((change, k) => {
      change();
      const after = rebuild(before, own);
      expect(outline(after), `change ${k}`).toEqual(outline(build(own)));
      if (k < 4) expect(after.steps[0]).toBe(bead);
      before = after;
    });
  });

  it("set a field to undefined, or leave it out: the same as from nothing, also where the two are not alike", () => {
    const before = build(NYMPH);
    const change = (id: string, params: object): Tying => edited(NYMPH, nymphs.steps.map((of) => (of.id === id ? withParams(of, params) : of)));
    // Most fields that are undefined are as good as absent.
    const cleared = change("wingcase", { arch: undefined });
    const { arch: _arch, ...without } = step("wingcase").params as { arch?: number };
    const absent = edited(NYMPH, nymphs.steps.map((of) => (of.id === "wingcase" ? ({ ...of, params: without } as Step) : of)));
    const after = rebuild(before, cleared);
    expect(outline(after)).toEqual(outline(build(cleared)));
    const again = rebuild(after, absent);
    expect(outline(again)).toEqual(outline(build(absent)));
    expect(resultOf(again.steps[9]!)).toBe(resultOf(after.steps[9]!));
    // A length is read by the name of the field it has, though, and one with `mm` in it has no other. The schema refuses this one.
    const both = change("tail", { length: { mm: undefined, ratio: 0.78 } });
    const odd = rebuild(before, both);
    expect(outline(odd)).toEqual(outline(build(both)));
    expect(resultOf(odd.steps[3]!)).not.toBe(resultOf(before.steps[3]!));
  });

  it("go back to the earlier build: a later one has written to nothing in it", () => {
    const freeze = <T>(value: T): T => {
      if (value === null || typeof value !== "object" || ArrayBuffer.isView(value) || Object.isFrozen(value)) return value;
      Object.freeze(value);
      Object.values(value).forEach(freeze);
      return value;
    };
    const own = copied(NYMPH);
    // Frozen all the way down, so that a write to a field throws. A buffer cannot be frozen, and is compared.
    const before = freeze(build(own));
    const was = outline(before);
    own.pattern.steps.forEach((_, at) => {
      rebuild(rebuild(before, edited(own, swap(nudged)(own.pattern.steps, at))), own);
    });
    expect(outline(before)).toEqual(was);
  });
});

describe("what a step is built from, written out", () => {
  it.each([
    { name: "keys in another order, at any depth", a: { from: 1, profile: { type: "bulb", rMax_mm: 1 } }, b: { profile: { rMax_mm: 1, type: "bulb" }, from: 1 } },
    { name: "a typed array and the list of its numbers", a: Float64Array.of(0.1, 2), b: [0.1, 2] },
    { name: "1 and 1.0", a: 1, b: 1.0 },
  ])("is one text for $name", ({ a, b }) => {
    expect(written(a)).toBe(written(b));
  });

  it.each([
    { name: "a number and the next one after it", a: 0.1 + 0.2, b: 0.3 },
    { name: "0 and -0", a: 0, b: -0 },
    { name: "a number and a string", a: 2, b: "2" },
    { name: "a number and a bigint", a: 2, b: 2n },
    { name: "NaN, which JSON has no text for, and null", a: NaN, b: null },
    { name: "Infinity and null", a: Infinity, b: null },
    { name: "a field that is undefined and one that is absent", a: { turns: undefined }, b: {} },
    { name: "a field that is undefined and another that is", a: { turns: undefined }, b: { layers: undefined } },
    { name: "undefined and the string", a: [undefined], b: ["undefined"] },
    { name: "entries in another order", a: [1, 2], b: [2, 1] },
    { name: "one list and two", a: [[1, 2]], b: [[1], [2]] },
    { name: "an empty list and an empty object", a: [], b: {} },
    { name: "a string with the marks of a list in it", a: ['a","b'], b: ["a", "b"] },
    { name: "a key with the marks of a field in it", a: { 'a":1,"b': 2 }, b: { a: 1, b: 2 } },
  ])("is two texts for $name", ({ a, b }) => {
    expect(written(a)).not.toBe(written(b));
  });
});
