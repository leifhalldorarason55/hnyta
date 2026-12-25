/**
 * Playing the tying: which step is going on and how far, how it moves with
 * time, and what the tier's controls do to it. Pure, so every rule here is
 * tested without a browser.
 *
 * THE TIMELINE
 * A pattern's drawn steps go on one after another, in the pattern's own order.
 * That order is the tying order, and nothing here sorts it. Each drawn step is
 * one part of the timeline, and a part is one or more stretches, one after
 * another:
 * - a bead slides on;
 * - a coil of wire is wound, its two ends are nipped off, one after the other
 *   (the geometry package's coilends.ts), and it is then pushed into its bead if
 *   it was wound away from its place (push_mm);
 * - thread is wound, and so are the turns of a whip finish. The loose end that
 *   the first thread is started over is trimmed on the way, once enough turns
 *   hold it, and takes no time of its own. Where there are too few turns for
 *   that it is cut off after them (TRIM_TURNS);
 * - a tail's fibers, or another bunch that is tied in, are laid on the
 *   armature, and the turns of thread that pin them are then wound. The butts of
 *   a tail that is bound along the armature are then lifted and cut (the geometry
 *   package's butts.ts);
 * - a wire is brought to its place under the armature, and the turns of thread
 *   that bind it are then wound;
 * - what a body is wound with is laid on where the body starts, bound there by
 *   its tips, and the thread is taken ahead to where the body will end. Its free
 *   end is then taken up, and the body grows from the one end to the other with
 *   that end going round. It is tied off there with a few turns of thread, and
 *   what is left of the free end is lifted out of the thread's way, or drawn back
 *   where it is a rope, and cut. Herls that are twisted up with a loop
 *   of the thread have two moves more: the loop is drawn out once they are bound,
 *   and once the thread is taken ahead the two are twisted into one rope. A body
 *   goes on by as much of this as it has (the geometry package's hold.ts,
 *   strand.ts and tieoff.ts), and one with none of it grows alone;
 * - a rib takes up the end an earlier step left free, if one did, and the wire
 *   is then wound over the body. It is tied off with a few turns of thread, and
 *   the rest of the wire is moved round in small circles until it breaks off. A
 *   rib that nothing ties off (the geometry package's tieoff.ts) ends once it is
 *   wound;
 * - a wing case's fibers are folded over the body, tied down in front with a
 *   few turns of thread, and their tips are then set in place: the legs go
 *   back to their two sides, and what is left over is trimmed away. One folded
 *   from the butts of a bunch has its tips in front (the geometry package's
 *   wingbutts.ts): they are parted to the two sides first, stroked back once the
 *   case is folded, and tied down with it. The ends of the case are then lifted
 *   and cut, and a few more turns are wound;
 * - a drop of head cement is brought to the turns it goes on, and spreads round
 *   them.
 * Whatever is cut has a move of its own before it goes: the scissors are brought to
 * it, and close ("snip"). What is cut off comes away as they have met, in the move
 * after that. The end of the first thread that is trimmed on the way has no such
 * move, and no scissors come for it. Nor do they for a wire: lead and copper are broken.
 * And in between, what the thread in hand does (the geometry package's inhand.ts):
 * it is taken ahead in open turns first where a step's own begin far off, taken up
 * and brought to where turns are to be wound, and let hang after them. After turns
 * that tie something off or down it is let hang in the first half of the move that
 * comes next, while the tier already reaches for the scissors. After the whip
 * finish it is let hang as the scissors come, and is cut, and falls.
 * Between two parts lies a gap of PAUSE_S, in which nothing moves. So the end of
 * one step and the start of the next are two places on the slider, though they
 * look the same. A step that is not drawn has no part and takes no time.
 *
 * How long things take is chosen for the eye, not measured at a vise:
 * - winding goes by turns, because the tier counts turns, at an even pace, 5
 *   turns a second for thread and 3 for wire: wire is thicker, so at the
 *   thread's pace its turns would run together, and there are fewer of them;
 * - the first turn of every run of thread is slower, because the bobbin goes
 *   round with it (the geometry package's bobbin.ts): the eye has to see which way
 *   it goes, and what goes round what. It takes 1 s in the first two steps that
 *   are wound so, and 0.5 s in those after them. The turns after it get to their
 *   own pace in half a second, and the thread makes them alone. In a run of no
 *   more than three turns the bobbin goes round in all of them, and each takes
 *   three fifths of such a first turn at the least. Where the thread is taken ahead
 *   by so few turns the bobbin goes round too, and each takes as long as such a first
 *   one. A longer way ahead, a body's lead and the turns of a whip finish are made
 *   without the bobbin, and wire has none, so all of those go at their own pace from
 *   the start;
 * - a rib is wound at 2 turns a second: there are only a few of them, far apart,
 *   and the eye can follow each one round;
 * - a whip finish is wound at 1.5 turns a second, slower than any other thread:
 *   there are only a few turns, and the legs going down under them are the thing
 *   to see;
 * - a body grows slower still, 0.6 s for each turn of its fibers or its herl:
 *   it has only a few turns, and each is wide enough to follow round. The thread
 *   that binds what it is wound with, and is then taken ahead, goes at the
 *   thread's own pace;
 * - a slide takes 2 s, long enough to follow the bead round the bend;
 * - a push takes 0.8 s, for a move of a millimetre, and nipping off a coil's two
 *   ends 1.6 s, 0.8 s for each: they have to be seen to go one by one;
 * - laying a tail on takes 1.2 s, for a move of a few millimetres, and so does
 *   bringing a wire to its place, and taking its long free end up for a rib,
 *   which comes round the back of the hook from in front of the fly. Taking up what
 *   a body is wound with takes 0.6 s, and lifting what is to be cut takes 0.6 s too;
 * - bringing the scissors and closing them takes 1 s: they come in the first half of
 *   it, stand still and open for a moment, so that it is seen what is between them,
 *   and close (scene/toolMotion.ts). For the thread itself it takes 1.3 s, because
 *   that hangs still first. What is cut off then goes in 0.8 s, with the scissors,
 *   which leave as it goes;
 * - making a loop of thread takes 1.8 s: the thread is let hang, the loop is drawn
 *   out in half of that, and the thread goes once round over its ends. Twisting it
 *   and the herls into a rope takes 1.4 s: they turn round twice at their ends, and
 *   the eye has to see that they turn;
 * - folding a wing case over takes 1.5 s: it swings right over, and the eye has
 *   to follow it. The turns of thread that tie it down take 0.6 s each, slower
 *   than a thread that is wound along the armature, because there are only two
 *   and the bobbin goes round in both.
 *   So do the three that tie a body or a rib off, and the last two of a case
 *   folded from butts. Its tips take 1 s to be set, and 1 s to be parted;
 * - a wire takes 1.8 s to be broken off, as long as bringing the scissors and trimming
 *   take together: its three small circles are the thing to see, for a tier who does not know
 *   that wire is broken and not cut. They go at an even pace, 0.48 s each, and
 *   the piece is gone in what is left;
 * - a drop of head cement takes 1.2 s to be brought, on the point of a needle that
 *   has to be seen to come, and 1.8 s to spread: the gloss has to be seen running out from
 *   where the drop was touched;
 * - taking the thread up and bringing it to where the next turns start takes
 *   three quarters of the time of the first of them, 0.38 s or 0.75 s, because the
 *   bobbin goes on into that turn at the same pace, and 0.3 s where the thread goes
 *   on alone. Letting it hang after some takes 0.5 s: long enough to see that it is
 *   done, and no wait. A way ahead has the time of one of its turns at either end to
 *   take the thread up and let it hang;
 * - the thread takes 0.6 s to fall once it is cut;
 * - a slide, a push, a tail laid on, a wire brought, a free end taken up or
 *   trimmed, a loop drawn out, a rope twisted, a fold, tips being set, a drop
 *   brought and spreading, and what the thread does between turns start and stop
 *   gently, as a hand does.
 * The Pheasant Tail Nymph's steps take 113.5 s, 12.9 of them for what the thread
 * does between the rest, 6.3 for the scissors and 4.2 for the slow first turns: the
 * bead 2 s, the lead 3.4 s, its
 * ends 1.6 s and its push 0.8 s, the thread 4.7 s with its loose end cut, the tail
 * 11.8 s, 7 of them for the turns that bind it and 2.4 for its butts, the rib's wire
 * 6.3 s, the abdomen 16.3 s, the rib 9.7 s, the base under the thorax 9.7 s, the third
 * bunch 7 s, the thorax 15.7 s, the wing case 9.6 s, the whip finish 4.9 s, the head
 * cement 1.2 s and 1.8 s, and twelve gaps. The abdomen's 16.3 s are its fibers laid on
 * 1.2 s, the thread taken up 0.4 s, the fibers bound back to the bend 2.4 s, the
 * thread taken ahead 1.2 s and let hang 0.5 s, the free end taken up 0.6 s, the
 * body wound 5.4 s, the thread brought over 0.4 s, the body tied off 1.8 s, and
 * its ends lifted 0.6 s, the scissors brought to them 1 s and the ends gone 0.8 s. The
 * thorax's 15.7 s are the same, but for the herls bound 2.2 s, the loop made 1.8 s, the thread taken ahead 0.6 s, the rope twisted 1.4 s
 * and the body 2.4 s. The wing case's 9.6 s are its tips parted
 * 1 s, the butts folded 1.5 s, the legs stroked back 1 s, the thread brought
 * over 0.4 s, two turns 1.2 s, the ends lifted and cut as the abdomen's, the thread
 * taken up 0.4 s, two turns more 1.2 s, and the thread let hang 0.5 s.
 *
 * THE FLY TURNS
 * A stretch may turn the whole fly round the armature's axis, toward the tier
 * (Turning): tips that are parted to both sides would else be seen from the edge
 * of their fan, the far side's behind the fly. So the fly is turned as they are
 * parted, stays so while the case is folded and tied down, and goes back as its
 * ends are lifted to be cut. A tier's hands do the same with the vise. The fly
 * turns and not the view, so the tier can turn and zoom that all the while.
 * Every step ends as it began, upright, so a step that is shown finished never
 * turns anything. Nothing else turns yet.
 *
 * PROGRESS
 * Progress is the share of the whole time, gaps included, from 0, nothing on,
 * to 1, every drawn step finished. revealAt gives how far each part is at a
 * progress, and whereAt which step is going on and what the slider says of it.
 * In a gap that is still the step before it. A step begins at the end of the
 * gap, and there, with nothing of it drawn yet, it is already the step going
 * on. Times that differ by rounding alone count as the same, so a progress
 * worked out for the start or the end of a part lands on it.
 *
 * The turns the slider tells are those of the move going on. A step may wind
 * more than one thing, as a body's does: the thread that binds its fibers, the
 * thread taken ahead, the body, and the thread that ties it off. A rib winds
 * its wire, and then the thread that ties that off. The tier counts
 * each from its own first turn. While a move goes on that does not go round,
 * they are the turns to come, none of them on, or, after the last of them, all
 * of those just made.
 *
 * A STEP REPEATS
 * The step going on plays from its start to its end, stays finished for HOLD_S,
 * and starts again, with every step before it on and none after it. It does so
 * until the tier goes to another step: time alone never leads from one step to
 * the next, because the tier at the vise needs to see the step for as long as
 * it takes to tie it.
 *
 * THE SPEED
 * The tier picks how fast the fly is tied (SPEEDS). The speed scales how fast
 * time runs through the timeline, and nothing else: the paces above, progress,
 * the slider's notches and what the slider says are the same at every speed. The
 * hold after a step is a rest for the eye and no part of the tying, so HOLD_S
 * stays in real seconds. The speed is part of the state. It holds for every step
 * until the tier picks another one: going to another step, pausing, moving the
 * slider and choosing another pattern all keep it. A new speed goes on from the
 * same place, and while nothing moves it moves nothing: a hold that has begun
 * ends when it would have.
 *
 * HOW A NEW OPERATION JOINS (a hackle, a dubbed body)
 * Give it a plan in planOf, which does not compile until every kind of built
 * step has one: a list of stretches, each with its duration. If it goes on in
 * a way that is not here yet, add a word for it to Move, as "grow" is there
 * for a body. Its reveal then has that word, from 0 to 1, and whatever
 * draws the step reads it: revealAt(...)[part].grow. A step wound by turns
 * gives its turns, and the slider counts them. What the slider says of a new
 * kind of move is a message in the catalog, which steps.ts does not compile
 * without. The order, the gaps, the repeating, the slider's notches, Back and
 * Next and the step list come with it. No other rule here changes. A step that
 * changes what an earlier one laid down, as a wing case folds a bunch and
 * presses the herl under it, a rib winds a wire that was tied in, or a whip
 * finish holds down the legs, is still one part of its own: the earlier step's
 * layer is told how far the later one is (scene/layers.ts, showLayers).
 *
 * THE CONTROLS
 * - Next goes to the step after the one going on, and Back to the one before.
 *   That step then plays from its start and repeats, also when the fly was
 *   paused. A step chosen in the step list does the same.
 * - After the last step, Next shows the fly at rest, with every drawn step on
 *   (`finished`). Back goes from there to the last step, and Play to the first.
 * - Pause stops the fly where it is, and Play goes on from there with the same
 *   step. Moving the slider pauses it at the slider's place.
 * - "Replay step" starts the step going on from its beginning, whether it was
 *   playing, staying finished or paused. It never leads to another step, and on
 *   the fly at rest, where no step is going on, it does nothing. Under reduced
 *   motion it plays, as Play does: the tier has asked for it.
 * - Under reduced motion nothing is to move, so Next, Back and a step chosen in
 *   the list show a step finished instead: Next one more, and Back one fewer.
 *   Back from the first step shows the bare armature, and Next from there the
 *   first step.
 * - Next does nothing on the fly at rest. Back does nothing in the first step,
 *   unless reduced motion is asked for.
 * - The slider's keys stop at notches: every turn, however long it takes, and every
 *   tenth of any move that does not go round. What the thread does between two moves has one notch,
 *   at its end. Its page keys show a step finished, as Next and Back
 *   do under reduced motion. A screen reader that
 *   moves the slider by its own step goes to the next notch too (sliderMoved).
 */
