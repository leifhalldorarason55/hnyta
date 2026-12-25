/**
 * The nymph's instructions, held to what is built: every number in a step's
 * text, in English and in Icelandic, is the number the step runner makes, the
 * material a text names is the library's, and a text of several lines is shown
 * as a list. A test that changes the pattern does so in a copy of its own.
 */
import { BIND_TURNS, buildArmature, COLLAR_TURNS, frameAt, frameAtStation, stackSteps, threadsInHand, TIE_OFF_TURNS, type StepOutcome } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern, resolveText, type Step } from "@hnyta/schema";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { timelineOf } from "../src/play";
import { StepNow, StepText } from "../src/StepText";
import { actionsOf, madeWith, type StepLines } from "../src/steps";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const LOCALES = ["en", "is"] as const;

/** The nymph as the step runner builds it, from a copy of its file that `change` may have altered first. */
function build(change?: (step: (id: string) => { params: Record<string, unknown> }) => void, json: unknown = nymphJson) {
  const raw = structuredClone(json) as { steps: { id: string; params: Record<string, unknown> }[] };
  change?.((id) => raw.steps.find((step) => step.id === id)!);
  const pattern = Pattern.parse(raw);
  const geometry = buildArmature(armatures[pattern.armature.model]!, pattern.armature.size);
  const outcomes = stackSteps(pattern, geometry, materials).steps;
  return { pattern, outcomes, geometry, zone_mm: geometry.tyingZone.length_mm };
}

type Built = Extract<StepOutcome, { status: "built" }>;
/** A step's outcome, held to be built and of this kind. */
function built<K extends Built["kind"]>(outcomes: readonly StepOutcome[], id: string, kind: K): Extract<Built, { kind: K }> {
  const outcome = outcomes.find((one) => one.step.id === id);
  if (outcome?.status !== "built" || outcome.kind !== kind) throw new Error(`${id} is not a built ${kind}`);
  return outcome as Extract<Built, { kind: K }>;
}

