/**
 * The tie-in of a wound body: the fibers or herls it will be wound with, held
 * on the armature where the body starts, and the thread led on from there to
 * where the body ends. A tier makes both as part of winding the body, and the
 * schema has no words for them. So the runner asks for them before every
 * fiber_wrap and herl_wrap that is wound with a thread in hand (stack.ts,
 * windBody), and they are part of that step. The body then goes over them, on
 * the surface they leave (shell.ts, S7).
 *
 * WHAT IT MAKES
 * The held fibers, from their cut tips to the edge they leave the thread at,
 * and one ribbon of thread, as a thread_wrap's is (types.ts, WrapGeometry): the
 * bind first and the lead after it, with `u` counting the turns of both. Behind
 * that edge the fibers go on as the body's free end (strand.ts).
 *
 * HOW IT IS READ (working assumptions, like the hook readings: the operation
 * implies the tie-in, and the readings are the owner's to change)
 * - G1. The bind. BIND_TURNS turns, BIND_PITCH of the thread's widths apart, as
 *   a tail's (bind.ts). It takes at most half of the body's length, so a short
 *   body has fewer, and one with no room for a single turn has no tie-in at
 *   all. On the Pheasant Tail Nymph both bodies have five, 0.87 mm long.
 * - G2. How the fibers lie. On the tier's own side, which is where they are held
 *   out of the way of what is tied in on top and under the hook, and where
 *   their free end hangs down until it is taken up. As many lie side by side,
 *   touching, as fit within WITHIN_DEG either side of there, and the rest in
 *   layers on them. The thread presses them flat: a fiber is half as thick
 *   under it as it is, and thinner still toward its tip. No two feathers' tips
 *   are alike, so each ends up to TIPS_UNEVEN of the bind short of its front
 *   edge. They lie on the armature as it is on that side, without what is tied
 *   in on one side alone (`flank`).
 * - G3. Where. The bind starts at the body's start. But a body is rounded off
 *   there (front.ts), and has to go over the bind. So the bind is moved into the
 *   body, by as little as keeps all of it within SHOWS_MM of the outline the
 *   body is drawn with, and by half its own length at the most. Where nothing
 *   does, it stays at the start. All of it is every sample of the surface it
 *   raises, the one beside either end of it too.
 * - G4. The lead. From the last turn of the bind the thread goes on in open
 *   turns, about OPEN_PITCH of its widths apart, a whole number of them, and
 *   ends with its edge where the body ends. There the body is tied off
 *   (tieoff.ts). G1 and G3 leave it a quarter of the body at the least, so there
 *   is always room for a turn that climbs more than the thread is wide.
 * - G5. The thread is pulled tight. Each place of it is as far from the axis as
 *   what is under it there: the fibers, one by one, a wire that is tied in under
 *   the hook, or the end of a rib there with the thread round it, a bunch on top,
 *   the turns of a coil, and else the armature with what goes all round it. From
 *   one of those to the next it runs straight (pulledTight). A coil that nothing lies on yet is taken as its wire really
 *   lies (wire.ts, coilReach), and not as high as its crests all the way to its
 *   end: with that, an open turn that crossed the end of the nymph's lead stood
 *   off below the hook in a loop.
 *   What the thread lies on is read over its own width, and never past its own
 *   two ends, where there may be a bead.
 *
 * WHAT IT LEAVES
 * The thread's `over` is round, and what the body is wound on: the surface one
 * thread higher wherever this thread goes, over the bind as high as the turns
 * over the fibers, and nowhere lower than the thread lies. `core` is the same
 * without what earlier steps have tied in on one side alone, for whoever draws
 * the body half wound: its front comes down to that, and so covers this thread.
 * Neither is raised at the sample where the body ends, nor past it. A bead may
 * stand there, and a whip finish that is wound against it later finds by that
 * sample how steeply it stands up (tieoff.ts, O5).
 *
 * WHERE THERE IS NONE
 * Nothing here refuses anything, for a body is never refused for its tie-in.
 * There is none where G1 has no room for a turn, where the thread in hand is no
 * thread of the library's, or is one far too thin to be cut into so few pieces
 * as one step may have.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { BIND_PITCH, BIND_TURNS, isWithin, materialOf, roundUnder, sideBySide, UNDERSIDE_COS } from "./bind";
import { FIBER_TIP, ownShade, roomFor, shadeAt, type FiberBand, type FiberSet } from "./fibers";
import { TIERS_SIDE } from "./front";
import { childSeed, randomFrom } from "./seed";
import { highestBetween, sampleAtOrAfter, sampleAtOrBefore, whereOver } from "./surface";
import type { TieInResult } from "./tiein";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile, WrapGeometry } from "./types";
import { coilReach, type WireWrapResult } from "./wire";
import { MAX_WRAP_SEGMENTS, type ThreadWrapResult } from "./wrap";

/** How far apart the turns of the thread that is led ahead are, in widths of it (G4). */
export const OPEN_PITCH = 8;

