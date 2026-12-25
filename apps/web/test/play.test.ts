import { buildArmature, bareRadiusProfile, stackSteps, threadsInHand, threadWrap, type StepOutcome } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import {
  bindOn,
  BREAK_S,
  breakOff,
  BRING_S,
  bringUnder,
  countFrame,
  cutAt,
  FIRST_TURN_S,
  firstSlow,
  FOLD_S,
  foldOver,
  frameGap_s,
  GROW_S_PER_TURN,
  hereAt,
  growOn,
  LAY_S,
  layOn,
  leadOn,
  liftEnds,
  HOLD_S,
  holdLeft_s,
  initialPlay,
  inTurn,
  isElsewhere,
  isMoving,
  isOffered,
  isOn,
  isSameHold,
  LIFT_S,
  liftUp,
  MAX_FRAME_GAP_MS,
  nextPlay,
  NO_FRAMES,
  notchFrom,
  NOTCHES_PER_MOVE,
  PART_S,
  partTips,
  PAUSE_S,
  placeKey,
  progressAt,
  NIP_S,
  PUSH_S,
  nipOff,
  pushIn,
  revealAt,
  RIB_TURNS_PER_SECOND,
  secondsAt,
  secureOn,
  segmentsFor,
  SET_S,
  setTips,
  SLIDE_S,
  sliderKey,
  slideOn,
  SLIDER_STEP,
  sliderMoved,
  SNIP_S,
  snipAt,
  SPEEDS,
  SPREAD_S,
  spreadOver,
  START_SPEED,
  stepShown,
  TAKE_S,
  TAKE_WIRE_S,
  takeUp,
  THREAD_TURNS_PER_SECOND,
  TIE_S_PER_TURN,
  tieDown,
  timelineOf,
  TOUCH_S,
  touchOn,
  TRIM_S,
  TRIM_TURNS,
  trimOff,
  turnedAt,
  TURNED_DEG,
  turnedIn,
  turnOf,
  whereAt,
  WHIP_TURNS_PER_SECOND,
  windOn,
  WIRE_TURNS_PER_SECOND,
  type Part,
  type PlayEvent,
  type PlayState,
  type Speed,
  type Stretch,
  type Timeline,
  type Way,
} from "../src/play";

const playing = (progress: number, held_s = 0): PlayState => ({ playing: true, progress, held_s, finished: false, speed: 1 });
const paused = (progress: number): PlayState => ({ playing: false, progress, held_s: 0, finished: false, speed: 1 });
/** The fly at rest after its last step. */
const atRest: PlayState = { playing: false, progress: 1, held_s: 0, finished: true, speed: 1 };
/** The same state at another speed. */
const atSpeed = (speed: Speed, state: PlayState): PlayState => ({ ...state, speed });
/** A timeline of made-up parts, each given by its stretches. Part i is step i of its pattern. */
const partsOf = (...stretches: readonly (readonly Stretch[])[]): Timeline => inTurn(stretches.map((list, step) => ({ step, stretches: list })));
/** The timeline of one thread wrap alone, by its turns. */
const threadOf = (turns: number): Timeline => partsOf([windOn(turns, THREAD_TURNS_PER_SECOND)]);
/** Plays a timeline for `seconds`, in frames of `frame_s`, as the scene's clock does. */
function playFor(state: PlayState, seconds: number, timeline: Timeline, frame_s = 1 / 60): PlayState {
  let s = state;
  const frames = Math.round(seconds / frame_s);
  for (let i = 0; i < frames; i++) s = nextPlay(s, { type: "tick", dt_s: frame_s, timeline });
  return s;
}

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
/** What becomes of each of a pattern's steps, built on its armature. */
function outcomesOf(pattern: Pick<Pattern, "armature" | "seed" | "steps">): readonly StepOutcome[] {
  return stackSteps(pattern, buildArmature(armatures[pattern.armature.model]!, pattern.armature.size), materials).steps;
}
const nymph = Pattern.parse(nymphJson);
const frances = Pattern.parse(francesJson);
const nymphSteps = outcomesOf(nymph);
const francesSteps = outcomesOf(frances);

describe("the pace", () => {
  it("is 5 turns a second, holding 1.5 s at the end, with frame gaps capped at 100 ms", () => {
    expect(THREAD_TURNS_PER_SECOND).toBe(5);
    expect(HOLD_S).toBe(1.5);
    expect(MAX_FRAME_GAP_MS).toBe(100);
  });

  it("moves the thread on by 5 turns a second, so a wrap of 70 turns takes 14 s", () => {
    expect(nextPlay(playing(0), { type: "tick", dt_s: 1, timeline: threadOf(70) }).progress).toBeCloseTo(5 / 70, 12);
    expect(nextPlay(playing(0.5), { type: "tick", dt_s: 0.1, timeline: threadOf(10) }).progress).toBeCloseTo(0.55, 12);
    const almost = playFor(playing(0), 13.9, threadOf(70));
    expect(almost.progress).toBeCloseTo(13.9 / 14, 9);
    expect(almost.held_s).toBe(0);
    expect(playFor(playing(0), 14.1, threadOf(70))).toMatchObject({ playing: true, progress: 1 });
  });

  it("holds the finished thread for 1.5 s, then starts again, the time past the hold already playing", () => {
    const end = nextPlay(playing(0.99), { type: "tick", dt_s: 1, timeline: threadOf(5) });
    // 0.01 of 5 turns takes 0.01 s, so 0.99 s of the hold is gone.
    expect(end).toMatchObject({ playing: true, progress: 1 });
    expect(end.held_s).toBeCloseTo(0.99, 12);
    const holding = nextPlay(end, { type: "tick", dt_s: 0.5, timeline: threadOf(5) });
    expect(holding.progress).toBe(1);
    expect(holding.held_s).toBeCloseTo(1.49, 12);
    const again = nextPlay(holding, { type: "tick", dt_s: 0.02, timeline: threadOf(5) });
    expect(again.playing).toBe(true);
    expect(again.held_s).toBe(0);
    expect(again.progress).toBeCloseTo((0.01 * 5) / 5, 9);
    // A whole loop at 60 frames a second comes back near where it started.
    const loop = playFor(playing(0), 70 / 5 + HOLD_S + 1, threadOf(70));
    expect(loop.progress).toBeCloseTo(5 / 70, 1);
  });

  it("reaches the end exactly when the time given is exactly the time left", () => {
    for (const from of [0.018, 0.02, 0.022]) {
      expect(nextPlay(playing(from), { type: "tick", dt_s: (1 - from) * threadOf(70).total_s, timeline: threadOf(70) })).toEqual(playing(1));
    }
  });

  it("starts again just as the hold is over, and never goes past the end", () => {
    expect(nextPlay(playing(1, 1), { type: "tick", dt_s: 0.5, timeline: threadOf(5) })).toEqual(playing(0));
    // More time left over than a whole play still stops at the end.
    expect(nextPlay(playing(1, 1.4), { type: "tick", dt_s: 3, timeline: threadOf(5) })).toEqual(playing(1));
  });

  it("does nothing paused, with no thread, or with no time passed", () => {
    const still = paused(0.3);
    expect(nextPlay(still, { type: "tick", dt_s: 1, timeline: threadOf(70) })).toBe(still);
    const moving = playing(0.3);
    expect(nextPlay(moving, { type: "tick", dt_s: 1, timeline: inTurn([]) })).toBe(moving);
    expect(nextPlay(moving, { type: "tick", dt_s: 0, timeline: threadOf(70) })).toBe(moving);
    expect(nextPlay(moving, { type: "tick", dt_s: Number.NaN, timeline: threadOf(70) })).toBe(moving);
  });

  it("is moving only while playing and not holding at the end", () => {
    expect(isMoving(threadOf(70), playing(0.4))).toBe(true);
    expect(isMoving(threadOf(70), playing(1, 0.2))).toBe(false);
    expect(isMoving(threadOf(70), paused(0.4))).toBe(false);
    expect(isMoving(inTurn([]), playing(0.4))).toBe(false);
  });
});

