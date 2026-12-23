import { Mesh, type BufferGeometry, type MeshStandardMaterial } from "three";
import type { Reveal } from "../play";

/**
 * One layer of the fly made ready to draw, and the one call that shows it as
 * far on as its part of the timeline says (play.ts, revealAt). Each kind of
 * layer has its own way of going on: a bead moves, a coil of wire is wound and
 * then pushed, a thread is wound, a tail or a wire is laid on and then pinned,
 * a body grows, a rib's wire is taken up and wound, a wing case is folded over,
 * tied down and its legs set.
 */
export interface Drawn {
  /** What the scene draws. */
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /**
   * Shows the layer this far on. With nothing of it on, it is not drawn, and a
   * tap goes past it. A move that `reveal` leaves out is done. `later` is how
   * far each step is that changes this layer after it was made, in their order
   * (layers.ts, showLayers). Most layers have none.
   */
  readonly show: (reveal: Reveal, ...later: readonly Reveal[]) => void;
  /** How far the layer, this far on, reaches from the armature's axis at `x_mm` along it, or 0 where nothing of it is yet. The focus ring goes round it (reach.ts). */
  readonly reachAt: (x_mm: number, reveal: Reveal) => number;
  readonly dispose: () => void;
}

/**
 * A mesh that a tap hits only while it is drawn. three.js tests a hidden mesh
 * for a tap as it does any other, so without this a tap would land on a bead
 * that has not been slid on yet. Of a mesh that is partly drawn, it already
 * tests only the triangles in the draw range.
 */
export function layerMesh(geometry: BufferGeometry, material: MeshStandardMaterial): Mesh<BufferGeometry, MeshStandardMaterial> {
  const mesh = new Mesh(geometry, material);
  mesh.raycast = (raycaster, hits) => {
    if (mesh.visible) Mesh.prototype.raycast.call(mesh, raycaster, hits);
  };
  return mesh;
}
