/**
 * When the open list of steps goes away. Open, it lies over other controls: on
 * a phone over the step being tied, the slider, Back, Pause and Next. So it
 * stays only while the tier is using it. Pure, as the rules for playing are,
 * so it is tested without a browser.
 */
export type ListEvent =
  /** A drawn step in it was chosen. */
  | { readonly type: "chosen" }
  /** A key was pressed in it. */
  | { readonly type: "key"; readonly key: string }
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
 * and its instruction and the buttons are under the list, so the list goes. A
 * press or the focus going anywhere else puts it away too, and takes the focus
 * along by itself.
 */
export function listAfter(event: ListEvent): ListAfter {
  switch (event.type) {
    case "chosen":
      return { open: false, focusButton: true };
    case "key":
      return event.key === "Escape" ? { open: false, focusButton: true } : STAYS;
    case "press":
    case "focus":
      return event.inside ? STAYS : { open: false, focusButton: false };
  }
}
