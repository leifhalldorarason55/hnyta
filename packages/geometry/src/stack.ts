/**
 * The step runner: a pattern's steps built one on another, in order, starting
 * from the bare armature (docs/ARCHITECTURE.md, section 5).
 *
 * Each step that an operation generator exists for is built on the surface
 * the steps before it left, and the surface it leaves is what the next step
 * is built on. Eleven operations have a generator so far: bead, thread_wrap,
 * wire_wrap, tail_tie_in, tie_in, fiber_wrap, herl_wrap, rib_helix, wing_case,
 * whip_finish and head_cement. Every other step is reported as not built yet
 * and leaves the surface as it was, so a step after it lies where it would
 * without it. A step its generator refuses is reported with the generator's
 * reason and also leaves the surface as it was.
 *
 * A bead is rigid, and nothing is wound on it. So the runner keeps what each
 * built bead reports as its keep-out, and seats every later thread_wrap,
 * fiber_wrap, herl_wrap, rib_helix and wing_case against them before it calls
 * the generator: an end of the wrap that lies under a bead is moved to rest
 * against it, and a wrap that lies wholly under a bead or runs across one is
 * refused (seating.ts has the rule, bead.ts the reading behind it). The
 * generator is then called with the moved stations, and does not know about
 * beads. A step that is not moved is handed its own params object, and a moved
 * one a copy. What was moved is listed on the step's outcome, whether it was
 * then built or refused. A refused bead leaves the surface and the keep-outs
 * as they were, like a refused thread.
 *
 * A fiber_wrap and a herl_wrap both make a body shell (shell.ts), and are one
 * kind of outcome. A shell is built on the current surface, so it lies on the
 * coil or the thread where they are, and what comes after it lies on the
 * shell. On the Pheasant Tail Nymph the abdomen is clear of the bead and is
 * not moved. The thorax ends behind the tips of the third bunch, which stand up
 * behind the bead, and is not moved either. In size 16, where the bunch is, it is
 * moved to end behind it.
 *
 * A body that is wound with a thread in hand is held with that thread at both
 * its ends, as built. All of it is part of the step, and is in `ties`:
 * - `hold`. What it is wound with is tied in where it starts, and the thread is
 *   led on to where it ends (hold.ts). The body is wound over both, so the
 *   shell's `under` is the surface with them on it.
 * - `off`. Three turns tie it off where it ends (tieoff.ts). They lie beside
 *   the body or on its own last turns, press its fibers down, and what comes
 *   after the body lies on them too.
 * - `strand`. The free end of what it is wound with, for a player to show while
 *   the step goes on (strand.ts).
 * A body that is wound before any thread was laid has none of them, and any of
 * them is missing where there is no room for it. No body is refused for that.
 * A rib is tied off too, further down here.
 *
 * A body whose fibers an earlier step has tied in already has no tie-in of its
 * own, and no free end. That step is the last tie_in of the same material before
 * it that was tied in where the body starts and points away from where it goes
 * (hold.ts, takesBunch), and that no other body has taken. The outcome says in
 * `takes` whose they are, as a rib's does. But the bunch a wing_case names is
 * the wing case's, whether that step has come yet or not. This is the one thing
 * a step is built from that a later step can say.
 *
 * A tail_tie_in is pinned with the thread the tier has in hand, which the
 * step does not name: the material of the last thread_wrap or whip_finish that
 * was built before it. Its own turns are wound over its butts, and what comes after lies
 * on them. It is not moved to rest against a bead: where it would lie under
 * one it is refused (seating.ts, heldClear). Two kinds of tail have no
 * generator yet, one of hair and one tied to a surface that is not round, as a
 * hex tube's is. They are reported as not built, like an operation without a
 * generator, and not as refused: nothing is wrong with such a step. That is
 * read from the kind of its material and from the surface (tail.ts,
 * tailWaits). One that is bound along the armature is told where the thread in
 * hand hangs, for its turns go on from there (tail.ts, T8).
 *
 * A tie_in of fibers is treated in all of that as a tail is, and so is one of
 * wire, which has a generator and a kind of outcome of its own (wiretie.ts). A
 * tie_in of tinsel, herl, hackle or hair has no generator yet, and neither has
 * one on a surface that is not round (tiein.ts, tieInWaits; wiretie.ts,
 * wireTieInWaits).
 * A bunch with a `buttLength` is bound by its middle, with its tips to the front
 * (waist.ts). It differs in two things. It is told where the thread hangs, for its
 * turns go on from there. And it is moved back where it leaves too little room
 * behind a bead (seating.ts, seatWaist). Until a wing case has folded it, its tips
 * stand in front of what comes next. So whatever is wound, tied in or tied off
 * until then is seated behind them, or refused, as it is against a bead
 * (tipsInFront).
 *
 * THE UNDERSIDE. A bunch that is tied in on top raises the surface all the way
 * round, but under the hook there are no fibers. A wire is laid just there. So
 * the runner keeps a second profile, how high the surface really is under the
 * hook, and hands it to a tie_in of wire beside the surface itself. A tail and
 * a tie_in of fibers say what they leave there (tail.ts, T6). What covers the
 * armature from all sides, as a body does all along its span, leaves both
 * alike, and a wing case is taken to do so too, though its fibers lie on top. A
 * thread that goes round it raises both by as much, for thread pulled tight
 * over the butts of a tail lies on the hook below them. The thread itself is
 * drawn round, though, as high below as on top (wrap.ts). So where a wire is
 * tied in after a thread that was wound over a bunch, it is sunk into that
 * thread by about the thickness of the bunch. A wire makes the underside the
 * higher of the two: one that is tied in there, and the end of a rib that is
 * tied off. So the runner keeps the counterpart of the profile too, the surface
 * as it is on top, where such a wire does not reach. A tie_in of fibers is laid
 * on that, and so is a body's tie-in, and both are given the underside besides,
 * for their thread goes over the wire (tiein.ts, B2; hold.ts, G5). A thread_wrap
 * and a whip_finish that come over the end of a rib, with nothing round it yet,
 * are wound on what is on top too, and are drawn out over that wire (ridge.ts).
 * Wound level over it they stood 0.3 mm off a slim fly all round, as a hollow
 * barrel. For all of that the runner keeps how thick the end of a rib is with the
 * thread round it, `ridge_mm`. A body is round, and is built on the higher of the
 * two all the same: one that is wound right in front of a rib is as thick all
 * round as the end of its wire is out, and is refused where it is so short and so
 * slim that nothing of it would show over that. No step's outcome holds any of
 * these.
 *
 * THE CORE. A body is built on a surface that is round and as high all the way
 * round as the highest thing on it. Where a wire is tied in under the hook, or
 * a bunch on top, that is higher than what is there on the other sides. Whoever
 * draws the body half wound has to bring its front down to what is really there,
 * or one looks in under its edge. So the runner keeps one more profile, the
 * core: the surface without the wires and the bunches that tie_ins and tails
 * have laid on it since something last went all the way round. The turns that
 * bind those do go round, and lie on the armature where the fibers and the wire
 * do not, so they are in it: as high as those of a tail or a bunch lie below it
 * (`below` on their results), and one thickness of the thread higher where a
 * wire is bound. A wing case counts as going all the way round here, so the core
 * of a body that is wound over one, which no pattern in the library has, is as
 * high on every side as the case is on top.
 * The fibers of a body's own tie-in lie on it, for they are tied in at its side.
 * The body goes over them and over their thread as well, so what its outcome
 * holds as `core` is the core with the tie-in on it (hold.ts): with less, the
 * turns of the tie-in showed on top of the fibers that had just been wound over
 * them. The fibers of the free end lie on that too.
 *
 * A rib_helix takes the free end of the wire an earlier tie_in left standing:
 * the last one of the same wire that was tied in where the rib starts and
 * points away from where it goes, and that no other rib has taken (rib.ts,
 * takesFrom). It is given that tie_in's result, and its outcome says in `takes`
 * whose the end was. A rib without one is wound all the same: its wire starts
 * inside the body. It is wound over the bodies its span crosses, and their
 * fibers lie down by the wire: those are on its outcome, as `presses`, as a
 * wing case's are, and are made from the fibers as the body's own step left
 * them, tied off. A rib of tinsel, and one on a surface that is not round, have
 * no generator yet (rib.ts, ribWaits).
 * A rib that is wound with a thread in hand is tied off with that, as a body is,
 * and that is part of the step too. Three turns lie past its end, and past those
 * that tie off what was wound before it there, and are `off` on its outcome
 * (tieoff.ts, O6). Its wire goes straight on under the hook, under them, and is
 * broken off in front of them. They press the fibers that are under them
 * besides. A rib that is wound before any thread was laid has none, nor has one
 * with no room past its end, as beside a bead. No rib is refused for that.
 *
 * A wing_case folds the fibers of an earlier tie_in, which its `tieIn` names.
 * Like a rib, it is given what another step made: the tie_in's own result.
 * - A wing case whose tie_in is not built is not built either. One whose
 *   `tieIn` is no step before it, or no tie_in, or was refused, or whose
 *   fibers another wing case has already folded, is refused.
 * - From then on the fibers are the wing case's. The tie_in's outcome keeps
 *   them as they were tied in, and the wing case's says in `folds` whose they
 *   were, so that a player can draw them once.
 * - A bunch that is bound by its middle (waist.ts) has its butts folded, and
 *   its tips become the legs (wingbutts.ts). Any other is folded from its tips
 *   (wingcase.ts). A bunch whose tips are in front and whose butts are cut has
 *   nothing to fold, and its wing case is refused.
 * - The case lies on the bodies wound since the bunch was tied in, and presses
 *   their fibers down. A step's own result does not change after it: the
 *   pressed fibers are on the wing case's outcome, as `presses`. They are made
 *   from the fibers as the body's own step left them, tied off. So a second
 *   wing case over the same body does not know what the first one pressed, nor
 *   what a rib did, and the app draws the body as the first left it. No pattern
 *   in the library has two over one body.
 *
 * A whip_finish winds the last turns of the thread, in front of its station or
 * as near to it as there is room (seating.ts, seatTurns). It names a thread or
 * is wound with the one the tier has in hand, and is the thread in hand after
 * it. Its turns can lie over what the steps before it made:
 * - Over the roots of a wing case's legs. The last wing case with turns over its
 *   groove or its collar, that no other whip_finish holds already, is the one
 *   its outcome names in `holds`. The turns are wound over the legs, and the
 *   legs go back under them (wingcase.ts, W8). That pose is made by whoever
 *   draws it, from the wing case's own result.
 * - Over a body, or right beside one. Its fibers go down, and are on the
 *   whip_finish's outcome, as `presses`. They are made from the fibers as every
 *   step before had left them (fibersNow), so what a rib, a wing case or the
 *   body's own tie-off pressed stays pressed.
 *
 * A head_cement puts a film of cement on the turns of the whip_finish it names,
 * which is a step before it. It is given that step's own result, for the film
 * lies on its very turns, and is refused where anything has raised the surface
 * there since. It is on no wing case's fibers and no body's, so it presses nothing,
 * and the thread in hand stays what it was.
 *
 * THE THREAD IN HAND. Between two steps' turns the thread hangs from the hook,
 * and the runner keeps where (`hangs`). Where a step's first turn begins more than
 * one open turn from there, a tier takes the thread there first, in open turns.
 * Those are laid here, on what the step before left on every side of the hook, and
 * are on the step's outcome, as `ahead` (inhand.ts, wayAhead). Before a rib they are
 * laid however short the way is, where the thread hangs in what the rib goes over. On
 * the Pheasant Tail Nymph that is two steps: the rib, with one turn to where it is
 * tied down, and the base for the thorax, with two from there to the bead. The step
 * itself is built as it is without them: its turns are pulled flat over them, as the
 * first thread's are over its loose end. Over a step that is not built or refused
 * nobody knows where the thread goes, so no way is laid from before it to after it.
 * All else about the thread between the steps follows from their outcomes (inhand.ts,
 * threadsInHand).
 *
 * The first thread of a pattern is started over its own loose end. That is made
 * beside the wrap, as `start` on its outcome, and nothing is built on it
 * (threadend.ts).
 *
 * A wire_wrap is a coil that is slid along the armature after it is wound, so
 * it meets a bead in another way: it goes into the bead's bore as far as it
 * fits (seating.ts, seatSlidSpan). For that the runner keeps a list of its
 * own, with one entry for each built bead: its keep-out, its rims, its bore,
 * the surface it was put on, and whether a coil has gone into it.
 * - A wire wrap is built on the surface inside the beads: the current
 *   surface, with the samples each bead wrote put back to what that bead was
 *   put on. So inside a bore the coil lies on the shank, not on the sphere.
 *   With no bead built, that is the current surface itself.
 * - It is seated on that same surface, and then built by its generator, which
 *   does not know about beads either. A step whose material is not a wire
 *   with a diameter is not seated: it goes to the generator as it is, and the
 *   generator's own reason is reported.
 * - After it is built, the surface becomes the coil's, except at the samples
 *   a bead wrote, which keep what they held: the sphere. A coil that went
 *   into a bead ends inside it, so past that bead's far rim the surface also
 *   keeps what it held: no wire lies there. That matters for a coil that goes
 *   right through and stops at the far rim. Its own result raises the sample
 *   just past the rim (wire.ts, W5), where a thread on that side is seated,
 *   and the thread would climb over nothing. The coil's own result, on the
 *   step's outcome, is the generator's and holds the surface inside the
 *   beads. A bead the coil went into is marked as holding one, and a later
 *   coil rests against that bead.
 * - The step's outcome also says how far from its place the coil was wound
 *   before it was pushed into the bead, `push_mm` (seating.ts, pushOf). The
 *   coil itself is given in its place. Nothing is built from the push: it is
 *   for a player, which shows the coil wound there and then pushed in.
 * - A refused wire wrap leaves the surface and that list as they were.
 * A thread_wrap after a coil is built on the current surface, seated against the
 * keep-outs. It lies on the coil where the coil is. One that is seated against a
 * bead that holds a coil goes on into the bead's hole, over the wire (seating.ts,
 * seatInHole). It is then wound on what is inside the beads, with the coil on it,
 * and what it leaves is taken outside them alone: at the samples a bead wrote each
 * profile keeps the sphere, and no later step sees that anything is in there. Its
 * own result holds the surface inside the beads, as a coil's does.
 *
 * Each generator is given its own step's seed, made from the pattern's seed
 * and the step's id and nothing else (seed.ts, stepSeed). So a change to one
 * step does not reshuffle the fibers of another.
 *
 * WHAT IS CARRIED FROM STEP TO STEP
 * One value, `Tied`: the surface, and the same as it is under the hook, on top and
 * at the core, how thick the end of a rib is, the keep-outs, the beads as a coil
 * meets them, the thread in hand, where that hangs and the outcomes so far. Each kind of step that
 * is built has one function, so a tie_in has two, one for fibers and one for a
 * wire, and the two bodies share one. It is given that value and its step, and
 * says what became of the step and what the step leaves changed. The runner makes
 * the next `Tied` of the two. Nothing is written over on the way: a step that
 * raises the surface leaves another one.
 *
 * BUILDING ONLY FROM A CHANGE ON: restack
 * A build keeps, for each step, what the step was built from and what it left
 * for the next one (`kept`). `restack` takes an earlier build and a pattern and
 * finds the first step that differs. The steps before it are the earlier
 * build's own. From there on every step is built as stackSteps builds it, on
 * what the last of those left, whether the change reaches it or not. The
 * result is what stackSteps gives from nothing, bit for bit. (In a step the
 * schema refuses, one kind of reason can differ in the order it shows an
 * object's keys in: written.ts.)
 * - What a step makes follows from the step without its text, from the
 *   pattern's seed, the armature and the materials, and from what the steps
 *   before it made and left. Its generator is given nothing else, and reads no
 *   clock and nothing random. So the same step after the same steps, with the
 *   same seed, armature and materials, makes the same again. All of a step but
 *   its text is compared: its id, which its seed is made from and a wing case or
 *   a head cement names, its operation, its params, and any field a later schema
 *   adds.
 * - One thing more goes into a body: which bunches of its material the wing
 *   cases of the pattern name, since it may not take those. So a wing case that
 *   is added, taken away or given another `tieIn` has everything built again
 *   from that body on, though the wing case comes after it.
 * - With another seed, another armature or size, or another materials library,
 *   every step differs. The library is compared whole, colours and labels too,
 *   though no generator reads those.
 * - A step's text is not compared, and an outcome carries its step. So a step
 *   that is not built again gets an outcome with the step the caller gives now:
 *   the earlier outcome itself where that is the same object, and otherwise a
 *   new one that holds the same results.
 * - What a step was built from is kept as text (written.ts), not as the
 *   caller's objects. So a caller may give new objects that are equal, and
 *   nothing is built again. It may also change the objects it gave before in
 *   place, and the change is seen. But the earlier build's outcomes carry those
 *   very steps, so they then show the changed step beside what was made of it
 *   before. A caller that wants to keep the earlier build, to go back to it,
 *   gives new objects.
 *
 * NOBODY WRITES TO A RESULT. What was not built again is the same object in
 * both builds, buffers and all, and what a step left is what the next one is
 * built on. A write to a buffer of one build would show in the other, and in
 * all that is built on it later. No generator, no pose and nothing in the app
 * writes to one: each writes to buffers it made itself. TypeScript does not
 * see to that, for `readonly` does not reach into a typed array.
 *
 * NOTHING GROWS. A build holds what its own steps made and left, some of it
 * shared with the build it was made from, and does not hold that build. No
 * module keeps one: the caller does, for as long as it wants to start from it.
 */
