/**
 * The two ends of a wire that is still being wound. Plain math on the coil's
 * own buffers, so it is tested without a renderer.
 *
 * The coil the geometry package builds is a closed tube, but its two caps come
 * last in its triangles, and until the whole coil is drawn they are not. The
 * shader cuts the tube where the winding has got to, and leaves it open there
 * too. An open tube shows what is behind it through its end, and the start of
 * the nymph's lead faces the tier. So while a coil is wound its two ends are
 * drawn by themselves: a flat disc at the start, which stays, and one at the
 * cut, which goes along with it.
 */
import type { WireGeometry } from "@hnyta/geometry";
import { segmentsFor } from "../play";

/** Two flat discs, each of as many vertices as the wire has sides: the start's first, then the cut's. */
export interface WireEnds {
  /** 3 per vertex, millimetres, in the coil's own coordinates. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length: back along the wire at the start, and on along it at the cut. */
  readonly normals: Float32Array;
  /** Triangles, counter-clockwise when seen from outside the wire. */
  readonly indices: Uint32Array;
}

/** The ends of a coil: its own first cap, copied, and a disc for the cut, which cutTo has to put in its place. */
export function endsOf(coil: WireGeometry): WireEnds {
  const { sides, sectionCount } = coil;
  const positions = new Float32Array(6 * sides);
  const normals = new Float32Array(6 * sides);
  const cap = 3 * sides * sectionCount;
  positions.set(coil.positions.subarray(cap, cap + 3 * sides));
  normals.set(coil.normals.subarray(cap, cap + 3 * sides));
  const indices: number[] = [];
  for (let j = 1; j < sides - 1; j++) indices.push(0, j + 1, j);
  for (let j = 1; j < sides - 1; j++) indices.push(sides, sides + j, sides + j + 1);
  return { positions, normals, indices: Uint32Array.from(indices) };
}

/**
 * Puts the second disc where the coil is cut when it is wound this far, from 0
 * to 1. The shader cuts each side of the tube in a straight line between two
 * cross-sections, where `u` reaches the share, so the disc's vertices are the
 * points as far along those lines. It faces the way the wire goes on.
 */
export function cutTo(ends: WireEnds, coil: WireGeometry, share: number): void {
  const { sides, u } = coil;
  const next = Math.max(1, segmentsFor(u, coil.sectionCount, share, sides));
  const [u0, u1] = [u[sides * (next - 1)]!, u[sides * next]!];
  const along = u1 > u0 ? Math.min(1, Math.max(0, (share - u0) / (u1 - u0))) : 1;
  const [before, after, disc] = [3 * sides * (next - 1), 3 * sides * next, 3 * sides];
  const { positions, normals } = ends;
  for (let i = 0; i < 3 * sides; i++) {
    const from = coil.positions[before + i]!;
    positions[disc + i] = from + (coil.positions[after + i]! - from) * along;
  }
  // The disc's area as a vector, from its edge: its vertices go counter-clockwise seen from ahead, so it points on along the wire.
  const at = (j: number, k: number) => positions[disc + 3 * (j % sides) + k]! - positions[disc + k]!;
  const facing = [0, 0, 0];
  for (let j = 1; j < sides - 1; j++) {
    for (let k = 0; k < 3; k++) facing[k]! += at(j, (k + 1) % 3) * at(j + 1, (k + 2) % 3) - at(j, (k + 2) % 3) * at(j + 1, (k + 1) % 3);
  }
  const length = Math.hypot(facing[0]!, facing[1]!, facing[2]!);
  for (let j = 0; j < sides; j++) for (let k = 0; k < 3; k++) normals[disc + 3 * j + k] = facing[k]! / length;
}
