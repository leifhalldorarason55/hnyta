/**
 * The flies that the tools are tested on, as the app has them, and what those tests
 * ask of them: when a move goes on, and how near a drawn mesh comes to what is
 * wound on the hook and to the hook.
 */
import { TOOL_SIZE, type RadiusProfile, type StepOutcome, type Vec3 } from "@hnyta/geometry";
import { Mesh, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D } from "three";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { farFrom, outOf, wiresOf } from "../../../packages/geometry/test/clearance";
import { otherFlies } from "../../../packages/geometry/test/otherFlies";
import { library } from "../../../packages/geometry/test/fixtures";
import { loadContent } from "../src/content";
import { progressAt, revealAt, type Move } from "../src/play";
import { playLayers, showLayers } from "../src/scene/layers";
import { scenePatternOf } from "../src/scene/sceneArmature";
import type { SceneTools } from "../src/scene/ToolMesh";

const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
const [entry] = content.patterns;
if (!entry?.ok) throw new Error("the nymph loads");

/** The scissors' two halves are one shape. Its blade is in front of the pin, 27 true millimetres behind the tips. */
export const PIN = 27;
/** And the needle is in its handle from 54 behind its point. */
export const NEEDLE = 54;

/** A fly as the app has it, with its tools and what else a test asks. */
export const flyOf = ({ name, pattern, geometry }: Pick<ReturnType<typeof otherFlies>[number], "name" | "pattern" | "geometry">) => {
  const scene = scenePatternOf({ ...entry, pattern, armature: library[pattern.armature.model]! }, content.materials);
  const { layers, timeline } = scene;
  const at = layers.findIndex(({ kind }) => kind === "tools");
  const tools = layers[at] as SceneTools;
  const drawn = playLayers(layers, timeline, null);
  const parts = drawn[at]!;
  const [scissors, needle, bobbin] = [parts.mesh.children[0]!, tools.drops.length > 0 ? (parts.mesh.children[1] as Mesh) : undefined, parts.mesh.children.at(-1) as Mesh<BufferGeometry, MeshStandardMaterial>];
  /** Shows the tools alone as they are at a moment, or the whole fly. */
  const show = (time_s: number, all = false): void => showLayers(all ? drawn : [parts], revealAt(timeline, progressAt(timeline, time_s)));
  const wires = wiresOf(geometry).map((wire) => ({ ...wire, long_mm: Math.hypot(...wire.v) }));
  return { name, geometry, wires, scene, tools, drawn, parts, scissors, needle, bobbin, show };
};
/** The nymph on every kind of armature, and the Red Frances. */
export const FLIES = otherFlies().map(flyOf);
export type Fly = ReturnType<typeof flyOf>;
export const nymph = FLIES[0]!;
export const frances = FLIES.at(-1)!;

/** When a move of a step begins and ends, in seconds. */
export function spanOf({ scene: { timeline } }: Fly, step: number, move: Move): readonly [from_s: number, to_s: number] {
  const part = timeline.parts.find((each) => each.step === step)!;
  const at = part.stretches.findIndex((stretch) => stretch.move === move);
  if (at < 0) throw new Error(`step ${step + 1} has no ${move}`);
  const from_s = part.stretches.slice(0, at).reduce((sum, { duration_s }) => sum + duration_s, part.start_s);
  return [from_s, from_s + part.stretches[at]!.duration_s];
}

/** So many moments a second between two, with both of them. */
export const every = ([from_s, to_s]: readonly [number, number], perSecond: number): number[] => {
  const many = Math.ceil((to_s - from_s) * perSecond);
  return Array.from({ length: many + 1 }, (_, i) => from_s + ((to_s - from_s) * i) / many);
};

/** Every cut there is, by the fly it is on and the step it is in. */
export const CUTS = FLIES.flatMap((fly) => fly.tools.cuts.map((cut) => ({ name: `${fly.name}, step ${cut.step + 1}, ${cut.goes === "cut" ? "the thread" : "what is left over"}`, fly, ...cut })));
export type Named = (typeof CUTS)[number];
/** From when the scissors are brought to a cut to when they are gone again. */
export const whileCut = ({ fly, step, goes }: Named): readonly [number, number] => [spanOf(fly, step, "snip")[0], spanOf(fly, step, goes)[1]];