/** Every number written in digits in a text, in its order, a decimal comma read as a point: "8/0" is an 8 and a 0. */
const numbersIn = (text: string): readonly number[] => [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map(([digits]) => Number(digits.replace(",", ".")));

/** A leg's tip ends this far out to its side at least, in millimetres. A fiber that is cut at the thread ends over the hook. */
const LEG_OUT_MM = 2;

/** How many of a wing case's fibers end as legs on the tier's side, which is toward -Z, and how many on the far side. */
function legsOf({ starts, positions, fiberCount }: { starts: ArrayLike<number>; positions: ArrayLike<number>; fiberCount: number }): readonly [number, number] {
  const tips = Array.from({ length: fiberCount }, (_, fiber) => positions[3 * (starts[fiber + 1]! - 1) + 2]!);
  return [tips.filter((z) => z < -LEG_OUT_MM).length, tips.filter((z) => z > LEG_OUT_MM).length];
}

/**
 * The numbers the nymph's texts give, step by step and in the order the texts
 * give them, read from a build. Both languages tell a step's actions in the
 * same order, so one list holds both.
 */
function numbersOf({ outcomes }: ReturnType<typeof build>): Readonly<Record<string, readonly number[]>> {
  const size = (id: string, field: "od_mm" | "diameter_mm"): number => (materials[id] as unknown as Record<string, number>)[field]!;
  const [bead, lead, base, tail] = [built(outcomes, "bead", "bead"), built(outcomes, "weight", "wire"), built(outcomes, "base", "thread"), built(outcomes, "tail", "tail")];
  const [abdomen, rib, bunch, thorax] = [built(outcomes, "abdomen", "shell"), built(outcomes, "rib", "rib"), built(outcomes, "wingcase_tiein", "tie_in"), built(outcomes, "thorax", "shell")];
  const [wing, whip, wire, cover] = [built(outcomes, "wingcase", "wing_case"), built(outcomes, "whip", "whip"), built(outcomes, "rib_tiein", "wire_tie_in"), built(outcomes, "thorax_base", "thread")];
  /** A body's fibers or herls, the turns that tie them in, the open turns that take the thread ahead, the body's own turns, and the turns that tie it off. */
  const body = ({ shell, ties }: typeof abdomen) => ({ strands: ties!.hold!.fibers.fiberCount, bind: ties!.hold!.bindTurns, ahead: ties!.hold!.wrap.totalTurns - ties!.hold!.bindTurns, turns: shell.totalTurns, off: ties!.off!.wrap.totalTurns });
  const [back, front] = [body(abdomen), body(thorax)];
  const [near, far] = legsOf(wing.wingCase.fibers.barbs);
  return {
    bead: [size(bead.bead.material, "od_mm")],
    // A tier counts the whole turns of the coil. The build has a little more than ten.
    weight: [size(lead.wrap.material, "diameter_mm"), Math.round(lead.wrap.totalTurns)],
    // The thread's size is in its label. The build's base is a little less than 7 whole turns, and 7 cross its loose end.
    base: [...numbersIn(resolveText(materials[base.wrap.material]!.label, "en", "en")), Math.round(base.wrap.totalTurns)],
    // The turns that bind it along the shank are many, and the text says about how many.
    tail: [tail.tail.fibers.barbs.fiberCount, Math.round(tail.tail.wrap.totalTurns)],
    // The open turns that go forward over the wire, and about how many come back.
    rib_tiein: [wire.tieIn.outTurns!, Math.round(wire.tieIn.wrap.totalTurns - wire.tieIn.outTurns!)],
    abdomen: [back.strands, back.bind, back.ahead, back.turns, back.off],
    rib: [rib.ahead!.totalTurns, rib.rib.totalTurns, rib.off!.wrap.totalTurns],
    // The open turns to the bead, and about how many close ones come back.
    thorax_base: [cover.ahead!.totalTurns, Math.round(cover.wrap.totalTurns)],
    wingcase_tiein: [bunch.tieIn.fibers.barbs.fiberCount, bunch.tieIn.wrap.totalTurns],
    thorax: [front.strands, front.bind, front.ahead, front.strands, front.turns, front.off],
    wingcase: [wing.wingCase.fibers.barbs.fiberCount, wing.wingCase.wrap.totalTurns, near, far],
    whip: [whip.whip.totalTurns],
    // One drop.
    cement: [1],
  };
}

/** The numbers in the texts of the nymph's file, step by step, in one language. */
const written = (locale: (typeof LOCALES)[number]): Readonly<Record<string, readonly number[]>> =>
  Object.fromEntries(Pattern.parse(nymphJson).steps.map((step) => [step.id, numbersIn(step.text![locale]!)]));

describe("a step's text as its actions", () => {
  it("is one action for each line that has words in it, in the text's order", () => {
    expect(actionsOf("Cut 8 fibers.\nLay them on top.\nBind them down.")).toEqual(["Cut 8 fibers.", "Lay them on top.", "Bind them down."]);
    expect(actionsOf("  Cut 8 fibers. \r\n\n \nLay them on top.\n")).toEqual(["Cut 8 fibers.", "Lay them on top."]);
  });

  it("is one action for a text of one line, however many sentences it has, and none for a text with no words", () => {
    expect(actionsOf("Tie in the hackle. Trim it.")).toEqual(["Tie in the hackle. Trim it."]);
    expect(actionsOf("")).toEqual([]);
    expect(actionsOf(" \n ")).toEqual([]);
  });

  it("is shown as a numbered list where there are several, as it is where there is one, and not at all where there is none", () => {
    const shown = (actions: readonly string[]) => renderToStaticMarkup(createElement(StepText, { actions }));
    expect(shown(["Cut 8 fibers.", "Lay them on top."])).toBe("<ol><li>Cut 8 fibers.</li><li>Lay them on top.</li></ol>");
    expect(shown(["Tie in the hackle. Trim it."])).toBe("<p>Tie in the hackle. Trim it.</p>");
    expect(shown([])).toBe("");
    // The nymph's steps are lists, and the Red Frances's texts, of one line each, are as they were.
    for (const locale of LOCALES) {
      for (const { text } of Pattern.parse(nymphJson).steps) expect(shown(actionsOf(text![locale]!))).toMatch(/^<ol>(<li>[^<]+<\/li>){4,}<\/ol>$/);
      for (const { text } of Pattern.parse(francesJson).steps) expect(shown(actionsOf(resolveText(text!, locale, "en")))).toMatch(/^<p>[^<]+<\/p>$/);
    }
  });
});

describe("one step's lines in the cell of the step being tied", () => {
  const line: StepLines = { step: 5, place: "Step 6 of 12: Fiber wrap", material: "Material: Pheasant tail fibers, natural", actions: ["Cut 15 more fibers.", "Lay their tips against the shank."] };
  const shown = (props: Partial<Parameters<typeof StepNow>[0]> = {}) => renderToStaticMarkup(createElement(StepNow, { line, current: true, scrolls: false, label: "Instruction", ...props }));
  const TEXT = '<div class="text" data-step="5"><ol><li>Cut 15 more fibers.</li><li>Lay their tips against the shank.</li></ol></div>';
  const MARK = '<span class="more" aria-hidden="true"></span>';

  it("are its place, what it is made with on a line of its own, its text as a list, and the mark's place under the text, hidden from a screen reader", () => {
    expect(shown()).toBe(`<div><p class="place">Step 6 of 12: Fiber wrap</p><p class="with">Material: Pheasant tail fibers, natural</p>${TEXT}${MARK}</div>`);
  });

  it("are kept invisible while another step is tied", () => {
    expect(shown({ current: false })).toMatch(/^<div class="off"><p class="place">/);
    expect(shown({ current: false, scrolls: true })).toContain(TEXT);
  });

  it("have a line for the steps before it that are not drawn, no line for a material it has none of, and neither text nor mark where it has no text", () => {
    expect(shown({ line: { ...line, gap: "Steps 2 to 5 are not drawn yet." } })).toContain('</p><p class="gap">Steps 2 to 5 are not drawn yet.</p><div class="text"');
    const bare: StepLines = { step: 5, place: "Step 6 of 12: Fiber wrap", actions: [] };
    expect(shown({ line: bare })).toBe('<div><p class="place">Step 6 of 12: Fiber wrap</p></div>');
    expect(shown({ line: { ...bare, actions: ["Tie in the hackle. Trim it."] } })).toBe(`<div><p class="place">Step 6 of 12: Fiber wrap</p><div class="text" data-step="5"><p>Tie in the hackle. Trim it.</p></div>${MARK}</div>`);
  });

  it("let the text take the focus, name it, and tell which keys it uses, only while it is the step being tied and taller than its room", () => {
    expect(shown({ scrolls: true })).toContain('<div class="text" data-step="5" tabindex="0" role="group" aria-label="Instruction" data-keys="instruction"><ol>');
    for (const props of [{ scrolls: false }, { current: false, scrolls: true }]) {
      expect(shown(props)).not.toContain("tabindex");
      expect(shown(props)).not.toContain("data-keys");
      expect(shown(props)).not.toContain("role=");
    }
  });
});

describe("the material a step is made with", () => {
  it("is the one it names, for every kind of step, and for a wing case its bunch's and for a whip finish the thread in hand", () => {
    const { outcomes } = build();
    expect(outcomes.map((outcome) => [outcome.status === "built" && outcome.kind, madeWith(outcome, materials)])).toEqual([
      ["bead", "tungsten_bead_copper_2_8"],
      ["wire", "lead_wire_0_38"],
      ["thread", "thread_8_0_dark_brown"],
      ["tail", "pt_fibers_natural"],
      ["wire_tie_in", "copper_wire_small"],
      ["shell", "pt_fibers_natural"],
      ["rib", "copper_wire_small"],
      ["thread", "thread_8_0_dark_brown"],
      ["tie_in", "pt_fibers_natural"],
      ["shell", "peacock_herl"],
      ["wing_case", "pt_fibers_natural"],
      ["whip", "thread_8_0_dark_brown"],
      ["cement", "head_cement_clear"],
    ]);
    // Neither of the two names one itself.
    expect(outcomes.filter(({ step }) => !("material" in step.params)).map(({ step }) => step.op)).toEqual(["wing_case", "whip_finish"]);
  });

  it("follows the thread in hand and the bunch that is folded, and is none for a step that is not drawn or that the library does not know", () => {
    const red = build((step) => { step("base").params.material = "thread_8_0_red"; step("thorax_base").params.material = "thread_8_0_red"; }).outcomes;
    expect(madeWith(red[11]!, materials)).toBe("thread_8_0_red");
    const frances = build(undefined, francesJson).outcomes;
    expect(frances.map((outcome) => [outcome.status, madeWith(outcome, materials)])).toEqual([["built", "thread_8_0_red"], ...Array(7).fill(["not_built", undefined]), ["built", "thread_8_0_red"]]);
    const hackle: Step = { id: "hackle", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.3, turns: 3 } };
    expect(madeWith({ status: "not_built", step: hackle }, materials)).toBeUndefined();
    expect(madeWith(build().outcomes[0]!, {})).toBeUndefined();
  });
});