import { FEW_TURNS, goesRound, type HandPiece, type HandRun, type StepOutcome, type ThreadInHand } from "@hnyta/geometry";

/* ------------------------------------------------------------------ */
/* The pace                                                            */
/* ------------------------------------------------------------------ */

/** How fast thread is wound, in turns a second. */
export const THREAD_TURNS_PER_SECOND = 5;

/** How fast wire is wound, in turns a second. */
export const WIRE_TURNS_PER_SECOND = 3;

/** How fast a rib is wound, in turns a second. */
export const RIB_TURNS_PER_SECOND = 2;

/** How fast a whip finish is wound, in turns a second. */
export const WHIP_TURNS_PER_SECOND = 1.5;

/** How long a body takes to grow by one turn of what it is wound from, in seconds. */
export const GROW_S_PER_TURN = 0.6;

/** How long something takes to slide onto the armature, in seconds, whatever the way. */
export const SLIDE_S = 2;

/** How long a coil takes to be pushed into its bead, in seconds. */
export const PUSH_S = 0.8;

/** How long the two ends of a coil take to be nipped off, one after the other, in seconds. */
export const NIP_S = 1.6;

/** How long fibers take to be laid on the armature, in seconds. */
export const LAY_S = 1.2;

/** How long a wire takes to be brought to its place under the armature, in seconds. */
export const BRING_S = 1.2;

/** How long the free end of what a body is wound with takes to be taken up to where its winding starts, in seconds, and how long a rib's wire does. */
export const TAKE_S = 0.6;
export const TAKE_WIRE_S = 1.2;

/** How long a loop of the thread takes to be made beside the herls, in seconds, and how long they take to be twisted into one rope. */
export const LOOP_S = 1.8;
export const TWIST_S = 1.4;

/** How long the scissors take to be brought to what is to be cut and to close on it, in seconds, and how long where that is the thread itself, which is let hang meanwhile. */
export const SNIP_S = 1;
export const SNIP_THREAD_S = 1.3;

