import { bareRadiusProfile, buildArmature, profileRadiusAt, threadWrap } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile } from "@hnyta/schema";
import { MeshStandardMaterial, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import { segmentsFor } from "../src/play";
import { THREAD_FINISH } from "../src/scene/look";
import { addReveal, REVEAL_CHUNKS, type Shaders } from "../src/scene/reveal";
import { makeThread, type SceneThread } from "../src/scene/ThreadMesh";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const g = buildArmature(armatures["nymph_2xl_2xh"]!, "14");
const result = threadWrap({ material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15 }, g, bareRadiusProfile(g), 0, materials);
const thread: SceneThread = { kind: "thread", key: "k", step: 0, wrap: result.geometry, radiusAt: (x_mm) => profileRadiusAt(result.over, x_mm / g.tyingZone.length_mm), color: "#111", covers: [] };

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

  it("with a lip cut one pixel further on, and are otherwise the same", () => {
    const [plain, lip] = [standard(), standard()];
    const p = { value: 0.25 };
    addReveal(plain, p);
    addReveal(lip, p, true);
    expect(lip.uniforms.p).toBe(p);
    expect(lip.vertexShader).toBe(plain.vertexShader);
    expect(lip.fragmentShader).toBe(plain.fragmentShader.replace("if (vU > p) discard;", "if (vU - fwidth(vU) > p) discard;"));
    expect(lip.fragmentShader).not.toBe(plain.fragmentShader);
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
    const { geometry } = makeThread(thread).mesh;
    expect(geometry.getAttribute("position").array).toBe(result.geometry.positions);
    expect(geometry.getAttribute("normal").array).toBe(result.geometry.normals);
    expect(geometry.getAttribute("u").array).toBe(result.geometry.u);
    expect(geometry.getIndex()!.array).toBe(result.geometry.indices);
    expect(geometry.boundingSphere).not.toBeNull();
  });

  it("is matte, in the library's colour, and drawn a little in front of what it lies on, by the same however it is turned", () => {
    const { material } = makeThread(thread).mesh;
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect(material.color.getHexString()).toBe("111111");
    expect(material.metalness).toBe(THREAD_FINISH.metalness);
    expect(material.roughness).toBe(THREAD_FINISH.roughness);
    expect(THREAD_FINISH).toEqual({ metalness: 0, roughness: 0.8 });
    expect(material.polygonOffset).toBe(true);
    expect(material.polygonOffsetUnits).toBe(-1);
    // Pulled by its slope as well, a turn of thread seen edge on showed through the abdomen that covers it.
    expect(material.polygonOffsetFactor).toBe(0);
  });

  it("draws the segments up to p and hands p to the shader", () => {
    const { mesh, show } = makeThread(thread);
    const { geometry, material } = mesh;
    const shaders = standard();
    material.onBeforeCompile(shaders as never, undefined as never);
    const p = shaders.uniforms.p as { value: number };
    for (const value of [0, 0.3, 0.5, 1]) {
      show({ wind: value });
      expect(p.value).toBe(value);
      // Before any of it is wound there is nothing to draw, and nothing to tap.
      expect(mesh.visible).toBe(value > 0);
      expect(geometry.drawRange.start).toBe(0);
      expect(geometry.drawRange.count).toBe(6 * segmentsFor(result.geometry.u, result.geometry.sectionCount, value));
    }
    expect(geometry.drawRange.count).toBe(result.geometry.indices.length);
  });

  it("reaches as far from the axis as the surface it leaves, where it has been wound and nowhere else", () => {
    const { reachAt } = makeThread(thread);
    const L = g.tyingZone.length_mm;
    const bare = g.bareRadius_mm;
    for (const wind of [0, 0.3, 0.7, 1]) {
      for (let k = 0; k <= 100; k++) {
        const station = k / 100;
        // From 0.08 to 1, one turn after another: this much of it has been wound past this station. Within a turn of the end either answer will do.
        const past = wind - (station - 0.08) / 0.92;
        if (Math.abs(past) < 0.02 || Math.abs(station - 0.08) < 0.02) continue;
        const reach = reachAt(station * L, { wind });
        if (past > 0 && station > 0.08) expect(reach, `${wind} wound, station ${station}`).toBeCloseTo(bare + 0.03, 9);
        else expect(reach, `${wind} wound, station ${station}`).toBe(0);
      }
    }
    // A second layer runs back over the first, which stays where it is.
    const two = threadWrap({ material: "thread_8_0_black", from: 0.2, to: 0.8, pitch_mm: 0.15, layers: 2 }, g, bareRadiusProfile(g), 0, materials);
    const twice = makeThread({ ...thread, wrap: two.geometry, radiusAt: () => 0.3 });
    for (const wind of [0.55, 0.75, 1]) for (const station of [0.25, 0.5, 0.75]) expect(twice.reachAt(station * L, { wind })).toBe(0.3);
  });

  it("gives each thread its own p, though they share one shader program", () => {
    const a = makeThread(thread);
    const b = makeThread(thread);
    expect(a.mesh.material.customProgramCacheKey()).toBe(b.mesh.material.customProgramCacheKey());
    const sa = standard();
    const sb = standard();
    a.mesh.material.onBeforeCompile(sa as never, undefined as never);
    b.mesh.material.onBeforeCompile(sb as never, undefined as never);
    a.show({ wind: 0.2 });
    b.show({ wind: 0.9 });
    expect((sa.uniforms.p as { value: number }).value).toBe(0.2);
    expect((sb.uniforms.p as { value: number }).value).toBe(0.9);
  });
});
