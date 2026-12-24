/**
 * Runs the example libraries and patterns in `content/` through the schema and
 * the semantic checks, then breaks them on purpose to confirm that bad input is
 * rejected. These are the checks from `check-examples.ts`, one test each.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ArmatureLibraryFile,
  MaterialLibraryFile,
  SCHEMA_VERSION,
  checkLibraries,
  validatePattern,
  type ArmatureLibrary,
  type Issue,
  type MaterialLibrary,
} from "../src/pattern-schema";

const contentDir = fileURLToPath(new URL("../../../content/", import.meta.url));
const load = (name: string): unknown => JSON.parse(readFileSync(join(contentDir, name), "utf8"));
const show = (issues: Issue[]) => issues.map((i) => `${i.level} at ${i.path || "(root)"}: ${i.message}`).join("\n");

const armatureFile = ArmatureLibraryFile.safeParse(load("armatures.json"));
const materialFile = MaterialLibraryFile.safeParse(load("materials.json"));
const armatures: ArmatureLibrary = armatureFile.success ? armatureFile.data.armatures : {};
const materials: MaterialLibrary = materialFile.success ? materialFile.data.materials : {};

const PTN = "pheasant-tail-nymph-bh.json";
const FRANCES = "red-frances-tube.json";
const files = [PTN, FRANCES] as const;

const raw: Record<string, any> = {};
for (const file of files) raw[file] = load(join("patterns", file));

/** Validates a copy of a pattern after a change to it. */
function variant(file: string, change: (p: any) => void) {
  const copy = structuredClone(raw[file]);
  change(copy);
  return validatePattern(copy, armatures, materials);
}

describe("libraries", () => {
  it("armatures.json matches the schema", () => {
    expect(armatureFile.success, armatureFile.success ? "" : JSON.stringify(armatureFile.error.issues)).toBe(true);
  });

  it("materials.json matches the schema", () => {
    expect(materialFile.success, materialFile.success ? "" : JSON.stringify(materialFile.error.issues)).toBe(true);
  });

  it("libraries pass the cross-checks", () => {
    const issues = checkLibraries(armatures, materials);
    expect(issues, show(issues)).toEqual([]);
  });
});

describe("example patterns", () => {
  for (const file of files) {
    it(`${file} is valid with no warnings`, () => {
      const result = validatePattern(raw[file], armatures, materials);
      expect(result.ok, show(result.issues)).toBe(true);
      expect(result.issues, show(result.issues)).toEqual([]);
    });
  }
});

describe("schema versions", () => {
  it("no file names a schema version later than the code's own", () => {
    // A file's schemaVersion names the version it was written for, so none may be later than the version this code is.
    const versions = ["armatures.json", "materials.json", ...files.map((file) => join("patterns", file))].map((name) => (load(name) as any).schemaVersion as string);
    expect(versions).toHaveLength(4);
    expect(versions.filter((version) => version.localeCompare(SCHEMA_VERSION, "en", { numeric: true }) > 0)).toEqual([]);
  });
});

describe("armature swaps: the same steps on a different armature", () => {
  it("Pheasant Tail on hook size 16", () => {
    const r = variant(PTN, (p) => { p.armature.size = "16"; });
    expect(r.ok, show(r.issues)).toBe(true);
  });

  it("Frances tied straight onto a treble hook", () => {
    const r = variant(FRANCES, (p) => { p.armature = { model: "treble_salmon", size: "12" }; });
    expect(r.ok, show(r.issues)).toBe(true);
  });

  it("Frances tied onto a double hook", () => {
    const r = variant(FRANCES, (p) => { p.armature = { model: "double_salmon", size: "10" }; });
    expect(r.ok, show(r.issues)).toBe(true);
  });

  it("Frances on a plastic tube", () => {
    const r = variant(FRANCES, (p) => { p.armature.model = "tube_plastic_3mm"; p.armature.size = "15mm"; });
    expect(r.ok, show(r.issues)).toBe(true);
  });
});