describe("the end of the hold, timed by a clock while no frames are drawn", () => {
  const thread = threadOf(70);

  it("says how long the finished thread has still to hold, and nothing when it is not holding", () => {
    expect(holdLeft_s(thread, playing(1))).toBe(HOLD_S);
    expect(holdLeft_s(thread, playing(1, 0.4))).toBeCloseTo(1.1, 12);
    expect(holdLeft_s(thread, playing(1, 2))).toBe(0);
    expect(holdLeft_s(thread, playing(0.5))).toBeNull();
    expect(holdLeft_s(thread, paused(1))).toBeNull();
    expect(holdLeft_s(thread, paused(0.5))).toBeNull();
    expect(holdLeft_s(thread, atRest)).toBeNull();
    expect(holdLeft_s(inTurn([]), playing(1))).toBeNull();
  });

  it("starts the thread again when the hold has ended, and leaves any other state as it is", () => {
    const ended = { type: "holdEnded", timeline: thread } as const;
    expect(nextPlay(playing(1, 0.3), ended)).toEqual(playing(0));
    expect(nextPlay(playing(1), ended)).toEqual(playing(0));
    for (const state of [playing(0.5), paused(1), paused(0.2), atRest]) expect(nextPlay(state, ended)).toBe(state);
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
  const play = (timeline = threadOf(70)) => ({ type: "play", timeline }) as const;

  it("start with the first step, or under reduced motion still and finished", () => {
    expect(initialPlay(false)).toEqual(playing(0));
    expect(initialPlay(true)).toEqual(atRest);
  });

  it("pause on Pause and keep where the thread is, and resume on Play from there", () => {
    const p = nextPlay(playing(0.4), { type: "pause" });
    expect(p).toEqual(paused(0.4));
    expect(nextPlay(p, play())).toEqual(playing(0.4));
  });

  it("start the step again at once when Play is pressed at its end, or when it was paused while it stayed finished", () => {
    expect(nextPlay(paused(1), play())).toEqual(playing(0));
    expect(nextPlay({ ...paused(1), held_s: 0.7 }, play())).toEqual(playing(0));
  });

  it("pause on a touch of the progress slider, at its value, kept from 0 to 1", () => {
    expect(nextPlay(playing(0.2), { type: "seek", progress: 0.6 })).toEqual(paused(0.6));
    expect(nextPlay(paused(0.2), { type: "seek", progress: 0.6 })).toEqual(paused(0.6));
    expect(nextPlay(playing(1, 1), { type: "seek", progress: 1 })).toEqual(paused(1));
    expect(nextPlay(atRest, { type: "seek", progress: 1 })).toEqual(paused(1));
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

  it("start a new pattern's first step while playing, and show the new fly at rest while paused", () => {
    expect(nextPlay(playing(0.7), { type: "patternChanged" })).toEqual(playing(0));
    expect(nextPlay(playing(1, 1.2), { type: "patternChanged" })).toEqual(playing(0));
    expect(nextPlay(paused(0.3), { type: "patternChanged" })).toEqual(atRest);
    expect(nextPlay(atRest, { type: "patternChanged" })).toEqual(atRest);
  });
});

/* ------------------------------------------------------------------ */
/* The timeline                                                        */
/* ------------------------------------------------------------------ */

const totalTurnsOf = (outcome: StepOutcome | undefined): number => {
  if (outcome?.status !== "built" || (outcome.kind !== "wire" && outcome.kind !== "thread")) throw new Error("expected a built wrap");
  return outcome.wrap.totalTurns;
};
const movesOf = (timeline: Timeline) => timeline.parts.map(({ step, stretches }) => [step, stretches.map(({ move }) => move)]);
const startOf = (timeline: Timeline, part: number) => progressAt(timeline, timeline.parts[part]!.start_s);
const endOf = (timeline: Timeline, part: number) => progressAt(timeline, timeline.parts[part]!.end_s);

/** Nine parts of awkward lengths, spread by the golden ratio, so that starts and ends fall where rounding shows: slides, coils that are pushed and threads in turn. */
const awkward = partsOf(
  ...Array.from({ length: 9 }, (_, i): readonly Stretch[] => {
    const turns = 1 + 40 * ((i * 0.6180339887498949) % 1);
    return i % 3 === 0 ? [slideOn()] : i % 3 === 1 ? [windOn(turns, WIRE_TURNS_PER_SECOND), pushIn()] : [windOn(turns, THREAD_TURNS_PER_SECOND)];
  }),
);
const nymphs = timelineOf(nymphSteps);
const TIMELINES = [
  { name: "the Pheasant Tail Nymph", timeline: nymphs },
  { name: "the Red Frances", timeline: timelineOf(francesSteps) },
  { name: "nine made-up parts", timeline: awkward },
];

describe("the timeline of a pattern", () => {
  it("the paces: thread at 5 turns a second, wire at 3, a slide 2 s, nipping off a coil's ends 1.6 s, a push 0.8 s, a tail laid on 1.2 s, 0.6 s for each turn of a body, and 0.6 s between two steps", () => {
    expect([THREAD_TURNS_PER_SECOND, WIRE_TURNS_PER_SECOND, SLIDE_S, NIP_S, PUSH_S, LAY_S, GROW_S_PER_TURN, PAUSE_S]).toEqual([5, 3, 2, 1.6, 0.8, 1.2, 0.6, 0.6]);
  });

  it("the paces of a body's ties: the thread that binds it and is taken ahead goes at the thread's pace, and its free end is cut in 1 s and gone in 0.8 s", () => {
    expect([bindOn(5), leadOn(6), snipAt(), trimOff()]).toEqual([
      { move: "bind", duration_s: 1, turns: 5, eased: false },
      { move: "lead", duration_s: 1.2, turns: 6, eased: false },
      { move: "snip", duration_s: 1, turns: 0, eased: false },
      { move: "trim", duration_s: TRIM_S, turns: 0, eased: true },
    ]);
    expect(TRIM_S).toBe(0.8);
  });

  it("the paces of a wing case: folded over in 1.5 s, tied down at 0.6 s a turn, as a body is tied off, since the bobbin goes round with those turns and half of that was too fast to follow, and its tips set in 1 s", () => {
    expect([FOLD_S, TIE_S_PER_TURN, SET_S]).toEqual([1.5, 0.6, 1]);
  });

  it("the paces of what a wing case folded from butts has besides: its tips parted in 1 s, the fly turned 40 degrees toward the tier in the first three fifths of that, and turned back while its ends are lifted, and its last turns as slow as those before them", () => {
    expect(PART_S).toBe(1);
    expect([partTips(), liftEnds(), secureOn(2)]).toEqual([
      { move: "part", duration_s: 1, turns: 0, eased: true, turning: { from_deg: 0, to_deg: 40, by: 0.6 } },
      { move: "lift", duration_s: LIFT_S, turns: 0, eased: true, turning: { from_deg: 40, to_deg: 0, by: 1 } },
      { move: "wind", duration_s: 2 * TIE_S_PER_TURN, turns: 2, eased: false },
    ]);
  });

  it("the paces of a wire that is wound as a rib: brought to its place in 1.2 s, its free end taken up in 1.2 s, which is twice a body's, wound at 2 turns a second, tied off as a body is, and its rest broken off in 1.8 s, at an even pace", () => {
    expect([BRING_S, TAKE_S, TAKE_WIRE_S, RIB_TURNS_PER_SECOND]).toEqual([1.2, 0.6, 1.2, 2]);
    expect([takeUp(), takeUp(TAKE_WIRE_S)].map(({ duration_s }) => duration_s)).toEqual([0.6, 1.2]);
    expect(breakOff()).toEqual({ move: "break", duration_s: 1.8, turns: 0, eased: false });
    expect(BREAK_S).toBeCloseTo(SNIP_S + TRIM_S, 12);
  });

  it("the paces of a head cement: its drop is brought in 1.2 s, as a wire is, and spreads in 1.8 s", () => {
    expect([touchOn(), spreadOver()]).toEqual([
      { move: "touch", duration_s: 1.2, turns: 0, eased: true },
      { move: "spread", duration_s: 1.8, turns: 0, eased: true },
    ]);
  });

  it("the pace of a whip finish: 1.5 turns a second, slower than any other thread", () => {
    expect(WHIP_TURNS_PER_SECOND).toBe(1.5);
  });

  it("the Pheasant Tail Nymph: the bead slides on, the lead is wound, its ends are nipped off and it is pushed in, the thread is wound and its loose end cut and gone, the tail is laid on and bound along the shank, its butts lifted, cut and gone, the wire is brought to its place and bound, the abdomen is tied in, the thread taken ahead, its free end taken up and wound, tied off, lifted, cut and gone, the wire is taken up and wound, tied off and broken away, a base of thread is wound over the lead, the wing case's fibers are laid on and pinned, the thorax goes on as the abdomen does, with a loop of thread made and twisted up with its herls, the bunch's tips are parted, the case is folded over, the tips are set and all is tied down, the ends are lifted, cut and gone and two more turns go over them, the whip finish is wound, and the drop of head cement is brought to it and spreads, in 95.1 s", () => {
    expect(movesOf(nymphs)).toEqual([
      [0, ["slide"]],
      [1, ["wind", "nip", "push"]],
      [2, ["wind", "snip", "trim"]],
      [3, ["lay", "wind", "lift", "snip", "trim"]],
      [4, ["bring", "wind"]],
      [5, ["lay", "bind", "lead", "take", "grow", "tie", "lift", "snip", "trim"]],
      [6, ["take", "wind", "tie", "break"]],
      [7, ["wind"]],
      [8, ["lay", "wind"]],
      [9, ["lay", "bind", "loop", "lead", "twist", "take", "grow", "tie", "lift", "snip", "trim"]],
      [10, ["part", "fold", "set", "tie", "lift", "snip", "trim", "wind"]],
      [11, ["wind"]],
      [12, ["touch", "spread"]],
    ]);
    const lead_s = totalTurnsOf(nymphSteps[1]) / 3;
    const thread_s = totalTurnsOf(nymphSteps[2]) / 5;
    expect(lead_s).toBeCloseTo(3.38, 2);
    expect(thread_s).toBeCloseTo(1.37, 2);
    const [bead, lead, thread, tail, wire, abdomen, rib, base, bunch, thorax, wing, whip, cement] = nymphs.parts;
    expect([bead!.start_s, bead!.end_s]).toEqual([0, 2]);
    expect(lead!.start_s).toBeCloseTo(2.6, 12);
    expect(lead!.end_s).toBeCloseTo(2.6 + lead_s + 1.6 + 0.8, 12);
    expect(thread!.start_s).toBeCloseTo(2.6 + lead_s + 1.6 + 0.8 + 0.6, 12);
    expect(thread!.end_s).toBeCloseTo(2.6 + lead_s + 1.6 + 0.8 + 0.6 + thread_s + 1 + 0.8, 12);
    // The tail is laid on, 29.9 turns of thread bind it from the base back to the bend, and its butts are lifted, cut and gone.
    expect(tail!.start_s).toBeCloseTo(thread!.end_s + 0.6, 12);
    expect(tail!.end_s).toBeCloseTo(thread!.end_s + 0.6 + 1.2 + 29.9 / 5 + 0.6 + 1 + 0.8, 6);
    // The wire is brought to its place, and bound with 19 turns of thread, 6 out and 13 home.
    expect(wire!.start_s).toBeCloseTo(tail!.end_s + 0.6, 12);
    expect(wire!.end_s).toBeCloseTo(tail!.end_s + 0.6 + 1.2 + 19 / 5, 9);
    // 9 turns of pheasant tail and 4 of herl. Before them each is laid on and bound from where the thread hangs, the abdomen's with 10 turns and the thorax's with 9.
    // Then that is taken ahead, 6 turns to the abdomen's far end and 3 to the thorax's, and the free end is taken up. After them each is tied off with three turns, lifted, cut and gone.
    expect(abdomen!.start_s).toBeCloseTo(wire!.end_s + 0.6, 12);
    expect(abdomen!.end_s).toBeCloseTo(wire!.end_s + 0.6 + 1.2 + (10 + 6) / 5 + 0.6 + 9 * 0.6 + 3 * 0.6 + 0.6 + 1 + 0.8, 12);
    // Its free end is taken up, its 6 turns wound, three turns of thread tie it off, and the rest of the wire is broken away: 7.8 s.
    expect(rib!.start_s).toBeCloseTo(abdomen!.end_s + 0.6, 12);
    expect(rib!.end_s).toBeCloseTo(abdomen!.end_s + 0.6 + 1.2 + 6 / 2 + 3 * 0.6 + 1.8, 12);
    // The base for the thorax, back over the lead from inside the bead's hole: 31.1 turns, and 0.8 more to get to the bead.
    expect(base!.start_s).toBeCloseTo(rib!.end_s + 0.6, 12);
    expect(base!.end_s).toBeCloseTo(rib!.end_s + 0.6 + totalTurnsOf(nymphSteps[7]) / 5, 12);
    expect(totalTurnsOf(nymphSteps[7])).toBeCloseTo(31.87, 2);
    // The bunch goes on as the tail does, bound with 22.1 turns along the whole base.
    expect(bunch!.start_s).toBeCloseTo(base!.end_s + 0.6, 12);
    expect(bunch!.end_s).toBeCloseTo(base!.end_s + 0.6 + 1.2 + 22.12 / 5, 2);
    expect(thorax!.start_s).toBeCloseTo(bunch!.end_s + 0.6, 12);
    // Before the thorax's thread is taken ahead a loop of it is made, 1.8 s, and after that the loop and the herls are twisted together, 1.4 s.
    expect(thorax!.end_s).toBeCloseTo(bunch!.end_s + 0.6 + 1.2 + (9 + 3) / 5 + 1.8 + 1.4 + 0.6 + 4 * 0.6 + 3 * 0.6 + 0.6 + 1 + 0.8, 6);
    // Its tips parted, the case folded, the tips set, two turns over all, the ends lifted, cut and gone, and two turns more.
    expect(wing!.start_s).toBeCloseTo(thorax!.end_s + 0.6, 12);
    expect(wing!.end_s).toBeCloseTo(thorax!.end_s + 0.6 + 1 + 1.5 + 1 + 2 * 0.6 + 0.6 + 1 + 0.8 + 2 * 0.6, 12);
    // Its 4 turns go at 1.5 a second, slower than any other thread.
    expect(whip!.start_s).toBeCloseTo(wing!.end_s + 0.6, 12);
    expect(whip!.end_s).toBeCloseTo(wing!.end_s + 0.6 + 4 / 1.5, 12);
    expect(cement!.start_s).toBeCloseTo(whip!.end_s + 0.6, 12);
    expect(cement!.end_s).toBeCloseTo(whip!.end_s + 0.6 + 1.2 + 1.8, 12);
    // No pause after the last step: the hold follows.
    expect(nymphs.total_s).toBe(cement!.end_s);
    expect(nymphs.total_s).toBeCloseTo(95.09, 2);
  });

  it("a wing case folded from tips has three moves: it is folded over, tied down, and its tips set", () => {
    const wing = timelineOf(outcomesOf(fromTips(nymph))).parts[10]!;
    expect(wing.stretches.map(({ move }) => move)).toEqual(["fold", "tie", "set"]);
    expect(wing.end_s - wing.start_s).toBeCloseTo(1.5 + 2 * 0.6 + 1, 12);
  });

  it("a body goes on by the ties it has: one with no thread in hand grows and no more, and one with no room for a free end is not taken up, lifted, cut or trimmed", () => {
    const abdomen = nymphSteps[5]!;
    if (abdomen.status !== "built" || abdomen.kind !== "shell" || !abdomen.ties) throw new Error("the abdomen is held by no thread");
    const { ties, ...bare } = abdomen;
    const { hold, off } = ties;
    const movesWith = (outcome: StepOutcome) => timelineOf([outcome]).parts[0]!.stretches.map(({ move }) => move);
    expect(movesWith({ ...bare, ties })).toEqual(["lay", "bind", "lead", "take", "grow", "tie", "lift", "snip", "trim"]);
    expect(movesWith(bare)).toEqual(["grow"]);
    expect(movesWith({ ...bare, ties: {} })).toEqual(["grow"]);
    expect(movesWith({ ...bare, ties: { hold, off } })).toEqual(["lay", "bind", "lead", "grow", "tie"]);
    expect(movesWith({ ...bare, ties: { hold } })).toEqual(["lay", "bind", "lead", "grow"]);
    // With no tie-off its free end is lifted, cut and trimmed all the same, and a thread that is not taken ahead has no stretch for it.
    expect(movesWith({ ...bare, ties: { hold, strand: ties.strand } })).toEqual(["lay", "bind", "lead", "take", "grow", "lift", "snip", "trim"]);
    expect(movesWith({ ...bare, ties: { hold: { ...hold!, bindTurns: hold!.wrap.totalTurns } } })).toEqual(["lay", "bind", "grow"]);
    // One that takes a bunch tied in earlier has none of its own, and is tied off.
    expect(movesWith({ ...bare, ties: { off } })).toEqual(["grow", "tie"]);
  });

  it("the Red Frances: its thread, and then its head at the pace of any whip finish, with one pause between them", () => {
    const timeline = timelineOf(francesSteps);
    expect(movesOf(timeline)).toEqual([[0, ["wind"]], [8, ["wind"]]]);
    expect(timeline.parts[1]!.end_s - timeline.parts[1]!.start_s).toBeCloseTo(5 / 1.5, 12);
    expect(timeline.parts[1]!.start_s - timeline.parts[0]!.end_s).toBeCloseTo(0.6, 12);
  });

  it("a rib that no wire was tied in for has nothing to take up, and is wound from the first. One that nothing ties off ends once it is wound", () => {
    const [bead, weight, base, tail, , abdomen, rib] = nymph.steps;
    const last = (steps: typeof nymph.steps) => {
      const outcomes = outcomesOf({ ...nymph, steps });
      expect(outcomes.map(({ status }) => status)).toEqual(steps.map(() => "built"));
      return movesOf(timelineOf(outcomes)).at(-1);
    };
    expect(last([bead!, weight!, base!, tail!, abdomen!, rib!])).toEqual([5, ["wind", "tie", "break"]]);
    // With no thread in hand, and wound up against the bead.
    expect(last([bead!, abdomen!, rib!])).toEqual([2, ["wind"]]);
    const toBead = (step: (typeof nymph.steps)[number]) => ({ ...step, params: { ...step.params, to: 0.1 } }) as (typeof nymph.steps)[number];
    expect(last([bead!, base!, toBead(abdomen!), toBead(rib!)])).toEqual([3, ["wind"]]);
  });

  it("a body with no thread in hand to tie it off grows, and nothing more", () => {
    const [bead, , , , , abdomen, , , , thorax] = nymph.steps;
    const outcomes = outcomesOf({ ...nymph, steps: [bead!, abdomen!, thorax!] });
    expect(outcomes.map(({ status }) => status)).toEqual(Array(3).fill("built"));
    const { parts } = timelineOf(outcomes);
    expect(parts.map(({ step, stretches }) => [step, stretches.map(({ move, turns }) => [move, turns])])).toEqual([[0, [["slide", 0]]], [1, [["grow", 9]]], [2, [["grow", 4]]]]);
  });

  it("follows the pattern's own order, whatever it is, and passes over a step that is not drawn", () => {
    const [bead, weight, base] = nymph.steps;
    const hackle: (typeof nymph.steps)[number] = { id: "hackle", op: "hackle_collar", params: { material: "hackle_cock_ginger", station: 0.3, turns: 3 } };
    const wrong = { ...weight!, id: "wrong", params: { ...weight!.params, material: "thread_8_0_black" } } as (typeof nymph.steps)[number];
    // A step with no generator first, then the lead with no bead to go into, a refused step, the thread, and the bead last, which no longer fits over them.
    const outcomes = outcomesOf({ ...nymph, steps: [hackle, weight!, wrong, base!, bead!] });
    expect(outcomes.map(({ status }) => status)).toEqual(["not_built", "built", "refused", "built", "refused"]);
    expect(movesOf(timelineOf(outcomes))).toEqual([
      [1, ["wind", "nip"]],
      [3, ["wind", "snip", "trim"]],
    ]);
    const threadFirst = outcomesOf({ ...nymph, steps: [base!, bead!] });
    expect(movesOf(timelineOf(threadFirst))).toEqual([
      [0, ["wind", "snip", "trim"]],
      [1, ["slide"]],
    ]);
  });

  it("the ends of every coil are nipped off once it is wound, and it is then pushed if it was wound away from its place, on either side of it", () => {
    const wound = nymphSteps[1]!;
    if (wound.status !== "built" || wound.kind !== "wire") throw new Error("the nymph's second step winds its lead");
    expect(movesOf(timelineOf([{ ...wound, push_mm: 0 }]))).toEqual([[0, ["wind", "nip"]]]);
    expect(movesOf(timelineOf([{ ...wound, push_mm: -0.5 }]))).toEqual([[0, ["wind", "nip", "push"]]]);
    // At an even pace, each end in its half: how it falls is the geometry package's to say.
    expect(nipOff()).toEqual({ move: "nip", duration_s: 1.6, turns: 0, eased: false });
  });

  it("a first thread with too few turns past those that hold its loose end has that cut after them, and a longer one has it trimmed on the way, with no scissors", () => {
    const base = nymph.steps[2]! as Extract<(typeof nymph.steps)[number], { op: "thread_wrap" }>;
    /** The nymph's thread, so many turns of it and 0.15 mm from one to the next. */
    const wound = (turns: number) => ({ ...base, id: `turns-${turns}`, params: { ...base.params, to: base.params.from + (turns * 0.15 + 0.12) / 11.5 } });
    const moves = (...steps: (typeof nymph.steps)[number][]) => movesOf(timelineOf(outcomesOf({ ...nymph, steps })));
    // Six turns hold the end, and it is trimmed over the five after those.
    expect(TRIM_TURNS).toBe(5);
    for (const [turns, own] of [[3, ["wind", "snip", "trim"]], [7, ["wind", "snip", "trim"]], [10.9, ["wind", "snip", "trim"]], [11.01, ["wind"]], [30, ["wind"]]] as const) expect(moves(wound(turns)), `${turns} turns`).toEqual([[0, own]]);
    // Only the first thread of a fly has such an end.
    expect(moves(wound(7), wound(4))).toEqual([[0, ["wind", "snip", "trim"]], [1, ["wind"]]]);
  });

  it("a tail that is bound along the armature has its butts lifted and then cut, and one that is not has none", () => {
    const [, , base, tail] = nymph.steps;
    const { tagTo: _, ...short } = (tail as Extract<(typeof nymph.steps)[number], { op: "tail_tie_in" }>).params;
    const stretches = (params: typeof short & { tagTo?: number }) => timelineOf(outcomesOf({ ...nymph, steps: [base!, { ...tail!, params } as (typeof nymph.steps)[number]] })).parts[1]!.stretches;
    expect(stretches(short).map(({ move }) => move)).toEqual(["lay", "wind"]);
    expect(stretches({ ...short, tagTo: 0.6 }).map(({ move }) => move)).toEqual(["lay", "wind", "lift", "snip", "trim"]);
    expect(stretches({ ...short, tagTo: 0.6 }).slice(2)).toEqual([liftUp(), snipAt(), trimOff()]);
    expect(liftUp()).toEqual({ move: "lift", duration_s: 0.6, turns: 0, eased: true });
    expect(LIFT_S).toBe(0.6);
  });

  it("with no step drawn there is nothing to play, and every question has an answer", () => {
    // The Red Frances's steps that no generator builds yet: all between its thread and its head.
    const notDrawn = francesSteps.filter(({ status }) => status !== "built");
    expect(notDrawn).toHaveLength(7);
    const empty = timelineOf(notDrawn);
    expect(empty).toEqual({ parts: [], total_s: 0 });
    expect(revealAt(empty, 0.5)).toEqual([]);
    expect(whereAt(empty, 0.5)).toBeNull();
    expect(secondsAt(empty, 0.5)).toBe(0);
    expect(progressAt(empty, 3)).toBe(1);
    for (const way of [1, -1] as const) {
      expect(stepShown(empty, 0.5, way)).toBe(0.5);
      for (const state of [playing(0.5), paused(0.5), atRest]) {
        for (const reducedMotion of [false, true]) {
          expect(nextPlay(state, { type: "step", way, timeline: empty, reducedMotion })).toBe(state);
          expect(isOffered(empty, state, way, reducedMotion)).toBe(false);
        }
      }
    }
    expect(nextPlay(paused(0.5), { type: "play", timeline: empty })).toEqual(playing(0.5));
  });
});

describe("progress and time", () => {
  it.each(TIMELINES)("$name: each is the other's inverse, kept between the start and the end", ({ timeline }) => {
    for (let i = 0; i <= 500; i++) {
      const progress = i / 500;
      expect(progressAt(timeline, secondsAt(timeline, progress))).toBeCloseTo(progress, 14);
      expect(secondsAt(timeline, progressAt(timeline, timeline.total_s * progress))).toBeCloseTo(timeline.total_s * progress, 11);
    }
    expect([secondsAt(timeline, 0), secondsAt(timeline, 1)]).toEqual([0, timeline.total_s]);
    expect([progressAt(timeline, 0), progressAt(timeline, timeline.total_s)]).toEqual([0, 1]);
    expect([secondsAt(timeline, -2), secondsAt(timeline, 7), secondsAt(timeline, Number.NaN)]).toEqual([0, timeline.total_s, 0]);
    expect([progressAt(timeline, -1), progressAt(timeline, timeline.total_s + 1)]).toEqual([0, 1]);
  });
});

describe("how far each part is", () => {
  it("the nymph at a moment in each stretch: the parts before it done, the ones after it not begun", () => {
    const at = (time_s: number) => revealAt(nymphs, progressAt(nymphs, time_s));
    const lead_s = totalTurnsOf(nymphSteps[1]) / 3;
    const [bare, done] = [0, 1].map((share) => ({ lay: share, bind: share, lead: share, take: share, grow: share, tie: share, lift: share, snip: share, trim: share }));
    const [untwisted, twisted] = [{ ...bare, loop: 0, twist: 0 }, { ...done, loop: 1, twist: 1 }];
    const folded = (share: number) => ({ part: share, fold: share, set: share, tie: share, lift: share, snip: share, trim: share, wind: share });
    const later = [{ wind: 0 }, { lay: 0, wind: 0 }, untwisted, folded(0), { wind: 0 }, { touch: 0, spread: 0 }];
    const ribbed = [{ take: 0, wind: 0, tie: 0, break: 0 }, ...later];
    const body = [{ bring: 0, wind: 0 }, bare, ...ribbed];
    const [none, tied] = [{ lay: 0, wind: 0, lift: 0, snip: 0, trim: 0 }, { lay: 1, wind: 1, lift: 1, snip: 1, trim: 1 }];
    const rest = [{ wind: 0, snip: 0, trim: 0 }, none, ...body];
    expect(at(0)).toEqual([{ slide: 0 }, { wind: 0, nip: 0, push: 0 }, ...rest]);
    expect(at(1)).toEqual([{ slide: expect.closeTo(0.5, 12) }, { wind: 0, nip: 0, push: 0 }, ...rest]);
    // In the pause after the bead.
    expect(at(2.3)).toEqual([{ slide: 1 }, { wind: 0, nip: 0, push: 0 }, ...rest]);
    const winding = at(2.6 + lead_s / 4);
    expect(winding[1]!.wind).toBeCloseTo(0.25, 12);
    expect(winding[1]).toMatchObject({ nip: 0, push: 0 });
    // One of its two ends nipped off, and half of the other.
    expect(at(2.6 + lead_s + 1.2)[1]).toEqual({ wind: 1, nip: expect.closeTo(0.75, 12), push: 0 });
    const pushing = at(2.6 + lead_s + 1.6 + 0.4);
    expect(pushing[1]).toMatchObject({ wind: 1, nip: 1 });
    expect(pushing[1]!.push).toBeCloseTo(0.5, 12);
    expect(pushing[2]).toEqual({ wind: 0, snip: 0, trim: 0 });
    // The thread's turns on and the scissors half way through what they do, and then its loose end half gone.
    expect(at(nymphs.parts[2]!.end_s - 0.8 - 0.5)[2]).toEqual({ wind: 1, snip: expect.closeTo(0.5, 12), trim: 0 });
    expect(at(nymphs.parts[2]!.end_s - 0.4)[2]).toEqual({ wind: 1, snip: 1, trim: expect.closeTo(0.5, 12) });
    // The tail half way down on the hook, with none of its turns on, then half of the turns that bind it, then its butts half lifted, with the scissors half way through what they do, and half gone.
    const laying = at(nymphs.parts[3]!.start_s + 0.6);
    expect(laying.slice(0, 3)).toEqual([{ slide: 1 }, { wind: 1, nip: 1, push: 1 }, { wind: 1, snip: 1, trim: 1 }]);
    expect(laying.slice(3)).toEqual([{ ...none, lay: expect.closeTo(0.5, 12) }, ...body]);
    const inTail = (time_s: number) => at(nymphs.parts[3]!.start_s + time_s).slice(3);
    expect(inTail(1.2 + 2.99)).toEqual([{ ...none, lay: 1, wind: expect.closeTo(0.5, 6) }, ...body]);
    expect(inTail(1.2 + 5.98 + 0.3)).toEqual([{ ...tied, lift: expect.closeTo(0.5, 6), snip: 0, trim: 0 }, ...body]);
    expect(inTail(1.2 + 5.98 + 0.6 + 0.5)).toEqual([{ ...tied, snip: expect.closeTo(0.5, 6), trim: 0 }, ...body]);
    expect(inTail(1.2 + 5.98 + 0.6 + 1 + 0.4)).toEqual([{ ...tied, trim: expect.closeTo(0.5, 6) }, ...body]);
    // The wire half way up to the hook, and then with half of the thread on that binds it.
    expect(at(nymphs.parts[4]!.start_s + 0.6).slice(3)).toEqual([tied, { bring: expect.closeTo(0.5, 12), wind: 0 }, ...body.slice(1)]);
    expect(at(nymphs.parts[4]!.start_s + 1.2 + 19 / 10).slice(4)).toEqual([{ bring: 1, wind: expect.closeTo(0.5, 9) }, ...body.slice(1)]);
    // The abdomen in each of its nine stretches: half laid on, two of its ten turns bound, half of the thread taken ahead, its free end half taken up,
    // a quarter of it wound, two of the three turns on that tie it off, its ends half lifted, the scissors half way through what they do, and the ends half gone. Then the rib with its wire half taken, with half of it wound, with
    // two of the turns on that tie it off, and with the rest a third of the way to be broken off. And half way through the thorax, with the bunch tied in before it.
    const inBody = (time_s: number) => at(nymphs.parts[5]!.start_s + time_s).slice(4);
    expect(at(nymphs.parts[5]!.start_s + 0.6).slice(0, 4)).toEqual([{ slide: 1 }, { wind: 1, nip: 1, push: 1 }, { wind: 1, snip: 1, trim: 1 }, tied]);
    expect(inBody(0.6)).toEqual([{ bring: 1, wind: 1 }, { ...bare, lay: expect.closeTo(0.5, 12) }, ...ribbed]);
    expect(inBody(1.2 + 0.4)).toEqual([{ bring: 1, wind: 1 }, { ...bare, lay: 1, bind: expect.closeTo(0.2, 12) }, ...ribbed]);
    expect(inBody(3.2 + 0.6)).toEqual([{ bring: 1, wind: 1 }, { ...bare, lay: 1, bind: 1, lead: expect.closeTo(0.5, 12) }, ...ribbed]);
    expect(inBody(4.4 + 0.3)).toEqual([{ bring: 1, wind: 1 }, { ...bare, lay: 1, bind: 1, lead: 1, take: expect.closeTo(0.5, 12) }, ...ribbed]);
    expect(inBody(5 + 1.35)).toEqual([{ bring: 1, wind: 1 }, { ...done, grow: expect.closeTo(1 / 4, 12), tie: 0, lift: 0, snip: 0, trim: 0 }, ...ribbed]);
    expect(inBody(10.4 + 1.2)).toEqual([{ bring: 1, wind: 1 }, { ...done, tie: expect.closeTo(2 / 3, 12), lift: 0, snip: 0, trim: 0 }, ...ribbed]);
    expect(inBody(12.2 + 0.3)).toEqual([{ bring: 1, wind: 1 }, { ...done, lift: expect.closeTo(0.5, 12), snip: 0, trim: 0 }, ...ribbed]);
    expect(inBody(12.8 + 0.5)).toEqual([{ bring: 1, wind: 1 }, { ...done, snip: expect.closeTo(0.5, 12), trim: 0 }, ...ribbed]);
    expect(inBody(13.8 + 0.4)).toEqual([{ bring: 1, wind: 1 }, { ...done, trim: expect.closeTo(0.5, 12) }, ...ribbed]);
    const rib_s = nymphs.parts[6]!.start_s;
    expect(at(rib_s + 0.6).slice(5)).toEqual([done, { take: expect.closeTo(0.5, 12), wind: 0, tie: 0, break: 0 }, ...later]);
    expect(at(rib_s + 1.2 + 1.5).slice(5)).toEqual([done, { take: 1, wind: expect.closeTo(0.5, 12), tie: 0, break: 0 }, ...later]);
    expect(at(rib_s + 4.2 + 1.2).slice(5)).toEqual([done, { take: 1, wind: 1, tie: expect.closeTo(2 / 3, 12), break: 0 }, ...later]);
    // At an even pace: the circles grow by themselves.
    expect(at(rib_s + 6 + 0.6).slice(5)).toEqual([done, { take: 1, wind: 1, tie: 1, break: expect.closeTo(1 / 3, 12) }, ...later]);
    const before = [{ bring: 1, wind: 1 }, done, { take: 1, wind: 1, tie: 1, break: 1 }, { wind: 1 }, { lay: 1, wind: 1 }];
    // Between the rib and that bunch the base for the thorax, half wound.
    const half_s = totalTurnsOf(nymphSteps[7]) / 10;
    expect(at(nymphs.parts[7]!.start_s + half_s).slice(4)).toEqual([...before.slice(0, 3), { wind: expect.closeTo(0.5, 9) }, ...later.slice(1)]);
    // The thorax's herls are a rope: half of the loop drawn out, then half of the thread led on, then half of the rope twisted, and then half of that wound.
    const inThorax = (time_s: number) => at(nymphs.parts[9]!.start_s + time_s).slice(4);
    const rope = { ...untwisted, lay: 1, bind: 1 };
    expect(inThorax(3 + 0.9)).toEqual([...before, { ...rope, loop: expect.closeTo(0.5, 9) }, ...later.slice(3)]);
    expect(inThorax(4.8 + 0.3)).toEqual([...before, { ...rope, loop: 1, lead: expect.closeTo(0.5, 9) }, ...later.slice(3)]);
    expect(inThorax(5.4 + 0.7)).toEqual([...before, { ...rope, loop: 1, lead: 1, twist: expect.closeTo(0.5, 9) }, ...later.slice(3)]);
    expect(inThorax(7.4 + 1.2)).toEqual([...before, { ...twisted, grow: expect.closeTo(0.5, 6), tie: 0, lift: 0, snip: 0, trim: 0 }, ...later.slice(3)]);
    // The wing case half way through each of its eight moves, with those before it done.
    const wing_s = nymphs.parts[10]!.start_s;
    const moves = ["part", "fold", "set", "tie", "lift", "snip", "trim", "wind"] as const;
    [0.5, 1 + 0.75, 2.5 + 0.5, 3.5 + 0.6, 4.7 + 0.3, 5.3 + 0.5, 6.3 + 0.4, 7.1 + 0.6].forEach((time_s, i) => {
      const now = { ...folded(0), ...Object.fromEntries(moves.slice(0, i).map((move) => [move, 1])), [moves[i]!]: expect.closeTo(0.5, 9) };
      expect(at(wing_s + time_s).slice(4), moves[i]).toEqual([...before, twisted, now, ...later.slice(4)]);
    });
    // The whip finish with one of its four turns on.
    expect(at(nymphs.parts[11]!.start_s + 1 / 1.5).slice(4)).toEqual([...before, twisted, folded(1), { wind: expect.closeTo(0.25, 12) }, { touch: 0, spread: 0 }]);
    // The drop of cement half way to it, and then half spread.
    const cement_s = nymphs.parts[12]!.start_s;
    expect(at(cement_s + 0.6).slice(11)).toEqual([{ wind: 1 }, { touch: expect.closeTo(0.5, 12), spread: 0 }]);
    expect(at(cement_s + 1.2 + 0.9).slice(11)).toEqual([{ wind: 1 }, { touch: 1, spread: expect.closeTo(0.5, 12) }]);
    expect(revealAt(nymphs, 1)).toEqual([{ slide: 1 }, { wind: 1, nip: 1, push: 1 }, { wind: 1, snip: 1, trim: 1 }, tied, ...before, twisted, folded(1), { wind: 1 }, { touch: 1, spread: 1 }]);
  });

  it("a slide, a push, a tail laid on, a wire brought or taken up, a fold, tips being set and a drop brought and spreading start and stop gently, and winding, growing and tying down go at an even pace", () => {
    const one = partsOf([slideOn()]);
    const slid = (share: number) => revealAt(one, share)[0]!.slide!;
    expect([slid(0), slid(0.5), slid(1)]).toEqual([0, 0.5, 1]);
    for (let i = 1; i <= 100; i++) expect(slid(i / 100)).toBeGreaterThan(slid((i - 1) / 100));
    // The same going in as coming out, and slowest at the ends.
    for (const share of [0.1, 0.25, 0.4]) expect(slid(share) + slid(1 - share)).toBeCloseTo(1, 12);
    expect(slid(0.05)).toBeLessThan(0.01);
    // One curve and no other: 3 share^2 - 2 share^3, so one and a half times the even pace halfway.
    expect(slid(0.25)).toBeCloseTo(0.15625, 12);
    expect((slid(0.501) - slid(0.499)) / 0.002).toBeCloseTo(1.5, 5);
    const pushed = partsOf([pushIn()]);
    expect(revealAt(pushed, 0.25)[0]!.push).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([layOn()]), 0.25)[0]!.lay).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([bringUnder()]), 0.25)[0]!.bring).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([takeUp()]), 0.25)[0]!.take).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([foldOver()]), 0.25)[0]!.fold).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([setTips()]), 0.25)[0]!.set).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([touchOn()]), 0.25)[0]!.touch).toBeCloseTo(0.15625, 12);
    expect(revealAt(partsOf([spreadOver()]), 0.25)[0]!.spread).toBeCloseTo(0.15625, 12);
    for (const share of [0.01, 0.3, 0.77]) expect(revealAt(partsOf([tieDown(2)]), share)[0]!.tie).toBeCloseTo(share, 12);
    const wound = partsOf([windOn(12.5, 3)]);
    for (const share of [0.01, 0.3, 0.77]) expect(revealAt(wound, share)[0]!.wind).toBeCloseTo(share, 12);
    const grown = partsOf([growOn(6)]);
    expect(grown.total_s).toBeCloseTo(3.6, 12);
    for (const share of [0.01, 0.3, 0.77]) expect(revealAt(grown, share)[0]!.grow).toBeCloseTo(share, 12);
  });

  it.each(TIMELINES)("$name: every share only grows, from exactly 0 to exactly 1", ({ timeline }) => {
    let before = revealAt(timeline, 0).map((reveal) => Object.values(reveal));
    expect(before.flat().every((share) => Object.is(share, 0))).toBe(true);
    for (let i = 1; i <= 2000; i++) {
      const now = revealAt(timeline, i / 2000).map((reveal) => Object.values(reveal));
      now.flat().forEach((share, k) => expect(share).toBeGreaterThanOrEqual(before.flat()[k]!));
      before = now;
    }
    expect(before.flat().every((share) => share === 1)).toBe(true);
  });

  it("a part at 0 has nothing on, and one that has begun has", () => {
    expect(isOn({ slide: 0 })).toBe(false);
    expect(isOn({ wind: 0, push: 0 })).toBe(false);
    expect(isOn({ slide: 1e-6 })).toBe(true);
    expect(isOn({ wind: 0.4, push: 0 })).toBe(true);
    expect([isOn({ grow: 0 }), isOn({ grow: 1e-6 })]).toEqual([false, true]);
    expect([isOn({ fold: 0, tie: 0, set: 0 }), isOn({ fold: 1e-6, tie: 0, set: 0 })]).toEqual([false, true]);
    /** The nymph's thirteen parts, the first so many of them on. */
    const first = (count: number) => nymphs.parts.map((_, i) => i < count);
    expect(nymphs.parts).toHaveLength(13);
    expect(revealAt(nymphs, 0).map(isOn)).toEqual(first(0));
    expect(revealAt(nymphs, startOf(nymphs, 1)).map(isOn)).toEqual(first(1));
    expect(revealAt(nymphs, startOf(nymphs, 1) + 1e-4).map(isOn)).toEqual(first(2));
    expect(revealAt(nymphs, startOf(nymphs, 5)).map(isOn)).toEqual(first(5));
    expect(revealAt(nymphs, startOf(nymphs, 9)).map(isOn)).toEqual(first(9));
    expect(revealAt(nymphs, startOf(nymphs, 10)).map(isOn)).toEqual(first(10));
    expect(revealAt(nymphs, startOf(nymphs, 11)).map(isOn)).toEqual(first(11));
    expect(revealAt(nymphs, startOf(nymphs, 12)).map(isOn)).toEqual(first(12));
  });

  it("two threads, one after another in the order given, each take their time by their turns", () => {
    const timeline = partsOf([windOn(30, 5)], [windOn(10, 5)]);
    const at = (time_s: number) => revealAt(timeline, progressAt(timeline, time_s)).map(({ wind }) => wind!);
    expect(at(0)).toEqual([0, 0]);
    expect(at(3)).toEqual([expect.closeTo(0.5, 12), 0]);
    expect(at(6)).toEqual([1, 0]);
    expect(at(6.6 + 1)).toEqual([1, expect.closeTo(0.5, 12)]);
    expect(at(8.6)).toEqual([1, 1]);
  });

  it("every share is kept from 0 to 1, whatever the progress, and never -0", () => {
    const timeline = partsOf([windOn(3, 5)], [windOn(4, 5)]);
    for (const progress of [-0.2, -0, Number.NaN]) {
      for (const { wind } of revealAt(timeline, progress)) expect(Object.is(wind, 0), `progress ${progress}`).toBe(true);
    }
    expect(revealAt(timeline, 1.5)).toEqual([{ wind: 1 }, { wind: 1 }]);
  });

  it("a wrap with no turns is on as soon as it is reached, and the rest wait for their own time", () => {
    const between = partsOf([windOn(2, 5)], [windOn(0, 5)], [windOn(2, 5)]);
    const at = (time_s: number) => revealAt(between, progressAt(between, time_s)).map(({ wind }) => wind!);
    expect(at(0.2)).toEqual([expect.closeTo(0.5, 12), 0, 0]);
    expect(at(0.4)).toEqual([1, 0, 0]);
    expect(at(0.4 + PAUSE_S)).toEqual([1, 1, 0]);
    for (const progress of [0, -0.2]) expect(revealAt(partsOf([windOn(0, 5)], [windOn(3, 5)]), progress)).toEqual([{ wind: 1 }, { wind: 0 }]);
    // With nothing at all to wait for, it is on from the start.
    expect(revealAt(partsOf([windOn(0, 5)]), 0.5)).toEqual([{ wind: 1 }]);
  });

  it("a stretch that takes no time is done as soon as it is reached, and at the end of all", () => {
    const none: Stretch = { move: "push", duration_s: 0, eased: true, turns: 0 };
    const timeline = partsOf([windOn(10, 5), none], [slideOn()], [none]);
    expect(revealAt(timeline, progressAt(timeline, 1.9))[0]).toEqual({ wind: expect.closeTo(0.95, 12), push: 0 });
    expect(revealAt(timeline, endOf(timeline, 0))[0]).toEqual({ wind: 1, push: 1 });
    expect(revealAt(timeline, 1)).toEqual([{ wind: 1, push: 1 }, { slide: 1 }, { push: 1 }]);
  });
});

