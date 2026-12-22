import { armatureMesh, buildArmature, stackSteps, type RadiusProfile, type StepOutcome } from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import type { SceneBead } from "./BeadMesh";
import { beadLook, lookOf, wireLook } from "./look";
import type { SceneArmature } from "./Scene";
import type { SceneThread } from "./ThreadMesh";
import type { SceneWire } from "./WireMesh";

/** What the scene draws for a pattern, and what became of each of its steps. */
export interface ScenePattern {
  readonly armature: SceneArmature;
  /** Every thread wrap drawn, in the order of the steps. */
  readonly threads: readonly SceneThread[];
  /** Every bead drawn, in the order of the steps. */
  readonly beads: readonly SceneBead[];
  /** Every coil of wire drawn, in the order of the steps. */
  readonly wires: readonly SceneWire[];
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
  const threads: SceneThread[] = [];
  const beads: SceneBead[] = [];
  const wires: SceneWire[] = [];
  for (const outcome of steps) {
    if (outcome.status !== "built") continue;
    const key = `${entry.file}|${outcome.step.id}`;
    // Each generator makes one kind of material, so the kinds below always match; the checks keep the types honest.
    switch (outcome.kind) {
      case "thread": {
        const material = materials[outcome.wrap.material];
        if (material?.kind === "thread") threads.push({ key, wrap: outcome.wrap.geometry, color: material.color, totalTurns: outcome.wrap.totalTurns });
        break;
      }
      case "bead": {
        const material = materials[outcome.bead.material];
        if (material?.kind === "bead") beads.push({ key, mesh: outcome.bead.geometry.mesh, seat: outcome.bead.seat.frame, look: beadLook(material.pbr) });
        break;
      }
      case "wire": {
        const material = materials[outcome.wrap.material];
        if (material?.kind === "wire") wires.push({ key, wrap: outcome.wrap.geometry, look: wireLook(material.pbr) });
        break;
      }
      default:
        // A new kind of built step does not compile until the scene draws it.
        outcome satisfies never;
    }
  }
  return {
    armature: {
      key: `${entry.file}|${model}|${size}`,
      mesh: armatureMesh(geometry),
      look: lookOf(entry.armature),
      tyingLength_mm: geometry.tyingZone.length_mm,
      bareRadius_mm: geometry.bareRadius_mm,
    },
    threads,
    beads,
    wires,
    surface,
    steps,
  };
}
