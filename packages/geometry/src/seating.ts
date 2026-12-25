/**
 * Seating: how a later step meets a bead. Nothing is wound on a bead, so a
 * step whose span reaches under one is moved to rest against it, or refused.
 * A coil of wire is different in one way: it is wound behind the bead and
 * then slid along the armature, so it goes into the bead's bore as far as it
 * fits. The header of bead.ts (SEATING, THE ROOM INSIDE IT) says what these
 * readings are and are not, why the edges are whole profile samples, and what
 * the alternative would be. Both are working assumptions for the owner to
 * confirm or replace.
 *
 * Each rule lives in one pure function, so it can be taken out or changed
 * without touching a generator or the rest of the runner: a span's params and
 * what the built beads report go in, and the params to build with and the
 * list of moves come out, or only a reason to refuse. Generators do not know
 * about beads.
 *
 * WHAT IS SEATED
 * A span: a `from` and a `to`, and the turns of a whip_finish, which has one
 * station (seatTurns). The runner seats the spans of the six other operations
 * that are wound after a bead so far: a thread_wrap, a fiber_wrap, a herl_wrap,
 * a rib_helix and a wing_case with `seatSpan`, and a wire_wrap with
 * `seatSlidSpan`. The span's two stations are all that is moved. A body
 * shell's profile goes over the span as seated (shell.ts, S2), so the Pheasant
 * Tail Nymph's thorax, which the pattern ends at station 0.1, under the bead,
 * keeps its whole shape between station 0.52 and the keep-out's edge at 0.2.
 * Its wing case, which the pattern ends there too, is tied down behind the
 * bead in the same way. Bead steps are not seated.
 *
 * A STATION SOMETHING IS TIED IN AT IS NOT MOVED: heldClear
 * A tail is tied in at one station, with its bind in front of it (tail.ts, T1
 * and T2). Moving it would move the tail along the hook, which is the
 * pattern's to say. So a tail_tie_in whose bind lies under a bead anywhere,
 * or whose station does, is refused, with the numbers. A bind that ends at a
 * keep-out's edge, on either side, only touches the bead's place and is built.
 * A tie_in is tied in at one station too, and is treated alike but for one kind
 * (seatWaist, below), for the same
 * reason and one more: a later step says that station again. A wing case's
 * `from` is where its fibers were tied in, and a wire's rib begins where the
 * wire was. If the tie_in moved, the two would no longer agree. Its `tagTo` is
 * the far end of its bind, and is not moved either. The fibers of
 * the Pheasant Tail Nymph's wing case are held from station 0.4443 to 0.52, in
 * front of theirs, which is clear of the bead, and its wire from 0.51 to 1.
 *
 * EXCEPT A BUNCH BOUND BY ITS MIDDLE: seatWaist
 * A tie_in of fibers with a `buttLength` (waist.ts) is tied in with its tips to
 * the front, and is wound up to a bead from behind. The later step that folds
 * its butts says its `tagTo` again, and not its station, so its station may
 * move. The turns that tie the wing case down go between the tips and the bead.
 * So a station that is under a bead, or leaves less than so many widths of the
 * thread behind it, is moved back to where it leaves just that. It is moved
 * whatever its `tagTo` is, and the generator then refuses a step with no room
 * for a turn between the two. The Pheasant Tail Nymph's station 0.221 leaves
 * 0.25 mm in size 14, where two widths are 0.24, and is not moved. In size 16
 * the bead reaches to station 0.235, and the bunch is moved back behind that.
 *
 * EXCEPT A THREAD BEHIND A BEAD THAT HOLDS A COIL: seatInHole
 * A bead's hole is wide where a coil of wire goes into it, and the coil is not
 * covered in there. A thread that is wound up to such a bead does not stop at its
 * edge: a tier lets it slip in, and the wire is not seen from any side. So the end
 * of a thread_wrap that seatSpan has moved to rest against a bead goes on into the
 * hole, on the wire, where that comes out of the hole on that side.
 * - It goes in as far as the thread itself reaches in past the rim. That comes off
 *   the wire along the tangent, and leans in by LEANS_MOST at the most, so in there
 *   it lies as far in as half the way from the wire out to the rim.
 * - It goes no further than it fits: its outer face stays inside the cone the hole
 *   narrows by. Where the rim is no wider than the wire with the thread on it, it
 *   stops at the bead's edge as any thread does.
 * On the Pheasant Tail Nymph's size 14 it lies from 0.37 mm in front of the bead's
 * rim on, at station 0.167 where the bead keeps the zone to 0.2.
 * A bead without a coil in it is left as it is: such a fly shows its bare hook in
 * the hole. The bead's own place does not change: the thread is wound on what is
 * inside the bead, and outside it is as wide as it was (stack.ts, wrapThread).
 *
 * WHAT STANDS IN FRONT OF A STEP: the tips of such a bunch
 * From then on until a wing case folds the bunch its tips stand up from the
 * armature, and nothing is wound or tied in in front of where they leave. So the
 * runner hands the seating of every step but the wing case itself, and a bead, one
 * more keep-out: all in front of that station (stack.ts, tipsInFront). A span that
 * is to go further ends there, and its move is `against` the tips; the turns of a
 * whip_finish lie behind them; and what is held at a station in front of them is
 * refused. The nymph's thorax ends at station 0.226, behind them, and is not moved.
 *
 * EXCEPT THE LAST TURNS: seatTurns
 * A whip_finish has one station too, and no later step says it again. It ties
 * the fly off as near to the front as there is room, so its turns are moved,
 * whole. They lie in front of their station (whip.ts, K1). Where part of that
 * is in front of the tying zone, they begin at its front end. Where any of it
 * then lies under a bead, they rest against the bead, behind it, or in front of
 * it where the bead keeps all behind it. With a second bead right behind the
 * first they go behind that one too, whatever the order the two were built in,
 * for each move is looked at afresh. A step is refused where its turns reach
 * past the rear end of the zone, and where the room between two beads is too
 * small for them. The Pheasant Tail Nymph's station 0.08 is under the bead,
 * and its four turns are built from the keep-out's edge at 0.2 to 0.2417.
 *
 * THE CASES OF seatSpan, for each keep-out in the order the beads were built
 * A station x is under a bead when it lies strictly between the keep-out's
 * edges: (front === null || x > front) && (rear === null || x < rear).
 * - One end under the bead: it moves to the keep-out's edge on the side of
 *   the other end, `rear` if the other end is at or behind `rear`, `front` if
 *   it is at or in front of `front`.
 * - Both ends under it: nothing is left, and the step is refused.
 * - Neither end under it, one in front of it and one behind: the span runs
 *   across the bead. The step is refused, with a reason that says to split it.
 * - Otherwise the step is not touched by that keep-out.
 * The next keep-out sees the stations as the ones before it left them.
 *
 * BEADS SIDE BY SIDE
 * Keep-outs are taken one at a time, in the order the beads were built. Two
 * beads side by side are not treated as one, so what becomes of a span from
 * under the front bead to behind the rear one depends on that order, and on
 * whether a profile sample lies between the two beads:
 * - Front bead built first, and no sample between the beads, as when they
 *   touch: the end is moved to the front bead's rear edge, which lies under
 *   the rear bead, and from there to the rear bead's rear edge. The step is
 *   built behind both.
 * - Front bead built first, a sample or more between the beads: the end is
 *   moved to the front bead's rear edge, and the span then runs across the
 *   rear bead. The step is refused.
 * - Rear bead built first, as a tube needs (bead.ts, B7): the span runs
 *   across the rear bead before the front one is looked at. The step is
 *   refused, with the advice to split it either side of the rear bead, though
 *   in front of that bead lies the other one.
 * The library has no pattern with two beads. Joining keep-outs that overlap
 * before seating would give the first and the third the same outcome. That
 * is a change to the rule, and the owner's to decide.
 *
 * A SPAN THAT IS SLID: seatSlidSpan
 * A wire_wrap is a free coil (wire.ts, W7). For each built bead, in the order
 * the beads were built, by the same test of what lies under the bead:
 * - One end under the bead: the coil goes into the bore from the side its
 *   other end is on, through the rim on that side.
 *   - The coil's outer radius in there is the highest point of the surface
 *     it lies on, from the bead's far rim to one wire diameter outside the
 *     rim it enters, plus the wire's diameter. That surface is the one the
 *     generator will be given: inside a bore it is what the bead was put on,
 *     not the sphere (stack.ts). It runs straight between its samples, so
 *     something tall on the bead's other side that ends one sample from the
 *     far rim, thread or another coil, is taken to reach in under that rim.
 *     The coil then stops short of where it would fit, or rests against the
 *     bead, by an amount that depends on where the samples fall. It never
 *     sinks into anything. bead.ts says the same of its X4.
 *   - It clears the bore where the bore's radius is more than that. The
 *     comparison is strict, as the bead's own X4 is. Going in from the rim it
 *     enters, it stops where the two are equal, which on a countersunk bead
 *     is part of the way down the cone. That place is worked out on the
 *     straight pieces of the bore the bead reports, not rounded to a profile
 *     sample. It never goes past the far rim.
 *   - If it does not clear the bore at the rim it meets, or the bead already
 *     holds something that was slid into it, it rests against the bead as a
 *     thread does: at the keep-out's edge on that side.
 * - Both ends under it: refused, because a coil is slid in from one side.
 * - Neither end under it, one in front of it and one behind: refused, with a
 *   reason that says to split the step.
 * - Otherwise the step is not touched by that bead.
 *
 * WHAT THAT RULE DOES AT ITS EDGES
 * It is not smooth, and a pattern's author should know where it jumps.
 * - A `from` just under the bead is taken all the way in, and one just behind
 *   the keep-out's edge stays where it is. On the Pheasant Tail Nymph, whose
 *   bead keeps the zone up to station 0.2, a `from` of 0.1999 is built at
 *   station 0.1323, and one of 0.2001 is built at 0.2001.
 * - Any `from` under the bead is moved to the same place, forward as well as
 *   back: 0.08 and 0.19 are both built at 0.1323.
 * - Only that end moves. The other end stays where the pattern puts it, so
 *   the number of turns depends on how far in the coil goes, and that depends
 *   on the bead's countersink, whose size is a placeholder (bead.ts, B3).
 * - A coil that clears the bore at the rim by any margin goes in. One that
 *   is as wide as the rim, or wider, rests at the keep-out's edge instead,
 *   up to one profile sample outside the bead.
 *
 * WHERE A COIL WAS WOUND: pushOf (a working assumption, like the rest)
 * A coil that lies in a bore cannot have been wound there. The tier winds it
 * clear of the bead and then pushes it in. `pushOf` says how far away from
 * its place it was wound, for a player to show it.
 * - It is the least that puts the coil clear of the bead: the end that goes
 *   in is then on the keep-out's edge on that side, where a thread would rest
 *   too. On the Pheasant Tail Nymph that is 0.779 mm, and the coil's rear end
 *   then reaches station 0.5677. A tier may well wind it further back.
 * - It is a distance toward the rear: more than 0 for a coil wound behind the
 *   bead and pushed forward, less than 0 for one wound in front of it and
 *   pushed back.
 * - The coil is moved as one rigid piece, the wire exactly as it lies in its
 *   place. That is only right where what it lies on is level. So the push is
 *   0, and the coil is taken to be wound in its place, where
 *   - it did not go into a bore, so nothing pushed it;
 *   - the surface it lies on is not level, in its radius or in its corner
 *     radius, all the way from its place to where it would be wound: a coil
 *     wound on thread that starts behind the bead, say;
 *   - it would be wound past an end of the tying zone;
 *   - it would be wound under or across another bead, as a coil that has gone
 *     into a bead at each end would.
 *   A coil that did go into a bore and has a push of 0 is wound where it
 *   lies, through the bead. That end of it is out of sight inside the bead.
 */
