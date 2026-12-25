/**
 * The free end of a wound body: the rest of the fibers or herls it is wound
 * with, from where they leave the body's front to where they are cut. It hangs
 * by the tie-in (hold.ts) until it is taken up, goes round the armature once a
 * turn while the body grows out of it, goes under the turns that tie the body
 * off (tieoff.ts), and is trimmed there. It is on no finished fly, and no later
 * step lies on it. It is only there to be shown while its step goes on.
 *
 * `strandOf` works out once what does not change, as plain data. `strandAt`
 * gives the fibers in any pose, and depends on nothing but the two.
 *
 * A POSE
 * `take` is how far it is taken up, `wound` how many turns of the body are on,
 * `tie` how much of the tie-off is, and `trim` how far the trimmed end is gone.
 * All but `wound` go from 0 to 1. They come one after another: a pose with one
 * of them above 0 has those before it at their ends.
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operation
 * implies the free end, and the readings are the owner's to change)
 * - L1. Where it leaves the body. The band the body is wound with ends in a
 *   slant (front.ts), and each fiber has its own place across the band
 *   (winding.ts, A1; flue.ts, H1). A fiber leaves where its place is when so
 *   many turns are on, on the tier's side when none is, and once round for each
 *   turn from there. So at every whole turn all of it points straight up on
 *   the tier's side, and straight down there where the body goes the other way
 *   round (winding.ts, A2). A few points of each fiber lie on the body before that,
 *   from under the fibers that are wound already. They lie on the tie-in's
 *   thread and on what else is really there (hold.ts, `core`), because whoever
 *   draws the body brings its open front down to there. Until the first turn has
 *   gone over the tie-in they come from the held fibers instead, out from under
 *   the thread, and as far from the axis as those.
 * - L2. How it goes on: straight, along the tangent, as something held tight
 *   does. The fibers gather over GATHERS_MM into a round bundle, that lies beside
 *   the body and not in it. It leaves with the slope the winding has there, which
 *   comes on over the first quarter of a turn and goes off as it is tied down.
 *   A band that is twisted has its bundle turn too, the same way round.
 * - L3. Before it is wound it hangs straight down beside the armature, on the
 *   tier's side. It is taken up in half a circle, out toward the tier. Where the
 *   body goes the other way round it sets off straight down, so it hangs as it
 *   will go already: there taking it up draws it out toward the tier, by
 *   DRAWN_OUT of a turn, and lets it down again.
 * - L4. How long it is. At most FREE_END_MM, which is far less than a feather's:
 *   the tier's hand is there, and it is not shown. And short enough to go past
 *   whatever of the armature is beside the body, a hook's point above all, with
 *   CLEARS_MM to spare, while it is taken up and while it goes round. It
 *   leaves along a tangent, so going round its end is further from the axis
 *   than it is long. The fibers differ in length by up to
 *   LENGTHS_VARY, and thin out at their ends. A herl's quill thins from where
 *   it leaves the body.
 * - L5. Beside a bead the bundle keeps its own radius and a fiber clear of it,
 *   and no fiber goes past the edge of its part of the zone on the way there.
 * - L6. The end. During the first ROOTS_UNDER of `tie` the fibers go in under
 *   the middle of the turns that tie them off, and lie no higher there than what
 *   those turns lie on.
 *   Trimmed, all of it goes TRIMMED_MM off along the way it points: what lay
 *   under the thread and on the body comes out after the rest, and is not
 *   drawn out long between the two.
 * - L7. The fuzz. Barbules stand on the free part alone, and lean back toward
 *   the fiber's tip, which is on the body's side. They are made once and carried
 *   along with their fiber.
 *
 * WHERE THERE IS NONE
 * Nothing here refuses anything. A body whose armature leaves less than
 * LEAST_FREE_MM of room for it has no free end to show.
 */