describe("the numbers in the nymph's texts", () => {
  it("are the numbers the build makes, step by step, in English and in Icelandic", () => {
    const made = numbersOf(build());
    expect(made).toEqual({
      bead: [2.8],
      weight: [0.38, 10],
      base: [8, 0, 7],
      tail: [8, 30],
      rib_tiein: [6, 13],
      abdomen: [8, 10, 6, 9, 3],
      rib: [1, 6, 3],
      thorax_base: [2, 29],
      wingcase_tiein: [12, 5],
      thorax: [3, 5, 3, 3, 4, 3],
      wingcase: [12, 2, 6, 6],
      whip: [4],
      cement: [1],
    });
    for (const locale of LOCALES) expect(written(locale)).toEqual(made);
    // The three runs of thread that are too long to be counted off are given as about so many.
    const ABOUT = { en: "about", is: "um það bil" } as const;
    for (const locale of LOCALES) {
      const said = nymphJson.steps.flatMap((step) => [...step.text[locale].matchAll(new RegExp(`${ABOUT[locale]} (\\d+)`, "g"))].map((found) => [step.id, Number(found[1])]));
      expect(said, locale).toEqual([["tail", 30], ["rib_tiein", 13], ["thorax_base", 29]]);
    }
  });

  it("are, for what ties a material in, off or down, the geometry package's own counts", () => {
    const made = numbersOf(build());
    expect([made.wingcase_tiein![1], made.thorax![1]]).toEqual(Array(2).fill(BIND_TURNS));
    expect([made.abdomen![4], made.rib![2], made.thorax![5]]).toEqual(Array(3).fill(TIE_OFF_TURNS));
    expect(made.wingcase![1]).toBe(COLLAR_TURNS);
  });

  it("no longer agree with a build whose pattern says another number: each text is held by the step it tells", () => {
    /** The steps whose texts no longer agree with the build of a changed copy, and what that build makes of the first of them. */
    const disagrees = (change: Parameters<typeof build>[0]) => {
      const made = numbersOf(build(change));
      const steps = Object.keys(made).filter((id) => LOCALES.some((locale) => JSON.stringify(written(locale)[id]) !== JSON.stringify(made[id])));
      return [steps, made[steps[0]!]];
    };
    expect(disagrees(() => {})).toEqual([[], undefined]);
    expect(disagrees((step) => (step("weight").params.from = 0.45))).toEqual([["weight"], [0.38, 9]]);
    expect(disagrees((step) => (step("tail").params.count = 6))).toEqual([["tail"], [6, 30]]);
    // The thread hangs where the base ends, so the tail's turns begin further back too.
    expect(disagrees((step) => (step("base").params.to = 0.65))).toEqual([["base", "tail"], [8, 0, 10]]);
    // Tied in from further back the wire's thread has less far to go out.
    expect(disagrees((step) => (step("rib_tiein").params.tagTo = 0.7))).toEqual([["rib_tiein"], [3, 6]]);
    // Left further forward the thread has less far to come home.
    expect(disagrees((step) => (step("rib_tiein").params.threadTo = 0.8))[0]).toContain("rib_tiein");
    expect(disagrees((step) => (step("thorax_base").params.pitch_mm = 0.14))).toEqual([["thorax_base"], [2, 25]]);
    expect(disagrees((step) => (step("abdomen").params.turns = 7))[0]).toContain("abdomen");
    expect(disagrees((step) => (step("abdomen").params.count = 7))).toEqual([["abdomen"], [7, 10, 6, 9, 3]]);
    expect(disagrees((step) => (step("rib").params.turns = 5))).toEqual([["rib"], [1, 5, 3]]);
    // The wing case folds every fiber of its bunch, so its own text is held by the bunch too.
    expect(disagrees((step) => (step("wingcase_tiein").params.count = 14))).toEqual([["wingcase_tiein", "wingcase"], [14, 5]]);
    expect(disagrees((step) => (step("thorax").params.strands = 4))).toEqual([["thorax"], [4, 5, 3, 4, 4, 3]]);
    expect(disagrees((step) => (step("thorax").params.turns = 5))).toEqual([["thorax"], [3, 5, 3, 3, 5, 3]]);
    expect(disagrees((step) => (step("wingcase").params.legsFromTips = 4))).toEqual([["wingcase"], [12, 2, 4, 4]]);
    expect(disagrees((step) => (step("whip").params.turns = 5))).toEqual([["whip"], [5]]);
    expect(disagrees((step) => (step("bead").params.material = "tungsten_bead_copper_3_0"))[0]).toContain("bead");
  });

  it("are, where a text gives a length in words, the build's too: the tail is two thirds of the shank, and the wing case's fibers stand about a shank's length behind their turns", () => {
    const tailShare = (made: ReturnType<typeof build>) => built(made.outcomes, "tail", "tail").tail.length_mm / made.zone_mm;
    const text = Pattern.parse(nymphJson).steps[3]!.text!;
    expect([text.en, text.is]).toEqual([expect.stringContaining("two thirds of the length of the shank"), expect.stringContaining("tvo þriðju af lengd leggsins")]);
    expect(Math.abs(tailShare(build()) - 2 / 3)).toBeLessThan(0.02);
    expect(Math.abs(tailShare(build((step) => (step("tail").params.length = { ratio: 0.5 }))) - 2 / 3)).toBeGreaterThan(0.1);

    const made = build();
    const { fibers, span } = built(made.outcomes, "wingcase_tiein", "tie_in").tieIn;
    const { starts, positions, fiberCount } = fibers.barbs;
    const free = Array.from({ length: fiberCount }, (_, fiber) => {
      let length = 0;
      for (let p = starts[fiber]! + 1; p < starts[fiber + 1]!; p++) length += Math.hypot(positions[3 * p]! - positions[3 * p - 3]!, positions[3 * p + 1]! - positions[3 * p - 2]!, positions[3 * p + 2]! - positions[3 * p - 1]!);
      return (length - Math.abs(span.to - span.from) * made.zone_mm) / made.zone_mm;
    });
    expect(Math.min(...free)).toBeGreaterThan(0.85);
    expect(Math.max(...free)).toBeLessThan(1.05);
    const bunch = Pattern.parse(nymphJson).steps[8]!.text!;
    expect([bunch.en, bunch.is]).toEqual([expect.stringContaining("about as long as the shank"), expect.stringContaining("um það bil jafnlangar leggnum")]);
  });
});

