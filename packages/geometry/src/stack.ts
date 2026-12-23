/**
 * The step runner: a pattern's steps built one on another, in order, starting
 * from the bare armature (docs/ARCHITECTURE.md, section 5).
 *
 * Each step that an operation generator exists for is built on the surface
 * the steps before it left, and the surface it leaves is what the next step
 * is built on. Ten operations have a generator so far: bead, thread_wrap,
 * wire_wrap, tail_tie_in, tie_in, fiber_wrap, herl_wrap, rib_helix, wing_case
 * and whip_finish. Every other step is reported as not built yet and leaves the
 * surface as it was, so a step after it lies where it would without it. A step
 * its generator refuses is reported with the generator's reason and also
 * leaves the surface as it was.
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
 * not moved. The thorax ends at station 0.1, under the bead, and is moved to
 * end behind it.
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
 * tailWaits).
 *
 * A tie_in of fibers is treated in all of that as a tail is, and so is one of
 * wire, which has a generator and a kind of outcome of its own (wiretie.ts). A
 * tie_in of tinsel, herl, hackle or hair has no generator yet, and neither has
 * one on a surface that is not round (tiein.ts, tieInWaits; wiretie.ts,
 * wireTieInWaits).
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
 * thread by about the thickness of the bunch. No other generator is given this
 * profile, and no result holds it.
 *
 * A rib_helix takes the free end of the wire an earlier tie_in left standing:
 * the last one of the same wire that was tied in where the rib starts and
 * points away from where it goes, and that no other rib has taken (rib.ts,
 * takesFrom). It is given that tie_in's result, and its outcome says in `takes`
 * whose the end was. A rib without one is wound all the same: its wire starts
 * inside the body. It is wound over the bodies its span crosses, and their
 * fibers lie down by the wire: those are on its outcome, as `presses`, as a
 * wing case's are, and are made from the fibers as they were wound. A rib of
 * tinsel, and one on a surface that is not round, have no generator yet
 * (rib.ts, ribWaits).
 *
 * A wing_case folds the fibers of an earlier tie_in, which its `tieIn` names.
 * Like a rib, it is given what another step made: the tie_in's own result.
 * - A wing case whose tie_in is not built is not built either. One whose
 *   `tieIn` is no step before it, or no tie_in, or was refused, or whose
 *   fibers another wing case has already folded, is refused.
 * - From then on the fibers are the wing case's. The tie_in's outcome keeps
 *   them as they were tied in, and the wing case's says in `folds` whose they
 *   were, so that a player can draw them once.
 * - The case lies on the bodies wound since the bunch was tied in, and presses
 *   their fibers down. A step's own result does not change after it: the
 *   pressed fibers are on the wing case's outcome, as `presses`. They are made
 *   from the fibers as they were wound. So a second wing case over the same
 *   body does not know what the first one pressed, nor what a rib did, and the
 *   app draws the body as the first left it. No pattern in the library has two
 *   over one body.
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
 *   step before had left them (fibersNow), so what a rib or a wing case pressed
 *   stays pressed.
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
 * A thread_wrap after a coil is built as before: on the current surface,
 * seated against the keep-outs. It lies on the coil where the coil is.
 *
 * Each generator is given its own step's seed, made from the pattern's seed
 * and the step's id and nothing else (seed.ts, stepSeed). So a change to one
 * step does not reshuffle the fibers of another.
 *
 * Nothing is kept between calls. Building only the steps after an edit waits
 * for the designer.
 */
