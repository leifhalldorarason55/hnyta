/**
 * Thread that is pulled tight as it goes along the armature, over whatever is
 * tied on there. Three are laid so: the thread that ties in a body and is led on
 * under it (hold.ts), the thread that goes out over a wire that is tied in and
 * comes back over it (wiretie.ts, E8), and the open turns that the thread in hand
 * makes on a long way from one step's turns to the next one's (stack.ts, THE
 * THREAD IN HAND).
 *
 * HOW IT LIES
 * Each place of it is as far from the axis as what is under it there: a wire
 * that is tied in under the hook, or the end of a rib there with the thread
 * round it, a bunch on top, the turns of a coil, whatever else the caller says
 * lies there, and else the armature with what goes all round it. From one of
 * those to the next it runs straight (pulledTight). A coil that nothing lies on
 * yet is taken as its wire really lies (wire.ts, coilReach), and not as high as
 * its crests all the way to its end: with that, an open turn that crossed the
 * end of the nymph's lead stood off below the hook in a loop.
 * What the thread lies on is read over its own width, and never past its own
 * two ends, where there may be a bead.
 *
 * WHERE IT IS ONE-SIDED
 * Where it goes over what is tied in on top or under the hook it is as far out
 * as that there alone. `sides` says so for each of its cross-sections, for
 * whoever says how high the surface is on each side of the hook after it.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { materialOf, roundUnder, UNDERSIDE_COS } from "./bind";
import { highestBetween, highestOnStretch, sampleAtOrAfter, sampleAtOrBefore, whereOver } from "./surface";
import { sinCos } from "./trig";
import type { RadiusProfile, WrapGeometry } from "./types";
import { put3, putTriangle, type Vec3 } from "./vec3";
import { coilReach, type WireWrapResult } from "./wire";
import { MAX_WRAP_SEGMENTS } from "./wrap";

/** How far apart the turns of a thread are that is taken on along the armature, in widths of it: open turns. */
export const OPEN_PITCH = 8;

/** How far a thread that is held leans along the armature at the most, in millimetres for each one out from it. */
export const LEANS_MOST = 0.5;

/** The fewest cross-sections one turn of the thread has, and how many places it is pulled tight at for each of them. */
const LEAST_SECTIONS = 32;
const PLACES = 3;

const TWO_PI = 2 * Math.PI;

/** A height at each sample of a profile. */
type Heights = Pick<RadiusProfile, "radii_mm">;

/** What is there where a thread is laid tight, as the step runner keeps it (stack.ts). */
export interface Found {
  /** The surface, as high all the way round as its highest. */
  readonly surface: RadiusProfile;
  /** How high it is on top of the armature: without what is tied in under the hook. */
  readonly top: RadiusProfile;
  /** How high it is under the hook. */
  readonly below: RadiusProfile;
  /** How thick the end of a rib is there with the thread round it, as a radius, or 0 where no rib is tied off (bind.ts, UnderHook). */
  readonly ridge_mm: number;
  /** How high it is to the sides: without what is tied in on top or under the hook. */
  readonly flank: RadiusProfile;
  /** Every coil of wire that has been wound on the armature, whether or not something has since gone over it. */
  readonly coils: readonly WireWrapResult[];
}

/**
 * How far from the axis a thread lies that is pulled tight over what is under
 * it: each of these heights, or more where it runs straight from one place it
 * touches to the next. The heights are at places evenly spaced round the
 * armature, `perTurn` to a turn, as many turns as there are, and the thread
 * goes over them in order. It is asked across the armature, where the straight
 * piece of a turn is straight whatever the turn's pitch. It never runs straight
 * for half a turn or more, for then it would go through the axis.
 */
export function pulledTight(heights_mm: Float64Array, perTurn: number): Float64Array {
  const half = Math.ceil(perTurn / 2);
  const sines = Float64Array.from({ length: half + 1 }, (_, m) => sinCos((TWO_PI * m) / perTurn)[0]);
  /** Where the straight line between two places crosses the way out of the axis at one between them. */
  const lineAt = (a: number, at: number, b: number): number => {
    const from_mm = heights_mm[a]!;
    const to_mm = heights_mm[b]!;
    return (from_mm * to_mm * sines[b - a]!) / (from_mm * sines[at - a]! + to_mm * sines[b - at]!);
  };
  // The places it touches, so far: the last of them is let go while the line past it to the next place goes over it.
  const touched: number[] = [];
  for (let k = 0; k < heights_mm.length; k++) {
    while (touched.length > 1) {
      const before = touched[touched.length - 2]!;
      const last = touched[touched.length - 1]!;
      if (k - before >= half || !(lineAt(before, last, k) > heights_mm[last]!)) break;
      touched.pop();
    }
    touched.push(k);
  }
  const tight_mm = Float64Array.from(heights_mm);
  for (let n = 1; n < touched.length; n++) {
    const a = touched[n - 1]!;
    const b = touched[n]!;
    for (let k = a + 1; k < b; k++) tight_mm[k] = lineAt(a, k, b);
  }
  return tight_mm;
}