import type { MaterialLibrary, Pattern, Step } from "@hnyta/schema";
import { bareRadiusProfile, profileRadiusAt } from "./armature";
import { bead, type BeadResult } from "./bead";
import { materialOf, pinningWidth, type UnderHook } from "./bind";
import { headCement, type CementResult } from "./cement";
import type { FiberBundle } from "./fibers";
import { roundedEnd } from "./front";
import { holdAt, takesBunch, type Hold } from "./hold";
import { hangsAfter, wayAhead, type HangsAt } from "./inhand";
import { caughtUnder, DEFAULT_EMBED, RIB_DONE, ribHelix, ribWaits, takesFrom, type RibHelixParams, type RibResult } from "./rib";
import { drawnOver, thickens } from "./ridge";
import { stepSeed } from "./seed";
import { heldClear, pushOf, seatedShown, seatInHole, seatSlidSpan, seatSpan, seatWaist, type BeadHole, type KeepOut, type Seated, type SeatedSpan } from "./seating";
import { fiberWrap, herlWrap, type FiberWrapParams, type FloorOf, type HerlWrapParams, type ShellResult } from "./shell";
import { shown } from "./shown";
import { strandOf, type Strand } from "./strand";
import { sampleAtOrAfter, sampleAtOrBefore, whereOver } from "./surface";
import { tailBind, tailTieIn, tailWaits, type TailResult } from "./tail";
import { cordRadius, threadStart, type ThreadEnd } from "./threadend";
import { tieIn, tieInHold, tieInWaits, type TieInResult } from "./tiein";
import type { Found } from "./tight";
import { inNotches, ribBandAt, tiedOver, tieOffAt, type RibTie, type TieOff } from "./tieoff";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { pressedByTurns, whipFinish, whipPlace, type WhipFinishResult } from "./whip";
import { wingFromButts } from "./wingbutts";
import { floorUnder, isHeldBy, legsUnder_mm, pressedUnder, WING_DONE, wingCase, type WingCaseResult } from "./wingcase";
import { wireWrap, type WireWrapParams, type WireWrapResult } from "./wire";
import { ROOM_WIDTHS, waistHold, waistTieIn } from "./waist";
import { wireTieIn, wireTieInHold, wireTieInWaits, type WireTieInResult } from "./wiretie";
import { surfaceAfterThread, threadWrap, type ThreadWrapResult } from "./wrap";
import { written } from "./written";

