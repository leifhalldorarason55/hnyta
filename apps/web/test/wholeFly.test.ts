/**
 * The whole fly, from its pattern's JSON to everything the scene is handed:
 * every buffer, colour, uniform, place and draw range, for every pattern in
 * `content/patterns`. The same JSON gives the same, whenever it is built and
 * however a moment is reached, and nothing in it follows from a name or from a
 * file that is not a pattern or a library. What a graphics card makes of it is
 * not looked at here.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Mesh, PerspectiveCamera, ShaderLib, type DataTexture, type Material, type MeshStandardMaterial, type Vector2, type WebGLRenderer } from "three";
import { describe, expect, it, vi } from "vitest";
import { loadContent } from "../src/content";
import { progressAt, revealAt, type Timeline } from "../src/play";
import { ArmatureMesh } from "../src/scene/ArmatureMesh";
import { centerOf, fitDistance, SIDE_VIEW, surfaceReach, viewBox } from "../src/scene/framing";
import { playLayers, showLayers } from "../src/scene/layers";
import type { Shaders } from "../src/scene/reveal";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { sceneBox } from "../src/scene/sceneBox";
import { makeSky } from "../src/scene/sky";
import { setXray } from "../src/scene/xray";
import type { View } from "../src/view";

const FOV_DEG = 35;
const [WIDTH, HEIGHT] = [786, 488];

const app = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, app), "utf8");

/** What these tests change in a pattern. The rest of it goes through as it is. */
interface PatternJson {
  readonly seed: number;
  readonly steps: readonly { readonly id: string; readonly params: Readonly<Record<string, unknown>> }[];
}
const LIBRARY = JSON.parse(read("../../content/materials.json")) as { readonly materials: Readonly<Record<string, unknown>> };
const FLIES = readdirSync(new URL("../../content/patterns/", app)).map((file) => ({ file, json: JSON.parse(read(`../../content/patterns/${file}`)) as PatternJson }));

const fingerprint = (array: ArrayBufferView): string => createHash("sha256").update(Buffer.from(array.buffer, array.byteOffset, array.byteLength)).digest("hex");

/** A value as text: a buffer as its fingerprint, and a zero with its sign. */
const text = (value: unknown): string =>
  JSON.stringify(value, (_, inner: unknown) => {
    if (ArrayBuffer.isView(inner)) return fingerprint(inner);
    return Object.is(inner, -0) ? "-0" : inner;
  });

