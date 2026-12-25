import type { CoilEnd, CoilEndsPose, WireGeometry } from "@hnyta/geometry";
import { BufferAttribute, DynamicDrawUsage, type Texture } from "three";
import { isOn, segmentsFor, type Reveal } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import type { Look } from "./look";
import { isWound, woundSpans } from "./reach";
import { addReveal, giveLines, type RevealUniform } from "./reveal";
import { lookMaterial } from "./sky";
import { cutTo, endsOf } from "./wireEnds";

/** One drawn coil of wire, as the scene gets it. */
export interface SceneWire {
  readonly kind: "wire";
  /** Changes whenever the coil changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The wire's tube in its place, in the armature's own coordinates. */
  readonly wrap: WireGeometry;
  /** How far from its place it was wound, in millimetres along +X, before it was pushed there; 0 for a coil wound in its place. */
  readonly push_mm: number;
  /** How far from the armature's axis the surface is that the coil leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** The wire's two ends past the coil, in any pose, until they are nipped off (the geometry package's coilends.ts). */
  readonly endsAt: (pose: CoilEndsPose) => readonly CoilEnd[];
  /** The wire's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
}

/** A coil made ready to draw: `mesh` is the coil. Two things move with it: `ends` closes it at both ends while it is being wound (wireEnds.ts), and `loose` is the wire past it, the end it was started from first. */
export interface DrawnWire extends DrawnMesh {
  readonly ends: DrawnMesh["mesh"];
  readonly loose: readonly DrawnMesh["mesh"][];
}

/**
 * Makes a coil ready to draw. The typed arrays are shared with the geometry
 * package, not copied. `sky` is what a metal wire reflects (lookMaterial in sky.ts).
 *
 * The coil goes on by winding, and is drawn from its start as far as it has
 * been wound, as a thread is. It is wound where the step runner says it was,
 * `push_mm` from its place, and is then pushed there as one piece. Its loose ends
 * are there from the first moment until they are nipped off, before the push.
 */
export function makeWire(wire: SceneWire, sky: Texture | null): DrawnWire {
  const { wrap, push_mm } = wire;
  const geometry = toBufferGeometry(wrap);
  geometry.setAttribute("u", new BufferAttribute(wrap.u, 1));
  const p: RevealUniform = { value: 1 };
  const material = lookMaterial(wire.look, sky);
  giveLines(material, "reveal", (shaders) => addReveal(shaders, p));

  const discs = endsOf(wrap);
  const endsGeometry = toBufferGeometry(discs);
  // Both ends count as wound from the start, so the shader never cuts them.
  endsGeometry.setAttribute("u", new BufferAttribute(new Float32Array(2 * wrap.sides), 1));
  const moving = [endsGeometry.getAttribute("position"), endsGeometry.getAttribute("normal")] as BufferAttribute[];
  for (const attribute of moving) attribute.setUsage(DynamicDrawUsage);

  const mesh = layerMesh(geometry, material);
  const ends = layerMesh(endsGeometry, material);
  mesh.add(ends);
  const loose = wire.endsAt({ wound: 0, nip: 0 }).map(({ wire: tube }) => {
    const own = toBufferGeometry(tube);
    // Like the coil's discs they count as wound from the start.
    own.setAttribute("u", new BufferAttribute(new Float32Array(tube.vertexCount), 1));
    for (const name of ["position", "normal"]) (own.getAttribute(name) as BufferAttribute).setUsage(DynamicDrawUsage);
    return layerMesh(own, material);
  });
  if (loose.length > 0) mesh.add(...loose);
  /** Puts the loose ends where they are in a pose, and hides one that is gone. */
  const setLoose = (reveal: Reveal) => {
    const poses = isOn(reveal) && (reveal.nip ?? 1) < 1 ? wire.endsAt({ wound: reveal.wind ?? 1, nip: reveal.nip ?? 1 }) : [];
    loose.forEach((end, i) => {
      const pose = poses[i];
      end.visible = pose !== undefined && pose.thick > 0;
      if (!pose || !end.visible) return;
      for (const [name, values] of [["position", pose.wire.positions], ["normal", pose.wire.normals]] as const) {
        const attribute = end.geometry.getAttribute(name) as BufferAttribute;
        attribute.array.set(values);
        attribute.needsUpdate = true;
      }
      // three.js leaves out what has this sphere out of sight.
      end.geometry.computeBoundingSphere();
    });
  };
  const spans = woundSpans(wrap.positions, wrap.sectionCount, wrap.sides);
  /** How many of its segments are drawn when this much of it is wound. */
  const segmentsAt = (wound: number) => segmentsFor(wrap.u, wrap.sectionCount, wound, wrap.sides);
  /** How far it is from its place. */
  const away_mm = (reveal: Reveal) => push_mm * (1 - (reveal.push ?? 1));
  return {
    mesh,
    ends,
    loose,
    show: (reveal) => {
      setLoose(reveal);
      const wound = reveal.wind ?? 1;
      const part = isOn(reveal) && wound < 1;
      mesh.visible = isOn(reveal);
      mesh.position.x = away_mm(reveal);
      // The far cap's own u is exactly 1. Rounding on its way through the shader may not put it past the end of the wire.
      p.value = wound < 1 ? wound : 2;
      // All of the coil has its two caps too. Part of it has not, and the ends drawn by themselves close it.
      geometry.setDrawRange(0, wound < 1 ? 6 * wrap.sides * segmentsAt(wound) : wrap.indices.length);
      ends.visible = part;
      if (!part) return;
      cutTo(discs, wrap, wound);
      for (const attribute of moving) attribute.needsUpdate = true;
      // A tap looks for the ends inside this sphere, so it moves with them.
      endsGeometry.computeBoundingSphere();
    },
    reachAt: (x_mm, reveal) => {
      // The place on the coil that is at x now. What it lies on is level as far as it is pushed, so it reaches as far out there as in its place.
      const at_mm = x_mm - away_mm(reveal);
      return isWound(spans, segmentsAt(reveal.wind ?? 1), at_mm) ? wire.radiusAt(at_mm) : 0;
    },
    xray: NO_XRAY,
    dispose: () => {
      geometry.dispose();
      endsGeometry.dispose();
      for (const end of loose) end.geometry.dispose();
      material.dispose();
    },
  };
}
