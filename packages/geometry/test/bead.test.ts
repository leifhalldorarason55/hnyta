/**
 * The bead generator: the bead's shape and its mesh, where it sits, how it
 * gets there, what it keeps later steps out of, the room inside it, the surface it leaves, and
 * what it refuses.
 *
 * The bead's outline is written out here on its own, from the readings in the
 * header of bead.ts, not with the package's helpers, so the two have to agree.
 */
import type { Armature, MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  BEAD_SEGMENTS,
  beadFrameAt,
  buildArmature,
  COUNTERSINK_DEPTH,
  COUNTERSINK_MAX_OF_OD,
  COUNTERSINK_MOUTH,
  frameAt,
  frameBeyond,
  PROFILE_SAMPLES,
  radiusAlongPath,
  stackSteps,
  stationToArcLength,
  threadWrap,
  type ArmatureGeometry,
  type BeadParams,
  type BeadResult,
  type Frame,
  type Mesh,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
} from "../src/index";
import {
  accepted,
  cases,
  checked,
  cross,
  dot,
  hexTube,
  library,
  LIBRARY_BEAD,
  materials,
  norm,
  nymph,
  nymph14With,
  plasticTube,
  sub,
  vec,
  withArmatures,
  withBeads,
  type BeadSizes,
  type BeadStep,
  type ThreadWrapStep,
} from "./fixtures";

/** Float32 positions a few millimetres from the origin are good to about a millionth of a millimetre. */
const EPS = 2e-6;

/** Made-up beads, beside the library's one (3.0 / 1.1, countersunk). */
const BEADS = {
  plain_3_0: { od_mm: 3.0, bore_mm: 1.1, boreStyle: "plain" },
  no_style_3_0: { od_mm: 3.0, bore_mm: 1.1 },
  slotted_3_0: { od_mm: 3.0, bore_mm: 1.1, boreStyle: "slotted" },
  // A bore so wide that the countersink's mouth, 0.7 of the bead, is no wider than it: lathed plain.
  wide_bore_countersunk: { od_mm: 3.0, bore_mm: 2.2, boreStyle: "countersunk" },
  wide_bore_plain: { od_mm: 3.0, bore_mm: 2.2, boreStyle: "plain" },
  // Its rims are 60 degrees from the equator, exactly on the eighth step of the sphere's arc.
  rim_on_a_step: { od_mm: 2.0, bore_mm: 1.0 },
  // Its rims are a few hundred-millionths of a millimetre past that step: a ring on the step would leave a band too thin to have area.
  rim_just_past_a_step: { od_mm: 2.0, bore_mm: 0.9999999 },
  small_2_0: { od_mm: 2.0, bore_mm: 0.9, boreStyle: "countersunk" },
  // Wide enough to go on the library's tubes, which are 3 mm across.
  tube_bead: { od_mm: 5.0, bore_mm: 3.2, boreStyle: "countersunk" },
  // Its bore is exactly as wide as a countersink's mouth may be, 0.7 of the bead: no cone is left.
  mouth_is_the_bore: { od_mm: 2.0, bore_mm: 1.4, boreStyle: "countersunk" },
  mouth_is_the_bore_plain: { od_mm: 2.0, bore_mm: 1.4, boreStyle: "plain" },
  // For the refusals.
  no_wall: { od_mm: 1.0, bore_mm: 1.0 },
  inside_out: { od_mm: 1.0, bore_mm: 2.0 },
  big_4_0: { od_mm: 4.0, bore_mm: 2.0 },
  tight_bore: { od_mm: 3.0, bore_mm: 0.4 },
  // Its bore is wider than a hex tube's flats (2.6 mm across) and narrower than its corners (3 mm across).
  between_flats_and_corners: { od_mm: 5.0, bore_mm: 2.8 },
  shoulder_bead: { od_mm: 4.0, bore_mm: 1.7 },
  between_shank_and_wire: { od_mm: 3.0, bore_mm: 0.7 },
  // Placed with their rear rims on station 1 of the size 14 hook, rounding leaves the first an ulp past it and the second an ulp short.
  ulp_past_the_end: { od_mm: 3.1, bore_mm: 1.1, boreStyle: "plain" },
  ulp_short_of_the_end: { od_mm: 2.3, bore_mm: 1.1, boreStyle: "plain" },
} satisfies Record<string, BeadSizes>;
const beads: MaterialLibrary = withBeads(BEADS);
const sizesOf = (id: string): BeadSizes => {
  const material = beads[id];
  if (material?.kind !== "bead") throw new Error(`${id} is not a bead`);
  return material;
};

const g = buildArmature(nymph, "14");
const zone_mm = 11.5;
const last = PROFILE_SAMPLES - 1;

const place = (material: string, station = 0, geometry: ArmatureGeometry = g, under: RadiusProfile = bareRadiusProfile(geometry), from: MaterialLibrary = beads): BeadResult =>
  bead({ material, station }, geometry, under, 0, from);

/** The outline of bead.ts's readings B2 and B3, in the bead's own frame: x from the sphere's centre, rearward, and r from the axis. */
interface Outline {
  readonly R: number;
  readonly b: number;
  /** The front rim is at x = -h. */
  readonly h: number;
  readonly rearX: number;
  readonly rearR: number;
  /** Where the cone's inner edge meets the bore, or null without a cone. */
  readonly coneX: number | null;
  readonly length: number;
}

function outlineOf({ od_mm, bore_mm, boreStyle }: BeadSizes): Outline {
  const R = od_mm / 2;
  const b = bore_mm / 2;
  const h = Math.sqrt(R * R - b * b);
  const rm = Math.min(2 * b, 0.7 * R);
  if ((boreStyle === "countersunk" || boreStyle === "slotted") && rm > b) {
    const xm = Math.sqrt(R * R - rm * rm);
    return { R, b, h, rearX: xm, rearR: rm, coneX: xm - 0.4 * (h + xm), length: h + xm };
  }
  return { R, b, h, rearX: h, rearR: b, coneX: null, length: 2 * h };
}

/** The bore's radius at x, widening along the cone if there is one. */
const innerAt = (o: Outline, x: number): number => (o.coneX !== null && x > o.coneX ? o.b + ((o.rearR - o.b) * (x - o.coneX)) / (o.rearX - o.coneX) : o.b);

/** The volume of the outline turned about the axis, summed in thin discs: the sphere between the rims, less the bore and the cone. */
function volumeOf(o: Outline): number {
  const slices = 100_000;
  const dx = (o.rearX + o.h) / slices;
  let volume = 0;
  for (let i = 0; i < slices; i++) {
    const x = -o.h + (i + 0.5) * dx;
    const inner = innerAt(o, x);
    volume += Math.PI * (o.R * o.R - x * x - inner * inner) * dx;
  }
  return volume;
}

/** One step of the sphere's arc, and of the turn about the axis: 7.5 degrees. */
const STEP = (2 * Math.PI) / BEAD_SEGMENTS;

/** How many steps of the sphere's arc lie inside a rim x from the centre: short of it by more than a thousandth of a step. */
const stepsInside = (o: Outline, x: number): number => Math.ceil(Math.asin(x / o.R) / STEP - 1e-3) - 1;

/** A ring of the lathe: where it is along the axis, and its radius. */
interface Ring {
  readonly x: number;
  readonly r: number;
}

/** The sphere's rings, from the front rim to the rear rim: each rim, and between them the equal steps out from the equator that lie inside both. */
function sphereRingsOf(o: Outline): Ring[] {
  const front = stepsInside(o, o.h);
  const rear = stepsInside(o, o.rearX);
  return [
    { x: -o.h, r: o.b },
    ...Array.from({ length: front + rear + 1 }, (_, i) => ({ x: o.R * Math.sin((i - front) * STEP), r: o.R * Math.cos((i - front) * STEP) })),
    { x: o.rearX, r: o.rearR },
  ];
}

/**
 * The volume the mesh should enclose exactly: its rings joined by flat bands.
 * Between two rings the solid of revolution is a slice of a cone, and each
 * ring is a regular polygon, which holds a fixed share of its circle's area.
 */
function facetedVolumeOf(o: Outline): number {
  const slice = (a: Ring, b: Ring): number => (Math.PI * (b.x - a.x) * (a.r * a.r + a.r * b.r + b.r * b.r)) / 3;
  const sphere = sphereRingsOf(o);
  let volume = 0;
  for (let k = 1; k < sphere.length; k++) volume += slice(sphere[k - 1]!, sphere[k]!);
  volume -= slice({ x: -o.h, r: o.b }, { x: o.coneX ?? o.rearX, r: o.b });
  if (o.coneX !== null) volume -= slice({ x: o.coneX, r: o.b }, { x: o.rearX, r: o.rearR });
  return volume * (BEAD_SEGMENTS / (2 * Math.PI)) * Math.sin(STEP);
}

/** Volume enclosed by a mesh's triangles. Positive only when they are counter-clockwise from outside. */
function signedVolume(mesh: Mesh): number {
  let six = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    six += dot(vec(mesh.positions, mesh.indices[t]!), cross(vec(mesh.positions, mesh.indices[t + 1]!), vec(mesh.positions, mesh.indices[t + 2]!)));
  }
  return six / 6;
}

/** A vertex's place in the outline: along the axis, and from it. */
const xr = (mesh: Mesh, i: number): { x: number; r: number } => ({ x: mesh.positions[3 * i]!, r: Math.hypot(mesh.positions[3 * i + 1]!, mesh.positions[3 * i + 2]!) });

const SHAPES = [LIBRARY_BEAD, "plain_3_0", "no_style_3_0", "slotted_3_0", "wide_bore_countersunk", "rim_on_a_step", "rim_just_past_a_step", "small_2_0", "big_4_0"].map((id) => ({
  id,
}));

describe("the placeholders a countersink is sized by", () => {
  it("are the ones this file's outline is written with", () => {
    expect([BEAD_SEGMENTS, COUNTERSINK_MOUTH, COUNTERSINK_MAX_OF_OD, COUNTERSINK_DEPTH]).toEqual([48, 2, 0.7, 0.4]);
  });
});

