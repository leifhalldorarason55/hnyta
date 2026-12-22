import type { Texture } from "three";
import { makeBead, type SceneBead } from "./BeadMesh";
import { makeBody, type SceneBody } from "./BodyMesh";
import type { Drawn } from "./drawn";
import { makeShell, type SceneShell } from "./ShellMesh";
import { makeTail, type SceneTail } from "./TailMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";
import { makeWire, type SceneWire } from "./WireMesh";

/** One built step, as the scene draws it. */
export type SceneLayer = SceneBead | SceneWire | SceneThread | SceneTail | SceneShell | SceneBody;

/** Makes a layer ready to draw. `sky` is what the metal ones reflect. */
export function makeLayer(layer: SceneLayer, sky: Texture | null): Drawn {
  switch (layer.kind) {
    case "bead":
      return makeBead(layer, sky);
    case "wire":
      return makeWire(layer, sky);
    case "thread":
      return makeThread(layer);
    case "tail":
      return makeTail(layer);
    case "shell":
      return makeShell(layer);
    case "body":
      return makeBody(layer);
    default:
      // A new kind of layer does not compile until it is drawn here.
      return layer satisfies never;
  }
}
