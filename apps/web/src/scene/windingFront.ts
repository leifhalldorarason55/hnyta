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
 * one side alone, and with the thread that ties the body itself in (stack.ts).
 * What is tied in on one side stands out of the front for a moment, until the
 * body is as thick as it.
 *
 * A body whose free end is shown (the geometry package's strand.ts) goes round
 * with it. The free end leaves the body at the band's end, so the two start on
 * the tier's side, where it hangs, and are at the same place at every moment:
 * so many turns on when so many are wound, and no further. That leaves the last
 * edge slanted and open. The band does not go round again to close it, or it
 * would leave its free end behind. The edge moves up by itself (settledAt)
 * while the turns that tie the body off come over it, as it is pulled down. A
 * body without a free end starts on top and winds on until its last edge is
 * closed (woundAt).
 *
 * The body's two ends are not walls either. The first fibers start on the
 * thread, and the last ones are tied down to what is under them, so over ENDS
 * of a turn each end comes down to that surface, round as a quarter circle.
 * Where the armature goes on past an end and what is on it does not, as the
 * thread that pins a tail does not, the end goes on past it and down to the
 * armature behind (BodyEnds). Without that the end of the thread, or a dark
 * disc in its place, showed as a hole round the hook.
 *
 * Where the turns that tie a body off lie on its own last turns, in a notch
 * (the geometry package's tieoff.ts), those turns are pressed flat, on to what
 * is under them. So the end is flat over the width of the band of thread, and
 * is rounded off from there on. It goes down as the thread comes over it, over
 * the first half of the tying off: from its place at the end back, so the first
 * turn of thread already lies on what is flat. That is for a body wound to the
 * front. The turns go from the front back whichever way the body was wound, so
 * on one wound to the rear they begin at the notch's inner edge, and the first
 * third of a turn is inside the body until it has gone down there too: no
 * pattern has one yet. The shell is flat a little
 * further than the fibers on it (shellClears), which the thread presses down
 * beside it too, or it would stand out from between the two.
 *
 * BAND_END and ENDS are the geometry package's (front.ts), which lays what is
 * tied in under a body inside its rounded start.
 *
 * In numbers, all in turns: a place is `share * turns` along the body, with
 * `share` its `u`, and is `round` of a turn from the top, the way round the band
 * goes: the thread's way, or its mirror where the body is wound the other way
 * (`sense`). The band begins `begins` of a turn from the top. When it has gone round
 * `wound` times, it passed that place's side of the armature `gone` =
 * fract(wound + begins - round) of a turn ago. The body's edge is then at
 * wound + settled - gone - 1 + smoothstep(0, BAND_END, gone) on that side, with
 * `settled` how far it has moved up by itself. Just ahead of the band's end
 * that is a turn behind it, and just behind it too, so the edge has no break.
 * A place is as many turns along as the band goes round to get there, which is
 * its share of them where the band goes at one pace (pace.ts of the geometry).
 *
 * The lines run in the vertex shader, on every vertex, and leadOf is the same
 * sum written out here, for the tests and for whoever asks how far the body is
 * on. They are added to three.js's own shaders as the reveal is (reveal.ts).
 */
import { alongAt, BAND_END, ENDS, EVEN_PACE, goneAt, RISES_BESIDE, TIERS_SIDE, type BandPace } from "@hnyta/geometry";
import { insertLines, REVEAL_CHUNKS, type RevealUniform, type Shaders } from "./reveal";

/** Over how much of the body's length it comes up to its full thickness behind its edge, in turns of it. */
export const NOSE = 0.45;

/** How far the shell stays behind the fibers on it at the front, in turns. */
export const SHELL_BEHIND = 0.12;

/** A little more than the last moment, so that rounding leaves no part of a finished body pressed down. */
const OVER = 0.01;

/**
 * What the ties of a body change of its front, all in turns of it: where round
 * from the top the band begins, how far the last edge has moved up by itself,
 * and how much of the last end is pressed flat.
 */
export type Tied = readonly [begins: number, settled: number, flat: number];

/** A body without any. */
export const UNTIED: Tied = [0, 0, 0];

/** Where the band begins of a body whose free end is shown: on the tier's side, less than half a turn from the top. For one that goes round the other way that is as far to the other side of the top, counted its way. */
export const BEGINS = TIERS_SIDE - 1;

/** How far the last edge has moved up by itself once so much of what closes it is done, from 0 to 1: over the first half of it, and in the end as far as closes the body and brings it to its full thickness all round. */
export const settledAt = (closed: number): number => (1 + NOSE + OVER) * smoothstep(0, 1, 2 * closed);

/** How often the band of a body without a free end has gone round once so much of the step is on, from 0 to 1. The last turn is on, and at its full thickness all round, a turn and a nose after it began. */
export const woundAt = (grown: number, turns: number): number => (grown >= 1 ? turns + 2 + NOSE : grown * (turns + 1 + NOSE + OVER));

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How far the body's edge is past a place, in turns: less than 0 where the body is not on yet. `share` is the place's `u`, and `round` how far round it is from the top, in turns, the way the band goes. */
export function leadOf(wound: number, turns: number, share: number, round: number, [begins, settled]: Tied = UNTIED, pace: BandPace = EVEN_PACE): number {
  const since = wound + begins - round;
  const gone = since - Math.floor(since);
  return wound + settled - gone - 1 + smoothstep(0, BAND_END, gone) - goneAt(pace, share * turns);
}

/** Where a body comes down at one of its ends: on the armature so far past the end, in millimetres along it and less than 0 toward its front, and so far from its axis. */
export interface BodyEnd {
  readonly past_mm: number;
  readonly radius_mm: number;
}

/** Both ends of a body: where its `u` is 0, and where it is 1. */
export type BodyEnds = readonly [first: BodyEnd, last: BodyEnd];

/** How much of the body's last end is pressed flat when so much of its tie-off is wound, from 0 to 1, in turns of the body. `flat` is how much is in the end. */
export const flatAt = (tied: number, flat: number): number => flat * smoothstep(0, 1, 2 * tied);

/**
 * How much further than the thread the shell is flat, in millimetres, where the
 * turns that tie a body off lie on its own last turns, `high_mm` thick. The
 * fibers go down beside the thread too, no higher than RISES_BESIDE says, and
 * the shell has to come up behind them: its rounded end just touches that line.
 * Without this it stood out from between the herl and the thread, as a smooth
 * dark ring.
 */
export const shellClears = (high_mm: number, pitch_mm: number): number => Math.hypot(high_mm / RISES_BESIDE, ENDS * pitch_mm) - ENDS * pitch_mm;

/** How near a place is to each of the body's ends: 1 at it, and 0 from ENDS of a turn away. Where so much of the last end is `flat`, in turns, all of that is at it. */
export const nearEnds = (turns: number, share: number, flat = 0): readonly [first: number, last: number] => [Math.min(1, Math.max(0, 1 - (share * turns) / ENDS)), Math.min(1, Math.max(0, 1 - ((1 - share) * turns - flat) / ENDS))];

/**
 * What the body comes down to at a place: how far along the armature the place
 * is moved, and how far from its axis the body lies there with no thickness.
 * Away from the ends that is 0 and `under_mm`, the surface under it.
 */
export function restAt(turns: number, share: number, under_mm: number, [first, last]: BodyEnds, flat = 0): BodyEnd {
  const near = nearEnds(turns, share, flat);
  const from = under_mm + (first.radius_mm - under_mm) * near[0];
  return { past_mm: first.past_mm * near[0] + last.past_mm * near[1], radius_mm: from + (last.radius_mm - from) * near[1] };
}

/** How far up from its edge the body has come at a place, 0 to 1. */
export const upAt = (wound: number, turns: number, share: number, round: number, tied: Tied = UNTIED, pace: BandPace = EVEN_PACE): number => smoothstep(0, NOSE, leadOf(wound, turns, share, round, tied, pace));

/** How much of its thickness the finished body has at a place, 0 to 1: less than all of it near its two ends alone, which are rounded off, and none where the last one is flat. */
export function roundedAt(turns: number, share: number, flat = 0): number {
  const end = Math.max(...nearEnds(turns, share, flat));
  return Math.sqrt(1 - end * end);
}

/** How much of its thickness the body has at a place, 0 to 1. */
export const thickAt = (wound: number, turns: number, share: number, round: number, tied: Tied = UNTIED, pace: BandPace = EVEN_PACE): number => upAt(wound, turns, share, round, tied, pace) * roundedAt(turns, share, tied[2]);

/**
 * How far from the axis a place of the body is, as a share of where it is when
 * the body is done and its ends are not rounded off, `off_mm`. Its edge is on
 * the core, `core_mm`, and it comes up from there to its place in the finished
 * body, which lies over `under_mm`, the highest of what is under it.
 */
export function outAt(wound: number, turns: number, share: number, round: number, off_mm: number, under_mm: number, core_mm: number, ends: BodyEnds, tied: Tied = UNTIED, pace: BandPace = EVEN_PACE): number {
  const flat = tied[2];
  const mix = (from: number, to: number, by: number) => from + (to - from) * by;
  const done = mix(Math.min(1, restAt(turns, share, under_mm, ends, flat).radius_mm / off_mm), 1, roundedAt(turns, share, flat));
  return mix(Math.min(done, restAt(turns, share, core_mm, ends, flat).radius_mm / off_mm), done, upAt(wound, turns, share, round, tied, pace));
}

/** How much of the body is on all the way round, as a share of its length, once its edge has moved up by itself by `settled`. */
export const coveredAt = (wound: number, turns: number, settled = 0, pace: BandPace = EVEN_PACE): number => Math.min(1, Math.max(0, alongAt(pace, wound + settled - 1) / turns));

/** How much of the body has anything on it, as a share of its length. When its edge begins to move up by itself, that is all of it. */
export const reachedAt = (wound: number, turns: number, pace: BandPace = EVEN_PACE): number => Math.min(1, Math.max(0, alongAt(pace, wound) / turns));

/** What the front's lines read, bound to the material they are added to. */
export interface FrontUniforms {
  /** woundAt's, or how many turns are on of a body with its free end. */
  readonly wound: RevealUniform;
  readonly turns: RevealUniform;
  /** How the band goes along the body, BandPace's four numbers in their order. */
  readonly pace: { readonly value: readonly [number, number, number, number] };
  /** 1 where the band goes round the thread's way, and -1 where it goes the other. */
  readonly sense: RevealUniform;
  /** Tied, its three numbers in that order. */
  readonly tied: { value: Tied };
  /** The two ends, each with its `past_mm` and its `radius_mm`. */
  readonly ends: { readonly value: readonly [number, number, number, number] };
}

/** The front's uniforms for a body of so many turns that goes round in this sense, before anything of it is on. */
export const frontOf = (turns: number, sense: 1 | -1, [first, last]: BodyEnds, { starts, slow, risen, pace }: BandPace = EVEN_PACE): FrontUniforms => ({
  wound: { value: 0 },
  turns: { value: turns },
  pace: { value: [starts, slow, risen, pace] },
  sense: { value: sense },
  tied: { value: UNTIED },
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
uniform vec4 pace;
uniform float sense;
uniform vec3 tied;
uniform vec4 ends;
varying float vLead;
float goneAt(float along) {
	float past = max(0.0, along - pace.x * pace.y);
	float faster = (pace.w - pace.x) / (pace.z - pace.y);
	float up = min(pace.z - pace.y, 2.0 * past / (pace.x + sqrt(pace.x * pace.x + 2.0 * faster * past)));
	return min(along / pace.x, pace.y) + up + (past - up * (pace.x + 0.5 * faster * up)) / pace.w;
}
float leadOf(vec3 at, float share) {
	float gone = fract(wound + tied.x - sense * atan(at.z, at.y) * RECIPROCAL_PI2);
	return wound + tied.y - gone - 1.0 + smoothstep(0.0, ${glsl(BAND_END)}, gone) - goneAt(share * turns);
}
vec2 nearEnds(float share) {
	return clamp(1.0 - (vec2(share, 1.0 - share) * turns - vec2(0.0, tied.z)) / ${glsl(ENDS)}, 0.0, 1.0);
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