describe("the bead's shape", () => {
  it("the library's bead is 2.467 mm long as built, with a mouth 2.1 mm across, shorter than the same bead with a plain bore", () => {
    const o = outlineOf(sizesOf(LIBRARY_BEAD));
    expect(2 * o.rearR).toBeCloseTo(2.1, 12);
    expect(o.length).toBeCloseTo(2.46674, 5);
    const built = place(LIBRARY_BEAD);
    expect(built.geometry.length_mm).toBeCloseTo(o.length, 12);
    expect(built.geometry.length_mm).toBeCloseTo(2.467, 3);
    expect([built.geometry.od_mm, built.geometry.bore_mm, built.material]).toEqual([3.0, 1.1, LIBRARY_BEAD]);
    const plain = place("plain_3_0");
    expect(plain.geometry.length_mm).toBeCloseTo(2 * Math.sqrt(1.5 * 1.5 - 0.55 * 0.55), 12);
    expect(plain.geometry.length_mm).toBeCloseTo(2.7911, 4);
    expect(built.geometry.length_mm).toBeLessThan(plain.geometry.length_mm);
  });

  it.each(SHAPES)("$id: its length is the outline's, from the front rim to the rear rim", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const { mesh, length_mm } = place(id).geometry;
    expect(length_mm).toBeCloseTo(o.length, 12);
    let front = Infinity;
    let rear = -Infinity;
    for (let i = 0; i < mesh.vertexCount; i++) {
      front = Math.min(front, mesh.positions[3 * i]!);
      rear = Math.max(rear, mesh.positions[3 * i]!);
    }
    expect(front).toBeCloseTo(-o.h, 6);
    expect(rear).toBeCloseTo(o.rearX, 6);
    expect(rear - front).toBeCloseTo(length_mm, 6);
  });

  it("no style is a plain bore, and a slotted bead is lathed as a countersunk one", () => {
    const plain = place("plain_3_0");
    const none = place("no_style_3_0");
    const slotted = place("slotted_3_0");
    const countersunk = place(LIBRARY_BEAD);
    for (const key of ["positions", "normals", "indices"] as const) {
      expect(Array.from(none.geometry.mesh[key])).toEqual(Array.from(plain.geometry.mesh[key]));
      expect(Array.from(slotted.geometry.mesh[key])).toEqual(Array.from(countersunk.geometry.mesh[key]));
      expect(Array.from(countersunk.geometry.mesh[key])).not.toEqual(Array.from(plain.geometry.mesh[key]));
    }
    expect(none.geometry.length_mm).toBe(plain.geometry.length_mm);
    expect(slotted.geometry.length_mm).toBe(countersunk.geometry.length_mm);
    expect(slotted.span).toEqual(countersunk.span);
    expect(slotted.keepOut).toEqual(countersunk.keepOut);
  });

  it("a bore as wide as the countersink's mouth would be is lathed plain: 3.0 / 2.2", () => {
    // The mouth is min(2 * 2.2, 0.7 * 3.0) = 2.1 mm, narrower than the 2.2 mm bore.
    const countersunk = place("wide_bore_countersunk");
    const plain = place("wide_bore_plain");
    for (const key of ["positions", "normals", "indices"] as const) expect(Array.from(countersunk.geometry.mesh[key])).toEqual(Array.from(plain.geometry.mesh[key]));
    expect(countersunk.geometry.length_mm).toBeCloseTo(2 * Math.sqrt(1.5 * 1.5 - 1.1 * 1.1), 12);
    expect(outlineOf(sizesOf("wide_bore_countersunk")).coneX).toBeNull();
  });

  it("a mouth exactly as wide as the bore is no countersink either: 2.0 / 1.4", () => {
    const o = outlineOf(sizesOf("mouth_is_the_bore"));
    expect(Math.min(2 * o.b, 0.7 * o.R)).toBe(o.b);
    expect(o.coneX).toBeNull();
    const countersunk = place("mouth_is_the_bore");
    const plain = place("mouth_is_the_bore_plain");
    for (const key of ["positions", "normals", "indices"] as const) expect(Array.from(countersunk.geometry.mesh[key])).toEqual(Array.from(plain.geometry.mesh[key]));
    expect(countersunk.geometry.length_mm).toBe(plain.geometry.length_mm);
  });

  it("the small hole faces the front, and a countersink opens to the rear", () => {
    const o = outlineOf(sizesOf(LIBRARY_BEAD));
    const { mesh } = place(LIBRARY_BEAD).geometry;
    for (let i = 0; i < mesh.vertexCount; i++) {
      const at = xr(mesh, i);
      // Nothing of the bead is nearer the axis than the bore, and at the front rim it is the bore's own radius.
      expect(at.r).toBeGreaterThan(o.b - EPS);
      if (Math.abs(at.x + o.h) < EPS) expect(at.r).toBeCloseTo(0.55, 6);
      if (Math.abs(at.x - o.rearX) < EPS) expect(at.r).toBeCloseTo(1.05, 6);
    }
  });
});

