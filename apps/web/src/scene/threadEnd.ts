/**
 * The loose end a pattern's first thread is started over (the geometry
 * package's threadend.ts), as it is drawn while that thread is wound. It is
 * there from the first moment. Each turn that goes over it hides a piece of it,
 * because the cord is thicker than the flat thread that is pulled tight over
 * it. Once it is held, what stands out is cut off close to them (E2 there). A
 * thread with few turns has a move of its own for that, after them (play.ts,
 * TRIM_TURNS): the scissors come, and what they cut off goes on the way it stood,
 * with the hand that holds it. On any other it goes while the thread is wound, and
 * falls away past the side of the armature that faces the tier. Either way it gets
 * thinner, and is gone. The finished
 * thread shows nothing of it, but X-ray does: it sees the piece the turns hold.
 */
import { goesUp, type ThreadEnd } from "@hnyta/geometry";
import { DoubleSide, MeshStandardMaterial, type BufferGeometry, type Mesh } from "three";
import { TRIM_TURNS } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh } from "./drawn";
import type { V3 } from "./framing";
import { THREAD_FINISH } from "./look";
import { cutAt } from "./poses";
import { addThinner, giveLines, type RevealUniform } from "./reveal";

/** The end that a thread starts over, as the scene gets it, and how many turns the thread makes. */
export interface SceneThreadEnd {
  readonly end: ThreadEnd;
  readonly turns: number;
}

/** How far it falls while it is trimmed on the way, in millimetres, and from what share of its fall on it gets thinner. */
const FALLS_MM = 5;
const THINS_FROM = 0.6;

/** How far aside it goes by then, for each millimetre that it was cut from the axis. */
const ASIDE = 3.2;

/** How a thread's loose end is when so much of the thread is wound. */
export interface EndPose {
  /** How many of its pieces, from the first one on, the turns have gone over. */
  readonly covered: number;
  /** Whether it is cut off, right past the turns. */
  readonly cut: boolean;
  /** How far it has gone from where it stood, in millimetres. */
  readonly moved_mm: V3;
  /** How thick it still is, as a share of its own thickness: 0 once it is gone. */
  readonly thick: number;
}

/**
 * The end's pose when `wound` of its thread is on, from 0 to 1. `trimmed` is how
 * far the move is that trims it, where its step has one: it then comes away at
 * once (poses.ts, cutAt), as far as the ends of a tail do. Else it is trimmed over
 * the turns after those that hold it, or over the last one where there are none.
 *
 * One that falls goes aside at an even pace, and falls slowly at first and then faster and
 * faster. So it is past the edge of the flat it lay on, on a hexagon, or of the
 * round, before it is any deeper than that, however thick the hook or the tube.
 */
export function endAt({ end: { heldPieces, leaves_mm, cut: at }, turns }: SceneThreadEnd, wound: number, trimmed?: number): EndPose {
  const on = wound * turns;
  const from = Math.max(0, Math.min(heldPieces, turns - 1));
  const gone = trimmed !== undefined ? cutAt(trimmed) : wound < 1 ? Math.max(0, (on - from) / (Math.min(turns, heldPieces + TRIM_TURNS) - from)) : 1;
  const cut = gone > 0;
  const withHand = (): V3 => {
    const [on_mm, toward_mm] = goesUp(gone);
    return [at.end[0] * on_mm, at.end[1] * on_mm, at.end[2] * on_mm - toward_mm];
  };
  return {
    covered: cut ? heldPieces : Math.min(heldPieces, Math.floor(on)),
    cut,
    moved_mm: !cut ? [0, 0, 0] : trimmed !== undefined ? withHand() : [0, -FALLS_MM * gone ** 3, -ASIDE * leaves_mm[1] * gone],
    thick: Math.min(1, Math.max(0, (1 - gone) / (1 - THINS_FROM))),
  };
}

/** A loose end made ready to draw. */
export interface DrawnEnd {
  /** What the scene draws. It belongs to its thread's mesh, and comes and goes with it. */
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** The piece that the turns hold. X-ray draws it, through the turns (xray.ts), which say whether it is seen. It belongs to the thread's mesh too. */
  readonly kept: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** Shows both with so much of the thread wound, from 0 to 1, and the end so far trimmed, where that is a move of its own. */
  readonly show: (wound: number, trimmed?: number) => void;
  readonly dispose: () => void;
}

/**
 * The cord's triangles with a disc before each of its pieces, so that what is
 * left of it is closed wherever it begins. Those further on lie inside it, out
 * of sight. The discs stand on the vertices of its side, so that they get
 * thinner with it. `from` gives where the piece after so many others begins.
 */
function closedAnywhere({ indices, sides, segmentCount }: ThreadEnd["cord"]): { readonly indices: Uint32Array; readonly from: (piece: number) => number } {
  const [side, disc] = [6 * sides, 3 * (sides - 2)];
  const all = new Uint32Array((side + disc) * segmentCount + disc);
  /** A disc over one of its cross-sections, seen from in front of it or from behind. */
  const close = (at: number, section: number, back: boolean): void => {
    const v = section * sides;
    for (let j = 1; j < sides - 1; j++) all.set(back ? [v, v + j + 1, v + j] : [v, v + j, v + j + 1], at + 3 * (j - 1));
  };
  for (let k = 0; k < segmentCount; k++) {
    close((side + disc) * k, k, true);
    all.set(indices.subarray(side * k, side * (k + 1)), (side + disc) * k + disc);
  }
  close((side + disc) * segmentCount, segmentCount, false);
  return { indices: all, from: (piece) => (side + disc) * piece };
}

/** Makes a thread's loose end ready to draw, in the thread's colour. A tap goes past it, as it goes past fibers. */
export function makeEnd(start: SceneThreadEnd, color: string): DrawnEnd {
  const { cord, radius_mm } = start.end;
  const { indices, from } = closedAnywhere(cord);
  const geometry = toBufferGeometry({ positions: cord.positions, normals: cord.normals, indices });
  const material = new MeshStandardMaterial({ color, ...THREAD_FINISH });
  /** How far in from the cord's own surface it is drawn, in millimetres. */
  const thinner: RevealUniform = { value: 0 };
  giveLines(material, "thinner", (shaders) => addThinner(shaders, thinner));
  const mesh = layerMesh(geometry, material);
  // The same cord once more, in a geometry of its own, because a draw range belongs to a geometry. It never falls or thins. The
  // disc that closes it is the one the piece after it begins with, which faces back, so it is drawn from both sides.
  const keptGeometry = toBufferGeometry({ positions: cord.positions, normals: cord.normals, indices });
  const keptMaterial = new MeshStandardMaterial({ color, ...THREAD_FINISH, side: DoubleSide });
  const kept = layerMesh(keptGeometry, keptMaterial);
  kept.visible = false;
  for (const part of [mesh, kept]) part.raycast = () => undefined;
  return {
    mesh,
    kept,
    show: (wound, trimmed) => {
      const { covered, cut, moved_mm, thick } = endAt(start, wound, trimmed);
      mesh.visible = thick > 0;
      // It is cut where the first piece past the turns ends.
      const left = from(cut ? covered + 1 : covered);
      geometry.setDrawRange(left, indices.length - left);
      keptGeometry.setDrawRange(0, covered > 0 ? from(covered) + 3 * (cord.sides - 2) : 0);
      mesh.position.set(...moved_mm);
      thinner.value = radius_mm * (1 - thick);
    },
    dispose: () => {
      for (const part of [geometry, material, keptGeometry, keptMaterial]) part.dispose();
    },
  };
}
