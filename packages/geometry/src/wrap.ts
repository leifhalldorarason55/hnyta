/**
 * The thread_wrap operation: thread laid on the tying zone in turns, from one
 * station to another, in one or more passes.
 *
 * THE RIBBON
 * Thread is drawn as a ribbon: one sheet of triangles on the outer face of the
 * thread, with its two edges a thread's width apart along the axis. Its other
 * faces lie against the armature or against the turns beside it, so they are
 * not made. At its outline, and where its turns stand apart, one can see past an
 * edge to the underside of the turns behind, so a renderer shows the sheet from
 * both sides.
 * Each vertex's normal is the direction out of the surface its cross-section
 * rests on. Where the thread climbs onto a body far taller than it is wide, a
 * triangle between two cross-sections can lean more than a right angle from
 * one of their normals. Its winding still faces out.
 *
 * THE SURFACE IT LIES ON
 * The thread lies on the surface that `under` describes (types.ts,
 * RadiusProfile): a regular hexagon with rounded corners, which is a circle on
 * a hook or a round tube. The ribbon's sheet is that surface moved out by the
 * thread's thickness, which is the same kind of shape with its corners rounded
 * by that much more. So on a hex tube the thread runs straight across each flat
 * and bends around each corner, and on a round surface it is a helix.
 *
 * Where `under` is not the same all along, the thread rests on what is under
 * it near each cross-section:
 * - The step's shape is the smallest such rounded hexagon that holds every
 *   section of `under` from `from` to `to`. Its places round the perimeter,
 *   moved out to each pass's offset, give every cross-section its direction
 *   from the axis, so the turns stay in step however the surface changes.
 *   Where that hexagon's flats are all but gone, shorter than two of
 *   MIN_STEP_MM, its places would crowd at each end of every flat, so they
 *   are taken on the circle through its corners instead. The cross-sections
 *   still lie on the surface they rest on, as below, and every edge between
 *   them is checked as below, so such a step takes four to six times as long
 *   as on a circle, and up to about fifteen times where a corner's pieces are
 *   as long as they may be and most edges are halved.
 * - Each cross-section rests on the smallest rounded hexagon that holds every
 *   section of `under` across its width and a sixth of a pitch either side, a
 *   width further for each pass after the first, as the reach_mm comment says,
 *   and never past `from` or `to`, where no thread lies. It lies where its
 *   direction meets that shape moved out by its offset.
 * - Where the straight edge between two cross-sections would come more than a
 *   quarter of a thickness closer to what is under them both than they are,
 *   a cross-section is added half way between them, until none does.
 * So the thread never sinks into what is under it.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings)
 * - `from` and `to` are where the thread's edges stop. The middle of the
 *   thread runs from half a width inside `from` to half a width inside `to`,
 *   so a pass makes (span - width) / pitch turns.
 * - The pitch is how far the thread moves along the axis in one turn, from
 *   the middle of a turn to the middle of the next: pitch_mm if the step gives
 *   it. If the step gives `turns` instead, each pass makes exactly that many
 *   turns. If it gives neither, turns touch: the pitch is the thread's width.
 *   A pitch under the width would lay turns over each other, and is refused.
 * - Turns go round in the standard sense, over the top and away from the tier
 *   (increasing angle from +Y toward +Z, a positive rotation about +X),
 *   whichever way the thread travels along the axis. thread_wrap has no
 *   direction field, so this is the only reading. The first turn starts on
 *   top: at +Y, the middle of a hex tube's top flat.
 * - With more than one layer, the first pass goes from `from` to `to` and the
 *   next ones go back and forth. Pass k lies on `under` plus k thicknesses.
 *   Between two passes the thread makes one turn in place, rising by a
 *   thickness as it goes round.
 * On a surface that is the same all along, unroll the sheet and the middle of
 * the thread is a straight line in each pass: it moves along the axis by the
 * pitch for each time it goes round. Elsewhere it still moves along the axis
 * by the pitch for each time it goes round, and by the same amount for each
 * part of a turn measured on the step's shape.
 * The edges are a width apart along the axis, not across the thread, so a
 * thread that climbs steeply looks narrower than it is: at the library's
 * pitches by less than a part in a hundred, at 45 degrees by about 30 percent.
 *
 * SAMPLING
 * One turn is cut into places once, on the step's shape moved out by all the
 * layers, and every pass and every turn between passes uses the same places,
 * so no turn pokes through the one above. A place sits at every joint between
 * a flat and a corner. Along each corner, or round a circle, the places are
 * close enough that the straight edge between two of them dips under the sheet
 * by at most a quarter of the thread's thickness; an inner sheet's corners are
 * rounded by less, so at the same angle its edges dip less. A flat is cut into
 * pieces no longer than that step would be on the circle through the sheet's
 * corners, so that drawing the thread a little at a time moves at an even
 * pace. A pass ends where its turns run out, and has a cross-section there
 * too. Where the surface is not the same all along, cross-sections are added
 * between these, as above.
 * Each cross-section's u is the turns the thread has made before it over all
 * the step's turns, totalTurns. A player that moves its progress evenly then
 * lays the same number of turns each second on every pass and on each turn
 * between passes, though an outer pass's turns are longer than an inner one's.
 *
 * WHAT IT DOES NOT DO YET
 * It knows nothing of the loose end that a fly's first thread is started over:
 * that is made beside it (threadend.ts), and its turns lie as they would
 * without one. The seed is accepted because every operation takes one
 * (docs/ARCHITECTURE.md, section 4), and a thread base uses no randomness.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { cornerRadiusAt, frameAtStation, profileRadiusAt } from "./armature";
import { figure, shown } from "./shown";
import { checkEnds, checkProfile, materialNamed, positive } from "./surface";
import { sinCos } from "./trig";
import { HEX_FLATS_PER_CORNERS } from "./tube";
import type { ArmatureGeometry, RadiusProfile, WrapGeometry } from "./types";
import { putTriangle } from "./vec3";

/** The parameters of a thread_wrap step, as the schema defines them. */
export type ThreadWrapParams = Extract<Step, { op: "thread_wrap" }>["params"];

