/**
 * The wing_case operation for a bunch that is bound by its middle (waist.ts):
 * its butts, at the rear, are folded forward over the body as the case, and
 * its tips, in front, are parted and stroked back as the legs. What the case
 * itself is, and where it goes, is in wingcase.ts, which makes one from a bunch
 * whose tips point to the rear too. The bunch says which of the two it is.
 *
 * HOW THE STEP IS READ (working assumptions, like the hook readings: the
 * schema names these fields but does not say how they are measured, and the
 * readings are the owner's to change)
 * - P1. The case. The butts are folded, held and pressed as W1 to W3 and W5 to
 *   W7 say (wingcase.ts), so `from` is the bunch's `tagTo`, where they leave
 *   the turns. Past the collar nothing of them is a leg.
 * - P2. The legs are the tips, whole: `legsFromTips` on each side, the outermost
 *   of the bunch. On the Pheasant Tail Nymph all 12 are, 6 on either side, and
 *   5.4 to 5.8 mm of each is past the thread. A tip that is no leg is laid
 *   forward under the collar and cut in front of it with the butts.
 * - P3. Parted. First each tip goes to its own side, out from its root within
 *   PARTED_BY_MM, and a side's tips lie in a flat fan, so the tier sees whether
 *   there are as many on both.
 * - P4. Stroked back. The root of a leg runs from where the tip leaves the
 *   bunch, on top, round to its own side and back, on what the collar lies on,
 *   and comes out at the collar's rear edge: the outermost lowest, OUT_AT from
 *   the top, and the innermost highest. From there on it goes the way a leg
 *   goes that is folded back over a collar (wingcase.ts, W4), in the same fan.
 * - P5. The collar goes over the case and over the roots of the legs, so the
 *   same turns hold both. They lie on both, so it is drawn round as far down as
 *   those are (SPREAD).
 * - P6. The ends. Past the collar the butts stand up and lean forward over the
 *   head. They are lifted straight up, as one, and cut. Up to STUB_MM of each is
 *   left, with a pale cut end. It is less where a stub would else stand further
 *   out than the collar, for a whip finish is wound over the stubs, and none may
 *   show through that. `cut` says where the blades meet, CUT_MM over that or as
 *   much further out as they need to be clear of what is in front, and how the
 *   scissors lie there: over the bead, clear of the case (cuts.ts, C1). What is cut
 *   off goes up with the hand that holds it (`goesUp`). What still stands between
 *   the turns and the cut then goes down to the stubs, between GOES_DOWN of `trim`.
 * - P7. The last turns. SECURE_TURNS more, touching, go over the collar from its
 *   front back, against the stubs. The surface the step leaves has them on it.
 * - P8. The moves. A WingPose says how far each has gone: `part`, `fold`,
 *   `sweep`, `collar`, `lift` and `trim`, one after another. `sweep` comes
 *   before the collar here, for the collar holds what it strokes back. In no
 *   pose is a fiber longer or shorter than in another, but for what is cut.
 * - P9. Under later turns. A whip finish that ends at the collar's rear edge
 *   lies on the last turns and holds nothing more. Where it goes on past that,
 *   the legs go back under it to its rear edge and leave from there, from the
 *   first turn on, for that is the rearmost.
 *
 * WHAT IS REFUSED, with a reason in English for the console
 * - What wingcase.ts refuses of a case: its span, its arch, its thread, its
 *   body, and butts too short to be held by the collar.
 * - More legs than the bunch has tips.
 * - A collar that does not lie over the roots of the tips: nothing would hold
 *   the legs back.
 */
