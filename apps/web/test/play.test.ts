import { buildArmature, bareRadiusProfile, threadWrap } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import {
  countFrame,
  frameGap_s,
  HOLD_S,
  holdLeft_s,
  initialPlay,
  isMoving,
  MAX_FRAME_GAP_MS,
  nextPlay,
  NO_FRAMES,
  revealOf,
  segmentsFor,
  turnOf,
  TURNS_PER_SECOND,
  type PlayState,
} from "../src/play";

const playing = (progress: number, held_s = 0): PlayState => ({ playing: true, progress, held_s });
const paused = (progress: number): PlayState => ({ playing: false, progress, held_s: 0 });
/** Plays for `seconds`, in frames of `frame_s`, as the scene's clock does. */
function playFor(state: PlayState, seconds: number, totalTurns: number, frame_s = 1 / 60): PlayState {
  let s = state;
  const frames = Math.round(seconds / frame_s);
  for (let i = 0; i < frames; i++) s = nextPlay(s, { type: "tick", dt_s: frame_s, totalTurns });
  return s;
}

describe("the pace", () => {
  it("is 5 turns a second, holding 1.5 s at the end, with frame gaps capped at 100 ms", () => {
    expect(TURNS_PER_SECOND).toBe(5);
    expect(HOLD_S).toBe(1.5);
    expect(MAX_FRAME_GAP_MS).toBe(100);
  });

  it("moves the thread on by 5 turns a second, so a wrap of 70 turns takes 14 s", () => {
    expect(nextPlay(playing(0), { type: "tick", dt_s: 1, totalTurns: 70 }).progress).toBeCloseTo(5 / 70, 12);
    expect(nextPlay(playing(0.5), { type: "tick", dt_s: 0.1, totalTurns: 10 }).progress).toBeCloseTo(0.55, 12);
    const almost = playFor(playing(0), 13.9, 70);
    expect(almost.progress).toBeCloseTo(13.9 / 14, 9);
    expect(almost.held_s).toBe(0);
    expect(playFor(playing(0), 14.1, 70)).toMatchObject({ playing: true, progress: 1 });
  });

  it("holds the finished thread for 1.5 s, then starts again, the time past the hold already playing", () => {
    const end = nextPlay(playing(0.99), { type: "tick", dt_s: 1, totalTurns: 5 });
    // 0.01 of 5 turns takes 0.01 s, so 0.99 s of the hold is gone.
    expect(end).toMatchObject({ playing: true, progress: 1 });
    expect(end.held_s).toBeCloseTo(0.99, 12);
    const holding = nextPlay(end, { type: "tick", dt_s: 0.5, totalTurns: 5 });
    expect(holding.progress).toBe(1);
    expect(holding.held_s).toBeCloseTo(1.49, 12);
    const again = nextPlay(holding, { type: "tick", dt_s: 0.02, totalTurns: 5 });
    expect(again.playing).toBe(true);
    expect(again.held_s).toBe(0);
    expect(again.progress).toBeCloseTo((0.01 * 5) / 5, 9);
    // A whole loop at 60 frames a second comes back near where it started.
    const loop = playFor(playing(0), 70 / 5 + HOLD_S + 1, 70);
    expect(loop.progress).toBeCloseTo(5 / 70, 1);
  });

  it("reaches the end exactly when the time given is exactly the time left", () => {
    for (const from of [0.018, 0.02, 0.022]) {
      expect(nextPlay(playing(from), { type: "tick", dt_s: ((1 - from) * 70) / TURNS_PER_SECOND, totalTurns: 70 })).toEqual(playing(1));
    }
  });

  it("starts again just as the hold is over, and never goes past the end", () => {
    expect(nextPlay(playing(1, 1), { type: "tick", dt_s: 0.5, totalTurns: 5 })).toEqual(playing(0));
    // More time left over than a whole play still stops at the end.
    expect(nextPlay(playing(1, 1.4), { type: "tick", dt_s: 3, totalTurns: 5 })).toEqual(playing(1));
  });

  it("does nothing paused, with no thread, or with no time passed", () => {
    const still = paused(0.3);
    expect(nextPlay(still, { type: "tick", dt_s: 1, totalTurns: 70 })).toBe(still);
    const moving = playing(0.3);
    expect(nextPlay(moving, { type: "tick", dt_s: 1, totalTurns: 0 })).toBe(moving);
    expect(nextPlay(moving, { type: "tick", dt_s: 0, totalTurns: 70 })).toBe(moving);
    expect(nextPlay(moving, { type: "tick", dt_s: Number.NaN, totalTurns: 70 })).toBe(moving);
  });

  it("is moving only while playing and not holding at the end", () => {
    expect(isMoving(playing(0.4))).toBe(true);
    expect(isMoving(playing(1, 0.2))).toBe(false);
    expect(isMoving(paused(0.4))).toBe(false);
  });
});

