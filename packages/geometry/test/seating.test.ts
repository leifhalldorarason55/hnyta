/**
 * Seating: how a later thread wrap meets a bead, and how a wire wrap, which
 * is slid along the armature, goes into a bead's bore. First each rule on its
 * own, as the one pure function it lives in, then the step runner applying it
 * on a hook and on a tube.
 *
 * A seated thread is compared, buffer for buffer, with the generator called
 * by hand: on the surface the bead left, with the moved stations, and on the
 * surface without the bead, over the same span. A seated coil is compared
 * with the generator called by hand on the surface inside the bead, and where
 * it stops in a bore is worked out here from the bead's sizes. How far from
 * its place a coil was wound before it was pushed in is tested the same two
 * ways: the rule on its own, and the runner applying it. The turns of a whip
 * finish are found room by the rule alone: whip.test.ts has the runner's.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  heldClear,
  PROFILE_SAMPLES,
  profileRadiusAt,
  pushOf,
  seatSlidSpan,
  seatSpan,
  seatTurns,
  seatWaist,
  stackSteps,
  threadWrap,
  wireWrap,
  type ArmatureGeometry,
  type BeadRoom,
  type KeepOut,
  type RadiusProfile,
  type Seated,
  type StepOutcome,
  type ThreadWrapParams,
  type ThreadWrapResult,
  type WireWrapParams,
  type WireWrapResult,
} from "../src/index";
import {
  accepted,
  beadThenThread,
  LIBRARY_BEAD,
  NYMPH_BEAD,
  NYMPH_THREAD,
  LIBRARY_LEAD,
  library,
  materials,
  nymph,
  patterns,
  plasticTube,
  withBeads,
  withWires,
  type BeadStep,
  type ThreadWrapStep,
  type WireWrapStep,
} from "./fixtures";

const beads: MaterialLibrary = {
  ...withBeads({
    // Wide enough to go on the library's tubes, which are 3 mm across.
    tube_bead: { od_mm: 5.0, bore_mm: 3.2 },
    // Smaller than the library's bead: 2.0 mm across, 1.732 mm long.
    small_bead: { od_mm: 2.0, bore_mm: 1.0 },
    // 0.8 mm long: on the size 14 hook it ends in front of the thread of the made-up pattern, which starts at 0.08.
    tiny_bead: { od_mm: 1.0, bore_mm: 0.6 },
    // The library's bead with a plain bore, and one with a plain bore 1.4 mm across, wide enough for a coil of lead on the size 14 hook.
    plain_bead: { od_mm: 3.0, bore_mm: 1.1, boreStyle: "plain" },
    wide_bead: { od_mm: 3.0, bore_mm: 1.4, boreStyle: "plain" },
    // Countersunk, like tube_bead, for a coil on a tube.
    tube_bead_countersunk: { od_mm: 5.0, bore_mm: 3.2, boreStyle: "countersunk" },
  }),
  // A wire thin enough to go into a bead on the library's tubes.
  hair_wire: withWires({ hair_wire: 0.08 }).hair_wire!,
};

/* ------------------------------------------------------------------ */
/* The rule                                                            */
/* ------------------------------------------------------------------ */

const span = (from: number, to: number): ThreadWrapParams => ({ material: "thread_8_0_black", from, to, pitch_mm: 0.2, layers: 2 });
const middle: KeepOut = { by: "bead", front: 0.2, rear: 0.4 };
const atFront: KeepOut = { by: "head", front: null, rear: 0.25 };
const atRear: KeepOut = { by: "butt", front: 0.8, rear: null };

describe("seating a span against one bead", () => {
  it.each([
    { name: "from under the bead, to behind it", from: 0.3, to: 0.9, field: "from", at: 0.4 },
    { name: "from under the bead, to in front of it", from: 0.3, to: 0.1, field: "from", at: 0.2 },
    { name: "to under the bead, from behind it", from: 0.9, to: 0.3, field: "to", at: 0.4 },
    { name: "to under the bead, from in front of it", from: 0.1, to: 0.3, field: "to", at: 0.2 },
    { name: "from just inside the front edge, to behind", from: 0.2001, to: 0.9, field: "from", at: 0.4 },
    { name: "to just inside the rear edge, from in front", from: 0, to: 0.3999, field: "to", at: 0.2 },
    // The other end is at the edge itself, which is not under the bead: the moved end joins it there.
    { name: "from under the bead, to on its rear edge", from: 0.3, to: 0.4, field: "from", at: 0.4 },
    { name: "to under the bead, from on its front edge", from: 0.2, to: 0.3, field: "to", at: 0.2 },
  ] as const)("$name: the end under it moves to the edge on the other end's side", ({ from, to, field, at }) => {
    const params = span(from, to);
    const before = structuredClone(params);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBeUndefined();
    expect(result.seated).toEqual([{ field, asked: field === "from" ? from : to, at, against: "bead", by: "bead" }]);
    // A copy with that one station moved, and everything else the step's own.
    expect(result.params).toEqual({ ...before, [field]: at });
    expect(result.params).not.toBe(params);
    expect(params).toEqual(before);
  });

  it.each([
    { name: "both in front of it", from: 0.05, to: 0.15 },
    { name: "both behind it", from: 0.9, to: 0.5 },
    { name: "one on its front edge, one in front", from: 0.2, to: 0 },
    { name: "one on its rear edge, one behind", from: 0.4, to: 1 },
    { name: "both on its rear edge", from: 0.4, to: 0.4 },
  ])("$name: the step is not touched, and is handed its own params object", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.params).toBe(params);
    expect(result.seated).toEqual([]);
    expect(result).not.toHaveProperty("refused");
  });

  it.each([
    { name: "both ends under it", from: 0.25, to: 0.35 },
    { name: "both ends under it, the other way", from: 0.39, to: 0.21 },
    { name: "both ends at one station under it", from: 0.3, to: 0.3 },
  ])("$name: nothing is left, and the step is refused", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBe(
      `from ${from} to ${to} lies under the bead "bead", which keeps the tying zone from station 0.2 to station 0.4: nothing is wound on a bead, so nothing of this step is left`,
    );
    expect(result.seated).toEqual([]);
    expect(result.params).toBe(params);
  });

  it.each([
    { name: "from in front of it, to behind", from: 0.1, to: 0.9 },
    { name: "from behind it, to in front", from: 0.9, to: 0.1 },
    { name: "from one edge to the other", from: 0.2, to: 0.4 },
    { name: "from the rear edge to the front one", from: 0.4, to: 0.2 },
  ])("$name: the span runs across the bead, and the step is refused with the advice to split it", ({ from, to }) => {
    const params = span(from, to);
    const result = seatSpan(params, [middle]);
    expect(result.refused).toBe(
      `from ${from} to ${to} runs across the bead "bead", which keeps the tying zone from station 0.2 to station 0.4: ` +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it",
    );
    expect(result.seated).toEqual([]);
    expect(result.params).toBe(params);
  });
});

describe("seating against a bead at an end of the zone", () => {
  it("a bead at the front end has no front edge: every station short of its rear edge is under it, station 0 too", () => {
    expect(seatSpan(span(0.08, 1), [atFront]).seated).toEqual([{ field: "from", asked: 0.08, at: 0.25, against: "bead", by: "head" }]);
    expect(seatSpan(span(0, 0.6), [atFront]).params).toMatchObject({ from: 0.25, to: 0.6 });
    expect(seatSpan(span(0.9, 0), [atFront]).params).toMatchObject({ from: 0.9, to: 0.25 });
    // Nothing lies in front of it, so no span runs across it, and one that ends on its edge is clear of it.
    const clear = span(0.25, 1);
    expect(seatSpan(clear, [atFront]).params).toBe(clear);
    expect(seatSpan(span(0, 0.2), [atFront]).refused).toContain("which keeps the tying zone from the front end of the tying zone to station 0.25");
    expect(seatSpan(span(0, 0.2), [atFront]).refused).toContain("nothing of this step is left");
  });

  it("a bead at the rear end has no rear edge: every station past its front edge is under it, station 1 too", () => {
    expect(seatSpan(span(0.5, 1), [atRear]).seated).toEqual([{ field: "to", asked: 1, at: 0.8, against: "bead", by: "butt" }]);
    expect(seatSpan(span(1, 0.1), [atRear]).params).toMatchObject({ from: 0.8, to: 0.1 });
    const clear = span(0.8, 0.1);
    expect(seatSpan(clear, [atRear]).params).toBe(clear);
    expect(seatSpan(span(0.9, 1), [atRear]).refused).toContain("which keeps the tying zone from station 0.8 to the rear end of the tying zone");
  });

  it("a bead that fills the zone leaves nothing", () => {
    expect(seatSpan(span(0, 1), [{ by: "all", front: null, rear: null }]).refused).toContain("nothing of this step is left");
  });
});

