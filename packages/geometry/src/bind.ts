/**
 * The bind: a few turns of the thread in hand that pin a bunch of fibers to
 * the armature. A tail (tail.ts), a bunch that is tied in (tiein.ts) and a
 * wing case (wingcase.ts) are held by one, and it is read and built alike for
 * all three.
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
import type { WrapGeometry } from "./types";

/** How many turns of thread pin a bunch, and how far apart they are, in widths of the thread. */
export const BIND_TURNS = 5;
export const BIND_PITCH = 1.25;

/** The most fibers one bunch may have. */
export const MAX_BUNCH_FIBERS = 64;

const TWO_PI = 2 * Math.PI;

export const isStation = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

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
  const positions = Float32Array.from(wrap.positions);
  const normals = Float32Array.from(wrap.normals);
  const [outerSin, outerCos] = sinCos(spread);
  for (let v = 0; v < wrap.vertexCount; v++) {
    const [y, z] = [positions[3 * v + 1]!, positions[3 * v + 2]!];
    const off = Math.sqrt(y * y + z * z);
    const [c, s] = [y / off, Math.abs(z) / off];
    if (c >= outerCos) continue;
    const rest_mm = restOf(off);
    // The line that touches both circles, the armature's and the outermost fiber's, faces this far round from that fiber, as a cosine and a sine.
    const faces = (rest_mm - radius_mm) / (rest_mm + radius_mm);
    const facesSin = Math.sqrt(1 - faces * faces);
    // How far round from the outermost fiber on its side.
    const past = c * outerCos + s * outerSin;
    const thickness_mm = off - (rest_mm + 2 * radius_mm);
    let at_mm = rest_mm + thickness_mm;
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
