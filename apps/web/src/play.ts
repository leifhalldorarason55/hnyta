/**
 * Playing the tying: which step is going on and how far, how it moves with
 * time, and what the tier's controls do to it. Pure, so every rule here is
 * tested without a browser.
 *
 * THE TIMELINE
 * A pattern's drawn steps go on one after another, in the pattern's own order.
 * That order is the tying order, and nothing here sorts it. Each drawn step is
 * one part of the timeline, and a part is one or more stretches, one after
 * another:
 * - a bead slides on;
 * - a coil of wire is wound, and is then pushed into its bead if it was wound
 *   away from its place (the geometry package's push_mm);
 * - thread is wound;
 * - a tail's fibers, or another bunch that is tied in, are laid on the
 *   armature, and the turns of thread that pin them are then wound;
 * - a body grows, from the end it is wound from to the other, with its fibers
 *   on it if they are drawn;
 * - a wing case's fibers are folded over the body, tied down in front with a
 *   few turns of thread, and their tips are then set in place: the legs go
 *   back to their two sides, and what is left over is trimmed away.
 * Between two parts nothing moves for PAUSE_S, so each reads as a step of its
 * own. A step that is not drawn has no part and takes no time.
 *
 * How long things take is chosen for the eye, not measured at a vise:
 * - winding goes by turns, because the tier counts turns, at an even pace, 5
 *   turns a second for thread and 3 for wire: wire is thicker, so at the
 *   thread's pace its turns would run together, and there are fewer of them;
 * - a body grows slower still, 0.6 s for each turn of its fibers or its herl:
 *   it has only a few turns, and each is wide enough to follow round;
 * - a slide takes 2 s, long enough to follow the bead round the bend;
 * - a push takes 0.8 s, for a move of a millimetre;
 * - laying a tail on takes 1.2 s, for a move of a few millimetres;
 * - folding a wing case over takes 1.5 s: it swings right over, and the eye has
 *   to follow it. Its turns of thread take 0.3 s each, slower than any other,
 *   because there are only two. Its tips take 1 s to be set;
 * - a slide, a push, a tail laid on, a fold and tips being set start and stop
 *   gently, as a hand does.
 * The Pheasant Tail Nymph takes 30.9 s: the bead 2 s, the lead 3.7 s and its
 * push 0.8 s, the thread 6.7 s, the tail 1.2 s and its turns of thread 1 s,
 * the abdomen 3.6 s, the wing case's fibers 1.2 s and 1 s, the thorax 2.4 s,
 * the wing case 1.5 s, 0.6 s and 1 s, and seven pauses. A thread alone takes
 * the time it always has.
 *
 * PROGRESS
 * Progress is the share of the whole time, pauses included, from 0, nothing
 * on, to 1, every drawn step finished. At the end the fly holds for a moment,
 * then starts again. revealAt gives how far each part is at a progress, and
 * whereAt which step is going on and what the slider says of it. During a
 * pause that is still the step before it. A step begins at the end of the
 * pause, and there, with nothing of it drawn yet, it is already the step going
 * on. Times that differ by rounding alone count as the same, so a progress
 * worked out for the start or the end of a part lands on it.
 *
 * HOW A NEW OPERATION JOINS (a rib, a hackle)
 * Give it a plan in planOf, which does not compile until every kind of built
 * step has one: a list of stretches, each with its duration. If it goes on in
 * a way that is not here yet, add a word for it to Move, as "grow" is there
 * for a body. Its reveal then has that word, from 0 to 1, and whatever
 * draws the step reads it: revealAt(...)[part].grow. A step wound by turns
 * gives its turns, and the slider counts them. What the slider says of a new
 * kind of move is a message in the catalog, which steps.ts does not compile
 * without. The order, the pauses, the slider's notches, Back and Next and the
 * step list come with it. No other rule here changes. A step that changes what
 * an earlier one laid down, as a wing case folds a bunch and presses the herl
 * under it, is still one part of its own: the earlier step's layer is told how
 * far the later one is (scene/layers.ts, showLayers).
 *
 * THE CONTROLS
 * - Next goes to the start of the next step. Back goes to the start of this
 *   one, or of the one before when this one has only just begun. Playing goes
 *   on from there. In the last step Next goes to the finished fly.
 * - Paused, or under reduced motion, nothing is to move, so the two click
 *   through the steps finished: Next shows one more step finished, and Back
 *   one fewer. Back from the first step shows the bare armature, and Next from
 *   there the first step.
 * - Neither does anything at its own end of the timeline.
 * - The slider's keys stop at notches: every turn, and every tenth of a slide,
 *   a push, a tail laid on, a fold or tips being set. Its page keys show a step
 *   finished, as Next and Back do. A screen reader that moves the slider by its
 *   own step goes to the next notch too (sliderMoved).
 */
