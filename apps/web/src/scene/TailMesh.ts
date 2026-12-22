import type { Drawn } from "./drawn";
import { makeFibers, type SceneFibers } from "./FiberMesh";
import type { V3 } from "./framing";
import { makeThread, type SceneThread } from "./ThreadMesh";

/** One drawn tail, as the scene gets it. */
export interface SceneTail {
  readonly kind: "tail";
  /** Changes whenever the tail changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** Its fibers, in their place. */
  readonly fibers: SceneFibers;
  /** How far from their place the fibers are held before they are laid on, in the armature's own coordinates. */
  readonly held_mm: V3;
  /** The turns of thread that pin them. */
  readonly thread: SceneThread;
}

/** The fibers come into sight over this share of their way down, so that they are not there all at once. */
const COMES_IN = 0.12;

/** How far from its place the tail is when this share of its way down is behind it. */
export const heldAt = ([x, y, z]: V3, laid: number): V3 => [x * (1 - laid), y * (1 - laid), z * (1 - laid)];

/** How wide its fibers are drawn then, as a share of their own width. */
export const wideAt = (laid: number): number => Math.min(1, laid / COMES_IN);

/**
 * Makes a tail ready to draw. It goes on by being laid: its fibers come down
 * on the armature as one piece, from where they are held. Then the turns that
 * pin them are wound, as any thread is.
 */
export function makeTail(tail: SceneTail): Drawn {
  const thread = makeThread(tail.thread);
  const fibers = makeFibers(tail.fibers);
  // Under the thread's mesh, so that they come and go with it. The thread itself does not move.
  thread.mesh.add(...fibers.meshes);
  return {
    mesh: thread.mesh,
    show: (reveal) => {
      const laid = reveal.lay ?? 1;
      thread.show(reveal);
      for (const mesh of fibers.meshes) mesh.position.set(...heldAt(tail.held_mm, laid));
      fibers.wide.value = wideAt(laid);
    },
    // The ring goes round what is wound on the armature, and so round the turns.
    reachAt: thread.reachAt,
    dispose: () => {
      thread.dispose();
      fibers.dispose();
    },
  };
}