/** How long what is cut off takes to be gone, in seconds: of a body's free end, a tail's butts, a wing case's ends, or the end a thread is started over. The scissors leave in that time. */
export const TRIM_S = 0.8;

/** How long the butts of a tail, the ends of a body or those of a wing case take to be lifted before they are cut, in seconds. */
export const LIFT_S = 0.6;

/** How many turns a thread makes past those that hold its loose end while that is trimmed. One with fewer is wound to its end first, and its loose end is then trimmed in a move of its own. */
export const TRIM_TURNS = 5;

/** How long the rest of a rib's wire takes to be broken off, in seconds. */
export const BREAK_S = 1.8;

/** How long a wing case takes to be folded over the body, in seconds. */
export const FOLD_S = 1.5;

/** How long each turn of the thread that ties it down takes, or ties a body or a rib off, in seconds. The bobbin goes round with all of them, and one has to be able to follow it. */
export const TIE_S_PER_TURN = 0.6;

/** How long its tips take to be set in place, in seconds, and to be parted to the two sides before that where they are in front. */
export const SET_S = 1;
export const PART_S = 1;

/** How far the fly is turned toward the tier for that, in degrees, and over how much of the move. By eye: at 55 it shows both sides better still, and the case is hidden behind the tips. */
export const TURNED_DEG = 40;
const TURNED_BY = 0.6;

/** How long a drop of head cement takes to be brought to the thread, in seconds. */
export const TOUCH_S = 1.2;

/** How long it takes to spread round the thread, in seconds. */
export const SPREAD_S = 1.8;

/**
 * How long the first turn of a run of thread takes, in seconds: the bobbin goes
 * round with it (the geometry package's bobbin.ts), and the eye has to see which way
 * and what goes round what. It takes longer in the first SHOWN_FIRST steps that are
 * wound so, where a beginner sees it for the first time.
 */
export const FIRST_TURN_S = { first: 1, after: 0.5 } as const;
const SHOWN_FIRST = 2;

/** Over how long the turns after it get to their own pace, in seconds. */
const SPEEDS_UP_S = 0.5;

/** How long each turn takes of a run so short that the bobbin goes round in all of it, as a share of such a first turn. */
const FEW_TAKE = 0.6;

/** How long the thread in hand takes to be taken up and brought to where the next turns start, in seconds, where it goes into them alone, and as a share of the first turn where the bobbin goes on into that: about as far, at the same pace. */
export const REACH_S = 0.3;
const REACH_TAKES = 0.75;

/** How long it takes to be let hang after some turns, in seconds. */
export const REST_S = 0.5;

/** How long it takes to fall once it is cut after the whip finish, in seconds. */
export const CUT_S = 0.6;

/**
 * How fast the tier can have the fly tied, as so many times the paces above. At
 * a quarter, thread goes on at 1.25 turns a second, which the eye can follow
 * round. Slower than that a step takes too long to wait for: the nymph's
 * abdomen already takes 65 s. Twice as fast is for a tier who knows the step and
 * wants to see where it ends.
 */
