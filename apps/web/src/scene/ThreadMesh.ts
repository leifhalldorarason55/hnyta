import type { WrapGeometry } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide, MeshStandardMaterial } from "three";
import { isOn, segmentsFor } from "../play";
import { layerMesh, type Drawn } from "./drawn";
import { ROUNDED_THREAD_FINISH, THREAD_FINISH } from "./look";
import { isWound, woundSpans } from "./reach";
import { addReveal, type RevealUniform } from "./reveal";
import { makeEnd, type SceneThreadEnd } from "./threadEnd";
import { makeFaces } from "./threadFaces";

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
  /** The loose end it is started over, where it is the first thread of its pattern. */
  readonly start?: SceneThreadEnd;
}

/**
 * Makes a wrap ready to draw. The typed arrays are shared with the geometry
 * package, not copied. The thread goes on by winding: it is drawn from its
 * start as far as it has been wound. The loose end it is started over goes with
 * it (threadEnd.ts), and so do the faces that close its two ends where its turns
 * have a shape of their own (threadFaces.ts).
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
  // A plain ribbon has an edge to each side. A whip finish's turns have walls down to what they lie on too, and until they are all on, the last one is seen from inside.
  const perSection = wrap.vertexCount / wrap.sectionCount;
  const rounded = perSection > 2;
  const material = new MeshStandardMaterial({
    color: thread.color,
    ...(rounded ? ROUNDED_THREAD_FINISH : THREAD_FINISH),
    side: rounded ? DoubleSide : FrontSide,
    // The thread lies a thread's thickness out from what it is wound on. WebGL promises only 16 bits of depth,
    // and at that the two can come out at one depth, so the armature shows through. This pulls the thread forward,
    // by the smallest step in depth there is. The factor stays 0: it pulls a triangle by its slope, and one that is
    // all but edge on by so much that it shows through a body wound over the thread.
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = (shaders) => addReveal(shaders, p, rounded);
  const mesh = layerMesh(geometry, material);
  const spans = woundSpans(wrap.positions, wrap.sectionCount, perSection);
  const end = thread.start && makeEnd(thread.start, thread.color);
  const faces = rounded ? makeFaces(wrap, material) : undefined;
  for (const part of [end, faces]) if (part) mesh.add(part.mesh);
  return {
    mesh,
    show: (reveal) => {
      const wound = reveal.wind ?? 1;
      mesh.visible = isOn(reveal);
      p.value = wound;
      end?.show(wound);
      faces?.show(wound);
      geometry.setDrawRange(0, 6 * (perSection - 1) * segmentsFor(wrap.u, wrap.sectionCount, wound, perSection));
    },
    reachAt: (x_mm, reveal) => (isWound(spans, segmentsFor(wrap.u, wrap.sectionCount, reveal.wind ?? 1, perSection), x_mm) ? thread.radiusAt(x_mm) : 0),
    dispose: () => {
      geometry.dispose();
      material.dispose();
      end?.dispose();
      faces?.dispose();
    },
  };
}