describe("the bead's mesh", () => {
  it.each(SHAPES)("$id: buffers have the promised types and sizes, every value is finite, normals are unit, and it is one group on the seat's path", ({ id }) => {
    const { geometry, seat } = place(id);
    const mesh = geometry.mesh;
    expect(mesh.positions).toBeInstanceOf(Float32Array);
    expect(mesh.normals).toBeInstanceOf(Float32Array);
    expect(mesh.indices).toBeInstanceOf(Uint32Array);
    expect(mesh.positions.length).toBe(3 * mesh.vertexCount);
    expect(mesh.normals.length).toBe(3 * mesh.vertexCount);
    expect(mesh.indices.length % 3).toBe(0);
    for (const index of mesh.indices) expect(index).toBeLessThan(mesh.vertexCount);
    for (const x of mesh.positions) expect(Number.isFinite(x)).toBe(true);
    for (let i = 0; i < mesh.vertexCount; i++) expect(Math.abs(norm(vec(mesh.normals, i)) - 1)).toBeLessThan(1e-6);
    expect(mesh.groups).toEqual([{ path: seat.path, start: 0, count: mesh.indices.length }]);
  });

  it.each(SHAPES)("$id: has the rings and bands its outline calls for", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const mesh = place(id).geometry.mesh;
    const front = stepsInside(o, o.h);
    const rear = stepsInside(o, o.rearX);
    // The sphere: a rim, the steps inside it, the equator, the steps inside the other rim, and that rim. Then two rings
    // for the cone, if there is one, and two for the bore.
    const rings = front + rear + 3 + (o.coneX === null ? 0 : 2) + 2;
    const bands = front + rear + 2 + (o.coneX === null ? 0 : 1) + 1;
    expect(mesh.vertexCount).toBe(rings * BEAD_SEGMENTS);
    expect(mesh.indices.length / 3).toBe(bands * 2 * BEAD_SEGMENTS);
  });

  it("the library's bead has the counts the header states: 1056 vertices and 1824 triangles", () => {
    const mesh = place(LIBRARY_BEAD).geometry.mesh;
    expect(mesh.vertexCount).toBe(1056);
    expect(mesh.indices.length / 3).toBe(1824);
    // The same bead with a plain bore: three more steps of the sphere behind the equator, and no cone.
    const plain = place("plain_3_0").geometry.mesh;
    expect(plain.vertexCount).toBe(1104);
    expect(plain.indices.length / 3).toBe(2016);
  });

  it.each(SHAPES)("$id: every vertex is on the outline: on the sphere, on the cone or on the bore, between the rims", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const mesh = place(id).geometry.mesh;
    for (let i = 0; i < mesh.vertexCount; i++) {
      const { x, r } = xr(mesh, i);
      expect(x).toBeGreaterThan(-o.h - EPS);
      expect(x).toBeLessThan(o.rearX + EPS);
      const onSphere = Math.abs(Math.hypot(x, r) - o.R) < EPS;
      const onBoreOrCone = Math.abs(r - innerAt(o, x)) < EPS;
      expect(onSphere || onBoreOrCone).toBe(true);
    }
  });

  it.each(SHAPES)("$id: the sphere is cut in equal steps of 7.5 degrees out from the equator, with each rim's ring placed exactly", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const mesh = place(id).geometry.mesh;
    // The sphere's rings come first, from the front rim to the rear rim.
    const expected = sphereRingsOf(o);
    expected.forEach((ring, k) => {
      for (let j = 0; j < BEAD_SEGMENTS; j++) {
        const i = k * BEAD_SEGMENTS + j;
        const a = (2 * Math.PI * j) / BEAD_SEGMENTS;
        expect(mesh.positions[3 * i]!).toBeCloseTo(ring.x, 6);
        expect(mesh.positions[3 * i + 1]!).toBeCloseTo(ring.r * Math.cos(a), 6);
        expect(mesh.positions[3 * i + 2]!).toBeCloseTo(ring.r * Math.sin(a), 6);
        // The sphere is smooth: each of its vertices faces straight out from the centre.
        for (let c = 0; c < 3; c++) expect(mesh.normals[3 * i + c]!).toBeCloseTo(mesh.positions[3 * i + c]! / o.R, 6);
      }
    });
    // Every step is strictly inside its rim, so no band has two rings in one place.
    for (let k = 1; k < expected.length; k++) expect(expected[k]!.x - expected[k - 1]!.x).toBeGreaterThan(1e-4 * o.R);
  });

  it("a step of the arc that falls on a rim is left out, and the rim's own ring stands there", () => {
    // 2.0 / 1.0: the rims are 60 degrees from the equator, where the eighth step would be.
    const o = outlineOf(sizesOf("rim_on_a_step"));
    expect(Math.asin(o.h / o.R) / STEP).toBeCloseTo(8, 12);
    const mesh = place("rim_on_a_step").geometry.mesh;
    // Seven steps either side of the equator, not eight: 17 rings on the sphere and 2 in the bore.
    expect(mesh.vertexCount).toBe(19 * BEAD_SEGMENTS);
    expect(mesh.indices.length / 3).toBe(17 * 2 * BEAD_SEGMENTS);
  });

  it("a step of the arc less than a thousandth of a step short of a rim is left out too, so no band is a sliver", () => {
    const o = outlineOf(sizesOf("rim_just_past_a_step"));
    const past = Math.asin(o.h / o.R) / STEP - 8;
    expect(past).toBeGreaterThan(0);
    expect(past).toBeLessThan(1e-3);
    const mesh = place("rim_just_past_a_step").geometry.mesh;
    expect(mesh.vertexCount).toBe(19 * BEAD_SEGMENTS);
    expect(mesh.indices.length / 3).toBe(17 * 2 * BEAD_SEGMENTS);
    // A step well short of the rim is kept: 2.0 / 0.9 has its rims 63.3 degrees from the equator, and eight steps inside each.
    expect(place("small_2_0").geometry.mesh.vertexCount).toBeGreaterThan(19 * BEAD_SEGMENTS);
  });

  it("the sliver is a thousandth of a step: a step 0.0003 of a step short of the rims is left out, and one 0.003 short is kept", () => {
    /** The rings of a 2.0 mm bead whose rims are `past` steps beyond the eighth step of the arc. */
    const ringsOf = (past: number): number => {
      const probe = withBeads({ probe: { od_mm: 2.0, bore_mm: 2 * Math.cos((8 + past) * STEP) } });
      return place("probe", 0, g, undefined, probe).geometry.mesh.vertexCount / BEAD_SEGMENTS;
    };
    // Seven steps either side of the equator, the equator, the two rims and the bore's two rings.
    expect(ringsOf(3e-4)).toBe(19);
    // Eight steps either side.
    expect(ringsOf(3e-3)).toBe(21);
  });

  it.each(SHAPES)("$id: the rims and the cone's inner edge are creases, and the bore and the cone face the axis", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const mesh = place(id).geometry.mesh;
    const sphereRings = stepsInside(o, o.h) + stepsInside(o, o.rearX) + 3;
    const ringAt = (k: number) => Array.from({ length: BEAD_SEGMENTS }, (_, j) => k * BEAD_SEGMENTS + j);
    const samePlace = (a: number, b: number) => expect(vec(mesh.positions, a)).toEqual(vec(mesh.positions, b));
    let k = sphereRings;
    if (o.coneX !== null) {
      const [inner, mouth] = [ringAt(k), ringAt(k + 1)];
      k += 2;
      // The cone's normal is at right angles to its slope, and points at the axis and to the rear: out of the solid.
      const along = o.rearX - o.coneX;
      const out = o.rearR - o.b;
      const slope = Math.hypot(along, out);
      for (const i of [...inner, ...mouth]) {
        const n = vec(mesh.normals, i);
        const p = vec(mesh.positions, i);
        const radial = (n[1] * p[1] + n[2] * p[2]) / Math.hypot(p[1], p[2]);
        expect(n[0]).toBeCloseTo(out / slope, 6);
        expect(radial).toBeCloseTo(-along / slope, 6);
      }
      // The mouth is the sphere's rear rim again, with the cone's normal, and the inner edge is the bore's rear end.
      mouth.forEach((i, j) => samePlace(i, (sphereRings - 1) * BEAD_SEGMENTS + j));
      inner.forEach((i, j) => samePlace(i, (k + 1) * BEAD_SEGMENTS + j));
      inner.forEach((i) => expect(xr(mesh, i).x).toBeCloseTo(o.coneX!, 6));
    }
    const [boreFront, boreRear] = [ringAt(k), ringAt(k + 1)];
    expect((k + 2) * BEAD_SEGMENTS).toBe(mesh.vertexCount);
    for (const i of [...boreFront, ...boreRear]) {
      const n = vec(mesh.normals, i);
      const p = vec(mesh.positions, i);
      expect(xr(mesh, i).r).toBeCloseTo(o.b, 6);
      expect(n[0]).toBe(0);
      expect(n[1]).toBeCloseTo(-p[1] / o.b, 6);
      expect(n[2]).toBeCloseTo(-p[2] / o.b, 6);
    }
    // The bore starts on the sphere's front rim, with its own normal there.
    boreFront.forEach((i, j) => samePlace(i, j));
    boreFront.forEach((i, j) => expect(vec(mesh.normals, i)).not.toEqual(vec(mesh.normals, j)));
    // Without a cone, the bore ends on the sphere's rear rim.
    if (o.coneX === null) boreRear.forEach((i, j) => samePlace(i, (sphereRings - 1) * BEAD_SEGMENTS + j));
  });

  it.each(SHAPES)("$id: every triangle has area and faces out of the solid", ({ id }) => {
    const mesh = place(id).geometry.mesh;
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t]!, mesh.indices[t + 1]!, mesh.indices[t + 2]!];
      const face = cross(sub(vec(mesh.positions, b), vec(mesh.positions, a)), sub(vec(mesh.positions, c), vec(mesh.positions, a)));
      expect(norm(face) / 2).toBeGreaterThan(1e-7);
      const na = vec(mesh.normals, a);
      const nb = vec(mesh.normals, b);
      const nc = vec(mesh.normals, c);
      // Counter-clockwise from outside: the face normal agrees with the vertex normals.
      expect(dot(face, [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]])).toBeGreaterThan(0);
    }
  });

  it.each(SHAPES)("$id: is closed: after welding, every edge belongs to exactly two triangles", ({ id }) => {
    const mesh = place(id).geometry.mesh;
    // Weld the vertices that share a position, the creases, then count how often each edge is used.
    const welded = new Map<string, number>();
    const weld = (i: number): number => {
      const key = `${mesh.positions[3 * i]},${mesh.positions[3 * i + 1]},${mesh.positions[3 * i + 2]}`;
      if (!welded.has(key)) welded.set(key, welded.size);
      return welded.get(key)!;
    };
    const uses = new Map<string, number>();
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const corners = [weld(mesh.indices[t]!), weld(mesh.indices[t + 1]!), weld(mesh.indices[t + 2]!)];
      for (let e = 0; e < 3; e++) {
        const a = corners[e]!;
        const b = corners[(e + 1) % 3]!;
        expect(a).not.toBe(b);
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    }
    for (const count of uses.values()) expect(count).toBe(2);
    // The creases are the only vertices welded: two rims, and the cone's inner edge if there is a cone.
    const creases = outlineOf(sizesOf(id)).coneX === null ? 2 : 3;
    expect(mesh.vertexCount - welded.size).toBe(creases * BEAD_SEGMENTS);
  });

  it.each(SHAPES)("$id: the right way out, it encloses exactly the volume of its rings joined by flat bands", ({ id }) => {
    const enclosed = signedVolume(place(id).geometry.mesh);
    expect(enclosed).toBeGreaterThan(0);
    // To the precision of Float32 positions.
    expect(enclosed / facetedVolumeOf(outlineOf(sizesOf(id)))).toBeCloseTo(1, 5);
  });

  it.each(SHAPES.filter(({ id }) => id !== "wide_bore_countersunk"))("$id: encloses the volume of its outline turned about the axis, to within 1 percent", ({ id }) => {
    const volume = volumeOf(outlineOf(sizesOf(id)));
    const enclosed = signedVolume(place(id).geometry.mesh);
    expect(Math.abs(enclosed - volume)).toBeLessThan(0.01 * volume);
    // What the flat facets cut off the sphere outweighs what they leave in the bore.
    expect(enclosed).toBeLessThan(volume);
  });

  it("a thin wall is a small difference of two volumes, so its facets cost it a larger share: 3.0 / 2.2 is within 1.5 percent", () => {
    const volume = volumeOf(outlineOf(sizesOf("wide_bore_countersunk")));
    const enclosed = signedVolume(place("wide_bore_countersunk").geometry.mesh);
    expect(Math.abs(enclosed - volume)).toBeGreaterThan(0.01 * volume);
    expect(Math.abs(enclosed - volume)).toBeLessThan(0.015 * volume);
  });

  it("the outline's volume is worked out rightly: a plain bead is a sphere less a hole, pi * length^3 / 6", () => {
    const o = outlineOf(sizesOf("plain_3_0"));
    expect(volumeOf(o)).toBeCloseTo((Math.PI * o.length * o.length * o.length) / 6, 6);
    // A countersink takes more out of it.
    expect(volumeOf(outlineOf(sizesOf(LIBRARY_BEAD)))).toBeLessThan(0.9 * volumeOf(o));
  });
});

describe("where the bead sits", () => {
  it("on the size 14 hook at station 0, the library's bead spans 0 to 0.2145, with its sphere's centre 1.396 mm behind station 0", () => {
    const { seat, span, geometry } = place(LIBRARY_BEAD);
    expect(span.from).toBe(0);
    expect(span.to).toBeCloseTo(0.2145, 4);
    expect(span.to).toBeCloseTo(geometry.length_mm / zone_mm, 12);
    const h = Math.sqrt(1.5 * 1.5 - 0.55 * 0.55);
    expect(seat.path).toBe(g.tyingZone.path);
    expect(seat.s_mm).toBeCloseTo(g.tyingZone.start_mm + h, 12);
    expect(seat.frame).toEqual(frameAt(g.paths[seat.path]!, seat.s_mm));
    expect(seat.frame.position[0]).toBeCloseTo(h, 12);
    expect(seat.frame.position.slice(1)).toEqual([0, 0]);
    expect(seat.frame.tangent).toEqual([1, 0, 0]);
    expect(seat.frame.normal).toEqual([0, 1, 0]);
  });

  it.each([
    { name: "the library's bead on the size 14 hook", id: LIBRARY_BEAD, armature: nymph as Armature, size: "14", station: 0.25 },
    { name: "the library's bead on the size 16 hook", id: LIBRARY_BEAD, armature: nymph as Armature, size: "16", station: 0 },
    { name: "a plain bead on the size 14 hook", id: "plain_3_0", armature: nymph as Armature, size: "14", station: 0.6 },
    { name: "a wide bead on the hex tube", id: "tube_bead", armature: hexTube as Armature, size: "10mm", station: 0.2 },
    { name: "a wide bead on the round tube", id: "tube_bead", armature: plasticTube as Armature, size: "25mm", station: 0.5 },
  ])("$name: placed by its seat's frame, its front rim is at the step's station and its rear rim at the span's end", ({ id, armature, size, station }) => {
    const geometry = buildArmature(armature, size);
    const { seat, span, geometry: built } = place(id, station, geometry);
    const o = outlineOf(sizesOf(id));
    const zone = geometry.tyingZone;
    expect(span.from).toBe(station);
    expect(span.to).toBeCloseTo(station + o.length / zone.length_mm, 12);
    expect(seat.s_mm).toBeCloseTo(stationToArcLength(zone, station) + o.h, 12);
    // Where each vertex lands along the tying zone, as a renderer places it: the seat's position plus x along its tangent.
    let front = Infinity;
    let rear = -Infinity;
    for (let i = 0; i < built.mesh.vertexCount; i++) {
      const v = vec(built.mesh.positions, i);
      const placed = [0, 1, 2].map((c) => seat.frame.position[c]! + v[0] * seat.frame.tangent[c]! + v[1] * seat.frame.normal[c]! + v[2] * seat.frame.binormal[c]!);
      front = Math.min(front, placed[0]! / zone.length_mm);
      rear = Math.max(rear, placed[0]! / zone.length_mm);
      // Centred on the axis: no vertex is further from it than the bead's radius.
      expect(Math.hypot(placed[1]!, placed[2]!)).toBeLessThan(o.R + EPS);
    }
    expect(front).toBeCloseTo(span.from, 6);
    expect(rear).toBeCloseTo(span.to, 6);
  });
});

