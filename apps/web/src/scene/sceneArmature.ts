import { armatureMesh, buildArmature } from "@hnyta/geometry";
import type { LoadedPattern } from "../content";
import { lookOf } from "./look";
import type { SceneArmature } from "./Scene";

/** Builds what the scene draws for a pattern's armature. Throws if the geometry package refuses it. */
export function sceneArmatureOf(entry: LoadedPattern): SceneArmature {
  const { model, size } = entry.pattern.armature;
  const geometry = buildArmature(entry.armature, size);
  return {
    key: `${entry.file}|${model}|${size}`,
    mesh: armatureMesh(geometry),
    look: lookOf(entry.armature),
    tyingLength_mm: geometry.tyingZone.length_mm,
    bareRadius_mm: geometry.bareRadius_mm,
  };
}
