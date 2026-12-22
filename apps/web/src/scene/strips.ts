/**
 * Fibers as strips: from the geometry package's middle lines (its fibers.ts)
 * to the buffers a graphics card draws. Plain math on plain arrays, so it is
 * tested without a renderer. FiberMesh.ts draws them.
 *
 * A fiber is drawn as a strip along its middle line. A strip has no place of
 * its own across the line: its vertices at a point all lie on the line, and
 * the shader moves them apart, to either side as the camera sees it, so the
 * strip always faces the camera.
 *
 * A barbule's strip is flat, with two vertices at a point. A barb's has a
 * third, in the middle, which the shader brings nearer to the camera by the
 * barb's radius. So it is a ridge, four triangles for each piece between two
 * points. Barbs lie side by side and cross each other at small angles. Two
 * flat strips that do are each hidden from one point of their length on, as if
 * cut square across, and two ridges pass into each other as round fibers do.
 *
 * The barbs and their barbules go into one set of strips. Its pieces are the
 * quads: one between two points of a barbule, two between two points of a
 * barb. They are sorted from the thickest to the thinnest, because how a piece
 * is drawn follows from how wide its fiber is on screen (solidAt): one wide
 * enough to cover its pixels is solid, and a thinner one is faint. Zoomed in
 * or out, each kind is then one run of the indices, and every piece is in one
 * of the two and is drawn once.
 */
import type { FiberBundle } from "@hnyta/geometry";
import { rgbOf, type ColorRamp } from "./look";

/** Strips ready to draw: three vertices for each point of a barb, two for each of a barbule, and six indices for each piece. */
export interface Strips {
  readonly vertexCount: number;
  readonly pieceCount: number;
  /** 3 per vertex, millimetres: the point of the middle line. The vertices at a point all have the same. */
  readonly positions: Float32Array;
  /** 3 per vertex, unit length: the way the fiber goes there. */
  readonly ways: Float32Array;
  /** 3 per vertex: the fiber's radius there in millimetres, on which side of the middle line the vertex goes, -1 or 1, or 0 for one that stays in the middle, and 1 on a barb and 0 on a barbule. */
  readonly asides: Float32Array;
  /** 3 per vertex: the fiber's own colour there, already darkened by how deep it lies, in linear light. */
  readonly colors: Float32Array;
  /** 1 per vertex, 0 to 1: when it goes on (the geometry package's `u`). */
  readonly u: Float32Array;
  /** 6 per piece, the thickest piece first. */
  readonly indices: Uint32Array;
  /** 1 per piece, millimetres: the mean of its radii at its two ends. It never rises. */
  readonly mean_mm: Float32Array;
}

/** How much of its light a fiber at the very core of the bundle keeps. */
export const CORE_LIGHT = 0.4;

/** How much of its colour's light a barbule keeps: it is too thin to shine, and lies in the shadow of the barbs. */
export const BARBULE_LIGHT = 0.55;

/** Where the vertices at one point of a strip go: to either side of the middle line, and for a barb one in the middle. */
const RIDGE: readonly number[] = [-1, 0, 1];
const FLAT: readonly number[] = [-1, 1];

