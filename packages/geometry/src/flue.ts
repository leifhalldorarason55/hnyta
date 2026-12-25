/**
 * The herl of a herl_wrap: a few herls wound side by side round the body shell
 * (shell.ts), and the flue that stands out of them. A herl is one long fiber
 * of a peacock's feather. Its middle is the quill, and the flue is its
 * barbules, long, fine and close together. The shell is the solid under them
 * and the surface later steps lie on, and is not changed by them.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - H1. The rope. `strands` is how many herls are wound at once, side by side
 *   and evenly spaced round the armature, the first of them starting on top.
 *   A step that does not say has DEFAULT_STRANDS. More than MAX_STRANDS are
 *   drawn as that many.
 * - H2. The way it goes. Every herl goes round `turns` times, the way
 *   `direction` says, as a fiber does (winding.ts, A2), at an even pace along
 *   the axis from `from` to `to`. A point's `u` is the shell's `u` at the point's own place, so herl
 *   and shell can be cut at one place.
 * - H3. The quill. `strandRadius_mm` is its radius. The shell's radius is the
 *   body's outer radius without the flue (shell.ts, S2), so the quills lie in
 *   its surface: QUILL_SUNK of their radius is between their middle and the
 *   shell. On the Pheasant Tail Nymph they show 0.012 mm of their 0.24, and
 *   the flue hides the most of that.
 * - H4. The flue. `flueLength_mm` is how long a barbule is on the feather.
 *   Wound, each turn lies on the flue of the one before, and only the outer
 *   part of a barbule stands free: from FLUE_FREE[0] to [1] of its length
 *   before it bends, more often little than much. On the nymph, whose herl
 *   has 1.2 mm of flue, what stands free is 0.09 to 0.79 mm long. Half of it
 *   ends within 0.15 mm of the shell, one in ten goes further than 0.28, and
 *   the furthest about 0.67, each as the nearest distance from a barbule's
 *   tip to the shell's outline.
 *   FLUE_PER_MM stand on each millimetre of each side of a quill. A real herl
 *   has more, and finer: these are as many as can be told apart.
 * - H5. The tufts. Flue does not stand like a brush. What is near each other
 *   on one side of a quill is a tuft, TUFT_MM long. It leans one way, as far
 *   over to its side as that tuft does, and runs together toward its tip. One
 *   tuft is long and the next is short, so the body's outline is ragged. It
 *   stands out from the body's own slope and not from the axis, so at the two
 *   ends, where the body goes down, the flue leans out over what is there.
 * - H6. The colour. The herl's ramp begins with the colour it has at a glance,
 *   and goes on to those it turns to in the light. So the quills are at the
 *   ramp's first colour, and so is most of the flue. In a few tufts it goes up
 *   to 0.4 of the way along. `iridescence`, how much the colour moves along the
 *   ramp with the angle it is seen from, is for whoever draws it: it changes
 *   with the eye, and nothing here does. `depth` is 1 for a quill and at a
 *   barbule's foot, and 0 at its tip.
 *
 * - H7. Twisted up with a loop of the thread (`twistWithThread`). The herls go
 *   round as one rope and not side by side, all at one place round the body. Its
 *   turns lie level beside each other, the first and the last against the body's
 *   edges, and it goes over to the next as it comes over the top, within
 *   ROPE_STEPS of a turn: drawn as an even screw it left a bare corner at either
 *   end, as wide as the way from one turn to the next. Round its middle the herls
 *   go ROPE_TWISTS times in each turn of the body, evenly spaced, as far to either
 *   side as ROPE_ASIDE of the way from one turn to the next. That is no whole
 *   number, so the herls of one turn lie where the next one has gaps. They go
 *   in and out by ROPE_DEEP of the quill's radius: no quill is further out than
 *   one wound by itself, and none lies past the body's edge. A herl goes a longer
 *   way in a rope, and what flue is between the herls does not show, so
 *   ROPE_FLUE of what they have is made. A point's `u` is how far the rope is
 *   wound there, and not its own place (H2): the rope is cut across at one place
 *   where it is wound to. The thread in it is under the flue at any size a fly is
 *   looked at, so it is not made. The thread that binds the herls goes along the
 *   whole body then, and most quills lie partly in it: their flue covers it, and
 *   none of it was seen between them. All of these numbers are guesses.
 *
 * None of the flue goes into the shell, or into what is beside it. On the body
 * before it the flue lies, and against a bead it bends up.
 *
 * A LARGE STEP IS THINNED
 * One step makes at most MAX_QUILL_SEGMENTS pieces of quill, with fewer herls
 * where it would need more, or one herl if even that needs more. Its flue is
 * thinned evenly to MAX_BARBULES (fibers.ts). A step the shell accepts is never
 * refused for its herl.
 */
