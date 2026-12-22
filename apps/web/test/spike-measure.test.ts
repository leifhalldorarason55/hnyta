/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * Every number the page reads out, and every sentence it makes from one:
 * a wrong one here would mislead the reading on a phone.
 */
import { describe, expect, it } from "vitest";
import { countFrame, NO_FRAMES, type FrameCount } from "../src/play";
import { INVENTED, NUMBERS } from "../src/spike/fibers";
import {
  afterOwnMeasurement,
  baselineMessage,
  baselineOf,
  baselineValue,
  bestStretch,
  bracketSentence,
  canvasText,
  classifyBaseline,
  clockIsFine,
  clockStepOf,
  cutOver_ms,
  DISPLAY_CUT_MS,
  DISPLAY_FELL_UNDER,
  DISPLAY_RESTARTS,
  DISPLAY_STRETCH_MS,
  DISPLAY_STRETCHES,
  MEASURING,
  displayRefuted,
  fibersText,
  fmtCount,
  fmtDensity,
  fmtElapsed,
  fmtRate,
  fmtShare,
  frameIsTimed,
  HOLDS_30,
  HOLDS_60,
  INTERRUPT_MS,
  LADDER,
  LATE_OVER_MS,
  lateOf,
  lateShare,
  limitDisplayLine,
  limitEndSentence,
  limitGoesOn,
  limitSentences,
  limitSteps,
  limitTable,
  LIVE_MS,
  LONG_BLOCK_MS,
  longRunLine,
  markFrame,
  measuredAgain,
  newMark,
  newWindow,
  raiseDisplay,
  rateCell,
  rateNote,
  rateValue,
  twiceSentence,
  rateOf,
  ratioLine,
  ratioSentence,
  readingLine,
  readoutLines,
  RECORD_MS,
  referenceText,
  refreshStepOf,
  resetWindow,
  resultsText,
  SETTLE_MS,
  STEP_MS,
  STEP_RESTARTS,
  tallyFrame,
  timingOf,
  TRIANGLE_CAP,
  webViewNote,
  windowFrame,
  type Baseline,
  type LimitResult,
  type LimitRow,
  type Reading,
  type Readout,
  type Results,
  type Tally,
} from "../src/spike/measure";
import {
  appRatio,
  appSharpness,
  describeSettings,
  initialSettings,
  isReference,
  lawful,
  MODE_NOTE,
  parseOptions,
  partModes,
  ratioOf,
  referenceSettings,
  referenceState,
  thinFibersText,
  turnAllowed,
  turnText,
  type Device,
} from "../src/spike/settings";

/** Runs clock readings through markFrame and a tally. null starts a run again, as a rebuild or a hidden page does. */
function run(clock: readonly (number | null)[], full_ms: number): { readonly rates: number[]; readonly tally: Tally; readonly total: Tally } {
  const mark = newMark();
  const tally: Tally = { frames: 0, ms: 0 };
  const total: Tally = { frames: 0, ms: 0 };
  const rates: number[] = [];
  let last: number | null = null;
  for (const now of clock) {
    if (now === null) {
      last = null;
      continue;
    }
    markFrame(mark, now, last);
    last = now;
    total.frames += mark.frames;
    total.ms += mark.ms;
    const rate = tallyFrame(tally, mark, full_ms);
    if (rate !== null) rates.push(rate);
  }
  return { rates, tally, total };
}

/** The same readings through the app's own counter. */
function runApp(clock: readonly (number | null)[]): number[] {
  let count: FrameCount = NO_FRAMES;
  let last: number | null = null;
  const rates: number[] = [];
  for (const now of clock) {
    if (now === null) {
      last = null;
      continue;
    }
    const next = countFrame(count, now, last);
    count = next.count;
    last = now;
    if (next.fps !== null) rates.push(next.fps);
  }
  return rates;
}

const every = (interval_ms: number, frames: number, from_ms = 0): number[] => Array.from({ length: frames }, (_, i) => from_ms + i * interval_ms);

describe("a rate is frames divided by time", () => {
  it("reads 60 for frames 1/60 s apart and 40 for frames 25 ms apart", () => {
    expect(run(every(1000 / 60, 200), LIVE_MS).rates[0]).toBeCloseTo(60, 6);
    expect(run(every(25, 200), LIVE_MS).rates[0]).toBeCloseTo(40, 6);
    expect(rateOf(150, 2500)).toBe(60);
    expect(rateOf(0, 0)).toBeNull();
  });

  it("reads 45, not 60, when every third frame misses its turn on a 60 Hz display", () => {
    // Two frames on time and one that takes two intervals: 16.7, 16.7, 33.3 ms. A median of frame times would say 60.
    const clock: number[] = [0];
    for (let i = 0; i < 300; i++) clock.push(clock[clock.length - 1]! + (i % 3 === 2 ? 100 / 3 : 50 / 3));
    const rates = run(clock, LIVE_MS).rates;
    expect(rates.length).toBeGreaterThan(3);
    for (const rate of rates) {
      expect(rate).toBeGreaterThan(44);
      expect(rate).toBeLessThan(46);
    }
  });

  it("gives the app's own readings, frame for frame", () => {
    const clocks: (number | null)[][] = [
      every(1000 / 60, 400),
      every(33.4, 150),
      // A clock that moves in steps of 100 ms under 60 frames a second.
      every(1000 / 60, 400).map((t) => Math.floor(t / 100) * 100),
      // A rebuild in the middle, then a clock that goes back.
      [...every(16, 100), null, ...every(16, 100, 5000), 4000, ...every(20, 100, 4020)],
      // Hitches.
      [...every(16, 40), 900, 2400, ...every(16, 80, 2416)],
    ];
    for (const clock of clocks) expect(run(clock, LIVE_MS).rates).toEqual(runApp(clock));
  });

  it("counts every timed frame once, whatever the tally's length", () => {
    // The app's counter starts a run on its first frame and its clock on the second, so 152 frames time 150.
    const total = run(every(1000 / 60, 152), 1e9).total;
    expect(total.frames).toBe(150);
    expect(total.ms).toBeCloseTo(2500, 6);
    expect(run(every(1000 / 60, 155), STEP_MS).rates).toHaveLength(1);
    expect(run(every(1000 / 60, 155), STEP_MS).rates[0]).toBeCloseTo(60, 6);
    expect(run(every(1000 / 60, 100), STEP_MS).rates).toHaveLength(0);
    expect(run(every(1000 / 60, 35), DISPLAY_STRETCH_MS).rates[0]).toBeCloseTo(60, 6);
  });

  it("leaves out the time across a restart", () => {
    // Two seconds of frames, ten seconds hidden, two more seconds.
    const clock = [...every(20, 101), null, ...every(20, 101, 12000)];
    const { total } = run(clock, 1e9);
    // Each run times all but its first two frames: 99 frames of 20 ms, twice. The ten seconds are in no count.
    expect(total.frames).toBe(198);
    expect(total.ms).toBeCloseTo(198 * 20, 6);
    expect(rateOf(total.frames, total.ms)).toBeCloseTo(50, 6);
  });

  it("does not time frames a coarse clock cannot tell apart, but still counts them", () => {
    const clock = every(1000 / 60, 600).map((t) => Math.floor(t / 100) * 100);
    const { rates } = run(clock, LIVE_MS);
    expect(rates.length).toBeGreaterThan(5);
    for (const rate of rates) expect(rate).toBeCloseTo(60, 6);
  });
});