import type { StepOutcome } from "@hnyta/geometry";

/* ------------------------------------------------------------------ */
/* The pace                                                            */
/* ------------------------------------------------------------------ */

/** How fast thread is wound, in turns a second. */
export const THREAD_TURNS_PER_SECOND = 5;

/** How fast wire is wound, in turns a second. */
export const WIRE_TURNS_PER_SECOND = 3;

/** How long a body takes to grow by one turn of what it is wound from, in seconds. */
export const GROW_S_PER_TURN = 0.6;

/** How long something takes to slide onto the armature, in seconds, whatever the way. */
export const SLIDE_S = 2;

/** How long a coil takes to be pushed into its bead, in seconds. */
export const PUSH_S = 0.8;

/** How long fibers take to be laid on the armature, in seconds. */
export const LAY_S = 1.2;

/** How long a wing case takes to be folded over the body, in seconds. */
export const FOLD_S = 1.5;

/** How long each turn of the thread that ties it down takes, in seconds. */
export const TIE_S_PER_TURN = 0.3;

/** How long its tips take to be set in place, in seconds. */
export const SET_S = 1;

/** How long nothing moves between two steps, in seconds. */
export const PAUSE_S = 0.6;

/** How long the finished fly holds before it starts again, in seconds. */
export const HOLD_S = 1.5;

/** While a step has played for less than this, in seconds, Back goes to the one before it. Long enough to press Back twice. */
export const JUST_BEGUN_S = 1;

/** How many notches the slider's keys have along a stretch that does not count turns. */
export const NOTCHES_PER_MOVE = 10;

/**
 * The progress slider's own step, as a share of the whole time. A drag has to
 * look smooth, and a ten-thousandth of the way is far less than a pixel of any
 * slider. It has to be a number all the same, and not "any": VoiceOver on
 * Apple's devices moves a slider by adding its step, and reads "any" as 0, so
 * the slider would stay where it is.
 */
export const SLIDER_STEP = 1e-4;

/** The longest gap between two frames that counts in full, in milliseconds, so a stalled or hidden page does not make the fly jump. */
export const MAX_FRAME_GAP_MS = 100;

/** Times nearer to each other than this, in seconds, are the same time: rounding only. */
const SAME_S = 1e-9;

const clamp01 = (value: number): number => (value > 0 ? (value < 1 ? value : 1) : 0);

/* ------------------------------------------------------------------ */
/* The timeline                                                        */
/* ------------------------------------------------------------------ */

/**
 * The ways something goes on: slid along the armature, wound round it, pushed
 * along it into its place, laid down on it, or grown along it as a body is. And
 * the three a wing case makes: folded over the body, tied down in front, and
 * its tips set in place.
 */
export type Move = "slide" | "wind" | "push" | "lay" | "grow" | "fold" | "tie" | "set";

/** One movement of a part, from start to finish. */
export interface Stretch {
  readonly move: Move;
  readonly duration_s: number;
  /** Starts and stops gently. Otherwise it goes at an even pace. */
  readonly eased: boolean;
  /** How many turns it makes, which the slider counts, or 0 when it does not go round. */
  readonly turns: number;
}