export const SPEEDS = [0.25, 0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** The speed the app starts at: the paces as they are. */
export const START_SPEED: Speed = 1;

/** The gap on the slider between the end of one step and the start of the next, in seconds. */
export const PAUSE_S = 0.6;

/** How long a step stays finished before it starts again, in real seconds at every speed. */
export const HOLD_S = 1.5;

/** How many notches the slider's keys have along a stretch that does not count turns. */
export const NOTCHES_PER_MOVE = 10;

/**
 * The progress slider's own step, as a share of the whole time. A drag has to
 * look smooth, and a ten-thousandth of the way is far less than a pixel of any
 * slider. It has to be a number all the same, and not "any": VoiceOver on
 * Apple's devices moves a slider by adding its step, and reads "any" as 0, so
 * the slider would stay where it is.
 */
export const SLIDER_STEP = 1e-4;

/** The longest gap between two frames that counts in full, in milliseconds, so a stalled or hidden page does not make the fly jump. */
export const MAX_FRAME_GAP_MS = 100;

/** Times nearer to each other than this, in seconds, are the same time: rounding only. */
const SAME_S = 1e-9;

const clamp01 = (value: number): number => (value > 0 ? (value < 1 ? value : 1) : 0);

/* ------------------------------------------------------------------ */
/* The timeline                                                        */
/* ------------------------------------------------------------------ */

/**
 * The ways something goes on: slid along the armature, wound round it, pushed
 * along it into its place, laid down on it, or grown along it as a body is. A
 * coil's two ends are nipped off ("nip"). Two
 * of a wire: brought to its place under the armature, and its free end taken up
 * to be wound. The three a wing case makes: folded over the body, tied down in
 * front, and its tips set in place, and the one that comes first where its tips
 * are in front: they are parted to the two sides ("part"). And what a body's step does besides growing:
 * its fibers are laid on, bound, the thread is taken ahead ("lead"), their free
 * end is taken up, the body is tied down where it ends, and the rest trimmed.
 * Two more where it is wound as a rope: a loop of the thread is drawn out
 * ("loop"), and twisted up with the herls ("twist").
 * The butts of a tail are lifted ("lift"), the scissors are brought to them and
 * close ("snip"), and what is cut off goes ("trim"). So it is with the ends of a
 * wing case that is folded from butts and what is left of a body's free end. The
 * loose end of a short first thread is cut in the same way, but not lifted.
 * A rib is tied down the same way, and the rest of its wire broken off
 * ("break"). Two of a head cement: its drop is brought to the thread ("touch"), and spreads
 * round it. And what the thread in hand does before some turns: it is taken there
 * from far off in open turns ("ahead"), and taken up and brought to where they
 * start ("reach"), or over what is to be tied off or down ("over"). And after
 * them: it is let hang ("rest"), also after a tie that nothing comes after
 * ("hang"), and is cut: the scissors come to it as to anything else, and it falls ("cut").
 */
export type Move =
  | "slide"
  | "wind"
  | "nip"
  | "push"
  | "lay"
  | "bring"
  | "take"
  | "loop"
  | "twist"
  | "grow"
  | "part"
  | "fold"
  | "tie"
  | "set"
  | "bind"
  | "lead"
  | "lift"
  | "snip"
  | "trim"
  | "break"
  | "touch"
  | "spread"
  | "ahead"
  | "reach"
  | "over"
  | "rest"
  | "hang"
  | "cut";

/** How a stretch turns the whole fly round the armature's axis: how far toward the tier it is at the start and at the end, in degrees, and by what share of the stretch it is there. */
export interface Turning {
  readonly from_deg: number;
  readonly to_deg: number;
  readonly by: number;
}

/** One movement of a part, from start to finish. */
export interface Stretch {
  readonly move: Move;
  readonly duration_s: number;
  /** Starts and stops gently. Otherwise it goes at an even pace, or at its own. */
  readonly eased: boolean;
  /** How much of it is made when such a share of its time has passed, both from 0 to 1, where that is neither. It never goes back. */
  readonly pace?: (share: number) => number;
  /** How many turns it makes, which the slider counts, or 0 when it does not go round. */
  readonly turns: number;
  /** How many notches the slider's keys have along it, where that is not every turn or NOTCHES_PER_MOVE. */
  readonly notches?: number;
  readonly turning?: Turning;
}

/** How one step goes on: its stretches, one after another. A part makes each kind of move at most once. */
export interface PartPlan {
  /** The step's index in the pattern's steps. */
  readonly step: number;
  readonly stretches: readonly Stretch[];
}

/** One step's part of the timeline. */
export interface Part extends PartPlan {
  /** When its first stretch starts, in seconds from the start of the timeline. */
  readonly start_s: number;
  /** When its last stretch ends. */
  readonly end_s: number;
}

export interface Timeline {
  /** One part for each drawn step, in the pattern's order. */
  readonly parts: readonly Part[];
  /** From the start of the first part to the end of the last, in seconds; 0 with no parts. */
  readonly total_s: number;
}

/** Something slid onto the armature. */
export const slideOn = (): Stretch => ({ move: "slide", duration_s: SLIDE_S, eased: true, turns: 0 });

/** Something wound round the armature, so many turns at so many a second. */
export const windOn = (turns: number, turnsPerSecond: number): Stretch => ({ move: "wind", duration_s: turns / turnsPerSecond, eased: false, turns });

/** The two ends of a coil nipped off, one after the other. Each falls by itself (the geometry package's coilends.ts), so it goes at an even pace. */
export const nipOff = (): Stretch => ({ move: "nip", duration_s: NIP_S, eased: false, turns: 0 });

/** Something pushed along the armature into its place. */
export const pushIn = (): Stretch => ({ move: "push", duration_s: PUSH_S, eased: true, turns: 0 });

/** Fibers laid down on the armature, from where they are held over it. */
export const layOn = (): Stretch => ({ move: "lay", duration_s: LAY_S, eased: true, turns: 0 });

/** A wire brought to its place under the armature, from where it is held below it. */
export const bringUnder = (): Stretch => ({ move: "bring", duration_s: BRING_S, eased: true, turns: 0 });

/** What a body is wound with bound where the body starts, by so many turns of thread. */
export const bindOn = (turns: number): Stretch => ({ ...windOn(turns, THREAD_TURNS_PER_SECOND), move: "bind" });

/** The thread taken ahead from there to where the body will end, in so many open turns. */
export const leadOn = (turns: number): Stretch => ({ ...windOn(turns, THREAD_TURNS_PER_SECOND), move: "lead" });

/** A free end taken up, from where it was left to the line its winding starts on: that of what a body is wound with, or, with its own time, a wire's. */
export const takeUp = (duration_s = TAKE_S): Stretch => ({ move: "take", duration_s, eased: true, turns: 0 });

/** From and to which share of its move a loop is drawn out. Before that the thread is let hang where the herls are bound, and after it the thread is taken up and goes once round there, over the ends of the loop (the geometry package's inhand.ts, H13). */
export const LOOP_DRAWN = { from: 0.25, to: 0.75 } as const;

/** A loop of the thread in hand made beside the herls that are bound, for a rope (the geometry package's strand.ts, L9). Its three parts start and stop gently, each by itself (scene/poses.ts). */
export const loopOut = (): Stretch => ({ move: "loop", duration_s: LOOP_S, eased: false, turns: 0 });

/** The herls and that loop twisted into one rope. */
export const twistUp = (): Stretch => ({ move: "twist", duration_s: TWIST_S, eased: true, turns: 0 });

/** A body grown along the armature, by so many turns of what it is wound from. */
export const growOn = (turns: number): Stretch => ({ move: "grow", duration_s: turns * GROW_S_PER_TURN, eased: false, turns });

/** Tips that stand in front parted, half to each side, while the fly is turned toward the tier. */
export const partTips = (): Stretch => ({ move: "part", duration_s: PART_S, eased: true, turns: 0, turning: { from_deg: 0, to_deg: TURNED_DEG, by: TURNED_BY } });

/** Fibers folded over the body, from where they lie behind it to where they are tied down in front of it. */
export const foldOver = (): Stretch => ({ move: "fold", duration_s: FOLD_S, eased: true, turns: 0 });

/** What is folded over tied down, or a body or a rib where it ends, with so many turns of thread. */
export const tieDown = (turns: number): Stretch => ({ move: "tie", duration_s: turns * TIE_S_PER_TURN, eased: false, turns });

/** The butts of a tail lifted straight up, out of the thread's way, to be cut, and a body's ends, or a rope drawn back (the geometry package's strand.ts, L10). */
export const liftUp = (): Stretch => ({ move: "lift", duration_s: LIFT_S, eased: true, turns: 0 });

/** The ends of a wing case lifted in the same way, while the fly is turned upright again. */
export const liftEnds = (): Stretch => ({ ...liftUp(), turning: { from_deg: TURNED_DEG, to_deg: 0, by: 1 } });

/** More turns of thread over those that tied it down, once its ends are cut: as slow as those. */
export const secureOn = (turns: number): Stretch => ({ ...tieDown(turns), move: "wind" });

/** The scissors brought to what is to be cut, and closed on it. They come, stand still and close each in its own share of it (scene/toolMotion.ts), so it goes at an even pace. */
export const snipAt = (duration_s = SNIP_S): Stretch => ({ move: "snip", duration_s, eased: false, turns: 0 });

/** What is left over cut and gone: a body's free end, once the body is wound and tied off, a tail's butts or a wing case's ends, once they are lifted, or the end a thread is started over. */
export const trimOff = (): Stretch => ({ move: "trim", duration_s: TRIM_S, eased: true, turns: 0 });

/** What is left of a rib's wire moved round in small circles until it breaks off, once the rib is tied off. The circles grow by themselves (the geometry package's rib.ts), so it goes at an even pace. */
export const breakOff = (): Stretch => ({ move: "break", duration_s: BREAK_S, eased: false, turns: 0 });

/** The tips of what was tied down set in place: some swept back as legs, and the rest trimmed away. */
export const setTips = (): Stretch => ({ move: "set", duration_s: SET_S, eased: true, turns: 0 });

/** A drop of head cement brought to the thread, from where it is held out from it. */
export const touchOn = (): Stretch => ({ move: "touch", duration_s: TOUCH_S, eased: true, turns: 0 });

/** The drop spreading round the thread, until nothing of it is left but a film. */
export const spreadOver = (): Stretch => ({ move: "spread", duration_s: SPREAD_S, eased: true, turns: 0 });

/** The thread taken ahead in so many open turns, from where it hung to where a step's own turns start: taken up before the first of them, and let hang after the last, in the time of a turn each. Where the bobbin goes round with it all the way, a turn takes as long as the first one of a run does. */
export const takeAhead = (turns: number, turn_s = 1 / THREAD_TURNS_PER_SECOND): Stretch => ({ ...windOn(turns, THREAD_TURNS_PER_SECOND), move: "ahead", duration_s: (turns + 2) * turn_s });

/** The thread in hand taken up and brought to where turns start, let hang after them, or fallen once it is cut: one short move, and one notch. */
const inHand = (move: Move, duration_s: number): Stretch => ({ move, duration_s, eased: true, turns: 0, notches: 1 });
/** It is brought there gently where the thread goes on alone. With the bobbin on it, it goes at an even pace, on into the first turn, and `first_s` is how long that takes. */
export const reachFor = (move: "reach" | "over", first_s?: number): Stretch => (first_s === undefined ? inHand(move, REACH_S) : { ...inHand(move, REACH_TAKES * first_s), eased: false });
export const letHang = (move: "rest" | "hang"): Stretch => inHand(move, REST_S);
export const cutOff = (): Stretch => inHand("cut", CUT_S);

/**
 * Turns whose first one takes `first_s`, because the bobbin goes round with it, and
 * those after it get from there to their own pace evenly, over SPEEDS_UP_S. A run of
 * no more than FEW_TURNS, in all of which the bobbin goes round, takes as long for
 * each of them. What is as slow by itself stays as it is.
 */
export function firstSlow(stretch: Stretch, first_s: number): Stretch {
  const { turns, duration_s } = stretch;
  if (turns <= FEW_TURNS) return { ...stretch, duration_s: Math.max(duration_s, FEW_TAKE * first_s * turns) };
  const [slow, own] = [1 / first_s, turns / duration_s];
  if (slow >= own) return stretch;
  /** The turns made while it speeds up for so long. */
  const gained = (time_s: number): number => (slow + ((own - slow) * time_s) / (2 * SPEEDS_UP_S)) * time_s;
  // Fewer than the 2.2 turns that are left at the least: at 5 turns a second it comes to 1.75.
  const ramp = gained(SPEEDS_UP_S);
  const all_s = first_s + SPEEDS_UP_S + (turns - 1 - ramp) / own;
  const made = (time_s: number): number => {
    const on_s = time_s - first_s;
    if (on_s <= 0) return time_s * slow;
    return 1 + (on_s < SPEEDS_UP_S ? gained(on_s) : ramp + (on_s - SPEEDS_UP_S) * own);
  };
  return { ...stretch, duration_s: all_s, pace: (share) => (share >= 1 ? 1 : Math.min(1, made(share * all_s) / turns)) };
}

/** The moves in whose first half the thread is let hang after a tie: those that come right after one. */
export const AFTER_TIE = ["lift", "trim", "break", "set"] as const satisfies readonly Move[];

/** A step's own moves with what the thread in hand does before and after them. `pieces` are the thread's own in this step, `round` those of them that the bobbin goes round in, and `first_s` how long the first turn of such a run takes. */
function withHand({ step, stretches }: PartPlan, pieces: readonly HandPiece[], round: readonly HandPiece[], first_s: number): PartPlan {
  if (pieces.length === 0) return { step, stretches };
  const has = (kind: HandPiece["kind"], run: Move): boolean => pieces.some((piece) => piece.kind === kind && piece.run === run);
  const goesSlow = (move: Move): boolean => round.some(({ kind, run }) => kind === "turns" && run === move);
  const ahead = pieces.find(({ kind }) => kind === "ahead");
  const around = ({ move }: Stretch, i: number): readonly [before: readonly Stretch[], after: readonly Stretch[]] => {
    if (!has("turns", move)) return [[], []];
    const before = has("reach", move) ? [reachFor(move === "tie" ? "over" : "reach", goesSlow(move) ? first_s : undefined)] : [];
    if (move === "tie") return [before, stretches[i + 1] ? [] : [letHang("hang")]];
    return [before, has("cut", move) ? [snipAt(SNIP_THREAD_S), cutOff()] : has("rest", move) ? [letHang("rest")] : []];
  };
  return {
    step,
    stretches: [
      ...(ahead ? [takeAhead(ahead.turns[ahead.turns.length - 1]! - ahead.turns[0]!, round.includes(ahead) ? first_s : undefined)] : []),
      ...stretches.flatMap((stretch, i) => {
        const [before, after] = around(stretch, i);
        return [...before, goesSlow(stretch.move) ? firstSlow(stretch, first_s) : stretch, ...after];
      }),
    ],
  };
}

/** How a step goes on, or null for a step that is not drawn. */
function planOf(outcome: StepOutcome, step: number): PartPlan | null {
  if (outcome.status !== "built") return null;
  switch (outcome.kind) {
    case "bead":
      return { step, stretches: [slideOn()] };
    case "wire": {
      const wound = windOn(outcome.wrap.totalTurns, WIRE_TURNS_PER_SECOND);
      return { step, stretches: [wound, nipOff(), ...(outcome.push_mm === 0 ? [] : [pushIn()])] };
    }
    case "thread": {
      const { start, wrap } = outcome;
      return { step, stretches: [windOn(wrap.totalTurns, THREAD_TURNS_PER_SECOND), ...(start && wrap.totalTurns < start.heldPieces + TRIM_TURNS ? [snipAt(), trimOff()] : [])] };
    }
    case "tail": {
      const { wrap, butts } = outcome.tail;
      return { step, stretches: [layOn(), windOn(wrap.totalTurns, THREAD_TURNS_PER_SECOND), ...(butts ? [liftUp(), snipAt(), trimOff()] : [])] };
    }
    case "shell": {
      // Any of these can be missing: a body can be too short for one, or have no thread in hand (the geometry package's stack.ts).
      const { hold, off, strand } = outcome.ties ?? {};
      const led = hold ? hold.wrap.totalTurns - hold.bindTurns : 0;
      return {
        step,
        stretches: [
          ...(hold ? [layOn(), bindOn(hold.bindTurns)] : []),
          ...(strand?.loop ? [loopOut()] : []),
          ...(led > 0 ? [leadOn(led)] : []),
          ...(strand?.loop ? [twistUp()] : []),
          ...(strand ? [takeUp()] : []),
          growOn(outcome.shell.totalTurns),
          ...(off ? [tieDown(off.wrap.totalTurns)] : []),
          ...(strand ? [liftUp(), snipAt(), trimOff()] : []),
        ],
      };
    }
    case "tie_in":
      return { step, stretches: [layOn(), windOn(outcome.tieIn.wrap.totalTurns, THREAD_TURNS_PER_SECOND)] };
    case "wire_tie_in":
      return { step, stretches: [bringUnder(), windOn(outcome.tieIn.wrap.totalTurns, THREAD_TURNS_PER_SECOND)] };
    case "rib": {
      // A rib that had no wire tied in for it has no end to take up, and one that nothing ties off has none to break off.
      const { rib, takes, off } = outcome;
      return { step, stretches: [...(takes === undefined ? [] : [takeUp(TAKE_WIRE_S)]), windOn(rib.totalTurns, RIB_TURNS_PER_SECOND), ...(off ? [tieDown(off.wrap.totalTurns), breakOff()] : [])] };
    }
    case "wing_case": {
      const { wrap, fromButts } = outcome.wingCase;
      const tied = tieDown(wrap.totalTurns);
      // Tips that are in front are held back by the turns that tie the case down, so they are set before those.
      return { step, stretches: fromButts ? [partTips(), foldOver(), setTips(), tied, liftEnds(), snipAt(), trimOff(), secureOn(fromButts.secure.totalTurns)] : [foldOver(), tied, setTips()] };
    }
    case "whip":
      return { step, stretches: [windOn(outcome.whip.totalTurns, WHIP_TURNS_PER_SECOND)] };
    case "cement":
      return { step, stretches: [touchOn(), spreadOver()] };
    default:
      // A new kind of built step does not compile until it has a plan.
      return outcome satisfies never;
  }
}

/** Lays parts out in time, one after another in the order given, with a gap between each two. */
export function inTurn(plans: readonly PartPlan[]): Timeline {
  const parts: Part[] = [];
  let end_s = 0;
  for (const plan of plans) {
    const start_s = parts.length > 0 ? end_s + PAUSE_S : 0;
    end_s = plan.stretches.reduce((sum, { duration_s }) => sum + duration_s, start_s);
    parts.push({ ...plan, start_s, end_s });
  }
  return { parts, total_s: end_s };
}

/** The timeline of a pattern, from what became of each of its steps, and what its threads do between the steps' own moves. */
export function timelineOf(outcomes: readonly StepOutcome[], hands: readonly ThreadInHand[] = []): Timeline {
  const pieces = hands.flatMap((hand) => hand.pieces);
  const round = hands.flatMap((hand) => hand.pieces.filter((_, n) => goesRound(hand, n)));
  const shown = [...new Set(round.map(({ step }) => step))].slice(0, SHOWN_FIRST);
  return inTurn(
    outcomes.flatMap((outcome, step) => {
      const plan = planOf(outcome, step);
      const isOwn = (piece: HandPiece): boolean => piece.step === step;
      return plan ? withHand(plan, pieces.filter(isOwn), round.filter(isOwn), FIRST_TURN_S[shown.includes(step) ? "first" : "after"]) : [];
    }),
  );
}

/** The time a progress stands for, in seconds from the start. */
export const secondsAt = (timeline: Timeline, progress: number): number => clamp01(progress) * timeline.total_s;

/** The progress a time stands for: the inverse of secondsAt. With nothing to play, the end. */
export const progressAt = (timeline: Timeline, time_s: number): number => (timeline.total_s > 0 ? clamp01(time_s / timeline.total_s) : 1);

/** The part going on at a time: the last one that has started, or 0. */
function partAt(timeline: Timeline, time_s: number): number {
  let at = 0;
  timeline.parts.forEach((part, i) => {
    if (part.start_s <= time_s + SAME_S) at = i;
  });
  return at;
}

/**
 * The share of a span of time that has passed. At its ends, to within
 * rounding, it is exactly 0 and exactly 1. A span of no time has passed as
 * soon as it is reached.
 */
function shareOf(time_s: number, start_s: number, duration_s: number): number {
  const gone_s = time_s - start_s;
  if (gone_s >= duration_s - SAME_S) return 1;
  return gone_s <= SAME_S ? 0 : gone_s / duration_s;
}

/** An even pace made gentle at both ends: still at 0 and at 1, and one and a half times the pace halfway. */
export const ease = (share: number): number => share * share * (3 - 2 * share);

/** How far each stretch of a part is, from 0 to 1, in the part's order. One that is eased, or has its own pace, is as far as it has moved, not as long as it has taken. */
function sharesOf(part: Part, time_s: number): number[] {
  let start_s = part.start_s;
  return part.stretches.map(({ duration_s, eased, pace = eased ? ease : undefined }) => {
    const share = shareOf(time_s, start_s, duration_s);
    start_s += duration_s;
    return pace ? pace(share) : share;
  });
}

/** After which share of its time so much of a stretch that has its own pace is made. */
function shareWhen(pace: (share: number) => number, made: number): number {
  let [before, after] = [0, 1];
  // Each look halves what is left, down to the last figure that a number has.
  for (let look = 0; look < 52; look++) {
    const middle = (before + after) / 2;
    if (pace(middle) < made) before = middle;
    else after = middle;
  }
  return after;
}

/**
 * How far a part is: for each move it makes, from 0, not begun, to 1, done. A
 * move the part does not make is absent.
 */
export type Reveal = { readonly [M in Move]?: number };

/** How far a stretch has turned the fly toward the tier when so much of it is done, in degrees. */
export const turnedIn = ({ from_deg, to_deg, by }: Turning, share: number): number => from_deg + (to_deg - from_deg) * ease(Math.min(1, share / by));

/** How far the fly is turned toward the tier, in degrees, when every part is so far on: what the last stretch that turns it and has begun says. */
export function turnedAt({ parts }: Pick<Timeline, "parts">, reveals: readonly Reveal[]): number {
  let turned_deg = 0;
  parts.forEach(({ stretches }, i) => {
    for (const { move, turning } of stretches) {
      const share = reveals[i]?.[move] ?? 0;
      if (turning && share > 0) turned_deg = turnedIn(turning, share);
    }
  });
  return turned_deg;
}

/** The parts of a timeline that turn the fly at all: all that a layer has to know of it to say how far the fly is turned. */
export const turningParts = ({ parts }: Pick<Timeline, "parts">): readonly Part[] => parts.filter(({ stretches }) => stretches.some(({ turning }) => turning !== undefined));

/** How far every part is at a progress, in the order of the timeline's parts. */
export function revealAt(timeline: Timeline, progress: number): Reveal[] {
  const time_s = secondsAt(timeline, progress);
  return timeline.parts.map((part) => {
    const shares = sharesOf(part, time_s);
    return Object.fromEntries(part.stretches.map(({ move }, i) => [move, shares[i]!]));
  });
}

/** Whether anything of a part is on. A part with nothing on is not drawn at all. */
export const isOn = (reveal: Reveal): boolean => Object.values(reveal).some((share) => share > 0);

/** Where a progress is in the tying. */
export interface Where {
  /** The index of the part going on, in the timeline's parts. */
  readonly part: number;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  /** How much of the part's time has passed, from 0 to 1. */
  readonly share: number;
  /** The turn going on, from 0 before the first to `turns` at the end (turnOf). */
  readonly turn: number;
  /**
   * How many turns the move going on makes, a last part of a turn counted as
   * one. For a move that does not go round it is those of the next one in the
   * part that does, or else of the last that did, and 0 in a part with none.
   */
  readonly turns: number;
  /** The move going on, or the last one made while nothing moves. Before the part has begun, its first. */
  readonly move: Move;
  /** How far that move has gone, from 0 to 1, as revealAt gives it. */
  readonly moved: number;
}

/** Which step is going on at a progress, and what the slider says of it; null with nothing to play. */
export function whereAt(timeline: Timeline, progress: number): Where | null {
  const time_s = secondsAt(timeline, progress);
  const at = partAt(timeline, time_s);
  const part = timeline.parts[at];
  if (!part) return null;
  const shares = sharesOf(part, time_s);
  // The last move of which anything is made. At the very end of one, the next has not begun.
  let on = 0;
  shares.forEach((share, i) => {
    if (share > 0) on = i;
  });
  const goesRound = part.stretches.flatMap(({ turns }, i) => (turns > 0 ? [i] : []));
  const counted = goesRound.find((i) => i >= on) ?? goesRound.at(-1);
  return {
    part: at,
    step: part.step,
    share: shareOf(time_s, part.start_s, part.end_s - part.start_s),
    ...(counted === undefined ? turnOf(0, 0) : turnOf(shares[counted]!, part.stretches[counted]!.turns)),
    move: part.stretches[on]!.move,
    moved: shares[on]!,
  };
}

/**
 * Which turn is going on, for the slider's spoken value: 0 before any of it
 * is on, then 1 up to the number of turns begun in all, which the finished
 * wrap reaches. A part of a turn counts as a turn.
 */
export function turnOf(progress: number, totalTurns: number): { readonly turn: number; readonly turns: number } {
  if (!(totalTurns > 0)) return { turn: 0, turns: 0 };
  // A total a rounding error past a whole number is that whole number.
  const turns = Math.ceil(totalTurns - 1e-9);
  // Never -0, which a number format can show as "-0".
  return { turn: Math.min(turns, Math.max(0, Math.ceil(clamp01(progress) * totalTurns - 1e-9))), turns };
}

/* ------------------------------------------------------------------ */
/* The controls                                                        */
/* ------------------------------------------------------------------ */

const startOf = (timeline: Timeline, part: number): number => progressAt(timeline, timeline.parts[part]!.start_s);
const endOf = (timeline: Timeline, part: number): number => progressAt(timeline, timeline.parts[part]!.end_s);

/** Which way a control goes: 1 toward the finished fly, -1 toward the bare armature. */
export type Way = 1 | -1;

/** Whether there is anything further that way: more of the fly still to go on (1), or anything on it to take off (-1). */
const canStep = (timeline: Timeline, progress: number, way: Way): boolean => timeline.parts.length > 0 && (way > 0 ? progress < 1 : progress > 0);

/**
 * Where the slider's page keys go, forward (1) or back (-1), and Next and Back
 * under reduced motion: to the end of a step, so that it shows finished.
 * Next from the very start of a step, where nothing of it is on, finishes
 * that one, and from anywhere later the one after it. A step that takes no
 * time is finished where it starts. Back always finishes the one before, and
 * from the first step it goes to the bare armature.
 */
export function stepShown(timeline: Timeline, progress: number, way: Way): number {
  if (!canStep(timeline, progress, way)) return progress;
  const time_s = secondsAt(timeline, progress);
  const at = partAt(timeline, time_s);
  if (way < 0) return at > 0 ? endOf(timeline, at - 1) : 0;
  const { start_s, end_s } = timeline.parts[at]!;
  const to = time_s > start_s + SAME_S || time_s >= end_s - SAME_S ? at + 1 : at;
  return to < timeline.parts.length ? endOf(timeline, to) : 1;
}

/**
 * Where the slider's arrow keys go: to the next notch (1) or the one before
 * (-1). The notches are the bare armature, and in every part each turn of
 * what is wound, however long it takes, and each tenth of any other move, by time, but
 * for those that say how many they have. The last turn may
 * be a part of one, so a stretch's notches stand evenly over the turns begun,
 * and turnOf counts a notch as its own turn. The start of a part is not a
 * notch: it looks as the end of the one before does.
 */
export function notchFrom(timeline: Timeline, progress: number, way: Way): number {
  const time_s = secondsAt(timeline, progress);
  let before_s = 0;
  for (const part of timeline.parts) {
    let start_s = part.start_s;
    for (const { duration_s, turns, pace, notches = turns > 0 ? turnOf(1, turns).turns : NOTCHES_PER_MOVE } of part.stretches) {
      for (let k = 1; k <= notches; k++) {
        // The last notch is the stretch's own end, with no rounding, so the last of all is exactly progress 1.
        const notch_s = start_s + (k < notches ? duration_s * (pace ? shareWhen(pace, k / notches) : k / notches) : duration_s);
        if (way > 0 && notch_s > time_s + SAME_S) return progressAt(timeline, notch_s);
        if (way < 0 && notch_s >= time_s - SAME_S) return progressAt(timeline, before_s);
        before_s = notch_s;
      }
      start_s += duration_s;
    }
  }
  return way > 0 ? 1 : progressAt(timeline, before_s);
}

/**
 * Where a key takes the progress slider, or null for a key that is not the
 * slider's. The arrow keys go from notch to notch, the page keys from one
 * finished step to the next, and Home and End to the bare armature and the
 * finished fly. Right and up are forward, as on any slider that runs from left
 * to right.
 */
export function sliderKey(timeline: Timeline, progress: number, key: string): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return notchFrom(timeline, progress, 1);
    case "ArrowLeft":
    case "ArrowDown":
      return notchFrom(timeline, progress, -1);
    case "PageUp":
      return stepShown(timeline, progress, 1);
    case "PageDown":
      return stepShown(timeline, progress, -1);
    case "Home":
      return 0;
    case "End":
      return 1;
    default:
      return null;
  }
}

