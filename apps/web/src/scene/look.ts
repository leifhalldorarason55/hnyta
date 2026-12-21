/**
 * How the bare armature and the stage look. These are rendering choices, not
 * pattern data: the schema names a tube's material but gives it no colour.
 *
 * The stage is a light plate in both colour schemes, like the background plate
 * behind a vise, because hooks and most tubes are dark metal. Every look is
 * dark enough to stand out from both plates, and a test holds each colour here
 * to at least 3:1 against them (WCAG 1.4.11 for graphical objects).
 */
import type { Armature } from "@hnyta/schema";

export interface Look {
  readonly color: string;
  readonly metalness: number;
  readonly roughness: number;
}

/** The stage colour in each scheme. app.css sets the same values, and a test keeps the two in step. */
export const PLATE = { light: "#e6e2d8", dark: "#c4c0b6" } as const;

const HOOK: Look = { color: "#5b6068", metalness: 0.55, roughness: 0.38 };

const TUBE: Record<Extract<Armature, { kind: "tube" }>["tubeMaterial"], Look> = {
  plastic: { color: "#46535a", metalness: 0, roughness: 0.45 },
  aluminium: { color: "#5e646b", metalness: 0.6, roughness: 0.35 },
  copper: { color: "#8a4e2a", metalness: 0.7, roughness: 0.32 },
  brass: { color: "#74622a", metalness: 0.7, roughness: 0.32 },
  tungsten: { color: "#4c4f55", metalness: 0.6, roughness: 0.4 },
};

/** Every look, for tests. */
export const LOOKS: readonly Look[] = [HOOK, ...Object.values(TUBE)];

export function lookOf(armature: Armature): Look {
  return armature.kind === "hook" ? HOOK : TUBE[armature.tubeMaterial];
}

/**
 * How thread is drawn. Its colour is the material's own, from the library;
 * this is only its finish. Thread is matte: a shine would hide its turns.
 */
export const THREAD_FINISH = { metalness: 0, roughness: 0.8 } as const;

/** The colour of the ring that marks the focused station. */
export const FOCUS_RING_COLOR = "#b8350f";

/** Relative luminance of a #rrggbb colour, as WCAG 2 defines it. */
export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`expected a #rrggbb colour, got ${hex}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => {
    const c = parseInt(h ?? "0", 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG 2 contrast ratio between two #rrggbb colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