import type { Material } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import type { KeepOutEdges } from "./bead";
import { clearOf, type Clear } from "./clear";
import { barbulesOf, barbulesOn, goingRound, ownShade, roomFor, shadeAt, write, writeCombined, type BarbuleKind, type BarbulePlace, type BarbulePose, type FiberBundle, type FiberSet } from "./fibers";
import { FLUE_PER_MM, FLUE_RADIUS_MM, FLUE_TIP } from "./flue";
import { slantAt, TIERS_SIDE } from "./front";
import type { Hold } from "./hold";
import { alongAt, EVEN_PACE, type BandPace } from "./pace";
import { childSeed, randomFrom } from "./seed";
import type { ShellResult } from "./shell";
import { highestBetween, senseOf } from "./surface";
import type { TieOff } from "./tieoff";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { combine, cross, normalize, orthonormalize, smooth, type Vec3 } from "./vec3";

/** The longest a free end is, in millimetres, how far it stays from the rest of the armature, and the least of it there is room for where it is shown at all (L4). */
export const FREE_END_MM = 4;
const CLEARS_MM = 0.3;
const LEAST_FREE_MM = 1;

/** How much shorter than the longest a fiber may be, as a share (L4). */
const LENGTHS_VARY = 0.3;

/** How many points of a fiber lie on the body, and how many are free. */
const ON_BODY = 8;
const FREE = 9;
export const STRAND_POINTS = ON_BODY + FREE;

/** How far under the fibers wound already it begins, in turns behind the slant of the band's end, and how far under the thread that holds it before that, in millimetres (L1). */
const UNDER_FRONT = 0.04;
const UNDER_THREAD_MM = 0.06;

/** Over how much of a turn it lets go of the tie-in, once the winding is past the place it was held at, and how many turns on the winding has left the bind behind (L1). */
const LETS_GO = 0.25;
const PAST_BIND = 0.6;

/** How far over what the body is wound on the middle of a quill lies, in its radii. A fiber lies on it (L1). */
const QUILL_OVER = 0.4;

/** Over how many millimetres the fibers gather, and how far on the first free point is (L2). */
const GATHERS_MM = 1.6;
const SETS_OFF_MM = 0.05;

/** The bundle's radius: so many times that of its fibers packed side by side, or so many herls (L2). */
const BUNDLED = 1.05;
const HERLS_WIDE = 1.3;

/** The most herls that lie in one row across the bundle. More lie in three. */
const ONE_ROW = 3;

/** How far a twisted band's bundle turns on each millimetre, in radians, and over how much of a turn the winding's slope comes on (L2). */
const TWISTS = 0.5;
const SLOPES_IN = 0.25;

/** How much of a fiber's and of a quill's radius is left at the end, from where on it thins, and how fast a quill does (L4). */
const END_THIN = 0.3;
const THINS_FROM = 0.6;
const QUILL_THIN = 0.45;
const QUILL_THINS = 3;

/** How far out toward the tier it is drawn as it is taken up where it hangs the way it will go already, in turns (L3). */
const DRAWN_OUT = 0.12;

/** Over how much of `tie` it goes under the thread, how far it goes when trimmed, in millimetres, and over how much of `trim` the rest comes out after it (L6). */
const ROOTS_UNDER = 0.4;
const TRIMMED_MM = 2.2;
const COMES_OUT = 0.125;

/** The pose the barbules are made in: taken up, and a turn and a quarter on (L7). */
const COMBED: StrandPose = { take: 1, wound: 1.25, tie: 0, trim: 0 };

/** How far a barbule stands off its fiber, least and most, in degrees, how freely it bends aside, and the share of them there are, for fibers and for herl (L7). */
const FIBER_FUZZ = { opens_deg: [14, 28], loose: 0.6, free: 0.2 } as const;
const HERL_FUZZ = { opens_deg: [45, 70], loose: 0.5, free: 1 } as const;

/** How much of a barbule of a herl shows on the free end, as shares of its length, least and most: more than on a body, where each turn lies on the flue of the one before (flue.ts, H4). */
const FLUE_SHOWS = [0.2, 0.85] as const;

/** How deep the fibers lie among the others, on the body and free. A quill is at the core of its flue. */
const DEPTH_ON_BODY = 0.15;
const DEPTH_FREE = 0.25;