/** An sRGB byte as linear light, 0 to 1. */
const linear = (byte: number): number => {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** The colour a share of the way along a ramp, its colours evenly spaced, in linear light. */
export function rampAt(ramp: ColorRamp): (share: number) => readonly [red: number, green: number, blue: number] {
  const colors = ramp.map((hex) => rgbOf(hex).map(linear));
  const last = colors.length - 1;
  return (share) => {
    const at = Math.min(1, Math.max(0, share)) * last;
    const k = Math.min(Math.max(0, last - 1), Math.floor(at));
    const [from, to] = [colors[k]!, colors[Math.min(last, k + 1)]!];
    const part = at - k;
    return [from[0]! + (to[0]! - from[0]!) * part, from[1]! + (to[1]! - from[1]!) * part, from[2]! + (to[2]! - from[2]!) * part];
  };
}

/** The strips of a bundle's barbs and barbules, in the colours of their material's ramp. */
export function stripsOf({ barbs, barbules }: FiberBundle, ramp: ColorRamp): Strips {
  const sets = [
    { ...barbs, sides: RIDGE, quill: 1 },
    { ...barbules, sides: FLAT, quill: 0 },
  ];
  const vertexCount = sets.reduce((sum, { pointCount, sides }) => sum + pointCount * sides.length, 0);
  const pieceCount = sets.reduce((sum, { pointCount, fiberCount, sides }) => sum + (pointCount - fiberCount) * (sides.length - 1), 0);
  const positions = new Float32Array(3 * vertexCount);
  const ways = new Float32Array(3 * vertexCount);
  const asides = new Float32Array(3 * vertexCount);
  const colors = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  /** The first vertex of each piece, and the vertex beside it at the next point. */
  const firsts = new Uint32Array(pieceCount);
  const nexts = new Uint32Array(pieceCount);
  const colorAt = rampAt(ramp);
  let piece = 0;
  let v = 0;
  for (const { fiberCount, starts, positions: points, radii_mm, u: us, shade, depth, sides, quill } of sets) {
    const across = sides.length;
    for (let f = 0; f < fiberCount; f++) {
      const [first, last] = [starts[f]!, starts[f + 1]! - 1];
      for (let p = first; p <= last; p++) {
        // The way at a point is from the point before it to the one after.
        const [a, b] = [3 * Math.max(first, p - 1), 3 * Math.min(last, p + 1)];
        const [x, y, z] = [points[b]! - points[a]!, points[b + 1]! - points[a + 1]!, points[b + 2]! - points[a + 2]!];
        const long = Math.sqrt(x * x + y * y + z * z) || 1;
        const light = (1 - (1 - CORE_LIGHT) * depth[p]!) * (quill ? 1 : BARBULE_LIGHT);
        const [red, green, blue] = colorAt(shade[p]!);
        for (let s = 0; s < across; s++, v++) {
          positions[3 * v] = points[3 * p]!;
          positions[3 * v + 1] = points[3 * p + 1]!;
          positions[3 * v + 2] = points[3 * p + 2]!;
          ways[3 * v] = x / long;
          ways[3 * v + 1] = y / long;
          ways[3 * v + 2] = z / long;
          colors[3 * v] = red * light;
          colors[3 * v + 1] = green * light;
          colors[3 * v + 2] = blue * light;
          asides[3 * v] = radii_mm[p]!;
          asides[3 * v + 1] = sides[s]!;
          asides[3 * v + 2] = quill;
          u[v] = us[p]!;
          if (p < last && s < across - 1) {
            firsts[piece] = v;
            nexts[piece++] = v + across;
          }
        }
      }
    }
  }

  const radiusAt = (vertex: number): number => asides[3 * vertex]!;
  // Numbers alone sort several times faster than with a rule to compare by: how much thinner than the thickest a piece is, in millionths of a millimetre, and then which it is.
  const widest_mm = 2 * asides.reduce((most, value, i) => (i % 3 === 0 ? Math.max(most, value) : most), 0);
  const order = Float64Array.from(firsts, (a, q) => Math.round(1e6 * (widest_mm - radiusAt(a) - radiusAt(nexts[q]!))) * pieceCount + q).sort();
  const pieces = Uint32Array.from(order, (value) => value % pieceCount);
  const indices = new Uint32Array(6 * pieceCount);
  const mean_mm = new Float32Array(pieceCount);
  for (let k = 0; k < pieceCount; k++) {
    const [a, b] = [firsts[pieces[k]!]!, nexts[pieces[k]!]!];
    indices[6 * k] = a;
    indices[6 * k + 1] = a + 1;
    indices[6 * k + 2] = b;
    indices[6 * k + 3] = a + 1;
    indices[6 * k + 4] = b + 1;
    indices[6 * k + 5] = b;
    mean_mm[k] = (radiusAt(a) + radiusAt(b)) / 2;
  }
  return { vertexCount, pieceCount, positions, ways, asides, colors, u, indices, mean_mm };
}

/**
 * How many of the pieces are drawn solid, seen so that a millimetre is so many
 * pixels wide: those that are a pixel wide or more, on the mean, are the first
 * so many. The rest are faint.
 *
 * The pieces of one set are not all as far from the camera, and a piece is
 * thinner at one end than at the other. So one near the limit can be a pixel
 * wide at one place and not at another. It is still drawn as the one kind
 * (FiberMesh.ts), and not as both: that would draw up to twice as many
 * triangles just where the view is close enough to show the most of them.
 */
export function solidAt({ pieceCount, mean_mm }: Strips, pixelsPerMm: number): number {
  let [lo, hi] = [0, pieceCount];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (2 * mean_mm[mid]! * pixelsPerMm < 1) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