describe("the end of the hold, timed by a clock while no frames are drawn", () => {
  it("says how long the finished thread has still to hold, and nothing when it is not holding", () => {
    expect(holdLeft_s(playing(1))).toBe(HOLD_S);
    expect(holdLeft_s(playing(1, 0.4))).toBeCloseTo(1.1, 12);
    expect(holdLeft_s(playing(1, 2))).toBe(0);
    expect(holdLeft_s(playing(0.5))).toBeNull();
    expect(holdLeft_s(paused(1))).toBeNull();
    expect(holdLeft_s(paused(0.5))).toBeNull();
  });

  it("starts the thread again when the hold has ended, and leaves any other state as it is", () => {
    expect(nextPlay(playing(1, 0.3), { type: "holdEnded" })).toEqual(playing(0));
    expect(nextPlay(playing(1), { type: "holdEnded" })).toEqual(playing(0));
    for (const state of [playing(0.5), paused(1), paused(0.2)]) expect(nextPlay(state, { type: "holdEnded" })).toBe(state);
  });
});

describe("the frame rate", () => {
  /**
   * Plays runs of moving frames at `hz`, each run `moving_ms` long and followed by a gap with no frames, on a clock that
   * moves in even steps of `tick_ms`, or on the clock given.
   */
  function readingsOf(
    hz: number,
    tick_ms: number,
    runs: readonly (readonly [moving_ms: number, gap_ms: number])[],
    clock = (t: number) => Math.floor(t / tick_ms) * tick_ms,
  ): number[] {
    let count = NO_FRAMES;
    let t = 3.3;
    const readings: number[] = [];
    for (const [moving_ms, gap_ms] of runs) {
      let last: number | null = null;
      for (const end = t + moving_ms; t < end; t += 1000 / hz) {
        const now = clock(t);
        const next = countFrame(count, now, last);
        count = next.count;
        last = now;
        if (next.fps !== null) readings.push(next.fps);
      }
      t += gap_ms;
    }
    return readings;
  }
  const RUNS: readonly (readonly [number, number])[] = [
    [2300, 410],
    [730, 1500],
    [1290, 170],
    [450, 950],
    [3100, 1500],
    [880, 260],
    [1710, 620],
    [2050, 1500],
  ];

  it("counts the frames from one to the next, and reads out once a second has been counted", () => {
    let count = NO_FRAMES;
    const readings: number[] = [];
    for (let i = 0; i < 120; i++) {
      const next = countFrame(count, 1000 + 16 * i, i === 0 ? null : 1000 + 16 * (i - 1));
      count = next.count;
      if (next.fps !== null) readings.push(next.fps);
    }
    // The first frame starts the run and the second starts the count. 63 frames of 16 ms then make 1008 ms; the 55 left make 880 ms.
    expect(readings).toEqual([62.5]);
    expect(count).toEqual({ frames: 55, ms: 880, from_ms: 1000 + 16 * 119, pending: 0 });
  });

  it("leaves out the time before a run, as after Play or the hold, and the frames the clock has not yet timed when one ends", () => {
    const count = { frames: 59, ms: 990, from_ms: 2400, pending: 3 };
    const started = countFrame(count, 2500, null);
    expect(started).toEqual({ count: { frames: 59, ms: 990, from_ms: null, pending: 0 }, fps: null });
    const second = countFrame(started.count, 2516, 2500);
    expect(second).toEqual({ count: { frames: 59, ms: 990, from_ms: 2516, pending: 0 }, fps: null });
    expect(countFrame(second.count, 2532, 2516)).toEqual({ count: { frames: 0, ms: 0, from_ms: 2532, pending: 0 }, fps: 60000 / 1006 });
  });

  it("counts frames stamped at the same time as the last with the time the clock next moves on", () => {
    const waiting = countFrame({ frames: 3, ms: 50, from_ms: 900, pending: 0 }, 1000, 1000);
    expect(waiting).toEqual({ count: { frames: 3, ms: 50, from_ms: 900, pending: 1 }, fps: null });
    expect(countFrame(waiting.count, 1100, 1000)).toEqual({ count: { frames: 5, ms: 250, from_ms: 1100, pending: 0 }, fps: null });
  });

  it("reads the true rate on a clock that moves in even steps of 100 ms, across pauses and holds", () => {
    expect(readingsOf(60, 100, [[5000, 0]])).toEqual([60, 60, 60, 60]);
    for (const hz of [60, 90, 144]) {
      const readings = readingsOf(hz, 100, RUNS);
      expect(readings.length).toBeGreaterThan(10);
      for (const fps of readings) expect(Math.abs(fps - hz), `${hz} Hz read as ${fps}`).toBeLessThan(1.5);
    }
  });

  it("reads within a frame a second of the true rate on a clock that moves every 1/60 s at uneven times, across pauses and holds", () => {
    // Firefox, resisting fingerprinting, rounds the clock to steps of 1/60 s and moves each step at an uneven point
    // inside it. Here each point is fixed by the golden ratio, so the test is the same every time.
    const step = 1000 / 60;
    const clock = (t: number) => {
      const k = Math.floor(t / step);
      return (t >= (k + ((k * 0.6180339887498949) % 1)) * step ? k + 1 : k) * step;
    };
    const readings = readingsOf(60, step, RUNS, clock);
    expect(readings.length).toBeGreaterThan(10);
    for (const fps of readings) expect(Math.abs(fps - 60), `read as ${fps}`).toBeLessThanOrEqual(1);
  });

  it("reads the true rate on a fine clock, across pauses and holds", () => {
    for (const hz of [60, 144]) {
      for (const fps of readingsOf(hz, 0.005, RUNS)) expect(fps).toBeCloseTo(hz, 1);
    }
  });

  it("starts the run again on a clock that goes back or gives no time", () => {
    const count = { frames: 3, ms: 50, from_ms: 900, pending: 2 };
    const restarted = { count: { frames: 3, ms: 50, from_ms: null, pending: 0 }, fps: null };
    expect(countFrame(count, 800, 1000)).toEqual(restarted);
    expect(countFrame(count, Number.NaN, 1000)).toEqual(restarted);
  });
});

