import type { StepOutcome } from "@hnyta/geometry";
import { MaterialLibraryFile, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import materialsJson from "../../../content/materials.json";
import { CATALOGS } from "../src/i18n/catalog";
import { drawnCount, materialOf, OP_NAME, STATE_TEXT } from "../src/steps";

const materials = MaterialLibraryFile.parse(materialsJson).materials;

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

describe("the count of steps drawn", () => {
  it("counts the built steps out of all of them", () => {
    const step: Step = { id: "s", op: "whip_finish", params: { station: 0.1 } };
    const outcomes = [{ status: "not_built", step }, { status: "refused", step, reason: "r" }, { status: "not_built", step }] as StepOutcome[];
    expect(drawnCount(outcomes)).toEqual({ drawn: 0, total: 3 });
    expect(drawnCount([])).toEqual({ drawn: 0, total: 0 });
  });

  it("counts each built step once, wherever it stands", () => {
    const step: Step = { id: "s", op: "whip_finish", params: { station: 0.1 } };
    const built = { status: "built", step, wrap: {} } as unknown as StepOutcome;
    const notBuilt = { status: "not_built", step } as StepOutcome;
    const refused = { status: "refused", step, reason: "r" } as StepOutcome;
    expect(drawnCount([built])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([notBuilt, built, refused, built, notBuilt])).toEqual({ drawn: 2, total: 5 });
  });
});
