import { buildArmature, stackSteps, type StepOutcome } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern, resolveText, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { CATALOGS, LOCALES } from "../src/i18n/catalog";
import { drawnCount, materialOf, OP_NAME, SEATED_TEXT, seatedLines, STATE_TEXT } from "../src/steps";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;

/** A pattern's outcomes, as the step runner gives them to the app. */
function outcomesOf(pattern: Pattern, steps: readonly Step[] = pattern.steps): readonly StepOutcome[] {
  const armature = armatures[pattern.armature.model];
  if (!armature) throw new Error(`no armature ${pattern.armature.model}`);
  return stackSteps({ seed: pattern.seed, steps: [...steps] }, buildArmature(armature, pattern.armature.size), materials).steps;
}

const nymph = Pattern.parse(nymphJson);
const frances = Pattern.parse(francesJson);
const [nymphBead, nymphLead, nymphBase, nymphTail] = outcomesOf(nymph) as [StepOutcome, StepOutcome, StepOutcome, StepOutcome];
/** The nymph's thread base as it was before the lead wire, from under the bead and right behind the bead step: the runner moves its start behind the bead. */
const oldBase: Step = { id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15, layers: 1 } };
const [, movedThread] = outcomesOf(nymph, [nymph.steps[0]!, oldBase]) as [StepOutcome, StepOutcome];
/** That thread base made too short to leave room behind the bead: the runner moves its start, and the generator then refuses it. */
const shortBase: Step = { id: "short", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.08, to: 0.22 } };
const [, movedThenRefused] = outcomesOf(nymph, [nymph.steps[0]!, shortBase]) as [StepOutcome, StepOutcome];
/** A second bead where the first sits: refused, and never moved. */
const [, refusedBead] = outcomesOf(nymph, [nymph.steps[0]!, { ...nymph.steps[0]!, id: "again" }]) as [StepOutcome, StepOutcome];

describe("the step list's names", () => {
  it("names every operation the schema has, each with its own message", () => {
    const ops = Step.options.map((option) => option.shape.op.value).sort();
    expect(Object.keys(OP_NAME).sort()).toEqual(ops);
    expect(new Set(Object.values(OP_NAME)).size).toBe(ops.length);
    for (const key of Object.values(OP_NAME)) expect(CATALOGS.en[key]).toBeTruthy();
  });

  it("says each of the three outcomes in its own words", () => {
    expect(STATE_TEXT).toEqual({ built: "step.drawn", not_built: "step.notDrawn", refused: "step.refused" });
    expect(new Set(Object.values(STATE_TEXT).map((key) => CATALOGS.en[key])).size).toBe(3);
    expect(new Set(Object.values(STATE_TEXT).map((key) => CATALOGS.is[key])).size).toBe(3);
  });
});

describe("a step's material", () => {
  it("is the library material it names", () => {
    expect(materialOf({ id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.1, to: 0.9 } }, materials)).toBe("thread_8_0_black");
    expect(materialOf({ id: "whip", op: "whip_finish", params: { station: 0.1, material: "thread_8_0_red" } }, materials)).toBe("thread_8_0_red");
  });

  it("is none for a step that names none, or names one the library does not have", () => {
    expect(materialOf({ id: "whip", op: "whip_finish", params: { station: 0.1 } }, materials)).toBeUndefined();
    expect(materialOf({ id: "case", op: "wing_case", params: { tieIn: "wingcase_tiein", from: 0.4, to: 0.1 } }, materials)).toBeUndefined();
    expect(materialOf({ id: "base", op: "thread_wrap", params: { material: "no_such_thread", from: 0.1, to: 0.9 } }, materials)).toBeUndefined();
    expect(materialOf({ id: "base", op: "thread_wrap", params: { material: "toString", from: 0.1, to: 0.9 } }, materials)).toBeUndefined();
  });
});

describe("the outcomes these tests use", () => {
  it("are the runner's own: a bead, a coil of wire, a thread, a thread moved to rest against the bead, a step not built yet, and two refused", () => {
    expect(nymphBead).toMatchObject({ status: "built", kind: "bead" });
    expect(nymphLead).toMatchObject({ status: "built", kind: "wire" });
    expect(nymphBase).toMatchObject({ status: "built", kind: "thread" });
    expect(movedThread).toMatchObject({ status: "built", kind: "thread" });
    expect(nymphTail.status).toBe("not_built");
    expect(movedThenRefused.status).toBe("refused");
    expect(refusedBead.status).toBe("refused");
  });
});

describe("the count of steps drawn", () => {
  it("counts the built steps out of all of them", () => {
    expect(drawnCount([nymphTail, refusedBead, nymphTail])).toEqual({ drawn: 0, total: 3 });
    expect(drawnCount([])).toEqual({ drawn: 0, total: 0 });
  });

  it("counts each built step once, a bead or a coil of wire as much as a thread, wherever it stands", () => {
    expect(drawnCount([nymphBase])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphBead])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphLead])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphTail, nymphBase, movedThenRefused, nymphBead, nymphTail])).toEqual({ drawn: 2, total: 5 });
  });

  it("counts the nymph's bead, lead and thread, three of its eleven steps, and the Red Frances's thread", () => {
    expect(drawnCount(outcomesOf(nymph))).toEqual({ drawn: 3, total: nymph.steps.length });
    expect(nymph.steps).toHaveLength(11);
    expect(drawnCount(outcomesOf(frances))).toEqual({ drawn: 1, total: frances.steps.length });
  });
});

