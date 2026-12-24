/**
 * Runs the example libraries and patterns through the schema and the semantic
 * checks, then breaks them on purpose to confirm that bad input is rejected.
 *
 * Run from the repository root, naming the content folder:
 *   npx tsx packages/schema/check-examples.ts content
 * The folder must hold armatures.json, materials.json and patterns/*.json.
 * It exits with code 1 if any expectation fails, so it can run in CI as is.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ArmatureLibraryFile,
  MaterialLibraryFile,
  SCHEMA_VERSION,
  checkLibraries,
  missingTranslations,
  resolveText,
  tyingLength_mm,
  validatePattern,
  type ArmatureLibrary,
  type Issue,
  type MaterialLibrary,
} from "./src/pattern-schema";

const dir = process.argv[2] ?? "content";
const load = (name: string): unknown => JSON.parse(readFileSync(join(dir, name), "utf8"));

let failures = 0;
function expect(label: string, condition: boolean, detail = ""): void {
  console.log(`${condition ? "PASS" : "FAIL"}  ${label}${detail ? `\n        ${detail}` : ""}`);
  if (!condition) failures += 1;
}
const show = (issues: Issue[]) => issues.map((i) => `${i.level} at ${i.path || "(root)"}: ${i.message}`).join("\n        ");

/* ---------- libraries ---------- */

const armatureFile = ArmatureLibraryFile.safeParse(load("armatures.json"));
const materialFile = MaterialLibraryFile.safeParse(load("materials.json"));
expect("armatures.json matches the schema", armatureFile.success, armatureFile.success ? "" : JSON.stringify(armatureFile.error.issues));
expect("materials.json matches the schema", materialFile.success, materialFile.success ? "" : JSON.stringify(materialFile.error.issues));
if (!armatureFile.success || !materialFile.success) process.exit(1);

const armatures: ArmatureLibrary = armatureFile.data.armatures;
const materials: MaterialLibrary = materialFile.data.materials;
const libraryIssues = checkLibraries(armatures, materials);
expect("libraries pass the cross-checks", libraryIssues.length === 0, show(libraryIssues));

/* ---------- the two example patterns ---------- */

const files = ["pheasant-tail-nymph-bh.json", "red-frances-tube.json"] as const;
const raw: Record<string, any> = {};

for (const file of files) {
  raw[file] = load(join("patterns", file));
  const result = validatePattern(raw[file], armatures, materials);
  expect(`${file} is valid with no warnings`, result.ok && result.issues.length === 0, show(result.issues));
  if (!result.ok) continue;

  const p = result.pattern;
  const armature = armatures[p.armature.model]!;
  console.log(`\n  ${resolveText(p.name, "en", p.defaultLocale)} / ${resolveText(p.name, "is", p.defaultLocale)}`);
  console.log(`  armature: ${armature.kind} "${p.armature.model}" size ${p.armature.size}, tying zone ${tyingLength_mm(armature, p.armature.size)} mm`);
  p.steps.forEach((s, i) => {
    const line = s.text ? resolveText(s.text, "is-IS", p.defaultLocale) : "(no authored text: the app generates it)";
    console.log(`   ${String(i + 1).padStart(2)}. ${s.op.padEnd(13)} ${line}`);
  });
  const gaps = missingTranslations(p, ["en", "is"]);
  console.log(`  texts still missing a locale: ${gaps.length === 0 ? "none" : gaps.map((g) => `${g.path} (${g.missing.join(", ")})`).join("; ")}\n`);
}

{
  // A file's schemaVersion names the version it was written for, so none may be later than the version this code is.
  const versions = ["armatures.json", "materials.json", ...files.map((file) => join("patterns", file))].map((name) => (load(name) as any).schemaVersion as string);
  const later = versions.filter((version) => version.localeCompare(SCHEMA_VERSION, "en", { numeric: true }) > 0);
  expect("no file names a schema version later than the code's own", later.length === 0, later.length === 0 ? "" : `${later.join(", ")}, and the code is ${SCHEMA_VERSION}`);
}

const PTN = "pheasant-tail-nymph-bh.json";
const FRANCES = "red-frances-tube.json";

/* ---------- armature swaps: the same steps on a different armature ---------- */

function variant(file: string, change: (p: any) => void) {
  const copy = structuredClone(raw[file]);
  change(copy);
  return validatePattern(copy, armatures, materials);
}

