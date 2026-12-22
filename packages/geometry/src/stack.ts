/**
 * The step runner: a pattern's steps built one on another, in order, starting
 * from the bare armature (docs/ARCHITECTURE.md, section 5).
 *
 * Each step that an operation generator exists for is built on the surface
 * the steps before it left, and the surface it leaves is what the next step
 * is built on. Two operations have a generator so far: bead and thread_wrap.
 * Every other step is reported as not built yet and leaves the surface as it
 * was, so a step after it lies where it would without it. A step its
 * generator refuses is reported with the generator's reason and also leaves
 * the surface as it was.
 *
 * A bead is rigid, and nothing is wound on it. So the runner keeps what each
 * built bead reports as its keep-out, and seats every later thread_wrap
 * against them before it calls the generator: an end of the wrap that lies
 * under a bead is moved to rest against it, and a wrap that lies wholly under
 * a bead or runs across one is refused (seating.ts has the rule, bead.ts the
 * reading behind it). The generator is then called with the moved stations,
 * and does not know about beads. A step that is not moved is handed its own
 * params object, and a moved one a copy. What was moved is listed on the
 * step's outcome, whether it was then built or refused. A refused bead leaves
 * the surface and the keep-outs as they were, like a refused thread.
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
import { bead, type BeadResult } from "./bead";
import { seatedShown, seatSpan, type KeepOut, type Seated } from "./seating";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What became of one step. */
export type StepOutcome =
  /**
   * Built, a thread_wrap step: the thread it laid. `seated` lists what was
   * moved to rest the step against a bead, and is absent when nothing was.
   */
  | { readonly status: "built"; readonly kind: "thread"; readonly step: Step; readonly wrap: ThreadWrapResult; readonly seated?: readonly Seated[] }
  /** Built, a bead step: the bead it placed. */
  | { readonly status: "built"; readonly kind: "bead"; readonly step: Step; readonly bead: BeadResult }
  /** No generator exists for the step's operation yet. */
  | { readonly status: "not_built"; readonly step: Step }
  /**
   * The step was refused, for the reason given, in English for the console:
   * by its generator, or by seating. `seated` lists what was moved before
   * that, and is absent when nothing was. The reason of a step that was moved
   * ends by saying what was moved, because the stations it names are then not
   * all the pattern's own.
   */
  | { readonly status: "refused"; readonly step: Step; readonly reason: string; readonly seated?: readonly Seated[] };

/** A pattern's steps, built one on another. */
export interface SteppedPattern {
  /** One outcome for each of the pattern's steps, in the pattern's order. */
  readonly steps: readonly StepOutcome[];
  /** The surface after the last step. */
  readonly surface: RadiusProfile;
  /** The keep-out of every built bead, in the order the beads were built. */
  readonly keepOuts: readonly KeepOut[];
}

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Builds a pattern's steps in order on its armature. `geometry` is the
 * armature the pattern is tied on, as buildArmature makes it, and `materials`
 * the library its steps' materials are looked up in. The pattern is read, not
 * checked: give it one the schema has accepted.
 */
export function stackSteps(pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  let surface = bareRadiusProfile(geometry);
  const steps: StepOutcome[] = [];
  const keepOuts: KeepOut[] = [];
  for (const step of pattern.steps) {
    if (step.op === "bead") {
      let placed: BeadResult;
      try {
        placed = bead(step.params, geometry, surface, pattern.seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      steps.push({ status: "built", kind: "bead", step, bead: placed });
      surface = placed.over;
      keepOuts.push({ by: step.id, ...placed.keepOut });
      continue;
    }
    if (step.op === "thread_wrap") {
      const { params, seated, refused } = seatSpan(step.params, keepOuts);
      // An unmoved step's outcome has no `seated` at all, and its reason is the generator's own, word for word.
      const moved = seated.length > 0 ? { seated } : {};
      const afterSeating = seated.length > 0 ? ` (the step was seated first: ${seatedShown(seated)})` : "";
      if (refused !== undefined) {
        steps.push({ status: "refused", step, reason: refused + afterSeating, ...moved });
        continue;
      }
      let wrap: ThreadWrapResult;
      try {
        wrap = threadWrap(params, geometry, surface, pattern.seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      steps.push({ status: "built", kind: "thread", step, wrap, ...moved });
      surface = wrap.over;
      continue;
    }
    steps.push({ status: "not_built", step });
  }
  return { steps, surface, keepOuts };
}
