import { bareRadiusProfile, buildArmature, fiberWrap, profileRadiusAt, samplePath, stackSteps, strandAt, type ArmatureGeometry, type FiberBundle, type StrandPose } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { DoubleSide, DynamicDrawUsage, Group, Line3, Mesh, PerspectiveCamera, Raycaster, ShaderChunk, ShaderLib, StaticDrawUsage, Vector2, Vector3, type BufferAttribute, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { segmentsFor, type Reveal } from "../src/play";
import { HELD_MM, makeBody, type SceneBody } from "../src/scene/BodyMesh";
import { addStrips, FIBER_CHUNKS, makeFibers, type WoundOn } from "../src/scene/FiberMesh";
import { FIBER_FINISH, SHELL_FINISH, shellLook, underFibersLook } from "../src/scene/look";
import type { SceneLayer } from "../src/scene/layers";
import { cutAt } from "../src/scene/poses";
import type { Shaders } from "../src/scene/reveal";
import { makeRing } from "../src/scene/ring";
import { bodyEnds, scenePatternOf } from "../src/scene/sceneArmature";
import { makeShell, type SceneShell } from "../src/scene/ShellMesh";
import { solidAt, stripsOf } from "../src/scene/strips";
import { heldAt, makeTail, trimmedWideAt, wideAt, type SceneTail } from "../src/scene/TailMesh";
import { makeThread } from "../src/scene/ThreadMesh";
import { BEGINS, coveredAt, flatAt, FRONT_VERTEX, frontOf, outAt, restAt, settledAt, SHELL_BEHIND, thickAt, woundAt, type BodyEnds, type Tied } from "../src/scene/windingFront";
import { bodyParts, type Drawable } from "./bodyParts";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const nymph = Pattern.parse(nymphJson);
const hook = buildArmature(armatures[nymph.armature.model]!, nymph.armature.size);
const L = hook.tyingZone.length_mm;

const { layers } = (() => {
  const content = loadContent(armaturesJson, materialsJson, { "nymph.json": nymphJson });
  const [entry] = content.patterns;
  if (!entry?.ok) throw new Error("the nymph loads");
  return scenePatternOf(entry, content.materials);
})();
const only = <K extends SceneLayer["kind"]>(kind: K) => layers.find((layer): layer is Extract<SceneLayer, { kind: K }> => layer.kind === kind)!;
const tail = only("tail") satisfies SceneTail;
const abdomen = only("body") satisfies SceneBody;

const standard = (): Shaders => ({ vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} });
/** The shaders a mesh's material hands to three.js. */
function shadersOf({ material }: Drawable): Shaders {
  const shaders = standard();
  material.onBeforeCompile(shaders as never, undefined as never);
  return shaders;
}
const valueOf = (shaders: Shaders, name: string) => (shaders.uniforms[name] as { value: number }).value;

/** Lets a mesh settle what it draws, as three.js does just before it draws it, for a camera so far from it on the tier's side of a canvas so high. */
function settle(mesh: Drawable, away_mm: number, height = 1320): void {
  const camera = new PerspectiveCamera(35, 0.6, 0.01, 1000);
  camera.position.copy(mesh.geometry.boundingSphere!.center).add(new Vector3(0, 0, -away_mm));
  camera.lookAt(mesh.geometry.boundingSphere!.center);
  camera.updateMatrixWorld(true);
  mesh.updateWorldMatrix(true, false);
  const renderer = { getDrawingBufferSize: (size: Vector2) => size.set(0.6 * height, height) } as unknown as WebGLRenderer;
  mesh.onBeforeRender(renderer, undefined as never, camera, undefined as never, undefined as never, undefined as never);
}

describe("fibers made ready to draw", () => {
  const drawn = makeFibers(tail.fibers);
  const [solid, faint] = drawn.meshes;
  const strips = stripsOf(tail.fibers.bundle, tail.fibers.ramp);

  it("are two meshes on the same buffers: the solid pieces, which hide what is behind them, and the faint ones, drawn after everything opaque and hiding nothing", () => {
    for (const name of ["position", "normal", "color", "aside"]) expect(solid.geometry.getAttribute(name)).toBe(faint.geometry.getAttribute(name));
    expect(solid.geometry.getIndex()).toBe(faint.geometry.getIndex());
    expect(solid.geometry.getAttribute("position").count).toBe(strips.vertexCount);
    expect([solid.material.transparent, solid.material.depthWrite, solid.material.depthTest]).toEqual([false, true, true]);
    expect([faint.material.transparent, faint.material.depthWrite, faint.material.depthTest]).toEqual([true, false, true]);
    for (const { material } of drawn.meshes) {
      expect(material.vertexColors).toBe(true);
      expect(material.side).toBe(DoubleSide);
      expect(material.color.getHexString()).toBe("ffffff");
      expect([material.metalness, material.roughness]).toEqual([FIBER_FINISH.metalness, FIBER_FINISH.roughness]);
      expect(material.envMap).toBeNull();
    }
  });

  it("draw each piece by how wide it is on screen: near by all solid, from far off all faint, and at every distance each piece once", () => {
    const { pieceCount } = strips;
    const drawnAt = (away_mm: number) => {
      for (const mesh of drawn.meshes) settle(mesh, away_mm);
      return [solid.geometry.drawRange, faint.geometry.drawRange];
    };
    const all = 6 * pieceCount;
    expect(drawnAt(400)).toEqual([{ start: 0, count: 0 }, { start: 0, count: all }]);
    const pixels = 1320 / 2 / Math.tan((35 * Math.PI) / 360);
    for (const away_mm of [100, 60, 40, 30, 20, 12, 7, 3, 1]) {
      const [first, second] = drawnAt(away_mm) as [typeof solid.geometry.drawRange, typeof solid.geometry.drawRange];
      // The one starts where the other stops, so none is left out and none is drawn twice.
      expect([first.start, second.start, second.start + second.count]).toEqual([0, first.count, all]);
      // They are what solidAt says of the middle of the fibers.
      expect(first.count / 6).toBe(solidAt(strips, pixels / away_mm));
    }
    // Drawn at half their width, fewer are solid.
    drawnAt(20);
    const whole = solid.geometry.drawRange.count;
    drawn.wide.value = 0.1;
    drawnAt(20);
    expect(solid.geometry.drawRange.count).toBeLessThan(whole);
    drawn.wide.value = 1;
  });

  it("know how many pixels a millimetre is, from the camera and the canvas", () => {
    settle(solid, 20, 1000);
    expect(valueOf(shadersOf(solid), "pixels")).toBeCloseTo(500 / Math.tan((35 * Math.PI) / 360), 6);
    settle(solid, 20, 2000);
    expect(valueOf(shadersOf(solid), "pixels")).toBeCloseTo(1000 / Math.tan((35 * Math.PI) / 360), 6);
  });

  it("let a tap past, without looking through all their pieces for it", () => {
    const at = solid.geometry.boundingSphere!.center;
    const group = new Group();
    group.add(...makeFibers(tail.fibers).meshes);
    group.updateMatrixWorld(true);
    expect(new Raycaster(at.clone().add(new Vector3(0, 0, -20)), new Vector3(0, 0, 1)).intersectObject(group, true)).toEqual([]);
    for (const mesh of drawn.meshes) expect(mesh.raycast).not.toBe(Mesh.prototype.raycast);
  });

  it("tell the card what a move changes, and share one sphere round them that goes with them, so that they are sorted and left out by where they are now", () => {
    for (const moves of [false, true]) {
      const { meshes, move } = makeFibers(tail.fibers, undefined, moves);
      const [first, second] = meshes;
      const attribute = (name: string) => first.geometry.getAttribute(name) as BufferAttribute;
      // The buffers a move writes are kept where that is quick, if it is known that they will be.
      for (const name of ["position", "normal", "color"]) expect(attribute(name).usage).toBe(moves ? DynamicDrawUsage : StaticDrawUsage);
      expect(attribute("aside").usage).toBe(StaticDrawUsage);
      const names = ["position", "normal", "color", "aside"];
      const before = names.map((name) => attribute(name).version);
      const center = first.geometry.boundingSphere!.center.clone();
      const { bundle } = tail.fibers;
      const lifted = Object.fromEntries((["barbs", "barbules"] as const).map((key) => [key, { ...bundle[key], positions: bundle[key].positions.map((value, i) => (i % 3 === 1 ? value + 30 : value)) }])) as unknown as FiberBundle;
      let worked = 0;
      for (const { geometry } of meshes) {
        const { computeBoundingSphere } = geometry;
        geometry.computeBoundingSphere = () => (worked++, computeBoundingSphere.call(geometry));
      }
      move(lifted);
      expect(names.map((name, i) => attribute(name).version - before[i]!)).toEqual([1, 1, 1, 0]);
      expect(first.geometry.boundingSphere).toBe(second.geometry.boundingSphere);
      expect(second.geometry.boundingSphere!.center.y - center.y).toBeCloseTo(30, 4);
      expect(worked).toBe(1);
    }
  });

  it("free their buffers and their materials", () => {
    const { meshes, dispose } = makeFibers(tail.fibers);
    const freed: string[] = [];
    meshes.forEach(({ geometry, material }, i) => {
      geometry.addEventListener("dispose", () => freed.push(`geometry ${i}`));
      material.addEventListener("dispose", () => freed.push(`material ${i}`));
    });
    dispose();
    expect(freed.sort()).toEqual(["geometry 0", "geometry 1", "material 0", "material 1"]);
  });
});