describe("seating against more than one bead", () => {
  const second: KeepOut = { by: "second", front: 0.6, rear: 0.7 };

  it("goes through the keep-outs in the order the beads were built, each seeing what the one before left", () => {
    // From under the first bead to under the second: both ends move, one to each bead.
    const params = span(0.3, 0.65);
    const result = seatSpan(params, [middle, second]);
    expect(result.params).toEqual({ ...params, from: 0.4, to: 0.6 });
    expect(result.seated).toEqual([
      { field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" },
      { field: "to", asked: 0.65, at: 0.6, against: "bead", by: "second" },
    ]);
    // The other order of beads gives the other order of moves.
    expect(seatSpan(params, [second, middle]).seated.map((move) => move.by)).toEqual(["second", "bead"]);
  });

  it("refuses a span that runs across a later bead, and still lists what the earlier one moved", () => {
    const params = span(0.3, 0.9);
    const result = seatSpan(params, [middle, second]);
    expect(result.refused).toBe(
      'from 0.4 to 0.9 runs across the bead "second", which keeps the tying zone from station 0.6 to station 0.7: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it",
    );
    expect(result.seated).toEqual([{ field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" }]);
    expect(result.params).toEqual({ ...params, from: 0.4 });
  });

  it("refuses a span left wholly under a later bead, with the stations as the earlier one left them, and still lists what it moved", () => {
    // Keep-outs that overlap, as those of two beads that touch do: the first bead's rear edge lies under the second.
    const overlapping: KeepOut = { by: "second", front: 0.35, rear: 0.5 };
    const params = span(0.3, 0.45);
    const before = structuredClone(params);
    const result = seatSpan(params, [middle, overlapping]);
    expect(result.refused).toBe(
      'from 0.4 to 0.45 lies under the bead "second", which keeps the tying zone from station 0.35 to station 0.5: nothing is wound on a bead, so nothing of this step is left',
    );
    expect(result.seated).toEqual([{ field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" }]);
    // The params are the moved copy, and the step's own are not written to.
    expect(result.params).toEqual({ ...before, from: 0.4 });
    expect(result.params).not.toBe(params);
    expect(params).toEqual(before);
  });

  it("asked is always the step's own station, also when the same end is moved twice", () => {
    // Keep-outs that overlap, as no two built beads do: the rule still says what it did.
    const overlapping: KeepOut = { by: "second", front: 0.35, rear: 0.5 };
    expect(seatSpan(span(0.3, 0.9), [middle, overlapping]).seated).toEqual([
      { field: "from", asked: 0.3, at: 0.4, against: "bead", by: "bead" },
      { field: "from", asked: 0.3, at: 0.5, against: "bead", by: "second" },
    ]);
  });

  it("with no bead built, every step is handed its own params object", () => {
    const params = span(0.08, 1);
    expect(seatSpan(params, [])).toEqual({ params, seated: [] });
    expect(seatSpan(params, []).params).toBe(params);
  });
});

describe("the last turns, which have one station and are moved whole", () => {
  const turns = (ends: number, wide: number, keepOuts: readonly KeepOut[]) => seatTurns(0.33, ends, wide, keepOuts);
  const place = (from: number, to: number) => ({ from: expect.closeTo(from, 12), to: expect.closeTo(to, 12) });

  it("lie in front of the place they are to end at, where there is room, and nothing is listed as moved", () => {
    expect(turns(0.5, 0.1, [])).toEqual({ ...place(0.4, 0.5), seated: [] });
    // Beside a bead, touching it on either side, they stay.
    expect(turns(0.5, 0.1, [middle])).toEqual({ ...place(0.4, 0.5), seated: [] });
    expect(turns(0.2, 0.1, [middle])).toEqual({ ...place(0.1, 0.2), seated: [] });
  });

  it("begin at the front end of the zone where they would reach past it: that is their place, and no move against a bead", () => {
    expect(turns(0.05, 0.1, [])).toEqual({ from: 0, to: 0.1, seated: [] });
    expect(turns(-0.004, 0.1, [])).toEqual({ from: 0, to: 0.1, seated: [] });
    expect(turns(0.1, 0.1, [])).toEqual({ from: 0, to: 0.1, seated: [] });
  });

  it("go right behind a bead that any part of them would lie under, with the step's own station and the edge they end at on the list", () => {
    const behind = { ...place(0.4, 0.5), seated: [{ field: "station", asked: 0.33, at: expect.closeTo(0.5, 12), against: "bead", by: "bead" }] };
    for (const ends of [0.21, 0.3, 0.4, 0.45, 0.499]) expect(turns(ends, 0.1, [middle]), String(ends)).toEqual(behind);
    // Pushed under a bead at the front end by the end of the zone, too.
    expect(turns(0.05, 0.1, [atFront])).toEqual({ ...place(0.25, 0.35), seated: [{ field: "station", asked: 0.33, at: expect.closeTo(0.35, 12), against: "bead", by: "head" }] });
  });

  it("go right in front of a bead that keeps all behind it", () => {
    expect(turns(0.95, 0.1, [atRear])).toEqual({ ...place(0.7, 0.8), seated: [{ field: "station", asked: 0.33, at: 0.8, against: "bead", by: "butt" }] });
  });

  it("behind one bead and into the next, they go behind that one as well, whichever was built first; where there is room between the two, they stay there", () => {
    const next: KeepOut = { by: "next", front: 0.45, rear: 0.6 };
    for (const both of [[middle, next], [next, middle]]) {
      expect(turns(0.3, 0.1, both)).toMatchObject({ ...place(0.6, 0.7), seated: [{ by: "bead" }, { by: "next" }] });
      expect(turns(0.3, 0.04, both)).toMatchObject({ ...place(0.4, 0.44), seated: [{ by: "bead" }] });
    }
  });

  it("have no place past the rear end of the zone, in front of a bead that is too near the front, or between two beads that are too close; a width less, they have", () => {
    expect(turns(0.1, 1.001, [])).toBeUndefined();
    expect(turns(0.1, 1, [])).toEqual({ from: 0, to: 1, seated: [] });
    expect(turns(0.3, 0.601, [middle])).toBeUndefined();
    expect(turns(0.3, 0.6, [middle])).toMatchObject(place(0.4, 1));
    expect(turns(0.9, 0.81, [atRear])).toBeUndefined();
    expect(turns(0.9, 0.8, [atRear])).toMatchObject(place(0, 0.8));
    expect(turns(0.9, 0.56, [atFront, atRear])).toBeUndefined();
    expect(turns(0.9, 0.54, [atFront, atRear])).toMatchObject(place(0.26, 0.8));
    expect(turns(0.3, 0.1, [{ by: "all", front: null, rear: null }])).toBeUndefined();
  });
});

describe("a station something is tied in at, which is not moved", () => {
  // What a tail_tie_in holds down: its bind, and its station at the rear end of it.
  const beads = [atFront, middle, atRear];

  it("is clear of a bead it does not reach, and of one it only touches, in front of it or behind it", () => {
    expect(heldClear({ from: 0.45, to: 0.5 }, beads)).toBeUndefined();
    expect(heldClear({ from: 0.4, to: 0.45 }, beads)).toBeUndefined();
    expect(heldClear({ from: 0.75, to: 0.8 }, beads)).toBeUndefined();
    expect(heldClear({ from: 0.15, to: 0.2 }, [middle])).toBeUndefined();
    expect(heldClear({ from: 0, to: 1 }, [])).toBeUndefined();
  });

  it("is not clear when the bind reaches under a bead, or across it, or lies under it: the reason has the stations and the bead's name", () => {
    expect(heldClear({ from: 0.39, to: 0.45 }, [middle])).toBe(
      'the step is held on the armature from station 0.39 to its own station 0.45, and the bead "bead" keeps the tying zone from station 0.2 to station 0.4: nothing is tied in on a bead, so use a station further from it',
    );
    for (const held of [{ from: 0.15, to: 0.21 }, { from: 0.25, to: 0.3 }, { from: 0.1, to: 0.9 }]) expect(heldClear(held, [middle])).toContain("nothing is tied in on a bead");
    // Beads at the ends of the zone, and the first one met of several.
    expect(heldClear({ from: 0.2, to: 0.3 }, [atRear, atFront])).toContain('the bead "head"');
    expect(heldClear({ from: 0.78, to: 0.81 }, [atRear, atFront])).toContain('the bead "butt"');
    expect(heldClear({ from: 0.22, to: 0.3 }, beads)).toContain('the bead "head"');
  });
});

describe("a bunch that is bound by its middle, whose station leaves room behind a bead", () => {
  const bunch = (station: number) => ({ station, tagTo: 0.6 });

  it("is moved back to that much behind the bead where it leaves less, or is under it, and is left alone from there on", () => {
    for (const station of [0.21, 0.4, 0.44]) expect(seatWaist(bunch(station), 0.05, [middle])).toEqual({ params: { station: 0.45, tagTo: 0.6 }, seated: [{ field: "station", asked: station, at: 0.45, against: "room", by: "bead" }] });
    for (const station of [0.45, 0.5, 0.2, 0.1]) {
      const params = bunch(station);
      const { params: built, seated } = seatWaist(params, 0.05, [middle, atRear]);
      expect(built).toBe(params);
      expect(seated).toEqual([]);
    }
  });

  it("behind one bead and too near the next, it goes behind that one too; and what is no number is left for the generator", () => {
    const next: KeepOut = { by: "next", front: 0.42, rear: 0.5 };
    expect(seatWaist(bunch(0.3), 0.05, [middle, next])).toEqual({
      params: { station: 0.55, tagTo: 0.6 },
      seated: [
        { field: "station", asked: 0.3, at: 0.45, against: "room", by: "bead" },
        { field: "station", asked: 0.3, at: 0.55, against: "room", by: "next" },
      ],
    });
    expect(seatWaist(bunch(NaN), 0.05, [middle]).seated).toEqual([]);
  });
});

describe("behind the tips that stand in front of a body", () => {
  const tips: KeepOut = { by: "bunch", front: null, rear: 0.3, tips: true };

  it("a span that would go further ends there, one behind them is left alone, and one all in front of them is refused", () => {
    expect(seatSpan(span(0.6, 0.1), [tips])).toEqual({ params: span(0.6, 0.3), seated: [{ field: "to", asked: 0.1, at: 0.3, against: "tips", by: "bunch" }] });
    const behind = span(0.6, 0.31);
    expect(seatSpan(behind, [tips]).params).toBe(behind);
    expect(seatSpan(span(0.25, 0.1), [tips]).refused).toBe(
      'from 0.25 to 0.1 lies under the tips of the bunch "bunch", which keep the tying zone from the front end of the tying zone to station 0.3: nothing is wound in front of them before a wing case is folded, so nothing of this step is left',
    );
  });
});

describe("stations that are not stations", () => {
  it.each([2, -0.1, Number.NaN, "0.3", undefined])("a from of %s is left for the generator to refuse", (from) => {
    const params = { ...span(0.3, 0.9), from } as unknown as ThreadWrapParams;
    expect(seatSpan(params, [middle])).toEqual({ params, seated: [] });
    expect(seatSpan(params, [middle]).params).toBe(params);
    const reversed = { ...span(0.9, 0.3), to: from } as unknown as ThreadWrapParams;
    expect(seatSpan(reversed, [middle]).params).toBe(reversed);
  });
});

/* ------------------------------------------------------------------ */
/* The rule for a span that is slid                                    */
/* ------------------------------------------------------------------ */

/** A surface of PROFILE_SAMPLES round samples, its radius given at each station. */
const level = (radius: (station: number) => number): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => radius(i / (PROFILE_SAMPLES - 1)));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};
/** A coil's span, as a wire_wrap step gives it. */
const coil = (from: number, to: number): WireWrapParams => ({ material: LIBRARY_LEAD, from, to, direction: "counter" });
/**
 * A countersunk bead in the middle of a zone 10 mm long: rims at stations 0.3
 * and 0.5, a bore 0.5 mm in radius as far as station 0.4, and a cone from
 * there out to 1 mm at the rear rim. Its keep-out reaches a little past each rim.
 */
const countersunk: BeadRoom = {
  by: "bead",
  keepOut: { front: 0.29, rear: 0.51 },
  span: { from: 0.3, to: 0.5 },
  bore: [
    { station: 0.3, radius_mm: 0.5 },
    { station: 0.4, radius_mm: 0.5 },
    { station: 0.5, radius_mm: 1 },
  ],
  holds: false,
};
/** The same bead with a plain bore: its two rims, both at the bore's radius. */
const plainBore: BeadRoom = { ...countersunk, bore: [{ station: 0.3, radius_mm: 0.5 }, { station: 0.5, radius_mm: 0.5 }] };
const ZONE = 10;
const shank = level(() => 0.25);

describe("sliding a coil at one bead", () => {
  it("from behind a countersunk bead: the end under it goes in through the rear rim and stops on the cone, where the cone is as narrow as the coil is wide", () => {
    // A 0.4 mm wire on a 0.25 mm shank is 0.65 mm from the axis. The cone narrows from 1 mm to 0.5 mm over 0.1 of the zone,
    // so it is 0.65 mm at 0.7 of the way in from the rear rim: station 0.43.
    const params = coil(0.35, 0.9);
    const before = structuredClone(params);
    const result = seatSlidSpan(params, [countersunk], shank, 0.4, ZONE);
    expect(result.refused).toBeUndefined();
    expect(result.seated).toHaveLength(1);
    expect(result.seated[0]).toMatchObject({ field: "from", asked: 0.35, against: "bore", by: "bead" });
    expect(result.seated[0]!.at).toBeCloseTo(0.43, 12);
    // A copy with that one station moved, and everything else the step's own.
    expect(result.params).toEqual({ ...before, from: result.seated[0]!.at });
    expect(result.params).not.toBe(params);
    expect(params).toEqual(before);
  });

  it.each([
    { name: "just under the bead", from: 0.5099 },
    { name: "behind where it will stop", from: 0.45 },
    { name: "in front of where it will stop", from: 0.35 },
    { name: "just inside the front edge", from: 0.2901 },
  ])("any from under the bead, $name, is built at the same place: only where the coil stops counts", ({ from }) => {
    expect(seatSlidSpan(coil(from, 0.9), [countersunk], shank, 0.4, ZONE).seated[0]!.at).toBeCloseTo(0.43, 12);
    // The same for a to: the end that is under the bead is the one that moves.
    const backward = seatSlidSpan(coil(0.9, from), [countersunk], shank, 0.4, ZONE);
    expect(backward.seated).toEqual([{ field: "to", asked: from, at: backward.params.to, against: "bore", by: "bead" }]);
    expect(backward.params.to).toBeCloseTo(0.43, 12);
    expect(backward.params.from).toBe(0.9);
  });

  it("a from on the keep-out's rear edge is not under the bead, and stays where it is", () => {
    const params = coil(0.51, 0.9);
    const result = seatSlidSpan(params, [countersunk], shank, 0.4, ZONE);
    expect(result).toEqual({ params, seated: [] });
    expect(result.params).toBe(params);
  });

  it.each([
    { name: "0.2 mm: narrower than the bore, it goes through the cone and the bore", diameter: 0.2, at: 0.3, against: "bore" },
    { name: "0.249 mm: just narrower than the bore", diameter: 0.249, at: 0.3, against: "bore" },
    { name: "0.25 mm: exactly as wide as the bore, it stops where the cone meets it", diameter: 0.25, at: 0.4, against: "bore" },
    { name: "0.5 mm: half way down the cone", diameter: 0.5, at: 0.45, against: "bore" },
    { name: "0.749 mm: just inside the rim", diameter: 0.749, at: 0.4998, against: "bore" },
    { name: "0.75 mm: exactly as wide as the mouth, it does not go in", diameter: 0.75, at: 0.51, against: "bead" },
    { name: "1 mm: wider than the mouth", diameter: 1, at: 0.51, against: "bead" },
  ] as const)("a wire of $name", ({ diameter, at, against }) => {
    const result = seatSlidSpan(coil(0.35, 0.9), [countersunk], shank, diameter, ZONE);
    expect(result.seated).toHaveLength(1);
    expect(result.seated[0]!.against).toBe(against);
    expect(result.seated[0]!.at).toBeCloseTo(at, 12);
    // It never goes past the far rim, and never stops outside the rim it came in by.
    if (against === "bore") {
      expect(result.seated[0]!.at).toBeGreaterThanOrEqual(countersunk.span.from);
      expect(result.seated[0]!.at).toBeLessThan(countersunk.span.to);
    } else expect(result.seated[0]!.at).toBe(countersunk.keepOut.rear);
  });

  it("a plain bore lets a coil in as far as the far rim or not at all", () => {
    expect(seatSlidSpan(coil(0.35, 0.9), [plainBore], shank, 0.2, ZONE).seated).toEqual([{ field: "from", asked: 0.35, at: 0.3, against: "bore", by: "bead" }]);
    expect(seatSlidSpan(coil(0.35, 0.9), [plainBore], shank, 0.25, ZONE).seated).toEqual([{ field: "from", asked: 0.35, at: 0.51, against: "bead", by: "bead" }]);
    expect(seatSlidSpan(coil(0.35, 0.9), [plainBore], shank, 0.4, ZONE).seated).toEqual([{ field: "from", asked: 0.35, at: 0.51, against: "bead", by: "bead" }]);
  });

  it("from in front of a countersunk bead: it meets the bore at the front rim, and once through it goes on to the rear rim", () => {
    // The rim it meets is the small hole. A coil wider than it rests against the bead, at the keep-out's front edge.
    expect(seatSlidSpan(coil(0.1, 0.45), [countersunk], shank, 0.4, ZONE).seated).toEqual([{ field: "to", asked: 0.45, at: 0.29, against: "bead", by: "bead" }]);
    expect(seatSlidSpan(coil(0.45, 0.1), [countersunk], shank, 0.4, ZONE).seated).toEqual([{ field: "from", asked: 0.45, at: 0.29, against: "bead", by: "bead" }]);
    // One that clears it goes through the bore and the widening cone to the far rim, and no further.
    expect(seatSlidSpan(coil(0.1, 0.45), [countersunk], shank, 0.2, ZONE).seated).toEqual([{ field: "to", asked: 0.45, at: 0.5, against: "bore", by: "bead" }]);
    expect(seatSlidSpan(coil(0.1, 0.31), [countersunk], shank, 0.2, ZONE).params).toMatchObject({ from: 0.1, to: 0.5 });
  });

  it("the other end on the keep-out's edge counts as outside the bead, on that side", () => {
    expect(seatSlidSpan(coil(0.35, 0.51), [countersunk], shank, 0.4, ZONE).seated[0]).toMatchObject({ field: "from", against: "bore" });
    expect(seatSlidSpan(coil(0.35, 0.29), [countersunk], shank, 0.2, ZONE).seated[0]).toMatchObject({ field: "from", at: 0.5, against: "bore" });
  });

  it("a bead that already holds something lets nothing more in: the coil rests against it, as a thread does", () => {
    const full: BeadRoom = { ...countersunk, holds: true };
    expect(seatSlidSpan(coil(0.35, 0.9), [full], shank, 0.4, ZONE).seated).toEqual([{ field: "from", asked: 0.35, at: 0.51, against: "bead", by: "bead" }]);
    expect(seatSlidSpan(coil(0.1, 0.45), [full], shank, 0.2, ZONE).seated).toEqual([{ field: "to", asked: 0.45, at: 0.29, against: "bead", by: "bead" }]);
    // Where a thread would be moved to: the same edges.
    expect(seatSpan(coil(0.35, 0.9), [{ by: "bead", ...full.keepOut }]).params).toEqual(seatSlidSpan(coil(0.35, 0.9), [full], shank, 0.4, ZONE).params);
  });

  it.each([
    { name: "both ends under it", from: 0.35, to: 0.45 },
    { name: "both ends under it, the other way", from: 0.5, to: 0.3 },
    { name: "both ends at one station under it", from: 0.4, to: 0.4 },
  ])("$name: refused, because a coil is slid in from one side", ({ from, to }) => {
    const params = coil(from, to);
    const result = seatSlidSpan(params, [countersunk], shank, 0.4, ZONE);
    expect(result.refused).toBe(
      `from ${from} to ${to} lies under the bead "bead", which keeps the tying zone from station 0.29 to station 0.51: ` +
        "a coil is slid into a bead from in front of it or from behind it, and neither end of this one lies outside the bead",
    );
    expect(result.seated).toEqual([]);
    expect(result.params).toBe(params);
  });

  it.each([
    { name: "from in front of it, to behind", from: 0.1, to: 0.9 },
    { name: "from behind it, to in front", from: 0.9, to: 0.1 },
    { name: "from one edge to the other", from: 0.29, to: 0.51 },
  ])("$name: the span runs across the bead, and the step is refused with the advice to split it, however thin the wire", ({ from, to }) => {
    const params = coil(from, to);
    for (const diameter of [0.4, 0.01]) {
      const result = seatSlidSpan(params, [countersunk], shank, diameter, ZONE);
      expect(result.refused).toBe(
        `from ${from} to ${to} runs across the bead "bead", which keeps the tying zone from station 0.29 to station 0.51: ` +
          "a coil is slid into a bead from one side and does not come out of the other, so split the step in two, one in front of the bead and one behind it",
      );
      expect(result.seated).toEqual([]);
      expect(result.params).toBe(params);
    }
  });

  it.each([
    { name: "both in front of it", from: 0.05, to: 0.2 },
    { name: "both behind it", from: 0.9, to: 0.6 },
    { name: "one on its rear edge, one behind", from: 0.51, to: 1 },
    { name: "one on its front edge, one in front", from: 0.29, to: 0 },
  ])("$name: the step is not touched, and is handed its own params object", ({ from, to }) => {
    const params = coil(from, to);
    const result = seatSlidSpan(params, [countersunk], shank, 0.4, ZONE);
    expect(result.params).toBe(params);
    expect(result.seated).toEqual([]);
    expect(result).not.toHaveProperty("refused");
  });

  it("with no bead built, every step is handed its own params object", () => {
    const params = coil(0.08, 0.54);
    expect(seatSlidSpan(params, [], shank, 0.4, ZONE)).toEqual({ params, seated: [] });
    expect(seatSlidSpan(params, [], shank, 0.4, ZONE).params).toBe(params);
  });
});

describe("the coil's width in a bore is taken from the surface it will lie on", () => {
  /** The shank, with something 0.15 mm thick on it between two stations. */
  const thickFrom = (from: number, to: number): RadiusProfile => level((s) => (s >= from && s <= to ? 0.4 : 0.25));
  const stop = (inside: RadiusProfile, params = coil(0.35, 0.9)): number => seatSlidSpan(params, [countersunk], inside, 0.4, ZONE).seated[0]!.at;

  it("something inside the bead makes the coil wider there, and it stops further out on the cone", () => {
    // 0.4 + 0.4 = 0.8 mm from the axis: the cone is that narrow 0.4 of the way in from the rear rim.
    expect(stop(thickFrom(0.3, 0.5))).toBeCloseTo(0.46, 12);
    // Anywhere between the rims counts, a little of it at the far rim too.
    expect(stop(thickFrom(0.3, 0.31))).toBeCloseTo(0.46, 12);
    expect(stop(thickFrom(0.45, 0.47))).toBeCloseTo(0.46, 12);
  });

  it("so does something within one wire diameter outside the rim it enters, and nothing further out or past the far rim does", () => {
    // One diameter of the 0.4 mm wire is 0.04 of the zone: from the rear rim at 0.5 out to 0.54.
    expect(stop(thickFrom(0.52, 0.535))).toBeCloseTo(0.46, 12);
    expect(stop(thickFrom(0.55, 0.9))).toBeCloseTo(0.43, 12);
    expect(stop(thickFrom(0, 0.29))).toBeCloseTo(0.43, 12);
    // Coming from the front, it is the front rim it enters: the stretch runs from one diameter in front of it to the rear rim.
    const thin = (inside: RadiusProfile) => seatSlidSpan(coil(0.1, 0.45), [countersunk], inside, 0.2, ZONE).seated[0]!;
    expect(thin(shank)).toMatchObject({ at: 0.5, against: "bore" });
    // 0.4 + 0.2 = 0.6 mm is wider than the 0.5 mm bore at the front rim: the coil rests against the bead.
    expect(thin(thickFrom(0.27, 0.285))).toMatchObject({ at: 0.29, against: "bead" });
    expect(thin(thickFrom(0.1, 0.27))).toMatchObject({ at: 0.5, against: "bore" });
    expect(thin(thickFrom(0.51, 0.9))).toMatchObject({ at: 0.5, against: "bore" });
  });

  it("something past the far rim that ends at the last sample before it is taken to reach in under it, because the surface runs straight between samples: the coil stops short, a known limit", () => {
    // The far rim, station 0.3, is half way between samples 76 and 77. Thick up to sample 75, the surface is bare again at 76.
    expect(stop(thickFrom(0, 75 / last))).toBeCloseTo(0.43, 12);
    // Thick up to sample 76, it is half as thick at the rim: 0.325 + 0.4 = 0.725 mm, which the cone is 0.55 of the way in.
    expect(stop(thickFrom(0, 76 / last))).toBeCloseTo(0.445, 12);
  });

  it("a coil too wide for the mouth on what lies under it rests against the bead", () => {
    const thick = level(() => 0.7);
    expect(seatSlidSpan(coil(0.35, 0.9), [countersunk], thick, 0.4, ZONE).seated).toEqual([{ field: "from", asked: 0.35, at: 0.51, against: "bead", by: "bead" }]);
  });
});

describe("sliding a coil at more than one bead", () => {
  const second: BeadRoom = { ...countersunk, by: "second", keepOut: { front: 0.69, rear: 0.91 }, span: { from: 0.7, to: 0.9 }, bore: countersunk.bore.map(({ station, radius_mm }) => ({ station: station + 0.4, radius_mm })) };

  it("goes through the beads in the order they were built, each seeing what the one before left", () => {
    // From under the first bead to under the second: one end goes into the rear of the first, the other meets the small hole of the second.
    const params = coil(0.35, 0.8);
    const result = seatSlidSpan(params, [countersunk, second], shank, 0.4, ZONE);
    expect(result.seated.map(({ field, against, by }) => [field, against, by])).toEqual([
      ["from", "bore", "bead"],
      ["to", "bead", "second"],
    ]);
    expect(result.params.from).toBeCloseTo(0.43, 12);
    expect(result.params.to).toBe(0.69);
    expect(seatSlidSpan(params, [second, countersunk], shank, 0.4, ZONE).seated.map((move) => move.by)).toEqual(["second", "bead"]);
    // asked is always the step's own station.
    expect(result.seated.map((move) => move.asked)).toEqual([0.35, 0.8]);
  });

  it("refuses a span that runs across a later bead, and still lists what the earlier one took in", () => {
    const result = seatSlidSpan(coil(0.35, 0.95), [countersunk, second], shank, 0.4, ZONE);
    expect(result.refused).toMatch(/^from 0\.43 to 0\.95 runs across the bead "second", which keeps the tying zone from station 0\.69 to station 0\.91: /);
    expect(result.seated).toHaveLength(1);
    expect(result.seated[0]).toMatchObject({ field: "from", asked: 0.35, against: "bore", by: "bead" });
    expect(result.params.from).toBeCloseTo(0.43, 12);
  });
});

describe("how far from its place a coil was wound", () => {
  const into = (field: "from" | "to", at: number, by = "bead"): Seated => ({ field, asked: 0.4, at, against: "bore", by });
  /** The push of a coil that lies from `from` to `to` after its end `field` went into the bore of `countersunk`. */
  const pushed = (from: number, to: number, field: "from" | "to", inside = shank, rooms: readonly BeadRoom[] = [countersunk]): number =>
    pushOf({ from, to }, [into(field, field === "from" ? from : to)], rooms, inside, ZONE);

  it("from behind the bead: the least that puts its front end at the keep-out's rear edge, toward the rear", () => {
    expect(pushed(0.45, 0.8, "from")).toBeCloseTo((0.51 - 0.45) * ZONE, 12);
    // Right through the bead, to its far rim.
    expect(pushed(0.3, 0.7, "from")).toBeCloseTo((0.51 - 0.3) * ZONE, 12);
  });

  it("from in front of the bead: the least that puts its rear end at the keep-out's front edge, toward the front, so less than 0", () => {
    expect(pushed(0.1, 0.35, "to")).toBeCloseTo((0.29 - 0.35) * ZONE, 12);
    expect(pushed(0.3, 0.5, "to")).toBeCloseTo((0.29 - 0.5) * ZONE, 12);
  });

  it("clears only the bead it went into: another one it lies clear behind has no say", () => {
    const nose: BeadRoom = { ...countersunk, by: "nose", keepOut: { front: null, rear: 0.05 }, span: { from: 0, to: 0.04 } };
    for (const rooms of [[countersunk, nose], [nose, countersunk]]) expect(pushed(0.12, 0.35, "to", shank, rooms)).toBeCloseTo((0.29 - 0.35) * ZONE, 12);
  });

  it("which of the step's ends went in does not matter, only which end of the coil: a coil wound from the rear is pushed alike", () => {
    // `to` went in, and it is the front end: the step runs from the rear.
    expect(pushOf({ from: 0.45, to: 0.8 }, [into("to", 0.45)], [countersunk], shank, ZONE)).toBe(pushed(0.45, 0.8, "from"));
  });

  it("is 0 for a coil that went into no bore: one that was not moved, and one that rests against the bead", () => {
    expect(pushOf({ from: 0.6, to: 0.8 }, [], [countersunk], shank, ZONE)).toBe(0);
    expect(pushOf({ from: 0.51, to: 0.8 }, [{ ...into("from", 0.51), against: "bead" }], [countersunk], shank, ZONE)).toBe(0);
  });

  it("may reach the end of the tying zone, and is 0 where it would pass it", () => {
    expect(pushed(0.45, 0.94, "from")).toBeCloseTo(0.6, 12);
    expect(pushed(0.45, 0.9401, "from")).toBe(0);
    expect(pushed(0.06, 0.35, "to")).toBeCloseTo(-0.6, 12);
    expect(pushed(0.0599, 0.35, "to")).toBe(0);
  });

  it("is 0 where the surface is not level from the coil's place to where it would be wound, and does not mind what lies outside that", () => {
    // Behind the bead the coil lies from 0.45 to 0.8 and would be wound from 0.51 to 0.86.
    const step = (at: number, height: number) => level((s) => (s < at ? 0.25 : height));
    for (const at of [0.46, 0.55, 0.79, 0.81, 0.855]) {
      expect(pushed(0.45, 0.8, "from", step(at, 0.28)), `a rise at ${at}`).toBe(0);
      expect(pushed(0.45, 0.8, "from", step(at, 0.2)), `a fall at ${at}`).toBe(0);
    }
    // In front of it, from 0.1 to 0.35, and wound from 0.04 to 0.29.
    for (const at of [0.05, 0.2, 0.32]) expect(pushed(0.1, 0.35, "to", step(at, 0.28)), `a rise at ${at}`).toBe(0);
    for (const at of [0.03, 0.36]) expect(pushed(0.1, 0.35, "to", step(at, 0.28)), `a rise at ${at}`).toBeCloseTo(-0.6, 12);
    for (const at of [0.44, 0.87]) expect(pushed(0.45, 0.8, "from", step(at, 0.28)), `a rise at ${at}`).toBeCloseTo(0.6, 12);
    // One raised sample is enough: 0.6 of the way along is sample 153.
    const bump = level((s) => (Math.round(s * (PROFILE_SAMPLES - 1)) === 153 ? 0.26 : 0.25));
    expect(pushed(0.45, 0.8, "from", bump)).toBe(0);
    // A slope is not level either, however gentle.
    expect(pushed(0.45, 0.8, "from", level((s) => 0.25 + 0.001 * s))).toBe(0);
    // Rounding is: a layer's height is a sum.
    expect(pushed(0.45, 0.8, "from", level((s) => (s < 0.6 ? 0.1 + 0.2 : 0.3)))).toBeCloseTo(0.6, 12);
    // The surface runs straight between samples, so one just outside an end counts: 114 is the last before 0.45, and 220 the first after 0.86.
    for (const sample of [114, 220]) {
      const edge = level((s) => (Math.round(s * (PROFILE_SAMPLES - 1)) === sample ? 0.3 : 0.25));
      expect(pushed(0.45, 0.8, "from", edge), `sample ${sample} raised`).toBe(0);
    }
  });

  it("is 0 where the section changes and its radius does not: a round place, and flats behind it", () => {
    const flats: RadiusProfile = { ...shank, cornerRadii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => (i / (PROFILE_SAMPLES - 1) > 0.82 ? 0.1 : 0.25)) };
    expect(pushed(0.45, 0.8, "from", flats)).toBe(0);
    expect(pushed(0.45, 0.7, "from", flats)).toBeCloseTo(0.6, 12);
  });

  it("is 0 where it would be wound under another bead or across one, and may rest against it", () => {
    const behind = (front: number, rear: number | null): BeadRoom => ({ ...countersunk, by: "butt", keepOut: { front, rear }, span: { from: front, to: rear ?? 1 } });
    // Wound from 0.51 to 0.86.
    expect(pushed(0.45, 0.8, "from", shank, [countersunk, behind(0.86, null)])).toBeCloseTo(0.6, 12);
    expect(pushed(0.45, 0.8, "from", shank, [countersunk, behind(0.85, null)])).toBe(0);
    expect(pushed(0.45, 0.8, "from", shank, [behind(0.85, 0.95), countersunk])).toBe(0);
    // A small bead behind the coil in its place, which it would be wound across.
    expect(pushed(0.45, 0.8, "from", shank, [countersunk, behind(0.81, 0.83)])).toBe(0);
  });

  it("is 0 for a coil with an end in each of two beads: there is no place clear of both", () => {
    const rearBead: BeadRoom = { ...countersunk, by: "butt", keepOut: { front: 0.7, rear: 0.9 }, span: { from: 0.71, to: 0.89 } };
    expect(pushOf({ from: 0.45, to: 0.75 }, [into("from", 0.45), into("to", 0.75, "butt")], [countersunk, rearBead], shank, ZONE)).toBe(0);
  });

  it("through one bead and into the next, side by side: wound behind both", () => {
    const next: BeadRoom = { ...countersunk, by: "next", keepOut: { front: 0.09, rear: 0.31 }, span: { from: 0.1, to: 0.3 } };
    for (const rooms of [[countersunk, next], [next, countersunk]]) {
      expect(pushOf({ from: 0.25, to: 0.6 }, [into("from", 0.3), into("from", 0.25, "next")], rooms, shank, ZONE)).toBeCloseTo((0.51 - 0.25) * ZONE, 12);
    }
  });
});

describe("spans and wires that cannot be seated", () => {
  it.each([2, -0.1, Number.NaN, "0.3", undefined])("a from of %s is left for the generator to refuse", (from) => {
    const params = { ...coil(0.35, 0.9), from } as unknown as WireWrapParams;
    expect(seatSlidSpan(params, [countersunk], shank, 0.4, ZONE)).toEqual({ params, seated: [] });
    expect(seatSlidSpan(params, [countersunk], shank, 0.4, ZONE).params).toBe(params);
    const reversed = { ...coil(0.9, 0.35), to: from } as unknown as WireWrapParams;
    expect(seatSlidSpan(reversed, [countersunk], shank, 0.4, ZONE).params).toBe(reversed);
  });

  it.each([0, -0.4, Number.NaN, Infinity, "0.4", undefined])("a wire with a diameter of %s is not seated at all", (diameter) => {
    const params = coil(0.35, 0.9);
    expect(seatSlidSpan(params, [countersunk], shank, diameter as number, ZONE)).toEqual({ params, seated: [] });
    expect(seatSlidSpan(params, [countersunk], shank, diameter as number, ZONE).params).toBe(params);
    // Nor is a span refused that a wire with a diameter would be.
    expect(seatSlidSpan(coil(0.35, 0.45), [countersunk], shank, diameter as number, ZONE)).not.toHaveProperty("refused");
  });
});

/* ------------------------------------------------------------------ */
/* The runner                                                          */
/* ------------------------------------------------------------------ */

const beadStep = (material: string, station: number, id = "bead"): BeadStep => ({ id, op: "bead", params: { material, station } });
const thread = (from: number, to: number, more: Partial<ThreadWrapParams> = {}): ThreadWrapStep => ({
  id: "thread",
  op: "thread_wrap",
  params: { material: "thread_8_0_black", from, to, pitch_mm: 0.3, ...more },
});

/** Every buffer and count of a thread, as plain arrays, so two can be compared with toEqual. */
const ribbon = (result: ThreadWrapResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  counts: [result.geometry.vertexCount, result.geometry.sectionCount, result.geometry.segmentCount],
});
const surface = (profile: RadiusProfile) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

function builtThread(outcome: StepOutcome | undefined): Extract<StepOutcome, { kind: "thread" }> {
  if (outcome?.status !== "built" || outcome.kind !== "thread") throw new Error(`expected a built thread, got ${outcome?.status ?? "nothing"}`);
  return outcome;
}
function refused(outcome: StepOutcome | undefined): Extract<StepOutcome, { status: "refused" }> {
  if (outcome?.status !== "refused") throw new Error(`expected a refused step, got ${outcome?.status ?? "nothing"}`);
  return outcome;
}

interface Stage {
  readonly name: string;
  readonly armature: { readonly model: string; readonly size: string };
  readonly geometry: ArmatureGeometry;
  readonly bead: BeadStep;
  readonly material: string;
  /** The keep-out's edges, as sample numbers out of 255. */
  readonly front: number;
  readonly rear: number;
}

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");
const STAGES: readonly Stage[] = [
  // The library's bead from station 0.3 to 0.5145 of the size 14 hook.
  { name: "the size 14 hook", armature: { model: "nymph_2xl_2xh", size: "14" }, geometry: hook, bead: beadStep(LIBRARY_BEAD, 0.3), material: "thread_8_0_black", front: 76, rear: 132 },
  // A made-up 5.0 / 3.2 bead from station 0.5 to 0.6537 of the 25 mm round tube.
  { name: "the round tube", armature: { model: "tube_plastic_3mm", size: "25mm" }, geometry: tube, bead: beadStep("tube_bead", 0.5), material: "thread_8_0_red", front: 127, rear: 167 },
];

describe.each(STAGES)("a thread wrap after a bead on $name", ({ armature, geometry, bead: beadOn, material, front, rear }) => {
  const frontEdge = front / 255;
  const rearEdge = rear / 255;
  const under = (frontEdge + rearEdge) / 2;
  /** The bead and one thread after it, in a pattern the schema's own checks accept, and what the runner makes of them. */
  const run = (step: ThreadWrapStep) => {
    const pattern = accepted(armature, [beadOn, step], beads);
    return { ...stackSteps(pattern, geometry, beads), pattern };
  };
  const wrap = (from: number, to: number, more: Partial<ThreadWrapParams> = {}) => thread(from, to, { material, ...more });
  const placed = bead(beadOn.params, geometry, bareRadiusProfile(geometry), 7, beads);

  it("the bead's keep-out is the runner's, with the bead step's id", () => {
    const { keepOuts } = run(wrap(0.05, 0.1));
    expect(keepOuts).toEqual([{ by: "bead", front: frontEdge, rear: rearEdge }]);
    expect(placed.keepOut).toEqual({ front: frontEdge, rear: rearEdge });
  });

  it.each([
    { name: "from under the bead, to behind it", from: under, to: 0.95, field: "from", edge: "rear" },
    { name: "to under the bead, from behind it", from: 0.95, to: under, field: "to", edge: "rear" },
    { name: "from under the bead, to in front of it", from: under, to: 0.05, field: "from", edge: "front" },
    { name: "to under the bead, from in front of it", from: 0.05, to: under, field: "to", edge: "front" },
  ] as const)("$name: the end under it is built at the bead's edge, and the outcome says so", ({ from, to, field, edge }) => {
    const step = wrap(from, to);
    const { steps, surface: after, pattern } = run(step);
    const at = edge === "rear" ? rearEdge : frontEdge;
    const outcome = builtThread(steps[1]);
    const seated: Seated[] = [{ field, asked: field === "from" ? from : to, at, against: "bead", by: "bead" }];
    expect(outcome.seated).toEqual(seated);
    // The outcome carries the pattern's own step, with the stations the pattern gives.
    expect(outcome.step).toBe(pattern.steps[1]);
    expect(outcome.step).toEqual(step);
    // It is the generator's own thread, for the moved stations, on the surface the bead left.
    const moved = { ...step.params, [field]: at };
    const expected = threadWrap(moved, geometry, placed.over, 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(expected));
    expect(surface(outcome.wrap.over)).toEqual(surface(expected.over));
    expect(surface(after)).toEqual(surface(expected.over));
    // Seated on a sample the bead did not write, it is bit for bit the thread on the bare armature over the same span.
    const bare = threadWrap(moved, geometry, bareRadiusProfile(geometry), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
    // And the surface after it is the bead's where the bead is, and that thread's everywhere else.
    for (let i = 0; i <= 255; i++) {
      const source = i > front && i < rear ? placed.over : bare.over;
      expect(outcome.wrap.over.radii_mm[i]).toBe(source.radii_mm[i]);
      expect(outcome.wrap.over.cornerRadii_mm[i]).toBe(source.cornerRadii_mm[i]);
    }
  });

  it("both ends under the bead: refused, and the surface stays the bead's", () => {
    const { steps, surface: after } = run(wrap(under - 0.01, under + 0.01));
    const outcome = refused(steps[1]);
    expect(outcome.reason).toContain('lies under the bead "bead"');
    expect(outcome.reason).toContain("nothing of this step is left");
    expect(outcome).not.toHaveProperty("seated");
    expect(surface(after)).toEqual(surface(placed.over));
  });

  it.each([
    { name: "front to rear", from: 0.05, to: 0.95 },
    { name: "rear to front", from: 0.95, to: 0.05 },
  ])("across the bead, $name: refused, with the advice to split the step", ({ from, to }) => {
    const { steps, surface: after } = run(wrap(from, to));
    const outcome = refused(steps[1]);
    expect(outcome.reason).toContain('runs across the bead "bead"');
    expect(outcome.reason).toContain("split the step in two, one in front of the bead and one behind it");
    expect(outcome).not.toHaveProperty("seated");
    expect(surface(after)).toEqual(surface(placed.over));
  });

  it.each([
    { name: "behind the bead", from: rearEdge + 0.02, to: 0.95 },
    { name: "in front of the bead", from: 0.03, to: frontEdge - 0.02 },
    { name: "starting on the bead's rear edge", from: rearEdge, to: 0.95 },
    { name: "ending on the bead's front edge", from: 0.03, to: frontEdge },
  ])("clear of the bead, $name: not touched, and built as the generator builds it by hand", ({ from, to }) => {
    const step = wrap(from, to);
    const outcome = builtThread(run(step).steps[1]);
    expect(outcome).not.toHaveProperty("seated");
    const expected = threadWrap(step.params, geometry, placed.over, 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(expected));
    expect(surface(outcome.wrap.over)).toEqual(surface(expected.over));
  });

  it("a step that is seated and then refused says what was moved, in its reason and on its outcome", () => {
    // From under the bead to a little behind it: once seated, the span is shorter than the thread is wide.
    const to = rearEdge + 0.05 / geometry.tyingZone.length_mm;
    const { steps, surface: after } = run(wrap(under, to));
    const outcome = refused(steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: under, at: rearEdge, against: "bead", by: "bead" }]);
    // The generator's own reason, word for word, and then the move.
    let generators = "";
    try {
      threadWrap({ ...wrap(under, to).params, from: rearEdge }, geometry, placed.over, 7, beads);
    } catch (error) {
      generators = (error as Error).message;
    }
    expect(generators).toContain("which leaves no room for a thread 0.12 mm wide to travel");
    // The station the runner moved the end to is a profile sample: the generator shows it to six figures, as the runner does.
    expect(generators.startsWith(`from ${Number(rearEdge.toPrecision(6))} to ${Number(to.toPrecision(6))} is `)).toBe(true);
    expect(outcome.reason.startsWith(generators)).toBe(true);
    expect(outcome.reason.slice(generators.length)).toBe(
      ` (the step was seated first: from was moved from station ${Number(under.toPrecision(6))} to station ${Number(rearEdge.toPrecision(6))}, to rest against the bead "bead")`,
    );
    expect(surface(after)).toEqual(surface(placed.over));
  });
});

describe("a thread wrap after two beads", () => {
  const steps = (wrap: ThreadWrapStep) => [beadStep(LIBRARY_BEAD, 0.3), beadStep(LIBRARY_BEAD, 0.6, "second"), wrap];
  const run = (wrap: ThreadWrapStep) => stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, steps(wrap), beads), hook, beads);

  it("both beads build, and each keeps its own stretch of the zone", () => {
    expect(run(thread(0.05, 0.1)).keepOuts).toEqual([
      { by: "bead", front: 76 / 255, rear: 132 / 255 },
      { by: "second", front: 152 / 255, rear: 208 / 255 },
    ]);
  });

  it("between them, an end under each: both are moved, one to each bead, and the thread is the bare armature's over that span", () => {
    const wrap = thread(0.4, 0.7);
    const outcome = builtThread(run(wrap).steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.4, at: 132 / 255, against: "bead", by: "bead" },
      { field: "to", asked: 0.7, at: 152 / 255, against: "bead", by: "second" },
    ]);
    const bare = threadWrap({ ...wrap.params, from: 132 / 255, to: 152 / 255 }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });

  it("moved by the first and then refused by the second: the outcome lists the move, and the reason ends with it", () => {
    const outcome = refused(run(thread(0.4, 0.95)).steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.4, at: 132 / 255, against: "bead", by: "bead" }]);
    expect(outcome.reason).toBe(
      'from 0.517647 to 0.95 runs across the bead "second", which keeps the tying zone from station 0.596078 to station 0.815686: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it " +
        '(the step was seated first: from was moved from station 0.4 to station 0.517647, to rest against the bead "bead")',
    );
  });
});

