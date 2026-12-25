/**
 * The tie-off of a wound body and of a rib: a few tight turns of thread that
 * hold the end of its fibers, its herl or its wire, so that what is left over
 * can be cut or broken away and nothing comes undone. A tier makes them as part
 * of winding the body or the rib, and the schema has no words for them. So the
 * runner asks for them with every fiber_wrap, herl_wrap and rib_helix that is
 * wound with a thread in hand (stack.ts, windBody and windRib), and they are
 * part of that step.
 *
 * WHAT IT MAKES
 * The turns are a whip finish's, one touching the next and level all the way
 * round (whip.ts, K3 to K6): the same thread, drawn as tight. They go the other
 * way along the armature, from their front edge back. This file says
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
 *   something higher would climb it. On the nymph that is the abdomen, which
 *   ends on the rear end of the lead: it is tied off from 5.10 to 5.46 mm along
 *   the zone, on the lead, at 0.69 mm from the axis.
 * - O3. Else in a notch, on the body's own last turns: from its end back over
 *   the body. The turns press those turns down, so they lie on what was under
 *   the body there and not on its outline. They take that much from its length,
 *   so they lie there only where they are at most BODY_SHARE of it. On the
 *   nymph that is the thorax, which ends against the tips of a bunch that stand
 *   up in front of it: its band is from 2.60 to 2.96 mm, up to 0.94 mm from the
 *   axis, on the thread that was led ahead there (hold.ts), and that lies on the
 *   turns that bind the bunch.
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
 *   barbules. The walls of a thread that is wound over it later do go in to the
 *   turns (inNotches).
 * - O6. A rib's turns: where. As many as a body's (O1), touching, and level all
 *   round but over the wire. They lie past the rib's end as O2 has it, and past
 *   the turns that tie a body off there, beside it or in a notch, or another rib:
 *   one sample of the surface clear of the last of what stands there. In a notch
 *   the body is pressed flat under an outline that is kept (O5), and turns wound
 *   on that would stand off it as a ring. On the nymph they lie from
 *   4.19 to 4.55 mm, on the lead, at 0.62 mm, half a millimetre in front of the
 *   abdomen's own. On a body's own turns they would lift all that is tied over
 *   them, and on its last turns they would hide the end of the rib. So a rib has
 *   no notch: where there is no room past its
 *   end it has no tie-off.
 * - O7. What they lie on: the surface, and the end of the rib's wire, which goes
 *   straight on under the hook to there (rib.ts, R5). Each place of a turn is as
 *   far out as the highest of the two there, over the turn's own width and
 *   within half a piece of it to either side (ridge.ts, asked), also where the
 *   wire is thinner than that, on a thick body. From one place it touches to the
 *   next the thread runs straight (tight.ts, pulledTight). So the turns are
 *   level on top and stand out in a low ridge over the wire: on the nymph they
 *   reach 0.65 mm from the axis all round, and up to 0.755 under the hook. They
 *   are cut into about FINER times as many pieces as a body's, for the wire is
 *   no wider than one of those.
 * - O8. What they leave. `over` is as high all round as over the wire. `top` is
 *   the same without the wire: how high it is on top and to the sides, where a
 *   wire that ends under the hook does not reach. Where it does not end within
 *   60 degrees of straight down (bind.ts, UNDERSIDE_COS), as after a half turn,
 *   the two are the same.
 *
 * WHERE THERE IS NONE
 * Nothing here refuses anything, for no body and no rib is refused for its
 * tie-off. There is none, and the body ends as it was wound, where
 * - neither O2 nor O3 has room, as on a body of 1.0 mm that ends at a bead;
 * - whip.ts refuses the turns, as with a thread far too thin to be cut into so
 *   few pieces as one step may have;
 * - `thread` is no thread of the library's.
 * And a rib has none, and its wire ends in the body (rib.ts, R5), where
 * - there is no thread in hand, or it is none of the library's, or whip.ts
 *   refuses the turns;
 * - there is no room for them between the rib's end and a bead or the end of
 *   the zone;
 * - the surface there stands higher than the wire does at the rib's end, for the
 *   turns would climb it, or it is not round;
 * - it is so low that the wire is not down on it by the middle of the turns,
 *   going down no steeper than FALLS.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { materialOf, UNDERSIDE_COS } from "./bind";
import type { RibResult } from "./rib";
import { asked, drawnOut, waysOf } from "./ridge";
import { heldClear, type KeepOut } from "./seating";
import type { ShellResult } from "./shell";
import { highestBetween, isRoundAt, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { pulledTight } from "./tight";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { at3, combine, type Vec3 } from "./vec3";
import { WHIP_SECTION, whipFinish, type WhipFinishResult } from "./whip";
import { ringed } from "./wrap";

/** How many turns tie a body off (O1). */
export const TIE_OFF_TURNS = 3;

