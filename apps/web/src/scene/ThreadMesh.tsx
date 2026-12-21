import type { WrapGeometry } from "@hnyta/geometry";
import { useEffect } from "react";
import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from "three";
import { segmentsFor } from "../play";
import { THREAD_FINISH } from "./look";
import { addReveal, type RevealUniform } from "./reveal";

/** One drawn wrap, as the scene gets it. */
export interface SceneThread {
  /** Changes whenever the wrap changes. */
  readonly key: string;
  readonly wrap: WrapGeometry;
  /** The thread's colour, from the materials library. */
  readonly color: string;
  /** How many times it goes round, which paces it. */
  readonly totalTurns: number;
}

/** A wrap made ready to draw, and the one call that sets how far it is drawn. */
export interface ThreadHandle {
  readonly geometry: BufferGeometry;
  readonly material: MeshStandardMaterial;
  /** Draws the wrap from its start up to `p`, from 0 to 1. */
  readonly reveal: (p: number) => void;
  readonly dispose: () => void;
}

/** Makes a wrap ready to draw. The typed arrays are shared with the geometry package, not copied. */
export function makeThread(thread: SceneThread): ThreadHandle {
  const { wrap } = thread;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(wrap.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(wrap.normals, 3));
  geometry.setAttribute("u", new BufferAttribute(wrap.u, 1));
  geometry.setIndex(new BufferAttribute(wrap.indices, 1));
  geometry.computeBoundingSphere();
  const p: RevealUniform = { value: 1 };
  const material = new MeshStandardMaterial({
    color: thread.color,
    ...THREAD_FINISH,
    // The thread lies a thread's thickness out from what it is wound on. WebGL promises only 16 bits of depth,
    // and at that the two can come out at one depth, so the armature shows through. This pulls the thread forward.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = (shaders) => addReveal(shaders, p);
  return {
    geometry,
    material,
    reveal: (value: number) => {
      p.value = value;
      geometry.setDrawRange(0, 6 * segmentsFor(wrap.u, wrap.sectionCount, value));
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

export function ThreadMesh({ handle }: { handle: ThreadHandle }) {
  useEffect(() => () => handle.dispose(), [handle]);
  return <mesh geometry={handle.geometry} material={handle.material} />;
}