import type { MaterialLibrary } from "@hnyta/schema";
import { profileRadiusAt } from "./armature";
import { drawnTight, halfRound } from "./bind";
import { clearOf, clearOfSurface, laidClear, type Clear } from "./clear";
import { cutHeldUp, goesUp, type Cut } from "./cuts";
import { roomFrom, type FiberBundle, type FiberSet } from "./fibers";
import { childSeed, randomFrom } from "./seed";
import { figure, shown } from "./shown";
import type { TieInResult } from "./tiein";
import { DEG_TO_RAD, sinCos } from "./trig";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { add, addScaled, at3, combine, dot, length, normalize, put3, putTurn, smooth, sub, type Vec3 } from "./vec3";
import { comesDown, comesOver, coveredAt, passesAt } from "./whip";
import {
  BESIDE_COLLAR,
  COLLAR_REACH_MM,
  foldedCase,
  HELD_ASIDE,
  HELD_BEND_MM,
  HELD_LEAD,
  reachesBehind,
  sweptBack,
  WING_DONE,
  wingCaseAt as foldedAt,
  wingLineAt as foldedLineAt,
  type FoldedCase,
  type Held,
  type WingCaseParams,
  type WingCaseResult,
  type WingPose,
} from "./wingcase";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What a wing case folded from the butts of a bunch has besides what any has. */
export interface FromButts {
  /** The last turns, over the collar (P7). */
  readonly secure: ThreadWrapResult;
  /** What the tips' poses are made from. */
  readonly tips: TipsMotion;
  /** The shade of each point of the kept fibers before their ends are cut. */
  readonly uncut: Float32Array;
  /** Where the ends are cut once they are lifted, and how the scissors lie there (P6). */
  readonly cut: Cut;
}

/** What the poses of the tips are made from, as plain arrays. The points are numbered as in the bunch. */
export interface TipsMotion {
  /** The tips as they were tied in, and at which point each leaves the turns. */
  readonly bundle: FiberBundle;
  readonly leavesAt: number;
  /** 1 per tip: whether it is a leg, and the numbers of its first point among the points of the set it is in, and of the first of its barbules' points: a leg's in what is kept, and any other's in what is cut away. */
  readonly isLeg: Uint8Array;
  readonly barbAt: Uint32Array;
  readonly fuzzAt: Uint32Array;
  /** One more entry than there are tips: the first barbule of each. */
  readonly fuzzOf: Uint32Array;
  /** For each barbule the point of its barb at or before its foot. */
  readonly goesWith: Uint32Array;
  /** For the piece from each point to the next: how long it is, and the way it goes tied in, parted and stroked back, 3 each. */
  readonly long_mm: Float64Array;
  readonly tied: Float64Array;
  readonly parted: Float64Array;
  readonly swept: Float64Array;
  /** 1 per tip: its first point past the collar once it is stroked back. */
  readonly outAt: Uint32Array;
}

/** How many turns go over the collar at the end (P7). */
export const SECURE_TURNS = 2;

/** How much of a butt is left at the most (P6), in millimetres, and how much paler than the fiber its cut end is, on the scale of its shade. */
const STUB_MM = 0.2;
const CUT_PALER = 0.25;

/** How far round from the top there are fibers under the collar, and how far round the roots of the legs come out: the outermost, and the innermost (P4, P5). */
const SPREAD = 80 * DEG_TO_RAD;
const OUT_AT: readonly [outermost: number, innermost: number] = [74 * DEG_TO_RAD, 40 * DEG_TO_RAD];

/** How far behind the collar's rear edge the root of a leg ends, in millimetres, and how much of its bend back it has made there already. */
const PAST_MM = 0.02;
const BENT_MM = 0.75;

/** How many times as fast as it goes back a root comes up on to what the collar lies on: the turns that tie off a body start right behind it, and at 1.6 times it went into those. */
const UP_BY = 2.5;

/** How far forward the middle of a side's fan of parted tips goes for each millimetre it goes to that side, and how far the outermost are from that. They are spread evenly, so that a tier can count them (P3). */
const FAN = [-0.12, 0.4] as const;

/** How far from its root a parted tip has come round to its own side, in millimetres (P3). */
const PARTED_BY_MM = 0.6;

/** How many pieces the root's way under the collar is measured in, and how far past its root or the collar a tip has made its bend, in millimetres. */
const ROOT_PIECES = 24;
const BENT_BY_MM = 0.2;