describe("the lead in the nymph's texts", () => {
  it("is held a little behind the middle of the shank, wound forward to the bead, nipped off at both ends and then pushed into it, as the build has it", () => {
    const { pattern, outcomes, zone_mm } = build();
    const [bead, { wrap, push_mm }] = [built(outcomes, "bead", "bead"), built(outcomes, "weight", "wire")];
    const { positions, sides, sectionCount } = wrap.geometry;
    const middleAt = (section: number): number => (positions[3 * sides * section]! + positions[3 * (sides * section + sides / 2)]!) / 2 + push_mm;
    // Where it is wound, before it is pushed: from there to there, along the shank from the eye.
    const [starts, ends] = [middleAt(0) / zone_mm, middleAt(sectionCount - 1) - bead.bead.span.to * zone_mm];
    expect(starts).toBeGreaterThan(0.52);
    expect(starts).toBeLessThan(0.6);
    // It ends at the bead, by half its own thickness, and goes on into it.
    expect(ends).toBeGreaterThan(0);
    expect(ends).toBeLessThan(0.38);
    expect(wrap.span.from).toBeLessThan(bead.bead.span.to);
    expect(timelineOf(outcomes).parts[1]!.stretches.map(({ move }) => move)).toEqual(["wind", "nip", "push"]);
    const { en, is } = pattern.steps[1]!.text!;
    expect(actionsOf(en!).map((line) => line.split(" ")[0])).toEqual(["Hold", "Wind", "Nip", "Push"]);
    for (const words of ["a little behind the middle of the shank", "forward to the bead", "at both ends of the coil", "into the wide hole of the bead"]) expect(en).toContain(words);
    for (const words of ["aðeins aftan við miðjan legginn", "fram að kúlunni", "við báða enda vafninganna", "inn í stærra gatið á kúlunni"]) expect(is).toContain(words);
  });
});

