/**
 * The bind: a few turns of the thread in hand that pin a bunch of fibers to
 * the armature. A tail (tail.ts), a bunch that is tied in (tiein.ts) and a
 * wing case (wingcase.ts) are held by one, and it is read and built alike for
 * all three. A wire that is tied in (wiretie.ts) is pinned the same way, as a
 * bunch of one under the hook.
 *
 * The fibers lie on the top of the armature under it, side by side in one
 * layer, touching. The turns are BIND_PITCH of the thread's widths apart, so
 * that each of them shows, and are pulled tight. They lie on the fibers where
 * the fibers are, run straight from the outermost of them down to the armature
 * on either side, and lie on the armature below.
 */
import type { Material, MaterialLibrary } from "@hnyta/schema";
import { figure, shown } from "./shown";
import { materialNamed, positive } from "./surface";
import { sinCos } from "./trig";
import type { RadiusProfile, WrapGeometry } from "./types";

/** How many turns of thread pin a bunch, and how far apart they are, in widths of the thread. */
export const BIND_TURNS = 5;
export const BIND_PITCH = 1.25;

/** The most fibers one bunch may have. */
export const MAX_BUNCH_FIBERS = 64;

const TWO_PI = 2 * Math.PI;

export const isStation = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

/** Closer than this, two distances along the zone are the same one: rounding only, in stations. 1 less 0.99 is a hair over 0.01. */
const SAME_STATION = 1e-9;

/** Whether one station is no further from another than `most`, for a step that finds what an earlier one tied in by where it is. */
export const isWithin = (station: number, of: number, most: number): boolean => Math.abs(station - of) <= most + SAME_STATION;

/** A material by its id, or nothing where the library has none by that. */
export const materialOf = (id: string, materials: MaterialLibrary): Material | undefined => (Object.prototype.hasOwnProperty.call(materials, id) ? materials[id] : undefined);

/** How long a bind of BIND_TURNS turns is, in millimetres: a pass of thread covers one width more than its turns travel. */
export const bindLength = (width_mm: number): number => (BIND_TURNS * BIND_PITCH + 1) * width_mm;

/** The width of the thread that is to pin something: the last one laid before the step. `what` starts the reason it is refused for, as "a tail is pinned". */
export function pinningWidth(thread: string | undefined, materials: MaterialLibrary, what: string): number {
  if (thread === undefined) throw new Error(`${what} with the thread laid before it, and no thread is laid before this step`);
  const pinned = materialNamed(thread, materials);
  if (pinned.kind !== "thread") throw new Error(`${what} with thread, but ${shown(thread)} is a material of kind ${shown(pinned.kind)}`);
  positive(pinned.flatWidth_mm, `${shown(thread)}'s flatWidth_mm`);
  return pinned.flatWidth_mm;
}

/** Refuses a number of fibers that is not a whole one from 1 up to MAX_BUNCH_FIBERS. */
export function checkCount(count: unknown): void {
  if (!(typeof count === "number" && Number.isInteger(count) && count >= 1 && count <= MAX_BUNCH_FIBERS)) {
    throw new Error(`count is a whole number of fibers from 1 to ${MAX_BUNCH_FIBERS}, got ${shown(count)}`);
  }
}

/** Whether so many fibers fit side by side round the armature, their middles this far from its axis: next to each other, two middles are a chord of that circle apart. */
const fitsRound = (count: number, middle_mm: number, radius_mm: number): boolean => count < 2 || sinCos(Math.PI / count)[0] * middle_mm >= radius_mm;

/** The angle between two fibers that lie side by side on a round surface, their middles a radius over it. Refused when so many do not fit round it. */
export function sideBySide(count: number, rest_mm: number, radius_mm: number): number {
  const middle_mm = rest_mm + radius_mm;
  if (!fitsRound(count, middle_mm, radius_mm)) {
    let most = count;
    while (!fitsRound(most, middle_mm, radius_mm)) most--;
    throw new Error(`${count} fibers ${figure(2 * radius_mm)} mm thick do not fit side by side round a surface of ${figure(rest_mm)} mm: at most ${most} do`);
  }
  // Two of them touch at twice the angle whose sine is their radius over their middles'. Twice its tangent is a little more, and
  // exact on every engine. So they lie a hair apart, or evenly spaced where that is more than there is room for.
  const sine = radius_mm / middle_mm;
  return Math.min((2 * sine) / Math.sqrt(1 - sine * sine), TWO_PI / count);
}