/** The most of a body's length that its tie-off may take in a notch (O3). */
const BODY_SHARE = 1 / 3;

/** Two heights in millimetres, or two shares, that are this close are the same: rounding only. */
const SAME = 1e-9;

/** How steeply a rib's wire goes down past its end to what its turns lie on, at the most: millimetres down for each along. */
export const FALLS = 2;

/** How many times as finely a rib's turns are cut round as a body's (O7). */
const FINER = 2;

/** How many places of each piece of a rib's wire its turns are laid over. */
const PLACES = 4;

/** The stations of two ends, front first, or of what goes from the one to the other. */
interface Ends {
  readonly from: number;
  readonly to: number;
}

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

/** The place for turns so wide past the end of what goes from `from` to `to` (O2): one sample of the surface clear of the last one that end raised. */
function pastEnd({ from, to }: Ends, wide: number, last: number): Ends {
  const clear = to < from ? (sampleAtOrBefore(to, last) - 1) / last : (sampleAtOrAfter(to, last) + 1) / last;
  return to < from ? { from: clear - wide, to: clear } : { from: clear, to: clear + wide };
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
  { from, to }: Ends,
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
  const beside = pastEnd({ from, to }, wide, last);
  const past = beside.from >= 0 && beside.to <= 1 && heldClear(beside, keepOuts) === undefined && highestBetween(body, beside.from, beside.to) <= profileRadiusAt(body, to) + SAME;
  // O3.
  if (!past && !(wide <= BODY_SHARE * Math.abs(to - from) + SAME)) return undefined;
  const place = past ? beside : toFront ? { from: to, to: to + wide } : { from: to - wide, to };

  const lies = past ? body : notched({ over: body, under }, place.from, place.to);
  let wrap: WhipFinishResult;
  try {
    wrap = whipFinish({ station: to, turns: TIE_OFF_TURNS }, geometry, lies, 0, materials, thread, place, layer_mm, lies, 1, "rear");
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

/**
 * What turns that are wound over some bodies find there, for the walls at their
 * edges to go in to (whip.ts, K5): `on`, but where a body is tied off in a notch
 * and nothing has been tied over that since, the top of the turns in it and not
 * the outline that is kept over them (O5). A wall that ended on that would stand
 * clear of them, and one would see in under it.
 */
export function inNotches(on: RadiusProfile, ties: readonly TieOff[]): RadiusProfile {
  const lower = ties.filter(({ past }) => !past);
  if (lower.length === 0) return on;
  const last = on.radii_mm.length - 1;
  const lies = on.radii_mm.map((radius_mm, i) => lower.findIndex(({ wrap, over }) => i >= sampleAtOrBefore(wrap.span.from, last) && i <= sampleAtOrAfter(wrap.span.to, last) && over.radii_mm[i] === radius_mm && wrap.over.radii_mm[i]! < radius_mm));
  const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => on[of].map((value, i) => lower[lies[i]!]?.wrap.over[of][i] ?? value);
  return { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
}

/** The tie-off of a rib. */
export interface RibTie {
  /** The turns, drawn tight over the wire. Their own `over` is the one below. */
  readonly wrap: WhipFinishResult;
  /** The surface after the rib and its tie-off, all the way round as high as over the wire (O8). */
  readonly over: RadiusProfile;
  /** The same as it is on top and to the sides: `over` itself where the wire does not end under the hook. */
  readonly top: RadiusProfile;
}

/**
 * The turns that are to tie a rib off, level, before its wire is under them
 * (O6). `rib` is where that is wound, its stations as built, and `stands_mm` how
 * far its wire stands out of what it is wound on. `thread` is the one in hand,
 * `keepOuts` the parts of the zone that beads keep, and `others` where turns lie
 * that tie off what was wound before. Undefined where the rib has none.
 *
 * All that speaks against them is asked here, before the wire is led to them
 * (rib.ts, R5): so no wire is led to turns that are then not made.
 */
export function ribBandAt(
  rib: Ends,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  stands_mm: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  keepOuts: readonly KeepOut[],
  others: readonly Ends[],
): WhipFinishResult | undefined {
  const material = thread === undefined ? undefined : materialOf(thread, materials);
  if (material?.kind !== "thread") return undefined;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = under.radii_mm.length - 1;
  const wide = (TIE_OFF_TURNS * material.flatWidth_mm) / zone_mm;
  const toFront = rib.to < rib.from;
  let place = pastEnd(rib, wide, last);
  // The nearest of the others first, so that a place that gives way to one is then asked about the next.
  for (const { from, to } of [...others].sort((a, b) => (toFront ? b.to - a.to : a.from - b.from))) {
    if (from < place.to && to > place.from) place = pastEnd({ from: rib.from, to: toFront ? from : to }, wide, last);
  }
  if (!(place.from >= 0 && place.to <= 1) || heldClear(place, keepOuts) !== undefined) return undefined;
  const [ends_mm, lies_mm] = [profileRadiusAt(under, rib.to), highestBetween(under, place.from, place.to)];
  const middle_mm = Math.abs((place.from + place.to) / 2 - rib.to) * zone_mm;
  if (lies_mm > ends_mm + stands_mm + SAME || ends_mm - lies_mm > FALLS * middle_mm) return undefined;
  for (let i = sampleAtOrBefore(place.from, last); i <= sampleAtOrAfter(place.to, last); i++) if (!isRoundAt(under, i)) return undefined;
  try {
    return whipFinish({ station: rib.to, turns: TIE_OFF_TURNS }, geometry, under, 0, materials, thread, place, 0, under, FINER, "rear");
  } catch {
    return undefined;
  }
}

/** How far from the axis a ball reaches in one direction across the armature, a cosine and a sine from the top, over the stretch along it from `front` to `rear`: 0 where it is not there. */
function ballReach(ball: Vec3, radius_mm: number, front: number, rear: number, c: number, s: number): number {
  const x = ball[0];
  const y = ball[1];
  const z = ball[2];
  const on_mm = y * c + z * s;
  if (!(on_mm > 0)) return 0;
  const aside_mm = z * c - y * s;
  const past_mm = Math.max(0, front - x, x - rear);
  const reach2 = radius_mm * radius_mm - past_mm * past_mm - aside_mm * aside_mm;
  return reach2 > 0 ? on_mm + Math.sqrt(reach2) : 0;
}

/** Those turns drawn tight over the end of the rib's wire (O7), and what they leave (O8). The buffers of `band` are not written to. */
export function tiedOver(band: WhipFinishResult, { motion, over, low = over }: Pick<RibResult, "motion" | "over" | "low">, materials: MaterialLibrary): RibTie {
  const { level_mm, turns, span, geometry: level } = band;
  const [front, rear] = band.band_mm;
  const { middles_mm, wire_mm } = motion;
  const last = middles_mm.length / 3 - 1;
  // The wire near them, as balls close to each other.
  const balls: Vec3[] = [at3(middles_mm, last)];
  for (let k = 0; k < last; k++) {
    const [a, b] = [at3(middles_mm, k), at3(middles_mm, k + 1)];
    if (Math.max(a[0], b[0]) < front - wire_mm || Math.min(a[0], b[0]) > rear + wire_mm) continue;
    for (let n = 0; n < PLACES; n++) balls.push(combine(a, 1 - n / PLACES, b, n / PLACES));
  }

  const ways = waysOf(level);
  const heights_mm = Float64Array.from(ways, ([c, s], k) => {
    const [from, to] = [at3(level.positions, WHIP_SECTION * k)[0], at3(level.positions, WHIP_SECTION * (k + 1) - 1)[0]];
    const near = asked(ways, k);
    // How near to its own way something lies that is no further round than halfway to the next section, as a cosine: a wire there that is thinner than half a piece would slip through between the ways asked.
    const nearest = near.reduce((least, [y, z]) => Math.min(least, c * y + s * z), 1);
    let height_mm = level_mm;
    for (const ball of balls) {
      // It is nowhere over this stretch.
      if (Math.max(0, from - ball[0], ball[0] - to) >= wire_mm) continue;
      for (const way of near) height_mm = Math.max(height_mm, ballReach(ball, wire_mm, from, to, way[0], way[1]));
      const y = ball[1];
      const z = ball[2];
      const off = Math.sqrt(y * y + z * z);
      if (y * c + z * s >= nearest * off) height_mm = Math.max(height_mm, ballReach(ball, wire_mm, from, to, y / off, z / off));
    }
    return height_mm;
  });
  const tight_mm = pulledTight(heights_mm, level.segmentCount / turns);
  const drawn = drawnOut(level, ways, 1, () => level_mm, tight_mm);

  const samples = over.radii_mm.length - 1;
  const material = materialOf(band.material, materials);
  const thickness_mm = material?.kind === "thread" ? material.thickness_mm : 0;
  const withTurns = (surface: RadiusProfile, lies_mm: number): RadiusProfile => ringed(surface, sampleAtOrBefore(span.from, samples), sampleAtOrAfter(span.to, samples), { sharp: 0, round: lies_mm + thickness_mm });
  const all = withTurns(low, tight_mm.reduce((most, height_mm) => Math.max(most, height_mm), level_mm));
  const [, y, z] = at3(middles_mm, last);
  const isUnder = -y >= UNDERSIDE_COS * Math.sqrt(y * y + z * z);
  return { wrap: { ...band, geometry: drawn, over: all }, over: all, top: isUnder ? withTurns(over, level_mm) : all };
}