import { cornerRadiusAt, profileRadiusAt } from "./armature";
import type { BeadResult, KeepOutEdges } from "./bead";
import { figure, shown } from "./shown";
import { highestBetween } from "./surface";
import { LEANS_MOST } from "./tight";
import type { RadiusProfile } from "./types";

/** The part of the tying zone a built bead keeps later steps out of. */
export interface KeepOut extends KeepOutEdges {
  /** The id of the bead step, or of the tie_in whose tips stand there. */
  readonly by: string;
  /** Present where it is no bead that keeps it, but the tips of a bunch. */
  readonly tips?: true;
}

/** One move of one end of a span, or of a step's one station, made to rest it against a bead or to take it into a bead's bore. */
export interface Seated {
  /** Which of the step's stations was moved. */
  readonly field: "from" | "to" | "station";
  /** The station the step gives. */
  readonly asked: number;
  /** The station that end is built at after this move. */
  readonly at: number;
  /**
   * Where the move took it: "bead" when it rests against the bead, at the
   * keep-out's edge, "bore" when it was taken into the bead's bore, "hole" when a
   * thread is wound on into the bead's hole over the coil in there, "room" when
   * it leaves room for later turns between itself and the bead, and "tips" when
   * it ends behind the tips of a bunch that stand in front of it.
   */
  readonly against: "bead" | "bore" | "hole" | "room" | "tips";
  /** The id of the bead step, or of the tie_in whose tips they are. */
  readonly by: string;
}

