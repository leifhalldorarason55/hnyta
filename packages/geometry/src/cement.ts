/**
 * The head_cement operation: a drop of clear cement put on the turns of an
 * earlier whip finish, and the thin film it leaves there.
 *
 * WHAT IT MAKES
 * One mesh for a renderer to draw, in two parts, and the surface it leaves. The
 * film lies on the whip finish's own turns, and follows each of them. The drop
 * is a ball, and is on no finished fly. The indices hold the film's triangles
 * first, so that a renderer can leave the drop out. Every vertex says how much
 * of the cement there is at it (`wet`): the cement is as clear as that. On the
 * Pheasant Tail Nymph, whose turns were wound just before it, the film has
 * 2,040 triangles and the drop 528.
 * What it looks like on its way there is cementAt, a function of the share done.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - C1. Where. `on` names a whip finish. The film covers all that is seen of its
 *   thread, all the way round: from where its last turn ends in front, up a
 *   bead where it climbs one (whip.ts, K5), to the band's rear edge. On the
 *   nymph that is from 2.12 to 2.78 mm along the zone. So the step gives no
 *   station of its own, and no bead moves it.
 * - C2. How thick. FILM_MM over the thread, everywhere the same, down in the
 *   grooves between the turns too. Over the last ENDS_MM at either edge it runs
 *   out to nothing, so that no edge of it stands up like a ring's.
 * - C3. Its face. At each of the places the turns are cut at, and ROWS_PER_TURN
 *   times in the width of one, it lies on the highest of the turns there. So it
 *   follows a hexagon as the thread does. The light does not find it as grooved
 *   as the thread: its normals lean along the zone by RELIEF of what the
 *   thread's do there, and by up to ROUNDS more from its middle to its two
 *   edges, as if it were rounded. It is rounded less than that, as a turn's face
 *   falls less than its normals lean (whip.ts, K5). Without it the light is one
 *   hard bar across the band, and with all of the thread's lean it breaks up.
 * - C4. The drop. It holds as much as the film does, as a ball: 0.47 mm across
 *   on the nymph. More turns, or a thicker fly, take a larger one. No measure
 *   of it is the pattern's.
 * - C5. Where it is touched to the thread: in the middle of the film's length,
 *   and round the armature halfway between the top and the tier's own side
 *   (front.ts, TIERS_SIDE), which is seen both from there and from above. It is
 *   held HELD_MM straight out from there before that.
 * - C6. What it leaves. `over` is the surface with FILM_MM on it, from the last
 *   sample at or in front of the film's front edge to the first at or behind
 *   its rear edge. It is unchanged elsewhere. The thread in hand stays the same.
 * - C7. The poses. First the drop comes straight in to the thread. Then it
 *   sinks, spreads and is gone DROP_GONE of the way on. The film runs out from
 *   under it as far to all sides, and is there first where the drop was touched
 *   and last on the far side of the armature. Its front is FRONT_MM long, so it
 *   thins out toward the thread that is still dry.
 *
 * WHAT IT DOES NOT DO YET
 * - It does not soak into the thread, or run on to the bead, the legs or the
 *   fibers beside the turns.
 * - The drop lies on a hexagon's side as it does on a round thread, and does
 *   not follow the flat.
 * - What brings the drop is not given here. The app draws a needle for it.
 * - A second coat is refused, like anything else that lies over the turns.
 * - Fibers that only pass over the turns are not noticed: those of a tail or a
 *   bunch that is tied in further forward and points to the rear. They raise no
 *   surface there, so the cement is built, and its drop comes in through them.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - The material is missing from the library, or is no cement.
 * - Something lies over the turns, or at their edges on the surface: `under` is
 *   not what the whip finish left, at a sample the film would raise.
 * - `under` is not a profile the armature could have.
 * That the step it names is an earlier whip finish, and was built, is the step
 * runner's to see to (stack.ts).
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { TIERS_SIDE } from "./front";
import { figure, shown } from "./shown";
import { checkProfile, materialNamed, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { sinCos, turnOf } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { addScaled, at3, put3, putTriangle, smooth, type Vec3 } from "./vec3";
import { WHIP_SECTION, type WhipFinishResult } from "./whip";

/** The parameters of a head_cement step, as the schema defines them. */
export type HeadCementParams = Extract<Step, { op: "head_cement" }>["params"];