describe("the fibers' shader lines", () => {
  const on: WoundOn = {
    front: frontOf(6, 1, [
      { past_mm: 0.14, radius_mm: 0.24 },
      { past_mm: 0, radius_mm: 0.3 },
    ]),
    span_mm: -6.9,
    even: false,
    underAt: () => 0.3,
    coreAt: () => 0.3,
  };
  const made = (faint: boolean, wound = false): Shaders => {
    const shaders = standard();
    addStrips(shaders, { pixels: { value: 1 }, wide: { value: 1 } }, faint, wound ? on : undefined);
    return shaders;
  };

  it("fit the installed three.js's standard material, each chunk found once", () => {
    for (const [name, chunk] of Object.entries(FIBER_CHUNKS)) {
      const source = name.startsWith("vertex") ? ShaderLib.standard.vertexShader : ShaderLib.standard.fragmentShader;
      expect(source.split(chunk).length - 1, chunk).toBe(1);
    }
    expect(() => addStrips({ ...standard(), vertexShader: "void main() {}" }, { pixels: { value: 1 }, wide: { value: 1 } }, false)).toThrow(/exactly once/);
  });

  it("draw a faint fiber as see-through as it is narrow, and a solid one solid as far as it is half a pixel wide, and nothing else differs", () => {
    const [solid, faint] = ["\tif (vWide < 0.5) discard;", "\tdiffuseColor.a = min(vWide, 1.0);"];
    expect(made(false).fragmentShader).toContain(solid);
    expect(made(false).fragmentShader).not.toContain("diffuseColor.a =");
    // A faint piece may be a pixel wide at one of its ends, and is then all there.
    expect(made(true).fragmentShader).toContain(faint);
    expect(made(true).fragmentShader).not.toContain("vWide < 0.5");
    // So a piece looks the same on both sides of the line between the two kinds.
    expect(made(true).vertexShader).toBe(made(false).vertexShader);
    expect(made(true).fragmentShader.replace(faint, "")).toBe(made(false).fragmentShader.replace(solid, ""));
  });

  it("set the vertices apart after three.js has placed them, and turn the normal before the lamps are reckoned", () => {
    const { vertexShader, fragmentShader } = made(false);
    expect(vertexShader.indexOf("gl_Position = projectionMatrix * mvPosition;")).toBeGreaterThan(vertexShader.indexOf(FIBER_CHUNKS.vertexProject));
    expect(fragmentShader.indexOf("normal = normalize(across * off")).toBeGreaterThan(fragmentShader.indexOf(FIBER_CHUNKS.fragmentNormal));
    expect(fragmentShader.indexOf("normal = normalize(across * off")).toBeLessThan(fragmentShader.indexOf(FIBER_CHUNKS.fragmentLight));
    expect(fragmentShader.indexOf("material.specularF90 = 0.0400 * vQuill;")).toBeGreaterThan(fragmentShader.indexOf(FIBER_CHUNKS.fragmentLight));
    expect(fragmentShader.indexOf("material.specularF90 = 0.0400 * vQuill;")).toBeLessThan(fragmentShader.indexOf("#include <lights_fragment_begin>"));
  });

  it("give a barb a pale quill along its middle and a shine, and a barbule neither", () => {
    const { vertexShader, fragmentShader } = made(false);
    // The third number of `aside` is 1 on a barb and 0 on a barbule (strips.ts).
    expect(vertexShader).toContain("vQuill = aside.z;");
    expect(fragmentShader).toMatch(/diffuseColor\.rgb = mix\(diffuseColor\.rgb, [^;]* \* up \* up \* vQuill\);/);
    // What the lamps' highlight is reckoned from in the installed three.js, which that chunk has filled in by then. Other names in it stop nothing.
    const line = "material.specularColorBlended *= vQuill;";
    expect(ShaderChunk.lights_physical_fragment).toMatch(/material\.specularColorBlended = [^;]*;/);
    expect(ShaderChunk.lights_physical_pars_fragment).toContain("vec3 f0 = material.specularColorBlended;");
    expect(fragmentShader.indexOf(line)).toBeGreaterThan(fragmentShader.indexOf(FIBER_CHUNKS.fragmentLight));
    expect(fragmentShader.indexOf(line)).toBeLessThan(fragmentShader.indexOf("#include <lights_fragment_begin>"));
  });

  it("take the way of a fiber that is not up to its thickness yet from where it goes when it is pressed: a barb's along the body and a barbule's from one of its points to the next", () => {
    const thorax = layers.filter((layer) => layer.kind === "body")[1]!;
    const { bundle } = thorax.fibers;
    const { turns, ends } = thorax;
    /** The shader's own sum for the way, with its call to `pressed` run here. A herl's share goes with how far round it is: a rope's herls go to and fro along the body. */
    const { vertexShader } = made(false, true);
    const line = /objectNormal = (pressed\(.*\) - pressed\(position, u\));/.exec(vertexShader)![1]!;
    const nextShare = /pressed\(position \+ ([\d.]+) \* normal, (.*)\) - /.exec(line)!;
    const step_mm = Number(nextShare[1]);
    const onward = /float onward = mix\(normal\.x \/ span_mm, (.*), even\);/.exec(vertexShader)![1]!.replace("RECIPROCAL_PI2", "(0.5 / Math.PI)").replace("dot(position.yz, position.yz)", "(position.y * position.y + position.z * position.z)");
    const sum = new Function("u", "aside", "normal", "position", "sense", "turns", `const onward = ${onward};\nreturn ${nextShare[2]!};`) as (u: number, aside: { readonly z: number }, normal: Vector3, position: Vector3, sense: number, turns: number) => number;
    expect(valueOf(shadersOf(bodyParts(makeBody(thorax), thorax).wound[0]), "even")).toBe(1);
    const shareOf = (u: number, aside: { readonly z: number }, normal: Vector3, position: Vector3): number => sum(u, aside, normal, position, thorax.sense, turns);
    const roundOf = (y: number, z: number) => Math.atan2(z, y) / (2 * Math.PI);
    for (const grown of [0.3, 0.55, 0.8]) {
      const wound = woundAt(grown, turns);
      const pressed = ([x, y, z]: readonly [number, number, number], share: number): Vector3 => {
        const out = outAt(wound, turns, share, roundOf(y, z), Math.hypot(y, z), thorax.underAt(x), thorax.coreAt(x), ends);
        return new Vector3(x + restAt(turns, share, thorax.underAt(x), ends).past_mm, y * out, z * out);
      };
      for (const [set, quill] of [[bundle.barbs, 1], [bundle.barbules, 0]] as const) {
        const at = (p: number) => new Vector3().fromArray(set.positions, 3 * p);
        const turned: number[] = [];
        for (let f = 0; f < set.fiberCount; f += quill ? 1 : 7) {
          for (let p = set.starts[f]!; p + 1 < set.starts[f + 1]!; p++) {
            const [here, next, share] = [at(p), at(p + 1), set.u[p]!];
            const thick = thickAt(wound, turns, share, roundOf(here.y, here.z));
            // Where the front is: on the way from nothing to its full thickness.
            if (thick < 0.15 || thick > 0.95) continue;
            const goes = pressed(next.toArray(), set.u[p + 1]!).sub(pressed(here.toArray(), share));
            const way = next.clone().sub(here).normalize();
            const says = pressed(here.clone().addScaledVector(way, step_mm).toArray(), shareOf(share, { z: quill }, way, here)).sub(pressed(here.toArray(), share));
            turned.push((goes.angleTo(says) * 180) / Math.PI);
          }
        }
        turned.sort((a, b) => a - b);
        expect(turned.length).toBeGreaterThan(20);
        // Taken with a share that goes along with x, a tenth of the barbules went 50 to 85 degrees astray, and were drawn as dotted lines.
        expect(turned[Math.floor(0.9 * turned.length)]!, `${quill ? "barbs" : "barbules"} at ${grown}`).toBeLessThan(10);
      }
    }
  });

  it("lie on the abdomen without a gap, also over its rounded rear end, where the way from one to the next goes down as well as along: no two are further apart than one is wide, but for a hair where it climbs onto the lead", () => {
    const { fibers: { bundle }, turns, ends, underAt, coreAt } = abdomen;
    const { barbs } = bundle;
    const wide_mm = 2 * barbs.radii_mm[0]!;
    /** How far along a point is drawn, how far out, and at what angle, from -180 to 180 about the one that is looked at. */
    const drawn = (p: number, degrees: number): readonly [x: number, out: number, off: number] => {
      const [x, y, z] = [0, 1, 2].map((axis) => barbs.positions[3 * p + axis]!) as [number, number, number];
      const turned = Math.atan2(z, y);
      const out = Math.hypot(y, z) * outAt(woundAt(1, turns), turns, barbs.u[p]!, turned / (2 * Math.PI), Math.hypot(y, z), underAt(x), coreAt(x), ends);
      return [x + restAt(turns, barbs.u[p]!, underAt(x), ends).past_mm, out, ((((turned * 180) / Math.PI - degrees + 540) % 360) + 360) % 360 - 180];
    };
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const rows: (readonly [number, number])[] = [];
      for (let f = 0; f < barbs.fiberCount; f++) {
        for (let p = barbs.starts[f]!; p + 1 < barbs.starts[f + 1]!; p++) {
          const [a, b] = [drawn(p, degrees), drawn(p + 1, degrees)];
          if (a[2] === b[2] || a[2] * b[2] > 0 || Math.abs(a[2] - b[2]) > 90) continue;
          const share = a[2] / (a[2] - b[2]);
          rows.push([a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])]);
        }
      }
      rows.sort((a, b) => b[0] - a[0]);
      expect(rows.length).toBeGreaterThan(8 * 8);
      rows.slice(1).forEach(([x, out], k) => {
        const [x0, out0] = rows[k]!;
        // The very first comes up off the hook on a face that looks to the rear: from the side it is no further away than the others.
        expect(k === 0 ? x0 - x : Math.hypot(x0 - x, out0 - out), `row ${k} at ${degrees}`).toBeLessThan(wide_mm + 0.012);
      });
    }
  });

  it("on a body follow the same front as its shell, and off it know nothing of one", () => {
    const wound = made(false, true);
    expect(wound.vertexShader).toContain(FRONT_VERTEX.replace("attribute float u;", "attribute float u;\nuniform float span_mm;\nuniform float even;"));
    expect(wound.vertexShader).toContain("thickAt(position, u)");
    expect(wound.uniforms.wound).toBe(on.front.wound);
    expect(wound.uniforms.turns).toBe(on.front.turns);
    expect([valueOf(wound, "span_mm"), valueOf(wound, "even")]).toEqual([-6.9, 0]);
    expect(wound.fragmentShader).toContain("if (vLead < 0.0000) discard;");
    const free = made(false);
    expect(Object.keys(free.uniforms).sort()).toEqual(["pixels", "wide"]);
    expect(free.vertexShader + free.fragmentShader).not.toMatch(/thickAt|vLead|span_mm/);
  });

  it("are four programs of their own, which three.js keeps apart, and apart from a thread's and a shell's. The turns that tie a body off have a whip finish's", () => {
    // The abdomen as it would be drawn without its fibers.
    const { fibers, turns, underAt, coreAt, ends, ties, ...bare } = abdomen;
    const plain: SceneShell = { ...bare, kind: "shell", look: shellLook(fibers.ramp) };
    const body = bodyParts(makeBody(abdomen), abdomen);
    const [mesh, shell] = [body.shell, makeShell(plain).mesh];
    const [solid, faint] = body.wound;
    const keyed = [...makeFibers(tail.fibers).meshes, solid, faint, mesh, shell, makeThread(tail.thread).mesh];
    expect(keyed).toHaveLength(7);
    expect(new Set(keyed.map(({ material }) => material.customProgramCacheKey())).size).toBe(7);
    const whip = layers.find(({ step }) => step === 11)!;
    if (whip.kind !== "thread") throw new Error("the nymph's last step but one is its whip finish");
    expect(body.tiedOff!.material.customProgramCacheKey()).toBe(makeThread(whip).mesh.material.customProgramCacheKey());
    // What ties a body in lies flat, as any thread that binds something does. And fibers that are held or hang free are no body's front.
    const keys = (meshes: readonly Drawable[]) => meshes.map(({ material }) => material.customProgramCacheKey());
    expect(keys([body.bound!])).toEqual(keys([makeThread(tail.thread).mesh]));
    expect([keys(body.held!), keys(body.free!)]).toEqual([keys(makeFibers(tail.fibers).meshes), keys(makeFibers(tail.fibers).meshes)]);
  });
});