/** Where a renderer puts each vertex of a bead's mesh, for a frame of the bead. */
const placedAt = (mesh: Mesh, frame: Frame): Vec3[] =>
  Array.from({ length: mesh.vertexCount }, (_, i) => {
    const [x, y, z] = vec(mesh.positions, i);
    return [0, 1, 2].map((c) => frame.position[c]! + x * frame.tangent[c]! + y * frame.normal[c]! + z * frame.binormal[c]!) as [number, number, number];
  });

describe("how the bead gets there", () => {
  it("on the size 14 hook the library's bead slides 22.63 mm: from 3 mm beyond the tip of the point, its own width, to its seat", () => {
    const { seat, slide } = place(LIBRARY_BEAD);
    const path = g.paths[seat.path]!;
    expect(slide.from_mm).toBe(path.length_mm + 3);
    expect(slide.to_mm).toBe(seat.s_mm);
    expect(slide.from_mm - slide.to_mm).toBeCloseTo(22.63, 2);
  });

  it("it starts straight out from the point, clear of the hook, and ends in its seat's own frame", () => {
    const placed = place(LIBRARY_BEAD, 0.2);
    const path = g.paths[placed.seat.path]!;
    const tip = frameAt(path, path.length_mm);
    const start = beadFrameAt(g, placed, 0);
    expect(start.tangent).toEqual(tip.tangent);
    expect(start.normal).toEqual(tip.normal);
    expect(norm(sub(start.position, tip.position))).toBeCloseTo(3, 12);
    expect(dot(sub(start.position, tip.position), tip.tangent)).toBeCloseTo(3, 12);
    // The rim nearest the hook is the small hole's, half a bead's width or more from the tip: here 3 mm less the 1.396 from the centre to the rim.
    const nearest = Math.min(...placedAt(placed.geometry.mesh, start).map((v) => dot(sub(v, tip.position), tip.tangent)));
    expect(nearest).toBeCloseTo(3 - Math.sqrt(1.5 * 1.5 - 0.55 * 0.55), 5);
    // Bit for bit the seat, so a bead that has slid on is drawn where one that never moved is.
    expect(beadFrameAt(g, placed, 1)).toEqual(placed.seat.frame);
  });

  it("the way is by length: half of it is halfway, and a share outside 0 to 1 stops at the nearer end", () => {
    const placed = place(LIBRARY_BEAD);
    const path = g.paths[placed.seat.path]!;
    const { from_mm, to_mm } = placed.slide;
    // Before the point, and on the shank: where the armature is straight under all of the bead, its centre is on the axis.
    for (const share of [0.05, 0.7, 0.9]) expect(beadFrameAt(g, placed, share)).toEqual(frameBeyond(path, from_mm + (to_mm - from_mm) * share));
    // Halfway it is in the bend, where its middle is halfway between the places its rims have come to.
    const { h, length: long } = outlineOf(sizesOf(LIBRARY_BEAD));
    const front_mm = (from_mm + to_mm) / 2 - h;
    expect(front_mm + long).toBeGreaterThan(g.tyingZone.start_mm + zone_mm);
    const half = beadFrameAt(g, placed, 0.5);
    const between = [frameAt(path, front_mm).position, frameAt(path, front_mm + long).position] as const;
    for (const k of [0, 1, 2] as const) expect(half.position[k] + (long / 2 - h) * half.tangent[k]).toBeCloseTo((between[0][k] + between[1][k]) / 2, 12);
    expect(beadFrameAt(g, placed, -0.1)).toEqual(beadFrameAt(g, placed, 0));
    expect(beadFrameAt(g, placed, 1.1)).toEqual(placed.seat.frame);
    expect(() => beadFrameAt(g, placed, Number.NaN)).toThrow(/share of the slide/);
    expect(() => beadFrameAt({ ...g, paths: [] }, placed, 0.5)).toThrow(/a path that does not exist/);
  });

  /** The bead's own direction of travel at each of `steps` places on its way: a unit step of its centre, read along its own axis, +1 toward its rear rim. */
  const headings = (geometry: ArmatureGeometry, placed: BeadResult, steps = 400): number[] =>
    Array.from({ length: steps }, (_, i) => {
      const here = beadFrameAt(geometry, placed, i / steps);
      const step = sub(beadFrameAt(geometry, placed, (i + 1) / steps).position, here.position);
      return dot(step, here.tangent) / norm(step);
    });

  it("on a hook the small hole leads all the way: over the point, round the bend and along the shank", () => {
    const placed = place(LIBRARY_BEAD);
    // The small hole is the bead's front rim, toward its own -X.
    const { mesh } = placed.geometry;
    const widest = (atRear: boolean) => {
      const xs = Array.from({ length: mesh.vertexCount }, (_, i) => xr(mesh, i));
      const end = atRear ? Math.max(...xs.map(({ x }) => x)) : Math.min(...xs.map(({ x }) => x));
      return Math.max(...xs.filter(({ x }) => Math.abs(x - end) < EPS).map(({ r }) => r));
    };
    expect(widest(false)).toBeCloseTo(0.55, 6);
    expect(widest(true)).toBeCloseTo(1.05, 6);
    // Within ten degrees of straight ahead, also where it goes into the bend and out of it.
    for (const heading of headings(g, placed)) expect(heading).toBeLessThan(-0.985);
  });

  it("round the bend it is held by its rims: the wire goes through the middle of both holes and never comes out through its side", () => {
    for (const size of ["14", "16"]) {
      const geometry = buildArmature(nymph, size);
      const placed = place(LIBRARY_BEAD, 0, geometry);
      const path = geometry.paths[placed.seat.path]!;
      const { R, b, h, rearX } = outlineOf(sizesOf(LIBRARY_BEAD));
      let through = 0;
      let bent = 0;
      for (let i = 0; i <= 400; i++) {
        const frame = beadFrameAt(geometry, placed, i / 400);
        const centre_mm = placed.slide.from_mm + ((placed.slide.to_mm - placed.slide.from_mm) * i) / 400;
        if (norm(sub(frame.position, frameBeyond(path, centre_mm).position)) > 0.1) bent++;
        for (let k = 0; k <= 400; k++) {
          const s_mm = centre_mm - 2 + (4 * k) / 400;
          if (s_mm < 0 || s_mm > path.length_mm) continue;
          // The wire's middle there, in the bead's own frame: how far along its axis, and how far from it.
          const at = sub(frameAt(path, s_mm).position, frame.position);
          const x = dot(at, frame.tangent);
          const off = Math.sqrt(Math.max(0, dot(at, at) - x * x));
          const reach = off + radiusAlongPath(path, s_mm);
          if (x < -h || x > rearX) continue;
          through++;
          expect(reach, `size ${size}, ${i}/400, x ${x}`).toBeLessThan(Math.sqrt(R * R - x * x));
          // At the holes, the only places it is seen, it is within 0.065 mm of the middle, and well inside the bore. That is
          // the bend's own figure: on the size 16, of radius about 1.95 mm, the bead's 2.467 mm stands 0.08 mm past its chord
          // at each end, where the wire leaves the chord at 36 degrees, so it is 0.06 mm off the middle there.
          if (x > -h + 0.02 && x < rearX - 0.02) continue;
          expect(off, `size ${size}, ${i}/400, x ${x}`).toBeLessThan(0.065);
          expect(reach).toBeLessThan(b - 0.2);
        }
      }
      expect(through).toBeGreaterThan(50_000);
      // It is in the bend, its centre more than a tenth of a millimetre off the wire's, for a good part of the way.
      expect(bent).toBeGreaterThan(80);
    }
  });

  it("it moves smoothly and turns with the armature: no place on its way jumps, and its frame stays three unit vectors at right angles", () => {
    for (const [armature, size] of [[nymph, "14"], [nymph, "16"], [hexTube, "10mm"]] as const) {
      const geometry = buildArmature(armature, size);
      const placed = place(armature === hexTube ? "tube_bead" : LIBRARY_BEAD, 0, geometry);
      const long = Math.abs(placed.slide.from_mm - placed.slide.to_mm);
      let before = beadFrameAt(geometry, placed, 0);
      for (let i = 1; i <= 2000; i++) {
        const now = beadFrameAt(geometry, placed, i / 2000);
        expect(norm(sub(now.position, before.position)), `${size}, ${i}/2000`).toBeLessThan((1.2 * long) / 2000);
        for (const axis of ["tangent", "normal", "binormal"] as const) {
          expect(norm(now[axis])).toBeCloseTo(1, 12);
          expect(norm(sub(now[axis], before[axis])), `${size}, ${i}/2000, ${axis}`).toBeLessThan(0.01);
        }
        const [t, n, b] = [now.tangent, now.normal, now.binormal];
        expect(dot(t, n)).toBeCloseTo(0, 12);
        cross(t, n).forEach((v, k) => expect(v).toBeCloseTo(b[k]!, 12));
        before = now;
      }
    }
  });

  it("where a bend turns back inside the bead's own length, no line joins its rims, and it goes by its centre", () => {
    // A gap a fifth of the bead's length: the bead's ends would be on the shank and on the point at once.
    const tight = buildArmature(nymph14With({ gap_mm: 0.5 }), "14");
    const placed = place(LIBRARY_BEAD, 0, tight);
    const path = tight.paths[placed.seat.path]!;
    const { from_mm, to_mm } = placed.slide;
    let byCentre = 0;
    for (let i = 0; i <= 400; i++) {
      const frame = beadFrameAt(tight, placed, i / 400);
      const s_mm = from_mm + (to_mm - from_mm) * (i / 400);
      for (const v of [...frame.position, ...frame.tangent, ...frame.normal]) expect(Number.isFinite(v)).toBe(true);
      // On the bend itself, where the path's own frame and the bead's agree though the armature is anything but straight.
      if (s_mm > tight.tyingZone.start_mm + tight.tyingZone.length_mm && s_mm < tight.tyingZone.start_mm + tight.tyingZone.length_mm + 0.7) {
        expect(frame).toEqual(frameAt(path, s_mm));
        byCentre++;
      }
    }
    expect(byCentre).toBeGreaterThan(5);
  });

  it("on a tube it comes over the front end, from one bead's width in front of it, facing as it will sit: so the countersink leads", () => {
    for (const [armature, size] of [[hexTube, "10mm"], [plasticTube, "25mm"]] as const) {
      const geometry = buildArmature(armature, size);
      const placed = place("tube_bead", 0.2, geometry);
      expect(placed.slide).toEqual({ from_mm: -5, to_mm: placed.seat.s_mm });
      const start = beadFrameAt(geometry, placed, 0);
      expect(start.position).toEqual([-5, 0, 0]);
      expect(Math.max(...placedAt(placed.geometry.mesh, start).map(([x]) => x))).toBeLessThan(-2.5);
      expect(beadFrameAt(geometry, placed, 1)).toEqual(placed.seat.frame);
      for (const heading of headings(geometry, placed)) expect(heading).toBeCloseTo(1, 12);
    }
  });

  const singles = cases.filter(({ hook }) => hook.points === 1).map(({ name, hook, size }) => ({ name, hook, size }));
  it.each(singles)("$name: by the rule of X4, the bore clears the bare hook at every place on the way, the bend too", ({ hook, size }) => {
    // A bead whose bore is a hundredth of a millimetre wider than the thickest the hook gets between the point and station 0.2.
    const geometry = buildArmature(hook, size);
    const dims = hook.sizes[size]!;
    const thickest = Math.max(dims.wire_mm, dims.shankDia_mm ?? dims.wire_mm);
    const fitting = withBeads({ fitting: { od_mm: 3, bore_mm: thickest + 0.01, boreStyle: "plain" } });
    const placed = place("fitting", 0.2, geometry, undefined, fitting);
    const path = geometry.paths[placed.seat.path]!;
    const h = placed.geometry.length_mm / 2;
    let onHook = 0;
    for (let i = 0; i <= 300; i++) {
      const centre_mm = placed.slide.from_mm + ((placed.slide.to_mm - placed.slide.from_mm) * i) / 300;
      for (let k = 0; k <= 20; k++) {
        const s_mm = centre_mm - h + (2 * h * k) / 20;
        // Off the point there is no hook under the bead.
        if (s_mm > path.length_mm) continue;
        onHook++;
        expect(radiusAlongPath(path, s_mm)).toBeLessThan(placed.geometry.bore_mm / 2);
      }
    }
    expect(onHook).toBeGreaterThan(4000);
  });
});

