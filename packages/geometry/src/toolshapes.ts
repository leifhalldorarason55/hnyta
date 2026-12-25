/**
 * The shapes of the tier's tools: half a pair of scissors, a needle and a bobbin
 * holder with its spool. Each is made here from a few numbers and copies no maker's
 * outline. They are plain data, as every other shape is, and they are the same for
 * every fly.
 *
 * HOW A TOOL IS MADE (the sizes are our own, chosen to look like the thing)
 * - T1. True millimetres. Whoever draws a tool makes it as large as TOOL_SIZE
 *   says (cuts.ts).
 * - T2. The end that works is at the origin, and the tool lies along +X from there,
 *   toward the hand. So it is put in its place by where that end is and which way
 *   the tool lies.
 * - T3. One mesh for each, so that it is one draw call. What a part is made of
 *   (TOOL_PARTS) is told vertex by vertex, and whoever draws it gives that its
 *   colour.
 * - T4. The scissors are two of the same half. A half turns on its pin, PIN_MM behind
 *   the tips. The one here has the back of its blade on the side of +Y and its flat
 *   side at Z = 0, where it meets the other. That one is the same turned half round
 *   about X. Its blade is what a cut is made clear of (cuts.ts, BLADE).
 * - T5. The bobbin's working end is the mouth of its tube, where the thread comes
 *   out, with the middle of the hole at the origin. The hole is closed a little way
 *   in, by something dark. Behind the tube come the block that holds it, two legs
 *   and the spool between them, in the plane of X and Y. Mostly the tube alone is in
 *   the picture. Its radius is what the thread leans out of a hook's way by, and what
 *   the bobbin goes round clear of the hook with (inhand.ts, bobbin.ts).
 */
import { BLADE, BLADE_CORNERS, TOOL_SIZE } from "./cuts";
import { sinCos } from "./trig";
import { cross, normalize, sub, type Vec3 } from "./vec3";

/** What the parts of the tools are made of. "thread" is what is on the bobbin's spool. */
export const TOOL_PARTS = ["steel", "grip", "screw", "dark", "thread"] as const;
export type ToolPart = (typeof TOOL_PARTS)[number];

/** A tool, or a half of one. */
export interface ToolShape {
  readonly vertexCount: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** For each vertex the number of its part in TOOL_PARTS. */
  readonly parts: Uint8Array;
  readonly indices: Uint32Array;
}

/** How far behind their tips the two halves of the scissors turn on each other, in true millimetres. */
export const PIN_MM = BLADE[BLADE.length - 1]![0];

/** The rest of a half behind the pin, in the blade's own numbers: its shank, out to the loop for the finger. */
const SHANK: typeof BLADE = [
  [32, 2, 1.7, -4],
  [42, -1.2, 1.9, -5.4],
  [55, -3.6, 1.9, -7.4],
  [66, -4.6, 1.9, -8.2],
];
/** How thick a blade is at its cutting edge, as a share of its thickness. */
const EDGE_THICK = 0.12;
/** The loop for the finger: where its middle is, how large it is round, and how thick. */
const LOOP = { along_mm: 76, out_mm: -11.5, up_mm: 0.9, round_mm: 10.5, thick_mm: 1.9 } as const;
const LOOP_SIDES = { round: 26, thick: 8 } as const;
/** The head of the screw that is the pin. */
const SCREW = { radius_mm: 1.6, from_mm: 1.3, to_mm: 1.8 } as const;
const SCREW_SIDES = 14;

/** The needle, and the handle it is in: how thick each is, so far from the point. */
const NEEDLE: readonly (readonly [along_mm: number, radius_mm: number])[] = [[0, 0], [0.1, 0.04], [1.2, 0.12], [5, 0.3], [14, 0.5], [55, 0.5], [55, 0]];
const HANDLE: readonly (readonly [along_mm: number, radius_mm: number])[] = [[54, 0], [54, 2], [62, 4.4], [90, 3.8], [128, 4.6], [135, 3.6], [135, 0]];
const NEEDLE_SIDES = 14;
const HANDLE_SIDES = 16;

/** The bobbin's tube, its hole and the block it is held by: how thick each is, so far from the mouth. The hole goes in to where it is closed. */
const TUBE = { radius_mm: 1.2, hole_mm: 0.5, lip_mm: 0.3, long_mm: 28, closed_mm: 0.36 } as const;
const HOLE: readonly (readonly [along_mm: number, radius_mm: number])[] = [[TUBE.closed_mm, 0], [TUBE.closed_mm, TUBE.hole_mm]];
const TUBE_ROWS: readonly (readonly [along_mm: number, radius_mm: number])[] = [[TUBE.closed_mm, TUBE.hole_mm], [TUBE.lip_mm, TUBE.hole_mm], [0.075, 0.59], [0, 0.8], [0.06, 1.08], [TUBE.lip_mm, TUBE.radius_mm], [TUBE.long_mm, TUBE.radius_mm]];
const BLOCK: readonly (readonly [along_mm: number, radius_mm: number])[] = [[TUBE.long_mm, TUBE.radius_mm], [TUBE.long_mm, 1.56], [31.5, 5], [38, 5], [38, 0]];
const TUBE_SIDES = 20;
/** One of its legs, from inside the block out and on to the spool: how far along and how far aside its middle is. The other is its mirror image. */
const LEG: readonly (readonly [along_mm: number, aside_mm: number])[] = [[36, 1.75], [38.5, 5], [42, 9.6], [47, 13.6], [54, 16.2], [63, 17], [80, 17], [85.5, 16.6], [88, 14.6]];
const LEG_THICK_MM = 0.8;
const LEG_SIDES = 6;
/** Its spool, across between the legs: how far along its middle is, how wide and how thick the thread on it is, and its two rims. */
const SPOOL = { along_mm: 88, half_mm: 12.9, thread_mm: 10.5, rim_mm: 12.5, rim: [12.75, 14.85] } as const;

