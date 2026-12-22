import {
  armatureMesh,
  beadFrameAt,
  buildArmature,
  pressedUnder,
  profileRadiusAt,
  samplePath,
  stackSteps,
  WING_DONE,
  wingCaseAt,
  type ArmatureGeometry,
  type FiberBundle,
  type RadiusProfile,
  type ShellResult,
  type StepOutcome,
  type ThreadWrapResult,
  type WingPose,
} from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import { timelineOf, type Timeline } from "../play";
import { stationAtX, type V3 } from "./framing";
import type { SceneLayer } from "./layers";
import { beadLook, lookOf, shellLook, wireLook } from "./look";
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

type WingCaseOutcome = Extract<StepOutcome, { kind: "wing_case" }>;

/** The wing case that folds a step's fibers, or presses them down, if there is one: its step's index, and its outcome. Of two over one body it is the first: the runner makes the second's from the fibers as they were wound too, so neither knows of the other (stack.ts). */
function wingCaseOver(steps: readonly StepOutcome[], step: number): { readonly by: number; readonly outcome: WingCaseOutcome } | undefined {
  for (const [by, outcome] of steps.entries()) {
    if (outcome.status !== "built" || outcome.kind !== "wing_case") continue;
    if (outcome.folds === step || outcome.presses.some((pressed) => pressed.step === step)) return { by, outcome };
  }
  return undefined;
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
  /** How far from the axis a surface is at a place along the armature. */
  const radiusOf = (surface: RadiusProfile) => (x_mm: number) => profileRadiusAt(surface, stationAtX(x_mm, geometry.tyingZone.length_mm));
  /** Adds fibers that are laid on and pinned with thread: a tail, or a bunch tied in for a wing case. */
  const layBunch = (key: string, step: number, { fibers, held_mm, material: id, wrap }: { readonly fibers: FiberBundle; readonly held_mm: V3; readonly material: string; readonly wrap: ThreadWrapResult }): void => {
    const [material, pinned] = [materials[id], materials[wrap.material]];
    if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") return;
    const thread = { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color } as const;
    const folded = wingCaseOver(steps, step);
    layers.push({ kind: "tail", key, step, fibers: { bundle: fibers, ramp: material.colorRamp }, held_mm, thread, ...(folded && { changedBy: folded.by }) });
  };
  steps.forEach((outcome, step) => {
    if (outcome.status !== "built") return;
    const key = `${entry.file}|${outcome.step.id}`;
    // Each generator refuses every other kind of material, so the kinds below always match; the checks keep the types honest.
    switch (outcome.kind) {
      case "thread": {
        const material = materials[outcome.wrap.material];
        if (material?.kind === "thread") layers.push({ kind: "thread", key, step, wrap: outcome.wrap.geometry, radiusAt: radiusOf(outcome.wrap.over), color: material.color });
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
        const { shell } = outcome;
        const material = materials[shell.material];
        if (material?.kind !== "fiber_bundle" && material?.kind !== "herl") break;
        const plain = { key, step, shell: shell.geometry, radiusAt: radiusOf(shell.over), level: shell.level } as const;
        // A shell whose fibers are not built yet is all there is to see of it.
        const { fibers } = shell;
        if (!fibers) {
          layers.push({ ...plain, kind: "shell", look: shellLook(material.colorRamp) });
          break;
        }
        const over = wingCaseOver(steps, step);
        const finished = over?.outcome.presses.find((pressed) => pressed.step === step)?.fibers;
        /** The runner has made the finished pose already. */
        const pressedAt = (pose: WingPose): FiberBundle => (finished && pose.fold === WING_DONE.fold && pose.collar === WING_DONE.collar ? finished : pressedUnder(over!.outcome.wingCase, fibers, pose));
        layers.push({
          ...plain,
          kind: "body",
          fibers: { bundle: fibers, ramp: material.colorRamp, ...(material.kind === "herl" && { iridescence: material.iridescence }) },
          turns: shell.totalTurns,
          underAt: radiusOf(shell.under),
          ends: bodyEnds(geometry, shell),
          ...(over && { changedBy: over.by, pressedAt }),
        });
        break;
      }
      case "wing_case": {
        const { wingCase } = outcome;
        const material = materials[wingCase.material];
        const pinned = materials[wingCase.wrap.material];
        if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") break;
        const { length_mm } = geometry.tyingZone;
        const ramp = material.colorRamp;
        layers.push({
          kind: "wing_case",
          key,
          step,
          fibers: { bundle: wingCase.fibers, ramp },
          spare: { bundle: wingCase.spare, ramp },
          at: (pose) => wingCaseAt(wingCase, pose),
          thread: { kind: "thread", key, step, wrap: wingCase.wrap.geometry, radiusAt: radiusOf(wingCase.over), color: pinned.color },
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
