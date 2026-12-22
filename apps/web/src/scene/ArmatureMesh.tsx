import type { Mesh } from "@hnyta/geometry";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";
import type { Look } from "./look";

/** Makes a three.js geometry from a geometry-package mesh, or from anything else that has a mesh's buffers. The typed arrays are shared, not copied. */
export function toBufferGeometry(mesh: Pick<Mesh, "positions" | "normals" | "indices">): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(mesh.normals, 3));
  geometry.setIndex(new BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export function ArmatureMesh({
  mesh,
  look,
  onClick,
}: {
  mesh: Mesh;
  look: Look;
  onClick: (event: ThreeEvent<MouseEvent>) => void;
}) {
  const geometry = useMemo(() => toBufferGeometry(mesh), [mesh]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} onClick={onClick}>
      <meshStandardMaterial color={look.color} metalness={look.metalness} roughness={look.roughness} />
    </mesh>
  );
}