/** What seating made of a span. */
export interface SeatedSpan<P> {
  /** The params to build with: the step's own object when nothing was moved, and a copy with the moved stations when something was. */
  readonly params: P;
  /** Every move, in the order the keep-outs made them. Empty when nothing was moved. */
  readonly seated: readonly Seated[];
  /** Why the step cannot be seated, in English for the console. Absent when it can. */
  readonly refused?: string;
}

/** A built bead as a slid span meets it. */
export interface BeadRoom {
  /** The bead step's id. */
  readonly by: string;
  readonly keepOut: KeepOutEdges;
  /** The stations of its front rim and its rear rim. */
  readonly span: { readonly from: number; readonly to: number };
  /** The room inside it, from the front rim to the rear rim (bead.ts, BeadResult). */
  readonly bore: BeadResult["bore"];
  /** Something was slid into it already. */
  readonly holds: boolean;
}

/** What keeps a part of the zone, in words, and why nothing is wound there. */
const keeperOf = ({ by, tips }: KeepOut, done: "wound" | "tied in" = "wound"): readonly [what: string, why: string] =>
  tips
    ? [`the tips of the bunch ${shown(by)}, which keep`, `nothing is ${done} ${done === "wound" ? "in front of them" : "there"} before a wing case is folded`]
    : [`the bead ${shown(by)}, which keeps`, `nothing is ${done} on a bead`];

