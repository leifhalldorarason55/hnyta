/**
 * The front of a body while its fibers are being wound: not a flat cut across
 * the armature, but the end of a band that goes round it.
 *
 * A band as wide as the pitch goes round and round, and each turn of it covers
 * the next piece of the body. So the body's edge is a helix. It is one turn
 * further on just behind the band's end than just ahead of it, and between the
 * two it runs slanted across the band, BAND_END of a turn long. Near the edge
 * the body is not up to its full thickness yet: over the last NOSE of a turn's
 * width it comes down to the surface it is wound on. So the front has no wall,
 * and nothing under the body shows inside it. The shell and the fibers on it
 * both take their front from here. The shell's is SHELL_BEHIND of a turn
 * behind the fibers', so that what comes first is fibers, and not a dark lip.
 *
 * What a body is wound on may be higher on one side than on the others: a wire
 * is tied in under the hook, and a bunch of fibers on top. The finished body
 * goes round the highest of it, as the shell does. Its front does not, or it
 * would stand off the thread on every other side, and one would look in there.
 * It comes down to the core, which is the surface without what is tied in on
 * one side alone (stack.ts). What is tied in stands out of the front for a
 * moment, until the body is as thick as it.
 *
 * The body's two ends are not walls either. The first fibers start on the
 * thread, and the last ones are tied down to what is under them, so over ENDS
 * of a turn each end comes down to that surface, round as a quarter circle.
 * Where the armature goes on past an end and what is on it does not, as the
 * thread that pins a tail does not, the end goes on past it and down to the
 * armature behind (BodyEnds). Without that the end of the thread, or a dark
 * disc in its place, showed as a hole round the hook.
 *
 * In numbers, all in turns: a place is `share * turns` along the body, with
 * `share` its `u`, and goes round `round` of a turn from the top, the standard
 * way. When the band has gone round `wound` times, it passed that place's side
 * of the armature `gone` = fract(wound - round) of a turn ago. The body's edge
 * is then at wound - gone - 1 + smoothstep(0, BAND_END, gone) on that side.
 * Just ahead of the band's end that is wound - 1, and just behind it too, so
 * the edge has no break.
 *
 * The lines run in the vertex shader, on every vertex, and leadOf is the same
 * sum written out here, for the tests and for whoever asks how far the body is
 * on. They are added to three.js's own shaders as the reveal is (reveal.ts).
 */
import { insertLines, REVEAL_CHUNKS, type RevealUniform, type Shaders } from "./reveal";

/** How long the slanted end of the band is, in turns. */
export const BAND_END = 0.22;

/** Over how much of the body's length it comes up to its full thickness behind its edge, in turns of it. */
export const NOSE = 0.45;

/** How far the shell stays behind the fibers on it at the front, in turns. */
export const SHELL_BEHIND = 0.12;

/** Over how much of the body's length each of its ends is rounded off, in turns of it. */
export const ENDS = 0.4;

/** A little more than the last moment, so that rounding leaves no part of a finished body pressed down. */
const OVER = 0.01;

/** How often the band has gone round once so much of the step is on, from 0 to 1. The last turn is on, and at its full thickness all round, a turn and a nose after it began. */
export const woundAt = (grown: number, turns: number): number => (grown >= 1 ? turns + 2 + NOSE : grown * (turns + 1 + NOSE + OVER));

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How far the body's edge is past a place, in turns: less than 0 where the body is not on yet. `share` is the place's `u`, and `round` how far round it is from the top, in turns. */
export function leadOf(wound: number, turns: number, share: number, round: number): number {
  const gone = wound - round - Math.floor(wound - round);
  return wound - gone - 1 + smoothstep(0, BAND_END, gone) - share * turns;
}

/** Where a body comes down at one of its ends: on the armature so far past the end, in millimetres along it and less than 0 toward its front, and so far from its axis. */
export interface BodyEnd {
  readonly past_mm: number;
  readonly radius_mm: number;
}

/** Both ends of a body: where its `u` is 0, and where it is 1. */
export type BodyEnds = readonly [first: BodyEnd, last: BodyEnd];

/** How near a place is to each of the body's ends: 1 at it, and 0 from ENDS of a turn away. */
export const nearEnds = (turns: number, share: number): readonly [first: number, last: number] => [Math.max(0, 1 - (share * turns) / ENDS), Math.max(0, 1 - ((1 - share) * turns) / ENDS)];

/**
 * What the body comes down to at a place: how far along the armature the place
 * is moved, and how far from its axis the body lies there with no thickness.
 * Away from the ends that is 0 and `under_mm`, the surface under it.
 */
export function restAt(turns: number, share: number, under_mm: number, [first, last]: BodyEnds): BodyEnd {
  const near = nearEnds(turns, share);
  const from = under_mm + (first.radius_mm - under_mm) * near[0];
  return { past_mm: first.past_mm * near[0] + last.past_mm * near[1], radius_mm: from + (last.radius_mm - from) * near[1] };
}

/** How far up from its edge the body has come at a place, 0 to 1. */
export const upAt = (wound: number, turns: number, share: number, round: number): number => smoothstep(0, NOSE, leadOf(wound, turns, share, round));

