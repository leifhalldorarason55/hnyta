import { armatureMesh, buildArmature, stackSteps, type StepOutcome } from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import { lookOf } from "./look";
import type { SceneArmature } from "./Scene";
import type { SceneThread } from "./ThreadMesh";

/** What the scene draws for a pattern, and what became of each of its steps. */
export interface ScenePattern {
  readonly armature: SceneArmature;
  /** Every wrap drawn, in the order of the steps. */
  readonly threads: readonly SceneThread[];
  /** One outcome for each of the pattern's steps, in its order. */
  readonly steps: readonly StepOutcome[];
}

/**
 * Builds what the scene draws for a pattern: its armature, and its steps built
 * one on another. Throws if the geometry package refuses the armature. A step
 * it refuses is in `steps`, with the reason.
 */
export function scenePatternOf(entry: LoadedPattern, materials: MaterialLibrary): ScenePattern {
  const { model, size } = entry.pattern.armature;
  const geometry = buildArmature(entry.armature, size);
  const { steps } = stackSteps(entry.pattern, geometry, materials);
  const threads = steps.flatMap((outcome): SceneThread[] => {
    if (outcome.status !== "built") return [];
    const material = materials[outcome.wrap.material];
    // The generator lays only thread, so the material is always a thread; this keeps the types honest.
    if (material?.kind !== "thread") return [];
    return [{ key: `${entry.file}|${outcome.step.id}`, wrap: outcome.wrap.geometry, color: material.color, totalTurns: outcome.wrap.totalTurns }];
  });
  return {
    armature: {
      key: `${entry.file}|${model}|${size}`,
      mesh: armatureMesh(geometry),
      look: lookOf(entry.armature),
      tyingLength_mm: geometry.tyingZone.length_mm,
      bareRadius_mm: geometry.bareRadius_mm,
    },
    threads,
    steps,
  };
}
