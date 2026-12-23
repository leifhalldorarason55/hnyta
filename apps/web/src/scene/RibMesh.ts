import type { RibPose, WireGeometry } from "@hnyta/geometry";
import { DynamicDrawUsage, type BufferAttribute, type Texture } from "three";
import { isOn, segmentsFor } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import type { Look } from "./look";
import { onChange, ribPoseOf } from "./poses";
import { isWound, woundSpans } from "./reach";
import { lookMaterial } from "./sky";

/** One drawn rib, as the scene gets it. */
export interface SceneRib {
  readonly kind: "rib";
  /** Changes whenever the rib changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The finished rib, in the armature's own coordinates. */
  readonly wire: WireGeometry;
  /** The wire in a pose: what is wound, and what still stands free. It has the finished rib's sections and triangles. */
  readonly at: (pose: RibPose) => WireGeometry;
  /** How much of the wire lies on the body when so much of the rib is wound, as a share of its turns, as its `u` counts them. */
  readonly liesTo: (wound: number) => number;
  /** How far from the armature's axis the surface is that the rib leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** The wire's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
}

/**
 * Makes a rib ready to draw. The free end of its wire is the one an earlier
 * step tied in: that step draws it until this one begins, and this one from
 * then on (TiedWireMesh.ts). The geometry package says where the wire is in
 * every pose, and nothing of that is made up here. In every pose it is one
 * closed tube, so what is wound and what stands free have no seam between them.
 */
export function makeRib(layer: SceneRib, sky: Texture | null): DrawnMesh {
  const { wire } = layer;
  // Its own copies of what a pose writes, because the finished rib's are the geometry package's.
  const geometry = toBufferGeometry({ positions: wire.positions.slice(), normals: wire.normals.slice(), indices: wire.indices });
  const material = lookMaterial(layer.look, sky);
  const mesh = layerMesh(geometry, material);
  const [positions, normals] = [geometry.getAttribute("position"), geometry.getAttribute("normal")] as [BufferAttribute, BufferAttribute];
  for (const attribute of [positions, normals]) attribute.setUsage(DynamicDrawUsage);
  const move = onChange(
    (take: number, wind: number) => {
      const posed = layer.at({ take, wind });
      positions.array.set(posed.positions);
      normals.array.set(posed.normals);
      for (const attribute of [positions, normals]) attribute.needsUpdate = true;
      // A tap looks for the wire inside this sphere, and three.js leaves out what has it out of sight.
      geometry.computeBoundingSphere();
    },
    [1, 1],
  );
  const spans = woundSpans(wire.positions, wire.sectionCount, wire.sides);
  return {
    mesh,
    show: (reveal) => {
      mesh.visible = isOn(reveal);
      const { take, wind } = ribPoseOf(reveal);
      if (mesh.visible) move(take, wind);
    },
    reachAt: (x_mm, reveal) => {
      const { take, wind } = ribPoseOf(reveal);
      const lies = take < 1 || !isOn(reveal) ? 0 : segmentsFor(wire.u, wire.sectionCount, layer.liesTo(wind), wire.sides);
      return isWound(spans, lies, x_mm) ? layer.radiusAt(x_mm) : 0;
    },
    xray: NO_XRAY,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
