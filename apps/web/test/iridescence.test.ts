import { pressedUnder, WING_DONE } from "@hnyta/geometry";
import { Color, ShaderLib, type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { makeBody } from "../src/scene/BodyMesh";
import { addStrips, makeFibers } from "../src/scene/FiberMesh";
import { GLINT_COLOR, GLINT_LIGHT, GLINT_TURNS, glintAt, GLINTS_WITHIN, glintVertex, LEANS, litAt, rampUniform } from "../src/scene/iridescence";
import { SHELL_FINISH, underFibersLook, type ColorRamp } from "../src/scene/look";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { rampAt, stripsOf } from "../src/scene/strips";

const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
const [entry] = content.patterns;
if (!entry?.ok) throw new Error("the nymph loads");
const { layers, steps } = scenePatternOf(entry, content.materials);
const [abdomen, thorax] = layers.flatMap((layer) => (layer.kind === "body" ? [layer] : [])) as [Extract<(typeof layers)[number], { kind: "body" }>, Extract<(typeof layers)[number], { kind: "body" }>];
const { ramp, iridescence } = thorax.fibers as { readonly ramp: ColorRamp; readonly iridescence: number };

/** Numbers spread evenly from 0 to 1. */
const EVEN = Array.from({ length: 400 }, (_, i) => (i + 0.5) / 400);
const degrees = (deg: number) => Math.cos((deg * Math.PI) / 180);
/** How bright a colour in linear light is to the eye. */
const lightOf = ([red, green, blue]: readonly number[]) => 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;

describe("a barbule's glint", () => {
  it("is at its brightest where the barbule is seen at a lean of its own, from either side, and gone a little way off it", () => {
    for (const own of [0, 0.2, 0.5, 0.75]) {
      expect(glintAt(LEANS * own, own)).toBe(1);
      expect(glintAt(-LEANS * own, own)).toBe(1);
      expect(glintAt(LEANS * own + GLINTS_WITHIN, own)).toBeCloseTo(1 / Math.E, 12);
      expect(glintAt(LEANS * own + 3 * GLINTS_WITHIN, own)).toBeLessThan(0.001);
    }
  });

  it("is seen on some from every side, and never on more than one in eight: the herl is dark at a glance, and never all dark", () => {
    for (let deg = 0; deg <= 90; deg += 3) {
      const share = EVEN.filter((own) => glintAt(degrees(deg), own) > 0.2).length / EVEN.length;
      expect(share, `seen at ${deg} degrees`).toBeGreaterThan(0.05);
      expect(share, `seen at ${deg} degrees`).toBeLessThan(0.125);
    }
    // Nearly half of them never do: no angle has a cosine past 1.
    const never = EVEN.filter((own) => [...EVEN, 1].every((leaning) => glintAt(leaning, own) < 0.2)).length / EVEN.length;
    expect(never).toBeGreaterThan(0.4);
    expect(never).toBeLessThan(0.5);
  });

  it("swells and fades smoothly as the fly is turned: by no more than a quarter for a degree, and never from nothing to all at once", () => {
    let most = 0;
    for (const own of [0, 0.1, 0.35, 0.6, 0.76]) for (let deg = 0; deg < 90; deg += 0.5) most = Math.max(most, Math.abs(glintAt(degrees(deg + 1), own) - glintAt(degrees(deg), own)));
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThan(0.25);
  });

  it("leaves a material that is not iridescent as it is, and takes that much of the light from one that is, but where it glints", () => {
    for (const leaning of [0, 0.4, 1]) for (const own of [0, 0.3, 0.9]) expect(litAt(0.4, leaning, own, 1, 0)).toEqual({ share: 0.4, light: 1 });
    const dark = litAt(0.2, 1, 0, 1, 0.8);
    expect(dark.share).toBeCloseTo(0.2, 9);
    expect(dark.light).toBeCloseTo(0.2, 9);
    const bright = litAt(0.2, LEANS * 0.3, 0.3, 1, 0.8);
    expect(bright.share).toBeCloseTo(0.2 + GLINT_TURNS * 0.8, 9);
    expect(bright.light).toBeCloseTo(0.2 + GLINT_LIGHT * 0.8, 9);
  });

  it("is less the deeper the barbule lies, and nothing at the core, where there is no light to mirror", () => {
    const glintOf = (out: number) => litAt(0.2, LEANS * 0.3, 0.3, out, 0.8);
    expect(glintOf(0)).toEqual({ share: 0.2, light: expect.closeTo(0.2, 9) });
    for (const out of [0.25, 0.5]) expect(glintOf(out).light - 0.2).toBeCloseTo(out * (glintOf(1).light - 0.2), 9);
  });

  it("on the nymph's herl leaves four in five of the barbules darker than the darkest colour of its ramp, and lights the rest well past it", () => {
    const colorAt = rampAt(ramp);
    const darkest = Math.min(...ramp.map((hex) => lightOf(new Color(hex).toArray())));
    for (const deg of [10, 45, 80]) {
      const lights = EVEN.map((own) => {
        const { share, light } = litAt(0.1, degrees(deg), own, 1, iridescence);
        return lightOf(colorAt(share)) * light;
      }).sort((a, b) => a - b);
      expect(lights[Math.floor(0.8 * lights.length)]!, `seen at ${deg} degrees`).toBeLessThan(darkest);
      expect(lights.at(-1)!, `seen at ${deg} degrees`).toBeGreaterThan(8 * darkest);
    }
  });
});

describe("the shader's own sums", () => {
  it("are glintAt and litAt, and the ramp is met in it as strips.ts has it", () => {
    /** The shader's functions, run here: they are JavaScript once the types are off them and what reckons with a whole colour is a call. */
    const source = glintVertex(ramp.length);
    const bodyOf = (fn: string, given: string) => new RegExp(`${fn}\\(${given}\\) \\{([^}]*)\\}`).exec(source)![1]!.replace(/\b(float|int) (?=\w+ =)/g, "const ");
    const colors = Array.from({ length: ramp.length }, (_, i) => rampUniform(ramp).slice(3 * i, 3 * i + 3));
    const [liesLine, glintLine, colorLine] = GLINT_COLOR.split("\n").map((line) => line.trim()) as [string, string, string];
    const share = /rampAt\(([^;]*)\) \* lit\.y \* (\([^;]*\));/.exec(colorLine)!;
    const lines = `
      const { exp, abs, min } = Math;
      const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
      const int = Math.floor;
      const float = Number;
      const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
      const dot = () => leaning;
      const [vNormal, toward] = [null, null];
      const rampAt = (share) => {${bodyOf("rampAt", "float share")}};
      const glintAt = (leaning, own) => {${bodyOf("glintAt", "float leaning, float own")}};
      ${liesLine.replace("float lies", "const lies")}
      ${glintLine.replace("float glint", "const glint")}
      return { color: rampAt(${share[1]!}), light: ${share[2]!} };`;
    const run = new Function("ramp", "iridescence", "lit", "aside", "leaning", lines) as (...given: unknown[]) => { readonly color: readonly number[]; readonly light: number };
    const colorAt = rampAt(ramp);
    const lightAt = (depth: number): number => {
      const { lit } = stripsOf({ barbs: { ...thorax.fibers.bundle.barbs, fiberCount: 0, pointCount: 0, starts: Uint32Array.of(0) }, barbules: { ...thorax.fibers.bundle.barbules, depth: thorax.fibers.bundle.barbules.depth.map(() => depth) } }, ramp);
      return lit[1]!;
    };
    for (const shade of [0, 0.15, 0.4, 1]) {
      for (const leaning of [-0.9, 0, 0.3, 0.71, 1]) {
        for (const own of [0, 0.22, 0.55, 0.77, 0.95]) {
          // The light strips.ts lets a barbule keep says how deep it lies.
          for (const depth of [0, 0.4, 1]) {
            const [here, there] = [litAt(shade, leaning, own, 1 - depth, iridescence), run(colors, iridescence, { x: shade, y: lightAt(depth), z: own }, { z: 0 }, leaning)];
            expect(there.light).toBeCloseTo(here.light, 2);
            expect(there.color).toEqual(colorAt(here.share).map((value) => expect.closeTo(value, 3)));
          }
          // The quill itself keeps its place on the ramp, and does not glint.
          const quill = run(colors, iridescence, { x: shade, y: 1, z: own }, { z: 1 }, leaning);
          expect(quill.light).toBeCloseTo(1 - iridescence, 9);
          expect(quill.color).toEqual(colorAt(shade).map((value) => expect.closeTo(value, 6)));
        }
      }
    }
  });

  it("take a ramp's colours in linear light, and one of a single colour too", () => {
    expect(rampUniform(["#ffffff", "#000000", "#ff0000"])).toEqual([1, 1, 1, 0, 0, 0, 1, 0, 0].map((value) => expect.closeTo(value, 6)));
    expect(rampUniform(["#808080"])).toHaveLength(3);
    expect(glintVertex(1)).toContain("uniform vec3 ramp[1];");
    expect(glintVertex(1)).toContain("ramp[min(0, k + 1)]");
  });
});

describe("iridescent fibers made ready to draw", () => {
  type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;
  const shadersOf = ({ material }: Drawable): Shaders => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    material.onBeforeCompile(shaders as never, undefined as never);
    return shaders;
  };

  it("take their colour in the shader from what strips.ts says of them, their material's ramp and its iridescence, and other fibers do not", () => {
    const [herl, tail] = [makeFibers(thorax.fibers).meshes[0], makeFibers(abdomen.fibers).meshes[0]];
    expect([herl.geometry.hasAttribute("lit"), herl.geometry.hasAttribute("color")]).toEqual([true, false]);
    expect([tail.geometry.hasAttribute("lit"), tail.geometry.hasAttribute("color")]).toEqual([false, true]);
    expect(herl.geometry.getAttribute("lit").array).toEqual(stripsOf(thorax.fibers.bundle, ramp).lit);
    const { uniforms, vertexShader } = shadersOf(herl);
    expect(uniforms).toMatchObject({ iridescence: { value: iridescence }, ramp: { value: rampUniform(ramp) } });
    // The angle is known by then, and three.js has put its own colour on.
    expect(vertexShader.indexOf(GLINT_COLOR)).toBeGreaterThan(vertexShader.indexOf("vec3 toward = normalize"));
    expect(vertexShader.indexOf(GLINT_COLOR)).toBeGreaterThan(vertexShader.indexOf("#include <color_vertex>"));
    expect(shadersOf(tail).vertexShader).not.toMatch(/glint|ramp/);
  });

  it("mirror as much less along their quill as they give off less where they do not glint, so the quills of a dark herl are not grey between its turns", () => {
    const { uniforms, fragmentShader } = shadersOf(makeFibers(thorax.fibers).meshes[0]);
    expect(uniforms).toMatchObject({ iridescence: { value: iridescence } });
    expect(fragmentShader).toContain("material.specularF90 = 0.0400 * vQuill * (1.0 - iridescence);");
    expect(fragmentShader).toContain("material.specularColorBlended *= vQuill * (1.0 - iridescence);");
    expect(shadersOf(makeFibers(abdomen.fibers).meshes[0]).fragmentShader).not.toContain("(1.0 - iridescence)");
    // three.js has an iridescence of its own, for soap and oil. It declares it only where a material asks for it, and none here does.
    const declared = fragmentShader.replace(/#ifdef USE_IRIDESCENCE[\s\S]*?#endif/g, "").split("uniform float iridescence;").length - 1;
    expect(declared).toBe(1);
  });

  it("are programs of their own, by how many colours their ramp has, and wound or not", () => {
    const keysOf = (fibers: typeof thorax.fibers) => makeFibers(fibers).meshes.map(({ material }) => material.customProgramCacheKey());
    const wound = (makeBody(thorax).mesh.children as Drawable[]).map(({ material }) => material.customProgramCacheKey());
    const plain = keysOf({ bundle: thorax.fibers.bundle, ramp });
    const all = [...keysOf(thorax.fibers), ...wound, ...plain, ...keysOf({ ...thorax.fibers, ramp: ["#101010", "#202020"] })];
    expect(new Set(all).size).toBe(8);
    // Without any iridescence they are drawn as any other fibers are.
    expect(keysOf({ ...thorax.fibers, iridescence: 0 })).toEqual(plain);
  });

  it("stay so when they are moved: their light and their place on the ramp are written again", () => {
    const outcome = steps[9]!;
    if (outcome.status !== "built" || outcome.kind !== "wing_case") throw new Error("the nymph has its wing case");
    const { meshes, move } = makeFibers(thorax.fibers);
    const lit = meshes[0].geometry.getAttribute("lit");
    const { version } = lit as unknown as { version: number };
    const pressed = pressedUnder(outcome.wingCase, thorax.fibers.bundle, WING_DONE);
    move(pressed);
    expect((lit as unknown as { version: number }).version).toBeGreaterThan(version);
    const wanted = stripsOf(pressed, ramp).lit;
    expect(Buffer.from((lit.array as Float32Array).buffer).equals(Buffer.from(wanted.buffer))).toBe(true);
  });

  it("fit the shader wherever the strips' own lines do", () => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addStrips(shaders, { pixels: { value: 1 }, wide: { value: 1 } }, true, undefined, { ramp, iridescence });
    expect(shaders.vertexShader.split(GLINT_COLOR)).toHaveLength(2);
    expect(shaders.vertexShader.split("attribute vec3 lit;")).toHaveLength(2);
  });
});

describe("the shell under wound fibers", () => {
  it("is as much darker under iridescent ones as they are where they do not glint", () => {
    const light = (iridescent?: number) => lightOf(new Color(underFibersLook(["#808080"], iridescent).color).toArray());
    expect(underFibersLook(ramp, 0)).toEqual(underFibersLook(ramp));
    expect(underFibersLook(ramp, iridescence)).toMatchObject(SHELL_FINISH);
    // Linear light goes a little steeper than the 2.2th power this dark.
    for (const share of [0.3, 0.6, 0.8]) expect(light(share) / light()).toBeCloseTo(1 - share, 1);
    expect(light(1)).toBe(0);
    expect(makeBody(thorax).mesh.material.color.getHexString()).toBe(underFibersLook(ramp, iridescence).color.slice(1));
  });
});
