import type { Frame, Mesh } from "@hnyta/geometry";
import { FrontSide, Matrix4, type Texture } from "three";
import { isOn } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import { glassOf } from "./glass";
import { beadGlass, type Look } from "./look";
import { ballReach, cutBallOf } from "./reach";
import { lookMaterial } from "./sky";

/** One drawn bead, as the scene gets it. */
export interface SceneBead {
  readonly kind: "bead";
  /** Changes whenever the bead changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** The bead in its own frame: the sphere's centre at the origin and +X to the rear. */
  readonly mesh: Mesh;
  /** Half its width: it is a ball, so it reaches this far from its centre whichever way it faces. */
  readonly radius_mm: number;
  /** Where the sphere's centre is, and which way the bead faces, when it is this share of the way along its slide: at 0 off the armature, and at 1 in its place. */
  readonly frameAt: (share: number) => Frame;
  /** The bead's colour, metalness and roughness, from the materials library. */
  readonly look: Look;
}

/**
 * The matrix that carries a bead's own frame to a place on its way: a vertex
 * (x, y, z) goes to the place's position + x * tangent + y * normal +
 * z * binormal, and a normal turns the same way. The frame's three directions
 * are unit vectors at right angles, so the matrix turns and moves the bead and
 * never stretches it.
 */
export function frameMatrix(frame: Frame): Matrix4 {
  const [t, n, b, p] = [frame.tangent, frame.normal, frame.binormal, frame.position];
  return new Matrix4().set(t[0], n[0], b[0], p[0], t[1], n[1], b[1], p[1], t[2], n[2], b[2], p[2], 0, 0, 0, 1);
}

/**
 * Makes a bead ready to draw. The typed arrays are shared with the geometry
 * package, not copied. `sky` is what a metal bead reflects. It is set on this
 * bead's material alone: a bead that is not metal does not take it, and the
 * scene has no environment of its own. The sky is not the bead's to dispose
 * of: other beads and wires reflect the same one (sky.ts).
 *
 * The bead goes on by its slide: it is drawn where its way has brought it, and
 * not at all before it has started.
 */
export function makeBead(bead: SceneBead, sky: Texture | null): DrawnMesh {
  const geometry = toBufferGeometry(bead.mesh);
  const material = lookMaterial(bead.look, sky);
  // The coil in its bore shows through it, also on its way round the bend.
  const glass = glassOf(material, beadGlass(bead.look.color), FrontSide, () => undefined, "whole");
  const mesh = layerMesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  const ball = cutBallOf(bead.mesh.positions, bead.radius_mm);
  return {
    mesh,
    show: (reveal) => {
      mesh.visible = isOn(reveal);
      mesh.matrix.copy(frameMatrix(bead.frameAt(reveal.slide ?? 1)));
      mesh.matrixWorldNeedsUpdate = true;
    },
    reachAt: (x_mm, reveal) => (isOn(reveal) ? ballReach(ball, bead.frameAt(reveal.slide ?? 1).position, x_mm) : 0),
    xray: { ...NO_XRAY, glass: [{ mesh, solid: material, worn: glass }] },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      glass.dispose();
    },
  };
}
