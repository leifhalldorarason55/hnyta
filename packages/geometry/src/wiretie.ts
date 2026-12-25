/**
 * The tie_in operation, for a wire: its tag end laid along the underside of
 * the armature and bound down there with the thread in hand, and the rest of
 * it left standing out for a later step to wind. A rib takes it from there
 * (rib.ts).
 *
 * WHAT IT MAKES
 * The wire, as one closed tube (wire.ts), and the turns that bind it, as a
 * thread_wrap makes them (wrap.ts). The tube starts at the tag's end, cut
 * square, and ends at the tip of the free end. `leavesAt` says which of its
 * sections is at the station, so a player can draw the tag alone once a rib has
 * taken the rest. The Pheasant Tail Nymph's, as the step runner builds it, has
 * 88 sections: 1080 vertices and 2108 triangles.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change). The first is the one a bunch of fibers
 * has (tiein.ts, B1).
 * - E1. The station is the edge the free end leaves the armature over, toward
 *   the end `pointing` names, which is the rear without one. The tag lies on
 *   the other side of it. A wire that points to the front is the same thing
 *   turned round. It is never moved for a bead, and is refused under one.
 * - E2. The tag. It lies under the hook, straight along the armature, from the
 *   station to `tagTo`. Without a `tagTo` it is as long as BIND_TURNS of its
 *   own turns of thread take (E4): 1.62 mm with the nymph's thread.
 * - E3. What it lies on. The underside, and not the surface round the hook: a
 *   bunch that was tied on top has raised that, and only its thread goes round
 *   below (bind.ts, undersideOf). A section rests on the highest the underside
 *   is within half a diameter of its middle, as a coil's does (wire.ts, W4).
 *   The wire is pulled tight and bound down, so from there it beds into what
 *   is under it by one thickness of that thread, and never into the armature.
 *   And it is stiff: it goes up to a higher place at a slope of at most CLIMBS,
 *   and begins that far in front of it. On the nymph the thread under the hook
 *   is at 0.27 mm, and at 0.30 where the base lies under the tail's turns. The
 *   wire's middle is 0.315 mm from the axis, and 0.345 at the base.
 * - E4. What binds it. Turns of the last thread laid before the step, TAG_PITCH
 *   of its widths apart, from the tag's end to the station. So the wire shows
 *   between them. They are pulled tight: over the wire, straight from it down
 *   to the armature on either side, and round on that. What stands right past
 *   the tag's two ends is not under them, as the lead in front of the nymph's
 *   is not. Along the nymph's shank that would be 18.4 turns, but its thread is
 *   left elsewhere (E8).
 * - E5. The free end. A tier has 80 to 100 mm of wire in hand. FREE_MM of it
 *   are drawn, enough to be seen as a wire past the bend of the hook. It leaves
 *   along the armature and bends, over the first BENDS_MM, to its own side and
 *   a little down, as LEANS_DEG says. Its side is away from the tier, +Z, which
 *   is where a rib that is wound the counter way sets off to. No part of it
 *   lies in the armature past the station, or in what is on that. The wire's end
 *   at the station keeps OFF_BEND_MM clear of a bend that begins right behind it,
 *   or the free end could only leave it at a corner.
 * - E6. What it leaves. `over` is round, as every surface is: over the tag, the
 *   highest of the turns, which is a wire's and a thread's thickness over what
 *   the wire rests on, or a thread's over what is on top where that is more.
 *   On the nymph 0.42 mm at the bend, 0.45 where the thread went over it twice,
 *   and 0.48 where that was on the base. So a body that is wound over it
 *   is as high all the way round as over the wire. The free end is not in it.
 * - E7. The held pose. `held_mm` is how far from its place the wire is before
 *   it is laid on, as a tail's is (tail.ts, T7): straight down, HELD_DOWN of
 *   the length of its free end, 1.75 mm. It comes up to the hook from below.
 * - E8. A thread that is left elsewhere. With a `threadTo` the thread goes over
 *   the tag twice and ends there, and not at the station: out from the station to
 *   the tag's end in open turns, OPEN_PITCH of its widths apart as thread that is
 *   only taken somewhere is (tight.ts), and home over the tag again to `threadTo`
 *   in turns as far apart as E4 has them. Each is a whole number of turns. It is
 *   one thread without a break, pulled tight over the wire and whatever else is
 *   there, and where the way home crosses the way out it goes over it. So a tier
 *   who ties the wire in with the thread at its rear end has it hanging where the
 *   next step wants it, and what lies behind that has a base of open turns alone.
 *   `outTurns` says how many of the turns go out. The surface is one thickness of
 *   the thread higher as far as the thread comes home, and nowhere lower than the
 *   thread: where that comes down from a coil, the way home lies on a way out that
 *   is still on its way down. On the nymph 6 turns go out and 13 come home, and
 *   the thread hangs 9.95 mm behind the eye.
 *
 * WHAT WAITS FOR A GENERATOR
 * A wire on a surface that is not round. `wireTieInWaits` tells it from what
 * is refused.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library or is not a wire, or its
 *   `diameter_mm` is not a positive number.
 * - No thread was laid before the step, or the material given for it is
 *   missing or is no thread. threadWrap says the rest of what is wrong with a
 *   thread.
 * - `station` or `tagTo` is not a station, or `pointing` is neither end.
 * - `count` is given and is not 1: a step ties in one wire.
 * - There is no room for the tag between the station and the end of the zone,
 *   or none for one turn of thread between the station and `tagTo`.
 * - `threadTo` is given to a wire without a `tagTo` or to one that points to the
 *   front, is not between `tagTo` and the station, or leaves no room for a turn.
 * - `under` or `below` is not a profile the armature could have.
 * The step runner refuses one more: a tag that would lie under a bead
 * (seating.ts, heldClear).
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { BIND_TURNS, drawnTightOver, halfRound, isStation, materialOf, pinningWidth, UNDERSIDE_COS } from "./bind";
import { clearOf, laidClear, roomPast, turnedRound, type Pointing } from "./clear";
import { figure, shown } from "./shown";
import { checkProfile, checkRound, highestBetween, isRoundAt, materialNamed, positive, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import type { TieInParams } from "./tiein";
import { circleReach, layTight, OPEN_PITCH, underSection, type Found, type TightWay } from "./tight";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, length, normalize, orthonormalize, smooth, sub, type Vec3 } from "./vec3";
import { slidingHighest, tubeAlong, WIRE_SIDES, type MiddlePoint, type WireGeometry } from "./wire";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What a tie_in of a wire makes. */
export interface WireTieInResult {
  /** The whole wire, from the tag's end to the tip of the free end. Every section's `u` is how far along it the section is, from 0 to 1. */
  readonly geometry: WireGeometry;
  /** The number of the section at the station: the tag's last, and the free end's first. */
  readonly leavesAt: number;
  /** The id of the wire, in the materials library. */
  readonly material: string;
  /** The turns of thread that bind the tag. */
  readonly wrap: ThreadWrapResult;
  /** How many of those turns go out to the tag's end first, where the thread goes out and comes back (E8). */
  readonly outTurns?: number;
  /** The stations of the tag's two ends, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** The station the free end leaves from: the step's own. */
  readonly station: number;
  /** The end of the armature the free end points to. */
  readonly pointing: Pointing;
  /** The middle of the free end, from the station to its tip: 3 per section, in millimetres. */
  readonly free_mm: Float64Array;
  /** How long the free end is, in millimetres. */
  readonly length_mm: number;
  /** How far from its place the wire is held before it is laid on, in the armature's coordinates (E7). */
  readonly held_mm: Vec3;
  /** The surface after this step, for the next step to stack on. */
  readonly over: RadiusProfile;
}