/** The stream of random numbers its barbules draw from. */
const BARBULES = 8_000_000;

const TWO_PI = 2 * Math.PI;

/** How far a body and its free end are. The header says what each number means. */
export interface StrandPose {
  readonly take: number;
  readonly wound: number;
  readonly tie: number;
  readonly trim: number;
}

/** What a pose is worked out from, besides the pose: plain data, all of it as the body was built. Lengths are in millimetres, and places along the zone too. */
export interface StrandWay {
  /** Which way round the body goes (surface.ts, senseOf). Everything here that is counted in turns is counted that way round, and `strandAt` gives the mirror of it where that is not the thread's. */
  readonly sense: 1 | -1;
  /** Where the body starts, how far along the zone one turn goes, less than 0 toward the front, at which pace the turns go, and how many there are. */
  readonly from_mm: number;
  readonly pitch_mm: number;
  readonly pace: BandPace;
  readonly turns: number;
  readonly zone_mm: number;
  /** What its open front comes down to, and how far over that a fiber's middle lies. */
  readonly core: RadiusProfile;
  readonly sits_mm: number;
  /** Where the fibers leave the tie-in's thread, and a place just under it. */
  readonly exit_mm: number;
  readonly held_mm: number;
  /** The turns that tie it off: the middle of them, how far to either side of it the fibers go under, and how far from the axis they lie there. Undefined where there are none. */
  readonly under?: { readonly middle_mm: number; readonly aside_mm: number; readonly out_mm: number };
  /** Between which places it has room, front first: up to where a bead is, and else without an end. */
  readonly room_mm: readonly [front: number, rear: number];
  /** The bundle's radius, how far it turns on a millimetre, and how much of the feather a millimetre is. */
  readonly bundle_mm: number;
  readonly twists: number;
  readonly alongEach: number;
  /** The part of a fiber that is wound, and whether each has a shade of its own (fibers.ts, FiberBand). */
  readonly along: readonly [atFrom: number, atTo: number];
  readonly shaded: boolean;
  /** One entry for each fiber: how far behind the front it is wound, in turns, how far back round from there its end is, where it was held, in turns from the top and in millimetres from the axis, its length, its place in the bundle, as shares of the bundle's radius, toward the body's end and out, and its shade. */
  readonly behind: Float64Array;
  readonly slants: Float64Array;
  readonly exits: Float64Array;
  readonly heldOut_mm: Float64Array;
  readonly lengths_mm: Float64Array;
  readonly across: Float64Array;
  readonly out: Float64Array;
  readonly shades: Float64Array;
  /** One entry for each barbule: where it stands, as BarbulePlace.on has it. And three numbers for each of its points: how far that is from there, along the armature, along the way the bundle points, and square to both. */
  readonly hosts: Float64Array;
  readonly offsets: Float32Array;
}

/** The free end of a body. */
export interface Strand {
  /** How long the longest of its fibers may be, from where it leaves the body. */
  readonly length_mm: number;
  /** All of it as it hangs before it is taken up. In another pose the points are elsewhere, and there are as many. */
  readonly rest: FiberBundle;
  readonly way: StrandWay;
}

const unit = (value: number): number => Math.min(1, Math.max(0, value));

/** A value a share of the way between a point and the next. */
const between = (values: Float32Array, on: number, stride = 1, of = 0): number => {
  const a = Math.floor(on);
  const before = values[stride * a + of]!;
  return before + (values[stride * (a + 1) + of]! - before) * (on - a);
};

/** Where the tier's side is, in turns from the top, counted the way a body goes round. */
const sideOf = (sense: 1 | -1): number => (sense > 0 ? TIERS_SIDE : 1 - TIERS_SIDE);

/** How far round behind the way it sets off to the free end points while it is taken up, in turns (L3). */
const drawnBack = (sense: 1 | -1, take: number): number => (sense > 0 ? (1 - take) / 2 : DRAWN_OUT * smooth(1 - Math.abs(1 - 2 * take)));