describe("a tail being tied in", () => {
  const drawn = makeTail(tail);
  const [solid, faint] = drawn.mesh.children as [Drawable, Drawable];
  /** The uniform the tail fades in by. */
  const wide = () => valueOf(shadersOf(solid), "wide");

  it("is held over its place, comes down on it as one piece, and is then pinned by its thread", () => {
    drawn.show({ lay: 0, wind: 0 });
    expect(drawn.mesh.visible).toBe(false);
    let before = Infinity;
    for (const lay of [0.05, 0.12, 0.4, 0.8, 1]) {
      drawn.show({ lay, wind: 0 });
      expect(drawn.mesh.visible).toBe(true);
      // None of the thread is on yet, and it does not move with the fibers.
      expect(drawn.mesh.geometry.drawRange.count).toBe(0);
      expect(drawn.mesh.position.toArray()).toEqual([0, 0, 0]);
      const at = solid.position.toArray();
      expect(at).toEqual(tail.held_mm.map((value) => expect.closeTo(value * (1 - lay), 12)));
      expect(faint.position.toArray()).toEqual(at);
      expect(Math.hypot(...at)).toBeLessThan(before);
      before = Math.hypot(...at);
    }
    expect(before).toBe(0);
    for (const wind of [0.3, 1]) {
      drawn.show({ lay: 1, wind });
      expect(solid.position.toArray()).toEqual([0, 0, 0]);
      expect(drawn.mesh.geometry.drawRange.count).toBeGreaterThan(0);
    }
    expect(drawn.mesh.geometry.drawRange.count).toBe(tail.thread.wrap.indices.length);
  });

  it("comes into sight little by little, and is at its full width long before it is down", () => {
    expect([0, 0.06, 0.12, 0.5, 1].map(wideAt)).toEqual([0, expect.closeTo(0.5, 12), 1, 1, 1]);
    for (const lay of [0.06, 0.5]) {
      drawn.show({ lay, wind: 0 });
      expect(wide()).toBeCloseTo(wideAt(lay), 12);
    }
    expect([0, 0.25, 1].map((laid) => heldAt([4, 2, -1], laid))).toEqual([[4, 2, -1], [3, 1.5, -0.75], [0, 0, 0].map((zero) => expect.closeTo(zero, 12))]);
  });

  it("is in its place, pinned, when a reveal does not say how far it is", () => {
    drawn.show({ lay: 0.2, wind: 0 });
    drawn.show({ slide: 1 });
    expect([drawn.mesh.visible, solid.position.length(), wide()]).toEqual([true, 0, 1]);
    expect(drawn.mesh.geometry.drawRange.count).toBe(tail.thread.wrap.indices.length);
  });

  it("is pinned with thread of the colour of the last thread before it, whatever that is", () => {
    const colorWith = (thread: string) => {
      const steps = nymph.steps.map((step) => (step.op === "thread_wrap" ? { ...step, params: { ...step.params, material: thread } } : step));
      const made = scenePatternOf({ ok: true, file: "nymph.json", pattern: { ...nymph, steps }, armature: armatures[nymph.armature.model]!, warnings: [] }, materials);
      const [layer] = made.layers.flatMap((each) => (each.kind === "tail" ? [each] : []));
      return makeTail(layer!).mesh.material.color.getHexString();
    };
    expect(colorWith("thread_8_0_red")).toBe("b3141b");
    // The library writes this one short, as #111.
    expect(colorWith("thread_8_0_black")).toBe("111111");
    expect(colorWith("thread_8_0_dark_brown")).toBe("3d2817");
    // The nymph's own thread is the dark brown one.
    expect(tail.thread.color).toBe("#3d2817");
  });

  it("carries the ring by its turns alone, and only where they are wound", () => {
    expect(drawn.reachAt(0.97 * L, { lay: 1, wind: 0 })).toBe(0);
    expect(drawn.reachAt(0.97 * L, { lay: 1, wind: 1 })).toBeCloseTo(0.35, 6);
    // The fibers behind the bend have no turn on them, and neither has the shank before the turns.
    for (const x_mm of [L + 3, 0.5 * L]) expect(drawn.reachAt(x_mm, { lay: 1, wind: 1 })).toBe(0);
  });

  it("frees its fibers and its thread", () => {
    const made = makeTail(tail);
    let freed = 0;
    for (const { geometry, material } of [made.mesh, ...(made.mesh.children as Drawable[])]) {
      geometry.addEventListener("dispose", () => freed++);
      material.addEventListener("dispose", () => freed++);
    }
    made.dispose();
    // Of its fibers, of its butts and of its thread.
    expect(freed).toBe(14);
  });
});