describe("how far the fly is turned toward the tier", () => {
  const turnedIn_s = (timeline: Timeline, time_s: number): number => turnedAt(timeline, revealAt(timeline, progressAt(timeline, time_s)));
  const wing = nymphs.parts[10]!;

  it("is not at all but in the step that folds a wing case from butts, where the tips are parted, the case folded, the legs set and all tied down, and it is turned back before the ends are cut", () => {
    for (let i = 0; i <= 2000; i++) {
      const time_s = (nymphs.total_s * i) / 2000;
      const turned = turnedIn_s(nymphs, time_s);
      expect(turned).toBeGreaterThanOrEqual(0);
      expect(turned).toBeLessThanOrEqual(TURNED_DEG);
      if (time_s <= wing.start_s || time_s >= wing.start_s + 5.3) expect(turned, `${time_s} s`).toBe(0);
    }
    // All the way round after three fifths of the time that the tips take to go to their sides, and still there as they are, and until the last turn is on.
    expect(TURNED_DEG).toBe(40);
    const parted = (share: number) => nymphs.parts[10]!.start_s + share * PART_S;
    expect(turnedIn_s(nymphs, parted(0.2))).toBeGreaterThan(0);
    expect(turnedIn_s(nymphs, parted(0.2))).toBeLessThan(40);
    for (const time_s of [0.7, 1, 1.75, 2.5, 3, 3.5, 4.7]) expect(turnedIn_s(nymphs, wing.start_s + time_s), `${time_s} s`).toBe(40);
    expect(turnedIn_s(nymphs, wing.start_s + 4.7 + LIFT_S / 2)).toBeCloseTo(20, 9);
  });

  it("is not at all at the beginning and the end of any step, so that a step begins as it is, repeats as it began, and stands straight for whom motion is reduced", () => {
    for (const { timeline } of TIMELINES) for (const { start_s, end_s } of timeline.parts) for (const time_s of [start_s, end_s, end_s + PAUSE_S / 2]) expect(turnedIn_s(timeline, time_s)).toBe(0);
    let state = initialPlay(true);
    for (let i = 0; i < 13; i++) {
      state = nextPlay(state, { type: "step", way: -1, timeline: nymphs, reducedMotion: true });
      expect(turnedAt(nymphs, revealAt(nymphs, state.progress)), `${i}`).toBe(0);
    }
  });

  it("goes on without a jump: at a sixtieth of a second never by more than 3 degrees, and gently from and to where it stands still", () => {
    let before = 0;
    let most = 0;
    for (let time_s = wing.start_s; time_s <= wing.end_s; time_s += 1 / 60) {
      const now = turnedIn_s(nymphs, time_s);
      most = Math.max(most, Math.abs(now - before));
      before = now;
    }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThan(3);
    const turning = { from_deg: 10, to_deg: 50, by: 0.5 };
    expect([0, 0.25, 0.5, 1].map((share) => turnedIn(turning, share))).toEqual([10, 30, 50, 50]);
    expect(turnedIn(turning, 0.02)).toBeLessThan(10.3);
  });

  it("is not at all for a wing case that is folded from tips", () => {
    const timeline = timelineOf(outcomesOf(fromTips(nymph)));
    for (let i = 0; i <= 500; i++) expect(turnedAt(timeline, revealAt(timeline, i / 500))).toBe(0);
  });
});