/** Builds a fly from the text of its files, as the app does when the page is opened, and gives what the scene is handed when it is so far on. */
function open(pattern: PatternJson, materials: unknown = LIBRARY) {
  const [m, p] = [materials, pattern].map((json) => JSON.parse(JSON.stringify(json)) as unknown);
  const content = loadContent(JSON.parse(read("../../content/armatures.json")), m, { "fly.json": p });
  const entry = content.patterns[0]!;
  if (!entry.ok) throw new Error(entry.issues.map(({ message }) => message).join());
  const { armature, layers, timeline, surface, steps } = scenePatternOf(entry, content.materials);
  const drawn = playLayers(layers, timeline, makeSky());
  const framed = sceneBox(armature, layers, surfaceReach(surface), FOV_DEG);
  const box = viewBox(framed, FOV_DEG, WIDTH / HEIGHT);
  const camera = new PerspectiveCamera(FOV_DEG, WIDTH / HEIGHT, 0.1, 100);
  const [x, y, z] = centerOf(box);
  camera.position.set(x, y, z - fitDistance(box, SIDE_VIEW, FOV_DEG, WIDTH / HEIGHT));
  camera.lookAt(x, y, z);
  camera.updateMatrixWorld();
  const renderer = { getDrawingBufferSize: (size: Vector2) => size.set(WIDTH, HEIGHT), getPixelRatio: () => 2 } as unknown as WebGLRenderer;
  /** Every mesh of a layer. */
  const meshes = drawn.map(({ mesh }) => {
    const all: Mesh[] = [];
    mesh.traverse((each) => each instanceof Mesh && all.push(each));
    return all;
  });
  const made = new Map<Material, Shaders>();
  /** A material's shaders as they are made of three.js's own, once. Their uniforms are the layer's, so they follow it. */
  const shadersOf = (material: Material): Shaders => {
    const known = made.get(material);
    if (known) return known;
    const { vertexShader, fragmentShader } = material.type === "MeshBasicMaterial" ? ShaderLib.basic : ShaderLib.standard;
    const shaders: Shaders = { vertexShader, fragmentShader, uniforms: {} };
    material.onBeforeCompile(shaders as never, renderer);
    made.set(material, shaders);
    return shaders;
  };
  const still = text({ armature: { ...armature, key: "" }, framed, timeline, surface, camera: camera.position });
  /** One text for each thing each step is drawn with, so far on and looked at so: its name is the step's number, the mesh's and what it is of the mesh. */
  const at = (progress: number, view: View = "normal"): Map<string, string> => {
    showLayers(drawn, revealAt(timeline, progress));
    setXray(drawn, view === "xray");
    const parts = new Map([["still", still]]);
    meshes.forEach((all, step) =>
      all.forEach((mesh, k) => {
        const say = (what: string, value: unknown) => parts.set(`${step} ${k} ${what}`, text(value));
        mesh.updateWorldMatrix(true, false);
        let seen = true;
        for (let each: typeof mesh.parent = mesh; each; each = each.parent) seen &&= each.visible;
        say("seen", seen);
        // Hidden, it may be left in whatever pose it was last in.
        if (!seen) return;
        mesh.onBeforeRender(renderer, null as never, camera, null as never, null as never, null as never);
        const worn = [mesh.material].flat();
        worn.forEach((material, of) => {
          const { type, color, metalness, roughness, envMap, side, transparent, depthWrite } = material as MeshStandardMaterial;
          const { uniforms, ...shaders } = shadersOf(material);
          say(`finish ${of}`, { type, color: color.toArray(), metalness, roughness, sky: envMap && (envMap as DataTexture).image.data, side, transparent, depthWrite });
          say(`shaders ${of}`, shaders);
          say(`uniforms ${of}`, uniforms);
        });
        say("order", mesh.renderOrder);
        say("place", mesh.matrixWorld.elements);
        say("range", mesh.geometry.drawRange);
        // With one material three.js takes no notice of them.
        if (worn.length > 1) say("groups", mesh.geometry.groups);
        say("index", mesh.geometry.getIndex()?.array);
        for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) say(name, attribute.array);
      }),
    );
    return parts;
  };
  /** What a view may change of a mesh, as it is now, the very objects: what it wears, when it is drawn, and whether. */
  const wearing = () => meshes.flat().map(({ material, renderOrder, visible }) => ({ material, renderOrder, visible }));
  return { at, wearing, armature, drawn, timeline, layers, steps };
}

/** The start of every part, its end, and four places on the way: one before the loose end of the first thread is trimmed. */
const momentsOf = (timeline: Timeline): number[] => timeline.parts.flatMap(({ start_s, end_s }) => [0, 0.1, 0.25, 0.5, 0.8, 1].map((share) => progressAt(timeline, start_s + share * (end_s - start_s))));

/** The names of what is not the same in the two. */
const others = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): string[] => [...new Set([...a.keys(), ...b.keys()])].filter((name) => a.get(name) !== b.get(name));

it("there are patterns to look at", () => {
  expect(FLIES.length).toBeGreaterThanOrEqual(2);
});

