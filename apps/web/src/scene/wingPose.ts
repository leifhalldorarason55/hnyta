/**
 * From how far a wing case's step is to the geometry package's own word for
 * it, a WingPose, for the layers that follow it: the wing case itself, and the
 * bodies whose fibers it presses down.
 */
import type { WingPose } from "@hnyta/geometry";
import type { Reveal } from "../play";

/** The pose of a wing case this far on. A move that `reveal` leaves out is done. */
export const poseOf = (reveal: Reveal): WingPose => ({ fold: reveal.fold ?? 1, collar: reveal.tie ?? 1, sweep: reveal.set ?? 1 });

/** Runs `act` when what it is given is not what it was given last. `at` is what holds already. A layer is shown again for every frame drawn, and most of them only turn the view. */
export function onChange<T extends readonly number[]>(act: (...at: T) => void, at: T): (...next: T) => void {
  let last = at;
  return (...next) => {
    if (next.every((value, i) => value === last[i])) return;
    last = next;
    act(...next);
  };
}