describe("the line for a step that was moved", () => {
  it("has a message for every place a step can be moved to, in every language, in words no state uses and no other place does", () => {
    expect(SEATED_TEXT).toEqual({ bead: "step.seated.bead", bore: "step.seated.bore" });
    for (const locale of LOCALES) {
      expect(new Set(Object.values(SEATED_TEXT).map((key) => CATALOGS[locale][key])).size).toBe(2);
      const states = Object.values(STATE_TEXT).map((key) => CATALOGS[locale][key]);
      for (const key of Object.values(SEATED_TEXT)) {
        expect(CATALOGS[locale][key].trim(), `${locale} ${key}`).not.toBe("");
        expect(states, `${locale} ${key}`).not.toContain(CATALOGS[locale][key]);
      }
    }
    for (const key of Object.values(SEATED_TEXT)) expect(CATALOGS.en[key], key).not.toBe(CATALOGS.is[key]);
  });

  it("is added to a thread that starts under the bead and is moved behind it", () => {
    if (movedThread.status !== "built" || movedThread.kind !== "thread") throw new Error("the old thread base is built, as a thread");
    expect(movedThread.seated).toHaveLength(1);
    expect(seatedLines(movedThread)).toEqual(["step.seated.bead"]);
  });

  it("says the nymph's lead wire was pushed into the bead, not that it was moved to rest against it", () => {
    if (nymphLead.status !== "built" || nymphLead.kind !== "wire") throw new Error("the lead is built, as a wire");
    expect(nymphLead.seated).toHaveLength(1);
    expect(seatedLines(nymphLead)).toEqual(["step.seated.bore"]);
    expect(CATALOGS.en["step.seated.bore"]).toBe("Pushed into the bead");
  });

  it("says a coil of wire that finds no room in the bead was moved to rest against it", () => {
    // A second coil sent at the bead that holds the first.
    const again: Step = { id: "again", op: "wire_wrap", params: { material: "lead_wire_0_38", from: 0.08, to: 0.9 } };
    const second = outcomesOf(nymph, [nymph.steps[0]!, nymph.steps[1]!, again])[2]!;
    expect(second).toMatchObject({ status: "built", kind: "wire" });
    expect(seatedLines(second)).toEqual(["step.seated.bead"]);
  });

  it("is added to a step that was moved and then refused", () => {
    if (movedThenRefused.status !== "refused") throw new Error("the short thread base is refused");
    expect(movedThenRefused.seated).toHaveLength(1);
    expect(seatedLines(movedThenRefused)).toEqual(["step.seated.bead"]);
  });

  it("is said once for a step moved at both ends", () => {
    // A thread between two beads, with an end under each.
    if (movedThread.status !== "built" || movedThread.kind !== "thread") throw new Error("the old thread base is built, as a thread");
    const one = movedThread.seated![0]!;
    const both: StepOutcome = { ...movedThread, seated: [one, { ...one, field: "to", asked: 0.9, at: 0.8, by: "rear" }] };
    expect(seatedLines(both)).toEqual(["step.seated.bead"]);
  });

  it("is said once for each place when a coil's two ends went to different ones, in the order they were moved", () => {
    // A coil between two beads, with one end taken into the front one and the other resting against the rear one.
    if (nymphLead.status !== "built" || nymphLead.kind !== "wire") throw new Error("the lead is built, as a wire");
    const one = nymphLead.seated![0]!;
    const both: StepOutcome = { ...nymphLead, seated: [one, { ...one, field: "to", asked: 0.9, at: 0.8, against: "bead", by: "rear" }] };
    expect(seatedLines(both)).toEqual(["step.seated.bore", "step.seated.bead"]);
  });

  it("is not added to a step that was not moved: a bead, a step not built yet, a refused step, or a thread clear of every bead", () => {
    expect(seatedLines(nymphBead)).toEqual([]);
    expect(seatedLines(nymphTail)).toEqual([]);
    expect(seatedLines(refusedBead)).toEqual([]);
    for (const outcome of outcomesOf(frances)) expect(seatedLines(outcome), outcome.step.id).toEqual([]);
    // The nymph's thread starts behind the lead, clear of the bead. Only its lead wire is moved.
    expect(seatedLines(nymphBase)).toEqual([]);
    expect(outcomesOf(nymph).filter((outcome) => seatedLines(outcome).length > 0)).toEqual([nymphLead]);
  });
});

describe("the nymph's list, line by line", () => {
  /** What the list says of a step: its operation, its material, its state and any line for a move, as the app puts them together. */
  const saysOf = (outcome: StepOutcome, locale: (typeof LOCALES)[number]): readonly string[] => {
    const id = materialOf(outcome.step, materials);
    return [
      CATALOGS[locale][OP_NAME[outcome.step.op]],
      ...(id === undefined ? [] : [resolveText(materials[id]!.label, locale, "en")]),
      CATALOGS[locale][STATE_TEXT[outcome.status]],
      ...seatedLines(outcome).map((key) => CATALOGS[locale][key]),
    ];
  };

  it("says in English that the bead, the lead and the thread are drawn, and that the lead was pushed into the bead", () => {
    expect([nymphBead, nymphLead, nymphBase, nymphTail].map((outcome) => saysOf(outcome, "en"))).toEqual([
      ["Bead", "Tungsten bead, copper, 3.0 mm", "Drawn"],
      ["Wire wrap", "Lead wire, 0.38 mm", "Drawn", "Pushed into the bead"],
      ["Thread wrap", "Thread 8/0, black", "Drawn"],
      ["Tail tie-in", "Pheasant tail fibers, natural", "Not drawn yet"],
    ]);
  });

  it("says the same in Icelandic", () => {
    expect(saysOf(nymphLead, "is")).toEqual(["Vírvafningur", "Blývír, 0,38 mm", "Teiknað", "Ýtt inn í kúluna"]);
    expect(saysOf(nymphBase, "is").at(-1)).toBe("Teiknað");
  });
});