/** A change the browser made to the slider, in the slider's own values. */
export interface SliderChange {
  /** The value it was last given, as it holds it: rounded to its step. */
  readonly from: number;
  /** The value it holds now. */
  readonly to: number;
  /** Whether a pointer is down on it, as while it is dragged. */
  readonly held: boolean;
}

/**
 * Where a change of the progress slider takes the tying, or null when the
 * slider still holds the value it was given. That value is the progress
 * rounded to the slider's step, so it must not be read back as a place of its
 * own: a finished turn would become the first moment of the next one.
 *
 * A pointer takes the tying to where the slider is. With no pointer down, a
 * change of exactly one step is a screen reader's: VoiceOver adds or takes away
 * the slider's step on a swipe and presses no key. That is an arrow key's move,
 * so it goes to the next notch or the one before.
 */
export function sliderMoved(timeline: Timeline, progress: number, { from, to, held }: SliderChange): number | null {
  const steps = (to - from) / SLIDER_STEP;
  if (Math.abs(steps) < 0.5) return null;
  return !held && Math.abs(steps) < 1.5 ? notchFrom(timeline, progress, steps > 0 ? 1 : -1) : to;
}

export interface PlayState {
  /** True while the step going on plays, over and over. */
  readonly playing: boolean;
  /** How far through the timeline it is, from 0 to 1, by time. */
  readonly progress: number;
  /** How long the step has stayed finished before it starts again, in seconds. */
  readonly held_s: number;
  /**
   * True for the fly at rest after its last step, with every drawn step on. It
   * is a stop of its own, so it is not the same as the last step at its end,
   * which looks the same: Back leads to the last step, and Play to the first.
   */
  readonly finished: boolean;
  /** How fast time runs through the timeline. Only the tier changes it. */
  readonly speed: Speed;
}