/** The part of the zone a keep-out covers, in words. */
function reachOf(keepOut: KeepOutEdges): string {
  const front = keepOut.front === null ? "the front end of the tying zone" : `station ${figure(keepOut.front)}`;
  const rear = keepOut.rear === null ? "the rear end of the tying zone" : `station ${figure(keepOut.rear)}`;
  return `from ${front} to ${rear}`;
}

/**
 * Seats a span against the beads built before it, and behind the tips that stand
 * in front of it. Stations that are not numbers from 0 to 1 are left as they are,
 * for the generator to refuse.
 */
export function seatSpan<P extends { readonly from: number; readonly to: number }>(params: P, keepOuts: readonly KeepOut[]): SeatedSpan<P> {
  const station = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;
  if (!station(params.from) || !station(params.to)) return { params, seated: [] };
  let { from, to } = params;
  const seated: Seated[] = [];
  const built = (): P => (seated.length > 0 ? { ...params, from, to } : params);

  for (const keepOut of keepOuts) {
    const { front, rear, by } = keepOut;
    const [what, why] = keeperOf(keepOut);
    const under = (x: number): boolean => (front === null || x > front) && (rear === null || x < rear);
    const fromUnder = under(from);
    const toUnder = under(to);
    if (fromUnder && toUnder) {
      const reason =
        `from ${figure(from)} to ${figure(to)} lies under ${what} the tying zone ${reachOf(keepOut)}: ` +
        `${why}, so nothing of this step is left`;
      return { params: built(), seated, refused: reason };
    }
    if (fromUnder || toUnder) {
      // The other end is clear of the bead: at or behind its rear edge, or else at or in front of its front edge.
      const other = fromUnder ? to : from;
      const edge = rear !== null && other >= rear ? rear : front;
      if (edge === null) throw new Error("a station that is not under a bead lies in front of it or behind it");
      if (fromUnder) from = edge;
      else to = edge;
      seated.push({ field: fromUnder ? "from" : "to", asked: fromUnder ? params.from : params.to, at: edge, against: keepOut.tips ? "tips" : "bead", by });
      continue;
    }
    const inFront = (x: number): boolean => front !== null && x <= front;
    const behind = (x: number): boolean => rear !== null && x >= rear;
    if ((inFront(from) && behind(to)) || (inFront(to) && behind(from))) {
      const reason =
        `from ${figure(from)} to ${figure(to)} runs across the bead ${shown(by)}, which keeps the tying zone ${reachOf(keepOut)}: ` +
        "nothing is wound on a bead, so split the step in two, one in front of the bead and one behind it";
      return { params: built(), seated, refused: reason };
    }
  }
  return { params: built(), seated };
}

