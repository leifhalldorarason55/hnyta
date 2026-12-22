import { armatureMesh, beadFrameAt, buildArmature, profileRadiusAt, stackSteps, type RadiusProfile, type StepOutcome } from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import { timelineOf, type Timeline } from "../play";
import { stationAtX } from "./framing";
import type { SceneLayer } from "./layers";
import { beadLook, lookOf, shellLook, wireLook } from "./look";
import type { SceneArmature } from "./Scene";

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
      case "shell": {
        const { shell } = outcome;
        const material = materials[shell.material];
        if (material?.kind === "fiber_bundle" || material?.kind === "herl") layers.push({ kind: "shell", key, step, shell: shell.geometry, radiusAt: radiusOf(shell.over), level: shell.level, look: shellLook(material.colorRamp) });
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
