import type { WireGeometry } from "@hnyta/geometry";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { MeshStandardMaterial, type BufferGeometry, type Texture } from "three";
import { toBufferGeometry } from "./ArmatureMesh";
import type { Look } from "./look";
import { isMetal } from "./sky";

/** One drawn coil of wire, as the scene gets it. */
export interface SceneWire {
  /** Changes whenever the coil changes. */
  readonly key: string;
  /** The wire's tube, in the armature's own coordinates. */
  readonly wrap: WireGeometry;
  /** The wire's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
}

/** A coil made ready to draw. */
export interface WireHandle {
  readonly geometry: BufferGeometry;
  readonly material: MeshStandardMaterial;
  readonly dispose: () => void;
}

/**
 * Makes a coil ready to draw. The typed arrays are shared with the geometry
 * package, not copied. `sky` is what a metal wire reflects, as a metal bead
 * does (makeBead in BeadMesh.tsx): it is set on this coil's material alone,
 * and it is not the coil's to dispose of. The tube's `u` is left out: the
 * coil is drawn whole, and nothing here reveals it bit by bit.
 */
export function makeWire(wire: SceneWire, sky: Texture | null): WireHandle {
  const geometry = toBufferGeometry(wire.wrap);
  const material = new MeshStandardMaterial({
    color: wire.look.color,
    metalness: wire.look.metalness,
    roughness: wire.look.roughness,
    envMap: isMetal(wire.look) ? sky : null,
  });
  return {
    geometry,
    material,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function WireMesh({ wire, sky, onClick }: { wire: SceneWire; sky: Texture | null; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  const handle = useMemo(() => makeWire(wire, sky), [wire, sky]);
  useEffect(() => () => handle.dispose(), [handle]);
  return <mesh geometry={handle.geometry} material={handle.material} onClick={onClick} />;
}

/**
 * The pattern's coils of wire, each drawn where the step runner built it, from
 * the start. Like the beads they do not move, so they draw nothing between
 * frames: only the thread plays. A tap on a coil is a tap on the fly.
 */
export function Wires({ wires, sky, onClick }: { wires: readonly SceneWire[]; sky: Texture | null; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  return (
    <>
      {wires.map((wire) => (
        <WireMesh key={wire.key} wire={wire} sky={sky} onClick={onClick} />
      ))}
    </>
  );
}