/** From what share of the way back on the barbules at the roots go down to where the collar will lie. */
const DOWN_FROM = 0.5;

/** How far over what is left of them the ends are cut at the least, in millimetres (P6). */
const CUT_MM = 0.15;

/** Between which shares of `trim` what stands over the stubs goes down to them (P6). */
const GOES_DOWN = [0.3, 0.8] as const;

/** How far apart the points are that a fiber has no more use for once it is cut, in millimetres. */
const SPENT_MM = 0.003;

/** The stream of random numbers the tips' own ways come from, apart from the fibers' own. */
const TIPS = 9_000_000;

/** A set with some of another's fibers after its own: everything but where they are, which a pose says. `runs` are the numbers of the first fiber and of the one after the last of each run of them. */
function followedBy(set: FiberSet, more: FiberSet, runs: readonly (readonly [first: number, end: number])[]): FiberSet {
  const starts = Array.from(set.starts);
  for (const [first, end] of runs) for (let f = first; f < end; f++) starts.push(starts[starts.length - 1]! + more.starts[f + 1]! - more.starts[f]!);
  const all = roomFrom(Uint32Array.from(starts));
  for (const name of ["radii_mm", "u", "along", "shade", "depth"] as const) {
    all[name].set(set[name]);
    let at = set.pointCount;
    for (const [first, end] of runs) {
      const points = more[name].subarray(more.starts[first]!, more.starts[end]!);
      all[name].set(points, at);
      at += points.length;
    }
  }
  return all;
}

/**
 * Folds the butts of a bunch over the body as a wing case, and makes its tips
 * the legs. The parameters are wingCase's, and `tied` is the bunch.
 */
export function wingFromButts(
  params: WingCaseParams,
  geometry: ArmatureGeometry,
  under: RadiusProfile,
  seed: number,
  materials: MaterialLibrary,
  thread: string | undefined,
  tied: TieInResult & { readonly butts: TieInResult },
): WingCaseResult {
  const { legsFromTips: legs = 0 } = params;
  const count = tied.fibers.barbs.fiberCount;
  if (!(typeof legs === "number" && Number.isInteger(legs) && legs >= 0)) throw new Error(`legsFromTips is a whole number from 0 up, got ${shown(legs)}`);
  if (2 * legs > count) throw new Error(`legsFromTips ${legs} makes ${2 * legs} legs, ${legs} on each side, and the bunch has only ${count} tips`);
  const material = thread === undefined ? undefined : materials[thread];
  const folded = foldedCase(params, geometry, under, seed, materials, thread, tied.butts, { stub_mm: STUB_MM, over_mm: material?.kind === "thread" ? material.thickness_mm : 0, spread: SPREAD });
  const { collar_mm, zone_mm, fiber_mm } = folded.motion;
  const root_mm = tied.station * zone_mm;
  if (!(collar_mm[0] < root_mm && root_mm < collar_mm[1])) {
    throw new Error(
      `the tips leave the armature at station ${figure(tied.station)}, and the turns that tie the case down lie from ${figure(collar_mm[0] / zone_mm)} to ${figure(collar_mm[1] / zone_mm)}, not over that, so nothing would hold the legs back; put to nearer to where the tips leave`,
    );
  }

  const round = threadWrap({ material: thread!, from: collar_mm[0] / zone_mm, to: collar_mm[1] / zone_mm, turns: SECURE_TURNS }, geometry, folded.over, seed, materials);
  const secure = { ...round, geometry: drawnTight(halfRound(round.geometry), (off_mm) => off_mm - 2 * fiber_mm, fiber_mm, SPREAD) };
  const { tips, fibers, spare } = tipsOf(folded, legs, geometry, under, seed, tied);
  const uncut = fibers.barbs.shade;
  const cut = { ...fibers, barbs: { ...fibers.barbs, shade: uncut.slice() } };
  for (let j = 0; j < folded.motion.around.length; j++) cut.barbs.shade[cut.barbs.starts[j + 1]! - 1]! += CUT_PALER;
  const made = { ...folded, fibers: cut, spare };
  const lifted = uncutAt({ ...made, fromButts: { tips } }, WING_DONE);
  const ends = cutOf(lifted.spare.barbs, folded.spare.barbs.fiberCount, geometry, folded.over);
  return { ...made, fibers: lifted.fibers, spare: takenUp(lifted.spare, 1, ends), over: secure.over, fromButts: { secure, tips, uncut, cut: ends } };
}

