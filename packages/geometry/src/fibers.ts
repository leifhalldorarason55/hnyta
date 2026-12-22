/**
 * Fibers as data: thin fibers given by their middle lines, and the barbules
 * that stand on them. A tail (tail.ts), a bunch that is tied in (tiein.ts), a
 * wing case and its legs (wingcase.ts), a wound body (winding.ts) and the herl
 * of a thorax (flue.ts) are made of them.
 *
 * TWO SETS
 * A feather's fiber is a barb with short barbules down both its sides. So
 * everything made of fibers comes as a FiberBundle: `barbs`, the fibers
 * themselves, and `barbules`, the fuzz on them. Both are FiberSets, laid out
 * alike, and a renderer can draw them with the same code. A material without
 * barbules gives an empty second set. A peacock's herl is a barb too, and its
 * flue is its barbules.
 *
 * WHAT A FIBER SET SAYS
 * Fiber f is the points starts[f] to starts[f + 1] - 1, at least two of them,
 * joined by straight segments from its root to its tip, or as wound from
 * `from` to `to`. No segment has zero length. For each point:
 * - `positions` and `radii_mm`: the middle of the fiber there, and how thick
 *   it is.
 * - `u`: when that point goes on, 0 to 1 over the step's own `u`. Along a
 *   fiber it never falls. All of a barbule has the `u` its barb has where the
 *   barbule stands, so it comes with its barb. In something that is laid on in
 *   one piece, as a tail is, every `u` is 0.
 * - `along`: how far along its own fiber the point is, 0 at the root and 1 at
 *   the tip. A wound fiber shows only a middle part of itself (winding.ts), so
 *   there it need not reach either.
 * - `shade`: its place on the material's `colorRamp`, 0 at the first colour
 *   and 1 at the last, with the colours evenly spaced between.
 * - `depth`: how deep it lies among the other fibers, 0 on the outside and 1
 *   at the core. The crowding at the root of a tail is counted in it.
 *
 * WHAT A RENDERER DOES WITH IT
 * Fibers are thinner than a triangle mesh is worth. A renderer draws each
 * segment as a strip that faces the camera, twice the radius wide, shades it
 * across as if it were round, and darkens it by `depth` and by nothing else:
 * no second darkening toward the root. Many fibers grow side by side, so a
 * step drawn part of the way is cut by `u`, and not by a range of the points.
 *
 * HOW THE MATERIAL IS READ (working assumptions, like the hook readings: the
 * library names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - F1. `fiberRadius_mm` is a barb's radius at its root. From the place a
 *   fiber leaves the hook it narrows to FIBER_TIP of that at its tip, slowly
 *   at first and fastest at the end, so it runs out to a fine point.
 *   Wound fibers keep the whole radius: the body is wound with the thick part
 *   of them, and the thin tips are tied under it.
 * - F2. `barbuleDensity` is a share of the fullest feather, and 1 stands for
 *   BARBULES_PER_MM barbules on each millimetre of each side of a barb. The
 *   pheasant tail's 0.6 is then 24 on each side. A feather has more than
 *   that, and finer: these are as many as can be told apart. No density in
 *   the library means none. An operation may say that only a share of them
 *   stand free (winding.ts).
 * - F3. A barbule's size is not in the library. It is made from
 *   BARBULE_LENGTH_MM[0] to [1] long, more often short than long, and
 *   BARBULE_RADIUS_MM in radius at its root. Its length also swells and
 *   shrinks along the barb, so the fuzz comes in tufts and not as an even
 *   brush. It is then bent a little, and moved out of what is under it, so a
 *   few end shorter or longer: those wound on the nymph are 0.10 to 0.65 mm.
 * - F4. `colorRamp` has no direction in the library. Here its first colour is
 *   at a fiber's root and its last toward the tip: a fiber goes from
 *   SHADE_ROOT to SHADE_TIP on the ramp, as the square of the way along it.
 *   So it is dark for most of its length, and turns lighter toward its tip,
 *   as a pheasant's does. Each fiber lies up to SHADE_SPREAD to either side of
 *   that, so that no two are quite the same. A barbule has its barb's shade or
 *   a darker one, by up to BARBULE_DARKER.
 * - F5. `fiberLength_mm` is the range the fibers come in. A step can use any
 *   length up to the longest, since a fiber is trimmed to fit. A tail that
 *   needs a longer one is refused (tail.ts). A wound body does not read it
 *   (winding.ts).
 *
 * A STEP'S BARBULES ARE LIMITED
 * One step has room for MAX_BARBULES. A step whose fibers would carry more
 * has them thinned evenly, all along every fiber.
 */
