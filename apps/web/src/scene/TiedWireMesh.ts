import type { WireGeometry } from "@hnyta/geometry";
import type { Texture } from "three";
import { isOn } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, type DrawnMesh } from "./drawn";
import type { V3 } from "./framing";
import type { Look } from "./look";
import { addThinner, giveLines, type RevealUniform } from "./reveal";
import { lookMaterial } from "./sky";
import { heldAt, wideAt } from "./TailMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";

/** One drawn wire that is tied in, as the scene gets it: its tag under the armature, and the end left free for a later step to wind. */
export interface SceneTiedWire {
  readonly kind: "tied_wire";
  /** Changes whenever the wire changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The whole wire in its place, from the tag's end to the tip of the free end. */
  readonly wire: WireGeometry;
  /** The number of its cross-section where the free end begins. */
  readonly leavesAt: number;
  /** The wire's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
  /** How far from its place the wire is held before it is laid on, in the armature's own coordinates. */
  readonly held_mm: V3;
  /** The turns of thread that bind the tag. */
  readonly thread: SceneThread;
  /** The index of the rib step that takes the free end, alone in its list, if one does. */
  readonly changedBy?: readonly number[];
}

/** A tied-in wire made ready to draw: `mesh` is its thread, and `wire`, which comes and goes with it, the wire. */
export interface DrawnTiedWire extends DrawnMesh {
  readonly wire: DrawnMesh["mesh"];
}

/** A wire's triangles in the order they are drawn here: the cap at its start first, then its side, then the cap at its end. So the first so many draw a part of it that is closed at its start. */
function fromItsCap({ indices, sides, segmentCount }: WireGeometry): { readonly indices: Uint32Array; readonly upTo: (section: number) => number } {
  const [side, cap] = [6 * sides * segmentCount, 3 * (sides - 2)];
  const ordered = new Uint32Array(indices.length);
  ordered.set(indices.subarray(side, side + cap));
  ordered.set(indices.subarray(0, side), cap);
  ordered.set(indices.subarray(side + cap), side + cap);
  return { indices: ordered, upTo: (section) => cap + 6 * sides * section };
}

/**
 * Makes a tied-in wire ready to draw. It goes on as a tail does (TailMesh.ts):
 * it comes to its place as one piece, from where it is held, and then the
 * turns that bind it are wound. Once a rib has begun to take its free end that
 * is the rib's, which draws it (RibMesh.ts). Here the tag is then left, and
 * where it stops the rib's own first cap closes it.
 *
 * The tail's fibers come into sight by getting wider, and the wire does as
 * they do, by getting thicker from its middle line out. Its two flat ends keep
 * their width all the while, so before it is brought, while its step's thread is
 * still taken ahead, it is not drawn at all.
 */
export function makeTiedWire(layer: SceneTiedWire, sky: Texture | null): DrawnTiedWire {
  const { wire, leavesAt, held_mm } = layer;
  const thread = makeThread(layer.thread);
  const { indices, upTo } = fromItsCap(wire);
  const geometry = toBufferGeometry({ ...wire, indices });
  const material = lookMaterial(layer.look, sky);
  const radius_mm = radiusOf(wire);
  /** How far in from the wire's own surface it is drawn, in millimetres. */
  const thinner: RevealUniform = { value: 0 };
  giveLines(material, "thinner", (shaders) => addThinner(shaders, thinner));
  const mesh = layerMesh(geometry, material);
  // Under the thread's mesh, so that it comes and goes with it.
  thread.mesh.add(mesh);
  return {
    mesh: thread.mesh,
    wire: mesh,
    show: (reveal, later = {}) => {
      const laid = reveal.bring ?? 1;
      thread.show(reveal);
      mesh.visible = thread.mesh.visible && laid > 0;
      mesh.position.set(...heldAt(held_mm, laid));
      thinner.value = radius_mm * (1 - wideAt(laid));
      geometry.setDrawRange(0, isOn(later) ? upTo(leavesAt) : indices.length);
    },
    // The ring goes round what is wound on the armature, and so round the turns.
    reachAt: thread.reachAt,
    // The wire stays solid, and the turns over it are seen through.
    xray: thread.xray,
    dispose: () => {
      thread.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

/** How thick a wire is drawn, from its own buffers: half the way across its first cross-section. */
function radiusOf({ positions, sides }: WireGeometry): number {
  const over = 3 * (sides / 2);
  return Math.hypot(positions[0]! - positions[over]!, positions[1]! - positions[over + 1]!, positions[2]! - positions[over + 2]!) / 2;
}
