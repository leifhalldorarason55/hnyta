import type { FiberBundle } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial, Sphere, Vector2, Vector3, type Camera, type WebGLRenderer } from "three";
import { GLINT_COLOR, glintVertex, rampUniform } from "./iridescence";
import { FIBER_FINISH, type ColorRamp } from "./look";
import { insertLines, REVEAL_CHUNKS, type RevealUniform, type Shaders } from "./reveal";
import { moveStrips, solidAt, stripsOf } from "./strips";
import { addWindingFront, glsl, type FrontUniforms } from "./windingFront";

/** The fibers of one step, as the scene gets them. */
export interface SceneFibers {
  readonly bundle: FiberBundle;
  /** The colours of their material, from the materials library. */
  readonly ramp: ColorRamp;
  /** How much their colour moves along the ramp with the angle they are seen from, 0 to 1, from the materials library (iridescence.ts). Without it, not at all. */
  readonly iridescence?: number;
}

/** What fibers that are wound on a body need to go on with it (windingFront.ts). */
export interface WoundOn {
  readonly front: FrontUniforms;
  /** From the body's start to its end along the armature, in millimetres: less than 0 for one wound toward the front. */
  readonly span_mm: number;
  /** Whether they go along the armature at one pace. How far one is wound goes with its angle then, and else with how far along it is: a rope's herls go to and fro along it, and closer turns are not as many to the millimetre. */
  readonly even: boolean;
  /** How far from the armature's axis the surface under the body is, at a place along it. */
  readonly underAt: (x_mm: number) => number;
  /** The same without what earlier steps tied in on one side of the armature alone. */
  readonly coreAt: (x_mm: number) => number;
}

/** Fibers made ready to draw. */
export interface DrawnFibers {
  /** What the scene draws: the pieces wide enough to cover their pixels, and the rest. They belong to whatever the fibers are on, and go with it. */
  readonly meshes: readonly [solid: Mesh<BufferGeometry, MeshStandardMaterial>, faint: Mesh<BufferGeometry, MeshStandardMaterial>];
  /** How wide the fibers are drawn, as a share of their own width. */
  readonly wide: RevealUniform;
  /** Moves the fibers to where they are in another pose of the bundle they were made of. */
  readonly move: (bundle: FiberBundle) => void;
  readonly dispose: () => void;
}

/** The chunks of three.js's standard shaders the fibers' own lines go after, besides the reveal's. */
export const FIBER_CHUNKS = {
  vertexWay: "#include <beginnormal_vertex>",
  vertexProject: "#include <project_vertex>",
  fragmentNormal: "#include <normal_fragment_begin>",
  fragmentLight: "#include <lights_physical_fragment>",
} as const;

/** How far along a wound fiber the next place is that gives its way while it is pressed down, in millimetres. A barb goes on as it goes round the armature, so its next place is a little later. All of a barbule goes on with its foot. */
const NEXT_MM = 0.02;

/** How much of its thickness a body has to have for the fibers on it to be as wide as they are. Where it has less they run out to nothing, at its two ends and at the front, so none stops in a square stub. */
const FULL_AT = 0.25;

/** How wide on screen a strip has to be for its roundness to show in full, in pixels, and from where on it starts to. */
const ROUND_PX = { from: 0, full: 3 } as const;

/**
 * How much of its colour's light a fiber shows along its middle and at its two
 * edges. A feather's fiber is a pale, hard quill with dark barbules lying
 * along both its sides, and is seen as a light line between two dark ones.
 * Between the two the light goes as the square of the round's height, and
 * MEAN_LIGHT is the mean of it all, for a strip too narrow to show any of it.
 */
const QUILL_LIGHT = 2.5;
const EDGE_LIGHT = 0.15;
const MEAN_LIGHT = EDGE_LIGHT + ((QUILL_LIGHT - EDGE_LIGHT) * 8) / 15;

/** How much of its colour a quill gives up along its middle, for a warm grey as light as it was: horn is paler than the barbules, whatever their dye. */
const QUILL_PALE = 0.55;
const QUILL_TINT = [1.1, 1, 0.88] as const;

/** How much of the light a fiber mirrors at its edges, and a thread whose turns have walls: what three.js gives anything that is no metal, seen straight on. */
export const MIRRORS = 0.04;

/** The attributes that are written again when fibers are moved: what strips.ts writes for a pose. */
const MOVED = ["position", "normal", "color", "lit"] as const;

/** The uniforms of the fibers' lines. */
export interface FiberUniforms {
  /** How many pixels a millimetre is on screen, one millimetre from the camera. */
  readonly pixels: RevealUniform;
  readonly wide: RevealUniform;
}

/** What an iridescent material's fibers need besides. */
export interface Iridescent {
  readonly ramp: ColorRamp;
  readonly iridescence: number;
}

