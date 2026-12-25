/**
 * From how far a step is to the geometry package's own word for it, for the
 * steps that pose a wire, fibers or a drop: a tail's ButtsPose, a wing case's
 * WingPose, a rib's RibPose, a head cement's CementPose, and how much of a whip
 * finish is wound.
 * The layers that follow them use it: the tail, the wing case, the rib and the cement
 * themselves, the wing case that a whip finish holds down, and the bodies whose
 * fibers a wing case, a rib and a whip finish press. So do the ties of a body,
 * which are moves of the body's own step: the turns that tie it off press its
 * fibers, and its free end is posed by the last five of them, from being taken
 * up to being lifted and trimmed. The turns that tie a rib off are a move of its step too.
 * The thread in hand goes by the moves of every step that winds it.
 * What is cut comes away at once (cutAt), whatever it is.
 */
import type { ButtsPose, CementPose, FiberBundle, HandPiece, HandPose, RibPose, StrandPose, ThreadInHand, WingPose } from "@hnyta/geometry";
import { AFTER_TIE, ease, isOn, LOOP_DRAWN, turnedAt, type Move, type Part, type Reveal } from "../play";

/** How far what is cut off has gone in the first moment after its cut. Scissors that have met leave nothing whole between their blades, so there is a gap there at once. */
export const GONE_AT_ONCE = 0.2;

/** How far a generator is asked to have taken away what is cut off, when so much of the move is done that does it. */
export const cutAt = (trimmed: number): number => (trimmed > 0 ? GONE_AT_ONCE + (1 - GONE_AT_ONCE) * trimmed : 0);

/** The pose of a wing case this far on. A move that `reveal` leaves out is done. */
export const wingPoseOf = (reveal: Reveal): Required<WingPose> => ({ fold: reveal.fold ?? 1, collar: reveal.tie ?? 1, sweep: reveal.set ?? 1, part: reveal.part ?? 1, lift: reveal.lift ?? 1, trim: cutAt(reveal.trim ?? 1) });

/** The pose of a rib this far on, in the same way: one that had no free end to take has it taken from the first. */
export const ribPoseOf = (reveal: Reveal): RibPose => ({ take: reveal.take ?? 1, wind: reveal.wind ?? 1, break: reveal.break ?? 1 });

/** How much of the turns of a whip finish is wound this far on, in the same way. */
export const whipPoseOf = (reveal: Reveal): number => reveal.wind ?? 1;

/** The pose of a head cement this far on, in the same way. */
export const cementPoseOf = (reveal: Reveal): CementPose => ({ touch: reveal.touch ?? 1, spread: reveal.spread ?? 1 });

/** The pose of a tail's butts this far on, in the same way. */
export const buttsPoseOf = (reveal: Reveal): ButtsPose => ({ lift: reveal.lift ?? 1, trim: cutAt(reveal.trim ?? 1) });

/** How much of the turns that tie a body or a rib off is wound this far on, in the same way. */
export const tiePoseOf = (reveal: Reveal): number => reveal.tie ?? 1;

/** The part of a move from one share of it to another, from 0 to 1. */
const partOf = (share: number, from: number, to: number): number => Math.min(1, Math.max(0, (share - from) / (to - from)));

/**
 * How far a body's free end is held aside, out of the way of the thread that is
 * wound past it: up as the thread is taken to it, to bind it and once more to
 * tie the body off, and back down over the first half of the way the thread is
 * led on from the bind, or, where it stays there, as it is let hang. A loop of
 * the thread that is drawn out in between is held with it. After the
 * tie-off it stays aside until it is lifted from there to be trimmed. Here a move that `reveal` leaves
 * out holds nothing aside.
 */
const asideOf = ({ reach = 0, lead, rest = 1, over = 0 }: Reveal): number => Math.max(reach * (1 - (lead === undefined ? rest : partOf(lead, 0, 0.5))), over);

/** The pose of the free end of a body of so many turns this far on. Before it is laid in place it hangs as it does after. One of a body that no turns tie off is never tied: it stays as it was wound until it is lifted. That of herls that are no rope says nothing of a loop. */
export const strandPoseOf = (reveal: Reveal, turns: number, tiedOff: boolean): Required<Pick<StrandPose, "lift" | "aside">> & StrandPose => ({
  take: reveal.take ?? 1,
  wound: (reveal.grow ?? 1) * turns,
  tie: tiedOff ? tiePoseOf(reveal) : 0,
  lift: reveal.lift ?? 1,
  trim: cutAt(reveal.trim ?? 1),
  aside: asideOf(reveal),
  ...(reveal.loop !== undefined && { loop: ease(partOf(reveal.loop, LOOP_DRAWN.from, LOOP_DRAWN.to)) }),
  ...(reveal.twist !== undefined && { twist: reveal.twist }),
});

/** By how much of the move that brings the scissors to it the thread hangs, after the last turns of a whip finish. They have not come near it by then (toolMotion.ts). */
const HANGS_BY = 0.35;

/** How far a piece of the thread in hand is when its step is so far on. It goes on in the moves that play.ts puts there for it (withHand), or in the step's own turns. */
function shareOf({ kind, run }: HandPiece, reveal: Reveal): number {
  /** A move the step does not make is done once the step is under way. */
  const begun = isOn(reveal) ? 1 : 0;
  const done = (move: Move): number => reveal[move] ?? begun;
  switch (kind) {
    case "turns":
      return done(run);
    case "waits":
      return begun;
    case "ahead":
      return done("ahead");
    case "reach":
      if (run === "loop") return ease(partOf(done(run), LOOP_DRAWN.to, 1));
      return done(run === "tie" ? "over" : "reach");
    case "rest": {
      if (run === "loop") return ease(partOf(done(run), 0, LOOP_DRAWN.from));
      if (run !== "tie") return reveal.cut === undefined ? done("rest") : partOf(done("snip"), 0, HANGS_BY);
      const next = AFTER_TIE.find((move) => reveal[move] !== undefined);
      return next === undefined ? done("hang") : partOf(done(next), 0, 0.5);
    }
    case "cut":
      return cutAt(done("cut"));
    default:
      return kind satisfies never;
  }
}

/** The pose of a thread in hand when each step is so far on: the last of its pieces that has begun. Undefined before its first turn. */
export function handPoseOf({ pieces }: Pick<ThreadInHand, "pieces">, revealOf: (step: number) => Reveal): HandPose | undefined {
  for (let piece = pieces.length - 1; piece >= 0; piece--) {
    const share = shareOf(pieces[piece]!, revealOf(pieces[piece]!.step));
    if (share > 0) return { piece, share };
  }
  return undefined;
}

/** Something that goes by a thread in hand: the thread itself, or its bobbin. */
export interface HasThread {
  readonly hand: ThreadInHand;
  /** The parts of the timeline that turn the fly toward the tier. What hangs from it still hangs straight down (the geometry package's bobbin.ts). */
  readonly turning: readonly Part[];
}

/** The pose of a thread in hand when each step is so far on, and how far the fly is turned toward the tier then, in degrees. Undefined before its first turn. */
export function heldPoseOf({ hand, turning }: HasThread, revealOf: (step: number) => Reveal): (HandPose & { readonly toward_deg: number }) | undefined {
  const pose = handPoseOf(hand, revealOf);
  return pose && { ...pose, toward_deg: turnedAt({ parts: turning }, turning.map(({ step }) => revealOf(step))) };
}

/** Whether another thread is in hand by now. */
export const isLaidDown = ({ until }: Pick<ThreadInHand, "until">, revealOf: (step: number) => Reveal): boolean => until !== undefined && isOn(revealOf(until));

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
