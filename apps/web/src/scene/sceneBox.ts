/**
 * The box the whole-fly view holds, from the layers the scene draws. framing.ts
 * has the rules, and this says which parts of a fly they are used on. Plain
 * math, so it is tested without a renderer.
 */
import { boundsOf, boxOfBoth, framedBox, wayBox, wholeBox, type Box, type SurfaceReach, type V3 } from "./framing";
import type { SceneLayer } from "./layers";
import type { SceneArmature } from "./Scene";

/** The box round fibers and their barbules, moved by `by_mm`. */
function fiberBox({ bundle: { barbs, barbules } }: Extract<SceneLayer, { kind: "tail" }>["fibers"], [x, y, z]: V3 = [0, 0, 0]): Box {
  const { min, max } = [barbs, barbules].filter(({ pointCount }) => pointCount > 0).map(({ positions }) => boundsOf(positions)).reduce(boxOfBoth);
  return { min: [min[0] + x, min[1] + y, min[2] + z], max: [max[0] + x, max[1] + y, max[2] + z] };
}

/**
 * The whole fly is the armature, everything wound on its tying zone, and the
 * fibers, which stand out past both: a tail reaches as far behind the bend as
 * the body is long. The view holds the way of whatever comes onto it too: a
 * bead's slide, and a tail held over its place.
 */
export function sceneBox(armature: Pick<SceneArmature, "mesh" | "tyingLength_mm">, layers: readonly SceneLayer[], reach: SurfaceReach, fovDeg: number): Box {
  const fibers = layers.flatMap((layer) => (layer.kind === "tail" || layer.kind === "body" ? [fiberBox(layer.fibers)] : []));
  const fly = fibers.reduce(boxOfBoth, wholeBox(boundsOf(armature.mesh.positions), armature.tyingLength_mm, reach));
  const ways = layers.flatMap((layer) => {
    if (layer.kind === "bead") return [wayBox((share) => layer.frameAt(share).position, layer.radius_mm)];
    return layer.kind === "tail" ? [fiberBox(layer.fibers, layer.held_mm)] : [];
  });
  return framedBox(fly, ways, fovDeg);
}
