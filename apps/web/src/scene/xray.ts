/**
 * X-ray: what goes round something else that is tied on is drawn as a film
 * (glass.ts), and everything else as it is without it. So the bead, the bodies
 * and the turns of thread that cover something are seen through, and the wire,
 * the rib, the fibers of the tail and the wing case, the armature and the turns
 * that lie on it bare stay solid. So the end of the rib's wire is seen under the
 * turns that hold it. A body's own fibers are left out: hundreds of
 * films over each other would be a fog. The side at the front of the turns that
 * tie a wing case down is left out too: it keeps one from looking in under them.
 * What a body is wound with is solid where the thread holds it under the body,
 * and so is its free end while it has one.
 *
 * Each maker says what that comes to for its layer (drawn.ts, XrayParts), and
 * covers.ts which turns of a thread go over something. It is the same at every
 * moment, for the step being tied as for the others, so nothing changes with
 * the step and the playing knows nothing of it.
 */
import type { Drawn } from "./drawn";

/**
 * Puts X-ray on a fly's layers, or takes it off. It sets everything it has a
 * say in both ways each time, so what was shown before leaves no trace.
 *
 * The films are drawn after all that is solid and before the ring, one layer
 * over another in the order of the steps, and in a layer in the order it lists
 * them. three.js would sort them by how far away their middles are, and nearly
 * all of them stand at the same place.
 */
export function setXray(drawn: readonly Drawn[], on: boolean): void {
  drawn.forEach(({ xray: { glass, plainOnly, xrayOnly } }, layer) => {
    glass.forEach(({ mesh, solid, worn }, part) => {
      mesh.material = on ? worn : solid;
      mesh.renderOrder = on ? 0.5 + layer / 1000 + part / 10000 : 0;
    });
    for (const mesh of plainOnly) mesh.visible = !on;
    for (const mesh of xrayOnly) mesh.visible = on;
  });
}