import type { Material } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { barbulesOn, goingRound, roomFor, write, writeCombined, type BarbulePlace, type BarbulePose, type FiberBand, type FiberBundle } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { clearOfWalls, WALL_MM } from "./surface";
import { sinCos } from "./trig";
import { smooth } from "./vec3";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { addScaled, normalize, type Vec3 } from "./vec3";

/** A material whose herl this file can wind. */
export type HerlMaterial = Extract<Material, { kind: "herl" }>;

/** How many herls are wound at once in a step that does not say (H1), and the most that are drawn. */
export const DEFAULT_STRANDS = 3;
export const MAX_STRANDS = 12;

/** How many barbules of the flue stand free on each millimetre of each side of a quill (H4). */
export const FLUE_PER_MM = 37;

/** The shortest and the longest part of a barbule that stands free, as a share of the flue's length (H4). */
export const FLUE_FREE: readonly [shortest: number, longest: number] = [0.14, 0.7];

/** A barbule's radius at its root, in millimetres, and at its tip as a share of that. Flue is a little coarser to look at than a pheasant tail's (fibers.ts, F3). */
export const FLUE_RADIUS_MM = 0.016;
export const FLUE_TIP = 0.35;

/** The most pieces of quill one step makes. */
export const MAX_QUILL_SEGMENTS = 12_000;

/** How deep in the shell a quill's middle lies, as a share of its radius (H3). */
const QUILL_SUNK = 0.9;

/** How often a rope turns on itself in one turn round the body, how far its herls go to either side of its middle, as a share of the way from one turn to the next, and how far in, as a share of their radius (H7). */
export const ROPE_TWISTS = 2.5;
const ROPE_ASIDE = 0.32;
const ROPE_DEEP = 0.35;

/** Over how much of a turn it goes on from one turn to the next (H7). */
const ROPE_STEPS = 0.4;

/** How much of a herl's flue is made in a rope (H7). */
const ROPE_FLUE = 0.93;

/** Where the middle of a rope is after so many of a body's turns, in turns from where the body starts (H7): half a turn in at either end, level all the way round, and over to the next turn as it comes over the top. */
export function ropeMiddle(gone: number, turns: number): number {
  const steps = Math.ceil(turns) - 1;
  const edge = Math.min(0.5, turns / 2);
  let middle = edge;
  for (let k = 1; k <= steps; k++) middle += (smooth((gone - k) / ROPE_STEPS + 0.5) * (turns - 2 * edge)) / steps;
  return middle;
}

/** Pieces in one turn of a quill. */
const PIECES_PER_TURN = 32;

/** How long a tuft is along its quill, and how much nearer to each other its barbules are at their tips: they meet that far out from it, in millimetres (H5). */
const TUFT_MM = 0.17;
const MEETS_MM = 0.3;

/** How far a tuft leans over to its own side for each part it stands out, least and most, and how far each barbule may lean besides (H5). */
const LEANS: readonly [least: number, most: number] = [0.05, 1.1];
const LEANS_BY = 0.5;

/** How far a tuft leans along its quill either way, and each barbule besides. */
const SWEEPS = 0.8;
const SWEEPS_BY = 0.25;

/** How far a barbule bends along its quill at its tip, and toward the body, as a share of its length: at most. */
const CURLS = 0.25;
const DROOPS = 0.1;

/** How freely a barbule bends aside, beside those of a wound fiber (fibers.ts). */
const LOOSE = 0.5;

/** How full the shortest tuft is, beside the longest. */
const LEAST_FULL = 0.15;

/** How far up the ramp a tuft may be, and each barbule besides (H6). */
const GLINTS = 0.3;
const GLINTS_BY = 0.1;

/** How far to either side of a place the body's slope is looked at, in millimetres. */
const SLOPE_MM = 0.12;

/** The streams of random numbers a herl draws from. */
const TUFTS = 1_000_000;
const BARBULES = 2_000_000;

const TWO_PI = 2 * Math.PI;

