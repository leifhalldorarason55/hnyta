/**
 * How the tools come, work and leave: when they are there, that they come and go
 * along their own length and never from one moment to the next, and that the
 * blades meet as the move ends that brings them. Where a cut is and how the
 * scissors lie there is the geometry package's, and tested there (its cuts.test.ts).
 */
import { OPENS_DEG, type Cut, type Vec3 } from "@hnyta/geometry";
import { describe, expect, it } from "vitest";
import { SNIP_S, SPREAD_S, TOUCH_S, TRIM_S } from "../src/play";
import { dropAway, NEEDLE_LIES, needleAt, needlePoint, scissorsAt, tipsAt } from "../src/scene/toolMotion";

const cut: Cut = { at: [3, 1, 0], end: [0, 1, 0], lies: [-0.96, 0.28, 0], opens: [0.2, 0.69, -0.69], past_mm: 0.3 };
const far = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Every sixtieth of a second of the scissors' two moves, and of the needle's: how far off each is, and how much is seen. */
const both = <T>(first_s: number, second_s: number, of: (one: number, other: number) => T): T[] => [
  ...Array.from({ length: Math.round(first_s * 60) + 1 }, (_, i) => of(i / Math.round(first_s * 60), 0)),
  ...Array.from({ length: Math.round(second_s * 60) }, (_, i) => of(1, (i + 1) / Math.round(second_s * 60))),
];

describe("the scissors", () => {
  it("come open from 16 mm off, stand still at the cut, and close until their blades meet as the move ends", () => {
    expect(scissorsAt(0, 0)).toEqual({ away_mm: 16, seen: 0, open_deg: OPENS_DEG });
    // There by 0.55 of it, and open still until 0.68: long enough to see what is between them.
    for (const snip of [0.55, 0.6, 0.68]) expect(scissorsAt(snip, 0)).toEqual({ away_mm: 0, seen: 1, open_deg: OPENS_DEG });
    expect(scissorsAt(0.5, 0).away_mm).toBeGreaterThan(0);
    expect(scissorsAt(0.9, 0).open_deg).toBeLessThan(OPENS_DEG);
    expect(scissorsAt(0.9, 0).open_deg).toBeGreaterThan(OPENS_DEG / 3);
    expect(scissorsAt(0.99, 0).open_deg).toBeGreaterThan(0);
    expect(scissorsAt(1, 0)).toEqual({ away_mm: 0, seen: 1, open_deg: 0 });
  });

  it("stay shut and still while the piece comes away, and leave as they came", () => {
    for (const goes of [1e-6, 0.2, 0.35]) expect(scissorsAt(1, goes)).toEqual({ away_mm: 0, seen: 1, open_deg: 0 });
    for (const goes of [0.4, 0.7, 1]) expect(scissorsAt(1, goes).open_deg).toBe(0);
    expect(scissorsAt(1, 0.5).away_mm).toBeGreaterThan(0);
    expect(scissorsAt(1, 1)).toMatchObject({ away_mm: 16, seen: 0 });
  });

  it("come nearer all the way in and go further all the way out, close and never open again", () => {
    const [coming, going] = [Array.from({ length: 101 }, (_, i) => scissorsAt(i / 100, 0)), Array.from({ length: 101 }, (_, i) => scissorsAt(1, i / 100))];
    for (let i = 1; i <= 100; i++) {
      expect(coming[i]!.away_mm).toBeLessThanOrEqual(coming[i - 1]!.away_mm);
      expect(coming[i]!.open_deg).toBeLessThanOrEqual(coming[i - 1]!.open_deg);
      expect(going[i]!.away_mm).toBeGreaterThanOrEqual(going[i - 1]!.away_mm);
    }
  });

  it("have their tips past the cut by what it says, and off it along their own length alone", () => {
    expect(tipsAt(cut, 0)).toEqual([3 + 0.96 * 0.3, 1 - 0.28 * 0.3, 0].map((value) => expect.closeTo(value, 12)));
    const off = tipsAt(cut, 16);
    expect(far(off, tipsAt(cut, 0))).toBeCloseTo(16, 9);
    expect((off[0] - 3) / (off[1] - 1)).toBeCloseTo(-0.96 / 0.28, 9);
  });
});

describe("the needle", () => {
  it("comes in 6 mm with the drop, is there before it is touched on, stays for that, and leaves while it spreads", () => {
    expect(needleAt(0, 0)).toEqual({ away_mm: 6, seen: 0 });
    expect(needleAt(0.1, 0).seen).toBe(1);
    for (const touch of [0.8, 0.9, 1]) expect(needleAt(touch, 0)).toEqual({ away_mm: 0, seen: 1 });
    expect(needleAt(1, 0.3)).toMatchObject({ away_mm: expect.closeTo(10 * 0.5 ** 1.5, 9), seen: 1 });
    expect(needleAt(1, 0.6)).toEqual({ away_mm: 10, seen: 0 });
    expect(needleAt(1, 1).seen).toBe(0);
  });

  it("lies up, to the front and toward the tier, and its point is in the drop as long as that is on it", () => {
    expect(Math.hypot(...NEEDLE_LIES)).toBeCloseTo(1, 12);
    expect(NEEDLE_LIES[0]).toBeLessThan(0);
    expect(NEEDLE_LIES[1]).toBeGreaterThan(0.8);
    expect(NEEDLE_LIES[2]).toBeLessThan(0);
    const drop = { at: [2, 0.7, -0.3] as Vec3, out: [0, 0.9, -Math.sqrt(0.19)] as Vec3, radius_mm: 0.235 };
    for (const touch of [0, 0.2, 0.5, 0.8, 1]) {
      // The geometry package has its middle a drop's radius out of the thread, and up to a millimetre more (cement.ts, C7).
      const middle = drop.at.map((value, i) => value + drop.out[i]! * (0.235 + (1 - touch)) + dropAway(touch)[i]!) as unknown as Vec3;
      expect(far(needlePoint(drop, touch, 0), middle), `${touch}`).toBeLessThan(1e-9);
    }
    // And away from it again once it is on the thread.
    expect(far(needlePoint(drop, 1, 0.5), needlePoint(drop, 1, 0))).toBeCloseTo(needleAt(1, 0.5).away_mm, 9);
  });
});

describe("both", () => {
  it("are never there from one moment to the next: between two that are a sixtieth of a second apart they are not seen more or less by a third", () => {
    for (const seen of [both(SNIP_S, TRIM_S, (snip, goes) => scissorsAt(snip, goes).seen), both(TOUCH_S, SPREAD_S, (touch, spread) => needleAt(touch, spread).seen)]) {
      expect([seen[0], seen.at(-1), Math.max(...seen)]).toEqual([0, 0, 1]);
      for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i]! - seen[i - 1]!)).toBeLessThan(1 / 3);
    }
  });
});