/** How far each of the step's two moves has gone, from 0 to 1. They are made one after another (C7). */
export interface CementPose {
  /** How far the drop has come: 0 held out from the thread, 1 touching it. */
  readonly touch: number;
  /** How far it has spread: 0 a whole drop, 1 the finished film. */
  readonly spread: number;
}

/** The cement on a finished fly. */
export const CEMENT_DONE: CementPose = { touch: 1, spread: 1 };

/** The film and the drop in one pose. */
export interface CementCoat {
  readonly vertexCount: number;
  /** Three numbers for each vertex: the film's first, then the drop's. */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** How much of the cement is there at each vertex, from 0, none, to 1: a film of FILM_MM, or a drop. */
  readonly wet: Float32Array;
}

/** What a cement's poses are made from. */
export interface CementMotion {
  /** For each of the film's vertices: where on the thread it stands, and which way it faces, three numbers each. */
  readonly feet: Float32Array;
  readonly faces: Float32Array;
  /** How thick the finished film is there, and how far from where the drop is touched, over the thread. */
  readonly thick_mm: Float32Array;
  readonly away_mm: Float32Array;
  /** The largest of those distances. */
  readonly furthest_mm: number;
  /** Where on the thread the drop is touched, and the way straight out from the axis there. */
  readonly at: Vec3;
  readonly out: Vec3;
  /** The radius of the whole drop. */
  readonly radius_mm: number;
  /** Half the film's length along the zone: the drop spreads no further that way. */
  readonly half_mm: number;
}

/** What a head_cement makes. */
export interface CementResult {
  /** The id of the cement. */
  readonly material: string;
  /** The surface after it (C6). */
  readonly over: RadiusProfile;
  /** The stations of the film's two edges, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** The cement on the finished fly: the film, and nothing of the drop. */
  readonly coat: CementCoat;
  /** The triangles of every pose, counter-clockwise seen from outside: the film's, and then the drop's. */
  readonly indices: Uint32Array;
  /** How many of the indices and of the vertices are the film's. */
  readonly filmIndexCount: number;
  readonly filmVertexCount: number;
  readonly motion: CementMotion;
}

/** How thick the film is over the thread, in millimetres (C2). */
export const FILM_MM = 0.012;

/** Over how much of its length at either edge the film runs out to nothing, in millimetres (C2). */
const ENDS_MM = 0.05;

/** How many rows of the film's faces there are in the width of a turn (C3). */
const ROWS_PER_TURN = 6;

/** How much of the lean of the thread's normals the film's have, and how much more they lean at its two edges, as the sine of the angle (C3). */
const RELIEF = 0.25;
const ROUNDS = 0.32;

/** Where round the armature the drop is touched, in turns from the top, the standard way (C5). */
export const TOUCH_AT = (TIERS_SIDE + 1) / 2;

/** How far out from the thread the drop is held at first, in millimetres (C5). */
export const HELD_MM = 1;

/** How long the front of the film is, in millimetres: over so much it thins out to nothing (C7). */
const FRONT_MM = 0.5;

/** How much of the spreading is done when nothing is left of the drop, how much wider than whole it is by then, and how much of that way it has gone when it begins to fade (C7). */
const DROP_GONE = 0.45;
const DROP_WIDENS = 0.7;
const DROP_FADES = 0.4;

/** How many sides the drop has, and how many faces from its top to its foot: with fewer, one sees corners on its outline close up. */
const DROP_SIDES = 24;
const DROP_RINGS = 12;

/** How flat the drop gets, in millimetres: with no height at all it would face nowhere. */
const FLATTEST_MM = 1e-6;

/** The film's edges are read from the turns' buffer, whose numbers have 32 bits. So an edge this close to a sample of the surface, as a share of the way to the next, is at it, and a film no more than this over a whole number of rows long has that many. */
const ROUNDING = 1e-4;

