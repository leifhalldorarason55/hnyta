import { buildArmature, fiberWrap, profileRadiusAt, bareRadiusProfile, stackSteps, type ShellGeometry, type ShellResult } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { MeshStandardMaterial, Raycaster, ShaderLib, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { segmentsFor } from "../src/play";
import { shellLook } from "../src/scene/look";
import type { Shaders } from "../src/scene/reveal";
import { frontOf, makeShell, type DrawnShell, type SceneShell } from "../src/scene/ShellMesh";
import { makeThread } from "../src/scene/ThreadMesh";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const nymph = Pattern.parse(nymphJson);
const hook = buildArmature(armatures[nymph.armature.model]!, nymph.armature.size);
const L = hook.tyingZone.length_mm;
const outcomes = stackSteps(nymph, hook, materials).steps;

/** A built shell as the scene gets it. */
function sceneShell(shell: ShellResult, step = 0): SceneShell {
  const material = materials[shell.material];
  if (material?.kind !== "fiber_bundle" && material?.kind !== "herl") throw new Error("a body shell is fibers or herl");
  return {
    kind: "shell",
    key: `k${step}`,
    step,
    shell: shell.geometry,
    radiusAt: (x_mm) => profileRadiusAt(shell.over, Math.min(1, Math.max(0, x_mm / L))),
    level: shell.level,
    look: shellLook(material.colorRamp),
  };
}
const [abdomen, thorax] = outcomes.flatMap((outcome, step) => (outcome.status === "built" && outcome.kind === "shell" ? [sceneShell(outcome.shell, step)] : [])) as [SceneShell, SceneShell];
/** What the abdomen is wound on. */
const underAbdomen = outcomes.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "shell" ? [outcome.shell.under] : []))[0]!;
/** A longer taper on the bare hook, wound the other way: toward the bend. */
const backward = sceneShell(
  fiberWrap({ material: "pt_fibers_natural", from: 0.4, to: 1, turns: 6, profile: { type: "linear", r0_mm: 0.8, r1_mm: 0.45 } }, hook, bareRadiusProfile(hook), 0, materials),
);
const SHELLS: readonly { name: string; layer: SceneShell }[] = [
  { name: "the nymph's abdomen", layer: abdomen },
  { name: "the nymph's thorax", layer: thorax },
  { name: "a body wound toward the bend", layer: backward },
];

/** How many indices one end's disc has. */
const discOf = ({ sides }: ShellGeometry) => 3 * (sides - 2);

/** The shaders a shell's material hands to three.js, and the value they cut at. */
function shadersOf(mesh: DrawnShell["mesh"]): { shaders: Shaders; p: { value: number } } {
  const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  mesh.material.onBeforeCompile(shaders as never, undefined as never);
  return { shaders, p: shaders.uniforms.p as { value: number } };
}

/** The corners of the disc over the front, where it is drawn. */
function discCorners({ mesh, front }: DrawnShell): Vector3[] {
  mesh.updateMatrixWorld(true);
  const at = front.geometry.getAttribute("position");
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(front.matrixWorld));
}

/** Where the side of a shell is at a share of its span, at each of a ring's corners: on the straight line between the two rings there. */
function sideAt({ positions, u, ringCount, sides }: ShellGeometry, share: number): Vector3[] {
  let k = 0;
  while (k < ringCount - 2 && u[(k + 1) * sides]! < share) k++;
  const [from, to] = [u[k * sides]!, u[(k + 1) * sides]!];
  const corner = (ring: number, j: number) => new Vector3().fromArray(positions, 3 * (ring * sides + j));
  return Array.from({ length: sides }, (_, j) => corner(k, j).lerp(corner(k + 1, j), (share - from) / (to - from)));
}

/** How far out the abdomen's own mesh is at a station: it goes from 1 to 0.48. */
function abdomenAt(station: number): number {
  const [corner] = sideAt(abdomen.shell, (1 - station) / 0.52);
  return Math.hypot(corner!.y, corner!.z);
}