/** What a thread_wrap makes. */
export interface ThreadWrapResult {
  /** The ribbon. */
  readonly geometry: WrapGeometry;
  /** The id of the thread it is drawn in, in the materials library. */
  readonly material: string;
  /** The surface after this step: `under`, raised where the thread lies, for the next step to stack on. */
  readonly over: RadiusProfile;
  /**
   * How many times the thread goes round: every pass's turns, and the one
   * turn in place between each pass and the next. A player paces the thread
   * by it.
   */
  readonly totalTurns: number;
}

/** The most turns one step may make, its passes and the turns between them together. */
export const MAX_WRAP_TURNS = 2000;

/**
 * The most segments one step may have: 100,000 triangles. A phone draws about
 * 150,000 for the whole fly (docs/ARCHITECTURE.md, section 7).
 */
export const MAX_WRAP_SEGMENTS = 50_000;

/**
 * In millimetres: a pass's start or end closer than this to a place takes
 * that place, and a step's shape whose flats are shorter than two of this is
 * cut as a circle, so no two places on the outermost sheet come closer than
 * this for a thread thicker than about a micrometre. Cross-sections
 * that rest on a thinner part of `under` are cast onto it, and come closer
 * together there in proportion.
 */
const MIN_STEP_MM = 1e-3;

/** A pitch this much under the thread's width, as a fraction of it, still counts as touching turns: rounding, not overlap. */
const PITCH_TOLERANCE = 1e-9;

const H = HEX_FLATS_PER_CORNERS;
const ARC = Math.PI / 3;
const TWO_PI = 2 * Math.PI;
type Pair = readonly [n: number, b: number];

/** The corners of a hexagon one unit from the axis, at 30, 90, ... 330 degrees from +Y toward +Z: [along +Y, along +Z]. */
const CORNERS: readonly Pair[] = [
  [H, 0.5],
  [0, 1],
  [-H, 0.5],
  [-H, -0.5],
  [0, -1],
  [H, -0.5],
];
/** The directions of the flats, at 0, 60, ... 300 degrees: [cos, sin]. */
const FLAT_NORMALS: readonly Pair[] = [
  [1, 0],
  [0.5, H],
  [-0.5, H],
  [-1, 0],
  [-0.5, -H],
  [0.5, -H],
];
/** The middle of the top flat of that hexagon. */
const TOP_MIDDLE: Pair = [H, 0];

/**
 * One piece of the perimeter. Going round from the middle of the top flat:
 * half the top flat, then six times a corner and the flat after it, the last
 * flat being the other half of the top one. Positions are given on a hexagon
 * one unit from the axis, before its corners are rounded: a flat runs from one
 * point to another, and a corner stays on one point while the direction turns
 * through 60 degrees.
 */
interface Piece {
  readonly arc: boolean;
  readonly from: Pair;
  readonly to: Pair;
  /** The direction at the start, in radians from +Y toward +Z. */
  readonly angle: number;
  /** The direction at the start and at the end: [cos, sin], exact. */
  readonly startNormal: Pair;
  readonly endNormal: Pair;
  /** Length in units of the sharp hexagon's corner distance: 1 for a flat, 0.5 for a half flat, 0 for a corner. */
  readonly flatUnits: number;
}

const PIECES: readonly Piece[] = (() => {
  const pieces: Piece[] = [{ arc: false, from: TOP_MIDDLE, to: CORNERS[0]!, angle: 0, startNormal: FLAT_NORMALS[0]!, endNormal: FLAT_NORMALS[0]!, flatUnits: 0.5 }];
  for (let k = 0; k < 6; k++) {
    const corner = CORNERS[k]!;
    const before = FLAT_NORMALS[k]!;
    const after = FLAT_NORMALS[(k + 1) % 6]!;
    pieces.push({ arc: true, from: corner, to: corner, angle: k * ARC, startNormal: before, endNormal: after, flatUnits: 0 });
    const last = k === 5;
    pieces.push({
      arc: false,
      from: corner,
      to: last ? TOP_MIDDLE : CORNERS[k + 1]!,
      angle: last ? 0 : (k + 1) * ARC,
      startNormal: after,
      endNormal: after,
      flatUnits: last ? 0.5 : 1,
    });
  }
  return pieces;
})();

/** For each piece, the flat units and the corner angle of the pieces before it. */
const FLAT_UNITS_BEFORE: readonly number[] = PIECES.map((_, p) => PIECES.slice(0, p).reduce((sum, piece) => sum + piece.flatUnits, 0));
const ARC_BEFORE: readonly number[] = PIECES.map((_, p) => PIECES.slice(0, p).filter((piece) => piece.arc).length * ARC);

/** A point on the perimeter, whatever the shape's size: a piece, and how far along it from 0 to 1. */
interface Place {
  readonly piece: number;
  readonly along: number;
}

/**
 * A cross-section's shape: the corner distance `sharp` of the sharp hexagon
 * inside it (0 for a circle), and the radius `round` its corners are rounded by.
 */
export interface Shape {
  readonly sharp: number;
  readonly round: number;
}

