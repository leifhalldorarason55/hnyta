/**
 * The sides of a plain thread's turns, where they are seen. A plain thread is
 * drawn as a ribbon, its outer face alone (packages/geometry/src/wrap.ts), and
 * its turns lie edge to edge. Where what is under them steps down from one turn
 * to the next, an edge stands higher than the one beside it, and one would see
 * in under it to what the thread covers. So there each gets the side a thread
 * has: a strip from its edge down to the edge of the turn beside it. Where the
 * turns lie level no side is made, and most wraps have none.
 */
import type { WrapGeometry } from "@hnyta/geometry";
import { cornersAt } from "./threadFaces";

/** How much higher than the edge beside it an edge stands that gets a side, in millimetres: from less than that no light comes in between them. */
const HIGHER_MM = 0.004;
/** How near each other along the hook two edges are that lie side by side, in millimetres. */
const BESIDE_MM = 0.02;
/** How far a side goes on below the edge it comes down to, in millimetres, so that no light comes in between the two. */
const BELOW_MM = 0.01;

/** The sides of a wrap, as a mesh with the wrap's own `u`. */
export interface ThreadSides {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** For each corner how far the winding is when both of its turns are there. */
  readonly u: Float32Array;
  readonly indices: Uint32Array;
}

/** Makes the sides of a plain ribbon that goes round so many times. Undefined where every turn lies level with the ones beside it. */
export function sidesOf(wrap: WrapGeometry, turns: number): ThreadSides | undefined {
  const { positions: at, u, sectionCount } = wrap;
  if (wrap.vertexCount !== 2 * sectionCount) return undefined;
  const [positions, normals, along, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  const offAxis = (from: ArrayLike<number>, v: number) => Math.hypot(from[3 * v + 1]!, from[3 * v + 2]!);
  // Each edge against the turn before it and the one after it. Only one of the two lies beside it: the other edge of that turn is where this one is.
  for (const edge of [0, 1] as const) {
    /** The way along the hook that a side looks which hangs from this edge: away from the thread's other edge. */
    const looks = Math.sign(at[3 * edge]! - at[3 * (1 - edge)]!);
    for (const next of [-1, 1] as const) {
      /** How much higher the edge is than the one beside it at each cross-section, and where that one is. Undefined where none is beside it. */
      const beside = Array.from({ length: sectionCount }, (_, k) => {
        const [own, there] = [2 * k + edge, u[2 * k]! + next / turns];
        if (there < 0 || there > 1) return undefined;
        const other = cornersAt(wrap, there).slice(3 * (1 - edge), 3 * (2 - edge));
        return Math.abs(other[0]! - at[3 * own]!) < BESIDE_MM ? { own, other, higher: offAxis(at, own) - offAxis(other, 0), u: Math.max(u[2 * k]!, there) } : undefined;
      });
      for (let k = 0; k + 1 < sectionCount; k++) {
        const ends = [beside[k], beside[k + 1]];
        if (!ends.some((end) => end && end.higher > HIGHER_MM) || ends.includes(undefined)) continue;
        const first = positions.length / 3;
        for (const end of ends) {
          const { own, other } = end!;
          const down = 1 - BELOW_MM / offAxis(other, 0);
          positions.push(at[3 * own]!, at[3 * own + 1]!, at[3 * own + 2]!, other[0]!, other[1]! * down, other[2]! * down);
          for (let corner = 0; corner < 2; corner++) normals.push(looks, 0, 0);
          along.push(end!.u, end!.u);
        }
        // Each half is turned so that its face looks where its normal does: where the higher edge comes down past the other the two halves go different ways round.
        for (const [a, b, c] of [[first, first + 1, first + 2], [first + 2, first + 1, first + 3]] as const) {
          const [y, z] = [1, 2].map((axis) => [b, c].map((corner) => positions[3 * corner + axis]! - positions[3 * a + axis]!)) as [number[], number[]];
          indices.push(...((y[0]! * z[1]! - z[0]! * y[1]!) * looks > 0 ? [a, b, c] : [a, c, b]));
        }
      }
    }
  }
  if (indices.length === 0) return undefined;
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), u: Float32Array.from(along), indices: Uint32Array.from(indices) };
}