/** How one step goes on: its stretches, one after another. A part makes each kind of move at most once. */
export interface PartPlan {
  /** The step's index in the pattern's steps. */
  readonly step: number;
  readonly stretches: readonly Stretch[];
}

/** One step's part of the timeline. */
export interface Part extends PartPlan {
  /** When its first stretch starts, in seconds from the start of the timeline. */
  readonly start_s: number;
  /** When its last stretch ends. */
  readonly end_s: number;
}

export interface Timeline {
  /** One part for each drawn step, in the pattern's order. */
  readonly parts: readonly Part[];
  /** From the start of the first part to the end of the last, in seconds; 0 with no parts. */
  readonly total_s: number;
}

/** Something slid onto the armature. */
export const slideOn = (): Stretch => ({ move: "slide", duration_s: SLIDE_S, eased: true, turns: 0 });

/** Something wound round the armature, so many turns at so many a second. */
export const windOn = (turns: number, turnsPerSecond: number): Stretch => ({ move: "wind", duration_s: turns / turnsPerSecond, eased: false, turns });

/** Something pushed along the armature into its place. */
export const pushIn = (): Stretch => ({ move: "push", duration_s: PUSH_S, eased: true, turns: 0 });

/** Fibers laid down on the armature, from where they are held over it. */
export const layOn = (): Stretch => ({ move: "lay", duration_s: LAY_S, eased: true, turns: 0 });

/** A body grown along the armature, by so many turns of what it is wound from. */
export const growOn = (turns: number): Stretch => ({ move: "grow", duration_s: turns * GROW_S_PER_TURN, eased: false, turns });

/** Fibers folded over the body, from where they lie behind it to where they are tied down in front of it. */
export const foldOver = (): Stretch => ({ move: "fold", duration_s: FOLD_S, eased: true, turns: 0 });

/** What is folded over tied down, with so many turns of thread. */
export const tieDown = (turns: number): Stretch => ({ move: "tie", duration_s: turns * TIE_S_PER_TURN, eased: false, turns });

/** The tips of what was tied down set in place: some swept back as legs, and the rest trimmed away. */
export const setTips = (): Stretch => ({ move: "set", duration_s: SET_S, eased: true, turns: 0 });

/** How a step goes on, or null for a step that is not drawn. */
function planOf(outcome: StepOutcome, step: number): PartPlan | null {
  if (outcome.status !== "built") return null;
  switch (outcome.kind) {
    case "bead":
      return { step, stretches: [slideOn()] };
    case "wire": {
      const wound = windOn(outcome.wrap.totalTurns, WIRE_TURNS_PER_SECOND);
      return { step, stretches: outcome.push_mm === 0 ? [wound] : [wound, pushIn()] };
    }
    case "thread":
      return { step, stretches: [windOn(outcome.wrap.totalTurns, THREAD_TURNS_PER_SECOND)] };
    case "tail":
      return { step, stretches: [layOn(), windOn(outcome.tail.wrap.totalTurns, THREAD_TURNS_PER_SECOND)] };
    case "shell":
      return { step, stretches: [growOn(outcome.shell.totalTurns)] };
    case "tie_in":
      return { step, stretches: [layOn(), windOn(outcome.tieIn.wrap.totalTurns, THREAD_TURNS_PER_SECOND)] };
    case "wing_case":
      return { step, stretches: [foldOver(), tieDown(outcome.wingCase.wrap.totalTurns), setTips()] };
    default:
      // A new kind of built step does not compile until it has a plan.
      return outcome satisfies never;
  }
}

/** Lays parts out in time, one after another in the order given, with a pause between each two. */
export function inTurn(plans: readonly PartPlan[]): Timeline {
  const parts: Part[] = [];
  let end_s = 0;
  for (const plan of plans) {
    const start_s = parts.length > 0 ? end_s + PAUSE_S : 0;
    end_s = plan.stretches.reduce((sum, { duration_s }) => sum + duration_s, start_s);
    parts.push({ ...plan, start_s, end_s });
  }
  return { parts, total_s: end_s };
}