/** Turns that lie on a round surface, half a turn further round: what was on top of the armature is under it. */
export function halfRound(wrap: WrapGeometry): WrapGeometry {
  const turned = (values: Float32Array): Float32Array => values.map((value, i) => (i % 3 === 0 ? value : -value));
  return { ...wrap, positions: turned(wrap.positions), normals: turned(wrap.normals) };
}

/** What a turn that pins a bunch has under it at one of its points: how far from the axis the surface is under the bunch, and where the thread lies on it beside the bunch, and how far over what it is wound on the point is. */
export interface Lies {
  readonly rest_mm: number;
  readonly beside_mm: number;
  readonly over_mm: number;
}

/**
 * The turns that pin a bunch, drawn tight: each of their points is brought in
 * toward the axis as far as thread pulled tight round the armature and the
 * fibers lies there. `wrap` goes round the surface and a fiber's diameter over
 * it, `restOf` says how far the surface is from the axis under a point that is
 * so far from it, and the fibers' middles are from `-spread` to `spread`, as
 * angles from the top.
 *
 * Over the fibers that is where the thread already is. From the outermost one
 * on either side it runs straight to where it meets the armature, on the line
 * that touches both, and from there it lies on the armature.
 */
export function drawnTight(wrap: WrapGeometry, restOf: (off_mm: number) => number, radius_mm: number, spread: number): WrapGeometry {
  return drawnTightOver(
    wrap,
    (_along_mm, off_mm) => {
      const rest_mm = restOf(off_mm);
      return { rest_mm, beside_mm: rest_mm, over_mm: off_mm - (rest_mm + 2 * radius_mm) };
    },
    radius_mm,
    spread,
  );
}

/**
 * The same where the surface is not alike all the way along the bunch, or all
 * the way round. `liesOf` is asked about every point that is not over the
 * bunch: where it is along the zone, how far from the axis, and the cosine of
 * its angle from the middle of the bunch.
 */
export function drawnTightOver(wrap: WrapGeometry, liesOf: (along_mm: number, off_mm: number, facing: number) => Lies, radius_mm: number, spread: number): WrapGeometry {
  const positions = Float32Array.from(wrap.positions);
  const normals = Float32Array.from(wrap.normals);
  const [outerSin, outerCos] = sinCos(spread);
  for (let v = 0; v < wrap.vertexCount; v++) {
    const y = positions[3 * v + 1]!;
    const z = positions[3 * v + 2]!;
    const off = Math.sqrt(y * y + z * z);
    const c = y / off;
    const s = Math.abs(z) / off;
    if (c >= outerCos) continue;
    const { rest_mm, beside_mm, over_mm } = liesOf(positions[3 * v]!, off, c);
    // The line that touches both circles, the armature's and the outermost fiber's, faces this far round from that fiber, as a cosine and a sine.
    const faces = (beside_mm - radius_mm) / (rest_mm + radius_mm);
    const facesSin = Math.sqrt(1 - faces * faces);
    // How far round from the outermost fiber on its side.
    const past = c * outerCos + s * outerSin;
    let at_mm = beside_mm + over_mm;
    let normal: readonly [number, number] = [c, s];
    if (past > faces) {
      const pastSin = s * outerCos - c * outerSin;
      const reach_mm = at_mm / (past * faces + pastSin * facesSin);
      // Next to the fiber the thread still goes round it.
      if (reach_mm >= off) continue;
      at_mm = reach_mm;
      normal = [outerCos * faces - outerSin * facesSin, outerSin * faces + outerCos * facesSin];
    }
    const side = z < 0 ? -1 : 1;
    positions[3 * v + 1] = at_mm * c;
    positions[3 * v + 2] = side * at_mm * s;
    normals[3 * v + 1] = normal[0];
    normals[3 * v + 2] = side * normal[1];
  }
  return { ...wrap, positions, normals };
}

/** What stands out under the hook alone: the end of a rib's wire, or a wire that is tied in there. */
export interface UnderHook {
  /** How far out it reaches, at each sample of the surface, and 0 where nothing stands out so. */
  readonly heights: Pick<RadiusProfile, "radii_mm">;
  /** How thick the end of a rib is there with the thread round it, as a radius, or 0 where no rib is tied off. */
  readonly radius_mm: number;
}

