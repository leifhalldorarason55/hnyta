import { describe, expect, it } from "vitest";
import { TAP_SLOP_PX } from "../src/scene/framing";
import { controlsMay, holding, isOtherPointer, pressDown, pressMove, pressUp, type Press } from "../src/scene/press";

const down = (pointerId: number, clientX: number, clientY: number, isPrimary: boolean, button = 0, pointerType = "touch") => ({
  pointerId,
  clientX,
  clientY,
  isPrimary,
  button,
  pointerType,
});
const at = (pointerId: number, clientX: number, clientY: number) => ({ pointerId, clientX, clientY });
const start = (): Press => pressDown(null, down(1, 100, 200, true));
const moveAlong = (press: Press | null, points: readonly (readonly [number, number])[]) =>
  points.reduce<Press | null>((p, [x, y]) => pressMove(p, at(1, x, y)), press);

describe("pressDown", () => {
  it("starts a gesture with the first pointer, untravelled, holding the view still", () => {
    const press = start();
    expect(press).toEqual({ pointerType: "touch", pointerId: 1, x_px: 100, y_px: 200, down: [1], pointers: 1, travel_px: 0, moving: false });
    expect(holding(press)).toBe(true);
  });

  it("adds a second pointer to the gesture, which then moves the view", () => {
    const two = pressDown(start(), down(2, 300, 200, false));
    expect(two.down).toEqual([1, 2]);
    expect(two.pointers).toBe(2);
    expect(two.moving).toBe(true);
    expect(holding(two)).toBe(false);
  });

  it("starts afresh on a primary pointer of any type, even if the last gesture never ended", () => {
    const stale = pressDown(start(), down(2, 300, 200, false));
    expect(pressDown(stale, down(7, 50, 60, true))).toEqual({ pointerType: "touch", pointerId: 7, x_px: 50, y_px: 60, down: [7], pointers: 1, travel_px: 0, moving: false });
    expect(pressDown(start(), down(8, 50, 60, true, 0, "mouse"))).toEqual({ pointerType: "mouse", pointerId: 8, x_px: 50, y_px: 60, down: [8], pointers: 1, travel_px: 0, moving: false });
  });

  it("starts a gesture with a finger that is not the primary one, as when a thumb rests on the panel, and keeps its type", () => {
    const press = pressDown(null, down(4, 300, 200, false));
    expect(press).toEqual({ pointerType: "touch", pointerId: 4, x_px: 300, y_px: 200, down: [4], pointers: 1, travel_px: 0, moving: false });
  });

  it("does not count a pointer that is already down twice", () => {
    const press = start();
    expect(pressDown(press, down(1, 100, 200, false))).toBe(press);
  });

  it("lets a press with any button but the main one move the view from the start, since it never taps", () => {
    for (const button of [1, 2, 3, 4]) {
      const press = pressDown(null, down(1, 100, 200, true, button, "mouse"));
      expect(press.moving).toBe(true);
      expect(holding(press)).toBe(false);
    }
  });
});

describe("pressMove", () => {
  it("holds the view while the first pointer stays within the slop", () => {
    const moved = pressMove(start(), at(1, 100 + 6, 200 + 5));
    expect(moved?.moving).toBe(false);
    expect(holding(moved)).toBe(true);
    expect(moved?.travel_px).toBeCloseTo(Math.hypot(6, 5), 12);
    expect(holding(pressMove(start(), at(1, 100 + TAP_SLOP_PX, 200)))).toBe(true);
  });

  it("lets the view move once the pointer goes past the slop, for the rest of the gesture", () => {
    const past = pressMove(start(), at(1, 100 + TAP_SLOP_PX + 0.5, 200));
    expect(past?.moving).toBe(true);
    expect(holding(past)).toBe(false);
    const back = pressMove(past, at(1, 100, 200));
    expect(back?.moving).toBe(true);
  });

  it("remembers the furthest the pointer went, not where it is now", () => {
    const press = moveAlong(start(), [[104, 203], [106, 205], [100, 200]]);
    expect(press?.travel_px).toBeCloseTo(Math.hypot(6, 5), 12);
    expect(press?.moving).toBe(false);
  });

  it("keeps a press with another button moving the view, however little it moves", () => {
    for (const button of [1, 2]) {
      const moved = pressMove(pressDown(null, down(1, 100, 200, true, button, "mouse")), at(1, 103, 200));
      expect(holding(moved)).toBe(false);
      expect(pressUp(moved, { pointerId: 1 }).ended).toEqual({ tapped: false });
    }
  });

  it("does not count other pointers' moves, or any move when no gesture is under way", () => {
    const press = start();
    expect(pressMove(press, at(2, 900, 900))).toBe(press);
    expect(pressMove(null, at(1, 100, 200))).toBeNull();
  });
});