/** The timeline of a pattern, from what became of each of its steps. */
export function timelineOf(outcomes: readonly StepOutcome[]): Timeline {
  return inTurn(outcomes.flatMap((outcome, step) => planOf(outcome, step) ?? []));
}

/** The time a progress stands for, in seconds from the start. */
export const secondsAt = (timeline: Timeline, progress: number): number => clamp01(progress) * timeline.total_s;

/** The progress a time stands for: the inverse of secondsAt. With nothing to play, the end. */
export const progressAt = (timeline: Timeline, time_s: number): number => (timeline.total_s > 0 ? clamp01(time_s / timeline.total_s) : 1);

/** The part going on at a time: the last one that has started, or 0. */
function partAt(timeline: Timeline, time_s: number): number {
  let at = 0;
  timeline.parts.forEach((part, i) => {
    if (part.start_s <= time_s + SAME_S) at = i;
  });
  return at;
}

/**
 * The share of a span of time that has passed. At its ends, to within
 * rounding, it is exactly 0 and exactly 1. A span of no time has passed as
 * soon as it is reached.
 */
function shareOf(time_s: number, start_s: number, duration_s: number): number {
  const gone_s = time_s - start_s;
  if (gone_s >= duration_s - SAME_S) return 1;
  return gone_s <= SAME_S ? 0 : gone_s / duration_s;
}

/** An even pace made gentle at both ends: still at 0 and at 1, and one and a half times the pace halfway. */
const ease = (share: number): number => share * share * (3 - 2 * share);

/** How far each stretch of a part is, from 0 to 1, in the part's order. An eased one is as far as it has moved, not as long as it has taken. */
function sharesOf(part: Part, time_s: number): number[] {
  let start_s = part.start_s;
  return part.stretches.map(({ duration_s, eased }) => {
    const share = shareOf(time_s, start_s, duration_s);
    start_s += duration_s;
    return eased ? ease(share) : share;
  });
}

/**
 * How far a part is: for each move it makes, from 0, not begun, to 1, done. A
 * move the part does not make is absent.
 */
export type Reveal = { readonly [M in Move]?: number };

/** How far every part is at a progress, in the order of the timeline's parts. */
export function revealAt(timeline: Timeline, progress: number): Reveal[] {
  const time_s = secondsAt(timeline, progress);
  return timeline.parts.map((part) => {
    const shares = sharesOf(part, time_s);
    return Object.fromEntries(part.stretches.map(({ move }, i) => [move, shares[i]!]));
  });
}

/** Whether anything of a part is on. A part with nothing on is not drawn at all. */
export const isOn = (reveal: Reveal): boolean => Object.values(reveal).some((share) => share > 0);

/** Where a progress is in the tying. */
export interface Where {
  /** The index of the part going on, in the timeline's parts. */
  readonly part: number;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** How much of the part's time has passed, from 0 to 1. */
  readonly share: number;
  /** The turn going on, from 0 before the first to `turns` at the end (turnOf). */
  readonly turn: number;
  /** How many turns the part makes, a last part of a turn counted as one; 0 for a part that does not go round. */
  readonly turns: number;
  /** The move going on, or the last one made while nothing moves. Before the part has begun, its first. */
  readonly move: Move;
  /** How far that move has gone, from 0 to 1, as revealAt gives it. */
  readonly moved: number;
}

/** Which step is going on at a progress, and what the slider says of it; null with nothing to play. */
export function whereAt(timeline: Timeline, progress: number): Where | null {
  const time_s = secondsAt(timeline, progress);
  const at = partAt(timeline, time_s);
  const part = timeline.parts[at];
  if (!part) return null;
  const shares = sharesOf(part, time_s);
  const totalTurns = part.stretches.reduce((sum, { turns }) => sum + turns, 0);
  const gone = part.stretches.reduce((sum, { turns }, i) => sum + turns * shares[i]!, 0);
  // The last move of which anything is made. At the very end of one, the next has not begun.
  let on = 0;
  shares.forEach((share, i) => {
    if (share > 0) on = i;
  });
  return {
    part: at,
    step: part.step,
    share: shareOf(time_s, part.start_s, part.end_s - part.start_s),
    ...turnOf(totalTurns > 0 ? gone / totalTurns : 0, totalTurns),
    move: part.stretches[on]!.move,
    moved: shares[on]!,
  };
}

