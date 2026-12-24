/**
 * Keeping fibers out of the fly: what a fiber that stands free of the armature
 * may not lie in, and how a piece of it is laid clear of that. A tail (tail.ts),
 * a bunch of fibers that is tied in (tiein.ts) and the tips and legs of a wing
 * case (wingcase.ts) are laid with it. So is the free end of a wire that is
 * tied in (wiretie.ts), and a rib's way out from under its body keeps clear of
 * a hook's bend with it (rib.ts).
 *
 * WHICH WAY THE FIBERS POINT
 * Everything here is seen the way the fibers point. For fibers that point to
 * the rear that is the armature's own coordinates (types.ts). For fibers that
 * point to the front it is their mirror image: +X runs to the front, and is 0
 * at the rear end of the tying zone. So a generator lays every bunch toward
 * +X, from a station counted from the end behind it, and turns the finished
 * fibers round (`turnedRound`).
 */
import { profileRadiusAt } from "./armature";
import { samplePath } from "./path";
import { highestBetween } from "./surface";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { addScaled, normalize, put3, sub, type Vec3 } from "./vec3";

/** The end of the armature a bunch's tips point to. */
export type Pointing = "front" | "rear";

/** A surface seen from its other end. */
export const turnedRound = ({ radii_mm, cornerRadii_mm }: RadiusProfile): RadiusProfile => ({
  radii_mm: Float64Array.from(radii_mm).reverse(),
  cornerRadii_mm: Float64Array.from(cornerRadii_mm).reverse(),
});

/** Some points seen from the other end of the zone, 3 numbers for each, written over. */
export function turnRound(points: Float64Array, zone_mm: number): void {
  for (let i = 0; i < points.length; i += 3) points[i] = zone_mm - points[i]!;
}

/** What a fiber may not lie in, past the place it is tied down at: a surface from a station on, and past the tying zone pieces of wire. */
export interface Clear {
  readonly zone_mm: number;
  readonly under: RadiusProfile;
  readonly station: number;
  /** The armature past the zone as straight pieces of wire, 7 numbers for each: x, y, z of one end, x, y, z from there to the other, and the radius of the thicker end. */
  readonly wires: Float64Array;
  /** How far back and how high those pieces reach. */
  readonly rearmost_mm: number;
  readonly highest_mm: number;
}

/** A place where a straight piece of fiber lies in it: how deep, how far along the piece, 0 to 1, and the way out from there. */
interface Met {
  readonly deep_mm: number;
  readonly share: number;
  readonly out: Vec3;
}

/** Closer to clear than this, in millimetres, a fiber is left where it is. */
const TOUCHES_MM = 1e-6;

/** How often a piece may be moved to be clear. Each time leaves less to do, and most need none. */
const MOST_MOVES = 200;

/**
 * The end of a piece of fiber that sets off from `at`, as long as it is asked
 * to be, and with the whole piece clear of the armature. A fiber that is laid
 * down leaves room for its next piece too: its end keeps clear of what is
 * `ahead_mm` along the zone to either side. Without a number that is one and a
 * half pieces.
 */
export function laidClear(at: Vec3, way: Vec3, piece_mm: number, radius_mm: number, clear: Clear, ahead_mm = 1.5 * piece_mm): Vec3 {
  let end = addScaled(at, way, piece_mm);
  for (let moves = 0; moves < MOST_MOVES; moves++) {
    const out = pointClear(clear, end, radius_mm, ahead_mm);
    const met = pieceMeets(clear, at, out, radius_mm);
    if (out === end && met === undefined) break;
    // The piece turns about where it sets off and keeps its length, so its end goes further than the place that has to come out.
    const toward = met === undefined ? out : addScaled(out, met.out, 1 / Math.max(met.share, 0.1));
    const moved = addScaled(at, normalize(sub(toward, at)), piece_mm);
    // Some pieces have no clear place, and are moved to where they are already. They would be every time from then on: where a piece is moved to depends on nothing but where its end is.
    if (Object.is(moved[0], end[0]) && Object.is(moved[1], end[1]) && Object.is(moved[2], end[2])) break;
    end = moved;
  }
  return end;
}

/**
 * What is past a station that a fiber may not lie in: the surface, as far as
 * the tying zone goes, and past it the bare armature. For fibers that point to
 * the front, `under` is the surface turned round, `station` is counted from
 * the rear, and so is every place the result is asked about.
 */
