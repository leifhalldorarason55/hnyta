/**
 * The few shader lines that cut a thread, a wire or a body shell exactly where
 * its winding has got to. The draw range alone could only stop at a whole
 * segment, so the end would jump a segment at a time; with these lines it
 * moves smoothly.
 *
 * Each vertex carries `u`, how far along it is, from 0 to 1: in turns on a
 * thread or a wire, and along the armature on a body shell. The fragment
 * shader discards every fragment past the uniform `p`. They are added to
 * three.js's own standard material shaders, at the chunks named below, which
 * three.js has had for many releases. A test runs them on the installed
 * three.js's shaders, so an upgrade that renames a chunk fails it. They tie
 * the reveal to WebGL: a move to WebGPU ports them with the rest of the
 * renderer.
 */
import type { Material } from "three";

/** The chunks the lines are added after or before. */
export const REVEAL_CHUNKS = {
  vertexCommon: "#include <common>",
  vertexBegin: "#include <begin_vertex>",
  fragmentCommon: "#include <common>",
  fragmentClip: "#include <clipping_planes_fragment>",
} as const;

/** A number a shader's lines read, and the mesh changes: how far the thread, the wire or the shell is drawn, from 0 to 1, is one. */
export interface RevealUniform {
  value: number;
}

/** The shaders three.js hands a material's onBeforeCompile, and the uniforms it binds. */
export interface Shaders {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, unknown>;
}

/**
 * Gives a material lines of its own, under a name. Every material that has any
 * gets them here, or names them itself as the fibers do (FiberMesh.ts).
 *
 * three.js keeps one program for all materials that it takes to have the same
 * shaders. Left to itself it goes by the text of the function that adds the
 * lines, and that can be the same where the lines are not: `lip` below is only
 * a value in it. The second of two such materials then got the first one's
 * program, and which was the first went by which was drawn first. So the name
 * tells the lines apart. It is of the lines and not of what is drawn with them,
 * so that two materials with the same lines share a program as before.
 */
export function giveLines(material: Material, name: string, add: (shaders: Shaders) => void): void {
  material.onBeforeCompile = (shaders) => add(shaders);
  material.customProgramCacheKey = () => name;
}

/** Puts one chunk's lines in, or throws if the shader has no such chunk, so a missing chunk is never silent. */
export function insertLines(source: string, chunk: string, lines: string, where: "after" | "before"): string {
  const at = source.indexOf(chunk);
  if (at < 0 || source.indexOf(chunk, at + chunk.length) >= 0) throw new Error(`the shader should hold ${chunk} exactly once`);
  return where === "after" ? source.replace(chunk, `${chunk}\n${lines}`) : source.replace(chunk, `${lines}\n${chunk}`);
}

/**
 * Adds the reveal to a standard material's shaders, bound to `p`.
 *
 * Whether a pixel is past `p` is asked once, at its middle, so the cut runs
 * along whole pixels, and a disc drawn over the cut end can leave pinholes
 * between the two. With `lip` the cut is one pixel further on, whatever the
 * zoom, and the two overlap.
 */
export function addReveal(shaders: Shaders, p: RevealUniform, lip = false): void {
  shaders.uniforms.p = p;
  let vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "attribute float u;\nvarying float vU;", "after");
  vertex = insertLines(vertex, REVEAL_CHUNKS.vertexBegin, "\tvU = u;", "after");
  let fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "uniform float p;\nvarying float vU;", "after");
  fragment = insertLines(fragment, REVEAL_CHUNKS.fragmentClip, lip ? "\tif (vU - fwidth(vU) > p) discard;" : "\tif (vU > p) discard;", "before");
  shaders.vertexShader = vertex;
  shaders.fragmentShader = fragment;
}

/** Draws a round thing so many millimetres in from its own surface, bound to `thinner`: a tied-in wire that comes into sight, and a loose end that goes. */
export function addThinner(shaders: Shaders, thinner: RevealUniform): void {
  shaders.uniforms.thinner = thinner;
  const vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "uniform float thinner;", "after");
  shaders.vertexShader = insertLines(vertex, REVEAL_CHUNKS.vertexBegin, "\ttransformed -= thinner * normal;", "after");
}