/** How far to either side of the middle of the tier's side the held fibers lie, in degrees (G2). */
const WITHIN_DEG = 45;

/** A height at each sample of a profile. */
type Heights = Pick<RadiusProfile, "radii_mm">;

/** How thick a fiber is under the thread, as a share of what it is (G2), and how many pieces it is drawn in. */
const PRESSED = 0.5;
const PIECES = 6;

/** How far short of the bind's front edge a fiber's tip may end, as a share of the bind (G2). */
const TIPS_UNEVEN = 0.35;

/** How far out of the body the bind may show, in millimetres, and in how many steps it is moved into it to find that (G3). */
const SHOWS_MM = 0.005;
const SHIFTS = 24;

/** How much further toward its tip a fiber is at the cut than where the body begins, as a share of its length. The thread hides most of that, and further out the ramp is so light that it showed as a pale block. */
const TIPS_ALONG = 0.05;

/** The depth of the fibers in the outer layer, and in those under it. */
const DEPTHS: readonly [outer: number, under: number] = [0.2, 0.6];

/** The fewest cross-sections one turn of the thread has, and how many places it is pulled tight at for each of them. */
const LEAST_SECTIONS = 32;
const PLACES = 3;

const TWO_PI = 2 * Math.PI;

/** What is there where a body is tied in, as the step runner keeps it (stack.ts). */
export interface Found {
  /** The surface, as high all the way round as its highest. */
  readonly surface: RadiusProfile;
  /** How high it is on top of the armature: without what is tied in under the hook. */
  readonly top: RadiusProfile;
  /** How high it is under the hook. */
  readonly below: RadiusProfile;
  /** How thick the end of a rib is there with the thread round it, as a radius, or 0 where no rib is tied off (bind.ts, UnderHook). */
  readonly ridge_mm: number;
  /** How high it is to the sides: without what is tied in on top or under the hook. */
  readonly flank: RadiusProfile;
  /** Every coil of wire that has been wound on the armature, whether or not something has since gone over it. */
  readonly coils: readonly WireWrapResult[];
}

/** The tie-in of a body. */
export interface Hold {
  /** The held fibers, each from its cut tip to where it leaves the thread. They have no barbules. */
  readonly fibers: FiberSet;
  /** The thread: the bind, and the lead after it, in one ribbon. Its `over` is the surface the body is wound on: the one that was there, with both on it. */
  readonly wrap: ThreadWrapResult;
  /** How many of its turns are the bind's. */
  readonly bindTurns: number;
  /** The stations the bind lies between, front first. */
  readonly span: { readonly from: number; readonly to: number };
  /** Where along the zone the fibers leave the thread, in millimetres. */
  readonly exit_mm: number;
  /** Where round the armature each of them does, in turns from the top, 0.75 being the tier's side. */
  readonly exits: Float64Array;
  /** The same without what is tied in on top or under the hook: `flank`, with the bind and the lead on it. */
  readonly core: RadiusProfile;
}

/** How far from a body's start a bunch may have been tied in for the body to be wound with it, in stations: as far as a wire from its rib's (rib.ts). */
const TAKEN_WITHIN = 0.01;

/** Whether a body is wound with a bunch an earlier step tied in, and so has no tie-in of its own: the same material, tied in where the body starts, and pointing away from where it goes. */
export const takesBunch = ({ material, from, to }: { readonly material: string; readonly from: number; readonly to: number }, tied: TieInResult): boolean =>
  tied.material === material && isWithin(tied.station, from, TAKEN_WITHIN) && tied.pointing === (to < from ? "rear" : "front");