describe("two beads side by side", () => {
  const N14 = { model: "nymph_2xl_2xh", size: "14" } as const;
  /** The library bead's length, as a share of a tying zone. */
  const lengthOn = (geometry: ArmatureGeometry, material: string): number =>
    bead({ material, station: 0 }, geometry, bareRadiusProfile(geometry), 0, beads).geometry.length_mm / geometry.tyingZone.length_mm;
  const hookLength = lengthOn(hook, LIBRARY_BEAD);

  it("two beads that touch both build, and their keep-outs share a sample", () => {
    const first = bead({ material: LIBRARY_BEAD, station: 0.2 }, hook, bareRadiusProfile(hook), 0, beads);
    const { steps, keepOuts } = stackSteps(accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, first.span.to, "b")], beads), hook, beads);
    expect(steps.map(({ status }) => status)).toEqual(["built", "built"]);
    // The first bead's rear rim lies between samples 105 and 106: 106 is the first it did not write, and 105 the last in front of the second.
    expect(keepOuts).toEqual([
      { by: "a", front: 50 / 255, rear: 106 / 255 },
      { by: "b", front: 105 / 255, rear: 161 / 255 },
    ]);
  });

  it("a thread from under the first to under the second: moved by the first, then refused as lying under the second, with the move still listed", () => {
    const first = bead({ material: LIBRARY_BEAD, station: 0.2 }, hook, bareRadiusProfile(hook), 0, beads);
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, first.span.to, "b"), thread(0.25, first.span.to + 0.05)], beads);
    const { steps, surface: after } = stackSteps(pattern, hook, beads);
    expect(steps.map(({ status }) => status)).toEqual(["built", "built", "refused"]);
    const outcome = refused(steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "a" }]);
    expect(outcome.reason).toBe(
      'from 0.415686 to 0.464499 lies under the bead "b", which keeps the tying zone from station 0.411765 to station 0.631373: ' +
        "nothing is wound on a bead, so nothing of this step is left " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "a")',
    );
    // The refused thread leaves the surface the second bead's.
    const second = steps[1]!;
    if (second.status !== "built" || second.kind !== "bead") throw new Error("the second bead is built");
    expect(after).toBe(second.bead.over);
  });

  it("an end under each of two beads 0.046 mm apart: both are moved, the generator refuses what is left, and the reason lists both moves", () => {
    // Their rims are 0.004 of the zone apart, 0.046 mm, with one sample between them: it is the edge of both keep-outs.
    const secondFrom = 0.2 + hookLength + 0.004;
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "a"), beadStep(LIBRARY_BEAD, secondFrom, "b"), thread(0.25, secondFrom + 0.05)], beads);
    const { steps, keepOuts } = stackSteps(pattern, hook, beads);
    expect(keepOuts[0]!.rear).toBe(106 / 255);
    expect(keepOuts[1]!.front).toBe(106 / 255);
    // Once seated, both ends are on that one sample, and nothing is left to wrap.
    const outcome = refused(steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "a" },
      { field: "to", asked: secondFrom + 0.05, at: 106 / 255, against: "bead", by: "b" },
    ]);
    expect(outcome.reason).toBe(
      "from and to are the same station (0.415686), so there is nothing to wrap " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "a"; ' +
        `to was moved from station ${Number((secondFrom + 0.05).toPrecision(6))} to station 0.415686, to rest against the bead "b")`,
    );
  });

  // Keep-outs are taken one at a time, in the order the beads were built: two beads side by side are not treated as one.
  // So one thread, from under the front bead to behind the rear one, has three outcomes (the header of seating.ts).
  it("front bead first, touching: the end is moved to the front bead's rear edge, then to the rear bead's, and the thread is built behind both", () => {
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "front"), beadStep(LIBRARY_BEAD, 0.2 + hookLength, "rear"), thread(0.25, 0.2 + 2 * hookLength + 0.1)], beads);
    const outcome = builtThread(stackSteps(pattern, hook, beads).steps[2]);
    expect(outcome.seated).toEqual([
      { field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "front" },
      { field: "from", asked: 0.25, at: 161 / 255, against: "bead", by: "rear" },
    ]);
    const bare = threadWrap({ ...thread(0.25, 0.2 + 2 * hookLength + 0.1).params, from: 161 / 255 }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });

  it("front bead first, a sample and a half apart: the end is moved once, and the thread is refused as running across the rear bead", () => {
    const pattern = accepted(N14, [beadStep(LIBRARY_BEAD, 0.2, "front"), beadStep(LIBRARY_BEAD, 0.2 + hookLength + 1.5 / 255, "rear"), thread(0.25, 0.2 + 2 * hookLength + 0.1)], beads);
    const outcome = refused(stackSteps(pattern, hook, beads).steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.25, at: 106 / 255, against: "bead", by: "front" }]);
    expect(outcome.reason).toBe(
      'from 0.415686 to 0.728999 runs across the bead "rear", which keeps the tying zone from station 0.419608 to station 0.635294: ' +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it " +
        '(the step was seated first: from was moved from station 0.25 to station 0.415686, to rest against the bead "front")',
    );
  });

  it("rear bead first, as a tube needs, touching: the thread is refused as running across the rear bead, and nothing is moved", () => {
    const tubeLength = lengthOn(tube, "tube_bead");
    const steps = [beadStep("tube_bead", 0.3 + tubeLength, "rear"), beadStep("tube_bead", 0.3, "front"), thread(0.35, 0.3 + 2 * tubeLength + 0.1, { material: "thread_8_0_red" })];
    const stack = stackSteps(accepted({ model: "tube_plastic_3mm", size: "25mm" }, steps, beads), tube, beads);
    expect(stack.steps.map(({ status }) => status)).toEqual(["built", "built", "refused"]);
    // The two keep-outs share a sample here too.
    expect(stack.keepOuts[1]!.rear!).toBeGreaterThan(stack.keepOuts[0]!.front!);
    const outcome = refused(stack.steps[2]);
    expect(outcome).not.toHaveProperty("seated");
    expect(outcome.reason).toMatch(/^from 0\.35 to 0\.\d+ runs across the bead "rear", which keeps the tying zone from station 0\.\d+ to station 0\.\d+: nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it$/);
  });
});