describe("a tail's butts in front of its turns", () => {
  const long = (() => {
    const steps = nymphJson.steps.map((step) => (step.id === "base" ? { ...step, params: { ...step.params, to: 0.61 } } : step.id === "tail" ? { ...step, params: { ...step.params, tagTo: 0.51 } } : step));
    const [entry] = loadContent(armaturesJson, materialsJson, { "nymph.json": { ...nymphJson, steps } }).patterns;
    if (!entry?.ok) throw new Error("the nymph loads");
    return scenePatternOf(entry, materials).layers.find((layer): layer is SceneTail => layer.kind === "tail")!;
  })();
  const drawn = makeTail(long);
  // Two meshes for the tail's own fibers, two for what stays of its butts, and two for what is cut off.
  const [own, , stays, stays2, falls, falls2] = drawn.mesh.children as Drawable[];
  const wideOf = (mesh: Drawable | undefined) => valueOf(shadersOf(mesh!), "wide");
  /** Where the middle of a fiber's first point is: halfway between the two edges of its strip. */
  const firstOf = (mesh: Drawable | undefined): number[] => {
    const at = mesh!.geometry.getAttribute("position").array;
    return [0, 1, 2].map((axis) => (at[axis]! + at[3 + axis]!) / 2);
  };
  const farthestUp = (mesh: Drawable | undefined): number => Math.max(...Array.from(mesh!.geometry.getAttribute("position").array).filter((_, i) => i % 3 === 1));

  it("are there with its fibers and come down with them, in their colours", () => {
    expect(drawn.mesh.children).toHaveLength(6);
    for (const lay of [0.05, 0.3, 1]) {
      drawn.show({ lay, wind: 0, lift: 0, trim: 0 });
      for (const mesh of [stays, stays2, falls, falls2]) {
        expect([mesh!.visible, mesh!.position.toArray(), wideOf(mesh)]).toEqual([true, own!.position.toArray(), wideOf(own)]);
      }
    }
    const { barbs } = long.buttsAt!({ lift: 0, trim: 0 }).left;
    expect(firstOf(stays)).toEqual([0, 1, 2].map((axis) => expect.closeTo(barbs.positions[axis]!, 5)));
  });

  it("stand up when they are lifted, and then what is cut off goes up, a fifth of the way at once, gets thinner and is gone, while what stays lies down", () => {
    drawn.show({ lay: 1, wind: 1, lift: 0, trim: 0 });
    const held_mm = farthestUp(falls);
    drawn.show({ lay: 1, wind: 1, lift: 1, trim: 0 });
    expect(farthestUp(falls)).toBeGreaterThan(held_mm + 2);
    const standing_mm = farthestUp(stays);
    drawn.show({ lay: 1, wind: 1, lift: 1, trim: 0.7 });
    expect(firstOf(falls)).toEqual([0, 1, 2].map((axis) => expect.closeTo(long.buttsAt!({ lift: 1, trim: cutAt(0.7) }).cut.barbs.positions[axis]!, 5)));
    expect([wideOf(falls), wideOf(stays), falls!.visible]).toEqual([expect.closeTo(trimmedWideAt(0.76), 9), 1, true]);
    drawn.show({ lay: 1, wind: 1, lift: 1, trim: 1 });
    expect([falls!.visible, falls2!.visible, stays!.visible]).toEqual([false, false, true]);
    expect(farthestUp(stays)).toBeLessThan(standing_mm - 0.7);
    // So it is on a fly whose tail is done, whatever is asked before.
    const done = Array.from(stays!.geometry.getAttribute("position").array);
    drawn.show({ lay: 0.5, wind: 0, lift: 0, trim: 0 });
    drawn.show({ slide: 1 });
    expect([falls!.visible, Array.from(stays!.geometry.getAttribute("position").array)]).toEqual([false, done]);
  });

  it("are none on a tail whose step has no tagTo, and are freed with the rest", () => {
    const short = (({ buttsAt: _, ...rest }: SceneTail): SceneTail => rest)(long);
    expect(makeTail(short).mesh.children).toHaveLength(2);
    const made = makeTail(long);
    const freed = new Set<unknown>();
    for (const { geometry, material } of made.mesh.children as Drawable[]) {
      geometry.addEventListener("dispose", () => freed.add(geometry));
      material.addEventListener("dispose", () => freed.add(material));
    }
    made.dispose();
    expect(freed.size).toBe(12);
  });
});

