/**
 * The two ends of a thread whose turns have a shape of their own, as those of
 * a whip finish have. While it is wound it is an arch with walls, open where it
 * begins and where the winding has got to, and what it goes over would show in
 * under it there. So each of the two gets a face, with the corners the thread
 * itself has at that place. Once the thread is all on, its ends lie against its
 * own turns, and no face is drawn.
 */
import type { WrapGeometry } from "@hnyta/geometry";
import { BufferAttribute, type MeshStandardMaterial } from "three";
import { cutAt } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, type DrawnMesh } from "./drawn";

/** The faces over a thread's two ends, as one mesh that belongs to the thread's own. */
export interface DrawnFaces {
  readonly mesh: DrawnMesh["mesh"];
  /** Shows them with so much of the thread wound, from 0 to 1. */
  readonly show: (wound: number) => void;
  readonly dispose: () => void;
}

/**
 * The corners of a thread's end when so much of it is wound: the thread is
 * straight between two cross-sections and `u` goes evenly there, so its end is
 * as far between the two as the shader's cut is, and a face there meets it.
 */
export function cornersAt({ positions, u, vertexCount, sectionCount }: WrapGeometry, wound: number): Float32Array {
  const per = vertexCount / sectionCount;
  const { section, along } = cutAt(u, sectionCount, wound, per);
  const [from, to] = [3 * per * section, 3 * per * (section + 1)];
  return Float32Array.from({ length: 3 * per }, (_, i) => positions[from + i]! + (positions[to + i]! - positions[from + i]!) * along);
}

/** Which way a face over some corners looks that is turned the way the thread is wound: square to its first corner, its second and its last. */
function facing(corners: Float32Array): readonly [number, number, number] {
  const last = corners.length - 3;
  const [a, b] = [last, 3].map((at) => [0, 1, 2].map((axis) => corners[at + axis]! - corners[axis]!)) as [number[], number[]];
  const across = [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!] as const;
  const long = Math.hypot(...across);
  return [across[0] / long, across[1] / long, across[2] / long];
}

/** Makes the faces for a wrap, in the thread's own material, which the wrap's mesh frees. No part of them is ever past the winding, so their `u` is 0 and the shader never cuts them. */
export function makeFaces(wrap: WrapGeometry, material: MeshStandardMaterial): DrawnFaces {
  const per = wrap.vertexCount / wrap.sectionCount;
  const positions = new Float32Array(6 * per);
  const normals = new Float32Array(6 * per);
  // A fan from the front foot over each: the first face looks back, against the winding, and the other on, with it.
  const fan = Array.from({ length: per - 2 }, (_, k) => k + 1);
  const geometry = toBufferGeometry({ positions, normals, indices: Uint32Array.from([...fan.flatMap((v) => [0, v, v + 1]), ...fan.flatMap((v) => [per, per + v + 1, per + v])]) });
  geometry.setAttribute("u", new BufferAttribute(new Float32Array(2 * per), 1));
  const put = (face: 0 | 1, corners: Float32Array): void => {
    positions.set(corners, 3 * per * face);
    const looks = facing(corners).map((value) => (face === 0 ? -value : value));
    for (let v = 0; v < per; v++) normals.set(looks, 3 * (per * face + v));
  };
  put(0, wrap.positions.slice(0, 3 * per));
  const mesh = layerMesh(geometry, material);
  // It moves with every picture, and is on the thread: that is what a tap hits, and what is in the picture when this is.
  mesh.raycast = () => undefined;
  mesh.frustumCulled = false;
  return {
    mesh,
    show: (wound) => {
      mesh.visible = wound > 0 && wound < 1;
      if (!mesh.visible) return;
      put(1, cornersAt(wrap, wound));
      geometry.getAttribute("position").needsUpdate = true;
      geometry.getAttribute("normal").needsUpdate = true;
    },
    dispose: () => geometry.dispose(),
  };
}