describe("the clock and late frames", () => {
  it("finds the clock's smallest step", () => {
    expect(clockStepOf([0, 0.1, 0.2, 0.4])).toBeCloseTo(0.1, 9);
    expect(clockStepOf([5, 5, 6, 8])).toBe(1);
    expect(clockStepOf([7])).toBeNull();
    expect(clockStepOf([7, 7, 7])).toBeNull();
  });

  it("calls a clock fine when four of its steps fit in one frame at 60", () => {
    expect(clockIsFine(0.1)).toBe(true);
    expect(clockIsFine(1)).toBe(true);
    expect(clockIsFine(4)).toBe(true);
    expect(clockIsFine(5)).toBe(false);
    expect(clockIsFine(100)).toBe(false);
    expect(clockIsFine(null)).toBe(false);
  });

  it("calls a frame late when it takes longer than 25 ms, whatever the display's rate", () => {
    expect(LATE_OVER_MS).toBe(25);
    const at = [1000, 1016, 1033, 1083, 1100, 9000];
    const gap = [16, 16, 17, 50, 17, 16];
    // The last five seconds before 5500: the frame stamped 9000 is not in them, nor would one at or before 500 be.
    expect(lateOf(at, gap, at.length, 5500, 5000, LATE_OVER_MS)).toEqual({ frames: 5, late: 1, slowest_ms: 50 });
    expect(lateOf(at, gap, at.length, 6050, 5000, LATE_OVER_MS)).toEqual({ frames: 2, late: 1, slowest_ms: 50 });
    // Only the first `filled` entries are read.
    expect(lateOf(at, gap, 3, 5500, 5000, LATE_OVER_MS)).toEqual({ frames: 3, late: 0, slowest_ms: 17 });
    // A frame exactly on the limit is not late.
    expect(lateOf([10], [25], 1, 20, 5000, LATE_OVER_MS).late).toBe(0);
    expect(lateShare(5, 1)).toBeCloseTo(0.2, 9);
    expect(lateShare(0, 0)).toBeNull();
  });

  it("has no late frame when the fly holds a steady 60 on a 120 Hz display", () => {
    // N3: the threshold used to be 1.5 of the display's own intervals, 12.5 ms at 120 Hz, which called every frame of a steady 60 late.
    const win = newWindow();
    resetWindow(win, STEP_MS);
    const mark = newMark();
    let last: number | null = null;
    for (const now of every(1000 / 60, 200)) {
      markFrame(mark, now, last);
      windowFrame(win, mark, last === null ? 0 : now - last, INTERRUPT_MS);
      last = now;
    }
    expect(win.gaps).toBeGreaterThan(100);
    expect(win.late).toBe(0);
    expect(lateShare(win.gaps, win.late)).toBe(0);
    // And a frame of 30 ms is late on any display.
    markFrame(mark, last! + 30, last);
    windowFrame(win, mark, 30, INTERRUPT_MS);
    expect(win.late).toBe(1);
    expect(win.slowest_ms).toBe(30);
  });

  it("takes no frame into the late-frame record until the rate counter has started after a restart", () => {
    // N2: after a change the first frame starts the run and the second starts its clock. The page's own hitch sits between those two.
    const mark = newMark();
    const taken: number[] = [];
    let last: number | null = null;
    const feed = (now: number | null): void => {
      if (now === null) {
        last = null;
        return;
      }
      markFrame(mark, now, last);
      const gap = last === null ? 0 : now - last;
      if (frameIsTimed(mark, gap)) taken.push(gap);
      last = now;
    };
    for (const now of [0, 16, 32, 48]) feed(now);
    expect(taken).toEqual([16, 16]);
    // A density change: the first frame after it, then one 400 ms later (the rebuild's upload), then steady frames.
    feed(null);
    for (const now of [1000, 1400, 1416, 1432]) feed(now);
    expect(taken).toEqual([16, 16, 16, 16]);
    expect(Math.max(...taken)).toBe(16);
    // A hitch once the counter runs is a real late frame, and is taken.
    feed(1632);
    expect(taken[taken.length - 1]).toBe(200);
    // A clock that has not moved gives a frame no time of its own.
    expect(frameIsTimed({ started: true }, 0)).toBe(false);
    expect(frameIsTimed({ started: false }, 16)).toBe(false);
  });

  it("says why late frames are not available", () => {
    const stats = { frames: 100, late: 3, slowest_ms: 41 };
    expect(timingOf(100, stats)).toEqual({ kind: "clock", step_ms: 100 });
    expect(timingOf(null, stats)).toEqual({ kind: "clock", step_ms: null });
    expect(timingOf(0.1, null)).toEqual({ kind: "waiting" });
    expect(timingOf(0.1, { frames: 0, late: 0, slowest_ms: 0 })).toEqual({ kind: "waiting" });
    const ok = timingOf(0.1, stats);
    expect(ok.kind === "ok" && ok.share).toBeCloseTo(0.03, 9);
    expect(ok.kind === "ok" && ok.slowest_ms).toBe(41);
  });
});

describe("a window that is being measured", () => {
  it("fills with timed frames and reports when it is full", () => {
    const win = newWindow();
    resetWindow(win, 100);
    expect(windowFrame(win, { frames: 1, ms: 40, started: true }, 40, INTERRUPT_MS)).toBe("more");
    expect(windowFrame(win, { frames: 1, ms: 40, started: true }, 40, INTERRUPT_MS)).toBe("more");
    expect(windowFrame(win, { frames: 1, ms: 20, started: true }, 20, INTERRUPT_MS)).toBe("full");
    expect(win).toEqual({ frames: 3, ms: 100, gaps: 3, late: 2, slowest_ms: 40, full_ms: 100 });
    resetWindow(win, 500);
    expect(win).toEqual({ frames: 0, ms: 0, gaps: 0, late: 0, slowest_ms: 0, full_ms: 500 });
  });

  it("is cut by one frame longer than a second, which is not added", () => {
    // N4 and N11: a stall with no visibility event used to go into the step as one very long frame.
    const win = newWindow();
    resetWindow(win, STEP_MS);
    windowFrame(win, { frames: 1, ms: 16, started: true }, 16, cutOver_ms(false, 0));
    expect(windowFrame(win, { frames: 1, ms: 40000, started: true }, 40000, cutOver_ms(false, 0))).toBe("cut");
    expect(win.frames).toBe(1);
    expect(win.ms).toBe(16);
    // A frame of exactly a second is slow, not an interruption.
    expect(windowFrame(win, { frames: 1, ms: 1000, started: true }, 1000, cutOver_ms(false, 0))).toBe("more");
    expect(INTERRUPT_MS).toBe(1000);
    expect(STEP_RESTARTS).toBe(2);
  });

  it("cuts a stretch of the display's rate at a quarter of a second, eight times at most", () => {
    expect(cutOver_ms(true, 0)).toBe(DISPLAY_CUT_MS);
    expect(DISPLAY_CUT_MS).toBe(250);
    expect(cutOver_ms(true, DISPLAY_RESTARTS - 1)).toBe(DISPLAY_CUT_MS);
    expect(cutOver_ms(true, DISPLAY_RESTARTS)).toBe(Infinity);
    expect(cutOver_ms(false, 99)).toBe(INTERRUPT_MS);
  });
});

/**
 * The display measurement as the stage runs it: every frame through the app's
 * counter into a window of one stretch, a cut starting the stretch again, and
 * the best of four stretches at the end.
 */
function measureDisplay(clock: readonly number[]): Baseline | null {
  const mark = newMark();
  const win = newWindow();
  resetWindow(win, DISPLAY_STRETCH_MS);
  const stretches: Tally[] = [];
  let restarts = 0;
  let last: number | null = null;
  for (const now of clock) {
    markFrame(mark, now, last);
    const what = windowFrame(win, mark, last === null ? 0 : now - last, cutOver_ms(true, restarts));
    last = now;
    if (what === "cut") {
      restarts++;
      resetWindow(win, DISPLAY_STRETCH_MS);
    } else if (what === "full") {
      stretches.push({ frames: win.frames, ms: win.ms });
      resetWindow(win, DISPLAY_STRETCH_MS);
      if (stretches.length === DISPLAY_STRETCHES) return bestStretch(stretches);
    }
  }
  return null;
}

/** Clock readings from the gaps between frames. */
const clockOf = (gaps: readonly number[]): number[] => gaps.reduce<number[]>((clock, gap) => [...clock, clock[clock.length - 1]! + gap], [0]);