describe("the end of the rib in the nymph's texts", () => {
  /** What step 7 says of it, in its order: it ends under the hook, goes straight on over the abdomen's turns, is tied down in front of those, and is broken off at the thread. */
  const SAYS = {
    en: ["Go on past the abdomen and the turns that hold it, onto the lead, to where the thread hangs.", "End under the hook", "Tie it down on the lead", "in small circles until it breaks off at the thread"],
    is: ["Haltu áfram fram fyrir afturbúkinn og vafningana sem halda honum, upp á blýið, þangað sem tvinninn hangir.", "Endaðu undir önglinum", "Hnýttu hann niður á blýið", "í litla hringi þar til hann brotnar af við tvinnann"],
  } as const;

  it("is where the build has it: under the hook, straight on over the turns that tie the abdomen off, under three more right in front of them, and cut off flush with those", () => {
    const { pattern, outcomes, zone_mm } = build();
    const text = pattern.steps.find(({ id }) => id === "rib")!.text!;
    for (const locale of LOCALES) {
      const places = SAYS[locale].map((words) => text[locale]!.indexOf(words));
      expect(places.every((place, i) => place > (places[i - 1] ?? -1)), locale).toBe(true);
    }
    const { rib, off } = built(outcomes, "rib", "rib");
    const abdomen = built(outcomes, "abdomen", "shell");
    const [holds, ties] = [abdomen.ties!.off!.wrap.band_mm, off!.wrap.band_mm];
    const line = Array.from(rib.motion.gone, (_, k) => [0, 1, 2].map((axis) => rib.motion.middles_mm[3 * k + axis]!) as [number, number, number]);
    const past = line.filter(([x]) => x <= rib.span.from * zone_mm + 1e-6);
    // All of it past the abdomen lies straight under the shank, and it goes past the abdomen's turns and its own.
    for (const [, y, z] of past) expect([y < 0, Math.abs(z) < 1e-6]).toEqual([true, true]);
    // It is tied down on the lead, where the thread waits, clear in front of the turns that hold the abdomen.
    expect(line[0]![0]).toBeGreaterThan(holds[1]);
    expect(holds[0] - ties[1]).toBeGreaterThan(0.36);
    expect(ties[0] - line.at(-1)![0]).toBeGreaterThan(0);
    expect(ties[0] - line.at(-1)![0]).toBeLessThan(0.02);
  });
});