import type { Material, MaterialLibrary } from "@hnyta/schema";
import { childSeed, randomFrom } from "./seed";
import { shown } from "./shown";
import { materialNamed, positive } from "./surface";
import type { Vec3 } from "./vec3";

/** Fibers by their middle lines, as plain arrays ready to hand to any renderer. The header says what each means. */
export interface FiberSet {
  readonly fiberCount: number;
  readonly pointCount: number;
  /** fiberCount + 1 entries: the first point of each fiber, and pointCount at the end. */
  readonly starts: Uint32Array;
  /** 3 per point, millimetres, in the armature's coordinates. */
  readonly positions: Float32Array;
  /** 1 per point, millimetres. */
  readonly radii_mm: Float32Array;
  /** 1 per point, 0 to 1: when it goes on. Never falls along a fiber. */
  readonly u: Float32Array;
  /** 1 per point, 0 to 1: 0 at the fiber's root and 1 at its tip. */
  readonly along: Float32Array;
  /** 1 per point, 0 to 1: its place on the material's colorRamp. */
  readonly shade: Float32Array;
  /** 1 per point, 0 to 1: 0 on the outside of the bundle and 1 at its core. */
  readonly depth: Float32Array;
}

/** Fibers and the barbules that stand on them. */
export interface FiberBundle {
  readonly barbs: FiberSet;
  /** Empty for a material without barbules. */
  readonly barbules: FiberSet;
}

/** A material whose fibers this package can make. */
export type FiberMaterial = Extract<Material, { kind: "fiber_bundle" }>;

/** A fiber's radius at its tip, as a share of its radius at the root (F1). */
export const FIBER_TIP = 0.25;

/** How many barbules stand on each millimetre of each side of a barb whose barbuleDensity is 1 (F2). */
export const BARBULES_PER_MM = 40;

/** The shortest and the longest a barbule is, in millimetres (F3). On the owner's reference pictures the fuzz stands 0.15 to 0.3 mm out of the body, and one leaning as it does there is longer than that. */
export const BARBULE_LENGTH_MM: readonly [shortest: number, longest: number] = [0.14, 0.6];

/** A barbule's radius at its root, in millimetres (F3). A real one is finer and there are more of them. This is as thin as still shows as a dark spike when the whole fly is in view. */
export const BARBULE_RADIUS_MM = 0.013;

/** The most barbules one step has room for. Beyond that they are thinned evenly. */
export const MAX_BARBULES = 9_000;

/** Points on one barbule: enough for one gentle bend. */
export const BARBULE_POINTS = 3;

/** A barbule's radius at its tip, as a share of its radius at the root. */
const BARBULE_TIP = 0.4;

/** How far a barbule bends away from the way it sets off, at its tip, as a share of its length and along each axis: at most. */
const BARBULE_SWAY = 0.25;

/** Where on its barb a barbule stands, as a share of the barb's radius out from the middle. Inside the barb, so none floats. */
const BARBULE_FOOT = 0.6;

/** Where a fiber is on the colour ramp at its root and at its tip, and how far a fiber may be to either side of that (F4). */
const SHADE_ROOT = 0;
const SHADE_TIP = 0.85;
const SHADE_SPREAD = 0.16;

/** The most a barbule is darker than its barb, on the same ramp (F4). */
const BARBULE_DARKER = 0.32;

/** A barbule that bends only by chance. */
const STRAIGHT: Vec3 = [0, 0, 0];

/** Where a barbule stands on its barb. */
export interface BarbulePlace {
  /** The number of the barb in its set. */
  readonly fiber: number;
  readonly at: Vec3;
  /** Where that is on the barb: the number of the point before it in the barbs' set, and the share of the way on to the next. */
  readonly on: number;
  /** How far along the barb it is from the barb's first point, in millimetres. */
  readonly gone_mm: number;
  /** The barb's own direction there, unit length. */
  readonly tangent: Vec3;
  readonly along: number;
  /** When it goes on, with its barb. */
  readonly u: number;
  /** How deep its barb lies there. */
  readonly depth: number;
  /** Which of the barb's two sides it is on. They take turns. */
  readonly side: 1 | -1;
}

/** How a barbule stands on its barb: two unit vectors. */
export interface BarbulePose {
  /** From the barb's middle to the barbule's foot, square to the barb. */
  readonly out: Vec3;
  /** The way it sets off. */
  readonly way: Vec3;
  /** How full the tuft it stands in is, 0 to 1: the fuller, the longer it is. Without it the tufts are the barb's own, one to a millimetre (F3). */
  readonly full?: number;
  /** How freely it bends aside, 0 to 1. Without it, 1. */
  readonly loose?: number;
  /** Which way it bends, and how far at its tip, as a share of its length. Without it, it bends only by chance. */
  readonly bend?: Vec3;
  /** Its place on the colour ramp. Without it, its barb's or a darker one (F4). */
  readonly shade?: number;
}

