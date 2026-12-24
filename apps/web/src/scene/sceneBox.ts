/**
 * What the whole-fly view is made for, from the layers the scene draws.
 * framing.ts has the rules, and this says which parts of a fly they are used
 * on. Plain math, so it is tested without a renderer.
 */
import { boundsOf, boxOfBoth, framedBox, seenBox, SWING_MARGIN, wayBox, wholeBox, type Box, type Framed, type SurfaceReach, type V3 } from "./framing";
import type { SceneLayer } from "./layers";
import type { SceneArmature } from "./Scene";
import type { SceneWingCase } from "./WingCaseMesh";

/** The box round fibers and their barbules, moved by `by_mm`. */
function fiberBox({ bundle: { barbs, barbules } }: Extract<SceneLayer, { kind: "tail" }>["fibers"], [x, y, z]: V3 = [0, 0, 0]): Box {
  const { min, max } = [barbs, barbules].filter(({ pointCount }) => pointCount > 0).map(({ positions }) => boundsOf(positions)).reduce(boxOfBoth);
  return { min: [min[0] + x, min[1] + y, min[2] + z], max: [max[0] + x, max[1] + y, max[2] + z] };
}

/** How many poses of each of its two long moves a wing case is looked at in, besides the first. Between two of the fold's the tips go round by some 17 degrees, so they rise over both by a hundredth of their length at most, which SWING_MARGIN has room for. */
const FOLD_POSES = 14;
const SWEEP_POSES = 6;

/** Where a wing case's fibers are, from the bunch as it was tied in to the legs in their place: the points of their middles, in a row of poses. */
export function wingWay({ lineAt }: Pick<SceneWingCase, "lineAt">): Float64Array {
  const poses = [
    ...Array.from({ length: FOLD_POSES + 1 }, (_, i) => ({ fold: i / FOLD_POSES, collar: 0, sweep: 0 })),
    ...Array.from({ length: SWEEP_POSES }, (_, i) => ({ fold: 1, collar: 1, sweep: (i + 1) / SWEEP_POSES })),
  ];
  const places = poses.map(lineAt);
  const way = new Float64Array(places.reduce((sum, { length }) => sum + length, 0));
  let next = 0;
  for (const place of places) {
    way.set(place, next);
    next += place.length;
  }
  return way;
}

/**
 * The whole fly is the armature, everything wound on its tying zone, and the
 * fibers, which stand out past both: a tail can reach nearly as far behind the
 * bend as the body is long. The view holds the way of whatever comes onto it too: a
 * bead's slide, and a tail held over its place. What only swings past is the
 * bunch a wing case is folded from, held over its place and then on its way
 * over the fly. The free end of a wire is not asked about: it is short, and is
 * inside the view of a fly with a tail as it is, from where it is held until it
 * is wound. A longer one would leave the picture for a moment, and not make the
 * fly smaller. Nor is the loose end a thread is started over, which stands 4 mm
 * out from the turns that hold it: on a phone held upright it is inside the
 * view, and in a wide, low window its tip leaves the picture over a bare tube.
 * Nor, by the same rule, is the free end of a body, which goes round with it
 * and stands out as far at most. Nor is the thread in hand, which hangs down out
 * of the picture on purpose: the fly is as large with it as without it.
 * The legs of a wing case are looked at as they are swept back. Under a whip
 * finish they lie closer in.
 */
export function sceneBox(armature: Pick<SceneArmature, "mesh" | "tyingLength_mm">, layers: readonly SceneLayer[], reach: SurfaceReach, fovDeg: number): Framed {
  const fibers = layers.flatMap((layer) => ((layer.kind === "tail" && layer.changedBy === undefined) || layer.kind === "body" ? [fiberBox(layer.fibers)] : []));
  const wings = layers.filter((layer) => layer.kind === "wing_case");
  const seen = (box: Box, positions: ArrayLike<number>, margin?: number): Box => seenBox(box, positions, fovDeg, margin);
  const body = fibers.reduce(boxOfBoth, wholeBox(boundsOf(armature.mesh.positions), armature.tyingLength_mm, reach));
  const fly = wings.flatMap(({ fibers: { bundle } }) => [bundle.barbs.positions, bundle.barbules.positions]).reduce((box, positions) => seen(box, positions), body);
  const heldOver = (later: boolean) => layers.flatMap((layer) => (layer.kind === "tail" && (layer.changedBy !== undefined) === later ? [fiberBox(layer.fibers, layer.held_mm)] : []));
  const slid = layers.flatMap((layer) => (layer.kind === "bead" ? [wayBox((share) => layer.frameAt(share).position, layer.radius_mm)] : []));
  const held = framedBox(fly, [...slid, ...heldOver(false)], fovDeg);
  return { held, passing: [...heldOver(true), ...wings.map((wing) => seen(held, wingWay(wing), SWING_MARGIN))].reduce(boxOfBoth, held) };
}
