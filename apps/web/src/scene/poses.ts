/**
 * From how far a step is to the geometry package's own word for it, for the
 * steps that pose a wire or fibers: a wing case's WingPose, a rib's RibPose,
 * and how much of a whip finish is wound. The layers that follow them use it:
 * the wing case and the rib themselves, the wing case that a whip finish holds
 * down, and the bodies whose fibers all three press.
 */
import type { FiberBundle, RibPose, WingPose } from "@hnyta/geometry";
import type { Reveal } from "../play";

/** The pose of a wing case this far on. A move that `reveal` leaves out is done. */
export const wingPoseOf = (reveal: Reveal): WingPose => ({ fold: reveal.fold ?? 1, collar: reveal.tie ?? 1, sweep: reveal.set ?? 1 });

/** The pose of a rib this far on, in the same way: one that had no free end to take has it taken from the first. */
export const ribPoseOf = (reveal: Reveal): RibPose => ({ take: reveal.take ?? 1, wind: reveal.wind ?? 1 });

/** How much of the turns of a whip finish is wound this far on, in the same way. */
export const whipPoseOf = (reveal: Reveal): number => reveal.wind ?? 1;

/** How a later step lays down the fibers of a body that is wound already. */
export interface Pressing {
  /** How far the later step is, in the moves of it that lay the fibers down. */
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
