import { buildArmature, PROFILE_SAMPLES, stackSteps, type StepOutcome } from "@hnyta/geometry";
import { armatureRadius_mm, tyingLength_mm, type Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armatures from "../../../content/armatures.json";
import materials from "../../../content/materials.json";
import ptn from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import frances from "../../../content/patterns/red-frances-tube.json";
import { loadContent, type PatternEntry } from "../src/content";
import { BEAD_FINISH } from "../src/scene/look";
import { scenePatternOf } from "../src/scene/sceneArmature";

const PATTERNS = { "red-frances-tube.json": frances, "pheasant-tail-nymph-bh.json": ptn };

function only(entries: readonly PatternEntry[], file: string): PatternEntry {
  const entry = entries.find((e) => e.file === file);
  if (!entry) throw new Error(`no entry for ${file}`);
  return entry;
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
    broken.steps[1]!.params.material = "no_such_thread";
    const content = loadContent(armatures, materials, { ...PATTERNS, "pheasant-tail-nymph-bh.json": broken });
    const failed = only(content.patterns, "pheasant-tail-nymph-bh.json");
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.issues.map((i) => i.path)).toContain("steps.1.params.material");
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

    it(`builds the steps of ${entry.file}: its beads and thread wraps are built, each as its own kind, and nothing else yet`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { steps } = scenePatternOf(entry, content.materials);
      expect(steps.map((outcome) => outcome.step)).toEqual(entry.pattern.steps);
      // What became of each step, by its operation: the two operations with a generator are built, the rest wait for theirs.
      const became = (outcome: StepOutcome) => (outcome.status === "built" ? `built ${outcome.kind}` : outcome.status);
      const expected = (step: Step) => (step.op === "bead" ? "built bead" : step.op === "thread_wrap" ? "built thread" : "not_built");
      expect(steps.map(became)).toEqual(entry.pattern.steps.map(expected));
    });

    it(`draws the one thread of ${entry.file} in the library's colour`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { threads, steps } = scenePatternOf(entry, content.materials);
      const base = entry.pattern.steps.find((step) => step.op === "thread_wrap");
      if (base?.op !== "thread_wrap") throw new Error("each library pattern has a thread base");
      const thread = content.materials[base.params.material];
      if (thread?.kind !== "thread") throw new Error("a thread base is laid in thread");
      expect(threads).toHaveLength(1);
      expect(threads[0]!.color).toBe(thread.color);
      expect(threads[0]!.key).toBe(`${entry.file}|${base.id}`);
      expect(threads[0]!.wrap.segmentCount).toBeGreaterThan(0);
      // The thread drawn is the runner's own wrap, with the turns the player paces it by.
      const built = steps.find((outcome) => outcome.step === base);
      if (built?.status !== "built" || built.kind !== "thread") throw new Error("the thread base is built, as a thread");
      expect(threads[0]!.wrap).toBe(built.wrap.geometry);
      expect(threads[0]!.totalTurns).toBe(built.wrap.totalTurns);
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

  it("draws the nymph's bead at its seat, with the library's own colour and metalness", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { beads, steps, surface } = scenePatternOf(entry, content.materials);
    const step = entry.pattern.steps[0]!;
    if (step.op !== "bead") throw new Error("the nymph starts with its bead");
    const built = steps[0]!;
    if (built.status !== "built" || built.kind !== "bead") throw new Error("the bead is built, as a bead");
    expect(beads).toHaveLength(1);
    const drawn = beads[0]!;
    expect(drawn.key).toBe(`${entry.file}|${step.id}`);
    // The bead drawn is the runner's own mesh, placed by the runner's own frame.
    expect(drawn.mesh).toBe(built.bead.geometry.mesh);
    expect(drawn.seat).toBe(built.bead.seat.frame);
    const material = content.materials[step.params.material];
    if (material?.kind !== "bead") throw new Error("a bead step places a bead");
    expect(material.pbr).toEqual({ color: "#c46a32", metalness: 1 });
    expect(drawn.look).toEqual({ color: "#c46a32", metalness: 1, roughness: BEAD_FINISH.roughness });
    // The surface the view is framed by holds the bead: half its width at its thickest.
    expect(Math.max(...surface.radii_mm)).toBeCloseTo(material.od_mm / 2, 5);
  });

  it("starts the nymph's thread right behind its bead, and says it was moved there", () => {
    const entry = loaded("pheasant-tail-nymph-bh.json");
    const { steps } = scenePatternOf(entry, content.materials);
    const bead = steps[0]!;
    const base = steps[1]!;
    if (bead.status !== "built" || bead.kind !== "bead") throw new Error("the bead is built, as a bead");
    if (base.status !== "built" || base.kind !== "thread") throw new Error("the thread base is built, as a thread");
    if (base.step.op !== "thread_wrap") throw new Error("the nymph's second step is its thread base");
    // The pattern asks for a start under the bead. The thread is built from the first place behind it.
    expect(base.step.params.from).toBe(0.08);
    expect(base.step.params.from).toBeLessThan(bead.bead.span.to);
    expect(base.seated).toEqual([{ field: "from", asked: 0.08, at: 55 / 255, against: "bead", by: "bead" }]);
    expect(base.seated![0]!.at).toBeGreaterThan(bead.bead.span.to);
    // No vertex of the thread is in front of the bead's rear rim.
    const L = tyingLength_mm(entry.armature, entry.pattern.armature.size);
    let front = Infinity;
    for (let i = 0; i < base.wrap.geometry.positions.length; i += 3) front = Math.min(front, base.wrap.geometry.positions[i]!);
    expect(front).toBeGreaterThan(bead.bead.span.to * L);
    expect(front - bead.bead.span.to * L).toBeLessThan(L / (PROFILE_SAMPLES - 1));
  });

  it("draws no bead on the Red Frances, and moves none of its steps", () => {
    const { beads, steps } = scenePatternOf(loaded("red-frances-tube.json"), content.materials);
    expect(beads).toEqual([]);
    for (const outcome of steps) expect("seated" in outcome, outcome.step.id).toBe(false);
  });
});