export function clearOf(geometry: ArmatureGeometry, under: RadiusProfile, station: number, pointing: Pointing = "rear"): Clear {
  const zone = geometry.tyingZone;
  const toRear = pointing === "rear";
  const pieces: number[] = [];
  let rearmost_mm = zone.length_mm;
  let highest_mm = -Infinity;
  geometry.paths.forEach((path, index) => {
    const { count, s_mm, positions: p, radii_mm } = samplePath(path);
    // In front of the zone there is only the path it lies on.
    if (!toRear && index !== zone.path) return;
    const past_mm = index === zone.path ? zone.start_mm + zone.length_mm - TOUCHES_MM : 0;
    for (let k = 0; k + 1 < count; k++) {
      if (toRear ? s_mm[k]! < past_mm : s_mm[k + 1]! > zone.start_mm + TOUCHES_MM) continue;
      if (!(s_mm[k + 1]! > s_mm[k]!)) continue;
      const [ax, ay, az] = [toRear ? p[3 * k]! : zone.length_mm - p[3 * k]!, p[3 * k + 1]!, p[3 * k + 2]!];
      const bx = toRear ? p[3 * k + 3]! : zone.length_mm - p[3 * k + 3]!;
      const wire_mm = Math.max(radii_mm[k]!, radii_mm[k + 1]!);
      pieces.push(ax, ay, az, bx - ax, p[3 * k + 4]! - ay, p[3 * k + 5]! - az, wire_mm);
      rearmost_mm = Math.max(rearmost_mm, ax + wire_mm, bx + wire_mm);
      highest_mm = Math.max(highest_mm, ay + wire_mm, p[3 * k + 4]! + wire_mm);
    }
  });
  return { zone_mm: zone.length_mm, under, station, wires: Float64Array.from(pieces), rearmost_mm, highest_mm };
}

/** What a fiber may not lie in where nothing but a surface is in its way. */
export const clearOfSurface = (zone_mm: number, under: RadiusProfile): Clear => ({ zone_mm, under, station: 0, wires: new Float64Array(0), rearmost_mm: zone_mm, highest_mm: -Infinity });

/** Moves a point out of it, and gives a point that is clear back as it is. `radius_mm` is the fiber's, and `reach_mm` how far along the zone it runs straight to either side. */
export function pointClear(clear: Clear, at: Vec3, radius_mm: number, reach_mm: number): Vec3 {
  const { zone_mm, under, station } = clear;
  const x = at[0];
  const y = at[1];
  const z = at[2];
  if (!(x <= zone_mm)) return outOfWires(clear, at, radius_mm);
  const front = Math.min(1, Math.max(station, (x - reach_mm) / zone_mm));
  const least_mm = highestBetween(under, front, Math.min(1, Math.max(front, (x + reach_mm) / zone_mm))) + radius_mm;
  const off = Math.sqrt(y * y + z * z);
  return off < least_mm - TOUCHES_MM ? [x, (y * least_mm) / off, (z * least_mm) / off] : at;
}

/** How far a place is from the outside of the nearest piece of wire past the zone. It is less than nothing inside one. */
export function roomPast({ wires }: Clear, [x, y, z]: Vec3): number {
  let room_mm = Infinity;
  for (let w = 0; w < wires.length; w += 7) {
    const dx = wires[w + 3]!;
    const dy = wires[w + 4]!;
    const dz = wires[w + 5]!;
    let ox = x - wires[w]!;
    let oy = y - wires[w + 1]!;
    let oz = z - wires[w + 2]!;
    const share = Math.min(1, Math.max(0, (ox * dx + oy * dy + oz * dz) / (dx * dx + dy * dy + dz * dz)));
    ox -= share * dx;
    oy -= share * dy;
    oz -= share * dz;
    room_mm = Math.min(room_mm, Math.sqrt(ox * ox + oy * oy + oz * oz) - wires[w + 6]!);
  }
  return room_mm;
}

/** Moves the points of a barbule out of it (fibers.ts, barbulesOn): 3 numbers for each, written over where they lie in it. It is pointClear with no reach, and makes no new point for each, because there are thousands of them. */
export function barbuleClear(clear: Clear, points: Float64Array, radius_mm: number): void {
  const { zone_mm, under, station } = clear;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i]!;
    const y = points[i + 1]!;
    const z = points[i + 2]!;
    if (!(x <= zone_mm)) {
      if (isBeyondWires(clear, x, y, radius_mm)) continue;
      const at: Vec3 = [x, y, z];
      const moved = outOfWires(clear, at, radius_mm);
      if (moved !== at) put3(points, i / 3, moved);
      continue;
    }
    const least_mm = profileRadiusAt(under, Math.min(1, Math.max(station, x / zone_mm))) + radius_mm;
    const off = Math.sqrt(y * y + z * z);
    if (!(off < least_mm - TOUCHES_MM)) continue;
    points[i + 1] = (y * least_mm) / off;
    points[i + 2] = (z * least_mm) / off;
  }
}

/** Whether a point past the zone is behind all the pieces of wire there or over them, as most of a tail is. */
const isBeyondWires = ({ rearmost_mm, highest_mm }: Clear, x: number, y: number, radius_mm: number): boolean => x > rearmost_mm + radius_mm || y > highest_mm + radius_mm;

