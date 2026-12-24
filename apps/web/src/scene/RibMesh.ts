import type { RibPose, WireGeometry } from "@hnyta/geometry";
import { DynamicDrawUsage, type BufferAttribute, type Texture } from "three";
import { isOn, segmentsFor, type Reveal } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import type { Look } from "./look";
import { onChange, ribPoseOf, tiePoseOf } from "./poses";
import { isWound, woundSpans } from "./reach";
import { lookMaterial } from "./sky";
import { makeThread, type SceneThread } from "./ThreadMesh";

/** One drawn rib, as the scene gets it. */
export interface SceneRib {
  readonly kind: "rib";
  /** Changes whenever the rib changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The finished rib, in the armature's own coordinates. */
  readonly wire: WireGeometry;
  /** The wire in a pose: what is wound, and what still stands free. Every pose but the finished one has as many sections and the same triangles. */
  readonly at: (pose: RibPose) => WireGeometry;
  /** How much of the wire lies on the body when so much of the rib is wound, as a share of its turns, as its `u` counts them. */
  readonly liesTo: (wound: number) => number;
  /** How far from the armature's axis the surface is that the rib leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** The wire's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
  /** The turns of thread that tie it off, where it has them. */
  readonly thread?: SceneThread;
}

/**
 * Makes a rib ready to draw. The free end of its wire is the one an earlier
 * step tied in: that step draws it until this one begins, and this one from
 * then on (TiedWireMesh.ts). The geometry package says where the wire is in
 * every pose, and nothing of that is made up here. In every pose it is one
 * closed tube, so what is wound and what stands free have no seam between them,
 * also while the one parts from the other.
 *
 * It is drawn with one of two geometries. The finished rib's is the geometry
 * package's own buffers, and not copied. A pose is written into the other,
 * which holds the free end too: of a rib that is tied off that takes more
 * triangles, and they are drawn only while there is something of it to see.
 *
 * The turns that tie it off hang under it, and are wound once the wire is.
 */
export function makeRib(layer: SceneRib, sky: Texture | null): DrawnMesh {
  const { wire } = layer;
  const finished = toBufferGeometry(wire);
  // Any pose but the finished one has buffers of its own.
  const posed = toBufferGeometry(layer.at({ take: 1, wind: 0, break: 0 }));
  const material = lookMaterial(layer.look, sky);
  const mesh = layerMesh(finished, material);
  const thread = layer.thread && makeThread(layer.thread);
  if (thread) mesh.add(thread.mesh);
  const [positions, normals] = [posed.getAttribute("position"), posed.getAttribute("normal")] as [BufferAttribute, BufferAttribute];
  for (const attribute of [positions, normals]) attribute.setUsage(DynamicDrawUsage);
  const move = onChange(
    (take: number, wind: number, broken: number) => {
      const isDone = take >= 1 && wind >= 1 && broken >= 1;
      mesh.geometry = isDone ? finished : posed;
      if (isDone) return;
      const now = layer.at({ take, wind, break: broken });
      positions.array.set(now.positions);
      normals.array.set(now.normals);
      for (const attribute of [positions, normals]) attribute.needsUpdate = true;
      // A tap looks for the wire inside this sphere, and three.js leaves out what has it out of sight.
      posed.computeBoundingSphere();
    },
    [1, 1, 1],
  );
  const spans = woundSpans(wire.positions, wire.sectionCount, wire.sides);
  /** How far on its turns of thread are, as a thread's mesh takes it. */
  const tiedOffAt = (reveal: Reveal): Reveal => ({ wind: tiePoseOf(reveal) });
  return {
    mesh,
    show: (reveal) => {
      mesh.visible = isOn(reveal);
      const { take, wind, break: broken = 1 } = ribPoseOf(reveal);
      if (mesh.visible) move(take, wind, broken);
      thread?.show(tiedOffAt(reveal));
    },
    reachAt: (x_mm, reveal) => {
      const { take, wind } = ribPoseOf(reveal);
      const lies = take < 1 || !isOn(reveal) ? 0 : segmentsFor(wire.u, wire.sectionCount, layer.liesTo(wind), wire.sides);
      return Math.max(isWound(spans, lies, x_mm) ? layer.radiusAt(x_mm) : 0, thread?.reachAt(x_mm, tiedOffAt(reveal)) ?? 0);
    },
    // The wire is solid, and so is what the thread holds of it.
    xray: thread?.xray ?? NO_XRAY,
    dispose: () => {
      for (const part of [finished, posed, material]) part.dispose();
      thread?.dispose();
    },
  };
}