/**
 * What became of one step. A built one that winds thread may have `ahead`: the
 * open turns that took the thread there from where it hung before the step (the
 * header, THE THREAD IN HAND). It is absent where the thread was near enough.
 */
export type StepOutcome =
  /**
   * Built, a thread_wrap step: the thread it laid. `start` is the loose end it
   * is started over (threadend.ts), and is there on the first thread of the
   * pattern only. `seated` lists what was moved to rest the step against a bead,
   * and is absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "thread";
      readonly step: Step;
      readonly wrap: ThreadWrapResult;
      readonly start?: ThreadEnd;
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /** Built, a bead step: the bead it placed. */
  | { readonly status: "built"; readonly kind: "bead"; readonly step: Step; readonly bead: BeadResult }
  /**
   * Built, a wire_wrap step: the coil it wound. `seated` lists what was moved
   * to take the coil into a bead's bore or to rest it against a bead, and is
   * absent when nothing was. `push_mm` is how far from its place the coil was
   * wound before it was pushed into that bore, in millimetres along +X, toward
   * the rear: more than 0 for a coil wound behind the bead, less than 0 for
   * one wound in front of it, and 0 for a coil wound in its place (seating.ts,
   * pushOf). Move the whole coil by it to see it where it was wound.
   */
  | {
      readonly status: "built";
      readonly kind: "wire";
      readonly step: Step;
      readonly wrap: WireWrapResult;
      readonly push_mm: number;
      readonly seated?: readonly Seated[];
    }
  /**
   * Built, a fiber_wrap or a herl_wrap step: the shell it grew. `core` is the
   * surface under it without what earlier steps tied in on one side alone, and
   * with the body's own tie-in (the header, THE CORE). `ties` are what holds it
   * at its two ends, and is absent where nothing does. The shell's `over` and its
   * `fibers` are as the finished step leaves them, for the steps after it. Where
   * turns tie it off, `wound` is the same fibers before those came over them.
   * `takes` is the number of the step whose tied-in fibers it is wound with,
   * among the pattern's steps, and is absent for a body that has its own.
   * `seated` lists what was moved to rest the step against a bead, and is absent
   * when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "shell";
      readonly step: Step;
      readonly shell: ShellResult;
      readonly core: RadiusProfile;
      readonly ties?: BodyTies;
      readonly wound?: FiberBundle;
      readonly takes?: number;
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /** Built, a tail_tie_in step: the fibers it tied in and the turns that pin them. */
  | { readonly status: "built"; readonly kind: "tail"; readonly step: Step; readonly tail: TailResult; readonly ahead?: ThreadWrapResult }
  /**
   * Built, a tie_in step of fibers: the bunch it tied in and the turns that pin
   * them. A bunch that is bound by its middle has its other end in `tieIn.butts`
   * (waist.ts). `seated` lists what was moved to leave room behind a bead in front
   * of it, and is absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "tie_in";
      readonly step: Step;
      readonly tieIn: TieInResult;
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /** Built, a tie_in step of a wire: the wire, its tag bound under the hook and its free end, and the turns that bind it. */
  | { readonly status: "built"; readonly kind: "wire_tie_in"; readonly step: Step; readonly tieIn: WireTieInResult; readonly ahead?: ThreadWrapResult }
  /**
   * Built, a rib_helix step: the rib it wound. `takes` is the number, among the
   * pattern's steps, of the tie_in whose free end it took, and is absent when
   * it took none: from here on that end is this step's, and a player draws it
   * once. `presses` holds the fibers of each step before it that it is wound
   * over, laid down beside the wire or caught under it, with the number of that
   * step. Their own outcome keeps them as their own step left them. `off` are the
   * turns that tie it off, and is absent where nothing does. The rib's `over` is as
   * the finished step leaves it, with those on. `seated` lists what was moved to
   * rest the step against a bead, and is absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "rib";
      readonly step: Step;
      readonly rib: RibResult;
      readonly off?: RibTie;
      readonly takes?: number;
      readonly presses: readonly PressedFibers[];
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /**
   * Built, a wing_case step: the bunch folded over, the collar that ties it
   * down and the legs. `folds` is the number, among the pattern's steps, of
   * the tie_in whose fibers it took: from here on they are this step's, and a
   * player draws them once. `presses` holds the fibers of each step built
   * between the two whose fibers lie under the case, pressed down by it, with
   * the number of that step. Their own outcome keeps them as their own step left them.
   * `seated` lists what was moved to rest the step against a bead, and is
   * absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "wing_case";
      readonly step: Step;
      readonly wingCase: WingCaseResult;
      readonly folds: number;
      readonly presses: readonly PressedFibers[];
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /**
   * Built, a whip_finish step: the last turns of the thread. `holds` is the
   * number, among the pattern's steps, of the wing case that is under them, and
   * is absent when none is. Its legs then go back under the thread: a player
   * makes that pose of it (wingcase.ts, wingCaseAt), and its own outcome keeps
   * them as they were swept. `presses` holds the fibers of each step before it
   * that the turns press down, with the number of that step, from where the
   * steps before this one had left them. `seated` lists what was moved to rest
   * the turns against a bead, and is absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "whip";
      readonly step: Step;
      readonly whip: WhipFinishResult;
      readonly holds?: number;
      readonly presses: readonly PressedFibers[];
      readonly seated?: readonly Seated[];
      readonly ahead?: ThreadWrapResult;
    }
  /** Built, a head_cement step: the film it leaves, and the drop that comes from. `on` is the number of the whip_finish it is put on, among the pattern's steps. */
  | { readonly status: "built"; readonly kind: "cement"; readonly step: Step; readonly cement: CementResult; readonly on: number }
  /**
   * No generator exists for the step yet: none for its operation, or, for a
   * tail_tie_in, a tie_in or a rib_helix, none for the kind of its material or
   * for a surface that is not round. A wing_case whose tie_in is not built
   * waits with it.
   */
  | { readonly status: "not_built"; readonly step: Step }
  /**
   * The step was refused, for the reason given, in English for the console:
   * by its generator, or by seating. `seated` lists what was moved before
   * that, and is absent when nothing was. The reason of a step that was moved
   * ends by saying what was moved, because the stations it names are then not
   * all the pattern's own.
   */
  | { readonly status: "refused"; readonly step: Step; readonly reason: string; readonly seated?: readonly Seated[] };