/**
 * Seats a bunch that is bound by its middle, with its tips to the front (the
 * header has the rule): its station leaves at least `room` of the zone between
 * itself and a bead in front of it, or the tips of another such bunch. One that is no number is left as it is, for
 * the generator to refuse.
 */
export function seatWaist<P extends { readonly station: number }>(params: P, room: number, keepOuts: readonly KeepOut[]): Pick<SeatedSpan<P>, "params" | "seated"> {
  let { station } = params;
  const seated: Seated[] = [];
  for (const { front, rear, by, tips } of keepOuts) {
    if (rear === null || !(station < rear + room) || (front !== null && station <= front)) continue;
    station = rear + room;
    seated.push({ field: "station", asked: params.station, at: station, against: tips ? "tips" : "room", by });
  }
  return { params: seated.length > 0 ? { ...params, station } : params, seated };
}

/**
 * Whether what is held on a span, front first, is clear of the beads built
 * before it: the reason it is not, in English for the console, or undefined
 * when it is. Nothing is moved. `own` is the end of the span that is the
 * step's own station.
 */
export function heldClear(held: { readonly from: number; readonly to: number }, keepOuts: readonly KeepOut[], own: "from" | "to" = "to"): string | undefined {
  const met = keepOuts.find(({ front, rear }) => (rear === null || held.from < rear) && (front === null || held.to > front));
  if (met === undefined) return undefined;
  const [from, to] = own === "to" ? ["station", "its own station"] : ["its own station", "station"];
  const [what, why] = keeperOf(met, "tied in");
  return (
    `the step is held on the armature from ${from} ${figure(held.from)} to ${to} ${figure(held.to)}, and ${what.replace(", which", "")} the tying zone ${reachOf(met)}: ` +
    `${why}, so use a station further from ${met.tips ? "them" : "it"}`
  );
}

