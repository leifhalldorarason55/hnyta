/**
 * How the tier looks at the fly: as it is, or in X-ray, which shows what lies
 * under what (scene/xray.ts). At most one such view is on.
 *
 * It is the View region of docs/ARCHITECTURE.md, section 8, and runs beside the
 * playing: it reads nothing of it and changes nothing in it. So it stays as it
 * is at Next and Back, at a pause, at "Whole fly" and with another fly, until
 * the tier presses its button again. It is not stored: a page opened afresh
 * shows the plain fly.
 */
import type { MessageKey } from "./i18n/catalog";

export type View = "normal" | "xray";
export type ViewEvent = "XRAY_TOGGLE";

/** The view an event is about. */
const VIEW_OF: { readonly [Event in ViewEvent]: View } = { XRAY_TOGGLE: "xray" };

/** The view after an event: the one it names, or the plain fly when that one is on already. */
export const nextView = (view: View, event: ViewEvent): View => (view === VIEW_OF[event] ? "normal" : VIEW_OF[event]);

/** Whether the short hint about tapping the fly lies over the view: until the first tap, and only while nothing is on the hook, or it would lie over the thread and the tools. In X-ray the line that says so has its place. */
export const isHintShown = ({ tapped, bare, view }: { readonly tapped: boolean; readonly bare: boolean; readonly view: View }): boolean => !tapped && bare && view === "normal";

/** The buttons over the 3D view, in their order: the view each switches, its word, and what one is looking at while it is on. */
export const INSIDE: readonly { readonly view: View; readonly event: ViewEvent; readonly label: MessageKey; readonly line: MessageKey }[] = [
  { view: "xray", event: "XRAY_TOGGLE", label: "view.xray", line: "view.xray.line" },
];
