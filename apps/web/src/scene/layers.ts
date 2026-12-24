import type { Texture } from "three";
import type { Reveal, Timeline } from "../play";
import { makeBead, type SceneBead } from "./BeadMesh";
import { makeBody, type SceneBody } from "./BodyMesh";
import { makeCement, type SceneCement } from "./CementMesh";
import type { Drawn } from "./drawn";
import { makeRib, type SceneRib } from "./RibMesh";
import { makeShell, type SceneShell } from "./ShellMesh";
import { makeTail, type SceneTail } from "./TailMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";
import { makeTiedWire, type SceneTiedWire } from "./TiedWireMesh";
import { makeWingCase, type SceneWingCase } from "./WingCaseMesh";
import { makeWire, type SceneWire } from "./WireMesh";

/** One built step, as the scene draws it. */
export type SceneLayer = SceneBead | SceneWire | SceneThread | SceneTail | SceneTiedWire | SceneShell | SceneBody | SceneRib | SceneWingCase | SceneCement;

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
    case "tied_wire":
      return makeTiedWire(layer, sky);
    case "shell":
      return makeShell(layer);
    case "body":
      return makeBody(layer);
    case "rib":
      return makeRib(layer, sky);
    case "wing_case":
      return makeWingCase(layer);
    case "cement":
      return makeCement(layer);
    default:
      // A new kind of layer does not compile until it is drawn here.
      return layer satisfies never;
  }
}

/** A layer made ready to draw, with the parts of the timeline it goes by, as indices into the timeline's parts. */
export interface PlayedLayer extends Drawn {
  readonly key: string;
  readonly part: number;
  /** The parts of the steps that change what the layer was made of, in their order. A body that is tied off has its own first. */
  readonly laterParts: readonly number[];
}

/** Makes a pattern's layers ready to draw, each with its part of the timeline. */
export function playLayers(layers: readonly SceneLayer[], timeline: Timeline, sky: Texture | null): PlayedLayer[] {
  const partOf = (step: number) => timeline.parts.findIndex((part) => part.step === step);
  return layers.map((layer) => ({ key: layer.key, part: partOf(layer.step), laterParts: ("changedBy" in layer ? (layer.changedBy ?? []) : []).map(partOf), ...makeLayer(layer, sky) }));
}

/**
 * Shows every layer as far on as its part of the timeline is. A wing case is
 * made of what an earlier step laid down and presses down what others did, and
 * a rib is wound with the wire an earlier step left free and lays down the
 * fibers beside it. So the layers of those steps are told how far it is too.
 * From its first moment on its fibers or its wire are drawn by it, and until
 * then by the step that tied them in. A whip finish lays down fibers as well,
 * and the legs of a wing case go back under it, but it takes nothing over: the
 * body and the wing case go on drawing what is theirs. The turns that tie a
 * body off press its fibers too, and they are part of the body's own step, so a
 * body names that step first. So the herl of the nymph's thorax is pressed by
 * three: the thorax's own step, the wing case and then the whip finish.
 */
export function showLayers(drawn: readonly PlayedLayer[], reveals: readonly Reveal[]): void {
  for (const { part, laterParts, show } of drawn) show(reveals[part] ?? {}, ...laterParts.map((later) => reveals[later] ?? {}));
}