describe("the display's own rate", () => {
  it("is a result above 31, held at about 30 from 24 to 31, and slow under 24", () => {
    expect(classifyBaseline(120)).toBe("ok");
    expect(classifyBaseline(60)).toBe("ok");
    expect(classifyBaseline(31.01)).toBe("ok");
    expect(classifyBaseline(31)).toBe("held");
    expect(classifyBaseline(30)).toBe("held");
    expect(classifyBaseline(24)).toBe("held");
    expect(classifyBaseline(23.99)).toBe("slow");
    expect(classifyBaseline(5)).toBe("slow");
  });

  it("is frames divided by time", () => {
    expect(baselineOf(120, 2000)).toEqual({ kind: "ok", rate: 60, frames: 120, ms: 2000, stretches: 1 });
    expect(baselineOf(61, 2033)?.kind).toBe("held");
    expect(baselineOf(0, 0)).toBeNull();
  });

  it("is the best of four half-second stretches, not one mean over one window", () => {
    expect(DISPLAY_STRETCHES).toBe(4);
    expect(DISPLAY_STRETCH_MS).toBe(500);
    expect(bestStretch([{ frames: 30, ms: 500 }, { frames: 30, ms: 680 }, { frames: 29, ms: 500 }, { frames: 30, ms: 501 }])).toEqual({ kind: "ok", rate: 60, frames: 30, ms: 500, stretches: 4 });
    expect(bestStretch([])).toBeNull();
    expect(bestStretch([{ frames: 0, ms: 0 }])).toBeNull();
  });

  it("reads 60 on a 60 Hz display through one hitch of 180 ms", () => {
    // N1: one mean over the two seconds read under 55.2 here, and the page said 60 cannot be read on this display.
    const gaps = Array.from({ length: 200 }, (_, i) => (i === 40 ? 180 : 1000 / 60));
    const measured = measureDisplay(clockOf(gaps))!;
    expect(measured.rate).toBeCloseTo(60, 6);
    expect(measured.kind).toBe("ok");
    expect(baselineMessage(measured)).not.toContain("cannot be read");
    // The old way, for the record: all the frames of the first two seconds over their time.
    const old = run(clockOf(gaps), 2000).rates[0]!;
    expect(old).toBeLessThan(HOLDS_60);
  });

  it("reads 60 when the page is slow for the first second and a half", () => {
    // N1: a page still settling after load drew at 30 for 1.5 s. One window read 45.1.
    const gaps = Array.from({ length: 400 }, (_, i) => (i < 45 ? 1000 / 30 : 1000 / 60));
    expect(measureDisplay(clockOf(gaps))!.rate).toBeCloseTo(60, 6);
    expect(run(clockOf(gaps), 2000).rates[0]!).toBeLessThan(50);
  });

  it("starts a stretch again at one frame longer than a quarter of a second", () => {
    // A stall of 30 s with no visibility event: it used to give "only 1.9 frames a second".
    const gaps = Array.from({ length: 300 }, (_, i) => (i === 20 ? 30000 : 1000 / 60));
    const measured = measureDisplay(clockOf(gaps))!;
    expect(measured.rate).toBeCloseTo(60, 6);
    expect(measured.ms).toBeLessThan(600);
  });

  it("still gives a figure when every frame takes longer than a quarter of a second", () => {
    const measured = measureDisplay(clockOf(Array.from({ length: 40 }, () => 300)))!;
    expect(measured.rate).toBeCloseTo(1000 / 300, 6);
    expect(measured.kind).toBe("slow");
  });

  it("is not lowered by a measurement the page makes by itself that reads a little under it", () => {
    // 60 stored, 55 measured: scatter, inside the margin. The higher figure stays.
    const good = baselineOf(30, 500, 4)!;
    const near = baselineOf(55, 1000, 4)!;
    expect(DISPLAY_FELL_UNDER).toBe(0.9);
    expect(afterOwnMeasurement(good, near)).toBe(good);
    expect(afterOwnMeasurement(near, good)).toBe(good);
    expect(afterOwnMeasurement(null, near)).toBe(near);
    expect(afterOwnMeasurement(good, null)).toBe(good);
    expect(afterOwnMeasurement(null, null)).toBeNull();
    // Exactly 90% of the stored rate is still inside the margin; a hair under it is not.
    const stored = baselineOf(100, 1000, 4)!;
    expect(afterOwnMeasurement(stored, baselineOf(90, 1000, 4)!)).toBe(stored);
    const under = baselineOf(899, 10000, 4)!;
    expect(afterOwnMeasurement(stored, under)).toBe(under);
  });

  it("is lowered by the page's own measurement when the display's cap has fallen", () => {
    // Battery saver came on after the page loaded at 60: the bare hook now draws at 30.
    const at60 = baselineOf(30, 500, 4)!;
    const at30 = baselineOf(15, 500, 4)!;
    const now = afterOwnMeasurement(at60, at30)!;
    expect(now).toBe(at30);
    expect(now.kind).toBe("held");
    expect(baselineValue(now, false)).toBe("held at about 30 (measured 30.0)");
    // A 120 Hz display that drops to 60 is stored as 60, so a reading of 60 there is not set beside a stale 120.
    const at120 = baselineOf(60, 500, 4)!;
    expect(afterOwnMeasurement(at120, at60)).toBe(at60);
    // And a rate that was lowered wrongly is raised again by a reading clearly above it.
    expect(raiseDisplay(now, 60)!.rate).toBe(60);
  });

  it("is raised by a later reading clearly above it, which takes back that 60 cannot be read", () => {
    const low = baselineOf(45, 1000, 4)!;
    expect(baselineMessage(low)).toContain("60 cannot be read on this display");
    expect(displayRefuted(45, 60)).toBe(true);
    const raised = raiseDisplay(low, 60)!;
    expect(raised).toEqual({ kind: "ok", rate: 60, frames: 45, ms: 1000, stretches: 4, raisedFrom: 45 });
    expect(baselineMessage(raised)).not.toContain("cannot be read");
    expect(baselineMessage(raised)).toContain("gave 45.0");
    expect(baselineMessage(raised)).toContain("Press Measure the display");
    expect(baselineValue(raised, false)).toBe("60.0 (raised from 45.0 by a later reading)");
    // A display held at 30 that then reads 60 was not held.
    const held = baselineOf(15, 500, 4)!;
    expect(held.kind).toBe("held");
    expect(raiseDisplay(held, 60)!.kind).toBe("ok");
    // A second raise keeps what the hook-only measurement gave.
    expect(raiseDisplay(raised, 120)!.raisedFrom).toBe(45);
  });

  it("is left alone by a reading within 3% of it, or below it", () => {
    const at60 = baselineOf(30, 500, 4)!;
    expect(raiseDisplay(at60, 61.7)).toBe(at60);
    expect(raiseDisplay(at60, 40)).toBe(at60);
    expect(raiseDisplay(at60, 61.9)).not.toBe(at60);
    expect(raiseDisplay(null, 60)).toBeNull();
    // 54.5 says 60 cannot be read; a reading of 55.2 holds 60, so it cannot stand, though it is within 3%.
    expect(displayRefuted(54.5, 55.2)).toBe(true);
    expect(displayRefuted(54.5, 55.1)).toBe(false);
    expect(displayRefuted(60, 61.7)).toBe(false);
  });

  it("names the likely causes in place of a result when the display is held at about 30", () => {
    const held = baselineMessage(baselineOf(15, 500, 4)!);
    expect(held).toContain("held at about 30");
    expect(held).toContain("the best of 4 stretches with only the hook drawn: 15 frames in 0.50 s");
    expect(held).toContain("battery saver or Low Power Mode");
    expect(held).toContain("not been touched");
    expect(held).toContain("no reading here is a result");
    expect(baselineValue(baselineOf(60, 2000), false)).toBe("held at about 30 (measured 30.0)");
    const slow = baselineMessage(baselineOf(28, 2000)!);
    expect(slow).toContain("Not a result");
    expect(slow).toContain("battery saver or Low Power Mode");
    expect(baselineValue(baselineOf(28, 2000), false)).toContain("not a result");
  });

  it("says when 60 cannot be read", () => {
    expect(baselineMessage(baselineOf(120, 2000)!)).not.toContain("cannot be read");
    expect(baselineMessage(baselineOf(96, 2000)!)).toContain("60 cannot be read");
    expect(baselineValue(baselineOf(120, 2000), false)).toBe("60.0");
    expect(baselineValue(null, false)).toBe("not measured yet");
    expect(baselineValue(null, true)).toBe("measuring");
  });
});