describe("the surface after a bead", () => {
  const surface = (profile: RadiusProfile) => ({ radii: Array.from(profile.radii_mm), corners: Array.from(profile.cornerRadii_mm) });

  it.each([
    { name: "the library's bead at station 0 of the size 14 hook", id: LIBRARY_BEAD, armature: nymph as Armature, size: "14", station: 0 },
    { name: "a plain bead at station 0.4 of the size 14 hook", id: "plain_3_0", armature: nymph as Armature, size: "14", station: 0.4 },
    { name: "a wide bead at station 0.2 of the hex tube", id: "tube_bead", armature: hexTube as Armature, size: "10mm", station: 0.2 },
    { name: "a wide bead at station 0.5 of the round tube", id: "tube_bead", armature: plasticTube as Armature, size: "25mm", station: 0.5 },
  ])("$name: inside its span the larger of what was there and the sphere, outside it what was there", ({ id, armature, size, station }) => {
    const geometry = buildArmature(armature, size);
    const under = bareRadiusProfile(geometry);
    const before = surface(under);
    const { over, span } = place(id, station, geometry, under);
    const o = outlineOf(sizesOf(id));
    const length = geometry.tyingZone.length_mm;
    expect(over.radii_mm).toHaveLength(PROFILE_SAMPLES);
    expect(over.cornerRadii_mm).toHaveLength(PROFILE_SAMPLES);
    let inside = 0;
    for (let i = 0; i <= last; i++) {
      const at = i / last;
      if (at >= span.from && at <= span.to) {
        inside++;
        const x = at * length - (station * length + o.h);
        const sphere = Math.sqrt(o.R * o.R - x * x);
        expect(over.radii_mm[i]!).toBeCloseTo(Math.max(before.radii[i]!, sphere), 12);
        // Round, on a hex tube too: the corners are rounded all the way.
        expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
        // The bore clears the surface, and the sphere is nowhere thinner than its rims.
        expect(over.radii_mm[i]!).toBeGreaterThan(before.radii[i]!);
        expect(over.radii_mm[i]!).toBeGreaterThan(o.b - 1e-9);
      } else {
        expect(over.radii_mm[i]).toBe(before.radii[i]);
        expect(over.cornerRadii_mm[i]).toBe(before.corners[i]);
      }
    }
    // As many samples as the span holds, and the sphere's full radius is reached near its centre.
    expect(inside).toBe(Math.floor(span.to * last) - Math.ceil(span.from * last) + 1);
    expect(Math.max(...over.radii_mm)).toBeGreaterThan(o.R - 1e-3);
    expect(Math.max(...over.radii_mm)).toBeLessThanOrEqual(o.R);
    // `under` is not written to, and `over` is a new profile.
    expect(surface(under)).toEqual(before);
    expect(over).not.toBe(under);
    expect(over.radii_mm).not.toBe(under.radii_mm);
    expect(over.cornerRadii_mm).not.toBe(under.cornerRadii_mm);
  });

  it("a bare hex tube stays a sharp hexagon either side of the bead and is round under it", () => {
    const tube = buildArmature(hexTube, "10mm");
    const { over, span } = place("tube_bead", 0.2, tube);
    for (let i = 0; i <= last; i++) {
      const inside = i / last >= span.from && i / last <= span.to;
      expect(over.cornerRadii_mm[i]).toBe(inside ? over.radii_mm[i] : 0);
      if (!inside) expect(over.radii_mm[i]).toBe(1.5);
    }
  });

  it("keeps the thread that was there, where the bead does not cover it", () => {
    // Thread on the rear half of the hook, then the bead in front of it.
    const thread = threadWrap({ material: "thread_8_0_black", from: 0.5, to: 0.9, layers: 2 }, g, bareRadiusProfile(g), 0, materials);
    const { over, span } = place(LIBRARY_BEAD, 0, g, thread.over);
    for (let i = 0; i <= last; i++) if (i / last > span.to) expect(over.radii_mm[i]).toBe(thread.over.radii_mm[i]);
    expect(over.radii_mm[Math.round(0.7 * last)]).toBeCloseTo(0.24 + 2 * 0.03, 12);
  });

  it("has as many samples as the surface it was given", () => {
    for (const count of [2, 64, 100, 1000]) {
      const { over } = place(LIBRARY_BEAD, 0.3, g, bareRadiusProfile(g, count));
      expect(over.radii_mm).toHaveLength(count);
      expect(over.cornerRadii_mm).toHaveLength(count);
    }
  });
});

describe("the bead's keep-out", () => {
  it("at station 0 of the size 14 hook: nothing in front, and sample 55 behind, the first the bead did not write", () => {
    const { keepOut, span, over } = place(LIBRARY_BEAD);
    expect(keepOut).toEqual({ front: null, rear: 55 / 255 });
    expect(54 / 255).toBeLessThanOrEqual(span.to);
    expect(55 / 255).toBeGreaterThan(span.to);
    expect(over.radii_mm[54]!).toBeGreaterThan(0.55);
    expect(over.radii_mm[55]).toBe(0.24);
  });

  it("in the middle of the zone: the last sample in front of it and the first behind it that it did not write", () => {
    const { keepOut, span, over } = place(LIBRARY_BEAD, 0.3);
    expect(keepOut).toEqual({ front: 76 / 255, rear: 132 / 255 });
    // The gap between a rim and its edge is less than one sample.
    expect(span.from - keepOut.front!).toBeLessThan(1 / last);
    expect(keepOut.rear! - span.to).toBeLessThan(1 / last);
    for (let i = 0; i <= last; i++) expect(over.radii_mm[i]! > 0.24).toBe(i > 76 && i < 132);
  });

  it("a sample exactly on a rim is inside the span, so the edge is the sample before it", () => {
    const { keepOut, over, span } = place(LIBRARY_BEAD, 60 / 255);
    expect(span.from).toBe(60 / 255);
    expect(keepOut.front).toBe(59 / 255);
    // On the rim the sphere is as wide as the bore.
    expect(over.radii_mm[60]!).toBeCloseTo(0.55, 9);
    expect(over.radii_mm[59]).toBe(0.24);
  });

  it("reaching the rear end of the zone: nothing behind", () => {
    const length = place(LIBRARY_BEAD).geometry.length_mm;
    const { keepOut, span, over } = place(LIBRARY_BEAD, 1 - length / zone_mm);
    expect(span.to).toBeCloseTo(1, 12);
    expect(span.to).toBeLessThanOrEqual(1);
    expect(keepOut.rear).toBeNull();
    expect(keepOut.front).toBe(Math.floor((1 - length / zone_mm) * last) / last);
    expect(over.radii_mm[last]!).toBeGreaterThan(0.24);
  });

  it("is in the samples of the surface it was given", () => {
    const { keepOut } = place(LIBRARY_BEAD, 0.3, g, bareRadiusProfile(g, 101));
    // 0.3 is sample 30 of 101, on the front rim, and the rear rim is at 0.5145.
    expect(keepOut).toEqual({ front: 29 / 100, rear: 52 / 100 });
  });

  it("a bead that lies between two samples keeps the stretch between them", () => {
    const { keepOut, over, span } = place(LIBRARY_BEAD, 0.3, g, bareRadiusProfile(g, 3));
    // Samples at 0, 0.5 and 1: the bead, from 0.3 to 0.5145, covers the middle one.
    expect(keepOut).toEqual({ front: 0, rear: 1 });
    expect(Array.from(over.radii_mm).map((r) => r > 0.24)).toEqual([false, true, false]);
    const short = place("rim_on_a_step", 0.55, g, bareRadiusProfile(g, 3));
    // A 1.73 mm bead from 0.55 to 0.70 covers none of them, and still keeps later steps from between the two it lies between.
    expect(short.span.to).toBeLessThan(1);
    expect(short.keepOut).toEqual({ front: 0.5, rear: 1 });
    expect(Array.from(short.over.radii_mm)).toEqual([0.24, 0.24, 0.24]);
    expect(span.from).toBe(0.3);
  });
});