export type PlayEvent =
  /** The Play button. It goes on with the step going on, from its start if it is finished. From the fly at rest it starts with the first step. */
  | { readonly type: "play"; readonly timeline: Timeline }
  /** The Pause button. */
  | { readonly type: "pause" }
  /** The tier touched or moved the progress slider: it pauses, at the slider's value. */
  | { readonly type: "seek"; readonly progress: number }
  /** The Next button (1) or the Back button (-1). */
  | { readonly type: "step"; readonly way: Way; readonly timeline: Timeline; readonly reducedMotion: boolean }
  /** A step was chosen in the step list, by its index in the pattern's steps. A step that is not drawn changes nothing. */
  | { readonly type: "goTo"; readonly step: number; readonly timeline: Timeline; readonly reducedMotion: boolean }
  /** The button that starts the step going on from its beginning. */
  | { readonly type: "repeat"; readonly timeline: Timeline }
  /** The tier picked how fast the fly is tied. */
  | { readonly type: "speed"; readonly speed: Speed }
  /** The tier's system asked for reduced motion. */
  | { readonly type: "reducedMotion" }
  /** Another pattern was chosen. */
  | { readonly type: "patternChanged" }
  /** `dt_s` real seconds passed. */
  | { readonly type: "tick"; readonly dt_s: number; readonly timeline: Timeline }
  /** The step has stayed finished for as long as holdLeft_s said, timed by the clock while no frames were drawn. */
  | { readonly type: "holdEnded"; readonly timeline: Timeline };