const row = (density: number, rate: number, lateShare: number | null = 0): LimitRow => ({ density, fibers: Math.round(12213 * density), triangles: Math.round(6712 + 86578 * density), rate, lateShare, frames: Math.round(rate * 2.5), ms: 2500 });
const display = (rate: number): Baseline => baselineOf(rate * 2, 2000)!;

describe("find the limit", () => {
  it("steps the density by about 1.4, from 50% to 800%", () => {
    expect(LADDER[0]).toBe(0.5);
    expect(LADDER[LADDER.length - 1]).toBe(8);
    for (let i = 1; i < LADDER.length; i++) {
      const step = LADDER[i]! / LADDER[i - 1]!;
      expect(step).toBeGreaterThan(1.39);
      expect(step).toBeLessThan(1.44);
    }
  });

  it("stops the steps at about a million triangles", () => {
    const linear = (density: number) => 6712 + 86578 * density;
    expect(limitSteps(linear)).toEqual([...LADDER]);
    // Twice as heavy a fly: 560% is 976,386 triangles and 800% would be 1,391,960.
    expect(limitSteps((density) => 6712 + 173156 * density)).toEqual([0.5, 0.7, 1, 1.4, 2, 2.8, 4, 5.6]);
    expect(limitSteps(() => 2 * TRIANGLE_CAP)).toEqual([0.5]);
    expect(TRIANGLE_CAP).toBe(1_000_000);
  });

  it("goes on at 27.6 and stops under it", () => {
    expect(HOLDS_30).toBeCloseTo(30 * 0.92, 9);
    expect(HOLDS_60).toBeCloseTo(60 * 0.92, 9);
    expect(limitGoesOn({ rate: 27.6 })).toBe(true);
    expect(limitGoesOn({ rate: 27.59 })).toBe(false);
  });

  it("gives each threshold as a bracket", () => {
    const rows = [row(0.5, 60), row(0.7, 60), row(1, 59.8), row(1.4, 59.9), row(2, 58), row(2.8, 55.2), row(4, 41), row(5.6, 30), row(8, 21)];
    expect(bracketSentence(rows, HOLDS_60, "60", display(60), "floor")).toBe("Holds 60 at 280%, not at 400%.");
    expect(bracketSentence(rows, HOLDS_30, "30", display(60), "floor")).toBe("Holds 30 at 560%, not at 800%.");
  });

  it("says so when even the first step does not hold", () => {
    const rows = [row(0.5, 44.1), row(0.7, 26)];
    expect(bracketSentence(rows, HOLDS_60, "60", display(60), "floor")).toBe("Does not hold 60 even at 50% (44.1 frames a second).");
    expect(bracketSentence(rows, HOLDS_30, "30", display(60), "floor")).toBe("Holds 30 at 50%, not at 70%.");
  });

  it("says a threshold is meaningless when the display's own rate is under it", () => {
    const rows = [row(0.5, 30), row(0.7, 30), row(1, 22)];
    // A display held at 30: 60 cannot be read, and 30 still can.
    expect(bracketSentence(rows, HOLDS_60, "60", display(30), "floor")).toBe("60 cannot be read here: the display's own rate is 30.0, under 55.2. The table says nothing about 60.");
    expect(bracketSentence(rows, HOLDS_30, "30", display(30), "floor")).toBe("Holds 30 at 70%, not at 100%.");
    // A display slower than 27.6 makes both meaningless, as long as no row reads above it.
    expect(bracketSentence([row(0.5, 20), row(0.7, 19)], HOLDS_30, "30", display(20), "floor")).toContain("30 cannot be read here");
    // Rows of 30 above a display measured at 20 show that measurement was too low.
    expect(bracketSentence(rows, HOLDS_30, "30", display(20), "floor")).toBe("Holds 30 at 70%, not at 100%.");
    // Just under 55.2 is under it; 55.2 is not.
    expect(bracketSentence(rows, HOLDS_60, "60", { rate: 55.19 }, "floor")).toContain("cannot be read");
    expect(bracketSentence(rows, HOLDS_60, "60", { rate: 55.2 }, "floor")).not.toContain("cannot be read");
  });

  it("says so when no limit was reached", () => {
    const all = LADDER.map((density) => row(density, 60));
    expect(bracketSentence(all, HOLDS_60, "60", display(60), "top")).toBe("Holds 60 at every step up to 800%. No limit was reached.");
    expect(bracketSentence(all.slice(0, 8), HOLDS_60, "60", display(60), "triangles")).toBe("Holds 60 at every step up to 560%, where the test stops at about a million triangles. No limit was reached.");
    expect(bracketSentence(all.slice(0, 3), HOLDS_60, "60", display(60), "stopped")).toBe("Holds 60 at 100%. Stopped before a limit was reached.");
    expect(bracketSentence([], HOLDS_60, "60", display(60), "stopped")).toBe("No step was measured, so nothing can be said about 60.");
    // 60 fell and 30 did not: only 30 has no limit.
    const some = [row(0.5, 60), row(0.7, 50), row(1, 40)];
    expect(bracketSentence(some, HOLDS_30, "30", display(60), "stopped")).toBe("Holds 30 at 100%. Stopped before a limit was reached.");
  });

  it("never says 60 cannot be read above a row that reads 60", () => {
    // N1: one hitch in the run's display step gave 54.5, and the sentence stood above rows of 60.0.
    const rows = [row(0.5, 60), row(0.7, 60), row(1, 60), row(1.4, 41), row(2, 20)];
    const low = { rate: 54.5 };
    expect(bracketSentence(rows, HOLDS_60, "60", low, "floor")).toBe("Holds 60 at 100%, not at 140%.");
    for (const sentence of limitSentences({ when: "then", baseline: baselineOf(109, 2000)!, rows, end: "floor", settings: "s" })) expect(sentence).not.toContain("cannot be read");
    // A display held at 30 with rows at 60 was not held.
    expect(bracketSentence(rows, HOLDS_60, "60", display(30), "floor")).not.toContain("cannot be read");
    // With no row at the mark the sentence stands.
    expect(bracketSentence([row(0.5, 50), row(0.7, 40)], HOLDS_60, "60", low, "floor")).toContain("60 cannot be read here");
  });

  it("gives no bracket when a later row holds after an earlier one failed", () => {
    // N4: a stall of 220 ms in the 70% step used to give "Holds 60 at 50%, not at 70%" above later rows of 60.
    const rows = [row(0.5, 60), row(0.7, 54.6), row(1, 60), row(1.4, 60), row(2, 59.9), row(2.8, 41), row(4, 26)];
    expect(bracketSentence(rows, HOLDS_60, "60", display(60), "floor")).toBe(
      "The readings were not steady, so no limit is given for 60: 70% read under 55.2 and a later step held it. The rows: 50% 60.0, 70% 54.6, 100% 60.0, 140% 60.0, 200% 59.9, 280% 41.0, 400% 26.0.",
    );
    expect(bracketSentence(rows, HOLDS_60, "60", display(60), "floor")).not.toContain("Holds 60 at");
    // 30 was steady, so it keeps its bracket.
    expect(bracketSentence(rows, HOLDS_30, "30", display(60), "floor")).toBe("Holds 30 at 280%, not at 400%.");
    // Even the first row failing, with a later one holding, is not steady.
    expect(bracketSentence([row(0.5, 40), row(0.7, 60)], HOLDS_60, "60", display(60), "stopped")).toContain("were not steady");
  });

  it("measures a step once more when it reads under a mark the display can reach", () => {
    expect(measuredAgain(54.6, 60)).toBe(true);
    expect(measuredAgain(55.2, 60)).toBe(false);
    expect(measuredAgain(60, 60)).toBe(false);
    expect(measuredAgain(41, 60)).toBe(true);
    expect(measuredAgain(27.5, 60)).toBe(true);
    expect(measuredAgain(54.6, null)).toBe(true);
    // On a display held at 30, a reading of 30 is under no mark it can reach.
    expect(measuredAgain(30, 30)).toBe(false);
    expect(measuredAgain(27, 30)).toBe(true);
    expect(measuredAgain(20, 20)).toBe(false);
  });

  it("shows the better of two readings and says what the other was", () => {
    expect(rateCell({ rate: 60, other: 54.6 })).toBe("60.0 (better of 2)");
    expect(rateCell({ rate: 60 })).toBe("60.0");
    expect(rateCell({ rate: 0, interrupted: true })).toBe("interrupted");
    // The page shows the two pieces apart, so the table stays as narrow as a phone.
    expect([rateValue({ rate: 60 }), rateNote({ other: 54.6 })]).toEqual(["60.0", "better of 2"]);
    expect(rateNote({})).toBeNull();
    expect(rateNote({ other: 3, interrupted: true })).toBeNull();
    // The reading that was not kept is in a sentence under the table, on the page and in the copied text.
    const twice = [row(0.5, 60), { ...row(0.7, 60), other: 54.6 }, { ...row(4, 41), other: 40.2 }];
    expect(twiceSentence(twice)).toBe("Measured twice, with the better reading kept: 70% (the other read 54.6), 400% (the other read 40.2).");
    expect(twiceSentence([row(0.5, 60)])).toBeNull();
    expect(limitSentences({ when: "now", settings: "", baseline: null, rows: twice, end: "floor" })).toContain("Measured twice, with the better reading kept: 70% (the other read 54.6), 400% (the other read 40.2).");
  });

  it("leaves an interrupted row out of the sentences and says so", () => {
    const cut: LimitRow = { density: 0.7, fibers: 8549, triangles: 67317, rate: 0, lateShare: null, frames: 0, ms: 0, interrupted: true };
    const rows = [row(0.5, 60), cut, row(1, 60), row(1.4, 41), row(2, 20)];
    const result: LimitResult = { when: "then", baseline: display(60), rows, end: "floor", settings: "s" };
    expect(limitSentences(result)).toEqual([
      "Holds 60 at 100%, not at 140%.",
      "Holds 30 at 140%, not at 200%.",
      "Interrupted and left out of the sentences above: 70%. A frame longer than a second cut the step 3 times.",
      "Stopped after 200%: the rate fell under 27.6.",
    ]);
    expect(limitTable(rows)[2]).toBe("70% | 8,549 | 67,317 | interrupted | not available");
    // Only interrupted rows: nothing can be said.
    expect(bracketSentence([cut], HOLDS_60, "60", display(60), "stopped")).toBe("No step was measured, so nothing can be said about 60.");
  });

  it("prints the display's rate at the start the same way on the page and in the copied text", () => {
    // N8: the page's list printed a bare 30.0 where the copied text said held.
    expect(limitDisplayLine(display(30))).toBe("Display's own rate at the start: held at about 30 (measured 30.0)");
    expect(limitDisplayLine(display(60))).toBe("Display's own rate at the start: 60.0");
    expect(limitDisplayLine(null)).toBe("Display's own rate at the start: not measured");
  });

  it("warns when the display was not measured", () => {
    expect(bracketSentence([row(0.5, 60), row(0.7, 40)], HOLDS_60, "60", null, "floor")).toBe("Holds 60 at 50%, not at 70%. (The display's own rate was not measured, so this may be the display's cap.)");
  });

  it("says how the run ended", () => {
    expect(limitEndSentence({ rows: [row(0.5, 60), row(0.7, 20)], end: "floor" })).toBe("Stopped after 70%: the rate fell under 27.6.");
    expect(limitEndSentence({ rows: [row(0.5, 60)], end: "stopped" })).toBe("Stopped by hand after 50%.");
    expect(limitEndSentence({ rows: [], end: "stopped" })).toBe("Stopped by hand before a step was measured.");
    expect(limitEndSentence({ rows: [row(5.6, 60)], end: "triangles" })).toBe("Stopped after 560%: the next step would pass about a million triangles.");
    expect(limitEndSentence({ rows: [row(8, 60)], end: "top" })).toBe("Ran every step, up to 800%.");
  });

  it("writes the whole table", () => {
    expect(limitTable([row(0.5, 60, 0.004), row(0.7, 26.44, null)])).toEqual([
      "density | fibers | triangles | frames a second | late frames (over 25 ms)",
      "50% | 6,107 | 50,001 | 60.0 | 0.4%",
      "70% | 8,549 | 67,317 | 26.4 | not available",
    ]);
  });

  it("puts a sentence for each threshold, then the end", () => {
    const result: LimitResult = { when: "then", baseline: display(60), rows: [row(0.5, 60), row(0.7, 50), row(1, 20)], end: "floor", settings: "settings" };
    expect(limitSentences(result)).toEqual(["Holds 60 at 50%, not at 70%.", "Holds 30 at 70%, not at 100%.", "Stopped after 100%: the rate fell under 27.6."]);
  });
});

