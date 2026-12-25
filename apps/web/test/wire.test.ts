import { beadFrameAt, buildArmature, coilEndsAt, profileRadiusAt, stackSteps } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { MeshStandardMaterial, Raycaster, ShaderLib, Vector3, type BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { segmentsFor } from "../src/play";
import { makeBead, type SceneBead } from "../src/scene/BeadMesh";
import { stationAtX } from "../src/scene/framing";
import { beadLook, wireLook } from "../src/scene/look";
import { isMetal, sharedSky, skyFor } from "../src/scene/sky";
import type { Shaders } from "../src/scene/reveal";
import { cutTo, endsOf, type WireEnds } from "../src/scene/wireEnds";
import { makeWire, type SceneWire } from "../src/scene/WireMesh";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const nymph = Pattern.parse(nymphJson);
const hook = buildArmature(armatures[nymph.armature.model]!, nymph.armature.size);
const [placed, wound] = stackSteps(nymph, hook, materials).steps;
if (placed?.status !== "built" || placed.kind !== "bead") throw new Error("the nymph's first step places its bead");
if (wound?.status !== "built" || wound.kind !== "wire") throw new Error("the nymph's second step winds its lead");
const lead = materials[wound.wrap.material];
const copper = materials[placed.bead.material];
if (lead?.kind !== "wire") throw new Error("a wire wrap winds wire");
if (copper?.kind !== "bead") throw new Error("a bead step places a bead");

/** The nymph's lead wire and its bead, as the scene gets them. */
const wire: SceneWire = {
  kind: "wire",
  key: "k",
  step: 1,
  wrap: wound.wrap.geometry,
  push_mm: wound.push_mm,
  radiusAt: (x_mm) => profileRadiusAt(wound.wrap.over, x_mm / hook.tyingZone.length_mm),
  endsAt: (pose) => coilEndsAt(wound.wrap.geometry, lead.diameter_mm / 2, pose),
  look: wireLook(lead.pbr),
};
const bead: SceneBead = {
  kind: "bead",
  key: "b",
  step: 0,
  mesh: placed.bead.geometry.mesh,
  radius_mm: placed.bead.geometry.od_mm / 2,
  frameAt: (share) => beadFrameAt(hook, placed.bead, share),
  look: beadLook(copper.pbr),
};

describe("a coil of wire made ready to draw", () => {
  const sky = sharedSky();

  it("shares the tube's buffers, u among them, and draws all of it", () => {
    const { mesh, show } = makeWire(wire, sky);
    const { geometry } = mesh;
    expect(geometry.getAttribute("position").array).toBe(wire.wrap.positions);
    expect(geometry.getAttribute("normal").array).toBe(wire.wrap.normals);
    expect(geometry.getIndex()!.array).toBe(wire.wrap.indices);
    expect(geometry.getAttribute("u").array).toBe(wire.wrap.u);
    expect(geometry.drawRange).toEqual({ start: 0, count: Infinity });
    show({ wind: 1, push: 1 });
    expect(geometry.drawRange).toEqual({ start: 0, count: wire.wrap.indices.length });
    // Its bounding sphere, which three.js needs to tell whether the coil is in view and under a tap, holds every vertex.
    const sphere = geometry.boundingSphere;
    if (!sphere) throw new Error("the geometry has its bounding sphere");
    const at = wire.wrap.positions;
    for (let i = 0; i < at.length; i += 3) expect(sphere.center.distanceTo(new Vector3(at[i], at[i + 1], at[i + 2]))).toBeLessThanOrEqual(sphere.radius + 1e-6);
  });

  it("is drawn in the library's lead at the library's metalness and roughness, reflecting the sky", () => {
    const { material } = makeWire(wire, sky).mesh;
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect(material.color.getHexString()).toBe("7b828a");
    expect(material.metalness).toBe(1);
    expect(material.roughness).toBe(0.45);
    expect(isMetal(wire.look)).toBe(true);
    expect(material.envMap).toBe(sky);
  });

  it("takes no sky when it is not metal, or when there is none to give it", () => {
    const { material } = makeWire({ ...wire, look: { color: "#224466", metalness: 0, roughness: 0.5 } }, sky).mesh;
    expect(material.envMap).toBeNull();
    expect(material.metalness).toBe(0);
    expect(material.color.getHexString()).toBe("224466");
    expect(makeWire(wire, null).mesh.material.envMap).toBeNull();
  });

  it("frees its own geometry and material when it goes, and leaves the sky", () => {
    let skyGone = 0;
    const count = () => skyGone++;
    sky.addEventListener("dispose", count);
    const handle = makeWire(wire, sky);
    let freed = 0;
    handle.mesh.geometry.addEventListener("dispose", () => freed++);
    handle.ends.geometry.addEventListener("dispose", () => freed++);
    for (const end of handle.loose) end.geometry.addEventListener("dispose", () => freed++);
    handle.mesh.material.addEventListener("dispose", () => freed++);
    handle.dispose();
    sky.removeEventListener("dispose", count);
    // The coil's geometry, that of the discs that close it, those of its two loose ends, and the one material they all share.
    for (const each of [handle.ends, ...handle.loose]) expect(each.material).toBe(handle.mesh.material);
    expect(freed).toBe(5);
    expect(skyGone).toBe(0);
  });
});

describe("a coil being wound", () => {
  const { sides, sectionCount, u, indices } = wire.wrap;
  /** The value the coil's shader cuts at, as makeWire hands it over. */
  const cutOf = (mesh: ReturnType<typeof makeWire>["mesh"]) => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    mesh.material.onBeforeCompile(shaders as never, undefined as never);
    return shaders.uniforms.p as { value: number };
  };

  it("is drawn from its start as far as it has been wound, section by section, and the shader cuts it there", () => {
    const { mesh, show } = makeWire(wire, null);
    const p = cutOf(mesh);
    for (const wind of [0.001, 0.2, 0.5, 0.77, 0.999]) {
      show({ wind, push: 0 });
      expect(mesh.visible).toBe(true);
      expect(p.value).toBe(wind);
      const { start, count } = mesh.geometry.drawRange;
      expect(start).toBe(0);
      // Six indices for each side of each segment: all the triangles that reach the cut, and never a cap's, which come last.
      expect(count).toBe(6 * sides * segmentsFor(u, sectionCount, wind, sides));
      expect(count).toBeLessThanOrEqual(6 * sides * (sectionCount - 1));
      const last = Math.max(...indices.subarray(0, count));
      expect(u[last]!).toBeGreaterThanOrEqual(wind);
      expect(u[last - sides]!).toBeLessThan(wind);
    }
  });

  it("wound to the end is drawn whole, its own two caps too, with the cut past the end of the wire", () => {
    const { mesh, ends, show } = makeWire(wire, null);
    const p = cutOf(mesh);
    for (const push of [0, 0.5, 1]) {
      show({ wind: 1, push });
      expect(mesh.geometry.drawRange).toEqual({ start: 0, count: indices.length });
      expect(indices.length).toBeGreaterThan(6 * sides * (sectionCount - 1));
      expect(p.value).toBeGreaterThan(Math.max(...u));
      expect(ends.visible).toBe(false);
    }
  });

  it("is not there before any of it is wound", () => {
    const { mesh, show } = makeWire(wire, null);
    show({ wind: 0, push: 0 });
    expect(mesh.visible).toBe(false);
    show({ wind: 0.1, push: 0 });
    expect(mesh.visible).toBe(true);
    show({ wind: 0, push: 0 });
    expect(mesh.visible).toBe(false);
  });

  it("is wound behind its place, as far as the runner says, and pushed there as one piece", () => {
    const { mesh, show } = makeWire(wire, null);
    expect(wire.push_mm).toBeGreaterThan(0.5);
    const at = () => mesh.position.toArray();
    show({ wind: 0.4, push: 0 });
    expect(at()).toEqual([wire.push_mm, 0, 0]);
    show({ wind: 1, push: 0 });
    expect(at()).toEqual([wire.push_mm, 0, 0]);
    show({ wind: 1, push: 0.25 });
    expect(at()).toEqual([0.75 * wire.push_mm, 0, 0]);
    // In its place it is exactly where the geometry package built it.
    show({ wind: 1, push: 1 });
    expect(at()).toEqual([0, 0, 0]);
    // A coil wound in its place never moves: its reveal has no push, and its push_mm is 0.
    const still = makeWire({ ...wire, push_mm: 0 }, null);
    still.show({ wind: 0.4 });
    expect(still.mesh.position.toArray()).toEqual([0, 0, 0]);
  });

  it("is wound in front of its place when the runner says so, as a coil that goes into its bead from the front is", () => {
    const { mesh, show } = makeWire({ ...wire, push_mm: -0.5 }, null);
    show({ wind: 0.4, push: 0 });
    expect(mesh.position.toArray()).toEqual([-0.5, 0, 0]);
    show({ wind: 1, push: 0.5 });
    expect(mesh.position.toArray()).toEqual([-0.25, 0, 0]);
    show({ wind: 1, push: 1 });
    expect(mesh.position.x).toBeCloseTo(0, 12);
  });

  it("reaches as far from the axis as the surface it leaves, where it is at the moment and nowhere else", () => {
    const { reachAt } = makeWire(wire, null);
    const L = hook.tyingZone.length_mm;
    const { from, to } = wound.wrap.span;
    const [front, rear] = [from * L, to * L];
    const on = (x_mm: number, wind: number, push: number) => reachAt(x_mm, { wind, push });
    // The coil is a wire's thickness thick on a shank of 0.24 mm.
    for (const x of [front + 0.1, (front + rear) / 2, rear - 0.1]) expect(on(x, 1, 1)).toBeCloseTo(0.62, 9);
    for (const x of [front - 0.1, rear + 0.1]) expect(on(x, 1, 1)).toBe(0);
    // Half wound, behind its place: the rear half of it is there, pushed back.
    expect(on(rear - wire.push_mm - 0.1, 0.5, 1)).toBeCloseTo(0.62, 9);
    expect(on(rear + wire.push_mm - 0.1, 0.5, 0)).toBeCloseTo(0.62, 9);
    expect(on(front + wire.push_mm + 0.1, 0.5, 0)).toBe(0);
    expect(on(front + wire.push_mm + 0.1, 1, 0)).toBeCloseTo(0.62, 9);
    expect(on(front + 0.1, 1, 0)).toBe(0);
    expect(on(rear + wire.push_mm - 0.1, 1, 1)).toBe(0);
    expect(on((front + rear) / 2, 0, 0)).toBe(0);
  });
});