/** What the herl needs to know of the shell it lies on. */
export interface Rope {
  /** The shell's two stations as built, in the order the step gives them. */
  readonly from: number;
  readonly to: number;
  readonly turns: number;
  readonly strands: number;
  /** Which way round it goes (surface.ts, senseOf). */
  readonly sense: 1 | -1;
  /** The surface the shell leaves. Between the two stations it is the shell's own outline. */
  readonly over: RadiusProfile;
  /** Whether the herls are twisted up with a loop of thread (H7), and not wound side by side. */
  readonly twisted?: boolean;
}

/** One tuft of the flue: five random numbers for all its barbules, and where its middle is along its quill. */
interface Tuft {
  readonly number: number;
  readonly middle_mm: number;
  readonly leans: number;
  readonly sweeps: number;
  readonly long: number;
  readonly glints: number;
  readonly curls: number;
}

/** How many pieces of quill one herl is cut into. */
const piecesOf = (turns: number): number => Math.ceil(PIECES_PER_TURN * turns);

/** The herls that are wound at once (H1), each in the one colour of its quill (H6). */
export const bandOf = ({ turns, strands }: Pick<Rope, "turns" | "strands">, material: HerlMaterial): FiberBand => ({
  count: Math.max(1, Math.min(strands, MAX_STRANDS, Math.floor(MAX_QUILL_SEGMENTS / piecesOf(turns)))),
  radius_mm: material.strandRadius_mm,
  along: [0, 1],
  shaded: false,
});

/** The herl wound on a shell. The shell's step is already checked, and so is the material. */
export function woundHerl({ from, to, turns, strands, sense, over, twisted = false }: Rope, geometry: ArmatureGeometry, material: HerlMaterial, seed: number): FiberBundle {
  const zone_mm = geometry.tyingZone.length_mm;
  const { count, radius_mm } = bandOf({ turns, strands }, material);
  const pieces = piecesOf(turns);
  const barbs = roomFor(count, pieces + 1);
  for (let j = 0, p = 0; j < count; j++) {
    for (let k = 0; k <= pieces; k++, p++) {
      const share = k / pieces;
      // H7: how far round the rope's middle this one is, as how far out and how far aside of it.
      const [up, aside] = twisted ? sinCos(TWO_PI * (ROPE_TWISTS * share * turns + j / count)) : [1, 0];
      const beside = share === 1 ? to : from + (to - from) * share;
      const station = twisted ? from + ((to - from) * (ropeMiddle(share * turns, turns) + aside * ROPE_ASIDE)) / turns : beside;
      const [s, c] = sinCos(TWO_PI * (share * turns + (twisted ? 0 : j / count)));
      const shell_mm = profileRadiusAt(over, station);
      // A quill thicker than what it is wound on lies half way in.
      const out_mm = Math.max(shell_mm - (QUILL_SUNK + (1 - up) * ROPE_DEEP) * radius_mm, shell_mm / 2);
      barbs.positions[3 * p] = station * zone_mm;
      barbs.positions[3 * p + 1] = out_mm * c;
      barbs.positions[3 * p + 2] = out_mm * s;
      barbs.radii_mm[p] = radius_mm;
      barbs.u[p] = share;
      barbs.along[p] = share;
      barbs.shade[p] = 0;
      barbs.depth[p] = 1;
    }
  }

  const [shortest, longest] = FLUE_FREE;
  const kind = { perMm: twisted ? ROPE_FLUE * FLUE_PER_MM : FLUE_PER_MM, length_mm: [shortest * material.flueLength_mm, longest * material.flueLength_mm], radius_mm: FLUE_RADIUS_MM, tip: FLUE_TIP, loose: LOOSE, darker: 0 } as const;
  const flue: Flue = { over, zone_mm, front_mm: Math.min(from, to) * zone_mm, rear_mm: Math.max(from, to) * zone_mm, seed, tufts: [] };
  return goingRound(sense, { barbs, barbules: barbulesOn(barbs, kind, 0, childSeed(seed, BARBULES), flue, standsInTuft, bentOut) });
}

/** What the barbules of the flue need to know: the body they stand on, which is the surface with it and where it begins and ends along the zone, and their tufts. */
interface Flue {
  readonly over: RadiusProfile;
  readonly zone_mm: number;
  readonly front_mm: number;
  readonly rear_mm: number;
  readonly seed: number;
  /** The tuft each side of each quill is at. Its barbules come in order, so the last one made is all there is to keep. */
  readonly tufts: Tuft[];
}

