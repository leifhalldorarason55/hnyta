import { FILM_MM, type CementCoat, type CementPose, type CementResult } from "@hnyta/geometry";
import { BufferAttribute, CustomBlending, DynamicDrawUsage, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor } from "three";
import { isOn } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import { GLASS_CHUNKS } from "./glass";
import { DROP_FILM } from "./look";
import { cementPoseOf, onChange } from "./poses";
import { giveLines, insertLines, REVEAL_CHUNKS, type Shaders } from "./reveal";
import { dropAway } from "./toolMotion";

/** One drawn head cement, as the scene gets it. */
export interface SceneCement {
  readonly kind: "cement";
  /** Changes whenever the cement changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The finished cement, in the armature's own coordinates: its film's triangles come first, and then its drop's. */
  readonly cement: CementResult;
  /** The film and the drop in a pose, in the finished cement's vertices. */
  readonly at: (pose: CementPose) => CementCoat;
  /** How far from the armature's axis the surface is that the cement leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** How much darker it makes what it wets, and how rough its face is, from the materials library. */
  readonly finish: { readonly darkens: number; readonly roughness: number };
}

/**
 * When the cement is drawn: after all that is solid, the faint fibers and the
 * films of X-ray, whose order stays under 0.6 (xray.ts), and before the ring at
 * 1. Under the films, the thread's own would cover the gloss.
 */
export const CEMENT_ORDER = 0.9;

/**
 * Adds the cement's lines to a standard material's shaders. A vertex says how
 * much of the cement there is at it, and whether it is the drop's.
 *
 * What the lamps make on a black material is the shine alone, and that is all
 * of a clear film that is light. The rest of it takes some of the light that
 * comes from behind: over thread that the film wets, `darkens` of it all over.
 * A drop in the air has nothing behind it to wet. It is told from the stage by
 * its rim, where one looks along its face, as glass is.
 *
 * The film stands a hair out from the thread, so at the band's outline one sees
 * past the thread through it. There it has nothing to wet either, and dark it
 * would be a grey line round the band. `past` is how nearly along its face one
 * looks there: how much of the line of sight, as seen along the armature, goes
 * straight in. Up to that the film takes nothing, and from twice that all of
 * `darkens`. It shines there as elsewhere. At a hexagon's corners that does not
 * tell the two apart, and a thin line is left.
 */
export function addCement(shaders: Shaders, darkens: number, past: number): void {
  shaders.uniforms.darkens = { value: darkens };
  shaders.uniforms.past = { value: past };
  shaders.uniforms.drop = { value: [DROP_FILM.face, DROP_FILM.rim] };
  const vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "attribute float wet;\nattribute float ball;\nvarying float vWet;\nvarying float vBall;\nvarying vec2 vOut;\nvarying vec2 vSight;", "after");
  const fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "uniform float darkens;\nuniform float past;\nuniform vec2 drop;\nvarying float vWet;\nvarying float vBall;\nvarying vec2 vOut;\nvarying vec2 vSight;", "after");
  const posed = insertLines(vertex, REVEAL_CHUNKS.vertexBegin, "\tvWet = wet;\n\tvBall = ball;", "after");
  // Both across the armature, which runs along the mesh's own x: the way out from it, and the line of sight, which the matrix turns back from the camera's.
  shaders.vertexShader = insertLines(posed, GLASS_CHUNKS.vertexProject, "\tvOut = normal.yz;\n\tvSight = (vec4(mvPosition.xyz, 0.0) * modelViewMatrix).yz;", "after");
  shaders.fragmentShader = insertLines(
    fragment,
    GLASS_CHUNKS.fragmentLast,
    "\tfloat inward = abs(dot(vOut, vSight)) / max(1e-6, length(vOut) * length(vSight));\n\tfloat along = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)))), 2.0);\n\tfloat takes = mix(darkens * smoothstep(past, 2.0 * past, inward), drop.x + drop.y * along, vBall);\n\tgl_FragColor = vec4(gl_FragColor.rgb * vWet, takes * vWet);",
    "before",
  );
}

