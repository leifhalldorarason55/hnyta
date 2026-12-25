/**
 * The bobbin that the thread in hand comes out of. The free thread (inhand.ts) ends
 * in the mouth of its tube. This file says where the mouth is, which way the tube
 * goes from there, and how much of the bobbin is seen, in any pose of the thread.
 * All of it follows from that pose, the hook, and how far the fly is turned toward
 * the tier. Nothing here is asked of a pattern.
 *
 * HOW IT IS READ (working assumptions, and the owner's to change. The lengths, the
 * shares and the angles are chosen for the eye, not measured at a vise.)
 * - Q1. Where it is seen. It hangs in every wait and through every cut. It goes round
 *   with the thread in the first turn of a run, and is gone GOES.gone of a turn
 *   into it. After that the thread goes alone, for at the pace of the turns that
 *   follow a bobbin is a blur that hides the fly. It comes back as the thread is let
 *   hang. A run of FEW_TURNS or fewer shows it all the way round: one that ties
 *   something off or down, or takes the thread ahead to a place that is near, but not
 *   in the gape of a hook (Q5). On such a short way it went and came back within half
 *   a second, which was a blink.
 * - Q2. Where it is not. While a body's thread is led on, or taken a longer way ahead
 *   to the next place, the thread goes alone: some quick turns. And so in the turns of
 *   a whip finish, which are a knot that the thread makes over its own end. The bobbin
 *   goes from the picture as the thread is taken up for them. It never goes or
 *   comes from one moment to the next, but where another thread is taken in hand
 *   that is not cut before: the first one's bobbin is put away as the step of the
 *   second begins.
 * - Q3. Hanging. It hangs straight down in the room, also while the fly is turned toward
 *   the tier (the app's play.ts): then the thread lies on round the far side of the
 *   fly and comes off where that is steepest. Out of the way of a hook's
 *   lower part it leans with the thread, which knows how thick the tube is
 *   (inhand.ts, H8).
 * - Q4. Going round. A hand holds it lower than the hook, so on the tier's side the
 *   thread DIPS. There the tube stays low until its mouth is over the fly, and only
 *   then swings up past the front: turned up at once it lay over the front of the fly.
 *   On the far side it hangs forward. It is turned so far to the side that it is never
 *   seen end on by a tier who looks at the fly from its side.
 *   No more of the tube than its working end is drawn then, SHOWS.round millimetres
 *   of it, and all of the bobbin once it hangs.
 * - Q5. In the gape. Past the point of a hook there is no room for a tube under the
 *   shank. There the thread is held short, at IN_GAPE of the way out to the point,
 *   and the tube lies forward, out over the point. That is ready before it comes
 *   under the hook and stays until it is past. A double and a treble have a point
 *   on more than one side, and each of them asks for it in its own place round the
 *   shank. On a way ahead the thread leans further along the shank than that has room
 *   for, so there it goes alone.
 * - Q6. The cut. What falls is the thread under the blades with the bobbin on it, and
 *   it is gone before it has fallen all the way.
 */
import { freeThreadAt, type FreeThread, type HandPiece, type HandPose, type HookPoint, type ThreadInHand } from "./inhand";
import { TUBE_RADIUS_MM } from "./toolshapes";
import { DEG_TO_RAD, sinCos, turnOf } from "./trig";
import { addScaled, combine, normalize, smooth, type Vec3 } from "./vec3";

/** The free thread with the bobbin that it comes out of. */
export interface ThreadAndBobbin extends FreeThread {
  /** Where it lies on round the far side of a fly that is turned toward the tier, from where the turns leave it to `at`: as many places in every pose, all of them at `at` on a fly that is not (Q3). */
  readonly lies: readonly Vec3[];
  /** Where the mouth of the tube is: the end of the free thread. */
  readonly mouth: Vec3;
  /** The way the tube goes from there, of unit length. */
  readonly tube: Vec3;
  /** How much of the bobbin is seen, from 0 to 1. */
  readonly seen: number;
  /** How much of it is drawn, in millimetres from its mouth on. */
  readonly shows_mm: number;
}

/** So many turns, as those have that tie something off, are few enough to see the bobbin go round in all of them, and on the way ahead too (Q1). */
export const FEW_TURNS = 3.2;

/** From which turn of a longer run on the bobbin is seen less, and by which it is gone. The very first run of a thread has nothing before it, so there it comes in over COMES of a turn (Q1). */
const GOES = { from: 0.9, gone: 1.4 } as const;
const COMES = 0.15;

/** By which share of the way to turns that it does not make it is gone, and between which shares of the way to where the thread hangs it comes back (Q2). */
const GONE_BY = 0.6;
const BACK = { from: 0.25, by: 0.75 } as const;