describe("pixels or vertices", () => {
  it("finds which whole fraction of the display's rate a reading sits on", () => {
    expect(refreshStepOf(60, 60)).toBe(1);
    expect(refreshStepOf(58, 60)).toBe(1);
    expect(refreshStepOf(57.5, 60)).toBeNull();
    expect(refreshStepOf(30, 60)).toBe(2);
    expect(refreshStepOf(20.5, 60)).toBe(3);
    expect(refreshStepOf(15, 60)).toBe(4);
    expect(refreshStepOf(12, 60)).toBeNull();
    expect(refreshStepOf(45, 60)).toBeNull();
    expect(refreshStepOf(60, 120)).toBe(2);
  });

  it("does not tell when both readings sit at the display's own rate", () => {
    expect(ratioSentence(60, 59.5, 60)).toContain("This does not tell which costs more");
  });

  it("does not tell when a reading sits on a whole fraction of the display's rate", () => {
    // N5: a phone whose frames wait for the refresh. Vertices take 10 ms and pixels 8 ms more at ratio 2: 60 and 30. It used to say "vertices cost more (pixels about 44%)".
    const snapped = ratioSentence(60, 30, 60);
    expect(snapped).toContain("This does not tell which costs more");
    expect(snapped).toContain("pixel ratio 1 sits on the display's own rate (60.0) and pixel ratio 2 on the display's own rate (60.0) divided by 2");
    expect(snapped).not.toContain("cost more.");
    expect(snapped).toContain("It does show that four times the pixels push the rate under the display's own.");
    // 30 and 20 on a 60 Hz display: both on fractions.
    expect(ratioSentence(30, 20, 60)).toContain("This does not tell");
    // Only the second sits on one.
    expect(ratioSentence(44, 30, 60)).toContain("pixel ratio 2 sits on the display's own rate (60.0) divided by 2");
  });

  it("does not tell when pixel ratio 2 did not read slower", () => {
    // It used to print "vertices cost more (pixels are about 0%)".
    expect(ratioSentence(25, 26, null)).toBe("At 200%: 25.0 frames a second at pixel ratio 1, 26.0 at pixel ratio 2. Pixel ratio 2 did not read slower than pixel ratio 1, so this does not tell which costs more.");
    expect(ratioSentence(40, 40, 120)).toContain("did not read slower");
  });

  it("gives the two frame times and a rough percentage otherwise", () => {
    // 20 ms and 50 ms: pixels are 4 * 30 / (3 * 50) = 80% of a frame at pixel ratio 2.
    expect(ratioSentence(50, 20, 144)).toBe(
      "At 200%: 50.0 frames a second at pixel ratio 1, 20.0 at pixel ratio 2. Four times the pixels took a frame from 20.0 to 50.0 ms. Roughly, pixels are about 80% of a frame at pixel ratio 2, so pixels cost more. The percentage is rough: it rests on two single readings at one density.",
    );
    // 40 ms and 44 ms: pixels are 4 * 4 / (3 * 44) = 12% of a frame.
    const vertices = ratioSentence(25, 1000 / 44, 144);
    expect(vertices).toContain("from 40.0 to 44.0 ms");
    expect(vertices).toContain("about 12% of a frame at pixel ratio 2, so vertices cost more");
    expect(vertices).toContain("The percentage is rough");
    // With no display rate the page cannot check for whole refreshes, and says so.
    expect(ratioSentence(50, 20, null)).toContain("The display's own rate is not known");
  });

  it("is no result when the display was held, the run was stopped or a reading was interrupted", () => {
    expect(ratioLine({ when: "then", baseline: display(60), at1: 50, at2: null })).toBe("Stopped before both readings were taken.");
    expect(ratioLine({ when: "then", baseline: display(30), at1: 26, at2: 17 })).toContain("treat it as no result");
    expect(ratioLine({ when: "then", baseline: display(144), at1: 50, at2: 20 })).not.toContain("no result");
    expect(ratioLine({ when: "then", baseline: display(60), at1: 50, at2: null, interrupted: true })).toBe("A frame longer than a second cut a reading 3 times, so this does not tell. Run it again.");
  });
});