/** The tuft at a place on one side of a quill, a row of them. Its random numbers are its own. */
function tuftAt({ seed, tufts }: Flue, row: number, gone_mm: number): Tuft {
  // The rows' tufts do not begin side by side.
  const number = Math.floor(gone_mm / TUFT_MM + 0.37 * row);
  const kept = tufts[row];
  if (kept?.number === number) return kept;
  const random = randomFrom(childSeed(childSeed(seed, TUFTS + row), number));
  const tuft = { number, middle_mm: (number + 0.5 - 0.37 * row) * TUFT_MM, leans: random(), sweeps: random(), long: random(), glints: random(), curls: random() };
  tufts[row] = tuft;
  return tuft;
}

/** How steeply a body rises at a place along the zone. */
function slopeAt({ over, zone_mm }: Flue, x_mm: number): number {
  const before = Math.max(0, (x_mm - SLOPE_MM) / zone_mm);
  const after = Math.min(1, (x_mm + SLOPE_MM) / zone_mm);
  return (profileRadiusAt(over, after) - profileRadiusAt(over, before)) / ((after - before) * zone_mm);
}

/** Stands a barbule on its quill, with its tuft (H4 to H6). */
function standsInTuft(flue: Flue, { fiber, at, tangent: t, side, gone_mm }: BarbulePlace, random: () => number, pose: BarbulePose): boolean {
  const tuft = tuftAt(flue, 2 * fiber + (side > 0 ? 1 : 0), gone_mm);
  const off = Math.sqrt(at[1] * at[1] + at[2] * at[2]);
  const { out, way, bend } = pose;
  out[0] = 0;
  out[1] = at[1] / off;
  out[2] = at[2] / off;
  const leans = side * (LEANS[0] + (LEANS[1] - LEANS[0]) * tuft.leans) + LEANS_BY * (random() - 0.5) - slopeAt(flue, at[0]);
  const sweeps = SWEEPS * (2 * tuft.sweeps - 1) + SWEEPS_BY * (random() - 0.5) - (gone_mm - tuft.middle_mm) / MEETS_MM;
  const curls = CURLS * (2 * tuft.curls - 1);
  write(way, normalize(addScaled([leans, out[1], out[2]], t, sweeps)));
  writeCombined(bend, t, curls, out, -DROOPS);
  pose.full = LEAST_FULL + (1 - LEAST_FULL) * tuft.long * tuft.long;
  pose.shade = GLINTS * tuft.glints * tuft.glints * tuft.glints * tuft.glints + GLINTS_BY * random();
  return true;
}

/** Moves the points of a barbule out of the body, and out of what is beside it. */
function bentOut({ over, zone_mm, front_mm, rear_mm }: Flue, points: Float64Array): void {
  const step_mm = zone_mm / (over.radii_mm.length - 1) / 4;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i]!;
    const y = points[i + 1]!;
    const z = points[i + 2]!;
    if (x < 0 || x > zone_mm) continue;
    const off = Math.sqrt(y * y + z * z);
    let at = x;
    let floor_mm = profileRadiusAt(over, at / zone_mm);
    // Past an end of the shell, what stands far over the flue is a wall. The flue bends up against it, and does not lie over it, nor go through its edge to a place over it.
    const away = at < front_mm ? -1 : at > rear_mm ? 1 : 0;
    if (away !== 0) {
      const end_mm = away < 0 ? front_mm : rear_mm;
      while (at !== end_mm && floor_mm > off + WALL_MM) {
        at = away < 0 ? Math.min(end_mm, at + step_mm) : Math.max(end_mm, at - step_mm);
        floor_mm = profileRadiusAt(over, at / zone_mm);
      }
      // The piece comes from the point before, which is out already. Its foot has none.
      const before: Vec3 = i === 0 ? [x, y, z] : [points[i - 3]!, points[i - 2]!, points[i - 1]!];
      at = clearOfWalls(over, zone_mm, end_mm, before, [at, y, z], away);
      floor_mm = profileRadiusAt(over, at / zone_mm);
    }
    if (at === x && !(off < floor_mm)) continue;
    const to = off < floor_mm ? floor_mm / off : 1;
    points[i] = at;
    points[i + 1] = y * to;
    points[i + 2] = z * to;
  }
}