describe("a body of fibers being wound", () => {
  const drawn = makeBody(abdomen);
  const parts = bodyParts(drawn, abdomen);
  const mesh = parts.shell;
  const [solid, faint] = parts.wound;
  const { shell, turns } = abdomen;
  const thorax = layers.filter((layer) => layer.kind === "body")[1]!;
  /** So much of a body wound, and nothing after that yet. */
  const grown = (grow: number, tie = 0, trim = 0): Reveal => ({ lay: 1, bind: 1, lead: 1, take: 1, grow, tie, trim });
  /** A body as it is with no thread in hand: nothing ties it in or off. */
  const untied = ({ ties, changedBy, presses, ...bare }: SceneBody): SceneBody => bare;

  it("is its shell with the fibers on it, on one front, the shell the darker of the two", () => {
    expect(drawn.shell).toBe(mesh);
    expect(mesh.geometry.getAttribute("position").array).toBe(shell.positions);
    expect(mesh.geometry.getAttribute("u").array).toBe(shell.u);
    expect(solid.geometry.getAttribute("u").count).toBe(solid.geometry.getAttribute("position").count);
    drawn.show(grown(0.4));
    const all = [mesh, solid, faint].map(shadersOf);
    for (const shaders of all) {
      // With the free end that it goes round with, and no further.
      expect(valueOf(shaders, "wound")).toBeCloseTo(0.4 * 9, 12);
      expect(valueOf(shaders, "turns")).toBe(9);
    }
    expect(all[0]!.fragmentShader).toContain(`if (vLead < ${SHELL_BEHIND.toFixed(4)}) discard;`);
    // The first colour of the ramp, #3b2a1a, at seven tenths of its light.
    expect(underFibersLook(abdomen.fibers.ramp)).toEqual({ color: "#291d12", ...SHELL_FINISH });
    expect(mesh.material.color.getHexString()).toBe("291d12");
    // From the bend to the lead, which is toward the front.
    expect(valueOf(all[1]!, "span_mm")).toBeCloseTo(-0.52 * L, 4);
    // Its fibers are counted, so its turns lie closer at first, and how far one is wound goes with how far along it is.
    expect(valueOf(all[1]!, "even")).toBe(0);
  });

  it("has a shell that mirrors nothing, since its front is lit as if it were seen edge on, and a lamp behind it would show on it", () => {
    const lit = `${FIBER_CHUNKS.fragmentLight}\n\tmaterial.specularF90 = 0.0;\n\tmaterial.specularColorBlended = vec3(0.0);`;
    expect(shadersOf(mesh).fragmentShader).toContain(lit);
    // three.js still has what the lines set, and sets it itself in the chunk they come after.
    for (const name of ["specularF90", "specularColorBlended"]) expect(ShaderChunk.lights_physical_fragment).toContain(`material.${name} = `);
  });

  it("knows at every vertex how far out the surface under it is, so that its edge and its ends come down to that and not into the hook", () => {
    for (const { geometry } of [mesh, solid]) {
      const [at, under] = [geometry.getAttribute("position"), geometry.getAttribute("under_mm")];
      expect(under.count).toBe(at.count);
      for (let v = 0; v < at.count; v += 7) {
        if (Math.abs(under.getX(v) - abdomen.underAt(at.getX(v))) > 1e-6) throw new Error(`vertex ${v} is over ${under.getX(v)}`);
        // The body is over it everywhere: over the hook and the wire of the rib. It lies on it near the bend, on that wire, and where the thread that ties its own fibers in has come back from there, 0.51 mm out.
        const off = Math.hypot(at.getY(v), at.getZ(v));
        if (!(under.getX(v) > 0.24 && under.getX(v) < off + (at.getX(v) > 0.86 * L ? 1e-6 : 0))) throw new Error(`vertex ${v} is not over the surface under it`);
      }
    }
  });

  it("comes down at its front to the thread on every side while it is wound, and not to the wire under the hook, so nobody looks in between the two", () => {
    // The turns that bind the tail are 0.27 mm out, those that bind the wire went out and came back over it, 0.03 thick each time, and the thread led ahead is one more over those. The base in front of 0.61 is one more. What the body's own fibers lie on under their thread goes up to 0.4337.
    // The rib's wire is 0.15 thick, so it is 0.12 mm further out than the thread in front of those fibers, and 0.016 further than they are at least. The wing case's bunch stands out right behind the turns that bind the thorax's own herls, where the thorax starts. In front of that it is lower than they are.
    for (const [body, places, higher_mm] of [
      [abdomen, [[0.9, 0.4337], [0.7, 0.27 + 3 * 0.03], [0.6, 0.27 + 4 * 0.03]], 0.016],
      [thorax, [[0.51, 0.865]], 0.05],
    ] as const) {
      const { shell: made, wound } = bodyParts(makeBody(body), body);
      for (const [station, core_mm] of places) {
        expect(body.coreAt(station * L)).toBeCloseTo(core_mm, 4);
        expect(body.underAt(station * L)).toBeGreaterThan(core_mm + higher_mm);
      }
      for (const { geometry } of [made, ...wound]) {
        const [at, core] = [geometry.getAttribute("position"), geometry.getAttribute("core_mm")];
        expect(core.count).toBe(at.count);
        for (let v = 0; v < at.count; v += 7) if (Math.abs(core.getX(v) - body.coreAt(at.getX(v))) > 1e-6) throw new Error(`vertex ${v} has its core at ${core.getX(v)}`);
      }
    }
  });

  it("draws of the shell only what its front can have reached, and all of it once its last edge is closed", () => {
    const { ringCount, sides, u, indices } = shell;
    let before = 0;
    for (const grow of [0.001, 0.2, 0.5, 0.8, 0.95]) {
      drawn.show(grown(grow));
      expect(mesh.visible).toBe(true);
      const { start, count } = mesh.geometry.drawRange;
      expect(start).toBe(0);
      expect(count).toBeGreaterThan(before);
      before = count;
      // Every ring that has any thickness is drawn.
      const rings = (count - 3 * (sides - 2)) / (6 * sides);
      const tied: Tied = [BEGINS, 0, 0];
      for (let ring = rings + 1; ring < ringCount; ring++) for (const round of [0, 0.25, 0.5, 0.75]) expect(thickAt(grow * turns, turns, u[ring * sides]!, round, tied, abdomen.pace)).toBe(0);
    }
    // All of it from the last turn on, also while its last edge still moves up under the thread.
    for (const [tie, trim] of [[0, 0], [0.2, 0], [1, 0], [1, 1]] as const) {
      drawn.show(grown(1, tie, trim));
      expect(mesh.geometry.drawRange).toEqual({ start: 0, count: indices.length });
    }
    // None of the body is there until it is wound, however much of its tie-in is.
    drawn.show(grown(0));
    expect([mesh.visible, drawn.mesh.visible]).toEqual([false, true]);
    drawn.show({ lay: 0, bind: 0, lead: 0, take: 0, grow: 0, tie: 0, trim: 0 });
    expect(drawn.mesh.visible).toBe(false);
    // A move that is left out is done.
    drawn.show({ slide: 1 });
    expect([mesh.visible, mesh.geometry.drawRange.count]).toEqual([true, indices.length]);
  });

  it("carries the ring where it is on all the way round, and before that where its thread is, and where the turns that tie it off are, as far as they are wound", () => {
    const { u, ringCount, sides } = shell;
    const { hold, off } = abdomen.ties!;
    const thread = makeThread(hold!.thread);
    for (const grow of [0, 0.1, 0.3, 0.7, 1]) {
      const covered = coveredAt(grow * turns, turns, 0, abdomen.pace);
      for (let k = 0; k <= 50; k++) {
        const station = k / 50;
        const past = covered - (1 - station) / 0.52;
        // Within a ring of the front either answer will do.
        if (Math.abs(past) < 0.02 || Math.abs(station - 0.48) < 1e-9) continue;
        const reach = drawn.reachAt(station * L, grown(grow));
        const bound = thread.reachAt(station * L, {});
        if (past > 0 && station > 0.48) expect(reach, `${grow} grown, station ${station}`).toBeCloseTo(abdomen.radiusAt(station * L), 9);
        else expect(reach, `${grow} grown, station ${station}`).toBe(bound);
      }
      expect(segmentsFor(u, ringCount, covered, sides)).toBeLessThanOrEqual(ringCount - 1);
    }
    // The turns that go back over its fibers to the bend come first, with the five there, and then those that the thread is taken ahead with, to the abdomen's far end.
    const [bend, halfway, ahead] = [0.97 * L, 0.75 * L, 0.58 * L];
    const ringsAt = (reveal: Reveal) => [bend, halfway, ahead].map((x_mm) => drawn.reachAt(x_mm, { lay: 1, bind: 0, lead: 0, take: 0, grow: 0, tie: 0, trim: 0, ...reveal }) > 0);
    expect(ringsAt({ lay: 0.5 })).toEqual([false, false, false]);
    expect(ringsAt({ bind: 1 })).toEqual([true, false, false]);
    expect(ringsAt({ bind: 1, lead: 0.6 })).toEqual([true, true, false]);
    expect(ringsAt({ bind: 1, lead: 1 })).toEqual([true, true, true]);
    expect(drawn.reachAt(bend, { lay: 1, bind: 1, lead: 0, grow: 0, tie: 0 })).toBe(hold!.thread.radiusAt(bend));
    // The three turns lie in front of the abdomen's end, on the lead, from about 5.14 to 5.45 mm. They are wound back towards it, and the first of them is on after a third of the tying.
    const [front, first, last] = [5.05, 5.2, 5.4];
    expect([front, first, last].map((x_mm) => drawn.reachAt(x_mm, grown(1, 0)))).toEqual([0, 0, 0]);
    expect([front, first, last].map((x_mm) => drawn.reachAt(x_mm, grown(1, 0.4)))).toEqual([0, off!.thread.radiusAt(first), 0]);
    expect([front, first, last].map((x_mm) => drawn.reachAt(x_mm, grown(1, 1)))).toEqual([0, off!.thread.radiusAt(first), off!.thread.radiusAt(last)]);
    expect(off!.thread.radiusAt(last)).toBeCloseTo(0.6937, 4);
    // Over the thorax's end, in the notch, the body's own height, which is what the surface keeps there, once its last edge has closed.
    const held = makeBody(thorax);
    for (const x_mm of [2.65, 2.8, 2.9]) for (const tie of [0.5, 1]) expect(held.reachAt(x_mm, grown(1, tie))).toBe(thorax.radiusAt(x_mm));
    held.dispose();
  });

  it("goes round with its free end, closes its last edge as it is tied off, and goes down flat then only where the turns lie on it, its shell a little further than its fibers", () => {
    interface Fronts {
      readonly wound: { readonly value: number };
      readonly tied: { readonly value: Tied };
    }
    const bodies = layers.filter((layer) => layer.kind === "body");
    expect(bodies.map(({ ties }) => ties!.off!.flat > 0)).toEqual([false, true]);
    for (const layer of bodies) {
      const made = makeBody(layer);
      const { shell: madeShell, wound: madeFibers } = bodyParts(made, layer);
      const [ofShell, ofSolid, ofFaint] = [madeShell, ...madeFibers].map((each) => shadersOf(each).uniforms as unknown as Fronts) as [Fronts, Fronts, Fronts];
      const { wound, tied } = ofSolid;
      expect([ofShell.wound === wound, ofFaint.wound === wound, ofFaint.tied === tied]).toEqual([true, true, true]);
      const { flat, shellFlat } = layer.ties!.off!;
      const at = (grow: number, tie: number, trim = 0) => {
        made.show(grown(grow, tie, trim));
        return [wound.value, ...tied.value];
      };
      // Both go round the way opposite to the thread, so the tier's side is as far to the other side of the top, counted their way.
      expect(layer.sense).toBe(-1);
      const begins = -BEGINS;
      expect(at(0.5, 0)).toEqual([layer.turns / 2, begins, 0, 0]);
      for (const tie of [0, 0.2, 0.5, 1]) expect(at(1, tie)).toEqual([layer.turns, begins, settledAt(tie), flatAt(tie, flat)]);
      // Trimming its free end changes nothing of it.
      expect(at(1, 1, 0.5)).toEqual(at(1, 1));
      expect(at(1, 1)[3]).toBe(flat);
      expect(ofShell.tied.value).toEqual([begins, settledAt(1), shellFlat]);
      // It was 0.054 while the thorax ended against the bead. It ends on the thread that binds a bunch now, and stands less high over that.
      if (flat > 0) expect(shellFlat - flat).toBeCloseTo(0.0398, 4);
      else expect(shellFlat).toBe(0);
      // Tied off is what it is with nothing said, and with the tying taken back it is flat no more.
      made.show({});
      expect([wound.value, ...tied.value]).toEqual([layer.turns, begins, settledAt(1), flat]);
      expect(at(1, 0).slice(2)).toEqual([0, 0]);
      expect(ofShell.tied.value[2]).toBe(0);
      made.dispose();
    }
  });

  it.each(["standard", "counter"] as const)("wound the %s way the end of its band goes round where its free end sets off", (direction) => {
    const steps = nymphJson.steps.map((step) => (step.op === "fiber_wrap" || step.op === "herl_wrap" ? { ...step, params: { ...step.params, direction } } : step));
    const content = loadContent(armaturesJson, materialsJson, { "nymph.json": { ...nymphJson, steps } });
    const [entry] = content.patterns;
    if (!entry?.ok) throw new Error("the nymph loads");
    const bodies = scenePatternOf(entry, content.materials).layers.filter((layer) => layer.kind === "body");
    expect(bodies).toHaveLength(2);
    for (const layer of bodies) {
      const made = makeBody(layer);
      const { uniforms } = shadersOf(bodyParts(made, layer).wound[0]);
      const sense = (uniforms.sense as { value: number }).value;
      expect([layer.sense, sense]).toEqual(direction === "standard" ? [1, 1] : [-1, -1]);
      for (const wound of [0.2, 1, 1.75, 2.4]) {
        made.show(grown(wound / layer.turns));
        const { positions, starts, fiberCount } = layer.ties!.strand!.at({ take: 1, wound, tie: 0, trim: 0 }).barbs;
        // The way the free part of its fibers points, all of them together: that of a tangent, going the way the band goes, at the place it leaves.
        let [up, away] = [0, 0];
        for (let f = 0; f < fiberCount; f++) {
          // The herls of a rope go round each other, once in 2 mm, so its way is taken over as much of it as that.
          const [near, far] = [starts[f + 1]! - (layer.ties!.strand!.loop ? 10 : 4), starts[f + 1]! - 2].map((point) => 3 * point) as [number, number];
          up += positions[far + 1]! - positions[near + 1]!;
          away += positions[far + 2]! - positions[near + 2]!;
        }
        const leaves = Math.atan2(-sense * up, sense * away) / (2 * Math.PI);
        const { wound: on, tied } = uniforms as unknown as { readonly wound: { readonly value: number }; readonly tied: { readonly value: Tied } };
        // Where the shader has the end of the band: no part of a turn behind it.
        const behind = on.value + tied.value[0] - sense * leaves;
        expect(Math.abs(behind - Math.round(behind)), `${layer.key} ${wound}`).toBeLessThan(0.01);
      }
      made.dispose();
    }
  });

  it("takes a tap on its shell and its threads, as far as they are drawn, and its fibers and its free end take none", () => {
    /** What a tap straight down on the body at a station hits, and one from the tier's side at its free end, which stands up there. */
    const hits = (from: Vector3, to: Vector3) => new Raycaster(from, to).intersectObject(drawn.mesh, true).map(({ object }) => object);
    const tapAt = (station: number) => hits(new Vector3(station * L, 5, 0.01), new Vector3(0, -1, 0));
    // Two and a half turns of its nine.
    drawn.show(grown(0.27));
    drawn.mesh.updateMatrixWorld(true);
    expect(tapAt(0.95)).toContain(mesh);
    expect(tapAt(0.95).every((object) => object === mesh || object === parts.bound)).toBe(true);
    expect(tapAt(0.65)).not.toContain(mesh);
    const at = parts.free![0].geometry.getAttribute("position") as BufferAttribute;
    const highest = Array.from({ length: at.count }, (_, v) => v).reduce((best, v) => (at.getY(v) > at.getY(best) ? v : best), 0);
    expect(at.getY(highest)).toBeGreaterThan(3);
    expect(hits(new Vector3(at.getX(highest), at.getY(highest) - 0.5, -30), new Vector3(0, 0, 1))).toEqual([]);
    drawn.show({ lay: 0.5, bind: 0, lead: 0, take: 0, grow: 0, tie: 0, trim: 0 });
    for (const station of [0.65, 0.95]) expect(tapAt(station)).toEqual([]);
  });

  it("goes on past the thread at the bend and down to the bare wire there, and at its other end down to the lead", () => {
    const [first, last] = abdomen.ends;
    // The turns that bind the rib's wire under the tail's are 0.42 mm out at the bend, where those that tie the body's own fibers in do not reach, and 0.002 more at the very end, and the hook's own wire 0.24.
    expect(first).toEqual({ past_mm: expect.closeTo(0.182, 3), radius_mm: expect.closeTo(0.24, 9) });
    // The lead is 0.62 mm out. The body ends 0.4 of the way from the last sample in front of it, which is as it was, to the first that the thread led ahead has raised, by 0.03.
    expect(last).toEqual({ past_mm: expect.closeTo(-0.4 * 0.03, 6), radius_mm: expect.closeTo(0.62, 9) });
    expect(abdomen.underAt(0.48 * L)).toBeCloseTo(0.62 + 0.4 * 0.03, 6);
    const uniform = (shadersOf(solid).uniforms.ends as { value: readonly number[] }).value;
    expect(uniform).toEqual([first.past_mm, first.radius_mm, last.past_mm, last.radius_mm]);
    expect(shadersOf(mesh).uniforms.ends).toBe(shadersOf(solid).uniforms.ends);
  });

  it("wound the other way its span is that way too, and a body that lies on what is under it is pulled forward, but no further where it is seen edge on", () => {
    const made = (from: number, to: number, r0_mm: number, r1_mm: number): SceneBody => {
      const built = fiberWrap({ material: "pt_fibers_natural", from, to, turns: 6, profile: { type: "linear", r0_mm, r1_mm } }, hook, stackSteps({ seed: 1, steps: [] }, hook, materials).surface, 1, materials);
      const at = (over: typeof built.over) => (x_mm: number) => profileRadiusAt(over, Math.min(1, Math.max(0, x_mm / L)));
      return { kind: "body", key: "k", step: 0, shell: built.geometry, fibers: { bundle: built.fibers!, ramp: abdomen.fibers.ramp }, turns: 6, sense: built.sense, level: built.level, radiusAt: at(built.over), underAt: at(built.under), coreAt: at(built.under), ends: bodyEnds(hook, built) };
    };
    const backward = makeBody(made(0.4, 1, 0.8, 0.45));
    expect(valueOf(shadersOf(backward.shell.children[0] as Drawable), "span_mm")).toBeCloseTo(0.6 * L, 4);
    // The nymph's thorax and this one stand over what they are wound on all the way, so they are left where they are.
    expect([bodyParts(makeBody(thorax), thorax).shell.material.polygonOffset, backward.shell.material.polygonOffset]).toEqual([false, false]);
    // Its abdomen lies on what is under it at one place, and a taper that starts under the shank lies on that until it comes out.
    expect([abdomen.level, mesh.material.polygonOffset]).toEqual([true, true]);
    expect(makeBody(made(1, 0.4, 0.1, 0.8)).shell.material.polygonOffset).toBe(true);
    // The factor is what grows with the slope. With one the shell comes through its own fibers and the rib along the body's outline.
    expect([mesh.material.polygonOffsetFactor, mesh.material.polygonOffsetUnits]).toEqual([0, -2]);
  });

  it("frees its shell, its fibers, its threads, what they hold and its free end", () => {
    const made = makeBody(abdomen);
    const freed = new Set<unknown>();
    const owned = new Set<unknown>();
    made.mesh.traverse((each) => {
      if (!(each instanceof Mesh)) return;
      for (const part of [each.geometry, each.material]) {
        owned.add(part);
        part.addEventListener("dispose", () => freed.add(part));
      }
    });
    // Eleven meshes, and the faces at the ends of the thread that ties it off, which are of the thread's own material.
    expect(owned.size).toBe(2 * 11 + 1);
    made.dispose();
    expect(freed).toEqual(owned);
  });

  /** Where the vertices of a mesh are now, moved as its mesh is. */
  const placesOf = (each: Drawable) => each.geometry.getAttribute("position").array as Float32Array;
  const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
  const STAGES = ["lay", "bind", "lead", "take", "grow", "tie", "lift", "trim"] as const;
  /** The moment in the step when one of its stretches is so far on. */
  const during = (stage: (typeof STAGES)[number], share: number): Reveal => Object.fromEntries(STAGES.map((each, i) => [each, i < STAGES.indexOf(stage) ? 1 : each === stage ? share : 0]));

  it.each([["abdomen", abdomen] as const, ["thorax", thorax] as const])("%s: what it is wound with comes to its place as one piece with its free end, and that is there until it is trimmed and not after, and the ends that are left at the turns while it goes, there and back", (_, layer) => {
    const made = makeBody(layer);
    const { bound, tiedOff, held, free, stub } = bodyParts(made, layer);
    const wideOf = (each: Drawable) => valueOf(shadersOf(each), "wide");
    /** What there is to see of a body's ties. */
    const seen = (reveal: Reveal) => {
      made.show(reveal);
      const isSeen = (each: Drawable) => made.mesh.visible && each.visible;
      return [bound!, tiedOff!, ...held!, ...free!, ...stub!].map(isSeen);
    };
    const moments = STAGES.flatMap((stage) => [0.05, 0.5, 1].map((share) => ({ stage, share, reveal: during(stage, share) })));
    const wanted = moments.map(({ stage, share }) => {
      const past = STAGES.indexOf(stage);
      const strand = !(stage === "trim" && share === 1);
      const left = stage === "trim" && share < 1;
      return [past >= 1, past >= 5, true, true, strand, strand, left, left];
    });
    expect(moments.map(({ reveal }) => seen(reveal))).toEqual(wanted);
    expect([...moments].reverse().map(({ reveal }) => seen(reveal))).toEqual([...wanted].reverse());
    // Before the step there is nothing, and with nothing said the free end is gone, as on the finished fly.
    expect(seen(during("lay", 0)).some((is) => is)).toBe(false);
    expect(seen({ slide: 1 })).toEqual([true, true, true, true, false, false, false, false]);
    // From where they are held the two come down together, and into sight as a tail does.
    for (const lay of [0.05, 0.12, 0.5, 0.9, 1]) {
      made.show(during("lay", lay));
      for (const each of [...held!, ...free!]) {
        expect(each.position.toArray()).toEqual(heldAt(HELD_MM, lay).map((value) => expect.closeTo(value, 12)));
        expect(wideOf(each)).toBeCloseTo(wideAt(lay), 12);
      }
    }
    // Under the hook and out toward the tier.
    expect([HELD_MM[1] < -1, HELD_MM[2] < -1]).toEqual([true, true]);
    // It gets thin over the last of its trimming, which never makes it wider again, and what is held under the body does not.
    expect([0, 0.2, 0.4, 0.7, 1].map(trimmedWideAt)).toEqual([1, 1, 1, expect.closeTo(0.5, 12), 0]);
    expect([trimmedWideAt(0.46) > 0.97, trimmedWideAt(0.94) < 0.03]).toEqual([true, true]);
    made.show(during("trim", 0.7));
    expect([...held!, ...free!].map(wideOf)).toEqual([1, 1, ...Array(2).fill(expect.closeTo(trimmedWideAt(0.76), 12))]);
    // What is left at the turns stays as wide as it is, and goes in under them.
    expect(stub!.map(wideOf)).toEqual([1, 1]);
    expect(same(placesOf(stub![0]), stripsOf({ barbs: layer.ties!.strand!.at({ take: 1, wound: layer.turns, tie: 1, lift: 1, trim: cutAt(0.7), aside: 0 }).stub!, barbules: layer.ties!.strand!.stub.bundle.barbules }, layer.fibers.ramp).positions)).toBe(true);
    made.dispose();
  });

  it("has its free end where the geometry package has it, with as many turns on as the body has, there and back, and gives it a new place only when it moves", () => {
    const made = makeBody(abdomen);
    const [at] = bodyParts(made, abdomen).free!;
    const moment = (reveal: Reveal) => {
      made.show(reveal);
      return placesOf(at).slice();
    };
    const { strand } = abdomen.ties!;
    /** The strips of its fibers in a pose, as they are drawn. */
    const placedAt = (pose: Parameters<typeof strandAt>[1]) => stripsOf(strand!.at(pose), abdomen.fibers.ramp).positions;
    const rows = [
      [during("lay", 0.5), { take: 0, wound: 0, tie: 0, trim: 0 }],
      [during("bind", 0.5), { take: 0, wound: 0, tie: 0, trim: 0 }],
      [during("take", 0.5), { take: 0.5, wound: 0, tie: 0, trim: 0 }],
      [during("grow", 0.4), { take: 1, wound: 0.4 * turns, tie: 0, trim: 0 }],
      [during("tie", 0.3), { take: 1, wound: turns, tie: 0.3, trim: 0 }],
      [during("lift", 0.4), { take: 1, wound: turns, tie: 1, lift: 0.4, trim: 0 }],
      [during("trim", 0.3), { take: 1, wound: turns, tie: 1, lift: 1, trim: cutAt(0.3) }],
      // With the thread in hand, as it comes to bind the fibers and to tie them off, they are held aside.
      [{ ...during("bind", 0.5), reach: 1 }, { take: 0, wound: 0, tie: 0, trim: 0, aside: 1 }],
      [{ ...during("tie", 0.3), over: 1 }, { take: 1, wound: turns, tie: 0.3, trim: 0, aside: 1 }],
    ] as const;
    const there = rows.map(([reveal, pose]) => {
      const places = moment(reveal);
      expect(same(places, placedAt(pose)), JSON.stringify(pose)).toBe(true);
      return places;
    });
    [...rows].reverse().forEach(([reveal], i) => expect(same(moment(reveal), there.at(-1 - i)!)).toBe(true));
    // What a reveal says nothing of is done.
    expect(same(moment({ tie: 0.3, lift: 0, trim: 0 }), there[4]!)).toBe(true);
    // While it hangs it is not made again at every moment.
    moment(during("bind", 0.2));
    const { version } = at.geometry.getAttribute("position") as BufferAttribute;
    for (const bind of [0.4, 0.9]) moment(during("bind", bind));
    expect((at.geometry.getAttribute("position") as BufferAttribute).version).toBe(version);
    // Nor once it is trimmed, when it is not drawn any more.
    for (const reveal of [during("trim", 1), { slide: 1 }]) moment(reveal);
    expect((at.geometry.getAttribute("position") as BufferAttribute).version).toBe(version);
    // Its buffers are kept where they are quick to write, and those of what the thread holds, which never moves, are not.
    const { held } = bodyParts(made, abdomen);
    expect([at, held![0]].map(({ geometry }) => (geometry.getAttribute("position") as BufferAttribute).usage)).toEqual([DynamicDrawUsage, StaticDrawUsage]);
    made.dispose();
  });

  it("draws the turns that bind it and then those that are taken ahead, one after another at one pace", () => {
    const { bound } = bodyParts(drawn, abdomen);
    const drawnAt = (reveal: Reveal) => {
      drawn.show(reveal);
      return bound!.visible ? bound!.geometry.drawRange.count : 0;
    };
    const all = drawnAt({ slide: 1 });
    expect([drawnAt(during("lay", 1)), drawnAt(during("bind", 1)) / all, drawnAt(during("lead", 0.5)) / all, drawnAt(during("lead", 1)), drawnAt(during("tie", 0.5))]).toEqual([0, expect.closeTo(10 / 16, 2), expect.closeTo(13 / 16, 2), all, all]);
    expect(drawnAt(during("lead", 0.01))).toBeGreaterThanOrEqual(drawnAt(during("bind", 1)));
    expect(drawnAt(during("bind", 1))).toBeGreaterThan(drawnAt(during("bind", 0.8)));
  });

  it("is drawn with the ties it has: with none it winds on from the top until its last edge is closed, as it did before there were any, and with no free end its thread is still there", () => {
    const bare = untied(abdomen);
    const alone = makeBody(bare);
    const { shell: itsShell, wound } = bodyParts(alone, bare);
    expect(alone.mesh.children).toEqual([itsShell]);
    const frontOfBody = (each: Drawable) => {
      const { uniforms } = shadersOf(each);
      return [(uniforms.wound as { value: number }).value, ...(uniforms.tied as { value: Tied }).value];
    };
    for (const grow of [0.3, 1]) {
      alone.show({ grow });
      for (const each of [itsShell, ...wound]) expect(frontOfBody(each)).toEqual([woundAt(grow, turns), 0, 0, 0]);
      expect(alone.reachAt(0.95 * L, { grow })).toBeCloseTo(abdomen.radiusAt(0.95 * L), 9);
      expect(alone.reachAt(4.25, { grow })).toBe(0);
    }
    alone.show({ grow: 0 });
    expect(alone.mesh.visible).toBe(false);
    alone.dispose();
    // Held but with no room for a free end: its front winds on as that of a body with no ties does.
    const { hold, strand, off } = abdomen.ties!;
    const layer: SceneBody = { ...abdomen, ties: { hold: hold!, off: off! } };
    const stub = makeBody(layer);
    const its = bodyParts(stub, layer);
    expect(its.free).toBeUndefined();
    stub.show({ lay: 1, bind: 1, lead: 1, grow: 0.5, tie: 0 });
    expect([its.bound!.visible, its.held![0].visible, ...frontOfBody(its.shell)]).toEqual([true, true, woundAt(0.5, turns), 0, 0, 0]);
    stub.dispose();
    // And one with a free end that no thread ties off closes its last edge as that is trimmed.
    const poses: StrandPose[] = [];
    const loose: SceneBody = { ...untied(abdomen), ties: { hold: hold!, strand: { ...strand!, at: (pose) => (poses.push(pose), strand!.at(pose)) } } };
    const open = makeBody(loose);
    const settledIn = (reveal: Reveal) => {
      open.show(reveal);
      return frontOfBody(bodyParts(open, loose).shell)[2];
    };
    const { tie, ...rest } = during("trim", 0.25);
    expect(settledIn({ ...rest, trim: 0 })).toBe(0);
    expect(settledIn(rest)).toBeCloseTo(settledAt(0.25), 12);
    expect(settledIn({ ...rest, trim: 1 })).toBe(settledAt(1));
    // No thread comes over that free end, so it stays as it was wound until it is lifted and trimmed.
    expect(poses).toEqual([0, cutAt(0.25)].map((trim) => ({ take: 1, wound: turns, tie: 0, lift: 1, trim, aside: 0 })));
    open.dispose();
  });

  it.each(["14", "16"])("size %s: the free end is held clear of the hook's own wire, and comes to its place without going through it", (size) => {
    const content = loadContent(armaturesJson, materialsJson, { "nymph.json": { ...nymphJson, armature: { ...nymph.armature, size } } });
    const [entry] = content.patterns;
    if (!entry?.ok) throw new Error(`the nymph loads in size ${size}`);
    const scene = scenePatternOf(entry, content.materials);
    const { count, positions, radii_mm } = samplePath(buildArmature(armatures[nymph.armature.model]!, size).paths[0]!);
    const along = Array.from({ length: count }, (_, i) => new Vector3().fromArray(positions, 3 * i));
    // The bend and the point: what is nearer the axis is the shank, where the free end begins.
    const wire = along.slice(1).flatMap((to, i) => (Math.min(Math.hypot(along[i]!.y, along[i]!.z), Math.hypot(to.y, to.z)) > 1 ? [{ piece: new Line3(along[i]!, to), radius_mm: Math.max(radii_mm[i]!, radii_mm[i + 1]!) }] : []));
    expect(wire.length).toBeGreaterThan(10);
    const bodies = scene.layers.filter((layer) => layer.kind === "body");
    expect(bodies).toHaveLength(2);
    const near = new Vector3();
    /** How near the free end comes to the wire while it is held so far from where it hangs. */
    const clearOf = (body: SceneBody, held_mm: typeof HELD_MM, laid: number): number => {
      const { barbs } = body.ties!.strand!.fibers.bundle;
      const by = new Vector3(...heldAt(held_mm, laid));
      let least = Infinity;
      for (let p = 0; p < barbs.pointCount; p++) {
        const at = new Vector3().fromArray(barbs.positions, 3 * p).add(by);
        for (const { piece, radius_mm } of wire) least = Math.min(least, piece.closestPointToPoint(at, true, near).distanceTo(at) - radius_mm - barbs.radii_mm[p]!);
      }
      return least;
    };
    for (const body of bodies) for (let tenth = 0; tenth <= 10; tenth++) expect(clearOf(body, HELD_MM, tenth / 10), `size ${size}, ${body.key}, ${tenth} tenths of the way`).toBeGreaterThan(0.2);
    // Straight under its place, as a wire is held before it is tied in, the abdomen's would come up through the point.
    expect(Math.min(...Array.from({ length: 11 }, (_, tenth) => clearOf(bodies[0]!, [0, -1.5, 0], tenth / 10)))).toBeLessThan(0.2);
  });
});