/**
 * Turns three.js's standard shaders into the strips' own. three.js lights the
 * strip as it lights anything else, with the scene's lamps, so a fiber matches
 * the hook and the thread.
 *
 * - The attribute `normal` holds the way the fiber goes (strips.ts), and
 *   three.js turns it with the fly as it turns a normal.
 * - The vertex shader moves the vertices at a point apart, square to the fiber
 *   and to the line to the camera, as wide as the fiber is and never less than
 *   a pixel. A barb's middle one it brings nearer by the barb's radius.
 * - The fragment shader gives each place across the strip the normal it would
 *   have on a round fiber. On a strip of a pixel or two there is no room for
 *   that, and which part of the round a pixel hit would be chance: there the
 *   strip faces the camera, and turns round as it gets wider. Of a barbule
 *   that points at the camera what shows is its end, which faces the camera.
 * - Seen along its surface, anything smooth mirrors the lamp behind it. The
 *   edge of a feather's fiber is not smooth, so it mirrors no more there than
 *   seen straight on. With more, each fiber had a dotted white edge. A
 *   barbule mirrors nothing: with it, a grey film lay over all of a dark herl.
 * - A `faint` fiber is narrower than a pixel: as much of the pixel as it
 *   covers is the fiber, and the rest is what is behind it. A solid one is
 *   drawn a pixel wide where it is a little less, and not at all where it runs
 *   out to nothing.
 * - An iridescent fiber's colour follows from the angle it is seen from
 *   (iridescence.ts). Its quill mirrors as much less as it gives off less where
 *   it does not glint. With all of it, the quills of a dark herl showed as grey
 *   slivers between its turns.
 */
export function addStrips(shaders: Shaders, uniforms: FiberUniforms, faint: boolean, on?: WoundOn, glints?: Iridescent): void {
  if (on) addWindingFront(shaders, on.front);
  Object.assign(shaders.uniforms, uniforms);
  let vertex = shaders.vertexShader;
  if (on) {
    Object.assign(shaders.uniforms, { span_mm: { value: on.span_mm }, even: { value: on.even ? 1 : 0 } });
    vertex = insertLines(
      vertex,
      FIBER_CHUNKS.vertexWay,
      `\tfloat onward = mix(normal.x / span_mm, sense * (position.y * normal.z - position.z * normal.y) * RECIPROCAL_PI2 / (dot(position.yz, position.yz) * turns), even);\n\tobjectNormal = pressed(position + ${NEXT_MM} * normal, u + aside.z * ${NEXT_MM} * onward) - pressed(position, u);`,
      "after",
    );
    vertex = vertex.replace("attribute float u;", "attribute float u;\nuniform float span_mm;\nuniform float even;");
  }
  vertex = insertLines(vertex, REVEAL_CHUNKS.vertexCommon, "attribute vec3 aside;\nuniform float pixels;\nuniform float wide;\nvarying float vAcross;\nvarying float vWide;\nvarying float vQuill;", "after");
  vertex = insertLines(
    vertex,
    FIBER_CHUNKS.vertexProject,
    `	vec3 toward = normalize(-mvPosition.xyz);
	vec3 across = cross(vNormal, toward);
	float square = length(across);
	across = square > 1e-4 ? across / square : vec3(1.0, 0.0, 0.0);
	float half_mm = aside.x * wide${on ? ` * smoothstep(0.0, ${glsl(FULL_AT)}, thickAt(position, u))` : ""};
	vWide = 2.0 * half_mm * pixels / max(-mvPosition.z, 1e-4);
	vAcross = aside.y;
	vQuill = aside.z;
	mvPosition.xyz += half_mm * (across * aside.y / clamp(vWide, 1e-4, 1.0) + toward * (1.0 - abs(aside.y)));
	gl_Position = projectionMatrix * mvPosition;`,
    "after",
  );
  if (glints) {
    Object.assign(shaders.uniforms, { iridescence: { value: glints.iridescence }, ramp: { value: rampUniform(glints.ramp) } });
    vertex = insertLines(vertex, REVEAL_CHUNKS.vertexCommon, glintVertex(glints.ramp.length), "after");
    // After the lines above, which find out the way to the eye.
    vertex = vertex.replace("\tvAcross = aside.y;", `${GLINT_COLOR}\n\tvAcross = aside.y;`);
  }
  let fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "varying float vAcross;\nvarying float vWide;\nvarying float vQuill;", "after");
  fragment = insertLines(fragment, REVEAL_CHUNKS.fragmentClip, faint ? "\tdiffuseColor.a = min(vWide, 1.0);" : "\tif (vWide < 0.5) discard;", "before");
  fragment = insertLines(
    fragment,
    FIBER_CHUNKS.fragmentNormal,
    `	vec3 way = normalize(vNormal);
	vec3 toward = normalize(vViewPosition);
	vec3 across = cross(way, toward);
	float square = length(across);
	across = square > 1e-4 ? across / square : vec3(1.0, 0.0, 0.0);
	float shown = smoothstep(${ROUND_PX.from}.0, ${ROUND_PX.full}.0, vWide);
	float off = clamp(vAcross, -1.0, 1.0);
	float up = 1.0 - off * off;
	diffuseColor.rgb *= mix(${glsl(MEAN_LIGHT)}, mix(${glsl(EDGE_LIGHT)}, ${glsl(QUILL_LIGHT)}, up * up), shown);
	diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(${QUILL_TINT.map(glsl).join(", ")}), ${glsl(QUILL_PALE)} * up * up * vQuill);
	off *= shown;
	normal = normalize(across * off + mix(toward, cross(across, way), square) * sqrt(1.0 - off * off));`,
    "after",
  );
  if (glints) fragment = insertLines(fragment, REVEAL_CHUNKS.fragmentCommon, "uniform float iridescence;", "after");
  const mirrors = `vQuill${glints ? " * (1.0 - iridescence)" : ""}`;
  fragment = insertLines(fragment, FIBER_CHUNKS.fragmentLight, `\tmaterial.specularF90 = ${glsl(MIRRORS)} * ${mirrors};\n\tmaterial.specularColorBlended *= ${mirrors};`, "after");
  shaders.vertexShader = vertex;
  shaders.fragmentShader = fragment;
}