/** Where some turns lie, as stations, front first, and what was moved to rest them against a bead. */
export interface SeatedTurns {
  readonly from: number;
  readonly to: number;
  readonly seated: readonly Seated[];
}

/**
 * Finds room for turns that lie side by side in front of a step's one station,
 * `wide` of the zone altogether: with their rear edge at `ends` if they can,
 * and otherwise as near to it as they can (the header has the cases). `asked`
 * is the station the step gives. Undefined where there is no room for them.
 */
export function seatTurns(asked: number, ends: number, wide: number, keepOuts: readonly KeepOut[]): SeatedTurns | undefined {
  let [from, to] = ends < wide ? [0, wide] : [ends - wide, ends];
  const seated: Seated[] = [];
  const met = (): KeepOut | undefined => keepOuts.find(({ front, rear }) => (rear === null || from < rear) && (front === null || to > front));
  // Each move is clear of the bead it is made for, so there are no more of them than beads, unless there is no room between two.
  for (let bead = met(); bead !== undefined; bead = met()) {
    if (seated.length === keepOuts.length) return undefined;
    [from, to] = bead.rear !== null ? [bead.rear, bead.rear + wide] : [bead.front! - wide, bead.front!];
    seated.push({ field: "station", asked, at: to, against: bead.tips ? "tips" : "bead", by: bead.by });
  }
  return from >= 0 && to <= 1 ? { from, to, seated } : undefined;
}

/**
 * How far into a bead's bore a coil goes: the station its end stops at, or
 * null if it does not clear the bore at the rim it meets. `fromRear` says
 * which rim that is: the rear one for a coil that lies behind the bead.
 */
function intoBore(room: BeadRoom, fromRear: boolean, inside: RadiusProfile, diameter_mm: number, tyingLength_mm: number): number | null {
  // The bore from the rim the coil enters to the far rim.
  const bore = fromRear ? [...room.bore].reverse() : room.bore;
  const entered = bore[0];
  if (!entered) return null;
  const beyond = diameter_mm / tyingLength_mm;
  const lowest = Math.max(0, room.span.from - (fromRear ? 0 : beyond));
  const highest = Math.min(1, room.span.to + (fromRear ? beyond : 0));
  const outer_mm = highestBetween(inside, lowest, highest) + diameter_mm;
  if (!(entered.radius_mm > outer_mm)) return null;
  for (let k = 1; k < bore.length; k++) {
    const wide = bore[k - 1]!;
    const narrow = bore[k]!;
    if (narrow.radius_mm > outer_mm) continue;
    // The bore is wider than the coil where this piece starts and no wider where it ends: they are equal part of the way along it.
    return wide.station + ((narrow.station - wide.station) * (wide.radius_mm - outer_mm)) / (wide.radius_mm - narrow.radius_mm);
  }
  return fromRear ? room.span.from : room.span.to;
}

/**
 * Seats a span that is slid along the armature, a coil of wire, against the
 * beads built before it: into a bead's bore as far as it fits, and against
 * the bead where it does not (the header has the cases). `inside` is the
 * surface the coil will be built on, `diameter_mm` the wire's diameter and
 * `tyingLength_mm` the length of the tying zone. Stations that are not
 * numbers from 0 to 1 are left as they are, for the generator to refuse, and
 * so is a span whose wire has no diameter to seat it by.
 */