describe("time between frames", () => {
  it("counts in full up to 100 ms, and caps a longer gap there", () => {
    expect(frameGap_s(1016, 1000)).toBeCloseTo(0.016, 12);
    expect(frameGap_s(1100, 1000)).toBeCloseTo(0.1, 12);
    expect(frameGap_s(6000, 1000)).toBeCloseTo(0.1, 12);
  });

  it("is none on the first frame after a start, and never runs backwards", () => {
    expect(frameGap_s(5000, null)).toBe(0);
    expect(frameGap_s(1000, 1000)).toBe(0);
    expect(frameGap_s(900, 1000)).toBe(0);
  });

  it("is none for a time that is not a number", () => {
    expect(frameGap_s(Number.NaN, 1000)).toBe(0);
    expect(frameGap_s(1000, Number.NaN)).toBe(0);
  });
});

describe("the play rules", () => {
  it("start moving from nothing, or under reduced motion still and finished", () => {
    expect(initialPlay(false)).toEqual(playing(0));
    expect(initialPlay(true)).toEqual(paused(1));
  });

  it("pause on Pause and keep where the thread is, and resume on Play from there", () => {
    const p = nextPlay(playing(0.4), { type: "pause" });
    expect(p).toEqual(paused(0.4));
    expect(nextPlay(p, { type: "play" })).toEqual(playing(0.4));
  });

  it("start over at once when Play is pressed at the end, holding or not", () => {
    expect(nextPlay(paused(1), { type: "play" })).toEqual(playing(0));
    expect(nextPlay({ playing: false, progress: 1, held_s: 0.7 }, { type: "play" })).toEqual(playing(0));
  });

  it("pause on a touch of the progress slider, at its value, kept from 0 to 1", () => {
    expect(nextPlay(playing(0.2), { type: "seek", progress: 0.6 })).toEqual(paused(0.6));
    expect(nextPlay(paused(0.2), { type: "seek", progress: 0.6 })).toEqual(paused(0.6));
    expect(nextPlay(playing(1, 1), { type: "seek", progress: 1 })).toEqual(paused(1));
    expect(nextPlay(playing(0.2), { type: "seek", progress: -1 })).toEqual(paused(0));
    expect(nextPlay(playing(0.2), { type: "seek", progress: 7 })).toEqual(paused(1));
    expect(nextPlay(playing(0.2), { type: "seek", progress: Number.NaN })).toEqual(paused(0));
    // Never -0, which a number format can show as "-0".
    expect(Object.is(nextPlay(playing(0.2), { type: "seek", progress: -0 }).progress, 0)).toBe(true);
  });

  it("pause when reduced motion is switched on, and leave a paused thread as it is", () => {
    expect(nextPlay(playing(0.3), { type: "reducedMotion" })).toEqual(paused(0.3));
    const still = paused(0.3);
    expect(nextPlay(still, { type: "reducedMotion" })).toBe(still);
    expect(nextPlay(still, { type: "pause" })).toBe(still);
  });

  it("start a new pattern's thread from nothing while playing, and show it finished while paused", () => {
    expect(nextPlay(playing(0.7), { type: "patternChanged" })).toEqual(playing(0));
    expect(nextPlay(playing(1, 1.2), { type: "patternChanged" })).toEqual(playing(0));
    expect(nextPlay(paused(0.3), { type: "patternChanged" })).toEqual(paused(1));
  });
});