describe("where a body comes down at its ends", () => {
  /** A body on a surface that is 0.26 mm over the bare armature from station 0.3 to station 0.7, or where else it is said to be. */
  const endsOf = (g: ArmatureGeometry, from: number, to: number, [front, rear] = [0.3, 0.7]): BodyEnds => {
    const bare = bareRadiusProfile(g);
    const thick = (radii: Float64Array) => radii.map((r, i) => (i >= front! * 255 && i <= rear! * 255 ? r + 0.26 : r));
    const under = { radii_mm: thick(bare.radii_mm), cornerRadii_mm: thick(bare.cornerRadii_mm) };
    return bodyEnds(g, fiberWrap({ material: "pt_fibers_natural", from, to, turns: 4, profile: { type: "constant", r_mm: 1.8 } }, g, under, 0, materials));
  };
  const near = (past_mm: number, radius_mm: number) => ({ past_mm: expect.closeTo(past_mm, 6), radius_mm: expect.closeTo(radius_mm, 6) });

  it("goes past what it is wound on where that stops, by as much as it goes down, to the front or to the rear", () => {
    // From just inside one end of the thick part to just inside the other, both ways.
    expect(endsOf(hook, 0.698, 0.302)).toEqual([near(0.26, 0.24), near(-0.26, 0.24)]);
    expect(endsOf(hook, 0.302, 0.698)).toEqual([near(-0.26, 0.24), near(0.26, 0.24)]);
  });

  it("stops where it is on a surface that goes on as it is, or up, and at the end of a tube, past which there is nothing", () => {
    expect(endsOf(hook, 0.6, 0.4)).toEqual([near(0, 0.5), near(0, 0.5)]);
    expect(endsOf(hook, 0.71, 0.8)).toEqual([near(0, 0.24), near(0, 0.24)]);
    // Wound on from end to end, the hook goes on bare past its bend, and a tube past neither of its ends.
    expect(endsOf(hook, 1, 0, [0, 1])[0]).toEqual(near(0.26, 0.24));
    const tube = buildArmature(armatures.tube_plastic_3mm!, "25mm");
    expect(endsOf(tube, 1, 0, [0, 1])).toEqual([near(0, 1.76), near(0, 1.76)]);
  });
});

describe("the order things are drawn in", () => {
  it("the ring that marks a station is drawn after the faint fibers, which would otherwise be blended over it", () => {
    const ring = makeRing(0.4);
    expect(ring.mesh.material.transparent).toBe(true);
    const [, faint] = makeFibers(tail.fibers).meshes;
    expect(ring.mesh.renderOrder).toBeGreaterThan(faint.renderOrder);
    // Solid all the same.
    expect(ring.mesh.material.opacity).toBe(1);
  });
});