/** How far from the axis a circle across the armature reaches in one direction: its middle is `middle_mm` from the axis, and the direction is so far round from it, as a cosine and a sine. 0 where it is not that way. */
export function circleReach(middle_mm: number, radius_mm: number, cos: number, sin: number): number {
  const aside_mm = middle_mm * sin;
  return cos > 0 && Math.abs(aside_mm) < radius_mm ? middle_mm * cos + Math.sqrt(radius_mm * radius_mm - aside_mm * aside_mm) : 0;
}

/** A surface with every coil taken off that nothing has gone over since it was wound: there it is what the coil was wound on. */
function withoutCoils({ radii_mm }: RadiusProfile, coils: readonly WireWrapResult[], materials: MaterialLibrary): Heights {
  const last = radii_mm.length - 1;
  const bed = { radii_mm: Float64Array.from(radii_mm) };
  for (const { material, span, over } of coils) {
    const wire = materialOf(material, materials);
    if (wire?.kind !== "wire") continue;
    // The coil raised its samples to a whole diameter over what is under it (wire.ts, W5). The first sample past either of its ends may have been higher
    // than that already, and then it is read too low here. The thread does not go in there: it is read over its width, and what is so high goes on past one sample.
    for (let i = sampleAtOrBefore(span.from, last); i <= sampleAtOrAfter(span.to, last); i++) if (radii_mm[i] === over.radii_mm[i]) bed.radii_mm[i] = over.radii_mm[i]! - wire.diameter_mm;
  }
  return bed;
}

/** The ribbon of a thread so wide whose middle goes along `alongs_mm`, `outs_mm` from the axis. `places` are where round the armature the sections of one turn are, the first where it sets off. */
function ribbonOf(alongs_mm: Float64Array, outs_mm: Float64Array, width_mm: number, places: readonly (readonly [sin: number, cos: number])[]): WrapGeometry {
  const sectionCount = alongs_mm.length;
  const vertexCount = 2 * sectionCount;
  const segmentCount = sectionCount - 1;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  const ys = outs_mm.map((out_mm, k) => out_mm * places[k % places.length]![1]);
  const zs = outs_mm.map((out_mm, k) => out_mm * places[k % places.length]![0]);
  for (let k = 0; k < sectionCount; k++) {
    const y = ys[k]!;
    const z = zs[k]!;
    // Square to the way the thread goes there, and out of the armature.
    const [before, after] = [Math.max(0, k - 1), Math.min(segmentCount, k + 1)];
    const alongY = ys[after]! - ys[before]!;
    const alongZ = zs[after]! - zs[before]!;
    const long = Math.sqrt(alongY * alongY + alongZ * alongZ);
    const facing: Vec3 = [0, alongZ / long, -alongY / long];
    put3(positions, 2 * k, [alongs_mm[k]! - width_mm / 2, y, z]);
    put3(positions, 2 * k + 1, [alongs_mm[k]! + width_mm / 2, y, z]);
    put3(normals, 2 * k, facing);
    put3(normals, 2 * k + 1, facing);
    u[2 * k] = u[2 * k + 1] = k / segmentCount;
  }
  const indices = new Uint32Array(6 * segmentCount);
  for (let k = 0; k < segmentCount; k++) {
    putTriangle(indices, 2 * k, 2 * k, 2 * k + 2, 2 * k + 1);
    putTriangle(indices, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3);
  }
  return { vertexCount, positions, normals, u, indices, sectionCount, segmentCount };
}

/** The way a thread goes that is to be laid tight. */
export interface TightWay {
  /** How many turns it makes, a whole number of them. */
  readonly turns: number;
  /** Where round the armature it sets off, in quarters of a turn from the top. */
  readonly quarters: 0 | 1 | 2 | 3;
  /** Where along the zone its middle is once so many turns are on, in millimetres. */
  readonly alongAt: (gone: number) => number;
  /** The stations of its two outer edges, front first. */
  readonly front: number;
  readonly rear: number;
  /** How far from the axis it comes at the most, which says how finely it is cut. */
  readonly widest_mm: number;
  /** What else lies under it than the runner knows of: how far out that reaches at a place along the zone, this way from the axis, as a cosine and a sine, or `height_mm` where that is more. `gone` is how many of its turns are on by there, for a thread that comes back over itself. */
  readonly over?: (along_mm: number, c: number, s: number, height_mm: number, gone: number) => number;
}