{
  const r = variant(PTN, (p) => { p.armature.size = "16"; });
  expect("swap: Pheasant Tail on hook size 16", r.ok, show(r.issues));
}
{
  const r = variant(FRANCES, (p) => { p.armature = { model: "treble_salmon", size: "12" }; });
  expect("swap: Frances tied straight onto a treble hook", r.ok, show(r.issues));
}
{
  const r = variant(FRANCES, (p) => { p.armature = { model: "double_salmon", size: "10" }; });
  expect("swap: Frances tied onto a double hook", r.ok, show(r.issues));
}
{
  const r = variant(FRANCES, (p) => { p.armature.model = "tube_plastic_3mm"; p.armature.size = "15mm"; });
  expect("swap: Frances on a plastic tube", r.ok, show(r.issues));
}

/* ---------- a wire wrap that gives its turns ---------- */

{
  const r = variant(PTN, (p) => { p.steps[1].params.turns = 10; });
  expect("wire wrap: 10 turns of lead on the Pheasant Tail, which fit side by side", raw[PTN].steps[1].op === "wire_wrap" && r.ok && r.issues.length === 0, show(r.issues));
}
{
  const r = variant(PTN, (p) => { Object.assign(p.steps[1].params, { from: 0.5, to: 0.08, turns: 10 }); });
  expect("wire wrap: the same 10 turns wound toward the eye", raw[PTN].steps[1].op === "wire_wrap" && r.ok && r.issues.length === 0, show(r.issues));
}

/* ---------- a drop of head cement on a whip finish ---------- */

{
  const r = variant(PTN, () => {});
  const last = raw[PTN].steps.at(-1);
  expect("head cement: the Pheasant Tail as it is, whose last step puts a drop on its whip finish", last.op === "head_cement" && last.params.on === "whip" && r.ok && r.issues.length === 0, show(r.issues));
}
{
  const r = variant(FRANCES, (p) => { p.steps.push({ id: "cement", op: "head_cement", params: { material: "head_cement_clear", on: p.steps.at(-1).id } }); });
  expect("head cement: a drop on the whip finish of the Frances", raw[FRANCES].steps.at(-1).op === "whip_finish" && r.ok && r.issues.length === 0, show(r.issues));
}

/* ---------- inputs that must be rejected ---------- */

function rejects(label: string, file: string, change: (p: any) => void, needle: string): void {
  const r = variant(file, change);
  const hit = r.issues.find((i) => i.level === "error" && `${i.path} ${i.message}`.includes(needle));
  expect(`rejects: ${label}`, !r.ok && hit !== undefined, hit ? `${hit.path}: ${hit.message}` : show(r.issues));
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

/* ---------- a cement in the materials library ---------- */

{
  const cement = (change: object) => MaterialLibraryFile.safeParse({ schemaVersion: SCHEMA_VERSION, materials: { cement: { kind: "cement", label: { en: "Cement" }, darkens: 0.35, roughness: 0.25, ...change } } });
  expect("materials: a cement that says how dark and how rough it is", cement({}).success);
  const dark = cement({ darkens: 1.2 });
  expect("rejects: a cement that takes more than all of the light", !dark.success && dark.error.issues[0]!.path.join(".") === "materials.cement.darkens", dark.success ? "" : dark.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const coloured = cement({ color: "#000000" });
  expect("rejects: a cement with a key its shape does not have", !coloured.success && JSON.stringify(coloured.error.issues).includes("color"), coloured.success ? "" : coloured.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
}

/* ---------- inputs that should pass with a warning ---------- */

{
  const r = variant(FRANCES, (p) => { p.steps[5].params.profile = { type: "constant", r_mm: 1.0 }; });
  const hit = r.issues.find((i) => i.level === "warning" && i.message.includes("inside the bare armature"));
  expect("warns: body profile thinner than the tube", r.ok && hit !== undefined, hit ? `${hit.path}: ${hit.message}` : show(r.issues));
}
{
  // This variant also fails outright, because the bead's bore is smaller than the treble's shank.
  const r = variant(PTN, (p) => { p.armature = { model: "treble_salmon", size: "12" }; });
  const hit = r.issues.find((i) => i.level === "warning" && i.message.includes("cannot pass the bends"));
  expect("warns: bead on a treble hook", hit !== undefined, hit ? `${hit.path}: ${hit.message}` : show(r.issues));
}

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
