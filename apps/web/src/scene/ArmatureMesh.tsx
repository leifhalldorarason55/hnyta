import type { Mesh } from "@hnyta/geometry";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { toBufferGeometry } from "./buffers";
import type { Look } from "./look";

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
  // Drawn first, always. Where two surfaces lie at the same depth the first one drawn is seen, and three.js would draw the solid ones in
  // the order their materials were made: this one after most of the others on the first fly, and before them all on the next.
  return (
    <mesh geometry={geometry} renderOrder={-1} onClick={onClick}>
      <meshStandardMaterial color={look.color} metalness={look.metalness} roughness={look.roughness} />
    </mesh>
  );
}
