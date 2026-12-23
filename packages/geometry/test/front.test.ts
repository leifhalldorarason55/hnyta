/**
 * How the ends of a wound body are drawn, as far as the package says it: the
 * round end and the slanted front. The app's shader has the same two shapes
 * (windingFront.ts), and its own test holds it to them.
 */
import { describe, expect, it } from "vitest";
import { BAND_END, ENDS } from "../src/index";
import { roundedEnd, slantAt } from "../src/front";

describe("the round end", () => {
  it("is a quarter circle: nothing at the end, and all of the body from ENDS of a turn on", () => {
    expect([roundedEnd(0), roundedEnd(-1), roundedEnd(ENDS), roundedEnd(7)]).toEqual([0, 0, 1, 1]);
    for (const share of [0.1, 0.25, 0.5, 0.9]) expect(roundedEnd(share * ENDS) ** 2 + (1 - share) ** 2).toBeCloseTo(1, 12);
  });
});

describe("the slanted front", () => {
  it("is at the front of the band, and BAND_END of a turn behind it on the band's other side", () => {
    expect(slantAt(0)).toBeCloseTo(0, 8);
    expect(slantAt(1)).toBeCloseTo(BAND_END, 8);
    expect(slantAt(0.5)).toBeCloseTo(BAND_END / 2, 8);
  });

  it("turns back what the smooth step of the shader's front makes: at its place the edge is that much of the width back", () => {
    let before = -1;
    for (let back = 0; back <= 1; back += 1 / 64) {
      const at = slantAt(back);
      const t = at / BAND_END;
      expect(t * t * (3 - 2 * t)).toBeCloseTo(back, 7);
      expect(at).toBeGreaterThan(before);
      before = at;
    }
  });
});