/** How the fibers lie when their bind starts so far into the body: where it is, and how high the fibers and the thread on them are. */
interface Place {
  /** The stations of the bind's two ends, the one toward the body's start first. */
  readonly start: number;
  readonly end: number;
  /** How far from the axis the lowest layer's fibers lie, and the angle from one to the next. */
  readonly rest_mm: number;
  readonly step: number;
  /** How many lie side by side, and in how many layers. */
  readonly each: number;
  readonly layers: number;
  /** How far from the axis the turns reach that go over them. */
  readonly top_mm: number;
}

/**
 * How far from the axis a thread lies that is pulled tight over what is under
 * it: each of these heights, or more where it runs straight from one place it
 * touches to the next. The heights are at places evenly spaced round the
 * armature, `perTurn` to a turn, as many turns as there are, and the thread
 * goes over them in order. It is asked across the armature, where the straight
 * piece of a turn is straight whatever the turn's pitch. It never runs straight
 * for half a turn or more, for then it would go through the axis.
 */
export function pulledTight(heights_mm: Float64Array, perTurn: number): Float64Array {
  const half = Math.ceil(perTurn / 2);
  const sines = Float64Array.from({ length: half + 1 }, (_, m) => sinCos((TWO_PI * m) / perTurn)[0]);
  /** Where the straight line between two places crosses the way out of the axis at one between them. */
  const lineAt = (a: number, at: number, b: number): number => {
    const [from_mm, to_mm] = [heights_mm[a]!, heights_mm[b]!];
    return (from_mm * to_mm * sines[b - a]!) / (from_mm * sines[at - a]! + to_mm * sines[b - at]!);
  };
  // The places it touches, so far: the last of them is let go while the line past it to the next place goes over it.
  const touched: number[] = [];
  for (let k = 0; k < heights_mm.length; k++) {
    while (touched.length > 1) {
      const [before, last] = [touched[touched.length - 2]!, touched[touched.length - 1]!];
      if (k - before >= half || !(lineAt(before, last, k) > heights_mm[last]!)) break;
      touched.pop();
    }
    touched.push(k);
  }
  const tight_mm = Float64Array.from(heights_mm);
  for (let n = 1; n < touched.length; n++) {
    const [a, b] = [touched[n - 1]!, touched[n]!];
    for (let k = a + 1; k < b; k++) tight_mm[k] = lineAt(a, k, b);
  }
  return tight_mm;
}

/** How far from the axis a circle across the armature reaches in one direction: its middle is `middle_mm` from the axis, and the direction is so far round from it, as a cosine and a sine. 0 where it is not that way. */
function circleReach(middle_mm: number, radius_mm: number, cos: number, sin: number): number {
  const aside_mm = middle_mm * sin;
  return cos > 0 && Math.abs(aside_mm) < radius_mm ? middle_mm * cos + Math.sqrt(radius_mm * radius_mm - aside_mm * aside_mm) : 0;
}

/** A surface with every coil taken off that nothing has gone over since it was wound: there it is what the coil was wound on. */
function withoutCoils({ radii_mm }: RadiusProfile, coils: readonly WireWrapResult[], materials: MaterialLibrary): Heights {
  const last = radii_mm.length - 1;
  const bed = { radii_mm: Float64Array.from(radii_mm) };
  for (const { material, span, over } of coils) {
    const wire = materialOf(material, materials);
    if (wire?.kind !== "wire") continue;
    // The coil raised its samples to a whole diameter over what is under it (wire.ts, W5). The first sample past either of its ends may have been higher
    // than that already, and then it is read too low here. The thread does not go in there: it is read over its width, and what is so high goes on past one sample.
    for (let i = sampleAtOrBefore(span.from, last); i <= sampleAtOrAfter(span.to, last); i++) if (radii_mm[i] === over.radii_mm[i]) bed.radii_mm[i] = over.radii_mm[i]! - wire.diameter_mm;
  }
  return bed;
}

