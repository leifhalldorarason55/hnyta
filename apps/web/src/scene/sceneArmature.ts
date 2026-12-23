import {
  armatureMesh,
  bareRadiusProfile,
  beadFrameAt,
  buildArmature,
  caughtUnder,
  LEAD_TURNS,
  pressedByTurns,
  pressedUnder,
  profileRadiusAt,
  ribAt,
  RIB_DONE,
  samplePath,
  stackSteps,
  WING_DONE,
  wingCaseAt,
  wingLineAt,
  type ArmatureGeometry,
  type FiberBundle,
  type RadiusProfile,
  type ShellResult,
  type StepOutcome,
  type ThreadEnd,
  type ThreadWrapResult,
} from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import { timelineOf, type Reveal, type Timeline } from "../play";
import { ALL_TURNS, coveringTurns, TIED_ON_MM, type Span } from "./covers";
import { stationAtX, type V3 } from "./framing";
import type { SceneLayer } from "./layers";
import { beadLook, lookOf, rampOf, shellLook, wireLook } from "./look";
import { ribPoseOf, whipPoseOf, wingPoseOf, type Pressing } from "./poses";
import type { SceneArmature } from "./Scene";
import type { BodyEnds } from "./windingFront";

/** What the scene draws for a pattern, and what became of each of its steps. */
export interface ScenePattern {
  readonly armature: SceneArmature;
  /** Every built step as it is drawn, in the order of the steps. */
  readonly layers: readonly SceneLayer[];
  /** When each of them goes on: one part for each layer, in the same order. */
  readonly timeline: Timeline;
  /** The surface after the last step: what the view is framed by. */
  readonly surface: RadiusProfile;
  /** One outcome for each of the pattern's steps, in its order. */
  readonly steps: readonly StepOutcome[];
}

/** How far past a body's end what is behind it is looked at, in millimetres: further than the surface takes to fall from one of its samples to the next. */
const PAST_MM = 0.1;

/**
 * Where a body of wound fibers comes down at its two ends (windingFront.ts):
 * on what is just past them. Where that is lower than what the body is wound
 * on, the end goes as far past as it goes down. Where it is as high or higher,
 * or there is no armature past the end, the body stops where it is.
 */
export function bodyEnds(geometry: ArmatureGeometry, { geometry: { positions, ringCount, sides }, under }: Pick<ShellResult, "geometry" | "under">): BodyEnds {
  const { path, start_mm, length_mm } = geometry.tyingZone;
  const { count, s_mm } = samplePath(geometry.paths[path]!);
  const [first, last] = [positions[0]!, positions[3 * sides * (ringCount - 1)]!];
  const radiusAt = (x_mm: number): number => profileRadiusAt(under, stationAtX(x_mm, length_mm));
  const endAt = (x_mm: number, away: number) => {
    const past = x_mm + away * PAST_MM;
    // Past the tying zone the armature is bare.
    const beyond_mm = past >= 0 && past <= length_mm ? radiusAt(past) : start_mm + past >= 0 && start_mm + past <= s_mm[count - 1]! ? geometry.bareRadius_mm : Infinity;
    const radius_mm = Math.min(radiusAt(x_mm), beyond_mm);
    return { past_mm: away * (radiusAt(x_mm) - radius_mm), radius_mm };
  };
  const away = last < first ? 1 : -1;
  return [endAt(first, away), endAt(last, -away)];
}

/** The step that changes what an earlier one laid down, as its layer takes it: a wing case that folds its fibers, a rib that winds its wire, or a whip finish that holds its legs. Nothing where there is none. */
function changedBy(steps: readonly StepOutcome[], step: number): { readonly changedBy?: readonly number[] } {
  const by = steps.findIndex(
    (outcome) => outcome.status === "built" && ((outcome.kind === "wing_case" && outcome.folds === step) || (outcome.kind === "rib" && outcome.takes === step) || (outcome.kind === "whip" && outcome.holds === step)),
  );
  return by < 0 ? {} : { changedBy: [by] };
}