export function seatSlidSpan<P extends { readonly from: number; readonly to: number }>(
  params: P,
  rooms: readonly BeadRoom[],
  inside: RadiusProfile,
  diameter_mm: number,
  tyingLength_mm: number,
): SeatedSpan<P> {
  const station = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;
  const size = (value: unknown): boolean => typeof value === "number" && Number.isFinite(value) && value > 0;
  if (!station(params.from) || !station(params.to) || !size(diameter_mm) || !size(tyingLength_mm)) return { params, seated: [] };
  let { from, to } = params;
  const seated: Seated[] = [];
  const built = (): P => (seated.length > 0 ? { ...params, from, to } : params);

  for (const room of rooms) {
    const { front, rear } = room.keepOut;
    const by = room.by;
    const under = (x: number): boolean => (front === null || x > front) && (rear === null || x < rear);
    const fromUnder = under(from);
    const toUnder = under(to);
    if (fromUnder && toUnder) {
      const reason =
        `from ${figure(from)} to ${figure(to)} lies under the bead ${shown(by)}, which keeps the tying zone ${reachOf(room.keepOut)}: ` +
        "a coil is slid into a bead from in front of it or from behind it, and neither end of this one lies outside the bead";
      return { params: built(), seated, refused: reason };
    }
    if (fromUnder || toUnder) {
      // The other end is clear of the bead: at or behind its rear edge, or else at or in front of its front edge.
      const other = fromUnder ? to : from;
      const fromRear = rear !== null && other >= rear;
      const edge = fromRear ? rear : front;
      if (edge === null) throw new Error("a station that is not under a bead lies in front of it or behind it");
      const into = room.holds ? null : intoBore(room, fromRear, inside, diameter_mm, tyingLength_mm);
      const at = into ?? edge;
      if (fromUnder) from = at;
      else to = at;
      seated.push({ field: fromUnder ? "from" : "to", asked: fromUnder ? params.from : params.to, at, against: into === null ? "bead" : "bore", by });
      continue;
    }
    const inFront = (x: number): boolean => front !== null && x <= front;
    const behind = (x: number): boolean => rear !== null && x >= rear;
    if ((inFront(from) && behind(to)) || (inFront(to) && behind(from))) {
      const reason =
        `from ${figure(from)} to ${figure(to)} runs across the bead ${shown(by)}, which keeps the tying zone ${reachOf(room.keepOut)}: ` +
        "a coil is slid into a bead from one side and does not come out of the other, so split the step in two, one in front of the bead and one behind it";
      return { params: built(), seated, refused: reason };
    }
  }
  return { params: built(), seated };
}

/** A built bead as a thread finds it that is wound up to it: what is inside it, and where the coil of wire lies that was slid into it, if one was. */
export interface BeadHole extends BeadRoom {
  /** The surface in there, with the coil on it. */
  readonly under: RadiusProfile;
  /** The coil's two ends, front first. */
  readonly coil?: { readonly from: number; readonly to: number };
}

/**
 * Takes the end of a thread that rests against a bead on into the bead's hole,
 * over the coil that comes out of it there (the header has the rule).
 * `placed` is the thread as seatSpan has left it, and `high_mm` how thick all its
 * layers are.
 */
export function seatInHole<P extends { readonly from: number; readonly to: number }>(placed: SeatedSpan<P>, beads: readonly BeadHole[], high_mm: number, tyingLength_mm: number): SeatedSpan<P> {
  let { params } = placed;
  const seated = placed.seated.map((move): Seated => {
    const { field, at } = move;
    const bead = beads.find(({ by }) => by === move.by);
    if (move.against !== "bead" || !bead?.coil || field === "station" || params[field] !== at) return move;
    const [mouth, next] = at === bead.keepOut.rear ? [bead.bore.at(-1), bead.bore.at(-2)] : [bead.bore[0], bead.bore[1]];
    if (!mouth || !next || !(bead.coil.from < mouth.station && bead.coil.to > mouth.station)) return move;
    const lies_mm = highestBetween(bead.under, Math.min(mouth.station, next.station), Math.max(mouth.station, next.station)) + high_mm;
    if (!(mouth.radius_mm > lies_mm)) return move;
    const leans_mm = LEANS_MOST * Math.sqrt(mouth.radius_mm * mouth.radius_mm - lies_mm * lies_mm);
    const narrows = Math.max(1, (mouth.radius_mm - next.radius_mm) / (mouth.radius_mm - lies_mm));
    const fits = Math.abs(next.station - mouth.station) / narrows;
    const inside = mouth.station + Math.sign(next.station - mouth.station) * Math.min(leans_mm / tyingLength_mm, fits);
    params = { ...params, [field]: inside };
    return { ...move, at: inside, against: "hole" };
  });
  return params === placed.params ? placed : { params, seated };
}

