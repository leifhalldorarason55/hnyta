import { bareRadiusProfile, buildArmature, fiberWrap, profileRadiusAt, stackSteps, type ArmatureGeometry, type FiberBundle } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { DoubleSide, DynamicDrawUsage, Group, Mesh, PerspectiveCamera, Raycaster, ShaderChunk, ShaderLib, StaticDrawUsage, Vector2, Vector3, type BufferAttribute, type BufferGeometry, type MeshStandardMaterial, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { loadContent } from "../src/content";
import { segmentsFor } from "../src/play";
import { makeBody, type SceneBody } from "../src/scene/BodyMesh";
import { addStrips, FIBER_CHUNKS, makeFibers, type WoundOn } from "../src/scene/FiberMesh";
import { FIBER_FINISH, SHELL_FINISH, shellLook, underFibersLook } from "../src/scene/look";
import type { SceneLayer } from "../src/scene/layers";
import type { Shaders } from "../src/scene/reveal";
import { makeRing } from "../src/scene/ring";
import { bodyEnds, scenePatternOf } from "../src/scene/sceneArmature";
import { makeShell, type SceneShell } from "../src/scene/ShellMesh";
import { solidAt, stripsOf } from "../src/scene/strips";
import { heldAt, makeTail, wideAt, type SceneTail } from "../src/scene/TailMesh";
import { makeThread } from "../src/scene/ThreadMesh";
import { coveredAt, FRONT_VERTEX, frontOf, outAt, restAt, SHELL_BEHIND, thickAt, woundAt, type BodyEnds } from "../src/scene/windingFront";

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
type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;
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
    front: frontOf(6, [
      { past_mm: 0.14, radius_mm: 0.24 },
      { past_mm: 0, radius_mm: 0.3 },
    ]),
    span_mm: -6.9,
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
    const { turns, span_mm, ends } = { turns: thorax.turns, span_mm: valueOf(shadersOf(makeBody(thorax).mesh.children[0] as Drawable), "span_mm"), ends: thorax.ends };
    /** The shader's own sum for the way, with its call to `pressed` run here. */
    const line = /objectNormal = (pressed\(.*\) - pressed\(position, u\));/.exec(made(false, true).vertexShader)![1]!;
    const nextShare = /pressed\(position \+ ([\d.]+) \* normal, (.*)\) - /.exec(line)!;
    const step_mm = Number(nextShare[1]);
    const shareOf = new Function("u", "aside", "normal", "span_mm", `return ${nextShare[2]!};`) as (u: number, aside: { readonly z: number }, normal: { readonly x: number }, span_mm: number) => number;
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
            const says = pressed(here.clone().addScaledVector(way, step_mm).toArray(), shareOf(share, { z: quill }, way, span_mm)).sub(pressed(here.toArray(), share));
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

  it("on a body follow the same front as its shell, and off it know nothing of one", () => {
    const wound = made(false, true);
    expect(wound.vertexShader).toContain(FRONT_VERTEX.replace("attribute float u;", "attribute float u;\nuniform float span_mm;"));
    expect(wound.vertexShader).toContain("thickAt(position, u)");
    expect(wound.uniforms.wound).toBe(on.front.wound);
    expect(wound.uniforms.turns).toBe(on.front.turns);
    expect(valueOf(wound, "span_mm")).toBe(-6.9);
    expect(wound.fragmentShader).toContain("if (vLead < 0.0000) discard;");
    const free = made(false);
    expect(Object.keys(free.uniforms).sort()).toEqual(["pixels", "wide"]);
    expect(free.vertexShader + free.fragmentShader).not.toMatch(/thickAt|vLead|span_mm/);
  });

  it("are four programs of their own, which three.js keeps apart, and apart from a thread's and a shell's", () => {
    // The abdomen as it would be drawn without its fibers.
    const { fibers, turns, underAt, coreAt, ends, ...bare } = abdomen;
    const plain: SceneShell = { ...bare, kind: "shell", look: shellLook(fibers.ramp) };
    const [mesh, shell] = [makeBody(abdomen).mesh, makeShell(plain).mesh];
    const keyed = [...makeFibers(tail.fibers).meshes, ...(mesh.children as Drawable[]), mesh, shell, makeThread(tail.thread).mesh];
    expect(keyed).toHaveLength(7);
    expect(new Set(keyed.map(({ material }) => material.customProgramCacheKey())).size).toBe(7);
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
    expect(colorWith("thread_8_0_black")).toBe(tail.thread.color.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"));
  });

  it("carries the ring by its turns alone, and only where they are wound", () => {
    expect(drawn.reachAt(0.97 * L, { lay: 1, wind: 0 })).toBe(0);
    expect(drawn.reachAt(0.97 * L, { lay: 1, wind: 1 })).toBeCloseTo(0.38, 6);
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
    expect(freed).toBe(6);
  });
});