const pieceLength = (piece: Piece, shape: Shape): number => (piece.arc ? ARC * shape.round : piece.flatUnits * shape.sharp);
const perimeter = (shape: Shape): number => 6 * shape.sharp + TWO_PI * shape.round;

/** How far round the perimeter a place is, as a fraction of a turn from 0 to 1. */
function turnOf(place: Place, shape: Shape): number {
  const piece = PIECES[place.piece]!;
  const flat = FLAT_UNITS_BEFORE[place.piece]! + (piece.arc ? 0 : place.along * piece.flatUnits);
  const arc = ARC_BEFORE[place.piece]! + (piece.arc ? place.along * ARC : 0);
  return (shape.sharp * flat + shape.round * arc) / perimeter(shape);
}

/** The place a fraction of a turn round the perimeter, from 0 up to 1. */
function placeAt(turn: number, shape: Shape): Place {
  let left = turn * perimeter(shape);
  let last = 0;
  for (let p = 0; p < PIECES.length; p++) {
    const length = pieceLength(PIECES[p]!, shape);
    if (!(length > 0)) continue;
    last = p;
    if (left <= length) return { piece: p, along: Math.max(0, left / length) };
    left -= length;
  }
  return { piece: last, along: 1 };
}

/** A place on a hexagon one unit from the axis: the point it rounds, and the direction out of the surface there. */
function pointOf(place: Place): { readonly at: Pair; readonly normal: Pair } {
  const piece = PIECES[place.piece]!;
  const a = place.along;
  if (!piece.arc) {
    return { at: [piece.from[0] + (piece.to[0] - piece.from[0]) * a, piece.from[1] + (piece.to[1] - piece.from[1]) * a], normal: piece.startNormal };
  }
  if (a === 0) return { at: piece.from, normal: piece.startNormal };
  if (a === 1) return { at: piece.from, normal: piece.endNormal };
  const [sin, cos] = sinCos(piece.angle + a * ARC);
  return { at: piece.from, normal: [cos, sin] };
}

/**
 * The places one turn is cut at, from the top, for every pass and every turn
 * between passes. It is cut for the outermost sheet, whose corners are
 * rounded by the most and so need the finest angle steps; an inner sheet's
 * corners are rounded by less, so at the same angle step its chords dip less.
 * Where a pass ends between two places, the walk adds a cross-section there.
 */
function gridOf(outer: Shape, thickness_mm: number): Place[] {
  // A chord through an angle d of a circle of radius r dips under it by r (1 - cos(d / 2)) <= r d^2 / 8,
  // so d = sqrt(2 t / r) keeps the dip under t / 4 without an inverse cosine.
  const arcStep = Math.sqrt((2 * thickness_mm) / outer.round);
  const arcPieces = Math.max(1, Math.ceil(ARC / arcStep));
  // The same step on the circle through the sheet's corners, as a length: sqrt(2 t / R) * R.
  const flatStep = Math.sqrt(2 * thickness_mm * (outer.sharp + outer.round));
  const counts = PIECES.map((piece) => {
    const length = pieceLength(piece, outer);
    return length > 0 ? (piece.arc ? arcPieces : Math.max(1, Math.ceil(length / flatStep))) : 0;
  });
  const perTurn = counts.reduce((sum, count) => sum + count, 0);
  if (perTurn > MAX_WRAP_SEGMENTS) {
    throw new Error(`one turn of this thread would need ${perTurn} segments, more than the ${MAX_WRAP_SEGMENTS} one step may have; its thickness_mm is too small for the surface`);
  }
  const places: Place[] = [];
  counts.forEach((count, p) => {
    for (let i = 0; i < count; i++) places.push({ piece: p, along: i / count });
  });
  return places;
}

/** A section of `under`: its radius (to the corners) and its rounding, and the distance to its flats. */
interface Section {
  readonly radius: number;
  readonly corner: number;
  readonly flat: number;
}

const sectionOf = (radius: number, corner: number): Section => ({ radius, corner, flat: (radius - corner) * H + corner });
/** A shape's radius to its corners and its rounding, as a profile records them. */
const pair = (shape: Shape): [radius: number, corner: number] => [shape.sharp + shape.round, shape.round];

/**
 * The smallest rounded hexagon that holds every one of some sections. One
 * rounded hexagon holds another exactly when it reaches at least as far both
 * at its corners and at its flats, so this is the one whose corners reach as
 * far as the farthest corners and whose flats reach as far as the farthest
 * flats. Where one section reaches farthest both ways, it is that section.
 */
function hull(sections: readonly Section[]): Shape {
  let radius = 0;
  let flat = 0;
  for (const section of sections) {
    radius = Math.max(radius, section.radius);
    flat = Math.max(flat, section.flat);
  }
  const widest = sections.find((section) => section.radius === radius && section.flat === flat);
  if (widest) return { sharp: widest.radius - widest.corner, round: widest.corner };
  // Corners at R and flats at h: R = c + f and h = c cos 30 + f, so c = (R - h) / (1 - cos 30).
  const sharp = Math.min(radius, Math.max(0, (radius - flat) / (1 - H)));
  return { sharp, round: radius - sharp };
}

/** How far a sample of a surface reaches at its flats. */
const flatAt = ({ radii_mm, cornerRadii_mm }: RadiusProfile, i: number): number => (radii_mm[i]! - cornerRadii_mm[i]!) * H + cornerRadii_mm[i]!;