describe("how far on each wrap is", () => {
  it("shares the progress among the wraps by their turns, in order", () => {
    expect(revealOf(0, [30, 10])).toEqual([0, 0]);
    expect(revealOf(0.375, [30, 10])).toEqual([0.5, 0]);
    expect(revealOf(0.75, [30, 10])).toEqual([1, 0]);
    expect(revealOf(0.875, [30, 10])).toEqual([1, 0.5]);
    expect(revealOf(1, [30, 10])).toEqual([1, 1]);
    expect(revealOf(0.5, [70])).toEqual([0.5]);
  });

  it("keeps each wrap from 0 to 1, whatever the progress", () => {
    expect(revealOf(-0.2, [3, 4])).toEqual([0, 0]);
    expect(revealOf(1.5, [3, 4])).toEqual([1, 1]);
    expect(revealOf(-0, [3, 4]).every((share) => Object.is(share, 0))).toBe(true);
  });

  it("shows a wrap with no turns once the thread before it is on", () => {
    expect(revealOf(0.25, [2, 0, 2])).toEqual([0.5, 0, 0]);
    expect(revealOf(0.5, [2, 0, 2])).toEqual([1, 1, 0]);
    expect(revealOf(0, [0, 3])).toEqual([1, 0]);
    expect(revealOf(-0.2, [0, 3])).toEqual([1, 0]);
  });

  it("shows nothing or everything when no wrap has turns", () => {
    expect(revealOf(0.5, [])).toEqual([]);
    expect(revealOf(0.5, [0, 0])).toEqual([0, 0]);
    expect(revealOf(1, [0, 0])).toEqual([1, 1]);
  });
});

