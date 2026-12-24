/**
 * From how far a step is to the geometry package's own word for it, for the
 * steps that pose a wire, fibers or a drop: a wing case's WingPose, a rib's
 * RibPose, a head cement's CementPose, and how much of a whip finish is wound.
 * The layers that follow them use it: the wing case, the rib and the cement
 * themselves, the wing case that a whip finish holds down, and the bodies whose
 * fibers a wing case, a rib and a whip finish press. So do the ties of a body,
 * which are moves of the body's own step: the turns that tie it off press its
 * fibers, and its free end is posed by the last four of them, from being taken
 * up to being trimmed. The turns that tie a rib off are a move of its step too.
 */
import type { CementPose, FiberBundle, RibPose, StrandPose, WingPose } from "@hnyta/geometry";
import type { Reveal } from "../play";

/** The pose of a wing case this far on. A move that `reveal` leaves out is done. */
export const wingPoseOf = (reveal: Reveal): WingPose => ({ fold: reveal.fold ?? 1, collar: reveal.tie ?? 1, sweep: reveal.set ?? 1 });

/** The pose of a rib this far on, in the same way: one that had no free end to take has it taken from the first. */
export const ribPoseOf = (reveal: Reveal): RibPose => ({ take: reveal.take ?? 1, wind: reveal.wind ?? 1, break: reveal.break ?? 1 });

/** How much of the turns of a whip finish is wound this far on, in the same way. */
export const whipPoseOf = (reveal: Reveal): number => reveal.wind ?? 1;

/** The pose of a head cement this far on, in the same way. */
export const cementPoseOf = (reveal: Reveal): CementPose => ({ touch: reveal.touch ?? 1, spread: reveal.spread ?? 1 });

/** How much of the turns that tie a body or a rib off is wound this far on, in the same way. */
export const tiePoseOf = (reveal: Reveal): number => reveal.tie ?? 1;

/** The pose of the free end of a body of so many turns this far on. Before it is laid in place it hangs as it does after. One of a body that no turns tie off is never tied: it stays as it was wound until it is trimmed. */
export const strandPoseOf = (reveal: Reveal, turns: number, tiedOff: boolean): StrandPose => ({ take: reveal.take ?? 1, wound: (reveal.grow ?? 1) * turns, tie: tiedOff ? tiePoseOf(reveal) : 0, trim: reveal.trim ?? 1 });

/** How the fibers of a body that is wound already are laid down: by the turns that tie it off, or by a later step. */
export interface Pressing {
  /** How far the step that does it is, in the moves of it that lay the fibers down. */
  readonly poseOf: (later: Reveal) => readonly number[];
  /** The body's fibers when those moves are so far on. */
  readonly at: (...moves: readonly number[]) => FiberBundle;
}

/** Runs `act` when what it is given is not what it was given last. `at` is what holds already. A layer is shown again for every frame drawn, and most of them only turn the view. */
export function onChange<T extends readonly number[]>(act: (...at: T) => void, at: T): (...next: T) => void {
  let last = at;
  return (...next) => {
    if (next.length === last.length && next.every((value, i) => value === last[i])) return;
    last = next;
    act(...next);
  };
}
