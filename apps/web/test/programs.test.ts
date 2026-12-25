/**
 * Which of three.js's programs each material of a fly is drawn with. three.js
 * keeps one program for all materials that name the same one, so two materials
 * whose shaders differ must not: the second would be drawn with the lines of
 * the first. That is how the whip finish once lost its lip (reveal.ts,
 * giveLines).
 */
import { readdirSync, readFileSync } from "node:fs";
import { Material, Mesh, ShaderLib, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import { loadContent } from "../src/content";
import { playLayers } from "../src/scene/layers";
import { shellLook } from "../src/scene/look";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { makeShell } from "../src/scene/ShellMesh";

const patterns = new URL("../../../content/patterns/", import.meta.url);
const content = loadContent(armaturesJson, materialsJson, Object.fromEntries(readdirSync(patterns).map((file) => [file, JSON.parse(readFileSync(new URL(file, patterns), "utf8")) as unknown])));

const materialsOf = (object: Object3D): Material[] => {
  const all: Material[] = [];
  object.traverse((each) => {
    if (each instanceof Mesh) all.push(each.material as Material);
  });
  return all;
};

/** The materials of a fly's layers, drawn afresh, the films X-ray draws them with (xray.ts), and those of each of its bodies as a plain shell, which no pattern of the library has now that its fibers are built. */
function materialsOfFly(entry: (typeof content.patterns)[number]): Material[] {
  if (!entry.ok) throw new Error(`${entry.file} loads`);
  const { layers, timeline } = scenePatternOf(entry, content.materials);
  const shells = layers.flatMap((layer) => (layer.kind === "body" ? [makeShell({ ...layer, kind: "shell", look: shellLook(layer.fibers.ramp) })] : []));
  return [...playLayers(layers, timeline, null), ...shells].flatMap(({ mesh, xray }) => [...materialsOf(mesh), ...xray.glass.map(({ worn }) => [worn].flat()[0]!)]);
}
const FLIES = content.patterns.map((entry) => ({ file: entry.file, materials: materialsOfFly(entry) }));

/** What three.js goes by: the kind of material, whose shaders it starts from, and the name of the lines added to them. The settings it goes by as well only tell more of them apart. */
const programOf = (material: Material): string => `${material.type} ${material.customProgramCacheKey()}`;

/** The text of a material's own shaders. */
function textOf(material: Material): string {
  const { vertexShader, fragmentShader } = material.type === "MeshBasicMaterial" ? ShaderLib.basic : ShaderLib.standard;
  const shaders: Shaders = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shaders as never, undefined as never);
  return `${material.type}\n${shaders.vertexShader}\n${shaders.fragmentShader}`;
}

/** The programs that are asked for by materials with different shaders. */
function clashes(materials: readonly Material[]): string[] {
  const texts = new Map<string, Set<string>>();
  for (const material of materials) texts.set(programOf(material), (texts.get(programOf(material)) ?? new Set()).add(textOf(material)));
  return [...texts].flatMap(([program, { size }]) => (size > 1 ? [program] : []));
}

const all = FLIES.flatMap(({ materials }) => materials);

describe("the programs a fly is drawn with", () => {
  it("have the same shaders wherever two materials ask for the same one, over all the flies together", () => {
    for (const { file, materials } of FLIES) expect(materials.length, file).toBeGreaterThan(2);
    expect(clashes(all)).toEqual([]);
  });

  it("are one for all materials with the same shaders, whatever is drawn with them", () => {
    const programs = new Map<string, Set<string>>();
    for (const material of all) programs.set(textOf(material), (programs.get(textOf(material)) ?? new Set()).add(programOf(material)));
    for (const names of programs.values()) expect([...names]).toHaveLength(1);
    // The lead and the thread base, the whip finishes and the turns that tie a body off, the tied-in wire and the loose end. The films: the two bodies, the threads that bind, the whip finish and a plain shell.
    const count = (name: string) => all.filter((material) => material.customProgramCacheKey() === name).length;
    for (const name of ["reveal", "reveal lip walled", "thinner", "body", "glass body", "glass reveal", "glass reveal lip"]) expect(count(name), name).toBeGreaterThan(1);
  });

  it("are named by every material that adds lines to three.js's own", () => {
    const [added, plain] = [all.filter((material) => Object.hasOwn(material, "onBeforeCompile")), all.filter((material) => !Object.hasOwn(material, "onBeforeCompile"))];
    for (const material of added) expect(Object.hasOwn(material, "customProgramCacheKey"), programOf(material)).toBe(true);
    // The bead and the rib add none.
    expect(plain.length).toBeGreaterThan(0);
  });

  it("would clash if three.js went by the functions that add the lines, as it does where they are not named", () => {
    const unnamed = materialsOfFly(content.patterns.find(({ file }) => file === "pheasant-tail-nymph-bh.json")!);
    for (const material of unnamed) delete (material as Partial<Material>).customProgramCacheKey;
    expect(clashes(unnamed).length).toBeGreaterThan(0);
  });
});