/** What holds a body at its two ends, all of it part of the body's own step. Each is absent where the body has none. */
export interface BodyTies {
  /** Its fibers or herls tied in where it starts, and the thread led on to where it ends (hold.ts). */
  readonly hold?: Hold;
  /** The turns that tie it off where it ends (tieoff.ts). */
  readonly off?: TieOff;
  /** The free end of what it is wound with, as it stands while the body is wound: on no finished fly (strand.ts). */
  readonly strand?: Strand;
}

/** An earlier step's fibers, as a later one has pressed them down: a rib, a wing case or a whip finish. */
export interface PressedFibers {
  /** The number of that step, among the pattern's steps. */
  readonly step: number;
  /** All its fibers, in the order they had, those under the later step or beside it lowered. */
  readonly fibers: FiberBundle;
}

/** A pattern's steps, built one on another. */
export interface SteppedPattern {
  /** One outcome for each of the pattern's steps, in the pattern's order. */
  readonly steps: readonly StepOutcome[];
  /** The surface after the last step. */
  readonly surface: RadiusProfile;
  /** The keep-out of every built bead, in the order the beads were built. */
  readonly keepOuts: readonly KeepOut[];
  /** What `restack` starts from. Nothing else reads it. */
  readonly kept: KeptBuild;
}

/** What a build keeps so that a later one can start part of the way (the header, BUILDING ONLY FROM A CHANGE ON). */
export interface KeptBuild {
  /** What every step was given alike, written out: the pattern's seed, the armature and the materials. */
  readonly given: string;
  /** For each of the pattern's steps, in order: the step without its text, written out, and what it left. */
  readonly steps: readonly { readonly from: string; readonly left: Left }[];
}

/** What the steps so far have left for the next one, beside their outcomes. */
interface Left {
  /** The surface the next step is built on. */
  readonly surface: RadiusProfile;
  /** The same surface as it really is under the hook, where a bunch that is tied in on top does not reach: the surface itself while there is no such bunch. */
  readonly below: RadiusProfile;
  /** And as it really is on top, where a wire that is tied in under the hook does not reach. */
  readonly top: RadiusProfile;
  /** How thick the end of a rib is under the hook, with all the thread round it, as a radius: the thickest there was, or 0 while no rib is tied off. */
  readonly ridge_mm: number;
  /** The same surface without what is tied in on one side of the armature alone, on top or under the hook, and with the thread that binds it: the surface itself while there is none. */
  readonly core: RadiusProfile;
  /** The keep-out of every built bead, in the order the beads were built. */
  readonly keepOuts: readonly KeepOut[];
  /** The same beads, as a coil of wire meets them. */
  readonly beads: readonly BuiltBead[];
  /** The thread the tier has in hand: the material of the last thread_wrap or whip_finish built. */
  readonly thread: string | undefined;
  /** Where that hangs. Undefined before the first thread, and where nobody knows: after a step that is not built. */
  readonly hangs: HangsAt | undefined;
}

/** What is carried from one step to the next: the fly as far as it is tied. */
interface Tied extends Left {
  /** What became of each step so far. */
  readonly steps: readonly StepOutcome[];
  /** The ids that the pattern's wing cases name, those after this step too: the bunches no body may take. */
  readonly folded: ReadonlySet<string>;
}

/** What a step makes: what became of it, and what it leaves that is not as it was. A step that is refused or not built leaves everything as it was. */
type Made = Partial<Left> & { readonly outcome: StepOutcome };

/** A step of one operation. */
type StepOf<Op extends Step["op"]> = Extract<Step, { readonly op: Op }>;

/** A built bead as the runner keeps it: what a slid span and a thread in its hole meet. `under` is the surface the bead was put on, with what has been slid into it since. */
type BuiltBead = BeadHole;

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * What seating adds to a step's outcome, and to its reason if it is refused.
 * An unmoved step's outcome has no `seated` at all, and its reason is the
 * generator's own, word for word.
 */
const movesOf = (seated: readonly Seated[]): { readonly moved: { readonly seated?: readonly Seated[] }; readonly afterSeating: string } =>
  seated.length > 0 ? { moved: { seated }, afterSeating: ` (the step was seated first: ${seatedShown(seated)})` } : { moved: {}, afterSeating: "" };

/**
 * A copy of a surface with the samples each bead wrote taken from another
 * one: the surface `from` gives for that bead. A bead writes every sample
 * whose station lies between its rims, a sample exactly on a rim included
 * (bead.ts, THE SURFACE AFTER IT). Those stations are read from the bead's
 * `span`, so an entry with a wider one has more samples taken.
 */
function withBeadSamples(surface: RadiusProfile, beads: readonly BuiltBead[], from: (placed: BuiltBead) => RadiusProfile): RadiusProfile {
  const radii_mm = Float64Array.from(surface.radii_mm);
  const cornerRadii_mm = Float64Array.from(surface.cornerRadii_mm);
  const last = radii_mm.length - 1;
  for (const placed of beads) {
    const source = from(placed);
    for (let i = 0; i <= last; i++) {
      const at = i / last;
      if (at < placed.span.from || at > placed.span.to) continue;
      radii_mm[i] = source.radii_mm[i]!;
      cornerRadii_mm[i] = source.cornerRadii_mm[i]!;
    }
  }
  return { radii_mm, cornerRadii_mm };
}

/**
 * The underside of a surface once a step has changed the surface from `before`
 * to `after`. What goes round the armature raises the one by as much as the
 * other. What covers it from all sides, a body or a bead, leaves both alike,
 * and is told by `covers`: wherever it raised the surface, or all along the
 * span that is given. A body lies all round there also where it is no higher
 * than what was on top.
 */
function undersideAfter(below: RadiusProfile, before: RadiusProfile, after: RadiusProfile, covers: boolean | { readonly from: number; readonly to: number } = false): RadiusProfile {
  if (below === before) return after;
  const radii_mm = Float64Array.from(after.radii_mm);
  const cornerRadii_mm = Float64Array.from(after.cornerRadii_mm);
  const last = radii_mm.length - 1;
  const [first, end] = typeof covers === "object" ? [sampleAtOrBefore(covers.from, last), sampleAtOrAfter(covers.to, last)] : [0, -1];
  for (let i = 0; i <= last; i++) {
    const lower_mm = before.radii_mm[i]! - below.radii_mm[i]!;
    if (!(lower_mm > 0) || (i >= first && i <= end) || (covers !== false && after.radii_mm[i] !== before.radii_mm[i])) continue;
    radii_mm[i] = after.radii_mm[i]! - lower_mm;
    cornerRadii_mm[i] = Math.min(cornerRadii_mm[i]!, radii_mm[i]!);
  }
  return { radii_mm, cornerRadii_mm };
}

/**
 * The surface without what is tied in on one side, once a step that goes all
 * round has changed the surface from `before` to `after`: what it left wherever
 * it raised the surface, and all along the span that is given, where a body
 * lies all round also if it is no higher than what was there.
 */
function roundAfter(without: RadiusProfile, before: RadiusProfile, after: RadiusProfile, span?: { readonly from: number; readonly to: number }): RadiusProfile {
  if (without === before) return after;
  const radii_mm = Float64Array.from(without.radii_mm);
  const cornerRadii_mm = Float64Array.from(without.cornerRadii_mm);
  const last = radii_mm.length - 1;
  const [first, end] = span ? [sampleAtOrBefore(span.from, last), sampleAtOrAfter(span.to, last)] : [0, -1];
  for (let i = 0; i <= last; i++) {
    if (after.radii_mm[i] === before.radii_mm[i] && !(i >= first && i <= end)) continue;
    radii_mm[i] = after.radii_mm[i]!;
    cornerRadii_mm[i] = after.cornerRadii_mm[i]!;
  }
  return { radii_mm, cornerRadii_mm };
}

/** What a step that goes all round leaves of the surface as a whole, on top and to its sides, for one that found it as `tied` has it. */
const goneRound = ({ surface, top, core }: Tied, after: RadiusProfile, span?: { readonly from: number; readonly to: number }): Pick<Left, "surface" | "top" | "core"> => ({
  surface: after,
  top: roundAfter(top, surface, after, span),
  core: roundAfter(core, surface, after, span),
});

/** The same fly with each of its four surfaces changed in the same way. */
const eachSurface = (tied: Tied, change: (of: RadiusProfile, name: "surface" | "below" | "top" | "core") => RadiusProfile): Tied => ({
  ...tied,
  surface: change(tied.surface, "surface"),
  below: change(tied.below, "below"),
  top: change(tied.top, "top"),
  core: change(tied.core, "core"),
});

/** What stands out under the hook alone: a wire that is tied in there, or the end of a rib. */
const underHook = ({ below, top, ridge_mm }: Tied): UnderHook => ({ heights: whereOver(below, top), radius_mm: ridge_mm });

