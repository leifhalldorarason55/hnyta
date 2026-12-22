import { buildArmature, stackSteps, type StepOutcome } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern, Step } from "@hnyta/schema";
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
const [nymphBead, nymphBase, nymphTail] = outcomesOf(nymph) as [StepOutcome, StepOutcome, StepOutcome];
/** The nymph's thread base made too short to leave room behind the bead: the runner moves its start, and the generator then refuses it. */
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
  it("are the runner's own: a bead, a thread moved to rest against it, a step not built yet, and two refused", () => {
    expect(nymphBead).toMatchObject({ status: "built", kind: "bead" });
    expect(nymphBase).toMatchObject({ status: "built", kind: "thread" });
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

  it("counts each built step once, a bead as much as a thread, wherever it stands", () => {
    expect(drawnCount([nymphBase])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphBead])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphTail, nymphBase, movedThenRefused, nymphBead, nymphTail])).toEqual({ drawn: 2, total: 5 });
  });

  it("counts the nymph's bead and thread, and the Red Frances's thread", () => {
    expect(drawnCount(outcomesOf(nymph))).toEqual({ drawn: 2, total: nymph.steps.length });
    expect(drawnCount(outcomesOf(frances))).toEqual({ drawn: 1, total: frances.steps.length });
  });
});

describe("the line for a step that was moved", () => {
  it("has a message for everything a step can be moved to rest against, in every language, in words no state uses", () => {
    expect(SEATED_TEXT).toEqual({ bead: "step.seated.bead" });
    for (const locale of LOCALES) {
      const states = Object.values(STATE_TEXT).map((key) => CATALOGS[locale][key]);
      for (const key of Object.values(SEATED_TEXT)) {
        expect(CATALOGS[locale][key].trim(), `${locale} ${key}`).not.toBe("");
        expect(states, `${locale} ${key}`).not.toContain(CATALOGS[locale][key]);
      }
    }
    expect(CATALOGS.en["step.seated.bead"]).not.toBe(CATALOGS.is["step.seated.bead"]);
  });

  it("is added to the nymph's thread, which starts under the bead and is moved behind it", () => {
    if (nymphBase.status !== "built" || nymphBase.kind !== "thread") throw new Error("the thread base is built, as a thread");
    expect(nymphBase.seated).toHaveLength(1);
    expect(seatedLines(nymphBase)).toEqual(["step.seated.bead"]);
  });

  it("is added to a step that was moved and then refused", () => {
    if (movedThenRefused.status !== "refused") throw new Error("the short thread base is refused");
    expect(movedThenRefused.seated).toHaveLength(1);
    expect(seatedLines(movedThenRefused)).toEqual(["step.seated.bead"]);
  });

  it("is said once for a step moved at both ends", () => {
    // A thread between two beads, with an end under each.
    if (nymphBase.status !== "built" || nymphBase.kind !== "thread") throw new Error("the thread base is built, as a thread");
    const one = nymphBase.seated![0]!;
    const both: StepOutcome = { ...nymphBase, seated: [one, { ...one, field: "to", asked: 0.9, at: 0.8, by: "rear" }] };
    expect(seatedLines(both)).toEqual(["step.seated.bead"]);
  });

  it("is not added to a step that was not moved: a bead, a step not built yet, a refused step, or a thread clear of every bead", () => {
    expect(seatedLines(nymphBead)).toEqual([]);
    expect(seatedLines(nymphTail)).toEqual([]);
    expect(seatedLines(refusedBead)).toEqual([]);
    for (const outcome of outcomesOf(frances)) expect(seatedLines(outcome), outcome.step.id).toEqual([]);
    // Only the nymph's thread base is moved.
    expect(outcomesOf(nymph).filter((outcome) => seatedLines(outcome).length > 0)).toEqual([nymphBase]);
  });
});
