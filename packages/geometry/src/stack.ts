/**
 * The step runner: a pattern's steps built one on another, in order, starting
 * from the bare armature (docs/ARCHITECTURE.md, section 5).
 *
 * Each step that an operation generator exists for is built on the surface
 * the steps before it left, and the surface it leaves is what the next step
 * is built on. Only thread_wrap has a generator so far. Every other step is
 * reported as not built yet and leaves the surface as it was, so a step after
 * it lies where it would without it. A step its generator refuses is reported
 * with the generator's reason and also leaves the surface as it was.
 *
 * The pattern's seed is passed to every generator unchanged. Giving each step
 * a seed of its own, derived from the pattern's seed and the step's id, waits
 * for the first operation that reads one: nothing does yet.
 *
 * Nothing is kept between calls. Building only the steps after an edit waits
 * for the designer.
 */
import type { MaterialLibrary, Pattern, Step } from "@hnyta/schema";
import { bareRadiusProfile } from "./armature";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What became of one step. */
export type StepOutcome =
  /** Built: for a thread_wrap step, the thread it laid. */
  | { readonly status: "built"; readonly step: Step; readonly wrap: ThreadWrapResult }
  /** No generator exists for the step's operation yet. */
  | { readonly status: "not_built"; readonly step: Step }
  /** The generator refused the step, for the reason given, in English for the console. */
  | { readonly status: "refused"; readonly step: Step; readonly reason: string };

/** A pattern's steps, built one on another. */
export interface SteppedPattern {
  /** One outcome for each of the pattern's steps, in the pattern's order. */
  readonly steps: readonly StepOutcome[];
  /** The surface after the last step. */
  readonly surface: RadiusProfile;
}

/**
 * Builds a pattern's steps in order on its armature. `geometry` is the
 * armature the pattern is tied on, as buildArmature makes it, and `materials`
 * the library its steps' materials are looked up in. The pattern is read, not
 * checked: give it one the schema has accepted.
 */
export function stackSteps(pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  let surface = bareRadiusProfile(geometry);
  const steps: StepOutcome[] = [];
  for (const step of pattern.steps) {
    if (step.op !== "thread_wrap") {
      steps.push({ status: "not_built", step });
      continue;
    }
    let wrap: ThreadWrapResult;
    try {
      wrap = threadWrap(step.params, geometry, surface, pattern.seed, materials);
    } catch (error) {
      steps.push({ status: "refused", step, reason: error instanceof Error ? error.message : String(error) });
      continue;
    }
    steps.push({ status: "built", step, wrap });
    surface = wrap.over;
  }
  return { steps, surface };
}