describe("the room inside the bead", () => {
  it("the library's bead: the front rim and the start of the cone at the bore's radius, and the rear rim at the mouth's", () => {
    const o = outlineOf(sizesOf(LIBRARY_BEAD));
    const { bore, span } = place(LIBRARY_BEAD);
    expect(bore).toHaveLength(3);
    expect(bore.map(({ radius_mm }) => radius_mm)).toEqual([0.55, 0.55, o.rearR]);
    expect(o.rearR).toBeCloseTo(1.05, 12);
    expect(bore[0]!.station).toBe(0);
    // The cone starts 0.6 of the bead's length behind the front rim, and is 0.4 of it deep: 0.9867 mm.
    expect(bore[1]!.station).toBeCloseTo((o.h + o.coneX!) / zone_mm, 12);
    expect(bore[1]!.station).toBeCloseTo((0.6 * o.length) / zone_mm, 12);
    expect(bore[1]!.station).toBeCloseTo(0.1287, 4);
    expect(o.rearX - o.coneX!).toBeCloseTo(0.9867, 4);
    expect(bore[2]!.station).toBe(span.to);
    expect(bore[2]!.station).toBeCloseTo(0.2145, 4);
  });

  it.each(SHAPES)("$id: its points are the rims and the cone's inner edge of the outline, front to rear, and of the mesh as lathed", ({ id }) => {
    const o = outlineOf(sizesOf(id));
    const station = 0.25;
    const { bore, span, geometry, seat } = place(id, station);
    const expected =
      o.coneX === null
        ? [
            { at: 0, r: o.b },
            { at: o.length, r: o.b },
          ]
        : [
            { at: 0, r: o.b },
            { at: o.h + o.coneX, r: o.b },
            { at: o.length, r: o.rearR },
          ];
    expect(bore).toHaveLength(expected.length);
    expected.forEach(({ at, r }, k) => {
      expect(bore[k]!.station).toBeCloseTo(station + at / zone_mm, 12);
      expect(bore[k]!.radius_mm).toBeCloseTo(r, 12);
    });
    expect(bore[0]!.station).toBe(span.from);
    expect(bore[bore.length - 1]!.station).toBe(span.to);
    // Stations rise from the front rim to the rear rim, and the room never narrows toward the rear.
    for (let k = 1; k < bore.length; k++) {
      expect(bore[k]!.station).toBeGreaterThan(bore[k - 1]!.station);
      expect(bore[k]!.radius_mm).toBeGreaterThanOrEqual(bore[k - 1]!.radius_mm);
    }
    // Every vertex of the mesh that faces the axis, on the bore or on the cone, lies on the straight lines between these points.
    const centre = seat.frame.position[0];
    const roomAt = (x_mm: number): number => {
      const at = x_mm / zone_mm;
      for (let k = 1; k < bore.length; k++) {
        const [a, b] = [bore[k - 1]!, bore[k]!];
        if (at <= b.station + 1e-9) return a.radius_mm + ((b.radius_mm - a.radius_mm) * Math.max(0, at - a.station)) / (b.station - a.station);
      }
      return bore[bore.length - 1]!.radius_mm;
    };
    let inner = 0;
    for (let i = 0; i < geometry.mesh.vertexCount; i++) {
      const { x, r } = xr(geometry.mesh, i);
      // Nothing of the bead is inside that room.
      expect(r).toBeGreaterThan(roomAt(centre + x) - EPS);
      const normal = vec(geometry.mesh.normals, i);
      const p = vec(geometry.mesh.positions, i);
      if (normal[1] * p[1] + normal[2] * p[2] >= 0) continue;
      inner++;
      expect(Math.abs(r - roomAt(centre + x))).toBeLessThan(EPS);
    }
    // Two rings for the bore, and two for the cone if there is one.
    expect(inner).toBe((o.coneX === null ? 2 : 4) * BEAD_SEGMENTS);
  });

  it("no style is a plain bore, a slotted bead has a countersunk one's room, and a countersink no wider than the bore leaves a plain one", () => {
    expect(place("no_style_3_0").bore).toEqual(place("plain_3_0").bore);
    expect(place("plain_3_0").bore.map(({ radius_mm }) => radius_mm)).toEqual([0.55, 0.55]);
    expect(place("slotted_3_0").bore).toEqual(place(LIBRARY_BEAD).bore);
    expect(place("wide_bore_countersunk").bore).toEqual(place("wide_bore_plain").bore);
    expect(place("mouth_is_the_bore").bore).toEqual(place("mouth_is_the_bore_plain").bore);
    expect(place("mouth_is_the_bore").bore.map(({ radius_mm }) => radius_mm)).toEqual([0.7, 0.7]);
  });

  it("on a tube, and with its rear rim on station 1, the room runs between the rims as built", () => {
    const tube = buildArmature(plasticTube, "25mm");
    const o = outlineOf(sizesOf("tube_bead"));
    const onTube = place("tube_bead", 0.5, tube);
    expect(onTube.bore.map(({ radius_mm }) => radius_mm)).toEqual([1.6, 1.6, o.rearR]);
    expect(onTube.bore[1]!.station).toBeCloseTo(0.5 + (o.h + o.coneX!) / 25, 12);
    expect(onTube.bore[2]!.station).toBe(onTube.span.to);
    const flush = place("ulp_past_the_end", 1 - place("ulp_past_the_end").geometry.length_mm / zone_mm);
    expect(flush.span.to).toBe(1);
    expect(flush.bore[flush.bore.length - 1]).toEqual({ station: 1, radius_mm: 0.55 });
  });

  it("came after the bead's other results, and changes none of them", () => {
    // What a bead step made before it reported its room and then its slide: everything but `bore` and `slide`. golden.test.ts has the recorded fingerprints.
    const { bore, slide, ...rest } = place(LIBRARY_BEAD);
    expect(slide.to_mm).toBe(rest.seat.s_mm);
    expect(Object.keys(rest).sort()).toEqual(["geometry", "keepOut", "material", "over", "seat", "span"]);
    expect(rest.keepOut).toEqual({ front: null, rear: 55 / 255 });
    expect(bore[0]).toEqual({ station: 0, radius_mm: 0.55 });
  });
});

/* ------------------------------------------------------------------ */
/* Refusals                                                            */
/* ------------------------------------------------------------------ */

const NYMPH_14 = { model: "nymph_2xl_2xh", size: "14" } as const;
const beadStep = (material: string, station = 0, id = "bead"): BeadStep => ({ id, op: "bead", params: { material, station } });
const threadStep = (id: string, params: Partial<ThreadWrapStep["params"]>): ThreadWrapStep => ({ id, op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.5, to: 0.9, ...params } });

/** The outcomes of a pattern the schema's own checks accept, built on its armature. */
function outcomesOf(armature: { readonly model: string; readonly size: string }, steps: readonly Step[], armatures = library): readonly StepOutcome[] {
  const pattern = accepted(armature, steps, beads, armatures);
  return stackSteps(pattern, buildArmature(armatures[armature.model]!, armature.size), beads).steps;
}
const reasonOf = (outcome: StepOutcome | undefined): string => {
  if (outcome?.status !== "refused") throw new Error(`expected a refused step, got ${outcome?.status ?? "nothing"}`);
  return outcome.reason;
};
const builtBead = (outcome: StepOutcome | undefined): BeadResult => {
  if (outcome?.status !== "built" || outcome.kind !== "bead") throw new Error(`expected a built bead, got ${outcome?.status ?? "nothing"}`);
  return outcome.bead;
};

describe("X1: the material is missing or is not a bead", () => {
  it("builds the library's bead, in a pattern the schema's checks accept", () => {
    const [outcome] = outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD)]);
    expect(builtBead(outcome).material).toBe(LIBRARY_BEAD);
  });

  it("refuses a thread, which the schema's checks stop first, so it reaches the generator only when they are skipped", () => {
    const step = beadStep("thread_8_0_black");
    expect(checked(NYMPH_14, [step], beads).issues.map((issue) => issue.message)).toEqual(["bead cannot use a thread material; expected bead"]);
    expect(() => place("thread_8_0_black")).toThrow('bead places a bead, but "thread_8_0_black" is a material of kind "thread"');
    expect(reasonOf(stackSteps({ seed: 0, steps: [step] }, g, beads).steps[0])).toBe('bead places a bead, but "thread_8_0_black" is a material of kind "thread"');
  });

  it("refuses a material the library does not have, and a name every object has", () => {
    expect(() => place("no_such_bead")).toThrow('the step\'s material "no_such_bead" is not in the materials library');
    expect(() => place("toString")).toThrow('the step\'s material "toString" is not in the materials library');
    expect(() => place("constructor")).toThrow("is not in the materials library");
  });
});

describe("X2: a size is not a positive finite number, or the bore is as wide as the bead", () => {
  const sized = (sizes: Record<string, unknown>): MaterialLibrary => ({ ...materials, odd: { ...(materials[LIBRARY_BEAD] as object), ...sizes } }) as unknown as MaterialLibrary;

  it("builds 3.0 / 1.1", () => {
    expect(builtBead(outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD)])[0]).geometry).toMatchObject({ od_mm: 3.0, bore_mm: 1.1 });
  });

  it("refuses a made-up bead 1.0 / 1.0, which the schema's checks accept", () => {
    expect(reasonOf(outcomesOf(NYMPH_14, [beadStep("no_wall")])[0])).toBe('"no_wall"\'s bore_mm (1) must be smaller than its od_mm (1), or the bead has no wall');
    expect(reasonOf(outcomesOf(NYMPH_14, [beadStep("inside_out")])[0])).toBe('"inside_out"\'s bore_mm (2) must be smaller than its od_mm (1), or the bead has no wall');
  });

  it.each([0, -1, Number.NaN, Infinity, "3", null, undefined])("refuses a size of %s, which reaches it only unparsed", (value) => {
    expect(() => place("odd", 0, g, undefined, sized({ od_mm: value }))).toThrow(/^"odd"'s od_mm must be a number more than 0, got /);
    expect(() => place("odd", 0, g, undefined, sized({ bore_mm: value }))).toThrow(/^"odd"'s bore_mm must be a number more than 0, got /);
  });

  it("refuses a bore style the schema does not have, and builds the three it has", () => {
    expect(() => place("odd", 0, g, undefined, sized({ boreStyle: "square" }))).toThrow('"odd"\'s boreStyle is "plain", "countersunk" or "slotted", got "square"');
    for (const boreStyle of ["plain", "countersunk", "slotted", undefined]) expect(place("odd", 0, g, undefined, sized({ boreStyle })).material).toBe("odd");
  });
});