/** The surface between two stations, which may come in either order: the hull of every section of `under` there. */
export function restingOn(under: RadiusProfile, a: number, b: number): Shape {
  const radii = under.radii_mm;
  const last = radii.length - 1;
  const lo = Math.max(0, Math.min(a, b));
  const hi = Math.min(1, Math.max(a, b));
  const end = Math.floor(hi * last);
  let widest = -1;
  let farthest = 0;
  for (let i = Math.ceil(lo * last); i <= end; i++) {
    const flat = flatAt(under, i);
    if (widest < 0 || radii[i]! > radii[widest]! || (radii[i] === radii[widest] && flat > flatAt(under, widest))) widest = i;
    farthest = Math.max(farthest, flat);
  }
  return hullBetween(under, lo, hi, widest, farthest);
}

/**
 * The hull of the sections at two stations, read between samples, and of the
 * samples between them, the same as hull() gives for all of those in that
 * order. `widest` is the first of the samples that reaches farthest at its
 * corners, and of those alike in that at its flats, or -1 without a sample, and
 * `farthest` how far any of them reaches at its flats.
 */
function hullBetween(under: RadiusProfile, lo: number, hi: number, widest: number, farthest: number): Shape {
  const front = sectionOf(profileRadiusAt(under, lo), cornerRadiusAt(under, lo));
  const rear = sectionOf(profileRadiusAt(under, hi), cornerRadiusAt(under, hi));
  let radius = Math.max(front.radius, rear.radius);
  let flat = Math.max(front.flat, rear.flat);
  if (widest >= 0) {
    radius = Math.max(radius, under.radii_mm[widest]!);
    flat = Math.max(flat, farthest);
  }
  if (front.radius === radius && front.flat === flat) return { sharp: front.radius - front.corner, round: front.corner };
  if (rear.radius === radius && rear.flat === flat) return { sharp: rear.radius - rear.corner, round: rear.corner };
  if (widest >= 0 && under.radii_mm[widest] === radius && flatAt(under, widest) === flat) return { sharp: radius - under.cornerRadii_mm[widest]!, round: under.cornerRadii_mm[widest]! };
  const sharp = Math.min(radius, Math.max(0, (radius - flat) / (1 - H)));
  return { sharp, round: radius - sharp };
}

/**
 * What restingOn gives, for a window that never moves back: in each call, both
 * stations are at least as far toward station 1 as in the call before. The samples
 * come in at the rear of the window and leave at its front, and two queues keep the ones
 * that can still be the farthest, so sliding the window along the whole
 * profile takes time in proportion to its samples, not to their square.
 */
function slidingRest(under: RadiusProfile): (a: number, b: number) => Shape {
  const radii = under.radii_mm;
  const last = radii.length - 1;
  const flatOf = (i: number): number => flatAt(under, i);
  // Samples in the window that can still reach farthest, the front one farthest. `widest`: by radius, then by flat, the
  // earlier of two alike first, as hull() takes the first section that reaches farthest both ways. `farthest`: by flat.
  const widest: number[] = [];
  const farthest: number[] = [];
  let widestFront = 0;
  let farthestFront = 0;
  let next = 0;
  return (a, b) => {
    const lo = Math.max(0, Math.min(a, b));
    const hi = Math.min(1, Math.max(a, b));
    const first = Math.ceil(lo * last);
    const end = Math.floor(hi * last);
    for (next = Math.max(next, first); next <= end; next++) {
      const radius = radii[next]!;
      const flat = flatOf(next);
      while (widest.length > widestFront) {
        const back = widest[widest.length - 1]!;
        if (radii[back]! > radius || (radii[back] === radius && flatOf(back) >= flat)) break;
        widest.pop();
      }
      widest.push(next);
      while (farthest.length > farthestFront && flatOf(farthest[farthest.length - 1]!) <= flat) farthest.pop();
      farthest.push(next);
    }
    while (widestFront < widest.length && widest[widestFront]! < first) widestFront++;
    while (farthestFront < farthest.length && farthest[farthestFront]! < first) farthestFront++;
    const isEmpty = widestFront === widest.length;
    return hullBetween(under, lo, hi, isEmpty ? -1 : widest[widestFront]!, isEmpty ? 0 : flatOf(farthest[farthestFront]!));
  };
}

/**
 * Where a ray from the axis leaves a rounded hexagon: the point and the
 * direction out of the surface there. `u` is a unit direction [along +Y,
 * along +Z].
 */
function exitOf(u: Pair, shape: Shape): { readonly at: Pair; readonly normal: Pair } {
  const { sharp: c, round: r } = shape;
  if (c === 0) return { at: [r * u[0], r * u[1]], normal: u };
  // The ray leaves the hexagon of the flats, moved out by r, through the flat it meets first.
  let leave = Infinity;
  let flat = 0;
  FLAT_NORMALS.forEach((normal, j) => {
    const towards = normal[0] * u[0] + normal[1] * u[1];
    if (towards > 0) {
      const s = (c * H + r) / towards;
      if (s < leave) {
        leave = s;
        flat = j;
      }
    }
  });
  const normal = FLAT_NORMALS[flat]!;
  const at: Pair = [leave * u[0], leave * u[1]];
  // How far along that flat from its middle, toward the next corner round.
  const along = -normal[1] * at[0] + normal[0] * at[1];
  if (Math.abs(along) <= c / 2) return { at, normal };
  // Past the flat's end, the surface is the rounded corner there: a circle of radius r about the hexagon's corner.
  const corner = CORNERS[along > 0 ? flat : (flat + 5) % 6]!;
  const p: Pair = [c * corner[0], c * corner[1]];
  const up = u[0] * p[0] + u[1] * p[1];
  // How far the corner lies from the ray, across it. Worked out directly, not as c * c - up * up, which loses every digit
  // of a corner rounded by a nanometre about a point a millimetre out.
  const across = u[0] * p[1] - u[1] * p[0];
  const s = up + Math.sqrt(Math.max(0, r * r - across * across));
  const hit: Pair = [s * u[0], s * u[1]];
  const out: Pair = [hit[0] - p[0], hit[1] - p[1]];
  const length = Math.sqrt(out[0] * out[0] + out[1] * out[1]);
  return { at: hit, normal: [out[0] / length, out[1] / length] };
}