/** What a new state keeps of the one before it, wherever the tying goes. Every new state is made from it here, so none is made without. */
type Kept = Pick<PlayState, "speed">;

/** A step playing from a place on. */
const playingFrom = ({ speed }: Kept, progress: number): PlayState => ({ playing: true, progress, held_s: 0, finished: false, speed });

/** The fly paused at a place. */
const stillAt = ({ speed }: Kept, progress: number): PlayState => ({ playing: false, progress, held_s: 0, finished: false, speed });

/** The fly at rest after its last step. */
const atRest = ({ speed }: Kept): PlayState => ({ playing: false, progress: 1, held_s: 0, finished: true, speed });

/** Where playing starts: with the first step, or, with reduced motion, still and finished. */
export const initialPlay = (reducedMotion: boolean): PlayState => (reducedMotion ? atRest({ speed: START_SPEED }) : playingFrom({ speed: START_SPEED }, 0));

/** What an event does to the state. */
export function nextPlay(state: PlayState, event: PlayEvent): PlayState {
  switch (event.type) {
    case "play":
      if (state.finished) return playingFrom(state, 0);
      return isAtEnd(event.timeline, state) ? fromStart(event.timeline, state) : playingFrom(state, state.progress);
    case "pause":
    case "reducedMotion":
      return state.playing ? { ...state, playing: false } : state;
    case "seek":
      return stillAt(state, clamp01(event.progress));
    case "step":
      return (event.reducedMotion ? stepStill : stepOn)(event.timeline, state, event.way);
    case "goTo": {
      const part = event.timeline.parts.findIndex(({ step }) => step === event.step);
      if (part < 0) return state;
      return event.reducedMotion ? stillAt(state, endOf(event.timeline, part)) : playingFrom(state, startOf(event.timeline, part));
    }
    case "repeat":
      return state.finished || event.timeline.parts.length === 0 ? state : fromStart(event.timeline, state);
    case "speed":
      return state.speed === event.speed ? state : { ...state, speed: event.speed };
    case "patternChanged":
      // Playing, the new fly starts with its first step. Paused, it shows finished, as it would under reduced motion.
      return state.playing ? playingFrom(state, 0) : atRest(state);
    case "tick":
      return tick(state, event.dt_s, event.timeline);
    case "holdEnded":
      return holdLeft_s(event.timeline, state) === null ? state : fromStart(event.timeline, state);
  }
}

/** The part going on in a state, as an index into the timeline's parts. */
const partOn = (timeline: Timeline, state: PlayState): number => partAt(timeline, secondsAt(timeline, state.progress));

/** The step going on, playing from its start. There is one: the timeline has parts, and the fly is not at rest. */
const fromStart = (timeline: Timeline, state: PlayState): PlayState => playingFrom(state, startOf(timeline, partOn(timeline, state)));

/** Whether the step going on is finished: at its end, or in the gap after it. False with nothing to play. */
function isAtEnd(timeline: Timeline, state: PlayState): boolean {
  const part = timeline.parts[partOn(timeline, state)];
  return part !== undefined && secondsAt(timeline, state.progress) >= part.end_s - SAME_S;
}

/** Next (1) or Back (-1): to the step after or before, which then plays. The fly at rest comes after the last step, and nothing before the first. */
function stepOn(timeline: Timeline, state: PlayState, way: Way): PlayState {
  const last = timeline.parts.length - 1;
  const to = (state.finished ? last + 1 : partOn(timeline, state)) + way;
  if (last < 0 || to < 0 || to > last + 1) return state;
  return to > last ? atRest(state) : playingFrom(state, startOf(timeline, to));
}

/**
 * Next (1) or Back (-1) under reduced motion: to the step after or before, or
 * the bare armature, shown finished and still. The tier may have pressed Play
 * all the same. The step that plays then counts as shown, however far it is, so
 * that the two lead to the same places through all of its play.
 */
function stepStill(timeline: Timeline, state: PlayState, way: Way): PlayState {
  if (timeline.parts.length === 0) return state;
  if (state.finished) return way > 0 ? state : stillAt(state, 1);
  const from = state.playing ? endOf(timeline, partOn(timeline, state)) : state.progress;
  if (canStep(timeline, from, way)) return stillAt(state, stepShown(timeline, from, way));
  return way > 0 ? atRest(state) : state;
}

/** Whether the Next button (1) or the Back button (-1) is offered: it is while it leads anywhere. */
export const isOffered = (timeline: Timeline, state: PlayState, way: Way, reducedMotion: boolean): boolean =>
  nextPlay(state, { type: "step", way, timeline, reducedMotion }) !== state;