/** How far apart the turns are that bind a wire, in widths of the thread (E4). */
export const TAG_PITCH = 2.5;

/** How much of the free end is drawn, in millimetres (E5). */
export const FREE_MM = 5;

/** How far past the station the free end has bent to its own direction, in millimetres. And how far to its side and how far down that is, in degrees. */
const BENDS_MM = 1.2;
const LEANS_DEG: readonly [aside: number, down: number] = [32, 14];

/** How steeply the tag goes up to a higher place, at most: millimetres up for each along (E3). */
const CLIMBS = 0.2;

/** How far off a hook's bend the wire's end is that lies right in front of it, in millimetres: enough that no way it is taken from there cuts into the steel. */
const OFF_BEND_MM = 0.001;

/** How far under its place the wire is held, as a share of the length of its free end (E7). */
const HELD_DOWN = 0.35;

/** The longest piece the tag is drawn in, in millimetres, and how many pieces the free end is. */
const TAG_PIECE_MM = 0.1;
const FREE_PIECES = 30;

/** The tag seen the way the free end points: its own end first, and then the station. */
interface Tag {
  readonly from: number;
  readonly to: number;
  readonly turns: number;
}

function tagOf({ station, tagTo, pointing }: TieInParams, zone_mm: number, width_mm: number): Tag {
  const turned = (at: number): number => (pointing === "front" ? 1 - at : at);
  const to = turned(station);
  const from = tagTo === undefined ? to - ((BIND_TURNS * TAG_PITCH + 1) * width_mm) / zone_mm : turned(tagTo);
  return { from, to, turns: tagTo === undefined ? BIND_TURNS : ((to - from) * zone_mm) / (TAG_PITCH * width_mm) - 1 / TAG_PITCH };
}