describe("where the nymph's texts let the thread hang", () => {
  const HANGS = { en: /[^.]*\b(?:thread|it) hang\b[^.]*\./gi, is: /[^.]*\b(?:tvinnann|hann) hanga\b[^.]*\./gi } as const;
  /** For each step that says so, the places it says, in its order, as what the build has there: in millimetres from the front end of the shank. */
  const placesOf = (made: ReturnType<typeof build>): Readonly<Record<string, readonly (readonly [least: number, most: number])[]>> => {
    const lead_mm = built(made.outcomes, "weight", "wire").wrap.span.to * made.zone_mm;
    const bead_mm = built(made.outcomes, "bead", "bead").bead.span.to * made.zone_mm;
    const [abdomen_mm, thorax_mm] = ["abdomen", "thorax"].map((id) => built(made.outcomes, id, "shell").shell.span.to * made.zone_mm) as [number, number];
    expect(abdomen_mm).toBeCloseTo(made.zone_mm, 6);
    const bend = [made.zone_mm - 0.15, made.zone_mm] as const;
    const behindBead = [bead_mm, bead_mm + 0.4] as const;
    // The turns that tie the abdomen off lie on the lead, right in front of it.
    const [own_mm] = built(made.outcomes, "abdomen", "shell").ties!.off!.wrap.band_mm;
    // The base is about as long as three turns of the lead, which are 0.38 mm thick: from two of them to four.
    const base = [lead_mm + 2 * 0.38, lead_mm + 4 * 0.38] as const;
    // Above the point of the hook, whose tip looks forward.
    const wire = made.geometry.paths[made.geometry.tyingZone.path]!;
    const point_mm = frameAt(wire, wire.length_mm).position[0] - frameAtStation(made.geometry, 0).position[0];
    // On the lead: a little more than two lengths of the bead behind the eye, and then two.
    const [overTwo, two] = [[2 * bead_mm, 2.4 * bead_mm], [1.8 * bead_mm, 2.2 * bead_mm]] as const;
    // Just on to the abdomen, whose own turns are 0.36 mm wide and end beside its front edge.
    const onAbdomen = [own_mm + 0.36, own_mm + 0.8] as const;
    return { base: [base], tail: [bend], rib_tiein: [[point_mm, point_mm + 1.2]], abdomen: [overTwo, overTwo], rib: [two, two], thorax_base: [onAbdomen], wingcase_tiein: [[thorax_mm - 0.1, thorax_mm + 0.1]], thorax: [behindBead, behindBead], wingcase: [behindBead] };
  };

  it("it hangs in the build, in the same places and the same order, and no step says so in which it does not", () => {
    const made = build();
    const [hand] = threadsInHand(made.outcomes, made.geometry, materials);
    const places = placesOf(made);
    made.pattern.steps.forEach((step, index) => {
      const hangs = hand!.pieces.filter((piece) => piece.step === index && ["ahead", "rest"].includes(piece.kind)).map(({ line }) => line[line.length - 3]!);
      const said = places[step.id] ?? [];
      // A step may let it hang more often than its text says. The base for the thorax goes to the bead and back at once, and its text says only where it stops.
      const from = step.id === "thorax_base" ? hangs.length - 1 : 0;
      said.forEach(([least, most], n) => {
        expect(hangs[from + n], `${step.id}, the ${n + 1}. time`).toBeGreaterThan(least);
        expect(hangs[from + n], `${step.id}, the ${n + 1}. time`).toBeLessThan(most);
      });
      for (const locale of LOCALES) expect((step.text![locale]!.match(HANGS[locale]) ?? []).length, `${step.id}, ${locale}`).toBe(said.length);
    });
    // Every step from the one that starts the thread to the one before its cut says where to leave it.
    expect(Object.keys(places)).toEqual(made.pattern.steps.slice(2, 11).map(({ id }) => id));
    const rib = made.pattern.steps.find(({ id }) => id === "rib")!.text!;
    expect([rib.en, rib.is]).toEqual([expect.stringContaining("two lengths of the bead behind the eye"), expect.stringContaining("tvær kúlulengdir eru að auganu")]);
  });
});

