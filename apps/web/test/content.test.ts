import { beadFrameAt, buildArmature, caughtUnder, pressedByTurns, pressedUnder, profileRadiusAt, PROFILE_SAMPLES, ribAt, stackSteps, strandAt, WING_DONE, wingCaseAt, type StepOutcome } from "@hnyta/geometry";
import { armatureRadius_mm, tyingLength_mm, type Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armatures from "../../../content/armatures.json";
import materials from "../../../content/materials.json";
import ptn from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import frances from "../../../content/patterns/red-frances-tube.json";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import { loadContent, type PatternEntry } from "../src/content";
import type { SceneLayer } from "../src/scene/layers";
import { cutAt, wingPoseOf } from "../src/scene/poses";
import { scenePatternOf } from "../src/scene/sceneArmature";

const PATTERNS = { "red-frances-tube.json": frances, "pheasant-tail-nymph-bh.json": ptn };

function only(entries: readonly PatternEntry[], file: string): PatternEntry {
  const entry = entries.find((e) => e.file === file);
  if (!entry) throw new Error(`no entry for ${file}`);
  return entry;
}

/** The layers of one kind, in their order. */
const layersOf = <K extends SceneLayer["kind"]>(layers: readonly SceneLayer[], kind: K) => layers.filter((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind);

/** What the thread in hand does before some turns and after them, as the timeline has it. */
const inHand = (move: string, duration_s: number) => ({ move, duration_s, eased: true, turns: 0, notches: 1 });
const [REACH, REST, CUT] = [inHand("reach", 0.3), inHand("rest", 0.5), inHand("cut", 0.6)];
/** The thread is brought to where turns start that the bobbin goes round with: at an even pace, on into the first of them, which takes so long. */
const brought = (move: "reach" | "over", first_s: number) => ({ move, duration_s: 0.75 * first_s, eased: false, turns: 0, notches: 1 });
/** Many turns of thread at 5 a second, of which the first takes so long, because the bobbin goes round with it. Those after it get to their own pace in half a second, in which they make 1.5 turns or 1.75, and not 2.5. */
const fromSlow = (move: "wind" | "bind", turns: number, first_s: 1 | 0.5) => ({ move, duration_s: expect.closeTo(turns / 5 + (first_s === 1 ? 0.8 + 0.2 : 0.3 + 0.15), 12), eased: false, turns, pace: expect.any(Function) });
/** What is cut is cut by scissors, which are brought to it first, and then it goes. For the thread itself they take their time. */
const snip = (duration_s = 1) => ({ move: "snip", duration_s, eased: false, turns: 0 });
const TRIM = { move: "trim", duration_s: 0.8, eased: true, turns: 0 };

/** How far along the tying zone each vertex lies, in millimetres. */
function xsOf(positions: Float32Array): number[] {
  return Array.from({ length: positions.length / 3 }, (_, i) => positions[3 * i]!);
}

describe("loadContent", () => {
  it("loads both library patterns, sorted by file name, with their armatures", () => {
    const content = loadContent(armatures, materials, PATTERNS);
    expect(content.patterns.map((p) => p.file)).toEqual(["pheasant-tail-nymph-bh.json", "red-frances-tube.json"]);
    for (const entry of content.patterns) {
      expect(entry.ok, entry.file).toBe(true);
      if (!entry.ok) continue;
      expect(entry.armature).toBe(content.armatures[entry.pattern.armature.model]);
    }
  });

  it("fails a pattern that does not validate, and keeps the others", () => {
    const broken = structuredClone(ptn) as typeof ptn;
    // The thread base, the pattern's third step.
    broken.steps[2]!.params.material = "no_such_thread";
    const content = loadContent(armatures, materials, { ...PATTERNS, "pheasant-tail-nymph-bh.json": broken });
    const failed = only(content.patterns, "pheasant-tail-nymph-bh.json");
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.issues.map((i) => i.path)).toContain("steps.2.params.material");
    expect(only(content.patterns, "red-frances-tube.json").ok).toBe(true);
  });

  it("fails every pattern when a library does not parse", () => {
    const content = loadContent({ schemaVersion: "1.0.0", armatures: { Bad: {} } }, materials, PATTERNS);
    expect(content.patterns).toHaveLength(2);
    for (const entry of content.patterns) {
      expect(entry.ok).toBe(false);
      if (!entry.ok) expect(entry.issues.every((i) => i.level === "error" && i.path.startsWith("armatures"))).toBe(true);
    }
  });

  it("fails every pattern when the library checks find an error", () => {
    const bad = structuredClone(armatures);
    bad.armatures.tube_tungsten_hex.sizes["6mm"].bore_mm = 3.0;
    const content = loadContent(bad, materials, PATTERNS);
    for (const entry of content.patterns) expect(entry.ok).toBe(false);
  });

  it("handles no pattern files at all", () => {
    expect(loadContent(armatures, materials, {}).patterns).toEqual([]);
  });
});

describe("scenePatternOf", () => {
  const content = loadContent(armatures, materials, PATTERNS);
  const loaded = (file: string) => {
    const entry = only(content.patterns, file);
    if (!entry.ok) throw new Error("expected the pattern to load");
    return entry;
  };

  for (const entry of content.patterns) {
    it(`builds the armature of ${entry.file} with the schema's tying length and radius`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const scene = scenePatternOf(entry, content.materials).armature;
      const { model, size } = entry.pattern.armature;
      expect(scene.tyingLength_mm).toBe(tyingLength_mm(entry.armature, size));
      expect(scene.bareRadius_mm).toBe(armatureRadius_mm(entry.armature, size));
      expect(scene.key).toBe(`${entry.file}|${model}|${size}`);
      expect(scene.mesh.indices.length).toBeGreaterThan(0);
    });

    it(`builds the steps of ${entry.file}: its beads, wire wraps, thread wraps, fiber wraps, herl wraps, whip finishes and head cements are built, and its tails, tie-ins and wing cases of fibers and its tie-ins and ribs of wire on a round armature, each as its own kind, and nothing else yet`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { steps } = scenePatternOf(entry, content.materials);
      expect(steps.map((outcome) => outcome.step)).toEqual(entry.pattern.steps);
      // What became of each step, by its operation: the ones with a generator are built, the rest wait for theirs. A tail waits too
      // where its fibers are hair, or the armature is not round, and so does a bunch that is tied in, which waits as well where it
      // is tinsel. Of wire it is built, and so is a rib. A wing case is folded from a bunch that is built.
      const became = (outcome: StepOutcome) => (outcome.status === "built" ? `built ${outcome.kind}` : outcome.status);
      const kinds: Partial<Record<Step["op"], string>> = { bead: "built bead", wire_wrap: "built wire", thread_wrap: "built thread", fiber_wrap: "built shell", herl_wrap: "built shell", whip_finish: "built whip", head_cement: "built cement" };
      const round = entry.armature.kind === "hook" || entry.armature.crossSection === "round";
      const ofFibers = (step: Step | undefined) => (step?.op === "tail_tie_in" || step?.op === "tie_in") && round && content.materials[step.params.material]?.kind === "fiber_bundle";
      const expected = (step: Step) => {
        if (step.op === "wing_case") return ofFibers(entry.pattern.steps.find(({ id }) => id === step.params.tieIn)) ? "built wing_case" : "not_built";
        if ((step.op === "tie_in" || step.op === "rib_helix") && round && content.materials[step.params.material]?.kind === "wire") return step.op === "tie_in" ? "built wire_tie_in" : "built rib";
        return ofFibers(step) ? (step.op === "tie_in" ? "built tie_in" : "built tail") : (kinds[step.op] ?? "not_built");
      };
      expect(steps.map(became)).toEqual(entry.pattern.steps.map(expected));
    });

    it(`draws the thread base of ${entry.file} and its whip finish in the library's colour, each at its own pace, and no other thread than the base under the nymph's thorax`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
      const threads = layersOf(layers, "thread");
      const [base, ...later] = entry.pattern.steps.filter((step) => step.op === "thread_wrap");
      const finish = entry.pattern.steps.find((step) => step.op === "whip_finish");
      if (base?.op !== "thread_wrap" || finish?.op !== "whip_finish") throw new Error("each library pattern has a thread base, and a whip finish");
      const thread = content.materials[base.params.material];
      if (thread?.kind !== "thread") throw new Error("a thread base is laid in thread");
      // The turns that pin a tail are drawn with the tail, and not as a thread of their own.
      expect(later.map(({ id }) => id)).toEqual(entry.pattern.id === "pheasant-tail-nymph-bh" ? ["thorax_base"] : []);
      expect(threads.map(({ key }) => key)).toEqual([base, ...later, finish].map(({ id }) => `${entry.file}|${id}`));
      const drawnFinish = threads.at(-1)!;
      // The whip finish names no thread, and is wound with the one the base was laid with.
      expect(finish.params.material).toBeUndefined();
      expect(new Set(threads.map(({ color }) => color))).toEqual(new Set([thread.color]));
      expect(threads[0]!.wrap.segmentCount).toBeGreaterThan(0);
      // The thread drawn is the runner's own wrap, with the turns the player paces it by.
      const built = steps.find((outcome) => outcome.step === base);
      if (built?.status !== "built" || built.kind !== "thread") throw new Error("the thread base is built, as a thread");
      expect(threads[0]!.wrap).toBe(built.wrap.geometry);
      expect(threads[0]!.step).toBe(entry.pattern.steps.indexOf(base));
      const part = timeline.parts[layers.indexOf(threads[0]!)]!;
      // The nymph's base is only 7 turns, so its loose end is cut after them. The Red Frances' has turns enough to trim it on the way.
      const trimmedLate = entry.pattern.id === "pheasant-tail-nymph-bh";
      expect(built.wrap.totalTurns < 11).toBe(trimmedLate);
      expect(part.stretches).toEqual([fromSlow("wind", built.wrap.totalTurns, 1), REST, ...(trimmedLate ? [snip(), TRIM] : [])]);
      // So is the whip finish, and it goes slower.
      const last = steps.find((outcome) => outcome.step === finish);
      if (last?.status !== "built" || last.kind !== "whip") throw new Error("the whip finish is built, as a whip");
      expect(drawnFinish.wrap).toBe(last.whip.geometry);
      expect(drawnFinish.step).toBe(entry.pattern.steps.indexOf(finish));
      expect(timeline.parts[layers.indexOf(drawnFinish)]!.stretches).toEqual([REACH, { move: "wind", duration_s: finish.params.turns! / 1.5, eased: false, turns: finish.params.turns }, snip(1.3), CUT]);
      // The ring that marks a station lies on the turns where they are.
      const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
      const middle = (last.whip.span.from + last.whip.span.to) / 2;
      expect(drawnFinish.radiusAt(middle * L)).toBe(profileRadiusAt(last.whip.over, middle));
    });

    it(`draws a layer for each built step of ${entry.file}, in the pattern's order, each with its own part of the timeline, and after them the tools, of the first step that is given one, and the one thread in hand, of the step that starts it`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
      // A shell with fibers on it is drawn as a body of fibers, a bunch of fibers that is tied in as a tail is, and the turns of a whip finish as any other thread. A wire that is tied in is a layer of its own kind.
      const kindOf = (outcome: Extract<StepOutcome, { status: "built" }>) =>
        outcome.kind === "shell" && outcome.shell.fibers ? "body" : outcome.kind === "tie_in" ? "tail" : outcome.kind === "wire_tie_in" ? "tied_wire" : outcome.kind === "whip" ? "thread" : outcome.kind;
      const built = steps.flatMap((outcome, i) => (outcome.status === "built" ? [{ kind: kindOf(outcome), step: i, key: `${entry.file}|${outcome.step.id}` }] : []));
      const hand = { kind: "hand", step: steps.findIndex((outcome) => outcome.status === "built" && outcome.kind === "thread"), key: `${entry.file}|hand 1` };
      // The first of them is the bobbin that the thread in hand comes out of, from the first turn of that on.
      const tools = { kind: "tools", step: hand.step, key: `${entry.file}|tools` };
      expect(layers.map(({ kind, step, key }) => ({ kind, step, key }))).toEqual([...built, tools, hand]);
      expect(timeline.parts.map(({ step }) => step)).toEqual(built.map(({ step }) => step));
    });

    it(`frames ${entry.file} by the surface its last step left`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const scene = scenePatternOf(entry, content.materials);
      const stack = stackSteps(entry.pattern, buildArmature(entry.armature, entry.pattern.armature.size), content.materials);
      expect(scene.surface).toEqual(stack.surface);
      expect(scene.surface.radii_mm).toHaveLength(PROFILE_SAMPLES);
      // Never inside the bare armature, and outside it wherever something is tied on.
      expect(Math.min(...scene.surface.radii_mm)).toBeGreaterThanOrEqual(scene.armature.bareRadius_mm);
      expect(Math.max(...scene.surface.radii_mm)).toBeGreaterThan(scene.armature.bareRadius_mm);
    });
  }

  it("draws the nymph's bead at its seat, with the library's own colour, metalness and roughness", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, steps, surface } = scenePatternOf(entry, content.materials);
    const beads = layersOf(layers, "bead");
    const step = entry.pattern.steps[0]!;
    if (step.op !== "bead") throw new Error("the nymph starts with its bead");
    const built = steps[0]!;
    if (built.status !== "built" || built.kind !== "bead") throw new Error("the bead is built, as a bead");
    expect(beads).toHaveLength(1);
    const drawn = beads[0]!;
    expect(drawn.key).toBe(`${entry.file}|${step.id}`);
    // The bead drawn is the runner's own mesh, placed by the runner's own frame.
    expect(drawn.mesh).toBe(built.bead.geometry.mesh);
    expect(drawn.frameAt(1)).toEqual(built.bead.seat.frame);
    // It comes along the runner's own way, which starts off the point of the hook.
    const { slide } = built.bead;
    const geometry = buildArmature(entry.armature, entry.pattern.armature.size);
    expect(slide.from_mm).toBeGreaterThan(geometry.paths[built.bead.seat.path]!.length_mm);
    for (const share of [0, 0.3, 0.8]) expect(drawn.frameAt(share)).toEqual(beadFrameAt(geometry, built.bead, share));
    expect(drawn.radius_mm).toBe(built.bead.geometry.od_mm / 2);
    const material = content.materials[step.params.material];
    if (material?.kind !== "bead") throw new Error("a bead step places a bead");
    expect(material.pbr).toEqual({ color: "#c46a32", metalness: 1, roughness: 0.55 });
    expect(drawn.look).toEqual({ color: "#c46a32", metalness: 1, roughness: 0.55 });
    // The surface the view is framed by holds the bead: half its width at its thickest, or as much less as a ball falls away over half a sample of the surface, which is under 0.0002 mm.
    expect(Math.max(...surface.radii_mm)).toBeLessThanOrEqual(material.od_mm / 2);
    expect(Math.max(...surface.radii_mm)).toBeGreaterThan(material.od_mm / 2 - 0.0002);
  });

  it("draws the nymph's lead wire where the runner built it, in the library's own colour, metalness and roughness", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, timeline, steps, surface } = scenePatternOf(entry, content.materials);
    const [wires, threads] = [layersOf(layers, "wire"), layersOf(layers, "thread")];
    const step = entry.pattern.steps[1]!;
    if (step.op !== "wire_wrap") throw new Error("the nymph's second step winds its lead");
    const built = steps[1]!;
    if (built.status !== "built" || built.kind !== "wire") throw new Error("the lead is built, as a wire");
    expect(wires).toHaveLength(1);
    const drawn = wires[0]!;
    expect(drawn.key).toBe(`${entry.file}|${step.id}`);
    // The coil drawn is the runner's own tube.
    expect(drawn.wrap).toBe(built.wrap.geometry);
    const material = content.materials[step.params.material];
    if (material?.kind !== "wire") throw new Error("a wire wrap winds wire");
    expect(material.pbr).toEqual({ color: "#7b828a", metalness: 1, roughness: 0.45 });
    expect(drawn.look).toEqual({ color: "#7b828a", metalness: 1, roughness: 0.45 });
    // It was wound a little behind its place, its ends nipped off, and pushed there, as the pattern's text says, and the player shows all three.
    expect(drawn.push_mm).toBe(built.push_mm);
    expect(drawn.push_mm).toBeGreaterThan(0);
    expect(timeline.parts[layers.indexOf(drawn)]!.stretches.map(({ move }) => move)).toEqual(["wind", "nip", "push"]);
    // It is a wire and not a thread: the only threads are the two bases and the whip finish.
    expect(threads.map((thread) => thread.key)).toEqual([`${entry.file}|base`, `${entry.file}|thorax_base`, `${entry.file}|whip`]);
    // It lies a wire's thickness out from the shank, half way along it, and the surface the view is framed by holds all of
    // it: the bead over its front end and the body over the rest stand further out.
    expect(drawn.radiusAt(0.4 * tyingLength_mm(entry.armature, entry.pattern.armature.size))).toBeCloseTo(0.24 + 0.38, 12);
    built.wrap.over.radii_mm.forEach((radius, i) => expect(surface.radii_mm[i]!, `sample ${i}`).toBeGreaterThanOrEqual(radius - 1e-12));
    expect(profileRadiusAt(surface, 0.45)).toBeGreaterThan(0.24 + 0.38 + 0.1);
    // Ten to twelve touching turns, with the front end inside the bead.
    expect(built.wrap.totalTurns).toBeGreaterThan(10);
    expect(built.wrap.totalTurns).toBeLessThan(12);
    const bead = steps[0]!;
    if (bead.status !== "built" || bead.kind !== "bead") throw new Error("the bead is built, as a bead");
    expect(built.wrap.span.from).toBeLessThan(bead.bead.span.to);
    expect(built.seated).toEqual([{ field: "to", asked: 0.08, at: built.wrap.span.from, against: "bore", by: "bead" }]);
  });

  it("draws the nymph's tail as the runner built it: its fibers in their material's colours, laid on from where they are held, and then the turns that bind it, in their thread's colour and at its pace, and its butts lifted and cut", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
    const built = steps[3]!;
    if (built.status !== "built" || built.kind !== "tail") throw new Error("the nymph's fourth step ties its tail in");
    const [base, tail] = [layersOf(layers, "thread")[0]!, layersOf(layers, "tail")[0]!];
    expect(tail.step).toBe(3);
    // The fibers drawn are the runner's own, and so is how far over the hook they are held.
    expect(tail.fibers.bundle).toBe(built.tail.fibers);
    expect(tail.held_mm).toEqual(built.tail.held_mm);
    const material = content.materials[built.tail.material];
    if (material?.kind !== "fiber_bundle") throw new Error("the nymph's tail is fibers");
    expect(tail.fibers.ramp).toEqual(material.colorRamp);
    expect(tail.fibers.ramp).toEqual(["#3b2a1a", "#8a5a2b", "#c79a5b"]);
    expect(tail.thread.wrap).toBe(built.tail.wrap.geometry);
    expect(tail.thread.color).toBe(base.color);
    expect(timeline.parts[layers.indexOf(tail)]!.stretches).toEqual([
      { move: "lay", duration_s: 1.2, eased: true, turns: 0 },
      brought("reach", 1),
      fromSlow("wind", built.tail.wrap.totalTurns, 1),
      REST,
      { move: "lift", duration_s: 0.6, eased: true, turns: 0 },
      snip(),
      TRIM,
    ]);
    // The ring that marks a station lies on the turns where they are.
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    expect(tail.thread.radiusAt(0.97 * L)).toBeCloseTo(0.35, 9);
    // Its butts are the runner's own too, in any pose.
    expect(tail.buttsAt).toBe(built.tail.butts!.at);
  });

  it("draws the nymph's abdomen with its fibers and its thorax with its herl, ties each in, grows it on by its turns, ties it off with three turns of thread and trims it", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, timeline, steps, surface } = scenePatternOf(entry, content.materials);
    const [bodies, shells] = [layersOf(layers, "body"), layersOf(layers, "shell")];
    expect([bodies, shells].map((some) => some.map(({ key }) => key))).toEqual([[`${entry.file}|abdomen`, `${entry.file}|thorax`], []]);
    const [abdomen, thorax] = [bodies[0]!, bodies[1]!];
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    const expected = [
      { drawn: abdomen, step: 5, turns: 9, bound: 10, led: 6 },
      // The thread hangs behind the bead, where the bunch is bound to, and binds the herls from there back to the abdomen. A loop of it is twisted up with them.
      { drawn: thorax, step: 9, turns: 4, bound: 9, led: 3, twisted: true },
    ];
    expected.forEach(({ drawn, step, turns, bound, led, twisted }) => {
      const built = steps[step]!;
      if (built.status !== "built" || built.kind !== "shell") throw new Error("a body wrap is built, as a shell");
      expect(drawn.step).toBe(step);
      expect(drawn.shell).toBe(built.shell.geometry);
      expect(drawn.level).toBe(built.shell.level);
      const part = timeline.parts[layers.indexOf(drawn)]!;
      expect(part.stretches).toEqual([
        { move: "lay", duration_s: 1.2, eased: true, turns: 0 },
        brought("reach", 0.5),
        // The thread that bound the wire hangs right over the point of the hook, and binds the abdomen's fibers from there back to the bend.
        fromSlow("bind", bound, 0.5),
        ...(twisted ? [{ move: "loop", duration_s: 1.8, eased: false, turns: 0 }] : []),
        { move: "lead", duration_s: led / 5, eased: false, turns: led },
        REST,
        ...(twisted ? [{ move: "twist", duration_s: 1.4, eased: true, turns: 0 }] : []),
        { move: "take", duration_s: 0.6, eased: true, turns: 0 },
        { move: "grow", duration_s: turns * 0.6, eased: false, turns },
        brought("over", 0.5),
        { move: "tie", duration_s: expect.closeTo(1.8, 12), eased: false, turns: 3 },
        { move: "lift", duration_s: 0.6, eased: true, turns: 0 },
        snip(),
        TRIM,
      ]);
      // It says how far out the surface is that it leaves, for the ring that marks a station.
      const middle = (built.shell.span.from + built.shell.span.to) / 2;
      expect(drawn.radiusAt(middle * L)).toBe(profileRadiusAt(built.shell.over, middle));
    });
    const [wound, ofHerl] = [steps[5]!, steps[9]!];
    if (wound.status !== "built" || wound.kind !== "shell" || ofHerl.status !== "built" || ofHerl.kind !== "shell") throw new Error("both are built, as shells");
    // The abdomen's fibers are the runner's own as they were wound, before the thread comes over them, in its material's colours. They go round as often as the body has turns.
    const [feather, herl] = [content.materials[wound.shell.material], content.materials[ofHerl.shell.material]];
    if (feather?.kind !== "fiber_bundle" || herl?.kind !== "herl") throw new Error("the abdomen is wound from fibers and the thorax from herl");
    expect(abdomen.fibers.bundle).toBe(wound.wound);
    expect(abdomen.fibers.ramp).toEqual(feather.colorRamp);
    expect(abdomen.turns).toBe(9);
    // It is wound on the rib's wire all the way, which is one thread lower behind 0.87, where the thread that bound it did not come back over itself, and over the thread that ties its fibers in and is taken ahead. Its front comes down to the same without the wire: to the turns that tie its own fibers in and the one taken ahead over those, level over the turns that bind the tail and the wire's two layers and one flat layer of its fibers, 0.0437 mm pressed down, and in front of them to the thread taken ahead over the base, the tail's turns and the wire's two layers.
    expect(abdomen.underAt(0.8 * L)).toBeCloseTo(0.45 + 0.03, 9);
    expect(abdomen.underAt(0.95 * L)).toBeCloseTo(0.42 + 2 * 0.03, 9);
    expect(abdomen.coreAt(0.95 * L)).toBeCloseTo(0.24 + 3 * 0.03 + 0.0436933367 + 2 * 0.03, 9);
    expect([abdomen.underAt, abdomen.coreAt].map((at) => at(0.6 * L))).toEqual([expect.closeTo(0.48 + 0.03, 9), expect.closeTo(0.24 + 5 * 0.03, 9)]);
    // In front of the turns that bind its herls the thorax is wound on the base over the lead, on the bunch that is bound over that and on the thread taken ahead, and comes down to what of it goes all round: not to the bunch, 0.08 mm of fibers on top, but to the thread, which comes down there from the turns that bind the herls and is still 0.04 mm out.
    expect(thorax.underAt(0.24 * L)).toBeCloseTo(0.24 + 0.38 + 0.08 + 3 * 0.03, 6);
    expect(thorax.coreAt(0.24 * L)).toBeCloseTo(0.24 + 0.38 + 3 * 0.03 + 0.04, 2);
    expect(thorax.coreAt(0.227 * L)).toBeCloseTo(0.24 + 0.38 + 3 * 0.03, 2);
    // From 3.08 mm back it is wound on those, as high as they are all the way: on the highest place of the bunch's thread, over the turns that tie the rib off.
    const held = ofHerl.ties!.hold!.wrap.over;
    for (const station of [0.28, 0.35, 0.4, 0.49]) expect(thorax.underAt(station * L)).toBeCloseTo(profileRadiusAt(held, station), 9);
    expect(thorax.underAt(0.28 * L)).toBeCloseTo(1.045, 3);
    expect(thorax.underAt(0.4 * L)).toBeCloseTo(thorax.underAt(0.28 * L), 9);
    // So are the thorax's herls and their flue.
    expect(thorax.fibers.bundle).toBe(ofHerl.wound);
    expect(thorax.fibers.ramp).toEqual(herl.colorRamp);
    // Herl glints as much as its material says, and pheasant tail not at all.
    expect(thorax.fibers.iridescence).toBe(herl.iridescence);
    expect(herl.iridescence).toBeGreaterThan(0.5);
    expect(abdomen.fibers.iridescence).toBeUndefined();
    expect(herl.colorRamp).toContain("#929830");
    expect(thorax.turns).toBe(4);
    // The thorax stands out from the abdomen, and the finished fly is framed by both, with the wire of the rib over the one
    // and the wing case over the other.
    expect(profileRadiusAt(wound.shell.over, 0.7)).toBeCloseTo(0.541, 3);
    expect(profileRadiusAt(surface, 0.7)).toBeGreaterThan(0.541 + 0.1);
    expect(profileRadiusAt(surface, 0.7)).toBeLessThan(0.541 + 0.15);
    expect(profileRadiusAt(ofHerl.shell.over, 0.355)).toBeCloseTo(1.1675, 4);
    expect(profileRadiusAt(surface, 0.355)).toBeGreaterThan(1.1675 + 0.1);
  });

  it("draws the turns that tie the nymph's bodies off where the runner has them, in the colour of the thread in hand, beside the abdomen's end and on the thorax's, which goes down flat under them", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, steps } = scenePatternOf(entry, content.materials);
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    const inHand = layersOf(layers, "tail")[0]!.thread.color;
    const drawn = layersOf(layers, "body").map((layer) => {
      const built = steps[layer.step]!;
      if (built.status !== "built" || built.kind !== "shell" || !built.ties?.off || !built.wound || !layer.ties) throw new Error("both bodies are tied off");
      const { off } = built.ties;
      const { thread, flat } = layer.ties.off!;
      expect(thread).toMatchObject({ kind: "thread", key: layer.key, step: layer.step, color: inHand, covers: [[0, 1]] });
      expect(thread.wrap).toBe(off.wrap.geometry);
      const middle = (off.wrap.span.from + off.wrap.span.to) / 2;
      expect(thread.radiusAt(middle * L)).toBe(profileRadiusAt(off.wrap.over, middle));
      // As much of the last turns as the thread lies on, in turns of the body.
      expect(flat).toBeCloseTo((off.flat_mm * built.shell.totalTurns) / Math.abs((built.shell.span.to - built.shell.span.from) * L), 6);
      return { past: off.past, flat };
    });
    expect(drawn).toEqual([{ past: true, flat: 0 }, { past: false, flat: expect.closeTo(0.426, 3) }]);
  });

  it("draws what the nymph's bodies are wound with as the runner ties it in, coloured as the body is, with the turns that hold it and those that are taken ahead in the colour of the thread in hand, and its free end in any pose", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, steps } = scenePatternOf(entry, content.materials);
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    const inHand = layersOf(layers, "tail")[0]!.thread.color;
    const bodies = layersOf(layers, "body");
    expect(bodies).toHaveLength(2);
    const seenThrough = bodies.map((layer) => {
      const built = steps[layer.step]!;
      if (built.status !== "built" || built.kind !== "shell" || !built.ties?.hold || !built.ties.strand || !layer.ties?.hold || !layer.ties.strand) throw new Error("both bodies are tied in, and have a free end");
      const { hold, strand } = built.ties;
      const { bundle, ...colours } = layer.fibers;
      // The held fibers have been stripped where the thread holds them, so they have no barbules.
      expect(layer.ties.hold).toMatchObject({ ...{ bindTurns: hold.bindTurns, turns: hold.wrap.totalTurns }, fibers: colours });
      expect(layer.ties.hold.fibers.bundle.barbs).toBe(hold.fibers);
      expect(layer.ties.hold.fibers.bundle.barbules.pointCount).toBe(0);
      expect(layer.ties.hold.thread).toMatchObject({ kind: "thread", key: layer.key, step: layer.step, color: inHand });
      expect(layer.ties.hold.thread.wrap).toBe(hold.wrap.geometry);
      const middle = (hold.span.from + hold.span.to) / 2;
      expect(layer.ties.hold.thread.radiusAt(middle * L)).toBe(profileRadiusAt(hold.wrap.over, middle));
      // Its free end hangs as the tie-in leaves it until it is taken up, and is then the geometry package's own.
      expect(layer.ties.strand.fibers).toMatchObject(colours);
      expect(layer.ties.strand.fibers.bundle).toBe(strand.rest);
      const pose = { take: 1, wound: 1.3, tie: 0, trim: 0 };
      const [drawn, made] = [layer.ties.strand.at(pose), strandAt(strand, pose)];
      for (const set of ["barbs", "barbules"] as const) expect(Buffer.from(drawn[set].positions.buffer).equals(Buffer.from(made[set].positions.buffer)), set).toBe(true);
      return layer.ties.hold.thread.covers;
    });
    // X-ray sees through all of the thread of both: it holds the fibers, and goes on over the base, the lead and the abdomen's own tie-off.
    expect(seenThrough).toEqual([[[0, 1]], [[0, 1]]]);
  });

  it("draws of a body's ties those that it has, and has none for a body that begins on a bunch tied in for it but the turns that tie it off", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const steps = entry.pattern.steps;
    const abdomen = steps[5]!;
    if (abdomen.op !== "fiber_wrap") throw new Error("the nymph's sixth step winds its abdomen");
    // The same fibers, tied in by a step of their own where the body starts, and then somewhere else. The thread waits there after the one, far behind the body's end, and binds the body's own from there back after the other.
    const tiedAt = (at: number): Step => ({ id: "own", op: "tie_in", params: { material: abdomen.params.material, station: at, count: 8, pointing: "rear" } });
    const bodyAfter = (at: number) => {
      const scene = scenePatternOf({ ...entry, pattern: { ...entry.pattern, steps: [...steps.slice(0, 5), tiedAt(at), abdomen] } }, content.materials);
      expect(scene.steps.map(({ status }) => status)).toEqual(Array(7).fill("built"));
      return { ties: Object.keys(layersOf(scene.layers, "body")[0]!.ties ?? {}), moves: scene.timeline.parts.at(-1)!.stretches.map(({ move }) => move) };
    };
    expect(bodyAfter(abdomen.params.from)).toEqual({ ties: ["off"], moves: ["ahead", "grow", "over", "tie", "hang"] });
    expect(bodyAfter(0.8)).toEqual({ ties: ["hold", "strand", "off"], moves: ["lay", "reach", "bind", "lead", "rest", "take", "grow", "over", "tie", "lift", "snip", "trim"] });
  });

  it("presses the fibers of a body down with the turns that tie it off, as the runner does, before a later step has them, and draws a body with no thread in hand as it was drawn before", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, steps } = scenePatternOf(entry, content.materials);
    for (const layer of layersOf(layers, "body")) {
      const built = steps[layer.step]!;
      if (built.status !== "built" || built.kind !== "shell" || !built.ties?.off || !built.wound) throw new Error("both bodies are tied off");
      const { wrap } = built.ties.off;
      const own = layer.presses![0]!;
      expect(own.poseOf({ grow: 1, tie: 0.4 })).toEqual([0.4]);
      expect(own.poseOf({ grow: 1 })).toEqual([1]);
      const [half, made] = [own.at(0.5), pressedByTurns(wrap, built.wound, 1.5)];
      expect(Buffer.from(half.barbs.positions.buffer).equals(Buffer.from(made.barbs.positions.buffer))).toBe(true);
      expect(Buffer.from(half.barbules.positions.buffer).equals(Buffer.from(made.barbules.positions.buffer))).toBe(true);
      // Tied off it is the copy the runner has made already.
      expect(own.at(1)).toBe(built.shell.fibers);
    }
    const [bead, , , , , abdomen, , , , thorax] = entry.pattern.steps;
    const bare = scenePatternOf({ ...entry, pattern: { ...entry.pattern, steps: [bead!, abdomen!, thorax!] } }, content.materials);
    const bodies = layersOf(bare.layers, "body");
    expect(bodies.map(({ step }) => step)).toEqual([1, 2]);
    for (const layer of bodies) {
      const built = bare.steps[layer.step]!;
      if (built.status !== "built" || built.kind !== "shell") throw new Error("both are built");
      expect(["ties", "changedBy", "presses"].filter((key) => key in layer)).toEqual([]);
      expect(layer.fibers.bundle).toBe(built.shell.fibers);
    }
  });

  it("draws the bunch the nymph's wing case is folded from as a tail is drawn, and knows which step takes it over", () => {
    const { layers, timeline, steps } = scenePatternOf(loaded("pheasant-tail-nymph-bh.json"), content.materials);
    const built = steps[8]!;
    if (built.status !== "built" || built.kind !== "tie_in") throw new Error("the nymph's ninth step ties in the fibers of its wing case");
    const [tail, bunch, ...others] = layersOf(layers, "tail");
    expect(others).toEqual([]);
    expect(bunch!.step).toBe(8);
    // It is bound by its middle, and drawn as its tips and its butts in one.
    const { fibers, butts } = built.tieIn;
    if (!butts) throw new Error("the bunch has its butts");
    const of = (set: "barbs" | "barbules") => [...fibers[set].positions, ...butts.fibers[set].positions];
    for (const set of ["barbs", "barbules"] as const) expect(Buffer.from(bunch!.fibers.bundle[set].positions.buffer).equals(Buffer.from(Float32Array.from(of(set)).buffer)), set).toBe(true);
    expect(bunch!.fibers.ramp).toEqual(tail!.fibers.ramp);
    expect(bunch!.held_mm).toEqual(built.tieIn.held_mm);
    expect(bunch!.thread.wrap).toBe(built.tieIn.wrap.geometry);
    expect(bunch!.thread.color).toBe(tail!.thread.color);
    expect(timeline.parts[layers.indexOf(bunch!)]!.stretches.map(({ move }) => move)).toEqual(["lay", "reach", "wind", "rest"]);
    // The wing case folds the bunch. Each body's own step presses its fibers first, where it is tied off. Then the rib lays down those of the abdomen, and the wing case presses the herl, which ends behind the turns of the whip finish. The tail stays as it is.
    expect(steps[10]).toMatchObject({ status: "built", kind: "wing_case", folds: 8 });
    expect([bunch, ...layersOf(layers, "body")].map((layer) => layer!.changedBy)).toEqual([[10], [5, 6], [9, 10]]);
    expect(tail!.changedBy).toBeUndefined();
  });

  it("draws the nymph's wing case where the runner has it, folded from the butts of its bunch, with the turns that go over it once its ends are cut, and the herl pressed down under it, in every pose", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
    const [built, wound] = [steps[10]!, steps[9]!];
    if (built.status !== "built" || built.kind !== "wing_case" || !built.wingCase.fromButts || wound.status !== "built" || wound.kind !== "shell" || !wound.shell.fibers) throw new Error("the wing case and the thorax are built");
    const { wingCase } = built;
    const { secure } = built.wingCase.fromButts;
    const [bunch, wing, herl] = [layersOf(layers, "tail")[1]!, layersOf(layers, "wing_case")[0]!, layersOf(layers, "body")[1]!];
    expect([wing.fibers.bundle, wing.spare.bundle]).toEqual([wingCase.fibers, wingCase.spare]);
    expect([wing.fibers.ramp, wing.spare.ramp]).toEqual([bunch.fibers.ramp, bunch.fibers.ramp]);
    expect([wing.thread.wrap, wing.secure!.wrap]).toEqual([wingCase.wrap.geometry, secure.geometry]);
    expect([wing.thread.color, wing.secure!.color]).toEqual([bunch.thread.color, bunch.thread.color]);
    // The tips are parted first, with the fly turned toward the tier, and it is turned back while the ends are lifted.
    expect(timeline.parts[layers.indexOf(wing)]!.stretches).toEqual([
      { move: "part", duration_s: 1, eased: true, turns: 0, turning: { from_deg: 0, to_deg: 40, by: 0.6 } },
      { move: "fold", duration_s: 1.5, eased: true, turns: 0 },
      { move: "set", duration_s: 1, eased: true, turns: 0 },
      brought("over", 0.5),
      { move: "tie", duration_s: wingCase.wrap.totalTurns * 0.6, eased: false, turns: wingCase.wrap.totalTurns },
      { move: "lift", duration_s: 0.6, eased: true, turns: 0, turning: { from_deg: 40, to_deg: 0, by: 1 } },
      snip(),
      TRIM,
      brought("reach", 0.5),
      { move: "wind", duration_s: secure.totalTurns * 0.6, eased: false, turns: secure.totalTurns },
      REST,
    ]);
    const same = (a: { barbs: { positions: Float32Array }; barbules: { positions: Float32Array } }, b: typeof a) =>
      ([[a.barbs, b.barbs], [a.barbules, b.barbules]] as const).every(([one, other]) => Buffer.from(one.positions.buffer).equals(Buffer.from(other.positions.buffer)));
    const start = { part: 0, fold: 0, set: 0, tie: 0, lift: 0, trim: 0, wind: 0 };
    const early = [{ part: 0.4 }, { part: 1, fold: 0.4 }, { part: 1, fold: 1, set: 0.6 }, { part: 1, fold: 1, set: 1, tie: 0.5 }];
    const late = [{ lift: 0.7 }, { lift: 1, trim: 0.5 }, { lift: 1, trim: 1, wind: 0.5 }].map((then) => ({ part: 1, fold: 1, set: 1, tie: 1, ...then }));
    for (const reveal of [...early, ...late].map((then) => ({ ...start, ...then }))) {
      const pose = { fold: reveal.fold, collar: reveal.tie, sweep: reveal.set, part: reveal.part, lift: reveal.lift, trim: cutAt(reveal.trim) };
      expect(wingPoseOf(reveal)).toEqual(pose);
      const [drawn, made] = [wing.at(wingPoseOf(reveal)), wingCaseAt(wingCase, pose)];
      expect(same(drawn.fibers, made.fibers) && same(drawn.spare, made.spare), JSON.stringify(pose)).toBe(true);
      const [fold, collar] = herl.presses![1]!.poseOf(reveal);
      expect(same(herl.presses![1]!.at(fold!, collar!), pressedUnder(wingCase, wound.shell.fibers, pose)), JSON.stringify(pose)).toBe(true);
    }
    expect(herl.presses![1]!.at(WING_DONE.fold, WING_DONE.collar)).toBe(built.presses[0]!.fibers);
  });

  it("draws a wing case that is folded from tips where the runner has it, in the colours of the bunch it is folded from, and the herl pressed down under it, in every pose", () => {
    const entry = { ...loaded("pheasant-tail-nymph-bh.json") };
    entry.pattern = fromTips(entry.pattern);
    const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
    const [built, wound] = [steps[10]!, steps[9]!];
    if (built.status !== "built" || built.kind !== "wing_case" || wound.status !== "built" || wound.kind !== "shell") throw new Error("the wing case and the thorax are built");
    const [bunch, wing, herl] = [layersOf(layers, "tail")[1]!, layersOf(layers, "wing_case")[0]!, layersOf(layers, "body")[1]!];
    expect(layersOf(layers, "wing_case")).toHaveLength(1);
    expect(wing.key).toBe(`${entry.file}|wingcase`);
    expect([wing.fibers.bundle, wing.spare.bundle]).toEqual([built.wingCase.fibers, built.wingCase.spare]);
    expect([wing.fibers.ramp, wing.spare.ramp]).toEqual([bunch.fibers.ramp, bunch.fibers.ramp]);
    expect(wing.thread.wrap).toBe(built.wingCase.wrap.geometry);
    expect(wing.thread.color).toBe(bunch.thread.color);
    expect(wing).not.toHaveProperty("secure");
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    expect(wing.span_mm).toEqual([built.wingCase.span.from * L, built.wingCase.span.to * L]);
    expect(timeline.parts[layers.indexOf(wing)]!.stretches).toEqual([
      { move: "fold", duration_s: 1.5, eased: true, turns: 0 },
      brought("over", 0.5),
      { move: "tie", duration_s: built.wingCase.wrap.totalTurns * 0.6, eased: false, turns: built.wingCase.wrap.totalTurns },
      { move: "set", duration_s: 1, eased: true, turns: 0 },
    ]);
    const { fibers } = wound.shell;
    if (!fibers) throw new Error("the thorax has its herl");
    // The buffers themselves: comparing whole bundles is slow.
    const same = (a: { barbs: { positions: Float32Array }; barbules: { positions: Float32Array } }, b: typeof a) =>
      ([[a.barbs, b.barbs], [a.barbules, b.barbules]] as const).every(([one, other]) => Buffer.from(one.positions.buffer).equals(Buffer.from(other.positions.buffer)));
    for (const pose of [{ fold: 0.4, collar: 0, sweep: 0 }, { fold: 1, collar: 0.5, sweep: 0 }, { fold: 1, collar: 1, sweep: 0.3 }]) {
      const [drawn, made] = [wing.at(pose), wingCaseAt(built.wingCase, pose)];
      expect(same(drawn.fibers, made.fibers) && same(drawn.spare, made.spare), JSON.stringify(pose)).toBe(true);
      expect(same(herl.presses![1]!.at(pose.fold, pose.collar), pressedUnder(built.wingCase, fibers, pose)), JSON.stringify(pose)).toBe(true);
    }
    // Finished, the herl is the copy the runner has made already, and it is not made again while the legs go back.
    expect(herl.presses![1]!.poseOf({ fold: 1, tie: 1, set: 0.5 })).toEqual([1, 1]);
    expect(herl.presses![1]!.at(WING_DONE.fold, WING_DONE.collar)).toBe(built.presses[0]!.fibers);
  });

  it("draws the nymph's wire and its rib where the runner has them, in the library's copper, and the abdomen's fibers laid down beside the wire, in every pose", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { layers, timeline, steps } = scenePatternOf(entry, content.materials);
    const [tied, wound, built] = [steps[4]!, steps[5]!, steps[6]!];
    if (tied.status !== "built" || tied.kind !== "wire_tie_in" || built.status !== "built" || built.kind !== "rib") throw new Error("the wire is tied in and wound as a rib");
    if (wound.status !== "built" || wound.kind !== "shell" || !wound.shell.fibers) throw new Error("the abdomen has its fibers");
    const [wire, rib, abdomen] = [layersOf(layers, "tied_wire")[0]!, layersOf(layers, "rib")[0]!, layersOf(layers, "body")[0]!];
    expect([wire, rib].map(({ key }) => key)).toEqual([`${entry.file}|rib_tiein`, `${entry.file}|rib`]);
    expect(wire.wire).toBe(tied.tieIn.geometry);
    expect(wire.thread.wrap).toBe(tied.tieIn.wrap.geometry);
    expect([wire.leavesAt, wire.held_mm]).toEqual([tied.tieIn.leavesAt, tied.tieIn.held_mm]);
    expect(rib.wire).toBe(built.rib.geometry);
    const copper = content.materials["copper_wire_small"]!;
    if (copper.kind !== "wire") throw new Error("the rib is of the library's copper wire");
    for (const { look } of [wire, rib]) expect(look).toEqual({ color: copper.pbr.color, metalness: copper.pbr.metalness, roughness: copper.pbr.roughness });
    // The rib takes the wire's free end, so that step's layer goes by it, and so does the abdomen's, once it is tied off.
    expect([wire.changedBy, abdomen.changedBy]).toEqual([[6], [5, 6]]);
    expect(timeline.parts[layers.indexOf(rib)]!.stretches.map(({ move }) => move)).toEqual(["ahead", "take", "wind", "over", "tie", "break"]);
    // Its turns of thread are the runner's own, in the thread's colour, and X-ray sees through all of them.
    const thread = content.materials[built.off!.wrap.material]!;
    expect(rib.thread).toMatchObject({ kind: "thread", key: rib.key, step: 6, color: thread.kind === "thread" ? thread.color : "", covers: [[0, 1]] });
    expect(rib.thread!.wrap).toBe(built.off!.wrap.geometry);
    const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
    for (const pose of [{ take: 0.4, wind: 0, break: 0 }, { take: 1, wind: 0.3, break: 0 }]) {
      expect(same(rib.at(pose).positions, ribAt(built.rib, pose).positions), JSON.stringify(pose)).toBe(true);
      // The turns that tie the rib off press nothing here, so the abdomen is not asked again for each of them.
      expect(abdomen.presses![1]!.poseOf({ ...pose, tie: 0 })).toEqual([pose.take, pose.wind, 1]);
      const [laid, made] = [abdomen.presses![1]!.at(pose.take, pose.wind, 1), caughtUnder(built.rib, wound.shell.fibers, pose)];
      expect(same(laid.barbules.positions, made.barbules.positions) && same(laid.barbs.positions, made.barbs.positions), JSON.stringify(pose)).toBe(true);
    }
    // Finished, both are what the runner has made already.
    expect(rib.at({ take: 1, wind: 1 })).toBe(built.rib.geometry);
    expect(abdomen.presses![1]!.at(1, 1, 1)).toBe(built.presses[0]!.fibers);
  });

  it("starts the nymph's thread behind its lead, on the bare shank, where the pattern asks for it", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { steps } = scenePatternOf(entry, content.materials);
    const lead = steps[1]!;
    const base = steps[2]!;
    if (lead.status !== "built" || lead.kind !== "wire") throw new Error("the lead is built, as a wire");
    if (base.status !== "built" || base.kind !== "thread") throw new Error("the thread base is built, as a thread");
    if (base.step.op !== "thread_wrap") throw new Error("the nymph's third step is its thread base");
    expect(base.step.params.from).toBe(0.51);
    expect("seated" in base).toBe(false);
    // No vertex of the thread is in front of the lead's rear end, so the thread never covers it. The bare shank between
    // them is a tenth of a millimetre or so.
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    const front = Math.min(...xsOf(base.wrap.geometry.positions));
    const rear = Math.max(...xsOf(lead.wrap.geometry.positions));
    expect(front).toBeGreaterThan(rear);
    expect(front - rear).toBeLessThan(0.13);
    expect(rear).toBeLessThanOrEqual(lead.wrap.span.to * L + 1e-6);
  });

  it("starts a thread that asks to start under the bead right behind it, and says it was moved there", () => {
    // The nymph as it was before its lead wire: the bead, and a thread base from under it.
    const old = structuredClone(ptn) as { steps: { id: string; params: Record<string, unknown> }[] };
    old.steps = old.steps.filter((step) => step.id !== "weight");
    old.steps.find((step) => step.id === "base")!.params.from = 0.08;
    const without = loadContent(armatures, materials, { "old-nymph.json": old });
    const entry = only(without.patterns, "old-nymph.json");
    if (!entry.ok) throw new Error("expected the pattern to load");
    const { steps, layers } = scenePatternOf(entry, without.materials);
    expect(layers.map(({ kind }) => kind)).toEqual(["bead", "thread", "tail", "tied_wire", "body", "rib", "thread", "tail", "body", "wing_case", "thread", "cement", "tools", "hand"]);
    const bead = steps[0]!;
    const base = steps[1]!;
    if (bead.status !== "built" || bead.kind !== "bead") throw new Error("the bead is built, as a bead");
    if (base.status !== "built" || base.kind !== "thread") throw new Error("the thread base is built, as a thread");
    if (base.step.op !== "thread_wrap") throw new Error("the second step is the thread base");
    // The pattern asks for a start under the bead. The thread is built from the first place behind it.
    expect(base.step.params.from).toBe(0.08);
    expect(base.step.params.from).toBeLessThan(bead.bead.span.to);
    expect(base.seated).toEqual([{ field: "from", asked: 0.08, at: 51 / 255, against: "bead", by: "bead" }]);
    expect(base.seated![0]!.at).toBeGreaterThan(bead.bead.span.to);
    // No vertex of the thread is in front of the bead's rear rim.
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    const front = Math.min(...xsOf(base.wrap.geometry.positions));
    expect(front).toBeGreaterThan(bead.bead.span.to * L);
    expect(front - bead.bead.span.to * L).toBeLessThan(L / (PROFILE_SAMPLES - 1));
  });

  it("draws no bead and no wire on the Red Frances, and moves none of its steps", () => {
    const { layers, steps } = scenePatternOf(loaded("red-frances-tube.json"), content.materials);
    expect(layers.map(({ kind }) => kind)).toEqual(["thread", "thread", "tools", "hand"]);
    for (const outcome of steps) expect("seated" in outcome, outcome.step.id).toBe(false);
  });
});