/** How far a point lies from a sharp hexagon with corners `c` from the axis; 0 inside it. */
function fromSharp(n: number, b: number, c: number): number {
  if (c === 0) return Math.sqrt(n * n + b * b);
  let inside = true;
  for (const normal of FLAT_NORMALS) if (normal[0] * n + normal[1] * b > c * H) inside = false;
  if (inside) return 0;
  let nearest = Infinity;
  for (let j = 0; j < 6; j++) {
    const a = CORNERS[(j + 5) % 6]!;
    const e = CORNERS[j]!;
    const ax = c * a[0];
    const ay = c * a[1];
    const ex = c * e[0] - ax;
    const ey = c * e[1] - ay;
    const t = Math.max(0, Math.min(1, ((n - ax) * ex + (b - ay) * ey) / (ex * ex + ey * ey)));
    const dx = n - ax - t * ex;
    const dy = b - ay - t * ey;
    nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy));
  }
  return nearest;
}

/** One of the places a level turn is cut at: how far round it is, from 0 up to 1, the point it rounds on a hexagon one unit from the axis, and the direction out of the surface there, both [along +Y, along +Z]. */
export interface PlaceRound {
  readonly turn: number;
  readonly at: Pair;
  readonly normal: Pair;
}

/**
 * One turn of thread round a surface that is the same all along, for turns
 * that are laid level (whip.ts): the places it is cut at, as threadWrap cuts a
 * turn, but begun under the armature, which looks the same from below as from
 * above. On a surface of any size with flats in the same directions, a place
 * lies at `sharp` times its point and `round` times its direction.
 */
export function onceRound(rest: Shape, thickness_mm: number): PlaceRound[] {
  const sheet = rest.sharp < 2 * MIN_STEP_MM ? { sharp: 0, round: rest.sharp + rest.round + thickness_mm } : { sharp: rest.sharp, round: rest.round + thickness_mm };
  return gridOf(sheet, thickness_mm).map((place) => {
    const { at, normal } = pointOf(place);
    return { turn: turnOf(place, sheet), at: [-at[0], -at[1]], normal: [-normal[0], -normal[1]] };
  });
}

/** A surface with a level ring round it, over its samples from `first` to `end`, both counted. Each keeps all it held, as `raise` has it. */
export function ringed(under: RadiusProfile, first: number, end: number, ring: Shape): RadiusProfile {
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  const thread = sectionOf(...pair(ring));
  for (let i = first; i <= end; i++) [radii_mm[i], cornerRadii_mm[i]] = holdingBoth(thread, sectionOf(radii_mm[i]!, cornerRadii_mm[i]!));
  return { radii_mm, cornerRadii_mm };
}

/** The smallest shape that holds the thread and what a sample held, as a profile records it: the thread's own where it holds the other. */
function holdingBoth(thread: Section, own: Section): [radius: number, corner: number] {
  return own.radius <= thread.radius && own.flat <= thread.flat ? [thread.radius, thread.corner] : pair(hull([thread, own]));
}

/**
 * How deep the straight segment between two points goes inside a rounded
 * hexagon, at its deepest; 0 or less if it stays outside. Depth inside is the
 * rounding less the distance to the sharp hexagon. On a round surface that is
 * the axis, so the segment is deepest where it comes nearest to it. Else the
 * depth is concave along a segment, so a golden-section search finds its
 * greatest value.
 */
export function deepestOf(from: Pair, to: Pair, shape: Shape): number {
  if (shape.sharp === 0) {
    const [dn, db] = [to[0] - from[0], to[1] - from[1]];
    const long2 = dn * dn + db * db;
    const s = long2 === 0 ? 0 : Math.max(0, Math.min(1, -(from[0] * dn + from[1] * db) / long2));
    const [n, b] = [from[0] + dn * s, from[1] + db * s];
    return shape.round - Math.sqrt(n * n + b * b);
  }
  const depth = (s: number): number => shape.round - fromSharp(from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, shape.sharp);
  const golden = (Math.sqrt(5) - 1) / 2;
  let lo = 0;
  let hi = 1;
  let x1 = hi - golden * (hi - lo);
  let x2 = lo + golden * (hi - lo);
  let d1 = depth(x1);
  let d2 = depth(x2);
  for (let i = 0; i < 40; i++) {
    if (d1 < d2) {
      lo = x1;
      x1 = x2;
      d1 = d2;
      x2 = lo + golden * (hi - lo);
      d2 = depth(x2);
    } else {
      hi = x2;
      x2 = x1;
      d2 = d1;
      x1 = hi - golden * (hi - lo);
      d1 = depth(x1);
    }
  }
  return Math.max(depth(0), depth(1), d1, d2);
}

/** What a thread_wrap's parameters come to on a surface, once they are checked. */
interface Plan {
  readonly id: string;
  readonly width: number;
  readonly thickness: number;
  readonly layers: number;
  readonly pitch: number;
  /** The turns of one pass, and all the turns of the step. */
  readonly turns: number;
  readonly totalTurns: number;
  /** The most a segment between two places of the grid moves along the axis. */
  readonly segmentAdvance_mm: number;
  /** The lower and the higher of its two stations. */
  readonly lowest: number;
  readonly highest: number;
  /** The step's shape. */
  readonly base: Shape;
}