/** Where the bundle points in a pose, across the armature: the way it goes, and square to that, which is away from the axis once it is taken up. */
function headingOf({ turns, sense }: StrandWay, { take, wound }: StrandPose): { readonly way: Vec3; readonly up: Vec3; readonly out: Vec3 } {
  const leaves = sideOf(sense) + Math.min(turns, Math.max(0, wound));
  const [s, c] = sinCos(TWO_PI * leaves);
  // L3.
  const [ws, wc] = wound > 0 ? [s, c] : sinCos(TWO_PI * (leaves - drawnBack(sense, unit(take))));
  return { way: [0, -ws, wc], up: [0, wc, ws], out: [0, c, s] };
}

/** The fibers in a pose, as they are where the body goes the thread's way. What the pose does not change is `barbs`' own. */
function fibersAt(strand: StrandWay, barbs: FiberSet, pose: StrandPose): FiberSet {
  const { sense, from_mm, pitch_mm, pace, turns, zone_mm, core, sits_mm, exit_mm, held_mm, under, bundle_mm, behind, slants, exits, heldOut_mm, lengths_mm, across, out: outs } = strand;
  const count = barbs.fiberCount;
  const wound = Math.min(turns, Math.max(0, pose.wound));
  const leaves = sideOf(sense) + wound;
  const { way, up, out } = headingOf(strand, pose);
  const coreAt = (along_mm: number): number => profileRadiusAt(core, unit(along_mm / zone_mm)) + sits_mm;
  /** Where along the zone a fiber lies that is so many turns behind the front, at a place the front passed so many turns ago. */
  const woundTo = (j: number, ago: number): number => from_mm + pitch_mm * alongAt(pace, Math.max(0, wound - behind[j]! - ago));
  const early = 1 - Math.min(1, wound / PAST_BIND);
  const goesUnder = smooth(pose.tie / ROOTS_UNDER);
  const slopes = smooth(wound / SLOPES_IN) * (1 - goesUnder);

  // L1 and L6: where each leaves.
  const roots_mm = new Float64Array(count);
  const rootsOut_mm = new Float64Array(count);
  let middle_mm = 0;
  for (let j = 0; j < count; j++) {
    const own_mm = woundTo(j, 0);
    let along_mm = own_mm + (exit_mm - own_mm) * early * early;
    let out_mm = coreAt(along_mm);
    out_mm += (heldOut_mm[j]! - out_mm) * early * early;
    if (under) {
      along_mm += (under.middle_mm + across[j]! * under.aside_mm - along_mm) * goesUnder;
      out_mm += (under.out_mm - out_mm) * goesUnder;
    }
    roots_mm[j] = along_mm;
    rootsOut_mm[j] = out_mm;
    middle_mm += along_mm / count;
  }
  // L5.
  const [front_mm, rear_mm] = strand.room_mm;
  middle_mm = Math.min(rear_mm - bundle_mm - sits_mm, Math.max(front_mm + bundle_mm + sits_mm, middle_mm));

  const gone_mm = TRIMMED_MM * smooth(pose.trim);
  const comesOut = smooth(pose.trim / COMES_OUT);
  const front = strand.along[0] + (strand.along[1] - strand.along[0]) * (wound / turns);
  const positions = new Float32Array(3 * barbs.pointCount);
  const along = new Float32Array(barbs.pointCount);
  const shade = new Float32Array(barbs.pointCount);
  const put = (p: number, x: number, y: number, z: number, part: number, own: number): void => {
    positions[3 * p] = x;
    positions[3 * p + 1] = y;
    positions[3 * p + 2] = z;
    along[p] = part;
    shade[p] = strand.shaded ? shadeAt(part, own) : 0;
  };
  for (let j = 0, p = 0; j < count; j++) {
    const own = strand.shades[j]!;
    const [root_mm, rootOut_mm] = [roots_mm[j]!, rootsOut_mm[j]!];
    // On the body: from under the last fibers, or from under the thread that holds them.
    const covered = leaves - slants[j]! - UNDER_FRONT;
    // How far the winding is past where this one is held before it begins, which is nothing for most.
    const past = Math.max(0, covered - wound - exits[j]!);
    const held = 1 - smooth((covered - past - exits[j]!) / LETS_GO);
    const first = Math.max(exits[j]!, covered - past * held);
    const [natural_mm, end_mm] = [woundTo(j, leaves - first), woundTo(j, 0)];
    const [firstOut_mm, endOut_mm] = [coreAt(natural_mm), coreAt(end_mm)];
    for (let k = 0; k < ON_BODY; k++, p++) {
      const share = k / (ON_BODY - 1);
      const round = first + (leaves - first) * share;
      const [s, c] = sinCos(TWO_PI * round);
      const lies_mm = woundTo(j, leaves - round);
      const x = lies_mm + (held_mm - natural_mm) * held * (1 - share) + (root_mm - end_mm) * share;
      const over_mm = coreAt(lies_mm) + (heldOut_mm[j]! - firstOut_mm) * held * (1 - share) + (rootOut_mm - endOut_mm) * share;
      const off_mm = under && k < ON_BODY - 1 ? over_mm + (Math.min(over_mm, under.out_mm) - over_mm) * goesUnder : over_mm;
      // L6: once it is cut it comes out along the way the rest went.
      const after_mm = (SETS_OFF_MM * (k + 1)) / (ON_BODY + 1) + gone_mm;
      const [y, z] = [off_mm * c, off_mm * s];
      put(p, x + (root_mm - x) * comesOut, y + (out[1] * rootOut_mm + way[1] * after_mm - y) * comesOut, z + (out[2] * rootOut_mm + way[2] * after_mm - z) * comesOut, front, own);
    }
    // L2.
    const slope = (pitch_mm / (TWO_PI * rootOut_mm)) * slopes;
    for (let k = 1; k <= FREE; k++, p++) {
      const share = k / FREE;
      const far_mm = SETS_OFF_MM + lengths_mm[j]! * share * Math.sqrt(Math.sqrt(share));
      const t = Math.min(1, far_mm / GATHERS_MM);
      const gathered = smooth(t);
      const [s, c] = strand.twists === 0 ? [0, 1] : sinCos(strand.twists * far_mm);
      const aside_mm = (across[j]! * c - outs[j]! * s) * bundle_mm;
      const over_mm = (across[j]! * s + outs[j]! * c) * bundle_mm * gathered;
      const beside_mm = rootOut_mm + bundle_mm * gathered;
      const on_mm = far_mm + gone_mm;
      const along_mm = root_mm + slope * GATHERS_MM * t * (1 - t) * (1 - t) + (middle_mm + aside_mm - root_mm) * gathered;
      put(
        p,
        Math.min(rear_mm - sits_mm * gathered, Math.max(front_mm + sits_mm * gathered, along_mm)),
        out[1] * beside_mm + up[1] * over_mm + way[1] * on_mm,
        out[2] * beside_mm + up[2] * over_mm + way[2] * on_mm,
        Math.max(0, front - far_mm * strand.alongEach),
        own,
      );
    }
  }
  return { ...barbs, positions, along, shade };
}