/**
 * Makes fibers ready to draw: two meshes on the same buffers, the solid pieces
 * and the faint ones (strips.ts). Which pieces are which follows from how far
 * away the camera is, so it is settled just before each is drawn, from the
 * middle of them all. Each piece is in one of the two.
 *
 * The solid ones are opaque and hide what is behind them, as the hook does.
 * The faint ones are drawn after everything opaque, are hidden by what is in
 * front of them, and hide nothing. A tap goes past both: what a fiber lies on
 * takes it.
 *
 * `moves` says that `move` is to be used on them, so that the buffers it writes
 * are kept where they are quick to write.
 */
export function makeFibers({ bundle, ramp, iridescence = 0 }: SceneFibers, on?: WoundOn, moves = false): DrawnFibers {
  const strips = stripsOf(bundle, ramp);
  const glints: Iridescent | undefined = iridescence > 0 ? { ramp, iridescence } : undefined;
  const attributes: Record<string, BufferAttribute> = {
    position: new BufferAttribute(strips.positions, 3),
    normal: new BufferAttribute(strips.ways, 3),
    aside: new BufferAttribute(strips.asides, 3),
  };
  if (glints) attributes.lit = new BufferAttribute(strips.lit, 3);
  else attributes.color = new BufferAttribute(strips.colors, 3);
  if (on) {
    attributes.u = new BufferAttribute(strips.u, 1);
    attributes.under_mm = new BufferAttribute(Float32Array.from(strips.u, (_, v) => on.underAt(strips.positions[3 * v]!)), 1);
    attributes.core_mm = new BufferAttribute(Float32Array.from(strips.u, (_, v) => on.coreAt(strips.positions[3 * v]!)), 1);
  }
  if (moves) for (const name of MOVED) attributes[name]?.setUsage(DynamicDrawUsage);
  const index = new BufferAttribute(strips.indices, 1);
  // Both meshes lie in the same place, so they share the one sphere round them, and it is worked out once for both.
  const sphere = new Sphere();
  const uniforms: FiberUniforms = { pixels: { value: 1 }, wide: { value: 1 } };
  const size = new Vector2();
  const middle = new Vector3();

  const make = (faint: boolean): Mesh<BufferGeometry, MeshStandardMaterial> => {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(index);
    geometry.boundingSphere = sphere;
    const material = new MeshStandardMaterial({
      ...FIBER_FINISH,
      vertexColors: true,
      side: DoubleSide,
      transparent: faint,
      depthWrite: !faint,
      // Both sides of a strip in one go: it has only one, and which way round it is drawn means nothing.
      forceSinglePass: true,
      // A wound fiber lies a hundredth of a millimetre over the shell. This keeps it in front with a depth of few bits too, as a thread is (ThreadMesh.ts).
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -1,
    });
    material.onBeforeCompile = (shaders) => addStrips(shaders, uniforms, faint, on, glints);
    // three.js tells programs apart by the text of the function above, which is the same for all of them.
    material.customProgramCacheKey = () => `fibers ${faint ? "faint" : "solid"} ${on ? "wound" : "free"}${glints ? ` glints ${ramp.length}` : ""}`;
    const mesh = new Mesh(geometry, material);
    mesh.raycast = () => undefined;
    mesh.onBeforeRender = (renderer: WebGLRenderer, _scene: unknown, camera: Camera) => {
      const pixels = (camera.projectionMatrix.elements[5]! * renderer.getDrawingBufferSize(size).y) / 2;
      uniforms.pixels.value = pixels;
      const away_mm = -middle.copy(sphere.center).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
      const solid = solidAt(strips, (pixels * uniforms.wide.value) / Math.max(away_mm, 1e-4));
      if (faint) geometry.setDrawRange(6 * solid, 6 * (strips.pieceCount - solid));
      else geometry.setDrawRange(0, 6 * solid);
    };
    return mesh;
  };
  const meshes = [make(false), make(true)] as const;
  meshes[0].geometry.computeBoundingSphere();
  return {
    meshes,
    wide: uniforms.wide,
    move: (moved) => {
      moveStrips(strips, moved, ramp);
      for (const name of MOVED) if (attributes[name]) attributes[name].needsUpdate = true;
      meshes[0].geometry.computeBoundingSphere();
    },
    dispose: () => {
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
