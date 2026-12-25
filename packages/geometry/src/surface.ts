/**
 * What the operations check before they build, written once: the surface a
 * step is given to build on, and the few things every step names in the same
 * way, its material, its two stations and its sizes. Each check throws a
 * reason in English for the console, and returns nothing or what it found.
 * A generator says in its own header which of them it makes, and why.
 * `highestBetween`, `highestOnStretch`, `isRoundAt`, `clearOfWalls` and the two
 * that find a station's samples read a surface and refuse nothing.
 */
import type { Material, MaterialLibrary } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { figure, shown } from "./shown";
import { HEX_FLATS_PER_CORNERS } from "./tube";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import type { Vec3 } from "./vec3";

/** How far, in millimetres, a profile may lie inside the bare armature before it counts as inside it: rounding only. */
const INSIDE_TOLERANCE_MM = 1e-9;

/** How far, in millimetres, a sample's corner radius may fall short of its radius and the section still count as round: rounding only. */
const ROUND_TOLERANCE_MM = 1e-9;

/** The material a step names. Refused when the library has none by that id. */
export function materialNamed(id: string, materials: MaterialLibrary): Material {
  const material = Object.prototype.hasOwnProperty.call(materials, id) ? materials[id] : undefined;
  if (!material) throw new Error(`the step's material ${shown(id)} is not in the materials library`);
  return material;
}

/** A size or a count: a positive finite number. */
export function positive(value: unknown, name: string): void {
  if (!(typeof value === "number" && Number.isFinite(value) && value > 0)) throw new Error(`${name} must be a number more than 0, got ${shown(value)}`);
}

/** Which way round the armature a step goes: 1 the thread's way, which is the schema's "standard" and that of a step that does not say, and -1 for "counter", its mirror. */
export function senseOf(direction: unknown): 1 | -1 {
  const sense = direction ?? "standard";
  // The schema allows only these. Anything else reached here without being parsed.
  if (sense !== "standard" && sense !== "counter") throw new Error(`direction is "standard" or "counter", got ${shown(direction)}`);
  return sense === "standard" ? 1 : -1;
}

/** The two ends of a span: each a station, from 0 to 1. Whether they may be the same is the operation's to say. */
export function checkEnds(params: { readonly from: number; readonly to: number }): void {
  for (const [name, value] of [["from", params.from], ["to", params.to]] as const) {
    if (!(typeof value === "number" && value >= 0 && value <= 1)) throw new Error(`${name} is a station from 0 to 1, got ${shown(value)}`);
  }
}

/** That a profile's arrays can be read as one: at least two samples, and as many corner radii as radii. */
export function checkSampleCounts({ radii_mm, cornerRadii_mm }: RadiusProfile): void {
  if (radii_mm.length < 2) throw new Error(`a profile needs at least 2 samples, got ${radii_mm.length}`);
  if (cornerRadii_mm.length !== radii_mm.length) {
    throw new Error(`a profile needs as many corner radii as radii, got ${cornerRadii_mm.length} and ${radii_mm.length}`);
  }
}

/**
 * A surface the armature could have, to lay something on: at least two
 * samples, as many corner radii as radii, corners rounded by no more than the
 * radius, and nowhere inside the bare armature, at its corners or at its
 * flats. A bead is not laid on a surface, so it makes the first check alone
 * and one of its own (bead.ts).
 */
export function checkProfile(profile: RadiusProfile, geometry: ArmatureGeometry): void {
  checkSampleCounts(profile);
  const { radii_mm, cornerRadii_mm } = profile;
  const flatOf = (radius: number, corner: number): number => (radius - corner) * HEX_FLATS_PER_CORNERS + corner;
  const bareRadius = geometry.bareRadius_mm;
  const bareFlat = flatOf(bareRadius, geometry.crossSection === "hex" ? 0 : bareRadius);
  for (let i = 0; i < radii_mm.length; i++) {
    const radius = radii_mm[i]!;
    const corner = cornerRadii_mm[i]!;
    if (!(Number.isFinite(radius) && Number.isFinite(corner) && corner >= 0 && corner <= radius)) {
      throw new Error(`a profile's corner radius must be from 0 up to its radius; sample ${i} has radius ${radius} and corner radius ${corner}`);
    }
    const flat = flatOf(radius, corner);
    if (radius < bareRadius - INSIDE_TOLERANCE_MM || flat < bareFlat - INSIDE_TOLERANCE_MM) {
      throw new Error(
        `sample ${i} of the profile lies inside the bare ${geometry.kind}: it reaches ${radius} mm at its corners and ${flat} mm at its flats, ` +
          `and the ${geometry.kind} reaches ${bareRadius} mm and ${bareFlat} mm`,
      );
    }
  }
}

/** The last sample at or before a station. A station worked out as i / last is sample i, though multiplying it back may fall a rounding step short. */
export function sampleAtOrBefore(station: number, last: number): number {
  const i = Math.floor(station * last);
  return i < last && (i + 1) / last <= station ? i + 1 : i;
}

/** The first sample at or after a station, read the same way. */
export function sampleAtOrAfter(station: number, last: number): number {
  const i = Math.ceil(station * last);
  return i > 0 && (i - 1) / last >= station ? i - 1 : i;
}

/** Whether a surface is round at one of its samples. */
export const isRoundAt = (surface: RadiusProfile, sample: number): boolean => !(surface.radii_mm[sample]! - surface.cornerRadii_mm[sample]! > ROUND_TOLERANCE_MM);

