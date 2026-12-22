/**
 * Seating: how a later step meets a bead. Nothing is wound on a bead, so a
 * step whose span reaches under one is moved to rest against it, or refused.
 * The header of bead.ts (SEATING) says what this reading is and is not, why
 * the edges are whole profile samples, and what the alternative would be. It
 * is a working assumption for the owner to confirm or replace.
 *
 * The rule lives in this one pure function, so it can be taken out or changed
 * without touching a generator or the rest of the runner: a span's params and
 * the keep-outs go in, and the params to build with and the list of moves
 * come out. Generators do not know about beads.
 *
 * WHAT IS SEATED
 * A span: a `from` and a `to`. The runner seats the spans of thread_wrap
 * steps, the only operation built after a bead so far. Bead steps are not
 * seated. Single stations (`station`, `tagTo`) are not read yet: each later
 * task that builds an operation with one settles how that operation reads it,
 * and seats it on the side the thread is on.
 *
 * THE CASES, for each keep-out in the order the beads were built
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
 */
import type { KeepOutEdges } from "./bead";
import { figure, shown } from "./shown";

/** The part of the tying zone a built bead keeps later steps out of. */
export interface KeepOut extends KeepOutEdges {
  /** The bead step's id. */
  readonly by: string;
}

/** One move of one end of a span, made to rest it against a bead. */
export interface Seated {
  /** Which of the step's stations was moved. */
  readonly field: "from" | "to";
  /** The station the step gives. */
  readonly asked: number;
  /** The station that end is built at after this move. */
  readonly at: number;
  /** What it rests against. Only beads keep steps out so far. */
  readonly against: "bead";
  /** The id of the step that placed it. */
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

/** The part of the zone a keep-out covers, in words. */
function reachOf(keepOut: KeepOut): string {
  const front = keepOut.front === null ? "the front end of the tying zone" : `station ${figure(keepOut.front)}`;
  const rear = keepOut.rear === null ? "the rear end of the tying zone" : `station ${figure(keepOut.rear)}`;
  return `from ${front} to ${rear}`;
}

/**
 * Seats a span against the beads built before it. Stations that are not
 * numbers from 0 to 1 are left as they are, for the generator to refuse.
 */
export function seatSpan<P extends { readonly from: number; readonly to: number }>(params: P, keepOuts: readonly KeepOut[]): SeatedSpan<P> {
  const station = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;
  if (!station(params.from) || !station(params.to)) return { params, seated: [] };
  let { from, to } = params;
  const seated: Seated[] = [];
  const built = (): P => (seated.length > 0 ? { ...params, from, to } : params);

  for (const keepOut of keepOuts) {
    const { front, rear, by } = keepOut;
    const under = (x: number): boolean => (front === null || x > front) && (rear === null || x < rear);
    const fromUnder = under(from);
    const toUnder = under(to);
    if (fromUnder && toUnder) {
      const reason =
        `from ${figure(from)} to ${figure(to)} lies under the bead ${shown(by)}, which keeps the tying zone ${reachOf(keepOut)}: ` +
        "nothing is wound on a bead, so nothing of this step is left";
      return { params: built(), seated, refused: reason };
    }
    if (fromUnder || toUnder) {
      // The other end is clear of the bead: at or behind its rear edge, or else at or in front of its front edge.
      const other = fromUnder ? to : from;
      const edge = rear !== null && other >= rear ? rear : front;
      if (edge === null) throw new Error("a station that is not under a bead lies in front of it or behind it");
      if (fromUnder) from = edge;
      else to = edge;
      seated.push({ field: fromUnder ? "from" : "to", asked: fromUnder ? params.from : params.to, at: edge, against: "bead", by });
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

/** What was moved, in English for the console: the line a refused step that was moved first carries after its reason. */
export function seatedShown(seated: readonly Seated[]): string {
  return seated.map(({ field, asked, at, against, by }) => `${field} was moved from station ${figure(asked)} to station ${figure(at)}, to rest against the ${against} ${shown(by)}`).join("; ");
}
