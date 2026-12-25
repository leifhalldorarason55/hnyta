import { BIND_TURNS, buildArmature, COLLAR_TURNS, stackSteps, TIE_OFF_TURNS, type StepOutcome } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern, resolveText, Step } from "@hnyta/schema";
import { afterEach, describe, expect, it, vi } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import { CATALOGS, LOCALES, type Locale } from "../src/i18n/catalog";
import { inTurn, nextPlay, slideOn, SPEEDS, THREAD_TURNS_PER_SECOND, timelineOf, whereAt, windOn, type PlayState, type Timeline } from "../src/play";
import { actionsOf, arrivalWords, drawnCount, finishedWords, listWords, madeWith, materialOf, MOVE_TEXT, noteLines, OP_NAME, progressWords, SEATED_TEXT, seatedLines, sliderWords, speedWords, stateLine, STATE_TEXT, stationsOf, stepLines, stepNames, stillSaid, wordsOf, type Said, type StepName, type Words } from "../src/steps";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;

/** What each list of steps was built to, for the tests below ask for the same flies over and over, and a fly takes a twentieth of a second. Nothing here writes to an outcome. */
const builtBefore = new WeakMap<readonly Step[], readonly StepOutcome[]>();
/** A pattern's outcomes, as the step runner gives them to the app. */
function outcomesOf(pattern: Pattern, steps: readonly Step[] = pattern.steps): readonly StepOutcome[] {
  const before = steps === pattern.steps ? builtBefore.get(steps) : undefined;
  if (before) return before;
  const armature = armatures[pattern.armature.model];
  if (!armature) throw new Error(`no armature ${pattern.armature.model}`);
  const outcomes = stackSteps({ seed: pattern.seed, steps: [...steps] }, buildArmature(armature, pattern.armature.size), materials).steps;
  if (steps === pattern.steps) builtBefore.set(steps, outcomes);
  return outcomes;
}

const nymph = Pattern.parse(nymphJson);
const frances = Pattern.parse(francesJson);
const [nymphBead, nymphLead, nymphBase, nymphTail] = outcomesOf(nymph) as [StepOutcome, StepOutcome, StepOutcome, StepOutcome];
const [nymphAbdomen, nymphThorax] = [outcomesOf(nymph)[5]!, outcomesOf(nymph)[9]!];
/** The thorax the nymph had once, which its pattern ended under the bead (fromTips.ts). */
const thoraxToBead = outcomesOf(fromTips(nymph))[9]!;
/** The lines of a pattern's steps, with the names the app gives them. */
const linesOf = (pattern: Pattern, timeline: Timeline, words: Words) => stepLines(pattern, outcomesOf(pattern), materials, timeline, stepNames(pattern.steps, materials, words), words);
/** The fibers its wing case is folded from, tied in, and the wing case, which the pattern ends under the bead, as it does its thorax. */
const [nymphThoraxBase, nymphBunch, nymphCase] = [outcomesOf(nymph)[7]!, outcomesOf(nymph)[8]!, outcomesOf(nymph)[10]!];
/** Its whip finish, which the pattern puts under the bead too. */
const nymphWhip = outcomesOf(nymph)[11]!;
/** The head cement on that, which is not moved: it goes where the whip finish is. */
const nymphCement = outcomesOf(nymph)[12]!;
/** A hackle, a step that no generator builds yet. */
const hackle: Step = { id: "hackle", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.3, turns: 3 } };
const [notBuilt] = outcomesOf(nymph, [hackle]) as [StepOutcome];
/** The rib's wire tied in, and the rib itself. */
const [nymphRibTie, nymphRib] = [outcomesOf(nymph)[4]!, outcomesOf(nymph)[6]!];
/** The nymph's thread base as it was before the lead wire, from under the bead and right behind the bead step: the runner moves its start behind the bead. */
const oldBase: Step = { id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15, layers: 1 } };
const [, movedThread] = outcomesOf(nymph, [nymph.steps[0]!, oldBase]) as [StepOutcome, StepOutcome];
/** That thread base made too short to leave room behind the bead: the runner moves its start, and the generator then refuses it. */
const shortBase: Step = { id: "short", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.08, to: 0.22 } };
const [, movedThenRefused] = outcomesOf(nymph, [nymph.steps[0]!, shortBase]) as [StepOutcome, StepOutcome];
/** Two bodies that are refused: fibers wound with herl, and herl too low to show on the lead, which is moved from under the bead first. */
const wrongBody: Step = { id: "wrong", op: "fiber_wrap", params: { material: "peacock_herl", from: 1, to: 0.4, turns: 6, profile: { type: "constant", r_mm: 0.8 } } };
const hiddenBody: Step = { id: "hidden", op: "herl_wrap", params: { material: "peacock_herl", from: 0.4, to: 0.1, turns: 4, profile: { type: "constant", r_mm: 0.5 } } };
const [, , refusedFibers, refusedHerl] = outcomesOf(nymph, [nymph.steps[0]!, nymph.steps[1]!, wrongBody, hiddenBody]) as [StepOutcome, StepOutcome, StepOutcome, StepOutcome];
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
  it("are the runner's own: a bead, a coil of wire, a thread, a thread moved to rest against the bead, a tail, two body shells, a bunch tied in and the wing case folded from it, a wire tied in and the rib it becomes, a whip finish, a step not built yet, and four refused", () => {
    expect(nymphBead).toMatchObject({ status: "built", kind: "bead" });
    expect(nymphLead).toMatchObject({ status: "built", kind: "wire" });
    expect(nymphBase).toMatchObject({ status: "built", kind: "thread" });
    expect(movedThread).toMatchObject({ status: "built", kind: "thread" });
    expect(nymphAbdomen).toMatchObject({ status: "built", kind: "shell", step: { op: "fiber_wrap" } });
    expect(nymphThorax).toMatchObject({ status: "built", kind: "shell", step: { op: "herl_wrap" } });
    expect(nymphTail).toMatchObject({ status: "built", kind: "tail", step: { op: "tail_tie_in" } });
    expect(nymphBunch).toMatchObject({ status: "built", kind: "tie_in", step: { op: "tie_in" } });
    expect(nymphCase).toMatchObject({ status: "built", kind: "wing_case", step: { op: "wing_case" } });
    expect(nymphRibTie).toMatchObject({ status: "built", kind: "wire_tie_in", step: { op: "tie_in" } });
    expect(nymphRib).toMatchObject({ status: "built", kind: "rib", step: { op: "rib_helix" } });
    expect(nymphWhip).toMatchObject({ status: "built", kind: "whip", step: { op: "whip_finish" } });
    expect(notBuilt).toMatchObject({ status: "not_built", step: { op: "hackle_collar" } });
    expect(movedThenRefused.status).toBe("refused");
    expect(refusedBead.status).toBe("refused");
    expect(refusedFibers).toMatchObject({ status: "refused", step: { op: "fiber_wrap" } });
    expect(refusedHerl).toMatchObject({ status: "refused", step: { op: "herl_wrap" }, seated: [{ field: "to", against: "bead" }] });
  });
});

