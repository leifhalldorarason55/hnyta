import type { Mesh } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry } from "three";

/** Makes a three.js geometry from a geometry-package mesh, or from anything else that has a mesh's buffers. The typed arrays are shared, not copied. */
export function toBufferGeometry(mesh: Pick<Mesh, "positions" | "normals" | "indices">): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(mesh.normals, 3));
  geometry.setIndex(new BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