describe("X3: the bead does not fit in the tying zone", () => {
  it("builds at station 0 on the size 14 hook", () => {
    expect(builtBead(outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD, 0)])[0]).span.from).toBe(0);
  });

  it("refuses station 0.9, which the schema's checks accept", () => {
    expect(reasonOf(outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD, 0.9)])[0])).toBe(
      "the bead does not fit in the tying zone: it is 2.46674 mm long, so with its front rim at station 0.9 its rear rim would be at station 1.1145, past station 1",
    );
  });

  it("builds with its rear rim on station 1, and is refused a hundredth of a millimetre further back", () => {
    const length = place(LIBRARY_BEAD).geometry.length_mm;
    const flush = 1 - length / zone_mm;
    expect(place(LIBRARY_BEAD, flush).span.to).toBeLessThanOrEqual(1);
    expect(() => place(LIBRARY_BEAD, flush + 0.01 / zone_mm)).toThrow("does not fit in the tying zone");
    // A plain bead is longer, so it is refused where the countersunk one still fits.
    expect(() => place("plain_3_0", flush)).toThrow("does not fit in the tying zone");
    expect(() => place(LIBRARY_BEAD, 1)).toThrow("does not fit in the tying zone");
  });

  /** The station that puts a bead's rear rim on station 1, as a pattern's author would work it out. */
  const flushOf = (id: string): number => 1 - place(id).geometry.length_mm / zone_mm;

  it("a rear rim that rounding puts an ulp past station 1 is on it: the bead is built, with its span ending on station 1 exactly", () => {
    const flush = flushOf("ulp_past_the_end");
    // The premise: in floating point the rear rim lands past the zone's end.
    expect(flush * zone_mm + place("ulp_past_the_end").geometry.length_mm).toBeGreaterThan(zone_mm);
    const placed = place("ulp_past_the_end", flush);
    expect(placed.span.to).toBe(1);
    expect(placed.keepOut.rear).toBeNull();
    // It writes the last sample, with the bore's radius at its rim.
    expect(placed.over.radii_mm[last]!).toBeCloseTo(0.55, 9);
  });

  it("a rear rim that rounding leaves an ulp short of station 1 is on it too, so a later thread to station 1 meets both beads alike", () => {
    const flush = flushOf("ulp_short_of_the_end");
    // The premise: here the sum lands short of the zone's end, by its last bit.
    const rear = (flush * zone_mm + place("ulp_short_of_the_end").geometry.length_mm) / zone_mm;
    expect(rear).toBeLessThan(1);
    expect(rear).toBeGreaterThan(1 - 1e-15);
    const placed = place("ulp_short_of_the_end", flush);
    expect(placed.span.to).toBe(1);
    expect(placed.keepOut.rear).toBeNull();
    expect(placed.over.radii_mm[last]!).toBeCloseTo(0.55, 9);
    // After either bead, a thread to station 1 has that end moved to the bead's front edge, and is built.
    for (const id of ["ulp_short_of_the_end", "ulp_past_the_end"]) {
      const station = flushOf(id);
      const [first, second] = outcomesOf(NYMPH_14, [beadStep(id, station), threadStep("base", { from: 0.2, to: 1 })]);
      const front = builtBead(first).keepOut.front;
      expect(front, id).toBe(Math.floor(station * last) / last);
      if (second?.status !== "built" || second.kind !== "thread") throw new Error(`${id}: expected a built thread, got ${second?.status ?? "nothing"}`);
      expect(second.seated, id).toEqual([{ field: "to", asked: 1, at: front, against: "bead", by: "bead" }]);
    }
  });

  it("the tolerance is for rounding only: a millionth of a millimetre past station 1 is refused, and a millionth short of it keeps its rear edge", () => {
    const length = place(LIBRARY_BEAD).geometry.length_mm;
    expect(() => place(LIBRARY_BEAD, 1 - (length - 1e-6) / zone_mm)).toThrow("past station 1");
    const short = place(LIBRARY_BEAD, 1 - (length + 1e-6) / zone_mm);
    expect(short.span.to).toBeLessThan(1);
    expect(short.span.to).toBeGreaterThan(1 - 1e-6);
    // The last sample is behind its rear rim, so the bead does not write it.
    expect(short.keepOut.rear).toBe(1);
    expect(short.over.radii_mm[last]).toBe(0.24);
  });

  it.each([-0.1, 1.5, Number.NaN, "0.2", undefined])("refuses station %s, which reaches it only unparsed", (station) => {
    expect(() => bead({ material: LIBRARY_BEAD, station } as unknown as BeadParams, g, bareRadiusProfile(g), 0, beads)).toThrow(/^station is a station from 0 to 1, got /);
  });
});

describe("X5: the hook has more than one point", () => {
  it("builds a 4.0 / 2.0 bead on a single hook", () => {
    expect(builtBead(outcomesOf(NYMPH_14, [beadStep("big_4_0")])[0]).geometry.od_mm).toBe(4);
  });

  it("refuses the same bead on the library's double, which the schema's checks pass with a warning", () => {
    const double = { model: "double_salmon", size: "8" };
    expect(checked(double, [beadStep("big_4_0")], beads).issues).toEqual([{ level: "warning", path: "steps.0", message: "a bead cannot pass the bends of a double or treble hook" }]);
    expect(reasonOf(outcomesOf(double, [beadStep("big_4_0")])[0])).toBe(
      "a bead goes on over a hook's point and round its bend, and this hook has 2 points: it cannot pass the bends of a double or treble",
    );
  });

  it("refuses it on a treble, and on every double and treble the tests have", () => {
    const branched = cases.filter(({ hook }) => hook.points > 1);
    expect(branched.length).toBeGreaterThanOrEqual(6);
    for (const { hook, size } of branched) {
      const geometry = buildArmature(hook, size);
      expect(() => place("tube_bead", 0, geometry)).toThrow(`this hook has ${hook.points} points`);
    }
  });

  it("is checked before X4: a bore too narrow for the double's shank is still told about the points", () => {
    // The library's bead has a 1.1 mm bore, and the double's shank is 1.7 mm across.
    const double = buildArmature(library.double_salmon!, "8");
    expect(() => place(LIBRARY_BEAD, 0, double)).toThrow("this hook has 2 points");
  });

  it("does not stop a bead on a tube, which has no point to pass", () => {
    expect(place("tube_bead", 0, buildArmature(plasticTube, "15mm")).material).toBe("tube_bead");
  });
});

