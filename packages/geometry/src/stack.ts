/**
 * The step runner: a pattern's steps built one on another, in order, starting
 * from the bare armature (docs/ARCHITECTURE.md, section 5).
 *
 * Each step that an operation generator exists for is built on the surface
 * the steps before it left, and the surface it leaves is what the next step
 * is built on. Eight operations have a generator so far: bead, thread_wrap,
 * wire_wrap, tail_tie_in, tie_in, fiber_wrap, herl_wrap and wing_case. Every
 * other step is reported as not built yet and leaves the surface as it was, so
 * a step after it lies where it would without it. A step its generator refuses
 * is reported with the generator's reason and also leaves the surface as it
 * was.
 *
 * A bead is rigid, and nothing is wound on it. So the runner keeps what each
 * built bead reports as its keep-out, and seats every later thread_wrap,
 * fiber_wrap, herl_wrap and wing_case against them before it calls the
 * generator: an end of the wrap that lies under a bead is moved to rest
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
 * step does not name: the material of the last thread_wrap that was built
 * before it. Its own turns are wound over its butts, and what comes after lies
 * on them. It is not moved to rest against a bead: where it would lie under
 * one it is refused (seating.ts, heldClear). Two kinds of tail have no
 * generator yet, one of hair and one tied to a surface that is not round, as a
 * hex tube's is. They are reported as not built, like an operation without a
 * generator, and not as refused: nothing is wrong with such a step. That is
 * read from the kind of its material and from the surface (tail.ts,
 * tailWaits).
 *
 * A tie_in of fibers is treated in all of that as a tail is. A tie_in of wire,
 * tinsel, herl, hackle or hair has no generator yet, and neither has one on a
 * surface that is not round (tiein.ts, tieInWaits). On the Pheasant Tail Nymph
 * the wing case's fibers are tied in, and the wire of the rib is not yet.
 *
 * A wing_case folds the fibers of an earlier tie_in, which its `tieIn` names.
 * It is the one step that is given what another made: the tie_in's own result.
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
 *   body does not know what the first one pressed, and the app draws the body
 *   as the first left it. No pattern in the library has two.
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
import type { FiberBundle } from "./fibers";
import { stepSeed } from "./seed";
import { heldClear, pushOf, seatedShown, seatSlidSpan, seatSpan, type BeadRoom, type KeepOut, type Seated, type SeatedSpan } from "./seating";
import { fiberWrap, herlWrap, type ShellResult } from "./shell";
import { shown } from "./shown";
import { tailBind, tailTieIn, tailWaits, type TailResult } from "./tail";
import { tieIn, tieInHold, tieInWaits, type TieInResult } from "./tiein";
import type { ArmatureGeometry, RadiusProfile } from "./types";
import { wireWrap, type WireWrapParams, type WireWrapResult } from "./wire";
import { pressedUnder, WING_DONE, wingCase, type WingCaseResult } from "./wingcase";
import { threadWrap, type ThreadWrapResult } from "./wrap";

/** What became of one step. */
export type StepOutcome =
  /**
   * Built, a thread_wrap step: the thread it laid. `seated` lists what was
   * moved to rest the step against a bead, and is absent when nothing was.
   */
  | { readonly status: "built"; readonly kind: "thread"; readonly step: Step; readonly wrap: ThreadWrapResult; readonly seated?: readonly Seated[] }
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
  /** Built, a tie_in step: the bunch of fibers it tied in and the turns that pin them. */
  | { readonly status: "built"; readonly kind: "tie_in"; readonly step: Step; readonly tieIn: TieInResult }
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
   * No generator exists for the step yet: none for its operation, or, for a
   * tail_tie_in or a tie_in, none for the kind of its material or for a
   * surface that is not round. A wing_case whose tie_in is not built waits
   * with it.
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

/** An earlier step's fibers, as a wing case has pressed them down. */
export interface PressedFibers {
  /** The number of that step, among the pattern's steps. */
  readonly step: number;
  /** All its fibers, in the order they had, those under the case lowered. */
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

/** The bunch a wing case folds, from the step it names, or the reason there is none to fold. */
function bunchOf(id: string, tied: StepOutcome | undefined, before: readonly StepOutcome[]): TieInResult {
  if (tied === undefined) throw new Error(`a wing case folds the fibers of an earlier tie_in, and no step before it has the id ${shown(id)}`);
  if (tied.step.op !== "tie_in") throw new Error(`a wing case folds the fibers of an earlier tie_in, and the step ${shown(id)} is a ${tied.step.op}`);
  if (tied.status !== "built" || tied.kind !== "tie_in") throw new Error(`the step ${shown(id)}, whose fibers it folds, was refused, so there are none`);
  const other = before.find((step) => step.status === "built" && step.kind === "wing_case" && step.step.op === "wing_case" && step.step.params.tieIn === id);
  if (other) throw new Error(`the fibers of the step ${shown(id)} are folded already, by the wing case ${shown(other.step.id)}`);
  return tied.tieIn;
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
      steps.push({ status: "built", kind: "thread", step, wrap, ...moved });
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
      surface = tail.over;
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
      surface = folded.over;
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
      const entered = new Set(seated.filter((move) => move.against === "bore").map((move) => move.by));
      if (entered.size > 0) beads = beads.map((placed) => (entered.has(placed.by) ? { ...placed, holds: true } : placed));
      continue;
    }
    steps.push({ status: "not_built", step });
  }
  return { steps, surface, keepOuts };
}