/** The surface that a step leaves, which is the one there is while it cuts, or while its cement is brought. */
export function overOf(outcome: StepOutcome): RadiusProfile {
  if (outcome.status !== "built") throw new Error(`${outcome.step.id} is built`);
  switch (outcome.kind) {
    case "thread":
      return outcome.wrap.over;
    case "tail":
      return outcome.tail.wrap.over;
    case "tie_in":
    case "wire_tie_in":
      return outcome.tieIn.wrap.over;
    case "rib":
      return outcome.off?.wrap.over ?? outcome.rib.over;
    case "shell":
      return outcome.shell.over;
    case "wing_case":
      return outcome.wingCase.wrap.over;
    case "whip":
      return outcome.whip.over;
    case "cement":
      return outcome.cement.over;
    default:
      throw new Error(`${outcome.kind} has no use for a tool`);
  }
}

export const isSeen = (object: Object3D): boolean => object.visible && (object.parent === null || isSeen(object.parent));
/** Where the vertices of a mesh are on the fly, as it is placed now. */
export function placesOf(mesh: Mesh): Vec3[] {
  mesh.updateWorldMatrix(true, false);
  const { array } = mesh.geometry.getAttribute("position");
  return Array.from({ length: array.length / 3 }, (_, i) => new Vector3().fromArray(array, 3 * i).applyMatrix4(mesh.matrixWorld).toArray());
}

/** The outside of a tool's shape: places along each edge of its triangles, three tenths of a millimetre apart as it is drawn, for its vertices are far apart along a blade. In its own coordinates, and up to so many true millimetres behind the working end. */
const edges = new Map<string, readonly Vector3[]>();
export function outsideOf({ geometry }: Mesh, behind: number): readonly Vector3[] {
  const key = `${geometry.uuid} ${behind}`;
  const known = edges.get(key);
  if (known) return known;
  const [{ array }, index] = [geometry.getAttribute("position"), geometry.getIndex()!.array];
  const places: Vector3[] = [];
  const seen = new Set<string>();
  for (let t = 0; t < index.length; t += 3) {
    for (let side = 0; side < 3; side++) {
      const [a, b] = [index[t + side]!, index[t + ((side + 1) % 3)]!].map((v) => new Vector3().fromArray(array, 3 * v)) as [Vector3, Vector3];
      const name = [a, b].map((point) => point.toArray().map((value) => value.toFixed(3)).join()).sort().join("|");
      if (seen.has(name)) continue;
      seen.add(name);
      const many = Math.max(1, Math.ceil((a.distanceTo(b) * TOOL_SIZE) / 0.3));
      for (let k = 0; k <= many; k++) {
        const place = a.clone().lerp(b, k / many);
        if (place.x <= behind) places.push(place);
      }
    }
  }
  edges.set(key, places);
  return places;
}

/** How near a mesh comes at least to all that is wound on the hook and to the hook, in millimetres. */
export function clear_mm({ geometry, wires }: Fly, over: RadiusProfile, mesh: Mesh, behind = Infinity): number {
  const zone_mm = geometry.tyingZone.length_mm;
  mesh.updateWorldMatrix(true, false);
  const place = new Vector3();
  let least = Infinity;
  for (const own of outsideOf(mesh, behind)) {
    const { x, y, z } = place.copy(own).applyMatrix4(mesh.matrixWorld);
    if (x >= 0 && x <= zone_mm) least = Math.min(least, outOf(over, x / zone_mm, y, z));
    for (const wire of wires) {
      // A piece whose one end is further off than that by more than its length is not asked about.
      const near = least + wire.r + wire.long_mm;
      if ((x - wire.a[0]) ** 2 + (y - wire.a[1]) ** 2 + (z - wire.a[2]) ** 2 < near * near) least = Math.min(least, farFrom([x, y, z], wire));
    }
  }
  return least;
}