/**
 * Whether a tie_in of a wire waits for a generator that does not exist yet,
 * and is not one that this one refuses: it is tied to a surface that is not
 * round. The surface where it would be bound decides that, and nothing else
 * does.
 */
export function wireTieInWaits(params: TieInParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary, thread: string | undefined): boolean {
  if (!isStation(params.station) || (params.tagTo !== undefined && !isStation(params.tagTo))) return false;
  const pinned = thread === undefined ? undefined : materialOf(thread, materials);
  const tag = tagOf(params, geometry.tyingZone.length_mm, pinned?.kind === "thread" ? pinned.flatWidth_mm : 0);
  const seen = params.pointing === "front" ? turnedRound(under) : under;
  const last = seen.radii_mm.length - 1;
  const [from, to] = [Math.max(0, Math.min(tag.from, tag.to)), Math.max(tag.from, tag.to)];
  for (let i = sampleAtOrBefore(from, last); i <= sampleAtOrAfter(Math.min(1, to), last); i++) if (!isRoundAt(seen, i)) return true;
  return false;
}

/** Where a step's tag lies, or the reason it has no place. */
function placed(params: TieInParams, geometry: ArmatureGeometry, width_mm: number): Tag {
  const { station, tagTo, threadTo, pointing } = params;
  if (!isStation(station)) throw new Error(`station is a station from 0 to 1, got ${shown(station)}`);
  if (tagTo !== undefined && !isStation(tagTo)) throw new Error(`tagTo is a station from 0 to 1, got ${shown(tagTo)}`);
  if (pointing !== undefined && pointing !== "front" && pointing !== "rear") throw new Error(`pointing is "front" or "rear", got ${shown(pointing)}`);
  const zone_mm = geometry.tyingZone.length_mm;
  const tag = tagOf(params, zone_mm, width_mm);
  const [behind, way] = pointing === "front" ? ["behind", "further forward"] : ["in front of", "further back"];
  if (tagTo === undefined && tag.from < 0) {
    throw new Error(
      `the ${BIND_TURNS} turns that bind the wire take ${figure((tag.to - tag.from) * zone_mm)} mm ${behind} station ${figure(station)}, and there are only ${figure(tag.to * zone_mm)} mm; tie it in ${way}, or give a tagTo`,
    );
  }
  if (!(tag.turns >= 1)) {
    throw new Error(
      `the wire is bound from station ${figure(station)} to tagTo ${figure(tagTo!)}, ${behind} it, and there is not room for one turn of thread between them; move tagTo further from the station`,
    );
  }
  if (threadTo === undefined) return tag;
  if (!isStation(threadTo)) throw new Error(`threadTo is a station from 0 to 1, got ${shown(threadTo)}`);
  if (tagTo === undefined) throw new Error("threadTo is where the thread is left that goes out over the wire to its tagTo and back, and there is no tagTo");
  if (pointing === "front") throw new Error("threadTo is for a wire whose free end points to the rear, and this one points to the front");
  if (!(threadTo > tagTo && threadTo <= station)) throw new Error(`the thread is left on the wire it binds, from tagTo ${figure(tagTo)} to station ${figure(station)}, got threadTo ${figure(threadTo)}`);
  if (!((threadTo - tagTo) * zone_mm >= (TAG_PITCH + 1) * width_mm)) {
    throw new Error(`the thread comes back from tagTo ${figure(tagTo)} to threadTo ${figure(threadTo)}, and there is not room for one turn of it between them; move threadTo further back`);
  }
  return tag;
}

