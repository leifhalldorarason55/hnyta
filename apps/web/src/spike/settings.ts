/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The page's settings as plain data: what each control holds, the reference
 * setting, and the address options that set every control so a script can
 * check the page. No three.js, React or DOM.
 */
import { PARTS, type PartName } from "./subject";

export type ViewName = "whole" | "close" | "tail";
/** How fibers thinner than a pixel are drawn. */
export type Mode = "blend" | "coverage" | "none";
export type Sharpness = "1" | "2" | "own";

export interface Settings {
  /** The fixed view last chosen. Turning or zooming by touch does not change it. */
  readonly view: ViewName;
  readonly parts: Readonly<Record<PartName, boolean>>;
  /** 1 is 100%. */
  readonly density: number;
  readonly sharpness: Sharpness;
  readonly mode: Mode;
  readonly shading: boolean;
  readonly turn: boolean;
  /** 0..1 over the three parts, in the order they go on. */
  readonly progress: number;
  readonly seed: number;
}

/** What the page reads from the phone before it starts. */
export interface Device {
  /** window.devicePixelRatio. */
  readonly pixelRatio: number;
  /** The phone asks for reduced motion. */
  readonly reducedMotion: boolean;
}

/** The densities the buttons offer. Above 100% is a load test. */
export const DENSITIES: readonly number[] = [0.5, 1, 2, 4];

export const MODE_LABEL: Readonly<Record<Mode, string>> = { blend: "Blending", coverage: "Coverage fade", none: "No fade" };
export const VIEW_LABEL: Readonly<Record<ViewName, string>> = { whole: "Whole fly", close: "Close: collar and body", tail: "Close on the tail" };
export const PART_LABEL: Readonly<Record<PartName, string>> = { tail: "Tail", body: "Body", collar: "Collar" };

/** The app's own pixel ratio: the phone's, held between 1 and 2 (Scene.tsx, dpr={[1, 2]}). */
export function appRatio(devicePixelRatio: number): number {
  return Math.min(Math.max(devicePixelRatio, 1), 2);
}

/** The sharpness button that gives the app's own pixel ratio on this phone. */
export function appSharpness(devicePixelRatio: number): Sharpness {
  const ratio = appRatio(devicePixelRatio);
  return ratio === 1 ? "1" : ratio === 2 ? "2" : "own";
}

/** The pixel ratio a sharpness setting draws at. */
export function ratioOf(sharpness: Sharpness, devicePixelRatio: number): number {
  return sharpness === "1" ? 1 : sharpness === "2" ? 2 : devicePixelRatio;
}

const ALL_PARTS: Readonly<Record<PartName, boolean>> = { tail: true, body: true, collar: true };

/**
 * The reference setting: the whole fly, all parts, 100%, the app's sharpness,
 * progress at the end, the default thin-fiber mode and shading on. Turning
 * and the seed stay as they are.
 */
export function referenceSettings(current: Pick<Settings, "turn" | "seed">, device: Device): Settings {
  return {
    view: "whole",
    parts: ALL_PARTS,
    density: 1,
    sharpness: appSharpness(device.pixelRatio),
    mode: "blend",
    shading: true,
    turn: current.turn,
    progress: 1,
    seed: current.seed,
  };
}

/** Whether a setting draws what the reference setting draws. Turning and the seed are not part of it; a view moved by hand is not known here. */
export function isReference(settings: Settings, device: Device): boolean {
  const reference = referenceSettings(settings, device);
  return (
    settings.view === reference.view &&
    PARTS.every((part) => settings.parts[part]) &&
    settings.density === reference.density &&
    ratioOf(settings.sharpness, device.pixelRatio) === ratioOf(reference.sharpness, device.pixelRatio) &&
    settings.mode === reference.mode &&
    settings.shading &&
    settings.progress === 1
  );
}

/**
 * Whether the settings are the reference setting: wholly, in everything but
 * the view (the close view, which has a reference reading of its own), or
 * not. The close view of the tail has no reading, so it is never a reference.
 */