/** The ribbon of a thread so wide whose middle goes along `alongs_mm`, `outs_mm` from the axis. `places` are where round the armature the sections of one turn are, the first on top. */
function ribbonOf(alongs_mm: Float64Array, outs_mm: Float64Array, width_mm: number, places: readonly (readonly [sin: number, cos: number])[]): WrapGeometry {
  const sectionCount = alongs_mm.length;
  const vertexCount = 2 * sectionCount;
  const segmentCount = sectionCount - 1;
  const positions = new Float32Array(3 * vertexCount);
  const normals = new Float32Array(3 * vertexCount);
  const u = new Float32Array(vertexCount);
  const across = (k: number): readonly [y: number, z: number] => {
    const [s, c] = places[k % places.length]!;
    return [outs_mm[k]! * c, outs_mm[k]! * s];
  };
  for (let k = 0; k < sectionCount; k++) {
    const [y, z] = across(k);
    const [before, after] = [across(Math.max(0, k - 1)), across(Math.min(segmentCount, k + 1))];
    // Square to the way the thread goes there, and out of the armature.
    const [alongY, alongZ] = [after[0] - before[0], after[1] - before[1]];
    const long = Math.sqrt(alongY * alongY + alongZ * alongZ);
    for (const [side, along_mm] of [alongs_mm[k]! - width_mm / 2, alongs_mm[k]! + width_mm / 2].entries()) {
      const v = 2 * k + side;
      positions.set([along_mm, y, z], 3 * v);
      normals.set([0, alongZ / long, -alongY / long], 3 * v);
      u[v] = k / segmentCount;
    }
  }
  const indices = new Uint32Array(6 * segmentCount);
  for (let k = 0; k < segmentCount; k++) indices.set([2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3], 6 * k);
  return { vertexCount, positions, normals, u, indices, sectionCount, segmentCount };
}

/**
 * Ties in what a body is wound with, from `from` to `to`, its stations as
 * built, with the thread in hand. `drawnAt` says how far from the axis the
 * body is drawn at a station, rounded off at its start (front.ts), and `band`
 * what it is wound with. The seed is the step's, so a held fiber has the shade
 * it has in the body. Undefined where the body has no tie-in.
 */