/** The stations the step holds the wire on, front first. Refused without a thread to bind it with, and where it has no room. */
export function wireTieInHold(params: TieInParams, geometry: ArmatureGeometry, materials: MaterialLibrary, thread: string | undefined): { readonly from: number; readonly to: number } {
  const { from } = placed(params, geometry, pinningWidth(thread, materials, "a wire is tied in"));
  return params.pointing === "front" ? { from: params.station, to: 1 - from } : { from, to: params.station };
}

/**
 * Ties a wire in: the wire, the turns that bind it, and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library, where the step's wire is looked up by its id, and the id
 * of the thread it is bound with: the last one laid before the step, or
 * undefined if none was. `under` is the surface before the step, and `below`
 * the same surface as it really is under the hook, which is `under` itself
 * where nothing was tied in on top. `found` is all that the runner knows of the
 * surface, for a thread that goes out and comes back: without it that lies on
 * these two.
 */
export function wireTieIn(
  params: TieInParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  below: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  found: Found = { surface: under, top: under, below, flank: below, ridge_mm: 0, coils: [] },
): WireTieInResult {
  const id = params.material;
  const material = materialNamed(id, materials);
  if (material.kind !== "wire") throw new Error(`the wire that is tied in here is ${shown(id)}, and that is a material of kind ${shown(material.kind)}`);
  const d = material.diameter_mm;
  positive(d, `${shown(id)}'s diameter_mm`);
  const width_mm = pinningWidth(thread, materials, "a wire is tied in");
  const pinned = materialNamed(thread!, materials);
  const thick_mm = pinned.kind === "thread" ? pinned.thickness_mm : 0;
  positive(thick_mm, `${shown(thread)}'s thickness_mm`);
  if (params.count !== undefined && params.count !== 1) throw new Error(`count is of fibers, and a step ties in one wire, got ${shown(params.count)}`);
  checkProfile(under, geometry);
  checkProfile(below, geometry);
  if (below.radii_mm.length !== under.radii_mm.length) throw new Error(`the underside has ${below.radii_mm.length} samples, and the surface it is part of ${under.radii_mm.length}`);
  const tag = placed(params, geometry, width_mm);
  const zone_mm = geometry.tyingZone.length_mm;
  const last = under.radii_mm.length - 1;
  const toFront = params.pointing === "front";
  const seen = toFront ? turnedRound(below) : below;
  const top = toFront ? turnedRound(under) : under;
  const [first, end] = [sampleAtOrBefore(tag.from, last), sampleAtOrAfter(tag.to, last)];
  checkRound(top, first, end, "the wire", "A tie_in is built on a round surface only: a wire laid on a flat is not built yet");

  // E3: what the wire has bedded into, and how far from the axis each of its places rests, between the tag's two ends.
  const bare_mm = geometry.bareRadius_mm;
  const bedded: RadiusProfile = { radii_mm: seen.radii_mm.map((radius) => Math.max(bare_mm, radius - thick_mm)), cornerRadii_mm: seen.cornerRadii_mm };
  const half = d / 2;
  const [from_mm, to_mm] = [tag.from * zone_mm, tag.to * zone_mm];
  const pieces = Math.ceil((to_mm - from_mm) / TAG_PIECE_MM);
  const piece_mm = (to_mm - from_mm) / pieces;
  const alongAt = (k: number): number => (k === pieces ? to_mm : from_mm + k * piece_mm);
  const rests = new Float64Array(pieces + 1);
  const highestOf = slidingHighest(bedded);
  for (let k = 0; k <= pieces; k++) {
    const along_mm = alongAt(k);
    // Past the station the wire goes on, and past the tag's end there is none.
    rests[k] = highestOf(Math.max(tag.from, (along_mm - half) / zone_mm), Math.min(1, (along_mm + half) / zone_mm));
  }
  // At the end of the zone, down on the hook itself, the hook's wire begins to bend down right behind it. There the wire lies clear of that too: with its end in it by less than
  // a thousandth of a millimetre, no way out would be clear, and the free end set off with a corner, straight down.
  const clear = clearOf(geometry, bedded, tag.to, params.pointing);
  for (let more = 0; more < 4; more++) rests[pieces] = rests[pieces]! + Math.max(0, half + OFF_BEND_MM - roomPast(clear, [to_mm, -(rests[pieces]! + half), 0]));
  for (let k = 1; k <= pieces; k++) rests[k] = Math.max(rests[k]!, rests[k - 1]! - CLIMBS * piece_mm);
  for (let k = pieces - 1; k >= 0; k--) rests[k] = Math.max(rests[k]!, rests[k + 1]! - CLIMBS * piece_mm);
  const restAt = (along_mm: number): number => {
    const at = Math.min(pieces, Math.max(0, (along_mm - from_mm) / piece_mm));
    const k = Math.min(pieces - 1, Math.floor(at));
    return rests[k]! + (rests[k + 1]! - rests[k]!) * (at - k);
  };

  // The wire's middle, seen the way its free end points: under the hook, and then out to its side.
  const middles: Vec3[] = [];
  for (let k = 0; k <= pieces; k++) middles.push([alongAt(k), -(rests[k]! + half), 0]);
  let gone_mm = 0;
  for (let k = 1; k <= FREE_PIECES; k++) {
    // Pieces grow toward the tip: the bend is near the thread.
    const share = k / FREE_PIECES;
    const next_mm = FREE_MM * share * (0.5 + 0.5 * share);
    const bent = smooth((gone_mm + next_mm) / 2 / BENDS_MM);
    const [aside, along] = sinCos(LEANS_DEG[0] * bent * DEG_TO_RAD);
    const [down, level] = sinCos(LEANS_DEG[1] * bent * DEG_TO_RAD);
    middles.push(laidClear(middles[middles.length - 1]!, [level * along, -down, level * aside], next_mm - gone_mm, half, clear));
    gone_mm = next_mm;
  }
  const own = (at: Vec3): Vec3 => (toFront ? [zone_mm - at[0], at[1], at[2]] : at);
  const line = middles.map(own);
  const wire = wireAlong(line, [0, -1, 0], half);

  // E4: the turns. They are wound over a round surface that holds the wire, which gives the surface they leave, and are drawn tight round the wire.
  const laid = { radii_mm: Float64Array.from(under.radii_mm), cornerRadii_mm: Float64Array.from(under.cornerRadii_mm) };
  const sample = (i: number): number => (toFront ? last - i : i);
  for (let i = first; i <= end; i++) {
    const to = Math.max(top.radii_mm[i]!, restAt((i / last) * zone_mm) + d);
    laid.radii_mm[sample(i)] = to;
    laid.cornerRadii_mm[sample(i)] = to;
  }
  const span = toFront ? { from: 1 - tag.to, to: 1 - tag.from } : { from: tag.from, to: tag.to };
  // A turn lies on the highest there is within a width of it, as a thread does. What stands past the tag's two ends, as a coil does right in front of the nymph's, is not under it.
  const near = width_mm / zone_mm;
  const highestAbout = (profile: RadiusProfile, station: number): number => highestBetween(profile, Math.max(span.from, station - near), Math.min(span.to, station + near));
  const boundOnce = (): Pick<WireTieInResult, "wrap"> => {
    const [begins, ends] = toFront ? [span.to, span.from] : [span.from, span.to];
    const round = threadWrap({ material: thread!, from: begins, to: ends, turns: tag.turns }, geometry, laid, seed, materials);
    const tight = drawnTightOver(
      halfRound(round.geometry),
      (along_mm, _off_mm, facing) => {
        const station = Math.min(span.to, Math.max(span.from, along_mm / zone_mm));
        // Beside the wire the thread lies on the underside, and over the top of the hook on what is there.
        const over = smooth((UNDERSIDE_COS - facing) / (2 * UNDERSIDE_COS));
        const underneath_mm = highestAbout(below, station);
        const beside_mm = over > 0 ? underneath_mm + (highestAbout(under, station) - underneath_mm) * over : underneath_mm;
        return { rest_mm: restAt(toFront ? zone_mm - along_mm : along_mm), beside_mm, over_mm: thick_mm };
      },
      half,
      0,
    );
    return { wrap: { ...round, geometry: halfRound(tight) } };
  };
  const middleUnder = (along_mm: number): number => Math.max(restAt(along_mm - width_mm / 2), restAt(along_mm + width_mm / 2)) + half;
  const bound =
    params.threadTo === undefined
      ? boundOnce()
      : outAndBack({ from: span.from, to: span.to, home: params.threadTo }, { middleAt: middleUnder, radius_mm: half }, laid, found, { id: thread!, width_mm, thickness_mm: thick_mm }, zone_mm, materials);

  return {
    geometry: wire,
    leavesAt: pieces,
    material: id,
    ...bound,
    span,
    station: params.station,
    pointing: params.pointing ?? "rear",
    free_mm: Float64Array.from(line.slice(pieces).flat()),
    length_mm: FREE_MM,
    held_mm: [0, -HELD_DOWN * FREE_MM, 0],
    over: bound.wrap.over,
  };
}