describe("the ways round in the nymph's texts", () => {
  /** The words that say which way a material goes round: the thread's way, which is away from the tier over the top, or the other. */
  const WAY = {
    en: { away: "away from you over the top", same: "the same way round as the", other: "the other way round: up the far side and toward you over the top" },
    is: { away: "yfir legginn frá þér", same: /eins og blývírinn|í sömu átt og tvinninn/, other: "í öfuga átt: upp fjærhliðina og yfir búkinn til þín" },
  } as const;
  /** Which of those words each step's text has. A step that winds nothing round has none. */
  const SAYS: Readonly<Record<string, readonly (keyof typeof WAY.en)[]>> = { weight: ["away"], base: ["away", "same"], abdomen: ["other"], rib: ["same"], thorax: ["other"] };

  it("are the build's: the lead, the thread and the rib go round the thread's way, and the fibers and the herls the other way", () => {
    const { pattern, outcomes } = build();
    for (const locale of LOCALES) {
      for (const step of pattern.steps) {
        const says = (Object.keys(WAY[locale]) as (keyof typeof WAY.en)[]).filter((way) => step.text![locale]!.search(WAY[locale][way]) >= 0);
        expect(says, `${step.id}, ${locale}`).toEqual(SAYS[step.id] ?? []);
      }
    }
    // The lead goes forward and the thread's first turns go back: they share the way round and not the direction, so the text does not say that they do.
    expect(pattern.steps.find(({ id }) => id === "base")!.text!.is).not.toContain("í sömu átt");
    // These are the steps whose way the pattern sets. The build winds the rib as the thread, against the fibers, and the herls as those.
    expect(pattern.steps.filter((step) => "direction" in step.params).map((step) => [step.id, (step.params as { direction?: string }).direction])).toEqual([["abdomen", "counter"], ["rib", "standard"], ["thorax", "counter"]]);
    const waysOf = (of: typeof outcomes) => [built(of, "abdomen", "shell").shell.sense, built(of, "rib", "rib").rib.motion.sense, built(of, "thorax", "shell").shell.sense];
    expect(waysOf(outcomes)).toEqual([-1, 1, -1]);
    // Wound the other way, none would be what its text tells any longer.
    expect(waysOf(build((step) => { step("abdomen").params.direction = "standard"; step("rib").params.direction = "counter"; step("thorax").params.direction = "standard"; }).outcomes)).toEqual([1, -1, 1]);
  });

  it("are the build's for the bead too: its small hole is at the front, which goes on first, and its wide hole faces the bend", () => {
    const { pattern, outcomes } = build();
    const { bore, slide } = built(outcomes, "bead", "bead").bead;
    // The bore from the front of the bead to its rear: it opens toward the rear.
    expect(bore[0]!.radius_mm).toBeLessThan(bore[bore.length - 1]!.radius_mm);
    expect(bore[0]!.station).toBeLessThan(bore[bore.length - 1]!.station);
    // It comes on from behind the bend and stops at the eye, so its front leads.
    expect(slide.from_mm).toBeGreaterThan(slide.to_mm);
    const text = pattern.steps[0]!.text!;
    expect(text.en).toContain("small hole first");
    expect(text.en).toContain("The wide hole now faces the bend.");
    expect(text.is).toContain("með minna gatið á undan");
    expect(text.is).toContain("Stærra gatið snýr nú aftur að bugnum.");
  });
});