/** The step's shape moved out: what a pass so far out lies on the outside of. */
const sheetOf = (base: Shape, out_mm: number): Shape => ({ sharp: base.sharp, round: base.round + out_mm });

/** Checks a thread_wrap against the surface it is laid on, and works out what it comes to. */
function planOf(params: ThreadWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary): Plan {
  const id = params.material;
  const material = materialNamed(id, materials);
  if (material.kind !== "thread") throw new Error(`thread_wrap lays thread, but ${shown(id)} is a material of kind ${shown(material.kind)}`);
  const width = material.flatWidth_mm;
  const thickness = material.thickness_mm;
  positive(width, `${shown(id)}'s flatWidth_mm`);
  positive(thickness, `${shown(id)}'s thickness_mm`);
  checkEnds(params);
  if (params.from === params.to) throw new Error(`from and to are the same station (${figure(params.from)}), so there is nothing to wrap`);
  const layers = params.layers ?? 1;
  if (!(typeof layers === "number" && Number.isInteger(layers) && layers >= 1)) throw new Error(`layers is a whole number from 1 up, got ${shown(layers)}`);
  if (params.pitch_mm !== undefined && params.turns !== undefined) throw new Error("give pitch_mm or turns, not both");
  if (params.pitch_mm !== undefined) positive(params.pitch_mm, "pitch_mm");
  if (params.turns !== undefined) positive(params.turns, "turns");
  checkProfile(under, geometry);

  const zone_mm = geometry.tyingZone.length_mm;
  const span = Math.abs(params.to - params.from) * zone_mm;
  if (!(span > width)) {
    throw new Error(`from ${figure(params.from)} to ${figure(params.to)} is ${figure(span)} mm, which leaves no room for a thread ${width} mm wide to travel`);
  }
  const travel = span - width;
  const pitch = params.pitch_mm ?? (params.turns !== undefined ? travel / params.turns : width);
  if (pitch < width * (1 - PITCH_TOLERANCE)) {
    throw new Error(`turns ${figure(pitch)} mm apart would lie over each other, the thread being ${width} mm wide; use a pitch of at least the width, or fewer turns`);
  }
  // A step that gives its turns makes exactly that many, not what dividing by the pitch made of them gives back.
  const turns = params.turns ?? travel / pitch;
  const totalTurns = layers * turns + (layers - 1);
  if (totalTurns > MAX_WRAP_TURNS) throw new Error(`this step makes ${figure(totalTurns)} turns, more than the ${MAX_WRAP_TURNS} one step may make`);

  if (turns < 1) throw new Error(`each pass would make ${figure(turns)} turns; a thread_wrap makes at least one, so use a smaller pitch or more turns`);

  const lowest = Math.min(params.from, params.to);
  const highest = Math.max(params.from, params.to);
  // The step's shape: the surface that holds all of under between from and to. Pass k's sheet is that, out by k + 1 thicknesses.
  // Where its flats are all but gone, the circle through its corners, so no two places round it crowd together.
  const holding = restingOn(under, lowest, highest);
  const base: Shape = holding.sharp < 2 * MIN_STEP_MM ? { sharp: 0, round: holding.sharp + holding.round } : holding;
  // No piece of the perimeter is longer than a sixth of it, so a segment between two places moves along the axis by at most
  // a sixth of the pitch. Where a pass's start or end takes a place, its segment is longer by up to MIN_STEP_MM of the perimeter.
  return { id, width, thickness, layers, pitch, turns, totalTurns, segmentAdvance_mm: pitch / 6, lowest, highest, base };
}

/** The surface after a thread_wrap, as threadWrap gives it, for whoever needs that and not the thread itself. */
export function surfaceAfterThread(params: ThreadWrapParams, geometry: ArmatureGeometry, under: RadiusProfile, materials: MaterialLibrary): RadiusProfile {
  return after(planOf(params, geometry, under, materials), geometry, under);
}

function after({ width, thickness, layers, pitch, segmentAdvance_mm, lowest, highest, base }: Plan, geometry: ArmatureGeometry, under: RadiusProfile): RadiusProfile {
  // The most a segment moves along the axis: a sixth of the pitch, and the margin a pass's end may add on the innermost sheet.
  const longestAdvance_mm = segmentAdvance_mm + (pitch * MIN_STEP_MM) / perimeter(sheetOf(base, thickness));
  return raise(under, lowest, highest, (layers * width + segmentAdvance_mm + longestAdvance_mm) / geometry.tyingZone.length_mm, layers * thickness);
}

/**
 * Lays thread on the armature: the ribbon and the surface after it.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library as a last argument, where the step's thread is looked up
 * by its id. `under` is the surface before the step: for the first step on an
 * armature, `bareRadiusProfile(geometry)`.
 */
