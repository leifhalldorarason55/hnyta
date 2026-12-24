/**
 * What the keys of a page-turner do, and when they are left alone. A Bluetooth
 * page-turner or a foot pedal is a keyboard to the page: depending on its mode
 * it sends the page keys, the arrow keys to the sides, or the space bar. Pure
 * and told in plain data, as the rules for playing are, so it is tested without
 * a browser. usePlayerKeys.ts asks these rules about the page's own events.
 *
 * WHICH KEYS
 * Page down and the right arrow go to the next step, page up and the left arrow
 * to the one before, and the space bar pauses or plays. The arrows up and down
 * stay the browser's, so that a keyboard can still scroll the page; a pedal in
 * that mode has to be switched to another. No letter does anything: somebody who
 * works the page by speech would set it off by talking (WCAG 2.1.4).
 *
 * WHEN THEY ARE LEFT ALONE
 * With a modifier key down, while text is being composed, when something else
 * has handled the key, and when the control that has the focus uses the key
 * itself (OWN_KEYS). A key held down counts once. After that it does nothing,
 * but it is still kept from the page, which it would scroll.
 *
 * A CONTROL THAT WAS TOUCHED
 * A slider, a picker, a button or the 3D view keeps the focus after it was
 * touched. It would then take the pedal's keys, and on the progress slider page
 * down goes back. So a control keeps its keys only for somebody who came to it
 * with the keyboard, or with a screen reader: after a touch or a click anywhere
 * on the page they are the player's, until the focus moves on without one
 * (touchedAfter). The first of them also takes the focus off what was touched.
 * Text being typed is the exception, and always keeps them.
 */
import type { Way } from "./play";

/** What a key does: what Next (1) or Back (-1) does, or the button between them. */
export type PlayerKey = Way | "pauseOrPlay";

/** What a key is called, as in KeyboardEvent.key. */
function meaningOf(key: string): PlayerKey | null {
  switch (key) {
    case "PageDown":
    case "ArrowRight":
      return 1;
    case "PageUp":
    case "ArrowLeft":
      return -1;
    case " ":
      return "pauseOrPlay";
    default:
      return null;
  }
}

/** The same keys for a screen reader to tell, on each button, as aria-keyshortcuts writes them. */
export const SHORTCUTS = { back: "PageUp ArrowLeft", pauseOrPlay: "Space", next: "PageDown ArrowRight" } as const;

/** What has the focus, by the keys it uses. "instruction" is the text of the step being tied where it scrolls, "text" is text being typed, and "none" is the page itself, or anything that uses none of them. */
export type Focused = "slider" | "select" | "view" | "button" | "list" | "instruction" | "text" | "none";

/** The element that has the focus, told in plain data. */
export interface Control {
  /** Its name in small letters, as "button". */
  readonly tag: string;
  /** An input's type, as "range". */
  readonly type?: string;
  /** Its own data-keys. The 3D view, the open step list and an instruction that scrolls, whose elements do not tell which keys they use, say so in it. */
  readonly keys?: string;
  /** The data-keys of the nearest element around it that has any. */
  readonly within?: string;
  /** Text can be typed into it, though it is no field. */
  readonly editable?: boolean;
}

/** What kind of control it is. Everything in the open list scrolls it. A button that lies over the 3D view is a button. */
export function focusedOf({ tag, type, keys, within, editable }: Control): Focused {
  if (keys === "list" || within === "list") return "list";
  if (keys === "view") return "view";
  if (keys === "instruction") return "instruction";
  switch (tag) {
    case "select":
      return "select";
    case "button":
    case "summary":
      return "button";
    case "input":
      return type === "range" ? "slider" : "text";
    case "textarea":
      return "text";
    default:
      return editable ? "text" : "none";
  }
}

/**
 * Which of the player's keys each kind of control uses itself: a slider moves
 * with the arrows and the page keys, a picker changes with those and opens with
 * the space bar, the 3D view moves with the arrows, a button is pressed with the
 * space bar, and so is a step in the open list, which the page keys scroll.
 * An instruction that scrolls does so with the page keys and the space bar, as
 * the list does, so that the two boxes that scroll behave alike. The arrows up
 * and down scroll it too, and those are never the player's.
 */
const OWN_KEYS: { readonly [F in Focused]: readonly string[] } = {
  slider: ["PageDown", "PageUp", "ArrowRight", "ArrowLeft"],
  select: ["PageDown", "PageUp", "ArrowRight", "ArrowLeft", " "],
  view: ["ArrowRight", "ArrowLeft"],
  button: [" "],
  list: ["PageDown", "PageUp", " "],
  instruction: ["PageDown", "PageUp", " "],
  text: ["PageDown", "PageUp", "ArrowRight", "ArrowLeft", " "],
  none: [],
};

/** Whether what has the focus uses a key itself. */
export const usesKey = (focused: Focused, key: string): boolean => OWN_KEYS[focused].includes(key);

/**
 * Whether a key has to be kept from what has the focus before it gets there, if
 * it is the player's at all: from a control that uses it, and from a button that
 * lies over the 3D view, because the view moves with every arrow key that comes
 * by it. Any other key is taken last, so that whatever handles it on the way has
 * had its turn.
 */
export const isTakenFirst = (control: Control, key: string): boolean =>
  usesKey(focusedOf(control), key) || (control.within === "view" && usesKey("view", key));

/** A key pressed somewhere on the page. */
export interface KeyPress {
  readonly key: string;
  /** Shift, Ctrl, Alt or the command key is down with it. */
  readonly modified: boolean;
  /** Text is being composed, as with an input method. */
  readonly composing: boolean;
  /** Something else on the page has handled it. */
  readonly handled: boolean;
  /** It is held down, and this is not its first event. */
  readonly repeat: boolean;
  readonly focused: Focused;
  /** The page was touched or clicked since the focus last moved without that (touchedAfter). */
  readonly touched: boolean;
}

/**
 * What a key press does in the player. "nothing" is a player's key that is held
 * down: nothing else may have it either. Null is a key to leave alone.
 */
export function playerKey({ key, modified, composing, handled, repeat, focused, touched }: KeyPress): PlayerKey | "nothing" | null {
  const meaning = meaningOf(key);
  if (meaning === null || modified || composing || handled) return null;
  if (usesKey(focused, key) && (!touched || focused === "text")) return null;
  return repeat ? "nothing" : meaning;
}

export type FocusChange =
  /** A finger or a mouse button came down, anywhere on the page. */
  | { readonly type: "press" }
  /** A key was pressed. */
  | { readonly type: "key"; readonly key: string }
  /** A control got the focus. */
  | {
      readonly type: "focus";
      /** The last press was on it, or on its label. */
      readonly pressed: boolean;
      /** It is the control that had the focus last, as when the tier comes back from another app. */
      readonly again: boolean;
    };

/**
 * Whether the control that has the focus counts as touched. A press anywhere on
 * the page makes it so. It ends with the tab key, and when a control that was
 * not pressed gets the focus, as from a screen reader.
 */
export function touchedAfter(touched: boolean, change: FocusChange): boolean {
  switch (change.type) {
    case "press":
      return true;
    case "key":
      return touched && change.key !== "Tab";
    case "focus":
      return touched && (change.pressed || change.again);
  }
}
