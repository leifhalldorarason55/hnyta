import type { WrapGeometry } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from "three";
import { isOn, segmentsFor } from "../play";
import { layerMesh, type Drawn } from "./drawn";
import { THREAD_FINISH } from "./look";
import { isWound, woundSpans } from "./reach";
import { addReveal, type RevealUniform } from "./reveal";

/** One drawn wrap, as the scene gets it. */
export interface SceneThread {
  readonly kind: "thread";
  /** Changes whenever the wrap changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  readonly wrap: WrapGeometry;
  /** How far from the armature's axis the surface is that the wrap leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** The thread's colour, from the materials library. */
  readonly color: string;
}

/**
 * Makes a wrap ready to draw. The typed arrays are shared with the geometry
 * package, not copied. The thread goes on by winding: it is drawn from its
 * start as far as it has been wound.
 */
export function makeThread(thread: SceneThread): Drawn {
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
    // and at that the two can come out at one depth, so the armature shows through. This pulls the thread forward,
    // by the smallest step in depth there is. The factor stays 0: it pulls a triangle by its slope, and one that is
    // all but edge on by so much that it shows through a body wound over the thread.
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = (shaders) => addReveal(shaders, p);
  const mesh = layerMesh(geometry, material);
  const spans = woundSpans(wrap.positions, wrap.sectionCount, 2);
  return {
    mesh,
    show: (reveal) => {
      const wound = reveal.wind ?? 1;
      mesh.visible = isOn(reveal);
      p.value = wound;
      geometry.setDrawRange(0, 6 * segmentsFor(wrap.u, wrap.sectionCount, wound));
    },
    reachAt: (x_mm, reveal) => (isWound(spans, segmentsFor(wrap.u, wrap.sectionCount, reveal.wind ?? 1), x_mm) ? thread.radiusAt(x_mm) : 0),
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
