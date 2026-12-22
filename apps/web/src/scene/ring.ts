import { Mesh, MeshBasicMaterial, TorusGeometry } from "three";
import { focusRing } from "./framing";
import { FOCUS_RING_COLOR } from "./look";

/** The ring that marks the focused station, made ready to draw. */
export interface DrawnRing {
  readonly mesh: Mesh<TorusGeometry, MeshBasicMaterial>;
  /** Puts it round a surface of this radius, or out of sight for null (reach.ts, ringSurface). The same radius again costs nothing. */
  readonly fit: (surfaceRadius_mm: number | null) => void;
  readonly dispose: () => void;
}

/** Makes the ring, round a surface of this radius to begin with. It is drawn over the fly, so it still marks the station when the fly hides it, as when looking along a tube. */
export function makeRing(surfaceRadius_mm: number): DrawnRing {
  const torus = (radius_mm: number) => {
    const ring = focusRing(radius_mm);
    return new TorusGeometry(ring.radius_mm, ring.thickness_mm, 10, 64);
  };
  let round_mm = surfaceRadius_mm;
  // As transparent, though nothing shows through it: three.js draws everything transparent after the rest, and the faint fibers
  // (FiberMesh.ts) would else be drawn over the ring.
  const mesh = new Mesh(torus(round_mm), new MeshBasicMaterial({ color: FOCUS_RING_COLOR, depthTest: false, transparent: true }));
  // A torus lies in the plane of the screen; the ring stands across the armature.
  mesh.rotation.y = Math.PI / 2;
  mesh.renderOrder = 1;
  return {
    mesh,
    fit: (radius_mm) => {
      mesh.visible = radius_mm !== null;
      if (radius_mm === null || radius_mm === round_mm) return;
      round_mm = radius_mm;
      mesh.geometry.dispose();
      mesh.geometry = torus(radius_mm);
    },
    dispose: () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