describe("a bead at an end of the tying zone", () => {
  it("at the front end of the hook: a thread from station 0 starts behind it", () => {
    const { steps, keepOuts } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadStep(LIBRARY_BEAD, 0), thread(0, 0.9)], beads), hook, beads);
    expect(keepOuts).toEqual([{ by: "bead", front: null, rear: 55 / 255 }]);
    expect(builtThread(steps[1]).seated).toEqual([{ field: "from", asked: 0, at: 55 / 255, against: "bead", by: "bead" }]);
  });

  it("at the rear end of the hook: a thread to station 1 stops in front of it", () => {
    const length = bead({ material: LIBRARY_BEAD, station: 0 }, hook, bareRadiusProfile(hook), 0, beads).geometry.length_mm;
    const station = 1 - length / 11.5;
    const { steps, keepOuts } = stackSteps(accepted({ model: "nymph_2xl_2xh", size: "14" }, [beadStep(LIBRARY_BEAD, station), thread(0.1, 1)], beads), hook, beads);
    const front = Math.floor(station * 255) / 255;
    expect(keepOuts).toEqual([{ by: "bead", front, rear: null }]);
    const outcome = builtThread(steps[1]);
    expect(outcome.seated).toEqual([{ field: "to", asked: 1, at: front, against: "bead", by: "bead" }]);
    const bare = threadWrap({ ...thread(0.1, 1).params, to: front }, hook, bareRadiusProfile(hook), 7, beads);
    expect(ribbon(outcome.wrap)).toEqual(ribbon(bare));
  });
});