describe("which step is going on", () => {
  it.each(TIMELINES)("$name: at every boundary, the step before it until the pause is over, and the next from there", ({ timeline }) => {
    timeline.parts.forEach((part, i) => {
      const start = startOf(timeline, i);
      expect(whereAt(timeline, start)).toMatchObject({ part: i, step: part.step, share: 0, turn: 0 });
      expect(isOn(revealAt(timeline, start)[i]!), `part ${i} at its start`).toBe(false);
      const end = whereAt(timeline, endOf(timeline, i))!;
      expect(end).toMatchObject({ part: i, step: part.step, share: 1 });
      expect(end.turn).toBe(end.turns);
      expect(Object.values(revealAt(timeline, endOf(timeline, i))[i]!).every((share) => share === 1), `part ${i} at its end`).toBe(true);
      if (i === 0) return;
      // The pause belongs to the step before it, to its last moment.
      expect(part.start_s - timeline.parts[i - 1]!.end_s).toBeCloseTo(PAUSE_S, 12);
      for (const early_s of [PAUSE_S / 2, 1e-6]) {
        const waiting = whereAt(timeline, progressAt(timeline, part.start_s - early_s))!;
        expect(waiting).toMatchObject({ part: i - 1, share: 1 });
        expect(waiting.turn).toBe(waiting.turns);
      }
    });
    expect(whereAt(timeline, 0)).toMatchObject({ part: 0, share: 0, turn: 0 });
    expect(whereAt(timeline, 1)).toMatchObject({ part: timeline.parts.length - 1, share: 1 });
  });

  it("counts a wrap's turns as it winds, all of them while a coil's ends are nipped off and it is pushed, those that tie a body in, that are taken ahead under it, that it makes and that tie it off, a wing case's as it is tied down and after it, and none for a slide, a tail laid on, a wire brought, a free end taken up or trimmed, or a fold", () => {
    const at = (time_s: number) => whereAt(nymphs, progressAt(nymphs, time_s))!;
    expect(at(1)).toEqual({ part: 0, step: 0, share: expect.closeTo(0.5, 12), turn: 0, turns: 0, move: "slide", moved: expect.closeTo(0.5, 12) });
    // The lead makes 10.13 turns: 11 are begun.
    expect(at(2.6 + 0.1)).toMatchObject({ step: 1, turn: 1, turns: 11 });
    expect(at(2.6 + 1.5)).toMatchObject({ step: 1, turn: 5, turns: 11 });
    expect(at(nymphs.parts[1]!.end_s - 0.8 - 0.4)).toMatchObject({ step: 1, turn: 11, turns: 11, move: "nip" });
    expect(at(nymphs.parts[1]!.end_s - 0.4)).toMatchObject({ step: 1, turn: 11, turns: 11, move: "push" });
    expect(at(nymphs.parts[2]!.start_s + 1.1)).toMatchObject({ step: 2, turn: 6, turns: 7, move: "wind" });
    expect(at(nymphs.parts[2]!.end_s - 0.8 - 0.5)).toMatchObject({ step: 2, turn: 7, turns: 7, move: "snip" });
    expect(at(nymphs.parts[2]!.end_s - 0.4)).toMatchObject({ step: 2, turn: 7, turns: 7, move: "trim" });
    expect(at(nymphs.parts[3]!.start_s + 0.6)).toMatchObject({ part: 3, step: 3, turn: 0, turns: 30, move: "lay" });
    expect(at(nymphs.parts[3]!.start_s + 1.2 + 0.5)).toMatchObject({ part: 3, step: 3, turn: 3, turns: 30 });
    expect(at(nymphs.parts[3]!.end_s - 1.8 - 0.3)).toMatchObject({ part: 3, step: 3, turn: 30, turns: 30, move: "lift" });
    expect(at(nymphs.parts[3]!.end_s - 0.8 - 0.5)).toMatchObject({ part: 3, step: 3, turn: 30, turns: 30, move: "snip" });
    expect(at(nymphs.parts[3]!.end_s - 0.3)).toMatchObject({ part: 3, step: 3, turn: 30, turns: 30, move: "trim" });
    // The wire's thread, and then its own six turns, two a second.
    expect(at(nymphs.parts[4]!.start_s + 0.6)).toMatchObject({ part: 4, step: 4, turn: 0, turns: 19, move: "bring" });
    expect(at(nymphs.parts[4]!.start_s + 1.2 + 0.5)).toMatchObject({ part: 4, step: 4, turn: 3, turns: 19, move: "wind" });
    expect(at(nymphs.parts[6]!.start_s + 0.6)).toMatchObject({ part: 6, step: 6, turn: 0, turns: 6, move: "take" });
    expect(at(nymphs.parts[6]!.start_s + 1.2 + 1.2)).toMatchObject({ part: 6, step: 6, turn: 3, turns: 6, move: "wind" });
    // Step 6 of the pattern, a body: the turns of each stretch are counted from the first of them, and not on from those before it.
    const inBody = (time_s: number) => at(nymphs.parts[5]!.start_s + time_s);
    expect(inBody(0.6)).toMatchObject({ part: 5, step: 5, turn: 0, turns: 10, move: "lay" });
    expect(inBody(1.2 + 0.5)).toMatchObject({ part: 5, turn: 3, turns: 10, move: "bind" });
    expect(inBody(3.2)).toMatchObject({ part: 5, turn: 10, turns: 10, move: "bind" });
    expect(inBody(3.2 + 0.5)).toMatchObject({ part: 5, turn: 3, turns: 6, move: "lead" });
    // Its free end is taken up for the turns that it then makes, 0.6 s to a turn.
    expect(inBody(4.4 + 0.3)).toMatchObject({ part: 5, turn: 0, turns: 9, move: "take" });
    expect(inBody(5 + 0.1)).toMatchObject({ part: 5, turn: 1, turns: 9, move: "grow" });
    expect(inBody(5 + 1.3)).toMatchObject({ part: 5, turn: 3, turns: 9, move: "grow" });
    expect(inBody(10.4)).toMatchObject({ part: 5, turn: 9, turns: 9, move: "grow" });
    expect(inBody(10.4 + 0.1)).toMatchObject({ part: 5, turn: 1, turns: 3, move: "tie" });
    // Lifted, cut and trimmed, none are to come, and those that tied it off are all on.
    expect(inBody(12.2 + 0.3)).toMatchObject({ part: 5, turn: 3, turns: 3, move: "lift" });
    expect(inBody(12.8 + 0.5)).toMatchObject({ part: 5, turn: 3, turns: 3, move: "snip" });
    expect(inBody(13.8 + 0.4)).toMatchObject({ part: 5, turn: 3, turns: 3, move: "trim" });
    expect(at(nymphs.parts[5]!.end_s)).toMatchObject({ part: 5, turn: 3, turns: 3, move: "trim" });
    // Step 8, the base for the thorax. Then step 9, and step 10, the other body, whose thread has three turns to go. While its loop is drawn out the turns are those that go over that next, and while it is twisted those that the rope makes.
    expect(at(nymphs.parts[7]!.start_s + 0.5)).toMatchObject({ part: 7, step: 7, turn: 3, turns: 32, move: "wind" });
    expect(at(nymphs.parts[8]!.start_s + 0.6)).toMatchObject({ part: 8, step: 8, turn: 0, turns: 23, move: "lay" });
    expect(at(nymphs.parts[8]!.start_s + 1.2 + 0.5)).toMatchObject({ part: 8, step: 8, turn: 3, turns: 23 });
    expect(at(nymphs.parts[9]!.start_s + 1.2 + 1.1)).toMatchObject({ part: 9, step: 9, turn: 6, turns: 9, move: "bind" });
    expect(at(nymphs.parts[9]!.start_s + 3 + 0.9)).toMatchObject({ part: 9, step: 9, turn: 0, turns: 3, move: "loop" });
    expect(at(nymphs.parts[9]!.start_s + 4.8 + 0.1)).toMatchObject({ part: 9, step: 9, turn: 1, turns: 3, move: "lead" });
    expect(at(nymphs.parts[9]!.start_s + 5.4 + 0.7)).toMatchObject({ part: 9, step: 9, turn: 0, turns: 4, move: "twist" });
    expect(at(nymphs.parts[9]!.start_s + 7.4 + 1.3)).toMatchObject({ part: 9, step: 9, turn: 3, turns: 4, move: "grow" });
    expect(at(nymphs.parts[9]!.start_s + 9.8 + 1)).toMatchObject({ part: 9, step: 9, turn: 2, turns: 3, move: "tie" });
    // Step 11, the wing case: two turns, 0.6 s each, once it is folded over and its legs are set, and two more against the stubs, counted from the first again.
    const wing_s = nymphs.parts[10]!.start_s;
    expect(at(wing_s + 0.5)).toMatchObject({ part: 10, step: 10, turn: 0, turns: 2, move: "part" });
    expect(at(wing_s + 1 + 0.75)).toMatchObject({ part: 10, step: 10, turn: 0, turns: 2, move: "fold" });
    expect(at(wing_s + 2.5 + 0.5)).toMatchObject({ part: 10, step: 10, turn: 0, turns: 2, move: "set" });
    expect(at(wing_s + 3.5 + 0.1)).toMatchObject({ part: 10, step: 10, turn: 1, turns: 2, move: "tie" });
    expect(at(wing_s + 3.5 + 0.8)).toMatchObject({ part: 10, step: 10, turn: 2, turns: 2, move: "tie" });
    expect(at(wing_s + 7.1 + 0.1)).toMatchObject({ part: 10, step: 10, turn: 1, turns: 2, move: "wind" });
    expect(at(wing_s + 7.1 + 0.8)).toMatchObject({ part: 10, step: 10, turn: 2, turns: 2, move: "wind" });
    // The whip finish, two turns and a bit.
    expect(at(nymphs.parts[11]!.start_s + 1.4)).toMatchObject({ part: 11, step: 11, turn: 3, turns: 4, move: "wind" });
  });

  it("says which move is going on and how far it has gone, and during a pause the last one made", () => {
    const at = (time_s: number) => whereAt(nymphs, progressAt(nymphs, time_s))!;
    const [bead, lead, thread, tail, wire, abdomen, rib, base, bunch, thorax, wing, whip, cement] = nymphs.parts as [Part, Part, Part, Part, Part, Part, Part, Part, Part, Part, Part, Part, Part];
    expect(at(0)).toMatchObject({ step: 0, move: "slide", moved: 0 });
    // As far as the bead has moved, which is less than the time it has taken: it starts gently.
    expect(at(0.5)).toMatchObject({ move: "slide", moved: revealAt(nymphs, progressAt(nymphs, 0.5))[0]!.slide });
    expect(at(0.5).moved).toBeLessThan(0.2);
    expect(at(bead.end_s + 0.3)).toMatchObject({ step: 0, move: "slide", moved: 1 });
    expect(at(lead.start_s)).toMatchObject({ step: 1, move: "wind", moved: 0 });
    // Wound to the end with its ends still on, it is still the winding, and all of it is done.
    expect(at(lead.end_s - PUSH_S - NIP_S)).toMatchObject({ step: 1, move: "wind", moved: 1 });
    expect(at(lead.end_s - PUSH_S - NIP_S / 4)).toMatchObject({ step: 1, move: "nip", moved: expect.closeTo(0.75, 12) });
    expect(at(lead.end_s - PUSH_S)).toMatchObject({ step: 1, move: "nip", moved: 1 });
    expect(at(lead.end_s - PUSH_S / 2).move).toBe("push");
    expect(at(lead.end_s - PUSH_S / 2).moved).toBeCloseTo(0.5, 12);
    expect(at(lead.end_s + 0.3)).toMatchObject({ step: 1, move: "push", moved: 1 });
    expect(at(thread.start_s + 0.01).move).toBe("wind");
    expect(at(thread.end_s - TRIM_S / 2)).toMatchObject({ step: 2, move: "trim", moved: expect.closeTo(0.5, 12) });
    expect(at(thread.end_s + 0.3)).toMatchObject({ step: 2, move: "trim", moved: 1 });
    expect(at(tail.start_s)).toMatchObject({ step: 3, move: "lay", moved: 0 });
    expect(at(tail.start_s + 0.6).moved).toBeCloseTo(0.5, 12);
    // On the hook and not yet pinned, it is still the laying, and all of it is done.
    expect(at(tail.start_s + 1.2)).toMatchObject({ step: 3, move: "lay", moved: 1 });
    expect(at(tail.start_s + 1.21)).toMatchObject({ step: 3, move: "wind" });
    expect(at(tail.end_s - TRIM_S - SNIP_S - LIFT_S / 2)).toMatchObject({ step: 3, move: "lift", moved: expect.closeTo(0.5, 12) });
    expect(at(tail.end_s - TRIM_S / 2)).toMatchObject({ step: 3, move: "trim", moved: expect.closeTo(0.5, 12) });
    expect(at(tail.end_s + 0.3)).toMatchObject({ step: 3, move: "trim", moved: 1 });
    // The wire too: brought to its place, and then bound.
    expect(at(wire.start_s + 0.6)).toMatchObject({ step: 4, move: "bring", moved: expect.closeTo(0.5, 12) });
    expect(at(wire.start_s + BRING_S)).toMatchObject({ step: 4, move: "bring", moved: 1 });
    expect(at(wire.end_s + 0.3)).toMatchObject({ step: 4, move: "wind", moved: 1 });
    // A body's nine, a quarter of the way into each and at its end, where it is still that one, and all of it is done.
    expect(at(abdomen.start_s)).toMatchObject({ step: 5, move: "lay", moved: 0 });
    let from_s = abdomen.start_s;
    for (const [move, time_s] of [["bind", 2], ["lead", 1.2], ["take", TAKE_S], ["grow", 5.4], ["tie", 1.8], ["lift", LIFT_S], ["snip", SNIP_S], ["trim", TRIM_S]] as const) {
      if (move === "bind") from_s += LAY_S;
      // What starts and stops gently has gone less far at a quarter of its time.
      const gone = move === "take" || move === "lift" || move === "trim" ? 0.25 * 0.25 * (3 - 2 * 0.25) : 0.25;
      expect(at(from_s + time_s / 4), move).toMatchObject({ step: 5, move, moved: expect.closeTo(gone, 9) });
      from_s += time_s;
      if (move !== "trim") expect(at(from_s), move).toMatchObject({ step: 5, move, moved: expect.closeTo(1, 9) });
    }
    expect(from_s).toBeCloseTo(abdomen.end_s, 9);
    expect(at(abdomen.end_s + 0.3)).toMatchObject({ step: 5, move: "trim", moved: 1 });
    expect(at(rib.start_s + 0.6)).toMatchObject({ step: 6, move: "take", moved: expect.closeTo(0.5, 12) });
    expect(at(rib.start_s + TAKE_WIRE_S + 0.75)).toMatchObject({ step: 6, move: "wind", moved: expect.closeTo(0.25, 12) });
    expect(at(rib.start_s + TAKE_WIRE_S + 3 + 0.9)).toMatchObject({ step: 6, move: "tie", moved: expect.closeTo(0.5, 12), turn: 2, turns: 3 });
    expect(at(rib.end_s - 0.9)).toMatchObject({ step: 6, move: "break", moved: expect.closeTo(0.5, 12) });
    expect(at(rib.end_s + 0.3)).toMatchObject({ step: 6, move: "break", moved: 1 });
    expect(at(base.start_s)).toMatchObject({ step: 7, move: "wind", moved: 0 });
    expect(at(base.end_s + 0.3)).toMatchObject({ step: 7, move: "wind", moved: 1 });
    expect(at(bunch.start_s + 0.6)).toMatchObject({ step: 8, move: "lay" });
    expect(at(bunch.end_s + 0.3)).toMatchObject({ step: 8, move: "wind", moved: 1 });
    expect(at(thorax.start_s)).toMatchObject({ step: 9, move: "lay", moved: 0 });
    // The wing case's eight moves, each done before the next begins.
    expect(at(wing.start_s)).toMatchObject({ step: 10, move: "part", moved: 0 });
    let begins_s = wing.start_s;
    for (const [move, time_s] of [["part", PART_S], ["fold", FOLD_S], ["set", SET_S], ["tie", 1.2], ["lift", LIFT_S], ["snip", SNIP_S], ["trim", TRIM_S], ["wind", 1.2]] as const) {
      expect(at(begins_s + time_s / 2), move).toMatchObject({ step: 10, move, moved: expect.closeTo(0.5, 9) });
      begins_s += time_s;
      expect(at(begins_s), move).toMatchObject({ step: 10, move, moved: expect.closeTo(1, 9) });
    }
    expect(begins_s).toBeCloseTo(wing.end_s, 9);
    expect(at(wing.end_s + 0.3)).toMatchObject({ step: 10, move: "wind", moved: 1 });
    expect(at(whip.start_s)).toMatchObject({ step: 11, move: "wind", moved: 0 });
    expect(at(whip.end_s + 0.3)).toMatchObject({ step: 11, move: "wind", moved: 1 });
    // The drop has touched the thread before it begins to spread.
    expect(at(cement.start_s)).toMatchObject({ step: 12, move: "touch", moved: 0 });
    expect(at(cement.start_s + TOUCH_S)).toMatchObject({ step: 12, move: "touch", moved: 1 });
    expect(at(cement.start_s + TOUCH_S + SPREAD_S / 2)).toMatchObject({ step: 12, move: "spread", moved: expect.closeTo(0.5, 12) });
    expect(whereAt(nymphs, 1)).toMatchObject({ step: 12, move: "spread", moved: 1 });
  });

  it("counts the turns of the move going on alone, and while none goes round, those of the next one that does, or else of the last that did", () => {
    const timeline = partsOf([layOn(), growOn(4), pushIn(), tieDown(3), setTips()], [slideOn(), pushIn()]);
    const [part, still] = timeline.parts as [Part, Part];
    const said = (time_s: number) => {
      const { move, turn, turns } = whereAt(timeline, progressAt(timeline, time_s))!;
      return [move, turn, turns];
    };
    const [laid, grown, pushed, tied] = [1.2, 1.2 + 2.4, 1.2 + 2.4 + 0.8, 1.2 + 2.4 + 0.8 + 1.8].map((s) => part.start_s + s) as [number, number, number, number];
    expect(said(part.start_s)).toEqual(["lay", 0, 4]);
    expect(said(laid)).toEqual(["lay", 0, 4]);
    expect(said(laid + 0.7)).toEqual(["grow", 2, 4]);
    expect(said(grown)).toEqual(["grow", 4, 4]);
    expect(said(grown + 0.4)).toEqual(["push", 0, 3]);
    expect(said(pushed + 0.8)).toEqual(["tie", 2, 3]);
    expect(said(tied)).toEqual(["tie", 3, 3]);
    expect(said(tied + 0.5)).toEqual(["set", 3, 3]);
    expect(said(part.end_s + 0.3)).toEqual(["set", 3, 3]);
    expect(said(still.start_s + 1)).toEqual(["slide", 0, 0]);
  });

  it("gives the step's index in the pattern, which is not the part's when a step before it is not drawn", () => {
    const timeline = inTurn([
      { step: 2, stretches: [slideOn()] },
      { step: 5, stretches: [slideOn()] },
    ]);
    expect(whereAt(timeline, 0)).toMatchObject({ part: 0, step: 2 });
    expect(whereAt(timeline, 1)).toMatchObject({ part: 1, step: 5 });
  });
});