/** Where the first `count` of the spare ends are cut once they are lifted (P6). */
function cutOf({ positions, starts }: FiberSet, count: number, geometry: ArmatureGeometry, over: RadiusProfile): Cut {
  const middle = (of: (j: number) => number): Vec3 => Array.from({ length: count }, (_, j) => j).reduce<Vec3>((sum, j) => addScaled(sum, at3(positions, of(j)), 1 / count), [0, 0, 0]);
  const root = middle((j) => starts[j]!);
  return cutHeldUp(root, normalize(sub(middle((j) => starts[j + 1]! - 1), root)), CUT_MM, geometry, over);
}

/** What the tips do, and the case's two sets of fibers with room for them. */
function tipsOf({ motion, fibers, spare }: FoldedCase, legs: number, geometry: ArmatureGeometry, under: RadiusProfile, seed: number, tied: TieInResult): { readonly tips: TipsMotion; readonly fibers: FiberBundle; readonly spare: FiberBundle } {
  const { collar_mm, zone_mm } = motion;
  const { barbs, barbules } = tied.fibers;
  const count = barbs.fiberCount;
  const root_mm = tied.station * zone_mm;
  const last = under.radii_mm.length - 1;
  // A leg goes back over the body, and leaves what is in front of its root behind.
  const behind_mm = under.radii_mm.map((radius_mm, i) => ((i / last) * zone_mm < root_mm - PAST_MM ? 0 : radius_mm));
  const clear = clearOf(geometry, { radii_mm: behind_mm, cornerRadii_mm: behind_mm }, 0);
  const clearAll = clearOfSurface(zone_mm, under);
  const inside_mm = motion.level_mm + motion.fiber_mm;
  const out_mm = Math.max(root_mm, collar_mm[1]) + PAST_MM;

  const long_mm = new Float64Array(barbs.pointCount);
  const [tiedWays, parted, swept] = [new Float64Array(3 * barbs.pointCount), new Float64Array(3 * barbs.pointCount), new Float64Array(3 * barbs.pointCount)];
  const isLeg = Uint8Array.from({ length: count }, (_, j) => (j < legs || j >= count - legs ? 1 : 0));
  const outAt = new Uint32Array(count);
  for (let j = 0; j < count; j++) {
    const random = randomFrom(childSeed(childSeed(seed, TIPS), j));
    const own = Array.from({ length: 4 }, () => 2 * random() - 1);
    const hand: 1 | -1 = j < count / 2 ? -1 : 1;
    // Which of its side's legs it is, from -1 for the outermost to 1 for the innermost.
    const rank = legs > 1 ? (2 * Math.min(j, count - 1 - j)) / (legs - 1) - 1 : 0;
    const [s, c] = sinCos(tied.around[j]!);
    const outward: Vec3 = [0, c, s];
    const aside: Vec3 = [0, -s, c];
    const first = barbs.starts[j]! + tied.leavesAt;
    const [from, to] = [Math.abs(tied.around[j]!), OUT_AT[0] + ((OUT_AT[1] - OUT_AT[0]) * (rank + 1)) / 2];
    // The root's way under the collar: up on to what that lies on, round to its own side, and back.
    const rootAt = (share: number): Vec3 => {
      const [sin, cos] = sinCos(hand * (from + (to - from) * smooth(1.3 * share)));
      const off_mm = tied.leaves_mm + (inside_mm - tied.leaves_mm) * smooth(UP_BY * share);
      return [root_mm + (out_mm - root_mm) * smooth(share), off_mm * cos, off_mm * sin];
    };
    let under_mm = 0;
    for (let k = 1; k <= ROOT_PIECES; k++) under_mm += length(sub(rootAt(k / ROOT_PIECES), rootAt((k - 1) / ROOT_PIECES)));
    const [sin, cos] = sinCos(hand * to);
    const [sideOut, sideOn]: [Vec3, Vec3] = [[0, cos, sin], [0, -sin, cos]];
    let part = at3(barbs.positions, first);
    let back = part;
    let gone_mm = 0;
    outAt[j] = first;
    for (let q = barbs.starts[j]!; q + 1 < barbs.starts[j + 1]!; q++) {
      const piece = sub(at3(barbs.positions, q + 1), at3(barbs.positions, q));
      const long = length(piece);
      const way = normalize(piece);
      long_mm[q] = long;
      put3(tiedWays, q, way);
      if (q < first) {
        put3(parted, q, way);
        put3(swept, q, way);
        continue;
      }
      const half_mm = gone_mm + long / 2;
      gone_mm += long;
      const radius_mm = barbs.radii_mm[q]!;
      if (!isLeg[j]) {
        // Laid forward under the collar, and up in front of it as the butts stand that are cut with it.
        const flat = half_mm < root_mm - collar_mm[0] ? addScaled(back, [-1, 0, 0], long) : laidClear(back, normalize([-0.1, c, s]), long, radius_mm, clearAll, 0);
        put3(parted, q, way);
        put3(swept, q, normalize(sub(flat, back)));
        back = flat;
        continue;
      }
      const leaves = normalize(add([-0.05, 0, 0], combine(outward, 0.45, aside, hand)));
      const fanned = normalize([FAN[0] + FAN[1] * rank + 0.02 * own[0]!, 0.1 + 0.04 * own[1]!, hand]);
      const turned = smooth(half_mm / PARTED_BY_MM);
      const next = laidClear(part, normalize(combine(leaves, 1 - turned, fanned, turned)), long, radius_mm, clearAll, half_mm < BENT_BY_MM ? 0 : undefined);
      put3(parted, q, normalize(sub(next, part)));
      part = next;
      let on: Vec3;
      if (gone_mm <= under_mm + PAST_MM) {
        on = addScaled(back, normalize(sub(rootAt(Math.min(1, gone_mm / under_mm)), back)), long);
        outAt[j] = q + 1;
      } else on = laidClear(back, sweptBack(half_mm - under_mm + BENT_MM, tied.length_mm, sideOut, sideOn, hand, rank, own), long, radius_mm, clear, half_mm < under_mm + BENT_BY_MM ? 0 : undefined);
      put3(swept, q, normalize(sub(on, back)));
      back = on;
    }
  }

  // The barbules come fiber by fiber. A whole number keeps of the place a barbule stands at the point before it.
  const goesWith = Uint32Array.from(tied.stands);
  const fuzzOf = new Uint32Array(count + 1);
  for (let j = 0, f = 0; j < count; j++) {
    while (f < goesWith.length && goesWith[f]! < barbs.starts[j + 1]!) f++;
    fuzzOf[j + 1] = f;
  }
  const [barbAt, fuzzAt] = [new Uint32Array(count), new Uint32Array(count)];
  const withTips = (bundle: FiberBundle, leg: 0 | 1): FiberBundle => {
    const some = Array.from({ length: count }, (_, j) => j).filter((j) => isLeg[j] === leg);
    let [b, f] = [bundle.barbs.pointCount, bundle.barbules.pointCount];
    for (const j of some) {
      barbAt[j] = b;
      fuzzAt[j] = f;
      b += barbs.starts[j + 1]! - barbs.starts[j]!;
      f += barbules.starts[fuzzOf[j + 1]!]! - barbules.starts[fuzzOf[j]!]!;
    }
    return {
      barbs: followedBy(bundle.barbs, barbs, some.map((j) => [j, j + 1])),
      barbules: followedBy(bundle.barbules, barbules, some.map((j) => [fuzzOf[j]!, fuzzOf[j + 1]!])),
    };
  };
  const [kept, cut] = [withTips(fibers, 1), withTips(spare, 0)];
  return { tips: { bundle: tied.fibers, leavesAt: tied.leavesAt, isLeg, barbAt, fuzzAt, fuzzOf, goesWith, long_mm, tied: tiedWays, parted, swept, outAt }, fibers: kept, spare: cut };
}