/** What the barbules of one material are like. */
export interface BarbuleKind {
  /** How many stand on each millimetre of each side of a barb. */
  readonly perMm: number;
  readonly length_mm: readonly [shortest: number, longest: number];
  /** At the root, and at the tip as a share of that. */
  readonly radius_mm: number;
  readonly tip: number;
}

/** The barbules of a bundle of fibers (F2 and F3). */
export const barbulesOf = ({ barbuleDensity }: FiberMaterial): BarbuleKind => ({
  perMm: BARBULES_PER_MM * (barbuleDensity ?? 0),
  length_mm: BARBULE_LENGTH_MM,
  radius_mm: BARBULE_RADIUS_MM,
  tip: BARBULE_TIP,
});

const unit = (value: number): number => Math.min(1, Math.max(0, value));

/** A value of a set a share of the way from point a to the next. */
const between = (values: Float32Array, a: number, share: number): number => values[a]! + (values[a + 1]! - values[a]!) * share;

/** A fiber's own place to either side of the ramp, from one random number (F4). */
export const ownShade = (random: () => number): number => SHADE_SPREAD * (2 * random() - 1);

/** The place on the colour ramp of a point so far along its fiber (F4). */
export const shadeAt = (along: number, own: number): number => unit(SHADE_ROOT + (SHADE_TIP - SHADE_ROOT) * along * along + own);

/** The material a step's fibers are, for an operation that uses fiber bundles. `what` starts the reason, as "fiber_wrap winds fibers". */
export function fiberBundleNamed(id: string, materials: MaterialLibrary, what: string): FiberMaterial {
  const material = materialNamed(id, materials);
  if (material.kind !== "fiber_bundle") throw new Error(`${what}, but ${shown(id)} is a material of kind ${shown(material.kind)}`);
  positive(material.fiberRadius_mm, "the material's fiberRadius_mm");
  return material;
}

/** An empty set with room for so many fibers of so many points each, for its maker to fill. */
export const roomFor = (fiberCount: number, pointsEach: number): FiberSet => roomForEach(new Array<number>(fiberCount).fill(pointsEach));

/** An empty set with room for a fiber of each of these numbers of points. */
export function roomForEach(points: readonly number[]): FiberSet {
  const fiberCount = points.length;
  const starts = new Uint32Array(fiberCount + 1);
  for (let f = 0; f < fiberCount; f++) starts[f + 1] = starts[f]! + points[f]!;
  const pointCount = starts[fiberCount]!;
  return {
    fiberCount,
    pointCount,
    starts,
    positions: new Float32Array(3 * pointCount),
    radii_mm: new Float32Array(pointCount),
    u: new Float32Array(pointCount),
    along: new Float32Array(pointCount),
    shade: new Float32Array(pointCount),
    depth: new Float32Array(pointCount),
  };
}

/**
 * The barbules of some barbs, spaced as F2 says from `clear_mm` along each
 * barb to its tip.
 * `poseOf` says how one stands, from its place and random numbers, or gives
 * nothing where none can stand. `outside` moves a point that lies in
 * something out of it, and gives any other back. It is also told where the
 * barbule's point before that one is, which has been moved already. `free` is the share of the
 * barbules that are there to be seen, for fibers that lie on some of theirs.
 * Each barb's barbules come from a seed of its own, so a barb more or less
 * does not change the others'.
 */