/**
 * The thread out over a tag from the station to the tag's end, and home over it
 * to `home`, where it is left (E8). `wire` is the tag under the hook: how far
 * from the axis its middle is where a thread goes over it, and how thick it is.
 * `laid` is the surface with the tag in it, as high all round.
 */
function outAndBack(
  { from, to, home }: { readonly from: number; readonly to: number; readonly home: number },
  wire: { readonly middleAt: (along_mm: number) => number; readonly radius_mm: number },
  laid: RadiusProfile,
  found: Found,
  thread: { readonly id: string; readonly width_mm: number; readonly thickness_mm: number },
  zone_mm: number,
  materials: MaterialLibrary,
): Required<Pick<WireTieInResult, "wrap" | "outTurns">> {
  const { width_mm, thickness_mm } = thread;
  const [station_mm, end_mm, left_mm] = [to * zone_mm - width_mm / 2, from * zone_mm + width_mm / 2, home * zone_mm - width_mm / 2];
  const outTurns = Math.max(1, Math.round((station_mm - end_mm) / (OPEN_PITCH * width_mm)));
  const homeTurns = Math.max(1, Math.round((left_mm - end_mm) / (TAG_PITCH * width_mm)));
  const out_mm = (end_mm - station_mm) / outTurns;
  const home_mm = (left_mm - end_mm) / homeTurns;
  const tooThin = (): Error => new Error(`the thread that binds the wire is ${figure(thickness_mm)} mm thick, and that is too thin to draw its ${figure(outTurns + homeTurns)} turns`);
  const overWire = (along_mm: number, c: number, s: number, height_mm: number): number => Math.max(height_mm, circleReach(c < 0 ? wire.middleAt(along_mm) : 0, wire.radius_mm, -c, s));
  const wayOut: TightWay = {
    turns: outTurns,
    quarters: 0,
    alongAt: (gone) => station_mm + out_mm * gone,
    front: from,
    rear: to,
    widest_mm: highestBetween(laid, from, to) + 2 * thickness_mm,
    over: overWire,
  };
  const out = layTight(wayOut, found, thread, zone_mm, materials);
  if (out === undefined) throw tooThin();
  /** How far from the axis the way out is, on its outer face, where the way home crosses it so far round its turn. 0 where it does not. */
  const crossedAt = (along_mm: number, share: number): number => {
    // The turn of the way out that is next to it.
    const turn = Math.min(outTurns - 1, Math.max(0, Math.round((along_mm - station_mm) / out_mm - share)));
    if (!(Math.abs(wayOut.alongAt(turn + share) - along_mm) < width_mm)) return 0;
    const at = ((turn + share) / outTurns) * (out.outs_mm.length - 1);
    const before = Math.floor(at);
    return out.outs_mm[before]! + (out.outs_mm[Math.min(before + 1, out.outs_mm.length - 1)]! - out.outs_mm[before]!) * (at - before);
  };
  const way: TightWay = {
    ...wayOut,
    turns: outTurns + homeTurns,
    alongAt: (gone) => (gone <= outTurns ? wayOut.alongAt(gone) : end_mm + home_mm * (gone - outTurns)),
    over: (along_mm, c, s, height_mm, gone) => Math.max(overWire(along_mm, c, s, height_mm), gone > outTurns ? crossedAt(along_mm, gone % 1) : 0),
  };
  const both = layTight(way, found, thread, zone_mm, materials);
  if (both === undefined) throw tooThin();

  // What it leaves: the highest there is within a width and a sample of each place, as after any thread, and the thread on that, twice as far as it comes home.
  const [radii_mm, cornerRadii_mm] = [Float64Array.from(laid.radii_mm), Float64Array.from(laid.cornerRadii_mm)];
  const last = radii_mm.length - 1;
  const look = width_mm / zone_mm + 1 / last;
  const homeEnds = sampleAtOrAfter(home, last);
  for (let i = sampleAtOrBefore(from, last); i <= sampleAtOrAfter(to, last); i++) {
    const under_mm = highestBetween(laid, Math.max(from, i / last - look), Math.min(to, i / last + look));
    // The samples beside the two ends keep what they hold that is higher, as a coil's.
    radii_mm[i] = cornerRadii_mm[i] = Math.max(radii_mm[i]!, under_mm + (i <= homeEnds ? 2 : 1) * thickness_mm);
  }
  // On the way home the thread also goes over the way out, which may have come down from something higher than all of that. Nothing of it stands out of the surface.
  both.outs_mm.forEach((out_mm, k) => {
    const [front, rear] = underSection(way, both.alongs_mm[k]!, width_mm, zone_mm);
    for (let i = sampleAtOrBefore(front, last); i <= sampleAtOrAfter(rear, last); i++) radii_mm[i] = cornerRadii_mm[i] = Math.max(radii_mm[i]!, out_mm);
  });
  return { wrap: { geometry: both.geometry, material: thread.id, totalTurns: way.turns, over: { radii_mm, cornerRadii_mm } }, outTurns };
}

/** A wire as a tube round a line of points. Its sections lie across the way it goes, and are turned round it as little as that allows, from the first one's `out` on. */
export function wireAlong(line: readonly Vec3[], out: Vec3, radius_mm: number): WireGeometry {
  const gone = [0];
  for (let k = 1; k < line.length; k++) gone.push(gone[k - 1]! + length(sub(line[k]!, line[k - 1]!)));
  const whole = gone[line.length - 1]!;
  const middle: MiddlePoint[] = [];
  let turned = out;
  line.forEach((position, k) => {
    const before = k > 0 ? normalize(sub(position, line[k - 1]!)) : undefined;
    const after = k + 1 < line.length ? normalize(sub(line[k + 1]!, position)) : undefined;
    const direction = before && after ? normalize(add(before, after)) : (before ?? after)!;
    turned = orthonormalize(turned, direction);
    middle.push({ position, direction, out: turned, u: gone[k]! / whole });
  });
  return tubeAlong(middle, radius_mm, WIRE_SIDES);
}
