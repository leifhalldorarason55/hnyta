/**
 * The head cement as it is drawn: what of it is drawn at each moment and where,
 * that it is drawn after everything it lies on, what its lines do to
 * three.js's shaders, how far the ring goes round it and where a tap finds it.
 * The geometry package's tests have the film and the drop themselves.
 */
import { cementAt } from "@hnyta/geometry";
import { AddEquation, CustomBlending, MathUtils, OneFactor, OneMinusSrcAlphaFactor, Raycaster, ShaderChunk, ShaderLib, Vector3, type BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { revealAt } from "../src/play";
import { addCement, CEMENT_ORDER, makeCement, type SceneCement } from "../src/scene/CementMesh";
import { NO_XRAY } from "../src/scene/drawn";
import { GLASS_CHUNKS } from "../src/scene/glass";
import { playLayers } from "../src/scene/layers";
import { DROP_FILM } from "../src/scene/look";
import { cementPoseOf } from "../src/scene/poses";
import { REVEAL_CHUNKS, type Shaders } from "../src/scene/reveal";
import { makeRing } from "../src/scene/ring";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { dropAway } from "../src/scene/toolMotion";
import { setXray } from "../src/scene/xray";

const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
const [entry] = content.patterns;
if (!entry?.ok) throw new Error("the nymph loads");
const { layers, timeline } = scenePatternOf(entry, content.materials);
const layer = layers.find(({ kind }) => kind === "cement") as SceneCement;
const { cement } = layer;
const FILM = cement.filmIndexCount;
const ALL = cement.indices.length;

/** The shaders of the installed three.js's standard material, as it hands them to onBeforeCompile. */
const standard = (): Shaders => ({ vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} });

const attributeOf = (made: ReturnType<typeof makeCement>, name: string) => made.mesh.geometry.getAttribute(name) as BufferAttribute;

