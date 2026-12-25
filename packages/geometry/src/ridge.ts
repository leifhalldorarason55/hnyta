/**
 * Turns of thread over a wire that is bound under the hook alone, as the end of
 * a rib is. Wound level over it they would stand off the fly on top and at its
 * sides, where no wire is, as a hollow barrel. So such turns are wound level on
 * the surface as it is there, and this file draws them out under the hook, as
 * far as thread that is pulled tight over the wire lies.
 *
 * The turns that tie a rib off are drawn over its very wire (tieoff.ts, O7). A
 * thread_wrap and a whip_finish that come later are drawn over what the surface
 * says of it (stack.ts, THE UNDERSIDE), and so are the turns that bind a bunch,
 * which has fibers on top besides (tiein.ts, B2).
 */
import { overWire, type UnderHook } from "./bind";
import { highestOnStretch } from "./surface";
import { sinCos } from "./trig";
import type { WrapGeometry } from "./types";
import { at3 } from "./vec3";
import type { ThreadWrapResult } from "./wrap";

/** Less than this, in millimetres, a turn is not moved: rounding only. */
const SAME = 1e-9;

/** Which way from the axis something lies, as a cosine and a sine from the top toward +Z. */
export type Way = readonly [c: number, s: number];

const way = (y: number, z: number): Way => {
  const off = Math.sqrt(y * y + z * z);
  return [y / off, z / off];
};

/** How many vertices a cross-section of some turns has. */
const across = ({ vertexCount, sectionCount }: WrapGeometry): number => vertexCount / sectionCount;

/** Which way from the axis each cross-section lies: its vertices lie one behind the other along the armature. */
export const waysOf = (turns: WrapGeometry): readonly Way[] =>
  Array.from({ length: turns.sectionCount }, (_, k) => {
    const [, y, z] = at3(turns.positions, across(turns) * k);
    return way(y, z);
  });

/** The ways a cross-section is asked what lies there: its own, and halfway to the next one on either side, so that the straight edge between two of them clears it too. */
export const asked = (ways: readonly Way[], k: number): readonly Way[] => {
  const [c, s] = ways[k]!;
  return [[c, s], ...[ways[k - 1], ways[k + 1]].flatMap((next) => (next ? [way(c + next[0], s + next[1])] : []))];
};

/**
 * How much thicker a wire is with some turns drawn over it, to whatever goes
 * over those, as a radius: by the thread, and by half a piece of a turn. Their
 * edges between two cross-sections are straight, and so each of those is out as
 * far as what is halfway to the next one. `out_mm` is how far from the axis that
 * is, at the most.
 */
export const thickens = ({ geometry, totalTurns }: Pick<ThreadWrapResult, "geometry" | "totalTurns">, thick_mm: number, out_mm: number): number => thick_mm + out_mm * sinCos((Math.PI * totalTurns) / geometry.segmentCount)[0];

/**
 * Turns drawn out from the axis: their inner side, which was `from_mm` from it
 * at each cross-section, comes to be `to_mm`. Their edges stay where they are
 * along the armature. `feet` is how many vertices at either end of a
 * cross-section are the foot of a wall, which stays on the surface below. The
 * face stands square to the way the thread now goes. The buffers it is given
 * are not written to.
 */
export function drawnOut(turns: WrapGeometry, ways: readonly Way[], feet: 0 | 1, from_mm: (section: number) => number, to_mm: Float64Array): WrapGeometry {
  const per = across(turns);
  const positions = turns.positions.slice();
  const normals = turns.normals.slice();
  /** Across the armature, where the thread's inner side is at a section. */
  const innerAt = (k: number): readonly [number, number] => [to_mm[k]! * ways[k]![0], to_mm[k]! * ways[k]![1]];
  for (let k = 0; k < turns.sectionCount; k++) {
    const up_mm = to_mm[k]! - from_mm(k);
    if (!(up_mm > SAME)) continue;
    const [c, s] = ways[k]!;
    const [before, after] = [innerAt(Math.max(0, k - 1)), innerAt(Math.min(turns.segmentCount, k + 1))];
    const [alongY, alongZ] = [after[0] - before[0], after[1] - before[1]];
    const long = Math.sqrt(alongY * alongY + alongZ * alongZ);
    // Square to the way the thread goes there, and out from the armature.
    const [outY, outZ] = alongZ * c - alongY * s > 0 ? [alongZ / long, -alongY / long] : [-alongZ / long, alongY / long];
    for (let v = feet; v < per - feet; v++) {
      const i = 3 * (per * k + v);
      const upright = Math.sqrt(1 - normals[i]! * normals[i]!);
      positions[i + 1] = positions[i + 1]! + up_mm * c;
      positions[i + 2] = positions[i + 2]! + up_mm * s;
      normals[i + 1] = upright * outY;
      normals[i + 2] = upright * outZ;
    }
  }
  return { ...turns, positions, normals };
}

/**
 * Turns that were wound on the surface as it is on top, drawn tight over what
 * stands out under the hook. `lies` says of a cross-section how far from the
 * axis its inner side is, and how much thread of the same step is under it.
 * Each reads what is under it over its own width, and as far as the next one on
 * either side reaches, so that it is out before the wire is under its edge.
 */
export function drawnOver(turns: WrapGeometry, feet: 0 | 1, zone_mm: number, under: UnderHook, lies: (section: number) => { readonly inner_mm: number; readonly thread_mm: number }): WrapGeometry {
  const per = across(turns);
  const last = turns.sectionCount - 1;
  const ways = waysOf(turns);
  // How far forward and how far back each cross-section reaches.
  const [fronts_mm, rears_mm] = [new Float64Array(last + 1).fill(Infinity), new Float64Array(last + 1).fill(-Infinity)];
  for (let v = 0; v < turns.vertexCount; v++) {
    const k = Math.floor(v / per);
    const along_mm = turns.positions[3 * v]!;
    fronts_mm[k] = Math.min(fronts_mm[k]!, along_mm);
    rears_mm[k] = Math.max(rears_mm[k]!, along_mm);
  }
  const station = (x_mm: number): number => Math.min(1, Math.max(0, x_mm / zone_mm));
  const highest = highestOnStretch(under.heights);
  const to_mm = Float64Array.from(ways, (_, k) => {
    const { inner_mm, thread_mm } = lies(k);
    const [before, after] = [Math.max(0, k - 1), Math.min(last, k + 1)];
    const front_mm = Math.min(fronts_mm[before]!, fronts_mm[k]!, fronts_mm[after]!);
    const rear_mm = Math.max(rears_mm[before]!, rears_mm[k]!, rears_mm[after]!);
    const lowest_mm = highest(station(front_mm), station(rear_mm)) + thread_mm;
    // Most turns have no wire under them, and lie as they were wound.
    if (!(lowest_mm > inner_mm)) return inner_mm;
    const ask = asked(ways, k);
    // Where straight down is between two of the ways it is asked, the wire is nearest there.
    const down = ask.some(([c, s]) => c < 0 && s < 0) && ask.some(([c, s]) => c < 0 && s >= 0);
    return [...ask.map(([c]) => -c), ...(down ? [1] : [])].reduce((most, cos) => Math.max(most, overWire(inner_mm, lowest_mm, under.radius_mm + thread_mm, cos)), inner_mm);
  });
  return drawnOut(turns, ways, feet, (k) => lies(k).inner_mm, to_mm);
}