describe("the long run", () => {
  it("measures stretches of two whole turns of the fly", () => {
    // F5: a stretch of 30 s was 600 degrees, so stretches were not like for like.
    expect(LONG_BLOCK_MS).toBe(36000);
    expect((LONG_BLOCK_MS / 1000) * NUMBERS.turn_degPerSecond.value).toBe(720);
  });

  it("gives the first and the latest stretch with the time elapsed", () => {
    expect(longRunLine([])).toBe("No 36 second stretch logged yet at these settings.");
    expect(longRunLine([{ at_ms: 36040, rate: 59.94 }])).toBe("First 36 seconds: 59.9 frames a second (0:36 after the start). No later stretch yet.");
    expect(longRunLine([{ at_ms: 36040, rate: 59.94 }, { at_ms: 72100, rate: 58 }, { at_ms: 751000, rate: 41.26 }])).toBe(
      "First 36 seconds: 59.9 frames a second (0:36 after the start). Latest: 41.3 (12:31 after the start, 3 stretches logged).",
    );
  });

  it("says when a stretch was measured after a load test", () => {
    // The stretch called first used to come, unmarked, from a phone that Find the limit had just warmed.
    expect(longRunLine([{ at_ms: 36040, rate: 59.94, afterLoad: true }])).toBe("First 36 seconds: 59.9 frames a second (0:36 after the start, after a load test). No later stretch yet.");
    expect(longRunLine([{ at_ms: 36040, rate: 59.94, afterLoad: true }, { at_ms: 72100, rate: 58, afterLoad: true }])).toBe(
      "First 36 seconds: 59.9 frames a second (0:36 after the start, after a load test). Latest: 58.0 (1:12 after the start, after a load test, 2 stretches logged).",
    );
  });

  it("says how often a stretch was started again", () => {
    expect(longRunLine([], 1)).toBe("No 36 second stretch logged yet at these settings. Started again 1 time because a frame took longer than a second.");
    expect(longRunLine([{ at_ms: 36040, rate: 60 }], 3)).toContain("Started again 3 times because a frame took longer than a second.");
  });

  it("logs a stretch only once 36 seconds of frames are counted", () => {
    // 35 seconds, 100 seconds hidden, then 2 seconds: one stretch, of the frames that were drawn.
    const clock = [...every(20, 1751), null, ...every(20, 101, 135000)];
    const { rates } = run(clock, LONG_BLOCK_MS);
    expect(rates).toHaveLength(1);
    expect(rates[0]).toBeCloseTo(50, 6);
  });
});

describe("saying numbers", () => {
  it("formats them the same on every phone", () => {
    expect(fmtRate(59.94)).toBe("59.9");
    expect(fmtDensity(2.8)).toBe("280%");
    expect(fmtDensity(0.5)).toBe("50%");
    expect(fmtShare(0.0214)).toBe("2.1%");
    expect(fmtCount(93290)).toBe("93,290");
    expect(fmtCount(999)).toBe("999");
    expect(fmtCount(1000000)).toBe("1,000,000");
    expect(fmtElapsed(750000)).toBe("12:30");
    expect(fmtElapsed(9000)).toBe("0:09");
  });
});