/**
 * How thick what stands out under the hook is taken to be, as the radius of
 * something round. `lowest_mm` is how far out it reaches, and `beside_mm` how
 * high the surface is to its sides. It is no less than would lie on that
 * surface. It is no less than what is known of it either, for a wire is sunk in,
 * and wider with a thread round it than it stands out: but no thicker than the
 * armature for that, so that a thread over it lies on the sides of the armature.
 */
export const roundUnder = (beside_mm: number, lowest_mm: number, radius_mm: number): number => Math.max((lowest_mm - beside_mm) / 2, Math.min(radius_mm, beside_mm));

/**
 * How far from the axis a thread lies that is pulled tight over a wire which is
 * bound under the hook. `lowest_mm` is how far out the wire reaches, `beside_mm`
 * how high the surface is to its sides, `radius_mm` how thick the wire is at the
 * least (roundUnder), and `cos` the cosine of the place's angle from straight
 * down. The thread runs straight from the wire to where it meets the surface,
 * on the line that touches both, and lies on the surface from there.
 */
export function overWire(beside_mm: number, lowest_mm: number, radius_mm: number, cos: number): number {
  if (!(lowest_mm > beside_mm)) return beside_mm;
  const round_mm = roundUnder(beside_mm, lowest_mm, radius_mm);
  // That line faces this far round from the wire, as a cosine: less than 0 where the wire is thicker than the armature.
  const faces = (beside_mm - round_mm) / (lowest_mm - round_mm);
  if (!(cos > faces)) return beside_mm;
  const toward = cos * faces + Math.sqrt((1 - cos * cos) * (1 - faces * faces));
  // Over the wire itself the thread is no further out than the wire is.
  return toward * lowest_mm > beside_mm ? beside_mm / toward : lowest_mm;
}

/** The cosine of the angle from straight down of a place that is half a piece nearer to that, as `half` gives the piece: the sine and the cosine of half its angle. A straight piece of thread that ends at two places so high as this says clears what is under its middle. */
export const nearerDown = (cos: number, [halfSin, halfCos]: readonly [number, number]): number => (cos >= halfCos ? 1 : cos * halfCos + Math.sqrt(1 - cos * cos) * halfSin);

/** How far to either side of straight down the underside of the armature reaches, as a cosine: 60 degrees. A wire that is tied in under the hook, and the thread that runs from it to the armature, lie within that. */
export const UNDERSIDE_COS = 0.5;

/**
 * The underside of the armature after a bunch is bound on top of it. `over` is
 * the surface the step leaves, which is round and as high as the fibers and
 * the turns over them. Under the hook there are no fibers, and the same turns
 * lie on what was there: so the underside is that and the thread, unless the
 * bunch goes so far round that it, or the thread on its way down from it, is
 * there too. `turns` is the surface the turns alone leave, and the rest is
 * drawnTight's.
 */
export function undersideOf(under: RadiusProfile, over: RadiusProfile, turns: RadiusProfile, rest_mm: number, radius_mm: number, spread: number): RadiusProfile {
  // The edge of the underside, seen from the outermost fiber on its side: as a cosine and a sine.
  const [outerSin, outerCos] = sinCos(Math.min(spread, Math.PI));
  const edgeSin = Math.sqrt(1 - UNDERSIDE_COS * UNDERSIDE_COS);
  const past = edgeSin * outerSin - UNDERSIDE_COS * outerCos;
  const pastSin = edgeSin * outerCos + UNDERSIDE_COS * outerSin;
  // The bunch itself goes further round than that edge.
  if (!(pastSin > 0)) return over;
  const faces = (rest_mm - radius_mm) / (rest_mm + radius_mm);
  // How much further out than on the armature the thread is there.
  const further = past > faces ? 1 / (past * faces + pastSin * Math.sqrt(1 - faces * faces)) : 1;
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  for (let i = 0; i < radii_mm.length; i++) {
    const top_mm = turns.radii_mm[i]!;
    if (!(top_mm > radii_mm[i]!)) continue;
    const to = Math.min(top_mm, (top_mm - 2 * radius_mm) * further);
    if (!(to > radii_mm[i]!)) continue;
    radii_mm[i] = to;
    cornerRadii_mm[i] = to;
  }
  return { radii_mm, cornerRadii_mm };
}
