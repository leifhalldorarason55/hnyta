/**
 * The keys of a page-turner, taken from the page's own events. What a key does
 * and when it is left alone is in keys.ts; here is only what the page has to
 * say for that: which control has the focus, and whether it was touched.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { focusedOf, isTakenFirst, playerKey, touchedAfter, type Control, type FocusChange, type PlayerKey } from "./keys";

/** What has the focus, in plain data. */
const controlOf = (target: EventTarget | null): Control =>
  target instanceof HTMLElement
    ? {
        tag: target.localName,
        type: target.getAttribute("type") ?? undefined,
        keys: target.dataset.keys,
        within: target.parentElement?.closest<HTMLElement>("[data-keys]")?.dataset.keys,
        editable: target.isContentEditable,
      }
    : { tag: "" };

/** Whether a press was on a control or on its label. */
const wasPressed = (control: EventTarget | null, press: Node | null): boolean =>
  control instanceof Node && press !== null && (control.contains(press) || (press instanceof Element && press.closest("label")?.control === control));

/**
 * Calls `onKey` for each key press that is the player's, wherever the focus is.
 * Null while there is nothing to play: every key is then the page's. Gives a
 * function that moves the focus for the app itself, which changes nothing about
 * whether the page was touched.
 */
export function usePlayerKeys(onKey: ((key: PlayerKey) => void) | null): (to: HTMLElement) => void {
  const latest = useRef(onKey);
  useLayoutEffect(() => {
    latest.current = onKey;
  });
  const touched = useRef(false);

  useEffect(() => {
    const tell = (change: FocusChange) => {
      touched.current = touchedAfter(touched.current, change);
    };
    /** What the last press was on, and what had the focus last. */
    let pressedOn: Node | null = null;
    let last: EventTarget | null = null;
    /** Whether the space bar that is down was taken from the page. */
    let spaceTaken = false;

    const onPress = (event: PointerEvent) => {
      pressedOn = event.target instanceof Node ? event.target : null;
      tell({ type: "press" });
    };
    const onFocus = (event: FocusEvent) => {
      tell({ type: "focus", pressed: wasPressed(event.target, pressedOn), again: event.target === last });
      last = event.target;
    };

    const take = (event: KeyboardEvent, control: Control) => {
      if (!latest.current) return;
      const key = playerKey({
        key: event.key,
        modified: event.shiftKey || event.ctrlKey || event.altKey || event.metaKey,
        composing: event.isComposing,
        handled: event.defaultPrevented,
        repeat: event.repeat,
        focused: focusedOf(control),
        touched: touched.current,
      });
      if (key === null) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === " ") spaceTaken = true;
      // What was touched lets go of the focus: with a key pressed, the browser would draw its ring round something that did not get the key.
      if (touched.current && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      if (key !== "nothing") latest.current(key);
    };
    // Each key is taken either first or last (isTakenFirst), or not at all.
    const onKeyFirst = (event: KeyboardEvent) => {
      tell({ type: "key", key: event.key });
      // It may have come up where the page did not hear of it, as in another window. This press is a new one.
      if (event.key === " " && !event.repeat) spaceTaken = false;
      const control = controlOf(event.target);
      if (isTakenFirst(control, event.key)) take(event, control);
    };
    const onKeyLast = (event: KeyboardEvent) => {
      const control = controlOf(event.target);
      if (!isTakenFirst(control, event.key)) take(event, control);
    };
    // Firefox presses a button as the space bar comes up, whatever was done as it went down.
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " || !spaceTaken) return;
      spaceTaken = false;
      event.preventDefault();
    };

    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("focusin", onFocus, true);
    window.addEventListener("keydown", onKeyFirst, true);
    window.addEventListener("keydown", onKeyLast);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("focusin", onFocus, true);
      window.removeEventListener("keydown", onKeyFirst, true);
      window.removeEventListener("keydown", onKeyLast);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, []);

  return useCallback((to) => {
    const before = touched.current;
    to.focus();
    touched.current = before;
  }, []);
}