describe("a body shell made ready to draw", () => {
  it("shares the shell's buffers, u among them, and draws all of it", () => {
    const { mesh, show } = makeShell(abdomen);
    const { geometry } = mesh;
    expect(geometry.getAttribute("position").array).toBe(abdomen.shell.positions);
    expect(geometry.getAttribute("normal").array).toBe(abdomen.shell.normals);
    expect(geometry.getAttribute("u").array).toBe(abdomen.shell.u);
    expect(geometry.getIndex()!.array).toBe(abdomen.shell.indices);
    show({ grow: 1 });
    expect(geometry.drawRange).toEqual({ start: 0, count: abdomen.shell.indices.length });
    const sphere = geometry.boundingSphere;
    if (!sphere) throw new Error("the geometry has its bounding sphere");
    const at = abdomen.shell.positions;
    for (let i = 0; i < at.length; i += 3) expect(sphere.center.distanceTo(new Vector3(at[i], at[i + 1], at[i + 2]))).toBeLessThanOrEqual(sphere.radius + 1e-6);
  });

  it("is in the middle colour of its material's ramp, with no shine and nothing of the sky", () => {
    for (const [layer, color] of [[abdomen, "8a5a2b"], [thorax, "929830"]] as const) {
      const { material } = makeShell(layer).mesh;
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect(material.color.getHexString()).toBe(color);
      expect([material.metalness, material.roughness]).toEqual([0, 1]);
      expect(material.envMap).toBeNull();
    }
  });

  it("is pulled forward, further than a thread, only if it lies on what is under it along part of its way", () => {
    // The nymph's abdomen comes down at one place, a millimetre and a half in front of the bend, to what is under it. Its thorax starts on the thread that binds the wing case's fibers, and stands out from it from its first ring on. A body on the bare hook has some thickness all the way.
    expect([abdomen.level, thorax.level, backward.level]).toEqual([true, false, false]);
    for (const layer of [abdomen, thorax, backward]) expect(makeShell(layer).mesh.material.polygonOffset).toBe(layer.level);
    // A taper that starts under the shank lies on it until it comes out.
    const taper = fiberWrap({ material: "pt_fibers_natural", from: 1, to: 0.4, turns: 6, profile: { type: "linear", r0_mm: 0.1, r1_mm: 0.8 } }, hook, bareRadiusProfile(hook), 0, materials);
    const layer = sceneShell(taper);
    expect(layer.level).toBe(true);
    const { material } = makeShell(layer).mesh;
    const [laid] = outcomes.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "thread" ? [outcome.wrap] : []));
    const thread = makeThread({ kind: "thread", key: "t", step: 2, wrap: laid!.geometry, radiusAt: () => 0, color: "#111111", covers: [] }).mesh.material;
    expect(material.polygonOffset).toBe(true);
    expect(material.polygonOffsetFactor).toBeLessThan(thread.polygonOffsetFactor);
    expect(material.polygonOffsetUnits).toBeLessThan(thread.polygonOffsetUnits);
  });

  it("frees its geometry, its front's and the one material they share", () => {
    const drawn = makeShell(abdomen);
    const freed: string[] = [];
    drawn.mesh.geometry.addEventListener("dispose", () => freed.push("shell"));
    drawn.front.geometry.addEventListener("dispose", () => freed.push("front"));
    drawn.mesh.material.addEventListener("dispose", () => freed.push("material"));
    expect(drawn.front.material).toBe(drawn.mesh.material);
    drawn.dispose();
    expect(freed.sort()).toEqual(["front", "material", "shell"]);
  });
});

