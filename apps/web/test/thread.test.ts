import { bareRadiusProfile, buildArmature, threadWrap } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile } from "@hnyta/schema";
import { MeshStandardMaterial, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import { segmentsFor } from "../src/play";
import { THREAD_FINISH } from "../src/scene/look";
import { addReveal, REVEAL_CHUNKS, type Shaders } from "../src/scene/reveal";
import { makeThread } from "../src/scene/ThreadMesh";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const g = buildArmature(armatures["nymph_2xl_2xh"]!, "14");
const result = threadWrap({ material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15 }, g, bareRadiusProfile(g), 0, materials);
const thread = { key: "k", wrap: result.geometry, color: "#111", totalTurns: result.totalTurns };

/** The shaders three.js builds a MeshStandardMaterial from, as onBeforeCompile receives them. */
const standard = (): Shaders => ({ vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} });

describe("the reveal's shader lines", () => {
  it("fit the installed three.js's standard material, each chunk found once", () => {
    for (const [name, chunk] of Object.entries(REVEAL_CHUNKS)) {
      const source = name.startsWith("vertex") ? ShaderLib.standard.vertexShader : ShaderLib.standard.fragmentShader;
      expect(source.split(chunk).length - 1, chunk).toBe(1);
    }
  });

  it("pass u from each vertex to its fragments, and discard every fragment past p, before anything else is done with it", () => {
    const shaders = standard();
    const p = { value: 0.25 };
    addReveal(shaders, p);
    expect(shaders.uniforms.p).toBe(p);
    const vertex = shaders.vertexShader;
    expect(vertex.indexOf("attribute float u;")).toBeGreaterThan(vertex.indexOf(REVEAL_CHUNKS.vertexCommon));
    expect(vertex.indexOf("vU = u;")).toBeGreaterThan(vertex.indexOf(REVEAL_CHUNKS.vertexBegin));
    const fragment = shaders.fragmentShader;
    expect(fragment.indexOf("uniform float p;")).toBeGreaterThan(fragment.indexOf(REVEAL_CHUNKS.fragmentCommon));
    const discard = fragment.indexOf("if (vU > p) discard;");
    expect(discard).toBeGreaterThan(fragment.indexOf("void main()"));
    expect(discard).toBeLessThan(fragment.indexOf(REVEAL_CHUNKS.fragmentClip));
    // Nothing else changed: taking the added lines out gives three.js's shaders back.
    const strip = (source: string) =>
      source
        .replace("\nattribute float u;\nvarying float vU;", "")
        .replace("\n\tvU = u;", "")
        .replace("\nuniform float p;\nvarying float vU;", "")
        .replace("\tif (vU > p) discard;\n", "");
    expect(strip(vertex)).toBe(ShaderLib.standard.vertexShader);
    expect(strip(fragment)).toBe(ShaderLib.standard.fragmentShader);
  });

  it("refuse shaders that lack a chunk, or hold one twice, rather than draw the thread whole", () => {
    expect(() => addReveal({ ...standard(), fragmentShader: "void main() {}" }, { value: 0 })).toThrow(/exactly once/);
    const twice = standard();
    twice.vertexShader += `\n${REVEAL_CHUNKS.vertexBegin}`;
    expect(() => addReveal(twice, { value: 0 })).toThrow(/exactly once/);
    // The message names the chunk that is missing: here the fragment shader's first.
    expect(() => addReveal({ ...standard(), fragmentShader: "void main() {}" }, { value: 0 })).toThrow(
      "the shader should hold #include <common> exactly once",
    );
  });

  it("take a chunk that opens the shader", () => {
    const shaders = standard();
    shaders.vertexShader = shaders.vertexShader.slice(shaders.vertexShader.indexOf(REVEAL_CHUNKS.vertexCommon));
    expect(shaders.vertexShader.startsWith(REVEAL_CHUNKS.vertexCommon)).toBe(true);
    expect(() => addReveal(shaders, { value: 0 })).not.toThrow();
    expect(shaders.vertexShader.startsWith(`${REVEAL_CHUNKS.vertexCommon}\nattribute float u;`)).toBe(true);
  });

  it("are the chunks three.js names them by", () => {
    expect(REVEAL_CHUNKS).toEqual({
      vertexCommon: "#include <common>",
      vertexBegin: "#include <begin_vertex>",
      fragmentCommon: "#include <common>",
      fragmentClip: "#include <clipping_planes_fragment>",
    });
  });
});

describe("a thread made ready to draw", () => {
  it("shares the wrap's buffers, u among them", () => {
    const handle = makeThread(thread);
    expect(handle.geometry.getAttribute("position").array).toBe(result.geometry.positions);
    expect(handle.geometry.getAttribute("normal").array).toBe(result.geometry.normals);
    expect(handle.geometry.getAttribute("u").array).toBe(result.geometry.u);
    expect(handle.geometry.getIndex()!.array).toBe(result.geometry.indices);
    expect(handle.geometry.boundingSphere).not.toBeNull();
  });

  it("is matte, in the library's colour, and drawn a little in front of what it lies on", () => {
    const { material } = makeThread(thread);
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect(material.color.getHexString()).toBe("111111");
    expect(material.metalness).toBe(THREAD_FINISH.metalness);
    expect(material.roughness).toBe(THREAD_FINISH.roughness);
    expect(THREAD_FINISH).toEqual({ metalness: 0, roughness: 0.8 });
    expect(material.polygonOffset).toBe(true);
    expect(material.polygonOffsetFactor).toBe(-1);
    expect(material.polygonOffsetUnits).toBe(-1);
  });

  it("draws the segments up to p and hands p to the shader", () => {
    const handle = makeThread(thread);
    const shaders = standard();
    handle.material.onBeforeCompile(shaders as never, undefined as never);
    const p = shaders.uniforms.p as { value: number };
    for (const value of [0, 0.3, 0.5, 1]) {
      handle.reveal(value);
      expect(p.value).toBe(value);
      expect(handle.geometry.drawRange.start).toBe(0);
      expect(handle.geometry.drawRange.count).toBe(6 * segmentsFor(result.geometry.u, result.geometry.sectionCount, value));
    }
    expect(handle.geometry.drawRange.count).toBe(result.geometry.indices.length);
  });

  it("gives each thread its own p, though they share one shader program", () => {
    const a = makeThread(thread);
    const b = makeThread(thread);
    expect(a.material.customProgramCacheKey()).toBe(b.material.customProgramCacheKey());
    const sa = standard();
    const sb = standard();
    a.material.onBeforeCompile(sa as never, undefined as never);
    b.material.onBeforeCompile(sb as never, undefined as never);
    a.reveal(0.2);
    b.reveal(0.9);
    expect((sa.uniforms.p as { value: number }).value).toBe(0.2);
    expect((sb.uniforms.p as { value: number }).value).toBe(0.9);
  });
});