/** How a rib or a wing case lays down the fibers of a body from how they were wound. `finished` is how it leaves them, which the runner has made already. */
function pressingOf(outcome: Extract<StepOutcome, { kind: "rib" | "wing_case" }>, wound: FiberBundle, finished: FiberBundle): Pressing {
  if (outcome.kind === "rib") {
    const { rib } = outcome;
    const poseOf = (later: Reveal) => {
      const { take, wind } = ribPoseOf(later);
      return [take, wind];
    };
    return { poseOf, at: (take, wind) => (take === RIB_DONE.take && wind === RIB_DONE.wind ? finished : caughtUnder(rib, wound, { take, wind })) };
  }
  const { wingCase } = outcome;
  // Its legs do not press them.
  const poseOf = (later: Reveal) => {
    const { fold, collar } = wingPoseOf(later);
    return [fold, collar];
  };
  return { poseOf, at: (fold, collar) => (fold === WING_DONE.fold && collar === WING_DONE.collar ? finished : pressedUnder(wingCase, wound, { fold, collar, sweep: 0 })) };
}

/**
 * The later steps that lay down the fibers of a body, as the body's layer takes
 * them, and how each does. Of two ribs or wing cases over one body it is the
 * first: the runner makes the second's from the fibers as they were wound too,
 * so neither knows of the other (stack.ts). A whip finish goes on from where
 * the one before it here has left them.
 */
function pressedBy(steps: readonly StepOutcome[], step: number, wound: FiberBundle): { readonly changedBy?: readonly number[]; readonly presses?: readonly Pressing[] } {
  const by: number[] = [];
  const presses: Pressing[] = [];
  /** The fibers as the last of them leaves them. */
  let now = wound;
  steps.forEach((outcome, index) => {
    if (outcome.status !== "built" || !("presses" in outcome)) return;
    const finished = outcome.presses.find((pressed) => pressed.step === step)?.fibers;
    if (!finished) return;
    if (outcome.kind === "whip") {
      const { whip } = outcome;
      const before = now;
      const after = pressedByTurns(whip, before, whip.turns);
      presses.push({ poseOf: (later) => [whipPoseOf(later)], at: (wind) => (wind === 1 ? after : pressedByTurns(whip, before, wind * whip.turns)) });
      now = after;
    } else {
      if (by.length > 0) return;
      presses.push(pressingOf(outcome, wound, finished));
      now = finished;
    }
    by.push(index);
  });
  return by.length > 0 ? { changedBy: by, presses } : {};
}

type Built = Extract<StepOutcome, { status: "built" }>;

/**
 * The surface a built step left, for the next one to go on. For a coil of wire
 * it is the one inside the beads, so where a bead is it lacks the ball. That
 * does no harm here: a thread is seated against a bead and never lies on one.
 */
function overOf(outcome: Built): RadiusProfile {
  switch (outcome.kind) {
    case "thread":
    case "wire":
      return outcome.wrap.over;
    case "whip":
      return outcome.whip.over;
    case "bead":
      return outcome.bead.over;
    case "tail":
      return outcome.tail.over;
    case "tie_in":
    case "wire_tie_in":
      return outcome.tieIn.over;
    case "shell":
      return outcome.shell.over;
    case "rib":
      return outcome.rib.over;
    case "wing_case":
      return outcome.wingCase.over;
    default:
      // A new kind of built step does not compile until it says what it leaves.
      return outcome satisfies never;
  }
}

/** How far past the two ends of a held loose end a turn still goes over it, in millimetres. */
const BESIDE_END_MM = 0.02;

/**
 * The turns of a thread that X-ray sees through (covers.ts): those that go over
 * something tied on, and those over the loose end the thread is started over.
 * The second go by where the end lies and not by how many turns hold it: in a
 * thread wrap of two layers the second comes back over it. `before` is the
 * surface the thread was wound on.
 */