describe("the two ends of a coil that is being wound", () => {
  const coil = wire.wrap;
  const { sides, sectionCount, u } = coil;
  const at = (array: ArrayLike<number>, i: number) => new Vector3(array[3 * i], array[3 * i + 1], array[3 * i + 2]);
  const centre = (array: ArrayLike<number>, first: number) => {
    const sum = new Vector3();
    for (let j = 0; j < sides; j++) sum.add(at(array, first + j));
    return sum.divideScalar(sides);
  };
  /** Which way a disc's triangles face, seen from outside: every one of them, as a unit vector. */
  const facings = ({ positions, indices }: WireEnds, disc: 0 | 1) =>
    Array.from({ length: sides - 2 }, (_, t) => {
      const [a, b, c] = [0, 1, 2].map((k) => at(positions, indices[3 * ((sides - 2) * disc + t) + k]!)) as [Vector3, Vector3, Vector3];
      return b.sub(a).cross(c.sub(a)).normalize();
    });

  it("are closed by a disc each: the coil's own first cap, and one across the wire at the cut", () => {
    const ends = endsOf(coil);
    expect(ends.indices.length).toBe(2 * 3 * (sides - 2));
    for (const wind of [0.001, 0.1, 0.25, 0.5, 0.777, 0.999]) {
      cutTo(ends, coil, wind);
      const k = segmentsFor(u, sectionCount, wind, sides);
      const [u0, u1] = [u[sides * (k - 1)]!, u[sides * k]!];
      for (let j = 0; j < sides; j++) {
        // The start's disc stays on the first ring.
        expect(at(ends.positions, j).distanceTo(at(coil.positions, j))).toBeLessThan(1e-6);
        // The cut's is where the shader cuts that side of the tube: as far between the two rings as u says.
        const cut = at(coil.positions, sides * (k - 1) + j).lerp(at(coil.positions, sides * k + j), (wind - u0) / (u1 - u0));
        expect(at(ends.positions, sides + j).distanceTo(cut), `wind ${wind}, side ${j}`).toBeLessThan(1e-6);
      }
    }
  });

  it("face out of the wire: back along it at the start, and on along it at the cut", () => {
    const ends = endsOf(coil);
    for (const wind of [0.001, 0.1, 0.25, 0.5, 0.777, 0.999]) {
      cutTo(ends, coil, wind);
      const k = segmentsFor(u, sectionCount, wind, sides);
      const back = centre(coil.positions, 0).sub(centre(coil.positions, sides)).normalize();
      const on = centre(coil.positions, sides * k).sub(centre(coil.positions, sides * (k - 1))).normalize();
      for (const facing of facings(ends, 0)) expect(facing.dot(back)).toBeGreaterThan(0.95);
      for (const facing of facings(ends, 1)) expect(facing.dot(on), `wind ${wind}`).toBeGreaterThan(0.95);
      for (let j = 0; j < sides; j++) {
        expect(at(ends.normals, j).dot(back)).toBeGreaterThan(0.95);
        expect(at(ends.normals, sides + j).dot(on)).toBeGreaterThan(0.95);
        expect(at(ends.normals, sides + j).length()).toBeCloseTo(1, 6);
      }
    }
  });

  it("are drawn while the coil is part wound and only then, go along with it, and are never cut by the shader", () => {
    const { mesh, ends, show } = makeWire(wire, null);
    expect(ends.parent).toBe(mesh);
    const position = ends.geometry.getAttribute("position") as BufferAttribute;
    const normal = ends.geometry.getAttribute("normal") as BufferAttribute;
    const expected = endsOf(coil);
    for (const wind of [0.3, 0.6]) {
      const before = [position.version, normal.version] as const;
      show({ wind, push: 0 });
      expect(ends.visible).toBe(true);
      cutTo(expected, coil, wind);
      expect(position.array).toEqual(expected.positions);
      expect(normal.array).toEqual(expected.normals);
      // Marked as changed, so the renderer sends the new place, and the way the end faces there, to the graphics card.
      expect(position.version).toBeGreaterThan(before[0]);
      expect(normal.version).toBeGreaterThan(before[1]);
      const sphere = ends.geometry.boundingSphere!;
      for (let i = 0; i < 2 * sides; i++) expect(sphere.center.distanceTo(at(position.array, i))).toBeLessThanOrEqual(sphere.radius + 1e-6);
    }
    expect([...ends.geometry.getAttribute("u").array]).toEqual(Array(2 * sides).fill(0));
    show({ wind: 0, push: 0 });
    expect(ends.visible).toBe(false);
    show({ wind: 1, push: 0 });
    expect(ends.visible).toBe(false);
  });
});