/** On a long way ahead: how much of a turn's time it takes to go once the thread is taken up, and to come back as it is let hang (Q2). */
const AHEAD_FADES = 0.8;

/** How far in front of the gape of a hook a way ahead has to stay for the bobbin to go round in it, in millimetres. The thread leans along the shank in open turns, and nearer to the point than this the tube came into the wire (Q5). */
const AHEAD_LEANS_MM = 1;

/** How much lower than the thread would go by itself a hand holds it on the tier's side, for each millimetre (Q4). */
const DIPS = 0.45;

/** How far to the side the tube is turned, away from the tier where it is on his side of the fly, and how far forward and down it hangs on the other side (Q4). */
const ASIDE = 0.4;
const FAR = { forward: 0.8, down: 0.75 } as const;

/** How much of the bobbin is drawn while it goes round, how much once it hangs, which is all of it, and from how far down on it gets longer (Q4). */
const SHOWS = { round: 8, hangs: 100, from: 0.6 } as const;

/** How far out toward the point of a hook the thread is held in its gape, as a share, and how much further than the wire and the tube need it stays from it, in millimetres (Q5). */
const IN_GAPE = 0.36;
const GAPE_CLEARS_MM = 0.384;

/** From how far round before the point's own side of the shank on it is held so, and until how far past that, in turns, and over how much it comes and goes (Q5). */
const UNDER = { from: -0.34, to: 0.2, over: 0.16 } as const;

/** How steeply the tube goes out in the gape for each millimetre forward: the least, the most, and the least way forward that is counted (Q5). */
const FLAT = { least: 0.25, most: 1.2, over_mm: 0.6 } as const;

/** How much of the fall is made for each part of the bobbin that is gone (Q6). */
const FALL_FADES = 1.3;

/** Over which shares of the way from held to hanging it stops going round and hangs. */
const STRAIGHT = { from: 0.3, by: 1 } as const;

/** At how many places the thread is given where it lies on round a fly that is turned. */
const LIES = 3;

const turnsOf = ({ turns }: HandPiece): number => Math.abs(turns[turns.length - 1]! - turns[0]!);

/** Whether the thread makes some turns alone from the first of them on (Q2). */
const goesAlone = (piece: HandPiece | undefined): boolean => piece?.kind === "turns" && (piece.knot === true || piece.run === "lead");

/** What has to be known of a thread for when its bobbin is seen: its line, and the points of the hook. */
type Line = Pick<ThreadInHand, "pieces" | "points">;

/** Whether a way ahead stays in front of the gape of every hook, and a little further than that (Q5). */
const isInFront = ({ line }: HandPiece, points: readonly HookPoint[]): boolean => points.every((point) => Math.max(line[0]!, line[line.length - 3]!) < point.x_mm - clearOf(point) - AHEAD_LEANS_MM);

/** Whether a piece of a thread's line is turns that the bobbin goes round in, in the first of them at least, or on a way ahead in all of them (Q1). */
export function goesRound({ pieces, points = [] }: Line, piece: number): boolean {
  const own = pieces[piece];
  if (own?.kind === "ahead") return turnsOf(own) <= FEW_TURNS && isInFront(own, points);
  return own?.kind === "turns" && !goesAlone(own) && pieces[piece - 1]?.kind !== "turns";
}

/** Whether it does so in all of them. */
const isFew = (hand: Line, piece: number): boolean => goesRound(hand, piece) && turnsOf(hand.pieces[piece]!) <= FEW_TURNS;

/** How much of the bobbin is seen in a pose of the thread, from 0 to 1 (Q1, Q2 and Q6). */
export function bobbinSeen(hand: Line, { piece, share }: HandPose): number {
  const { pieces } = hand;
  const own = pieces[piece]!;
  switch (own.kind) {
    case "waits":
      return 1;
    case "cut":
      return 1 - smooth(share * FALL_FADES);
    case "reach":
      return goesAlone(pieces[piece + 1]) ? 1 - smooth(share / GONE_BY) : 1;
    case "rest":
      return isFew(hand, piece - 1) ? 1 : smooth((share - BACK.from) / (BACK.by - BACK.from));
    case "ahead": {
      if (isFew(hand, piece)) return 1;
      // The time of a turn goes by before the first of them, and after the last (inhand.ts, madeOf).
      const all = turnsOf(own) + 2;
      const gone = share * all;
      return Math.max(1 - smooth(gone / AHEAD_FADES), smooth((gone - all) / AHEAD_FADES + 1));
    }
    case "turns": {
      if (!goesRound(hand, piece)) return 0;
      const on = share * turnsOf(own);
      return (piece > 0 ? 1 : smooth(on / COMES)) * (isFew(hand, piece) ? 1 : 1 - smooth((on - GOES.from) / (GOES.gone - GOES.from)));
    }
    default:
      return own.kind satisfies never;
  }
}

