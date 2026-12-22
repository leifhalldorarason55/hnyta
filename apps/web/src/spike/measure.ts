/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * Everything the page measures and says about a measurement, as pure
 * functions, so each number that could mislead is tested without a browser.
 * No three.js, React or DOM, and no clock: times are handed in.
 *
 * A RATE IS ALWAYS FRAMES DIVIDED BY TIME. Every frame goes through the app's
 * own counter, countFrame in ../play.ts, which says which frames the clock has
 * timed and how long they took. A median of frame times is not used anywhere:
 * on a display-locked page it would call 40 frames a second "60".
 */
import { countFrame } from "../play";
import type { Invented } from "./fibers";

/* ------------------------------------------------------------------ */
/* The numbers the measurements use                                     */
/* ------------------------------------------------------------------ */

/** "Holds 60" means a rate of at least this: 60 less 8%, so noise at the display's cap does not trip it. */
export const HOLDS_60 = 55.2;
/** "Holds 30" means a rate of at least this: 30 less 8%. Find the limit stops once a step falls under it. */
export const HOLDS_30 = 27.6;
/** A display's own rate of this or less is the display being held at about 30, not a result. */
export const HELD_AT_OR_UNDER = 31;
/** Under this, with only the hook drawn, the page is slower than a display held at 30: something other than the display is slow. */
export const SLOW_UNDER = 24;
/**
 * A frame is late when it takes longer than this: one and a half frames at 60,
 * whatever the display's own rate. The question the page asks is whether the
 * fly holds 60, so a steady 60 on a 120 Hz display has no late frame.
 */
export const LATE_OVER_MS = 25;
/** The clock can time one frame when four of its steps fit in one frame at 60. */
export const CLOCK_FRAME_MS = 1000 / 60;

/** The readout's rate is read out once this much time has been counted. countFrame uses the same second. */
export const LIVE_MS = 1000;
/** The display is measured in stretches of this length, with only the hook drawn. */
export const DISPLAY_STRETCH_MS = 500;
/** How many such stretches are measured. The display's own rate is the best of them: frames over time, the highest. */
export const DISPLAY_STRETCHES = 4;
/** One frame longer than this starts a stretch of the display measurement again: a hitch is not the display's rate. */
export const DISPLAY_CUT_MS = 250;
/** After this many such starts in one measurement the stretches are taken as they come, so a slow page still gets a figure. */
export const DISPLAY_RESTARTS = 8;
/** A reading more than 3% above the stored display rate shows that rate was measured too low. */
export const ABOVE_DISPLAY = 1.03;
/** The display is measured again by itself this long after the first touch on the page has ended. */
export const TOUCH_WAIT_MS = 300;
/** Time dropped after each change before a measurement starts, counted from the frame after the first one drawn, so a rebuild's hitch is not in it. */
export const SETTLE_MS = 500;
/** How long each step of Find the limit is measured. */
export const STEP_MS = 2500;
/** One frame longer than this inside a measured step or stretch is an interruption, as when the page was hidden without saying so. */
export const INTERRUPT_MS = 1000;
/** An interrupted step is started again this many times. After that it is marked as interrupted. */
export const STEP_RESTARTS = 2;
/** How long Record this reading measures, with the fly still. */
export const RECORD_MS = 3000;
/** The share of late frames and the slowest frame on the readout are over this long. */
export const LATE_WINDOW_MS = 5000;
/** The long run logs the rate of each stretch of this length: two whole turns of the fly at 20 degrees a second. */
export const LONG_BLOCK_MS = 36000;

/** The densities Find the limit steps through: about 1.4 times a step, from 50% to 800%. */
export const LADDER: readonly number[] = [0.5, 0.7, 1, 1.4, 2, 2.8, 4, 5.6, 8];
/** Find the limit does not build a step past about this many triangles. */
export const TRIANGLE_CAP = 1_000_000;
/** The density at which pixel ratio 1 is read against pixel ratio 2. */
export const RATIO_DENSITY = 2;
/** A reading this close to the display's rate, or to that rate divided by 2, 3 or 4, is set by the display's refresh and not by what a frame costs. */
export const RATIO_NEAR = 0.04;

/* ------------------------------------------------------------------ */
/* Saying numbers                                                       */
/* ------------------------------------------------------------------ */

