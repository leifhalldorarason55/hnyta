/**
 * The tier's tools as the scene draws them: the scissors at every cut, the
 * needle that brings the cement, and the bobbin that the thread in hand comes out of.
 * They are one layer for the whole fly, because a tier has one of each and not one
 * for every step. What they are for follows from what the steps built
 * (sceneArmature.ts), and from nothing that names a fly.
 *
 * A tool stays out of the way of everything else:
 * - one that is not seen is not drawn, and costs nothing;
 * - none is hit by a tap, which goes to the fly behind it;
 * - the view of the whole fly is not made larger for one (sceneBox.ts), and X-ray
 *   leaves them solid;
 * - what comes near the eye fades, or a handle would fill the picture. That goes by
 *   how far the fly is and not by millimetres, so that a view that is zoomed in
 *   keeps its tools. All that is as far along a tool fades as one, its far side and
 *   the inside of a mouth as well, or those would stay when the rest has gone. Once
 *   the working end itself fades it hides nothing behind it, and the thread that
 *   ends there fades with it (InHandMesh.ts).
 * They are drawn after all that is solid and before the faint fibers, the films
 * and the cement, so that whatever of those is in front of one is seen in front.
 *
 * The bobbin goes by the thread in hand, in every step that thread is wound in or
 * hangs in (the geometry package's bobbin.ts says where it is, how much of it is
 * seen and how much of it is drawn). Two threads have two bobbins, and one is in
 * hand at a time.
 *
 * HOW ANOTHER TOOL JOINS
 * Give it a shape in the geometry package (toolshapes.ts) and its way in
 * toolMotion.ts. Here it is one more `make` that gives a Tool, in makeTools' list,
 * with what it is for in SceneTools. `of` tells it how far any step is, but only
 * steps that are in `step` and `changedBy`, so sceneArmature.ts has to name those
 * it goes by. The whole layer turns with the fly when that is turned toward the
 * tier, so a tool that has to hang straight down all the while needs that angle as
 * well, as the bobbin does (poses.ts, heldPoseOf).
 */
import { bobbinShape, needleShape, PIN_MM, scissorHalf, TOOL_PARTS, TOOL_SIZE, withBobbin, type CementMotion, type Cut, type ToolShape } from "@hnyta/geometry";
import { BufferAttribute, Color, Group, Matrix4, Mesh, Vector3, type BufferGeometry, type Camera, type MeshStandardMaterial, type Object3D, type Texture } from "three";
import { ease, type Reveal } from "../play";
import { toBufferGeometry } from "./buffers";
import { NO_XRAY, type Drawn } from "./drawn";
import type { V3 } from "./framing";
import { GLASS_CHUNKS } from "./glass";
import { TOOL_COLORS, type Look } from "./look";
import { heldPoseOf, isLaidDown, type HasThread } from "./poses";
import { giveLines, insertLines, REVEAL_CHUNKS, type RevealUniform } from "./reveal";
import { lookMaterial } from "./sky";
import { NEEDLE_LIES, needleAt, needlePoint, scissorsAt, tipsAt } from "./toolMotion";

/** Something the scissors cut: in which step, in which of its moves what they cut off goes, and how they lie there (the geometry package's cuts.ts). */
export interface SceneCut {
  readonly step: number;
  readonly goes: "trim" | "cut";
  readonly cut: Cut;
}

/** A drop of cement that the needle brings: in which step, and how it goes there (the geometry package's cement.ts). */
export interface SceneDrop {
  readonly step: number;
  readonly motion: CementMotion;
}

/** A thread in hand, for the bobbin that it comes out of, with the thread's own colour, which is on the spool. */
export interface SceneSpool extends HasThread {
  readonly color: string;
}

/** The tools of a pattern, as the scene gets them. */
export interface SceneTools {
  readonly kind: "tools";
  /** Changes whenever the pattern or what was built of it does. */
  readonly key: string;
  /** The first step that a tool goes by, and the others. */
  readonly step: number;
  readonly changedBy: readonly number[];
  readonly look: Look;
  readonly cuts: readonly SceneCut[];
  readonly drops: readonly SceneDrop[];
  readonly threads: readonly SceneSpool[];
  /** Where on the armature's axis the middle of its tying zone is. How far that is from the eye is how far the fly is. */
  readonly middle_mm: number;
}

/** When a tool is drawn: after all that is solid, which three.js draws before anything it takes for see-through, and before the faint fibers at 0 and all the rest of those. The bare armature alone, which is solid, has a lower number. */
export const TOOL_ORDER = -0.5;

/** From how near the eye on a tool fades, and where it is gone, as shares of how far the fly is. */
const NEAR = { fades: 0.72, gone: 0.55 } as const;

/** How solid a tool is where it is so many times as far from the eye as the fly is, from 0 to 1. */
export const nearEye = (asFar: number): number => ease(Math.min(1, Math.max(0, (asFar - NEAR.gone) / (NEAR.fades - NEAR.gone))));

