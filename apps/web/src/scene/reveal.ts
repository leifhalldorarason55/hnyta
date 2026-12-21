/**
 * The few shader lines that cut a thread exactly where the animation has
 * reached. The draw range alone could only stop at a whole segment, so the
 * thread's end would jump a segment at a time; with these lines it moves
 * smoothly.
 *
 * Each vertex carries `u`, how far along the thread it is in turns, from 0 to 1, and
 * the fragment shader discards every fragment past the uniform `p`. They are
 * added to three.js's own standard material shaders, at the chunks named
 * below, which three.js has had for many releases. A test runs them on the
 * installed three.js's shaders, so an upgrade that renames a chunk fails it.
 * They tie the reveal to WebGL: a move to WebGPU ports them with the rest of
 * the renderer.
 */

/** The chunks the lines are added after or before. */
export const REVEAL_CHUNKS = {
  vertexCommon: "#include <common>",
  vertexBegin: "#include <begin_vertex>",
  fragmentCommon: "#include <common>",
  fragmentClip: "#include <clipping_planes_fragment>",
} as const;

/** The uniform that holds how far the thread is drawn, from 0 to 1. */
export interface RevealUniform {
  value: number;
}

/** The shaders three.js hands a material's onBeforeCompile, and the uniforms it binds. */
export interface Shaders {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, unknown>;
}

/** Puts one chunk's lines in, or throws if the shader has no such chunk, so a missing chunk is never silent. */
function insert(source: string, chunk: string, lines: string, where: "after" | "before"): string {
  const at = source.indexOf(chunk);
  if (at < 0 || source.indexOf(chunk, at + chunk.length) >= 0) throw new Error(`the shader should hold ${chunk} exactly once`);
  return where === "after" ? source.replace(chunk, `${chunk}\n${lines}`) : source.replace(chunk, `${lines}\n${chunk}`);
}

/** Adds the reveal to a standard material's shaders, bound to `p`. */
export function addReveal(shaders: Shaders, p: RevealUniform): void {
  shaders.uniforms.p = p;
  let vertex = insert(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "attribute float u;\nvarying float vU;", "after");
  vertex = insert(vertex, REVEAL_CHUNKS.vertexBegin, "\tvU = u;", "after");
  let fragment = insert(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "uniform float p;\nvarying float vU;", "after");
  fragment = insert(fragment, REVEAL_CHUNKS.fragmentClip, "\tif (vU > p) discard;", "before");
  shaders.vertexShader = vertex;
  shaders.fragmentShader = fragment;
}