describe("a wire wrap that gives its turns", () => {
  it("10 turns of lead on the Pheasant Tail, which fit side by side", () => {
    // The step is a wire wrap, and the pattern gives it no turns, so they touch.
    expect(raw[PTN].steps[1].op).toBe("wire_wrap");
    expect(raw[PTN].steps[1].params.turns).toBeUndefined();
    const r = variant(PTN, (p) => { p.steps[1].params.turns = 10; });
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });

  it("the same 10 turns wound toward the eye", () => {
    const r = variant(PTN, (p) => { Object.assign(p.steps[1].params, { from: 0.5, to: 0.08, turns: 10 }); });
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });
});

describe("a drop of head cement on a whip finish", () => {
  it("the Pheasant Tail as it is, whose last step puts one on its whip finish", () => {
    expect(raw[PTN].steps).toHaveLength(12);
    expect(raw[PTN].steps[11]).toMatchObject({ op: "head_cement", params: { material: "head_cement_clear", on: "whip" } });
    expect(raw[PTN].steps[10]).toMatchObject({ id: "whip", op: "whip_finish" });
    const r = variant(PTN, () => {});
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });

  it("on the whip finish of the Frances", () => {
    expect(raw[FRANCES].steps.at(-1).op).toBe("whip_finish");
    const r = variant(FRANCES, (p) => { p.steps.push({ id: "cement", op: "head_cement", params: { material: "head_cement_clear", on: p.steps.at(-1).id } }); });
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });
});

describe("a cement in the materials library", () => {
  const cement = (change: object) => MaterialLibraryFile.safeParse({ schemaVersion: SCHEMA_VERSION, materials: { cement: { kind: "cement", label: { en: "Cement" }, darkens: 0.35, roughness: 0.25, ...change } } });

  it("says how dark and how rough it is", () => {
    expect(cement({}).success).toBe(true);
    expect(cement({ darkens: 0, roughness: 1 }).success).toBe(true);
  });

  it.each([
    ["darker than all of the light", { darkens: 1.2 }, "darkens"],
    ["rougher than matte", { roughness: 1.2 }, "roughness"],
    ["without how rough it is", { roughness: undefined }, "roughness"],
    ["with a key its shape does not have", { color: "#000000" }, "color"],
  ])("is refused %s", (_, change, key) => {
    const r = cement(change);
    expect(r.success).toBe(false);
    if (!r.success) expect(JSON.stringify(r.error.issues)).toContain(key);
  });
});

