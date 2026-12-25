import type { FiberBundle, WingPose } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial } from "three";
import type { DrawnMesh } from "./drawn";
import { makeFibers, type SceneFibers } from "./FiberMesh";
import { trimmedWideAt } from "./TailMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";
import { onChange, whipPoseOf, wingPoseOf } from "./poses";

/** One drawn wing case with its legs, as the scene gets it. */
export interface SceneWingCase {
  readonly kind: "wing_case";
  /** Changes whenever the wing case changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** What is there when it is finished: the case, and the fibers whose tips are the legs. */
  readonly fibers: SceneFibers;
  /** What is cut away at the end, or, of a case folded from butts, before the last turns. */
  readonly spare: SceneFibers;
  /** Where both are in a pose. `held` is how much of the turns is wound that a later step lays over the legs, from 0 to 1, and is 0 where it is left out. */
  readonly at: (pose: WingPose, held?: number) => { readonly fibers: FiberBundle; readonly spare: FiberBundle };
  /** Where the middles of both are in a pose, with nothing wound over the legs: the points alone, three numbers each. It is quicker than `at`. */
  readonly lineAt: (pose: WingPose) => Float32Array;
  /** The index of the whip finish step whose turns hold the legs, alone in its list, if one does. */
  readonly changedBy?: readonly number[];
  /** The turns of thread that tie it down, and those that go over them once a case folded from butts has its ends cut. */
  readonly thread: SceneThread;
  readonly secure?: SceneThread;
  /** Where the case is along the armature, in millimetres, front first. */
  readonly span_mm: readonly [front: number, rear: number];
  /** How far round the armature from the top its outermost fibers lie, in radians. */
  readonly around: number;
}

/** The spare ends are cut away over this part of the way the legs go back: they get thinner until they are gone. */
const TRIMMED: readonly [from: number, to: number] = [0.45, 0.8];

/** How wide the spare ends are drawn when the legs are this far back, as a share of their own width. */
export const spareWideAt = (sweep: number): number => Math.min(1, Math.max(0, (TRIMMED[1] - sweep) / (TRIMMED[1] - TRIMMED[0])));

/** The places along a case and round it that what a tap lands on is made of. */
const TAPPED = { along: 24, round: 8 } as const;

/**
 * What a tap on a finished case lands on: a sheet at the case's own height, as
 * long and as wide as it is. A tap goes past fibers (FiberMesh.ts), and a body
 * has its shell to take it, but there is nothing under the top of a case. The
 * sheet is never drawn.
 */
function tappedSheet({ span_mm: [front, rear], around, thread }: SceneWingCase): Mesh<BufferGeometry, MeshStandardMaterial> {
  const { along, round } = TAPPED;
  const positions = new Float32Array(3 * (along + 1) * (round + 1));
  const indices: number[] = [];
  for (let i = 0, v = 0; i <= along; i++) {
    const x_mm = front + ((rear - front) * i) / along;
    const out_mm = thread.radiusAt(x_mm);
    for (let j = 0; j <= round; j++, v++) {
      const angle = around * ((2 * j) / round - 1);
      positions.set([x_mm, out_mm * Math.cos(angle), out_mm * Math.sin(angle)], 3 * v);
      if (i < along && j < round) indices.push(v, v + 1, v + round + 1, v + 1, v + round + 2, v + round + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const sheet = new Mesh(geometry, new MeshStandardMaterial({ side: DoubleSide }));
  sheet.visible = false;
  return sheet;
}

/**
 * Makes a wing case ready to draw. Its fibers are the bunch an earlier step
 * tied in: that step draws them until this one begins, and this one from then
 * on (TailMesh.ts). The geometry package says where they are in every pose, and
 * nothing of that is made up here. The turns that tie them down are wound as
 * any thread is, and so are those that go over them, where its ends are cut in a
 * move of their own. As a whip finish is wound over the roots of the legs, they go
 * down and back under it, and are still drawn here.
 */
export function makeWingCase(layer: SceneWingCase): DrawnMesh {
  const thread = makeThread(layer.thread);
  const secure = layer.secure && makeThread(layer.secure);
  const fibers = makeFibers(layer.fibers, undefined, true);
  const spare = makeFibers(layer.spare, undefined, true);
  // Under the thread's mesh, so that they come and go with it, as a tail's do.
  const sheet = tappedSheet(layer);
  thread.mesh.add(...fibers.meshes, ...spare.meshes, sheet, ...(secure ? [secure.mesh] : []));
  let lies = false;
  sheet.raycast = (raycaster, hits) => {
    if (lies && thread.mesh.visible) Mesh.prototype.raycast.call(sheet, raycaster, hits);
  };
  const move = onChange(
    (fold: number, collar: number, sweep: number, part: number, lift: number, trim: number, held: number) => {
      const at = layer.at({ fold, collar, sweep, part, lift, trim }, held);
      fibers.move(at.fibers);
      spare.move(at.spare);
    },
    [1, 1, 1, 1, 1, 1, 0],
  );
  const [front, rear] = layer.span_mm;
  return {
    mesh: thread.mesh,
    show: (reveal, later) => {
      const { fold, collar, sweep, part, lift, trim } = wingPoseOf(reveal);
      lies = fold >= 1;
      thread.show({ ...reveal, wind: collar });
      if (thread.mesh.visible) move(fold, collar, sweep, part, lift, trim, later ? whipPoseOf(later) : 0);
      secure?.show(reveal);
      const wide = secure ? trimmedWideAt(trim) : spareWideAt(sweep);
      spare.wide.value = wide;
      for (const mesh of spare.meshes) mesh.visible = wide > 0;
    },
    // The ring goes round the case once it lies down, and round the turns as they are wound.
    reachAt: (x_mm, reveal) => {
      const { fold, collar } = wingPoseOf(reveal);
      return fold >= 1 && x_mm >= front && x_mm <= rear ? layer.thread.radiusAt(x_mm) : thread.reachAt(x_mm, { wind: collar });
    },
    // The case and its legs stay solid, and the turns over them are seen through.
    xray: secure ? { ...thread.xray, glass: [...thread.xray.glass, ...secure.xray.glass], plainOnly: [...thread.xray.plainOnly, ...secure.xray.plainOnly] } : thread.xray,
    dispose: () => {
      thread.dispose();
      secure?.dispose();
      fibers.dispose();
      spare.dispose();
      sheet.geometry.dispose();
      sheet.material.dispose();
    },
  };
}