describe("X4: the bore does not clear what the bead must pass over", () => {
  it("builds the library's bead on the nymph hook", () => {
    expect(builtBead(outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD)])[0]).material).toBe(LIBRARY_BEAD);
  });

  it("refuses it on a made-up hook whose wire is thicker than its shank: the schema's checks compare the bore with the shank alone", () => {
    // A 0.48 mm shank on 1.2 mm wire: the bead would sit on the shank, and cannot get round the bend to it.
    const armatures = withArmatures({ thick_wire: nymph14With({ wire_mm: 1.2, shankDia_mm: 0.48, eyeOD_mm: 3.2 }) });
    const outcome = outcomesOf({ model: "thick_wire", size: "14" }, [beadStep(LIBRARY_BEAD)], armatures)[0];
    expect(reasonOf(outcome)).toBe(
      '"tungsten_bead_copper_3_0"\'s bore_mm (1.1) does not clear the bare hook: on the bead\'s way on, over the point and round the bend to station 0, the hook is up to 1.2 mm across',
    );
  });

  it("builds on a shank thicker than its wire, where the bead stops at the shoulder it does not pass", () => {
    // A 1.6 mm shank on 0.8 mm wire, and a 1.7 mm bore. The eye's wire, in front of station 0, is not on its way.
    const thick = cases.find(({ name }) => name === "thick_shank_down size 6")!;
    expect(place("shoulder_bead", 0, buildArmature(thick.hook, thick.size)).span.from).toBe(0);
    // And a 0.7 mm bore clears a 0.5 mm shank, but not the 0.8 mm wire of the bend it must come round.
    const thin = cases.find(({ name }) => name === "thin_shank_straight size 6")!;
    expect(() => place("between_shank_and_wire", 0.2, buildArmature(thin.hook, thin.size))).toThrow("the hook is up to 0.8 mm across");
  });

  it("refuses the library's bead after 12 layers of thread behind its seat, and builds it after 10", () => {
    // Thread from 0.5 to 0.9 stands between the bend and the bead's seat. Ten layers reach 0.54 mm from the axis, inside the 0.55 mm of half the bore.
    const after = (layers: number) => outcomesOf(NYMPH_14, [threadStep("base", { layers }), beadStep(LIBRARY_BEAD)])[1];
    expect(builtBead(after(10)).span.from).toBe(0);
    expect(reasonOf(after(11))).toContain("does not clear what is already on the hook");
    expect(reasonOf(after(12))).toBe(
      '"tungsten_bead_copper_3_0"\'s bore_mm (1.1) does not clear what is already on the hook: from station 0 to station 1, ' +
        "which the bead passes and covers, the surface reaches 0.6 mm from the axis, at station 0.498039, and half the bore is 0.55 mm",
    );
  });

  it("refuses a second bead at station 0: the first is in its way, and there is no other rule for two beads in one place", () => {
    const pattern = accepted(NYMPH_14, [beadStep(LIBRARY_BEAD), beadStep(LIBRARY_BEAD, 0, "bead2")], beads);
    const { steps, surface, keepOuts } = stackSteps(pattern, g, beads);
    const first = builtBead(steps[0]);
    const reason = reasonOf(steps[1]);
    expect(reason).toContain("does not clear what is already on the hook");
    expect(reason).toContain("the surface reaches 1.5 mm from the axis");
    // The refused bead leaves the surface and the keep-outs as the first one left them.
    expect(surface).toBe(first.over);
    expect(keepOuts).toEqual([{ by: "bead", ...first.keepOut }]);
  });

  it("on a hook, a second bead builds behind the first and is refused in front of it, where the first is on its way", () => {
    const behind = outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD, 0), beadStep(LIBRARY_BEAD, 0.3, "bead2")]);
    expect(builtBead(behind[1]).span.from).toBe(0.3);
    const inFront = outcomesOf(NYMPH_14, [beadStep(LIBRARY_BEAD, 0.3), beadStep(LIBRARY_BEAD, 0, "bead2")]);
    expect(reasonOf(inFront[1])).toContain("does not clear what is already on the hook");
  });

  it("as a direct call, refuses a 0.4 mm bore on the 0.48 mm wire, which the schema's checks stop", () => {
    expect(checked(NYMPH_14, [beadStep("tight_bore")], beads).issues.map((issue) => issue.message)).toEqual(["bead bore 0.4 mm will not slide over the hook (0.48 mm)"]);
    expect(() => place("tight_bore")).toThrow(
      '"tight_bore"\'s bore_mm (0.4) does not clear the bare hook: on the bead\'s way on, over the point and round the bend to station 0, the hook is up to 0.48 mm across',
    );
  });

  it("a bore exactly as wide as the wire is refused: it must be wider", () => {
    const exact = withBeads({ exact: { od_mm: 3.0, bore_mm: 0.48 }, just_over: { od_mm: 3.0, bore_mm: 0.4801 } });
    expect(() => place("exact", 0, g, undefined, exact)).toThrow("does not clear the bare hook");
    expect(place("just_over", 0, g, undefined, exact).material).toBe("just_over");
  });

  it("a surface exactly as high as half the bore is refused: the bore must be wider", () => {
    const level = (radius: number): RadiusProfile => ({ radii_mm: new Float64Array(PROFILE_SAMPLES).fill(radius), cornerRadii_mm: new Float64Array(PROFILE_SAMPLES).fill(radius) });
    expect(() => place(LIBRARY_BEAD, 0, g, level(1.1 / 2))).toThrow("the surface reaches 0.55 mm from the axis, at station 0, and half the bore is 0.55 mm");
    expect(place(LIBRARY_BEAD, 0, g, level(0.5499)).over.radii_mm[0]!).toBeCloseTo(0.55, 9);
  });

  it("the surface runs straight between its samples, so a rise that ends one sample from the bead's rim still reaches under it", () => {
    // On the hook, something 3 mm high ends at sample 76, just in front of a bead whose front rim is at station 0.3,
    // half way to sample 77: the surface there is half way down the slope.
    const under = bareRadiusProfile(g);
    for (let i = 60; i <= 76; i++) under.radii_mm[i] = under.cornerRadii_mm[i] = 3;
    expect(() => place(LIBRARY_BEAD, 0.3, g, under)).toThrow(
      "from station 0.3 to station 1, which the bead passes and covers, the surface reaches 1.62 mm from the axis, at station 0.3, and half the bore is 0.55 mm",
    );
    // With its front rim on sample 77, at the foot of the slope, the bead builds.
    expect(place(LIBRARY_BEAD, 77 / 255, g, under).keepOut.front).toBe(76 / 255);
    // On a tube it is the rear rim that is the far one: the same rise just behind it is in the way too.
    const tube = buildArmature(plasticTube, "25mm");
    const behind = bareRadiusProfile(tube);
    const rim = place("tube_bead", 0.5, tube).span.to;
    const next = Math.ceil(rim * last);
    for (let i = next; i <= next + 10; i++) behind.radii_mm[i] = behind.cornerRadii_mm[i] = 4;
    expect(() => place("tube_bead", 0.5, tube, behind)).toThrow(/^"tube_bead"'s bore_mm \(3\.2\) does not clear what is already on the tube: from station 0 to station 0\.648252, .* at station 0\.648252, /);
    // A sample further back, the bead's rear rim is at the foot of the slope, and it builds.
    const further = bareRadiusProfile(tube);
    for (let i = next + 1; i <= next + 10; i++) further.radii_mm[i] = further.cornerRadii_mm[i] = 4;
    expect(place("tube_bead", 0.5, tube, further).keepOut.rear).toBe(next / last);
  });

  it("on a hook everything from the bead's seat back to station 1 is on its way, a rise just short of station 1 too", () => {
    const under = bareRadiusProfile(g);
    for (let i = 250; i <= 253; i++) under.radii_mm[i] = under.cornerRadii_mm[i] = 0.6;
    expect(() => place(LIBRARY_BEAD, 0, g, under)).toThrow("the surface reaches 0.6 mm from the axis, at station 0.980392, and half the bore is 0.55 mm");
    // The same rise in front of the bead's seat is not on its way.
    const inFront = bareRadiusProfile(g);
    for (let i = 2; i <= 5; i++) inFront.radii_mm[i] = inFront.cornerRadii_mm[i] = 0.6;
    expect(place(LIBRARY_BEAD, 0.5, g, inFront).span.from).toBe(0.5);
  });

  it("a rise one sample wide stops the bead on the first sample it covers and on the last it passes, on a hook and on a tube", () => {
    /** The bare surface with one sample raised to `radius`. */
    const spike = (geometry: ArmatureGeometry, i: number, radius: number): RadiusProfile => {
      const under = bareRadiusProfile(geometry);
      under.radii_mm[i] = under.cornerRadii_mm[i] = radius;
      return under;
    };
    // On the hook, with the front rim at station 0.3, between samples 76 and 77: sample 77 is the first the bead covers.
    // Half way down the slope from it, at the rim itself, the surface is still inside the bore.
    expect(() => place(LIBRARY_BEAD, 0.3, g, spike(g, 77, 0.6))).toThrow("the surface reaches 0.6 mm from the axis, at station 0.301961, and half the bore is 0.55 mm");
    // With the front rim on sample 0, sample 1 is the first behind it.
    expect(() => place(LIBRARY_BEAD, 0, g, spike(g, 1, 0.6))).toThrow("the surface reaches 0.6 mm from the axis, at station 0.00392157");
    // The bead passes everything back to station 1: the last sample but one, and the last.
    expect(() => place(LIBRARY_BEAD, 0, g, spike(g, last - 1, 0.6))).toThrow("the surface reaches 0.6 mm from the axis, at station 0.996078");
    expect(() => place(LIBRARY_BEAD, 0, g, spike(g, last, 0.6))).toThrow("the surface reaches 0.6 mm from the axis, at station 1,");
    // On a tube it passes everything from station 0: sample 1 is the first behind the front end.
    const tube = buildArmature(plasticTube, "25mm");
    expect(() => place("tube_bead", 0.5, tube, spike(tube, 1, 1.62))).toThrow("the surface reaches 1.62 mm from the axis, at station 0.00392157, and half the bore is 1.6 mm");
    // And its rear rim, at station 0.648252, lies between samples 165 and 166: sample 165 is the last it covers.
    // At the rim itself the slope down from it is inside the bore again.
    const rim = place("tube_bead", 0.5, tube).span.to;
    expect(Math.floor(rim * last)).toBe(165);
    expect(() => place("tube_bead", 0.5, tube, spike(tube, 165, 1.62))).toThrow("the surface reaches 1.62 mm from the axis, at station 0.647059, and half the bore is 1.6 mm");
    // One sample further back is behind the bead, and not in its way.
    expect(place("tube_bead", 0.5, tube, spike(tube, 167, 1.62)).span.from).toBe(0.5);
  });

  it("on a tube the bead comes over the front end: thread in front of its seat is in its way, and thread behind it is not", () => {
    const tube = { model: "tube_plastic_3mm", size: "25mm" };
    const red = (from: number, to: number, layers: number) => threadStep("base", { material: "thread_8_0_red", from, to, layers });
    // The tube is 3 mm across and the bore 3.2 mm: three layers of thread, 1.59 mm from the axis, pass, and four do not.
    expect(builtBead(outcomesOf(tube, [red(0.1, 0.3, 3), beadStep("tube_bead", 0.5)])[1]).span.from).toBe(0.5);
    expect(reasonOf(outcomesOf(tube, [red(0.1, 0.3, 4), beadStep("tube_bead", 0.5)])[1])).toBe(
      '"tube_bead"\'s bore_mm (3.2) does not clear what is already on the tube: from station 0 to station 0.648252, ' +
        "which the bead passes and covers, the surface reaches 1.62 mm from the axis, at station 0.0980392, and half the bore is 1.6 mm",
    );
    expect(builtBead(outcomesOf(tube, [red(0.8, 1, 12), beadStep("tube_bead", 0.5)])[1]).span.from).toBe(0.5);
    // Two beads on a tube: the second builds in front of the first, and is refused behind it.
    expect(builtBead(outcomesOf(tube, [beadStep("tube_bead", 0.5), beadStep("tube_bead", 0.1, "bead2")])[1]).span.from).toBe(0.1);
    expect(reasonOf(outcomesOf(tube, [beadStep("tube_bead", 0.5), beadStep("tube_bead", 0.8, "bead2")])[1])).toContain("does not clear what is already on the tube");
  });

  it("on a tube, refuses a bore no wider than the tube, and on a hex tube one that clears the flats but not the corners", () => {
    const round = buildArmature(plasticTube, "25mm");
    expect(() => place(LIBRARY_BEAD, 0.5, round)).toThrow(
      '"tungsten_bead_copper_3_0"\'s bore_mm (1.1) does not clear the bare tube: on the bead\'s way on, over the front end to station 0.59867, the tube is up to 3 mm across',
    );
    const hex = buildArmature(hexTube, "10mm");
    expect(() => place("between_flats_and_corners", 0.2, hex)).toThrow("the tube is up to 3 mm across");
    expect(place("tube_bead", 0.2, hex).material).toBe("tube_bead");
  });
});

describe("a surface that is not one", () => {
  it("is refused, and the bare armature's is built on", () => {
    const profile = (radii: number[], corners: number[] = radii): RadiusProfile => ({ radii_mm: Float64Array.from(radii), cornerRadii_mm: Float64Array.from(corners) });
    expect(() => place(LIBRARY_BEAD, 0, g, profile([0.24]))).toThrow("a profile needs at least 2 samples, got 1");
    expect(() => place(LIBRARY_BEAD, 0, g, profile([0.24, 0.24], [0.24]))).toThrow("a profile needs as many corner radii as radii, got 1 and 2");
    expect(() => place(LIBRARY_BEAD, 0, g, profile([0.24, Number.NaN]))).toThrow("a profile's radii are numbers; sample 1 has radius NaN and corner radius NaN");
    // A corner radius that is not a number is refused on its own, with its radius a good one.
    expect(() => place(LIBRARY_BEAD, 0, g, profile([0.24, 0.24, 0.24], [0.24, 0.24, Number.NaN]))).toThrow("a profile's radii are numbers; sample 2 has radius 0.24 and corner radius NaN");
    expect(() => place(LIBRARY_BEAD, 0, g, profile([0.24, 0.24], [Number.POSITIVE_INFINITY, 0.24]))).toThrow("a profile's radii are numbers; sample 0 has radius 0.24 and corner radius Infinity");
    expect(place(LIBRARY_BEAD, 0, g, profile([0.24, 0.24])).over.radii_mm).toHaveLength(2);
  });
});

describe("the seed", () => {
  it("is not used: a bead is the same whatever the seed", () => {
    const one = bead({ material: LIBRARY_BEAD, station: 0.1 }, g, bareRadiusProfile(g), 0, beads);
    const other = bead({ material: LIBRARY_BEAD, station: 0.1 }, g, bareRadiusProfile(g), 4127, beads);
    expect(other).toEqual(one);
  });
});