describe("the materials in the nymph's texts", () => {
  /** For each step that names a material: words of its label that its text has too. The first step that uses a material has all of them. */
  const NAMED: { readonly [L in (typeof LOCALES)[number]]: Readonly<Record<string, readonly string[]>> } = {
    en: {
      bead: ["tungsten bead", "matte copper", "2.8 mm"],
      weight: ["lead wire", "0.38 mm"],
      base: ["thread", "8/0", "dark brown"],
      tail: ["pheasant tail", "fibers", "natural"],
      rib_tiein: ["copper wire", "small"],
      abdomen: ["pheasant tail fibers"],
      rib: ["copper wire"],
      thorax_base: ["thread"],
      wingcase_tiein: ["pheasant tail fibers"],
      thorax: ["peacock herl"],
      cement: ["head cement", "clear"],
    },
    // Icelandic bends its words, so these are their stems.
    is: {
      bead: ["tungstenkúl", "mattur kopar", "2,8 mm"],
      weight: ["blývír", "0,38 mm"],
      base: ["tvinn", "8/0", "dökkbrún"],
      tail: ["fasanafanir", "náttúruleg"],
      rib_tiein: ["koparvír", "fín"],
      abdomen: ["fasanafanir"],
      rib: ["koparvír"],
      thorax_base: ["tvinn"],
      wingcase_tiein: ["fasanafanir"],
      thorax: ["páfuglsfanir"],
      cement: ["hauslakk", "glær"],
    },
  };

  it("are named in the words of the library's own labels, in both languages", () => {
    const { pattern } = build();
    for (const locale of LOCALES) {
      const named = pattern.steps.filter((step) => "material" in step.params).map((step) => step.id);
      expect(Object.keys(NAMED[locale])).toEqual(named);
      for (const step of pattern.steps) {
        if (!("material" in step.params) || step.params.material === undefined) continue;
        const [label, text] = [resolveText(materials[step.params.material]!.label, locale, "en").toLowerCase(), step.text![locale]!.toLowerCase()];
        for (const words of NAMED[locale][step.id]!) {
          expect(label, `${step.id}, ${locale}: the label`).toContain(words);
          expect(text, `${step.id}, ${locale}: the text`).toContain(words);
        }
      }
    }
  });

  it("have one word for the whip finish in Icelandic, in the app's names and in both flies' texts", async () => {
    const { CATALOGS } = await import("../src/i18n/catalog");
    expect(CATALOGS.is["op.whip_finish"]).toBe("Endahnútur");
    const texts = [Pattern.parse(nymphJson), Pattern.parse(francesJson)].flatMap((pattern) => pattern.steps.map((step) => step.text?.is ?? ""));
    expect(texts.filter((text) => /endahnút/i.test(text)).length).toBe(3);
    expect(texts.filter((text) => /lokahnút/i.test(text))).toEqual([]);
  });
});
