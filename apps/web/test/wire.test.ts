import { buildArmature, stackSteps } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { MeshStandardMaterial, Raycaster, Vector3, Mesh as ThreeMesh } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { makeBead, type SceneBead } from "../src/scene/BeadMesh";
import { stationAtX } from "../src/scene/framing";
import { beadLook, wireLook } from "../src/scene/look";
import { isMetal, sharedSky, skyFor } from "../src/scene/sky";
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
const wire: SceneWire = { key: "k", wrap: wound.wrap.geometry, look: wireLook(lead.pbr) };
const bead: SceneBead = { key: "b", mesh: placed.bead.geometry.mesh, seat: placed.bead.seat.frame, look: beadLook(copper.pbr) };

describe("a coil of wire made ready to draw", () => {
  const sky = sharedSky();

  it("shares the tube's buffers, and draws all of it", () => {
    const { geometry } = makeWire(wire, sky);
    expect(geometry.getAttribute("position").array).toBe(wire.wrap.positions);
    expect(geometry.getAttribute("normal").array).toBe(wire.wrap.normals);
    expect(geometry.getIndex()!.array).toBe(wire.wrap.indices);
    expect(geometry.drawRange).toEqual({ start: 0, count: Infinity });
    // Its bounding sphere, which three.js needs to tell whether the coil is in view and under a tap, holds every vertex.
    const sphere = geometry.boundingSphere;
    if (!sphere) throw new Error("the geometry has its bounding sphere");
    const at = wire.wrap.positions;
    for (let i = 0; i < at.length; i += 3) expect(sphere.center.distanceTo(new Vector3(at[i], at[i + 1], at[i + 2]))).toBeLessThanOrEqual(sphere.radius + 1e-6);
  });

  it("is drawn in the library's lead at the library's metalness and roughness, reflecting the sky", () => {
    const { material } = makeWire(wire, sky);
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect(material.color.getHexString()).toBe("7b828a");
    expect(material.metalness).toBe(1);
    expect(material.roughness).toBe(0.45);
    expect(isMetal(wire.look)).toBe(true);
    expect(material.envMap).toBe(sky);
  });

  it("takes no sky when it is not metal, or when there is none to give it", () => {
    const { material } = makeWire({ ...wire, look: { color: "#224466", metalness: 0, roughness: 0.5 } }, sky);
    expect(material.envMap).toBeNull();
    expect(material.metalness).toBe(0);
    expect(material.color.getHexString()).toBe("224466");
    expect(makeWire(wire, null).material.envMap).toBeNull();
  });

  it("frees its own geometry and material when it goes, and leaves the sky", () => {
    let skyGone = 0;
    const count = () => skyGone++;
    sky.addEventListener("dispose", count);
    const handle = makeWire(wire, sky);
    let freed = 0;
    handle.geometry.addEventListener("dispose", () => freed++);
    handle.material.addEventListener("dispose", () => freed++);
    handle.dispose();
    sky.removeEventListener("dispose", count);
    expect(freed).toBe(2);
    expect(skyGone).toBe(0);
  });
});

describe("the sky a pattern's beads and wires share", () => {
  const glass = { look: { color: "#2255aa", metalness: 0, roughness: 0.1 } };

  it("is one texture for both", () => {
    const sky = skyFor([bead, wire]);
    expect(sky).toBe(sharedSky());
    expect(makeWire(wire, sky).material.envMap).toBe(makeBead(bead, sky).material.envMap);
  });

  it("is there for a metal wire beside a bead that is not metal, and for a metal wire alone", () => {
    expect(skyFor([glass, wire])).toBe(sharedSky());
    expect(skyFor([wire])).toBe(sharedSky());
    expect(skyFor([glass, glass])).toBeNull();
  });
});

describe("a tap on the coil", () => {
  it("lands on the station the finger is over, from the tier's side of the hook", () => {
    const { geometry, material } = makeWire(wire, null);
    const mesh = new ThreeMesh(geometry, material);
    const L = hook.tyingZone.length_mm;
    for (const station of [0.25, 0.3, 0.4, 0.5]) {
      // Looking along +Z from the tier's seat, as the side view does.
      const hits = new Raycaster(new Vector3(station * L, 0, -20), new Vector3(0, 0, 1)).intersectObject(mesh);
      expect(hits.length, `station ${station}`).toBeGreaterThan(0);
      expect(stationAtX(hits[0]!.point.x, L), `station ${station}`).toBeCloseTo(station, 9);
      // It is the coil's near side that is hit, a wire's thickness out from the shank, or the valley between two turns.
      expect(-hits[0]!.point.z, `station ${station}`).toBeGreaterThan(0.24);
      expect(-hits[0]!.point.z, `station ${station}`).toBeLessThanOrEqual(0.62 + 1e-6);
    }
  });
});
