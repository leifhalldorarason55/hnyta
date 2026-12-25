/**
 * How the tier's tools come, work and leave, by how far the moves are that they
 * are for (play.ts). Pure, so it is tested without a renderer. Where a tool works
 * and which way it lies there follows from what was built (sceneArmature.ts);
 * this says how far from there it is, how far open, and how much of it is seen.
 *
 * THE SCISSORS go by two moves: the one that brings and closes them ("snip"),
 * and the one in which what they cut off goes ("trim", or "cut" for the thread).
 * They come along their own length, so that nothing of them sweeps over the fly.
 * They stand still and open for a moment, and close. The blades meet as the
 * first move ends. They stay shut and still while the piece comes away, and
 * then leave as they came. Only one of the blades moves: the other lies along
 * what is to be cut from the start (the geometry package's cuts.ts).
 *
 * THE NEEDLE brings a drop of cement on its point ("touch"), and leaves while
 * the drop spreads ("spread").
 *
 * No tool is there from one moment to the next: it is seen more and more as it
 * comes in, and less and less as it leaves.
 */
import { HELD_MM as DROP_HELD_MM, OPENS_DEG, type CementMotion, type Cut } from "@hnyta/geometry";
import { ease } from "../play";
import type { V3 } from "./framing";

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** How much of a span of a move is done, gently at both ends. */
const during = (share: number, from: number, to: number): number => ease(clamp01((share - from) / (to - from)));

/** A tool this far on: how far it is from where it works, along its own length toward the hand, and how much of it is seen. */
interface Placed {
  readonly away_mm: number;
  readonly seen: number;
}

/** How far off the scissors come from and leave to, in millimetres, and over how much of the last of that way they fade. */
const SCISSORS_FROM_MM = 16;
const FADES_OVER = 0.25;
/** By when they are there, and when they begin to close, as shares of the move that brings them. */
const THERE_AT = 0.55;
const CLOSES_AT = 0.68;
/** For how much of the move in which the piece goes they stay where they cut it. */
const STAYS_FOR = 0.35;

/** The scissors when so much of the two moves is done, and how far the blade that moves is open, in degrees. */
export function scissorsAt(snip: number, goes: number): Placed & { readonly open_deg: number } {
  const off = goes > 0 ? during(goes, STAYS_FOR, 1) : (1 - during(snip, 0, THERE_AT)) ** 1.6;
  return {
    away_mm: SCISSORS_FROM_MM * off,
    seen: 1 - during(off, 1 - FADES_OVER, 1),
    // Slowly at first and fastest as they meet, as a hand closes them.
    open_deg: OPENS_DEG * (1 - clamp01((snip - CLOSES_AT) / (1 - CLOSES_AT)) ** 2),
  };
}

/** Where the tips of the scissors are when they are so far from their cut: past it by what the cut says, or that much nearer the hand. */
export const tipsAt = ({ at, lies, past_mm }: Cut, away_mm: number): V3 => along(at, lies, away_mm - past_mm);

/** Which way the needle lies from its point to the hand: up, and a little to the front and toward the tier. */
export const NEEDLE_LIES: V3 = [-0.36, 0.86, -0.36].map((value, _, all) => value / Math.hypot(...all)) as unknown as V3;
/** From how far off it brings its drop, and how far it leaves, in millimetres. */
const NEEDLE_FROM_MM = 6;
const NEEDLE_TO_MM = 10;
/** By which share of the spreading it is gone, and where it starts to fade. */
const NEEDLE_GONE = 0.6;
const NEEDLE_FADES = 0.45;

/** The needle when so much of the two moves of a cement is done. */
export function needleAt(touch: number, spread: number): Placed {
  return {
    away_mm: NEEDLE_FROM_MM * (1 - during(touch, 0, 0.8)) ** 1.5 + NEEDLE_TO_MM * during(spread, 0, NEEDLE_GONE) ** 1.5,
    seen: during(touch, 0, 0.1) * (1 - during(spread, NEEDLE_FADES, NEEDLE_GONE)),
  };
}

/** How far the drop is still from where it is held over the thread: it comes there on the needle, and stays when that leaves. */
export const dropAway = (touch: number): V3 => along([0, 0, 0], NEEDLE_LIES, needleAt(touch, 0).away_mm);

/** Where the point of the needle is: in the middle of its drop, as long as that is on it. */
export function needlePoint({ at, out, radius_mm }: Pick<CementMotion, "at" | "out" | "radius_mm">, touch: number, spread: number): V3 {
  return along(along(at, out, radius_mm + DROP_HELD_MM * (1 - touch)), NEEDLE_LIES, needleAt(touch, spread).away_mm);
}

/** The place so far from another in a direction. */
function along(from: V3, way: V3, far_mm: number): V3 {
  return [from[0] + way[0] * far_mm, from[1] + way[1] * far_mm, from[2] + way[2] * far_mm];
}