describe("a body of fibers being wound", () => {
  const drawn = makeBody(abdomen);
  const [solid, faint] = drawn.mesh.children as [Drawable, Drawable];
  const { shell, turns } = abdomen;

  it("is its shell with the fibers on it, on one front, the shell the darker of the two", () => {
    expect(drawn.mesh.geometry.getAttribute("position").array).toBe(shell.positions);
    expect(drawn.mesh.geometry.getAttribute("u").array).toBe(shell.u);
    expect(solid.geometry.getAttribute("u").count).toBe(solid.geometry.getAttribute("position").count);
    drawn.show({ grow: 0.4 });
    const all = [drawn.mesh, solid, faint].map(shadersOf);
    for (const shaders of all) {
      expect(valueOf(shaders, "wound")).toBe(woundAt(0.4, turns));
      expect(valueOf(shaders, "turns")).toBe(6);
    }
    expect(all[0]!.fragmentShader).toContain(`if (vLead < ${SHELL_BEHIND.toFixed(4)}) discard;`);
    // The first colour of the ramp, #3b2a1a, at seven tenths of its light.
    expect(underFibersLook(abdomen.fibers.ramp)).toEqual({ color: "#291d12", ...SHELL_FINISH });
    expect(drawn.mesh.material.color.getHexString()).toBe("291d12");
    // From the bend to the bead, which is toward the front.
    expect(valueOf(all[1]!, "span_mm")).toBeCloseTo(-0.6 * L, 4);
  });

  it("has a shell that mirrors nothing, since its front is lit as if it were seen edge on, and a lamp behind it would show on it", () => {
    const lit = `${FIBER_CHUNKS.fragmentLight}\n\tmaterial.specularF90 = 0.0;\n\tmaterial.specularColorBlended = vec3(0.0);`;
    expect(shadersOf(drawn.mesh).fragmentShader).toContain(lit);
    // three.js still has what the lines set, and sets it itself in the chunk they come after.
    for (const name of ["specularF90", "specularColorBlended"]) expect(ShaderChunk.lights_physical_fragment).toContain(`material.${name} = `);
  });

  it("knows at every vertex how far out the surface under it is, so that its edge and its ends come down to that and not into the hook", () => {
    for (const { geometry } of [drawn.mesh, solid]) {
      const [at, under] = [geometry.getAttribute("position"), geometry.getAttribute("under_mm")];
      expect(under.count).toBe(at.count);
      for (let v = 0; v < at.count; v += 7) {
        if (Math.abs(under.getX(v) - abdomen.underAt(at.getX(v))) > 1e-6) throw new Error(`vertex ${v} is over ${under.getX(v)}`);
        // The body is over it everywhere: over the hook, the lead and the wire of the rib. At the bend it lies on that wire, where the tail is pinned under it.
        const off = Math.hypot(at.getY(v), at.getZ(v));
        if (!(under.getX(v) > 0.24 && under.getX(v) < off + (at.getX(v) > 0.94 * L ? 1e-6 : 0))) throw new Error(`vertex ${v} is not over the surface under it`);
      }
    }
  });

  it("comes down at its front to the thread on every side while it is wound, and not to the wire under the hook, so nobody looks in between the two", () => {
    const thorax = layers.filter((layer) => layer.kind === "body")[1]!;
    // The thread of the base is 0.27 mm out and the lead 0.62. The rib's wire is 0.18 thick, and the wing case's bunch 0.08.
    for (const [body, stations, core_mm, higher_mm] of [
      [abdomen, [0.95, 0.8, 0.6], 0.27, 0.1],
      [thorax, [0.35, 0.3], 0.62, 0.05],
    ] as const) {
      const { mesh } = makeBody(body);
      for (const station of stations) {
        expect(body.coreAt(station * L)).toBeCloseTo(core_mm, 9);
        expect(body.underAt(station * L)).toBeGreaterThan(core_mm + higher_mm);
      }
      for (const { geometry } of [mesh, ...(mesh.children as Drawable[])]) {
        const [at, core] = [geometry.getAttribute("position"), geometry.getAttribute("core_mm")];
        expect(core.count).toBe(at.count);
        for (let v = 0; v < at.count; v += 7) if (Math.abs(core.getX(v) - body.coreAt(at.getX(v))) > 1e-6) throw new Error(`vertex ${v} has its core at ${core.getX(v)}`);
      }
    }
  });

  it("draws of the shell only what its front can have reached, and at the end all of it", () => {
    const { ringCount, sides, u, indices } = shell;
    let before = 0;
    for (const grow of [0.001, 0.2, 0.5, 0.8]) {
      drawn.show({ grow });
      expect(drawn.mesh.visible).toBe(true);
      const { start, count } = drawn.mesh.geometry.drawRange;
      expect(start).toBe(0);
      expect(count).toBeGreaterThan(before);
      before = count;
      // Every ring that has any thickness is drawn.
      const rings = (count - 3 * (sides - 2)) / (6 * sides);
      for (let ring = rings + 1; ring < ringCount; ring++) for (const round of [0, 0.25, 0.5, 0.75]) expect(thickAt(woundAt(grow, turns), turns, u[ring * sides]!, round)).toBe(0);
    }
    drawn.show({ grow: 1 });
    expect(drawn.mesh.geometry.drawRange).toEqual({ start: 0, count: indices.length });
    drawn.show({ grow: 0 });
    expect(drawn.mesh.visible).toBe(false);
    // A move that is left out is done.
    drawn.show({ slide: 1 });
    expect([drawn.mesh.visible, drawn.mesh.geometry.drawRange.count]).toEqual([true, indices.length]);
  });

  it("carries the ring where it is on all the way round, and not before", () => {
    const { u, ringCount, sides } = shell;
    for (const grow of [0, 0.1, 0.3, 0.7, 1]) {
      const covered = coveredAt(woundAt(grow, turns), turns);
      for (let k = 0; k <= 50; k++) {
        const station = k / 50;
        const past = covered - (1 - station) / 0.6;
        // Within a ring of the front either answer will do.
        if (Math.abs(past) < 0.02 || Math.abs(station - 0.4) < 1e-9) continue;
        const reach = drawn.reachAt(station * L, { grow });
        if (past > 0 && station > 0.4) expect(reach, `${grow} grown, station ${station}`).toBeCloseTo(abdomen.radiusAt(station * L), 9);
        else expect(reach, `${grow} grown, station ${station}`).toBe(0);
      }
      expect(segmentsFor(u, ringCount, covered, sides)).toBeLessThanOrEqual(ringCount - 1);
    }
  });

  it("takes a tap on its shell, as far as that is drawn, and its fibers take none", () => {
    /** What a tap straight down on the body at a station hits. */
    const tapAt = (station: number) => new Raycaster(new Vector3(station * L, 5, 0.01), new Vector3(0, -1, 0)).intersectObject(drawn.mesh, true);
    drawn.show({ grow: 0.5 });
    drawn.mesh.updateMatrixWorld(true);
    expect(tapAt(0.95).map(({ object }) => object)).toContain(drawn.mesh);
    expect(tapAt(0.95).every(({ object }) => object === drawn.mesh)).toBe(true);
    expect(tapAt(0.45)).toEqual([]);
    drawn.show({ grow: 0 });
    expect(tapAt(0.95)).toEqual([]);
  });

  it("goes on past the thread at the bend and down to the bare wire there, and stops at the thread and the lead at its other end", () => {
    const [first, last] = abdomen.ends;
    // The turns that bind the rib's wire under the tail's are 0.48 mm out, and the hook's own wire 0.24.
    expect(first).toEqual({ past_mm: expect.closeTo(0.24, 9), radius_mm: expect.closeTo(0.24, 9) });
    expect(last).toEqual({ past_mm: expect.closeTo(0, 12), radius_mm: expect.closeTo(abdomen.underAt(0.4 * L), 9) });
    const uniform = (shadersOf(solid).uniforms.ends as { value: readonly number[] }).value;
    expect(uniform).toEqual([first.past_mm, first.radius_mm, last.past_mm, last.radius_mm]);
    expect(shadersOf(drawn.mesh).uniforms.ends).toBe(shadersOf(solid).uniforms.ends);
  });

  it("wound the other way its span is that way too, and a body that lies on what is under it is pulled forward, but no further where it is seen edge on", () => {
    const made = (from: number, to: number, r0_mm: number, r1_mm: number): SceneBody => {
      const built = fiberWrap({ material: "pt_fibers_natural", from, to, turns: 6, profile: { type: "linear", r0_mm, r1_mm } }, hook, stackSteps({ seed: 1, steps: [] }, hook, materials).surface, 1, materials);
      const at = (over: typeof built.over) => (x_mm: number) => profileRadiusAt(over, Math.min(1, Math.max(0, x_mm / L)));
      return { kind: "body", key: "k", step: 0, shell: built.geometry, fibers: { bundle: built.fibers!, ramp: abdomen.fibers.ramp }, turns: 6, level: built.level, radiusAt: at(built.over), underAt: at(built.under), coreAt: at(built.under), ends: bodyEnds(hook, built) };
    };
    const backward = makeBody(made(0.4, 1, 0.8, 0.45));
    expect(valueOf(shadersOf(backward.mesh.children[0] as Drawable), "span_mm")).toBeCloseTo(0.6 * L, 4);
    // The nymph's abdomen lies on the wire of its rib at the bend.
    expect([drawn.mesh.material.polygonOffset, backward.mesh.material.polygonOffset]).toEqual([true, false]);
    // A taper that starts under the shank lies on it until it comes out.
    expect(makeBody(made(1, 0.4, 0.1, 0.8)).mesh.material.polygonOffset).toBe(true);
    // The factor is what grows with the slope. With one the shell comes through its own fibers and the rib along the body's outline.
    expect([drawn.mesh.material.polygonOffsetFactor, drawn.mesh.material.polygonOffsetUnits]).toEqual([0, -2]);
  });

  it("frees its shell and its fibers", () => {
    const made = makeBody(abdomen);
    let freed = 0;
    for (const { geometry, material } of [made.mesh, ...(made.mesh.children as Drawable[])]) {
      geometry.addEventListener("dispose", () => freed++);
      material.addEventListener("dispose", () => freed++);
    }
    made.dispose();
    expect(freed).toBe(6);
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