describe("the wire past the coil at its two ends", () => {
  const { mesh, loose, show } = makeWire(wire, null);
  const [first, last] = loose as [(typeof loose)[number], (typeof loose)[number]];
  const seen = () => loose.map(({ visible }) => visible);
  const buffers = (end: (typeof loose)[number]) => ["position", "normal"].map((name) => end.geometry.getAttribute(name).array);

  it("is there from the first of the winding until it is nipped off, one end after the other, and never on a coil whose step is done", () => {
    show({ wind: 0, nip: 0, push: 0 });
    expect(mesh.visible).toBe(false);
    for (const wind of [0.001, 0.4, 1]) {
      show({ wind, nip: 0, push: 0 });
      expect(seen(), `wound ${wind}`).toEqual([true, true]);
    }
    show({ wind: 1, nip: 0.3, push: 0 });
    expect(seen()).toEqual([true, true]);
    show({ wind: 1, nip: 0.5, push: 0 });
    expect(seen()).toEqual([false, true]);
    for (const push of [0, 0.5, 1]) {
      show({ wind: 1, nip: 1, push });
      expect(seen()).toEqual([false, false]);
    }
    // Back to its winding, as when the step repeats.
    show({ wind: 0.2, nip: 0, push: 0 });
    expect(seen()).toEqual([true, true]);
  });

  it("is where the geometry package puts it, goes along with the coil, and is never cut by the shader", () => {
    expect(loose.map(({ parent }) => parent)).toEqual([mesh, mesh]);
    for (const reveal of [{ wind: 0.35, nip: 0, push: 0 }, { wind: 1, nip: 0.2, push: 0 }, { wind: 1, nip: 0.8, push: 0 }]) {
      const before = loose.map((end) => (end.geometry.getAttribute("position") as BufferAttribute).version);
      show(reveal);
      wire.endsAt({ wound: reveal.wind, nip: reveal.nip }).forEach(({ wire: tube, thick }, n) => {
        if (thick === 0) return;
        const end = loose[n]!;
        expect(buffers(end)).toEqual([tube.positions, tube.normals]);
        expect((end.geometry.getAttribute("position") as BufferAttribute).version).toBeGreaterThan(before[n]!);
        const sphere = end.geometry.boundingSphere!;
        for (let i = 0; i < tube.vertexCount; i++) expect(sphere.center.distanceTo(new Vector3().fromArray(tube.positions, 3 * i))).toBeLessThanOrEqual(sphere.radius + 1e-5);
      });
    }
    for (const end of [first, last]) expect(new Set(end.geometry.getAttribute("u").array)).toEqual(new Set([0]));
  });
});