/**
 * The largest radius of a profile between two stations, the lower one first.
 * The profile runs straight between its samples, so it is largest at one of
 * them or at an end. At an end only where the sample past it is higher than all
 * of those: the end itself is read then alone, for this is asked thousands of
 * times a fly, mostly where the surface is level.
 */
export function highestBetween(profile: Pick<RadiusProfile, "radii_mm">, from: number, to: number): number {
  if (from === to) return profileRadiusAt(profile, from);
  const { radii_mm } = profile;
  const last = radii_mm.length - 1;
  const first = Math.ceil(from * last);
  const end = Math.floor(to * last);
  // With no sample between them there are only the two ends. A station that is none is refused there too.
  if (!(from >= 0 && to <= 1 && first <= end)) return Math.max(profileRadiusAt(profile, from), profileRadiusAt(profile, to));
  let highest = radii_mm[first]!;
  for (let i = first + 1; i <= end; i++) highest = Math.max(highest, radii_mm[i]!);
  if (first > 0 && radii_mm[first - 1]! > highest) highest = Math.max(highest, profileRadiusAt(profile, from));
  if (end < last && radii_mm[end + 1]! > highest) highest = Math.max(highest, profileRadiusAt(profile, to));
  return highest;
}

/**
 * What `highestBetween` says of a profile that is 0 but for one stretch, as what
 * stands out on one side alone is (`whereOver`). It reads nothing where the two
 * stations are clear of that stretch, which is nearly everywhere: such a profile
 * is asked at every place of every turn of a thread.
 */
export function highestOnStretch(profile: Pick<RadiusProfile, "radii_mm">): (from: number, to: number) => number {
  const { radii_mm } = profile;
  const last = radii_mm.length - 1;
  const first = radii_mm.findIndex((height_mm) => height_mm !== 0);
  if (first < 0) return () => 0;
  let end = last;
  while (radii_mm[end] === 0) end--;
  return (from, to) => (to * last <= first - 1 || from * last >= end + 1 ? 0 : highestBetween(profile, from, to));
}

/** A profile where it is higher than another, and 0 where it is not. */
export const whereOver = ({ radii_mm }: RadiusProfile, other: RadiusProfile): Pick<RadiusProfile, "radii_mm"> => ({ radii_mm: radii_mm.map((radius_mm, i) => (radius_mm > other.radii_mm[i]! ? radius_mm : 0)) });

/** What rises by more than this from one sample of a surface to the next is a wall to a thin fiber beside it, as a bead's edge is, and not something to lie on, in millimetres. */
export const WALL_MM = 0.02;

/** A place that is this close to a sample is at it: rounding only. */
const AT_SAMPLE = 1e-6;

/**
 * Where along the axis the piece of a fiber that ends at `point` has to end so
 * that it stands up against a wall of the surface, and does not go through its
 * edge to a place over it: where it ends already, or at the last sample before
 * the first wall it goes into. A wall begins somewhere between two samples, so
 * it is taken to stand at the one it is reached by. `before` is where the
 * piece begins. The piece is looked at in steps of a quarter of a sample, the
 * way it goes furthest: a steep one passes a wall's edge on its way out, and
 * goes next to no way along the axis. The walls are those further than `end_mm`
 * along the axis, to the front if `away` is -1 and to the rear if it is 1.
 */
export function clearOfWalls({ radii_mm }: RadiusProfile, zone_mm: number, end_mm: number, before: Vec3, point: Vec3, away: 1 | -1): number {
  const last = radii_mm.length - 1;
  const [ax, ay, az] = before;
  const [, by, bz] = point;
  let at = point[0];
  for (;;) {
    let stands = at;
    const steps = Math.max(1, Math.ceil((4 * last * Math.max(Math.abs(at - ax), Math.abs(by - ay), Math.abs(bz - az))) / zone_mm));
    for (let k = 1; k <= steps; k++) {
      const share = k / steps;
      const x = ax + share * (at - ax);
      if (!(away * (x - end_mm) > 0)) continue;
      const place = (x / zone_mm) * last;
      const near = away < 0 ? Math.floor(place + AT_SAMPLE) + 1 : Math.ceil(place - AT_SAMPLE) - 1;
      if (near < 0 || near > last || near + away < 0 || near + away > last) continue;
      const wall_mm = radii_mm[near + away]!;
      if (!(wall_mm - radii_mm[near]! > WALL_MM)) continue;
      const y = ay + share * (by - ay);
      const z = az + share * (bz - az);
      if (y * y + z * z >= wall_mm * wall_mm) continue;
      const sample_mm = (near / last) * zone_mm;
      stands = away * (sample_mm - end_mm) > 0 ? sample_mm : end_mm;
      break;
    }
    // Where the piece begins in the wall already, it stands up from there.
    if (stands === at) return at;
    at = stands;
  }
}

/**
 * That a surface is round at every sample from `first` to `last`, both
 * counted. `what` is what would lie on it, as "the coil", and `why` the
 * sentence that says what the operation needs a round surface for.
 */
export function checkRound(under: RadiusProfile, first: number, last: number, what: string, why: string): void {
  for (let i = first; i <= last; i++) {
    if (!isRoundAt(under, i)) {
      const radius = under.radii_mm[i]!;
      const corner = under.cornerRadii_mm[i]!;
      throw new Error(
        `the surface under ${what} is not round at station ${figure(i / (under.radii_mm.length - 1))}: it reaches ${figure(radius)} mm at its corners, which are rounded by ${figure(corner)} mm. ${why}`,
      );
    }
  }
}
