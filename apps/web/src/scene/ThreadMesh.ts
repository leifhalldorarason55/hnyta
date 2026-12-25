import type { WrapGeometry } from "@hnyta/geometry";
import { BufferAttribute, DoubleSide, MeshStandardMaterial } from "three";
import { isOn, segmentsFor } from "../play";
import { toBufferGeometry } from "./buffers";
import { runsOf, type Span } from "./covers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import { FIBER_CHUNKS, MIRRORS } from "./FiberMesh";
import { glassOf } from "./glass";
import { ROUNDED_THREAD_FINISH, THREAD_FINISH, threadGlass } from "./look";
import { isWound, woundSpans } from "./reach";
import { addReveal, giveLines, insertLines, type RevealUniform, type Shaders } from "./reveal";
import { makeEnd, type SceneThreadEnd } from "./threadEnd";
import { makeFaces } from "./threadFaces";
import { frontSideOf, sidesOf } from "./threadSides";

/** One drawn wrap, as the scene gets it. */
export interface SceneThread {
  readonly kind: "thread";
  /** Changes whenever the wrap changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  readonly wrap: WrapGeometry;
  /** How many turns it makes, where it is wound over what is not level: its turns then have sides where they are seen (threadSides.ts). */
  readonly turns?: number;
  /** How far from the axis what it was wound over is at a place along the armature, where nothing lies beside it in front and it stands clear of that: it then has a side down to it there (threadSides.ts). */
  readonly floorAt?: (x_mm: number) => number;
  /** How far from the armature's axis the surface is that the wrap leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** The thread's colour, from the materials library. */
  readonly color: string;
  /** Its turns that go over something tied on, or over its own loose end (covers.ts). X-ray sees through those, and leaves the others solid. */
  readonly covers: readonly Span[];
  /** The loose end it is started over, where it is the first thread of its pattern. */
  readonly start?: SceneThreadEnd;
}

/**
 * Makes a wrap ready to draw. The typed arrays are shared with the geometry
 * package, not copied. The thread goes on by winding: it is drawn from its
 * start as far as it has been wound. The loose end it is started over goes with
 * it (threadEnd.ts), and so do the faces that close its two ends where its turns
 * have a shape of their own (threadFaces.ts) and the sides of its turns where
 * those are seen (threadSides.ts).
 *
 * Its triangles are in groups, one for each run of turns that cover something
 * or do not (covers.ts). With its one material three.js takes no notice of
 * them. In X-ray it has two, glass and its own, and each group is drawn in its
 * own, as far as the thread is wound. A tap goes by the same groups.
 */
export function makeThread(thread: SceneThread): DrawnMesh {
  const { wrap } = thread;
  const geometry = toBufferGeometry(wrap);
  geometry.setAttribute("u", new BufferAttribute(wrap.u, 1));
  const p: RevealUniform = { value: 1 };
  // A plain ribbon has an edge to each side. A whip finish's turns have walls down to what they lie on too.
  const perSection = wrap.vertexCount / wrap.sectionCount;
  const rounded = perSection > 2;
  const material = new MeshStandardMaterial({
    color: thread.color,
    ...(rounded ? ROUNDED_THREAD_FINISH : THREAD_FINISH),
    // At its outline the thread stands a thickness out from what it is on, and past its edges one sees the underside of the turns behind. Without it light would show in there.
    side: DoubleSide,
    // The thread lies a thread's thickness out from what it is wound on. WebGL promises only 16 bits of depth,
    // and at that the two can come out at one depth, so the armature shows through. This pulls the thread forward,
    // by the smallest step in depth there is. The factor stays 0: it pulls a triangle by its slope, and one that is
    // all but edge on by so much that it shows through a body wound over the thread.
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -1,
  });
  const lines = rounded ? "reveal lip" : "reveal";
  const cut = (shaders: Shaders) => addReveal(shaders, p, rounded);
  // Walls and sides stand square to the armature and are often seen all but edge on. There three.js has anything mirror the light behind it,
  // and pale marks stood on a dark thread, in the groove beside the bead above all.
  const walled = rounded || thread.floorAt !== undefined;
  giveLines(material, walled ? `${lines} walled` : lines, (shaders) => {
    cut(shaders);
    if (walled) shaders.fragmentShader = insertLines(shaders.fragmentShader, FIBER_CHUNKS.fragmentLight, `\tmaterial.specularF90 = ${MIRRORS.toFixed(4)};`, "after");
  });
  const glass = glassOf(material, threadGlass(thread.color), DoubleSide, cut, lines);
  const mesh = layerMesh(geometry, material);
  const spans = woundSpans(wrap.positions, wrap.sectionCount, perSection);
  const end = thread.start && makeEnd(thread.start, thread.color);
  const faces = rounded ? makeFaces(wrap, material) : undefined;
  for (const part of [end, faces]) if (part) mesh.add(part.mesh);
  const beside = thread.turns !== undefined ? sidesOf(wrap, thread.turns) : thread.floorAt && frontSideOf(wrap, thread.floorAt);
  const sides = beside && layerMesh(toBufferGeometry(beside).setAttribute("u", new BufferAttribute(beside.u, 1)), material);
  if (sides) mesh.add(sides);
  if (end) mesh.add(end.kept);
  /** How many numbers of its index each of its segments has. */
  const perSegment = 6 * (perSection - 1);
  const runs = runsOf(wrap, thread.covers);
  for (const { from, count, covers } of runs) geometry.addGroup(perSegment * from, perSegment * count, covers ? 0 : 1);
  const worn = runs.every(({ covers }) => covers) ? glass : [glass, material];
  return {
    mesh,
    show: (reveal) => {
      const wound = reveal.wind ?? 1;
      mesh.visible = isOn(reveal);
      p.value = wound;
      end?.show(wound, reveal.trim);
      faces?.show(wound);
      sides?.geometry.setDrawRange(0, wound > 0 ? Infinity : 0);
      geometry.setDrawRange(0, perSegment * segmentsFor(wrap.u, wrap.sectionCount, wound, perSection));
    },
    reachAt: (x_mm, reveal) => (isWound(spans, segmentsFor(wrap.u, wrap.sectionCount, reveal.wind ?? 1, perSection), x_mm) ? thread.radiusAt(x_mm) : 0),
    xray: {
      ...NO_XRAY,
      glass: thread.covers.length === 0 ? [] : [{ mesh, solid: material, worn }, ...[faces?.mesh, thread.floorAt ? undefined : sides].flatMap((part) => (part ? [{ mesh: part, solid: material, worn: glass }] : []))],
      // The side at its front is there so that one does not look in under it, and X-ray is for looking in.
      plainOnly: thread.floorAt && sides ? [sides] : [],
      xrayOnly: end ? [end.kept] : [],
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      glass.dispose();
      end?.dispose();
      faces?.dispose();
      sides?.geometry.dispose();
    },
  };
}