/**
 * Which turn is going on, for the slider's spoken value: 0 before any of it
 * is on, then 1 up to the number of turns begun in all, which the finished
 * wrap reaches. A part of a turn counts as a turn.
 */
export function turnOf(progress: number, totalTurns: number): { readonly turn: number; readonly turns: number } {
  if (!(totalTurns > 0)) return { turn: 0, turns: 0 };
  // A total a rounding error past a whole number is that whole number.
  const turns = Math.ceil(totalTurns - 1e-9);
  // Never -0, which a number format can show as "-0".
  return { turn: Math.min(turns, Math.max(0, Math.ceil(clamp01(progress) * totalTurns - 1e-9))), turns };
}

/* ------------------------------------------------------------------ */
/* The controls                                                        */
/* ------------------------------------------------------------------ */

const startOf = (timeline: Timeline, part: number): number => progressAt(timeline, timeline.parts[part]!.start_s);
const endOf = (timeline: Timeline, part: number): number => progressAt(timeline, timeline.parts[part]!.end_s);

/** Which way a control goes: 1 toward the finished fly, -1 toward the bare armature. */
export type Way = 1 | -1;

/** Whether Next (1) or Back (-1) has anywhere to go. */
export const canStep = (timeline: Timeline, progress: number, way: Way): boolean => timeline.parts.length > 0 && (way > 0 ? progress < 1 : progress > 0);

/**
 * Whether the Next button (1) or the Back button (-1) is offered. It is while
 * it has anywhere to go. Back stays offered while the fly plays, though it has
 * nowhere to go at the very start: the fly is there for one frame each time it
 * starts again, and a button that went for one frame would flicker.
 */
export const isOffered = (timeline: Timeline, state: PlayState, way: Way): boolean => canStep(timeline, state.progress, way) || (way < 0 && isMoving(state));

/**
 * Where Next (1) or Back (-1) goes while the fly plays: to the start of a
 * step. From the last step Next goes to the end.
 */
export function stepPlaying(timeline: Timeline, progress: number, way: Way): number {
  if (!canStep(timeline, progress, way)) return progress;
  const time_s = secondsAt(timeline, progress);
  const at = partAt(timeline, time_s);
  if (way > 0) return at + 1 < timeline.parts.length ? startOf(timeline, at + 1) : 1;
  // A finished fly has not just begun its last step, however short that step is.
  const justBegun = progress < 1 && time_s - timeline.parts[at]!.start_s < JUST_BEGUN_S;
  return startOf(timeline, justBegun ? Math.max(0, at - 1) : at);
}

/**
 * Where Next (1) or Back (-1) goes while the fly is still, and where the
 * slider's page keys go: to the end of a step, so that it shows finished.
 * Next from the very start of a step, where nothing of it is on, finishes
 * that one, and from anywhere later the one after it. Back always finishes
 * the one before, and from the first step it goes to the bare armature.
 */
export function stepShown(timeline: Timeline, progress: number, way: Way): number {
  if (!canStep(timeline, progress, way)) return progress;
  const time_s = secondsAt(timeline, progress);
  const at = partAt(timeline, time_s);
  if (way < 0) return at > 0 ? endOf(timeline, at - 1) : 0;
  const to = time_s > timeline.parts[at]!.start_s + SAME_S ? at + 1 : at;
  return to < timeline.parts.length ? endOf(timeline, to) : 1;
}

/**
 * Where the slider's arrow keys go: to the next notch (1) or the one before
 * (-1). The notches are the bare armature, and in every part each turn of
 * what is wound and each tenth of any other move, by time. The last turn may
 * be a part of one, so a stretch's notches stand evenly over the turns begun,
 * and turnOf counts a notch as its own turn. The start of a part is not a
 * notch: it looks as the end of the one before does.
 */