describe("pressUp", () => {
  it("ends a tap as a tap", () => {
    const wobbled = pressMove(start(), at(1, 103, 202));
    expect(pressUp(wobbled, { pointerId: 1 })).toEqual({ press: null, ended: { tapped: true } });
    expect(holding(null)).toBe(false);
  });

  it("ends a drag, a drag that came back, a pinch or another button's press as not a tap", () => {
    const dragged = moveAlong(start(), [[120, 200], [100, 200]]);
    expect(pressUp(dragged, { pointerId: 1 }).ended).toEqual({ tapped: false });
    let pinch: Press | null = pressDown(start(), down(2, 300, 200, false));
    const first = pressUp(pinch, { pointerId: 1 });
    expect(first.ended).toBeNull();
    pinch = first.press;
    expect(pinch?.down).toEqual([2]);
    expect(pressUp(pinch, { pointerId: 2 })).toEqual({ press: null, ended: { tapped: false } });
    expect(pressUp(pressDown(null, down(1, 100, 200, true, 2, "mouse")), { pointerId: 1 }).ended).toEqual({ tapped: false });
  });

  it("ignores pointers that are not part of the gesture", () => {
    const press = start();
    expect(pressUp(press, { pointerId: 9 })).toEqual({ press, ended: null });
    expect(pressUp(null, { pointerId: 1 })).toEqual({ press: null, ended: null });
  });
});

describe("controlsMay", () => {
  it("lets the controls turn and move the view when no gesture is under way, or once it is past a tap", () => {
    expect(controlsMay(null)).toEqual({ rotate: true, pan: true });
    expect(controlsMay(moveAlong(start(), [[120, 200]]))).toEqual({ rotate: true, pan: true });
    expect(controlsMay(pressDown(start(), down(2, 300, 200, false)))).toEqual({ rotate: true, pan: true });
  });

  it("keeps a held mouse or pen from turning or moving the view", () => {
    for (const pointerType of ["mouse", "pen"]) {
      expect(controlsMay(pressDown(null, down(1, 100, 200, true, 0, pointerType)))).toEqual({ rotate: false, pan: false });
    }
  });

  it("keeps a held finger from turning the view but leaves moving on, so a second finger can start a pinch", () => {
    expect(controlsMay(start())).toEqual({ rotate: false, pan: true });
    expect(controlsMay(pressDown(null, down(4, 300, 200, false)))).toEqual({ rotate: false, pan: true });
  });
});

describe("isOtherPointer", () => {
  it("picks out pointers that did not come down on the view while a gesture is under way on it", () => {
    const press = pressDown(start(), down(2, 300, 200, false));
    expect(isOtherPointer(press, [1, 2], 5)).toBe(true);
    expect(isOtherPointer(pressUp(press, { pointerId: 2 }).press, [1], 2)).toBe(true);
  });

  it("does not pick out pointers on the view, from this gesture or an earlier one, or any pointer when no gesture is under way", () => {
    const press = pressDown(start(), down(2, 300, 200, false));
    expect(isOtherPointer(press, [1, 2], 1)).toBe(false);
    expect(isOtherPointer(press, [1, 2], 2)).toBe(false);
    // A finger is still down when a mouse starts a new gesture: the controls still follow the finger.
    const mouse = pressDown(start(), down(8, 50, 60, true, 0, "mouse"));
    expect(isOtherPointer(mouse, [1, 8], 1)).toBe(false);
    expect(isOtherPointer(null, [], 5)).toBe(false);
  });
});