export function holdAt(
  { from, to }: { readonly from: number; readonly to: number },
  geometry: ArmatureGeometry,
  found: Found,
  drawnAt: (station: number) => number,
  band: FiberBand,
  seed: number,
  materials: MaterialLibrary,
  thread: string,
): Hold | undefined {
  const material = materialOf(thread, materials);
  if (material?.kind !== "thread") return undefined;
  const { flatWidth_mm: width_mm, thickness_mm } = material;
  const { surface, top, below, ridge_mm, flank, coils } = found;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = surface.radii_mm.length - 1;
  const onward = to > from ? 1 : -1;
  // G1.
  const bindTurns = Math.min(BIND_TURNS, Math.floor(((Math.abs(to - from) * zone_mm) / 2 / width_mm - 1) / BIND_PITCH));
  if (!(bindTurns >= 1 && thickness_mm > 0)) return undefined;
  const bind_mm = (bindTurns * BIND_PITCH + 1) * width_mm;
  /** The samples of the surface that something between two stations is read from: those between them, and the one beside either end. */
  const samplesOf = (a: number, b: number): readonly number[] => {
    const first = sampleAtOrBefore(Math.min(a, b), last);
    return Array.from({ length: sampleAtOrAfter(Math.max(a, b), last) - first + 1 }, (_, n) => first + n);
  };

  // G2.
  const pressed_mm = PRESSED * band.radius_mm;
  const placeAt = (into_mm: number): Place => {
    const start = into_mm === 0 ? from : from + (onward * into_mm) / zone_mm;
    const end = start + (onward * bind_mm) / zone_mm;
    const rest_mm = highestBetween(flank, Math.min(start, end), Math.max(start, end));
    const step = sideBySide(2, rest_mm, pressed_mm);
    const each = Math.min(band.count, Math.floor((2 * WITHIN_DEG * DEG_TO_RAD) / step) + 1);
    const layers = Math.ceil(band.count / each);
    return { start, end, rest_mm, step, each, layers, top_mm: rest_mm + 2 * pressed_mm * layers + thickness_mm };
  };
  // G3.
  const covered = ({ start, end, top_mm }: Place): boolean => samplesOf(start, end).every((i) => Math.max(top_mm, surface.radii_mm[i]! + thickness_mm) <= drawnAt(i / last) + SHOWS_MM);
  const tried = Array.from({ length: SHIFTS + 1 }, (_, k) => placeAt(((k / SHIFTS) * bind_mm) / 2));
  const place = tried.find(covered) ?? tried[0]!;
  const { start, end, rest_mm, step, each, layers, top_mm } = place;

  // Each fiber: how far round it lies, and how far from the axis and how thick it is so much of the way from its tip.
  const lies = Array.from({ length: band.count }, (_, j) => {
    const layer = Math.floor(j / each);
    const beside = layer === layers - 1 ? band.count - layer * each : each;
    return { layer, angle: TIERS_SIDE * TWO_PI + ((j % each) - (beside - 1) / 2) * step };
  });
  const sectionAt = (layer: number, share: number): readonly [middle_mm: number, radius_mm: number] => {
    const radius_mm = band.radius_mm * (FIBER_TIP + (PRESSED - FIBER_TIP) * share);
    return [rest_mm + (layer === 0 ? radius_mm : pressed_mm * (2 * layer + 1)), radius_mm];
  };
  const held = lies.map(({ layer, angle }, j) => {
    const random = randomFrom(childSeed(seed, j));
    // The first of a fiber's numbers is its shade, as in the body, which draws one more (winding.ts), and its free end the one after that (strand.ts).
    const own = ownShade(random);
    random();
    random();
    const [s, c] = sinCos(angle);
    // How long it is, from the edge it leaves the thread at to its tip.
    return { layer, own, s, c, long_mm: bind_mm * (1 - TIPS_UNEVEN * random()) };
  });
  const fibers = roomFor(band.count, PIECES + 1);
  held.forEach(({ layer, own, s, c, long_mm }, j) => {
    for (let k = 0; k <= PIECES; k++) {
      const p = j * (PIECES + 1) + k;
      const share = k / PIECES;
      const [middle_mm, radius_mm] = sectionAt(layer, share);
      const along = band.along[0] + TIPS_ALONG * (1 - share);
      fibers.positions.set([start * zone_mm + onward * long_mm * (1 - share), middle_mm * c, middle_mm * s], 3 * p);
      fibers.radii_mm[p] = radius_mm;
      fibers.along[p] = along;
      fibers.shade[p] = band.shaded ? shadeAt(along, own) : 0;
      fibers.depth[p] = DEPTHS[layer === layers - 1 ? 0 : 1];
    }
  });

  // G4: how the thread's middle goes along the zone, by its turns.
  const starts_mm = start * zone_mm + (onward * width_mm) / 2;
  const binds_mm = onward * bindTurns * BIND_PITCH * width_mm;
  const leads_mm = to * zone_mm - (onward * width_mm) / 2 - (starts_mm + binds_mm);
  const leadTurns = Math.max(1, Math.round(Math.abs(leads_mm) / (OPEN_PITCH * width_mm)));
  const totalTurns = bindTurns + leadTurns;
  const alongAt = (gone: number): number => (gone <= bindTurns ? starts_mm + (binds_mm * gone) / bindTurns : starts_mm + binds_mm + (leads_mm * (gone - bindTurns)) / leadTurns);
  const [front, rear] = [Math.min(start, to), Math.max(start, to)];

  // How it is cut: the straight edge between two sections dips under the round by no more than a quarter of the thread, as thread_wrap has it.
  const widest_mm = Math.max(top_mm, highestBetween(surface, front, rear) + thickness_mm);
  const sections = Math.max(LEAST_SECTIONS, Math.ceil(TWO_PI / Math.sqrt((2 * thickness_mm) / widest_mm)));
  if (!(sections * totalTurns <= MAX_WRAP_SEGMENTS)) return undefined;
  const perTurn = PLACES * sections;
  const round = Array.from({ length: perTurn }, (_, m) => sinCos((TWO_PI * m) / perTurn));

  // G5: what is under each place of it.
  const bed = withoutCoils(flank, coils, materials);
  const onTop = whereOver(top, flank);
  const underHook = whereOver(below, flank);
  const reaches = coils.map((coil) => coilReach(coil, width_mm / 2));
  const within = (along_mm: number): number => Math.min(rear, Math.max(front, along_mm / zone_mm));
  const under_mm = new Float64Array(perTurn * totalTurns + 1);
  for (let k = 0; k < under_mm.length; k++) {
    const along_mm = alongAt(k / perTurn);
    const [s, c] = round[k % perTurn]!;
    const [a, b] = [within(along_mm - width_mm / 2), within(along_mm + width_mm / 2)];
    let height_mm = highestBetween(bed, a, b);
    for (const reach of reaches) height_mm = Math.max(height_mm, reach(along_mm, (k % perTurn) / perTurn));
    if (c >= UNDERSIDE_COS) height_mm = Math.max(height_mm, highestBetween(onTop, a, b));
    // The wire under the hook is round, and lies on what is to its sides or is sunk into it.
    const lowest_mm = c < 0 ? highestBetween(underHook, a, b) : 0;
    if (lowest_mm > 0) {
      const beside_mm = highestBetween(flank, a, b);
      const radius_mm = roundUnder(beside_mm, lowest_mm, ridge_mm);
      height_mm = Math.max(height_mm, circleReach(lowest_mm - radius_mm, radius_mm, -c, s));
    }
    // How far from the edge the fibers leave at the thread begins to lie on them, and how much of its way from its tip the thickest of a fiber under it is.
    const from_mm = onward * (along_mm - start * zone_mm) - width_mm / 2;
    if (from_mm < bind_mm) {
      for (const fiber of held) {
        const share = 1 - from_mm / fiber.long_mm;
        if (!(share > 0)) continue;
        const [middle_mm, radius_mm] = sectionAt(fiber.layer, Math.min(1, share));
        height_mm = Math.max(height_mm, circleReach(middle_mm, radius_mm, c * fiber.c + s * fiber.s, s * fiber.c - c * fiber.s));
      }
    }
    under_mm[k] = height_mm;
  }
  const tight_mm = pulledTight(under_mm, perTurn);

  const sectionCount = sections * totalTurns + 1;
  const alongs_mm = Float64Array.from({ length: sectionCount }, (_, k) => alongAt(k / sections));
  const outs_mm = Float64Array.from({ length: sectionCount }, (_, k) => tight_mm[PLACES * k]! + thickness_mm);

  // What it leaves.
  const copyOf = ({ radii_mm, cornerRadii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm), cornerRadii_mm: Float64Array.from(cornerRadii_mm) });
  const [over, core] = [copyOf(surface), copyOf(flank)];
  const raise = (profile: RadiusProfile, i: number, radius_mm: number): void => {
    if (!((to - i / last) * onward > 0 && radius_mm > profile.radii_mm[i]!)) return;
    profile.radii_mm[i] = radius_mm;
    profile.cornerRadii_mm[i] = radius_mm;
  };
  for (const profile of [over, core]) {
    for (const i of samplesOf(front, rear)) raise(profile, i, profile.radii_mm[i]! + thickness_mm);
    for (const i of samplesOf(start, end)) raise(profile, i, top_mm);
  }
  alongs_mm.forEach((along_mm, k) => {
    const [a, b] = [within(along_mm - width_mm / 2), within(along_mm + width_mm / 2)];
    // Where it goes over what is tied in on top or under the hook it is as far out as that there alone, and the core has none of that.
    const c = round[(PLACES * k) % perTurn]![1];
    const oneSided = Math.abs(c) >= UNDERSIDE_COS && highestBetween(c > 0 ? onTop : underHook, a, b) > 0;
    for (const i of samplesOf(a, b)) for (const profile of oneSided ? [over] : [over, core]) raise(profile, i, outs_mm[k]!);
  });

  return {
    fibers,
    wrap: {
      geometry: ribbonOf(alongs_mm, outs_mm, width_mm, Array.from({ length: sections }, (_, m) => round[PLACES * m]!)),
      material: thread,
      over,
      totalTurns,
    },
    bindTurns,
    span: { from: Math.min(start, end), to: Math.max(start, end) },
    exit_mm: start * zone_mm,
    exits: Float64Array.from(lies, ({ angle }) => angle / TWO_PI),
    core,
  };
}