describe("what ran", () => {
  const webView = "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
  const chrome = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

  it("reads the WebView mark on Android", () => {
    expect(webViewNote(webView)).toBe('Android with the "wv" mark: a WebView');
    // A model name that merely holds the letters is not the mark.
    expect(webViewNote("Mozilla/5.0 (Linux; Android 14; Awv 5) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36")).toContain('without the "wv" mark');
  });

  it("finds the mark in any bracketed group of the string", () => {
    // N9: an app that puts its own name and a bracket first. Only the first group used to be read.
    expect(webViewNote(`SomeApp/3.2 (build 77) ${webView}`)).toBe('Android with the "wv" mark: a WebView');
    expect(webViewNote("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko; wv) Chrome/131.0.0.0 Mobile")).toBe('Android with the "wv" mark: a WebView');
  });

  it("does not name a browser it cannot know", () => {
    // N9: Samsung Internet and Firefox were called Chrome.
    expect(webViewNote(chrome)).toBe('Android: a browser without the "wv" mark, or an app that changed its string');
    const samsung = "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
    const firefox = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";
    for (const agent of [chrome, samsung, firefox]) expect(webViewNote(agent)).not.toContain("Chrome");
  });

  it("says it cannot tell on an iPhone", () => {
    expect(webViewNote("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBe("iPhone or iPad: the page cannot tell a web view from Safari");
    expect(webViewNote("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36")).toBe("not an Android or iPhone browser string");
  });

  it("says when the canvas the browser made is not the size the page asked for", () => {
    // N6: at 3000 x 2200 CSS px and pixel ratio 3 the readout said 7620 x 6600 while the buffer was 6189 x 5360.
    expect(canvasText(824, 856, 824, 856)).toBe("824 x 856 px");
    expect(canvasText(6189, 5360, 7620, 6600)).toBe("6189 x 5360 px (the browser gave this; the page asked for 7620 x 6600)");
  });

  it("says how many fibers are outside the picture and not drawn", () => {
    // N7: the close view counted the tail's 6,481 fibers beside triangle and draw-call counts that left the tail out.
    expect(fibersText(12213, 0)).toBe("12,213");
    expect(fibersText(12213, 6481)).toBe("12,213 (6,481 outside the picture, not drawn)");
  });
});

const readout: Readout = {
  rate: 58.26,
  timing: { kind: "ok", share: 0.021, slowest_ms: 41.3 },
  baseline: display(60),
  measuringDisplay: false,
  fibers: 12213,
  fibersOutside: 0,
  triangles: 93290,
  drawCalls: 6,
  canvasWidth: 824,
  canvasHeight: 856,
  canvasAskedWidth: 824,
  canvasAskedHeight: 856,
  pixelRatio: 2,
  samples: 4,
  thinFibers: thinFibersText("blend", 4),
  chip: "Adreno (TM) 730",
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

describe("the readout", () => {
  it("has a line for each thing it promises", () => {
    const lines = readoutLines(readout);
    expect(lines.map((line) => line.id)).toEqual(["rate", "late", "slowest", "display", "fibers", "triangles", "calls", "canvas", "ratio", "samples", "thin", "chip", "agent", "webview"]);
    const value = (id: string) => lines.find((line) => line.id === id)?.value;
    expect(value("rate")).toBe("58.3");
    expect(value("late")).toBe("2.1% (over 25 ms)");
    expect(value("slowest")).toBe("41.3 ms");
    expect(value("display")).toBe("60.0");
    expect(value("fibers")).toBe("12,213");
    expect(value("triangles")).toBe("93,290");
    expect(value("calls")).toBe("6");
    expect(value("canvas")).toBe("824 x 856 px");
    expect(value("ratio")).toBe("2");
    expect(value("samples")).toBe("4 samples");
    expect(value("thin")).toBe("tail, body and hackle: all blended, hackle drawn last");
    expect(value("chip")).toBe("Adreno (TM) 730");
    expect(value("agent")).toBe(readout.userAgent);
    expect(value("webview")).toContain('without the "wv" mark');
  });

  it("folds only the lines that say what ran, which the copied results still carry", () => {
    expect(readoutLines(readout).filter((line) => line.fold === true).map((line) => line.id)).toEqual(["chip", "agent", "webview"]);
  });

  it("says what the close view leaves undrawn and what the browser really gave", () => {
    const lines = readoutLines({ ...readout, fibersOutside: 6481, triangles: 53624, drawCalls: 5, canvasWidth: 6189, canvasHeight: 5360, canvasAskedWidth: 7620, canvasAskedHeight: 6600 });
    const value = (id: string) => lines.find((line) => line.id === id)?.value;
    expect(value("fibers")).toBe("12,213 (6,481 outside the picture, not drawn)");
    expect(value("canvas")).toBe("6189 x 5360 px (the browser gave this; the page asked for 7620 x 6600)");
  });

  it("marks what it cannot give", () => {
    const lines = readoutLines({ ...readout, rate: null, timing: { kind: "clock", step_ms: 100 }, baseline: display(30), samples: 0, chip: null, pixelRatio: 2.625 });
    const value = (id: string) => lines.find((line) => line.id === id)?.value;
    expect(value("rate")).toBe("counting");
    expect(value("late")).toBe("not available: this browser's clock moves in steps of 100.0 ms");
    expect(value("slowest")).toBe("not available: this browser's clock moves in steps of 100.0 ms");
    expect(value("display")).toBe("held at about 30 (measured 30.0)");
    expect(value("samples")).toBe("none granted");
    expect(value("chip")).toBe("not given");
    expect(value("ratio")).toBe("2.625");
    // The late frames no longer wait for the display to be measured: late is over 25 ms on any display.
    const waiting = readoutLines({ ...readout, timing: { kind: "waiting" }, baseline: null });
    expect(waiting.find((line) => line.id === "late")?.value).toBe("counting");
    // While only the hook is drawn, the fly's three lines give no figure: those frames are the bare hook's.
    expect(MEASURING).toBe("measuring");
    const before = readoutLines({ ...readout, timing: { kind: "waiting" }, baseline: null, measuringDisplay: true });
    const during = readoutLines({ ...readout, measuringDisplay: true });
    for (const lines of [before, during]) for (const id of ["rate", "late", "slowest", "display"]) expect(lines.find((line) => line.id === id)?.value).toBe("measuring");
    expect(during.find((line) => line.id === "fibers")?.value).toBe(readoutLines(readout).find((line) => line.id === "fibers")?.value);
  });
});

const device: Device = { pixelRatio: 2.625, reducedMotion: false };

describe("the copied results", () => {
  const reading: Reading = {
    view: "whole",
    when: "Mon Dec 21 2026 10:00:00",
    rate: 58.26,
    frames: 175,
    ms: 3003.8,
    lateShare: 0.021,
    slowest_ms: 41.3,
    display: "60.0",
    fibers: 12213,
    fibersOutside: 0,
    triangles: 93290,
    drawCalls: 6,
    settings: describeSettings(initialSettings(device, 4127), device, 4, true),
    reference: true,
  };
  const limit: LimitResult = { when: "Mon Dec 21 2026 10:05:00", baseline: display(60), rows: [row(0.5, 60, 0), row(0.7, 50, 0.1), row(1, 20, 1)], end: "floor", settings: "view whole fly" };
  const results: Results = {
    when: "Mon Dec 21 2026 10:06:00 GMT+0000",
    owner: { phone: " Pixel 7 ", app: "", saverOff: true },
    readout: readoutLines(readout),
    settings: describeSettings(initialSettings(device, 4127), device, 4),
    reference: "reference",
    notes: [],
    readings: { whole: reading, close: null },
    limit,
    running: false,
    ratio: { when: "Mon Dec 21 2026 10:05:40", baseline: display(144), at1: 50, at2: 20 },
    longRun: [{ at_ms: 36040, rate: 59.94 }, { at_ms: 72100, rate: 58 }],
    longCut: 0,
    seed: 4127,
    invented: INVENTED,
  };
  const text = resultsText(results);

  it("carries the date, the owner's fields and every readout line", () => {
    expect(text).toContain("When: Mon Dec 21 2026 10:06:00 GMT+0000");
    expect(text).toContain("Phone, as typed: Pixel 7\n");
    expect(text).toContain("Opened in, as typed: (left empty)");
    expect(text).toContain("Battery saver or Low Power Mode is off: ticked");
    for (const line of readoutLines(readout)) expect(text).toContain(`${line.label}: ${line.value}`);
    expect(resultsText({ ...results, owner: { phone: "", app: "the app", saverOff: false } })).toContain("Battery saver or Low Power Mode is off: not ticked");
  });

  it("prints what late means wherever a share of late frames is printed", () => {
    expect(text).toContain("Late frames, last 5 s: 2.1% (over 25 ms)");
    expect(text).toContain("A frame is late when it takes longer than 25 ms (one and a half frames at 60), whatever the display's rate.");
    expect(text).toContain("density | fibers | triangles | frames a second | late frames (over 25 ms)");
    expect(text).toContain("late frames 2.1% (over 25 ms)");
  });

  it("carries the settings, the readings, the limit table, the long run, the seed and the invented numbers", () => {
    expect(text).toContain(
      "SETTINGS IN FORCE\nview whole fly; parts tail, body, collar; density 100%; pixel ratio 2 (the app's); thin fibers blending (tail, body and hackle: all blended, hackle drawn last); shading on; turning on; progress 100%; seed 4127\nReference setting: yes",
    );
    expect(text).toContain(
      "Whole fly: 58.3 frames a second, measured still for three seconds (turning stopped, the fixed view at its fixed angle: 175 frames in 3.00 s); late frames 2.1% (over 25 ms), slowest frame 41.3 ms; display's own rate 60.0; 12,213 fibers, 93,290 triangles, 6 draw calls; at the reference setting;",
    );
    expect(text).toContain("Close, collar and body: not recorded");
    expect(text).toContain("70% | 8,549 | 67,317 | 50.0 | 10.0%");
    expect(text).toContain("Holds 60 at 50%, not at 70%.");
    expect(text).toContain("Holds 30 at 70%, not at 100%.");
    expect(text).toContain("Display's own rate at the start: 60.0");
    expect(text).toContain("so pixels cost more");
    expect(text).toContain("First 36 seconds: 59.9 frames a second (0:36 after the start). Latest: 58.0 (1:12 after the start, 2 stretches logged).");
    expect(text).toContain("SEED: 4127");
    expect(text).toContain("NUMBERS THIS TEST INVENTS");
    for (const entry of INVENTED) expect(text, entry.id).toContain(`${entry.id} = `);
    expect(text).toContain("barbRadius_mm = 0.028 (mm)");
    expect(text).toContain("strandLength_mm = 0.4 to 1.8 (mm)");
    expect(text).toContain("strandLay_deg = 55 (degrees)");
    expect(text).toContain("closeAlong = 0.02 to 0.6 (of the tying length)");
  });

  it("says what was not run or recorded", () => {
    const bare = resultsText({ ...results, readings: { whole: null, close: null }, limit: null, ratio: null, longRun: [], notes: ["A note."] });
    expect(bare).toContain("Whole fly: not recorded");
    expect(bare).toContain("FIND THE LIMIT\nnot run");
    expect(bare).toContain("PIXELS OR VERTICES\nnot run");
    expect(bare).toContain("No 36 second stretch logged yet");
    expect(bare).toContain("Reference setting: yes\nA note.");
    expect(resultsText({ ...results, limit: null, running: true })).toContain("FIND THE LIMIT\nrunning");
  });

  it("says a reading was measured still for three seconds, by itself", () => {
    // F5 and the second missed item: the stored rate used to be the live rate of the second before the tap, at whatever angle the fly was.
    expect(RECORD_MS).toBe(3000);
    expect(SETTLE_MS).toBe(500);
    expect(readingLine(reading)).toContain("measured still for three seconds (turning stopped, the fixed view at its fixed angle: 175 frames in 3.00 s)");
    // Its settings do not speak of turning: it was stopped whatever the button said.
    expect(reading.settings).not.toContain("turning");
  });

  it("labels a close reading at the reference setting as such", () => {
    // F4 and the first missed item: it used to read "NOT at the reference setting", like a reading at 400%.
    const close: Reading = { ...reading, view: "close", fibersOutside: 6481, triangles: 53624, drawCalls: 5 };
    expect(readingLine(close)).toContain("; at the reference setting, in the close view;");
    expect(readingLine(close)).not.toContain("NOT at");
    expect(readingLine(close)).toContain("12,213 fibers (6,481 outside the picture, not drawn), 53,624 triangles, 5 draw calls");
    expect(readingLine({ ...close, reference: false })).toContain("NOT at the reference setting");
    expect(resultsText({ ...results, reference: "reference-close" })).toContain("Reference setting: yes, in the close view");
    expect(referenceText("other")).toBe("no");
  });

  it("marks a reading that was not at the reference setting, or has no late frames", () => {
    expect(readingLine({ ...reading, reference: false })).toContain("NOT at the reference setting");
    expect(readingLine({ ...reading, lateShare: null, slowest_ms: null })).toContain("late frames not available;");
    expect(readingLine(null)).toBe("not recorded");
  });
});

describe("the settings", () => {
  it("starts at the app's sharpness: the phone's ratio held between 1 and 2", () => {
    expect(appRatio(2.625)).toBe(2);
    expect(appRatio(3)).toBe(2);
    expect(appRatio(1.5)).toBe(1.5);
    expect(appRatio(0.8)).toBe(1);
    expect(appSharpness(2.625)).toBe("2");
    expect(appSharpness(1)).toBe("1");
    expect(appSharpness(1.5)).toBe("own");
    expect(ratioOf("own", 2.625)).toBe(2.625);
    expect(ratioOf("2", 2.625)).toBe(2);
    expect(ratioOf("1", 2.625)).toBe(1);
  });

  it("starts at the reference setting, turning unless the phone asks for reduced motion", () => {
    const start = initialSettings(device, 4127);
    expect(start).toEqual({ view: "whole", parts: { tail: true, body: true, collar: true }, density: 1, sharpness: "2", mode: "blend", shading: true, turn: true, progress: 1, seed: 4127 });
    expect(initialSettings({ pixelRatio: 3, reducedMotion: true }, 1).turn).toBe(false);
    expect(isReference(start, device)).toBe(true);
    expect(isReference({ ...start, turn: false, seed: 9 }, device)).toBe(true);
    for (const change of [{ view: "close" as const }, { density: 2 }, { sharpness: "own" as const }, { mode: "coverage" as const }, { shading: false }, { progress: 0.5 }, { parts: { tail: true, body: false, collar: true } }]) {
      expect(isReference({ ...start, ...change }, device), JSON.stringify(change)).toBe(false);
    }
    // On a phone whose own ratio is 2, "phone's own" draws what the app draws.
    expect(isReference({ ...start, sharpness: "own" }, { pixelRatio: 2, reducedMotion: false })).toBe(true);
    expect(referenceSettings({ turn: false, seed: 7 }, device)).toEqual({ ...start, turn: false, seed: 7 });
  });

  it("knows the reference setting in the close view from a setting that is not the reference", () => {
    const start = initialSettings(device, 4127);
    expect(referenceState(start, device)).toBe("reference");
    expect(referenceState({ ...start, view: "close", turn: false }, device)).toBe("reference-close");
    expect(referenceState({ ...start, view: "close", density: 4 }, device)).toBe("other");
    expect(referenceState({ ...start, density: 4 }, device)).toBe("other");
    // The close view of the tail has no reading of its own.
    expect(referenceState({ ...start, view: "tail" }, device)).toBe("other");
  });

  it("does not let the fly turn by itself in a close view", () => {
    // F1: with turning on, the tail swung through the camera 4.5 s after the close view was chosen.
    const start = initialSettings(device, 4127);
    expect(turnAllowed("whole")).toBe(true);
    expect(turnAllowed("close")).toBe(false);
    expect(turnAllowed("tail")).toBe(false);
    expect(lawful({ ...start, view: "close", turn: true }).turn).toBe(false);
    expect(lawful({ ...start, view: "tail", turn: true }).turn).toBe(false);
    expect(lawful(start)).toBe(start);
    expect(parseOptions("?view=close&turn=1", device, 4127).settings.turn).toBe(false);
    expect(parseOptions("?view=whole&turn=1", device, 4127).settings.turn).toBe(true);
    expect(turnText({ view: "close", turn: false })).toBe("Turn slowly: off (not in a close view)");
    expect(turnText({ view: "whole", turn: true })).toBe("Turn slowly: on");
    expect(turnText({ view: "whole", turn: false })).toBe("Turn slowly: off");
    expect(describeSettings({ ...start, view: "close", turn: false }, device, 4)).toContain("turning off (not in a close view)");
  });

  it("treats the three parts alike in every position of the thin-fiber switch", () => {
    // F2: Blending used to draw the hackle with the coverage fade, so the hackle looked the same in both positions.
    expect(partModes("blend", 4)).toEqual({ tail: "blend", body: "blend", collar: "blend" });
    expect(partModes("coverage", 4)).toEqual({ tail: "coverage", body: "coverage", collar: "coverage" });
    expect(partModes("none", 4)).toEqual({ tail: "none", body: "none", collar: "none" });
    expect(partModes("blend", 4).collar).not.toBe(partModes("coverage", 4).collar);
  });

  it("uses blending for all three when no multisampling was granted", () => {
    expect(partModes("blend", 0)).toEqual({ tail: "blend", body: "blend", collar: "blend" });
    expect(partModes("coverage", 0)).toEqual({ tail: "blend", body: "blend", collar: "blend" });
    expect(partModes("none", 0)).toEqual({ tail: "none", body: "none", collar: "none" });
    expect(describeSettings({ ...initialSettings(device, 1), mode: "coverage" }, device, 0)).toContain(
      "thin fibers coverage fade (tail, body and hackle: all blended, hackle drawn last (coverage fade was chosen, but no multisampling was granted))",
    );
  });

  it("says what each position does to each part", () => {
    expect(thinFibersText("blend", 4)).toBe("tail, body and hackle: all blended, hackle drawn last");
    expect(thinFibersText("coverage", 4)).toBe("tail, body and hackle: all coverage fade, no blending");
    expect(thinFibersText("none", 4)).toBe("tail, body and hackle: true width, no fade");
    expect(thinFibersText("none", 0)).toBe("tail, body and hackle: true width, no fade");
    for (const mode of ["blend", "coverage", "none"] as const) {
      for (const part of ["tail", "body", "hackle"]) expect(MODE_NOTE[mode], `${mode} ${part}`).toContain(part);
    }
    expect(MODE_NOTE.blend).toContain("The hackle is drawn after the tail and the body.");
    expect(describeSettings(initialSettings(device, 1), device, 4)).toContain("thin fibers blending (tail, body and hackle: all blended, hackle drawn last)");
  });

  it("reads every control from the address", () => {
    const { settings, test } = parseOptions("?density=400&view=close&parts=tail,collar&mode=coverage&shading=0&sharpness=own&turn=0&progress=0.5&seed=99&bg=ff00ff&aa=0&measure=0&rot=30", device, 4127);
    expect(settings).toEqual({ view: "close", parts: { tail: true, body: false, collar: true }, density: 4, sharpness: "own", mode: "coverage", shading: false, turn: false, progress: 0.5, seed: 99 });
    expect(test).toEqual({ background: "#ff00ff", antialias: false, measureOnLoad: false, turned_deg: 30, alphaCanvas: false });
    expect(parseOptions("?alpha=1", device, 4127).test.alphaCanvas).toBe(true);
  });

  it("keeps the page's own start for anything left out or not understood", () => {
    const start = initialSettings(device, 4127);
    expect(parseOptions("", device, 4127)).toEqual({ settings: start, test: { background: null, antialias: true, measureOnLoad: true, turned_deg: 0, alphaCanvas: false } });
    expect(parseOptions("?density=lots&view=up&mode=x&sharpness=9&progress=&seed=-1&bg=url(x)", device, 4127).settings).toEqual(start);
    expect(parseOptions("?bg=url(x)", device, 4127).test.background).toBeNull();
    expect(parseOptions("?bg=magenta", device, 4127).test.background).toBe("magenta");
    expect(parseOptions("?parts=none", device, 4127).settings.parts).toEqual({ tail: false, body: false, collar: false });
    expect(parseOptions("?progress=7", device, 4127).settings.progress).toBe(1);
  });
});