export type ReferenceState = "reference" | "reference-close" | "other";

export function referenceState(settings: Settings, device: Device): ReferenceState {
  if (!isReference({ ...settings, view: "whole" }, device)) return "other";
  return settings.view === "whole" ? "reference" : settings.view === "close" ? "reference-close" : "other";
}

/**
 * Whether the fly may turn by itself in a view. Only in the whole-fly view:
 * in a close view the camera stands inside the circle the tail sweeps, so a
 * turning fly would pass through it. A finger can still turn any view.
 */
export function turnAllowed(view: ViewName): boolean {
  return view === "whole";
}

/** Settings the page can draw: turning is off in a close view, whatever was asked. */
export function lawful(settings: Settings): Settings {
  return settings.turn && !turnAllowed(settings.view) ? { ...settings, turn: false } : settings;
}

/** What the turning button says. */
export function turnText(settings: Pick<Settings, "view" | "turn">): string {
  if (!turnAllowed(settings.view)) return "Turn slowly: off (not in a close view)";
  return `Turn slowly: ${settings.turn ? "on" : "off"}`;
}

/** Where the page starts: the reference setting, turning slowly unless the phone asks for reduced motion. */
export function initialSettings(device: Device, seed: number): Settings {
  return referenceSettings({ turn: !device.reducedMotion, seed }, device);
}

/**
 * How each part is drawn in a mode. Every position treats the three parts
 * alike, so the switch compares the methods for hackle, dubbing and marabou.
 * With no multisampling granted, coverage cannot work, and blending stands in
 * for it.
 */
export function partModes(mode: Mode, samples: number): Readonly<Record<PartName, Mode>> {
  const drawn: Mode = mode === "coverage" && !(samples > 0) ? "blend" : mode;
  return { tail: drawn, body: drawn, collar: drawn };
}

/** What each position of the thin-fiber switch does to each part, in full. The note under the switch is these three sentences. */
export const MODE_NOTE: Readonly<Record<Mode, string>> = {
  blend: "Blending: tail, body and hackle are each drawn at least a pixel wide and faded by blending. The hackle is drawn after the tail and the body.",
  coverage: "Coverage fade: tail, body and hackle are each drawn at least a pixel wide and faded through multisampling, with no blending.",
  none: "No fade: tail, body and hackle are each drawn at their true width, with no fade and no blending.",
};

/** How the three parts' thin fibers are being drawn, in a few words, for the readout and the copied settings line. */
export function thinFibersText(mode: Mode, samples: number): string {
  if (mode === "none") return "tail, body and hackle: true width, no fade";
  if (mode === "blend") return "tail, body and hackle: all blended, hackle drawn last";
  return samples > 0 ? "tail, body and hackle: all coverage fade, no blending" : "tail, body and hackle: all blended, hackle drawn last (coverage fade was chosen, but no multisampling was granted)";
}

/** Options that exist only so a script can check the page. No control sets them. */
export interface TestOptions {
  /** A colour painted behind the canvas, to show that the page does not shine through the fibers. */
  readonly background: string | null;
  /** False asks for a canvas with no multisampling, to show what the page does when none is granted. */
  readonly antialias: boolean;
  /** False skips the display measurements the page makes by itself: on load and at the first touch. */
  readonly measureOnLoad: boolean;
  /** How far the fly is turned at the start, in degrees. */
  readonly turned_deg: number;
  /**
   * True makes the canvas the wrong way on purpose, with an alpha channel, as three.js would by itself.
   * It exists so the check of the opaque canvas can show that it would notice a canvas that is not.
   */
  readonly alphaCanvas: boolean;
}

const flag = (raw: string | null, fallback: boolean): boolean => (raw === null ? fallback : raw !== "0" && raw !== "false" && raw !== "off");
const number = (raw: string | null): number | null => {
  const value = raw === null || raw.trim() === "" ? Number.NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
};

