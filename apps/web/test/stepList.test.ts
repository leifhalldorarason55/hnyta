import { describe, expect, it } from "vitest";
import { listAfter } from "../src/stepList";

describe("the open list of steps", () => {
  it("goes away when a step in it is chosen, so the step's instruction and the buttons are free, and gives the focus to its button", () => {
    expect(listAfter({ type: "chosen" })).toEqual({ open: false, focusButton: true });
  });

  it("goes away on Escape in the same way, and stays for the keys that move about in it", () => {
    expect(listAfter({ type: "key", key: "Escape" })).toEqual({ open: false, focusButton: true });
    for (const key of ["Tab", "Enter", " ", "ArrowDown", "PageDown"]) expect(listAfter({ type: "key", key }).open, key).toBe(true);
  });

  it("goes away when a pointer comes down anywhere else, or the focus goes anywhere else, and leaves the focus there", () => {
    for (const type of ["press", "focus"] as const) {
      expect(listAfter({ type, inside: false }), type).toEqual({ open: false, focusButton: false });
      expect(listAfter({ type, inside: true }).open, type).toBe(true);
    }
  });
});