export const fmtRate = (rate: number): string => rate.toFixed(1);
/** A density: 2.8 is "280%". */
export const fmtDensity = (density: number): string => `${Math.round(density * 100)}%`;
/** A share of frames: 0.021 is "2.1%". */
export const fmtShare = (share: number): string => `${(share * 100).toFixed(1)}%`;
/** A whole number with commas between thousands, the same on every phone. */
export function fmtCount(value: number): string {
  const digits = String(Math.round(Math.abs(value)));
  let out = "";
  for (let i = 0; i < digits.length; i++) out += (i > 0 && (digits.length - i) % 3 === 0 ? "," : "") + digits[i];
  return (value < 0 ? "-" : "") + out;
}
/** Time since a start, as minutes and seconds: 750000 is "12:30". */
export function fmtElapsed(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Counting frames                                                      */
/* ------------------------------------------------------------------ */

/**
 * Where the frame count stands, and what the last frame added to it. It is
 * changed in place, so counting a frame makes nothing new but the two small
 * objects countFrame itself returns.
 */
export interface FrameMark {
  /** The clock at the last frame that came just after it moved on, or null before there is one. */
  from_ms: number | null;
  /** Frames drawn since then that the clock has not yet timed. */
  pending: number;
  /** Frames the last call counted: the frames the clock has now timed. Often 1, and 0 while it waits. */
  frames: number;
  /** The milliseconds those frames took. */
  ms: number;
  /**
   * The counter was already running when the last frame came, so that frame's
   * own time is in the count. False for the first two frames after a restart:
   * the first starts the run and the second starts its clock. The late-frame
   * record takes a frame only when this is true, so the page's own hitch
   * after a change is in neither the rate nor the late frames.
   */
  started: boolean;
}

export const newMark = (): FrameMark => ({ from_ms: null, pending: 0, frames: 0, ms: 0, started: false });

/** The count handed to countFrame: always empty, so what comes back is one frame's share. */
const scratch: { frames: number; ms: number; from_ms: number | null; pending: number } = { frames: 0, ms: 0, from_ms: null, pending: 0 };

/**
 * Counts one frame. `last_ms` is the clock at the frame before, or null if
 * this frame starts a run (the first frame, the first after a rebuild or
 * after the page was hidden). Afterwards `mark.frames` and `mark.ms` hold
 * what this frame adds to any tally.
 *
 * All the rules are countFrame's: frames are counted from one frame that
 * comes just after the clock has moved on to the next such frame, and a clock
 * that goes back starts the run again.
 */
export function markFrame(mark: FrameMark, now_ms: number, last_ms: number | null): void {
  scratch.from_ms = mark.from_ms;
  scratch.pending = mark.pending;
  mark.started = last_ms !== null && now_ms >= last_ms && mark.from_ms !== null;
  const { count, fps } = countFrame(scratch, now_ms, last_ms);
  if (fps !== null) {
    // One span of a second or more: countFrame read it out as a rate and emptied its count. The frames and the time are the mark's.
    mark.frames = mark.pending + 1;
    mark.ms = now_ms - (mark.from_ms ?? now_ms);
  } else {
    mark.frames = count.frames;
    mark.ms = count.ms;
  }
  mark.from_ms = count.from_ms;
  mark.pending = count.pending;
}

/** Frames and the time they took. */
export interface Tally {
  frames: number;
  ms: number;
}

/** Frames divided by time, in frames a second, or null when no time has been counted. */
export function rateOf(frames: number, ms: number): number | null {
  return ms > 0 ? (frames * 1000) / ms : null;
}

/**
 * Adds what a frame's mark holds to a tally. Once the tally holds `full_ms`
 * or more it gives its rate and is emptied, as countFrame does at a second;
 * until then it gives null.
 */
export function tallyFrame(tally: Tally, mark: Pick<FrameMark, "frames" | "ms">, full_ms: number): number | null {
  tally.frames += mark.frames;
  tally.ms += mark.ms;
  if (!(tally.ms >= full_ms) || !(tally.ms > 0)) return null;
  const rate = (tally.frames * 1000) / tally.ms;
  tally.frames = 0;
  tally.ms = 0;
  return rate;
}

/* ------------------------------------------------------------------ */
/* The clock, and late frames                                           */
/* ------------------------------------------------------------------ */

/** The smallest step between successive clock readings, in milliseconds, or null if the readings never moved. */
export function clockStepOf(readings: ArrayLike<number>): number | null {
  let step: number | null = null;
  for (let i = 1; i < readings.length; i++) {
    const gap = readings[i]! - readings[i - 1]!;
    if (gap > 0 && (step === null || gap < step)) step = gap;
  }
  return step;
}

/** Whether the clock can time one frame: its step is at most a quarter of a frame at 60. */
export function clockIsFine(step_ms: number | null, interval_ms = CLOCK_FRAME_MS): boolean {
  return step_ms !== null && step_ms > 0 && interval_ms > 0 && step_ms * 4 <= interval_ms;
}

/** The late-frame threshold as the page prints it beside every share of late frames. */
export const LATE_OVER_TEXT = `over ${LATE_OVER_MS} ms`;

export interface LateStats {
  /** Frames in the window. */
  readonly frames: number;
  /** Those that took more than `over_ms`. */
  readonly late: number;
  /** The longest of them, in milliseconds, or 0 with no frames. */
  readonly slowest_ms: number;
}

/**
 * The late frames among those stamped within `window_ms` before `now_ms`.
 * `at_ms[i]` is when frame i was drawn and `gap_ms[i]` how long after the
 * frame before; the first `filled` entries are read, in any order, so a ring
 * can be handed in as it is.
 */
export function lateOf(at_ms: ArrayLike<number>, gap_ms: ArrayLike<number>, filled: number, now_ms: number, window_ms: number, over_ms: number): LateStats {
  let frames = 0;
  let late = 0;
  let slowest_ms = 0;
  for (let i = 0; i < filled; i++) {
    const at = at_ms[i]!;
    if (!(at > now_ms - window_ms) || at > now_ms) continue;
    const gap = gap_ms[i]!;
    frames++;
    if (gap > over_ms) late++;
    if (gap > slowest_ms) slowest_ms = gap;
  }
  return { frames, late, slowest_ms };
}

/** The share of late frames, or null with no frames. */
export function lateShare(frames: number, late: number): number | null {
  return frames > 0 ? late / frames : null;
}

/**
 * Whether a frame's own time belongs in the late-frame record: the rate
 * counter was already running when it came, and the clock moved. After a
 * restart (a setting change, a rebuild, a finished run, a hidden page) the
 * first frame starts the run and the second starts its clock, so neither is
 * taken: the page's own hitch never shows as a late frame or as the slowest.
 */
export function frameIsTimed(mark: Pick<FrameMark, "started">, gap_ms: number): boolean {
  return mark.started && gap_ms > 0;
}

/**
 * A window being measured: a step of Find the limit, a recorded reading, a
 * reading of Pixels or vertices, or one stretch of the display's own rate.
 * Changed in place, so a frame makes nothing new.
 */
export interface Window {
  /** Frames the clock has timed, and the time they took: the rate is the one over the other. */
  frames: number;
  ms: number;
  /** Frames whose own time is known, how many of them were late, and the longest. */
  gaps: number;
  late: number;
  slowest_ms: number;
  /** The window is full once it holds this much time. */
  full_ms: number;
}

export const newWindow = (): Window => ({ frames: 0, ms: 0, gaps: 0, late: 0, slowest_ms: 0, full_ms: 0 });

/** Empties a window, to measure `full_ms` afresh. */
export function resetWindow(win: Window, full_ms: number): void {
  win.frames = 0;
  win.ms = 0;
  win.gaps = 0;
  win.late = 0;
  win.slowest_ms = 0;
  win.full_ms = full_ms;
}

/**
 * Adds one frame to a window. `gap_ms` is how long after the frame before it
 * came, and `cut_ms` how long a frame may take and still belong: a longer one
 * is an interruption. It is not added, and "cut" tells the caller to start
 * the window again. Otherwise "full" once the window holds its time, and
 * "more" until then.
 */
export function windowFrame(win: Window, mark: Pick<FrameMark, "frames" | "ms" | "started">, gap_ms: number, cut_ms: number): "more" | "full" | "cut" {
  if (gap_ms > cut_ms) return "cut";
  win.frames += mark.frames;
  win.ms += mark.ms;
  if (frameIsTimed(mark, gap_ms)) {
    win.gaps++;
    if (gap_ms > LATE_OVER_MS) win.late++;
    if (gap_ms > win.slowest_ms) win.slowest_ms = gap_ms;
  }
  return win.ms >= win.full_ms && win.ms > 0 ? "full" : "more";
}

/**
 * How long one frame may take inside a window before it cuts it. In a
 * stretch of the display's own rate a quarter of a second, since a hitch is
 * not the display's rate; after eight such starts the stretches are taken as
 * they come, so a page that really is that slow still gets a figure.
 * Anywhere else a second.
 */
export function cutOver_ms(display: boolean, restarts: number): number {
  if (!display) return INTERRUPT_MS;
  return restarts < DISPLAY_RESTARTS ? DISPLAY_CUT_MS : Infinity;
}

/* ------------------------------------------------------------------ */
/* The display's own rate                                               */
/* ------------------------------------------------------------------ */

export type BaselineKind =
  /** A rate to compare readings with. */
  | "ok"
  /** 31 or less: the display is being held at about 30. Not a result. */
  | "held"
  /** Under 24: slower than a display held at 30, with only the hook drawn. Not a result. */
  | "slow";

export interface Baseline {
  readonly kind: BaselineKind;
  /** The display's own rate: frames divided by time over the best stretch, or a later reading that showed the measurement was too low. */
  readonly rate: number;
  /** The frames and the time of the best stretch measured with only the hook drawn. */
  readonly frames: number;
  readonly ms: number;
  /** How many stretches the best was chosen from. */
  readonly stretches?: number;
  /** Set when a later reading raised the rate: what the hook-only measurement had given. */
  readonly raisedFrom?: number;
}

export function classifyBaseline(rate: number): BaselineKind {
  return rate < SLOW_UNDER ? "slow" : rate <= HELD_AT_OR_UNDER ? "held" : "ok";
}

export function baselineOf(frames: number, ms: number, stretches = 1): Baseline | null {
  const rate = rateOf(frames, ms);
  return rate === null ? null : { kind: classifyBaseline(rate), rate, frames, ms, stretches };
}

/**
 * The display's own rate from several short stretches with only the hook
 * drawn: the stretch with the highest frames over time. One mean over one
 * window would let a single hitch call a 60 Hz display "54".
 */
export function bestStretch(stretches: readonly Tally[]): Baseline | null {
  let best: Tally | null = null;
  let bestRate = -1;
  for (const stretch of stretches) {
    const rate = rateOf(stretch.frames, stretch.ms);
    if (rate !== null && rate > bestRate) {
      best = stretch;
      bestRate = rate;
    }
  }
  return best === null ? null : baselineOf(best.frames, best.ms, stretches.length);
}

/**
 * A measurement the page made by itself replaces a higher stored rate only
 * when it reads under this share of it. Under it, the display's cap has
 * fallen (battery saver or Low Power Mode came on, or a hot phone is holding
 * the display back). Above it, the difference is the measurement's own
 * scatter and the higher figure stays.
 */
export const DISPLAY_FELL_UNDER = 0.9;

/**
 * What the page stores after a measurement it made by itself (on load, at the
 * first touch, and at the start of Record this reading, Find the limit and
 * Pixels or vertices). A higher rate always replaces the stored one. A lower
 * rate replaces it only when it is clearly lower, under `DISPLAY_FELL_UNDER`
 * of it: the best of several stretches with only the hook drawn is the
 * display and not a hitch, and a later reading clearly above a rate that was
 * wrongly lowered raises it again. The Measure the display button always
 * replaces the stored rate.
 */
export function afterOwnMeasurement(stored: Baseline | null, measured: Baseline | null): Baseline | null {
  if (measured === null) return stored;
  if (stored === null || measured.rate > stored.rate) return measured;
  return measured.rate < stored.rate * DISPLAY_FELL_UNDER ? measured : stored;
}

/**
 * Whether a later reading shows that the display's stored rate is too low:
 * the reading is more than 3% above it, or the reading holds 60 while the
 * stored rate says 60 cannot be read.
 */
export function displayRefuted(displayRate: number, reading: number): boolean {
  return reading > displayRate * ABOVE_DISPLAY || (displayRate < HOLDS_60 && reading >= HOLDS_60);
}

/**
 * The guard on the display's own rate. A reading clearly above the stored
 * rate means the stored rate was wrong, so it is raised to the reading, and
 * every sentence made from it (60 cannot be read, held at about 30) is made
 * again from the raised rate. Returns the same object when nothing changes.
 */
export function raiseDisplay(stored: Baseline | null, reading: number): Baseline | null {
  if (stored === null || !displayRefuted(stored.rate, reading)) return stored;
  return { ...stored, kind: classifyBaseline(reading), rate: reading, raisedFrom: stored.raisedFrom ?? stored.rate };
}

/** What a line of the readout says while the display is being measured with only the hook drawn. */
export const MEASURING = "measuring";

/** The display's own rate for the readout: a rate, or what stands in place of one. */
export function baselineValue(baseline: Baseline | null, measuring: boolean): string {
  if (measuring) return MEASURING;
  if (baseline === null) return "not measured yet";
  const raised = baseline.raisedFrom === undefined ? "" : `, raised from ${fmtRate(baseline.raisedFrom)} by a later reading`;
  if (baseline.kind === "held") return `held at about 30 (measured ${fmtRate(baseline.rate)}${raised})`;
  if (baseline.kind === "slow") return `not a result (only ${fmtRate(baseline.rate)} with the bare hook${raised})`;
  return baseline.raisedFrom === undefined ? fmtRate(baseline.rate) : `${fmtRate(baseline.rate)} (${raised.slice(2)})`;
}

const CAUSES = "Likely causes: battery saver or Low Power Mode is on, or the page has not been touched yet.";

/** What the page says about a display measurement, in full. */
export function baselineMessage(baseline: Baseline): string {
  const best = baseline.stretches !== undefined && baseline.stretches > 1 ? `the best of ${baseline.stretches} stretches with only the hook drawn: ` : "with only the hook drawn: ";
  const took = `${best}${baseline.frames} frames in ${(baseline.ms / 1000).toFixed(2)} s`;
  const raised =
    baseline.raisedFrom === undefined
      ? ""
      : ` This figure is a later reading: the measurement with only the hook drawn gave ${fmtRate(baseline.raisedFrom)} (${took}), which a reading above it showed to be too low. Press Measure the display to measure it again.`;
  if (baseline.kind === "held") {
    return `The display is being held at about 30 frames a second (${fmtRate(baseline.rate)}${raised === "" ? `: ${took}` : ""}). ${CAUSES} Turn the saver off, tap the page, then measure the display again. Until then no reading here is a result.${raised}`;
  }
  if (baseline.kind === "slow") {
    return `Not a result: even the bare hook draws at only ${fmtRate(baseline.rate)} frames a second${raised === "" ? ` (${took})` : ""}, slower than a display held at 30. ${CAUSES} A browser drawing without the graphics chip does this too. Until this changes no reading here is a result.${raised}`;
  }
  const cannot = baseline.rate < HOLDS_60 ? ` That is under ${HOLDS_60}, so 60 cannot be read on this display.` : "";
  if (raised !== "") return `The display's own rate is taken as ${fmtRate(baseline.rate)} frames a second.${raised}${cannot}`;
  return `The display's own rate is ${fmtRate(baseline.rate)} frames a second (${took}).${cannot}`;
}

/* ------------------------------------------------------------------ */
/* Find the limit                                                       */
/* ------------------------------------------------------------------ */

/**
 * The densities Find the limit will try: the ladder, as far as the triangle
 * cap allows. `trianglesAt` estimates the triangles drawn at a density. The
 * first step is always tried.
 */
export function limitSteps(trianglesAt: (density: number) => number, cap = TRIANGLE_CAP, ladder: readonly number[] = LADDER): number[] {
  return ladder.filter((density, i) => i === 0 || trianglesAt(density) <= cap);
}

export interface LimitRow {
  readonly density: number;
  readonly fibers: number;
  readonly triangles: number;
  /** Frames divided by time over the step. Means nothing when the row was interrupted. */
  readonly rate: number;
  /** The share of late frames in the step, or null when the clock cannot time one frame. */
  readonly lateShare: number | null;
  readonly frames: number;
  readonly ms: number;
  /** The step read under a mark and was measured once more: this is the reading that was not kept, the lower of the two. */
  readonly other?: number;
  /** A frame longer than a second cut the step three times. The row has no reading and is left out of the sentences. */
  readonly interrupted?: boolean;
}

/** Whether Find the limit goes on after a step: it stops once the rate is under 27.6. */
export function limitGoesOn(row: Pick<LimitRow, "rate">): boolean {
  return row.rate >= HOLDS_30;
}

/**
 * Whether a step is measured once more, the better reading being kept: its
 * first reading is under a mark the display can reach. One stall of a fifth
 * of a second is enough to put a single 2.5 s reading at 60 under 55.2.
 */
export function measuredAgain(rate: number, displayRate: number | null): boolean {
  return [HOLDS_60, HOLDS_30].some((mark) => rate < mark && (displayRate === null || displayRate >= mark));
}

export type LimitEnd =
  /** Every step on the ladder was measured. */
  | "top"
  /** The next step would have passed the triangle cap. */
  | "triangles"
  /** A step fell under 27.6. */
  | "floor"
  /** The Stop button. */
  | "stopped";

export interface LimitResult {
  readonly when: string;
  /** The display's own rate, measured at the start of the run, and raised if a row then read clearly above it. */
  readonly baseline: Baseline | null;
  readonly rows: readonly LimitRow[];
  readonly end: LimitEnd;
  /** The settings the run was made at, as one line. */
  readonly settings: string;
}

type BracketRow = Pick<LimitRow, "density" | "rate" | "interrupted">;

/**
 * One threshold as a bracket: "Holds 60 at 280%, not at 400%." `holds` is the
 * rate that counts as holding (55.2 or 27.6) and `name` what it is called
 * (60 or 30). Says so plainly when the display's own rate makes the threshold
 * meaningless, when no limit was reached, and when the readings were not
 * steady: a later row holding after an earlier one failed is no bracket.
 * Interrupted rows are left out. "Cannot be read" is never said above a row
 * that holds the mark: such a row shows the display was measured too low.
 */
export function bracketSentence(all: readonly BracketRow[], holds: number, name: string, baseline: Pick<Baseline, "rate"> | null, end: LimitEnd): string {
  const rows = all.filter((row) => row.interrupted !== true);
  const top = rows.reduce((most, row) => Math.max(most, row.rate), 0);
  const displayRate = baseline === null ? null : displayRefuted(baseline.rate, top) || top >= holds ? Math.max(top, baseline.rate) : baseline.rate;
  if (displayRate !== null && displayRate < holds) {
    return `${name} cannot be read here: the display's own rate is ${fmtRate(displayRate)}, under ${holds}. The table says nothing about ${name}.`;
  }
  const unmeasured = baseline === null ? " (The display's own rate was not measured, so this may be the display's cap.)" : "";
  if (rows.length === 0) return `No step was measured, so nothing can be said about ${name}.`;
  const failed = rows.findIndex((row) => row.rate < holds);
  if (failed >= 0 && rows.slice(failed + 1).some((row) => row.rate >= holds)) {
    const list = rows.map((row) => `${fmtDensity(row.density)} ${fmtRate(row.rate)}`).join(", ");
    return `The readings were not steady, so no limit is given for ${name}: ${fmtDensity(rows[failed]!.density)} read under ${holds} and a later step held it. The rows: ${list}.${unmeasured}`;
  }
  if (failed === 0) return `Does not hold ${name} even at ${fmtDensity(rows[0]!.density)} (${fmtRate(rows[0]!.rate)} frames a second).${unmeasured}`;
  if (failed > 0) return `Holds ${name} at ${fmtDensity(rows[failed - 1]!.density)}, not at ${fmtDensity(rows[failed]!.density)}.${unmeasured}`;
  const last = fmtDensity(rows[rows.length - 1]!.density);
  if (end === "stopped") return `Holds ${name} at ${last}. Stopped before a limit was reached.${unmeasured}`;
  if (end === "triangles") return `Holds ${name} at every step up to ${last}, where the test stops at about a million triangles. No limit was reached.${unmeasured}`;
  return `Holds ${name} at every step up to ${last}. No limit was reached.${unmeasured}`;
}

/** How the run ended, in a sentence. */
export function limitEndSentence(result: Pick<LimitResult, "rows" | "end">): string {
  const last = result.rows.length > 0 ? fmtDensity(result.rows[result.rows.length - 1]!.density) : null;
  switch (result.end) {
    case "floor":
      return `Stopped after ${last}: the rate fell under ${HOLDS_30}.`;
    case "triangles":
      return `Stopped after ${last}: the next step would pass about a million triangles.`;
    case "stopped":
      return last === null ? "Stopped by hand before a step was measured." : `Stopped by hand after ${last}.`;
    case "top":
      return `Ran every step, up to ${last}.`;
  }
}

/** The sentences under the table: one for each threshold, the rows measured twice, the rows that were interrupted, then how the run ended. */
export function limitSentences(result: LimitResult): string[] {
  const cut = result.rows.filter((row) => row.interrupted === true).map((row) => fmtDensity(row.density));
  const twice = twiceSentence(result.rows);
  return [
    bracketSentence(result.rows, HOLDS_60, "60", result.baseline, result.end),
    bracketSentence(result.rows, HOLDS_30, "30", result.baseline, result.end),
    ...(twice !== null ? [twice] : []),
    ...(cut.length > 0 ? [`Interrupted and left out of the sentences above: ${cut.join(", ")}. A frame longer than a second cut the step ${STEP_RESTARTS + 1} times.`] : []),
    limitEndSentence(result),
  ];
}

/**
 * The display's own rate at the start of a run, as the page's list and the
 * copied text both print it: a rate, or what stands in place of one.
 */
export function limitDisplayLine(baseline: Baseline | null): string {
  return `Display's own rate at the start: ${baseline === null ? "not measured" : baselineValue(baseline, false)}`;
}

/** A row's rate alone, or the word that stands in place of one. */
export function rateValue(row: Pick<LimitRow, "rate" | "interrupted">): string {
  return row.interrupted === true ? "interrupted" : fmtRate(row.rate);
}

/** What a row's cell adds when the step was measured twice. The other reading is in the sentences under the table. */
export function rateNote(row: Pick<LimitRow, "other" | "interrupted">): string | null {
  return row.interrupted !== true && row.other !== undefined ? "better of 2" : null;
}

/** A row's rate as the copied table prints it. The page shows the same two pieces, the note under the rate, so the table stays narrow. */
export function rateCell(row: Pick<LimitRow, "rate" | "other" | "interrupted">): string {
  const note = rateNote(row);
  return note === null ? rateValue(row) : `${rateValue(row)} (${note})`;
}

/** The steps that were measured twice, with the reading that was not kept, or null when there were none. */
export function twiceSentence(rows: readonly LimitRow[]): string | null {
  const twice = rows.filter((row) => rateNote(row) !== null);
  if (twice.length === 0) return null;
  return `Measured twice, with the better reading kept: ${twice.map((row) => `${fmtDensity(row.density)} (the other read ${fmtRate(row.other ?? row.rate)})`).join(", ")}.`;
}

/** The late share of a row as the table shows it. The threshold is in the column's heading. */
export function lateCell(row: Pick<LimitRow, "lateShare" | "interrupted">): string {
  return row.interrupted === true || row.lateShare === null ? "not available" : fmtShare(row.lateShare);
}

/** The heading of the late-frames column, with what late means. */
export const LATE_HEADING = `late frames (${LATE_OVER_TEXT})`;

/** The whole table as lines of text, for the copied results. */
export function limitTable(rows: readonly LimitRow[]): string[] {
  const lines = [`density | fibers | triangles | frames a second | ${LATE_HEADING}`];
  for (const row of rows) {
    lines.push(`${fmtDensity(row.density)} | ${fmtCount(row.fibers)} | ${fmtCount(row.triangles)} | ${rateCell(row)} | ${lateCell(row)}`);
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/* Pixels or vertices                                                   */
/* ------------------------------------------------------------------ */

export interface RatioResult {
  readonly when: string;
  readonly baseline: Baseline | null;
  /** Frames a second at pixel ratio 1 and at pixel ratio 2, at 200%, or null if the run ended first. */
  readonly at1: number | null;
  readonly at2: number | null;
  /** A frame longer than a second cut a reading three times. */
  readonly interrupted?: boolean;
}

/**
 * Which whole fraction of the display's rate a reading sits on: 1 for the
 * rate itself, 2, 3 or 4 for that rate divided by as much, when the reading
 * is within 4% of it. Null when it sits on none. A phone whose frames wait
 * for the display's refresh reads exactly these rates, whatever a frame costs.
 */
export function refreshStepOf(rate: number, displayRate: number): number | null {
  for (let k = 1; k <= 4; k++) {
    const step = displayRate / k;
    if (Math.abs(rate - step) <= RATIO_NEAR * step) return k;
  }
  return null;
}

/**
 * Which costs more at 200%, vertices or pixels, from one reading at pixel
 * ratio 1 and one at pixel ratio 2: four times the pixels and the same
 * vertices. It says "this does not tell" when the second reading is not
 * slower than the first, or when a reading sits on the display's rate or on
 * that rate divided by 2, 3 or 4. Otherwise it gives the two frame times and
 * a percentage it calls rough: two single readings at one density.
 */
export function ratioSentence(at1: number, at2: number, displayRate: number | null): string {
  const head = `At ${fmtDensity(RATIO_DENSITY)}: ${fmtRate(at1)} frames a second at pixel ratio 1, ${fmtRate(at2)} at pixel ratio 2.`;
  if (!(at2 < at1)) return `${head} Pixel ratio 2 did not read slower than pixel ratio 1, so this does not tell which costs more.`;
  if (displayRate !== null) {
    const on1 = refreshStepOf(at1, displayRate);
    const on2 = refreshStepOf(at2, displayRate);
    if (on1 !== null || on2 !== null) {
      const where = (k: number): string => (k === 1 ? `the display's own rate (${fmtRate(displayRate)})` : `the display's own rate (${fmtRate(displayRate)}) divided by ${k}`);
      const which = on1 !== null && on2 !== null ? `pixel ratio 1 sits on ${where(on1)} and pixel ratio 2 on ${where(on2)}` : on1 !== null ? `pixel ratio 1 sits on ${where(on1)}` : `pixel ratio 2 sits on ${where(on2!)}`;
      const under = on1 === 1 && on2 !== 1 ? " It does show that four times the pixels push the rate under the display's own." : "";
      return `${head} This does not tell which costs more: ${which}, so the display's refresh sets that reading and not what a frame costs.${under}`;
    }
  }
  const t1 = 1000 / at1;
  const t2 = 1000 / at2;
  // If a frame's time is a part for vertices plus a part for pixels, four times the pixels adds three pixel parts.
  const share = Math.min(Math.max((4 * (t2 - t1)) / (3 * t2), 0), 1);
  const unknown = displayRate === null ? " The display's own rate is not known, so the page could not check whether these readings sit on whole refreshes." : "";
  return `${head} Four times the pixels took a frame from ${t1.toFixed(1)} to ${t2.toFixed(1)} ms. Roughly, pixels are about ${Math.round(share * 100)}% of a frame at pixel ratio 2, so ${share >= 0.5 ? "pixels" : "vertices"} cost more. The percentage is rough: it rests on two single readings at one density.${unknown}`;
}

export function ratioLine(result: RatioResult): string {
  if (result.interrupted === true) return `A frame longer than a second cut a reading ${STEP_RESTARTS + 1} times, so this does not tell. Run it again.`;
  if (result.at1 === null || result.at2 === null) return "Stopped before both readings were taken.";
  return ratioSentence(result.at1, result.at2, result.baseline === null ? null : result.baseline.rate) + (result.baseline !== null && result.baseline.kind !== "ok" ? " The display was not at its own rate when this ran, so treat it as no result." : "");
}

/* ------------------------------------------------------------------ */
/* The long run                                                         */
/* ------------------------------------------------------------------ */

export interface LongEntry {
  /** When the stretch ended, in milliseconds since the log started. */
  readonly at_ms: number;
  /** Frames divided by time over the stretch. */
  readonly rate: number;
  /** Find the limit or Pixels or vertices had run before this stretch was measured, so the phone was not cool. */
  readonly afterLoad?: boolean;
}

const LONG_SECONDS = LONG_BLOCK_MS / 1000;

/**
 * The first and the latest stretch of the long run, with the time elapsed.
 * `cut` counts the stretches that were started again because one frame in
 * them took longer than a second.
 */
export function longRunLine(entries: readonly LongEntry[], cut = 0): string {
  const first = entries[0];
  const latest = entries[entries.length - 1];
  const after = (entry: LongEntry): string => (entry.afterLoad === true ? ", after a load test" : "");
  const cuts = cut > 0 ? ` Started again ${cut} ${cut === 1 ? "time" : "times"} because a frame took longer than a second.` : "";
  if (!first || !latest) return `No ${LONG_SECONDS} second stretch logged yet at these settings.${cuts}`;
  if (entries.length === 1) return `First ${LONG_SECONDS} seconds: ${fmtRate(first.rate)} frames a second (${fmtElapsed(first.at_ms)} after the start${after(first)}). No later stretch yet.${cuts}`;
  return `First ${LONG_SECONDS} seconds: ${fmtRate(first.rate)} frames a second (${fmtElapsed(first.at_ms)} after the start${after(first)}). Latest: ${fmtRate(latest.rate)} (${fmtElapsed(latest.at_ms)} after the start${after(latest)}, ${entries.length} stretches logged).${cuts}`;
}

/* ------------------------------------------------------------------ */
/* What ran                                                             */
/* ------------------------------------------------------------------ */

/**
 * What the browser's own description says about a WebView. On Android the
 * mark "wv" is good evidence of one when present, in whichever bracketed
 * group of the string it stands. Without it the page cannot name the browser.
 * An iPhone's string cannot tell a web view from Safari.
 */
export function webViewNote(userAgent: string): string {
  if (/Android/i.test(userAgent)) {
    const marked = [...userAgent.matchAll(/\(([^)]*)\)/g)].some((group) => (group[1] ?? "").split(";").some((token) => token.trim() === "wv"));
    return marked ? 'Android with the "wv" mark: a WebView' : 'Android: a browser without the "wv" mark, or an app that changed its string';
  }
  if (/iPhone|iPad|iPod/.test(userAgent)) return "iPhone or iPad: the page cannot tell a web view from Safari";
  return "not an Android or iPhone browser string";
}

/** The share of late frames and the slowest frame, or why they are not available. */
export type Timing =
  | { readonly kind: "ok"; readonly share: number; readonly slowest_ms: number }
  /** The browser's clock cannot time one frame. */
  | { readonly kind: "clock"; readonly step_ms: number | null }
  /** No frame has been timed in the last five seconds. */
  | { readonly kind: "waiting" };

export function timingOf(clockStep_ms: number | null, stats: LateStats | null): Timing {
  if (!clockIsFine(clockStep_ms)) return { kind: "clock", step_ms: clockStep_ms };
  const share = stats === null ? null : lateShare(stats.frames, stats.late);
  if (stats === null || share === null) return { kind: "waiting" };
  return { kind: "ok", share, slowest_ms: stats.slowest_ms };
}

const notAvailable = (timing: Timing): string => {
  if (timing.kind === "waiting") return "counting";
  if (timing.kind === "clock") return timing.step_ms === null ? "not available: this browser's clock is too coarse to time one frame" : `not available: this browser's clock moves in steps of ${timing.step_ms.toFixed(1)} ms`;
  return "";
};

/** Fibers of the parts switched on, and how many of them belong to a part that is outside the picture and was not drawn. */
export function fibersText(fibers: number, outside: number): string {
  return outside > 0 ? `${fmtCount(fibers)} (${fmtCount(outside)} outside the picture, not drawn)` : fmtCount(fibers);
}

/** The canvas as the browser made it. Says so when that is not the size the page asked for. */
export function canvasText(width: number, height: number, askedWidth: number, askedHeight: number): string {
  const given = `${width} x ${height} px`;
  return width === askedWidth && height === askedHeight ? given : `${given} (the browser gave this; the page asked for ${askedWidth} x ${askedHeight})`;
}

/** Everything the readout shows, as plain data. */
export interface Readout {
  /** Frames divided by time over the last second or more, or null before the first reading. */
  readonly rate: number | null;
  readonly timing: Timing;
  readonly baseline: Baseline | null;
  /** True while the display is being measured. */
  readonly measuringDisplay: boolean;
  /** Strips in the parts that are switched on. */
  readonly fibers: number;
  /** Those of them in a part that is wholly outside the picture, which the renderer did not draw in the last frame. */
  readonly fibersOutside: number;
  /** From the renderer, for the last frame drawn. */
  readonly triangles: number;
  readonly drawCalls: number;
  /** The drawing buffer as the browser made it: gl.drawingBufferWidth and gl.drawingBufferHeight. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  /** The size the page asked for: the canvas's CSS size times the pixel ratio. */
  readonly canvasAskedWidth: number;
  readonly canvasAskedHeight: number;
  readonly pixelRatio: number;
  /** gl.getParameter(gl.SAMPLES). */
  readonly samples: number;
  /** How each part's thin fibers are drawn now, in words. */
  readonly thinFibers: string;
  /** The graphics chip as the browser names it, or null. */
  readonly chip: string | null;
  readonly userAgent: string;
}

export interface ReadoutLine {
  readonly id: string;
  /** The label in the copied results. */
  readonly label: string;
  /** A shorter label for the strip beside the canvas, where there is one. */
  readonly short?: string;
  readonly value: string;
  /** What ran, which does not change while the page is open. In portrait the strip folds these lines behind one tap. The copied results always carry them. */
  readonly fold?: boolean;
}

/** The readout, line by line. The page shows these lines and the copied results carry the same ones. */
export function readoutLines(r: Readout): ReadoutLine[] {
  const timing = r.timing;
  return [
    // While only the hook is drawn, the frames are the display's measurement and not the fly's: none of these three is shown.
    { id: "rate", label: "Frames a second", value: r.measuringDisplay ? MEASURING : r.rate === null ? "counting" : fmtRate(r.rate) },
    {
      id: "late",
      label: "Late frames, last 5 s",
      short: "Late, 5 s",
      value: r.measuringDisplay ? MEASURING : timing.kind === "ok" ? `${fmtShare(timing.share)} (${LATE_OVER_TEXT})` : notAvailable(timing),
    },
    {
      id: "slowest",
      label: "Slowest frame, last 5 s",
      short: "Slowest",
      value: r.measuringDisplay ? MEASURING : timing.kind === "ok" ? `${timing.slowest_ms.toFixed(1)} ms` : notAvailable(timing),
    },
    { id: "display", label: "Display's own rate", short: "Display's rate", value: baselineValue(r.baseline, r.measuringDisplay) },
    { id: "fibers", label: "Fibers", value: fibersText(r.fibers, r.fibersOutside) },
    { id: "triangles", label: "Triangles", value: fmtCount(r.triangles) },
    { id: "calls", label: "Draw calls", value: fmtCount(r.drawCalls) },
    { id: "canvas", label: "Canvas", value: canvasText(r.canvasWidth, r.canvasHeight, r.canvasAskedWidth, r.canvasAskedHeight) },
    { id: "ratio", label: "Pixel ratio", value: String(Math.round(r.pixelRatio * 1000) / 1000) },
    { id: "samples", label: "Multisampling", value: r.samples > 0 ? `${r.samples} samples` : "none granted" },
    { id: "thin", label: "Thin fibers", value: r.thinFibers },
    { id: "chip", label: "Graphics chip", value: r.chip !== null && r.chip.trim() !== "" ? r.chip : "not given", fold: true },
    { id: "agent", label: "Browser says", value: r.userAgent, fold: true },
    { id: "webview", label: "WebView or browser", short: "WebView?", value: webViewNote(r.userAgent), fold: true },
  ];
}

/* ------------------------------------------------------------------ */
/* Recorded readings and the copied results                             */
/* ------------------------------------------------------------------ */

/**
 * One reading the owner recorded. Record this reading takes its own
 * measurement: turning stopped, the fixed view at its fixed angle, the
 * display's own rate measured first with only the hook drawn, then half a
 * second dropped and three seconds measured. The live rate is not used.
 */
export interface Reading {
  readonly view: "whole" | "close";
  readonly when: string;
  /** Frames divided by time over the three seconds. */
  readonly rate: number;
  readonly frames: number;
  readonly ms: number;
  /** Null when the share of late frames was not available. */
  readonly lateShare: number | null;
  readonly slowest_ms: number | null;
  /** The display's own rate as measured at the start of this reading's own run, in the readout's words. */
  readonly display: string;
  /** Fibers of the parts switched on, and those of them outside the picture and not drawn, in the still picture measured. */
  readonly fibers: number;
  readonly fibersOutside: number;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly settings: string;
  /** Every setting but the view was the reference setting. */
  readonly reference: boolean;
}

export function readingLine(reading: Reading | null): string {
  if (reading === null) return "not recorded";
  const late = reading.lateShare === null ? "late frames not available" : `late frames ${fmtShare(reading.lateShare)} (${LATE_OVER_TEXT})`;
  const slowest = reading.slowest_ms === null ? "" : `, slowest frame ${reading.slowest_ms.toFixed(1)} ms`;
  const flag = !reading.reference ? "NOT at the reference setting" : reading.view === "close" ? "at the reference setting, in the close view" : "at the reference setting";
  const outside = reading.fibersOutside > 0 ? ` (${fmtCount(reading.fibersOutside)} outside the picture, not drawn)` : "";
  const still = `measured still for three seconds (turning stopped, the fixed view at its fixed angle: ${reading.frames} frames in ${(reading.ms / 1000).toFixed(2)} s)`;
  return `${fmtRate(reading.rate)} frames a second, ${still}; ${late}${slowest}; display's own rate ${reading.display}; ${fmtCount(reading.fibers)} fibers${outside}, ${fmtCount(reading.triangles)} triangles, ${reading.drawCalls} draw calls; ${flag}; ${reading.when}; ${reading.settings}`;
}

export interface OwnerFields {
  readonly phone: string;
  readonly app: string;
  readonly saverOff: boolean;
}

/** Whether the settings in force are the reference setting: wholly, in everything but the view (the close view), or not. */
export type ReferenceState = "reference" | "reference-close" | "other";

export function referenceText(state: ReferenceState): string {
  return state === "reference" ? "yes" : state === "reference-close" ? "yes, in the close view" : "no";
}

export interface Results {
  /** The date and time, as the page read them. */
  readonly when: string;
  readonly owner: OwnerFields;
  readonly readout: readonly ReadoutLine[];
  /** The settings in force, as one line. */
  readonly settings: string;
  readonly reference: ReferenceState;
  /** Anything the page had to say about how it is drawing, such as no multisampling. */
  readonly notes: readonly string[];
  readonly readings: { readonly whole: Reading | null; readonly close: Reading | null };
  readonly limit: LimitResult | null;
  /** True while Find the limit or the pixel ratio check is running. */
  readonly running: boolean;
  readonly ratio: RatioResult | null;
  readonly longRun: readonly LongEntry[];
  /** Stretches of the long run started again because a frame in them took longer than a second. */
  readonly longCut: number;
  readonly seed: number;
  readonly invented: readonly Invented[];
}

const typed = (value: string): string => (value.trim() === "" ? "(left empty)" : value.trim());
const valueText = (value: Invented["value"]): string => (typeof value === "object" ? `${value[0]} to ${value[1]}` : String(value));

/** The plain-text block Copy results puts on the clipboard. Nothing in it is sent or stored by the page. */
export function resultsText(r: Results): string {
  const lines: string[] = [
    "FIBER TEST RESULTS",
    `When: ${r.when}`,
    `Phone, as typed: ${typed(r.owner.phone)}`,
    `Opened in, as typed: ${typed(r.owner.app)}`,
    `Battery saver or Low Power Mode is off: ${r.owner.saverOff ? "ticked" : "not ticked"}`,
    "",
    "READOUT",
    ...r.readout.map((line) => `${line.label}: ${line.value}`),
    `A frame is late when it takes longer than ${LATE_OVER_MS} ms (one and a half frames at 60), whatever the display's rate.`,
    "",
    "SETTINGS IN FORCE",
    r.settings,
    `Reference setting: ${referenceText(r.reference)}`,
    ...r.notes,
    "",
    "REFERENCE READINGS",
    `Whole fly: ${readingLine(r.readings.whole)}`,
    `Close, collar and body: ${readingLine(r.readings.close)}`,
    "",
    "FIND THE LIMIT",
  ];
  if (r.limit === null) {
    lines.push(r.running ? "running" : "not run");
  } else {
    lines.push(`Run at ${r.limit.when}; ${r.limit.settings}`);
    lines.push(limitDisplayLine(r.limit.baseline));
    lines.push(...limitTable(r.limit.rows));
    lines.push(...limitSentences(r.limit));
  }
  lines.push("", "PIXELS OR VERTICES");
  lines.push(r.ratio === null ? "not run" : `Run at ${r.ratio.when}. ${ratioLine(r.ratio)}`);
  lines.push("", "LONG RUN", longRunLine(r.longRun, r.longCut));
  lines.push("", `SEED: ${r.seed}`);
  lines.push("", "NUMBERS THIS TEST INVENTS");
  const parts = [...new Set(r.invented.map((entry) => entry.part))];
  for (const part of parts) {
    lines.push(`${part}: ${r.invented.filter((entry) => entry.part === part).map((entry) => `${entry.id} = ${valueText(entry.value)} (${entry.unit})`).join("; ")}`);
  }
  return lines.join("\n");
}