/** What holds a leg back that comes out at a place under turns a later step winds on past the collar (P9): how far down it is, and the way it goes then from a place on it. Nothing where the turns end in front of that. The first of them comes over it at their rear edge. */
function heldBack(m: TipsMotion, j: number, at: Vec3, held: Held): { readonly share: number; readonly wayAt: (at: Vec3, swept: Vec3, long: number) => Vec3 } | undefined {
  const edge_mm = held.by.band_mm[1];
  if (!(held.wound > 0) || at[0] >= edge_mm) return undefined;
  const hand = j < m.isLeg.length / 2 ? -1 : 1;
  /** The way it goes back under the thread: so far round to its own side for each part back. */
  const backAt = ([, y, z]: Vec3): Vec3 => {
    const off = Math.sqrt(y * y + z * z);
    return [1, (-hand * HELD_ASIDE * z) / off, (hand * HELD_ASIDE * y) / off];
  };
  const [, y, z] = addScaled(at, backAt(at), edge_mm - at[0]);
  const share = comesDown(comesOver(held.by, edge_mm, y, z), held.wound, HELD_LEAD);
  return {
    share,
    wayAt: (place, swept, long) => {
      const back = normalize(backAt(place));
      return normalize(combine(back, 1, sub(swept, back), smooth((place[0] - edge_mm + 0.5 * long) / HELD_BEND_MM)));
    },
  };
}

