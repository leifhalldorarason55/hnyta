import type { Frame, Mesh } from "@hnyta/geometry";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Matrix4, MeshStandardMaterial, type BufferGeometry, type Texture } from "three";
import { toBufferGeometry } from "./ArmatureMesh";
import type { Look } from "./look";
import { isMetal } from "./sky";

/** One drawn bead, as the scene gets it. */
export interface SceneBead {
  /** Changes whenever the bead changes. */
  readonly key: string;
  /** The bead in its own frame: the sphere's centre at the origin and +X to the rear. */
  readonly mesh: Mesh;
  /** Where the sphere's centre sits, and the armature's frame there. */
  readonly seat: Frame;
  /** The bead's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
}

/** A bead made ready to draw. */
export interface BeadHandle {
  readonly geometry: BufferGeometry;
  readonly material: MeshStandardMaterial;
  /** Carries the bead's own frame to its seat. */
  readonly matrix: Matrix4;
  readonly dispose: () => void;
}

/**
 * The matrix that carries a bead's own frame to its seat: a vertex (x, y, z)
 * goes to the seat's position + x * tangent + y * normal + z * binormal, and
 * a normal turns the same way. The frame's three directions are unit vectors
 * at right angles, so the matrix turns and moves the bead and never stretches it.
 */
export function seatMatrix(seat: Frame): Matrix4 {
  const [t, n, b, p] = [seat.tangent, seat.normal, seat.binormal, seat.position];
  return new Matrix4().set(t[0], n[0], b[0], p[0], t[1], n[1], b[1], p[1], t[2], n[2], b[2], p[2], 0, 0, 0, 1);
}

/**
 * Makes a bead ready to draw. The typed arrays are shared with the geometry
 * package, not copied. `sky` is what a metal bead reflects. It is set on this
 * bead's material alone: a bead that is not metal does not take it, and the
 * scene has no environment of its own. The sky is not the bead's to dispose
 * of: other beads and wires reflect the same one (sky.ts).
 */
export function makeBead(bead: SceneBead, sky: Texture | null): BeadHandle {
  const geometry = toBufferGeometry(bead.mesh);
  const material = new MeshStandardMaterial({
    color: bead.look.color,
    metalness: bead.look.metalness,
    roughness: bead.look.roughness,
    envMap: isMetal(bead.look) ? sky : null,
  });
  return {
    geometry,
    material,
    matrix: seatMatrix(bead.seat),
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function BeadMesh({ bead, sky, onClick }: { bead: SceneBead; sky: Texture | null; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  const handle = useMemo(() => makeBead(bead, sky), [bead, sky]);
  useEffect(() => () => handle.dispose(), [handle]);
  // The matrix is the seat's, set once: the bead is drawn in its place and does not move.
  return <mesh geometry={handle.geometry} material={handle.material} matrix={handle.matrix} matrixAutoUpdate={false} onClick={onClick} />;
}

/**
 * The pattern's beads, each drawn at its seat from the start. They do not
 * move, so they draw nothing between frames: only the thread plays. A tap on
 * a bead is a tap on the fly, like one on the armature.
 */
export function Beads({ beads, sky, onClick }: { beads: readonly SceneBead[]; sky: Texture | null; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  return (
    <>
      {beads.map((bead) => (
        <BeadMesh key={bead.key} bead={bead} sky={sky} onClick={onClick} />
      ))}
    </>
  );
}