describe("the count of steps drawn", () => {
  it("counts the built steps out of all of them", () => {
    expect(drawnCount([notBuilt, refusedBead, notBuilt])).toEqual({ drawn: 0, total: 3 });
    expect(drawnCount([])).toEqual({ drawn: 0, total: 0 });
  });

  it("counts each built step once, a bead or a coil of wire as much as a thread, wherever it stands", () => {
    expect(drawnCount([nymphBase])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphBead])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphLead])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphTail])).toEqual({ drawn: 1, total: 1 });
    expect(drawnCount([nymphRibTie, nymphRib])).toEqual({ drawn: 2, total: 2 });
    expect(drawnCount([nymphWhip, nymphCement])).toEqual({ drawn: 2, total: 2 });
    expect(drawnCount([notBuilt, nymphBase, movedThenRefused, nymphBead, notBuilt])).toEqual({ drawn: 2, total: 5 });
  });

  it("counts every one of the nymph's thirteen steps, and the Red Frances's thread and whip finish", () => {
    expect(drawnCount(outcomesOf(nymph))).toEqual({ drawn: 13, total: nymph.steps.length });
    expect(nymph.steps).toHaveLength(13);
    expect(drawnCount(outcomesOf(frances))).toEqual({ drawn: 2, total: frances.steps.length });
  });
});

