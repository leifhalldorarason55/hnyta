import { DataTexture, EquirectangularReflectionMapping, LinearFilter, MeshStandardMaterial, SRGBColorSpace, type Texture } from "three";
import { SKY, skyPixels, type Look } from "./look";

/** Whether a look is a metal's, which shows only what it reflects (look.ts, SKY). */
export const isMetal = (look: Look): boolean => look.metalness > 0;

/** What a bead or a wire is drawn with: its look, and for a metal one the sky it reflects, on this material alone, since the scene has no environment of its own. The sky is not the material's to dispose of. */
export function lookMaterial(look: Look, sky: Texture | null): MeshStandardMaterial {
  return new MeshStandardMaterial({ ...look, envMap: isMetal(look) ? sky : null });
}

/** A sky for metal to reflect, as a texture three.js reads as a whole sky round the scene. look.ts says why and what is in it. */
export function makeSky(): DataTexture {
  const sky = new DataTexture(skyPixels(), SKY.width, SKY.height);
  sky.colorSpace = SRGBColorSpace;
  sky.mapping = EquirectangularReflectionMapping;
  // Between two rows the colour is blended, so a very smooth bead shows no steps either.
  sky.magFilter = LinearFilter;
  sky.minFilter = LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

let pageSky: DataTexture | null = null;

/**
 * The one sky every metal bead and metal wire on the page reflects, made when
 * the first one asks for it and kept for as long as the page is open.
 *
 * three.js filters every sky texture it is handed before it draws with it,
 * each new texture afresh, and that takes dozens of draw calls. A sky made
 * for each pattern would have it do that work again every time a pattern
 * with metal on it is chosen. The picture never changes, so one texture is
 * enough, and three.js filters it once. It is never disposed: its filtered
 * copy stays in graphics memory while the page is open, also while a pattern
 * without a bead or a wire is shown.
 */
export function sharedSky(): DataTexture {
  pageSky ??= makeSky();
  return pageSky;
}

/**
 * The sky the scene hands to the layers it draws of a pattern, its beads and
 * its wires together: the page's one sky if any of them is metal, and none if
 * none is, so a page that never shows metal never makes one.
 */
export function skyFor(drawn: readonly { readonly look: Look }[]): DataTexture | null {
  return drawn.some(({ look }) => isMetal(look)) ? sharedSky() : null;
}