/* ------------------------------------------------------------------ */
/* The runner and a coil                                               */
/* ------------------------------------------------------------------ */

const wire = (from: number, to: number, more: Partial<WireWrapParams> = {}, id = "weight"): WireWrapStep => ({ id, op: "wire_wrap", params: { material: LIBRARY_LEAD, from, to, ...more } });
function builtWire(outcome: StepOutcome | undefined): Extract<StepOutcome, { kind: "wire" }> {
  if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error(`expected a built wire, got ${outcome?.status ?? "nothing"}`);
  return outcome;
}
/** Every buffer and number of a coil, and the surface it leaves, as plain arrays, so two can be compared with toEqual. */
const coilOf = (result: WireWrapResult) => ({
  material: result.material,
  totalTurns: result.totalTurns,
  span: result.span,
  positions: Array.from(result.geometry.positions),
  normals: Array.from(result.geometry.normals),
  u: Array.from(result.geometry.u),
  indices: Array.from(result.geometry.indices),
  counts: [result.geometry.vertexCount, result.geometry.sectionCount, result.geometry.segmentCount, result.geometry.sides],
  over: surface(result.over),
});
const NYMPH_14 = { model: "nymph_2xl_2xh", size: "14" } as const;
const TUBE_25 = { model: "tube_plastic_3mm", size: "25mm" } as const;
/** Float32 positions a few millimetres from the origin are good to about a millionth of a millimetre. */
const EPS = 1e-6;
const last = PROFILE_SAMPLES - 1;
/** The lead wire's diameter. */
const LEAD = 0.38;

/**
 * The outline of a bead with a sphere of radius R and a bore of radius b
 * (bead.ts, B2 and B3), written out here on its own: its length, and the free
 * radius inside it at a distance behind its front rim.
 */
function outlineOf(R: number, b: number, countersunk: boolean) {
  const h = Math.sqrt(R * R - b * b);
  const mouth = countersunk ? Math.min(2 * b, 0.7 * R) : b;
  const length = h + Math.sqrt(R * R - mouth * mouth);
  const depth = countersunk ? 0.4 * length : 0;
  const boreAt = (behindFrontRim_mm: number): number => (behindFrontRim_mm > length - depth ? b + ((mouth - b) * (behindFrontRim_mm - (length - depth))) / depth : b);
  return { mouth, length, depth, boreAt };
}

/** How far each vertex of a coil is from the axis of a straight zone along +X, and how far along it. */
const vertices = (result: WireWrapResult): { x: number; r: number }[] =>
  Array.from({ length: result.geometry.vertexCount }, (_, i) => ({
    x: result.geometry.positions[3 * i]!,
    r: Math.hypot(result.geometry.positions[3 * i + 1]!, result.geometry.positions[3 * i + 2]!),
  }));