function threadCovers(geometry: ArmatureGeometry, before: RadiusProfile, wrap: Pick<ThreadWrapResult, "geometry" | "totalTurns">, start?: ThreadEnd): readonly Span[] {
  const { bareRadius_mm, tyingZone } = geometry;
  // The end can lie either way along the armature: a thread may be wound toward the front.
  const ends = start && [start.cord.positions[0]!, start.leaves_mm[0]];
  const overItsEnd = (x_mm: number) => ends !== undefined && x_mm > Math.min(...ends) - BESIDE_END_MM && x_mm < Math.max(...ends) + BESIDE_END_MM;
  const overSomething = (x_mm: number) => profileRadiusAt(before, stationAtX(x_mm, tyingZone.length_mm)) > bareRadius_mm + TIED_ON_MM;
  return coveringTurns(wrap.geometry, wrap.totalTurns, (x_mm) => overItsEnd(x_mm) || overSomething(x_mm));
}

/**
 * Builds what the scene draws for a pattern: its armature, and its steps built
 * one on another. Throws if the geometry package refuses the armature. A step
 * it refuses is in `steps`, with the reason.
 */
export function scenePatternOf(entry: LoadedPattern, materials: MaterialLibrary): ScenePattern {
  const { model, size } = entry.pattern.armature;
  const geometry = buildArmature(entry.armature, size);
  const { steps, surface } = stackSteps(entry.pattern, geometry, materials);
  const layers: SceneLayer[] = [];
  /** The surface that the last built step left, or the bare armature. */
  let left = bareRadiusProfile(geometry);
  /** How far from the axis a surface is at a place along the armature. */
  const radiusOf = (surface: RadiusProfile) => (x_mm: number) => profileRadiusAt(surface, stationAtX(x_mm, geometry.tyingZone.length_mm));
  /** Adds fibers that are laid on and pinned with thread: a tail, or a bunch tied in for a wing case. */
  const layBunch = (key: string, step: number, { fibers, held_mm, material: id, wrap }: { readonly fibers: FiberBundle; readonly held_mm: V3; readonly material: string; readonly wrap: ThreadWrapResult }): void => {
    const [material, pinned] = [materials[id], materials[wrap.material]];
    if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") return;
    const thread = { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color, covers: ALL_TURNS } as const;
    layers.push({ kind: "tail", key, step, fibers: { bundle: fibers, ramp: rampOf(material) }, held_mm, thread, ...changedBy(steps, step) });
  };
  steps.forEach((outcome, step) => {
    if (outcome.status !== "built") return;
    const before = left;
    left = overOf(outcome);
    const key = `${entry.file}|${outcome.step.id}`;
    // Each generator refuses every other kind of material, so the kinds below always match; the checks keep the types honest.
    switch (outcome.kind) {
      case "thread": {
        const material = materials[outcome.wrap.material];
        const { wrap, start } = outcome;
        if (material?.kind !== "thread") break;
        layers.push({ kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: material.color, covers: threadCovers(geometry, before, wrap, start), ...(start && { start: { end: start, turns: wrap.totalTurns } }) });
        break;
      }
      case "whip": {
        const { whip } = outcome;
        const material = materials[whip.material];
        if (material?.kind === "thread") layers.push({ kind: "thread", key, step, wrap: whip.geometry, radiusAt: radiusOf(whip.over), color: material.color, covers: threadCovers(geometry, before, whip) });
        break;
      }
      case "bead": {
        const { bead } = outcome;
        const material = materials[bead.material];
        if (material?.kind !== "bead") break;
        const frameAt = (share: number) => beadFrameAt(geometry, bead, share);
        layers.push({ kind: "bead", key, step, mesh: bead.geometry.mesh, radius_mm: bead.geometry.od_mm / 2, frameAt, look: beadLook(material.pbr) });
        break;
      }
      case "wire": {
        const material = materials[outcome.wrap.material];
        if (material?.kind === "wire") layers.push({ kind: "wire", key, step, wrap: outcome.wrap.geometry, push_mm: outcome.push_mm, radiusAt: radiusOf(outcome.wrap.over), look: wireLook(material.pbr) });
        break;
      }
      case "tail":
        layBunch(key, step, outcome.tail);
        break;
      case "tie_in":
        layBunch(key, step, outcome.tieIn);
        break;
      case "shell": {
        const { shell, core } = outcome;
        const material = materials[shell.material];
        if (material?.kind !== "fiber_bundle" && material?.kind !== "herl") break;
        const plain = { key, step, shell: shell.geometry, radiusAt: radiusOf(shell.over), level: shell.level } as const;
        // A shell whose fibers are not built yet is all there is to see of it.
        const { fibers } = shell;
        if (!fibers) {
          layers.push({ ...plain, kind: "shell", look: shellLook(rampOf(material)) });
          break;
        }
        layers.push({
          ...plain,
          kind: "body",
          fibers: { bundle: fibers, ramp: rampOf(material), ...(material.kind === "herl" && { iridescence: material.iridescence }) },
          turns: shell.totalTurns,
          underAt: radiusOf(shell.under),
          coreAt: radiusOf(core),
          ends: bodyEnds(geometry, shell),
          ...pressedBy(steps, step, fibers),
        });
        break;
      }
      case "wire_tie_in": {
        const { geometry: wire, leavesAt, material: id, wrap, held_mm } = outcome.tieIn;
        const [material, pinned] = [materials[id], materials[wrap.material]];
        if (material?.kind !== "wire" || pinned?.kind !== "thread") break;
        const thread = { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color, covers: ALL_TURNS } as const;
        layers.push({ kind: "tied_wire", key, step, wire, leavesAt, look: wireLook(material.pbr), held_mm, thread, ...changedBy(steps, step) });
        break;
      }
      case "rib": {
        const { rib } = outcome;
        const material = materials[rib.material];
        if (material?.kind !== "wire") break;
        // The winding starts where the wire is on its helix.
        const liesTo = (wound: number) => (LEAD_TURNS + (rib.totalTurns - LEAD_TURNS) * wound) / rib.totalTurns;
        layers.push({ kind: "rib", key, step, wire: rib.geometry, at: (pose) => ribAt(rib, pose), liesTo, radiusAt: radiusOf(rib.over), look: wireLook(material.pbr) });
        break;
      }
      case "wing_case": {
        const { wingCase } = outcome;
        const material = materials[wingCase.material];
        const pinned = materials[wingCase.wrap.material];
        if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") break;
        const { length_mm } = geometry.tyingZone;
        const ramp = rampOf(material);
        const holding = changedBy(steps, step);
        const holder = steps[holding.changedBy?.[0] ?? -1];
        const whip = holder?.status === "built" && holder.kind === "whip" ? holder.whip : undefined;
        layers.push({
          kind: "wing_case",
          key,
          step,
          fibers: { bundle: wingCase.fibers, ramp },
          spare: { bundle: wingCase.spare, ramp },
          at: (pose, held = 0) => wingCaseAt(wingCase, pose, whip && { by: whip, wound: held * whip.turns }),
          lineAt: (pose) => wingLineAt(wingCase, pose),
          ...holding,
          thread: { kind: "thread", key, step, wrap: wingCase.wrap.geometry, radiusAt: radiusOf(wingCase.over), color: pinned.color, covers: ALL_TURNS },
          span_mm: [wingCase.span.from * length_mm, wingCase.span.to * length_mm],
          around: Math.max(...wingCase.motion.around.map(Math.abs)),
        });
        break;
      }
      default:
        // A new kind of built step does not compile until the scene draws it.
        outcome satisfies never;
    }
  });
  return {
    armature: {
      key: `${entry.file}|${model}|${size}`,
      mesh: armatureMesh(geometry),
      look: lookOf(entry.armature),
      tyingLength_mm: geometry.tyingZone.length_mm,
      bareRadius_mm: geometry.bareRadius_mm,
    },
    layers,
    timeline: timelineOf(steps),
    surface,
    steps,
  };
}