/** How far out that reaches at the most. */
const highestIn = ({ heights }: UnderHook): number => heights.radii_mm.reduce((most, height_mm) => Math.max(most, height_mm), 0);

/** How a turn of thread lies at one of its cross-sections (ridge.ts, drawnOver). */
type Lies = Parameters<typeof drawnOver>[4];

/**
 * Turns of thread that go all the way round, from one station to another, over
 * whatever is there, and what they leave. `wind` winds them level on a surface,
 * and `after` says how high that is then.
 * Where the end of a rib is under the hook they are wound on the surface as it is
 * on top, and drawn out over that (ridge.ts). `lies` says how they lie, `feet`
 * whether their cross-sections have walls, and `thick_mm` how thick all of them
 * are.
 */
function woundRound<Wrap extends ThreadWrapResult>(tied: Tied, a: number, b: number, geometry: ArmatureGeometry, wind: (on: RadiusProfile) => Wrap, after: (on: RadiusProfile) => RadiusProfile, feet: 0 | 1, thick_mm: number, lies: (wrap: Wrap) => Lies): { readonly wrap: Wrap; readonly left: Partial<Left> } {
  const { surface, below, top, core, ridge_mm } = tied;
  const leaves = (over: RadiusProfile): Partial<Left> => ({ ...goneRound(tied, over), below: undersideAfter(below, surface, over) });
  const under = underHook(tied);
  const last = surface.radii_mm.length - 1;
  const [first, end] = [sampleAtOrBefore(Math.min(a, b), last), sampleAtOrAfter(Math.max(a, b), last)];
  if (!(ridge_mm > 0 && under.heights.radii_mm.some((height_mm, i) => height_mm > 0 && i >= first && i <= end))) {
    const wrap = wind(surface);
    return { wrap, left: leaves(wrap.over) };
  }
  const [onTop, over] = [wind(top), after(surface)];
  const wrap = { ...onTop, geometry: drawnOver(onTop.geometry, feet, geometry.tyingZone.length_mm, under, lies(onTop)), over };
  return { wrap, left: { ...leaves(over), top: onTop.over, core: roundAfter(core, top, onTop.over), ridge_mm: ridge_mm + thickens(wrap, thick_mm, highestIn(under)) } };
}

/** How thick and how wide the thread in hand is, or 0 without one. */
const threadOf = ({ thread }: Tied, materials: MaterialLibrary): readonly [thick_mm: number, wide_mm: number] => {
  const material = thread === undefined ? undefined : materialOf(thread, materials);
  return material?.kind === "thread" ? [material.thickness_mm, material.flatWidth_mm] : [0, 0];
};

/**
 * What a bunch that is tied in on top leaves of it, a tail or a tie_in. `on` is
 * the surface it was laid on. Its turns lie on the fibers there, and below them
 * on the armature, or on the end of a wire that is bound there.
 */