export function notchFrom(timeline: Timeline, progress: number, way: Way): number {
  const time_s = secondsAt(timeline, progress);
  let before_s = 0;
  for (const part of timeline.parts) {
    let start_s = part.start_s;
    for (const { duration_s, turns } of part.stretches) {
      const notches = turns > 0 ? turnOf(1, turns).turns : NOTCHES_PER_MOVE;
      for (let k = 1; k <= notches; k++) {
        // The last notch is the stretch's own end, with no rounding, so the last of all is exactly progress 1.
        const notch_s = start_s + (k < notches ? (duration_s * k) / notches : duration_s);
        if (way > 0 && notch_s > time_s + SAME_S) return progressAt(timeline, notch_s);
        if (way < 0 && notch_s >= time_s - SAME_S) return progressAt(timeline, before_s);
        before_s = notch_s;
      }
      start_s += duration_s;
    }
  }
  return way > 0 ? 1 : progressAt(timeline, before_s);
}

/**
 * Where a key takes the progress slider, or null for a key that is not the
 * slider's. The arrow keys go from notch to notch, the page keys from one
 * finished step to the next, and Home and End to the bare armature and the
 * finished fly. Right and up are forward, as on any slider that runs from left
 * to right.
 */
export function sliderKey(timeline: Timeline, progress: number, key: string): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return notchFrom(timeline, progress, 1);
    case "ArrowLeft":
    case "ArrowDown":
      return notchFrom(timeline, progress, -1);
    case "PageUp":
      return stepShown(timeline, progress, 1);
    case "PageDown":
      return stepShown(timeline, progress, -1);
    case "Home":
      return 0;
    case "End":
      return 1;
    default:
      return null;
  }
}

/** A change the browser made to the slider, in the slider's own values. */
export interface SliderChange {
  /** The value it was last given, as it holds it: rounded to its step. */
  readonly from: number;
  /** The value it holds now. */
  readonly to: number;
  /** Whether a pointer is down on it, as while it is dragged. */
  readonly held: boolean;
}

/**
 * Where a change of the progress slider takes the tying, or null when the
 * slider still holds the value it was given. That value is the progress
 * rounded to the slider's step, so it must not be read back as a place of its
 * own: a finished turn would become the first moment of the next one.
 *
 * A pointer takes the tying to where the slider is. With no pointer down, a
 * change of exactly one step is a screen reader's: VoiceOver adds or takes away
 * the slider's step on a swipe and presses no key. That is an arrow key's move,
 * so it goes to the next notch or the one before.
 */
export function sliderMoved(timeline: Timeline, progress: number, { from, to, held }: SliderChange): number | null {
  const steps = (to - from) / SLIDER_STEP;
  if (Math.abs(steps) < 0.5) return null;
  return !held && Math.abs(steps) < 1.5 ? notchFrom(timeline, progress, steps > 0 ? 1 : -1) : to;
}

export interface PlayState {
  /** True while the fly plays by itself. */
  readonly playing: boolean;
  /** How far through the timeline it is, from 0 to 1, by time. */
  readonly progress: number;
  /** How long the finished fly has held, in seconds. */
  readonly held_s: number;
}

export type PlayEvent =
  /** The Play button. At the end, it starts over at once. */
  | { readonly type: "play" }
  /** The Pause button. */
  | { readonly type: "pause" }
  /** The tier touched or moved the progress slider: it pauses, at the slider's value. */
  | { readonly type: "seek"; readonly progress: number }
  /** The Next button (1) or the Back button (-1). */
  | { readonly type: "step"; readonly way: Way; readonly timeline: Timeline; readonly reducedMotion: boolean }
  /** A step was chosen in the step list, by its index in the pattern's steps. A step that is not drawn changes nothing. */
  | { readonly type: "goTo"; readonly step: number; readonly timeline: Timeline; readonly reducedMotion: boolean }
  /** The tier's system asked for reduced motion. */
  | { readonly type: "reducedMotion" }
  /** Another pattern was chosen. */
  | { readonly type: "patternChanged" }
  /** Time passed: `dt_s` seconds, on a timeline `total_s` seconds long. */
  | { readonly type: "tick"; readonly dt_s: number; readonly total_s: number }
  /** The finished fly has held for as long as holdLeft_s said, timed by the clock while no frames were drawn. */
  | { readonly type: "holdEnded" };