/** How far, in millimetres, two places or two heights may differ and count as the same in `pushOf`: rounding only. */
const SAME_MM = 1e-9;

/** Whether a surface has the same section everywhere between two stations. It runs straight between its samples, so its ends and the samples between them say so. */
function isLevel(profile: RadiusProfile, from: number, to: number): boolean {
  const last = profile.radii_mm.length - 1;
  const radius_mm = profileRadiusAt(profile, from);
  const corner_mm = cornerRadiusAt(profile, from);
  const same = (radius: number, corner: number): boolean => Math.abs(radius - radius_mm) <= SAME_MM && Math.abs(corner - corner_mm) <= SAME_MM;
  for (let i = Math.ceil(from * last); i <= Math.floor(to * last); i++) if (!same(profile.radii_mm[i]!, profile.cornerRadii_mm[i]!)) return false;
  return same(profileRadiusAt(profile, to), cornerRadiusAt(profile, to));
}

/**
 * How far from its place a coil was wound, in millimetres toward the rear,
 * before it was pushed into the bead it lies in; 0 for a coil wound in its
 * place (the header has the cases). `span` is the coil's two ends as built,
 * front first, `seated` the moves seatSlidSpan made, `rooms` the beads it was
 * given, and `inside` the surface the coil was built on.
 */
export function pushOf(
  span: { readonly from: number; readonly to: number },
  seated: readonly Seated[],
  rooms: readonly BeadRoom[],
  inside: RadiusProfile,
  tyingLength_mm: number,
): number {
  const entered = new Set(seated.filter((move) => move.against === "bore").map((move) => move.by));
  if (entered.size === 0) return 0;
  const same = SAME_MM / tyingLength_mm;

  // The places clear of every bead it went into: its front end at or behind `behind`, or its rear end at or in front of `ahead`.
  let behind: number | null = null;
  let ahead: number | null = null;
  for (const { by, keepOut } of rooms) {
    if (!entered.has(by)) continue;
    if (keepOut.rear !== null && span.to >= keepOut.rear) behind = Math.max(behind ?? 0, keepOut.rear);
    else if (keepOut.front !== null) ahead = Math.min(ahead ?? 1, keepOut.front);
  }
  const long = span.to - span.from;
  const wound = behind !== null ? { from: behind, to: behind + long } : ahead !== null ? { from: ahead - long, to: ahead } : null;
  if (wound === null || wound.from < -same || wound.to > 1 + same) return 0;
  // A coil with an end in each of two beads fails here: clear of the one, it is further into the other.
  const clear = rooms.every(({ keepOut: { front, rear } }) => (rear !== null && wound.from >= rear - same) || (front !== null && wound.to <= front + same));
  if (!clear) return 0;
  if (!isLevel(inside, Math.max(0, Math.min(span.from, wound.from)), Math.min(1, Math.max(span.to, wound.to)))) return 0;
  return (wound.from - span.from) * tyingLength_mm;
}

/** Where a move took a step, in words, before the id of the step it is about. */
const WHERE_MOVED: { readonly [Against in Seated["against"]]: string } = {
  bead: "to rest against the bead",
  bore: "into the bore of the bead",
  hole: "into the hole of the bead",
  room: "to leave room for later turns behind the bead",
  tips: "to end behind the tips of the bunch",
};

/** What was moved, in English for the console: the line a refused step that was moved first carries after its reason. */
export function seatedShown(seated: readonly Seated[]): string {
  return seated
    .map(({ field, asked, at, against, by }) => {
      return `${field} was moved from station ${figure(asked)} to station ${figure(at)}, ${WHERE_MOVED[against]} ${shown(by)}`;
    })
    .join("; ");
}
