/**
 * How the bare armature and the stage look. These are rendering choices, not
 * pattern data: the schema names a tube's material but gives it no colour.
 *
 * The stage is a light plate in both colour schemes, like the background plate
 * behind a vise, because hooks and most tubes are dark metal. Every look is
 * dark enough to stand out from both plates, and a test holds each colour here
 * to at least 3:1 against them (WCAG 1.4.11 for graphical objects).
 *
 * What is tied on the armature takes its colour from the materials library.
 * That is pattern data, so the 3:1 test does not hold it. Only its finish is
 * chosen here: THREAD_FINISH for thread, SHELL_FINISH for a body shell, and
 * for a bead or a wire what the library leaves out (BEAD_FINISH) and the sky a
 * metal one reflects (SKY).
 */
import type { ToolPart } from "@hnyta/geometry";
import type { Armature, Material } from "@hnyta/schema";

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

/**
 * How thread is drawn whose turns have a shape of their own, rounded across
 * its width, as those of a whip finish have: with a soft shine. On a flat
 * ribbon that would look like paint. On a rounded one it lies along the middle
 * of each turn, and is what tells one turn from the next where the thread is
 * dark.
 */
export const ROUNDED_THREAD_FINISH = { metalness: 0, roughness: 0.6 } as const;

/**
 * How wide the free thread is drawn at the least, in points of the screen. It is
 * as wide as it is where that is more, from about 22 points to a millimetre on. In
 * the whole view on a phone the real thread is less than a point, and is hard to
 * find. From 2.5 points on it looked like a wire. Chosen by eye.
 */
export const HAND_PT = 1.5;

/**
 * How a body shell is drawn: a plain shape where a body has no fibers, and
 * what lies under them where it has. Nothing on it shines: fibers scatter the
 * light every way, and a highlight on so smooth a shape would make it look
 * like plastic.
 */
export const SHELL_FINISH = { metalness: 0, roughness: 1 } as const;

/**
 * How fibers are drawn: in their own colours, which strips.ts puts on them,
 * with this finish. A pheasant's fiber has a little shine along it, and no
 * more: enough to tell one from the next beside it.
 */
export const FIBER_FINISH = { metalness: 0, roughness: 0.45 } as const;

/** The colours of a fiber_bundle, a herl or any other material with a colour ramp in the materials library. */
export type ColorRamp = Extract<Material, { kind: "fiber_bundle" }>["colorRamp"];

/** A colour as #rrggbb, which is what the scene reckons with. The library may write one as #rgb, for the same digits twice over. */
export const longHex = (color: string): string => (color.length === 4 ? color.replace(/[0-9a-f]/gi, "$&$&") : color);

/** A material's colours as #rrggbb. */
export const rampOf = ({ colorRamp }: { readonly colorRamp: ColorRamp }): ColorRamp => colorRamp.map(longHex);

/**
 * How a body shell in such a material is drawn: SHELL_FINISH, in one colour
 * that stands in for the whole ramp. That is the colour in the ramp's middle,
 * and of an even number the later of the two there.
 */
export function shellLook(ramp: ColorRamp): Look {
  return { color: ramp[Math.floor(ramp.length / 2)]!, ...SHELL_FINISH };
}

/** How much of the light of its first colour a shell keeps under fibers of the same ramp. */
const UNDER_FIBERS = 0.7;

/**
 * How the shell under wound fibers is drawn: what shows of it is the gaps
 * between them, so it is darker than any of them. That is the first colour of
 * their ramp, darkened, with SHELL_FINISH. Under iridescent fibers it is as
 * much darker again as they are where they do not glint (iridescence.ts).
 */
export function underFibersLook(ramp: ColorRamp, iridescence = 0): Look {
  return { color: darker(ramp[0]!, UNDER_FIBERS * (1 - iridescence) ** (1 / 2.2)), ...SHELL_FINISH };
}

/** A #rrggbb colour with so much of each of its three numbers kept. */
const darker = (color: string, kept: number): string => `#${rgbOf(color).map((byte) => Math.round(byte * kept).toString(16).padStart(2, "0")).join("")}`;

/** How something is drawn that X-ray sees through (glass.ts): a film of one colour, and how much of what is behind it the film covers, from 0 to 1, where one looks straight at it and at its rim. */
export interface GlassLook {
  readonly color: string;
  readonly face: number;
  readonly rim: number;
}

/**
 * The films, each in its material's own colour. They were chosen by eye on the
 * light stage: a pale rim is hardly seen there, so the colour of a bead or a
 * body is darkened a little and is all but solid at its outline. A thread is
 * thin and its turns lie close, so its film is stronger, and in the colour as
 * it is.
 */
const GLASS_DARK = 0.8;
export const beadGlass = (color: string): GlassLook => ({ color: darker(longHex(color), GLASS_DARK), face: 0.18, rim: 0.85 });
export const bodyGlass = (color: string): GlassLook => ({ color: darker(longHex(color), GLASS_DARK), face: 0.2, rim: 0.9 });
export const threadGlass = (color: string): GlassLook => ({ color: longHex(color), face: 0.35, rim: 0.85 });

