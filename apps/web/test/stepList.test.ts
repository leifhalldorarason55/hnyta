import { describe, expect, it } from "vitest";
import { listAfter, scrollOnOpen, type ListBox, type ListItem } from "../src/stepList";

describe("the list of steps as it opens", () => {
  /** The nymph's list on a phone held upright: 270 of its 776 pixels show at once. */
  const phone: ListBox = { height: 270, content: 776 };
  const shows = (list: ListBox, step: ListItem) => {
    const from = scrollOnOpen(list, step);
    return { from, whole: step.top >= from && step.top + step.height <= from + list.height };
  };

  it("has the step being tied in its middle, so one far down the list is not out of sight", () => {
    // The nymph's abdomen and thorax, its sixth and ninth steps: opened at its top, the list would end above both.
    for (const step of [{ top: 363, height: 85 }, { top: 576, height: 104 }]) {
      expect(step.top).toBeGreaterThan(phone.height);
      const { from, whole } = shows(phone, step);
      expect(whole).toBe(true);
      expect(step.top + step.height / 2 - from).toBe(phone.height / 2);
    }
  });

  it("stays at its top for the first steps and at its end for the last, with nothing past either", () => {
    expect(shows(phone, { top: 10, height: 68 })).toEqual({ from: 0, whole: true });
    expect(shows(phone, { top: 80, height: 104 })).toEqual({ from: 0, whole: true });
    expect(shows(phone, { top: 700, height: 68 })).toEqual({ from: 776 - 270, whole: true });
  });

  it("does not scroll when all of it shows", () => {
    for (const top of [0, 60, 190]) expect(scrollOnOpen({ height: 270, content: 270 }, { top, height: 68 })).toBe(0);
    expect(scrollOnOpen({ height: 270, content: 120 }, { top: 50, height: 68 })).toBe(0);
  });
});

describe("the open list of steps", () => {
  it("goes away when a step in it is chosen, so the step's instruction and the buttons are free, and gives the focus to its button", () => {
    expect(listAfter({ type: "chosen" })).toEqual({ open: false, focusButton: true });
  });

  it("goes away on Escape in the same way, and stays for the keys that move about in it", () => {
    expect(listAfter({ type: "key", key: "Escape" })).toEqual({ open: false, focusButton: true });
    for (const key of ["Tab", "Enter", " ", "ArrowDown", "PageDown"]) expect(listAfter({ type: "key", key }).open, key).toBe(true);
  });

  it("goes away when a key presses one of the player's buttons, as when a finger does, and gives the focus to its button only if the focus was in it", () => {
    expect(listAfter({ type: "player", inside: true })).toEqual({ open: false, focusButton: true });
    expect(listAfter({ type: "player", inside: false })).toEqual({ open: false, focusButton: false });
  });

  it("goes away when a pointer comes down anywhere else, or the focus goes anywhere else, and leaves the focus there", () => {
    for (const type of ["press", "focus"] as const) {
      expect(listAfter({ type, inside: false }), type).toEqual({ open: false, focusButton: false });
      expect(listAfter({ type, inside: true }).open, type).toBe(true);
    }
  });
});
