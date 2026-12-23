import { Color, FrontSide, MeshStandardMaterial, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { addGlass, glassOf, GLASS_CHUNKS } from "../src/scene/glass";
import { beadGlass, bodyGlass, threadGlass, type GlassLook } from "../src/scene/look";
import { REVEAL_CHUNKS, type Shaders } from "../src/scene/reveal";

const look: GlassLook = { color: "#804020", face: 0.2, rim: 0.9 };
/** The shaders of the installed three.js's unlit material, as it hands them to onBeforeCompile. */
const basic = (): Shaders => ({ vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader, uniforms: {} });
const count = (text: string, part: string): number => text.split(part).length - 1;

describe("the film's lines", () => {
  it("go into the installed three.js's unlit shaders, at chunks that are there once each", () => {
    const { vertexShader, fragmentShader } = ShaderLib.basic;
    for (const chunk of [REVEAL_CHUNKS.vertexCommon, REVEAL_CHUNKS.vertexBegin, GLASS_CHUNKS.vertexProject]) expect(count(vertexShader, chunk), chunk).toBe(1);
    for (const chunk of [REVEAL_CHUNKS.fragmentCommon, REVEAL_CHUNKS.fragmentClip, GLASS_CHUNKS.fragmentLast]) expect(count(fragmentShader, chunk), chunk).toBe(1);
    const shaders = basic();
    addGlass(shaders, look);
    // It takes the place of all the colour worked out before it, the screen's own conversion too.
    const last = shaders.fragmentShader.lastIndexOf("gl_FragColor");
    expect(last).toBeGreaterThan(shaders.fragmentShader.indexOf("#include <colorspace_fragment>"));
    expect(shaders.fragmentShader.slice(last)).toContain("gl_FragColor = vec4(ink * film_a, film_a);");
    // The normal is worked out here: the unlit shader has none unless something asks for it.
    expect(shaders.vertexShader.indexOf("vFacing = normalMatrix * normal;")).toBeGreaterThan(shaders.vertexShader.indexOf(GLASS_CHUNKS.vertexProject));
  });

  it("throw where a chunk is missing, and do not go on without it", () => {
    for (const chunk of [REVEAL_CHUNKS.vertexCommon, GLASS_CHUNKS.vertexProject]) {
      const shaders = basic();
      shaders.vertexShader = shaders.vertexShader.replace(chunk, "");
      expect(() => addGlass(shaders, look), chunk).toThrow(chunk);
    }
    for (const chunk of [REVEAL_CHUNKS.fragmentCommon, GLASS_CHUNKS.fragmentLast]) {
      const shaders = basic();
      shaders.fragmentShader = shaders.fragmentShader.replace(chunk, "");
      expect(() => addGlass(shaders, look), chunk).toThrow(chunk);
    }
  });

  it("have the material's colour as the library writes it, and how thick the film is", () => {
    const shaders = basic();
    addGlass(shaders, look);
    const { ink, film } = shaders.uniforms as { ink: { value: Color }; film: { value: number[] } };
    expect(ink.value.toArray().map((part) => Math.round(255 * part))).toEqual([0x80, 0x40, 0x20]);
    expect(film.value).toEqual([0.2, 0.9]);
  });
});

describe("how thick the film is", () => {
  /** The film's own line, run as JavaScript, where the surface and the line of sight have this for their `dot`. Like some graphics cards, JavaScript has no power of a number under 0. */
  const thick = (dot: number): number => {
    const shaders = basic();
    addGlass(shaders, look);
    const [, sum] = /float film_a = (.*);/.exec(shaders.fragmentShader)!;
    const run = new Function("film", "vFacing", "vToward", "normalize", "dot", "abs", "max", "pow", "mix", `return ${sum}`) as (...given: unknown[]) => number;
    return run({ x: look.face, y: look.rim }, null, null, () => null, () => dot, Math.abs, Math.max, Math.pow, (a: number, b: number, share: number) => a + (b - a) * share);
  };

  it("goes from its face to its rim, the same from behind", () => {
    expect(thick(1)).toBeCloseTo(look.face, 9);
    expect(thick(0)).toBeCloseTo(look.rim, 9);
    expect(thick(-0.6)).toBe(thick(0.6));
    const falls = [0, 0.2, 0.4, 0.6, 0.8, 1].map(thick);
    expect(falls).toEqual([...falls].sort((a, b) => b - a));
  });

  it("is its face where one looks exactly straight at it, though a rounded `dot` is a hair over 1 there", () => {
    for (const dot of [1 + 2 ** -23, -1 - 2 ** -22]) expect(thick(dot)).toBeCloseTo(look.face, 9);
  });
});

describe("a film for a solid", () => {
  it("has the solid's own lines before its own, under a name that says both, and one name for one kind of lines", () => {
    const made = (key: string) => glassOf(new MeshStandardMaterial(), look, FrontSide, (shaders) => (shaders.uniforms.p = { value: 1 }), key);
    const film = made("reveal");
    const shaders = basic();
    film.onBeforeCompile(shaders as never, undefined as never);
    expect(Object.keys(shaders.uniforms)).toEqual(["p", "ink", "film"]);
    expect(film.customProgramCacheKey()).toBe("glass reveal");
    expect(made("reveal").customProgramCacheKey()).toBe(film.customProgramCacheKey());
    expect(made("whole").customProgramCacheKey()).not.toBe(film.customProgramCacheKey());
  });

  it("is thinner where one looks straight at it than at its rim, for each kind, and is never quite solid", () => {
    for (const of of [beadGlass, bodyGlass, threadGlass]) {
      const { color, face, rim } = of("#c46a32");
      expect(face).toBeGreaterThan(0);
      expect(rim).toBeGreaterThan(face);
      expect(rim).toBeLessThan(1);
      expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      // A short colour is the same one written long.
      expect(of("#c63")).toEqual(of("#cc6633"));
    }
  });
});
