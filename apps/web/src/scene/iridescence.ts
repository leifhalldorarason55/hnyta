/**
 * The colour of a peacock's herl. Its flue has next to no colour of its own to
 * scatter light with: it is nearly black, and what colour it shows it mirrors,
 * at some angles and not at others. So the fly's thorax is dark, with glints
 * in it that come and go as it is turned.
 *
 * The library says how much of that a material has, its `iridescence`, 0 to 1,
 * and gives a colour ramp. That much of its light a fiber gives off only where
 * it glints, and the rest always. Where it glints it is also further along its
 * ramp: from the colour at a glance toward those it turns to in the light. A
 * material without any is drawn in its ramp's colours, as they are.
 *
 * A barbule glints where it is seen at its own angle: where `leaning`, the
 * cosine of the angle between the way it goes and the way to the eye, is near
 * a lean of its own. Barbules have leans of their own because the scales on a
 * feather do not all lie alike, so a few glint from anywhere and never all of
 * them. Those that stand beside each other share one (strips.ts), so a glint
 * is a short bright fleck and not a single hair. What lies deep among the
 * fibers, or under a wing case, has no light to mirror and glints less. The
 * barb they stand on is horn, and does not glint. The whole of it follows from
 * the angle and from numbers that belong to the fiber, and it is reckoned at
 * the fiber's points and goes evenly between them. So a glint swells and fades
 * while the fly is turned, and does not flicker from one pixel to the next.
 *
 * The lines run in the vertex shader (FiberMesh.ts). `glintAt` and `litAt` are
 * the same sums written out here for the tests, as in windingFront.ts.
 */
import type { ColorRamp } from "./look";
import { BARBULE_LIGHT, CORE_LIGHT, rampAt } from "./strips";
import { glsl } from "./windingFront";

/** The leans of their own that barbules have go from square on to this far from it, as a cosine. One over 1 is never seen, so half of them never glint. */
export const LEANS = 2;

/** How far off its own lean a barbule still glints, as a cosine: there it gives off a little over a third of its brightest. */
export const GLINTS_WITHIN = 0.09;

/** How bright a glint is, as a multiple of the light a fiber of that colour would scatter. */
export const GLINT_LIGHT = 22;

/** How far up the ramp a glint is, beside the fiber's own place on it. */
export const GLINT_TURNS = 0.4;

/** How much a barbule glints, 0 to 1. `leaning` is the cosine of the angle between its way and the way to the eye, and `own` its own number, 0 to 1. A fiber has no front and no back, so either way along it is the same. */
export function glintAt(leaning: number, own: number): number {
  const off = (Math.abs(leaning) - LEANS * own) / GLINTS_WITHIN;
  return Math.exp(-off * off);
}

/** Where on its ramp a barbule's colour is and how much of that colour's light it gives off, for its own `shade` on the ramp, how far out it lies, from 0 at the core of the bundle to 1, and its material's iridescence. */
export function litAt(shade: number, leaning: number, own: number, out: number, iridescence: number): { readonly share: number; readonly light: number } {
  const glint = iridescence * out * glintAt(leaning, own);
  return { share: shade + GLINT_TURNS * glint, light: 1 - iridescence + GLINT_LIGHT * glint };
}

/** The shader's lines before main, for a ramp of so many colours. */
export const glintVertex = (colors: number): string => /* glsl */ `
attribute vec3 lit;
uniform float iridescence;
uniform vec3 ramp[${colors}];
vec3 rampAt(float share) {
	float at = clamp(share, 0.0, 1.0) * ${glsl(colors - 1)};
	int k = min(${Math.max(0, colors - 2)}, int(at));
	return mix(ramp[k], ramp[min(${colors - 1}, k + 1)], at - float(k));
}
float glintAt(float leaning, float own) {
	float off = (abs(leaning) - ${glsl(LEANS)} * own) / ${glsl(GLINTS_WITHIN)};
	return exp(-off * off);
}`;

/** And in main, once `vNormal` is the fiber's way and `toward` the way to the eye: the colour, in place of the one strips.ts would put on it. `lit` is what strips.ts says of the vertex, whose second number says how far out it lies, and `aside.z` is 1 on a barb and 0 on a barbule. */
export const GLINT_COLOR = `	float lies = clamp((lit.y / ${glsl(BARBULE_LIGHT)} - ${glsl(CORE_LIGHT)}) / ${glsl(1 - CORE_LIGHT)}, 0.0, 1.0);
	float glint = iridescence * (1.0 - aside.z) * lies * glintAt(dot(vNormal, toward), lit.z);
	vColor.rgb = rampAt(lit.x + ${glsl(GLINT_TURNS)} * glint) * lit.y * (1.0 - iridescence + ${glsl(GLINT_LIGHT)} * glint);`;

/** A ramp's colours in linear light, three numbers each, as the shader takes them. */
export function rampUniform(ramp: ColorRamp): readonly number[] {
  const colorAt = rampAt(ramp);
  return ramp.flatMap((_, i) => colorAt(ramp.length > 1 ? i / (ramp.length - 1) : 0));
}
