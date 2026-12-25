import type { Butts } from "@hnyta/geometry";
import { isOn, type Reveal } from "../play";
import type { DrawnMesh } from "./drawn";
import { makeFibers, type DrawnFibers, type SceneFibers } from "./FiberMesh";
import type { V3 } from "./framing";
import { buttsPoseOf, onChange } from "./poses";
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
  /** Its butts in front of those turns, which are lifted and cut once it is bound, if it has any there: how they lie and stand, in any pose. */
  readonly buttsAt?: Butts["at"];
  /** Its other end stands in front of the turns, from its own step until a wing case makes legs of it: too long for the view to have no room for it. */
  readonly standsInFront?: true;
  /** The index of the wing case step that folds the fibers over, alone in its list, if one does. */
  readonly changedBy?: readonly number[];
}

/** The fibers come into sight over this share of their way down, so that they are not there all at once. */
const COMES_IN = 0.12;

/** How far from its place a bunch is, or what a body is wound with, when this share of its way down is behind it. */
export const heldAt = ([x, y, z]: V3, laid: number): V3 => [x * (1 - laid), y * (1 - laid), z * (1 - laid)];

/** How wide its fibers are drawn then, as a share of their own width. */
export const wideAt = (laid: number): number => Math.min(1, laid / COMES_IN);

/** From where on in its trimming what is trimmed gets thinner, until it is gone. */
const TRIM_THINS = 0.4;

/** How wide fibers that are trimmed are drawn when so much of that is done, as a share of their own width. */
export const trimmedWideAt = (trimmed: number): number => {
  const gone = Math.max(0, (trimmed - TRIM_THINS) / (1 - TRIM_THINS));
  return 1 - gone * gone * (3 - 2 * gone);
};

/**
 * Makes a tail or another bunch ready to draw. It goes on by being laid: its
 * fibers come down on the armature as one piece, from where they are held. Then
 * the turns that pin them are wound, as any thread is. Once a wing case has
 * begun to fold the fibers they are its own, and it draws them
 * (WingCaseMesh.ts). Here they are then gone, and the turns stay.
 *
 * Butts that stand out in front of the turns come down with the fibers, are
 * lifted once the turns are on, and are cut (the geometry package's butts.ts).
 * What stays of them and what falls are two sets, because all the fibers of a set
 * get thinner together, and only what falls does.
 */
export function makeTail(tail: SceneTail): DrawnMesh {
  const thread = makeThread(tail.thread);
  const fibers = makeFibers(tail.fibers);
  // Under the thread's mesh, so that they come and go with it. The thread itself does not move.
  thread.mesh.add(...fibers.meshes);
  const butts = tail.buttsAt && makeButts(tail.fibers.ramp, tail.buttsAt);
  if (butts) thread.mesh.add(...butts.meshes);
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
      butts?.show(reveal, heldAt(tail.held_mm, laid), wideAt(laid));
    },
    // The ring goes round what is wound on the armature, and so round the turns.
    reachAt: thread.reachAt,
    // The fibers stay solid, and the turns over them are seen through.
    xray: thread.xray,
    dispose: () => {
      thread.dispose();
      fibers.dispose();
      butts?.dispose();
    },
  };
}

/** A tail's butts ready to draw, in the colours of its fibers. `show` puts them where the fibers are held, as wide as those are drawn, and in the pose of their step. */
function makeButts(ramp: SceneFibers["ramp"], buttsAt: Butts["at"]): { readonly meshes: DrawnFibers["meshes"][number][]; readonly dispose: () => void; readonly show: (reveal: Reveal, held: V3, wide: number) => void } {
  const { left, cut } = buttsAt(buttsPoseOf({}));
  const [stays, falls] = [makeFibers({ bundle: left, ramp }, undefined, true), makeFibers({ bundle: cut, ramp }, undefined, true)];
  const meshes = [...stays.meshes, ...falls.meshes];
  const pose = onChange((lift: number, trim: number) => {
    const now = buttsAt({ lift, trim });
    stays.move(now.left);
    falls.move(now.cut);
  }, [1, 1]);
  return {
    meshes,
    show: (reveal, held, wide) => {
      const { lift, trim } = buttsPoseOf(reveal);
      for (const mesh of meshes) mesh.position.set(...held);
      for (const mesh of falls.meshes) mesh.visible = trim < 1;
      stays.wide.value = wide;
      falls.wide.value = wide * trimmedWideAt(trim);
      pose(lift, trim);
    },
    dispose: () => {
      stays.dispose();
      falls.dispose();
    },
  };
}
