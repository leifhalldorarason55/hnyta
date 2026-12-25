import { describe, expect, it } from "vitest";
import { alongAt, EVEN_PACE, goneAt, type BandPace } from "../src/index";

/** As the nymph's abdomen goes, but for a hair: at half its pace for 0.7 of a turn, and faster than an even one from the first turn on. */
const CLOSER: BandPace = { starts: 0.5, slow: 0.7, risen: 1, pace: 1.05 };

describe("how a band goes along the axis", () => {
  it("at one pace is as far along as it has gone round, to the last bit", () => {
    for (const turns of [-1, 0, 0.3, 1 / 3, 1, 8.7]) expect([alongAt(EVEN_PACE, turns), goneAt(EVEN_PACE, turns)]).toEqual([turns, turns]);
  });

  it("starting closer it goes at its first pace, then faster and faster, and then at its last, with no jump in between", () => {
    const paceFrom = (gone: number): number => (alongAt(CLOSER, gone + 1e-6) - alongAt(CLOSER, gone)) / 1e-6;
    for (const gone of [-0.5, 0, 0.3, 0.69]) expect(paceFrom(gone)).toBeCloseTo(0.5, 5);
    expect(paceFrom(0.85)).toBeCloseTo(0.775, 4);
    for (const gone of [1, 1.5, 8]) expect(paceFrom(gone)).toBeCloseTo(1.05, 5);
    expect(alongAt(CLOSER, 0)).toBe(0);
    expect(alongAt(CLOSER, 1)).toBeCloseTo(0.35 + 0.3 * 0.775, 12);
    for (let gone = 0; gone < 2; gone += 0.01) expect(paceFrom(gone + 0.01) - paceFrom(gone)).toBeLessThan(0.02);
  });

  it("goneAt says how often it went round to be so far along", () => {
    for (let gone = -0.5; gone < 9; gone += 0.013) expect(goneAt(CLOSER, alongAt(CLOSER, gone))).toBeCloseTo(gone, 12);
  });
});