/** How often `cubeRoot` halves the stretch its answer is in: enough for the last bits of a buffer's number. */
const HALVINGS = 40;

const TWO_PI = 2 * Math.PI;

/** The number whose cube a positive one is, found by halving: only the operations every engine does alike. */
function cubeRoot(cube: number): number {
  let [low, high] = [0, 1 + cube];
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (middle * middle * middle < cube) low = middle;
    else high = middle;
  }
  return high;
}

/**
 * Puts a drop of cement on the turns of a whip finish.
 *
 * This is the operation contract of docs/ARCHITECTURE.md, section 4, with the
 * materials library and what the whip finish that `on` names made. `under` is
 * the surface before the step. The seed is accepted because every operation
 * takes one, and nothing here is left to chance.
 */
export function headCement(params: HeadCementParams, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, materials: MaterialLibrary, whip: WhipFinishResult): CementResult {
  void seed;
  checkProfile(under, geometry);
  const { material: id, on } = params;
  const material = materialNamed(id, materials);
  if (material.kind !== "cement") throw new Error(`head cement is a cement, but ${shown(id)} is a material of kind ${shown(material.kind)}`);

  const { positions, normals, segmentCount } = whip.geometry;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = under.radii_mm.length - 1;
  /** The vertices of a turn's outer face go from 1 to `edge`: the first and the last of a section are the feet of its walls. */
  const edge = WHIP_SECTION - 2;
  const alongAt = (section: number, v: number): number => positions[3 * (WHIP_SECTION * section + v)]!;
  // The turns go toward the eye: the last one ends at the front, and the first begins at the rear.
  const [front_mm, rear_mm] = [alongAt(segmentCount, 1), alongAt(0, edge)];
  const [from, to] = [front_mm / zone_mm, rear_mm / zone_mm];
  const [first, end] = [sampleAtOrBefore(Math.min(1, from + ROUNDING / last), last), sampleAtOrAfter(Math.max(0, to - ROUNDING / last), last)];
  for (let i = first; i <= end; i++) {
    if (under.radii_mm[i] === whip.over.radii_mm[i] && under.cornerRadii_mm[i] === whip.over.cornerRadii_mm[i]) continue;
    throw new Error(`something lies over the turns of ${shown(on)} at station ${figure(i / last)}, and head cement goes on them before it`);
  }

  // The film: a column of vertices at each place round, and in it a row at each of so many places along the zone.
  const columns = segmentCount / whip.turns;
  const long_mm = rear_mm - front_mm;
  const rows = Math.ceil((long_mm / whip.width_mm) * ROWS_PER_TURN - ROUNDING);
  const film = columns * (rows + 1);
  const feet = new Float32Array(3 * film);
  const faces = new Float32Array(3 * film);
  const thick_mm = new Float32Array(film);
  const away_mm = new Float32Array(film);
  const middle_mm = (front_mm + rear_mm) / 2;
  let furthest_mm = 0;
  for (let j = 0; j < columns; j++) {
    // The turns that go through here, from the front back, so the last one first. Where that ends, the first one began under the others.
    const through: number[] = [];
    for (let k = j; k <= segmentCount; k += columns) through.unshift(k);
    const [, ny, nz] = at3(normals, WHIP_SECTION * j + 1);
    const flat = Math.sqrt(ny * ny + nz * nz);
    const [oy, oz] = [ny / flat, nz / flat];
    let reaches = 0;
    for (let i = 0; i <= rows; i++) {
      // As a buffer holds it, so that a row right at a turn's edge is at it.
      const x = i === rows ? rear_mm : Math.fround(front_mm + (long_mm * i) / rows);
      while (alongAt(through[reaches]!, edge) < x) reaches++;
      let y = 0;
      let z = 0;
      let leans = 0;
      let highest_mm = 0;
      for (let t = reaches; t < through.length && alongAt(through[t]!, 1) <= x; t++) {
        for (let v = 1; v < edge; v++) {
          // This vertex, and the next one behind it.
          const a = 3 * (WHIP_SECTION * through[t]! + v);
          const b = a + 3;
          const ax = positions[a]!;
          const bx = positions[b]!;
          if (x < ax || x > bx) continue;
          const share = bx > ax ? (x - ax) / (bx - ax) : 0;
          const py = positions[a + 1]! + (positions[b + 1]! - positions[a + 1]!) * share;
          const pz = positions[a + 2]! + (positions[b + 2]! - positions[a + 2]!) * share;
          const high_mm = py * oy + pz * oz;
          if (!(high_mm > highest_mm)) continue;
          y = py;
          z = pz;
          highest_mm = high_mm;
          leans = normals[a]! + (normals[b]! - normals[a]!) * share;
        }
      }
      const g = j * (rows + 1) + i;
      put3(feet, g, [x, y, z]);
      const lean = RELIEF * leans + ROUNDS * ((2 * i) / rows - 1);
      const out = Math.sqrt(1 - lean * lean);
      put3(faces, g, [lean, out * oy, out * oz]);
      thick_mm[g] = FILM_MM * smooth(Math.min(x - front_mm, rear_mm - x) / ENDS_MM);
      const turn = Math.abs(turnOf(y, z) - TOUCH_AT);
      const round_mm = TWO_PI * Math.min(turn, 1 - turn) * Math.sqrt(y * y + z * z);
      away_mm[g] = Math.sqrt((x - middle_mm) * (x - middle_mm) + round_mm * round_mm);
      furthest_mm = Math.max(furthest_mm, away_mm[g]!);
    }
  }

  // How much cement that is, and where the drop of it is touched.
  const [s, c] = sinCos(TOUCH_AT * TWO_PI);
  let volume_mm3 = 0;
  let stands_mm = 0;
  for (let j = 0; j < columns; j++) {
    for (let i = 0; i < rows; i++) {
      const [a, b] = [j * (rows + 1) + i, ((j + 1) % columns) * (rows + 1) + i];
      const [, ay, az] = at3(feet, a);
      const [, by, bz] = at3(feet, b);
      volume_mm3 += thick_mm[a]! * Math.sqrt((by - ay) * (by - ay) + (bz - az) * (bz - az)) * (long_mm / rows);
      if (i === Math.floor(rows / 2)) stands_mm = Math.max(stands_mm, ay * c + az * s);
    }
  }

  const motion: CementMotion = {
    feet,
    faces,
    thick_mm,
    away_mm,
    furthest_mm,
    at: [middle_mm, stands_mm * c, stands_mm * s],
    out: [0, c, s],
    radius_mm: cubeRoot((3 * volume_mm3) / (4 * Math.PI)),
    half_mm: long_mm / 2,
  };
  const raised = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => under[of].map((value, i) => (i >= first && i <= end ? value + FILM_MM : value));
  const { indices, filmIndexCount } = trianglesOf(columns, rows);
  return {
    material: id,
    over: { radii_mm: raised("radii_mm"), cornerRadii_mm: raised("cornerRadii_mm") },
    span: { from, to },
    coat: posed(motion, CEMENT_DONE),
    indices,
    filmIndexCount,
    filmVertexCount: film,
    motion,
  };
}

