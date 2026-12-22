/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * One fiber set as one draw call. Each fiber is a strip along its centerline,
 * widened in the vertex shader so it faces the camera. Three ways to draw a
 * fiber thinner than a pixel:
 *
 *   blend     never thinner than one pixel on screen, with alpha reduced to
 *             match, drawn with true alpha blending: after everything opaque,
 *             depth test on, depth write off, unsorted. Faint fibers that
 *             overlap add up.
 *   coverage  the same one-pixel minimum and alpha, turned into a mask of the
 *             canvas's multisampling samples (alpha to coverage), with depth
 *             written. Needs a multisampled canvas, has only as many steps as
 *             samples, and overlapping fibers do not add up.
 *   none      true width, opaque, multisampling only. Thin fibers break up.
 *
 * Shading, when on: the fiber's colour from its ramp, darker towards the
 * root, darker deeper in the bundle (a number the generator wrote), and lit
 * along the fiber from the scene's key light. There is no shading across a
 * strip's width. Colours go through the renderer's tone mapping like the hook
 * and the thread, so they are not the ramp's exact colours.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, NormalBlending, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { NUMBERS, type FiberSet } from "./fibers";
import type { Mode } from "./settings";

const VERTEX = /* glsl */ `
attribute vec3 aTangent;
attribute vec4 aParams; // side, t, half width in mm, u
attribute vec4 aColor;  // sRGB colour, depth in the bundle
uniform vec2 uViewport; // the drawing buffer, in pixels
uniform float uMinPx;   // 0 draws the true width
varying vec3 vColor;
varying float vAlpha;
varying float vU;
varying float vT;
varying float vDepth;
varying vec3 vTangentView;

vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 tv = normalize(mat3(modelViewMatrix) * aTangent);
  vec3 toCamera = normalize(-mv.xyz);
  vec3 side = cross(tv, toCamera);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  // Pixels in a millimetre at this depth.
  float pxPerMm = projectionMatrix[1][1] * uViewport.y * 0.5 / max(-mv.z, 1e-4);
  float widthPx = 2.0 * aParams.z * pxPerMm;
  float shownPx = max(widthPx, uMinPx);
  vAlpha = uMinPx > 0.0 ? clamp(widthPx / uMinPx, 0.0, 1.0) : 1.0;
  mv.xyz += side * aParams.x * (0.5 * shownPx / pxPerMm);
  gl_Position = projectionMatrix * mv;
  vColor = toLinear(aColor.rgb);
  vDepth = aColor.a;
  vU = aParams.w;
  vT = aParams.y;
  vTangentView = tv;
}`;

const FRAGMENT = /* glsl */ `
uniform float p;
uniform float uShading;    // 1 on, 0 the ramp's colour only
uniform vec3 uKeyView;     // the direction to the key light, in view space
uniform vec4 uShade;       // root, root until, core, ambient
uniform float uShadeKey;
varying vec3 vColor;
varying float vAlpha;
varying float vU;
varying float vT;
varying float vDepth;
varying vec3 vTangentView;
void main() {
  if (vU > p) discard;
  vec3 c = vColor;
  if (uShading > 0.5) {
    float root = mix(uShade.x, 1.0, smoothstep(0.0, uShade.y, vT));
    float core = mix(1.0, uShade.z, clamp(vDepth, 0.0, 1.0));
    // Lighting along a fiber: brightest square to the light, dimmest pointing at it.
    float along = dot(normalize(vTangentView), uKeyView);
    float lit = uShade.w + uShadeKey * sqrt(max(1.0 - along * along, 0.0));
    c *= root * core * lit;
  }
  gl_FragColor = vec4(c, vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The uniforms every fiber set shares, so a frame sets each once. */
export interface SharedUniforms {
  readonly uViewport: { value: Vector2 };
  readonly uKeyView: { value: Vector3 };
  readonly uShading: { value: number };
  readonly uShade: { value: Vector4 };
  readonly uShadeKey: { value: number };
}

export function sharedUniforms(): SharedUniforms {
  return {
    uViewport: { value: new Vector2(1, 1) },
    uKeyView: { value: new Vector3(0, 1, 0) },
    uShading: { value: 1 },
    uShade: { value: new Vector4(NUMBERS.shadeRoot.value, NUMBERS.shadeRootUntil.value, NUMBERS.shadeCore.value, NUMBERS.shadeAmbient.value) },
    uShadeKey: { value: NUMBERS.shadeKey.value },
  };
}

export interface StrandHandle {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Shows the fibers with u up to `p`. */
  readonly reveal: (p: number) => void;
  /** Sets how thin fibers are drawn. `order` places a blended set after the others. */
  readonly setMode: (mode: Mode, order: number) => void;
  /** Swaps in another set's buffers and frees the old ones. */
  readonly setFibers: (set: FiberSet) => void;
  readonly dispose: () => void;
}

/** A set's typed arrays as a three.js geometry. The arrays are shared, not copied. */
function strandGeometry(set: FiberSet): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(set.positions, 3));
  geometry.setAttribute("aTangent", new BufferAttribute(set.tangents, 3));
  geometry.setAttribute("aParams", new BufferAttribute(set.params, 4));
  geometry.setAttribute("aColor", new BufferAttribute(set.colors, 4, true));
  geometry.setIndex(new BufferAttribute(set.indices, 1));
  geometry.computeBoundingSphere();
  // The sphere is of centerlines. Strips reach a little further: half the widest strip, or the one-pixel minimum.
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 0.5;
  return geometry;
}

/** Makes a fiber set ready to draw. */
export function makeStrands(set: FiberSet, shared: SharedUniforms): StrandHandle {
  const uniforms = { p: { value: 1 }, uMinPx: { value: NUMBERS.minWidth_px.value as number }, ...shared };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: DoubleSide, blending: NormalBlending });
  const mesh = new Mesh(strandGeometry(set), material);
  return {
    mesh,
    reveal: (p) => {
      uniforms.p.value = p;
    },
    setMode: (mode, order) => {
      material.transparent = mode === "blend";
      material.depthWrite = mode !== "blend";
      material.depthTest = true;
      material.alphaToCoverage = mode === "coverage";
      uniforms.uMinPx.value = mode === "none" ? 0 : NUMBERS.minWidth_px.value;
      mesh.renderOrder = mode === "blend" ? 10 + order : 0;
      material.needsUpdate = true;
    },
    setFibers: (next) => {
      const old = mesh.geometry;
      mesh.geometry = strandGeometry(next);
      old.dispose();
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