/** A thread laid tight. */
export interface TightThread {
  readonly geometry: WrapGeometry;
  /** For each cross-section: where its middle is along the zone, how far from the axis its outer face is, and whether it lies there on what is tied in on top alone (1), under the hook alone (-1) or on neither (0). */
  readonly alongs_mm: Float64Array;
  readonly outs_mm: Float64Array;
  readonly sides: Int8Array;
}

/** The two stations a thread's cross-section lies between whose middle is at `along_mm`, front first: half its width to either side, and nothing past the ends of its way. */
export const underSection = ({ front, rear }: Pick<TightWay, "front" | "rear">, along_mm: number, width_mm: number, zone_mm: number): readonly [from: number, to: number] => [
  Math.min(rear, Math.max(front, (along_mm - width_mm / 2) / zone_mm)),
  Math.min(rear, Math.max(front, (along_mm + width_mm / 2) / zone_mm)),
];

/** Lays a thread tight along its way, over what was found there. Undefined for one so thin that it would have more pieces than one step may. */
export function layTight(
  way: TightWay,
  { top, below, ridge_mm, flank, coils }: Omit<Found, "surface">,
  { width_mm, thickness_mm }: { readonly width_mm: number; readonly thickness_mm: number },
  zone_mm: number,
  materials: MaterialLibrary,
): TightThread | undefined {
  const { turns, quarters, alongAt, front, rear, widest_mm, over } = way;
  // The straight edge between two sections dips under the round by no more than a quarter of the thread, as thread_wrap has it.
  const fine = Math.max(LEAST_SECTIONS, Math.ceil(TWO_PI / Math.sqrt((2 * thickness_mm) / widest_mm)));
  // One that sets off beside the top has a section there too, and at each quarter.
  const sections = quarters === 0 ? fine : 4 * Math.ceil(fine / 4);
  if (!(sections * turns <= MAX_WRAP_SEGMENTS)) return undefined;
  const perTurn = PLACES * sections;
  const first = (quarters * perTurn) / 4;
  const round = Array.from({ length: perTurn }, (_, m) => sinCos((TWO_PI * (first + m)) / perTurn));

  // What is under each place of it.
  const bed = withoutCoils(flank, coils, materials);
  const onTop = highestOnStretch(whereOver(top, flank));
  const underHook = highestOnStretch(whereOver(below, flank));
  const reaches = coils.map((coil) => coilReach(coil, width_mm / 2));
  const heightAt = (k: number): number => {
    const along_mm = alongAt(k / perTurn);
    const [s, c] = round[k % perTurn]!;
    const [a, b] = underSection(way, along_mm, width_mm, zone_mm);
    let height_mm = highestBetween(bed, a, b);
    for (const reach of reaches) height_mm = Math.max(height_mm, reach(along_mm, ((first + k) % perTurn) / perTurn));
    if (c >= UNDERSIDE_COS) height_mm = Math.max(height_mm, onTop(a, b));
    // The wire under the hook is round, and lies on what is to its sides or is sunk into it.
    const lowest_mm = c < 0 ? underHook(a, b) : 0;
    if (lowest_mm > 0) {
      const beside_mm = highestBetween(flank, a, b);
      const radius_mm = roundUnder(beside_mm, lowest_mm, ridge_mm);
      height_mm = Math.max(height_mm, circleReach(lowest_mm - radius_mm, radius_mm, -c, s));
    }
    return over === undefined ? height_mm : over(along_mm, c, s, height_mm, k / perTurn);
  };
  const under_mm = new Float64Array(perTurn * turns + 1);
  for (let k = 0; k < under_mm.length; k++) under_mm[k] = heightAt(k);
  const tight_mm = pulledTight(under_mm, perTurn);

  const sectionCount = sections * turns + 1;
  const alongs_mm = new Float64Array(sectionCount);
  const outs_mm = new Float64Array(sectionCount);
  const sides = new Int8Array(sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    alongs_mm[k] = alongAt(k / sections);
    outs_mm[k] = tight_mm[PLACES * k]! + thickness_mm;
    const c = round[(PLACES * k) % perTurn]![1];
    if (Math.abs(c) < UNDERSIDE_COS) continue;
    const [a, b] = underSection(way, alongs_mm[k]!, width_mm, zone_mm);
    if ((c > 0 ? onTop : underHook)(a, b) > 0) sides[k] = c > 0 ? 1 : -1;
  }
  return { geometry: ribbonOf(alongs_mm, outs_mm, width_mm, Array.from({ length: sections }, (_, m) => round[PLACES * m]!)), alongs_mm, outs_mm, sides };
}