/** How much of its thickness the finished body has at a place, 0 to 1: less than all of it near its two ends alone, which are rounded off. */
export function roundedAt(turns: number, share: number): number {
  const end = Math.max(...nearEnds(turns, share));
  return Math.sqrt(1 - end * end);
}

/** How much of its thickness the body has at a place, 0 to 1. */
export const thickAt = (wound: number, turns: number, share: number, round: number): number => upAt(wound, turns, share, round) * roundedAt(turns, share);

/**
 * How far from the axis a place of the body is, as a share of where it is when
 * the body is done and its ends are not rounded off, `off_mm`. Its edge is on
 * the core, `core_mm`, and it comes up from there to its place in the finished
 * body, which lies over `under_mm`, the highest of what is under it.
 */
export function outAt(wound: number, turns: number, share: number, round: number, off_mm: number, under_mm: number, core_mm: number, ends: BodyEnds): number {
  const mix = (from: number, to: number, by: number) => from + (to - from) * by;
  const done = mix(Math.min(1, restAt(turns, share, under_mm, ends).radius_mm / off_mm), 1, roundedAt(turns, share));
  return mix(Math.min(done, restAt(turns, share, core_mm, ends).radius_mm / off_mm), done, upAt(wound, turns, share, round));
}

/** How much of the body is on all the way round, as a share of its length. */
export const coveredAt = (wound: number, turns: number): number => Math.min(1, Math.max(0, (wound - 1) / turns));

/** How much of the body has anything on it, as a share of its length. */
export const reachedAt = (wound: number, turns: number): number => Math.min(1, Math.max(0, wound / turns));

/** What the front's lines read, bound to the material they are added to. */
export interface FrontUniforms {
  /** woundAt's. */
  readonly wound: RevealUniform;
  readonly turns: RevealUniform;
  /** The two ends, each with its `past_mm` and its `radius_mm`. */
  readonly ends: { readonly value: readonly [number, number, number, number] };
}

/** The front's uniforms for a body of so many turns, before anything of it is on. */
export const frontOf = (turns: number, [first, last]: BodyEnds): FrontUniforms => ({
  wound: { value: 0 },
  turns: { value: turns },
  ends: { value: [first.past_mm, first.radius_mm, last.past_mm, last.radius_mm] },
});

/** A number as the shader's language takes it, which reads 1 as a whole number and not as a float. */
export const glsl = (value: number): string => value.toFixed(4);

/**
 * The vertex shader's own lines. A vertex carries `u`, and the radii of the
 * surface under the body there and of that surface's core, `under_mm` and
 * `core_mm`. `pressed` gives its place: as far from the axis as outAt says, and
 * as far along it as restAt says. Away from the ends that is the place it was
 * given once the band is well past it.
 */
export const FRONT_VERTEX = /* glsl */ `
attribute float u;
attribute float under_mm;
attribute float core_mm;
uniform float wound;
uniform float turns;
uniform vec4 ends;
varying float vLead;
float leadOf(vec3 at, float share) {
	float gone = fract(wound - atan(at.z, at.y) * RECIPROCAL_PI2);
	return wound - gone - 1.0 + smoothstep(0.0, ${glsl(BAND_END)}, gone) - share * turns;
}
vec2 nearEnds(float share) {
	return max(vec2(0.0), 1.0 - vec2(share, 1.0 - share) * turns / ${glsl(ENDS)});
}
vec2 restAt(float under, float share) {
	vec2 near = nearEnds(share);
	return vec2(dot(ends.xz, near), mix(mix(under, ends.y, near.x), ends.w, near.y));
}
float upAt(vec3 at, float share) {
	return smoothstep(0.0, ${glsl(NOSE)}, leadOf(at, share));
}
float roundedAt(float share) {
	vec2 near = nearEnds(share);
	float end = max(near.x, near.y);
	return sqrt(1.0 - end * end);
}
float thickAt(vec3 at, float share) {
	return upAt(at, share) * roundedAt(share);
}
float outAt(vec3 at, float share) {
	float off = max(length(at.yz), 1e-6);
	float done = mix(min(1.0, restAt(under_mm, share).y / off), 1.0, roundedAt(share));
	return mix(min(done, restAt(core_mm, share).y / off), done, upAt(at, share));
}
vec3 pressed(vec3 at, float share) {
	return vec3(at.x + restAt(under_mm, share).x, at.yz * outAt(at, share));
}`;

/** Adds the front to a standard material's shaders: every vertex is pressed down as `pressed` says, and what is past the edge is not drawn, or what is less than `behind` turns behind it. */
export function addWindingFront(shaders: Shaders, front: FrontUniforms, behind = 0): void {
  Object.assign(shaders.uniforms, front);
  let vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, FRONT_VERTEX, "after");
  vertex = insertLines(vertex, REVEAL_CHUNKS.vertexBegin, "\tvLead = leadOf(position, u);\n\ttransformed = pressed(position, u);", "after");
  let fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "varying float vLead;", "after");
  fragment = insertLines(fragment, REVEAL_CHUNKS.fragmentClip, `\tif (vLead < ${glsl(behind)}) discard;`, "before");
  shaders.vertexShader = vertex;
  shaders.fragmentShader = fragment;
}