import type { MaterialLibrary, Pattern, Step } from "@hnyta/schema";
import { bareRadiusProfile } from "./armature";
import { bead, type BeadResult } from "./bead";
import { materialOf } from "./bind";
import type { FiberBundle } from "./fibers";
import { caughtUnder, RIB_DONE, ribHelix, ribWaits, takesFrom, type RibHelixParams, type RibResult } from "./rib";
import { stepSeed } from "./seed";
import { heldClear, pushOf, seatedShown, seatSlidSpan, seatSpan, type BeadRoom, type KeepOut, type Seated, type SeatedSpan } from "./seating";
import { fiberWrap, herlWrap, type ShellResult } from "./shell";
import { shown } from "./shown";
import { sampleAtOrAfter, sampleAtOrBefore } from "./surface";
import { tailBind, tailTieIn, tailWaits, type TailResult } from "./tail";
import { threadStart, type ThreadEnd } from "./threadend";
import { tieIn, tieInHold, tieInWaits, type TieInResult } from "./tiein";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { pressedByTurns, whipFinish, whipPlace, type WhipFinishResult } from "./whip";
import { isHeldBy, legsUnder_mm, pressedUnder, WING_DONE, wingCase, type WingCaseResult } from "./wingcase";
import { wireWrap, type WireWrapParams, type WireWrapResult } from "./wire";
import { wireTieIn, wireTieInHold, wireTieInWaits, type WireTieInResult } from "./wiretie";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What became of one step. */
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
   * Built, a fiber_wrap or a herl_wrap step: the shell it grew. `seated` lists
   * what was moved to rest the step against a bead, and is absent when nothing
   * was.
   */
  | { readonly status: "built"; readonly kind: "shell"; readonly step: Step; readonly shell: ShellResult; readonly seated?: readonly Seated[] }
  /** Built, a tail_tie_in step: the fibers it tied in and the turns that pin them. */
  | { readonly status: "built"; readonly kind: "tail"; readonly step: Step; readonly tail: TailResult }
  /** Built, a tie_in step of fibers: the bunch it tied in and the turns that pin them. */
  | { readonly status: "built"; readonly kind: "tie_in"; readonly step: Step; readonly tieIn: TieInResult }
  /** Built, a tie_in step of a wire: the wire, its tag bound under the hook and its free end, and the turns that bind it. */
  | { readonly status: "built"; readonly kind: "wire_tie_in"; readonly step: Step; readonly tieIn: WireTieInResult }
  /**
   * Built, a rib_helix step: the rib it wound. `takes` is the number, among the
   * pattern's steps, of the tie_in whose free end it took, and is absent when
   * it took none: from here on that end is this step's, and a player draws it
   * once. `presses` holds the fibers of each step before it that it is wound
   * over, laid down beside the wire or caught under it, with the number of that
   * step. Their own outcome keeps them as they were wound. `seated` lists what
   * was moved to rest the step against a bead, and is absent when nothing was.
   */
  | {
      readonly status: "built";
      readonly kind: "rib";
      readonly step: Step;
      readonly rib: RibResult;
      readonly takes?: number;
      readonly presses: readonly PressedFibers[];
      readonly seated?: readonly Seated[];
    }
  /**
   * Built, a wing_case step: the bunch folded over, the collar that ties it
   * down and the legs. `folds` is the number, among the pattern's steps, of
   * the tie_in whose fibers it took: from here on they are this step's, and a
   * player draws them once. `presses` holds the fibers of each step built
   * between the two whose fibers lie under the case, pressed down by it, with
   * the number of that step. Their own outcome keeps them as they were wound.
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
    }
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

/** An earlier step's fibers, as a later one has pressed them down: a wing case or a rib. */
export interface PressedFibers {
  /** The number of that step, among the pattern's steps. */
  readonly step: number;
  /** All its fibers, in the order they had, those under the case or by the wire lowered. */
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
}

/** A built bead as the runner keeps it: what a slid span meets, and the surface the bead was put on. */
interface BuiltBead extends BeadRoom {
  readonly under: RadiusProfile;
}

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

/** The diameter of a step's wire, or undefined where its material is not a wire with one. */
function wireDiameterOf(params: WireWrapParams, materials: MaterialLibrary): number | undefined {
  const id = params.material;
  const material = Object.prototype.hasOwnProperty.call(materials, id) ? materials[id] : undefined;
  if (material?.kind !== "wire") return undefined;
  const d = material.diameter_mm;
  return typeof d === "number" && Number.isFinite(d) && d > 0 ? d : undefined;
}

/**
 * Builds a pattern's steps in order on its armature. `geometry` is the
 * armature the pattern is tied on, as buildArmature makes it, and `materials`
 * the library its steps' materials are looked up in. The pattern is read, not
 * checked: give it one the schema has accepted.
 */
