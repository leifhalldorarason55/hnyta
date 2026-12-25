/**
 * What X-ray sees through, on every pattern in content/: by the kind of each
 * step and by what it goes over, never by a name. Then that it lies over the
 * solid fly and not beside it: the same uniforms, the same taps, in an order
 * that is fixed.
 */
import { readdirSync, readFileSync } from "node:fs";
import { AddEquation, Color, CustomBlending, LinearSRGBColorSpace, Mesh, OneFactor, OneMinusSrcAlphaFactor, Raycaster, ShaderLib, Vector2, Vector3, type Material, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { loadContent } from "../src/content";
import { revealAt } from "../src/play";
import type { SceneBody } from "../src/scene/BodyMesh";
import { CEMENT_ORDER } from "../src/scene/CementMesh";
import { ALL_TURNS } from "../src/scene/covers";
import type { Drawn, DrawnMesh } from "../src/scene/drawn";
import { playLayers, showLayers, type SceneLayer } from "../src/scene/layers";
import { beadGlass, bodyGlass, shellLook, threadGlass, type GlassLook } from "../src/scene/look";
import type { Shaders } from "../src/scene/reveal";
import { makeRing } from "../src/scene/ring";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { makeShell } from "../src/scene/ShellMesh";
import { makeThread, type SceneThread } from "../src/scene/ThreadMesh";
import { TOOL_ORDER } from "../src/scene/ToolMesh";
import { setXray } from "../src/scene/xray";
import { bodyParts, type Drawable } from "./bodyParts";

const read = (file: string): unknown => JSON.parse(readFileSync(new URL(`../../../content/${file}`, import.meta.url), "utf8"));
interface PatternJson {
  readonly id: string;
  readonly steps: readonly { readonly id: string; readonly params: Readonly<Record<string, unknown>> }[];
}
interface LibraryJson {
  readonly materials: Readonly<Record<string, unknown>>;
}
const LIBRARY = read("materials.json") as LibraryJson;

/** A fly as the app draws it, from its JSON. */
function open(json: PatternJson, library: LibraryJson = LIBRARY) {
  const content = loadContent(read("armatures.json"), library, { "fly.json": json });
  const entry = content.patterns[0]!;
  if (!entry.ok) throw new Error(entry.issues.map(({ message }) => message).join());
  const { layers, timeline } = scenePatternOf(entry, content.materials);
  return { layers, timeline, drawn: playLayers(layers, timeline, null) };
}

/** The same fly with every id in it another, and its library in another order. */
function renamed(json: PatternJson): readonly [PatternJson, LibraryJson] {
  const ids = Object.keys(LIBRARY.materials).reverse();
  const names = new Map([...ids.map((id, i) => [id, `material_${i}`] as const), ...json.steps.map(({ id }, i) => [id, `step_${i}`] as const)]);
  const say = (value: unknown): unknown => (typeof value === "string" ? (names.get(value) ?? value) : value);
  const steps = json.steps.map((step) => ({ ...step, id: names.get(step.id)!, params: Object.fromEntries(Object.entries(step.params).map(([key, value]) => [key, say(value)])) }));
  return [{ ...json, id: "another", steps }, { ...LIBRARY, materials: Object.fromEntries(ids.map((id) => [names.get(id)!, LIBRARY.materials[id]])) }];
}

const FLIES = readdirSync(new URL("../../../content/patterns/", import.meta.url)).map((file) => ({ file, json: read(`patterns/${file}`) as PatternJson }));
const [nymph, frances] = ["pheasant-tail-nymph-bh.json", "red-frances-tube.json"].map((name) => FLIES.find(({ file }) => file === name)!.json) as [PatternJson, PatternJson];

const isGlass = (material: Material): boolean => material.type === "MeshBasicMaterial";
const meshesOf = (object: Object3D): Mesh[] => {
  const all: Mesh[] = [];
  object.traverse((each) => each instanceof Mesh && all.push(each));
  return all;
};

/** What a mesh is drawn as while X-ray is on: all glass, all solid, some of each, or not at all. */
function drawnAs(mesh: Mesh): "glass" | "solid" | "both" | "hidden" {
  if (!mesh.visible) return "hidden";
  const materials = [mesh.material].flat();
  const parts = materials.length > 1 ? mesh.geometry.groups.map(({ materialIndex }) => materials[materialIndex!]!) : materials;
  return parts.every(isGlass) ? "glass" : parts.some(isGlass) ? "both" : "solid";
}
/** A thread is glass where it covers, all along or in part, and solid where nothing is under it. */
const threadAs = (thread: SceneThread) => (thread.covers.length === 0 ? "solid" : thread.covers === ALL_TURNS || (thread.covers[0]![0] === 0 && thread.covers[0]![1] === 1) ? "glass" : "both");

/** What the first mesh of each kind of layer has to be drawn as, by the rule, and of a body its shell. What else a layer has is solid, but for a front or a face that closes the first mesh, and the turns that tie a rib off. */
function ruleFor(layer: SceneLayer): "glass" | "solid" | "both" {
  switch (layer.kind) {
    case "bead":
    case "shell":
    case "body":
      return "glass";
    case "wire":
    case "rib":
    // A clear film as it is, which X-ray leaves alone.
    case "cement":
      return "solid";
    case "thread":
      return threadAs(layer);
    // These are the turns that bind it, and all of them do. What they hold is solid.
    case "tail":
    case "tied_wire":
    case "wing_case":
      return "glass";
    // What it lays on the hook between the steps' own turns. The free thread, its second mesh, is solid.
    case "hand":
      return "glass";
    // The tools go round nothing.
    case "tools":
      return "solid";
    default:
      return layer satisfies never;
  }
}

/** What a fly, all of it or so far on, is drawn as in X-ray, a line for each layer. */
function pictureOf({ layers, timeline, drawn }: ReturnType<typeof open>, progress = 1): string[] {
  showLayers(drawn, revealAt(timeline, progress));
  setXray(drawn, true);
  const picture = drawn.map(({ mesh }, i) => `${layers[i]!.kind}: ${meshesOf(mesh).map(drawnAs).join(" ")}`);
  setXray(drawn, false);
  return picture;
}

describe("what X-ray sees through", () => {
  it.each(FLIES)("$file: what goes round something tied on, by the kind of its step, and nothing solid goes missing", ({ json }) => {
    const { layers, timeline, drawn } = open(json);
    for (const progress of [0.05, 0.31, 0.45, 0.5, 0.58, 0.62, 0.78, 0.86, 1]) {
      showLayers(drawn, revealAt(timeline, progress));
      setXray(drawn, false);
      const plain = drawn.map(({ mesh }) => meshesOf(mesh).map(({ visible }) => visible));
      setXray(drawn, true);
      drawn.forEach(({ mesh, xray }, i) => {
        const layer = layers[i]!;
        meshesOf(mesh).forEach((each, k) => {
          const said = `${layer.kind}, mesh ${k}, at ${progress}`;
          // The fibers wound on a body and the sides at the front of the turns that go over a wing case are left out alone, and the held piece of a loose end alone comes in.
          const its = layer.kind === "body" ? bodyParts({ mesh }, layer) : undefined;
          const [fiber, held] = [its !== undefined && its.wound.some((one) => one === each), layer.kind === "thread" && layer.start !== undefined && k === 2];
          const front = layer.kind === "wing_case" && (k === 1 || (layer.secure !== undefined && k === 8));
          expect(each.visible, said).toBe(held || (!fiber && !front && plain[i]![k]!));
          if (!each.visible) return;
          const closes = layer.kind === "thread" && !layer.start && k === 1;
          // The turns that tie a body in go over what they hold and what is under it, and those that tie it off over its end, with the faces that close them. What it is wound with is solid.
          const [bound, off] = [its !== undefined && each === its.bound, its !== undefined && (each === its.tiedOff || each.parent === its.tiedOff)];
          // A rib's wire is solid all along, its end under the turns that tie it off and its free end too. Those turns, which hang under it with their faces, are seen through.
          const ties = layer.kind === "rib" && k > 0;
          // The turns that go over a wing case's own once its ends are cut are glass like those.
          const secures = layer.kind === "wing_case" && layer.secure !== undefined && k === 7;
          const rule = bound ? threadAs((layer as SceneBody).ties!.hold!.thread) : ties ? threadAs(layer.thread!) : ruleFor(layer);
          expect(drawnAs(each), said).toBe((its ? each === its.shell || bound || off : k === 0 || closes || ties || secures) ? rule : "solid");
        });
        expect(xray.plainOnly, layer.kind).toHaveLength(layer.kind === "wing_case" ? (layer.secure ? 2 : 1) : layer.kind === "body" ? bodyParts({ mesh }, layer).wound.length : 0);
        expect(xray.xrayOnly, layer.kind).toHaveLength(layer.kind === "thread" && layer.start ? 1 : 0);
      });
    }
  });

  it("is all of the nymph's whip finish, which is over the legs, and none of the Red Frances', which is on the bare tube", () => {
    // The second mesh is the faces that close its two ends, which are gone when it is all on.
    const whipIn = (json: PatternJson, progress: number) => pictureOf(open(json), progress).filter((line) => line.startsWith("thread")).at(-1);
    expect([0.93, 1].map((progress) => whipIn(nymph, progress))).toEqual(["thread: glass glass", "thread: glass hidden"]);
    expect([0.75, 1].map((progress) => whipIn(frances, progress))).toEqual(["thread: solid solid", "thread: solid hidden"]);
  });

  it("is the first thread's turns over its own loose end alone, and with them the piece they hold is seen", () => {
    for (const json of [nymph, frances]) {
      const { layers, timeline, drawn } = open(json);
      const at = layers.findIndex(({ kind }) => kind === "thread");
      const { mesh, xray } = drawn[at]! as Drawn as DrawnMesh;
      showLayers(drawn, revealAt(timeline, 1));
      setXray(drawn, true);
      const { groups } = mesh.geometry;
      expect(groups.map(({ materialIndex }) => isGlass([mesh.material].flat()[materialIndex!]!))).toEqual([true, false]);
      // Six of its turns, to a segment.
      const wrap = (layers[at] as SceneThread).wrap;
      expect(groups[0]!.count / 6 / wrap.segmentCount).toBeCloseTo(6 / (layers[at] as SceneThread).start!.turns, 2);
      expect(xray.xrayOnly).toHaveLength(1);
      expect(xray.xrayOnly[0]!.visible).toBe(true);
      expect(isGlass(xray.xrayOnly[0]!.material as Material)).toBe(false);
      setXray(drawn, false);
      expect(xray.xrayOnly[0]!.visible).toBe(false);
    }
  });

  it("sees through a body, the thread under it and the turns that tie it off, in that order, and shows what it is wound with, and all as it was once it is off again, in the middle and at the end of every stretch", () => {
    const { layers, drawn, timeline } = open(nymph);
    const bodies = layers.flatMap((layer, i) => (layer.kind === "body" ? [{ layer, part: timeline.parts[i]!, drawn: drawn[i]! }] : []));
    expect(bodies).toHaveLength(2);
    for (const [n, { layer, part, drawn: made }] of bodies.entries()) {
      const { shell, wound, bound, tiedOff, held, free, loop, stub } = bodyParts(made, layer);
      expect(loop === undefined).toBe(n === 0);
      const faces = tiedOff!.children[0] as Mesh;
      // The thread that ties it in is under the body, and the one that ties it off over it: the film of each is drawn after what it covers.
      expect(made.xray.glass.map((each) => each.mesh)).toEqual([bound, shell, tiedOff, faces]);
      expect(made.xray.plainOnly).toEqual(wound);
      const all = [bound!, shell, ...wound, tiedOff!, faces, ...held!, ...free!];
      const moments = part.stretches.flatMap(({ move, duration_s }, i) => {
        const from_s = part.start_s + part.stretches.slice(0, i).reduce((sum, before) => sum + before.duration_s, 0);
        return [0.5, 1].map((share) => ({ move, share, time_s: from_s + share * duration_s }));
      });
      // The thorax has two moves more: a loop of thread is made beside its herls, and twisted up with them.
      expect(moments).toHaveLength([24, 28][n]!);
      for (const { move, share, time_s } of moments) {
        const said = `${move}, ${share}`;
        const at = part.stretches.findIndex((stretch) => stretch.move === move);
        const since = (first: string): boolean => at >= part.stretches.findIndex((stretch) => stretch.move === first);
        const [on, grown, tying, trimmed] = [since("bind"), since("grow"), since("tie"), move === "trim" && share === 1];
        const [closed, seen] = [move === "tie" && share === 0.5, (is: boolean) => (is ? "solid" : "hidden")];
        showLayers(drawn, revealAt(timeline, time_s / timeline.total_s));
        const plain = all.map(({ visible }) => visible);
        // The fibers hang under the shell, so they are hidden with it.
        expect(all.map((each) => each.visible && (!wound.includes(each as Drawable) || shell.visible)), said).toEqual([on, grown, grown, grown, tying, closed, true, true, !trimmed, !trimmed]);
        setXray(drawn, true);
        const [as, film] = [all.map(drawnAs), (is: boolean) => (is ? "glass" : "hidden")];
        expect(as, said).toEqual([film(on), film(grown), "hidden", "hidden", film(tying), film(closed), "solid", "solid", seen(!trimmed), seen(!trimmed)]);
        // The loop of a rope is there from when it is drawn out until it is cut with the herls, and X-ray leaves it as it is.
        if (loop) expect([loop.map(({ visible }) => visible), loop.map(drawnAs)], said).toEqual([Array(2).fill(since("loop") && !trimmed), Array(2).fill(seen(since("loop") && !trimmed))]);
        // The short ends at the turns are there while what is cut off them goes, and are solid too.
        const left = move === "trim" && share < 1;
        expect([stub!.map(({ visible }) => visible), stub!.map(drawnAs)], said).toEqual([Array(2).fill(left), Array(2).fill(seen(left))]);
        // Shown again while X-ray is on, as for every frame, nothing of it comes back.
        showLayers(drawn, revealAt(timeline, time_s / timeline.total_s));
        expect(all.map(drawnAs), said).toEqual(as);
        setXray(drawn, false);
        expect(all.map(({ visible }) => visible), said).toEqual(plain);
      }
    }
  });

  it("draws a body that has no fibers as glass with its front", () => {
    const { layers } = open(nymph);
    const bodies = layers.filter((layer) => layer.kind === "body");
    expect(bodies).toHaveLength(2);
    for (const layer of bodies) {
      const shell = makeShell({ ...layer, kind: "shell", look: shellLook(layer.fibers.ramp) });
      shell.show({ grow: 0.5 });
      setXray([shell], true);
      expect([shell.mesh, shell.front].map(drawnAs)).toEqual(["glass", "glass"]);
    }
  });

  it.each(FLIES)("$file: goes by no name: the same fly with every id another is seen through the same", ({ json }) => {
    const picture = pictureOf(open(json));
    expect(picture.length).toBeGreaterThan(1);
    expect(pictureOf(open(...renamed(json)))).toEqual(picture);
  });
});

/** Every film of a fly's layers and of its bodies as plain shells, each with the solid it stands for. */
function filmsOf(json: PatternJson) {
  const { layers, drawn } = open(json);
  const shells = layers.flatMap((layer): Drawn[] => (layer.kind === "body" ? [makeShell({ ...layer, kind: "shell", look: shellLook(layer.fibers.ramp) })] : []));
  return [...drawn, ...shells].flatMap(({ xray }) => xray.glass.map(({ solid, worn }) => ({ solid, film: [worn].flat()[0]!, worn: [worn].flat() })));
}
const FILMS = FLIES.flatMap(({ json }) => filmsOf(json));

describe("the films", () => {
  const bound = (material: Material): Record<string, unknown> => {
    const { vertexShader, fragmentShader } = isGlass(material) ? ShaderLib.basic : ShaderLib.standard;
    const shaders: Shaders = { vertexShader, fragmentShader, uniforms: {} };
    material.onBeforeCompile(shaders as never, { getDrawingBufferSize: (size: Vector2) => size.set(786, 488) } as never);
    return shaders.uniforms;
  };

  it("are as far on as the solid, because they read the very same numbers and not copies of them", () => {
    const read = new Set<string>();
    for (const { solid, film } of FILMS) {
      const { ink, film: thick, ...shared } = bound(film);
      expect([ink, thick]).not.toContain(undefined);
      const own = bound(solid);
      for (const [name, uniform] of Object.entries(shared)) {
        expect(uniform === own[name], `${film.customProgramCacheKey()}: ${name}`).toBe(true);
        read.add(name);
      }
    }
    expect([...read].sort()).toEqual(["ends", "p", "pace", "sense", "tied", "turns", "wound"]);
  });

  it("are each in their own layer's colour, a body's in that of its fibers and not of the dark between them, and the turns' that tie it in and off in the thread's", () => {
    /** The film a layer is seen through, by the library's colour for it, or one of the further ones it has. A wire has none, and of a rib it is the thread's that ties it off. */
    const lookOf = (layer: SceneLayer, part: number): GlassLook | null => {
      // The body itself is the second of its four, over the thread that ties it in and under the turns that tie it off and their faces.
      if (layer.kind === "body" && part !== 1) return threadGlass((part === 0 ? layer.ties!.hold! : layer.ties!.off!).thread.color);
      if ("thread" in layer && layer.thread) return threadGlass(layer.thread.color);
      if (layer.kind === "thread" || layer.kind === "hand") return threadGlass(layer.color);
      if (layer.kind === "body") return bodyGlass(shellLook(layer.fibers.ramp).color);
      return layer.kind === "bead" ? beadGlass(layer.look.color) : null;
    };
    const colours = new Set<string>();
    for (const { json } of FLIES) {
      const { layers, drawn } = open(json);
      drawn.forEach(({ xray }, i) => {
        for (const [part, { worn }] of xray.glass.entries()) {
          const { color, face, rim } = lookOf(layers[i]!, part)!;
          const { ink, film } = bound([worn].flat()[0]!) as { ink: { value: Color }; film: { value: number[] } };
          expect(ink.value, layers[i]!.kind).toEqual(new Color().setStyle(color, LinearSRGBColorSpace));
          expect(film.value).toEqual([face, rim]);
          colours.add(color);
        }
      });
    }
    // The nymph's bead, thread, abdomen and thorax, and the Red Frances' thread, are five.
    expect(colours.size).toBeGreaterThanOrEqual(5);
  });

  it("lie over what is behind as ink does, write no depth, are drawn in one go and are pulled forward as the solid is", () => {
    expect(FILMS.length).toBeGreaterThan(8);
    for (const { solid, film } of FILMS) {
      expect(film).toMatchObject({ type: "MeshBasicMaterial", transparent: true, depthWrite: false, depthTest: true, forceSinglePass: true, toneMapped: false, premultipliedAlpha: true });
      expect(film).toMatchObject({ blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: null, blendDstAlpha: null });
      expect([film.side, film.polygonOffset, film.polygonOffsetFactor, film.polygonOffsetUnits]).toEqual([solid.side, solid.polygonOffset, solid.polygonOffsetFactor, solid.polygonOffsetUnits]);
    }
  });

  it.each(FLIES)("$file: are drawn in one fixed order, after all that is solid and before the ring, the tools before all of them, and the head cement between them and the ring", ({ json }) => {
    const { layers, drawn } = open(json);
    setXray(drawn, true);
    const orders = drawn.flatMap(({ xray }) => xray.glass.map(({ mesh }) => mesh.renderOrder));
    expect(new Set(orders).size).toBe(orders.length);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(Math.min(...orders)).toBeGreaterThan(0);
    expect(Math.max(...orders)).toBeLessThan(makeRing(0.2).mesh.renderOrder);
    const films = new Set(drawn.flatMap(({ xray }) => xray.glass.map(({ mesh }) => mesh)));
    drawn.forEach(({ mesh }, i) => {
      for (const each of meshesOf(mesh)) if (!films.has(each)) expect(each.renderOrder, layers[i]!.kind).toBe({ cement: CEMENT_ORDER, tools: TOOL_ORDER }[layers[i]!.kind as string] ?? 0);
    });
    // Before the faint fibers too, which three.js sorts in at 0 with all else that is see-through.
    expect(TOOL_ORDER).toBeLessThan(0);
    expect(CEMENT_ORDER).toBeGreaterThan(Math.max(...orders));
    expect(CEMENT_ORDER).toBeLessThan(makeRing(0.2).mesh.renderOrder);
  });

  it("are freed with their layer", () => {
    for (const { json } of FLIES) {
      const { drawn } = open(json);
      const films = new Set(drawn.flatMap(({ xray }) => xray.glass.map(({ worn }) => [worn].flat()[0]!)));
      let freed = 0;
      for (const film of films) film.addEventListener("dispose", () => freed++);
      for (const { dispose } of drawn) dispose();
      expect(freed).toBe(films.size);
    }
  });
});

describe("a tap in X-ray", () => {
  it.each(FLIES)("$file: hits the same places as without it", ({ json }) => {
    const { layers, timeline, drawn } = open(json);
    const reach = layers.some(({ kind }) => kind === "bead") ? [-6, 12, -4, 4] : [-1, 11, -2, 2];
    const [x0, x1, y0, y1] = reach as [number, number, number, number];
    // Straight at the held piece of the loose end too, which is thinner than the grid is close.
    const { cord } = layers.find((layer): layer is SceneThread => layer.kind === "thread")!.start!.end;
    const thin = Array.from({ length: cord.segmentCount }, (_, k) => {
      const middle = new Vector3();
      for (let j = 0; j < 2 * cord.sides; j++) middle.add(new Vector3().fromArray(cord.positions, 3 * (k * cord.sides + j)).divideScalar(2 * cord.sides));
      return middle;
    });
    let hits = 0;
    for (const progress of [0.04, 0.2, 0.55, 0.8, 1]) {
      showLayers(drawn, revealAt(timeline, progress));
      const taps = () =>
        Array.from({ length: 24 * 12 }, (_, i) => {
          const at = new Vector3(x0 + ((x1 - x0) * ((i % 24) + 0.37)) / 24, y0 + ((y1 - y0) * (Math.floor(i / 24) + 0.41)) / 12, -30);
          return new Raycaster(at, new Vector3(0.03, 0.02, 1).normalize()).intersectObjects(drawn.map(({ mesh }) => mesh)).map(({ point }) => point.toArray());
        }).concat(thin.map((middle) => new Raycaster(middle.clone().setY(30), new Vector3(0, -1, 0)).intersectObjects(drawn.map(({ mesh }) => mesh)).map(({ point }) => point.toArray())));
      for (const { mesh } of drawn) mesh.updateMatrixWorld(true);
      setXray(drawn, false);
      const plain = taps();
      setXray(drawn, true);
      expect(taps(), `at ${progress}`).toEqual(plain);
      hits += plain.flat().length;
    }
    expect(hits).toBeGreaterThan(40);
  });
});

describe("a thread's runs of turns", () => {
  it("are drawn only as far as it is wound, and all of it once it is", () => {
    const { layers } = open(nymph);
    const base = layers.find((layer): layer is SceneThread => layer.kind === "thread")!;
    const { mesh, show } = makeThread(base);
    const index = mesh.geometry.getIndex()!.count;
    const { groups } = mesh.geometry;
    expect(groups.reduce((at, { start, count }) => (expect(start).toBe(at), at + count), 0)).toBe(index);
    show({ wind: 1 });
    expect(mesh.geometry.drawRange).toEqual({ start: 0, count: index });
    // Three turns in, the films' run is not at its end and the solid one has not begun.
    show({ wind: 3 / base.start!.turns });
    expect(mesh.geometry.drawRange.count).toBeLessThan(groups[1]!.start);
  });
});
