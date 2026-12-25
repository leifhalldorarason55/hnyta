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

/** A step of a pattern as it is written, by its id: a pattern that gains a step moves the ones after it. */
const step = (p: any, id: string): any => p.steps.find((s: any) => s.id === id);
/** The path of a step of the Pheasant Tail, as an issue gives it. */
const at = (id: string): string => `steps.${raw[PTN].steps.findIndex((s: any) => s.id === id)}`;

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
    expect(step(raw[PTN], "weight").op).toBe("wire_wrap");
    expect(step(raw[PTN], "weight").params.turns).toBeUndefined();
    const r = variant(PTN, (p) => { step(p, "weight").params.turns = 10; });
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });

  it("the same 10 turns wound toward the eye", () => {
    const r = variant(PTN, (p) => { Object.assign(step(p, "weight").params, { from: 0.5, to: 0.08, turns: 10 }); });
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });
});

describe("a drop of head cement on a whip finish", () => {
  it("the Pheasant Tail as it is, whose last step puts one on its whip finish", () => {
    expect(raw[PTN].steps.at(-1)).toMatchObject({ op: "head_cement", params: { material: "head_cement_clear", on: "whip" } });
    expect(raw[PTN].steps.at(-2)).toMatchObject({ id: "whip", op: "whip_finish" });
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

/** What 1.3.0 lets a pattern say, each on the Pheasant Tail. */
const TAIL_BOUND = (p: any) => { Object.assign(step(p, "tail").params, { station: 1, tagTo: 0.51 }); };
const THREAD_BACK = (p: any) => { Object.assign(step(p, "rib_tiein").params, { station: 1, tagTo: 0.51, threadTo: 0.87 }); };
const FLAT_BAND = (p: any) => { Object.assign(step(p, "abdomen").params, { twistFibers: false, count: 8 }); };

describe("what 1.3.0 lets a pattern say", () => {
  it.each([
    ["how far the butts of a tail are bound", TAIL_BOUND],
    ["where the thread that binds a wire is left", THREAD_BACK],
    ["that it is left where the wire leaves the hook", (p: any) => { THREAD_BACK(p); step(p, "rib_tiein").params.threadTo = 1; }],
    ["how many fibers a flat band has", FLAT_BAND],
    ["which way round a body of fibers and one of herl go", (p: any) => { step(p, "abdomen").params.direction = "counter"; step(p, "thorax").params.direction = "standard"; }],
  ])("%s", (_, change) => {
    const r = variant(PTN, change);
    expect(r.ok, show(r.issues)).toBe(true);
    expect(r.issues, show(r.issues)).toEqual([]);
  });
});

/** What 1.4.0 lets a pattern say, each on the Pheasant Tail. */
const TWO_ENDED = (p: any) => {
  step(p, "wingcase_tiein").params = { material: "pt_fibers_natural", station: 0.221, tagTo: 0.52, count: 12, pointing: "front", length: { ratio: 0.58 }, buttLength: { ratio: 0.56 } };
  Object.assign(step(p, "wingcase").params, { from: 0.52, to: 0.1, legsFromTips: 6 });
};
const ONE_ENDED = (p: any) => { step(p, "wingcase_tiein").params = { material: "pt_fibers_natural", station: 0.52, count: 12, pointing: "rear", length: { ratio: 0.9 } }; };
const ROPE = (p: any) => { step(p, "thorax").params.twistWithThread = true; };

describe("what 1.4.0 lets a pattern say", () => {
  it.each([
    ["that a bunch leaves its butts free, for a wing case to fold", TWO_ENDED],
    ["how long the free fibers of a bunch are", ONE_ENDED],
    ["that not all of the tips become legs", (p: any) => { TWO_ENDED(p); step(p, "wingcase").params.legsFromTips = 5; }],
    ["nothing of the legs", (p: any) => { TWO_ENDED(p); delete step(p, "wingcase").params.legsFromTips; }],
    ["neither how many fibers the bunch has nor of the legs", (p: any) => { TWO_ENDED(p); delete step(p, "wingcase_tiein").params.count; delete step(p, "wingcase").params.legsFromTips; }],
    ["that herls are twisted up with the thread", ROPE],
    ["that they are not", (p: any) => { step(p, "thorax").params.twistWithThread = false; }],
  ])("%s", (_, change) => {
    const r = variant(PTN, change);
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
  rejects("step text without the default locale", PTN, (p) => { step(p, "bead").text = { is: "Renndu kúlunni upp á öngulinn." }; }, "default locale");
  rejects("text given as a plain string", PTN, (p) => { step(p, "bead").text = "Slide the bead on."; }, `${at("bead")}.text`);
  rejects("locale tag in the wrong form", PTN, (p) => { p.name = { EN: "Pheasant Tail" }; }, "name");
  rejects("station outside 0..1", PTN, (p) => { step(p, "base").params.to = 1.2; }, `${at("base")}.params.to`);
  rejects("unknown operation", PTN, (p) => { step(p, "bead").op = "glue"; }, `${at("bead")}.op`);
  rejects("unknown parameter", PTN, (p) => { step(p, "rib").params.colour = "red"; }, `${at("rib")}.params`);
  rejects("old draft shape with a top-level hook", PTN, (p) => { p.hook = { model: "nymph_2xl_2xh", size: "14" }; delete p.armature; }, "armature");
  rejects("rib made of thread", PTN, (p) => { step(p, "rib").params.material = "thread_8_0_black"; }, "rib_helix cannot use");
  rejects("material that is not in the library", PTN, (p) => { step(p, "rib").params.material = "silver_wire"; }, "unknown material");
  rejects("wing case pointing at a missing tie-in", PTN, (p) => { step(p, "wingcase").params.tieIn = "nope"; }, "no earlier step");
  rejects("wing case pointing at a step that is not a tie-in", PTN, (p) => { step(p, "wingcase").params.tieIn = "thorax"; }, "folds over a tie_in");
  rejects("two steps with the same id", PTN, (p) => { step(p, "whip").id = "bead"; }, "used twice");
  rejects("thread wrap with both pitch and turns", PTN, (p) => { step(p, "base").params.turns = 40; }, "not both");
  rejects("whip finish before any thread", FRANCES, (p) => { p.steps = [step(p, "head")]; }, "no thread");
  rejects("wire wrap made of thread", PTN, (p) => { step(p, "weight").params.material = "thread_8_0_black"; }, "wire_wrap cannot use");
  rejects("wire wrap whose turns would lie on each other", PTN, (p) => { step(p, "weight").params.turns = 20; }, `${at("weight")}.params.turns 20 turns of a wire 0.38 mm across would lie on each other`);
  rejects("wire wrap with a key its shape does not have", PTN, (p) => { step(p, "weight").params.pitch_mm = 0.4; }, `${at("weight")}.params`);
  rejects("head cement made of thread", PTN, (p) => { step(p, "cement").params.material = "thread_8_0_black"; }, "head_cement cannot use a thread material; expected cement");
  rejects("head cement on a missing step", PTN, (p) => { step(p, "cement").params.on = "nope"; }, `${at("cement")}.params.on no earlier step with id "nope"`);
  rejects("head cement put on before the whip finish it names", PTN, (p) => { p.steps.splice(p.steps.findIndex((s: any) => s.id === "whip"), 0, p.steps.pop()); }, `${at("whip")}.params.on no earlier step with id "whip"`);
  rejects("head cement on a step that is not a whip finish", PTN, (p) => { step(p, "cement").params.on = "thorax"; }, 'step "thorax" is a herl_wrap; head cement goes on a whip_finish');
  rejects("head cement with a key its shape does not have", PTN, (p) => { step(p, "cement").params.station = 0.08; }, `${at("cement")}.params`);
  rejects("a tail bound down behind its own station", PTN, (p) => { TAIL_BOUND(p); Object.assign(step(p, "tail").params, { station: 0.9, tagTo: 0.95 }); }, `${at("tail")}.params.tagTo the butts of a tail are bound down in front of it: tagTo 0.95 has to be less than station 0.9`);
  rejects("a tail bound down to its own station", PTN, (p) => { TAIL_BOUND(p); step(p, "tail").params.tagTo = 1; }, `${at("tail")}.params.tagTo the butts`);
  rejects("threadTo on a bunch of fibers", PTN, (p) => { Object.assign(step(p, "wingcase_tiein").params, { tagTo: 0.4, threadTo: 0.45 }); }, `${at("wingcase_tiein")}.params.threadTo threadTo is for a wire that is tied in, and "pt_fibers_natural" is a fiber_bundle`);
  rejects("threadTo without a tagTo", PTN, (p) => { THREAD_BACK(p); delete step(p, "rib_tiein").params.tagTo; }, `${at("rib_tiein")}.params.threadTo threadTo is where the thread is left`);
  rejects("threadTo on a wire that points to the front", PTN, (p) => { Object.assign(step(p, "rib_tiein").params, { station: 0.51, tagTo: 0.99, threadTo: 0.6, pointing: "front" }); }, `${at("rib_tiein")}.params.threadTo threadTo is for a wire whose free end points to the rear`);
  rejects("threadTo in front of the tagTo", PTN, (p) => { THREAD_BACK(p); step(p, "rib_tiein").params.threadTo = 0.4; }, `${at("rib_tiein")}.params.threadTo the thread is left behind tagTo 0.51 and no further back than station 1, got threadTo 0.4`);
  rejects("threadTo at the tagTo", PTN, (p) => { THREAD_BACK(p); step(p, "rib_tiein").params.threadTo = 0.51; }, `${at("rib_tiein")}.params.threadTo the thread is left behind tagTo 0.51 and no further back than station 1, got threadTo 0.51`);
  rejects("threadTo behind the station", PTN, (p) => { THREAD_BACK(p); Object.assign(step(p, "rib_tiein").params, { station: 0.9, threadTo: 0.95 }); }, `${at("rib_tiein")}.params.threadTo the thread is left behind tagTo 0.51`);
  rejects("a count on a band that is twisted", PTN, (p) => { FLAT_BAND(p); step(p, "abdomen").params.twistFibers = true; }, `${at("abdomen")}.params.count count is of fibers that lie side by side in a flat band`);
  rejects("a count of 0 fibers", PTN, (p) => { FLAT_BAND(p); step(p, "abdomen").params.count = 0; }, `${at("abdomen")}.params.count`);
  rejects("a count of 7.5 fibers", PTN, (p) => { FLAT_BAND(p); step(p, "abdomen").params.count = 7.5; }, `${at("abdomen")}.params.count`);
  rejects("an abdomen wound in a direction that is neither of the two", PTN, (p) => { step(p, "abdomen").params.direction = "backwards"; }, `${at("abdomen")}.params.direction`);
  rejects("a thorax wound in a direction that is neither of the two", PTN, (p) => { step(p, "thorax").params.direction = "forward"; }, `${at("thorax")}.params.direction`);
  rejects("a length on a wire", PTN, (p) => { step(p, "rib_tiein").params.length = { mm: 5 }; }, `${at("rib_tiein")}.params.length length is for a bunch of fibers, and "copper_wire_small" is a wire`);
  rejects("a buttLength on a wire", PTN, (p) => { step(p, "rib_tiein").params.buttLength = { mm: 5 }; }, `${at("rib_tiein")}.params.buttLength buttLength is for a bunch of fibers, and "copper_wire_small" is a wire`);
  rejects("a buttLength without a tagTo", PTN, (p) => { TWO_ENDED(p); delete step(p, "wingcase_tiein").params.tagTo; }, `${at("wingcase_tiein")}.params.buttLength the butts are left free past the turns that bind the bunch, so the step needs a tagTo`);
  rejects("a buttLength on a bunch that points to the rear", PTN, (p) => { TWO_ENDED(p); Object.assign(step(p, "wingcase_tiein").params, { station: 0.52, tagTo: 0.221, pointing: "rear" }); }, `${at("wingcase_tiein")}.params.buttLength only a bunch whose tips point to the front`);
  rejects("a buttLength on a bunch that does not say which way it points", PTN, (p) => { TWO_ENDED(p); delete step(p, "wingcase_tiein").params.pointing; }, `${at("wingcase_tiein")}.params.buttLength only a bunch whose tips point to the front`);
  rejects("butts bound in front of the tips they belong to", PTN, (p) => { TWO_ENDED(p); step(p, "wingcase_tiein").params.tagTo = 0.1; }, `${at("wingcase_tiein")}.params.tagTo the butts of a bunch that points to the front are bound down behind it: tagTo 0.1 has to be more than station 0.221`);
  rejects("butts bound to the station of their own tips", PTN, (p) => { TWO_ENDED(p); step(p, "wingcase_tiein").params.tagTo = 0.221; }, `${at("wingcase_tiein")}.params.tagTo the butts of a bunch`);
  rejects("a bunch with a length of nothing", PTN, (p) => { TWO_ENDED(p); step(p, "wingcase_tiein").params.length = { ratio: 0 }; }, `${at("wingcase_tiein")}.params.length`);
  rejects("butts with a length of nothing", PTN, (p) => { TWO_ENDED(p); step(p, "wingcase_tiein").params.buttLength = { mm: 0 }; }, `${at("wingcase_tiein")}.params.buttLength`);
  rejects("more legs than the tips of a bunch have", PTN, (p) => { TWO_ENDED(p); step(p, "wingcase").params.legsFromTips = 7; }, `${at("wingcase")}.params.legsFromTips 7 legs on each side take 14 tips, and "wingcase_tiein" has 12 fibers`);
  rejects("legs from the tips of a bunch that does not say how many it has", PTN, (p) => { TWO_ENDED(p); delete step(p, "wingcase_tiein").params.count; }, `${at("wingcase")}.params.legsFromTips the legs are the tips of "wingcase_tiein", which does not say how many fibers it has`);
  rejects("a rope of herls before there is a thread", PTN, (p) => { ROPE(p); p.steps = p.steps.filter((s: any) => s.op !== "thread_wrap"); }, `.params.twistWithThread the herls are twisted up with a loop of the thread in hand, and no thread is on the armature yet`);
  rejects(
    "bead whose bore is smaller than the tube",
    FRANCES,
    (p) => { p.steps.unshift({ id: "bead", op: "bead", params: { material: "tungsten_bead_copper_3_0", station: 0 } }); },
    "will not slide",
  );
});

describe("inputs that should pass with a warning", () => {
  it("body profile thinner than the tube", () => {
    const r = variant(FRANCES, (p) => { step(p, "body").params.profile = { type: "constant", r_mm: 1.0 }; });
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