/** Where the middles of the tips are in a pose, three numbers a point, and the way each piece goes. */
function tipsPosed(m: TipsMotion, under: Clear, part: number, sweep: number, held?: Held): { readonly line: Float64Array; readonly ways: Float64Array } {
  const { barbs } = m.bundle;
  const line = Float64Array.from(barbs.positions);
  const ways = m.tied.slice();
  for (let j = 0; j < barbs.fiberCount; j++) {
    const first = barbs.starts[j]! + m.leavesAt;
    let at = at3(line, first);
    let holds: ReturnType<typeof heldBack>;
    for (let q = first; q + 1 < barbs.starts[j + 1]!; q++) {
      const parted = part >= 1 ? at3(m.parted, q) : normalize(combine(at3(m.tied, q), 1 - part, at3(m.parted, q), part));
      let way = sweep >= 1 ? at3(m.swept, q) : normalize(combine(parted, 1 - sweep, at3(m.swept, q), sweep));
      if (held && m.isLeg[j]) {
        if (q === m.outAt[j]!) holds = heldBack(m, j, at, held);
        if (holds) way = normalize(combine(way, 1 - holds.share, holds.wayAt(at, way, m.long_mm[q]!), holds.share));
      }
      const next = holds ? laidClear(at, way, m.long_mm[q]!, barbs.radii_mm[q]!, under, 0) : addScaled(at, way, m.long_mm[q]!);
      put3(ways, q, holds ? normalize(sub(next, at)) : way);
      at = next;
      put3(line, q + 1, at);
    }
  }
  return { line, ways };
}

/** What of a wing case folded from butts its poses are made from, until they are cut. */
type Folded = Omit<WingCaseResult, "over" | "fromButts"> & { readonly fromButts: Pick<FromButts, "tips"> };

/**
 * A wing case in a pose: `wingCaseAt` of wingcase.ts, and for one folded from
 * butts what its tips and the cut ends do besides. In
 * `{ part: 0, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 }` the fibers and
 * the spare ends together are the bunch as it was tied in. Once `trim` is on
 * the spare ends go up with the hand, and a player makes them thinner until they
 * are gone.
 */
