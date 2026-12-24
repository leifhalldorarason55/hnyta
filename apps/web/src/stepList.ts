/**
 * What the open list of steps shows first, and when it goes away. Open, it
 * lies over other controls: on a phone over the step being tied, the slider,
 * Back, Pause and Next. So it stays only while the tier is using it. Pure, as
 * the rules for playing are, so it is tested without a browser.
 */

/** The list as it is laid out, in pixels: how much of it shows at once, and how tall all of it is. */
export interface ListBox {
  readonly height: number;
  readonly content: number;
}

/** One step's place in the list, in pixels from the top of all of it. */
export interface ListItem {
  readonly top: number;
  readonly height: number;
}

/**
 * How far the list is scrolled when it opens: so that the step being tied is
 * in its middle, or as near to it as the list's ends allow. A list of twelve
 * steps is two and a half times as tall as what shows of it on a phone, and
 * opened at its top it would hide a step from the middle on.
 */
export function scrollOnOpen({ height, content }: ListBox, current: ListItem): number {
  const middle = current.top + current.height / 2 - height / 2;
  return Math.max(0, Math.min(middle, content - height));
}

export type ListEvent =
  /** A drawn step in it was chosen. */
  | { readonly type: "chosen" }
  /** A key was pressed in it. */
  | { readonly type: "key"; readonly key: string }
  /** A key pressed Back, Pause or Play, or Next (keys.ts), with the focus in the list or on its button (`inside`) or anywhere else. */
  | { readonly type: "player"; readonly inside: boolean }
  /** A pointer came down on the page, on the list or its button (`inside`) or anywhere else. */
  | { readonly type: "press"; readonly inside: boolean }
  /** The keyboard's focus moved to another control. */
  | { readonly type: "focus"; readonly inside: boolean };

/** What becomes of the open list. `focusButton` puts the focus on the button that opens it, because what had the focus goes with the list. */
export interface ListAfter {
  readonly open: boolean;
  readonly focusButton: boolean;
}

const STAYS: ListAfter = { open: true, focusButton: false };

/**
 * What an event does to the open list. A step chosen in it shows on the fly,
 * and its instruction and the buttons are under the list, so the list goes. So
 * it does when a key presses one of those buttons, as when a finger does. A
 * press or the focus going anywhere else puts it away too, and takes the focus
 * along by itself.
 */
export function listAfter(event: ListEvent): ListAfter {
  switch (event.type) {
    case "chosen":
      return { open: false, focusButton: true };
    case "key":
      return event.key === "Escape" ? { open: false, focusButton: true } : STAYS;
    case "player":
      return { open: false, focusButton: event.inside };
    case "press":
    case "focus":
      return event.inside ? STAYS : { open: false, focusButton: false };
  }
}
