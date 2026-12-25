import { Mesh, type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D } from "three";
import type { Reveal } from "../play";

/** What X-ray changes of a layer (xray.ts, setXray). */
export interface XrayParts {
  /** What is seen through, each with what it is drawn with in X-ray. A list of two is for a mesh with groups: glass, then solid. */
  readonly glass: readonly { readonly mesh: Mesh; readonly solid: Material; readonly worn: Material | Material[] }[];
  /** What the plain view alone draws: a body's fibers, and the side at the front of the turns that tie a wing case down. */
  readonly plainOnly: readonly Mesh[];
  /** What X-ray alone draws: the piece of a loose end that is held. */
  readonly xrayOnly: readonly Mesh[];
}

/** For a layer that goes round nothing or stays solid all the same, as a coil of wire does, or is a clear film without it, as a head cement is. */
export const NO_XRAY: XrayParts = { glass: [], plainOnly: [], xrayOnly: [] };

/**
 * One layer of the fly made ready to draw, and the one call that shows it as
 * far on as its part of the timeline says (play.ts, revealAt). Each kind of
 * layer has its own way of going on: a bead moves, a coil of wire is wound and
 * then pushed, a thread is wound, a tail or a wire is laid on and then pinned,
 * a body is tied in, grows out of its free end and is tied off, a rib's wire is
 * taken up, wound, tied off and broken away, a wing case is folded over, tied
 * down and its legs set, a drop of head cement is brought and spreads. The thread
 * in hand goes round with all that is wound with it, and hangs in between. The
 * tools come and go.
 */
export interface Drawn {
  /** What the scene draws: one mesh, with whatever goes with it under it, or a group of what comes and goes at different times, as a body's is. */
  readonly mesh: Object3D;
  /**
   * Shows the layer this far on. With nothing of it on, it is not drawn, and a
   * tap goes past it. A move that `reveal` leaves out is done. `later` is how
   * far each step is that changes this layer after it was made, in their order
   * (layers.ts, showLayers). Most layers have none.
   */
  readonly show: (reveal: Reveal, ...later: readonly Reveal[]) => void;
  /** How far the layer, this far on, reaches from the armature's axis at `x_mm` along it, or 0 where nothing of it is yet. The focus ring goes round it (reach.ts). It is told of later steps as `show` is. */
  readonly reachAt: (x_mm: number, reveal: Reveal, ...later: readonly Reveal[]) => number;
  /** Shows all that the finished fly has nothing of, for the one frame that makes the graphics card's programs (Scene.tsx). `show` puts it right again. For a layer that is drawn with a program of its own and is gone in the end. */
  readonly warm?: () => void;
  /** What X-ray changes of it. `show` leaves alone what is set there. */
  readonly xray: XrayParts;
  readonly dispose: () => void;
}

/** A layer that is one mesh, with whatever goes with it under it. */
export interface DrawnMesh extends Drawn {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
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
