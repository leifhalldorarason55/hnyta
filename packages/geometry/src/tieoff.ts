/**
 * The tie-off of a wound body: a few tight turns of thread that hold the end
 * of its fibers or its herl, so that what is left over can be cut away and the
 * body does not come undone. A tier makes them as part of winding the body,
 * and the schema has no words for them. So the runner asks for them after
 * every fiber_wrap and herl_wrap that is wound with a thread in hand (stack.ts,
 * windBody), and they are part of that step.
 *
 * WHAT IT MAKES
 * The turns are a whip finish's, one touching the next and level all the way
 * round (whip.ts, K3 to K6): the same thread, drawn as tight. This file says
 * where they lie and on what, and what the surface is after them. What they
 * press down of the body's fibers is pressedByTurns' to say.
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operation
 * implies the tie-off, and the readings are the owner's to change)
 * - O1. The turns. TIE_OFF_TURNS of them, touching, in one layer: on the
 *   Pheasant Tail Nymph a band 0.36 mm long.
 * - O2. Past the body's end, where there is room. There the band begins one
 *   sample of the surface clear of the last sample the body raised, so it lies
 *   on what is beside the body and not on its edge. There is room where the
 *   band is inside the tying zone and clear of every bead, and the surface
 *   under it is nowhere higher than the body's end: a thread wound against
 *   something higher would climb it. On the nymph that is the abdomen, tied
 *   off from 5.999 to 6.359 mm along the zone, on the rear end of the lead and
 *   just past it, at 0.62 mm from the axis.
 * - O3. Else in a notch, on the body's own last turns: from its end back over
 *   the body. The turns press those turns down, so they lie on what was under
 *   the body there and not on its outline. They take that much from its length,
 *   so they lie there only where they are at most BODY_SHARE of it. On the
 *   nymph that is the thorax, which ends against the bead: its band is from
 *   2.48 to 2.84 mm, at 0.65 mm from the axis: on the thread that was led ahead
 *   there (hold.ts), and that lies on the lead.
 * - O4. What they hold is one layer of the body's material, pressed to half as
 *   thick as it is: `layer_mm`, a fiber's or a herl's radius. The ends are cut
 *   off flush with the turns, so nothing stands out in front of them.
 * - O5. What it leaves. Past the body's end `over` is what the turns leave, as
 *   any thread's is. In the notch it is the body's own outline, or the top of
 *   the turns where that is higher, and the turns count only at the samples
 *   strictly inside the band. Every other sample keeps the body's own. That
 *   goes for the one at the body's end above all: with it raised, a whip finish
 *   wound there later finds no step from its band up to a bead, and no longer
 *   climbs it (whip.ts, K5). The body's outline is kept over the notch, though
 *   the turns lie lower: fibers folded over the body follow the surface, and
 *   on the turns' own they would dive into the notch and part from their
 *   barbules.
 *
 * WHERE THERE IS NONE
 * Nothing here refuses anything, for a body is never refused for its tie-off.
 * There is none, and the body ends as it was wound, where
 * - neither O2 nor O3 has room, as on a body of 1.0 mm that ends at a bead;
 * - whip.ts refuses the turns, as with a thread far too thin to be cut into so
 *   few pieces as one step may have;
 * - `thread` is no thread of the library's.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { materialOf } from "./bind";
import { heldClear, type KeepOut } from "./seating";
import type { ShellResult } from "./shell";
import { highestBetween, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { whipFinish, type WhipFinishResult } from "./whip";

/** How many turns tie a body off (O1). */
export const TIE_OFF_TURNS = 3;

/** The most of a body's length that its tie-off may take in a notch (O3). */
const BODY_SHARE = 1 / 3;

/** Two heights in millimetres, or two shares, that are this close are the same: rounding only. */
const SAME = 1e-9;

/** The tie-off of a body. */
export interface TieOff {
  /** The turns. Its own `over` is the thread's, and not what the body leaves: that is `over` below. */
  readonly wrap: WhipFinishResult;
  /** Whether they lie past the body's end, and not on its last turns. */
  readonly past: boolean;
  /** How much of the body's length they press flat, from its end back, in millimetres: their whole width in a notch, and none past the end. */
  readonly flat_mm: number;
  /** The surface after the body and its tie-off (O5). */
  readonly over: RadiusProfile;
}

/** The surface with what was under the body put back at each sample the turns read when they lie from `from` to `to`: those between, and the next one on either side. */
function notched({ over, under }: Pick<ShellResult, "over" | "under">, from: number, to: number): RadiusProfile {
  const last = over.radii_mm.length - 1;
  const [first, end] = [sampleAtOrAfter(from, last) - 1, sampleAtOrBefore(to, last) + 1];
  const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => over[of].map((value, i) => (i >= first && i <= end ? under[of][i]! : value));
  return { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
}

/**
 * Ties off a body that was wound from `from` to `to`, its stations as built,
 * with the thread in hand. `layer_mm` is how thick the layer of the body is
 * that the turns hold (O4), and `keepOuts` the parts of the zone that beads
 * keep. Undefined where the body has none.
 */
export function tieOffAt(
  { from, to }: { readonly from: number; readonly to: number },
  geometry: ArmatureGeometry,
  shell: Pick<ShellResult, "over" | "under">,
  layer_mm: number,
  materials: MaterialLibrary,
  thread: string,
  keepOuts: readonly KeepOut[],
): TieOff | undefined {
  const material = materialOf(thread, materials);
  if (material?.kind !== "thread") return undefined;
  const { over: body, under } = shell;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = body.radii_mm.length - 1;
  const wide = (TIE_OFF_TURNS * material.flatWidth_mm) / zone_mm;
  const toFront = to < from;

  // O2.
  const clear = toFront ? (sampleAtOrBefore(to, last) - 1) / last : (sampleAtOrAfter(to, last) + 1) / last;
  const beside = toFront ? { from: clear - wide, to: clear } : { from: clear, to: clear + wide };
  const past = beside.from >= 0 && beside.to <= 1 && heldClear(beside, keepOuts) === undefined && highestBetween(body, beside.from, beside.to) <= profileRadiusAt(body, to) + SAME;
  // O3.
  if (!past && !(wide <= BODY_SHARE * Math.abs(to - from) + SAME)) return undefined;
  const place = past ? beside : toFront ? { from: to, to: to + wide } : { from: to - wide, to };

  let wrap: WhipFinishResult;
  try {
    wrap = whipFinish({ station: to, turns: TIE_OFF_TURNS }, geometry, past ? body : notched({ over: body, under }, place.from, place.to), 0, materials, thread, place, layer_mm);
  } catch {
    return undefined;
  }
  if (past) return { wrap, past, flat_mm: 0, over: wrap.over };
  // O5. A body is round all along, and so are the turns that lie on what is under it.
  const inside = (i: number): boolean => i > sampleAtOrBefore(place.from, last) && i < sampleAtOrAfter(place.to, last);
  const radii_mm = body.radii_mm.map((radius_mm, i) => (inside(i) ? Math.max(radius_mm, wrap.over.radii_mm[i]!) : radius_mm));
  const cornerRadii_mm = body.cornerRadii_mm.map((corner_mm, i) => (inside(i) ? radii_mm[i]! : corner_mm));
  return { wrap, past, flat_mm: wide * zone_mm, over: { radii_mm, cornerRadii_mm } };
}