describe("the first turn of a run of thread, which the bobbin goes round with", () => {
  /** The nymph's steps with what its thread in hand does between their own moves. */
  const handed = timelineOf(nymphSteps, threadsInHand(nymphSteps, buildArmature(armatures[nymph.armature.model]!, nymph.armature.size), materials));
  const stretchesOf = (timeline: Timeline) => timeline.parts.flatMap(({ step, stretches }) => stretches.map((stretch) => [step + 1, stretch] as const));
  const paced = stretchesOf(handed).filter(([, { pace }]) => pace);
  /** When so many turns of a stretch are made, in seconds from its start. */
  const madeBy = ({ pace, duration_s, turns }: Stretch, count: number): number => {
    let time_s = 0;
    while (pace!(time_s / duration_s) * turns < count - 1e-9) time_s += 0.001;
    return time_s;
  };

  it("takes 1 s in the first two steps that are wound so, and 0.5 s in the others, and those after it get to 5 turns a second in half a second", () => {
    expect([FIRST_TURN_S.first, FIRST_TURN_S.after]).toEqual([1, 0.5]);
    expect(paced.map(([step, { move }]) => [step, move])).toEqual([[3, "wind"], [4, "wind"], [5, "wind"], [6, "bind"], [8, "wind"], [9, "wind"], [10, "bind"]]);
    for (const [step, stretch] of paced) {
      const first_s = step < 5 ? 1 : 0.5;
      expect(madeBy(stretch, 1), `step ${step}`).toBeCloseTo(first_s, 2);
      // From there to the end at the thread's own pace: a turn each fifth of a second.
      const { pace, duration_s, turns } = stretch;
      const at = (time_s: number) => pace!(time_s / duration_s) * turns;
      expect(at(first_s + 0.5 + 0.2) - at(first_s + 0.5), `step ${step}`).toBeCloseTo(1, 9);
      expect(at(duration_s) - at(duration_s - 0.2), `step ${step}`).toBeCloseTo(1, 9);
      // And no faster than that on the way.
      for (let time_s = 0; time_s < duration_s - 0.01; time_s += 0.01) expect(at(time_s + 0.01) - at(time_s)).toBeLessThan(0.05 + 1e-9);
    }
  });

  it("is slower by the time alone: a share of a run is made at a later time, never goes back, begins at 0 and ends at 1", () => {
    for (const [step, { pace, turns, duration_s }] of paced) {
      expect([pace!(0), pace!(1)], `step ${step}`).toEqual([0, 1]);
      let before = 0;
      for (let k = 1; k <= 2000; k++) {
        const made = pace!(k / 2000);
        expect(made).toBeGreaterThan(before - 1e-12);
        expect(made).toBeLessThanOrEqual(1);
        // No jump either: at the thread's own pace that is a turn in a fifth of a second.
        expect(made - before).toBeLessThan((5 * duration_s) / 2000 / turns + 1e-9);
        before = made;
      }
    }
  });

  it("is as long in a run of no more than three turns for each of them, at the least, and stays as it is where that is slower by itself", () => {
    const [ten, three, tie] = [windOn(10, 5), windOn(3, 5), tieDown(3)];
    expect(firstSlow(three, 1)).toEqual({ ...three, duration_s: expect.closeTo(1.8, 12) });
    expect(firstSlow(three, 0.5)).toEqual({ ...three, duration_s: expect.closeTo(0.9, 12) });
    expect(firstSlow(tie, 0.5)).toEqual(tie);
    // One turn in a second, 1.5 more as they speed up, and 7.5 at 5 a second. Half as long for the first makes that 1, 1.75 and 7.25.
    expect(firstSlow(ten, 1)).toMatchObject({ turns: 10, duration_s: expect.closeTo(1 + 0.5 + 7.5 / 5, 12), pace: expect.any(Function) });
    expect(firstSlow(ten, 0.5)).toMatchObject({ turns: 10, duration_s: expect.closeTo(0.5 + 0.5 + 7.25 / 5, 12) });
    const slow = windOn(4, 1.5);
    expect(firstSlow(slow, 0.5)).toBe(slow);
  });

  it("is one press of an arrow key all the same, as every other turn is, however long it takes", () => {
    for (const [step, { move, turns }] of paced) {
      const part = handed.parts.find((each) => each.step === step - 1)!;
      const at = part.stretches.findIndex((stretch) => stretch.move === move);
      const from_s = part.stretches.slice(0, at).reduce((sum, { duration_s }) => sum + duration_s, part.start_s);
      let progress = progressAt(handed, from_s);
      const landed: number[] = [];
      const begun = turnOf(1, turns).turns;
      for (let k = 1; k <= begun; k++) {
        progress = notchFrom(handed, progress, 1);
        const now = whereAt(handed, progress)!;
        expect([now.step + 1, now.move, now.turn], `step ${step}, press ${k}`).toEqual([step, move, k]);
        expect(now.moved, `step ${step}, press ${k}`).toBeCloseTo(k / begun, 9);
        landed.push(progress);
      }
      expect(progress).toBeCloseTo(progressAt(handed, from_s + part.stretches[at]!.duration_s), 12);
      // And back over the same places.
      for (let k = begun - 1; k >= 1; k--) {
        progress = notchFrom(handed, progress, -1);
        expect(progress, `step ${step}, back to ${k}`).toBe(landed[k - 1]);
      }
    }
  });

  it("changes nothing for wire, for a body's fibers, for a thread that goes ahead alone, for a whip finish, or for anything that is not wound", () => {
    const own = new Map(stretchesOf(timelineOf(nymphSteps)).map(([step, stretch]) => [`${step} ${stretch.move}`, stretch]));
    const same = stretchesOf(handed).filter(([step, stretch]) => own.has(`${step} ${stretch.move}`) && !stretch.pace && stretch.move !== "snip");
    for (const [step, stretch] of same) expect(stretch, `step ${step}, ${stretch.move}`).toEqual(own.get(`${step} ${stretch.move}`));
    const said = same.map(([step, { move }]) => `${step} ${move}`);
    for (const each of ["2 wind", "2 nip", "6 grow", "6 lead", "7 wind", "7 break", "10 grow", "10 lead", "12 wind"]) expect(said).toContain(each);
    for (const [, stretch] of stretchesOf(handed).filter(([, { move }]) => move === "ahead")) expect(stretch).toMatchObject({ eased: false });
  });
});

