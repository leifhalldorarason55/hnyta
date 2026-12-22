/**
 * The step list: each step's operation name, its material, whether it is
 * drawn, and whether it was moved to rest against something or pushed into
 * it. Pure, so the names are checked by the compiler and the rest by tests.
 */
import type { Seated, StepOutcome } from "@hnyta/geometry";
import type { MaterialLibrary, Step } from "@hnyta/schema";
import type { MessageKey } from "./i18n/catalog";

/** Every operation's name in the catalog. A new operation in the schema fails to compile until it has one. */
export const OP_NAME: { readonly [Op in Step["op"]]: MessageKey } = {
  bead: "op.bead",
  thread_wrap: "op.thread_wrap",
  wire_wrap: "op.wire_wrap",
  tail_tie_in: "op.tail_tie_in",
  tie_in: "op.tie_in",
  fiber_wrap: "op.fiber_wrap",
  herl_wrap: "op.herl_wrap",
  dubbing_body: "op.dubbing_body",
  rib_helix: "op.rib_helix",
  hackle_palmer: "op.hackle_palmer",
  hackle_collar: "op.hackle_collar",
  wing_case: "op.wing_case",
  whip_finish: "op.whip_finish",
};

/** What the list says of a step. */
export const STATE_TEXT: { readonly [Status in StepOutcome["status"]]: MessageKey } = {
  built: "step.drawn",
  not_built: "step.notDrawn",
  refused: "step.refused",
};

/** What the list says of a step that was moved: to rest against a bead, or into a bead's bore. A new place to move one to fails to compile until it has a message. */
export const SEATED_TEXT: { readonly [Against in Seated["against"]]: MessageKey } = {
  bead: "step.seated.bead",
  bore: "step.seated.bore",
};

/**
 * The lines the list adds to a step the runner moved: one for each kind of
 * place it was moved to, however many of its ends were moved there. A step
 * that was not moved has none. A step that was moved and then refused has
 * them too: the move is part of why.
 */
export function seatedLines(outcome: StepOutcome): readonly MessageKey[] {
  const seated = "seated" in outcome ? (outcome.seated ?? []) : [];
  return [...new Set(seated.map((move) => SEATED_TEXT[move.against]))];
}

/** The id of the material a step names, if it names one that is in the library. A whip finish may name none, and a wing case folds another step's. */
export function materialOf(step: Step, materials: MaterialLibrary): string | undefined {
  const id = "material" in step.params ? step.params.material : undefined;
  return id !== undefined && Object.prototype.hasOwnProperty.call(materials, id) ? id : undefined;
}

/** How many of the steps are drawn, and how many there are. */
export function drawnCount(outcomes: readonly StepOutcome[]): { readonly drawn: number; readonly total: number } {
  return { drawn: outcomes.filter((outcome) => outcome.status === "built").length, total: outcomes.length };
}