describe("the head cement of the nymph", () => {
  it("is its last layer, with the finish the library gives the cement", () => {
    expect(layer.kind).toBe("cement");
    expect(layer.step).toBe(12);
    expect(materialsJson.materials.head_cement_clear).toMatchObject({ kind: "cement", ...layer.finish });
    expect(makeCement(layer).mesh.material).toMatchObject({ metalness: 0, roughness: layer.finish.roughness });
  });

  it("is one mesh, and so one draw call: the film and the drop on the way, and the film alone once it is done", () => {
    const made = makeCement(layer);
    expect(made.mesh.children).toEqual([]);
    expect([made.mesh.material].flat()).toHaveLength(1);
    const { drawRange } = made.mesh.geometry;
    const seen = [{ touch: 0, spread: 0 }, { touch: 0.5, spread: 0 }, { touch: 1, spread: 0 }, { touch: 1, spread: 0.99 }, { touch: 1, spread: 1 }].map((reveal) => {
      made.show(reveal);
      return [made.mesh.visible, drawRange.start, drawRange.count];
    });
    // Before it begins it is not drawn, whatever its draw range was.
    expect(seen.map(([visible]) => visible)).toEqual([false, true, true, true, true]);
    expect(seen.slice(1).map(([, start, count]) => [start, count])).toEqual([[0, ALL], [0, ALL], [0, ALL], [0, FILM]]);
    expect([FILM / 3, ALL / 3]).toEqual([2040, 2040 + 528]);
  });

  it("is drawn where the geometry package says it is in every pose, but for the drop, which is as far from there as the needle that brings it, and writes to nothing of the package's", () => {
    const before = [cement.coat.positions, cement.coat.normals, cement.coat.wet].map((values) => Array.from(values));
    const made = makeCement(layer);
    for (const pose of [{ touch: 0.4, spread: 0 }, { touch: 1, spread: 0.3 }, { touch: 1, spread: 1 }, { touch: 0.2, spread: 0 }]) {
      const versions = ["position", "normal", "wet"].map((name) => attributeOf(made, name).version);
      made.show(pose);
      const { positions, normals, wet } = cementAt(cement, pose);
      const [away, film] = [dropAway(pose.touch), 3 * cement.filmVertexCount];
      expect(attributeOf(made, "position").array).toEqual(positions.map((value, i) => (i < film ? value : value + away[i % 3]!)));
      expect(Math.hypot(...away) > 0).toBe(pose.touch < 1);
      expect(attributeOf(made, "normal").array).toEqual(normals);
      expect(attributeOf(made, "wet").array).toEqual(wet);
      expect(["position", "normal", "wet"].map((name) => attributeOf(made, name).version)).toEqual(versions.map((version) => version + 1));
      // The held drop stands out of the band, and three.js leaves out what it takes to be out of sight.
      const { center, radius } = made.mesh.geometry.boundingSphere!;
      for (let v = 0; v < positions.length; v += 30) expect(center.distanceTo(new Vector3().fromArray(attributeOf(made, "position").array, v))).toBeLessThan(radius + 1e-6);
    }
    expect([cement.coat.positions, cement.coat.normals, cement.coat.wet].map((values) => Array.from(values))).toEqual(before);
    // The vertices of the drop are told from the film's, and never change that.
    expect(Array.from(attributeOf(made, "ball").array)).toEqual(Array.from({ length: cement.coat.vertexCount }, (_, v) => (v < cement.filmVertexCount ? 0 : 1)));
  });

  it("asks for a pose once for each moment, and for none while only the view is turned", () => {
    let asked = 0;
    const made = makeCement({ ...layer, at: (pose) => (asked++, layer.at(pose)) });
    made.show({ touch: 1, spread: 1 });
    expect(asked).toBe(0);
    for (const reveal of [{ touch: 0.5, spread: 0 }, { touch: 0.5, spread: 0 }, { touch: 0.6, spread: 0 }]) made.show(reveal);
    expect(asked).toBe(2);
    // A move that is left out is done.
    expect([cementPoseOf({}), cementPoseOf({ touch: 0.3, spread: 0 })]).toEqual([{ touch: 1, spread: 1 }, { touch: 0.3, spread: 0 }]);
  });

  it("lies over what is behind it as a clear film does: its own light is added, a share of the other is taken, and no depth is written", () => {
    const { material, renderOrder } = makeCement(layer).mesh;
    expect(material).toMatchObject({ transparent: true, depthWrite: false, depthTest: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    // Black scatters no light, so what the lamps make on it is its shine.
    expect(material.color.getHex()).toBe(0);
    expect(material.polygonOffset).toBe(true);
    // The thread it lies on is pulled forward too, by less.
    const whip = playLayers(layers, timeline, null)[layers.indexOf(layer) - 1]!.mesh as ReturnType<typeof makeCement>["mesh"];
    expect(material.polygonOffsetUnits).toBeLessThan(whip.material.polygonOffsetUnits);
    expect(renderOrder).toBe(CEMENT_ORDER);
    expect(CEMENT_ORDER).toBeLessThan(makeRing(0.2).mesh.renderOrder);
  });

  it("is the same with X-ray as without it", () => {
    const made = makeCement(layer);
    expect(made.xray).toBe(NO_XRAY);
    const [material, order] = [made.mesh.material, made.mesh.renderOrder];
    setXray([made], true);
    expect([made.mesh.material, made.mesh.renderOrder, made.mesh.visible]).toEqual([material, order, true]);
  });

  it("has the ring go round it between its two ends from when the drop begins to spread, and not round a drop that is held out", () => {
    const { reachAt } = makeCement(layer);
    const xs = Array.from({ length: cement.filmVertexCount }, (_, v) => cement.coat.positions[3 * v]!);
    const [front, rear] = [Math.min(...xs), Math.max(...xs)];
    const middle = (front + rear) / 2;
    for (const reveal of [{ touch: 0, spread: 0 }, { touch: 0.5, spread: 0 }, { touch: 1, spread: 0 }]) expect(reachAt(middle, reveal)).toBe(0);
    for (const reveal of [{ touch: 1, spread: 1e-6 }, { touch: 1, spread: 1 }]) {
      expect(reachAt(front, reveal)).toBe(layer.radiusAt(front));
      expect(reachAt(rear, reveal)).toBe(layer.radiusAt(rear));
      expect([reachAt(front - 1e-3, reveal), reachAt(rear + 1e-3, reveal)]).toEqual([0, 0]);
      expect(reachAt(middle, reveal)).toBe(layer.radiusAt(middle));
    }
    // As far out as its outermost vertex there, to the hundredth of a millimetre.
    const furthest = Math.max(...Array.from({ length: cement.filmVertexCount }, (_, v) => Math.hypot(cement.coat.positions[3 * v + 1]!, cement.coat.positions[3 * v + 2]!)));
    expect(Math.max(...xs.map((x) => reachAt(x, { touch: 1, spread: 1 })))).toBeGreaterThan(furthest - 1e-6);
  });

  it("is hit by a tap where it is drawn: the drop on its way, the band once it is done, and nothing before it begins", () => {
    const made = makeCement(layer);
    made.mesh.updateMatrixWorld();
    const { at, out, radius_mm } = cement.motion;
    const hitsAt = (reveal: Record<string, number>, height_mm: number) => {
      made.show(reveal);
      const away = dropAway(reveal.touch!);
      const place = new Vector3(at[0] + away[0], at[1] + out[1] * height_mm + away[1], at[2] + out[2] * height_mm + away[2]);
      return new Raycaster(new Vector3(place.x, place.y, -20), new Vector3(0, 0, 1)).intersectObject(made.mesh).length;
    };
    const held_mm = 1 + radius_mm;
    // Hidden, it has the finished film's places still, and a tap goes past them.
    expect([held_mm, 0].map((height_mm) => hitsAt({ touch: 0, spread: 0 }, height_mm))).toEqual([0, 0]);
    // A hair on, it is all but where it is held.
    expect(hitsAt({ touch: 0.001, spread: 0 }, held_mm)).toBeGreaterThan(0);
    expect(hitsAt({ touch: 1, spread: 0 }, held_mm)).toBe(0);
    expect(hitsAt({ touch: 1, spread: 1 }, held_mm)).toBe(0);
    expect(hitsAt({ touch: 1, spread: 1 }, 0)).toBeGreaterThan(0);
  });

  it("is let go of with its material", () => {
    const made = makeCement(layer);
    let freed = 0;
    for (const each of [made.mesh.geometry, made.mesh.material]) each.addEventListener("dispose", () => freed++);
    made.dispose();
    expect(freed).toBe(2);
  });

  it("goes on by its own two moves on the timeline, over a fly that is finished", () => {
    const drawn = playLayers(layers, timeline, null)[layers.indexOf(layer)]!;
    const part = timeline.parts[12]!;
    expect(drawn.part).toBe(12);
    expect(drawn.laterParts).toEqual([]);
    expect(part.stretches.map(({ move }) => move)).toEqual(["touch", "spread"]);
    const reveals = revealAt(timeline, (part.start_s + 0.6) / timeline.total_s);
    expect(reveals.slice(0, 12).every((reveal) => Object.values(reveal).every((share) => share === 1))).toBe(true);
    expect(reveals[12]).toEqual({ touch: expect.closeTo(0.5, 9), spread: 0 });
  });
});

describe("the cement's shader lines", () => {
  const added = (): Shaders => {
    const shaders = standard();
    addCement(shaders, 0.35, 0.2);
    return shaders;
  };

  it("go into the installed three.js, each at its own place", () => {
    const { vertexShader, fragmentShader } = added();
    const main = (shader: string) => shader.indexOf("void main()");
    for (const line of ["attribute float wet;", "attribute float ball;", "varying float vWet;", "varying float vBall;", "varying vec2 vOut;", "varying vec2 vSight;"]) expect(vertexShader.indexOf(line)).toBeLessThan(main(vertexShader));
    expect(vertexShader.indexOf("vWet = wet;")).toBeGreaterThan(main(vertexShader));
    expect(vertexShader.indexOf("vBall = ball;")).toBeGreaterThan(main(vertexShader));
    // Where the vertex is seen from is known once three.js has worked it out.
    for (const line of ["vOut = normal.yz;", "vSight = (vec4(mvPosition.xyz, 0.0) * modelViewMatrix).yz;"]) expect(vertexShader.indexOf(line)).toBeGreaterThan(vertexShader.indexOf(GLASS_CHUNKS.vertexProject));
    for (const line of ["uniform float darkens;", "uniform float past;", "uniform vec2 drop;", "varying float vWet;", "varying float vBall;", "varying vec2 vOut;", "varying vec2 vSight;"]) expect(fragmentShader.indexOf(line)).toBeLessThan(main(fragmentShader));
    // After the colour is the screen's own, as the films' are (glass.ts), so that `darkens` is a share of what is seen.
    const last = fragmentShader.indexOf("gl_FragColor = vec4(gl_FragColor.rgb * vWet, takes * vWet);");
    expect(last).toBeGreaterThan(fragmentShader.indexOf("#include <colorspace_fragment>"));
    expect(last).toBeGreaterThan(fragmentShader.indexOf("#include <opaque_fragment>"));
    // What else they read is three.js's own, and is there once its chunks are in.
    const whole = ShaderLib.standard.fragmentShader.replace(/#include <(\w+)>/g, (_, chunk: string) => (ShaderChunk as Record<string, string>)[chunk]!);
    for (const name of ["vNormal", "vViewPosition"]) expect(whole).toMatch(new RegExp(`(varying|in) vec3 ${name};`));
  });

  it("take of the light behind what the library says of the cement, and of a drop's what the look does", () => {
    expect(added().uniforms).toEqual({ darkens: { value: 0.35 }, past: { value: 0.2 }, drop: { value: [DROP_FILM.face, DROP_FILM.rim] } });
    const { material } = makeCement({ ...layer, finish: { darkens: 0.2, roughness: 0.5 } }).mesh;
    const shaders = standard();
    material.onBeforeCompile(shaders as never, undefined as never);
    expect(shaders.uniforms.darkens).toEqual({ value: 0.2 });
    expect(material.roughness).toBe(0.5);
    // Told apart from what the library now gives, or the last two would say nothing.
    expect(layer.finish).not.toEqual({ darkens: 0.2, roughness: 0.5 });
  });

  it("throw where a chunk is missing, and do not go on without it", () => {
    for (const [shader, chunk] of [["vertexShader", REVEAL_CHUNKS.vertexBegin], ["vertexShader", GLASS_CHUNKS.vertexProject], ["fragmentShader", GLASS_CHUNKS.fragmentLast]] as const) {
      const shaders = standard();
      shaders[shader] = shaders[shader].replace(chunk, "");
      expect(() => addCement(shaders, 0.35, 0.2), chunk).toThrow(chunk);
    }
  });

  it("are a program of their own, which nothing else of the fly is drawn with", () => {
    const names = playLayers(layers, timeline, null).flatMap(({ mesh, xray }) => {
      const all: string[] = xray.glass.flatMap(({ worn }) => [worn].flat().map((material) => material.customProgramCacheKey()));
      mesh.traverse((each) => all.push(...("material" in each ? [each.material as { customProgramCacheKey: () => string }].flat().map((material) => material.customProgramCacheKey()) : [])));
      return all;
    });
    expect(names.filter((name) => name === "cement")).toHaveLength(1);
  });
});

describe("how much of the light behind it the cement takes", () => {
  /** What the nymph's cement is drawn with: `darkens`, and `past`, how nearly along the film one looks where one sees past the thread through it. */
  const uniforms = ((): { readonly darkens: number; readonly past: number; readonly source: string } => {
    const shaders = standard();
    makeCement(layer).mesh.material.onBeforeCompile(shaders as never, undefined as never);
    const { darkens, past } = shaders.uniforms as Record<string, { value: number }>;
    return { darkens: darkens!.value, past: past!.value, source: shaders.fragmentShader };
  })();
  const { darkens, past } = uniforms;
  type Way = readonly number[];
  const dot = (a: Way, b: Way) => a.reduce((sum, value, k) => sum + value * b[k]!, 0);
  const length = (a: Way) => Math.sqrt(dot(a, a));
  const smoothstep = (from: number, to: number, x: number) => MathUtils.smoothstep(x, from, to);
  const mix = (a: number, b: number, share: number) => a + (b - a) * share;
  const lines = ["inward", "along", "takes"].map((name) => new RegExp(`float ${name} = .*;`).exec(uniforms.source)![0].replace("float", "const"));
  const run = new Function("given", "abs", "max", "pow", "length", "dot", "normalize", "mix", "smoothstep", `const { darkens, past, drop, vBall, vOut, vSight, vNormal, vViewPosition } = given; ${lines.join(" ")} return takes;`) as (...given: unknown[]) => number;
  /** The cement's own lines, run as JavaScript: `out` is the way out from the armature and `sight` the line of sight, both as seen along it, and `facing` what the surface and the line of sight have for their `dot`. */
  const takes = (ball: 0 | 1, facing: number, out: Way = [1, 0], sight: Way = [-1, 0]): number => {
    const given = { darkens, past, drop: { x: DROP_FILM.face, y: DROP_FILM.rim }, vBall: ball, vOut: out, vSight: sight, vNormal: [facing, 0], vViewPosition: [1, 0] };
    return run(given, Math.abs, Math.max, Math.pow, length, dot, (way: Way) => way, mix, smoothstep);
  };
  /** A line of sight that goes straight in by this much of itself. */
  const inBy = (share: number): Way => [-3 * share, 3 * Math.sqrt(1 - share * share)];

  it("over the thread the film takes what the library says of it, however its face is turned to the light", () => {
    for (const facing of [1, 0.6, 0.2, -0.6]) expect(takes(0, facing)).toBeCloseTo(darkens, 9);
    for (const share of [1, 0.7, 0.4, 2 * past]) expect(takes(0, 0.5, [0.9, 0], inBy(share)), `${share}`).toBeCloseTo(darkens, 9);
  });

  it("near the band's outline it takes less and less, and nothing where one sees past the thread", () => {
    const shares = [0, 0.5, 1, 1.2, 1.5, 1.8, 2].map((times) => takes(0, 0.5, [0.9, 0], inBy(times * past)));
    expect(shares.slice(0, 3).every((share) => share < 1e-9)).toBe(true);
    for (let i = 3; i < shares.length; i++) expect(shares[i]!).toBeGreaterThan(shares[i - 1]!);
    // Straight along the armature there is no way in to be told, and the sum has a number all the same.
    expect(takes(0, 0.5, [1, 0], [0, 0])).toBe(0);
  });

  it("on the nymph's own band, seen from all round, it takes under a twentieth of that wherever there is film and no thread behind it", () => {
    const { feet } = cement.motion;
    const [columns, each] = [30, cement.filmVertexCount / 30];
    /** Two numbers across the armature, of the vertex in the middle of the film at one of the places round. */
    const across = (values: Float32Array, place: number): Way => [1, 2].map((k) => values[3 * ((place % columns) * each + (each - 1) / 2) + k]!);
    const between = (a: Way, b: Way, share: number): Way => a.map((value, k) => mix(value, b[k]!, share));
    let [most, places] = [0, 0];
    for (let turn = 0; turn < 360; turn++) {
      const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      const [sight, aside]: [Way, Way] = [[c, s], [-s, c]];
      const outline = Math.max(...Array.from({ length: columns }, (_, place) => dot(across(feet, place), aside)));
      for (let place = 0; place < columns; place++) {
        for (let share = 0; share < 1; share += 0.05) {
          const at = between(across(cement.coat.positions, place), across(cement.coat.positions, place + 1), share);
          const out = between(across(cement.coat.normals, place), across(cement.coat.normals, place + 1), share);
          if (dot(at, aside) <= outline || dot(out, sight) > 0) continue;
          [most, places] = [Math.max(most, takes(0, 1, out, sight)), places + 1];
        }
      }
    }
    expect(places).toBeGreaterThan(360);
    expect(most).toBeLessThan(darkens / 20);
    expect(past).toBeCloseTo(0.14, 2);
  });

  it("a drop is clear where one looks straight at it and dark at its rim, the same from behind, whatever is behind it", () => {
    expect(takes(1, 1)).toBeCloseTo(DROP_FILM.face, 9);
    expect(takes(1, 0)).toBeCloseTo(DROP_FILM.face + DROP_FILM.rim, 9);
    // A quarter of the way up where the face is turned by 60 degrees.
    expect(takes(1, 0.5)).toBeCloseTo(DROP_FILM.face + DROP_FILM.rim / 4, 9);
    expect(takes(1, -0.5)).toBe(takes(1, 0.5));
    expect(takes(1, 0.5, [1, 0], inBy(past))).toBe(takes(1, 0.5));
    const falls = [0, 0.2, 0.4, 0.6, 0.8, 1, 1 + 2 ** -23].map((facing) => takes(1, facing));
    expect(falls).toEqual([...falls].sort((a, b) => b - a));
    expect(DROP_FILM.face).toBeLessThan(0.1);
    expect(DROP_FILM.rim).toBeGreaterThan(5 * DROP_FILM.face);
    expect(DROP_FILM.face + DROP_FILM.rim).toBeLessThan(1);
  });
});
