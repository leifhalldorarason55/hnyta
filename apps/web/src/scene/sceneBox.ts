/**
 * What the whole-fly view is made for, from the layers the scene draws.
 * framing.ts has the rules, and this says which parts of a fly they are used
 * on. Plain math, so it is tested without a renderer.
 */
import type { WingPose } from "@hnyta/geometry";
import { liftEnds, partTips, turnedIn } from "../play";
import { boundsOf, boxOfBoth, framedBox, seenBox, SWING_MARGIN, turnedPlaces, wayBox, wholeBox, type Box, type Framed, type SurfaceReach, type V3 } from "./framing";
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
/** The same for the two shorter ones that one folded from butts makes besides: its tips parted, and its ends lifted. */
const PART_POSES = 6;
const LIFT_POSES = 4;

/** So many shares of a move, evenly apart, the last of them all of it. */
const sharesOf = (count: number): number[] => Array.from({ length: count }, (_, i) => (i + 1) / count);

/** The poses a wing case is looked at in, from the bunch as it was tied in, and how far the fly is turned toward the tier in each (play.ts). */
function posesOf(fromButts: boolean): readonly { readonly pose: WingPose; readonly turned_deg: number }[] {
  const tiedIn: Required<WingPose> = { part: 0, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 };
  const folds = sharesOf(FOLD_POSES).map((fold) => ({ ...tiedIn, part: 1, fold }));
  const sweeps = sharesOf(SWEEP_POSES).map((sweep) => ({ ...tiedIn, part: 1, fold: 1, sweep }));
  if (!fromButts) return [tiedIn, ...folds, ...sweeps].map((pose) => ({ pose, turned_deg: 0 }));
  const [parting, lifting] = [partTips().turning!, liftEnds().turning!];
  return [
    { pose: tiedIn, turned_deg: 0 },
    ...sharesOf(PART_POSES).map((part) => ({ pose: { ...tiedIn, part }, turned_deg: turnedIn(parting, part) })),
    ...[...folds, ...sweeps].map((pose) => ({ pose, turned_deg: parting.to_deg })),
    ...sharesOf(LIFT_POSES).map((lift) => ({ pose: { ...tiedIn, part: 1, fold: 1, sweep: 1, collar: 1, lift }, turned_deg: turnedIn(lifting, lift) })),
  ];
}

/** Where a wing case's fibers are, from the bunch as it was tied in to the legs in their place and, where that is a move of its own, its ends lifted to be cut: the points of their middles, in a row of poses, on the fly as it is turned then. */
export function wingWay({ lineAt, secure }: Pick<SceneWingCase, "lineAt" | "secure">): Float64Array {
  const places = posesOf(secure !== undefined).map(({ pose, turned_deg }) => turnedPlaces(lineAt(pose), turned_deg));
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
 * over the fly. But a bunch that is bound by its middle has its tips in front
 * from its own step until a wing case makes legs of them, two steps later. They
 * are held, as the legs are. And the fly is turned toward the tier while that
 * wing case is folded, so what swings past is looked at as it is turned then.
 * The free end of a wire is not asked about: it is short, and is
 * inside the view of a fly with a tail as it is, from where it is held until it
 * is wound. A longer one would leave the picture for a moment, and not make the
 * fly smaller. Nor is the loose end a thread is started over, which stands 4 mm
 * out from the turns that hold it: on a phone held upright it is inside the
 * view, and in a wide, low window its tip leaves the picture over a bare tube.
 * Nor, by the same rule, is the free end of a body, which goes round with it
 * and stands out as far at most. Nor is the thread in hand, which hangs down out
 * of the picture on purpose: the fly is as large with it as without it. Nor are
 * the tools, whose handles are out of the picture for the same reason.
 * The legs of a wing case are looked at as they are swept back. Under a whip
 * finish they lie closer in.
 */
export function sceneBox(armature: Pick<SceneArmature, "mesh" | "tyingLength_mm">, layers: readonly SceneLayer[], reach: SurfaceReach, fovDeg: number): Framed {
  const fibers = layers.flatMap((layer) => ((layer.kind === "tail" && layer.changedBy === undefined) || layer.kind === "body" ? [fiberBox(layer.fibers)] : []));
  const wings = layers.filter((layer) => layer.kind === "wing_case");
  const seen = (box: Box, positions: ArrayLike<number>, margin?: number): Box => seenBox(box, positions, fovDeg, margin);
  const body = fibers.reduce(boxOfBoth, wholeBox(boundsOf(armature.mesh.positions), armature.tyingLength_mm, reach));
  const standing = layers.flatMap((layer) => (layer.kind === "tail" && layer.standsInFront ? [layer] : []));
  const fly = [...wings, ...standing].flatMap(({ fibers: { bundle } }) => [bundle.barbs.positions, bundle.barbules.positions]).reduce((box, positions) => seen(box, positions), body);
  const heldOver = (later: boolean) => layers.flatMap((layer) => (layer.kind === "tail" && (layer.changedBy !== undefined) === later ? [fiberBox(layer.fibers, layer.held_mm)] : []));
  const slid = layers.flatMap((layer) => (layer.kind === "bead" ? [wayBox((share) => layer.frameAt(share).position, layer.radius_mm)] : []));
  const held = framedBox(fly, [...slid, ...heldOver(false)], fovDeg);
  return { held, passing: [...heldOver(true), ...wings.map((wing) => seen(held, wingWay(wing), SWING_MARGIN))].reduce(boxOfBoth, held) };
}