export function threadWrap(
  params: ThreadWrapParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
): ThreadWrapResult {
  void seed;
  const plan = planOf(params, geometry, under, materials);
  const { id, width, thickness, layers, turns, totalTurns, segmentAdvance_mm, lowest, highest, base } = plan;
  const zone_mm = geometry.tyingZone.length_mm;
  const half = width / 2;
  /**
   * How far either side of its middle a cross-section of pass k looks for
   * what it rests on. Pass 0 looks under its own width. Each pass after it
   * rests on the one before, which reaches half a width further, so it looks
   * a width further per pass. All of them look a segment's advance further,
   * so the straight edges between cross-sections do not cut into a rise. None
   * looks past `from` or `to`: no thread lies there.
   */
  const reach_mm = (k: number): number => (2 * k + 1) * half + segmentAdvance_mm;
  const within = (station: number): number => Math.min(highest, Math.max(lowest, station));
  const restAt = (along_mm: number, reach: number): Shape => restingOn(under, within((along_mm - reach) / zone_mm), within((along_mm + reach) / zone_mm));
  const sheet = (out_mm: number): Shape => sheetOf(base, out_mm);

  // Where each pass ends: the first starts on top, and each turn between passes ends where it started.
  const top: Place = { piece: 0, along: 0 };
  const ends: Place[] = [];
  let place = top;
  for (let k = 0; k < layers; k++) {
    const shape = sheet((k + 1) * thickness);
    const end = turnOf(place, shape) + turns;
    place = placeAt(end - Math.floor(end), shape);
    ends.push(place);
  }
  const grid = gridOf(sheet(layers * thickness), thickness);

  const sign = params.to > params.from ? 1 : -1;
  const first = params.from * zone_mm + sign * half;
  const second = params.to * zone_mm - sign * half;

  /**
   * One run of the walk: going round pass k's sheet from `start` to `stop`,
   * `count` turns. `at` gives the distance along the zone and the offset for
   * a number of turns gone.
   */
  interface Run {
    readonly pass: number;
    readonly start: Place;
    readonly stop: Place;
    readonly count: number;
    readonly at: (gone: number) => readonly [along_mm: number, out_mm: number];
  }
  const runs: Run[] = [];
  {
    let start = top;
    for (let k = 0; k < layers; k++) {
      const out_mm = (k + 1) * thickness;
      const [from_mm, to_mm] = k % 2 === 0 ? [first, second] : [second, first];
      // One turn in place, rising from the last pass onto this one.
      if (k > 0) runs.push({ pass: k, start, stop: start, count: 1, at: (gone) => [from_mm, out_mm - thickness + thickness * gone] });
      const stop = ends[k]!;
      runs.push({ pass: k, start, stop, count: turns, at: (gone) => [gone === turns ? to_mm : from_mm + ((to_mm - from_mm) * gone) / turns, out_mm] });
      start = stop;
    }
  }

  /** A cross-section: which run it is on and how many turns along it, and where its place is. */
  interface Mark {
    readonly run: number;
    readonly gone: number;
    readonly place: Place;
  }
  /**
   * Every cross-section the grid gives, in the order the thread goes on: the
   * top, then for each run every place of the grid on the way and one at its
   * stop. Returns false if `visit` stopped it.
   */
  const walk = (visit: (mark: Mark) => boolean): boolean => {
    if (!visit({ run: 0, gone: 0, place: top })) return false;
    for (let r = 0; r < runs.length; r++) {
      const run = runs[r]!;
      const shape = sheet((run.pass + 1) * thickness);
      const turnsOf = grid.map((p) => turnOf(p, shape));
      const begin = turnOf(run.start, shape);
      const end = begin + run.count;
      const margin = MIN_STEP_MM / perimeter(shape);
      for (let m = 0; m <= Math.ceil(end); m++) {
        for (let j = 0; j < grid.length; j++) {
          const gone = m + turnsOf[j]! - begin;
          if (gone <= margin) continue;
          if (gone >= run.count - margin) break;
          if (!visit({ run: r, gone, place: grid[j]! })) return false;
        }
      }
      if (!visit({ run: r, gone: run.count, place: run.stop })) return false;
    }
    return true;
  };
  let coarse = 0;
  if (!walk(() => ++coarse <= MAX_WRAP_SEGMENTS + 1)) {
    throw new Error(`this step would have more than the ${MAX_WRAP_SEGMENTS} segments one step may have; use fewer layers or turns, or a thicker thread`);
  }

  /**
   * A cross-section's middle and its direction out of the thread, across the
   * zone ([along +Y, along +Z]), and where it is along the zone. Where the
   * surface under it is the step's shape, it lies at its place on the sheet.
   * Elsewhere it lies where the direction of that place, seen from the axis,
   * meets the surface under it moved out by the offset: the same way round
   * the armature, on the surface it really rests on.
   */
  interface Cut {
    readonly mark: Mark;
    readonly along_mm: number;
    readonly out_mm: number;
    readonly at: Pair;
    readonly normal: Pair;
    readonly own: boolean;
  }
  const cutAt = (mark: Mark): Cut => {
    const run = runs[mark.run]!;
    const [along_mm, out_mm] = run.at(mark.gone);
    const rest = restAt(along_mm, reach_mm(run.pass));
    const point = pointOf(mark.place);
    const on = sheet(out_mm);
    const at: Pair = [on.sharp * point.at[0] + on.round * point.normal[0], on.sharp * point.at[1] + on.round * point.normal[1]];
    if (rest.sharp === base.sharp && rest.round === base.round) return { mark, along_mm, out_mm, at, normal: point.normal, own: false };
    const length = Math.sqrt(at[0] * at[0] + at[1] * at[1]);
    const exit = exitOf([at[0] / length, at[1] / length], { sharp: rest.sharp, round: rest.round + out_mm });
    return { mark, along_mm, out_mm, at: exit.at, normal: exit.normal, own: true };
  };
  /** The cross-section half way between two on the same run, or between the end of one run and the start of the next. */
  const between = (a: Cut, b: Cut): Cut => {
    const run = runs[b.mark.run]!;
    const shape = sheet((run.pass + 1) * thickness);
    const from = a.mark.run === b.mark.run ? a.mark.gone : 0;
    const gone = (from + b.mark.gone) / 2;
    const turn = turnOf(run.start, shape) + gone;
    return cutAt({ run: b.mark.run, gone, place: placeAt(turn - Math.floor(turn), shape) });
  };
  /**
   * Where the surface under two neighbouring cross-sections is not the
   * step's shape, the straight edge between them can dip further into it
   * than on the step's shape. So can an edge that starts or ends a run, which
   * spans a whole piece of the grid and the margin a pass's start or end may
   * add. Such an edge, and every part it is halved into, is halved until no
   * part of it lies more than a quarter of a thickness inside the surface
   * beneath both, moved out by the lower of their offsets.
   */
  const cuts: Cut[] = [];
  const refine = (a: Cut, b: Cut, depth: number, long: boolean): void => {
    if ((long || a.own || b.own) && depth < 24) {
      const beneath = restingOn(
        under,
        within((Math.min(a.along_mm, b.along_mm) - half) / zone_mm),
        within((Math.max(a.along_mm, b.along_mm) + half) / zone_mm),
      );
      const shape = { sharp: beneath.sharp, round: beneath.round + Math.min(a.out_mm, b.out_mm) };
      if (deepestOf(a.at, b.at, shape) > thickness / 4) {
        const middle = between(a, b);
        refine(a, middle, depth + 1, long);
        refine(middle, b, depth + 1, long);
        return;
      }
    }
    cuts.push(b);
    if (cuts.length > MAX_WRAP_SEGMENTS + 1) {
      throw new Error(
        `this step would have more than the ${MAX_WRAP_SEGMENTS} segments one step may have, with those added where the surface under it changes; ` +
          "use fewer layers or turns, or a thicker thread",
      );
    }
  };
  let previous: Cut | undefined;
  walk((mark) => {
    const cut = cutAt(mark);
    if (previous) refine(previous, cut, 0, previous.mark.run !== cut.mark.run || cut.mark.gone === runs[cut.mark.run]!.count);
    else cuts.push(cut);
    previous = cut;
    return true;
  });

  const sectionCount = cuts.length;
  const positions = new Float32Array(6 * sectionCount);
  const normals = new Float32Array(6 * sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    const { along_mm, at, normal } = cuts[k]!;
    const { position: p, tangent: t, normal: nn, binormal: bb } = frameAtStation(geometry, along_mm / zone_mm);
    for (let i = 0; i < 3; i++) {
      const middle = p[i]! + at[0] * nn[i]! + at[1] * bb[i]!;
      const out = normal[0] * nn[i]! + normal[1] * bb[i]!;
      // The front edge (toward station 0), then the rear edge.
      positions[6 * k + i] = middle - half * t[i]!;
      positions[6 * k + 3 + i] = middle + half * t[i]!;
      normals[6 * k + i] = out;
      normals[6 * k + 3 + i] = out;
    }
  }

  // u counts turns: the turns made before a cross-section, over all the step's turns. A player that moves its
  // progress evenly then lays the same number of turns every second, on every pass, however long each turn is.
  const before = new Float64Array(runs.length + 1);
  for (let r = 0; r < runs.length; r++) before[r + 1] = before[r]! + runs[r]!.count;
  const total = before[runs.length]!;
  const u = new Float32Array(2 * sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    const { mark } = cuts[k]!;
    const value = k === sectionCount - 1 ? 1 : (before[mark.run]! + mark.gone) / total;
    u[2 * k] = value;
    u[2 * k + 1] = value;
  }

  const segmentCount = sectionCount - 1;
  const indices = new Uint32Array(6 * segmentCount);
  for (let s = 0; s < segmentCount; s++) {
    // The front and rear edges of this section and the next, counter-clockwise seen from outside.
    const front = 2 * s;
    const rear = front + 1;
    putTriangle(indices, 2 * s, front, front + 2, rear);
    putTriangle(indices, 2 * s + 1, rear, front + 2, rear + 2);
  }

  return {
    geometry: { vertexCount: 2 * sectionCount, positions, normals, u, indices, sectionCount, segmentCount },
    material: id,
    totalTurns,
    over: after(plan, geometry, under),
  };
}