/** Where playing starts: moving from the beginning, or, with reduced motion, still and finished. */
export function initialPlay(reducedMotion: boolean): PlayState {
  return reducedMotion ? { playing: false, progress: 1, held_s: 0 } : { playing: true, progress: 0, held_s: 0 };
}

/** What an event does to the state. */
export function nextPlay(state: PlayState, event: PlayEvent): PlayState {
  switch (event.type) {
    case "play":
      return { playing: true, progress: state.progress >= 1 ? 0 : state.progress, held_s: 0 };
    case "pause":
    case "reducedMotion":
      return state.playing ? { ...state, playing: false } : state;
    case "seek":
      return { playing: false, progress: clamp01(event.progress), held_s: 0 };
    case "step": {
      const { way, timeline } = event;
      if (!canStep(timeline, state.progress, way)) return state;
      const playing = state.playing && !event.reducedMotion;
      return { playing, progress: (playing ? stepPlaying : stepShown)(timeline, state.progress, way), held_s: 0 };
    }
    case "goTo": {
      const part = event.timeline.parts.findIndex(({ step }) => step === event.step);
      if (part < 0) return state;
      const playing = state.playing && !event.reducedMotion;
      return { playing, progress: (playing ? startOf : endOf)(event.timeline, part), held_s: 0 };
    }
    case "patternChanged":
      // Playing, the new fly starts from nothing. Paused, it shows finished, as it would under reduced motion.
      return state.playing ? { playing: true, progress: 0, held_s: 0 } : { playing: false, progress: 1, held_s: 0 };
    case "tick":
      return tick(state, event.dt_s, event.total_s);
    case "holdEnded":
      return holdLeft_s(state) === null ? state : { playing: true, progress: 0, held_s: 0 };
  }
}

function tick(state: PlayState, dt_s: number, total_s: number): PlayState {
  if (!state.playing || !(total_s > 0) || !(dt_s > 0)) return state;
  if (state.progress >= 1) return held(state, dt_s, total_s);
  const toEnd_s = (1 - state.progress) * total_s;
  if (dt_s < toEnd_s) return { playing: true, progress: state.progress + dt_s / total_s, held_s: 0 };
  return held({ playing: true, progress: 1, held_s: 0 }, dt_s - toEnd_s, total_s);
}

/** The finished fly holding for `dt_s` more seconds: past the hold, it starts again, the time left over already playing. */
function held(state: PlayState, dt_s: number, total_s: number): PlayState {
  const heldFor = state.held_s + dt_s;
  if (heldFor < HOLD_S) return { playing: true, progress: 1, held_s: heldFor };
  return { playing: true, progress: clamp01((heldFor - HOLD_S) / total_s), held_s: 0 };
}

/** True while time passes on screen: playing, and not holding at the end. */
export const isMoving = (state: PlayState): boolean => state.playing && state.progress < 1;

/**
 * While the finished fly holds, the seconds it has still to hold; null when
 * it is not holding. Nothing moves during the hold, so the scene draws no
 * frames then, and a timer of this length ends it.
 */