export function barbulesOn(
  barbs: FiberSet,
  { perMm: density, length_mm: [shortest, longest], radius_mm: root_mm, tip: tipShare }: BarbuleKind,
  clear_mm: number,
  seed: number,
  poseOf: (place: BarbulePlace, random: () => number) => BarbulePose | undefined,
  outside: (at: Vec3, before: Vec3 | undefined) => Vec3,
  free = 1,
): FiberSet {
  const { fiberCount, starts, positions: from } = barbs;
  // How far along its barb each point is, in millimetres.
  const gone_mm = new Float64Array(barbs.pointCount);
  for (let f = 0; f < fiberCount; f++) {
    for (let p = starts[f]! + 1; p < starts[f + 1]!; p++) {
      const x = from[3 * p]! - from[3 * p - 3]!;
      const y = from[3 * p + 1]! - from[3 * p - 2]!;
      const z = from[3 * p + 2]! - from[3 * p - 1]!;
      gone_mm[p] = gone_mm[p - 1]! + Math.sqrt(x * x + y * y + z * z);
    }
  }
  const room_mm = Array.from({ length: fiberCount }, (_, f) => Math.max(0, gone_mm[starts[f + 1]! - 1]! - clear_mm));
  const wanted = 2 * density * free;
  const total = wanted * room_mm.reduce((sum, each) => sum + each, 0);
  const perMm = total > MAX_BARBULES ? (wanted * MAX_BARBULES) / total : wanted;
  const counts = room_mm.map((each) => Math.floor(each * perMm));
  const most = counts.reduce((sum, each) => sum + each, 0);
  const set = roomFor(most, BARBULE_POINTS);
  let q = 0;
  for (let fiber = 0; fiber < fiberCount; fiber++) {
    const random = randomFrom(childSeed(seed, fiber));
    const tuft = random();
    const count = counts[fiber]!;
    // The barbule stands between points b - 1 and b.
    let b = starts[fiber]! + 1;
    const tip = starts[fiber + 1]! - 1;
    for (let j = 0; j < count; j++) {
      const s = clear_mm + (j + 0.1 + 0.8 * random()) / perMm;
      while (b < tip && gone_mm[b]! < s) b++;
      const a = b - 1;
      const long = gone_mm[b]! - gone_mm[a]!;
      const share = unit((s - gone_mm[a]!) / long);
      const dx = from[3 * b]! - from[3 * a]!;
      const dy = from[3 * b + 1]! - from[3 * a + 1]!;
      const dz = from[3 * b + 2]! - from[3 * a + 2]!;
      const at: Vec3 = [from[3 * a]! + share * dx, from[3 * a + 1]! + share * dy, from[3 * a + 2]! + share * dz];
      const along = between(barbs.along, a, share);
      const u = between(barbs.u, a, share);
      const depth = between(barbs.depth, a, share);
      const pose = poseOf({ fiber, at, on: a + share, gone_mm: s, tangent: [dx / long, dy / long, dz / long], along, u, depth, side: j % 2 === 0 ? 1 : -1 }, random);
      if (!pose) continue;
      // F3: more often short than long, and longest where its tuft is full.
      const { out, way, full = Math.abs(1 - 2 * (s + tuft - Math.floor(s + tuft))), loose = 1, bend = STRAIGHT } = pose;
      const length_mm = shortest + (longest - shortest) * random() * (0.35 + 0.65 * random()) * (0.2 + 0.8 * full);
      const swayX = bend[0] + loose * BARBULE_SWAY * (2 * random() - 1);
      const swayY = bend[1] + loose * BARBULE_SWAY * (2 * random() - 1);
      const swayZ = bend[2] + loose * BARBULE_SWAY * (2 * random() - 1);
      const darker = BARBULE_DARKER * random();
      const shade = pose.shade ?? unit(between(barbs.shade, a, share) - darker);
      const foot = BARBULE_FOOT * between(barbs.radii_mm, a, share);
      let point: Vec3 | undefined;
      for (let i = 0; i < BARBULE_POINTS; i++, q++) {
        const t = i / (BARBULE_POINTS - 1);
        const far = length_mm * t;
        point = outside(
          [
            at[0] + foot * out[0] + far * (way[0] + t * swayX),
            at[1] + foot * out[1] + far * (way[1] + t * swayY),
            at[2] + foot * out[2] + far * (way[2] + t * swayZ),
          ],
          point,
        );
        set.positions[3 * q] = point[0];
        set.positions[3 * q + 1] = point[1];
        set.positions[3 * q + 2] = point[2];
        set.radii_mm[q] = root_mm * (1 - (1 - tipShare) * t);
        set.u[q] = u;
        set.along[q] = t;
        set.shade[q] = shade;
        // Its foot is among the fibers and its tip out of them.
        set.depth[q] = depth * (1 - t);
      }
    }
  }
  return q === set.pointCount ? set : firstOf(set, q / BARBULE_POINTS);
}

/** The first so many fibers of a set. */
function firstOf(set: FiberSet, fiberCount: number): FiberSet {
  const pointCount = set.starts[fiberCount]!;
  return {
    fiberCount,
    pointCount,
    starts: set.starts.slice(0, fiberCount + 1),
    positions: set.positions.slice(0, 3 * pointCount),
    radii_mm: set.radii_mm.slice(0, pointCount),
    u: set.u.slice(0, pointCount),
    along: set.along.slice(0, pointCount),
    shade: set.shade.slice(0, pointCount),
    depth: set.depth.slice(0, pointCount),
  };
}