/** How many vertices the drop has: its top, its foot, and the rings between them. */
const DROP_VERTICES = 2 + (DROP_RINGS - 1) * DROP_SIDES;

/** Which of the drop's vertices is on this ring, from 0 at the top to DROP_RINGS at its foot, at this side. */
const dropVertex = (ring: number, side: number): number => (ring === 0 ? 0 : ring === DROP_RINGS ? 1 : 2 + (ring - 1) * DROP_SIDES + (side % DROP_SIDES));

/** The triangles of a film of so many columns round and rows of faces along, and after them the drop's. */
function trianglesOf(columns: number, rows: number): Pick<CementResult, "indices" | "filmIndexCount"> {
  const filmIndexCount = 6 * columns * rows;
  const indices = new Uint32Array(filmIndexCount + 6 * DROP_SIDES * (DROP_RINGS - 1));
  let n = 0;
  for (let j = 0; j < columns; j++) {
    for (let i = 0; i < rows; i++) {
      const [a, b] = [j * (rows + 1) + i, ((j + 1) % columns) * (rows + 1) + i];
      putTriangle(indices, n++, a, b, a + 1);
      putTriangle(indices, n++, a + 1, b, b + 1);
    }
  }
  const film = columns * (rows + 1);
  for (let side = 0; side < DROP_SIDES; side++) {
    for (let ring = 0; ring < DROP_RINGS; ring++) {
      const [a, b] = [film + dropVertex(ring, side), film + dropVertex(ring, side + 1)];
      const [below, belowNext] = [film + dropVertex(ring + 1, side), film + dropVertex(ring + 1, side + 1)];
      // The faces at the top and at the foot have three corners.
      if (ring > 0) putTriangle(indices, n++, a, b, below);
      if (ring < DROP_RINGS - 1) putTriangle(indices, n++, below, b, belowNext);
    }
  }
  return { indices, filmIndexCount };
}