/** How far a step is, for a tool that goes by it. */
type RevealOf = (step: number) => Reveal;

/** One tool. `show` puts it where it is when each step is so far on, and says how much of it is seen. */
interface Tool {
  readonly object: Object3D;
  readonly show: (of: RevealOf) => number;
  readonly made: readonly { dispose: () => void }[];
  readonly material: MeshStandardMaterial;
}

/** What a shape is drawn with: its own buffers, and a colour for each vertex by what its part is made of. `thread` is the colour of what is on its spool, if it has one. */
function toolGeometry(shape: ToolShape, thread: string = TOOL_COLORS.dark): BufferGeometry {
  const geometry = toBufferGeometry(shape);
  const inks = TOOL_PARTS.map((part) => new Color({ ...TOOL_COLORS, thread }[part]).toArray());
  geometry.setAttribute("color", new BufferAttribute(Float32Array.from({ length: 3 * shape.vertexCount }, (_, i) => inks[shape.parts[Math.floor(i / 3)]!]![i % 3]!), 3));
  return geometry;
}

/** How much of a tool is drawn that is drawn whole: more than any is long, in millimetres. */
const WHOLE_MM = 1e6;

/** From which share of what is drawn of a tool on that fades. */
const FADES_FROM = 0.55;

/** What a tool is drawn with: metal in the colours of its parts, that fades near the eye. `away_mm` is how far the fly is, and `onBeforeRender` of a mesh sets it. `shows_mm` is how much of the tool is drawn, from its working end on. */
function toolMaterial(look: Look, sky: Texture | null, away_mm: RevealUniform, shows_mm: RevealUniform = { value: WHOLE_MM }): MeshStandardMaterial {
  const material = lookMaterial(look, sky);
  material.vertexColors = true;
  material.transparent = true;
  // What is all but gone hides nothing behind it.
  material.alphaTest = 0.01;
  giveLines(material, "tool", (shaders) => {
    Object.assign(shaders.uniforms, { away: away_mm, shows: shows_mm });
    const vertex = insertLines(shaders.vertexShader, REVEAL_CHUNKS.vertexCommon, "varying float vDeep;\nvarying float vBehind;", "after");
    shaders.vertexShader = insertLines(vertex, GLASS_CHUNKS.vertexProject, `\tvDeep = -(modelViewMatrix * vec4(position.x, 0.0, 0.0, 1.0)).z;\n\tvBehind = ${TOOL_SIZE.toFixed(2)} * position.x;`, "after");
    const fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "uniform float away;\nuniform float shows;\nvarying float vDeep;\nvarying float vBehind;", "after");
    shaders.fragmentShader = insertLines(
      fragment,
      REVEAL_CHUNKS.fragmentClip,
      `\tdiffuseColor.a *= smoothstep(${NEAR.gone.toFixed(2)}, ${NEAR.fades.toFixed(2)}, vDeep / away) * (1.0 - smoothstep(${FADES_FROM.toFixed(2)} * shows, shows, vBehind));`,
      "before",
    );
  });
  return material;
}

/** What is written of a tool that hides what is behind it: one that is whole, and whose working end is not near the eye. */
const hides = (opacity: number, asFar = 1): boolean => opacity >= 1 && nearEye(asFar) >= 1;

/** A mesh of a tool, whose working end is at its origin. No tap hits it. */
function toolMesh(geometry: BufferGeometry, material: MeshStandardMaterial, middle_mm: number, away_mm: RevealUniform): Mesh<BufferGeometry, MeshStandardMaterial> {
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = TOOL_ORDER;
  mesh.raycast = () => undefined;
  const [middle, end] = [new Vector3(), new Vector3()];
  mesh.onBeforeRender = (_renderer, _scene, camera: Camera) => {
    // The armature's axis stays where it is in the picture, however the fly is turned about it.
    away_mm.value = Math.max(1e-3, -middle.set(middle_mm, 0, 0).applyMatrix4(camera.matrixWorldInverse).z);
    material.depthWrite = hides(material.opacity, -end.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z / away_mm.value);
  };
  return mesh;
}

/** Puts a tool, or a part of one, where it is: its working end at `at`, along `lies` from there, and its own Y axis on the side of `up`. */
function place(object: Object3D, at: V3, lies: V3, up: V3): void {
  const x = new Vector3(...lies).normalize();
  const z = new Vector3().crossVectors(x, new Vector3(...up)).normalize();
  object.matrixAutoUpdate = false;
  object.matrix.copy(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z).scale(new Vector3(TOOL_SIZE, TOOL_SIZE, TOOL_SIZE))).setPosition(...at);
  object.matrixWorldNeedsUpdate = true;
}