describe("inputs that must be rejected", () => {
  /** The variant must fail, with an error whose path or message contains `needle`. */
  function rejects(label: string, file: string, change: (p: any) => void, needle: string): void {
    it(label, () => {
      const r = variant(file, change);
      expect(r.ok, `accepted, with issues:\n${show(r.issues)}`).toBe(false);
      const hit = r.issues.find((i) => i.level === "error" && `${i.path} ${i.message}`.includes(needle));
      expect(hit, `no error mentions "${needle}":\n${show(r.issues)}`).toBeDefined();
    });
  }

  rejects("trailing hook on a hook armature", PTN, (p) => { p.armature.trailingHook = { model: "treble_salmon", size: "12" }; }, "only a tube");
  rejects("a tube used as the trailing hook", FRANCES, (p) => { p.armature.trailingHook.model = "tube_plastic_3mm"; }, "must be a hook");
  rejects("armature size that does not exist", PTN, (p) => { p.armature.size = "99"; }, "has no size");
  rejects("step text without the default locale", PTN, (p) => { p.steps[0].text = { is: "Renndu kúlunni upp á öngulinn." }; }, "default locale");
  rejects("text given as a plain string", PTN, (p) => { p.steps[0].text = "Slide the bead on."; }, "steps.0.text");
  rejects("locale tag in the wrong form", PTN, (p) => { p.name = { EN: "Pheasant Tail" }; }, "name");
  rejects("station outside 0..1", PTN, (p) => { p.steps[2].params.to = 1.2; }, "steps.2.params.to");
  rejects("unknown operation", PTN, (p) => { p.steps[0].op = "glue"; }, "steps.0.op");
  rejects("unknown parameter", PTN, (p) => { p.steps[6].params.colour = "red"; }, "steps.6.params");
  rejects("old draft shape with a top-level hook", PTN, (p) => { p.hook = { model: "nymph_2xl_2xh", size: "14" }; delete p.armature; }, "armature");
  rejects("rib made of thread", PTN, (p) => { p.steps[6].params.material = "thread_8_0_black"; }, "rib_helix cannot use");
  rejects("material that is not in the library", PTN, (p) => { p.steps[6].params.material = "silver_wire"; }, "unknown material");
  rejects("wing case pointing at a missing tie-in", PTN, (p) => { p.steps[9].params.tieIn = "nope"; }, "no earlier step");
  rejects("wing case pointing at a step that is not a tie-in", PTN, (p) => { p.steps[9].params.tieIn = "thorax"; }, "folds over a tie_in");
  rejects("two steps with the same id", PTN, (p) => { p.steps[10].id = "bead"; }, "used twice");
  rejects("thread wrap with both pitch and turns", PTN, (p) => { p.steps[2].params.turns = 40; }, "not both");
  rejects("whip finish before any thread", FRANCES, (p) => { p.steps = [p.steps[8]]; }, "no thread");
  rejects("wire wrap made of thread", PTN, (p) => { p.steps[1].params.material = "thread_8_0_black"; }, "wire_wrap cannot use");
  rejects("wire wrap whose turns would lie on each other", PTN, (p) => { p.steps[1].params.turns = 20; }, "steps.1.params.turns 20 turns of a wire 0.38 mm across would lie on each other");
  rejects("wire wrap with a key its shape does not have", PTN, (p) => { p.steps[1].params.pitch_mm = 0.4; }, "steps.1.params");
  rejects("head cement made of thread", PTN, (p) => { p.steps[11].params.material = "thread_8_0_black"; }, "head_cement cannot use a thread material; expected cement");
  rejects("head cement on a missing step", PTN, (p) => { p.steps[11].params.on = "nope"; }, 'steps.11.params.on no earlier step with id "nope"');
  rejects("head cement put on before the whip finish it names", PTN, (p) => { p.steps.splice(10, 0, p.steps.pop()); }, 'steps.10.params.on no earlier step with id "whip"');
  rejects("head cement on a step that is not a whip finish", PTN, (p) => { p.steps[11].params.on = "thorax"; }, 'step "thorax" is a herl_wrap; head cement goes on a whip_finish');
  rejects("head cement with a key its shape does not have", PTN, (p) => { p.steps[11].params.station = 0.08; }, "steps.11.params");
  rejects(
    "bead whose bore is smaller than the tube",
    FRANCES,
    (p) => { p.steps.unshift({ id: "bead", op: "bead", params: { material: "tungsten_bead_copper_3_0", station: 0 } }); },
    "will not slide",
  );
});

describe("inputs that should pass with a warning", () => {
  it("body profile thinner than the tube", () => {
    const r = variant(FRANCES, (p) => { p.steps[5].params.profile = { type: "constant", r_mm: 1.0 }; });
    expect(r.ok, show(r.issues)).toBe(true);
    const hit = r.issues.find((i) => i.level === "warning" && i.message.includes("inside the bare armature"));
    expect(hit, show(r.issues)).toBeDefined();
  });

  it("bead on a treble hook", () => {
    // This variant also fails outright, because the bead's bore is smaller than the treble's shank.
    const r = variant(PTN, (p) => { p.armature = { model: "treble_salmon", size: "12" }; });
    const hit = r.issues.find((i) => i.level === "warning" && i.message.includes("cannot pass the bends"));
    expect(hit, show(r.issues)).toBeDefined();
  });
});