/** The barbules carried along with their fibers. */
function fuzzAt(strand: StrandWay, barbules: FiberSet, before: FiberSet, now: FiberSet, pose: StrandPose): FiberSet {
  const { way, up } = headingOf(strand, pose);
  const { hosts, offsets } = strand;
  const positions = new Float32Array(barbules.positions.length);
  const shade = new Float32Array(barbules.shade);
  for (let f = 0; f < barbules.fiberCount; f++) {
    const on = hosts[f]!;
    const x = between(now.positions, on, 3, 0);
    const y = between(now.positions, on, 3, 1);
    const z = between(now.positions, on, 3, 2);
    const lighter = strand.shaded ? between(now.shade, on) - between(before.shade, on) : 0;
    for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) {
      const b = offsets[3 * p + 1]!;
      const c = offsets[3 * p + 2]!;
      positions[3 * p] = x + offsets[3 * p]!;
      positions[3 * p + 1] = y + b * way[1] + c * up[1];
      positions[3 * p + 2] = z + b * way[2] + c * up[2];
      shade[p] = unit(shade[p]! + lighter);
    }
  }
  return { ...barbules, positions, shade };
}

/** The free end in a pose. */
export function strandAt({ rest, way }: Strand, pose: StrandPose): FiberBundle {
  const barbs = fibersAt(way, rest.barbs, pose);
  return goingRound(way.sense, { barbs, barbules: fuzzAt(way, rest.barbules, rest.barbs, barbs, pose) });
}