/** Moves a point past the zone out of the piece of wire it is deepest in, and gives a point that is clear of them all back as it is. */
function outOfWires(clear: Clear, at: Vec3, radius_mm: number): Vec3 {
  const x = at[0];
  const y = at[1];
  const z = at[2];
  if (isBeyondWires(clear, x, y, radius_mm)) return at;
  const { wires } = clear;
  let moved = at;
  let deepest = TOUCHES_MM;
  for (let w = 0; w < wires.length; w += 7) {
    const dx = wires[w + 3]!;
    const dy = wires[w + 4]!;
    const dz = wires[w + 5]!;
    let ox = x - wires[w]!;
    let oy = y - wires[w + 1]!;
    let oz = z - wires[w + 2]!;
    const share = Math.min(1, Math.max(0, (ox * dx + oy * dy + oz * dz) / (dx * dx + dy * dy + dz * dz)));
    ox -= share * dx;
    oy -= share * dy;
    oz -= share * dz;
    const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
    const least_mm = wires[w + 6]! + radius_mm;
    if (!(least_mm - off > deepest) || off === 0) continue;
    deepest = least_mm - off;
    const more = least_mm / off - 1;
    moved = [x + more * ox, y + more * oy, z + more * oz];
  }
  return moved;
}

/** The deeper of two places on a piece: `met`, if there is one yet, and the one so far from the nearest middle of what is there by (ox, oy, oz), where it may not be nearer than `least_mm`. */
function deeper(met: Met | undefined, share: number, ox: number, oy: number, oz: number, least_mm: number): Met | undefined {
  const off = Math.sqrt(ox * ox + oy * oy + oz * oz);
  const deep_mm = least_mm - off;
  if (!(deep_mm > (met === undefined ? TOUCHES_MM : met.deep_mm)) || off === 0) return met;
  const more = least_mm / off - 1;
  return { deep_mm, share, out: [more * ox, more * oy, more * oz] };
}

/** The deeper of `met` and the place a share of the way along the piece from `from` by (bx, by, bz), in the surface. */
function deeperInSurface(met: Met | undefined, { zone_mm, under, station }: Clear, share: number, from: Vec3, bx: number, by: number, bz: number, radius_mm: number): Met | undefined {
  const x = from[0] + share * bx;
  if (!(share >= 0 && share <= 1) || x > zone_mm + TOUCHES_MM) return met;
  return deeper(met, share, 0, from[1] + share * by, from[2] + share * bz, profileRadiusAt(under, Math.min(1, Math.max(station, x / zone_mm))) + radius_mm);
}

/** The deepest of `met` and the places where the piece from `from` by (bx, by, bz) comes nearest to each of some pieces of wire. */
function deepestInWires(met: Met | undefined, wires: Float64Array, from: Vec3, bx: number, by: number, bz: number, radius_mm: number): Met | undefined {
  const long2 = bx * bx + by * by + bz * bz;
  let deepest = met;
  for (let w = 0; w < wires.length; w += 7) {
    const dx = wires[w + 3]!;
    const dy = wires[w + 4]!;
    const dz = wires[w + 5]!;
    const rx = from[0] - wires[w]!;
    const ry = from[1] - wires[w + 1]!;
    const rz = from[2] - wires[w + 2]!;
    const wire2 = dx * dx + dy * dy + dz * dz;
    const across = bx * dx + by * dy + bz * dz;
    const c = bx * rx + by * ry + bz * rz;
    const f = dx * rx + dy * ry + dz * rz;
    const flat = long2 * wire2 - across * across;
    let share = flat > 1e-12 * long2 * wire2 ? Math.min(1, Math.max(0, (across * f - c * wire2) / flat)) : 1;
    const along = Math.min(1, Math.max(0, (across * share + f) / wire2));
    share = Math.min(1, Math.max(0, (across * along - c) / long2));
    deepest = deeper(deepest, share, rx + share * bx - along * dx, ry + share * by - along * dy, rz + share * bz - along * dz, wires[w + 6]! + radius_mm);
  }
  return deepest;
}

/** Where the straight piece between two points is deepest in it. Nothing for a piece that is clear. */
function pieceMeets(clear: Clear, from: Vec3, to: Vec3, radius_mm: number): Met | undefined {
  const { zone_mm, under, wires, rearmost_mm } = clear;
  const ax = from[0];
  const ay = from[1];
  const az = from[2];
  const bx = to[0] - ax;
  const by = to[1] - ay;
  const bz = to[2] - az;
  const front = Math.min(ax, ax + bx);
  const rear = Math.max(ax, ax + bx);
  let met: Met | undefined;
  // The surface, at each of its samples along the piece, and where the piece comes nearest to the axis: between two samples the one is straight, and the other all but.
  const last = under.radii_mm.length - 1;
  if (bx !== 0) {
    const end = (Math.min(zone_mm, rear) / zone_mm) * last;
    for (let i = Math.max(0, Math.ceil((front / zone_mm) * last)); i <= end; i++) met = deeperInSurface(met, clear, ((i / last) * zone_mm - ax) / bx, from, bx, by, bz, radius_mm);
  }
  if (by !== 0 || bz !== 0) met = deeperInSurface(met, clear, -(ay * by + az * bz) / (by * by + bz * bz), from, bx, by, bz, radius_mm);
  // The wires past the zone: where two straight pieces come nearest to each other.
  return rear > zone_mm && front < rearmost_mm + radius_mm ? deepestInWires(met, wires, from, bx, by, bz, radius_mm) : met;
}