describe("the turn the slider speaks", () => {
  it("is 0 before any thread is on, then the turn going on, up to the turns begun in all", () => {
    expect(turnOf(0, 69.733)).toEqual({ turn: 0, turns: 70 });
    expect(turnOf(0.001, 69.733)).toEqual({ turn: 1, turns: 70 });
    expect(turnOf(0.5, 69.733)).toEqual({ turn: 35, turns: 70 });
    expect(turnOf(1, 69.733)).toEqual({ turn: 70, turns: 70 });
    expect(turnOf(1, 40.667)).toEqual({ turn: 41, turns: 41 });
  });

  it("counts a whole number of turns as that many, rounding aside", () => {
    expect(turnOf(1, 23)).toEqual({ turn: 23, turns: 23 });
    expect(turnOf(1, 23 + 1e-12)).toEqual({ turn: 23, turns: 23 });
    expect(turnOf(0.5, 10)).toEqual({ turn: 5, turns: 10 });
  });

  it("does not count a turn more where the slider's step, multiplied back, rounds up", () => {
    // 0.07 times 100 is 7.000000000000001.
    expect(turnOf(0.07, 100)).toEqual({ turn: 7, turns: 100 });
  });

  it("is 0 for a progress that is not a number", () => {
    expect(turnOf(Number.NaN, 10)).toEqual({ turn: 0, turns: 10 });
  });

  it("gives back the slider's own step: a value k of turns stands for turn k", () => {
    for (const total of [69.733, 40.667, 23, 100, 2000.5]) {
      const { turns } = turnOf(1, total);
      for (let k = 0; k <= turns; k++) expect(turnOf(k / turns, total).turn).toBe(k);
    }
  });

  it("is 0 of 0 with no thread", () => {
    expect(turnOf(0.5, 0)).toEqual({ turn: 0, turns: 0 });
  });
});

describe("the segments drawn", () => {
  const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
  const materials = MaterialLibraryFile.parse(materialsJson).materials;
  const g = buildArmature(armatures["nymph_2xl_2xh"]!, "14");
  const { geometry: wrap } = threadWrap({ material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15 }, g, bareRadiusProfile(g), 0, materials);

  it("are none at 0 and all at 1", () => {
    expect(segmentsFor(wrap.u, wrap.sectionCount, 0)).toBe(0);
    expect(segmentsFor(wrap.u, wrap.sectionCount, -1)).toBe(0);
    expect(segmentsFor(wrap.u, wrap.sectionCount, 1)).toBe(wrap.segmentCount);
    expect(segmentsFor(wrap.u, wrap.sectionCount, 2)).toBe(wrap.segmentCount);
  });

  it("are every segment that begins before p, and no more, so the shader cuts only the last one", () => {
    for (let k = 1; k < 400; k++) {
      const p = k / 400;
      const n = segmentsFor(wrap.u, wrap.sectionCount, p);
      // The last segment drawn reaches p, and the one before it ends short of it.
      expect(wrap.u[2 * n]!).toBeGreaterThanOrEqual(p);
      expect(wrap.u[2 * (n - 1)]!).toBeLessThan(p);
    }
  });

  it("stop at a cross-section that is exactly at p", () => {
    const at = 2 * 500;
    expect(segmentsFor(wrap.u, wrap.sectionCount, wrap.u[at]!)).toBe(500);
  });

  it("are all of them at 1, though the last values of u repeat 1", () => {
    expect(segmentsFor(Float32Array.from([0, 0, 0.5, 0.5, 1, 1, 1, 1]), 4, 1)).toBe(3);
  });

  it("are all of them for a p inside the last segment, as the second of two wraps gets at the end", () => {
    const last = wrap.u[2 * (wrap.segmentCount - 1)]!;
    expect(last).toBeLessThan(1);
    expect(segmentsFor(wrap.u, wrap.sectionCount, (last + 1) / 2)).toBe(wrap.segmentCount);
    // Two wraps one after another: at the end, rounding can leave the second one's share a hair under 1. With 7 turns and
    // then 0.3, (7.3 - 7) / 0.3 is 0.9999999999999994.
    const share = revealOf(1, [7, 0.3])[1]!;
    expect(share).toBeLessThan(1);
    expect(segmentsFor(wrap.u, wrap.sectionCount, share)).toBe(wrap.segmentCount);
  });

  it("are none for a wrap with fewer than two cross-sections", () => {
    expect(segmentsFor(new Float32Array(2), 1, 0.5)).toBe(0);
    expect(segmentsFor(new Float32Array(0), 0, 1)).toBe(0);
  });
});
