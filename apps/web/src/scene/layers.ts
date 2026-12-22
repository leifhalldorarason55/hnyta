import type { Texture } from "three";
import { makeBead, type SceneBead } from "./BeadMesh";
import type { Drawn } from "./drawn";
import { makeShell, type SceneShell } from "./ShellMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";
import { makeWire, type SceneWire } from "./WireMesh";

/** One built step, as the scene draws it. */
export type SceneLayer = SceneBead | SceneWire | SceneThread | SceneShell;

/** Makes a layer ready to draw. `sky` is what the metal ones reflect. */
export function makeLayer(layer: SceneLayer, sky: Texture | null): Drawn {
  switch (layer.kind) {
    case "bead":
      return makeBead(layer, sky);
    case "wire":
      return makeWire(layer, sky);
    case "thread":
      return makeThread(layer);
    case "shell":
      return makeShell(layer);
    default:
      // A new kind of layer does not compile until it is drawn here.
      return layer satisfies never;
  }
}