/** Whether the armature is shown bare: still, at the very start. While the first step plays, it is that step from its first moment on. */
export const isBare = (state: PlayState): boolean => !state.playing && state.progress <= 0;

/** What the page shows of where the tying is, outside the slider. It changes only when the tier goes to another step or on or off the bare armature, and not while a step repeats, so React may keep it. */
export interface Here {
  /** The index of the step being tied, in the pattern's steps, or null for the fly at rest after its last step, and with nothing to play. "Replay step" is offered while there is one. */
  readonly step: number | null;
  readonly bare: boolean;
  /** Whether Back and Next are offered. */
  readonly back: boolean;
  readonly next: boolean;
}

export const hereAt = (timeline: Timeline, state: PlayState, reducedMotion: boolean): Here => ({
  step: state.finished ? null : (whereAt(timeline, state.progress)?.step ?? null),
  bare: isBare(state),
  back: isOffered(timeline, state, -1, reducedMotion),
  next: isOffered(timeline, state, 1, reducedMotion),
});

/** Which place that is, for whatever starts afresh at each: another for every step, for the fly at rest, and for the bare armature, though the first step is the current one there too. */
export const placeKey = ({ step, bare }: Pick<Here, "step" | "bare">): string => `${step ?? "rest"}${bare ? " bare" : ""}`;

/** Whether the tying has come to another step, or on or off the bare armature. What was read out before is then no longer so. */
export const isElsewhere = (now: Here, before: Here): boolean => placeKey(now) !== placeKey(before);

/**
 * The state `dt_s` real seconds later. The way to the step's end goes at the
 * speed, the hold there in real time, and what is left after it at the speed
 * again, so one tick across all three shares its time out as many short ones
 * would.
 */
function tick(state: PlayState, dt_s: number, timeline: Timeline): PlayState {
  const at = partOn(timeline, state);
  const part = timeline.parts[at];
  if (!state.playing || !part || !(timeline.total_s > 0) || !(dt_s > 0)) return state;
  const { speed } = state;
  const toEnd_s = isAtEnd(timeline, state) ? 0 : (part.end_s - secondsAt(timeline, state.progress)) / speed;
  if (dt_s < toEnd_s - SAME_S) return playingFrom(state, state.progress + (dt_s * speed) / timeline.total_s);
  const held_s = state.held_s + Math.max(0, dt_s - toEnd_s);
  if (held_s < HOLD_S) return { ...playingFrom(state, endOf(timeline, at)), held_s };
  // Past the hold it starts again, the time left over already playing. It never runs into the next step.
  return playingFrom(state, progressAt(timeline, Math.min(part.start_s + (held_s - HOLD_S) * speed, part.end_s)));
}

/** True while the fly moves on screen: playing, and not staying finished before it starts again. */
export const isMoving = (timeline: Timeline, state: PlayState): boolean => state.playing && timeline.total_s > 0 && !isAtEnd(timeline, state);

/**
 * While a step stays finished before it starts again, the real seconds it has still
 * to stay; null when it does not. Nothing moves then, so the scene draws no
 * frames, and a timer of this length ends it.
 */
export function holdLeft_s(timeline: Timeline, state: PlayState): number | null {
  return state.playing && timeline.total_s > 0 && isAtEnd(timeline, state) ? Math.max(0, HOLD_S - state.held_s) : null;
}

/**
 * Whether two states are of the same hold, so that a timer set for one still
 * ends the other: they are the same but for the speed, which the hold does not
 * go by. Without this, picking a speed during the hold would start it over.
 */
export const isSameHold = (a: PlayState, b: PlayState): boolean =>
  a === b || (a.playing === b.playing && a.progress === b.progress && a.held_s === b.held_s && a.finished === b.finished);

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

/**
 * Seconds between this frame and the last, at most MAX_FRAME_GAP_MS. With no
 * last frame, as just after Play or after a hold, none: nothing moves on the
 * first frame.
 */
export function frameGap_s(now_ms: number, last_ms: number | null): number {
  if (last_ms === null || !(now_ms > last_ms)) return 0;
  return Math.min(now_ms - last_ms, MAX_FRAME_GAP_MS) / 1000;
}

/**
 * Frames counted for the frame rate. Frames are counted in spans from one
 * frame that comes just after the clock has moved on to the next such frame,
 * so a clock that moves in even steps gives the true rate. A clock whose steps
 * come at uneven times, as Firefox keeps it when it resists fingerprinting,
 * makes a reading wobble by up to a step's share of a second.
 */
export interface FrameCount {
  /** Frames counted towards the next reading. */
  readonly frames: number;
  /** The milliseconds they took. */
  readonly ms: number;
  /** The clock at the last frame of this run that came just after it moved on, or null before there is one. */
  readonly from_ms: number | null;
  /** Frames drawn since that frame, not yet counted. */
  readonly pending: number;
}

export const NO_FRAMES: FrameCount = { frames: 0, ms: 0, from_ms: null, pending: 0 };

/**
 * Counts one frame of the moving fly for the frame rate, and gives a
 * reading, in frames a second, once a second or more has been counted.
 * `last_ms` is the clock at the frame before, or null if this frame starts a
 * run, as the first after Play or after a hold. A run's frames are counted
 * only from its first frame that comes just after the clock has moved on, and
 * frames since the clock last moved are dropped when the run ends: in neither
 * case does the clock say how long they took. A clock that goes back, or gives
 * no time, starts the run again.
 */
export function countFrame(count: FrameCount, now_ms: number, last_ms: number | null): { readonly count: FrameCount; readonly fps: number | null } {
  if (last_ms === null || !(now_ms >= last_ms)) return { count: { ...count, from_ms: null, pending: 0 }, fps: null };
  const pending = count.pending + 1;
  // The clock has not moved on since the last frame: this frame waits to be counted with the time it next moves.
  if (now_ms === last_ms) return { count: { ...count, pending }, fps: null };
  if (count.from_ms === null) return { count: { ...count, from_ms: now_ms, pending: 0 }, fps: null };
  const frames = count.frames + pending;
  const ms = count.ms + (now_ms - count.from_ms);
  if (ms >= 1000) return { count: { frames: 0, ms: 0, from_ms: now_ms, pending: 0 }, fps: (frames * 1000) / ms };
  return { count: { frames, ms, from_ms: now_ms, pending: 0 }, fps: null };
}

/* ------------------------------------------------------------------ */
/* Drawing a wrap part of the way                                      */
/* ------------------------------------------------------------------ */

/**
 * How many of a wrap's segments to draw so that every part with u up to `p`
 * is drawn: the segments before the first cross-section whose u reaches `p`.
 * `u` holds `perSection` values for each cross-section, all alike and never
 * decreasing from one section to the next, as the geometry package writes
 * them: two for a ribbon of thread, one for each edge, a coil's `sides` for a
 * wire, and a shell's `sides` for each of its rings. The last segment drawn
 * may run past `p`, and the shader cuts it there.
 */
export function segmentsFor(u: ArrayLike<number>, sectionCount: number, p: number, perSection = 2): number {
  const segments = sectionCount - 1;
  if (segments <= 0 || p <= 0) return 0;
  if (p >= 1) return segments;
  let lo = 1;
  let hi = segments;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (u[perSection * mid]! >= p) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** A place between two cross-sections of a wrap. */
export interface Cut {
  /** The cross-section before it. */
  readonly section: number;
  /** How far it is from there to the next one, from 0 to 1. */
  readonly along: number;
}

/**
 * Where the shader cuts a wrap that is on as far as `p`: in the last segment
 * segmentsFor draws, as far along it as `u` says. `u` and `perSection` are
 * segmentsFor's, and the wrap has at least two cross-sections.
 */
export function cutAt(u: ArrayLike<number>, sectionCount: number, p: number, perSection: number): Cut {
  const section = Math.max(1, segmentsFor(u, sectionCount, p, perSection)) - 1;
  const [from, to] = [u[perSection * section]!, u[perSection * (section + 1)]!];
  return { section, along: to > from ? clamp01((p - from) / (to - from)) : 1 };
}
