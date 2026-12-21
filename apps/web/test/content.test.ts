import { armatureRadius_mm, tyingLength_mm } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armatures from "../../../content/armatures.json";
import materials from "../../../content/materials.json";
import ptn from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import frances from "../../../content/patterns/red-frances-tube.json";
import { loadContent, type PatternEntry } from "../src/content";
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

    it(`builds the steps of ${entry.file}, its one thread drawn in the library's colour`, () => {
      if (!entry.ok) throw new Error("expected the pattern to load");
      const { threads, steps } = scenePatternOf(entry, content.materials);
      expect(steps.map((outcome) => outcome.step)).toEqual(entry.pattern.steps);
      expect(steps.map((outcome) => outcome.status)).toEqual(entry.pattern.steps.map((step) => (step.op === "thread_wrap" ? "built" : "not_built")));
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
      if (built?.status !== "built") throw new Error("the thread base is built");
      expect(threads[0]!.wrap).toBe(built.wrap.geometry);
      expect(threads[0]!.totalTurns).toBe(built.wrap.totalTurns);
    });
  }
});