/** The cement in a pose on its way to the finished film (C7), in the same vertices and triangles. The finished pose is the result's own `coat`, and any other is made anew. */
export const cementAt = ({ coat, motion }: Pick<CementResult, "coat" | "motion">, pose: CementPose): CementCoat => (pose.touch === 1 && pose.spread === 1 ? coat : posed(motion, pose));

function posed({ feet, faces, thick_mm, away_mm, furthest_mm, at, out, radius_mm, half_mm }: CementMotion, { touch, spread }: CementPose): CementCoat {
  const film = thick_mm.length;
  const vertexCount = film + DROP_VERTICES;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const wet = new Float32Array(vertexCount);

  positions.set(feet);
  normals.set(faces);
  const front_mm = spread * (furthest_mm + FRONT_MM);
  for (let g = 0; g < film; g++) {
    const here_mm = thick_mm[g]! * smooth((front_mm - away_mm[g]!) / FRONT_MM);
    wet[g] = here_mm / FILM_MM;
    // Straight out from the thread, though it faces to the front or to the rear.
    const [leans, y, z] = at3(faces, g);
    const straight = here_mm / Math.sqrt(1 - leans * leans);
    positions[3 * g + 1] = positions[3 * g + 1]! + straight * y;
    positions[3 * g + 2] = positions[3 * g + 2]! + straight * z;
  }

  const sunk = smooth(spread / DROP_GONE);
  const tall_mm = Math.max(FLATTEST_MM, radius_mm * (1 - sunk));
  const wide_mm = radius_mm * (1 + DROP_WIDENS * sunk);
  const long_mm = Math.min(wide_mm, half_mm);
  const middle_mm = tall_mm + HELD_MM * (1 - touch);
  const left = 1 - smooth((sunk - DROP_FADES) / (1 - DROP_FADES));
  const aside: Vec3 = [0, -out[2], out[1]];
  const off_mm = Math.sqrt(at[1] * at[1] + at[2] * at[2]);
  for (let ring = 0; ring <= DROP_RINGS; ring++) {
    const [ringS, ringC] = sinCos((Math.PI * ring) / DROP_RINGS);
    for (let side = 0; side < DROP_SIDES; side++) {
      const [sideS, sideC] = sinCos((TWO_PI * side) / DROP_SIDES);
      const [along, across] = [ringS * sideC, ringS * sideS];
      const g = film + dropVertex(ring, side);
      // As it sinks it bends down with the thread to both sides.
      const aside_mm = wide_mm * across;
      const high_mm = middle_mm + tall_mm * ringC - (sunk * aside_mm * aside_mm) / (2 * off_mm);
      put3(positions, g, addScaled(addScaled([at[0] + long_mm * along, at[1], at[2]], out, high_mm), aside, aside_mm));
      const [nx, na, no] = [along / long_mm, across / wide_mm, ringC / tall_mm];
      const l = Math.sqrt(nx * nx + na * na + no * no);
      put3(normals, g, [nx / l, (out[1] * no + aside[1] * na) / l, (out[2] * no + aside[2] * na) / l]);
      wet[g] = left;
    }
  }
  return { vertexCount, positions, normals, wet };
}