describe("one thread alone, as on the Red Frances before its head is wound, plays as it did when the thread was all that played", () => {
  const turns = totalTurnsOf(francesSteps[0]);
  const timeline = timelineOf(francesSteps.slice(0, -1));

  /** The clock the app had before there was a timeline, written out here as it was: it moved by turns. */
  const HELD_S = 1.5;
  const heldBefore = (state: PlayState, dt_s: number): PlayState => {
    const heldFor = state.held_s + dt_s;
    if (heldFor < HELD_S) return playing(1, heldFor);
    return playing(Math.min(1, ((heldFor - HELD_S) * 5) / turns));
  };
  const tickBefore = (state: PlayState, dt_s: number): PlayState => {
    if (state.progress >= 1) return heldBefore(state, dt_s);
    const toEnd_s = ((1 - state.progress) * turns) / 5;
    if (dt_s < toEnd_s) return playing(state.progress + (dt_s * 5) / turns);
    return heldBefore(playing(1), dt_s - toEnd_s);
  };

  it("is one part, from the start to the end, with no gap, at the thread's pace", () => {
    expect(movesOf(timeline)).toEqual([[0, ["wind"]]]);
    expect(timeline.parts[0]).toMatchObject({ start_s: 0, end_s: turns / 5 });
    expect(timeline.total_s).toBe(turns / 5);
  });

  it("the clock gives the same progress and the same hold, frame after frame, through three plays", () => {
    let now = playing(0);
    let then = playing(0);
    let ends = 0;
    // Frames of 1/60 s, and now and then a slower one.
    for (let i = 0; i < Math.round((3 * (turns / 5 + HOLD_S)) / 0.018); i++) {
      const dt_s = i % 7 === 0 ? 0.0271 : 1 / 60;
      if (now.progress < 1) ends += nextPlay(now, { type: "tick", dt_s, timeline }).progress >= 1 ? 1 : 0;
      now = nextPlay(now, { type: "tick", dt_s, timeline });
      then = tickBefore(then, dt_s);
      expect(now.playing).toBe(then.playing);
      expect(Math.abs(now.progress - then.progress)).toBeLessThan(1e-11);
      expect(Math.abs(now.held_s - then.held_s)).toBeLessThan(1e-11);
    }
    expect(ends).toBeGreaterThanOrEqual(2);
  });

  it("at every progress the thread is as far on, the same segments are drawn and the slider says the same turn", () => {
    const outcome = francesSteps[0]!;
    if (outcome.status !== "built" || outcome.kind !== "thread") throw new Error("the Red Frances starts with its thread");
    const { u, sectionCount } = outcome.wrap.geometry;
    const last = turnOf(1, turns).turns;
    for (const progress of [...Array.from({ length: 1001 }, (_, i) => i / 1000), ...Array.from({ length: last + 1 }, (_, k) => k / last)]) {
      const share = revealAt(timeline, progress)[0]!.wind!;
      // As it was: the progress over the turns of every thread, which for one alone is the share of its own.
      const before = (progress * turns) / turns;
      expect(Math.abs(share - before)).toBeLessThan(1e-12);
      expect(Math.abs(segmentsFor(u, sectionCount, share) - segmentsFor(u, sectionCount, before))).toBeLessThanOrEqual(Math.abs(share - before) > 0 ? 1 : 0);
      expect(whereAt(timeline, progress)).toMatchObject({ step: 0, ...turnOf(progress, turns) });
    }
  });

  it("the arrow keys stop where the slider's own steps were: at k of the turns, saying turn k", () => {
    const last = turnOf(1, turns).turns;
    let progress = 0;
    for (let k = 1; k <= last; k++) {
      progress = notchFrom(timeline, progress, 1);
      expect(progress).toBeCloseTo(k / last, 12);
      expect(whereAt(timeline, progress)!.turn).toBe(k);
    }
    expect(progress).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* The controls                                                        */
/* ------------------------------------------------------------------ */

describe("a step repeats", () => {
  it.each(TIMELINES)("$name: every step plays from its start to its end, stays finished for 1.5 s and starts again, and never leads to another", ({ timeline }) => {
    timeline.parts.forEach((part, at) => {
      let state = playing(startOf(timeline, at));
      const [start_s, end_s] = [part.start_s, part.end_s];
      let starts = 0;
      let held_s = 0;
      const seconds = 3 * (end_s - start_s + HOLD_S);
      for (let i = 0; i < seconds * 20; i++) {
        const before = secondsAt(timeline, state.progress);
        state = nextPlay(state, { type: "tick", dt_s: 0.05, timeline });
        const now = secondsAt(timeline, state.progress);
        expect(state).toMatchObject({ playing: true, finished: false });
        expect(whereAt(timeline, state.progress)!.part).toBe(at);
        expect(now).toBeGreaterThanOrEqual(start_s - 1e-9);
        expect(now).toBeLessThanOrEqual(end_s + 1e-9);
        // The steps before it are on all the while, and none after it ever is.
        revealAt(timeline, state.progress).forEach((reveal, i) => i !== at && expect(Object.values(reveal).every((share) => share === (i < at ? 1 : 0))).toBe(true));
        if (now < before) starts += 1;
        if (now >= end_s - 1e-9) held_s += 0.05;
      }
      // A step so short that the frames never see it part of the way still counts its holds.
      if (end_s - start_s > 0.1) expect(starts).toBeGreaterThanOrEqual(2);
      expect(held_s / HOLD_S).toBeGreaterThan(1.9);
      expect(held_s / HOLD_S).toBeLessThan(3.2);
    });
  });

  it("the first step of the nymph: the bead is on after 2 s, stays till 3.5 s, and then slides on again", () => {
    const at = (seconds: number) => playFor(playing(0), seconds, nymphs, 1 / 64);
    expect(secondsAt(nymphs, at(1).progress)).toBeCloseTo(1, 9);
    expect(secondsAt(nymphs, at(2.5).progress)).toBeCloseTo(2, 9);
    expect(at(2.5).held_s).toBeCloseTo(0.5, 9);
    expect(secondsAt(nymphs, at(4.5).progress)).toBeCloseTo(1, 9);
    expect(secondsAt(nymphs, at(100 * 3.5 + 1).progress)).toBeCloseTo(1, 6);
  });

  it.each(TIMELINES)("$name: at a step's end the frames stop, a timer runs for the rest of the hold, and then the same step starts", ({ timeline }) => {
    timeline.parts.forEach((_, at) => {
      const end = playing(endOf(timeline, at), 0.3);
      expect(isMoving(timeline, end)).toBe(false);
      expect(holdLeft_s(timeline, end)).toBeCloseTo(HOLD_S - 0.3, 12);
      expect(nextPlay(end, { type: "holdEnded", timeline })).toEqual(playing(startOf(timeline, at)));
    });
  });

  it("more time than a whole play stops at the step's end, and does not run on into the next", () => {
    expect(nextPlay(playing(endOf(nymphs, 0), 1.4), { type: "tick", dt_s: 30, timeline: nymphs })).toEqual(playing(endOf(nymphs, 0)));
  });

  it.each(TIMELINES)("$name: Play goes on from where the step was paused, and from its end or the gap after it starts it again", ({ timeline }) => {
    const play = { type: "play", timeline } as const;
    timeline.parts.forEach((part, at) => {
      const middle = progressAt(timeline, (part.start_s + part.end_s) / 2);
      expect(nextPlay(paused(middle), play)).toEqual(playing(part.end_s > part.start_s ? middle : startOf(timeline, at)));
      expect(nextPlay(paused(startOf(timeline, at)), play)).toEqual(playing(startOf(timeline, at)));
      expect(nextPlay(paused(endOf(timeline, at)), play)).toEqual(playing(startOf(timeline, at)));
      // The last step has no gap after it.
      if (at < timeline.parts.length - 1) expect(nextPlay(paused(progressAt(timeline, part.end_s + PAUSE_S / 2)), play)).toEqual(playing(startOf(timeline, at)));
    });
  });

  it("from the fly at rest, Play starts with the first step", () => {
    expect(nextPlay(atRest, { type: "play", timeline: nymphs })).toEqual(playing(0));
  });
});

describe("the speed", () => {
  /** A thread of 5 turns: one second at its own pace. */
  const thread = threadOf(5);
  const tick = (state: PlayState, dt_s: number, timeline = thread) => nextPlay(state, { type: "tick", dt_s, timeline });

  it("is one of four, and starts at the paces as they are", () => {
    expect(SPEEDS).toEqual([0.25, 0.5, 1, 2]);
    expect(START_SPEED).toBe(1);
    for (const reducedMotion of [false, true]) expect(initialPlay(reducedMotion).speed).toBe(START_SPEED);
  });

  it("is how fast time runs through the timeline: at a quarter, thread goes on at 1.25 turns a second", () => {
    for (const speed of SPEEDS) {
      expect(tick(atSpeed(speed, playing(0)), 1, threadOf(70)).progress * 70).toBeCloseTo(5 * speed, 12);
      // The bead's slide of 2 s, in frames as the scene draws them.
      expect(secondsAt(nymphs, playFor(atSpeed(speed, playing(0)), 0.9, nymphs).progress)).toBeCloseTo(0.9 * speed, 9);
    }
    expect(tick(atSpeed(0.25, playing(0)), 1, threadOf(70)).progress * 70).toBeCloseTo(1.25, 12);
  });

  it.each(SPEEDS)("at %d times, a step stays finished for 1.5 real seconds, and then goes on at the speed again", (speed) => {
    const played_s = 1 / speed;
    // Just at the end, all of the hold still to come, and half of it gone.
    const end = tick(atSpeed(speed, playing(0)), played_s);
    expect(end).toEqual(atSpeed(speed, playing(1)));
    expect(holdLeft_s(thread, end)).toBe(HOLD_S);
    expect(tick(end, HOLD_S / 2)).toEqual(atSpeed(speed, playing(1, HOLD_S / 2)));
    expect(holdLeft_s(thread, tick(end, HOLD_S / 2))).toBeCloseTo(HOLD_S / 2, 12);
    expect(tick(end, HOLD_S - 0.01).progress).toBe(1);
    expect(tick(end, HOLD_S + 0.1).progress).toBeCloseTo(0.1 * speed, 12);
    expect(nextPlay(end, { type: "holdEnded", timeline: thread })).toEqual(atSpeed(speed, playing(0)));
  });

  it("one tick across the end of a step and the end of the hold shares its time out: at the speed to the end, in real time through the hold, and at the speed after it", () => {
    // A tenth of the thread is left. At a quarter that takes 0.4 s, and 0.6 s after the hold it is 0.15 of the way.
    expect(tick(atSpeed(0.25, playing(0.9)), 0.4 + 1.5 + 0.6)).toMatchObject({ playing: true, held_s: 0, speed: 0.25 });
    expect(tick(atSpeed(0.25, playing(0.9)), 0.4 + 1.5 + 0.6).progress).toBeCloseTo(0.15, 12);
    expect(tick(atSpeed(0.25, playing(0.9)), 0.4 + 0.7).held_s).toBeCloseTo(0.7, 12);
    // Twice as fast it takes 0.05 s, and 0.2 s after the hold it is 0.4 of the way.
    expect(tick(atSpeed(2, playing(0.9)), 0.05 + 1.5 + 0.2).progress).toBeCloseTo(0.4, 12);
    expect(tick(atSpeed(2, playing(0.9)), 0.05 + 0.7).held_s).toBeCloseTo(0.7, 12);
    // However much is left over, it does not run on past the step's end.
    for (const speed of SPEEDS) expect(tick(atSpeed(speed, playing(endOf(nymphs, 0), 1.4)), 60, nymphs)).toEqual(atSpeed(speed, playing(endOf(nymphs, 0))));
  });

  it.each(SPEEDS)("at %d times, one long tick from anywhere in any step comes to where many short ones do", (speed) => {
    for (const { timeline } of TIMELINES) {
      timeline.parts.forEach((part, i) => {
        const length_s = part.end_s - part.start_s;
        for (const share of [0.3, 0.95]) {
          const from = atSpeed(speed, playing(progressAt(timeline, part.start_s + share * length_s)));
          for (const seconds of [((1 - share) * length_s) / speed / 2, ((1 - share) * length_s) / speed + 0.8, ((1 - share) * length_s) / speed + HOLD_S + (0.5 * length_s) / speed]) {
            const [long, short] = [tick(from, seconds, timeline), playFor(from, seconds, timeline, seconds / 97)];
            expect(whereAt(timeline, long.progress)!.part).toBe(i);
            expect(secondsAt(timeline, long.progress)).toBeCloseTo(secondsAt(timeline, short.progress), 6);
            expect(long.held_s).toBeCloseTo(short.held_s, 6);
            expect([long.speed, short.speed]).toEqual([speed, speed]);
          }
        }
      });
    }
  });

  it("changed while a step plays, goes on from the same place at once, at the new speed", () => {
    const half = tick(atSpeed(1, playing(0)), 0.5);
    const slowed = nextPlay(half, { type: "speed", speed: 0.25 });
    expect(slowed).toEqual({ ...half, speed: 0.25 });
    expect(tick(slowed, 0.4).progress).toBeCloseTo(0.5 + 0.1, 12);
    expect(tick(nextPlay(slowed, { type: "speed", speed: 2 }), 0.1).progress).toBeCloseTo(0.5 + 0.2, 12);
  });

  it("changed while nothing moves, moves nothing: not the fly paused or at rest, nor the hold, which ends when it would have", () => {
    for (const state of [paused(0), paused(0.4), paused(1), atRest]) expect(nextPlay(state, { type: "speed", speed: 0.25 })).toEqual(atSpeed(0.25, state));
    const held = playing(endOf(nymphs, 2), 0.7);
    for (const speed of SPEEDS) {
      const changed = nextPlay(held, { type: "speed", speed });
      expect(changed).toEqual(atSpeed(speed, held));
      expect(isMoving(nymphs, changed)).toBe(false);
      expect(holdLeft_s(nymphs, changed)).toBe(holdLeft_s(nymphs, held));
      // The timer that was set when the hold began still ends it, and the step then plays at the new speed.
      expect(isSameHold(held, changed)).toBe(true);
      expect(nextPlay(changed, { type: "holdEnded", timeline: nymphs })).toEqual(atSpeed(speed, playing(startOf(nymphs, 2))));
    }
  });

  it("picked again, changes nothing", () => {
    for (const speed of SPEEDS) {
      const state = atSpeed(speed, playing(0.3));
      expect(nextPlay(state, { type: "speed", speed })).toBe(state);
    }
  });

  it("is kept by everything else that happens, in every state", () => {
    /** One of every kind of event. A new kind does not compile until it is here. */
    const events = (timeline: Timeline): { readonly [Type in PlayEvent["type"]]: readonly PlayEvent[] } => {
      const motions = [false, true];
      return {
        play: [{ type: "play", timeline }],
        pause: [{ type: "pause" }],
        seek: [{ type: "seek", progress: 0.4 }, { type: "seek", progress: 1 }],
        step: motions.flatMap((reducedMotion) => ([1, -1] as const).map((way) => ({ type: "step", way, timeline, reducedMotion }) as const)),
        goTo: motions.flatMap((reducedMotion) => [0, 2, 99].map((step) => ({ type: "goTo", step, timeline, reducedMotion }) as const)),
        repeat: [{ type: "repeat", timeline }],
        speed: [],
        reducedMotion: [{ type: "reducedMotion" }],
        patternChanged: [{ type: "patternChanged" }],
        tick: [0.01, 1, 3, 60].map((dt_s) => ({ type: "tick", dt_s, timeline }) as const),
        holdEnded: [{ type: "holdEnded", timeline }],
      };
    };
    let seen = 0;
    for (const timeline of [nymphs, awkward, inTurn([])]) {
      for (const state of [playing(0), playing(0.3), playing(1, 0.7), ...(timeline.parts.length > 0 ? [playing(endOf(timeline, 0), 1.4)] : []), paused(0), paused(0.3), paused(1), atRest]) {
        for (const event of Object.values(events(timeline)).flat()) {
          for (const speed of SPEEDS) expect(nextPlay(atSpeed(speed, state), event).speed, event.type).toBe(speed);
          seen += 1;
        }
      }
    }
    expect(seen).toBeGreaterThan(400);
  });

  it("does not start a hold over, while anything else that ends a hold does", () => {
    const held = playing(1, 0.7);
    expect(isSameHold(held, held)).toBe(true);
    for (const other of [playing(1, 0.8), playing(0.5, 0.7), paused(1), { ...held, playing: false }, playing(0), atRest]) expect(isSameHold(held, other)).toBe(false);
  });
});

describe("starting the step again", () => {
  const repeat = (state: PlayState, timeline = nymphs) => nextPlay(state, { type: "repeat", timeline });

  it.each(TIMELINES)("$name: plays the step going on from its beginning, wherever it is, playing, staying finished or paused, and never another", ({ timeline }) => {
    const last = timeline.parts.length - 1;
    timeline.parts.forEach((part, i) => {
      const middle = progressAt(timeline, (part.start_s + part.end_s) / 2);
      const gap = i < last ? [paused(progressAt(timeline, part.end_s + PAUSE_S / 2))] : [];
      for (const state of [playing(startOf(timeline, i)), playing(middle), playing(endOf(timeline, i), 0.7), paused(startOf(timeline, i)), paused(middle), paused(endOf(timeline, i)), ...gap]) {
        for (const speed of SPEEDS) expect(repeat(atSpeed(speed, state), timeline)).toEqual(atSpeed(speed, playing(startOf(timeline, i))));
        expect(hereAt(timeline, state, false).step).not.toBeNull();
      }
    });
  });

  it("plays the first step on the bare hook, where that step is the one going on", () => {
    expect(repeat(paused(0))).toEqual(playing(0));
  });

  it("does nothing on the fly at rest and with nothing to play, where the page has no step to offer it for", () => {
    for (const [state, timeline] of [[atRest, nymphs], [playing(0), inTurn([])], [paused(0.5), inTurn([])], [atRest, inTurn([])]] as const) {
      expect(repeat(state, timeline)).toBe(state);
      expect(hereAt(timeline, state, false).step).toBeNull();
    }
  });

  it("after the fly was at rest, is the last step's again once Back has led to it", () => {
    for (const reducedMotion of [false, true]) {
      const back = nextPlay(atRest, { type: "step", way: -1, timeline: nymphs, reducedMotion });
      expect(repeat(back)).toEqual(playing(startOf(nymphs, 12)));
    }
  });
});

describe("Back and Next", () => {
  const step = (state: PlayState, way: Way, timeline = nymphs, reducedMotion = false) => nextPlay(state, { type: "step", way, timeline, reducedMotion });
  /** The progress of a moment this long after a part has started. */
  const after = (part: number, seconds: number, timeline = nymphs) => progressAt(timeline, timeline.parts[part]!.start_s + seconds);

  it.each(TIMELINES)("$name: from anywhere in a step, playing, staying finished or paused, Next plays the one after it from its start, and Back the one before", ({ timeline }) => {
    const last = timeline.parts.length - 1;
    timeline.parts.forEach((part, at) => {
      const middle = progressAt(timeline, (part.start_s + part.end_s) / 2);
      const gap = at < last ? [paused(progressAt(timeline, part.end_s + PAUSE_S / 2))] : [];
      for (const state of [playing(startOf(timeline, at)), playing(middle), playing(endOf(timeline, at), 0.7), paused(startOf(timeline, at)), paused(middle), paused(endOf(timeline, at)), ...gap]) {
        expect(step(state, 1, timeline)).toEqual(at < last ? playing(startOf(timeline, at + 1)) : atRest);
        if (at > 0) expect(step(state, -1, timeline)).toEqual(playing(startOf(timeline, at - 1)));
        else expect(step(state, -1, timeline)).toBe(state);
      }
    });
  });

  it("from any of the wing case's three moves they leave the whole step: they are one", () => {
    for (const seconds of [0.1, 1.7, 2.5]) {
      expect(step(playing(after(9, seconds)), 1)).toEqual(playing(startOf(nymphs, 10)));
      expect(step(playing(after(9, seconds)), -1)).toEqual(playing(startOf(nymphs, 8)));
    }
  });

  it("from any of the rib's four moves they leave the whole step too", () => {
    for (const seconds of [0.1, 1.7, 4, 5.5]) {
      expect(step(playing(after(6, seconds)), 1)).toEqual(playing(startOf(nymphs, 7)));
      expect(step(playing(after(6, seconds)), -1)).toEqual(playing(startOf(nymphs, 5)));
    }
  });

  it.each(TIMELINES)("$name: Next goes from the first step through every one to the fly at rest, and Back through every one to the first", ({ timeline }) => {
    let state = playing(0);
    const passed: (number | "rest")[] = [];
    const go = (way: Way) => {
      while (step(state, way, timeline) !== state && passed.length < 100) {
        state = step(state, way, timeline);
        passed.push(state.finished ? "rest" : whereAt(timeline, state.progress)!.part);
      }
    };
    const all = timeline.parts.map((_, i) => i);
    go(1);
    expect(passed.splice(0)).toEqual([...all.slice(1), "rest"]);
    go(-1);
    expect(passed).toEqual([...all].reverse());
    expect(state).toEqual(playing(0));
  });

  it("under reduced motion, Next shows one more step finished, from the bare hook to the last, and then the fly at rest", () => {
    let state = paused(0);
    for (const part of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      state = step(state, 1, nymphs, true);
      expect(state).toEqual(paused(endOf(nymphs, part)));
      expect(whereAt(nymphs, state.progress)).toMatchObject({ part, share: 1 });
      expect(revealAt(nymphs, state.progress).map(isOn)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => i <= part));
    }
    expect(state).toEqual(paused(1));
    expect(step(state, 1, nymphs, true)).toEqual(atRest);
  });

  it("under reduced motion, Back shows the last step finished, then one fewer each time, to the bare hook", () => {
    let state = atRest;
    for (const part of [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]) {
      state = step(state, -1, nymphs, true);
      expect(state).toEqual(paused(endOf(nymphs, part)));
      expect(revealAt(nymphs, state.progress).map(isOn)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => i <= part));
    }
    state = step(state, -1, nymphs, true);
    expect(state).toEqual(paused(0));
    expect(revealAt(nymphs, state.progress).some(isOn)).toBe(false);
  });

  it("under reduced motion, still part of the way through a step or in the gap after it, Next shows the step after it finished and Back the one before", () => {
    for (const progress of [after(1, 0.5), after(1, 3), endOf(nymphs, 1), progressAt(nymphs, nymphs.parts[1]!.end_s + 0.3)]) {
      expect(step(paused(progress), 1, nymphs, true)).toEqual(paused(endOf(nymphs, 2)));
      expect(step(paused(progress), -1, nymphs, true)).toEqual(paused(endOf(nymphs, 0)));
    }
    // From the very start of a step, nothing of it is on: Next finishes that one.
    expect(step(paused(startOf(nymphs, 1)), 1, nymphs, true)).toEqual(paused(endOf(nymphs, 1)));
    expect(step(paused(startOf(nymphs, 1)), -1, nymphs, true)).toEqual(paused(endOf(nymphs, 0)));
  });

  it.each(TIMELINES)("$name: under reduced motion, still at the start of any step, Next finishes that step, whatever the rounding", ({ timeline }) => {
    timeline.parts.forEach((_, i) => expect(step(paused(startOf(timeline, i)), 1, timeline, true)).toEqual(paused(endOf(timeline, i))));
  });

  it.each(TIMELINES)("$name: under reduced motion, when the tier has pressed Play all the same, they lead to the same places through all of the step's play", ({ timeline }) => {
    const last = timeline.parts.length - 1;
    timeline.parts.forEach((part, at) => {
      for (const state of [playing(startOf(timeline, at)), playing(progressAt(timeline, (part.start_s + part.end_s) / 2)), playing(endOf(timeline, at), 0.7)]) {
        expect(step(state, 1, timeline, true)).toEqual(at < last ? paused(endOf(timeline, at + 1)) : atRest);
        expect(step(state, -1, timeline, true)).toEqual(paused(at > 0 ? endOf(timeline, at - 1) : 0));
      }
    });
  });

  it("are offered just while they lead anywhere, and so do not flicker while a step repeats", () => {
    for (const { timeline } of TIMELINES) {
      timeline.parts.forEach((part, at) => {
        const places = [startOf(timeline, at), progressAt(timeline, (part.start_s + part.end_s) / 2), endOf(timeline, at)];
        for (const state of places.flatMap((progress) => [playing(progress), paused(progress)])) {
          expect(isOffered(timeline, state, 1, false)).toBe(true);
          expect(isOffered(timeline, state, -1, false)).toBe(at > 0);
        }
        for (const state of places.map((progress) => playing(progress))) {
          expect([isOffered(timeline, state, 1, true), isOffered(timeline, state, -1, true)]).toEqual([true, true]);
        }
      });
      for (const reducedMotion of [false, true]) {
        expect([isOffered(timeline, atRest, 1, reducedMotion), isOffered(timeline, atRest, -1, reducedMotion)]).toEqual([false, true]);
        expect(isOffered(timeline, paused(0), 1, reducedMotion)).toBe(true);
        expect(isOffered(timeline, paused(0), -1, reducedMotion)).toBe(false);
      }
    }
  });
});

describe("a step that takes no time", () => {
  /** Three slides, the one at `at` over as soon as it is reached. */
  const withNone = (at: number) => partsOf(...[0, 1, 2].map((i): readonly Stretch[] => [{ ...slideOn(), duration_s: i === at ? 0 : 1 + i }]));

  it.each([0, 1, 2])("as part %i of three, is passed by Next and by the page key: neither stays on it for good", (none) => {
    const timeline = withNone(none);
    const finished = [0, 1, 2].map((part) => endOf(timeline, part));
    const states: PlayState[] = [paused(0)];
    for (let i = 0; i < 6; i++) states.push(nextPlay(states.at(-1)!, { type: "step", way: 1, timeline, reducedMotion: true }));
    // A first step of no time is finished at the start already.
    const shown = none === 0 ? finished.slice(1) : finished;
    expect(states.slice(1, shown.length + 2)).toEqual([...shown.map((progress) => paused(progress)), atRest]);
    let progress = 0;
    for (const _ of shown) progress = sliderKey(timeline, progress, "PageUp")!;
    expect(progress).toBe(1);
  });
});

describe("what the page shows of where the tying is", () => {
  const press = (state: PlayState, way: Way, reducedMotion: boolean) => nextPlay(state, { type: "step", way, timeline: nymphs, reducedMotion });

  it("is the step's index in the pattern all through its play, its last moment included, and no step at rest or with nothing to play", () => {
    for (const reducedMotion of [false, true]) {
      nymphs.parts.forEach(({ step }, at) => {
        for (const progress of [startOf(nymphs, at), endOf(nymphs, at)]) {
          for (const state of [playing(progress), paused(progress)]) expect(hereAt(nymphs, state, reducedMotion).step).toBe(step);
        }
      });
      expect(hereAt(nymphs, playing(1, 0.7), reducedMotion).step).toBe(12);
      expect(hereAt(nymphs, atRest, reducedMotion)).toEqual({ step: null, bare: false, back: true, next: false });
      expect(hereAt(inTurn([]), playing(0), reducedMotion)).toEqual({ step: null, bare: false, back: false, next: false });
    }
  });

  it("offers Back in the first step only under reduced motion, where it leads to the bare hook", () => {
    expect(hereAt(nymphs, playing(0.01), false)).toEqual({ step: 0, bare: false, back: false, next: true });
    expect(hereAt(nymphs, playing(0.01), true)).toEqual({ step: 0, bare: false, back: true, next: true });
    expect(hereAt(nymphs, paused(0), true)).toEqual({ step: 0, bare: true, back: false, next: true });
  });

  it("is elsewhere once the first step plays on the bare hook, so that nothing goes on saying it is bare, whether motion is reduced or not", () => {
    const bare = press(press(nextPlay(paused(0), { type: "step", way: 1, timeline: nymphs, reducedMotion: true }), 1, true), -1, true);
    const back = press(bare, -1, true);
    expect(back).toEqual(paused(0));
    for (const reducedMotion of [false, true]) {
      const before = hereAt(nymphs, back, reducedMotion);
      expect(isElsewhere(before, hereAt(nymphs, bare, reducedMotion))).toBe(true);
      expect(isElsewhere(hereAt(nymphs, nextPlay(back, { type: "play", timeline: nymphs }), reducedMotion), before)).toBe(true);
    }
  });

  it("is elsewhere in another step and at rest, and never while a step repeats or is paused part of the way", () => {
    const here = (state: PlayState) => hereAt(nymphs, state, false);
    nymphs.parts.forEach((_, at) => {
      const start = here(playing(startOf(nymphs, at)));
      expect(isElsewhere(here(playing(endOf(nymphs, at), 0.7)), start)).toBe(false);
      expect(isElsewhere(here(paused(endOf(nymphs, at))), start)).toBe(false);
      expect(isElsewhere(here(press(playing(startOf(nymphs, at)), 1, false)), start)).toBe(true);
    });
    expect(isElsewhere(here(atRest), here(playing(1)))).toBe(true);
  });

  it("has one key for each place, which is another on the bare hook than in the first step: what starts afresh at each place, as a text at its top, goes by that", () => {
    for (const reducedMotion of [false, true]) {
      const here = (state: PlayState) => hereAt(nymphs, state, reducedMotion);
      // The bare hook, and each step from its start to its end, and the fly at rest: every place there is, once.
      const places = [[paused(0)], ...nymphs.parts.map((_, at) => [playing(startOf(nymphs, at)), playing(endOf(nymphs, at), 0.7), paused(endOf(nymphs, at))]), [atRest]];
      const keys = places.map((states) => states.map((state) => placeKey(here(state))));
      for (const own of keys) expect(new Set(own).size).toBe(1);
      expect(new Set(keys.map(([key]) => key)).size).toBe(places.length);
      // The first step is the current one on the bare hook too.
      expect(here(paused(0)).step).toBe(here(playing(0)).step);
      for (const now of places.flat()) for (const before of places.flat()) expect(isElsewhere(here(now), here(before))).toBe(placeKey(here(now)) !== placeKey(here(before)));
    }
  });
});

describe("choosing a step in the list", () => {
  const goTo = (state: PlayState, step: number, reducedMotion = false, timeline = nymphs) => nextPlay(state, { type: "goTo", step, timeline, reducedMotion });

  it("plays that step from its start, playing before, paused or at rest; under reduced motion it shows that step finished", () => {
    // The step's index in the pattern, and its part of the timeline.
    for (const [step, part] of [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12]] as const) {
      for (const state of [playing(0.7), playing(1, 0.4), paused(0.7), atRest]) {
        expect(goTo(state, step)).toEqual(playing(startOf(nymphs, part)));
        expect(goTo(state, step, true)).toEqual(paused(endOf(nymphs, part)));
      }
    }
  });

  it("goes by the step's index in the pattern, and changes nothing for a step that is not drawn", () => {
    const timeline = inTurn([
      { step: 2, stretches: [slideOn()] },
      { step: 5, stretches: [slideOn()] },
    ]);
    expect(goTo(playing(0), 5, false, timeline)).toEqual(playing(startOf(timeline, 1)));
    for (const step of [0, 1, 3, 9]) {
      const state = playing(0.3);
      expect(goTo(state, step, false, timeline)).toBe(state);
    }
  });
});

describe("the slider's arrow keys", () => {
  /** Every notch a key stops at, from one end to the other. */
  const walk = (timeline: Timeline, way: Way): number[] => {
    const stops: number[] = [];
    for (let progress = way > 0 ? 0 : 1; way > 0 ? progress < 1 : progress > 0; ) {
      progress = notchFrom(timeline, progress, way);
      stops.push(progress);
      if (stops.length > 1000) throw new Error("the walk does not end");
    }
    return stops;
  };

  it("on the nymph: ten notches along the slide, one for each turn of lead, ten as its ends are nipped off, ten along its push, one for each turn of thread, ten as the scissors come to its loose end and ten as it goes, ten as the tail is laid on, one for each turn of the thread that binds it, ten as its butts are lifted, ten as the scissors come and ten as they go, ten and one for each turn as the wire is brought to its place and bound, ten as the pheasant tail is laid on, one for each turn that binds it, for each that is taken ahead, ten as its free end is taken up, one for each turn of it and for each that ties it off, ten as its ends are lifted, ten as the scissors come and ten as they go, ten as the wire is taken up, one for each turn of the rib and for each that ties it off, and ten as the rest is broken off, one for each turn of the base for the thorax, ten and 23 for the wing case's fibers, the same as for the pheasant tail for the herl, and ten more as the loop is drawn out and as it is twisted, ten as the tips are parted, as the case is folded over and as the tips are set, one for each turn that ties it all down, ten as the ends are lifted, as the scissors come and as they go, and one for each turn over them, one for each turn of the whip finish, and ten as the drop of cement is brought and ten as it spreads", () => {
    expect(NOTCHES_PER_MOVE).toBe(10);
    const stops = walk(nymphs, 1);
    expect(stops).toHaveLength(10 + 11 + 10 + 10 + (7 + 20) + (10 + 30 + 30) + 10 + 19 + (10 + 10 + 6 + 10 + 9 + 3 + 30) + (10 + 6 + 3 + 10) + 32 + 10 + 23 + (10 + 9 + 10 + 3 + 10 + 10 + 4 + 3 + 30) + (30 + 2 + 30 + 2) + 4 + 10 + 10);
    const said = stops.map((progress) => whereAt(nymphs, progress)!);
    expect(said.map(({ step }) => step)).toEqual([...Array(10).fill(0), ...Array(31).fill(1), ...Array(27).fill(2), ...Array(70).fill(3), ...Array(29).fill(4), ...Array(78).fill(5), ...Array(29).fill(6), ...Array(32).fill(7), ...Array(33).fill(8), ...Array(89).fill(9), ...Array(64).fill(10), ...Array(4).fill(11), ...Array(20).fill(12)]);
    expect(said.slice(10, 21).map(({ turn }) => turn)).toEqual(Array.from({ length: 11 }, (_, k) => k + 1));
    expect(said.slice(21, 41).map(({ move, turn }) => [move, turn])).toEqual([...Array(10).fill(["nip", 11]), ...Array(10).fill(["push", 11])]);
    const turns = (many: number) => Array.from({ length: many }, (_, k) => k + 1);
    expect(said.slice(41, 68).map(({ move, turn }) => [move, turn])).toEqual([...turns(7).map((turn) => ["wind", turn]), ...Array(10).fill(["snip", 7]), ...Array(10).fill(["trim", 7])]);
    expect(said.slice(68, 138).map(({ move, turn }) => [move, turn])).toEqual([...Array(10).fill(["lay", 0]), ...turns(30).map((turn) => ["wind", turn]), ...Array(10).fill(["lift", 30]), ...Array(10).fill(["snip", 30]), ...Array(10).fill(["trim", 30])]);
    expect(said.slice(138, 167).map(({ move, turn }) => [move, turn])).toEqual([...Array(10).fill(["bring", 0]), ...turns(19).map((turn) => ["wind", turn])]);
    // A body's: how it is said to go on, and the turn of the turns that it is said to be in, at each of its notches.
    const inBody = (bind: number, lead: number, own: number, twisted = false) => [
      ...Array(10).fill(["lay", 0, bind]),
      ...turns(bind).map((turn) => ["bind", turn, bind]),
      ...(twisted ? Array(10).fill(["loop", 0, lead]) : []),
      ...Array.from({ length: lead }, (_, k) => ["lead", k + 1, lead]),
      ...(twisted ? Array(10).fill(["twist", 0, own]) : []),
      ...Array(10).fill(["take", 0, own]),
      ...Array.from({ length: own }, (_, k) => ["grow", k + 1, own]),
      ...[1, 2, 3].map((turn) => ["tie", turn, 3]),
      ...Array(10).fill(["lift", 3, 3]),
      ...Array(10).fill(["snip", 3, 3]),
      ...Array(10).fill(["trim", 3, 3]),
    ];
    expect(said.slice(167, 245).map(({ move, turn, turns }) => [move, turn, turns])).toEqual(inBody(10, 6, 9));
    expect(said.slice(245, 255).map(({ move, turn }) => [move, turn])).toEqual(Array(10).fill(["take", 0]));
    expect(said.slice(255, 261).map(({ move, turn }) => [move, turn])).toEqual([1, 2, 3, 4, 5, 6].map((turn) => ["wind", turn]));
    expect(said.slice(261, 274).map(({ move, turn, turns }) => [move, turn, turns])).toEqual([...[1, 2, 3].map((turn) => ["tie", turn, 3]), ...Array(10).fill(["break", 3, 3])]);
    expect(said.slice(274, 306).map(({ move, turn }) => [move, turn])).toEqual(turns(32).map((turn) => ["wind", turn]));
    expect(said.slice(306, 316).map(({ move, turn }) => [move, turn])).toEqual(Array(10).fill(["lay", 0]));
    expect(said.slice(316, 339).map(({ turn }) => turn)).toEqual(turns(23));
    expect(said.slice(339, 428).map(({ move, turn, turns }) => [move, turn, turns])).toEqual(inBody(9, 3, 4, true));
    const folds = ["part", "fold", "set"].flatMap((move) => Array(10).fill([move, 0]));
    // While the ends are lifted and cut, the turns are those that go over them next.
    const cuts = ["lift", "snip", "trim"].flatMap((move) => Array(10).fill([move, 0]));
    expect(said.slice(428, 492).map(({ move, turn }) => [move, turn])).toEqual([...folds, ["tie", 1], ["tie", 2], ...cuts, ["wind", 1], ["wind", 2]]);
    expect(said.slice(492).map(({ move, turn }) => [move, turn])).toEqual([["wind", 1], ["wind", 2], ["wind", 3], ["wind", 4], ...Array(10).fill(["touch", 0]), ...Array(10).fill(["spread", 0])]);
    // The slide's are even in time.
    for (let k = 1; k <= 10; k++) expect(secondsAt(nymphs, stops[k - 1]!)).toBeCloseTo(k / 5, 12);
  });

  it.each(TIMELINES)("$name: every press changes what is on, forward to exactly the end and back over the same notches to exactly the start", ({ timeline }) => {
    const forward = walk(timeline, 1);
    let before = JSON.stringify(revealAt(timeline, 0));
    for (const progress of forward) {
      const now = JSON.stringify(revealAt(timeline, progress));
      expect(now).not.toBe(before);
      before = now;
    }
    expect(forward.at(-1)).toBe(1);
    expect(walk(timeline, -1)).toEqual([0, ...forward].slice(0, -1).reverse());
  });

  it("the last notch is exactly the end, for a wrap of any number of turns", () => {
    for (let i = 0; i < 400; i++) {
      const timeline = partsOf([windOn(1 + i * 0.1737, WIRE_TURNS_PER_SECOND)]);
      expect(notchFrom(timeline, 1 - 1e-6, 1)).toBe(1);
    }
  });

  it("from between two notches they go to the nearer one on that side, and from a pause to the steps either side of it", () => {
    const at = (time_s: number, way: Way) => secondsAt(nymphs, notchFrom(nymphs, progressAt(nymphs, time_s), way));
    expect(at(0.5, 1)).toBeCloseTo(0.6, 12);
    expect(at(0.5, -1)).toBeCloseTo(0.4, 12);
    const firstTurn_s = 2.6 + totalTurnsOf(nymphSteps[1]) / 3 / 11;
    for (const time_s of [2.3, 2.6]) {
      expect(at(time_s, 1)).toBeCloseTo(firstTurn_s, 12);
      expect(at(time_s, -1)).toBeCloseTo(2, 12);
    }
  });

  it("stay at the ends", () => {
    for (const { timeline } of TIMELINES) {
      expect(notchFrom(timeline, 1, 1)).toBe(1);
      expect(notchFrom(timeline, 0, -1)).toBe(0);
    }
  });
});

describe("a key on the slider", () => {
  it("goes a notch with the arrow keys, a step with the page keys, and to either end with Home and End", () => {
    for (const { timeline } of TIMELINES) {
      for (const progress of [0, 0.123, 0.5, endOf(timeline, 0), 1]) {
        for (const key of ["ArrowRight", "ArrowUp"]) expect(sliderKey(timeline, progress, key)).toBe(notchFrom(timeline, progress, 1));
        for (const key of ["ArrowLeft", "ArrowDown"]) expect(sliderKey(timeline, progress, key)).toBe(notchFrom(timeline, progress, -1));
        expect(sliderKey(timeline, progress, "PageUp")).toBe(stepShown(timeline, progress, 1));
        expect(sliderKey(timeline, progress, "PageDown")).toBe(stepShown(timeline, progress, -1));
        expect(sliderKey(timeline, progress, "Home")).toBe(0);
        expect(sliderKey(timeline, progress, "End")).toBe(1);
      }
    }
    // In the middle of the bead's slide: a tenth on, the step after it finished, a tenth back, and the bare hook.
    const at = (key: string) => secondsAt(nymphs, sliderKey(nymphs, progressAt(nymphs, 1), key)!);
    expect(at("ArrowRight")).toBeCloseTo(1.2, 12);
    expect(at("PageUp")).toBeCloseTo(nymphs.parts[1]!.end_s, 12);
    expect(at("ArrowLeft")).toBeCloseTo(0.8, 12);
    expect(at("PageDown")).toBe(0);
  });

  it("is left to the page when it is any other key", () => {
    for (const key of ["Tab", "Enter", " ", "a", "Escape"]) expect(sliderKey(nymphs, 0.5, key)).toBeNull();
  });
});

describe("the slider moved by the browser", () => {
  /** The value a slider holds when it is given this one: the nearest whole number of its steps. */
  const held = (progress: number): number => Number((Math.round(progress / SLIDER_STEP) * SLIDER_STEP).toFixed(4));

  it("has a step that is a number, which a screen reader can add, and too fine to see on any slider", () => {
    expect(typeof SLIDER_STEP).toBe("number");
    expect(SLIDER_STEP).toBeGreaterThan(0);
    // Half a pixel of a slider 2000 pixels long.
    expect(SLIDER_STEP).toBeLessThan(0.5 / 2000);
  });

  it("goes a notch for a change of one step with no pointer down, as when VoiceOver is swiped up or down", () => {
    for (const { timeline } of TIMELINES) {
      for (const way of [1, -1] as const) {
        for (let progress = way > 0 ? 0 : 1, notches = 0; way > 0 ? progress < 1 : progress > 0; notches++) {
          const from = held(progress);
          // Apple's code adds the step in single precision and writes the sum out.
          const to = held(Math.fround(Math.fround(from) + way * Math.fround(SLIDER_STEP)));
          const next = sliderMoved(timeline, progress, { from, to, held: false })!;
          expect(next).toBe(notchFrom(timeline, progress, way));
          progress = next;
          if (notches > 1000) throw new Error("the swipes do not end");
        }
      }
    }
  });

  it("goes where a pointer puts it, one step away or many", () => {
    for (const to of [0.4999, 0.5001, 0.52, 0, 1]) expect(sliderMoved(nymphs, 0.5, { from: 0.5, to, held: true })).toBe(to);
  });

  it("goes where any other change puts it, as a screen reader's that moves by a twentieth of the way", () => {
    for (const to of [0.45, 0.55, 0.4998, 0.5002]) expect(sliderMoved(nymphs, 0.5, { from: 0.5, to, held: false })).toBe(to);
  });

  it("does not move the tying when it still holds what it was given, so a finished turn is not rounded into the next one", () => {
    // The ends of the lead's turns, and of those of the base for the thorax, that the slider holds a little past them. Which of them those are goes by the length of the whole play: of the lead's eleven alone there may be none.
    const ends = [[1, 11, 3], [7, 31, 5]].flatMap(([part, turns, perSecond]) => Array.from({ length: turns! }, (_, k) => ({ turn: k + 1, progress: progressAt(nymphs, nymphs.parts[part!]!.start_s + (k + 1) / perSecond!) })));
    for (const { turn, progress } of ends) expect(whereAt(nymphs, progress)!.turn).toBe(turn);
    const past = ends.filter(({ turn, progress }) => whereAt(nymphs, held(progress))!.turn === turn + 1);
    expect(past.length).toBeGreaterThan(0);
    for (const { progress } of past) {
      const from = held(progress);
      for (const down of [true, false]) expect(sliderMoved(nymphs, progress, { from, to: from, held: down })).toBeNull();
    }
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

  it("are all of them for a p inside the last segment, as rounding can leave it at the end", () => {
    const last = wrap.u[2 * (wrap.segmentCount - 1)]!;
    expect(last).toBeLessThan(1);
    expect(segmentsFor(wrap.u, wrap.sectionCount, (last + 1) / 2)).toBe(wrap.segmentCount);
    // A share worked out from a wrap's start and its length can come out a hair under 1 at its end.
    const share = (7.3 - 7) / 0.3;
    expect(share).toBe(0.9999999999999994);
    expect(segmentsFor(wrap.u, wrap.sectionCount, share)).toBe(wrap.segmentCount);
  });

  it("of a coil of wire, whose cross-sections have more than two vertices, are counted section by section all the same", () => {
    const wound = nymphSteps[1]!;
    if (wound.status !== "built" || wound.kind !== "wire") throw new Error("the nymph's second step winds its lead");
    const coil = wound.wrap.geometry;
    expect(coil.sides).toBe(12);
    expect(segmentsFor(coil.u, coil.sectionCount, 0, coil.sides)).toBe(0);
    expect(segmentsFor(coil.u, coil.sectionCount, 1, coil.sides)).toBe(coil.segmentCount);
    for (let k = 1; k < 200; k++) {
      const p = k / 200;
      const n = segmentsFor(coil.u, coil.sectionCount, p, coil.sides);
      expect(coil.u[coil.sides * n]!).toBeGreaterThanOrEqual(p);
      expect(coil.u[coil.sides * (n - 1)]!).toBeLessThan(p);
    }
  });

  it("and the cut is in the last of them, as far along it as u says", () => {
    // Four cross-sections of three vertices, unevenly spaced.
    const u = Float64Array.from([0, 0, 0, 0.25, 0.25, 0.25, 0.75, 0.75, 0.75, 1, 1, 1]);
    const at = (p: number) => cutAt(u, 4, p, 3);
    expect(at(0)).toEqual({ section: 0, along: 0 });
    expect(at(0.125)).toEqual({ section: 0, along: 0.5 });
    // Exactly at a cross-section it is at the end of the segment before it, the last one drawn.
    expect(at(0.25)).toEqual({ section: 0, along: 1 });
    expect(at(0.375)).toEqual({ section: 1, along: 0.25 });
    expect(at(0.875)).toEqual({ section: 2, along: 0.5 });
    expect(at(1)).toEqual({ section: 2, along: 1 });
    for (let i = 1; i <= 100; i++) expect(at(i / 100).section).toBe(segmentsFor(u, 4, i / 100, 3) - 1);
    // Two cross-sections at one u: nothing to divide by, and the cut is past the segment between them.
    expect(cutAt([0, 0, 0.5, 0.5, 0.5, 0.5, 1, 1], 4, 0.5, 2)).toEqual({ section: 0, along: 1 });
    expect(cutAt([0, 0, 0, 0], 2, 0, 2)).toEqual({ section: 0, along: 1 });
  });

  it("are none for a wrap with fewer than two cross-sections", () => {
    expect(segmentsFor(new Float32Array(2), 1, 0.5)).toBe(0);
    expect(segmentsFor(new Float32Array(0), 0, 1)).toBe(0);
  });
});