describe("the Pheasant Tail Nymph's lead wire and its bead", () => {
  const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
  const { steps, surface: after } = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, 2) }, hook, materials);
  const placed = bead({ material: NYMPH_BEAD, station: 0 }, hook, bareRadiusProfile(hook), pattern.seed, materials);
  // The bead is 2.8 / 1.1 and countersunk. The coil on the 0.48 mm shank is 0.24 + 0.38 from the axis, and stops where
  // the cone is as narrow as that.
  const outline = outlineOf(1.4, 0.55, true);
  const inside_mm = (outline.depth * (outline.mouth - (0.24 + LEAD))) / (outline.mouth - 0.55);
  const stop = (outline.length - inside_mm) / 11.5;

  it("the pattern winds the lead after the bead, up to station 0.08, which is under the bead", () => {
    expect(pattern.steps.slice(0, 2).map((step) => [step.id, step.op])).toEqual([["bead", "bead"], ["weight", "wire_wrap"]]);
    expect(pattern.steps[0]!.params).toEqual({ material: NYMPH_BEAD, station: 0 });
    expect(pattern.steps[1]!.params).toEqual({ material: LIBRARY_LEAD, from: 0.5, to: 0.08 });
    expect(placed.keepOut).toEqual({ front: null, rear: 51 / 255 });
  });

  it("the coil's front end is taken into the countersink, to the station worked out here from the cone: 0.132285, 0.7660 mm inside the rear rim", () => {
    const outcome = builtWire(steps[1]);
    expect(outcome.seated).toHaveLength(1);
    expect(outcome.seated![0]).toMatchObject({ field: "to", asked: 0.08, against: "bore", by: "bead" });
    const at = outcome.seated![0]!.at;
    expect(at).toBeCloseTo(stop, 12);
    expect(at).toBeCloseTo(0.132285, 6);
    expect(inside_mm).toBeCloseTo(0.766, 4);
    expect(outcome.wrap.span).toEqual({ from: at, to: 0.5 });
    // 10.13 turns, 2.02 of them in front of the bead's rear rim and out of sight.
    expect(outcome.wrap.totalTurns).toBeCloseTo(((0.5 - stop) * 11.5) / LEAD - 1, 12);
    expect(outcome.wrap.totalTurns).toBeCloseTo(10.13, 2);
    expect(((placed.span.to - at) * 11.5) / LEAD).toBeCloseTo(2.02, 2);
    // The outcome carries the pattern's own step, with the stations the pattern gives.
    expect(outcome.step).toBe(pattern.steps[1]);
    expect(pattern.steps[1]!.params).toMatchObject({ to: 0.08 });
  });

  it("it is the generator's own coil for the moved station, on the surface inside the bead: the bare shank, not the sphere", () => {
    const outcome = builtWire(steps[1]);
    const moved = { ...(pattern.steps[1] as WireWrapStep).params, to: outcome.seated![0]!.at };
    expect(coilOf(outcome.wrap)).toEqual(coilOf(wireWrap(moved, hook, bareRadiusProfile(hook), pattern.seed, materials)));
    // On the surface the bead left, the same coil would be wound over the sphere.
    const onSphere = wireWrap(moved, hook, placed.over, pattern.seed, materials);
    expect(Math.max(...vertices(onSphere).map(({ r }) => r))).toBeGreaterThan(1.4);
    expect(Math.max(...vertices(outcome.wrap).map(({ r }) => r))).toBeCloseTo(0.24 + LEAD, 6);
  });

  it("at every station inside the bead the coil is within the bore, and its front end touches the cone", () => {
    const outcome = builtWire(steps[1]);
    const rearRim_mm = placed.span.to * 11.5;
    expect(rearRim_mm).toBeCloseTo(outline.length, 12);
    let insideBead = 0;
    let closest = Infinity;
    let front = Infinity;
    for (const { x, r } of vertices(outcome.wrap)) {
      front = Math.min(front, x);
      if (x > rearRim_mm) continue;
      insideBead++;
      const room = outline.boreAt(x) - r;
      expect(room).toBeGreaterThan(-EPS);
      closest = Math.min(closest, room);
    }
    // 51 sections of 12 vertices lie in front of the rear rim: the 0.77 mm inside it, less half a diameter at the end.
    expect(insideBead).toBe(51 * 12);
    // No part of it is in front of where the cone stops it, and there the cone is exactly as wide as the coil.
    expect(front).toBeGreaterThan(stop * 11.5 - EPS);
    expect(outline.boreAt(stop * 11.5)).toBeCloseTo(0.24 + LEAD, 12);
    // The tube's own widest point is half a diameter behind its end, where the cone has already widened a little.
    expect(closest).toBeGreaterThan(0);
    expect(closest).toBeLessThan(0.12);
  });

  it("the samples the bead wrote still hold the sphere afterwards, and the coil's surface begins behind them", () => {
    const outcome = builtWire(steps[1]);
    // The runner's surface: the sphere at the bead's samples, the coil's crests behind it as far as the sample after its rear end, then the shank.
    for (let i = 0; i <= last; i++) {
      const expected = i <= 50 ? placed.over.radii_mm[i]! : i <= 128 ? 0.24 + LEAD : 0.24;
      expect(after.radii_mm[i]).toBeCloseTo(expected, 12);
      expect(after.cornerRadii_mm[i]).toBe(after.radii_mm[i]);
      if (i <= 50) expect(after.radii_mm[i]).toBe(placed.over.radii_mm[i]);
    }
    expect(Math.ceil(0.5 * last)).toBe(128);
    expect(after.radii_mm[50]!).toBeGreaterThan(1);
    // The coil's own result is the generator's, on the surface inside the bead: there the coil's crests reach into the bore.
    expect(outcome.wrap.over.radii_mm[40]).toBeCloseTo(0.24 + LEAD, 12);
    expect(outcome.wrap.over.radii_mm[Math.floor(stop * last)]).toBeCloseTo(0.24 + LEAD, 12);
    expect(outcome.wrap.over.radii_mm[Math.floor(stop * last) - 1]).toBe(0.24);
    expect(after).not.toBe(outcome.wrap.over);
    // The bead's own result is as the bead generator made it.
    const beadOutcome = steps[0]!;
    if (beadOutcome.status !== "built" || beadOutcome.kind !== "bead") throw new Error("the nymph's bead is built");
    expect(surface(beadOutcome.bead.over)).toEqual(surface(placed.over));
    expect(beadOutcome.bead.bore).toEqual(placed.bore);
  });

  it("thread further than one wire diameter behind the bead does not hold the lead back, and thread nearer than that does", () => {
    const goesTo = (...between: Step[]): number => {
      const outcome = builtWire(stackSteps(accepted(NYMPH_14, [beadStep(NYMPH_BEAD, 0), ...between, wire(0.08, 0.5)]), hook, materials).steps.at(-1));
      expect(outcome.seated![0]).toMatchObject({ against: "bore", by: "bead" });
      return outcome.wrap.span.from;
    };
    expect(goesTo()).toBeCloseTo(stop, 12);
    // One diameter of the lead is 0.033 of the tying zone, so the coil's width looks as far as station 0.2319.
    expect(goesTo(thread(0.4, 0.9))).toBe(goesTo());
    expect(goesTo(thread(0.24, 0.9))).toBe(goesTo());
    expect(goesTo(thread(0.22, 0.9))).toBeGreaterThan(goesTo());
  });

  it("the rule is not smooth: a from just under the bead is built at 0.1323, and one just behind the keep-out's edge stays where it is", () => {
    const fromOf = (from: number) => builtWire(stackSteps(accepted(NYMPH_14, [beadStep(NYMPH_BEAD, 0), wire(from, 0.5)]), hook, materials).steps[1]);
    for (const from of [0, 0.08, 0.13, 0.133, 0.19, 0.1999]) {
      const outcome = fromOf(from);
      expect(outcome.wrap.span.from, `from ${from}`).toBeCloseTo(stop, 12);
      expect(outcome.seated, `from ${from}`).toEqual([{ field: "from", asked: from, at: outcome.wrap.span.from, against: "bore", by: "bead" }]);
    }
    const behind = fromOf(0.2001);
    expect(behind).not.toHaveProperty("seated");
    expect(behind.wrap.span.from).toBe(0.2001);
    // Only that end moves, so the turns change with it: 10.13 against 8.08.
    expect(fromOf(0.1999).wrap.totalTurns).toBeCloseTo(10.13, 2);
    expect(behind.wrap.totalTurns).toBeCloseTo(8.08, 2);
  });
});

describe("a wire wrap after a bead it does not fit into, or fits right through", () => {
  it("a plain bead whose bore is too small leaves the coil at the keep-out's edge, as it would a thread", () => {
    // The library's bead with a plain bore: 0.55 mm in radius, and the coil is 0.62.
    const step = wire(0.08, 0.54);
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep("plain_bead", 0), step], beads), hook, beads);
    const placed = bead({ material: "plain_bead", station: 0 }, hook, bareRadiusProfile(hook), 7, beads);
    expect(placed.bore.map(({ radius_mm }) => radius_mm)).toEqual([0.55, 0.55]);
    const outcome = builtWire(steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.08, at: placed.keepOut.rear, against: "bead", by: "bead" }]);
    expect(placed.keepOut.rear).toBe(62 / 255);
    expect(coilOf(outcome.wrap)).toEqual(coilOf(wireWrap({ ...step.params, from: 62 / 255 }, hook, bareRadiusProfile(hook), 7, beads)));
    // No part of the coil is in front of that edge, and the surface is the sphere up to it.
    expect(Math.min(...vertices(outcome.wrap).map(({ x }) => x))).toBeGreaterThan((62 / 255) * 11.5 - EPS);
    for (let i = 0; i < 62; i++) expect(after.radii_mm[i]).toBe(placed.over.radii_mm[i]);
    expect(after.radii_mm[62]).toBeCloseTo(0.24 + LEAD, 12);
  });

  it("a bead with a bore wide enough for the coil lets it in no further than the far rim", () => {
    // A plain bore 1.4 mm across, 0.7 in radius, on a bead whose front rim is at station 0.1.
    const step = wire(0.2, 0.7);
    const { steps } = stackSteps(accepted(NYMPH_14, [beadStep("wide_bead", 0.1), step], beads), hook, beads);
    const placed = bead({ material: "wide_bead", station: 0.1 }, hook, bareRadiusProfile(hook), 7, beads);
    const outcome = builtWire(steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.2, at: 0.1, against: "bore", by: "bead" }]);
    expect(outcome.wrap.span).toEqual({ from: 0.1, to: 0.7 });
    const outline = outlineOf(1.5, 0.7, false);
    let insideBead = 0;
    for (const { x, r } of vertices(outcome.wrap)) {
      // Nothing of it is in front of the bead's front rim.
      expect(x).toBeGreaterThan(0.1 * 11.5 - EPS);
      if (x > placed.span.to * 11.5) continue;
      insideBead++;
      expect(r).toBeLessThan(outline.boreAt(x - 0.1 * 11.5) + EPS);
      expect(r).toBeLessThan(0.7);
    }
    expect(insideBead).toBeGreaterThan(6 * 32 * 12);
    expect(coilOf(outcome.wrap)).toEqual(coilOf(wireWrap({ ...step.params, from: 0.1 }, hook, bareRadiusProfile(hook), 7, beads)));
  });

  it("a bead whose rear rim lies exactly on the last sample: that sample is the bead's, so a coil goes through to station 1", () => {
    // The plain bead with its rear rim at station 1. The bead wrote sample 255, the sphere's edge at the rim. Inside the
    // bead the coil is measured on what the bead was put on, the bare shank, and copper wire is 0.42 mm from the axis there.
    const long = bead({ material: "plain_bead", station: 0 }, hook, bareRadiusProfile(hook), 0, beads).geometry.length_mm;
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep("plain_bead", 1 - long / 11.5), wire(0.3, 0.95, { material: "copper_wire_small" })], beads), hook, beads);
    const placed = steps[0]!;
    if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the bead is built");
    expect(placed.bead.span.to).toBe(1);
    expect(placed.bead.over.radii_mm[last]).toBeCloseTo(0.55, 9);
    expect(builtWire(steps[1]).seated).toEqual([{ field: "to", asked: 0.95, at: 1, against: "bore", by: "bead" }]);
    expect(after.radii_mm[last]).toBe(placed.bead.over.radii_mm[last]);
  });

  it("both ends under the bead: refused, and the surface stays the bead's", () => {
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), wire(0.05, 0.2)]), hook, materials);
    const outcome = refused(steps[1]);
    expect(outcome.reason).toBe(
      'from 0.05 to 0.2 lies under the bead "bead", which keeps the tying zone from the front end of the tying zone to station 0.215686: ' +
        "a coil is slid into a bead from in front of it or from behind it, and neither end of this one lies outside the bead",
    );
    expect(outcome).not.toHaveProperty("seated");
    const first = steps[0]!;
    if (first.status !== "built" || first.kind !== "bead") throw new Error("the bead is built");
    expect(after).toBe(first.bead.over);
  });

  it.each([
    { name: "front to rear", from: 0.1, to: 0.9 },
    { name: "rear to front", from: 0.9, to: 0.1 },
  ])("across a bead in the middle of the hook, $name: refused, with the advice to split the step", ({ from, to }) => {
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0.3), wire(from, to)]), hook, materials);
    const outcome = refused(steps[1]);
    expect(outcome.reason).toBe(
      `from ${from} to ${to} runs across the bead "bead", which keeps the tying zone from station 0.298039 to station 0.517647: ` +
        "a coil is slid into a bead from one side and does not come out of the other, so split the step in two, one in front of the bead and one behind it",
    );
    expect(outcome).not.toHaveProperty("seated");
    const first = steps[0]!;
    if (first.status !== "built" || first.kind !== "bead") throw new Error("the bead is built");
    expect(after).toBe(first.bead.over);
  });

  it("a step that is taken into a bore and then refused says so, in its reason and on its outcome", () => {
    // Five turns fit between the stations the pattern gives, 0.08 and 0.3: the schema's checks accept the step. Taken into
    // the bore, the coil starts at 0.1407, and over what is left the same turns would lie on each other.
    const step = wire(0.08, 0.3, { turns: 5 });
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), step]), hook, materials);
    const outcome = refused(steps[1]);
    expect(outcome.seated).toHaveLength(1);
    expect(outcome.seated![0]).toMatchObject({ field: "from", asked: 0.08, against: "bore", by: "bead" });
    const at = outcome.seated![0]!.at;
    // The generator's own reason, word for word, and then the move.
    let generators = "";
    try {
      wireWrap({ ...step.params, from: at }, hook, bareRadiusProfile(hook), 7, materials);
    } catch (error) {
      generators = (error as Error).message;
    }
    expect(generators).toBe("turns 0.290363 mm apart would lie on each other, the wire being 0.38 mm across; give fewer turns, or none for touching turns");
    expect(outcome.reason).toBe(`${generators} (the step was seated first: from was moved from station 0.08 to station 0.140712, into the bore of the bead "bead")`);
    const first = steps[0]!;
    if (first.status !== "built" || first.kind !== "bead") throw new Error("the bead is built");
    expect(after).toBe(first.bead.over);
  });

  it("a step that is rested against a bead and then refused says that instead", () => {
    // Against the plain bead the coil starts at sample 62, and from there to 0.3 is room for less than one turn.
    const step = wire(0.08, 0.3);
    const outcome = refused(stackSteps(accepted(NYMPH_14, [beadStep("plain_bead", 0), step], beads), hook, beads).steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 62 / 255, against: "bead", by: "bead" }]);
    expect(outcome.reason).toBe(
      "the coil would make 0.720846 turns; a wire_wrap makes at least one, so use a longer span, a thinner wire or more turns " +
        '(the step was seated first: from was moved from station 0.08 to station 0.243137, to rest against the bead "bead")',
    );
  });

  it("a step whose material is not a wire is not seated: the generator's own reason is reported, word for word", () => {
    // The schema's checks stop these, so they reach the runner only unchecked.
    const thread = wire(0.08, 0.54, { material: "thread_8_0_black" });
    const missing = wire(0.08, 0.54, { material: "no_such_wire" }, "missing");
    const { steps } = stackSteps({ seed: 0, steps: [beadStep(LIBRARY_BEAD, 0), thread, missing] }, hook, materials);
    expect(steps[1]).toEqual({ status: "refused", step: thread, reason: 'wire_wrap winds wire, but "thread_8_0_black" is a material of kind "thread"' });
    expect(steps[2]).toEqual({ status: "refused", step: missing, reason: 'the step\'s material "no_such_wire" is not in the materials library' });
    // Nor is a wire with no diameter to seat it by.
    const flat = { ...materials, flat_wire: { ...(materials[LIBRARY_LEAD] as object), diameter_mm: 0 } } as unknown as MaterialLibrary;
    const odd = wire(0.08, 0.54, { material: "flat_wire" });
    expect(stackSteps({ seed: 0, steps: [beadStep(LIBRARY_BEAD, 0), odd] }, hook, flat).steps[1]).toEqual({
      status: "refused",
      step: odd,
      reason: '"flat_wire"\'s diameter_mm must be a number more than 0, got 0',
    });
  });
});