/** The radius of the bobbin's tube as it is drawn, and how long that is, in millimetres. */
export const TUBE_RADIUS_MM = TUBE.radius_mm * TOOL_SIZE;
export const TUBE_LONG_MM = TUBE.long_mm * TOOL_SIZE;

/** A shape while it is made. */
interface Making {
  readonly positions: number[];
  readonly normals: number[];
  readonly parts: number[];
  readonly indices: number[];
}

function vertex({ positions, normals, parts }: Making, at: Vec3, normal: Vec3, part: ToolPart): number {
  positions.push(...at);
  normals.push(...normal);
  return parts.push(TOOL_PARTS.indexOf(part)) - 1;
}

/** Adds a flat face with so many corners, which go round to the left as one looks at it. */
function addFace(making: Making, corners: readonly Vec3[], part: ToolPart): void {
  const normal = normalize(cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!)));
  const [first, ...others] = corners.map((at) => vertex(making, at, normal, part));
  for (let k = 0; k + 1 < others.length; k++) making.indices.push(first!, others[k]!, others[k + 1]!);
}

/** Adds what is as round everywhere as `rows` say: how far along it, and how thick there. `turn` puts a place of it, along and across, where it goes. */
function addRound(making: Making, rows: readonly (readonly [along: number, radius: number])[], sides: number, part: ToolPart, turn: (along: number, y: number, z: number) => Vec3): void {
  /** The way straight out from each stretch of the outline, along and across, and then from each row, halfway between those beside it. */
  const outs = rows.slice(1).map(([along, radius], k): Vec3 => normalize([rows[k]![1] - radius, along - rows[k]![0], 0]));
  const rings = rows.map(([along, radius], k) => {
    const [before, after] = [outs[Math.max(0, k - 1)]!, outs[Math.min(outs.length - 1, k)]!];
    const [lean, out] = normalize([before[0] + after[0], before[1] + after[1], 0]);
    return Array.from({ length: sides + 1 }, (_, j) => {
      const [s, c] = sinCos((2 * Math.PI * j) / sides);
      return vertex(making, turn(along, radius * c, radius * s), turnedOnly(turn, lean, out * c, out * s), part);
    });
  });
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let j = 0; j < sides; j++) {
      const [a, b, c, d] = [rings[k]![j]!, rings[k]![j + 1]!, rings[k + 1]![j]!, rings[k + 1]![j + 1]!];
      // Where it runs out to a point there is one triangle for each side, and not two.
      if (rows[k]![1] > 0) making.indices.push(a, b, c);
      if (rows[k + 1]![1] > 0) making.indices.push(b, d, c);
    }
  }
}

/** A way, turned as `turn` turns a place and not moved. */
const turnedOnly = (turn: (along: number, y: number, z: number) => Vec3, along: number, y: number, z: number): Vec3 => sub(turn(along, y, z), turn(0, 0, 0));

const shapeOf = ({ positions, normals, parts, indices }: Making): ToolShape => ({
  vertexCount: parts.length,
  positions: Float32Array.from(positions),
  normals: Float32Array.from(normals),
  parts: Uint8Array.from(parts),
  indices: Uint32Array.from(indices),
});

