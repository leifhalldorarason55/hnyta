import { describe, expect, it } from "vitest";
import { focusedOf, isTakenFirst, playerKey, SHORTCUTS, touchedAfter, usesKey, type Control, type FocusChange, type Focused, type KeyPress } from "../src/keys";

/** A key pressed on the page with nothing focused and nothing else going on. */
const press = (key: string, more: Partial<KeyPress> = {}): KeyPress => ({
  key,
  modified: false,
  composing: false,
  handled: false,
  repeat: false,
  focused: "none",
  touched: false,
  ...more,
});

const KEYS = ["PageDown", "ArrowRight", "PageUp", "ArrowLeft", " "] as const;
/** What each does: 1 is what Next does and -1 what Back does, as in the player's own event. */
const MEANS = { PageDown: 1, ArrowRight: 1, PageUp: -1, ArrowLeft: -1, " ": "pauseOrPlay" } as const;
const FOCUSED: readonly Focused[] = ["slider", "select", "view", "button", "list", "instruction", "text", "none"];

describe("a page-turner's keys", () => {
  it("page down and the right arrow go on, page up and the left arrow go back, and the space bar pauses or plays", () => {
    for (const key of KEYS) expect(playerKey(press(key)), key).toBe(MEANS[key]);
  });

  it("no other key does anything: no letter, and not the arrows up and down, which scroll the page", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Home", "End", "Enter", "Tab", "Escape", "n", "N", "p", "b", "r", "x", "k", "0", "+", "-", "Shift", "Unidentified", "constructor", ""]) {
      for (const focused of FOCUSED) for (const touched of [false, true]) expect(playerKey(press(key, { focused, touched })), `${key} on ${focused}`).toBeNull();
    }
  });

  it("are left alone with a modifier key down, while text is composed, and when something else has handled them, whatever has the focus and however it got it", () => {
    for (const key of KEYS) {
      for (const focused of FOCUSED) {
        for (const touched of [false, true]) {
          for (const why of ["modified", "composing", "handled"] as const) expect(playerKey(press(key, { focused, touched, [why]: true })), `${key} on ${focused}, ${why}`).toBeNull();
        }
      }
    }
  });

  it("held down, do nothing more, and are still kept from the page and from a touched control", () => {
    for (const key of KEYS) {
      expect(playerKey(press(key, { repeat: true })), key).toBe("nothing");
      expect(playerKey(press(key, { repeat: true, focused: "slider", touched: true })), key).toBe("nothing");
    }
    // Held on a control that uses it, for somebody who came there with the keyboard, it is the control's all the while.
    expect(playerKey(press("ArrowRight", { repeat: true, focused: "slider" }))).toBeNull();
  });

  it("are told on the buttons they press", () => {
    const told = [
      [SHORTCUTS.next, 1],
      [SHORTCUTS.back, -1],
      [SHORTCUTS.pauseOrPlay, "pauseOrPlay"],
    ] as const;
    for (const [keys, means] of told) expect(keys.split(" ").map((key) => playerKey(press(key === "Space" ? " " : key)))).toEqual(keys.split(" ").map(() => means));
    expect(Object.values(SHORTCUTS).join(" ").split(" ")).toHaveLength(KEYS.length);
  });
});

describe("a control that uses one of the keys itself", () => {
  /** The keys each one keeps for somebody who came to it with the keyboard. The others go to the player from there. */
  const KEEPS: { readonly [F in Focused]: readonly string[] } = {
    slider: ["PageDown", "ArrowRight", "PageUp", "ArrowLeft"],
    select: [...KEYS],
    view: ["ArrowRight", "ArrowLeft"],
    button: [" "],
    list: ["PageDown", "PageUp", " "],
    instruction: ["PageDown", "PageUp", " "],
    text: [...KEYS],
    none: [],
  };

  it.each(FOCUSED)("%s: keeps its own keys when it was reached with the keyboard, and only those", (focused) => {
    for (const key of KEYS) {
      expect(usesKey(focused, key), key).toBe(KEEPS[focused].includes(key));
      expect(playerKey(press(key, { focused })), key).toBe(KEEPS[focused].includes(key) ? null : MEANS[key]);
    }
  });

  it.each(FOCUSED.filter((focused) => focused !== "text"))("%s: gives all of them to the player once it was touched, so page down on the slider goes on and not back", (focused) => {
    for (const key of KEYS) expect(playerKey(press(key, { focused, touched: true })), key).toBe(MEANS[key]);
  });

  it("text being typed keeps them, also in a field that was touched", () => {
    for (const key of KEYS) expect(playerKey(press(key, { focused: "text", touched: true })), key).toBeNull();
  });
});