describe("a second coil sent at a bead", () => {
  it("a bead that holds a coil lets no second one in: it rests at the keep-out's edge, on the first", () => {
    const first = wire(0.08, 0.4);
    const second = wire(0.1, 0.5, {}, "second");
    const { steps, surface: after } = stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), first, second]), hook, materials);
    expect(builtWire(steps[1]).seated![0]).toMatchObject({ field: "from", against: "bore" });
    const outcome = builtWire(steps[2]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.1, at: 55 / 255, against: "bead", by: "bead" }]);
    // It lies on the first coil as far as that one reaches, and on the shank behind it.
    const radii = vertices(outcome.wrap);
    expect(Math.min(...radii.map(({ x }) => x))).toBeGreaterThan((55 / 255) * 11.5 - EPS);
    expect(Math.min(...radii.filter(({ x }) => x < 0.35 * 11.5).map(({ r }) => r))).toBeCloseTo(0.24 + LEAD, 6);
    expect(Math.max(...radii.map(({ r }) => r))).toBeCloseTo(0.24 + 2 * LEAD, 6);
    expect(Math.max(...radii.filter(({ x }) => x > 0.46 * 11.5).map(({ r }) => r))).toBeCloseTo(0.24 + LEAD, 6);
    expect(after.radii_mm[80]).toBeCloseTo(0.24 + 2 * LEAD, 12);
    // The bead's samples still hold the sphere.
    const placed = bead({ material: LIBRARY_BEAD, station: 0 }, hook, bareRadiusProfile(hook), 7, materials);
    for (let i = 0; i <= 54; i++) expect(after.radii_mm[i]).toBe(placed.over.radii_mm[i]);
  });

  it("a coil that was refused went into nothing: the next one is taken into the bore", () => {
    // Fifty turns do not fit, so the first is refused. A step the schema's checks would stop, so the pattern is not checked.
    const tooMany = wire(0.08, 0.4, { turns: 50 });
    const second = wire(0.1, 0.5, {}, "second");
    const { steps } = stackSteps({ seed: 0, steps: [beadStep(LIBRARY_BEAD, 0), tooMany, second] }, hook, materials);
    expect(refused(steps[1]).reason).toContain("would lie on each other");
    expect(builtWire(steps[2]).seated![0]).toMatchObject({ field: "from", asked: 0.1, against: "bore", by: "bead" });
  });

  it("a coil that only rested against a bead leaves its bore free: a thinner one from the other side goes in", () => {
    // A made-up 6.0 / 4.0 countersunk bead on the 25 mm tube. The first wire, 0.6 mm, is 2.1 mm from the axis, wider than the
    // small hole's 2.0. The second, copper, is 1.68.
    const wide = { ...withBeads({ wide: { od_mm: 6, bore_mm: 4, boreStyle: "countersunk" } }), thick: withWires({ thick: 0.6 }).thick! };
    const first = wire(0.1, 0.45, { material: "thick" }, "first");
    const second = wire(0.45, 0.8, { material: "copper_wire_small" }, "second");
    const { steps } = stackSteps(accepted(TUBE_25, [beadStep("wide", 0.4), first, second], wide), tube, wide);
    expect(builtWire(steps[1]).seated![0]).toMatchObject({ field: "to", asked: 0.45, against: "bead", by: "bead" });
    // Through the mouth, the cone and the bore, to the far rim.
    expect(builtWire(steps[2]).seated).toEqual([{ field: "from", asked: 0.45, at: 0.4, against: "bore", by: "bead" }]);
  });

  it("a coil in one bead does not fill another: each of two beads takes its own", () => {
    const pattern = accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), beadStep(LIBRARY_BEAD, 0.5, "second"), wire(0.08, 0.4, {}, "a"), wire(0.6, 0.95, {}, "b")]);
    const { steps } = stackSteps(pattern, hook, materials);
    expect(builtWire(steps[2]).seated!.map(({ against, by }) => [against, by])).toEqual([["bore", "bead"]]);
    expect(builtWire(steps[3]).seated!.map(({ against, by }) => [against, by])).toEqual([["bore", "second"]]);
  });

  it("a coil taken into one bead and refused at the next: the outcome lists the move, and the reason ends with it", () => {
    // From under the front bead to behind the second, which it would run across.
    const pattern = accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), beadStep(LIBRARY_BEAD, 0.5, "second"), wire(0.08, 0.95)]);
    const { steps, surface: after } = stackSteps(pattern, hook, materials);
    const outcome = refused(steps[2]);
    expect(outcome.seated).toHaveLength(1);
    expect(outcome.seated![0]).toMatchObject({ field: "from", asked: 0.08, against: "bore", by: "bead" });
    expect(outcome.reason).toMatch(/^from 0\.140712 to 0\.95 runs across the bead "second", .* \(the step was seated first: from was moved from station 0\.08 to station 0\.140712, into the bore of the bead "bead"\)$/);
    const second = steps[1]!;
    if (second.status !== "built" || second.kind !== "bead") throw new Error("the second bead is built");
    expect(after).toBe(second.bead.over);
  });

  it("a thread after the coil goes on into the bead's hole, and lies on the coil", () => {
    const base = thread(0.08, 0.9);
    const { steps } = stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), wire(0.08, 0.54), base]), hook, materials);
    const outcome = builtThread(steps[2]);
    // It rested against the bead, at station 55 / 255, until a thread came to cover the wire in there too (hole.test.ts).
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.08, at: expect.closeTo(0.17865, 5), against: "hole", by: "bead" }]);
    const { positions } = outcome.wrap.geometry;
    let highest = 0;
    for (let i = 0; i < positions.length; i += 3) highest = Math.max(highest, Math.hypot(positions[i + 1]!, positions[i + 2]!));
    // One thickness above the coil's crests, and nowhere near the sphere.
    expect(highest).toBeCloseTo(0.24 + LEAD + 0.03, 5);
  });
});

describe("a coil and a bead in the middle of a tube", () => {
  // A made-up 5.0 / 3.2 bead, countersunk, from station 0.5 of the 25 mm round tube. Its bore is 1.6 mm in radius and its mouth 1.75.
  const placed = bead({ material: "tube_bead_countersunk", station: 0.5 }, tube, bareRadiusProfile(tube), 7, beads);
  const outline = outlineOf(2.5, 1.6, true);
  const run = (step: WireWrapStep) => stackSteps(accepted(TUBE_25, [beadStep("tube_bead_countersunk", 0.5), step], beads), tube, beads);

  it("the bead reports its bore: the front rim, where the cone starts, and the rear rim at the mouth's radius", () => {
    expect(placed.bore).toHaveLength(3);
    expect(placed.bore.map(({ radius_mm }) => radius_mm)).toEqual([1.6, 1.6, outline.mouth]);
    expect(outline.mouth).toBe(1.75);
    expect(placed.bore[0]!.station).toBe(0.5);
    expect(placed.bore[1]!.station).toBeCloseTo(0.5 + (outline.length - outline.depth) / 25, 12);
    expect(placed.bore[2]!.station).toBe(placed.span.to);
    // Countersunk, it is shorter than the plain 5.0 / 3.2 bead above, by one sample.
    expect(placed.keepOut).toEqual({ front: 127 / 255, rear: 166 / 255 });
  });

  it("lead coming from the front is too wide for the small hole: it rests against the bead, at the keep-out's front edge", () => {
    // On the 3 mm tube the coil is 1.5 + 0.38 from the axis.
    const outcome = builtWire(run(wire(0.3, 0.55)).steps[1]);
    expect(outcome.seated).toEqual([{ field: "to", asked: 0.55, at: 127 / 255, against: "bead", by: "bead" }]);
    expect(Math.max(...vertices(outcome.wrap).map(({ x }) => x))).toBeLessThan((127 / 255) * 25 + EPS);
  });

  it("a wire thin enough comes in by the front rim, through the bore and the cone, and stops at the rear rim", () => {
    // 0.08 mm wire: the coil is 1.58 from the axis, inside the 1.6 mm bore.
    const step = wire(0.45, 0.55, { material: "hair_wire" });
    const outcome = builtWire(run(step).steps[1]);
    expect(outcome.seated).toEqual([{ field: "to", asked: 0.55, at: placed.span.to, against: "bore", by: "bead" }]);
    expect(outcome.wrap.span).toEqual({ from: 0.45, to: placed.span.to });
    let insideBead = 0;
    for (const { x, r } of vertices(outcome.wrap)) {
      expect(x).toBeLessThan(placed.span.to * 25 + EPS);
      if (x < 0.5 * 25) continue;
      insideBead++;
      expect(r).toBeLessThan(outline.boreAt(x - 0.5 * 25) + EPS);
    }
    expect(insideBead).toBeGreaterThan(40 * 32 * 12);
    expect(coilOf(outcome.wrap)).toEqual(coilOf(wireWrap({ ...step.params, to: placed.span.to }, tube, bareRadiusProfile(tube), 7, beads)));
  });

  it("copper wire coming from the rear goes into the countersink and stops on the cone, at the station worked out here", () => {
    // 0.15 mm wire: the coil is 1.65 from the axis, between the bore's 1.6 and the mouth's 1.75.
    const inside_mm = (outline.depth * (outline.mouth - 1.65)) / (outline.mouth - 1.6);
    const stop = 0.5 + (outline.length - inside_mm) / 25;
    const outcome = builtWire(run(wire(0.6, 0.8, { material: "copper_wire_small" })).steps[1]);
    expect(outcome.seated).toHaveLength(1);
    expect(outcome.seated![0]).toMatchObject({ field: "from", asked: 0.6, against: "bore", by: "bead" });
    expect(outcome.seated![0]!.at).toBeCloseTo(stop, 12);
    expect(stop).toBeGreaterThan(placed.bore[1]!.station);
    expect(stop).toBeLessThan(placed.span.to);
    for (const { x, r } of vertices(outcome.wrap)) if (x < placed.span.to * 25) expect(r).toBeLessThan(outline.boreAt(x - 0.5 * 25) + EPS);
  });

  it("lead coming from the rear is too wide for the mouth: it rests against the bead, at the keep-out's rear edge", () => {
    const outcome = builtWire(run(wire(0.6, 0.8)).steps[1]);
    expect(outcome.seated).toEqual([{ field: "from", asked: 0.6, at: 166 / 255, against: "bead", by: "bead" }]);
  });

  it("the surface afterwards keeps the sphere at the bead's samples, whichever side the coil came from", () => {
    for (const step of [wire(0.45, 0.55, { material: "hair_wire" }), wire(0.6, 0.8, { material: "copper_wire_small" })]) {
      const { surface: after } = run(step);
      // The bead wrote samples 128 to 165: those between its rims.
      for (let i = 128; i <= 165; i++) {
        expect(after.radii_mm[i]).toBe(placed.over.radii_mm[i]);
        expect(after.radii_mm[i]!).toBeGreaterThan(1.6);
      }
      expect(profileRadiusAt(after, step.params.from < 0.5 ? 0.47 : 0.75)).toBeGreaterThan(1.5);
    }
  });
});