/**
 * The surface after the thread. Every sample of `under` that the thread may
 * cover is raised to the surface the thread rests on near it, plus the
 * thread's layers. A sample is covered by the outermost pass's cross-sections
 * up to half a width either side of it, and by the straight edges between
 * them, which mix in the next cross-section up to a segment's longest advance
 * further on. Each cross-section rests on what lies up to its pass's reach_mm
 * either side of its own middle. So a sample looks as far as the three
 * together, which is `reach`, either way within the span, and one sample
 * spacing further, because the profile is read between samples. The samples
 * either side of the span are raised too, as the profile between them and
 * the first sample inside it holds thread. Every sample keeps all it held:
 * where the raised shape does not hold a sample, it becomes the smallest shape
 * that holds both. Samples the thread does not reach are copied unchanged.
 */
function raise(under: RadiusProfile, lowest: number, highest: number, reach: number, height_mm: number): RadiusProfile {
  const radii_mm = Float64Array.from(under.radii_mm);
  const cornerRadii_mm = Float64Array.from(under.cornerRadii_mm);
  const last = radii_mm.length - 1;
  const look = reach + 1 / last;
  // Both ends of the window move toward station 1 as the sample does.
  const restOver = slidingRest(under);
  for (let i = Math.floor(lowest * last); i <= Math.ceil(highest * last); i++) {
    const station = i / last;
    const rest = restOver(Math.max(lowest, station - look), Math.min(highest, station + look));
    const thread = sectionOf(rest.sharp + rest.round + height_mm, rest.round + height_mm);
    [radii_mm[i], cornerRadii_mm[i]] = holdingBoth(thread, sectionOf(under.radii_mm[i]!, under.cornerRadii_mm[i]!));
  }
  return { radii_mm, cornerRadii_mm };
}