describe("the line for a step that was moved", () => {
  it("has a message for every place a step can be moved to, in every language, in words no state uses and no other place does", () => {
    expect(SEATED_TEXT).toEqual({ bead: "step.seated.bead", bore: "step.seated.bore", hole: "step.seated.hole", room: "step.seated.room", tips: "step.seated.tips" });
    for (const locale of LOCALES) {
      expect(new Set(Object.values(SEATED_TEXT).map((key) => CATALOGS[locale][key])).size).toBe(5);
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

  it("is added to a thorax that its pattern ends under the bead and that is moved to end behind it", () => {
    if (thoraxToBead.status !== "built" || thoraxToBead.kind !== "shell") throw new Error("the thorax is built, as a shell");
    expect(thoraxToBead.seated).toHaveLength(1);
    expect(seatedLines(thoraxToBead)).toEqual(["step.seated.bead"]);
  });

  it("is added to the nymph's whip finish, which the pattern puts under the bead and which is wound right behind it", () => {
    if (nymphWhip.status !== "built" || nymphWhip.kind !== "whip") throw new Error("the whip finish is built, as a whip");
    expect(nymphWhip.seated).toHaveLength(1);
    expect(seatedLines(nymphWhip)).toEqual(["step.seated.bead"]);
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
    // A place that is said of a bunch or of a body, each by its own words.
    for (const against of ["room", "tips"] as const) expect(seatedLines({ ...movedThread, seated: [{ ...one, against }] })).toEqual([`step.seated.${against}`]);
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

  it("is not added to a step that was not moved: a bead, a tail, a step not built yet, a refused step, or a thread clear of every bead", () => {
    expect(seatedLines(nymphBead)).toEqual([]);
    expect(seatedLines(nymphTail)).toEqual([]);
    expect(seatedLines(notBuilt)).toEqual([]);
    expect(seatedLines(refusedBead)).toEqual([]);
    for (const outcome of outcomesOf(frances)) expect(seatedLines(outcome), outcome.step.id).toEqual([]);
    // The nymph's thread starts behind the lead, clear of the bead, and so does its abdomen, and its thorax ends behind
    // the tips of a bunch. Only its lead wire, the thread over it, which goes on into the bead's hole, the wing case and the whip finish are moved.
    expect(seatedLines(nymphBase)).toEqual([]);
    expect(seatedLines(nymphAbdomen)).toEqual([]);
    expect(seatedLines(nymphThorax)).toEqual([]);
    expect(outcomesOf(nymph).filter((outcome) => seatedLines(outcome).length > 0)).toEqual([nymphLead, nymphThoraxBase, nymphCase, nymphWhip]);
  });
});

describe("the lines under a step in the list", () => {
  it("say that a body's shape is a plain one for now, unless it has fibers of its own on it, in every language, in words no state and no move uses", () => {
    // A thorax that was moved says that alone.
    expect(noteLines(thoraxToBead)).toEqual(["step.seated.bead"]);
    expect(noteLines(nymphThorax)).toEqual([]);
    expect(noteLines(nymphAbdomen)).toEqual([]);
    // It is the fibers that count, and not the operation: the same bodies without them would say it, the thorax beside its move.
    const bare = (outcome: StepOutcome): StepOutcome => {
      if (outcome.status !== "built" || outcome.kind !== "shell") throw new Error("both are built, as shells");
      const { fibers, ...shell } = outcome.shell;
      expect(fibers).toBeDefined();
      return { ...outcome, shell };
    };
    expect(noteLines(bare(nymphAbdomen))).toEqual(["step.plainShape"]);
    expect(noteLines(bare(nymphThorax))).toEqual(["step.plainShape"]);
    expect(noteLines(bare(thoraxToBead))).toEqual(["step.plainShape", "step.seated.bead"]);
    expect(CATALOGS.en["step.plainShape"]).toBe("A plain shape for now");
    expect(CATALOGS.is["step.plainShape"]).toBe("Einfalt form í bili");
    for (const locale of LOCALES) {
      const others = [...Object.values(STATE_TEXT), ...Object.values(SEATED_TEXT)].map((key) => CATALOGS[locale][key]);
      expect(others).not.toContain(CATALOGS[locale]["step.plainShape"]);
    }
  });

  it("are the line for a move alone for a bead, a wire, a thread, a tail, a bunch tied in, a wire tied in, a rib, a wing case, a whip finish and a head cement, and for a step that is not drawn", () => {
    expect([nymphBead, nymphLead, nymphBase, nymphTail, notBuilt].map(noteLines)).toEqual([[], ["step.seated.bore"], [], [], []]);
    expect([nymphBunch, nymphRibTie, nymphRib, nymphCase, nymphWhip, nymphCement].map(noteLines)).toEqual([[], [], [], ["step.seated.bead"], ["step.seated.bead"], []]);
    expect(noteLines(movedThread)).toEqual(["step.seated.bead"]);
    // A refused step has no shape, plain or not: least of all a body, which would have had one.
    expect(noteLines(refusedFibers)).toEqual([]);
    expect(noteLines(refusedHerl)).toEqual(["step.seated.bead"]);
    expect(noteLines(movedThenRefused)).toEqual(["step.seated.bead"]);
    expect(noteLines(refusedBead)).toEqual([]);
  });
});

describe("the nymph's list, line by line", () => {
  /** What the list says of a step: its operation, its material, whether it is drawn while some are not, and any lines under it, as the app puts them together. */
  const saysOf = (outcome: StepOutcome, locale: (typeof LOCALES)[number], outcomes: readonly StepOutcome[] = outcomesOf(nymph)): readonly string[] => {
    const [id, state] = [materialOf(outcome.step, materials), stateLine(outcome, outcomes)];
    return [
      CATALOGS[locale][OP_NAME[outcome.step.op]],
      ...(id === undefined ? [] : [resolveText(materials[id]!.label, locale, "en")]),
      ...(state === null ? [] : [CATALOGS[locale][state]]),
      ...noteLines(outcome).map((key) => CATALOGS[locale][key]),
    ];
  };

  it("says in English what each step is tied with, and that the lead was pushed into the bead, the thread over it wound on in under its edge, and the wing case and the whip finish moved to rest against it, and not that they are drawn, since all of them are", () => {
    expect(outcomesOf(nymph).map((outcome) => saysOf(outcome, "en"))).toEqual([
      ["Bead", "Tungsten bead, matte copper, 2.8 mm"],
      ["Wire wrap", "Lead wire, 0.38 mm", "Pushed into the bead"],
      ["Thread wrap", "Thread 8/0, dark brown"],
      ["Tail tie-in", "Pheasant tail fibers, natural"],
      ["Tie-in", "Copper wire, small"],
      ["Fiber wrap", "Pheasant tail fibers, natural"],
      ["Rib", "Copper wire, small"],
      ["Thread wrap", "Thread 8/0, dark brown", "Wound on in under the edge of the bead"],
      ["Tie-in", "Pheasant tail fibers, natural"],
      ["Herl wrap", "Peacock herl"],
      ["Wing case", CATALOGS.en["step.seated.bead"]],
      ["Whip finish", CATALOGS.en["step.seated.bead"]],
      ["Head cement", "Head cement, clear"],
    ]);
  });

  it("says the same in Icelandic", () => {
    expect(saysOf(nymphLead, "is")).toEqual(["Vírvafningur", "Blývír, 0,38 mm", "Ýtt inn í kúluna"]);
    expect(saysOf(nymphBase, "is")).toEqual([CATALOGS.is[OP_NAME.thread_wrap], "Tvinni 8/0, dökkbrúnn"]);
    expect(saysOf(nymphAbdomen, "is").slice(-1)).toEqual(["Fasanafanir, náttúrulegar"]);
    expect(saysOf(nymphThorax, "is").slice(-1)).toEqual(["Páfuglsfanir"]);
    expect(saysOf(thoraxToBead, "is").slice(-2)).toEqual(["Páfuglsfanir", CATALOGS.is["step.seated.bead"]]);
    expect(saysOf(nymphBunch, "is").slice(-1)).toEqual(["Fasanafanir, náttúrulegar"]);
    expect(saysOf(nymphCase, "is")).toEqual(["Vængslíður", CATALOGS.is["step.seated.bead"]]);
    expect(saysOf(nymphWhip, "is")).toEqual(["Endahnútur", CATALOGS.is["step.seated.bead"]]);
    expect(saysOf(nymphCement, "is")).toEqual(["Hauslakk", "Hauslakk, glært"]);
  });

  it("says of every step whether it is drawn as long as one of them is not", () => {
    const some = [...outcomesOf(nymph), notBuilt];
    expect(some.map((outcome) => stateLine(outcome, some))).toEqual([...nymph.steps.map(() => "step.drawn"), "step.notDrawn"]);
    expect(saysOf(nymphLead, "en", some)).toEqual(["Wire wrap", "Lead wire, 0.38 mm", "Drawn", "Pushed into the bead"]);
    expect(saysOf(notBuilt, "en", some).at(-1)).toBe("Not drawn yet");
    expect(saysOf(nymphCase, "is", some)).toEqual(["Vængslíður", "Teiknað", CATALOGS.is["step.seated.bead"]]);
    expect(stateLine(refusedBead, [nymphBead, refusedBead])).toBe("step.refused");
    expect(outcomesOf(frances).map((outcome) => stateLine(outcome, outcomesOf(frances)))).toEqual(["step.drawn", ...Array(7).fill("step.notDrawn"), "step.drawn"]);
  });

  it("has a button over it that counts the steps drawn as long as one of them is not, and says no more than what the list is once they all are", () => {
    const [en, is] = [wordsOf("en"), wordsOf("is")];
    expect([en, is].map((words) => listWords(outcomesOf(nymph), words))).toEqual(["Steps", "Skref"]);
    // Split where a phone may break it onto a second line: the count stays whole, and so does what it counts.
    const lines = (text: string) => text.split(" ").map((line) => line.replaceAll("\u00a0", " "));
    expect([en, is].map((words) => lines(listWords(outcomesOf(frances), words)))).toEqual([["Steps drawn:", "2 of 9"], ["Teiknuð skref:", "2 af 9"]]);
    expect(lines(listWords([...outcomesOf(nymph), notBuilt], en))).toEqual(["Steps drawn:", "13 of 14"]);
  });
});

describe("the name of a step", () => {
  it("is its operation, and its material too where another step has the same operation with another material: the nymph's two tie-ins, and not its two thread wraps", () => {
    const names = (locale: Locale, steps: readonly Step[] = nymph.steps) => stepNames(steps, materials, wordsOf(locale)).map(({ operation, material }) => (material === undefined ? operation : `${operation} ${material}`));
    expect(names("en")).toEqual([
      "Bead",
      "Wire wrap",
      "Thread wrap",
      "Tail tie-in",
      "Tie-in (Copper wire, small)",
      "Fiber wrap",
      "Rib",
      "Thread wrap",
      "Tie-in (Pheasant tail fibers, natural)",
      "Herl wrap",
      "Wing case",
      "Whip finish",
      "Head cement",
    ]);
    expect([4, 8].map((step) => names("is")[step])).toEqual(["Festing (Koparvír, fínn)", "Festing (Fasanafanir, náttúrulegar)"]);
    // Where the material is the same it would tell them apart no better, and a step that names none has none to say.
    const [base, whip] = [nymph.steps[2]!, nymph.steps[11]!];
    expect(names("en", [base, { ...base, id: "again" }])).toEqual(["Thread wrap", "Thread wrap"]);
    expect(names("en", [whip, { id: "red", op: "whip_finish", params: { station: 0.1, material: "thread_8_0_red" } }])).toEqual(["Whip finish", expect.stringMatching(/^Whip finish \(.+\)$/)]);
    expect(names("en", [])).toEqual([]);
  });
});

describe("the step being tied", () => {
  const timeline = timelineOf(outcomesOf(nymph));

  it("is given by its place in the pattern, its name without its material, the library's own label of what it is made with, and the pattern's own text as its actions, in English", () => {
    const lines = linesOf(nymph, timeline, wordsOf("en"));
    expect(lines.map(({ step, place, material, gap }) => ({ step, place, material, gap }))).toEqual([
      { step: 0, place: "Step 1 of 13: Bead", material: "Material: Tungsten bead, matte copper, 2.8 mm" },
      { step: 1, place: "Step 2 of 13: Wire wrap", material: "Material: Lead wire, 0.38 mm" },
      { step: 2, place: "Step 3 of 13: Thread wrap", material: "Material: Thread 8/0, dark brown" },
      { step: 3, place: "Step 4 of 13: Tail tie-in", material: "Material: Pheasant tail fibers, natural" },
      { step: 4, place: "Step 5 of 13: Tie-in", material: "Material: Copper wire, small" },
      { step: 5, place: "Step 6 of 13: Fiber wrap", material: "Material: Pheasant tail fibers, natural" },
      { step: 6, place: "Step 7 of 13: Rib", material: "Material: Copper wire, small" },
      { step: 7, place: "Step 8 of 13: Thread wrap", material: "Material: Thread 8/0, dark brown" },
      { step: 8, place: "Step 9 of 13: Tie-in", material: "Material: Pheasant tail fibers, natural" },
      { step: 9, place: "Step 10 of 13: Herl wrap", material: "Material: Peacock herl" },
      // These two name no material. A wing case is made with the bunch it folds, and a whip finish with the thread in hand.
      { step: 10, place: "Step 11 of 13: Wing case", material: "Material: Pheasant tail fibers, natural" },
      { step: 11, place: "Step 12 of 13: Whip finish", material: "Material: Thread 8/0, dark brown" },
      { step: 12, place: "Step 13 of 13: Head cement", material: "Material: Head cement, clear" },
    ]);
    // One action for each line of the text, in its order.
    expect(lines.map(({ actions }) => actions.length)).toEqual([4, 4, 4, 5, 5, 7, 5, 4, 5, 9, 6, 5, 4]);
    expect(lines.map(({ actions }) => actions.join("\n"))).toEqual(nymph.steps.map((step) => step.text!.en));
    expect(lines[0]!.actions[1]).toBe("Slide the 2.8 mm matte copper tungsten bead over the point of the hook, small hole first.");
    expect(lines[6]!.actions[1]).toBe("Take the free end of the copper wire. Wind it forward over the abdomen in 6 evenly spaced turns, the same way round as the thread. The fibers lie the other way, so the wire crosses every one of them and guards it.");
    expect(lines[12]!.actions.at(-1)).toBe("Let it dry. The fly is finished.");
  });

  it("and in Icelandic", () => {
    const lines = linesOf(nymph, timeline, wordsOf("is"));
    expect(lines.map(({ place }) => place)).toEqual([
      "Skref 1 af 13: Kúla",
      "Skref 2 af 13: Vírvafningur",
      "Skref 3 af 13: Tvinnavafningur",
      "Skref 4 af 13: Stélfesting",
      "Skref 5 af 13: Festing",
      "Skref 6 af 13: Trefjavafningur",
      "Skref 7 af 13: Vöf",
      "Skref 8 af 13: Tvinnavafningur",
      "Skref 9 af 13: Festing",
      "Skref 10 af 13: Fanavafningur",
      "Skref 11 af 13: Vængslíður",
      "Skref 12 af 13: Endahnútur",
      "Skref 13 af 13: Hauslakk",
    ]);
    expect(lines.map(({ material }) => material)).toEqual([
      "Efni: Tungstenkúla, mattur kopar, 2,8 mm",
      "Efni: Blývír, 0,38 mm",
      "Efni: Tvinni 8/0, dökkbrúnn",
      "Efni: Fasanafanir, náttúrulegar",
      "Efni: Koparvír, fínn",
      "Efni: Fasanafanir, náttúrulegar",
      "Efni: Koparvír, fínn",
      "Efni: Tvinni 8/0, dökkbrúnn",
      "Efni: Fasanafanir, náttúrulegar",
      "Efni: Páfuglsfanir",
      "Efni: Fasanafanir, náttúrulegar",
      "Efni: Tvinni 8/0, dökkbrúnn",
      "Efni: Hauslakk, glært",
    ]);
    expect(lines.map(({ actions }) => actions.join("\n"))).toEqual(nymph.steps.map((step) => step.text!.is));
    // As many actions as in English, step by step: the two languages tell the same.
    expect(lines.map(({ actions }) => actions.length)).toEqual(linesOf(nymph, timeline, wordsOf("en")).map(({ actions }) => actions.length));
  });

  it("is a text of one line as one action, as the Red Frances's two drawn steps are, and shows the thread its whip finish is made with", () => {
    const lines = linesOf(frances, timelineOf(outcomesOf(frances)), wordsOf("en"));
    expect(lines.map(({ step, material, actions }) => ({ step, material, actions }))).toEqual([
      { step: 0, material: "Material: Thread 8/0, red", actions: [frances.steps[0]!.text!.en] },
      { step: 8, material: "Material: Thread 8/0, red", actions: [frances.steps[8]!.text!.en] },
    ]);
  });

  it("counts a step's place among every step of the pattern, drawn or not, and gives no line for one that is not drawn, but says so with the next one that is", () => {
    // A hackle, which has no generator yet, before the bead.
    const steps = [hackle, nymph.steps[0]!];
    const lines = linesOf({ ...nymph, steps }, timelineOf(outcomesOf(nymph, steps)), wordsOf("en"));
    expect(lines).toEqual([{ step: 1, place: "Step 2 of 2: Bead", material: "Material: Tungsten bead, matte copper, 2.8 mm", gap: "Step 1 is not drawn yet.", actions: actionsOf(nymph.steps[0]!.text!.en!) }]);
  });

  it("says which steps Next goes past: none of the nymph's, and seven of the Red Frances's, whose thread is followed by its head", () => {
    expect(linesOf(nymph, timelineOf(outcomesOf(nymph)), wordsOf("en")).filter(({ gap }) => gap !== undefined)).toEqual([]);
    const gaps = (locale: Locale) => linesOf(frances, timelineOf(outcomesOf(frances)), wordsOf(locale)).map(({ step, gap }) => [step, gap]);
    expect(gaps("en")).toEqual([[0, undefined], [8, "Steps 2 to 8 are not drawn yet."]]);
    expect(gaps("is")).toEqual([[0, undefined], [8, "Skref 2 til 8 eru ekki teiknuð enn."]]);
    // Two that are not drawn one after another are many, and each gap is told with the step after it. What comes after the last one is told of the finished fly.
    const [bead, lead] = [nymph.steps[0]!, nymph.steps[1]!];
    const steps = [bead, hackle, { ...hackle, id: "second" }, lead, { ...hackle, id: "third" }];
    expect(linesOf({ ...nymph, steps }, timelineOf(outcomesOf(nymph, steps)), wordsOf("en")).map(({ gap }) => gap)).toEqual([undefined, "Steps 2 to 3 are not drawn yet."]);
  });

  it("shows its place alone when the pattern has no text for it, and the pattern's own language when it has none in the tier's", () => {
    const { text, ...silent } = nymph.steps[0]!;
    const foreign = { ...nymph.steps[0]!, text: { en: text!.en! } };
    const lines = (step: Step) => linesOf({ ...nymph, steps: [step] }, timelineOf(outcomesOf(nymph, [step])), wordsOf("is"));
    const material = "Efni: Tungstenkúla, mattur kopar, 2,8 mm";
    expect(lines(silent as Step)).toEqual([{ step: 0, place: "Skref 1 af 1: Kúla", material, actions: [] }]);
    expect(lines(foreign)).toEqual([{ step: 0, place: "Skref 1 af 1: Kúla", material, actions: actionsOf(text!.en!) }]);
  });
});

describe("numbers with decimals", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const inEnglishAndIcelandic = () => {
    const [en, is] = [wordsOf("en"), wordsOf("is")];
    expect(SPEEDS.map((speed) => speedWords(speed, en))).toEqual(["0.25×", "0.5×", "1×", "2×"]);
    expect(SPEEDS.map((speed) => speedWords(speed, is))).toEqual(["0,25×", "0,5×", "1×", "2×"]);
    expect([0, 0.5, 0.07, 1].map((station) => en.hundredths.format(station))).toEqual(["0.00", "0.50", "0.07", "1.00"]);
    expect([0, 0.5, 0.07, 1].map((station) => is.hundredths.format(station))).toEqual(["0,00", "0,50", "0,07", "1,00"]);
  };

  it("are written as the language writes them: a speed with no more decimals than it needs, a station always with two", () => {
    inEnglishAndIcelandic();
  });

  it("are written so too in a browser that knows no Icelandic, as Chromium, and so passes it over", () => {
    const Known = Intl.NumberFormat;
    vi.spyOn(Intl, "NumberFormat").mockImplementation(function (locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
      const asked = [locales ?? []].flat().map(String);
      return new Known([...asked.filter((locale) => locale !== "is"), "en"], options);
    } as typeof Intl.NumberFormat);
    expect(new Intl.NumberFormat("is", { maximumFractionDigits: 2 }).format(0.25)).toBe("0.25");
    inEnglishAndIcelandic();
  });
});

describe("the stations a step is tied at", () => {
  it("are its span from the front to the rear, whichever way it is wound, or its one station twice, and a head cement's are those of the whip finish it goes on", () => {
    expect(nymph.steps.map((step) => stationsOf(step, nymph.steps))).toEqual([[0, 0], [0.08, 0.5], [0.51, 0.61], [0.51, 1], [0.51, 1], [0.48, 1], [0.4, 1], [0.1, 0.51], [0.221, 0.52], [0.226, 0.52], [0.1, 0.52], [0.08, 0.08], [0.08, 0.08]]);
    const cement: Step = { id: "cement", op: "head_cement", params: { material: "head_cement_clear", on: "second" } };
    const finished = (id: string, station: number): Step => ({ id, op: "whip_finish", params: { station } });
    expect(stationsOf(cement, [finished("first", 0.1), finished("second", 0.3), cement])).toEqual([0.3, 0.3]);
    // The schema's checks let no such pattern through.
    expect(() => stationsOf(cement, [finished("first", 0.1), cement])).toThrow('"second" is none of the pattern\'s');
  });
});

describe("what is read out when a button moves the tying", () => {
  const timeline = timelineOf(outcomesOf(nymph));
  const says = (state: PlayState, locale: (typeof LOCALES)[number] = "en", kind: "hook" | "tube" = "hook") =>
    arrivalWords(state, timeline, linesOf(nymph, timeline, wordsOf(locale)), finishedWords(outcomesOf(nymph), wordsOf(locale)), kind, wordsOf(locale));
  const press = (state: PlayState, way: 1 | -1, reducedMotion = true) => nextPlay(state, { type: "step", way, timeline, reducedMotion });
  const bare: PlayState = { playing: false, progress: 0, held_s: 0, finished: false, speed: 1 };
  const start: PlayState = { ...bare, playing: true };

  it("is the step's place, its material and the pattern's own text, each action with its number, on the way on and on the way back, whether the step repeats or is shown still", () => {
    const [bead, lead] = [press(bare, 1), press(press(bare, 1), 1)];
    expect(says(bead)).toBe(
      "Step 1 of 13: Bead. Material: Tungsten bead, matte copper, 2.8 mm. 1. Hold the hook in your fingers. It is not in the vise yet. 2. Slide the 2.8 mm matte copper tungsten bead over the point of the hook, small hole first. 3. Push it round the bend and along the shank, the straight part of the hook, until it stops at the eye. The wide hole now faces the bend. 4. Now fix the hook in the vise, so that the jaws grip it at the bend.",
    );
    /** A text as it is read out: each of its lines with its number before it. */
    const numbered = (text: string) => text.split("\n").map((line, i) => `${i + 1}. ${line}`).join(" ");
    expect(says(lead)).toBe(`Step 2 of 13: Wire wrap. Material: Lead wire, 0.38 mm. ${numbered(nymph.steps[1]!.text!.en!)}`);
    expect(says(press(lead, -1))).toBe(says(bead));
    expect(says(lead, "is")).toBe(`Skref 2 af 13: Vírvafningur. Efni: Blývír, 0,38 mm. ${numbered(nymph.steps[1]!.text!.is!)}`);
    // No line break is read out, and no step is without its numbers.
    for (const locale of LOCALES) for (let n = 1, state = bead; n <= 13; n++, state = press(state, 1)) expect(says(state, locale)).toMatch(/^[^\n]+\. 1\. [^\n]+ 2\. [^\n]+$/);
    const playedLead = press(start, 1, false);
    expect(playedLead.playing).toBe(true);
    expect(says(playedLead)).toBe(says(lead));
    expect(says(press(playedLead, -1, false))).toBe(says(bead));
    // Of the two tie-ins it says which, by their materials.
    const [wire, bunch] = [5, 9].map((presses) => Array(presses).fill(1).reduce<PlayState>((state) => press(state, 1), bare)) as [PlayState, PlayState];
    expect(says(wire)).toBe(`Step 5 of 13: Tie-in. Material: Copper wire, small. ${numbered(nymph.steps[4]!.text!.en!)}`);
    expect(says(bunch)).toBe(`Step 9 of 13: Tie-in. Material: Pheasant tail fibers, natural. ${numbered(nymph.steps[8]!.text!.en!)}`);
  });

  it("after the last step, is that the fly is finished, or how much of it is drawn so far, and back from there the last step's again", () => {
    const last = { ...bare, playing: true, progress: 1 };
    const rest = press(last, 1, false);
    expect(says(rest)).toBe("The finished fly");
    expect(says(rest, "is")).toBe("Fullhnýtt fluga");
    expect(finishedWords(outcomesOf(frances), wordsOf("en"))).toBe("The fly so far, with 2 of its 9 steps drawn");
    expect(finishedWords(outcomesOf(frances), wordsOf("is"))).toBe("Flugan hingað til. Teiknuð skref: 2 af 9");
    // Icelandic would bend the word for "drawn" after a one, so the words stand clear of the number.
    const one = [nymphBase, notBuilt];
    expect(finishedWords(one, wordsOf("is"))).toBe("Flugan hingað til. Teiknuð skref: 1 af 2");
    expect(finishedWords(one, wordsOf("en"))).toBe("The fly so far, with 1 of its 2 steps drawn");
    expect(says(press(rest, -1, false))).toBe(says(last));
    expect(says(last)).toMatch(/^Step 13 of 13: /);
    // One step that is not drawn, and it is not finished.
    expect(finishedWords([...outcomesOf(nymph), notBuilt], wordsOf("en"))).toBe("The fly so far, with 13 of its 14 steps drawn");
  });

  it("says which steps Next went past, between the step's place and its text", () => {
    const steps = timelineOf(outcomesOf(frances));
    const arrivesAt = (locale: Locale) => {
      const first: PlayState = nextPlay(start, { type: "step", way: 1, timeline: steps, reducedMotion: true });
      return arrivalWords(first, steps, linesOf(frances, steps, wordsOf(locale)), "", "tube", wordsOf(locale));
    };
    // A text of one line is read as it is, with no number.
    expect(arrivesAt("en")).toBe(`Step 9 of 9: Whip finish. Material: Thread 8/0, red. Steps 2 to 8 are not drawn yet. ${frances.steps[8]!.text!.en}`);
    expect(arrivesAt("is")).toBe(`Skref 9 af 9: Endahnútur. Efni: Tvinni 8/0, rauður. Skref 2 til 8 eru ekki teiknuð enn. ${frances.steps[8]!.text!.is}`);
  });

  it("back from the first step, says that the hook or the tube is bare, and not what it said when the bead went on", () => {
    const back = press(press(bare, 1), -1);
    expect(back).toEqual(bare);
    for (const locale of LOCALES) {
      expect(says(back, locale)).not.toBe(says(press(bare, 1), locale));
      expect(says(back, locale)).toBe(CATALOGS[locale]["step.bare.hook"]);
      expect(says(back, locale, "tube")).toBe(CATALOGS[locale]["step.bare.tube"]);
    }
  });

  it("while the fly plays from the start, is the first step's: that is the one going on", () => {
    expect(says(start)).toMatch(/^Step 1 of 13: Bead\. /);
  });

  it("is the step's place alone when it has no text, and nothing when nothing is drawn", () => {
    const { text, ...silent } = nymph.steps[0]!;
    expect(text).toBeDefined();
    const one = { ...nymph, steps: [silent as Step] };
    const alone = timelineOf(outcomesOf(nymph, one.steps));
    expect(arrivalWords({ ...bare, progress: 1 }, alone, linesOf(one, alone, wordsOf("en")), "The finished fly", "hook", wordsOf("en"))).toBe("Step 1 of 1: Bead. Material: Tungsten bead, matte copper, 2.8 mm");
    expect(arrivalWords(bare, inTurn([]), [], "The finished fly", "hook", wordsOf("en"))).toBeNull();
  });

  it("is gone when the page changes its language, and is not said again in the new one", () => {
    const [en, is] = [wordsOf("en"), wordsOf("is")];
    const said: Said = { id: 1, words: en, text: "Step 1 of 13: Bead" };
    expect(stillSaid(said, en)).toBe(said);
    expect(stillSaid(said, is)).toBeNull();
    expect(stillSaid(null, en)).toBeNull();
  });
});

describe("what the progress slider says", () => {
  const [en, is] = LOCALES.map((locale) => stepNames(nymph.steps, materials, wordsOf(locale))) as [readonly StepName[], readonly StepName[]];
  const NAMES: { readonly [L in Locale]: readonly StepName[] } = { en, is };
  const timeline = timelineOf(outcomesOf(nymph));
  const says = (time_s: number, locale: (typeof LOCALES)[number], of: Timeline = timeline) => progressWords(whereAt(of, time_s / of.total_s)!, NAMES[locale], wordsOf(locale));
  const [, lead, thread, tail, wire, abdomen, rib, base, bunch, thorax, wing, whip, cement] = timeline.parts;

  it("names the step, and says how far it is: a share for what slides, is nipped off, pushed, laid on, brought or taken up, folded over, set in place, for the scissors that are brought in, for what is trimmed, broken off, brought to the thread or spread round it, a turn for what is wound, built up, tied in, taken ahead or tied down", () => {
    expect(says(0, "en")).toBe("Step 1 of 13, Bead: 0% of the way on");
    expect(says(1, "en")).toBe("Step 1 of 13, Bead: 50% of the way on");
    expect(says(2.3, "en")).toBe("Step 1 of 13, Bead: 100% of the way on");
    expect(says(lead!.start_s + 1.5, "en")).toBe("Step 2 of 13, Wire wrap: turn 5 of 11");
    expect(says(lead!.end_s - 0.8 - 0.4, "en")).toBe("Step 2 of 13, Wire wrap: ends nipped off, 75%");
    expect(says(lead!.end_s - 0.4, "en")).toBe("Step 2 of 13, Wire wrap: 50% pushed in");
    expect(says(thread!.start_s + 1.1, "en")).toBe("Step 3 of 13, Thread wrap: turn 6 of 7");
    expect(says(thread!.end_s - 1.9, "en")).toBe("Step 3 of 13, Thread wrap: turn 7 of 7");
    expect(says(thread!.end_s - 0.8 - 0.5, "en")).toBe("Step 3 of 13, Thread wrap: scissors brought in, 50%");
    expect(says(thread!.end_s - 0.4, "en")).toBe("Step 3 of 13, Thread wrap: excess trimmed, 50%");
    expect(says(tail!.start_s + 0.6, "en")).toBe("Step 4 of 13, Tail tie-in: fibers laid in place, 50%");
    expect(says(tail!.start_s + 1.2 + 0.5, "en")).toBe("Step 4 of 13, Tail tie-in: turn 3 of 30");
    expect(says(tail!.start_s + 1.2 + 5.9, "en")).toBe("Step 4 of 13, Tail tie-in: turn 30 of 30");
    expect(says(tail!.end_s - 1.8 - 0.3, "en")).toBe("Step 4 of 13, Tail tie-in: ends lifted, 50%");
    expect(says(tail!.end_s - 0.8 - 0.25, "en")).toBe("Step 4 of 13, Tail tie-in: scissors brought in, 75%");
    expect(says(tail!.end_s - 0.4, "en")).toBe("Step 4 of 13, Tail tie-in: excess trimmed, 50%");
    expect(says(wire!.start_s + 0.6, "en")).toBe("Step 5 of 13, Tie-in (Copper wire, small): wire laid in place, 50%");
    expect(says(wire!.start_s + 1.2 + 0.5, "en")).toBe("Step 5 of 13, Tie-in (Copper wire, small): turn 3 of 19");
    expect(says(rib!.start_s + 0.6, "en")).toBe("Step 7 of 13, Rib: free end taken up, 50%");
    expect(says(rib!.start_s + 1.2 + 1.2, "en")).toBe("Step 7 of 13, Rib: turn 3 of 6");
    expect(says(rib!.start_s + 1.2 + 3, "en")).toBe("Step 7 of 13, Rib: turn 6 of 6");
    expect(says(rib!.start_s + 4.2 + 0.8, "en")).toBe("Step 7 of 13, Rib: tied down, turn 2 of 3");
    expect(says(rib!.start_s + 6 + 0.9, "en")).toBe("Step 7 of 13, Rib: wire broken off, 50%");
    expect(says(rib!.end_s, "en")).toBe("Step 7 of 13, Rib: wire broken off, 100%");
    expect(says(base!.start_s + 0.5, "en")).toBe("Step 8 of 13, Thread wrap: turn 3 of 32");
    const inAbdomen = (time_s: number) => says(abdomen!.start_s + time_s, "en");
    expect(inAbdomen(0)).toBe("Step 6 of 13, Fiber wrap: fibers laid in place, 0%");
    expect(inAbdomen(1.2 + 0.3)).toBe("Step 6 of 13, Fiber wrap: tied in, turn 2 of 10");
    expect(inAbdomen(3.2 + 0.3)).toBe("Step 6 of 13, Fiber wrap: thread taken ahead, turn 2 of 6");
    expect(inAbdomen(4.4 + 0.3)).toBe("Step 6 of 13, Fiber wrap: free end taken up, 50%");
    expect(inAbdomen(5 + 0.7)).toBe("Step 6 of 13, Fiber wrap: body built up, turn 2 of 9");
    expect(inAbdomen(10.4)).toBe("Step 6 of 13, Fiber wrap: body built up, turn 9 of 9");
    expect(inAbdomen(12.1)).toBe("Step 6 of 13, Fiber wrap: tied down, turn 3 of 3");
    expect(inAbdomen(12.2 + 0.3)).toBe("Step 6 of 13, Fiber wrap: ends lifted, 50%");
    expect(inAbdomen(12.8 + 0.5)).toBe("Step 6 of 13, Fiber wrap: scissors brought in, 50%");
    expect(inAbdomen(13.8 + 0.4)).toBe("Step 6 of 13, Fiber wrap: excess trimmed, 50%");
    expect(says(abdomen!.end_s, "en")).toBe("Step 6 of 13, Fiber wrap: excess trimmed, 100%");
    expect(says(thorax!.start_s + 0.6, "en")).toBe("Step 10 of 13, Herl wrap: fibers laid in place, 50%");
    expect(says(thorax!.start_s + 1.2 + 1.1, "en")).toBe("Step 10 of 13, Herl wrap: tied in, turn 6 of 9");
    expect(says(thorax!.start_s + 3 + 0.9, "en")).toBe("Step 10 of 13, Herl wrap: loop of thread made, 50%");
    expect(says(thorax!.start_s + 4.8 + 0.1, "en")).toBe("Step 10 of 13, Herl wrap: thread taken ahead, turn 1 of 3");
    expect(says(thorax!.start_s + 5.4 + 0.7, "en")).toBe("Step 10 of 13, Herl wrap: twisted into a rope, 50%");
    expect(says(thorax!.start_s + 7.4 + 0.1, "en")).toBe("Step 10 of 13, Herl wrap: body built up, turn 1 of 4");
    expect(says(bunch!.start_s + 0.6, "en")).toBe("Step 9 of 13, Tie-in (Pheasant tail fibers, natural): fibers laid in place, 50%");
    expect(says(bunch!.end_s, "en")).toBe("Step 9 of 13, Tie-in (Pheasant tail fibers, natural): turn 23 of 23");
    expect(says(thorax!.start_s + 9.7, "en")).toBe("Step 10 of 13, Herl wrap: body built up, turn 4 of 4");
    expect(says(thorax!.start_s + 9.8 + 0.1, "en")).toBe("Step 10 of 13, Herl wrap: tied down, turn 1 of 3");
    expect(says(wing!.start_s + 0.5, "en")).toBe("Step 11 of 13, Wing case: tips parted to both sides, 50%");
    expect(says(wing!.start_s + 1 + 0.75, "en")).toBe("Step 11 of 13, Wing case: folded over the body, 50%");
    expect(says(wing!.start_s + 2.5 + 0.5, "en")).toBe("Step 11 of 13, Wing case: tips set in place, 50%");
    expect(says(wing!.start_s + 3.5 + 0.1, "en")).toBe("Step 11 of 13, Wing case: tied down, turn 1 of 2");
    expect(says(wing!.start_s + 4.7 + 0.3, "en")).toBe("Step 11 of 13, Wing case: ends lifted, 50%");
    expect(says(wing!.start_s + 5.3 + 0.5, "en")).toBe("Step 11 of 13, Wing case: scissors brought in, 50%");
    expect(says(wing!.start_s + 6.3 + 0.4, "en")).toBe("Step 11 of 13, Wing case: excess trimmed, 50%");
    expect(says(wing!.end_s, "en")).toBe("Step 11 of 13, Wing case: turn 2 of 2");
    expect(says(whip!.start_s, "en")).toBe("Step 12 of 13, Whip finish: turn 0 of 4");
    expect(says(whip!.start_s + 1, "en")).toBe("Step 12 of 13, Whip finish: turn 2 of 4");
    expect(says(whip!.end_s, "en")).toBe("Step 12 of 13, Whip finish: turn 4 of 4");
    expect(says(cement!.start_s + 0.6, "en")).toBe("Step 13 of 13, Head cement: drop brought to the thread, 50%");
    expect(says(cement!.start_s + 1.2 + 0.9, "en")).toBe("Step 13 of 13, Head cement: drop spreading round the thread, 50%");
    expect(says(timeline.total_s, "en")).toBe("Step 13 of 13, Head cement: drop spreading round the thread, 100%");
  });

  it("at rest after the last step, says what the panel says, and not that the last step is still going on", () => {
    const last: PlayState = { playing: true, progress: 1, held_s: 0, finished: false, speed: 1 };
    const rest = nextPlay(last, { type: "step", way: 1, timeline, reducedMotion: false });
    for (const locale of LOCALES) {
      const words = wordsOf(locale);
      const finished = finishedWords(outcomesOf(nymph), words);
      expect(sliderWords(rest, timeline, NAMES[locale], finished, words)).toBe(finished);
      expect(sliderWords(last, timeline, NAMES[locale], finished, words)).toBe(says(timeline.total_s, locale));
      expect(sliderWords({ ...last, playing: false }, timeline, NAMES[locale], finished, words)).toBe(says(timeline.total_s, locale));
      expect(sliderWords(rest, inTurn([]), NAMES[locale], finished, words)).toBeNull();
    }
  });

  it("counts the step among the pattern's, not among the drawn ones", () => {
    // The bead, and then the abdomen, the pattern's sixth step, with four steps between them that are not drawn.
    const gap = inTurn([
      { step: 0, stretches: [slideOn()] },
      { step: 5, stretches: [windOn(6, THREAD_TURNS_PER_SECOND)] },
    ]);
    expect(says(gap.total_s, "en", gap)).toBe("Step 6 of 13, Fiber wrap: turn 6 of 6");
    expect(says(gap.total_s, "is", gap)).toBe("Skref 6 af 13, Trefjavafningur: vafningur 6 af 6");
  });

  it("says the same in Icelandic", () => {
    expect(says(lead!.start_s + 1.5, "is")).toBe("Skref 2 af 13, Vírvafningur: vafningur 5 af 11");
    expect(says(thread!.start_s + 1.1, "is")).toBe("Skref 3 af 13, Tvinnavafningur: vafningur 6 af 7");
    expect(says(1, "is")).toMatch(/^Skref 1 af 13, Kúla: 50\s?% af leiðinni$/);
    expect(says(lead!.end_s - 0.8 - 0.4, "is")).toMatch(/^Skref 2 af 13, Vírvafningur: endar klipnir af, 75\s?%$/);
    expect(says(lead!.end_s - 0.4, "is")).toMatch(/^Skref 2 af 13, Vírvafningur: ýtt inn, 50\s?%$/);
    expect(says(tail!.start_s + 0.6, "is")).toMatch(/^Skref 4 af 13, Stélfesting: fanir lagðar á sinn stað, 50\s?%$/);
    expect(says(tail!.start_s + 1.2 + 5.9, "is")).toBe("Skref 4 af 13, Stélfesting: vafningur 30 af 30");
    expect(says(tail!.end_s - 1.8 - 0.3, "is")).toMatch(/^Skref 4 af 13, Stélfesting: endum lyft, 50\s?%$/);
    expect(says(wire!.start_s + 0.6, "is")).toMatch(/^Skref 5 af 13, Festing \(Koparvír, fínn\): vír lagður á sinn stað, 50\s?%$/);
    expect(says(rib!.start_s + 0.6, "is")).toMatch(/^Skref 7 af 13, Vöf: lausi endinn tekinn upp, 50\s?%$/);
    expect(says(rib!.start_s + 1.2 + 1.2, "is")).toBe("Skref 7 af 13, Vöf: vafningur 3 af 6");
    expect(says(rib!.start_s + 4.2 + 0.8, "is")).toBe("Skref 7 af 13, Vöf: hnýtt niður, vafningur 2 af 3");
    expect(says(rib!.start_s + 6 + 0.9, "is")).toMatch(/^Skref 7 af 13, Vöf: vír brotinn af, 50\s?%$/);
    expect(says(abdomen!.start_s + 1.2 + 0.3, "is")).toBe("Skref 6 af 13, Trefjavafningur: hnýtt inn, vafningur 2 af 10");
    expect(says(abdomen!.start_s + 3.2 + 0.3, "is")).toBe("Skref 6 af 13, Trefjavafningur: tvinninn færður fram, vafningur 2 af 6");
    expect(says(abdomen!.start_s + 12.2 + 0.3, "is")).toMatch(/^Skref 6 af 13, Trefjavafningur: endum lyft, 50\s?%$/);
    expect(says(abdomen!.start_s + 12.8 + 0.5, "is")).toMatch(/^Skref 6 af 13, Trefjavafningur: skærin borin að, 50\s?%$/);
    expect(says(abdomen!.start_s + 13.8 + 0.4, "is")).toMatch(/^Skref 6 af 13, Trefjavafningur: afgangur klipptur, 50\s?%$/);
    expect(says(abdomen!.start_s + 5 + 0.7, "is")).toBe("Skref 6 af 13, Trefjavafningur: búkur byggður upp, vafningur 2 af 9");
    expect(says(thorax!.start_s + 3 + 0.9, "is")).toMatch(/^Skref 10 af 13, Fanavafningur: tvinnalykkja gerð, 50\s?%$/);
    expect(says(thorax!.start_s + 5.4 + 0.7, "is")).toMatch(/^Skref 10 af 13, Fanavafningur: snúið saman í streng, 50\s?%$/);
    expect(says(thorax!.start_s + 9.7, "is")).toBe("Skref 10 af 13, Fanavafningur: búkur byggður upp, vafningur 4 af 4");
    expect(says(thorax!.start_s + 11.5, "is")).toBe("Skref 10 af 13, Fanavafningur: hnýtt niður, vafningur 3 af 3");
    expect(says(wing!.start_s + 0.5, "is")).toMatch(/^Skref 11 af 13, Vængslíður: oddum skipt til hliðanna, 50\s?%$/);
    expect(says(wing!.start_s + 1 + 0.75, "is")).toMatch(/^Skref 11 af 13, Vængslíður: lagt fram yfir búkinn, 50\s?%$/);
    expect(says(wing!.start_s + 3.4, "is")).toMatch(/^Skref 11 af 13, Vængslíður: oddum komið fyrir, 97\s?%$/);
    expect(says(wing!.start_s + 3.5 + 0.1, "is")).toBe("Skref 11 af 13, Vængslíður: hnýtt niður, vafningur 1 af 2");
    expect(says(wing!.start_s + 4.7 + 0.3, "is")).toMatch(/^Skref 11 af 13, Vængslíður: endum lyft, 50\s?%$/);
    expect(says(whip!.end_s, "is")).toBe("Skref 12 af 13, Endahnútur: vafningur 4 af 4");
    expect(says(cement!.start_s + 0.6, "is")).toMatch(/^Skref 13 af 13, Hauslakk: dropi borinn að tvinnanum, 50\s?%$/);
    expect(says(timeline.total_s, "is")).toMatch(/^Skref 13 af 13, Hauslakk: dropinn dreifist um tvinnann, 100\s?%$/);
  });

  it("has a message of its own for each way a step goes on, in every language, and leaves none of its placeholders showing", () => {
    expect(Object.keys(MOVE_TEXT).sort()).toEqual(["ahead", "bind", "break", "bring", "cut", "fold", "grow", "hang", "lay", "lead", "lift", "loop", "nip", "over", "part", "push", "reach", "rest", "set", "slide", "snip", "spread", "take", "tie", "touch", "trim", "twist", "wind"]);
    // The two ways ahead are said alike, and so are the two times the thread is let hang.
    expect([MOVE_TEXT.ahead, MOVE_TEXT.hang]).toEqual([MOVE_TEXT.lead, MOVE_TEXT.rest]);
    for (const locale of LOCALES) {
      expect(new Set(Object.values(MOVE_TEXT).map((key) => CATALOGS[locale][key])).size).toBe(26);
      for (let i = 0; i <= 200; i++) expect(says((timeline.total_s * i) / 200, locale)).not.toMatch(/[{}]|NaN|undefined/);
    }
  });
});
