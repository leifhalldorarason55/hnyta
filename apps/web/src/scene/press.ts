/**
 * Pointer gestures on the 3D view, as plain data. A gesture runs from its first
 * pointer down to its last pointer up. A tap must never move the view, so while
 * a gesture could still be a tap, the scene lets the orbit controls follow its
 * pointers but not turn or move the view. Once the gesture can no longer be a
 * tap, the view catches up at once.
 */
import { isTap } from "./framing";

export interface Press {
  /** The gesture's first pointer: its type ("mouse", "pen" or "touch"), and where it came down, in CSS pixels. */
  readonly pointerType: string;
  readonly pointerId: number;
  readonly x_px: number;
  readonly y_px: number;
  /** The pointers that came down on the view and are down now. */
  readonly down: readonly number[];
  /** How many pointers have come down on the view during the gesture. */
  readonly pointers: number;
  /** The furthest the first pointer has been from where it came down. */
  readonly travel_px: number;
  /** True once the gesture can no longer be a tap. From then on it moves the view. */
  readonly moving: boolean;
}

/** What these functions read from a pointer event. A PointerEvent has all of it. */
export interface PointerInput {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
}

export interface PointerDownInput extends PointerInput {
  readonly pointerType: string;
  readonly isPrimary: boolean;
  /** 0 is the main button, a finger or a pen's tip. Only it can tap. */
  readonly button: number;
}

/**
 * A pointer came down on the view. A primary pointer starts a new gesture, even
 * if the last one never saw its pointers come up; any other joins the gesture
 * under way, and a second pointer means it is no longer a tap. A press with any
 * button but the main one never taps, so it moves the view from the start.
 */
export function pressDown(press: Press | null, event: PointerDownInput): Press {
  if (event.isPrimary || !press) {
    return {
      pointerType: event.pointerType,
      pointerId: event.pointerId,
      x_px: event.clientX,
      y_px: event.clientY,
      down: [event.pointerId],
      pointers: 1,
      travel_px: 0,
      moving: event.button !== 0,
    };
  }
  if (press.down.includes(event.pointerId)) return press;
  const pointers = press.pointers + 1;
  return { ...press, down: [...press.down, event.pointerId], pointers, moving: press.moving || !isTap(pointers, press.travel_px) };
}

/** A pointer moved. Only the first pointer's moves count towards the gesture's travel. */
export function pressMove(press: Press | null, event: PointerInput): Press | null {
  if (!press || press.moving || event.pointerId !== press.pointerId) return press;
  const travel_px = Math.max(press.travel_px, Math.hypot(event.clientX - press.x_px, event.clientY - press.y_px));
  return { ...press, travel_px, moving: !isTap(press.pointers, travel_px) };
}

/**
 * A pointer went up or was cancelled. When the last of the gesture's pointers
 * is up, the gesture ends, and `ended` says whether it was a tap.
 */
export function pressUp(
  press: Press | null,
  event: Pick<PointerInput, "pointerId">,
): { press: Press | null; ended: { tapped: boolean } | null } {
  if (!press || !press.down.includes(event.pointerId)) return { press, ended: null };
  const down = press.down.filter((id) => id !== event.pointerId);
  if (down.length > 0) return { press: { ...press, down }, ended: null };
  return { press: null, ended: { tapped: !press.moving } };
}

/** Whether the view must stay still: a gesture is under way and could still be a tap. */
export function holding(press: Press | null): boolean {
  return press !== null && !press.moving;
}

/**
 * What the orbit controls may do now. While the view is held they follow the
 * gesture's pointers but may not turn the view, and may move it only for a
 * finger: they must find moving on when a second finger comes down, to start a
 * pinch, and a second finger ends the hold anyway. The type is the gesture's
 * first pointer's, not that of a finger resting elsewhere on the screen.
 */
export function controlsMay(press: Press | null): { readonly rotate: boolean; readonly pan: boolean } {
  const held = holding(press);
  return { rotate: !held, pan: !held || press?.pointerType === "touch" };
}

/**
 * Whether a pointer did not come down on the view, such as a finger resting on
 * the panel, while a gesture is under way on it. The orbit controls would take
 * its moves as their own, so they must not see them. `onView` lists every
 * pointer that came down on the view and is down now, whatever gesture it
 * started in: the controls must see those until they lift.
 */
export function isOtherPointer(press: Press | null, onView: readonly number[], pointerId: number): boolean {
  return press !== null && !onView.includes(pointerId);
}