describe("what has the focus", () => {
  it("is told by its element, or by its data-keys where the element does not tell", () => {
    const controls: readonly (readonly [Control, Focused])[] = [
      [{ tag: "input", type: "range" }, "slider"],
      [{ tag: "select" }, "select"],
      [{ tag: "button", type: "button" }, "button"],
      [{ tag: "summary" }, "button"],
      [{ tag: "div", keys: "view" }, "view"],
      [{ tag: "ol", keys: "list" }, "list"],
      [{ tag: "div", keys: "instruction" }, "instruction"],
      // A text that does not scroll says nothing, and uses no key.
      [{ tag: "div" }, "none"],
      [{ tag: "input" }, "text"],
      [{ tag: "input", type: "search" }, "text"],
      [{ tag: "textarea" }, "text"],
      [{ tag: "p", editable: true }, "text"],
      [{ tag: "body" }, "none"],
      [{ tag: "" }, "none"],
    ];
    for (const [control, focused] of controls) expect(focusedOf(control), JSON.stringify(control)).toBe(focused);
  });

  it("in the open list, is the list, which a step's button scrolls too, and over the 3D view, a button and not the view", () => {
    expect(focusedOf({ tag: "button", type: "button", within: "list" })).toBe("list");
    expect(focusedOf({ tag: "button", type: "button", within: "view" })).toBe("button");
  });
});

describe("whether a key is taken before what has the focus gets it", () => {
  const taken = (control: Control) => KEYS.filter((key) => isTakenFirst(control, key));

  it("is so for the keys the control uses itself, which it would have used by the time they came by, and for no other", () => {
    expect(taken({ tag: "input", type: "range" })).toEqual(["PageDown", "ArrowRight", "PageUp", "ArrowLeft"]);
    expect(taken({ tag: "div", keys: "view" })).toEqual(["ArrowRight", "ArrowLeft"]);
    expect(taken({ tag: "button" })).toEqual([" "]);
    expect(taken({ tag: "body" })).toEqual([]);
    // An instruction that scrolls does so with the page keys and the space bar, as the open list does.
    expect(taken({ tag: "div", keys: "instruction" })).toEqual(["PageDown", "PageUp", " "]);
    expect(taken({ tag: "ol", keys: "list" })).toEqual(taken({ tag: "div", keys: "instruction" }));
  });

  it("an instruction that scrolls keeps the page keys and the space bar for somebody who came to it with the keyboard, and the arrows to the sides still go to the next step and back", () => {
    const focused = focusedOf({ tag: "div", keys: "instruction" });
    for (const key of ["PageDown", "PageUp", " "]) expect(playerKey(press(key, { focused })), key).toBeNull();
    expect(playerKey(press("ArrowRight", { focused }))).toBe(1);
    expect(playerKey(press("ArrowLeft", { focused }))).toBe(-1);
    // Touched, as when a finger scrolled it, it gives them all to the player, as every control but a field does.
    for (const key of KEYS) expect(playerKey(press(key, { focused, touched: true })), key).toBe(MEANS[key]);
  });

  it("is so for the arrows on a button over the 3D view, which would move the view on their way", () => {
    expect(taken({ tag: "button", within: "view" })).toEqual(["ArrowRight", "ArrowLeft", " "]);
    // They are then the player's, also for somebody who came to the button with the keyboard.
    expect(playerKey(press("ArrowRight", { focused: focusedOf({ tag: "button", within: "view" }) }))).toBe(1);
  });
});

describe("whether a control counts as touched", () => {
  const after = (...events: readonly FocusChange[]) => events.reduce(touchedAfter, false);
  const touch: FocusChange = { type: "press" };
  const tab: FocusChange = { type: "key", key: "Tab" };
  /** The focus comes to the control that was pressed. */
  const toPressed: FocusChange = { type: "focus", pressed: true, again: false };
  const toOther: FocusChange = { type: "focus", pressed: false, again: false };
  const again: FocusChange = { type: "focus", pressed: false, again: true };

  it("is so after a touch, whether the browser then gives it the focus, had given it before, or gives none", () => {
    expect(after()).toBe(false);
    expect(after(touch)).toBe(true);
    expect(after(touch, toPressed)).toBe(true);
    expect(after(tab, toOther, touch)).toBe(true);
    expect(after(tab, toOther, touch, toPressed)).toBe(true);
  });

  it("stays so through the pedal's own keys, and when the tier comes back from another app", () => {
    expect(after(touch, toPressed, { type: "key", key: "PageDown" }, { type: "key", key: " " })).toBe(true);
    expect(after(touch, toPressed, again)).toBe(true);
  });

  it("ends with the tab key, also when that leads back to the control that was touched", () => {
    expect(after(touch, toPressed, tab)).toBe(false);
    expect(after(touch, toPressed, tab, toOther)).toBe(false);
    expect(after(touch, toPressed, tab, toPressed)).toBe(false);
    expect(after(touch, toPressed, tab, again)).toBe(false);
  });

  it("ends when a control nobody pressed gets the focus with no key, as from a screen reader", () => {
    expect(after(touch, toPressed, toOther)).toBe(false);
    expect(after(touch, toOther)).toBe(false);
  });

  it("does not begin with the focus alone", () => {
    for (const event of [toPressed, toOther, again]) expect(after(event)).toBe(false);
  });
});