describe.each(FLIES)("$file", ({ json }) => {
  it("has each of its steps built and drawn, or reported as not built, and none refused", () => {
    const { steps, layers, timeline } = open(json);
    expect(steps.map(({ step }) => step.id)).toEqual(json.steps.map(({ id }) => id));
    expect(steps.flatMap((outcome) => (outcome.status === "refused" ? [`${outcome.step.id}: ${outcome.reason}`] : []))).toEqual([]);
    const built = steps.flatMap(({ status }, step) => (status === "built" ? [step] : []));
    expect(built.length).toBeGreaterThan(0);
    // And the tools and the thread in hand, after them all.
    const own = layers.filter(({ kind }) => kind !== "hand" && kind !== "tools");
    expect(own.map(({ step }) => step)).toEqual(built);
    expect(layers.slice(own.length).map(({ kind }) => kind)).toEqual(["tools", "hand"]);
    expect(timeline.parts).toHaveLength(built.length);
  });

  it.each<{ how: string; view: View }>([{ how: "as it is", view: "normal" }, { how: "in X-ray", view: "xray" }])("$how is handed to the scene the same, from the same JSON, at the start and the end of every step and on the way, and whichever moment was shown before", ({ view }) => {
    const [first, second] = [open(json), open(json)];
    const moments = momentsOf(first.timeline);
    const inTurn = moments.map((progress) => first.at(progress, view));
    // The other jumps from each to the 29th after it, forward and back through the steps, until it has shown them all.
    const jumps = moments.map((_, i) => (29 * i) % moments.length);
    expect(new Set(jumps).size).toBe(moments.length);
    for (const i of jumps) expect(others(inTurn[i]!, second.at(moments[i]!, view)), `at ${moments[i]}`).toEqual([]);
    // Every buffer of the fly at 72 moments, three times over: it takes near the usual limit of 5 seconds by itself.
  }, 30_000);

  it("is the plain fly again when X-ray is switched off, at every moment: the same is handed to the scene, and each mesh wears the same material, in the same place of the order, and is seen or not as before", () => {
    const { at, wearing, timeline } = open(json);
    for (const progress of momentsOf(timeline)) {
      const plain = at(progress);
      const wore = wearing();
      const seenThrough = at(progress, "xray");
      // The first moment is the bare armature. From the first turn, or the bead's first moment, X-ray shows something else.
      if (progress > 0) expect(others(plain, seenThrough), `at ${progress}`).not.toEqual([]);
      expect(others(plain, at(progress)), `at ${progress}`).toEqual([]);
      wearing().forEach(({ material, renderOrder, visible }, i) => {
        expect(material === wore[i]!.material, `mesh ${i} at ${progress}`).toBe(true);
        expect([renderOrder, visible]).toEqual([wore[i]!.renderOrder, wore[i]!.visible]);
      });
    }
  }, 30_000);

  it("has its bare armature drawn before all else, so that where two surfaces lie at one depth the same one is seen each time", () => {
    const { armature, drawn } = open(json);
    // The armature is a part of the page and not of the layers. Written out as a page it shows what it is given, though React takes a mesh for a mistake there and says so.
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const written = renderToStaticMarkup(createElement(ArmatureMesh, { mesh: armature.mesh, look: armature.look, onClick: () => undefined }));
    said.mockRestore();
    const order = Number(/^<mesh [^>]*renderOrder="(-?\d+)"/.exec(written)?.[1]);
    for (const { mesh } of drawn) mesh.traverse((each) => expect(each.renderOrder).toBeGreaterThan(order));
  });

  it("with another seed, is the same but for its fibers, and the thread between the steps where that lies on them", () => {
    const [first, second] = [open(json), open({ ...json, seed: json.seed + 1 })];
    const [a, b] = [first.at(1), second.at(1)];
    const step = (name: string) => first.layers[Number(name.split(" ")[0])]!.kind;
    // How far the tail and the legs reach is part of the view, and so of what stands still.
    const changed = others(a, b).filter((name) => name !== "still");
    for (const name of changed) {
      expect(["tail", "body", "wing_case", "hand"], name).toContain(step(name));
      if (step(name) !== "hand") expect(name, name).not.toMatch(/^\d+ 0 /);
    }
    const fibers = first.layers.map(({ kind }) => kind).filter((kind) => ["tail", "body", "wing_case"].includes(kind));
    expect(new Set(changed.map(step))).toEqual(new Set(fibers.length > 0 ? [...fibers, "hand"] : []));
  });

  it("is the same with other ids for its materials, in another order, and with another id and name of its own", () => {
    const ids = Object.keys(LIBRARY.materials).reverse();
    const renamed = new Map(ids.map((id, i) => [id, `material_${i}`]));
    const say = (value: unknown): unknown => (typeof value === "string" ? (renamed.get(value) ?? value) : value);
    const steps = json.steps.map((step) => ({ ...step, params: Object.fromEntries(Object.entries(step.params).map(([key, value]) => [key, say(value)])) }));
    const materials = { ...LIBRARY, materials: Object.fromEntries(ids.map((id) => [renamed.get(id)!, LIBRARY.materials[id]])) };
    const [first, second] = [open(json), open({ ...json, ...{ id: "another", name: { en: "Another", is: "Annað" } }, steps }, materials)];
    for (const progress of momentsOf(first.timeline)) expect(others(first.at(progress), second.at(progress))).toEqual([]);
  }, 30_000);

  it("is the same with its materials' colours written as #rgb and as #rrggbb, both of which the schema takes", () => {
    /** The library with every colour cut down to three digits, each of them written so many times. */
    const written = (times: number): unknown =>
      JSON.parse(JSON.stringify(LIBRARY).replace(/"#([0-9a-f]+)"/gi, (_, digits: string) => `"#${[0, 1, 2].map((k) => digits[(k * digits.length) / 3]!.repeat(times)).join("")}"`));
    const [short, long] = [open(json, written(1)), open(json, written(2))];
    for (const progress of [0.5, 1]) expect(others(short.at(progress), long.at(progress))).toEqual([]);
  });

  it("is the same with other ids for its steps, but for the fibers, whose seeds follow them, and the thread between the steps where that lies on those", () => {
    // A wing case names the step whose fibers it folds, and a head cement the one whose turns it goes on.
    const again = (named: unknown) => `step_${json.steps.findIndex(({ id }) => id === named)}`;
    const steps = json.steps.map((step, i) => ({ ...step, id: `step_${i}`, params: { ...step.params, ...("tieIn" in step.params && { tieIn: again(step.params.tieIn) }), ...("on" in step.params && { on: again(step.params.on) }) } }));
    const [first, second] = [open(json), open({ ...json, steps })];
    const hand = `${first.layers.findIndex(({ kind }) => kind === "hand")} `;
    const changed = others(first.at(1), second.at(1)).filter((name) => name !== "still" && !name.startsWith(hand));
    for (const name of changed) expect(name).not.toMatch(/^\d+ 0 /);
    expect(second.steps.map(({ status }) => status)).toEqual(first.steps.map(({ status }) => status));
  });
});