export function stackSteps(pattern: Pick<Pattern, "seed" | "steps">, geometry: ArmatureGeometry, materials: MaterialLibrary): SteppedPattern {
  let surface = bareRadiusProfile(geometry);
  /** The same surface as it really is under the hook, where a bunch that is tied in on top does not reach. */
  let below = surface;
  const steps: StepOutcome[] = [];
  const keepOuts: KeepOut[] = [];
  let beads: readonly BuiltBead[] = [];
  /** The thread the tier has in hand: the material of the last thread_wrap built. */
  let thread: string | undefined;
  for (const step of pattern.steps) {
    const seed = stepSeed(pattern.seed, step.id);
    if (step.op === "bead") {
      let placed: BeadResult;
      try {
        placed = bead(step.params, geometry, surface, seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      steps.push({ status: "built", kind: "bead", step, bead: placed });
      beads = [...beads, { by: step.id, keepOut: placed.keepOut, span: placed.span, bore: placed.bore, holds: false, under: surface }];
      below = undersideAfter(below, surface, placed.over, true);
      surface = placed.over;
      keepOuts.push({ by: step.id, ...placed.keepOut });
      continue;
    }
    if (step.op === "thread_wrap") {
      const { params, seated, refused } = seatSpan(step.params, keepOuts);
      const { moved, afterSeating } = movesOf(seated);
      if (refused !== undefined) {
        steps.push({ status: "refused", step, reason: refused + afterSeating, ...moved });
        continue;
      }
      let wrap: ThreadWrapResult;
      try {
        wrap = threadWrap(params, geometry, surface, seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      const start = thread === undefined ? threadStart(params, geometry, surface, materials, wrap) : undefined;
      steps.push({ status: "built", kind: "thread", step, wrap, ...(start && { start }), ...moved });
      below = undersideAfter(below, surface, wrap.over);
      surface = wrap.over;
      thread = wrap.material;
      continue;
    }
    if (step.op === "tail_tie_in") {
      if (tailWaits(step.params, geometry, surface, materials, thread)) {
        steps.push({ status: "not_built", step });
        continue;
      }
      let tail: TailResult;
      try {
        const underBead = heldClear(tailBind(step.params, geometry, materials, thread), keepOuts);
        if (underBead !== undefined) throw new Error(underBead);
        tail = tailTieIn(step.params, geometry, surface, seed, materials, thread);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      steps.push({ status: "built", kind: "tail", step, tail });
      below = undersideAfter(below, surface, tail.below);
      surface = tail.over;
      continue;
    }
    if (step.op === "tie_in" && materialOf(step.params.material, materials)?.kind === "wire") {
      if (wireTieInWaits(step.params, geometry, surface, materials, thread)) {
        steps.push({ status: "not_built", step });
        continue;
      }
      let wire: WireTieInResult;
      try {
        const underBead = heldClear(wireTieInHold(step.params, geometry, materials, thread), keepOuts, step.params.pointing === "front" ? "from" : "to");
        if (underBead !== undefined) throw new Error(underBead);
        wire = wireTieIn(step.params, geometry, surface, below, seed, materials, thread);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      steps.push({ status: "built", kind: "wire_tie_in", step, tieIn: wire });
      // The wire is under the hook, and its thread goes round.
      surface = wire.over;
      below = wire.over;
      continue;
    }
    if (step.op === "tie_in") {
      if (tieInWaits(step.params, geometry, surface, materials, thread)) {
        steps.push({ status: "not_built", step });
        continue;
      }
      let bunch: TieInResult;
      try {
        const underBead = heldClear(tieInHold(step.params, geometry, surface, materials, thread), keepOuts, step.params.pointing === "front" ? "from" : "to");
        if (underBead !== undefined) throw new Error(underBead);
        bunch = tieIn(step.params, geometry, surface, seed, materials, thread);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      steps.push({ status: "built", kind: "tie_in", step, tieIn: bunch });
      below = undersideAfter(below, surface, bunch.below);
      surface = bunch.over;
      continue;
    }
    if (step.op === "wing_case") {
      const { tieIn: id } = step.params;
      const at = steps.findIndex((earlier) => earlier.step.id === id);
      const tied = steps[at];
      if (tied?.status === "not_built" && tied.step.op === "tie_in") {
        steps.push({ status: "not_built", step });
        continue;
      }
      const { params, seated, refused } = seatSpan(step.params, keepOuts);
      const { moved, afterSeating } = movesOf(seated);
      let folded: WingCaseResult;
      let bunch: TieInResult;
      try {
        bunch = bunchOf(id, tied, steps);
        if (refused !== undefined) throw new Error(refused);
        folded = wingCase(params, geometry, surface, seed, materials, thread, bunch);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      const presses = steps.flatMap((earlier, index) => {
        if (index < at || earlier.status !== "built" || earlier.kind !== "shell" || !earlier.shell.fibers) return [];
        return [{ step: index, fibers: pressedUnder(folded, earlier.shell.fibers, WING_DONE) }];
      });
      steps.push({ status: "built", kind: "wing_case", step, wingCase: folded, folds: at, presses, ...moved });
      below = undersideAfter(below, surface, folded.over, true);
      surface = folded.over;
      continue;
    }
    if (step.op === "rib_helix") {
      if (ribWaits(step.params, surface, materials)) {
        steps.push({ status: "not_built", step });
        continue;
      }
      const { params, seated, refused } = seatSpan(step.params, keepOuts);
      const { moved, afterSeating } = movesOf(seated);
      if (refused !== undefined) {
        steps.push({ status: "refused", step, reason: refused + afterSeating, ...moved });
        continue;
      }
      const takes = freeWireFor(params, steps);
      let rib: RibResult;
      try {
        const tied = steps[takes];
        rib = ribHelix(params, geometry, surface, seed, materials, tied?.status === "built" && tied.kind === "wire_tie_in" ? tied.tieIn : undefined);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      const presses = steps.flatMap((earlier, index) => {
        if (earlier.status !== "built" || earlier.kind !== "shell" || !earlier.shell.fibers) return [];
        const { span, fibers } = earlier.shell;
        return span.from < rib.span.to && span.to > rib.span.from ? [{ step: index, fibers: caughtUnder(rib, fibers, RIB_DONE) }] : [];
      });
      steps.push({ status: "built", kind: "rib", step, rib, ...(takes >= 0 && { takes }), presses, ...moved });
      below = undersideAfter(below, surface, rib.over, true);
      surface = rib.over;
      continue;
    }
    if (step.op === "fiber_wrap" || step.op === "herl_wrap") {
      const { params, seated, refused } = seatSpan(step.params, keepOuts);
      const { moved, afterSeating } = movesOf(seated);
      if (refused !== undefined) {
        steps.push({ status: "refused", step, reason: refused + afterSeating, ...moved });
        continue;
      }
      let shell: ShellResult;
      try {
        const grow = step.op === "fiber_wrap" ? fiberWrap : herlWrap;
        shell = grow(params, geometry, surface, seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      steps.push({ status: "built", kind: "shell", step, shell, ...moved });
      below = undersideAfter(below, surface, shell.over, shell.span);
      surface = shell.over;
      continue;
    }
    if (step.op === "wire_wrap") {
      // The surface inside the beads: where a bead is, what the bead was put on.
      const before = surface;
      const inside = beads.length > 0 ? withBeadSamples(before, beads, (placed) => placed.under) : before;
      const diameter_mm = wireDiameterOf(step.params, materials);
      const unseated: SeatedSpan<WireWrapParams> = { params: step.params, seated: [] };
      const { params, seated, refused } = diameter_mm === undefined ? unseated : seatSlidSpan(step.params, beads, inside, diameter_mm, geometry.tyingZone.length_mm);
      const { moved, afterSeating } = movesOf(seated);
      if (refused !== undefined) {
        steps.push({ status: "refused", step, reason: refused + afterSeating, ...moved });
        continue;
      }
      let wrap: WireWrapResult;
      try {
        wrap = wireWrap(params, geometry, inside, seed, materials);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) + afterSeating, ...moved });
        continue;
      }
      const push_mm = pushOf(wrap.span, seated, beads, inside, geometry.tyingZone.length_mm);
      steps.push({ status: "built", kind: "wire", step, wrap, push_mm, ...moved });
      // The coil's surface, with each bead's own samples still the sphere. The coil lies on one side of each bead or ends
      // inside it, so past the far rim, as far as the keep-out's edge there, the surface keeps what it held too.
      const kept = beads.map((placed) => {
        const fromRear = Math.max(params.from, params.to) > placed.span.to;
        const { front, rear } = placed.keepOut;
        return { ...placed, span: fromRear ? { from: front ?? 0, to: placed.span.to } : { from: placed.span.from, to: rear ?? 1 } };
      });
      surface = beads.length > 0 ? withBeadSamples(wrap.over, kept, () => before) : wrap.over;
      below = undersideAfter(below, before, surface, true);
      const entered = new Set(seated.filter((move) => move.against === "bore").map((move) => move.by));
      if (entered.size > 0) beads = beads.map((placed) => (entered.has(placed.by) ? { ...placed, holds: true } : placed));
      continue;
    }
    if (step.op === "whip_finish") {
      let whip: WhipFinishResult;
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
        whip = whipFinish(step.params, geometry, surface, seed, materials, thread, place, held?.status === "built" && held.kind === "wing_case" ? legsUnder_mm(held.wingCase) : 0);
      } catch (error) {
        steps.push({ status: "refused", step, reason: reasonOf(error) });
        continue;
      }
      const presses = steps.flatMap((_, index) => {
        const fibers = fibersNow(steps, index);
        const pressed = fibers && pressedByTurns(whip, fibers, whip.turns);
        return pressed === undefined || pressed === fibers ? [] : [{ step: index, fibers: pressed }];
      });
      steps.push({ status: "built", kind: "whip", step, whip, ...(holds >= 0 && { holds }), presses, ...movesOf(seated).moved });
      below = undersideAfter(below, surface, whip.over);
      surface = whip.over;
      thread = whip.material;
      continue;
    }
    steps.push({ status: "not_built", step });
  }
  return { steps, surface, keepOuts };
}