/** A place or a way turned round the axis, from the top toward the far side. */
const turnedBy = ([x, y, z]: Vec3, rad: number): Vec3 => {
  const [sin, cos] = sinCos(rad);
  return [x, y * cos - z * sin, y * sin + z * cos];
};

/** How far a point of the hook asks for the thread to be held short, from 0 to 1, where it comes off at `x_mm` and points so far round (Q5). */
function asksOf(point: HookPoint, x_mm: number, around: number): number {
  const clear_mm = clearOf(point);
  const inGape = smooth((x_mm + clear_mm - point.x_mm) / clear_mm);
  // Half a turn to either side of it.
  const turn = around - point.around - Math.round(around - point.around);
  return inGape * smooth((turn - UNDER.from) / UNDER.over) * (1 - smooth((turn - UNDER.to) / UNDER.over));
}

/** How far from the middle of the wire the middle of the tube stays at a point (Q5). */
const clearOf = ({ wire_mm }: HookPoint): number => TUBE_RADIUS_MM + wire_mm + GAPE_CLEARS_MM;

/** The free thread in a pose of its line, and the bobbin on it, on a fly that is turned so many degrees toward the tier. */
export function withBobbin(hand: ThreadInHand, pose: HandPose, toward_deg = 0): ThreadAndBobbin {
  const now = freeThreadAt(hand, pose);
  const hangs = 1 - now.held;
  const seen = bobbinSeen(hand, pose);
  const turned = toward_deg * DEG_TO_RAD;

  // As it is in the room, where down is down. What is held goes with the fly, and what hangs does not (Q3).
  const rolls = turned * hangs;
  const at = turnedBy(now.at, rolls - turned);
  let way = turnedBy(now.way, rolls - turned);
  const straight = smooth((hangs - STRAIGHT.from) / (STRAIGHT.by - STRAIGHT.from));

  // Lower on the tier's side (Q4).
  const nearer = -way[2] / Math.sqrt(way[1] * way[1] + way[2] * way[2]);
  way = normalize([way[0], way[1] - DIPS * Math.max(0, nearer) * (1 - straight) * seen, way[2]]);
  const [, y, z] = way;
  const across = Math.sqrt(y * y + z * z);
  const [side, down] = [-z / across, -y / across];

  // The point that asks most for room (Q5).
  const isHeld = smooth(now.held / STRAIGHT.from);
  const around = turnOf(y, z) + toward_deg / 360;
  let [passes, point]: [number, HookPoint | undefined] = [0, undefined];
  for (const each of isHeld > 0 ? (hand.points ?? []) : []) {
    const asks = asksOf(each, at[0], around) * isHeld;
    if (asks > passes) [passes, point] = [asks, each];
  }
  const short_mm = point ? Math.min(now.long_mm, IN_GAPE * point.out_mm) : now.long_mm;
  const long_mm = now.long_mm + (short_mm - now.long_mm) * passes;
  const mouth = addScaled(at, way, long_mm);

  // Which way the tube goes: down and forward from the thread (Q4), or out over the point.
  const up = (y + 1) / 2;
  const [over, on] = sinCos(Math.PI * up * up * Math.sqrt(up));
  let held = normalize(side > 0 ? [-over, -on, -ASIDE * side] : [-FAR.forward * side * side, -down - FAR.down * side * side, -ASIDE * side]);
  if (point) {
    const clear_mm = clearOf(point);
    const room_mm = point.out_mm - clear_mm - Math.sqrt(mouth[1] * mouth[1] + mouth[2] * mouth[2]);
    const flat = Math.min(FLAT.most, Math.max(FLAT.least, room_mm / Math.max(FLAT.over_mm, mouth[0] - point.x_mm + clear_mm)));
    held = normalize(combine(held, 1 - passes, normalize([-1, (flat * y) / across, (flat * z) / across]), passes));
  }
  const tube = normalize(combine(held, 1 - straight, way, straight));

  return {
    ...now,
    at: turnedBy(at, turned),
    way: turnedBy(way, turned),
    long_mm,
    lies: Array.from({ length: LIES }, (_, k) => turnedBy(now.at, (rolls * k) / LIES)),
    mouth: turnedBy(mouth, turned),
    tube: turnedBy(tube, turned),
    seen,
    shows_mm: SHOWS.round + (SHOWS.hangs - SHOWS.round) * smooth((hangs - SHOWS.from) / (1 - SHOWS.from)),
  };
}