/** The scissors, one pair for every cut of the fly: two halves on one pin. */
function makeScissors({ cuts, look, middle_mm }: SceneTools, sky: Texture | null): Tool {
  const away_mm = { value: 1 };
  const [geometry, material] = [toolGeometry(scissorHalf()), toolMaterial(look, sky, away_mm)];
  const [moves, stays] = [toolMesh(geometry, material, middle_mm, away_mm), toolMesh(geometry, material, middle_mm, away_mm)];
  // The other half is the same one turned half round. It lies still along what is to be cut.
  stays.rotation.x = Math.PI;
  const object = new Group();
  object.add(moves, stays);
  return {
    object,
    made: [geometry, material],
    material,
    show: (of) => {
      const now = cuts.find(({ step, goes }) => (of(step).snip ?? 0) > 0 && (of(step)[goes] ?? 1) < 1);
      if (!now) return 0;
      const { snip = 1, [now.goes]: goes = 1 } = of(now.step);
      const { away_mm: off_mm, seen, open_deg } = scissorsAt(snip, goes);
      place(object, tipsAt(now.cut, off_mm), now.cut.lies, now.cut.opens);
      // About the pin, and not about its tip.
      const open = (open_deg * Math.PI) / 180;
      moves.rotation.z = -open;
      moves.position.set(PIN_MM * (1 - Math.cos(open)), PIN_MM * Math.sin(open), 0);
      return seen;
    },
  };
}

/** The needle that every drop of cement comes on. */
function makeNeedle({ drops, look, middle_mm }: SceneTools, sky: Texture | null): Tool {
  const away_mm = { value: 1 };
  const [geometry, material] = [toolGeometry(needleShape()), toolMaterial(look, sky, away_mm)];
  const object = toolMesh(geometry, material, middle_mm, away_mm);
  return {
    object,
    made: [geometry, material],
    material,
    show: (of) => {
      const now = drops.find(({ step }) => (of(step).touch ?? 0) > 0 && (of(step).spread ?? 1) < 1);
      if (!now) return 0;
      const { touch = 1, spread = 1 } = of(now.step);
      place(object, needlePoint(now.motion, touch, spread), NEEDLE_LIES, now.motion.out);
      return needleAt(touch, spread).seen;
    },
  };
}

/** The bobbin that a thread in hand comes out of. */
function makeBobbin(thread: SceneSpool, { look, middle_mm }: SceneTools, sky: Texture | null): Tool {
  const [away_mm, shows_mm] = [{ value: 1 }, { value: 1 }];
  const [geometry, material] = [toolGeometry(bobbinShape(), thread.color), toolMaterial(look, sky, away_mm, shows_mm)];
  const object = toolMesh(geometry, material, middle_mm, away_mm);
  return {
    object,
    made: [geometry, material],
    material,
    show: (of) => {
      const pose = heldPoseOf(thread, of);
      if (!pose || isLaidDown(thread.hand, of)) return 0;
      const now = withBobbin(thread.hand, pose, pose.toward_deg);
      if (now.seen === 0) return 0;
      // Its legs are in the plane of the hook while it hangs, so the tier sees the spool from its side. Pointing along the hook it is a round tube, whichever way up.
      place(object, now.mouth, now.tube, Math.abs(now.tube[0]) < 0.999 ? [1, 0, 0] : [0, 1, 0]);
      shows_mm.value = now.shows_mm;
      return now.seen;
    },
  };
}

/** Makes a pattern's tools ready to draw. `sky` is what they reflect. */
export function makeTools(tools: SceneTools, sky: Texture | null): Drawn {
  const steps = [tools.step, ...tools.changedBy];
  const made = [...(tools.cuts.length > 0 ? [makeScissors(tools, sky)] : []), ...(tools.drops.length > 0 ? [makeNeedle(tools, sky)] : []), ...tools.threads.map((thread) => makeBobbin(thread, tools, sky))];
  const mesh = new Group();
  mesh.add(...made.map(({ object }) => object));
  const showOne = ({ object, material }: Tool, seen: number): void => {
    object.visible = seen > 0;
    material.opacity = seen;
    // One that fades is seen through, and what is drawn after it and behind it shows. Near the eye it does so too, which is known as it is drawn.
    material.depthWrite = hides(seen);
  };
  return {
    mesh,
    show: (...reveals) => {
      const of: RevealOf = (step) => reveals[steps.indexOf(step)] ?? {};
      for (const tool of made) showOne(tool, tool.show(of));
      mesh.visible = made.some(({ object }) => object.visible);
    },
    // The finished fly has no tool, so its programs would first be made in the middle of a step.
    warm: () => {
      for (const tool of made) showOne(tool, 1);
      mesh.visible = true;
    },
    // The focus ring goes round the fly and not round what is held at it.
    reachAt: () => 0,
    xray: NO_XRAY,
    dispose: () => {
      for (const each of made.flatMap((tool) => tool.made)) each.dispose();
    },
  };
}