/**
 * How much of the light behind a drop of head cement in the air it takes, from 0
 * to 1, where one looks straight at it and how much more at its rim. It has no
 * colour of its own. Chosen by eye: on the light stage a drop with less of a rim
 * is hard to find, and one with a stronger face is no longer clear.
 */
export const DROP_FILM = { face: 0.06, rim: 0.6 } as const;

/**
 * The hemisphere light: the colour of the light from above, the colour from
 * below, and how strong it is. The scene's light and the sky that metal
 * reflects (SKY) are both made from these, so the two cannot drift apart.
 */
export const HEMISPHERE = { sky: "#ffffff", ground: "#8a8070", intensity: 1.2 } as const;

/** The `pbr` of a bead in the materials library. */
export type BeadPbr = Extract<Material, { kind: "bead" }>["pbr"];

/**
 * What a bead's finish is where the library does not give it. With no
 * `metalness` a bead is taken not to be metal, as three.js takes a material
 * to be. With no `roughness` it is as smooth as the library's own copper wire,
 * 0.35: smooth enough to shine, rough enough that the two lamps show on it as
 * soft spots and not as mirror images.
 */
export const BEAD_FINISH = { metalness: 0, roughness: 0.35 } as const;

/** How a bead is drawn: the colour, metalness and roughness of its own `pbr`, with BEAD_FINISH for what that leaves out. */
export function beadLook(pbr: BeadPbr): Look {
  return { color: pbr.color, metalness: pbr.metalness ?? BEAD_FINISH.metalness, roughness: pbr.roughness ?? BEAD_FINISH.roughness };
}

/** The `pbr` of a wire in the materials library. */
export type WirePbr = Extract<Material, { kind: "wire" }>["pbr"];

/** How a wire is drawn: the colour, metalness and roughness of its own `pbr`, read as a bead's is, with BEAD_FINISH for what that leaves out. */
export function wireLook(pbr: WirePbr): Look {
  return beadLook(pbr);
}

/**
 * The sky a metal bead or a metal wire reflects. A metal has no colour of
 * its own to scatter light with: all it shows is what it reflects. The
 * scene's lamps are points with nothing round them, so a bead at the
 * library's metalness of 1 would draw black with two bright spots. The sky
 * gives it something to reflect: a small picture of the hemisphere light's
 * two colours, the ground's below the horizon and the sky's above it. It is
 * set on the bead's or the wire's own material and not on the scene, so the
 * armature looks as it did without it.
 *
 * The picture is `width` by `height` pixels, with the lowest row first. It is
 * the same all the way round, so its width carries nothing. three.js reckons
 * the size of its own filtered copy from a quarter of the width, and makes it
 * no smaller than 256 pixels a side: 4 is the narrowest picture whose quarter
 * is a whole pixel. `horizon` is the share of the height, centred on the
 * horizon, over which the ground's colour turns into the sky's: 0.2 is 36
 * degrees, a soft line across the bead and not a hard one. 64 rows put 12 or
 * 13 of them across that turn, so no step shows in it. three.js filters each
 * sky texture it is handed, a new one afresh, so the app makes one and keeps
 * it for the life of the page (sky.ts, sharedSky): the picture is filtered
 * once, when the first metal bead or wire is drawn.
 */
export const SKY = { width: 4, height: 64, horizon: 0.2 } as const;

/** The sky's pixels: red, green, blue and alpha for each, row by row from the lowest row up. */
export function skyPixels(): Uint8Array {
  const { width, height, horizon } = SKY;
  const ground = rgbOf(HEMISPHERE.ground);
  const sky = rgbOf(HEMISPHERE.sky);
  const pixels = new Uint8Array(4 * width * height);
  for (let row = 0; row < height; row++) {
    // How high the middle of the row is, from 0 straight down to 1 straight up, and how far the colour has turned by then.
    const up = (row + 0.5) / height;
    const t = Math.min(1, Math.max(0, (up - 0.5) / horizon + 0.5));
    const k = t * t * (3 - 2 * t);
    for (let column = 0; column < width; column++) {
      const at = 4 * (row * width + column);
      for (let c = 0; c < 3; c++) pixels[at + c] = Math.round(ground[c]! + (sky[c]! - ground[c]!) * k);
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}

/** What the tier's tools are drawn as, and the colours of what they are made of. What is on a bobbin's spool has the colour of its thread. They are darker than they would be on a bench, so that they stand out from the stage, which is light in both schemes. Working values, chosen by eye. */
export const TOOL_LOOK: Look = { color: "#ffffff", metalness: 0.55, roughness: 0.42 };
export const TOOL_COLORS: { readonly [Part in Exclude<ToolPart, "thread">]: string } = { steel: "#7c848d", grip: "#3c4650", screw: "#666d75", dark: "#23262a" };

/** The colour of the ring that marks the focused station. */
export const FOCUS_RING_COLOR = "#b8350f";

/** The red, green and blue of a #rrggbb colour, each from 0 to 255. */
export function rgbOf(hex: string): readonly [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`expected a #rrggbb colour, got ${hex}`);
  return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

/** Relative luminance of a #rrggbb colour, as WCAG 2 defines it. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map((byte) => {
    const c = byte / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG 2 contrast ratio between two #rrggbb colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
