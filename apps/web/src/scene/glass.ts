/**
 * The film a layer is drawn as in X-ray: see-through, in the material's own
 * colour, and thicker towards its rim, where one looks along the surface. So a
 * bead reads as a bead, and what lies in it can be seen.
 *
 * It lies over what is behind it as ink does and is not lit. It writes no
 * depth, so nothing behind it goes missing, and the order the films are drawn
 * in is fixed (xray.ts), because the same films in another order make another
 * picture. Which layers are drawn so is not said here.
 *
 * Like the reveal (reveal.ts) its lines go into three.js's own shaders, here
 * the unlit material's, and a test runs them on the installed ones.
 */
import { Color, CustomBlending, LinearSRGBColorSpace, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor, type MeshStandardMaterial, type Side } from "three";
import type { GlassLook } from "./look";
import { giveLines, insertLines, REVEAL_CHUNKS, type Shaders } from "./reveal";

/** The chunks of three.js's unlit shaders the film's lines go beside, besides the reveal's. */
export const GLASS_CHUNKS = { vertexProject: "#include <project_vertex>", fragmentLast: "#include <dithering_fragment>" } as const;

/**
 * Adds the film to an unlit material's shaders: `face` of the colour where one
 * looks straight at it, up to `rim` of it where one looks along it. Two
 * directions of length 1 that are the same can come out a hair over 1 as `dot`,
 * and a shader's power of a number under 0 is not defined: hence the `max`.
 */
export function addGlass(shaders: Shaders, { color, face, rim }: GlassLook): void {
  // The library's own numbers: these lines run after three.js has turned its colours into the screen's.
  shaders.uniforms.ink = { value: new Color().setStyle(color, LinearSRGBColorSpace) };
  shaders.uniforms.film = { value: [face, rim] };
  const vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "varying vec3 vFacing;\nvarying vec3 vToward;", "after");
  const fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "varying vec3 vFacing;\nvarying vec3 vToward;\nuniform vec3 ink;\nuniform vec2 film;", "after");
  shaders.vertexShader = insertLines(vertex, GLASS_CHUNKS.vertexProject, "\tvFacing = normalMatrix * normal;\n\tvToward = -mvPosition.xyz;", "after");
  shaders.fragmentShader = insertLines(
    fragment,
    GLASS_CHUNKS.fragmentLast,
    "\tfloat film_a = mix(film.x, film.y, pow(max(0.0, 1.0 - abs(dot(normalize(vFacing), normalize(vToward)))), 2.5));\n\tgl_FragColor = vec4(ink * film_a, film_a);",
    "before",
  );
}

/**
 * The glass for a solid material. `cut` adds the solid's own lines that say how
 * much of it is drawn, bound to the solid's own uniforms, so the two are always
 * as far on as each other. `key` is the name of those lines, or "whole" where
 * there are none.
 *
 * It is made with the solid and kept beside it. Its `side` and that it is
 * blended are never changed afterwards: three.js would make another program for
 * it, in the middle of the play.
 */
export function glassOf(solid: MeshStandardMaterial, look: GlassLook, side: Side, cut: (shaders: Shaders) => void, key: string): MeshBasicMaterial {
  const glass = new MeshBasicMaterial({
    side,
    transparent: true,
    depthWrite: false,
    // Both its sides in one go: a film seen from behind is as thick as from in front.
    forceSinglePass: true,
    toneMapped: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    premultipliedAlpha: true,
    polygonOffset: solid.polygonOffset,
    polygonOffsetFactor: solid.polygonOffsetFactor,
    polygonOffsetUnits: solid.polygonOffsetUnits,
  });
  giveLines(glass, `glass ${key}`, (shaders) => {
    cut(shaders);
    addGlass(shaders, look);
  });
  return glass;
}
