import type { Frame, Mesh } from "@hnyta/geometry";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { DataTexture, EquirectangularReflectionMapping, LinearFilter, Matrix4, MeshStandardMaterial, SRGBColorSpace, type BufferGeometry, type Texture } from "three";
import { toBufferGeometry } from "./ArmatureMesh";
import { SKY, skyPixels, type Look } from "./look";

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

/** Whether a look is a metal's, which shows only what it reflects (look.ts, SKY). */
export const isMetal = (look: Look): boolean => look.metalness > 0;

/** A sky for a metal bead to reflect, as a texture three.js reads as a whole sky round the scene. look.ts says why and what is in it. */
export function makeSky(): DataTexture {
  const sky = new DataTexture(skyPixels(), SKY.width, SKY.height);
  sky.colorSpace = SRGBColorSpace;
  sky.mapping = EquirectangularReflectionMapping;
  // Between two rows the colour is blended, so a very smooth bead shows no steps either.
  sky.magFilter = LinearFilter;
  sky.minFilter = LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

/**
 * Makes a bead ready to draw. The typed arrays are shared with the geometry
 * package, not copied. `sky` is what a metal bead reflects. It is set on this
 * bead's material alone: a bead that is not metal does not take it, and the
 * scene has no environment of its own. The sky is not the bead's to dispose
 * of: other beads reflect the same one.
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

let pageSky: DataTexture | null = null;

/**
 * The one sky every metal bead on the page reflects, made when the first one
 * asks for it and kept for as long as the page is open.
 *
 * three.js filters every sky texture it is handed before it draws with it,
 * each new texture afresh, and that takes dozens of draw calls. A sky made
 * for each pattern would have it do that work again every time a pattern
 * with a metal bead is chosen. The picture never changes, so one texture is
 * enough, and three.js filters it once. It is never disposed: its filtered
 * copy stays in graphics memory while the page is open, also while a pattern
 * without a bead is shown.
 */
export function sharedSky(): DataTexture {
  pageSky ??= makeSky();
  return pageSky;
}

/** The sky a pattern's beads reflect: the page's one sky if any of them is metal, and none if none is, so a page that never shows a metal bead never makes one. */
export function skyFor(beads: readonly Pick<SceneBead, "look">[]): DataTexture | null {
  return beads.some((bead) => isMetal(bead.look)) ? sharedSky() : null;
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
export function Beads({ beads, onClick }: { beads: readonly SceneBead[]; onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  // One sky for every metal bead, on this pattern and on the next: it outlives this list of beads (sharedSky).
  const sky = skyFor(beads);
  return (
    <>
      {beads.map((bead) => (
        <BeadMesh key={bead.key} bead={bead} sky={sky} onClick={onClick} />
      ))}
    </>
  );
}