/**
 * Reads the address options:
 *   density=50|100|200|400 (per cent; any number from 10 to 1600 is taken)
 *   view=whole|close|tail   parts=tail,body,collar (or none)
 *   mode=blend|coverage|none   shading=1|0   sharpness=1|2|own   turn=1|0 (always off in a close view)
 *   progress=0..1   seed=whole number
 * and, for checks only: bg=ff00ff or a colour name, aa=0, measure=0, rot=degrees, alpha=1.
 * Anything left out or not understood keeps the page's own start.
 */
export function parseOptions(search: string, device: Device, seed: number): { readonly settings: Settings; readonly test: TestOptions } {
  const query = new URLSearchParams(search);
  const start = initialSettings(device, seed);

  const densityPercent = number(query.get("density"));
  const view = query.get("view");
  const mode = query.get("mode");
  const sharpness = query.get("sharpness");
  const progress = number(query.get("progress"));
  const seedOption = number(query.get("seed"));
  const partsOption = query.get("parts");
  const listed = partsOption === null ? null : partsOption.split(",").map((name) => name.trim());

  const settings: Settings = lawful({
    view: view === "whole" || view === "close" || view === "tail" ? view : start.view,
    parts: listed === null ? start.parts : { tail: listed.includes("tail"), body: listed.includes("body"), collar: listed.includes("collar") },
    density: densityPercent !== null && densityPercent >= 10 && densityPercent <= 1600 ? densityPercent / 100 : start.density,
    sharpness: sharpness === "1" || sharpness === "2" || sharpness === "own" ? sharpness : start.sharpness,
    mode: mode === "blend" || mode === "coverage" || mode === "none" ? mode : start.mode,
    shading: flag(query.get("shading"), start.shading),
    turn: flag(query.get("turn"), start.turn),
    progress: progress !== null ? Math.min(Math.max(progress, 0), 1) : start.progress,
    seed: seedOption !== null && Number.isInteger(seedOption) && seedOption >= 0 && seedOption <= 0xffffffff ? seedOption : start.seed,
  });

  const bg = query.get("bg");
  const background = bg === null ? null : /^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(bg) ? `#${bg}` : /^[a-zA-Z]{3,20}$/.test(bg) ? bg : null;
  return {
    settings,
    test: { background, antialias: flag(query.get("aa"), true), measureOnLoad: flag(query.get("measure"), true), turned_deg: number(query.get("rot")) ?? 0, alphaCanvas: flag(query.get("alpha"), false) },
  };
}

const percent = (share: number): string => `${Math.round(share * 100)}%`;

/**
 * The settings in force, as one line for the copied results. `still` leaves
 * turning out: a recorded reading is measured with turning stopped, whatever
 * the button says.
 */
export function describeSettings(settings: Settings, device: Device, samples: number | null, still = false): string {
  const parts = PARTS.filter((part) => settings.parts[part]).map((part) => PART_LABEL[part].toLowerCase());
  const ratio = ratioOf(settings.sharpness, device.pixelRatio);
  const thin = samples === null ? "" : ` (${thinFibersText(settings.mode, samples)})`;
  return [
    `view ${VIEW_LABEL[settings.view].toLowerCase()}`,
    `parts ${parts.length > 0 ? parts.join(", ") : "none"}`,
    `density ${percent(settings.density)}`,
    `pixel ratio ${ratio}${ratio === appRatio(device.pixelRatio) ? " (the app's)" : ""}`,
    `thin fibers ${MODE_LABEL[settings.mode].toLowerCase()}${thin}`,
    `shading ${settings.shading ? "on" : "off"}`,
    ...(still ? [] : [`turning ${settings.turn ? "on" : turnAllowed(settings.view) ? "off" : "off (not in a close view)"}`]),
    `progress ${percent(settings.progress)}`,
    `seed ${settings.seed}`,
  ].join("; ");
}
