/**
 * What is cut off, as the app draws it: whole until the move begins that takes
 * it away, and apart from what stays in the first frame after that, on every
 * kind of armature. Where each cut is, and how it goes, is the geometry
 * package's, and tested there (its cuts.test.ts).
 */
import type { Cut, StepOutcome } from "@hnyta/geometry";
import { Mesh, type BufferGeometry, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { library } from "../../../packages/geometry/test/fixtures";
import { OTHER_PATTERNS } from "../../../packages/geometry/test/otherFlies";
import { loadContent } from "../src/content";
import { progressAt, revealAt, type Move } from "../src/play";
import { playLayers, showLayers, type PlayedLayer, type SceneLayer } from "../src/scene/layers";
import { cutAt, GONE_AT_ONCE } from "../src/scene/poses";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { bodyParts, wingParts } from "./bodyParts";

type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;

const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
const [entry] = content.patterns;
if (!entry?.ok) throw new Error("the nymph loads");
/** The nymph on every kind of armature, and the Red Frances, as the app has them. */
const FLIES = OTHER_PATTERNS.map(([name, pattern]) => ({ name, scene: scenePatternOf({ ...entry, pattern, armature: library[pattern.armature.model]! }, content.materials) }));
type Scene = (typeof FLIES)[number]["scene"];

/** Where what a step leaves over is cut, from what was built of it. */
function cutOf(outcome: StepOutcome): Cut | undefined {
  if (outcome.status !== "built") return undefined;
  if (outcome.kind === "tail") return outcome.tail.butts?.cut;
  if (outcome.kind === "shell") return outcome.ties?.strand?.cut;
  if (outcome.kind === "wing_case") return outcome.wingCase.fromButts?.cut;
  return outcome.kind === "thread" ? outcome.start?.cut : undefined;
}

/** The mesh that draws what is cut off, of a layer that has one. */
function cutOffOf(layer: SceneLayer, { mesh }: PlayedLayer): Drawable | undefined {
  const under = mesh.children as Drawable[];
  if (layer.kind === "tail") return under[4];
  if (layer.kind === "body") return bodyParts({ mesh }, layer).free?.[0];
  if (layer.kind === "wing_case") return wingParts({ mesh })[2];
  if (layer.kind === "thread") return under[0];
  return layer.kind === "hand" ? under.at(-1) : undefined;
}

/** How far along the way of a cut's end the nearest is that is drawn of a mesh, in millimetres from the cut. */
function nearest_mm({ geometry, position }: Drawable, { at, end }: Pick<Cut, "at" | "end">): number {
  const places = geometry.getAttribute("position").array;
  const { start, count } = geometry.drawRange;
  /** 1 on a fiber, and 0 on its fuzz, some of which stays with what is left. */
  const quills = geometry.getAttribute("aside")?.array;
  const indices = geometry.getIndex()!.array;
  let least = Infinity;
  for (let i = start; i < Math.min(start + count, indices.length); i++) {
    if (quills && quills[3 * indices[i]! + 2] === 0) continue;
    const along = position.toArray().reduce((sum, moved, axis) => sum + (places[3 * indices[i]! + axis]! + moved - at[axis]!) * end[axis]!, 0);
    if (along < least) least = along;
  }
  return least;
}

const movesOf = ({ timeline }: Scene, step: number): readonly Move[] => timeline.parts.find((part) => part.step === step)!.stretches.map(({ move }) => move);

/** The moment a move of a step begins, in seconds. */
function beginsAt({ timeline }: Scene, step: number, move: Move): number {
  const part = timeline.parts.find((each) => each.step === step)!;
  const at = part.stretches.findIndex((stretch) => stretch.move === move);
  if (at < 0) throw new Error(`step ${step + 1} has no ${move}`);
  return part.stretches.slice(0, at).reduce((sum, { duration_s }) => sum + duration_s, part.start_s);
}

describe("how far what is cut has gone", () => {
  it("is nothing until its move begins, a fifth of the way at once, and all of it at the end", () => {
    expect([-1, 0, 1e-9, 0.5, 1].map(cutAt)).toEqual([0, 0, expect.closeTo(GONE_AT_ONCE, 6), expect.closeTo(0.6, 12), 1]);
    expect(GONE_AT_ONCE).toBe(0.2);
  });

  it.each(FLIES)("$name: is seen as a gap in the first frame after each cut, and not before it", ({ name, scene }) => {
    const drawn = playLayers(scene.layers, scene.timeline, null);
    const trimmed = scene.steps.flatMap((outcome, step) => {
      const cut = cutOf(outcome);
      if (!cut || !movesOf(scene, step).includes("trim")) return [];
      const at = scene.layers.findIndex((layer) => layer.step === step && layer.kind !== "hand");
      const mesh = cutOffOf(scene.layers[at]!, drawn[at]!)!;
      const [before, after] = [0, 1 / 60].map((later) => {
        showLayers(drawn, revealAt(scene.timeline, progressAt(scene.timeline, beginsAt(scene, step, "trim") + later)));
        return nearest_mm(mesh, cut);
      });
      expect(before, outcome.step.id).toBeLessThan(0.02);
      // What is held up goes further at once than a rope, which stands free of the turns already.
      expect(after, outcome.step.id).toBeGreaterThan(outcome.step.op === "herl_wrap" ? 0.19 : 0.28);
      return [outcome.step.id];
    });
    // The Red Frances' loose end is trimmed while its thread is still wound.
    expect(trimmed).toEqual(name === "the Red Frances" ? [] : ["base", "tail", "abdomen", "thorax", "wingcase"]);
  });
});