describe("where the runner says a coil was wound before it was pushed into its bead", () => {
  const nymphs = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
  /** The outcome of the last of these steps on the size 14 hook, a coil, after the library's bead at station 0. */
  const afterBead = (...steps: Step[]) => builtWire(stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), ...steps]), hook, materials).steps.at(-1));

  it("the Pheasant Tail Nymph's lead: 0.779 mm behind its place, its front end on the keep-out's edge and its rear end at station 0.5677", () => {
    const outcome = builtWire(stackSteps(nymphs, hook, materials).steps[1]);
    const { from, to } = outcome.wrap.span;
    expect(outcome.push_mm).toBeCloseTo(0.779, 3);
    expect(from + outcome.push_mm / 11.5).toBeCloseTo(51 / 255, 12);
    expect(to + outcome.push_mm / 11.5).toBeCloseTo(0.5677, 4);
    // Wound there, no part of it is under the bead.
    const rearRim_mm = outlineOf(1.4, 0.55, true).length;
    expect(Math.min(...vertices(outcome.wrap).map(({ x }) => x + outcome.push_mm))).toBeGreaterThan(rearRim_mm);
  });

  it("the nymph's coil moved back by its push is the coil the generator winds there, so one rigid piece is right on the level shank", () => {
    const { wrap, push_mm } = builtWire(stackSteps(nymphs, hook, materials).steps[1]);
    const there = wireWrap({ ...(nymphs.steps[1] as WireWrapStep).params, from: wrap.span.to + push_mm / 11.5, to: wrap.span.from + push_mm / 11.5 }, hook, bareRadiusProfile(hook), nymphs.seed, materials);
    expect(there.totalTurns).toBeCloseTo(wrap.totalTurns, 9);
    expect(there.geometry.vertexCount).toBe(wrap.geometry.vertexCount);
    let furthest = 0;
    for (let i = 0; i < wrap.geometry.positions.length; i++) {
      furthest = Math.max(furthest, Math.abs(wrap.geometry.positions[i]! + (i % 3 === 0 ? push_mm : 0) - there.geometry.positions[i]!));
    }
    expect(furthest).toBeLessThan(EPS);
  });

  it("all the way in, the nymph's coil stays within the bore", () => {
    const { wrap, push_mm } = builtWire(stackSteps(nymphs, hook, materials).steps[1]);
    const outline = outlineOf(1.4, 0.55, true);
    const coil = vertices(wrap);
    for (let i = 0; i <= 20; i++) {
      const back_mm = push_mm * (1 - i / 20);
      for (const { x, r } of coil) if (x + back_mm < outline.length) expect(r).toBeLessThan(outline.boreAt(x + back_mm) + EPS);
    }
  });

  it("a coil wound in its place: not under the bead, resting against it, or with no bead at all", () => {
    expect(afterBead(wire(0.3, 0.6)).push_mm).toBe(0);
    expect(builtWire(stackSteps(accepted(NYMPH_14, [wire(0.08, 0.54)]), hook, materials).steps[0]).push_mm).toBe(0);
    const resting = builtWire(stackSteps(accepted(NYMPH_14, [beadStep("plain_bead", 0), wire(0.08, 0.54)], beads), hook, beads).steps[1]);
    expect(resting.seated![0]!.against).toBe("bead");
    expect(resting.push_mm).toBe(0);
    // The second of two coils rests against the bead the first is in.
    expect(afterBead(wire(0.08, 0.4), wire(0.1, 0.5, {}, "second")).push_mm).toBe(0);
  });

  it("over thread that starts under the coil, or just behind it, it is wound in its place; thread further back does not matter", () => {
    const pushAfter = (from: number) => afterBead(thread(from, 0.95), wire(0.08, 0.54)).push_mm;
    // It goes into the bead all the same.
    expect(afterBead(thread(0.4, 0.95), wire(0.08, 0.54)).seated![0]!.against).toBe("bore");
    expect(pushAfter(0.4)).toBe(0);
    // Wound clear of the bead, it would reach station 0.6150.
    expect(pushAfter(0.58)).toBe(0);
    expect(pushAfter(0.63)).toBeCloseTo(0.862, 3);
  });

  it("at the end of the tying zone: there is room behind a coil to 0.92, and none behind one to 0.93", () => {
    // The push is 0.07497 of the zone.
    expect(afterBead(wire(0.08, 0.92)).push_mm).toBeCloseTo(0.862, 3);
    expect(afterBead(wire(0.08, 0.93)).push_mm).toBe(0);
  });

  it("in front of a second bead: there is room behind a coil to 0.4, and none behind one to 0.45", () => {
    const between = (to: number) => builtWire(stackSteps(accepted(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), beadStep(LIBRARY_BEAD, 0.5, "second"), wire(0.08, to)]), hook, materials).steps[2]);
    expect(between(0.4).push_mm).toBeCloseTo(0.862, 3);
    expect(between(0.45).seated!.map(({ against }) => against)).toEqual(["bore"]);
    expect(between(0.45).push_mm).toBe(0);
  });

  it("on a tube, a coil from the front is wound in front of the bead and pushed back, and one from the rear the other way", () => {
    const run = (step: WireWrapStep) => builtWire(stackSteps(accepted(TUBE_25, [beadStep("tube_bead_countersunk", 0.5), step], beads), tube, beads).steps[1]);
    const fromFront = run(wire(0.3, 0.55, { material: "hair_wire" }));
    expect(fromFront.push_mm).toBeLessThan(0);
    expect(fromFront.wrap.span.to + fromFront.push_mm / 25).toBeCloseTo(127 / 255, 12);
    const fromRear = run(wire(0.6, 0.8, { material: "copper_wire_small" }));
    expect(fromRear.push_mm).toBeGreaterThan(0);
    expect(fromRear.wrap.span.from + fromRear.push_mm / 25).toBeCloseTo(166 / 255, 12);
    // Wound from the rear end forward, the coil is pushed as far.
    expect(run(wire(0.8, 0.6, { material: "copper_wire_small" })).push_mm).toBe(fromRear.push_mm);
  });

  it("on a tube with a bead at each end of it, a coil that goes into the rear one from in front is wound just in front of that one", () => {
    const wide: MaterialLibrary = { ...materials, wide_bead: { ...materials[LIBRARY_BEAD]!, od_mm: 6, bore_mm: 4, boreStyle: "countersunk" } as MaterialLibrary[string] };
    const steps = [beadStep("wide_bead", 0.6, "rear"), beadStep("wide_bead", 0, "front"), wire(0.5, 0.65)];
    const outcome = builtWire(stackSteps(accepted(TUBE_25, steps, wide), tube, wide).steps[2]);
    expect(outcome.seated).toMatchObject([{ field: "to", against: "bore", by: "rear" }]);
    expect(outcome.push_mm).toBeCloseTo(-4.4765, 4);
    // Station 0.6 is profile sample 153. Wound, the coil's rear end is at the sample just in front of it, the front edge of what is kept clear there.
    expect(outcome.wrap.span.to + outcome.push_mm / 25).toBeCloseTo(152 / 255, 12);
  });
});

describe("re-seating: the Pheasant Tail Nymph's bead and the thread it had from station 0.08, with another bead", () => {
  // The made-up pattern: the nymph's bead, and its thread base as it was before the lead wire came between the two.
  const pattern = beadThenThread;
  const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
  /** The pattern's own steps, with its bead step's material changed. */
  const withBead = (material: string): Step[] => pattern.steps.map((step) => (step.op === "bead" ? { ...step, params: { ...step.params, material } } : step));
  const baseOf = (material: string) => {
    const tied = accepted(pattern.armature, withBead(material), beads);
    const { steps, keepOuts } = stackSteps(tied, geometry, beads);
    return { outcome: builtThread(steps.find((outcome) => outcome.step.id === "base")), keepOuts, step: tied.steps.find((step) => step.id === "base")! };
  };

  it("a smaller bead puts the thread's start further forward and gives it more turns", () => {
    const library_ = baseOf(LIBRARY_BEAD);
    const small = baseOf("small_bead");
    expect(library_.outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 55 / 255, against: "bead", by: "bead" }]);
    // A 2.0 / 1.0 bead is 1.732 mm long, 0.1506 of the zone, so sample 39 is the first it does not write.
    expect(small.outcome.seated).toEqual([{ field: "from", asked: 0.08, at: 39 / 255, against: "bead", by: "bead" }]);
    expect(small.keepOuts).toEqual([{ by: "bead", front: null, rear: 39 / 255 }]);
    expect(library_.outcome.wrap.totalTurns).toBeCloseTo(59.33, 2);
    expect(small.outcome.wrap.totalTurns).toBeCloseTo(((1 - 39 / 255) * 11.5 - 0.12) / 0.15, 9);
    expect(small.outcome.wrap.totalTurns).toBeGreaterThan(library_.outcome.wrap.totalTurns + 4);
    // The thread's frontmost edge is where it was seated.
    const frontOf = (result: ThreadWrapResult) => result.geometry.positions.reduce((least, x, i) => (i % 3 === 0 ? Math.min(least, x) : least), Infinity);
    expect(frontOf(small.outcome.wrap)).toBeCloseTo((39 / 255) * 11.5, 5);
    expect(frontOf(library_.outcome.wrap)).toBeCloseTo((55 / 255) * 11.5, 5);
  });

  it("is the bead the nymph had then, the library's 3.0 mm one, and the thread base it had: from 0.08 to 1, turns 0.15 mm apart", () => {
    expect(pattern.steps.map((step) => step.op)).toEqual(["bead", "thread_wrap"]);
    const nymphPattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    expect(pattern.steps[0]!.params).toEqual({ material: LIBRARY_BEAD, station: 0 });
    // The library's nymph now has the 2.8 mm bead in the same place.
    expect(nymphPattern.steps[0]!.params).toEqual({ material: NYMPH_BEAD, station: 0 });
    expect(pattern.steps[1]!.params).toEqual({ material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15, layers: 1 });
    expect([pattern.armature, pattern.seed]).toEqual([nymphPattern.armature, nymphPattern.seed]);
    // The library's nymph now starts its thread behind its lead and stops after a few turns. It is another one, as wide and as thick, so it lies as that would.
    const base = nymphPattern.steps.find((step) => step.id === "base")!;
    expect(base.params).toEqual({ ...pattern.steps[1]!.params, material: NYMPH_THREAD, from: 0.51, to: 0.61 });
    const [own, had] = [NYMPH_THREAD, "thread_8_0_black"].map((id) => {
      const thread = materials[id]!;
      if (thread.kind !== "thread") throw new Error(`${id} is a thread`);
      return [thread.flatWidth_mm, thread.thickness_mm];
    });
    expect(own).toEqual(had);
  });

  it("a bead that ends in front of the thread's start leaves the thread where the pattern puts it", () => {
    const tiny = baseOf("tiny_bead");
    // 0.8 mm long: its keep-out ends at sample 18, station 0.0706, in front of the thread's 0.08.
    expect(tiny.keepOuts).toEqual([{ by: "bead", front: null, rear: 18 / 255 }]);
    expect(tiny.outcome).not.toHaveProperty("seated");
    if (tiny.step.op !== "thread_wrap") throw new Error("base is a thread wrap");
    const bare = threadWrap(tiny.step.params, geometry, bareRadiusProfile(geometry), pattern.seed, beads);
    expect(ribbon(tiny.outcome.wrap)).toEqual(ribbon(bare));
    expect(tiny.outcome.wrap.totalTurns).toBeCloseTo(69.73, 2);
  });
});
