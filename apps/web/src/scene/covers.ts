/**
 * Which turns of a thread go over something that is tied on, and which lie on
 * the bare armature. X-ray turns the first to glass and leaves the others solid
 * (xray.ts). It follows from the surface the thread was wound on and from where
 * the loose end lies that it is started over, and never from a name. Pure, as
 * the rest of what the scene is told about a fly.
 */
import type { WrapGeometry } from "@hnyta/geometry";
import { segmentsFor } from "../play";

/** A stretch of a thread, as shares of its turns, as its `u` counts them. */
export type Span = readonly [from: number, to: number];

/** A thread that binds something down goes over it with every turn. */
export const ALL_TURNS: readonly Span[] = [[0, 1]];

/** How much higher than the bare armature a surface is where something is tied on, in millimetres: less than any thread is thick. */
export const TIED_ON_MM = 0.005;

/** A thread's `u` is kept as a 32-bit float. A cross-section this close to a turn's end is at it, and one this close to a span's, in turns and as a share: rounding only. */
const AT_TURN = 1e-4;
const AT_SHARE = 1e-6;

/**
 * The turns of a thread that go over something tied on, or over its own loose
 * end: whole turns, those that touch joined into one span. A turn counts when
 * more than half of its cross-sections lie over something. What lies over the
 * loose end is part of `liesOver`.
 *
 * More than half, because a surface falls from one of its samples to the next
 * beside a bead or behind the end of the lead. The first cross-sections there
 * read as higher than the armature, and the turn lies on the armature still.
 * Where the turns lie close to each other, the fall at the end of a coil can
 * still take in most of a turn or two that hardly lie on it, and they count.
 */
export function coveringTurns(wrap: WrapGeometry, totalTurns: number, liesOver: (x_mm: number) => boolean): readonly Span[] {
  const { positions, u, sectionCount, vertexCount } = wrap;
  const per = vertexCount / sectionCount;
  const turns = Math.max(1, Math.ceil(totalTurns - AT_TURN));
  const over = new Uint32Array(turns);
  const all = new Uint32Array(turns);
  for (let section = 0; section < sectionCount; section++) {
    const turn = Math.min(turns - 1, Math.floor(u[per * section]! * totalTurns + AT_TURN));
    let x_mm = 0;
    for (let v = per * section; v < per * (section + 1); v++) x_mm += positions[3 * v]! / per;
    all[turn]!++;
    if (liesOver(x_mm)) over[turn]!++;
  }
  const spans: [from: number, to: number][] = [];
  let before = false;
  for (let turn = 0; turn < turns; turn++) {
    const covers = 2 * over[turn]! > all[turn]!;
    const to = Math.min(1, (turn + 1) / totalTurns);
    if (covers && before) spans.at(-1)![1] = to;
    else if (covers) spans.push([turn / totalTurns, to]);
    before = covers;
  }
  return spans;
}

/** Some of a thread's segments, one after another. */
export interface Run {
  readonly from: number;
  readonly count: number;
  /** Whether they go over something. */
  readonly covers: boolean;
}

/**
 * The thread's segments in runs, in order, each with whether it covers. They
 * are all of its segments, each of them once. A span's end that falls inside a
 * segment gives that whole segment to the earlier run.
 */
export function runsOf({ u, sectionCount, vertexCount }: Pick<WrapGeometry, "u" | "sectionCount" | "vertexCount">, covers: readonly Span[]): readonly Run[] {
  const upTo = (share: number): number => segmentsFor(u, sectionCount, share >= 1 ? 1 : share - AT_SHARE, vertexCount / sectionCount);
  const runs: Run[] = [];
  let from = 0;
  const run = (to: number, covers: boolean): void => {
    if (to > from) runs.push({ from, count: to - from, covers });
    from = Math.max(from, to);
  };
  for (const span of covers) {
    run(upTo(span[0]), false);
    run(upTo(span[1]), true);
  }
  run(sectionCount - 1, false);
  return runs;
}