/** Half a pair of scissors (T4). */
export function scissorHalf(): ToolShape {
  const making: Making = { positions: [], normals: [], parts: [], indices: [] };
  // The corners of its section go round to the left as one looks along it from the tip, from the edge up the flat side to the back and home over the ridge.
  const sections = [...BLADE, ...SHANK].map(([along, back, thick, edge]): readonly Vec3[] => {
    // From the pin on a half is wide to its other side, and its ridge goes there with it.
    const from = along < PIN_MM ? 0 : edge;
    return [[along, edge, 0], ...BLADE_CORNERS.map(([out, up]): Vec3 => [along, from + out * (back - from), up * thick]), [along, edge, EDGE_THICK * thick]];
  });
  for (let k = 0; k + 1 < sections.length; k++) {
    const [here, next] = [sections[k]!, sections[k + 1]!];
    here.forEach((corner, c) => {
      const beside = (c + 1) % here.length;
      // Four corners that need not lie in one plane: two triangles.
      addFace(making, [corner, here[beside]!, next[c]!], "steel");
      addFace(making, [here[beside]!, next[beside]!, next[c]!], "steel");
    });
  }
  addFace(making, [...sections[0]!].reverse(), "steel");
  addFace(making, sections[sections.length - 1]!, "steel");

  const { along_mm, out_mm, up_mm, round_mm, thick_mm } = LOOP;
  const rings = Array.from({ length: LOOP_SIDES.round }, (_, i) => {
    const [s, c] = sinCos((2 * Math.PI * i) / LOOP_SIDES.round);
    return Array.from({ length: LOOP_SIDES.thick }, (_, j) => {
      const [up, out] = sinCos((2 * Math.PI * j) / LOOP_SIDES.thick);
      const far_mm = round_mm + thick_mm * out;
      return vertex(making, [along_mm + far_mm * c, out_mm + far_mm * s, up_mm + thick_mm * up], [out * c, out * s, up], "grip");
    });
  });
  rings.forEach((ring, i) => {
    const next = rings[(i + 1) % rings.length]!;
    ring.forEach((at, j) => {
      const beside = (j + 1) % ring.length;
      making.indices.push(at, next[j]!, ring[beside]!, ring[beside]!, next[j]!, next[beside]!);
    });
  });
  const { radius_mm, from_mm, to_mm } = SCREW;
  addRound(making, [[from_mm, 0], [from_mm, radius_mm], [to_mm, radius_mm], [to_mm, 0]], SCREW_SIDES, "screw", (along, y, z) => [PIN_MM + y, z, along]);
  return shapeOf(making);
}

/** A needle in its handle, as a tier has one to put a drop of cement on with. */
export function needleShape(): ToolShape {
  const making: Making = { positions: [], normals: [], parts: [], indices: [] };
  addRound(making, NEEDLE, NEEDLE_SIDES, "steel", (along, y, z) => [along, y, z]);
  addRound(making, HANDLE, HANDLE_SIDES, "grip", (along, y, z) => [along, y, z]);
  return shapeOf(making);
}

/** Adds a round wire through places in the plane of X and Y, closed at both ends. */
function addWire(making: Making, line: readonly (readonly [x: number, y: number])[], radius_mm: number, sides: number, part: ToolPart): void {
  const ways = line.map((_, k): Vec3 => {
    const [before, after] = [line[Math.max(0, k - 1)]!, line[Math.min(line.length - 1, k + 1)]!];
    return normalize([after[0] - before[0], after[1] - before[1], 0]);
  });
  const rings = line.map(([x, y], k): readonly (readonly [at: Vec3, out: Vec3])[] =>
    Array.from({ length: sides }, (_, j) => {
      const [s, c] = sinCos((2 * Math.PI * j) / sides);
      const out: Vec3 = [-ways[k]![1] * c, ways[k]![0] * c, s];
      return [[x + radius_mm * out[0], y + radius_mm * out[1], radius_mm * s], out];
    }),
  );
  const numbers = rings.map((ring) => ring.map(([at, out]) => vertex(making, at, out, part)));
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let j = 0; j < sides; j++) {
      const beside = (j + 1) % sides;
      const [a, b, c, d] = [numbers[k]![j]!, numbers[k]![beside]!, numbers[k + 1]![j]!, numbers[k + 1]![beside]!];
      making.indices.push(a, b, c, b, d, c);
    }
  }
  const [first, last] = [rings[0]!, rings[rings.length - 1]!].map((ring) => ring.map(([at]) => at)) as [Vec3[], Vec3[]];
  addFace(making, [...first].reverse(), part);
  addFace(making, last, part);
}

/** A bobbin holder with its spool, that the thread comes out of (T5). */
export function bobbinShape(): ToolShape {
  const making: Making = { positions: [], normals: [], parts: [], indices: [] };
  const straight = (along: number, y: number, z: number): Vec3 => [along, y, z];
  addRound(making, HOLE, TUBE_SIDES, "dark", straight);
  addRound(making, TUBE_ROWS, TUBE_SIDES, "steel", straight);
  addRound(making, BLOCK, TUBE_SIDES, "grip", straight);
  for (const side of [1, -1]) addWire(making, LEG.map(([along, aside]) => [along, side * aside] as const), LEG_THICK_MM, LEG_SIDES, "screw");
  const { along_mm, half_mm, thread_mm, rim_mm, rim } = SPOOL;
  const across = (along: number, y: number, z: number): Vec3 => [along_mm - y, along, z];
  /** A flat drum round the spool's own axis, from one place along that to another. */
  const addDrum = (from_mm: number, to_mm: number, radius_mm: number, part: ToolPart): void => addRound(making, [[from_mm, 0], [from_mm, radius_mm], [to_mm, radius_mm], [to_mm, 0]], TUBE_SIDES, part, across);
  addDrum(-half_mm, half_mm, thread_mm, "thread");
  addDrum(rim[0], rim[1], rim_mm, "dark");
  addDrum(-rim[1], -rim[0], rim_mm, "dark");
  return shapeOf(making);
}