/** `past` for this cement (addCement), from where its thread is nearest the axis: a line that just touches a round thread goes this steeply into the film round it. */
function pastThread({ motion: { feet } }: CementResult): number {
  let least_mm = Infinity;
  for (let v = 0; v < feet.length; v += 3) least_mm = Math.min(least_mm, Math.hypot(feet[v + 1]!, feet[v + 2]!));
  return Math.sqrt(1 - (least_mm / (least_mm + FILM_MM)) ** 2);
}

/**
 * Makes a head cement ready to draw: the film over the turns of a whip finish,
 * and the drop it comes from, in one mesh, so that they are one draw call. The
 * geometry package says where both are in every pose. The one thing added here is
 * how the needle brings the drop there (toolMotion.ts). Once the film is done the drop is left out.
 *
 * It is a clear film already, so X-ray changes nothing of it. It writes no
 * depth, and lies a hair nearer the eye than the thread it is on, whose own
 * faces it meets at its two edges.
 */
export function makeCement({ cement, at, radiusAt, finish }: SceneCement): DrawnMesh {
  const { coat, indices, filmIndexCount, filmVertexCount } = cement;
  // Its own copies of what a pose writes, because the finished cement's are the geometry package's.
  const geometry = toBufferGeometry({ positions: coat.positions.slice(), normals: coat.normals.slice(), indices });
  geometry.setAttribute("wet", new BufferAttribute(coat.wet.slice(), 1));
  geometry.setAttribute("ball", new BufferAttribute(Float32Array.from({ length: coat.vertexCount }, (_, v) => (v < filmVertexCount ? 0 : 1)), 1));
  const material = new MeshStandardMaterial({
    color: "#000000",
    metalness: 0,
    roughness: finish.roughness,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -2,
  });
  const past = pastThread(cement);
  giveLines(material, "cement", (shaders) => addCement(shaders, finish.darkens, past));
  const mesh = layerMesh(geometry, material);
  mesh.renderOrder = CEMENT_ORDER;

  const [positions, normals, wet] = [geometry.getAttribute("position"), geometry.getAttribute("normal"), geometry.getAttribute("wet")] as [BufferAttribute, BufferAttribute, BufferAttribute];
  for (const attribute of [positions, normals, wet]) attribute.setUsage(DynamicDrawUsage);
  const move = onChange(
    (touch: number, spread: number) => {
      const posed = at({ touch, spread });
      positions.array.set(posed.positions);
      const away = dropAway(touch);
      for (let v = filmVertexCount; v < coat.vertexCount; v++) positions.setXYZ(v, positions.getX(v) + away[0], positions.getY(v) + away[1], positions.getZ(v) + away[2]);
      normals.array.set(posed.normals);
      wet.array.set(posed.wet);
      for (const attribute of [positions, normals, wet]) attribute.needsUpdate = true;
      // A tap looks for the cement inside this sphere, and three.js leaves out what has it out of sight.
      geometry.computeBoundingSphere();
    },
    [1, 1],
  );
  // From the front edge of the film to its rear, which are the first and the last of the vertices at each place round.
  const [front_mm, rear_mm] = [coat.positions[0]!, coat.positions[3 * (filmVertexCount - 1)]!];
  return {
    mesh,
    show: (reveal) => {
      mesh.visible = isOn(reveal);
      if (!mesh.visible) return;
      const { touch, spread } = cementPoseOf(reveal);
      geometry.setDrawRange(0, spread === 1 ? filmIndexCount : indices.length);
      move(touch, spread);
    },
    // A drop that is held out is no part of the fly yet, and the ring does not go round it.
    reachAt: (x_mm, reveal) => (isOn(reveal) && cementPoseOf(reveal).spread > 0 && x_mm >= front_mm && x_mm <= rear_mm ? radiusAt(x_mm) : 0),
    xray: NO_XRAY,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
