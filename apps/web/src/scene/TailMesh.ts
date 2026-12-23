import { isOn } from "../play";
import type { DrawnMesh } from "./drawn";
import { makeFibers, type SceneFibers } from "./FiberMesh";
import type { V3 } from "./framing";
import { makeThread, type SceneThread } from "./ThreadMesh";

/** One drawn bunch of fibers that is laid on and pinned, as the scene gets it: a tail, or fibers tied in for a later step. */
export interface SceneTail {
  readonly kind: "tail";
  /** Changes whenever the bunch changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** Its fibers, in their place. */
  readonly fibers: SceneFibers;
  /** How far from their place the fibers are held before they are laid on, in the armature's own coordinates. */
  readonly held_mm: V3;
  /** The turns of thread that pin them. */
  readonly thread: SceneThread;
  /** The index of the wing case step that folds the fibers over, alone in its list, if one does. */
  readonly changedBy?: readonly number[];
}

/** The fibers come into sight over this share of their way down, so that they are not there all at once. */
const COMES_IN = 0.12;

/** How far from its place a bunch is, or what a body is wound with, when this share of its way down is behind it. */
export const heldAt = ([x, y, z]: V3, laid: number): V3 => [x * (1 - laid), y * (1 - laid), z * (1 - laid)];

/** How wide its fibers are drawn then, as a share of their own width. */
export const wideAt = (laid: number): number => Math.min(1, laid / COMES_IN);

/**
 * Makes a tail or another bunch ready to draw. It goes on by being laid: its
 * fibers come down on the armature as one piece, from where they are held. Then
 * the turns that pin them are wound, as any thread is. Once a wing case has
 * begun to fold the fibers they are its own, and it draws them
 * (WingCaseMesh.ts). Here they are then gone, and the turns stay.
 */
export function makeTail(tail: SceneTail): DrawnMesh {
  const thread = makeThread(tail.thread);
  const fibers = makeFibers(tail.fibers);
  // Under the thread's mesh, so that they come and go with it. The thread itself does not move.
  thread.mesh.add(...fibers.meshes);
  return {
    mesh: thread.mesh,
    show: (reveal, later = {}) => {
      const laid = reveal.lay ?? 1;
      thread.show(reveal);
      for (const mesh of fibers.meshes) {
        mesh.position.set(...heldAt(tail.held_mm, laid));
        mesh.visible = !isOn(later);
      }
      fibers.wide.value = wideAt(laid);
    },
    // The ring goes round what is wound on the armature, and so round the turns.
    reachAt: thread.reachAt,
    // The fibers stay solid, and the turns over them are seen through.
    xray: thread.xray,
    dispose: () => {
      thread.dispose();
      fibers.dispose();
    },
  };
}