/** What the barbules need to know: how far they open, which way the bundle points, and which of them stand (L7). */
interface Fuzz {
  readonly opens_deg: readonly [least: number, most: number];
  readonly hosts: number[];
}

/** Stands a barbule on the free part of its fiber, leaning back toward the tip. */
function standsBack({ opens_deg: [least, most], hosts }: Fuzz, { on, tangent, side }: BarbulePlace, random: () => number, { out, way }: BarbulePose): boolean {
  if (on % STRAND_POINTS < ON_BODY) return false;
  const first = orthonormalize([1, 0, 0], tangent);
  const [s, c] = sinCos(TWO_PI * random());
  writeCombined(out, first, c * side, cross(tangent, first), s);
  const [opens, back] = sinCos((least + (most - least) * random()) * DEG_TO_RAD);
  write(way, normalize(combine(tangent, -back, out, opens)));
  hosts.push(on);
  return true;
}

/** The free end is among nothing it could lie in. */
const asItIs = (): void => undefined;

/**
 * How near the rest of the armature comes to a place across it, beside a
 * stretch of the zone, in millimetres: to y = 0 and `z_mm`, from what `counts`
 * says yes to. It is told how far from there the nearest place of a piece of
 * wire is, and how far that piece reaches toward the tier's side.
 */
export function besideAt({ wires }: Clear, front_mm: number, rear_mm: number, z_mm: number, counts: (off_mm: number, side_mm: number) => boolean): number {
  let least_mm = Infinity;
  for (let w = 0; w < wires.length; w += 7) {
    const [x, y, z, dx, dy, dz, wire_mm] = Array.from(wires.subarray(w, w + 7)) as [number, number, number, number, number, number, number];
    // The part of the piece that is beside the stretch, as shares of its way.
    const [a, b] = dx !== 0 ? [(front_mm - x) / dx, (rear_mm - x) / dx] : x >= front_mm && x <= rear_mm ? [0, 1] : [2, 2];
    const [first, last] = [Math.max(0, Math.min(a, b)), Math.min(1, Math.max(a, b))];
    if (first > last) continue;
    const across = dy * dy + dz * dz;
    const nearest = across > 0 ? Math.min(last, Math.max(first, -(y * dy + (z - z_mm) * dz) / across)) : first;
    const [ny, nz] = [y + nearest * dy, z + nearest * dz];
    const off_mm = Math.sqrt(ny * ny + (nz - z_mm) * (nz - z_mm)) - wire_mm;
    if (counts(off_mm, nz - wire_mm)) least_mm = Math.min(least_mm, off_mm);
  }
  return least_mm;
}

/** Each fiber's place in the bundle: across it in the order they leave the body in, and out in rows, so that they fill it. */
function placesIn(behind: Float64Array, onward: number): { readonly across: Float64Array; readonly out: Float64Array } {
  const count = behind.length;
  const [across, out] = [new Float64Array(count), new Float64Array(count)];
  Array.from(behind.keys())
    .sort((a, b) => behind[a]! - behind[b]! || a - b)
    .forEach((j, k) => {
      const aside = 1 - (2 * k + 1) / count;
      across[j] = aside * onward;
      out[j] = Math.sqrt(1 - aside * aside) * (count <= ONE_ROW ? (k % 2 === 0 ? -0.6 : 0.6) : 0.8 * ((k % 3) - 1));
    });
  return { across, out };
}

