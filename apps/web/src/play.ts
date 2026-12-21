/**
 * Playing the thread: how far on it is, how it moves with time, and what
 * the tier's controls do to it. Pure, so every rule here is tested without a
 * browser.
 *
 * All the drawn thread plays as one, in the order of the steps, each wrap
 * taking its share of the time by its turns. Progress runs from 0, nothing
 * on, to 1, every drawn wrap finished. At the end the thread holds for a
 * moment, then starts again.
 */

/** How fast the thread goes on, in turns a second. */
export const TURNS_PER_SECOND = 5;

/** How long the finished thread holds before it starts again, in seconds. */
export const HOLD_S = 1.5;

/** The longest gap between two frames that counts in full, in milliseconds, so a stalled or hidden page does not make the thread jump. */
export const MAX_FRAME_GAP_MS = 100;

export interface PlayState {
  /** True while the thread moves by itself. */
  readonly playing: boolean;
  /** How much of the drawn thread is on, from 0 to 1, each wrap weighted by its turns. */
  readonly progress: number;
  /** How long the finished thread has held, in seconds. */
  readonly held_s: number;
}

export type PlayEvent =
  /** The Play button. At the end, it starts over at once. */
  | { readonly type: "play" }
  /** The Pause button. */
  | { readonly type: "pause" }
  /** The tier touched or moved the progress slider: it pauses, at the slider's value. */
  | { readonly type: "seek"; readonly progress: number }
  /** The tier's system asked for reduced motion. */
  | { readonly type: "reducedMotion" }
  /** Another pattern was chosen. */
  | { readonly type: "patternChanged" }
  /** Time passed: `dt_s` seconds, with `totalTurns` turns of thread drawn in all. */
  | { readonly type: "tick"; readonly dt_s: number; readonly totalTurns: number }
  /** The finished thread has held for as long as holdLeft_s said, timed by the clock while no frames were drawn. */
  | { readonly type: "holdEnded" };

/** Where playing starts: moving from the beginning, or, with reduced motion, still and finished. */
export function initialPlay(reducedMotion: boolean): PlayState {
  return reducedMotion ? { playing: false, progress: 1, held_s: 0 } : { playing: true, progress: 0, held_s: 0 };
}

const clamp01 = (value: number): number => (value > 0 ? (value < 1 ? value : 1) : 0);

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
    case "patternChanged":
      // Playing, the new thread starts from nothing. Paused, it shows finished, as it would under reduced motion.
      return state.playing ? { playing: true, progress: 0, held_s: 0 } : { playing: false, progress: 1, held_s: 0 };
    case "tick":
      return tick(state, event.dt_s, event.totalTurns);
    case "holdEnded":
      return holdLeft_s(state) === null ? state : { playing: true, progress: 0, held_s: 0 };
  }
}

function tick(state: PlayState, dt_s: number, totalTurns: number): PlayState {
  if (!state.playing || !(totalTurns > 0) || !(dt_s > 0)) return state;
  let left_s = dt_s;
  if (state.progress < 1) {
    const toEnd_s = ((1 - state.progress) * totalTurns) / TURNS_PER_SECOND;
    if (left_s < toEnd_s) return { playing: true, progress: state.progress + (left_s * TURNS_PER_SECOND) / totalTurns, held_s: 0 };
    left_s -= toEnd_s;
    return held({ playing: true, progress: 1, held_s: 0 }, left_s, totalTurns);
  }
  return held(state, left_s, totalTurns);
}

/** The finished thread holding for `dt_s` more seconds: past the hold, it starts again, the time left over already playing. */
function held(state: PlayState, dt_s: number, totalTurns: number): PlayState {
  const heldFor = state.held_s + dt_s;
  if (heldFor < HOLD_S) return { playing: true, progress: 1, held_s: heldFor };
  return { playing: true, progress: clamp01(((heldFor - HOLD_S) * TURNS_PER_SECOND) / totalTurns), held_s: 0 };
}

/** True while the thread is moving on screen: playing, and not holding at the end. */
export const isMoving = (state: PlayState): boolean => state.playing && state.progress < 1;

/**
 * While the finished thread holds, the seconds it has still to hold; null when
 * it is not holding. Nothing moves during the hold, so the scene draws no
 * frames then, and a timer of this length ends it.
 */
export function holdLeft_s(state: PlayState): number | null {
  return state.playing && state.progress >= 1 ? Math.max(0, HOLD_S - state.held_s) : null;
}

/**
 * Seconds between this frame and the last, at most MAX_FRAME_GAP_MS. With no
 * last frame, as just after Play or after the hold, none: the thread does not
 * move on the first frame.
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
 * Counts one frame of the moving thread for the frame rate, and gives a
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

/**
 * How far on each wrap is, from 0 to 1, for a progress over them all. The
 * wraps go on one after another in the order given, each taking its share by
 * its turns.
 */
export function revealOf(progress: number, turns: readonly number[]): number[] {
  const total = turns.reduce((sum, n) => sum + n, 0);
  if (!(total > 0)) return turns.map(() => (progress >= 1 ? 1 : 0));
  const at = clamp01(progress) * total;
  let before = 0;
  return turns.map((n) => {
    const own = n > 0 ? clamp01((at - before) / n) : at >= before ? 1 : 0;
    before += n;
    return own;
  });
}

/**
 * Which turn is going on, for the slider's spoken value: 0 before any thread
 * is on, then 1 up to the number of turns begun in all, which the finished
 * thread reaches. A part of a turn counts as a turn.
 */
export function turnOf(progress: number, totalTurns: number): { readonly turn: number; readonly turns: number } {
  if (!(totalTurns > 0)) return { turn: 0, turns: 0 };
  // A total a rounding error past a whole number is that whole number.
  const turns = Math.ceil(totalTurns - 1e-9);
  // Never -0, which a number format can show as "-0".
  return { turn: Math.min(turns, Math.max(0, Math.ceil(clamp01(progress) * totalTurns - 1e-9))), turns };
}

/**
 * How many of a wrap's segments to draw so that every part with u up to `p`
 * is drawn: the segments before the first cross-section whose u reaches `p`.
 * `u` holds two values for each cross-section, one for each edge, never
 * decreasing, as the geometry package writes them. The last segment drawn
 * may run past `p`, and the shader cuts it there.
 */
export function segmentsFor(u: ArrayLike<number>, sectionCount: number, p: number): number {
  const segments = sectionCount - 1;
  if (segments <= 0 || p <= 0) return 0;
  if (p >= 1) return segments;
  let lo = 1;
  let hi = segments;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (u[2 * mid]! >= p) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
