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
 *   all. On the Pheasant Tail Nymph the thorax has five, 0.87 mm long.
 *   A thread that hangs inside the body already is not first taken back to its
 *   start: the fibers are laid on from there and the bind begins where the
 *   thread hangs and goes back to the body's start, in as many turns as lie
 *   that far apart. That is where it hangs a turn from the start at the least,
 *   and no further than half of the body. The nymph's abdomen is tied in so: its
 *   thread waits above the hook's point, 1.6 mm in front of the bend, and goes
 *   back there in ten turns.
 * - G2. How the fibers lie. On the tier's own side, which is where they are held
 *   out of the way of what is tied in on top and under the hook, and where
 *   their free end hangs down until it is taken up. As many lie side by side,
 *   touching, as fit within WITHIN_DEG either side of there, and the rest in
 *   layers on them. The thread presses them flat: a fiber is half as thick
 *   under it as it is, and thinner still toward its tip. No two feathers' tips
 *   are alike, so each ends up to TIPS_UNEVEN of the bind short of its front
 *   edge, and no more of a longer bind than of one of BIND_TURNS turns. They
 *   lie on the armature as it is on that side, without what is tied in on one
 *   side alone (`flank`).
 * - G3. Where. The bind starts at the body's start. But a body is rounded off
 *   there (front.ts), and has to go over the bind. So the bind is moved into the
 *   body, by as little as keeps all of it within SHOWS_MM of the outline the
 *   body is drawn with, and by half its own length at the most, or half of
 *   BIND_TURNS turns' where it goes back: there its other end stays where the
 *   thread hangs. Where nothing does, it stays at the start, and one for a rope
 *   (G6) where it shows least. All of it is every
 *   sample of the surface it raises, the one beside either end of it too.
 * - G4. The lead. From the last turn of the bind the thread goes on in open
 *   turns, about OPEN_PITCH of its widths apart, a whole number of them, and
 *   ends with its edge where the body ends. There the body is tied off
 *   (tieoff.ts). After a bind that went back the lead goes over that first, one
 *   thickness of the thread higher. G1 and G3 leave it a quarter of the body at
 *   the least, so there is always room for a turn that climbs more than the
 *   thread is wide.
 * - G5. The thread is pulled tight, over the held fibers, one by one, and over
 *   what was there: tight.ts has how.
 * - G6. Herls that are to be twisted up with a loop of the thread are bound all
 *   along the body, for the rope is wound over them and hides it. Where the
 *   thread hangs at the body's end or past it, they are laid with their cut ends
 *   CLEAR_OF_END widths of the thread behind there, so that they stay clear of
 *   the turns that tie the body off, and are bound from there back to where the
 *   body starts, in open turns ROPE_PITCH widths apart. Where it hangs further in,
 *   the bind begins there, however much of the body it takes. And where it hangs
 *   at the start they are bound as any other, with fewer and wider turns. The loop
 *   is made where the bind ends (strand.ts, L9), and the lead's first turn locks it.
 *   On the Pheasant Tail Nymph that is nine turns, from 3.08 back to 5.71 mm along
 *   the zone, and three more forward to where the thorax ends.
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
import { BIND_PITCH, BIND_TURNS, isWithin, materialOf, sideBySide } from "./bind";
import { FIBER_TIP, ownShade, roomFor, shadeAt, type FiberBand, type FiberSet } from "./fibers";
import { TIERS_SIDE } from "./front";
import { childSeed, randomFrom } from "./seed";
import { highestBetween, sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import type { TieInResult } from "./tiein";
import { circleReach, layTight, OPEN_PITCH, underSection, type Found, type TightWay } from "./tight";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { put3 } from "./vec3";
import type { ThreadWrapResult } from "./wrap";

/** How far apart the turns are that bind herls all along a body, and how far behind its end they begin, both in widths of the thread (G6). */
const ROPE_PITCH = 2.5;
const CLEAR_OF_END = 4;

/** How far to either side of the middle of the tier's side the held fibers lie, in degrees (G2). */
const WITHIN_DEG = 45;

/** How thick a fiber is under the thread, as a share of what it is (G2), and how many pieces it is drawn in. */
const PRESSED = 0.5;
const PIECES = 6;

/** How far short of the bind's front edge a fiber's tip may end, as a share of the bind, or of one of BIND_TURNS turns if that is shorter (G2). */
const TIPS_UNEVEN = 0.35;

/** How far out of the body the bind may show, in millimetres, and in how many steps it is moved into it to find that (G3). */
const SHOWS_MM = 0.005;
const SHIFTS = 24;

/** How much further toward its tip a fiber is at the cut than where the body begins, as a share of its length. The thread hides most of that, and further out the ramp is so light that it showed as a pale block. */
const TIPS_ALONG = 0.05;

/** The depth of the fibers in the outer layer, and in those under it. */
const DEPTHS: readonly [outer: number, under: number] = [0.2, 0.6];

const TWO_PI = 2 * Math.PI;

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

/** Whether a body is wound with a bunch an earlier step tied in, and so has no tie-in of its own: the same material, tied in where the body starts, and pointing away from where it goes. One whose butts are left free is there for a wing case. */
export const takesBunch = ({ material, from, to }: { readonly material: string; readonly from: number; readonly to: number }, tied: TieInResult): boolean =>
  tied.material === material && !tied.butts && isWithin(tied.station, from, TAKEN_WITHIN) && tied.pointing === (to < from ? "rear" : "front");

/** How the fibers lie when their bind starts so far into the body: where it is, and how high the fibers and the thread on them are. */
interface Place {
  /** The stations of the bind's two ends, the one toward the body's start first, and how long it is. */
  readonly start: number;
  readonly end: number;
  readonly bind_mm: number;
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
 * Ties in what a body is wound with, from `from` to `to`, its stations as
 * built, with the thread in hand. `drawnAt` says how far from the axis the
 * body is drawn at a station, rounded off at its start (front.ts), and `band`
 * what it is wound with. The seed is the step's, so a held fiber has the shade
 * it has in the body. `hangs_mm` is where along the zone the thread in hand
 * hangs, where that is known (G1), and `rope` whether the body is wound as a rope
 * with a loop of the thread in it (G6). Undefined where the body has no tie-in.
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
  hangs_mm?: number,
  rope = false,
): Hold | undefined {
  const material = materialOf(thread, materials);
  if (material?.kind !== "thread") return undefined;
  const { flatWidth_mm: width_mm, thickness_mm } = material;
  const { surface, flank } = found;
  const zone_mm = geometry.tyingZone.length_mm;
  const last = surface.radii_mm.length - 1;
  const onward = to > from ? 1 : -1;
  // G1: how long so many turns are, and how many there are in so much.
  const pitch = rope ? ROPE_PITCH : BIND_PITCH;
  const longOf = (turns: number): number => (turns * pitch + 1) * width_mm;
  const turnsIn = (long_mm: number): number => (long_mm / width_mm - 1) / pitch;
  const half_mm = (Math.abs(to - from) * zone_mm) / 2;
  // As far into the body as the turn it hangs from, and whether it goes back from there. G6: for a rope no nearer to the body's end than that, and from anywhere.
  const turnAt_mm = hangs_mm === undefined ? 0 : onward * (hangs_mm - from * zone_mm) + width_mm / 2;
  const hangsIn_mm = rope ? Math.min(turnAt_mm, 2 * half_mm - CLEAR_OF_END * width_mm) : turnAt_mm;
  const goesBack = hangsIn_mm >= longOf(1) && (rope || hangsIn_mm <= half_mm);
  const bindTurns = goesBack ? Math.round(turnsIn(hangsIn_mm)) : Math.min(BIND_TURNS, Math.floor(turnsIn(half_mm)));
  if (!(bindTurns >= 1 && thickness_mm > 0)) return undefined;
  /** What the bind would be if it had no more turns than one that starts at the body's start. */
  const usual_mm = longOf(Math.min(bindTurns, BIND_TURNS));
  /** The first and the last sample of the surface that something between two stations is read from: beside those between them, the one beside either end. */
  const firstOf = (a: number, b: number): number => sampleAtOrBefore(Math.min(a, b), last);
  const lastOf = (a: number, b: number): number => sampleAtOrAfter(Math.max(a, b), last);

  // G2.
  const pressed_mm = PRESSED * band.radius_mm;
  const placeAt = (into_mm: number): Place => {
    const start = into_mm === 0 ? from : from + (onward * into_mm) / zone_mm;
    // One that goes back begins where the thread hangs, wherever it ends.
    const bind_mm = goesBack ? hangsIn_mm - into_mm : longOf(bindTurns);
    const end = start + (onward * bind_mm) / zone_mm;
    const rest_mm = highestBetween(flank, Math.min(start, end), Math.max(start, end));
    const step = sideBySide(2, rest_mm, pressed_mm);
    const each = Math.min(band.count, Math.floor((2 * WITHIN_DEG * DEG_TO_RAD) / step) + 1);
    const layers = Math.ceil(band.count / each);
    return { start, end, bind_mm, rest_mm, step, each, layers, top_mm: rest_mm + 2 * pressed_mm * layers + (goesBack ? 2 : 1) * thickness_mm };
  };
  // G3.
  const showsMost = ({ start, end, top_mm }: Place): number => {
    let most_mm = -Infinity;
    for (let i = firstOf(start, end); i <= lastOf(start, end); i++) most_mm = Math.max(most_mm, Math.max(top_mm, surface.radii_mm[i]! + thickness_mm) - drawnAt(i / last));
    return most_mm;
  };
  const tried = Array.from({ length: SHIFTS + 1 }, (_, k) => placeAt(((k / SHIFTS) * usual_mm) / 2));
  const shows = tried.map(showsMost);
  const hidden = shows.findIndex((most_mm) => most_mm <= SHOWS_MM);
  // One for a rope begins near the body's other end too, wherever it stops, so what cannot be hidden there is left out of it: the place that shows the least.
  const place = tried[hidden >= 0 ? hidden : rope ? shows.indexOf(Math.min(...shows)) : 0]!;
  const { start, end, bind_mm, rest_mm, step, each, layers, top_mm } = place;

  // Each fiber: how far round it lies, and how far from the axis and how thick it is so much of the way from its tip.
  const lies = Array.from({ length: band.count }, (_, j) => {
    const layer = Math.floor(j / each);
    const beside = layer === layers - 1 ? band.count - layer * each : each;
    return { layer, angle: TIERS_SIDE * TWO_PI + ((j % each) - (beside - 1) / 2) * step };
  });
  const radiusAt = (share: number): number => band.radius_mm * (FIBER_TIP + (PRESSED - FIBER_TIP) * share);
  const middleAt = (layer: number, radius_mm: number): number => rest_mm + (layer === 0 ? radius_mm : pressed_mm * (2 * layer + 1));
  const uneven = TIPS_UNEVEN * (goesBack ? Math.min(usual_mm, (BIND_TURNS * BIND_PITCH + 1) * width_mm) / bind_mm : 1);
  const held = lies.map(({ layer, angle }, j) => {
    const random = randomFrom(childSeed(seed, j));
    // The first of a fiber's numbers is its shade, as in the body, which draws one more (winding.ts), and its free end the one after that (strand.ts).
    const own = ownShade(random);
    random();
    random();
    const [s, c] = sinCos(angle);
    // How long it is, from the edge it leaves the thread at to its tip.
    return { layer, own, s, c, long_mm: bind_mm * (1 - uneven * random()) };
  });
  const fibers = roomFor(band.count, PIECES + 1);
  held.forEach(({ layer, own, s, c, long_mm }, j) => {
    for (let k = 0; k <= PIECES; k++) {
      const p = j * (PIECES + 1) + k;
      const share = k / PIECES;
      const radius_mm = radiusAt(share);
      const middle_mm = middleAt(layer, radius_mm);
      const along = band.along[0] + TIPS_ALONG * (1 - share);
      put3(fibers.positions, p, [start * zone_mm + onward * long_mm * (1 - share), middle_mm * c, middle_mm * s]);
      fibers.radii_mm[p] = radius_mm;
      fibers.along[p] = along;
      fibers.shade[p] = band.shaded ? shadeAt(along, own) : 0;
      fibers.depth[p] = DEPTHS[layer === layers - 1 ? 0 : 1];
    }
  });

  // G4: how the thread's middle goes along the zone, by its turns.
  const nearest_mm = start * zone_mm + (onward * width_mm) / 2;
  const binds_mm = goesBack ? onward * (width_mm - bind_mm) : onward * bindTurns * pitch * width_mm;
  const starts_mm = goesBack ? nearest_mm - binds_mm : nearest_mm;
  const leads_mm = to * zone_mm - (onward * width_mm) / 2 - (starts_mm + binds_mm);
  const leadTurns = Math.max(1, Math.round(Math.abs(leads_mm) / (OPEN_PITCH * width_mm)));
  const totalTurns = bindTurns + leadTurns;
  const alongAt = (gone: number): number => (gone <= bindTurns ? starts_mm + (binds_mm * gone) / bindTurns : starts_mm + binds_mm + (leads_mm * (gone - bindTurns)) / leadTurns);
  const [front, rear] = [Math.min(start, to), Math.max(start, to)];

  // G5: over the fibers, which it goes over one by one, and on its way on over a bind that went back.
  const way: TightWay = {
    turns: totalTurns,
    quarters: 0,
    alongAt,
    front,
    rear,
    widest_mm: Math.max(top_mm, highestBetween(surface, front, rear) + thickness_mm),
    over: (along_mm, c, s, height_mm, gone) => {
      // How far from the edge the fibers leave at the thread begins to lie on them, and how much of its way from its tip the thickest of a fiber under it is.
      const from_mm = onward * (along_mm - start * zone_mm) - width_mm / 2;
      if (!(from_mm < bind_mm)) return height_mm;
      let most_mm = height_mm;
      for (const fiber of held) {
        const share = 1 - from_mm / fiber.long_mm;
        const facing = c * fiber.c + s * fiber.s;
        // It is not there any more, or on the other side of the armature.
        if (!(share > 0 && facing > 0)) continue;
        const radius_mm = radiusAt(Math.min(1, share));
        most_mm = Math.max(most_mm, circleReach(middleAt(fiber.layer, radius_mm), radius_mm, facing, s * fiber.c - c * fiber.s));
      }
      return goesBack && gone > bindTurns ? most_mm + thickness_mm : most_mm;
    },
  };
  const laid = layTight(way, found, { width_mm, thickness_mm }, zone_mm, materials);
  if (laid === undefined) return undefined;
  const { alongs_mm, outs_mm, sides } = laid;

  // What it leaves.
  const copyOf = ({ radii_mm, cornerRadii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm), cornerRadii_mm: Float64Array.from(cornerRadii_mm) });
  const [over, core] = [copyOf(surface), copyOf(flank)];
  const raise = (profile: RadiusProfile, i: number, radius_mm: number): void => {
    if (!((to - i / last) * onward > 0 && radius_mm > profile.radii_mm[i]!)) return;
    profile.radii_mm[i] = radius_mm;
    profile.cornerRadii_mm[i] = radius_mm;
  };
  for (const profile of [over, core]) {
    for (let i = firstOf(front, rear); i <= lastOf(front, rear); i++) raise(profile, i, profile.radii_mm[i]! + thickness_mm);
    for (let i = firstOf(start, end); i <= lastOf(start, end); i++) raise(profile, i, top_mm);
  }
  alongs_mm.forEach((along_mm, k) => {
    const [a, b] = underSection(way, along_mm, width_mm, zone_mm);
    for (let i = firstOf(a, b); i <= lastOf(a, b); i++) {
      raise(over, i, outs_mm[k]!);
      // Over what is tied in on one side it is as far out as that there alone, and the core has none of that.
      if (sides[k] === 0) raise(core, i, outs_mm[k]!);
    }
  });

  return {
    fibers,
    wrap: {
      geometry: laid.geometry,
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