export function wingCaseAt(made: Omit<WingCaseResult, "over">, pose: WingPose, held?: Held): { readonly fibers: FiberBundle; readonly spare: FiberBundle } {
  if (!made.fromButts) return foldedAt(made, pose, held);
  const { trim = 1 } = pose;
  const { fibers, spare } = uncutAt({ ...made, fromButts: made.fromButts }, pose, held);
  if (trim > 0) return { fibers: stillStanding(fibers, made.motion, trim, made.fromButts.cut), spare: takenUp(spare, trim, made.fromButts.cut) };
  return { fibers: { ...fibers, barbs: { ...fibers.barbs, shade: made.fromButts.uncut } }, spare };
}

/** The same before anything is cut off. */
function uncutAt(made: Folded, pose: WingPose, held?: Held): { readonly fibers: FiberBundle; readonly spare: FiberBundle } {
  const { part = 1, sweep, lift = 1 } = pose;
  const { tips: m } = made.fromButts;
  const { fibers, spare } = foldedAt(made, { ...pose, sweep: lift }, held);
  const { barbs, barbules } = m.bundle;
  const { under, zone_mm, collar_mm, fiber_mm } = made.motion;
  const { line, ways } = tipsPosed(m, clearOfSurface(zone_mm, under), part, sweep, held);
  const turns = new Float64Array(9 * barbs.pointCount);
  const moved = part > 0 || sweep > 0;
  if (moved) for (let q = 0; q < barbs.pointCount; q++) putTurn(turns, q, at3(m.tied, q), at3(ways, q));
  const down = smooth((sweep - DOWN_FROM) / (1 - DOWN_FROM));
  const spread = sinCos(SPREAD)[1];
  const turnsOn = held !== undefined && held.wound > 0;
  for (let j = 0; j < barbs.fiberCount; j++) {
    const set = m.isLeg[j] ? fibers : spare;
    const [first, end] = [barbs.starts[j]!, barbs.starts[j + 1]!];
    set.barbs.positions.set(line.subarray(3 * first, 3 * end), 3 * m.barbAt[j]!);
    const to = set.barbules.positions;
    let b = m.fuzzAt[j]!;
    if (!moved) {
      to.set(barbules.positions.subarray(3 * barbules.starts[m.fuzzOf[j]!]!, 3 * barbules.starts[m.fuzzOf[j + 1]!]!), 3 * b);
      continue;
    }
    for (let f = m.fuzzOf[j]!; f < m.fuzzOf[j + 1]!; f++) {
      const q = m.goesWith[f]!;
      for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++, b++) {
        const dx = barbules.positions[3 * p]! - barbs.positions[3 * q]!;
        const dy = barbules.positions[3 * p + 1]! - barbs.positions[3 * q + 1]!;
        const dz = barbules.positions[3 * p + 2]! - barbs.positions[3 * q + 2]!;
        let x = line[3 * q]! + turns[9 * q]! * dx + turns[9 * q + 1]! * dy + turns[9 * q + 2]! * dz;
        let y = line[3 * q + 1]! + turns[9 * q + 3]! * dx + turns[9 * q + 4]! * dy + turns[9 * q + 5]! * dz;
        let z = line[3 * q + 2]! + turns[9 * q + 6]! * dx + turns[9 * q + 7]! * dy + turns[9 * q + 8]! * dz;
        if (x > 0 && x < zone_mm) {
          // Out of the body, and under the thread at the roots.
          const thick_mm = barbules.radii_mm[p]!;
          const off = Math.sqrt(y * y + z * z);
          const least_mm = profileRadiusAt(under, x / zone_mm) + thick_mm;
          let out = Math.max(off, least_mm);
          if (down > 0 && x < collar_mm[1] + COLLAR_REACH_MM) {
            x += Math.max(0, collar_mm[0] + thick_mm - x) * down;
            // No higher than the fibers beside it that the collar lies on, and further round than those (P5) down on what it lies on there.
            const most_mm = y < spread * off ? least_mm : least_mm + 2 * (fiber_mm - thick_mm);
            out += Math.min(0, most_mm + BESIDE_COLLAR * Math.max(0, x - collar_mm[1]) - out) * down;
          }
          if (turnsOn && x < held.by.band_mm[1] + COLLAR_REACH_MM) {
            const passes = passesAt(y, z);
            const [front, rear] = coveredAt(held.by, passes, held.wound, HELD_LEAD);
            const flat_mm = held.by.level_mm + thick_mm;
            let most = flat_mm + BESIDE_COLLAR * Math.max(0, front - x, x - rear);
            if (p > barbules.starts[f]! && to[3 * b - 3]! < rear && x > rear) {
              // One that comes out behind the turns rises no faster than that a straight piece of it is as low at their edge as it may be under them.
              const [last_x, last_y, last_z] = at3(to, b - 1);
              const last = Math.sqrt(last_y * last_y + last_z * last_z);
              most = Math.min(most, Math.max(last, last + ((flat_mm - last) * (x - last_x)) / (rear - last_x)));
            }
            out += Math.min(0, most - out) * comesDown(passes, held.wound, HELD_LEAD) * reachesBehind(x - held.by.band_mm[1]);
          }
          y *= out / off;
          z *= out / off;
        }
        to[3 * b] = x;
        to[3 * b + 1] = y;
        to[3 * b + 2] = z;
      }
    }
  }
  return { fibers, spare };
}