describe("the sky a pattern's beads and wires share", () => {
  const glass = { look: { color: "#2255aa", metalness: 0, roughness: 0.1 } };

  it("is one texture for both", () => {
    const sky = skyFor([bead, wire]);
    expect(sky).toBe(sharedSky());
    expect(makeWire(wire, sky).mesh.material.envMap).toBe(makeBead(bead, sky).mesh.material.envMap);
  });

  it("is there for a metal wire beside a bead that is not metal, and for a metal wire alone", () => {
    expect(skyFor([glass, wire])).toBe(sharedSky());
    expect(skyFor([wire])).toBe(sharedSky());
    expect(skyFor([glass, glass])).toBeNull();
  });
});

describe("a tap on the coil", () => {
  it("lands on the station the finger is over, from the tier's side of the hook", () => {
    const { mesh, show } = makeWire(wire, null);
    show({ wind: 1, push: 1 });
    mesh.updateMatrixWorld();
    const L = hook.tyingZone.length_mm;
    for (const station of [0.25, 0.3, 0.4, 0.46]) {
      // Looking along +Z from the tier's seat, as the side view does.
      const hits = new Raycaster(new Vector3(station * L, 0, -20), new Vector3(0, 0, 1)).intersectObject(mesh);
      expect(hits.length, `station ${station}`).toBeGreaterThan(0);
      expect(stationAtX(hits[0]!.point.x, L), `station ${station}`).toBeCloseTo(station, 9);
      // It is the coil's near side that is hit, a wire's thickness out from the shank, or the valley between two turns.
      expect(-hits[0]!.point.z, `station ${station}`).toBeGreaterThan(0.24);
      expect(-hits[0]!.point.z, `station ${station}`).toBeLessThanOrEqual(0.62 + 1e-6);
    }
  });

  it("goes past what is not wound yet, and finds the coil where it is drawn before it is pushed", () => {
    const { mesh, show } = makeWire(wire, null);
    const L = hook.tyingZone.length_mm;
    const hits = (x: number) => {
      mesh.updateMatrixWorld();
      return new Raycaster(new Vector3(x, 0, -20), new Vector3(0, 0, 1)).intersectObject(mesh).length;
    };
    const { from, to } = wound.wrap.span;
    const [front, rear] = [from * L, to * L];
    show({ wind: 0.5, push: 0 });
    expect(hits(front + wire.push_mm + 0.75 * (rear - front))).toBeGreaterThan(0);
    expect(hits(front + wire.push_mm + 0.25 * (rear - front))).toBe(0);
    // Wound to the end, it reaches past its place at the rear, and not yet to its front.
    show({ wind: 1, push: 0 });
    expect(hits(rear + wire.push_mm / 2)).toBeGreaterThan(0);
    expect(hits(front + wire.push_mm / 2)).toBe(0);
    show({ wind: 1, push: 1 });
    expect(hits(rear + wire.push_mm / 2)).toBe(0);
    expect(hits(front + wire.push_mm / 2)).toBeGreaterThan(0);
    show({ wind: 0, push: 0 });
    for (const x of [front, (front + rear) / 2, rear]) expect(hits(x)).toBe(0);
  });
});