function boundOnTop(tied: Tied, on: RadiusProfile, bunch: Pick<TailResult, "over" | "below" | "wrap">, geometry: ArmatureGeometry, materials: MaterialLibrary): Partial<Left> {
  const { below, top, core, ridge_mm } = tied;
  const isRaised = (i: number): boolean => bunch.over.radii_mm[i]! > on.radii_mm[i]!;
  const raised = (without: RadiusProfile, to: RadiusProfile): RadiusProfile => {
    const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => without[of].map((value, i) => (isRaised(i) ? to[of][i]! : value));
    return { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
  };
  const left = { surface: bunch.over, below: undersideAfter(below, on, bunch.below), top: raised(top, bunch.over), core: raised(core, bunch.below) };
  const isWire = below.radii_mm.map((radius_mm, i) => (radius_mm > on.radii_mm[i]! ? 1 : 0));
  if (!isWire.includes(1)) return left;
  // The turns go over it there, one thickness of the thread higher, and are lifted as far to either side of it as half a turn is wide.
  const [thick_mm, wide_mm] = threadOf(tied, materials);
  const last = isWire.length - 1;
  const beside = Math.ceil((wide_mm / 2 / geometry.tyingZone.length_mm) * last);
  const withWire = (surface: RadiusProfile): RadiusProfile => {
    const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array =>
      surface[of].map((value, i) => {
        const [reach, more_mm] = isRaised(i) ? [beside, thick_mm] : [0, 0];
        let most = value;
        for (let j = Math.max(0, i - reach); j <= Math.min(last, i + reach); j++) if (isWire[j]) most = Math.max(most, below[of][j]! + more_mm);
        return most;
      });
    return { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
  };
  return { ...left, surface: withWire(left.surface), below: withWire(left.below), ridge_mm: ridge_mm > 0 ? ridge_mm + thickens(bunch.wrap, thick_mm, highestIn(underHook(tied))) : 0 };
}

/** What a wire that is tied in under the hook leaves of it. Its turns go round, and where the wire is not they are one thickness of the thread, or two as far as a thread comes back over itself that is left at `threadTo`. */
function boundBelow(tied: Tied, { over }: WireTieInResult, threadTo: number | undefined, materials: MaterialLibrary): Pick<Left, "surface" | "below" | "top" | "core"> {
  const { surface, top, core } = tied;
  const [once_mm] = threadOf(tied, materials);
  const twiceTo = threadTo === undefined ? -1 : sampleAtOrAfter(threadTo, over.radii_mm.length - 1);
  const raised = (without: RadiusProfile): RadiusProfile => {
    const pick = (of: "radii_mm" | "cornerRadii_mm"): Float64Array => without[of].map((value, i) => (over.radii_mm[i]! > surface.radii_mm[i]! ? Math.min(over[of][i]!, value + (i <= twiceTo ? 2 : 1) * once_mm) : value));
    return { radii_mm: pick("radii_mm"), cornerRadii_mm: pick("cornerRadii_mm") };
  };
  return { surface: over, below: over, top: raised(top), core: raised(core) };
}

/** What the walls at the edges of a thread's turns go in to, where `on` is what those are wound over: that surface, and the turns that tie a body off where they lie lower than it says (tieoff.ts, inNotches). */
export const floorOf = (steps: readonly StepOutcome[], on: RadiusProfile): RadiusProfile =>
  inNotches(on, steps.flatMap((step) => (step.status === "built" && step.kind === "shell" && step.ties?.off ? [step.ties.off] : [])));

/** The fibers of an earlier step as the steps built so far have left them: as it wound them, or as the last one that pressed them did. Undefined for a step that is no body with fibers. */
export function fibersNow(steps: readonly StepOutcome[], step: number): FiberBundle | undefined {
  const body = steps[step];
  if (body?.status !== "built" || body.kind !== "shell") return undefined;
  return steps.reduce((now, outcome) => ("presses" in outcome ? (outcome.presses.find((pressed) => pressed.step === step)?.fibers ?? now) : now), body.shell.fibers);
}

/** The bunch a wing case folds, from the step it names, or the reason there is none to fold. */
function bunchOf(id: string, tied: StepOutcome | undefined, before: readonly StepOutcome[]): TieInResult {
  if (tied === undefined) throw new Error(`a wing case folds the fibers of an earlier tie_in, and no step before it has the id ${shown(id)}`);
  if (tied.step.op !== "tie_in") throw new Error(`a wing case folds the fibers of an earlier tie_in, and the step ${shown(id)} is a ${tied.step.op}`);
  if (tied.status === "built" && tied.kind === "wire_tie_in") throw new Error(`a wing case folds fibers, and the step ${shown(id)} ties in a wire`);
  if (tied.status !== "built" || tied.kind !== "tie_in") throw new Error(`the step ${shown(id)}, whose fibers it folds, was refused, so there are none`);
  const other = before.find((step) => step.status === "built" && step.kind === "wing_case" && step.step.op === "wing_case" && step.step.params.tieIn === id);
  if (other) throw new Error(`the fibers of the step ${shown(id)} are folded already, by the wing case ${shown(other.step.id)}`);
  if (tied.tieIn.pointing === "front" && !tied.tieIn.butts) {
    throw new Error(`the tips of ${shown(id)} point to the front and its butts are cut, so there is nothing to fold back over the body; give it a buttLength`);
  }
  return tied.tieIn;
}

/** The number of the tie_in whose free end a rib takes: of those before it that fit (rib.ts, takesFrom), the last one no other rib has taken. -1 where there is none. */
function freeWireFor(params: RibHelixParams, before: readonly StepOutcome[]): number {
  const taken = new Set(before.map((step) => (step.status === "built" && step.kind === "rib" ? step.takes : undefined)));
  for (let index = before.length - 1; index >= 0; index--) {
    const step = before[index]!;
    if (step.status === "built" && step.kind === "wire_tie_in" && !taken.has(index) && takesFrom(params, step.tieIn)) return index;
  }
  return -1;
}

/** The number of the tie_in whose fibers a body is wound with: of those before it that fit (hold.ts, takesBunch) and that no wing case names, the last one no other body has taken. -1 where there is none. */
function bunchFor(params: FiberWrapParams | HerlWrapParams, { steps, folded }: Tied): number {
  const taken = new Set(steps.map((step) => (step.status === "built" && step.kind === "shell" ? step.takes : undefined)));
  for (let index = steps.length - 1; index >= 0; index--) {
    const step = steps[index]!;
    if (step.status === "built" && step.kind === "tie_in" && !taken.has(index) && !folded.has(step.step.id) && takesBunch(params, step.tieIn)) return index;
  }
  return -1;
}

/** What a body is tied in on: the surface, how high it is on each side, and the coils that are wound there. */
const foundBy = ({ surface, top, below, ridge_mm, core, steps }: Tied): Found => ({
  surface,
  top,
  below,
  ridge_mm,
  flank: core,
  coils: steps.flatMap((step) => (step.status === "built" && step.kind === "wire" ? [step.wrap] : [])),
});

/** The diameter of a step's wire, or undefined where its material is not a wire with one. */
function wireDiameterOf(params: WireWrapParams, materials: MaterialLibrary): number | undefined {
  const material = materialOf(params.material, materials);
  if (material?.kind !== "wire") return undefined;
  const d = material.diameter_mm;
  return typeof d === "number" && Number.isFinite(d) && d > 0 ? d : undefined;
}

/** What becomes of a step that is refused, for this reason, after these moves. */
const refusal = (step: Step, reason: string, seated: readonly Seated[] = []): Made => {
  const { moved, afterSeating } = movesOf(seated);
  return { outcome: { status: "refused", step, reason: reason + afterSeating, ...moved } };
};

/** What becomes of a step that has no generator yet. */
const notBuilt = (step: Step): Made => ({ outcome: { status: "not_built", step } });

function placeBead(step: StepOf<"bead">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, keepOuts, beads } = tied;
  let placed: BeadResult;
  try {
    placed = bead(step.params, geometry, surface, seed, materials);
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  return {
    outcome: { status: "built", kind: "bead", step, bead: placed },
    ...goneRound(tied, placed.over),
    below: undersideAfter(below, surface, placed.over, true),
    keepOuts: [...keepOuts, { by: step.id, ...placed.keepOut }],
    beads: [...beads, { by: step.id, keepOut: placed.keepOut, span: placed.span, bore: placed.bore, holds: false, under: surface }],
  };
}

function wrapThread(step: StepOf<"thread_wrap">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { keepOuts, thread, beads } = tied;
  const placed = seatSpan(step.params, keepOuts);
  if (placed.refused !== undefined) return refusal(step, placed.refused, placed.seated);
  const material = materialOf(step.params.material, materials);
  const [thick_mm, layers] = [material?.kind === "thread" ? material.thickness_mm : 0, step.params.layers ?? 1];
  const { params, seated } = seatInHole(placed, beads, layers * thick_mm, geometry.tyingZone.length_mm);
  const isInHole = params !== placed.params;
  const on = isInHole ? eachSurface(tied, (of) => withBeadSamples(of, beads, ({ under }) => under)) : tied;
  /** Each pass lies on the ones before it, and so does the turn that leads to it. */
  const lies = ({ geometry: { positions, u }, totalTurns }: ThreadWrapResult): Lies => (k) => {
    const [y, z] = [positions[6 * k + 1]!, positions[6 * k + 2]!];
    const pass = Math.min(layers - 1, Math.floor((u[2 * k]! * totalTurns + 1) / ((totalTurns + 1) / layers)));
    return { inner_mm: Math.sqrt(y * y + z * z) - thick_mm, thread_mm: pass * thick_mm };
  };
  let wound: ReturnType<typeof woundRound<ThreadWrapResult>>;
  try {
    wound = woundRound(on, params.from, params.to, geometry, (bed) => threadWrap(params, geometry, bed, seed, materials), (bed) => surfaceAfterThread(params, geometry, bed, materials), 0, layers * thick_mm, lies);
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  const { wrap } = wound;
  // What it is wound on inside a bead is there for this step alone: outside it is still the sphere.
  const left = isInHole ? { ...wound.left, ...eachSurface({ ...tied, ...wound.left }, (of, name) => withBeadSamples(of, beads, () => tied[name])) } : wound.left;
  const start = thread === undefined ? threadStart(params, geometry, on.surface, materials, wrap) : undefined;
  return {
    outcome: { status: "built", kind: "thread", step, wrap, ...(start && { start }), ...movesOf(seated).moved },
    ...left,
    thread: wrap.material,
  };
}

function tieInTail(step: StepOf<"tail_tie_in">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, keepOuts, thread, hangs } = tied;
  if (tailWaits(step.params, geometry, surface, materials, thread)) return notBuilt(step);
  let tail: TailResult;
  try {
    const underBead = heldClear(tailBind(step.params, geometry, materials, thread), keepOuts);
    if (underBead !== undefined) throw new Error(underBead);
    tail = tailTieIn(step.params, geometry, surface, seed, materials, thread, hangs?.along_mm);
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  return { outcome: { status: "built", kind: "tail", step, tail }, ...boundOnTop(tied, surface, tail, geometry, materials) };
}

function tieInWire(step: StepOf<"tie_in">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, keepOuts, thread } = tied;
  if (wireTieInWaits(step.params, geometry, surface, materials, thread)) return notBuilt(step);
  let wire: WireTieInResult;
  try {
    const underBead = heldClear(wireTieInHold(step.params, geometry, materials, thread), keepOuts, step.params.pointing === "front" ? "from" : "to");
    if (underBead !== undefined) throw new Error(underBead);
    wire = wireTieIn(step.params, geometry, surface, below, seed, materials, thread, foundBy(tied));
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  return { outcome: { status: "built", kind: "wire_tie_in", step, tieIn: wire }, ...boundBelow(tied, wire, step.params.threadTo, materials) };
}

function tieInFibers(step: StepOf<"tie_in">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { top, keepOuts, thread } = tied;
  if (tieInWaits(step.params, geometry, top, materials, thread)) return notBuilt(step);
  if (step.params.buttLength) return tieInWaist(step, tied, seed, geometry, materials);
  let bunch: TieInResult;
  try {
    const underBead = heldClear(tieInHold(step.params, geometry, top, materials, thread), keepOuts, step.params.pointing === "front" ? "from" : "to");
    if (underBead !== undefined) throw new Error(underBead);
    bunch = tieIn(step.params, geometry, top, seed, materials, thread, underHook(tied));
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  return { outcome: { status: "built", kind: "tie_in", step, tieIn: bunch }, ...boundOnTop(tied, top, bunch, geometry, materials) };
}

/** A bunch that is bound by its middle, and is moved to leave room for later turns behind a bead (waist.ts). */
function tieInWaist(step: StepOf<"tie_in">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { top, keepOuts, thread } = tied;
  let seated: readonly Seated[] = [];
  let bunch: TieInResult;
  try {
    const room = (ROOM_WIDTHS * pinningWidth(thread, materials, "fibers are tied in")) / geometry.tyingZone.length_mm;
    const placed = seatWaist(step.params, room, keepOuts);
    seated = placed.seated;
    const underBead = heldClear(waistHold(placed.params, geometry, materials, thread), keepOuts, "from");
    if (underBead !== undefined) throw new Error(underBead);
    bunch = waistTieIn(placed.params, geometry, top, seed, materials, thread, tied.hangs?.along_mm, underHook(tied));
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  return { outcome: { status: "built", kind: "tie_in", step, tieIn: bunch, ...movesOf(seated).moved }, ...boundOnTop(tied, top, bunch, geometry, materials) };
}

function foldWingCase(step: StepOf<"wing_case">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, keepOuts, thread, steps } = tied;
  const { tieIn: id } = step.params;
  const at = steps.findIndex((earlier) => earlier.step.id === id);
  const named = steps[at];
  if (named?.status === "not_built" && named.step.op === "tie_in") return notBuilt(step);
  const { params, seated, refused } = seatSpan(step.params, keepOuts);
  let folded: WingCaseResult;
  try {
    const bunch = bunchOf(id, named, steps);
    if (refused !== undefined) throw new Error(refused);
    const { butts } = bunch;
    folded = butts ? wingFromButts(params, geometry, surface, seed, materials, thread, { ...bunch, butts }) : wingCase(params, geometry, surface, seed, materials, thread, bunch);
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  const presses = steps.flatMap((earlier, index) => {
    if (index < at || earlier.status !== "built" || earlier.kind !== "shell" || !earlier.shell.fibers) return [];
    return [{ step: index, fibers: pressedUnder(folded, earlier.shell.fibers, WING_DONE) }];
  });
  return {
    outcome: { status: "built", kind: "wing_case", step, wingCase: folded, folds: at, presses, ...movesOf(seated).moved },
    ...goneRound(tied, folded.over),
    below: undersideAfter(below, surface, folded.over, true),
  };
}

/** Where the turns lie that tie off what was wound so far: a body's, past its end or in a notch on its last turns, and a rib's. */
const tiedOffAt = (steps: readonly StepOutcome[]): readonly WhipFinishResult["span"][] =>
  steps.flatMap((step) => {
    if (step.status !== "built") return [];
    const off = step.kind === "rib" ? step.off : step.kind === "shell" ? step.ties?.off : undefined;
    return off ? [off.wrap.span] : [];
  });

function windRib(step: StepOf<"rib_helix">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, ridge_mm, keepOuts, steps, thread } = tied;
  if (ribWaits(step.params, surface, materials)) return notBuilt(step);
  const { params, seated, refused } = seatSpan(step.params, keepOuts);
  if (refused !== undefined) return refusal(step, refused, seated);
  const takes = freeWireFor(params, steps);
  let rib: RibResult;
  let off: RibTie | undefined;
  try {
    const wire = steps[takes];
    const material = materialOf(params.material, materials);
    const stands_mm = material?.kind === "wire" ? (1 - (params.embed ?? DEFAULT_EMBED)) * material.diameter_mm : 0;
    // Nothing here refuses a rib: what has no room for a tie-off has none.
    const band = ribBandAt(params, geometry, surface, stands_mm, materials, thread, keepOuts, tiedOffAt(steps));
    rib = ribHelix(params, geometry, surface, seed, materials, wire?.status === "built" && wire.kind === "wire_tie_in" ? wire.tieIn : undefined, band);
    off = band && tiedOver(band, rib, materials);
    if (off) rib = { ...rib, over: off.over };
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  const [front, rear] = [Math.min(rib.span.from, off?.wrap.span.from ?? 1), Math.max(rib.span.to, off?.wrap.span.to ?? 0)];
  const presses = steps.flatMap((earlier, index) => {
    if (earlier.status !== "built" || earlier.kind !== "shell" || !earlier.shell.fibers) return [];
    const { span, fibers } = earlier.shell;
    if (!(span.from < rear && span.to > front)) return [];
    const caught = caughtUnder(rib, fibers, RIB_DONE);
    return [{ step: index, fibers: off ? pressedByTurns(off.wrap, caught, off.wrap.turns) : caught }];
  });
  return {
    outcome: { status: "built", kind: "rib", step, rib, ...(off && { off }), ...(takes >= 0 && { takes }), presses, ...movesOf(seated).moved },
    ...goneRound(tied, off?.top ?? rib.over),
    surface: rib.over,
    below: undersideAfter(below, surface, rib.over, true),
    ...(off && { ridge_mm: Math.max(ridge_mm, rib.motion.wire_mm + threadOf(tied, materials)[0]) }),
  };
}

/** How far from the axis a body is drawn near its start, at a station: its outline, rounded off there (front.ts), and what it is wound on where it is not. */
function drawnStart({ from, to, turns }: FiberWrapParams | HerlWrapParams, geometry: ArmatureGeometry, surface: RadiusProfile, outlineAt: (station: number) => number): (station: number) => number {
  const pitch_mm = (Math.abs(to - from) * geometry.tyingZone.length_mm) / turns;
  return (station) => {
    const rest_mm = profileRadiusAt(surface, station);
    const inside = Math.min(Math.max(from, to), Math.max(Math.min(from, to), station));
    return rest_mm + (outlineAt(inside) - rest_mm) * roundedEnd((Math.abs(station - from) * geometry.tyingZone.length_mm) / pitch_mm);
  };
}

/** What the tips of a bunch that is bound by its middle keep the steps after it out of: all in front of where they leave, until a wing case folds the bunch. */
const tipsInFront = (steps: readonly StepOutcome[]): readonly KeepOut[] => {
  const folded = new Set(steps.map((step) => (step.status === "built" && step.kind === "wing_case" ? step.folds : undefined)));
  return steps.flatMap((step, index) => (step.status === "built" && step.kind === "tie_in" && step.tieIn.butts && !folded.has(index) ? [{ by: step.step.id, front: null, rear: step.tieIn.station, tips: true }] : []));
};

function windBody(step: StepOf<"fiber_wrap"> | StepOf<"herl_wrap">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, core, thread, keepOuts } = tied;
  const { params, seated, refused } = seatSpan(step.params, keepOuts);
  if (refused !== undefined) return refusal(step, refused, seated);
  // Nothing here refuses a body: what has no room for a tie-in or a tie-off has none.
  const takes = bunchFor(params, tied);
  // Herls that are twisted up with a loop of the thread are bound for it (hold.ts, G6), and their free end has the loop (strand.ts, L9).
  const rope = thread !== undefined && "twistWithThread" in params && params.twistWithThread === true;
  let hold: Hold | undefined;
  const tieItIn: FloorOf | undefined =
    thread === undefined || takes >= 0
      ? undefined
      : (outlineAt, band) => {
          hold = holdAt(params, geometry, foundBy(tied), drawnStart(params, geometry, surface, outlineAt), band, seed, materials, thread, tied.hangs?.along_mm, rope);
          return hold?.wrap.over ?? surface;
        };
  let shell: ShellResult;
  try {
    const grow = step.op === "fiber_wrap" ? fiberWrap : herlWrap;
    shell = grow(params, geometry, surface, seed, materials, tieItIn);
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  const wound = shell.fibers;
  const off = thread === undefined ? undefined : tieOffAt(params, geometry, shell, shell.band.radius_mm, materials, thread, keepOuts);
  if (off && wound) shell = { ...shell, over: off.over, fibers: pressedByTurns(off.wrap, wound, off.wrap.turns) };
  const strand = hold && strandOf(shell, params, geometry, hold, off, seed, materials[params.material]!, keepOuts, rope ? cordRadius(...threadOf(tied, materials)) : undefined);
  const ties: BodyTies = { ...(hold && { hold }), ...(off && { off }), ...(strand && { strand }) };
  return {
    outcome: { status: "built", kind: "shell", step, shell, core: hold?.core ?? core, ...((hold || off) && { ties }), ...(off && { wound }), ...(takes >= 0 && { takes }), ...movesOf(seated).moved },
    ...goneRound(tied, shell.over, shell.span),
    below: undersideAfter(below, surface, shell.over, shell.span),
  };
}

function windWire(step: StepOf<"wire_wrap">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, beads, keepOuts } = tied;
  // A coil may go into a bead, but behind the tips of a bunch it ends as any other step does.
  const behind = seatSpan(step.params, keepOuts.filter(({ tips }) => tips));
  if (behind.refused !== undefined) return refusal(step, behind.refused, behind.seated);
  // The surface inside the beads: where a bead is, what the bead was put on.
  const inside = beads.length > 0 ? withBeadSamples(surface, beads, (placed) => placed.under) : surface;
  const diameter_mm = wireDiameterOf(step.params, materials);
  const slid: SeatedSpan<WireWrapParams> = diameter_mm === undefined ? { params: behind.params, seated: [] } : seatSlidSpan(behind.params, beads, inside, diameter_mm, geometry.tyingZone.length_mm);
  const { params, refused } = slid;
  const seated = [...behind.seated, ...slid.seated];
  if (refused !== undefined) return refusal(step, refused, seated);
  let wrap: WireWrapResult;
  try {
    wrap = wireWrap(params, geometry, inside, seed, materials);
  } catch (error) {
    return refusal(step, reasonOf(error), seated);
  }
  const push_mm = pushOf(wrap.span, seated, beads, inside, geometry.tyingZone.length_mm);
  // The coil's surface, with each bead's own samples still the sphere. The coil lies on one side of each bead or ends
  // inside it, so past the far rim, as far as the keep-out's edge there, the surface keeps what it held too.
  const sphere = beads.map((placed) => {
    const fromRear = Math.max(params.from, params.to) > placed.span.to;
    const { front, rear } = placed.keepOut;
    return { ...placed, span: fromRear ? { from: front ?? 0, to: placed.span.to } : { from: placed.span.from, to: rear ?? 1 } };
  });
  const over = beads.length > 0 ? withBeadSamples(wrap.over, sphere, () => surface) : wrap.over;
  const entered = new Set(seated.filter((move) => move.against === "bore").map((move) => move.by));
  return {
    outcome: { status: "built", kind: "wire", step, wrap, push_mm, ...movesOf(seated).moved },
    ...goneRound(tied, over),
    below: undersideAfter(below, surface, over, true),
    beads: entered.size > 0 ? beads.map((placed) => (entered.has(placed.by) ? { ...placed, holds: true, coil: wrap.span, under: withBeadSamples(placed.under, [placed], () => wrap.over) } : placed)) : beads,
  };
}

function finishWithWhip(step: StepOf<"whip_finish">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, keepOuts, thread, steps } = tied;
  let wound: ReturnType<typeof woundRound<WhipFinishResult>>;
  let seated: readonly Seated[];
  let holds = -1;
  try {
    const place = whipPlace(step.params, geometry, materials, thread, surface.radii_mm.length, keepOuts);
    seated = place.seated;
    const band_mm = [place.from * geometry.tyingZone.length_mm, place.to * geometry.tyingZone.length_mm] as const;
    steps.forEach((earlier, index) => {
      const under = earlier.status === "built" && earlier.kind === "wing_case" && isHeldBy(earlier.wingCase, band_mm);
      // One that other turns hold already lies under those.
      if (under && !steps.some((other) => other.status === "built" && other.kind === "whip" && other.holds === index)) holds = index;
    });
    const held = steps[holds];
    const wing = held?.status === "built" && held.kind === "wing_case" ? held.wingCase : undefined;
    const legs_mm = wing ? legsUnder_mm(wing) : 0;
    const material = materialOf(step.params.material ?? thread ?? "", materials);
    const wind = (on: RadiusProfile): WhipFinishResult => whipFinish(step.params, geometry, on, seed, materials, thread, place, legs_mm, floorOf(steps, wing ? floorUnder(wing) : on));
    wound = woundRound(tied, place.from, place.to, geometry, wind, (on) => wind(on).over, 1, material?.kind === "thread" ? material.thickness_mm : 0, ({ level_mm }) => () => ({ inner_mm: level_mm + legs_mm, thread_mm: 0 }));
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  const { wrap: whip, left } = wound;
  const presses = steps.flatMap((_, index) => {
    const fibers = fibersNow(steps, index);
    const pressed = fibers && pressedByTurns(whip, fibers, whip.turns);
    return pressed === undefined || pressed === fibers ? [] : [{ step: index, fibers: pressed }];
  });
  return {
    outcome: { status: "built", kind: "whip", step, whip, ...(holds >= 0 && { holds }), presses, ...movesOf(seated).moved },
    ...left,
    thread: whip.material,
  };
}

/** The turns a head cement is put on, from the step it names, or the reason there are none. */
function turnsOf(id: string, named: StepOutcome | undefined): WhipFinishResult {
  if (named === undefined) throw new Error(`head cement goes on an earlier whip_finish, and no step before it has the id ${shown(id)}`);
  if (named.step.op !== "whip_finish") throw new Error(`head cement goes on an earlier whip_finish, and the step ${shown(id)} is a ${named.step.op}`);
  if (named.status !== "built" || named.kind !== "whip") throw new Error(`the step ${shown(id)}, on whose turns it goes, was refused, so there are none`);
  return named.whip;
}

function putCement(step: StepOf<"head_cement">, tied: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  const { surface, below, steps } = tied;
  const on = steps.findIndex((earlier) => earlier.step.id === step.params.on);
  let cement: CementResult;
  try {
    cement = headCement(step.params, geometry, surface, seed, materials, turnsOf(step.params.on, steps[on]));
  } catch (error) {
    return refusal(step, reasonOf(error));
  }
  return {
    outcome: { status: "built", kind: "cement", step, cement, on },
    ...goneRound(tied, cement.over),
    below: undersideAfter(below, surface, cement.over),
  };
}

/** What one step makes of the fly as far as it is tied. */
function make(step: Step, found: Tied, seed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Made {
  // A wing case is tied down in front of the tips of the bunch it folds, and a bead goes on where there is room. Everything else stays behind them.
  const tips = step.op === "wing_case" || step.op === "bead" ? [] : tipsInFront(found.steps);
  const tied = tips.length > 0 ? { ...found, keepOuts: [...found.keepOuts, ...tips] } : found;
  switch (step.op) {
    case "bead":
      return placeBead(step, tied, seed, geometry, materials);
    case "thread_wrap":
      return wrapThread(step, tied, seed, geometry, materials);
    case "wire_wrap":
      return windWire(step, tied, seed, geometry, materials);
    case "tail_tie_in":
      return tieInTail(step, tied, seed, geometry, materials);
    case "tie_in":
      return (materialOf(step.params.material, materials)?.kind === "wire" ? tieInWire : tieInFibers)(step, tied, seed, geometry, materials);
    case "fiber_wrap":
    case "herl_wrap":
      return windBody(step, tied, seed, geometry, materials);
    case "rib_helix":
      return windRib(step, tied, seed, geometry, materials);
    case "wing_case":
      return foldWingCase(step, tied, seed, geometry, materials);
    case "whip_finish":
      return finishWithWhip(step, tied, seed, geometry, materials);
    case "head_cement":
      return putCement(step, tied, seed, geometry, materials);
    default:
      return notBuilt(step);
  }
}

/** The outcome of a step that the thread was taken to first. */
const withWay = (outcome: StepOutcome, ahead: ThreadWrapResult): StepOutcome =>
  outcome.status !== "built" || outcome.kind === "bead" || outcome.kind === "wire" || outcome.kind === "cement" ? outcome : { ...outcome, ahead };

/** The fly with one more step tied. `patternSeed` is the pattern's own. */
function nextStep(tied: Tied, step: Step, patternSeed: number, geometry: ArmatureGeometry, materials: MaterialLibrary): Tied {
  const { outcome, ...changed } = make(step, tied, stepSeed(patternSeed, step.id), geometry, materials);
  const ahead = tied.hangs && wayAhead(outcome, tied.hangs, foundBy(tied), geometry, materials, tied.keepOuts);
  return { ...tied, ...changed, hangs: hangsAfter(outcome, tied.hangs), steps: [...tied.steps, ahead ? withWay(outcome, ahead) : outcome] };
}

/** The ids the wing cases of a pattern name. */
const foldedIn = (steps: readonly Step[]): ReadonlySet<string> => new Set(steps.flatMap((step) => (step.op === "wing_case" ? [step.params.tieIn] : [])));

/** What the first step finds: the bare armature, and no thread in hand. */
function bare(geometry: ArmatureGeometry): Left {
  const surface = bareRadiusProfile(geometry);
  return { surface, below: surface, top: surface, ridge_mm: 0, core: surface, keepOuts: [], beads: [], thread: undefined, hangs: undefined };
}

/**
 * What a step is built from, as it is compared: all of it but its text, written
 * out. For a body, the bunches of its material that a wing case names come with
 * it: it may not take one of those, and the wing case may be a later step.
 */
function writtenStep({ text: _text, ...step }: Step, steps: readonly Step[], folded: ReadonlySet<string>): string {
  if (step.op !== "fiber_wrap" && step.op !== "herl_wrap") return written(step);
  const { material } = step.params;
  const leaves = steps.flatMap((other) => (other.op === "tie_in" && other.params.material === material && folded.has(other.id) ? [` leaves ${written(other.id)}`] : []));
  return written(step) + leaves.join("");
}

/**
 * Builds a pattern's steps in order on its armature. `geometry` is the
 * armature the pattern is tied on, as buildArmature makes it, and `materials`
 * the library its steps' materials are looked up in. The pattern is read, not
 * checked: give it one the schema has accepted.
 */
export function stackSteps(pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  return build(undefined, pattern, geometry, materials);
}

/**
 * What stackSteps gives for a pattern, its armature and its materials, built
 * from the first step that differs from an earlier build's. `before` is any
 * build of this package, of this pattern as it was, of another one, or one
 * that restack gave. It is not changed, and shares with the new one what was
 * not built again (the header, BUILDING ONLY FROM A CHANGE ON).
 */
export function restack(before: SteppedPattern, pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  return build(before, pattern, geometry, materials);
}

function build(before: SteppedPattern | undefined, pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  const given = written([pattern.seed, geometry, materials]);
  const folded = foldedIn(pattern.steps);
  const from = pattern.steps.map((step) => writtenStep(step, pattern.steps, folded));
  const earlier = before?.kept.given === given ? before.kept.steps : [];
  const differs = from.findIndex((step, index) => step !== earlier[index]?.from);
  const kept = earlier.slice(0, differs < 0 ? from.length : differs);
  const outcomes = (before?.steps ?? []).slice(0, kept.length).map((outcome, index) => {
    const step = pattern.steps[index]!;
    return outcome.step === step ? outcome : { ...outcome, step };
  });
  let tied: Tied = { ...(kept.at(-1)?.left ?? bare(geometry)), steps: outcomes, folded };
  for (let index = kept.length; index < from.length; index++) {
    tied = nextStep(tied, pattern.steps[index]!, pattern.seed, geometry, materials);
    const { steps: _steps, folded: _folded, ...left } = tied;
    kept.push({ from: from[index]!, left });
  }
  return { steps: tied.steps, surface: tied.surface, keepOuts: tied.keepOuts, kept: { given, steps: kept } };
}