describe("what a fly is drawn from", () => {
  const filesIn = (dir: string): string[] => readdirSync(new URL(dir, app), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(`${dir}${entry.name}/`) : [`${dir}${entry.name}`]));
  const files = ["src/", "../../packages/geometry/src/", "../../packages/schema/src/", "../../content/"].flatMap(filesIn).concat("index.html");
  /** The code without its comments, near enough for the words looked for here. */
  const codeOf = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
  /** What would bring something from outside into a picture. */
  const LOADS = /\bfetch\(|XMLHttpRequest|Loader\b|\buse(?:Texture|GLTF|FBX|Environment)\b|url\(|\bdata:|new Image\b|<img\b|\.(?:png|jpe?g|webp|avif|gif|svg|hdr|exr|ktx2?|glb|gltf|bin|obj|fbx|stl|ply|usdz?|woff2?)\b/;
  const BY_CHANCE = /Math\.random|\bcrypto\b/;
  const CLOCK = /\bDate\b|performance\.now/;

  it("is code and JSON: no picture, model, texture or font lies beside them", () => {
    expect(files.length).toBeGreaterThan(60);
    for (const file of files) expect(file).toMatch(/\.(ts|tsx|css|json|html)$/);
    // Vite would serve what lies in there as it is.
    expect(readdirSync(app)).not.toContain("public");
  });

  it("loads no picture, no model and no texture, and takes nothing by chance. Only the frames of the scene go by the clock", () => {
    for (const file of files) {
      const code = codeOf(read(file));
      expect(code, file).not.toMatch(LOADS);
      expect(code, file).not.toMatch(BY_CHANCE);
      if (file !== "src/scene/Scene.tsx") expect(code, file).not.toMatch(CLOCK);
    }
  });

  it("would be caught if it did", () => {
    for (const source of [
      `const t = new TextureLoader().load("a");`,
      `const { scene } = useGLTF(name);`,
      `import herl from "./herl.png";`,
      `const model = new URL("../bead.glb", import.meta.url);`,
      `.fly { background: url(fly.webp) }`,
      `const pixels = "data:image/png;base64,AAAA";`,
      `await fetch(address);`,
    ])
      expect(codeOf(source), source).toMatch(LOADS);
    expect(codeOf("const a = 1; // a picture such as herl.png\n/* fetch(it) */")).not.toMatch(LOADS);
  });
});