describe("a body shell growing", () => {
  it.each(SHELLS)("$name: is drawn from its start as far as it has grown, ring by ring, and the shader cuts it there", ({ layer }) => {
    const drawn = makeShell(layer);
    const { mesh, show } = drawn;
    const { p } = shadersOf(mesh);
    const { u, indices, sides, ringCount } = layer.shell;
    for (const grow of [0.0001, 0.2, 0.5, 0.77, 0.9999]) {
      show({ grow });
      expect(mesh.visible).toBe(true);
      expect(p.value).toBe(grow);
      const { start, count } = mesh.geometry.drawRange;
      expect(start).toBe(0);
      // The disc at the start, and all the triangles of the side that reach the cut. The disc at the end is not among them.
      expect(count).toBe(discOf(layer.shell) + 6 * sides * segmentsFor(u, ringCount, grow, sides));
      expect(count).toBeLessThanOrEqual(indices.length - discOf(layer.shell));
      const side = indices.subarray(discOf(layer.shell), count);
      const last = side.reduce((most, vertex) => Math.max(most, vertex), 0);
      expect(u[last]!).toBeGreaterThanOrEqual(grow);
      expect(u[last - sides]!).toBeLessThan(grow);
    }
  });

  it.each(SHELLS)("$name: is closed at its moving front by a disc that meets the side exactly, at every moment", ({ layer }) => {
    const drawn = makeShell(layer);
    const { positions, sides, ringCount } = layer.shell;
    const [first, end] = [positions[0]!, positions[3 * sides * (ringCount - 1)]!];
    for (const grow of [0.0001, 0.013, 0.2, 0.5, 0.77, 0.9999]) {
      drawn.show({ grow });
      expect(drawn.front.visible).toBe(true);
      const corners = discCorners(drawn);
      const side = sideAt(layer.shell, grow);
      expect(corners).toHaveLength(sides);
      corners.forEach((corner, j) => expect(corner.distanceTo(side[j]!), `corner ${j} at ${grow}`).toBeLessThan(2e-6));
      // It goes along the span as evenly as the shell grows, and is as wide as the shell is there.
      const { x_mm, radius_mm } = frontOf(layer.shell, grow);
      expect(x_mm).toBeCloseTo(first + grow * (end - first), 5);
      for (const { y, z } of corners) expect(Math.hypot(y, z)).toBeCloseTo(radius_mm, 5);
    }
  });

  it("the disc faces the way the shell grows, whichever way that is, and the shader never cuts it", () => {
    for (const { layer } of SHELLS) {
      const drawn = makeShell(layer);
      drawn.show({ grow: 0.4 });
      const { front } = drawn;
      // A thorax and an abdomen grow toward the eye, where x is least, and `backward` away from it.
      const toward = layer === backward ? 1 : -1;
      const normal = front.geometry.getAttribute("normal");
      for (let i = 0; i < normal.count; i++) expect(new Vector3().fromBufferAttribute(normal, i).distanceTo(new Vector3(toward, 0, 0))).toBeLessThan(1e-6);
      const corners = discCorners(drawn);
      const index = front.geometry.getIndex()!;
      expect(index.count).toBe(discOf(layer.shell));
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => corners[index.getX(i + k)]!) as [Vector3, Vector3, Vector3];
        expect(Math.sign(b.clone().sub(a).cross(c.clone().sub(a)).x)).toBe(toward);
      }
      expect(Array.from(front.geometry.getAttribute("u").array)).toEqual(new Array(layer.shell.sides).fill(0));
    }
  });

  it("the shader lets the side run one pixel past the cut, so nothing shows between it and the disc, in a program of its own", () => {
    const { mesh } = makeShell(abdomen);
    const { fragmentShader } = shadersOf(mesh).shaders;
    expect(fragmentShader).toContain("if (vU - fwidth(vU) > p) discard;");
    expect(fragmentShader).not.toContain("if (vU > p) discard;");
    // three.js gives two materials one program if these keys are the same, and then one of the two would be cut the other's way.
    const [laid] = outcomes.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "thread" ? [outcome.wrap] : []));
    const thread = makeThread({ kind: "thread", key: "t", step: 2, wrap: laid!.geometry, radiusAt: () => 0, color: "#111111", covers: [] }).mesh.material;
    expect(mesh.material.customProgramCacheKey()).not.toBe(thread.customProgramCacheKey());
    expect(mesh.material.customProgramCacheKey()).toBe(makeShell(thorax).mesh.material.customProgramCacheKey());
  });

  it("grown to the end it is drawn whole, its own last disc too, with the cut past its end and no disc of the player's", () => {
    const { mesh, front, show } = makeShell(thorax);
    const { p } = shadersOf(mesh);
    show({ grow: 0.5 });
    show({ grow: 1 });
    expect(mesh.visible).toBe(true);
    expect(mesh.geometry.drawRange).toEqual({ start: 0, count: thorax.shell.indices.length });
    expect(p.value).toBeGreaterThan(1);
    expect(front.visible).toBe(false);
  });

  it("a reveal that does not say how far it has grown shows it whole, and the ring goes round it", () => {
    // It is on, by a move of another kind: a move that is left out is done (drawn.ts).
    const { mesh, front, show, reachAt } = makeShell(abdomen);
    const { p } = shadersOf(mesh);
    show({ grow: 0.5 });
    show({ slide: 1 });
    expect([mesh.visible, front.visible]).toEqual([true, false]);
    expect(mesh.geometry.drawRange).toEqual({ start: 0, count: abdomen.shell.indices.length });
    expect(p.value).toBeGreaterThan(1);
    for (const station of [0.49, 0.7, 0.99]) expect(reachAt(station * L, { slide: 1 })).toBe(reachAt(station * L, { grow: 1 }));
    expect(reachAt(0.7 * L, { slide: 1 })).toBeCloseTo(abdomenAt(0.7), 3);
  });

  it("is not there before any of it has grown, and goes and comes again", () => {
    const { mesh, front, show } = makeShell(abdomen);
    show({ grow: 0 });
    expect([mesh.visible, front.visible]).toEqual([false, false]);
    show({ grow: 0.1 });
    expect([mesh.visible, front.visible]).toEqual([true, true]);
    show({ grow: 0 });
    expect([mesh.visible, front.visible]).toEqual([false, false]);
    show({ grow: 1 });
    expect([mesh.visible, front.visible]).toEqual([true, false]);
  });

  it("reaches as far from the axis as the surface it leaves, where it has grown to and nowhere else", () => {
    const { reachAt } = makeShell(abdomen);
    for (const grow of [0, 0.3, 0.7, 1]) {
      for (let k = 0; k <= 100; k++) {
        const station = k / 100;
        // From 1 to 0.48: this much of it has grown past this station. Within a ring of the front either answer will do.
        const past = grow - (1 - station) / 0.52;
        if (Math.abs(past) < 0.01) continue;
        const reach = reachAt(station * L, { grow });
        // Its own shape, which is over what it lies on all the way: that is the thread that ties its fibers in, 0.48 mm out, and at its front the thread on the lead, 0.65.
        if (station > 0.48) expect(profileRadiusAt(underAbdomen, station), `under it at ${station}`).toBeLessThanOrEqual(abdomenAt(station) + 1e-4);
        if (past > 0) expect(reach, `${grow} grown, station ${station}`).toBeCloseTo(abdomenAt(station), 3);
        else expect(reach, `${grow} grown, station ${station}`).toBe(0);
      }
    }
    // The places its pattern gives: thin at the bend, 0.64 mm out where it comes on to the lead, and 0.7 at its front.
    for (const [station, out_mm] of [[1, 0.48], [1 - 0.92 * 0.52, 0.64], [0.48, 0.7]] as const) expect(reachAt(station * L, { grow: 1 })).toBeCloseTo(out_mm, 3);
  });

  it("a tap hits it where it has grown, its front too, and passes by where it has not", () => {
    const drawn = makeShell(abdomen);
    /** What a tap straight down on the shell at a station hits. */
    const tapAt = (station: number) => new Raycaster(new Vector3(station * L, 5, 0.01), new Vector3(0, -1, 0)).intersectObject(drawn.mesh);
    drawn.show({ grow: 0.5 });
    drawn.mesh.updateMatrixWorld(true);
    expect(tapAt(0.9)[0]!.point.y).toBeCloseTo(abdomenAt(0.9), 2);
    expect(tapAt(0.6)).toEqual([]);
    // Along the shank from the eye it is the disc that is hit, and only while it is drawn.
    const along = () => new Raycaster(new Vector3(-5, 0.3, 0.01), new Vector3(1, 0, 0)).intersectObject(drawn.mesh);
    expect(along()[0]!.object).toBe(drawn.front);
    expect(along()[0]!.point.x).toBeCloseTo(0.74 * L, 5);
    drawn.show({ grow: 1 });
    expect(along()[0]!.object).toBe(drawn.mesh);
    expect(tapAt(0.6)[0]!.point.y).toBeCloseTo(abdomenAt(0.6), 2);
    drawn.show({ grow: 0 });
    expect(along()).toEqual([]);
    expect(tapAt(0.9)).toEqual([]);
  });
});