/** What is kept, with each end that was cut standing on up to the cut until it goes down (P6). */
function stillStanding({ barbs, barbules }: FiberBundle, { starts, cutAt }: FoldedCase["motion"], trim: number, { at, end }: Cut): FiberBundle {
  const stands = 1 - smooth((trim - GOES_DOWN[0]) / (GOES_DOWN[1] - GOES_DOWN[0]));
  for (let j = 0; j < cutAt.length && stands > 0; j++) {
    if (cutAt[j]! + 1 >= starts[j + 1]!) continue;
    const last = barbs.starts[j + 1]! - 1;
    const ends = at3(barbs.positions, last);
    put3(barbs.positions, last, addScaled(ends, end, stands * Math.max(0, dot(sub(at, ends), end))));
  }
  return { barbs, barbules };
}

/** What is cut off, on its way with the hand (P6). The points of a fiber before the cut have no more to show: they lie at its cut end, one behind the other. */
function takenUp({ barbs, barbules }: FiberBundle, trim: number, { at, end }: Cut): FiberBundle {
  const [up_mm, toward_mm] = goesUp(trim);
  const { starts, positions } = barbs;
  for (let j = 0; j < barbs.fiberCount; j++) {
    const past = (q: number): number => dot(sub(at3(positions, q), at), end);
    let next = starts[j + 1]! - 1;
    while (next > starts[j]! && past(next - 1) > 0) next--;
    if (next === starts[j]!) continue;
    const [a, b] = [past(next - 1), past(next)];
    const cutAt = combine(at3(positions, next - 1), b / (b - a), at3(positions, next), -a / (b - a));
    for (let q = starts[j]!; q < next; q++) put3(positions, q, addScaled(cutAt, end, -SPENT_MM * (next - q)));
  }
  for (const set of [positions, barbules.positions]) {
    for (let p = 0; p < set.length; p += 3) {
      set[p + 1]! += up_mm;
      set[p + 2]! -= toward_mm;
    }
  }
  return { barbs, barbules };
}

/** Where a wing case is in a pose and nothing more, as `wingLineAt` of wingcase.ts gives it, and after that the middles of the tips where it has some. What is cut is where it was lifted to. */
export function wingLineAt(made: Pick<WingCaseResult, "motion" | "wrap" | "fromButts">, pose: WingPose, held?: Held): Float32Array {
  if (!made.fromButts) return foldedLineAt(made, pose, held);
  const { part = 1, sweep, lift = 1 } = pose;
  const [folded, tips] = [foldedLineAt(made, { ...pose, sweep: lift }, held), tipsPosed(made.fromButts.tips, clearOfSurface(made.motion.zone_mm, made.motion.under), part, sweep, held).line];
  const line = new Float32Array(folded.length + tips.length);
  line.set(folded);
  line.set(tips, folded.length);
  return line;
}