/**
 * The free end of a body that was wound from `from` to `to`, its stations as
 * built, and tied in with `hold`. The seed is the step's, so each fiber has the
 * shade it has in the body. `keepOuts` are the parts of the zone that beads
 * keep. Undefined where there is no room for one.
 */
export function strandOf(
  shell: Pick<ShellResult, "over" | "band">,
  { from, to, turns, twistFibers, direction }: { readonly from: number; readonly to: number; readonly turns: number; readonly twistFibers?: boolean | undefined; readonly direction?: "standard" | "counter" | undefined },
  geometry: ArmatureGeometry,
  hold: Hold,
  off: TieOff | undefined,
  seed: number,
  material: Material,
  keepOuts: readonly KeepOutEdges[],
): Strand | undefined {
  if (material.kind !== "fiber_bundle" && material.kind !== "herl") return undefined;
  const herl = material.kind === "herl";
  const { core } = hold;
  const { count, radius_mm, along, shaded, pace = EVEN_PACE } = shell.band;
  const zone_mm = geometry.tyingZone.length_mm;
  const onward = to > from ? 1 : -1;
  const sense = senseOf(direction);
  const sits_mm = herl ? QUILL_OVER * radius_mm : radius_mm;
  const bundle_mm = herl ? HERLS_WIDE * radius_mm : BUNDLED * radius_mm * Math.sqrt(count);

  // L4: wound, its end goes round the armature further out than it is long. What is no further out than what the body lies on is the armature it is on.
  const clear = clearOf(geometry, shell.over, 0);
  const [front, rear] = [Math.min(from, to, off?.wrap.span.from ?? 1), Math.max(from, to, off?.wrap.span.to ?? 0)];
  const lowest_mm = highestBetween(core, Math.min(from, to), Math.max(from, to));
  const out_mm = highestBetween(shell.over, front, rear) + 2 * bundle_mm;
  const round_mm = Math.max(0, besideAt(clear, front * zone_mm - 2 * bundle_mm, rear * zone_mm + 2 * bundle_mm, 0, (off_mm) => off_mm > lowest_mm) - CLEARS_MM);
  // Taken up, it turns about where it is held, on the tier's side.
  const [start, end] = [Math.min(from * zone_mm, hold.exit_mm), Math.max(from * zone_mm, hold.exit_mm)];
  const heldOut_mm = profileRadiusAt(core, from) + sits_mm + bundle_mm;
  const swings_mm = besideAt(clear, start - 2 * bundle_mm, end + 2 * bundle_mm, -heldOut_mm, (_, side_mm) => side_mm < -heldOut_mm) - bundle_mm - CLEARS_MM;
  const length_mm = Math.min(FREE_END_MM, swings_mm, Math.sqrt(Math.max(0, round_mm * round_mm - out_mm * out_mm)));
  if (!(length_mm >= LEAST_FREE_MM)) return undefined;

  const behind = Float64Array.from({ length: count }, (_, j) => (j / count + 1 - sideOf(sense)) % 1);
  const randoms = Array.from({ length: count }, (_, j) => {
    const random = randomFrom(childSeed(seed, j));
    // The first of a fiber's numbers is its shade and the second how it lies, as in winding.ts.
    const shade = ownShade(random);
    random();
    return { shade, shorter: LENGTHS_VARY * random() };
  });
  const { positions: heldAt, starts: heldStarts } = hold.fibers;
  const bare = {
    sense,
    from_mm: from * zone_mm,
    pitch_mm: ((to - from) * zone_mm) / turns,
    pace,
    turns,
    zone_mm,
    core,
    sits_mm,
    exit_mm: hold.exit_mm,
    held_mm: hold.exit_mm + onward * UNDER_THREAD_MM,
    ...(off && { under: { middle_mm: ((off.wrap.span.from + off.wrap.span.to) / 2) * zone_mm, aside_mm: off.wrap.width_mm, out_mm: off.wrap.level_mm - sits_mm } }),
    room_mm: [
      Math.max(-Infinity, ...keepOuts.map(({ rear }) => (rear !== null && rear <= Math.min(from, to) ? rear * zone_mm : -Infinity))),
      Math.min(Infinity, ...keepOuts.map(({ front }) => (front !== null && front >= Math.max(from, to) ? front * zone_mm : Infinity))),
    ] as const,
    bundle_mm,
    twists: twistFibers === true && !herl ? -onward * TWISTS : 0,
    alongEach: herl ? 0 : 1 / material.fiberLength_mm[1],
    along,
    shaded,
    behind,
    slants: behind.map((back) => slantAt(1 - back)),
    exits: sense > 0 ? hold.exits : hold.exits.map((at) => 1 - at),
    heldOut_mm: Float64Array.from({ length: count }, (_, j) => {
      const p = heldStarts[j + 1]! - 1;
      const [y, z] = [heldAt[3 * p + 1]!, heldAt[3 * p + 2]!];
      return Math.sqrt(y * y + z * z);
    }),
    lengths_mm: Float64Array.from(randoms, ({ shorter }) => length_mm * (1 - shorter)),
    ...placesIn(behind, onward),
    shades: Float64Array.from(randoms, ({ shade }) => shade),
  };

  // What no pose changes: how thick each point is, and how deep it lies.
  const blank = roomFor(count, STRAND_POINTS);
  for (let j = 0, p = 0; j < count; j++) {
    for (let k = 0; k < STRAND_POINTS; k++, p++) {
      const share = Math.max(0, (k - ON_BODY + 1) / FREE);
      const thins = 1 - (1 - END_THIN) * smooth((share - THINS_FROM) / (1 - THINS_FROM));
      blank.radii_mm[p] = radius_mm * thins * (herl ? 1 - (1 - QUILL_THIN) * smooth(QUILL_THINS * share) : 1);
      blank.depth[p] = herl ? 1 : k < ON_BODY ? DEPTH_ON_BODY : DEPTH_FREE * (1 - Math.abs(bare.out[j]!));
    }
  }

  // L7: its fuzz, made in one pose and kept as it stands from there.
  const none = { ...bare, hosts: new Float64Array(0), offsets: new Float32Array(0) };
  const combed = fibersAt(none, blank, COMBED);
  const { way, up } = headingOf(none, COMBED);
  const { opens_deg, loose, free } = herl ? HERL_FUZZ : FIBER_FUZZ;
  const kind: BarbuleKind = herl
    ? { perMm: FLUE_PER_MM, length_mm: [FLUE_SHOWS[0] * material.flueLength_mm, FLUE_SHOWS[1] * material.flueLength_mm], radius_mm: FLUE_RADIUS_MM, tip: FLUE_TIP, loose, darker: 0 }
    : barbulesOf(material, loose);
  const hosts: number[] = [];
  const barbules = barbulesOn(combed, kind, 0, childSeed(seed, BARBULES), { opens_deg, hosts }, standsBack, asItIs, free);
  const offsets = new Float32Array(barbules.positions.length);
  for (let f = 0; f < hosts.length; f++) {
    const on = hosts[f]!;
    const atX = between(combed.positions, on, 3, 0);
    const atY = between(combed.positions, on, 3, 1);
    const atZ = between(combed.positions, on, 3, 2);
    for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) {
      const y = barbules.positions[3 * p + 1]! - atY;
      const z = barbules.positions[3 * p + 2]! - atZ;
      offsets[3 * p] = barbules.positions[3 * p]! - atX;
      offsets[3 * p + 1] = y * way[1] + z * way[2];
      offsets[3 * p + 2] = y * up[1] + z * up[2];
    }
  }
  const whole: StrandWay = { ...none, hosts: Float64Array.from(hosts), offsets };
  const hangs: StrandPose = { take: 0, wound: 0, tie: 0, trim: 0 };
  const barbs = fibersAt(whole, blank, hangs);
  return { length_mm, rest: goingRound(sense, { barbs, barbules: fuzzAt(whole, barbules, combed, barbs, hangs) }), way: whole };
}
