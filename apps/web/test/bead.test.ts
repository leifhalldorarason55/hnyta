import { beadFrameAt, buildArmature, stackSteps, type Frame } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { DataTexture, EquirectangularReflectionMapping, LinearFilter, MeshStandardMaterial, Raycaster, SRGBColorSpace, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import { frameMatrix, makeBead, type SceneBead } from "../src/scene/BeadMesh";
import { BEAD_FINISH, beadLook, SKY, skyPixels } from "../src/scene/look";
import { isMetal, makeSky, sharedSky, skyFor } from "../src/scene/sky";

const armatures = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;
const nymph = Pattern.parse(nymphJson);
const hook = buildArmature(armatures[nymph.armature.model]!, nymph.armature.size);
const placed = stackSteps(nymph, hook, materials).steps[0]!;
if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the nymph's first step places its bead");
const material = materials[placed.bead.material];
if (material?.kind !== "bead") throw new Error("a bead step places a bead");

/** The nymph's bead, as the scene gets it. */
const bead: SceneBead = {
  kind: "bead",
  key: "k",
  step: 0,
  mesh: placed.bead.geometry.mesh,
  radius_mm: placed.bead.geometry.od_mm / 2,
  frameAt: (share) => beadFrameAt(hook, placed.bead, share),
  look: beadLook(material.pbr),
};

describe("a bead's place", () => {
  /** A frame nowhere near the axes, as on a hook's bend: three unit vectors at right angles, binormal = tangent x normal. */
  const turned: Frame = { position: [3, -2, 0.5], tangent: [0.6, -0.8, 0], normal: [0.8, 0.6, 0], binormal: [0, 0, 1] };

  it("carries a point of the bead's own frame to the place's position + x * tangent + y * normal + z * binormal", () => {
    const m = frameMatrix(turned);
    const at = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(m).toArray();
    expect(at(0, 0, 0)).toEqual([3, -2, 0.5]);
    expect(at(1, 0, 0)).toEqual([3 + 0.6, -2 - 0.8, 0.5]);
    expect(at(0, 1, 0)).toEqual([3 + 0.8, -2 + 0.6, 0.5]);
    expect(at(0, 0, 1)).toEqual([3, -2, 1.5]);
    const [x, y, z] = at(2, -3, 0.25);
    expect(x).toBeCloseTo(3 + 2 * 0.6 - 3 * 0.8, 12);
    expect(y).toBeCloseTo(-2 - 2 * 0.8 - 3 * 0.6, 12);
    expect(z).toBeCloseTo(0.75, 12);
  });

  it("turns a normal the same way, and stretches nothing", () => {
    const m = frameMatrix(turned);
    expect(new Vector3(1, 0, 0).transformDirection(m).toArray()).toEqual([0.6, -0.8, 0]);
    expect(new Vector3(0, 1, 0).transformDirection(m).toArray()).toEqual([0.8, 0.6, 0]);
    // A turn and a move: the matrix's determinant is 1, so the bead keeps its size and is not mirrored.
    expect(m.determinant()).toBeCloseTo(1, 12);
  });

  it("on the nymph's shank only moves the bead: rearward by where its sphere's centre sits", () => {
    const { position, tangent, normal, binormal } = bead.frameAt(1);
    expect([tangent, normal, binormal]).toEqual([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]);
    const m = frameMatrix(bead.frameAt(1));
    expect(new Vector3(0, 0, 0).applyMatrix4(m).toArray()).toEqual([...position]);
    expect(position[0]).toBeGreaterThan(1.28);
    expect(position[0]).toBeLessThan(1.29);
    expect([position[1], position[2]]).toEqual([0, 0]);
    // The front rim, the bead's frontmost ring, lands on station 0, and nothing of the bead is in front of it.
    const xs: number[] = [];
    for (let i = 0; i < bead.mesh.positions.length; i += 3) xs.push(new Vector3(bead.mesh.positions[i], bead.mesh.positions[i + 1], bead.mesh.positions[i + 2]).applyMatrix4(m).x);
    expect(Math.min(...xs)).toBeCloseTo(0, 6);
    expect(Math.max(...xs)).toBeCloseTo(placed.bead.geometry.length_mm, 6);
  });
});

describe("the sky's texture", () => {
  it("is the sky's pixels, read as a whole sky round the scene", () => {
    const sky = makeSky();
    expect(sky).toBeInstanceOf(DataTexture);
    expect(sky.image.width).toBe(SKY.width);
    expect(sky.image.height).toBe(SKY.height);
    expect(sky.image.data).toEqual(skyPixels());
    expect(sky.mapping).toBe(EquirectangularReflectionMapping);
    expect(sky.colorSpace).toBe(SRGBColorSpace);
    expect(sky.magFilter).toBe(LinearFilter);
    expect(sky.minFilter).toBe(LinearFilter);
    // A data texture is drawn with its first row lowest, which is where the ground's colour is.
    expect(sky.flipY).toBe(false);
    expect(sky.version).toBeGreaterThan(0);
  });
});

describe("the page's one sky", () => {
  const copper = { look: { color: "#c46a32", metalness: 1, roughness: 0.35 } };
  const glass = { look: { color: "#2255aa", metalness: 0, roughness: 0.1 } };

  it("is the same texture every time it is asked for, so three.js filters it once and not again for each pattern", () => {
    const sky = sharedSky();
    expect(sky).toBeInstanceOf(DataTexture);
    expect(sharedSky()).toBe(sky);
    expect(sky.image.data).toEqual(skyPixels());
    expect(sky.mapping).toBe(EquirectangularReflectionMapping);
    // Asking again does not mark it changed either, which would have it sent to the graphics card and filtered again.
    const version = sky.version;
    sharedSky();
    expect(sky.version).toBe(version);
  });

  it("is what a pattern's beads reflect if any of them is metal, whichever pattern it is", () => {
    expect(skyFor([copper])).toBe(sharedSky());
    expect(skyFor([glass, copper])).toBe(sharedSky());
    // Another pattern's bead, another list: still the one sky.
    expect(skyFor([{ look: { ...copper.look, color: "#d4af37" } }])).toBe(sharedSky());
  });

  it("is not handed to a pattern with no metal bead, or with no bead", () => {
    expect(skyFor([])).toBeNull();
    expect(skyFor([glass])).toBeNull();
  });

  it("outlives the beads that reflect it: disposing of a bead leaves it as it was", () => {
    const sky = sharedSky();
    let disposed = 0;
    const count = () => disposed++;
    sky.addEventListener("dispose", count);
    const handle = makeBead(bead, sky);
    let freed = 0;
    handle.mesh.geometry.addEventListener("dispose", () => freed++);
    handle.mesh.material.addEventListener("dispose", () => freed++);
    handle.dispose();
    sky.removeEventListener("dispose", count);
    // The bead's own geometry and material go, and the sky stays for the next bead.
    expect(freed).toBe(2);
    expect(disposed).toBe(0);
    expect(makeBead(bead, skyFor([bead])).mesh.material.envMap).toBe(sky);
  });
});

describe("a bead made ready to draw", () => {
  const sky = makeSky();

  it("shares the mesh's buffers", () => {
    const { geometry } = makeBead(bead, sky).mesh;
    expect(geometry.getAttribute("position").array).toBe(bead.mesh.positions);
    expect(geometry.getAttribute("normal").array).toBe(bead.mesh.normals);
    expect(geometry.getIndex()!.array).toBe(bead.mesh.indices);
    // Its bounding sphere, which three.js needs to tell whether the bead is in view and under a tap, holds every vertex.
    const sphere = geometry.boundingSphere;
    if (!sphere) throw new Error("the geometry has its bounding sphere");
    const at = bead.mesh.positions;
    for (let i = 0; i < at.length; i += 3) expect(sphere.center.distanceTo(new Vector3(at[i], at[i + 1], at[i + 2]))).toBeLessThanOrEqual(sphere.radius + 1e-6);
    expect(sphere.radius).toBeLessThan(2);
  });

  it("is carried along its way by the geometry package's own frames, and at the end to its seat, bit for bit", () => {
    const { mesh, show } = makeBead(bead, sky);
    // three.js would work a matrix of its own out of the mesh's position and turn, which stay as they were made.
    expect(mesh.matrixAutoUpdate).toBe(false);
    for (const slide of [1e-6, 0.2, 0.5, 0.9, 1]) {
      mesh.matrixWorldNeedsUpdate = false;
      show({ slide });
      expect(mesh.visible, `slide ${slide}`).toBe(true);
      expect(mesh.matrix.elements, `slide ${slide}`).toEqual(frameMatrix(beadFrameAt(hook, placed.bead, slide)).elements);
      expect(mesh.matrixWorldNeedsUpdate).toBe(true);
    }
    expect(mesh.matrix.elements).toEqual(frameMatrix(placed.bead.seat.frame).elements);
    // Between, it was somewhere else: before the point at the start of its way, and below the shank.
    show({ slide: 1e-6 });
    expect(new Vector3().setFromMatrixPosition(mesh.matrix).y).toBeLessThan(-4);
  });

  it("is not there before its slide has started, and comes back when it has", () => {
    const { mesh, show } = makeBead(bead, sky);
    show({ slide: 0 });
    expect(mesh.visible).toBe(false);
    show({ slide: 0.01 });
    expect(mesh.visible).toBe(true);
    show({ slide: 0 });
    expect(mesh.visible).toBe(false);
  });

  it("is under a tap where it is drawn, and a tap goes past it while it is not there", () => {
    const { mesh, show } = makeBead(bead, sky);
    /** How often a line from the tier's seat along +Z, over this place, goes through the bead. */
    const tap = ([x, y]: readonly [number, number, number]) => {
      mesh.updateMatrixWorld();
      return new Raycaster(new Vector3(x, y, -20), new Vector3(0, 0, 1)).intersectObject(mesh).length;
    };
    const seat = placed.bead.seat.frame.position;
    const start = beadFrameAt(hook, placed.bead, 0).position;
    show({ slide: 1 });
    expect(tap(seat)).toBeGreaterThan(0);
    expect(tap(start)).toBe(0);
    show({ slide: 1e-6 });
    expect(tap(seat)).toBe(0);
    expect(tap(start)).toBeGreaterThan(0);
    show({ slide: 0 });
    expect(tap(start)).toBe(0);
    expect(tap(seat)).toBe(0);
  });

  it("reaches as far from the axis as its ball does, where it is at the moment: at its seat, passing over the shank, and not at all from the bend", () => {
    const { reachAt } = makeBead(bead, sky);
    const seat = placed.bead.seat.frame.position[0];
    const rear = placed.bead.geometry.length_mm;
    expect(reachAt(seat, { slide: 1 })).toBeCloseTo(1.4, 9);
    expect(reachAt(seat + 0.9, { slide: 1 })).toBeCloseTo(Math.sqrt(1.4 * 1.4 - 0.9 * 0.9), 9);
    // It is cut off at its two rims.
    expect(reachAt(-0.01, { slide: 1 })).toBe(0);
    expect(reachAt(rear + 0.01, { slide: 1 })).toBe(0);
    // Its rear rim is 0.98 mm out, the mouth of its countersink.
    expect(reachAt(rear - 0.01, { slide: 1 })).toBeGreaterThan(0.98);
    // On its way along the shank it is there and not at its seat.
    const passing = bead.frameAt(0.8).position;
    expect([passing[1], passing[2]]).toEqual([0, 0]);
    expect(passing[0]).toBeGreaterThan(4);
    expect(reachAt(passing[0], { slide: 0.8 })).toBeCloseTo(1.4, 9);
    expect(reachAt(seat, { slide: 0.8 })).toBe(0);
    // Under the shank, on its way to the point and round the low part of the bend, the axis does not go through it.
    for (const slide of [1e-6, 0.1, 0.2, 0.3]) for (let x = 0; x <= 11.5; x += 0.25) expect(reachAt(x, { slide }), `slide ${slide}, x ${x}`).toBe(0);
    expect(reachAt(seat, { slide: 0 })).toBe(0);
  });

  it("is drawn in the library's copper at the library's full metalness, reflecting the sky", () => {
    const { material: drawn } = makeBead(bead, sky).mesh;
    expect(drawn).toBeInstanceOf(MeshStandardMaterial);
    expect(drawn.color.getHexString()).toBe("c46a32");
    expect(drawn.metalness).toBe(1);
    expect(drawn.roughness).toBe(0.55);
    expect(isMetal(bead.look)).toBe(true);
    expect(drawn.envMap).toBe(sky);
  });

  it("is drawn less polished than a bead whose material gives no roughness, and is metal as that one is: the nymph's bead is matte", () => {
    const { roughness, ...silent } = material.pbr;
    expect(roughness).toBeDefined();
    const [matte, polished] = [bead, { ...bead, look: beadLook(silent) }].map((each) => makeBead(each, sky).mesh.material);
    expect(polished!.roughness).toBe(BEAD_FINISH.roughness);
    expect(matte!.roughness).toBeGreaterThan(polished!.roughness);
    // Nothing else tells the two apart.
    expect([matte!.color.getHex(), matte!.metalness, matte!.envMap]).toEqual([polished!.color.getHex(), polished!.metalness, polished!.envMap]);
  });

  it("takes no sky when it is not metal, so it is lit by the lamps alone", () => {
    const glass: SceneBead = { ...bead, look: { color: "#2255aa", metalness: 0, roughness: 0.1 } };
    expect(isMetal(glass.look)).toBe(false);
    const { material: drawn } = makeBead(glass, sky).mesh;
    expect(drawn.envMap).toBeNull();
    expect(drawn.metalness).toBe(0);
    expect(drawn.roughness).toBe(0.1);
    expect(drawn.color.getHexString()).toBe("2255aa");
  });

  it("counts any metalness above none as metal", () => {
    expect(isMetal({ color: "#000000", metalness: 0.01, roughness: 0.5 })).toBe(true);
    expect(makeBead({ ...bead, look: { ...bead.look, metalness: 0.5 } }, sky).mesh.material.envMap).toBe(sky);
  });

  it("draws without a sky if there is none to give it", () => {
    expect(makeBead(bead, null).mesh.material.envMap).toBeNull();
  });
});