export function holdLeft_s(state: PlayState): number | null {
  return state.playing && state.progress >= 1 ? Math.max(0, HOLD_S - state.held_s) : null;
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

/**
 * Seconds between this frame and the last, at most MAX_FRAME_GAP_MS. With no
 * last frame, as just after Play or after the hold, none: nothing moves on the
 * first frame.
 */
export function frameGap_s(now_ms: number, last_ms: number | null): number {
  if (last_ms === null || !(now_ms > last_ms)) return 0;
  return Math.min(now_ms - last_ms, MAX_FRAME_GAP_MS) / 1000;
}

/**
 * Frames counted for the frame rate. Frames are counted in spans from one
 * frame that comes just after the clock has moved on to the next such frame,
 * so a clock that moves in even steps gives the true rate. A clock whose steps
 * come at uneven times, as Firefox keeps it when it resists fingerprinting,
 * makes a reading wobble by up to a step's share of a second.
 */
export interface FrameCount {
  /** Frames counted towards the next reading. */
  readonly frames: number;
  /** The milliseconds they took. */
  readonly ms: number;
  /** The clock at the last frame of this run that came just after it moved on, or null before there is one. */
  readonly from_ms: number | null;
  /** Frames drawn since that frame, not yet counted. */
  readonly pending: number;
}

export const NO_FRAMES: FrameCount = { frames: 0, ms: 0, from_ms: null, pending: 0 };

/**
 * Counts one frame of the moving fly for the frame rate, and gives a
 * reading, in frames a second, once a second or more has been counted.
 * `last_ms` is the clock at the frame before, or null if this frame starts a
 * run, as the first after Play or after the hold. A run's frames are counted
 * only from its first frame that comes just after the clock has moved on, and
 * frames since the clock last moved are dropped when the run ends: in neither
 * case does the clock say how long they took. A clock that goes back, or gives
 * no time, starts the run again.
 */
export function countFrame(count: FrameCount, now_ms: number, last_ms: number | null): { readonly count: FrameCount; readonly fps: number | null } {
  if (last_ms === null || !(now_ms >= last_ms)) return { count: { ...count, from_ms: null, pending: 0 }, fps: null };
  const pending = count.pending + 1;
  // The clock has not moved on since the last frame: this frame waits to be counted with the time it next moves.
  if (now_ms === last_ms) return { count: { ...count, pending }, fps: null };
  if (count.from_ms === null) return { count: { ...count, from_ms: now_ms, pending: 0 }, fps: null };
  const frames = count.frames + pending;
  const ms = count.ms + (now_ms - count.from_ms);
  if (ms >= 1000) return { count: { frames: 0, ms: 0, from_ms: now_ms, pending: 0 }, fps: (frames * 1000) / ms };
  return { count: { frames, ms, from_ms: now_ms, pending: 0 }, fps: null };
}

/* ------------------------------------------------------------------ */
/* Drawing a wrap part of the way                                      */
/* ------------------------------------------------------------------ */

/**
 * How many of a wrap's segments to draw so that every part with u up to `p`
 * is drawn: the segments before the first cross-section whose u reaches `p`.
 * `u` holds `perSection` values for each cross-section, all alike and never
 * decreasing from one section to the next, as the geometry package writes
 * them: two for a ribbon of thread, one for each edge, a coil's `sides` for a
 * wire, and a shell's `sides` for each of its rings. The last segment drawn
 * may run past `p`, and the shader cuts it there.
 */
export function segmentsFor(u: ArrayLike<number>, sectionCount: number, p: number, perSection = 2): number {
  const segments = sectionCount - 1;
  if (segments <= 0 || p <= 0) return 0;
  if (p >= 1) return segments;
  let lo = 1;
  let hi = segments;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (u[perSection * mid]! >= p) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** A place between two cross-sections of a wrap. */
export interface Cut {
  /** The cross-section before it. */
  readonly section: number;
  /** How far it is from there to the next one, from 0 to 1. */
  readonly along: number;
}

/**
 * Where the shader cuts a wrap that is on as far as `p`: in the last segment
 * segmentsFor draws, as far along it as `u` says. `u` and `perSection` are
 * segmentsFor's, and the wrap has at least two cross-sections.
 */
export function cutAt(u: ArrayLike<number>, sectionCount: number, p: number, perSection: number): Cut {
  const section = Math.max(1, segmentsFor(u, sectionCount, p, perSection)) - 1;
  const [from, to] = [u[perSection * section]!, u[perSection * (section + 1)]!];
  return { section, along: to > from ? clamp01((p - from) / (to - from)) : 1 };
}
