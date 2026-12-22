/**
 * Fingerprints of everything the package makes for each test armature: every
 * buffer, every number and every name, byte for byte, with one exception below. The other tests say what
 * the output must be like. This one says it has not changed since it was
 * recorded, not even in the sign of a zero, which is what "the same
 * input gives identical buffers" has to mean across refactors, Node versions
 * and machines. The values below were recorded on Node 22 at a time when CI
 * ran Node 26, so a pass there was two engine versions agreeing on every bit.
 *
 * One part is checked elsewhere: the bare profile's corner radii, which came
 * after these fingerprints were recorded, are checked by value in
 * tube.test.ts and centerline.test.ts, so the armature fingerprints below
 * stayed as they were.
 *
 * After the armatures come the thread, on the bare armature and on surfaces
 * that change along it, the bead, the thread as the step runner builds it
 * behind a bead and behind a coil of wire, the coil itself, on the bare
 * armature and as the runner slides it into a bead, the body shells, on the
 * bare armature and as the runner builds them over the coil and up to the
 * bead, and the fibers: a tail with the turns that pin it, and the fibers
 * wound on a body, as the runner builds them with their steps' own seeds.
 *
 * If a change to the output is intended, run the tests and paste the values
 * they report over the ones below, in the same commit as the change.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Armature } from "@hnyta/schema";
import {
  armatureMesh,
  bareRadiusProfile,
  bead,
  buildArmature,
  fiberWrap,
  herlWrap,
  PROFILE_SAMPLES,
  samplePath,
  stackSteps,
  tailTieIn,
  threadWrap,
  wireWrap,
  type ArmatureGeometry,
  type BeadResult,
  type FiberBundle,
  type FiberWrapParams,
  type RadiusProfile,
  type ShellResult,
  type TailResult,
  type TailTieInParams,
  type ThreadWrapParams,
  type ThreadWrapResult,
  type WireWrapParams,
  type WireWrapResult,
} from "../src/index";
import { armatureCases, beadCases, hexTube, library, materials, nymph, patterns, plasticTube, shellCases, tailCases, threadPatterns, wireCases, withBeads, wrapCases } from "./fixtures";

/** A fingerprint of a geometry and of everything the package makes from it: 16 hex digits over every byte, number and name. */
function fingerprint(g: ArmatureGeometry): string {
  const hash = createHash("sha256");
  // The names the output carries: what was built, its cross-section, and the kind and part of every segment.
  hash.update(JSON.stringify([g.kind, g.crossSection, g.paths.map((path) => path.segments.map((segment) => [segment.kind, segment.part]))]));
  const add = (array: Float64Array | Float32Array | Uint32Array) => hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));

  const mesh = armatureMesh(g);
  add(mesh.positions);
  add(mesh.normals);
  add(mesh.indices);
  for (const path of g.paths) {
    const samples = samplePath(path);
    for (const key of ["s_mm", "positions", "tangents", "normals", "binormals", "radii_mm", "segments"] as const) add(samples[key]);
    add(path.starts_mm);
    add(path.startNormals);
  }
  add(bareRadiusProfile(g).radii_mm);

  // Every number of the geometry itself, written out as doubles so that a zero's sign counts too.
  const numbers: number[] = [g.tyingZone.path, g.tyingZone.start_mm, g.tyingZone.length_mm, g.bareRadius_mm, g.paths.length, mesh.vertexCount];
  // Only a tube has a bore, so a hook's numbers are the ones recorded before there were tubes.
  if (g.kind === "tube") numbers.push(g.boreRadius_mm);
  for (const group of mesh.groups) numbers.push(group.path, group.start, group.count);
  for (const path of g.paths) {
    numbers.push(path.length_mm, path.parent ? path.parent.path : -1, path.parent ? path.parent.s_mm : -1);
    for (const [s_mm, r_mm] of path.radiusKnots) numbers.push(s_mm, r_mm);
    for (const segment of path.segments) {
      numbers.push(segment.length_mm);
      if (segment.kind === "line") numbers.push(...segment.start, ...segment.dir);
      else numbers.push(...segment.center, ...segment.u, ...segment.v, ...segment.axis, segment.radius_mm, segment.sweep_rad);
    }
  }
  add(Float64Array.from(numbers));
  return hash.digest("hex").slice(0, 16);
}

/** Recorded from the stage 1 code as it was merged, before doubles and trebles: one-point hooks drawn at wire_mm throughout. Stage 2 gives the same. */
const STAGE_1: Record<string, string> = {
  "nymph_2xl_2xh size 14": "2200966454de2c4c",
  "nymph_2xl_2xh size 16": "87cc7b4861f2c6ee",
  "sproat_up size 10": "9855ae0e48753f35",
  "sproat_up size 14": "bd6f2c388a41c63f",
  "limerick_straight size 10": "8c57bb1b5b4a01d2",
  "limerick_straight size 14": "7861a4ad83524d4c",
  "round_down_defaults size 10": "e84349b4824b152f",
  "round_down_defaults size 14": "6a865bf0d68797d6",
  "tight_limerick_up size 2": "78617057d2855964",
};

/** Recorded when stage 2 added them: doubles, trebles and shanks of their own thickness. */
const STAGE_2: Record<string, string> = {
  "double_salmon size 8": "02ec928b0d468e7a",
  "double_salmon size 10": "f002385e2648311c",
  "treble_salmon size 12": "c300e80b0f14ae6e",
  "treble_salmon size 14": "5c79806614bcb479",
  "thick_shank_down size 6": "224a4552430e10e3",
  "thin_shank_straight size 6": "bb6e7e47fc4c8fd0",
  "double_bare size 6": "b3ac1d6d4c472d7f",
  "double_flat size 4": "120866d6d9c16879",
  "treble_limerick_up size 8": "eea47501fa7dfb81",
};

/** Recorded when stage 3 added them: round and hexagonal tubes. */
const STAGE_3: Record<string, string> = {
  "tube_tungsten_hex size 6mm": "9746f4f467eab84d",
  "tube_tungsten_hex size 10mm": "f5f8e915ed19fec7",
  "tube_plastic_3mm size 15mm": "e38cef3d659b2b88",
  "tube_plastic_3mm size 25mm": "f34a18418be454d8",
  "brass_round_named size 12mm": "0be22b3dc705df5f",
  "aluminium_thin_wall size 20mm": "912a1b6b3ef674a6",
  "copper_hex_thin_flats size 8mm": "da9277a7c2a1b4fb",
  "brass_hex_long size 30mm": "8610c77a422eecaa",
  "brass_hex_long size 16mm": "68fb86bf744c1464",
};

const RECORDED: Record<string, string> = { ...STAGE_1, ...STAGE_2, ...STAGE_3 };

describe("recorded output", () => {
  it.each(armatureCases)("$name: every buffer and every number is bit for bit what was recorded", ({ name, armature, size }) => {
    expect(fingerprint(buildArmature(armature, size))).toBe(RECORDED[name]);
  });

  it("has a recorded fingerprint for every test armature, and none left over", () => {
    expect(Object.keys(RECORDED).sort()).toEqual(armatureCases.map(({ name }) => name).sort());
    // No hook entry was added or removed when tubes came. Their values are checked one by one above.
    expect(Object.keys(STAGE_1)).toHaveLength(9);
    expect(Object.keys(STAGE_2)).toHaveLength(9);
    // No two armatures share one: the fingerprint tells them all apart.
    expect(new Set(Object.values(RECORDED)).size).toBe(armatureCases.length);
  });

  it("notices a zero whose sign alone has changed, so such a change still differs from what was recorded", () => {
    const g = structuredClone(buildArmature(nymph, "14"));
    const before = fingerprint(g);
    expect(fingerprint(structuredClone(g))).toBe(before);
    const shank = g.paths[0]!.segments.find((segment) => segment.part === "shank");
    if (shank?.kind !== "line") throw new Error("the shank should be a line");
    expect(Object.is(shank.dir[2], 0)).toBe(true);
    (shank.dir as readonly number[] as number[])[2] = -0;
    expect(fingerprint(g)).not.toBe(before);
  });

  it("notices a part that is named differently, though nothing moved", () => {
    const g = structuredClone(buildArmature(nymph, "14"));
    const before = fingerprint(g);
    const shank = g.paths[0]!.segments.find((segment) => segment.part === "shank");
    if (!shank) throw new Error("a hook has a shank");
    (shank as { part: string }).part = "bend";
    expect(fingerprint(g)).not.toBe(before);
  });
});

/**
 * A fingerprint of a thread wrap: 16 hex digits over every buffer and count
 * it returns and its material's name. Its totalTurns came after these were
 * recorded and is left out, so they stay as they were; wrap.test.ts checks it.
 */
function wrapFingerprint(result: ThreadWrapResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(result.material));
  const add = (array: Float64Array | Float32Array | Uint32Array) => hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  const { geometry, over } = result;
  for (const array of [geometry.positions, geometry.normals, geometry.u, geometry.indices, over.radii_mm, over.cornerRadii_mm]) add(array);
  add(Float64Array.of(geometry.vertexCount, geometry.sectionCount, geometry.segmentCount));
  return hash.digest("hex").slice(0, 16);
}

/**
 * Each library pattern's thread_wrap step laid on the bare armature it is
 * tied on, and the made-up pattern's. The armature fingerprints above did not
 * change when the thread came. First recorded in task 3, part 2, and recorded
 * again in part 3, when u came to count turns rather than length: positions,
 * normals, indices and the surface after were checked bit for bit unchanged,
 * so u alone differs. They did not change when the bead came, nor when the
 * wire came (task 14): the thread generator was not touched.
 *
 * With the wire, the Pheasant Tail Nymph's own thread step changed: it now
 * starts behind the lead, at station 0.55, where it started at 0.08. So the
 * value recorded for the step from 0.08 stands under the made-up pattern that
 * keeps that step (fixtures.ts, beadThenThread), unchanged, and the nymph's
 * entry is a new record, of the step the pattern has now.
 */
const WRAPS: Record<string, string> = {
  "pheasant-tail-nymph-bh base": "1bd851a60455321d",
  "red-frances-tube base": "e3887d2d25471393",
  "bead-then-thread base": "264ebd86e15e8129",
};

describe("recorded thread", () => {
  it.each(wrapCases)("$name: the thread on the bare armature is bit for bit what was recorded", ({ name, armature, size, step, seed }) => {
    const g = buildArmature(armature, size);
    expect(wrapFingerprint(threadWrap(step.params, g, bareRadiusProfile(g), seed, materials))).toBe(WRAPS[name]);
  });

  it("has a recorded fingerprint for every library thread step and for the made-up pattern's, and none left over", () => {
    expect(Object.keys(WRAPS).sort()).toEqual(wrapCases.map(({ name }) => name).sort());
    expect(new Set(Object.values(WRAPS)).size).toBe(wrapCases.length);
    expect(wrapCases).toHaveLength(3);
  });
});

/** A profile of PROFILE_SAMPLES samples, its radius and corner radius given at each station. */
function profileOf(radius: (station: number) => number, corner: (station: number) => number): RadiusProfile {
  const last = PROFILE_SAMPLES - 1;
  return {
    radii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => radius(i / last)),
    cornerRadii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => corner(i / last)),
  };
}

/**
 * Thread on surfaces that change along the armature, where it rests on what
 * is near each cross-section, takes its places round the armature from the
 * step's shape, and has cross-sections added where it needs them. The other
 * tests say what such a thread must be like; these say it has not changed.
 */
const UNEVEN: readonly { name: string; armature: Armature; size: string; under: RadiusProfile; params: ThreadWrapParams }[] = [
  {
    name: "3 layers on a hex tube, a round body on its front half and a rounded hex on its rear half",
    armature: hexTube,
    size: "10mm",
    under: profileOf((s) => (s < 0.5 ? 1.9 : 2.0), (s) => (s < 0.5 ? 1.9 : 0.3)),
    params: { material: "thread_8_0_black", from: 0.1, to: 0.9, layers: 3 },
  },
  {
    name: "2 layers on the size 14 hook, back from a bead-like rise to the thread's from",
    armature: nymph,
    size: "14",
    under: profileOf((s) => (s > 0.85 ? 1.5 : 0.24), (s) => (s > 0.85 ? 1.5 : 0.24)),
    params: { material: "thread_8_0_black", from: 0.9, to: 0.2, layers: 2 },
  },
];

/** First recorded in task 3, part 2, and again in part 3 when u came to count turns; nothing else in them changed. */
const UNEVEN_WRAPS: Record<string, string> = {
  "3 layers on a hex tube, a round body on its front half and a rounded hex on its rear half": "2237bf0ec8161928",
  "2 layers on the size 14 hook, back from a bead-like rise to the thread's from": "be4e7a13b56d4efe",
};

describe("recorded thread on surfaces that change along the armature", () => {
  it.each(UNEVEN)("$name: bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    expect(wrapFingerprint(threadWrap(params, buildArmature(armature, size), under, 0, materials))).toBe(UNEVEN_WRAPS[name]);
  });
});

/**
 * A fingerprint of a bead: 16 hex digits over its mesh, the surface after
 * it, every number it returns and the names it carries.
 */
function beadFingerprint(result: BeadResult): string {
  const hash = createHash("sha256");
  const { geometry, seat, span, keepOut, over } = result;
  // An edge that is not there is null, which a double cannot say, so the keep-out goes in with the names.
  hash.update(JSON.stringify([result.material, geometry.mesh.groups, keepOut]));
  const add = (array: Float64Array | Float32Array | Uint32Array) => hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  for (const array of [geometry.mesh.positions, geometry.mesh.normals, geometry.mesh.indices, over.radii_mm, over.cornerRadii_mm]) add(array);
  const { position, tangent, normal, binormal } = seat.frame;
  add(Float64Array.of(geometry.mesh.vertexCount, geometry.length_mm, geometry.od_mm, geometry.bore_mm, seat.path, seat.s_mm, ...position, ...tangent, ...normal, ...binormal, span.from, span.to));
  return hash.digest("hex").slice(0, 16);
}

/** Each library pattern's bead step on the bare armature it is put on. Recorded in task 5, part 1, when the bead came. */
const BEADS: Record<string, string> = {
  "pheasant-tail-nymph-bh bead": "322947449066eb1f",
};

/** Made-up beads, for what the library's one does not have: a plain bore, a seat away from the front end, a tube under it. */
const madeBeads = withBeads({
  plain_3_0: { od_mm: 3.0, bore_mm: 1.1, boreStyle: "plain" },
  tube_bead: { od_mm: 5.0, bore_mm: 3.2, boreStyle: "countersunk" },
});
const MADE_BEADS: readonly { name: string; armature: Armature; size: string; material: string; station: number }[] = [
  { name: "a plain 3.0 / 1.1 bead at station 0.4 of the size 14 hook", armature: nymph, size: "14", material: "plain_3_0", station: 0.4 },
  { name: "a countersunk 5.0 / 3.2 bead at station 0.2 of the 10 mm hex tube", armature: hexTube, size: "10mm", material: "tube_bead", station: 0.2 },
  { name: "a countersunk 5.0 / 3.2 bead at station 0.5 of the 25 mm round tube", armature: plasticTube, size: "25mm", material: "tube_bead", station: 0.5 },
];
const MADE_BEAD_PRINTS: Record<string, string> = {
  "a plain 3.0 / 1.1 bead at station 0.4 of the size 14 hook": "3fdc13f783899318",
  "a countersunk 5.0 / 3.2 bead at station 0.2 of the 10 mm hex tube": "6210ee3991b710e0",
  "a countersunk 5.0 / 3.2 bead at station 0.5 of the 25 mm round tube": "af53324964475aa9",
};

describe("recorded bead", () => {
  it.each(beadCases)("$name: the bead on the bare armature, its mesh and the surface after it, is bit for bit what was recorded", ({ name, armature, size, step, seed }) => {
    const g = buildArmature(armature, size);
    expect(beadFingerprint(bead(step.params, g, bareRadiusProfile(g), seed, materials))).toBe(BEADS[name]);
  });

  it("has a recorded fingerprint for every library bead step, and none left over", () => {
    expect(Object.keys(BEADS).sort()).toEqual(beadCases.map(({ name }) => name).sort());
    expect(new Set(Object.values(BEADS)).size).toBe(beadCases.length);
  });

  it.each(MADE_BEADS)("$name: bit for bit what was recorded", ({ name, armature, size, material, station }) => {
    const g = buildArmature(armature, size);
    expect(beadFingerprint(bead({ material, station }, g, bareRadiusProfile(g), 0, madeBeads))).toBe(MADE_BEAD_PRINTS[name]);
  });

  it("notices a keep-out edge that has gone, though no buffer changed", () => {
    const g = buildArmature(nymph, "14");
    const result = bead(beadCases[0]!.step.params, g, bareRadiusProfile(g), 0, materials);
    expect(beadFingerprint({ ...result, keepOut: { front: null, rear: null } })).not.toBe(beadFingerprint(result));
    expect(beadFingerprint({ ...result })).toBe(beadFingerprint(result));
  });
});

/**
 * Each library pattern's thread_wrap step as the step runner builds it, and
 * the made-up pattern's: on the surface the steps before it left, seated
 * against the beads built before it. The surface after the thread is part of
 * the fingerprint. The Red Frances has no bead, and its value is the one
 * above. Recorded in task 5, part 1.
 *
 * The made-up pattern's thread is the one the Pheasant Tail Nymph had then:
 * it starts under the bead and is seated behind it, so its value differs from
 * the one above twice over, by where it starts and by the surface, which
 * keeps the bead. It is the value recorded for the nymph in task 5, part 1,
 * unchanged: seating a thread against a bead is as it was.
 *
 * The nymph's own entry was recorded again with the wire (task 14), because
 * the pattern's own step changed: its thread now starts behind the lead, at
 * 0.55, and is not moved. The ribbon is the one above. The surface after it
 * differs: it keeps the bead and the coil.
 */
const STACKED_WRAPS: Record<string, string> = {
  "pheasant-tail-nymph-bh base": "4e89a765037d8b3d",
  "red-frances-tube base": "e3887d2d25471393",
  "bead-then-thread base": "e125a74b6a33e842",
};

describe("recorded thread, as the step runner builds it", () => {
  it.each(wrapCases)("$name: bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = threadPatterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    expect(library[pattern.armature.model]).toBe(armature);
    const { steps } = stackSteps(pattern, buildArmature(armature, size), materials);
    const outcome = steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "thread") throw new Error(`${name} should be built`);
    expect(wrapFingerprint(outcome.wrap)).toBe(STACKED_WRAPS[name]);
  });

  it("has a recorded fingerprint for every one of those thread steps, and none left over; a thread with no bead before it has the value recorded on the bare armature", () => {
    expect(Object.keys(STACKED_WRAPS).sort()).toEqual(wrapCases.map(({ name }) => name).sort());
    expect(STACKED_WRAPS["red-frances-tube base"]).toBe(WRAPS["red-frances-tube base"]);
    expect(STACKED_WRAPS["pheasant-tail-nymph-bh base"]).not.toBe(WRAPS["pheasant-tail-nymph-bh base"]);
    expect(STACKED_WRAPS["bead-then-thread base"]).not.toBe(WRAPS["bead-then-thread base"]);
  });

  it("the nymph's thread behind its lead is the ribbon it is on the bare armature: only the surface after it differs", () => {
    const { armature, size, step } = wrapCases.find(({ name }) => name === "pheasant-tail-nymph-bh base")!;
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const g = buildArmature(armature, size);
    const outcome = stackSteps(pattern, g, materials).steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "thread") throw new Error("the nymph's thread should be built");
    const bare = threadWrap(step.params, g, bareRadiusProfile(g), pattern.seed, materials);
    expect(wrapFingerprint({ ...outcome.wrap, over: bare.over })).toBe(WRAPS["pheasant-tail-nymph-bh base"]);
  });
});

/**
 * A fingerprint of a coil of wire: 16 hex digits over every buffer, count and
 * number it returns, the surface after it, and its material's name.
 */
function wireFingerprint(result: WireWrapResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(result.material));
  const add = (array: Float64Array | Float32Array | Uint32Array) => hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  const { geometry, over, span } = result;
  for (const array of [geometry.positions, geometry.normals, geometry.u, geometry.indices, over.radii_mm, over.cornerRadii_mm]) add(array);
  add(Float64Array.of(geometry.vertexCount, geometry.sectionCount, geometry.segmentCount, geometry.sides, span.from, span.to, result.totalTurns));
  return hash.digest("hex").slice(0, 16);
}

/**
 * Each library pattern's wire_wrap step wound on the bare armature, between
 * the stations the pattern gives: the coil's mesh and the surface after it.
 * Recorded in task 14, when the wire came.
 */
const WIRES: Record<string, string> = {
  "pheasant-tail-nymph-bh weight": "e3ab8c90d8c01112",
};

/**
 * The same steps as the step runner builds them: slid into the bore of the
 * bead built before them, on the surface inside that bead. The nymph's coil
 * starts where the cone of its bead stops it, so it is a shorter coil than
 * the one above. Recorded in task 14.
 */
const STACKED_WIRES: Record<string, string> = {
  "pheasant-tail-nymph-bh weight": "b238cd90464b9291",
};

/** Made-up coils, for what the library's one does not have: the counter sense, turns that are given, a tube, and a surface that changes under it. */
const MADE_WIRES: readonly { name: string; armature: Armature; size: string; under?: RadiusProfile; params: WireWrapParams }[] = [
  { name: "7.5 open turns of lead toward the eye of the size 14 hook, counter", armature: nymph, size: "14", params: { material: "lead_wire_0_38", from: 0.8, to: 0.3, turns: 7.5, direction: "counter" } },
  { name: "touching turns of copper wire on the 25 mm round tube", armature: plasticTube, size: "25mm", params: { material: "copper_wire_small", from: 0.1, to: 0.3 } },
  {
    name: "lead on the size 14 hook over a body 0.31 mm high from station 0.3 to 0.45",
    armature: nymph,
    size: "14",
    under: profileOf((s) => (s >= 0.3 && s <= 0.45 ? 0.55 : 0.24), (s) => (s >= 0.3 && s <= 0.45 ? 0.55 : 0.24)),
    params: { material: "lead_wire_0_38", from: 0.1, to: 0.8 },
  },
];
const MADE_WIRE_PRINTS: Record<string, string> = {
  "7.5 open turns of lead toward the eye of the size 14 hook, counter": "f9d59594fbc92aba",
  "touching turns of copper wire on the 25 mm round tube": "52042a81894b24d3",
  "lead on the size 14 hook over a body 0.31 mm high from station 0.3 to 0.45": "7c05c214f84d153a",
};

describe("recorded wire", () => {
  it.each(wireCases)("$name: the coil on the bare armature, its mesh and the surface after it, is bit for bit what was recorded", ({ name, armature, size, step, seed }) => {
    const g = buildArmature(armature, size);
    expect(wireFingerprint(wireWrap(step.params, g, bareRadiusProfile(g), seed, materials))).toBe(WIRES[name]);
  });

  it.each(wireCases)("$name: the coil as the step runner builds it is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const { steps } = stackSteps(pattern, buildArmature(armature, size), materials);
    const outcome = steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error(`${name} should be built`);
    expect(wireFingerprint(outcome.wrap)).toBe(STACKED_WIRES[name]);
  });

  it("has a recorded fingerprint for every library wire step, both ways, and none left over; a coil slid into a bead is not the coil on the bare armature", () => {
    expect(Object.keys(WIRES).sort()).toEqual(wireCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_WIRES).sort()).toEqual(wireCases.map(({ name }) => name).sort());
    expect(STACKED_WIRES["pheasant-tail-nymph-bh weight"]).not.toBe(WIRES["pheasant-tail-nymph-bh weight"]);
  });

  it.each(MADE_WIRES)("$name: bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    const g = buildArmature(armature, size);
    expect(wireFingerprint(wireWrap(params, g, under ?? bareRadiusProfile(g), 0, materials))).toBe(MADE_WIRE_PRINTS[name]);
  });

  it("notices a number that has changed, though no buffer did", () => {
    const { armature, size, step } = wireCases[0]!;
    const g = buildArmature(armature, size);
    const result = wireWrap(step.params, g, bareRadiusProfile(g), 0, materials);
    expect(wireFingerprint({ ...result })).toBe(wireFingerprint(result));
    expect(wireFingerprint({ ...result, totalTurns: result.totalTurns + 1e-9 })).not.toBe(wireFingerprint(result));
    expect(wireFingerprint({ ...result, span: { from: result.span.from, to: result.span.to - 1e-9 } })).not.toBe(wireFingerprint(result));
    expect(wireFingerprint({ ...result, material: "copper_wire_small" })).not.toBe(wireFingerprint(result));
  });
});

/**
 * A fingerprint of a body shell: 16 hex digits over every buffer, ring, count
 * and number it returns, the surface after it, and its material's name. The
 * fibers on it, which came later, have one of their own below.
 */
function shellFingerprint(result: ShellResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(result.material));
  const add = (array: Float64Array | Float32Array | Uint32Array) => hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  const { geometry, over, span } = result;
  for (const array of [geometry.positions, geometry.normals, geometry.u, geometry.indices, geometry.rings.stations, geometry.rings.radii_mm, over.radii_mm, over.cornerRadii_mm]) add(array);
  add(Float64Array.of(geometry.vertexCount, geometry.ringCount, geometry.sides, span.from, span.to, result.totalTurns));
  return hash.digest("hex").slice(0, 16);
}

/**
 * Each library pattern's fiber_wrap and herl_wrap steps on the bare armature,
 * between the stations the pattern gives. Recorded in task 7, when the body
 * shells came.
 */
const SHELLS: Record<string, string> = {
  "pheasant-tail-nymph-bh abdomen": "6c3f1b4e1437a76f",
  "pheasant-tail-nymph-bh thorax": "66a1fd276efe0e1d",
};

/**
 * The same steps as the step runner builds them: on the lead and the thread,
 * the thorax on the abdomen's front end too, and seated to end behind the
 * bead. Recorded in task 7.
 */
const STACKED_SHELLS: Record<string, string> = {
  "pheasant-tail-nymph-bh abdomen": "9112f58f2512f85a",
  "pheasant-tail-nymph-bh thorax": "9f2a3f8049fc3755",
};

/** Made-up shells, for what the library's two do not have: the other profile types, ends between two samples, growing toward the rear, a tube, and a surface that is higher than the profile on part of the way. */
const MADE_SHELLS: readonly { name: string; armature: Armature; size: string; under?: RadiusProfile; params: FiberWrapParams }[] = [
  { name: "a cigar on the 25 mm round tube, toward the rear", armature: plasticTube, size: "25mm", params: { material: "pt_fibers_natural", from: 0.1, to: 0.9, turns: 12, profile: { type: "cigar", rMax_mm: 2.5 } } },
  {
    name: "a spline on the size 14 hook, both ends between two samples",
    armature: nymph,
    size: "14",
    params: { material: "pt_fibers_natural", from: 0.8765, to: 0.2345, turns: 7.5, profile: { type: "spline", points: [[0.1, 0.4], [0.35, 0.9], [0.6, 0.5], [0.9, 0.8]] } },
  },
  {
    name: "a constant body on the size 14 hook, over one higher than it from station 0.3 to 0.45",
    armature: nymph,
    size: "14",
    under: profileOf((s) => (s >= 0.3 && s <= 0.45 ? 0.55 : 0.24), (s) => (s >= 0.3 && s <= 0.45 ? 0.55 : 0.24)),
    params: { material: "hackle_stems_ginger", from: 0.2, to: 0.7, turns: 9, profile: { type: "constant", r_mm: 0.5 } },
  },
];
const MADE_SHELL_PRINTS: Record<string, string> = {
  "a cigar on the 25 mm round tube, toward the rear": "311f8639b1d77951",
  "a spline on the size 14 hook, both ends between two samples": "69204ff10b28bd1f",
  "a constant body on the size 14 hook, over one higher than it from station 0.3 to 0.45": "8ce47e560498147d",
};

describe("recorded body shells", () => {
  it.each(shellCases)("$name: the shell on the bare armature, its mesh, its rings and the surface after it, is bit for bit what was recorded", ({ name, armature, size, step, seed }) => {
    const g = buildArmature(armature, size);
    const under = bareRadiusProfile(g);
    const made = step.op === "fiber_wrap" ? fiberWrap(step.params, g, under, seed, materials) : herlWrap(step.params, g, under, seed, materials);
    expect(shellFingerprint(made)).toBe(SHELLS[name]);
  });

  it.each(shellCases)("$name: the shell as the step runner builds it is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const { steps } = stackSteps(pattern, buildArmature(armature, size), materials);
    const outcome = steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "shell") throw new Error(`${name} should be built`);
    expect(shellFingerprint(outcome.shell)).toBe(STACKED_SHELLS[name]);
  });

  it("has a recorded fingerprint for every library shell step, both ways, and none left over, and no two are the same", () => {
    expect(Object.keys(SHELLS).sort()).toEqual(shellCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_SHELLS).sort()).toEqual(shellCases.map(({ name }) => name).sort());
    const prints = [SHELLS, STACKED_SHELLS, MADE_SHELL_PRINTS].flatMap((recorded) => Object.values(recorded));
    expect(new Set(prints).size).toBe(prints.length);
    expect(prints).toHaveLength(7);
  });

  it.each(MADE_SHELLS)("$name: bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    const g = buildArmature(armature, size);
    expect(shellFingerprint(fiberWrap(params, g, under ?? bareRadiusProfile(g), 0, materials))).toBe(MADE_SHELL_PRINTS[name]);
  });

  it("notices a number that has changed, though no buffer did, and a ring's radius that has, though the mesh did not", () => {
    const { armature, size, step } = shellCases[0]!;
    if (step.op !== "fiber_wrap") throw new Error("the first shell is the abdomen");
    const g = buildArmature(armature, size);
    const result = fiberWrap(step.params, g, bareRadiusProfile(g), 0, materials);
    expect(shellFingerprint({ ...result })).toBe(shellFingerprint(result));
    expect(shellFingerprint({ ...result, totalTurns: result.totalTurns + 1e-9 })).not.toBe(shellFingerprint(result));
    expect(shellFingerprint({ ...result, span: { from: result.span.from, to: result.span.to - 1e-9 } })).not.toBe(shellFingerprint(result));
    expect(shellFingerprint({ ...result, material: "peacock_herl" })).not.toBe(shellFingerprint(result));
    const changed = structuredClone(result);
    changed.geometry.rings.radii_mm[3]! += 1e-12;
    expect(shellFingerprint(changed)).not.toBe(shellFingerprint(result));
  });
});

/** A fingerprint of some fibers and their barbules: 16 hex digits over every buffer and count. */
function fiberFingerprint({ barbs, barbules }: FiberBundle): string {
  const hash = createHash("sha256");
  for (const set of [barbs, barbules]) {
    for (const array of [set.starts, set.positions, set.radii_mm, set.u, set.along, set.shade, set.depth]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    hash.update(Buffer.from(Float64Array.of(set.fiberCount, set.pointCount).buffer));
  }
  return hash.digest("hex").slice(0, 16);
}

/** A fingerprint of everything a tail is but its fibers: the turns that pin it with the surface after them, its material's name and its numbers. */
function tailFingerprint({ material, wrap, span, held_mm, length_mm, over }: TailResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify([material, wrapFingerprint(wrap)]));
  for (const array of [over.radii_mm, over.cornerRadii_mm, Float64Array.of(span.from, span.to, ...held_mm, length_mm)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest("hex").slice(0, 16);
}

/** Each library tail this package builds, as the step runner builds it: its fibers, and the rest of it. Recorded in task 12, when the fibers came. */
const STACKED_TAILS: Record<string, readonly [fibers: string, rest: string]> = {
  "pheasant-tail-nymph-bh tail": ["7ec4ccde4e966f7f", "5fe326ae966db837"],
};

/** The fibers of each library fiber_wrap, as the step runner builds them. Recorded in task 12. */
const STACKED_FIBERS: Record<string, string> = {
  "pheasant-tail-nymph-bh abdomen": "628cc57389f702a2",
};

/** Made-up tails, for what the library's does not have: no splay of its own, a tail in the middle of the hook that lies over what is behind it, many fibers all the way round, whose lowest go round the bend, and a tube. */
const MADE_TAILS: readonly { name: string; armature: Armature; size: string; under?: RadiusProfile; params: TailTieInParams }[] = [
  { name: "six fibers without a splay, on the size 14 hook", armature: nymph, size: "14", params: { material: "pt_fibers_natural", station: 1, count: 6, length: { ratio: 0.8 } } },
  {
    name: "a tail tied in at station 0.5 of the size 14 hook, over a body behind it",
    armature: nymph,
    size: "14",
    under: profileOf((s) => (s >= 0.6 && s <= 0.8 ? 0.9 : 0.24), (s) => (s >= 0.6 && s <= 0.8 ? 0.9 : 0.24)),
    params: { material: "pt_fibers_natural", station: 0.5, count: 9, length: { mm: 8 }, splay_deg: 12 },
  },
  { name: "20 fibers round the size 14 hook", armature: nymph, size: "14", params: { material: "pt_fibers_natural", station: 1, count: 20, length: { mm: 7 }, splay_deg: 30 } },
  { name: "thick stems on the 25 mm round tube", armature: plasticTube, size: "25mm", params: { material: "hackle_stems_ginger", station: 0.98, count: 12, length: { mm: 20 }, splay_deg: 15 } },
];
const MADE_TAIL_PRINTS: Record<string, readonly [fibers: string, rest: string]> = {
  "six fibers without a splay, on the size 14 hook": ["95f27953e6b7a8b6", "768775f52ea6b2de"],
  "a tail tied in at station 0.5 of the size 14 hook, over a body behind it": ["78a86e17f44df795", "bdfb164d5a5506bb"],
  "20 fibers round the size 14 hook": ["8b0067d7d0880b36", "ab3df736162bca46"],
  "thick stems on the 25 mm round tube": ["441bfad040d149d5", "7c9312704c8861bd"],
};

/** The fibers of the made-up shells above, which are not twisted, and of a twisted band toward the rear. */
const MADE_FIBERS: typeof MADE_SHELLS = [
  ...MADE_SHELLS,
  { name: "a twisted band on the size 14 hook, toward the rear", armature: nymph, size: "14", params: { material: "pt_fibers_natural", from: 0.25, to: 0.85, turns: 5.5, profile: { type: "bulb", rMax_mm: 0.9 }, twistFibers: true } },
];
const MADE_FIBER_PRINTS: Record<string, string> = {
  "a cigar on the 25 mm round tube, toward the rear": "2bf7acd1767b1214",
  "a spline on the size 14 hook, both ends between two samples": "eb300b21044cc29b",
  "a constant body on the size 14 hook, over one higher than it from station 0.3 to 0.45": "528a00606375cc91",
  "a twisted band on the size 14 hook, toward the rear": "3deed71dcce41c60",
};

describe("recorded fibers", () => {
  /** What the step runner built of one step of a library pattern. */
  const built = (name: string, armature: Armature, size: string) => {
    const pattern = patterns.find((candidate) => name.startsWith(`${candidate.id} `))!;
    const { steps } = stackSteps(pattern, buildArmature(armature, size), materials);
    const outcome = steps.find((candidate) => `${pattern.id} ${candidate.step.id}` === name);
    if (outcome?.status !== "built") throw new Error(`${name} should be built`);
    return outcome;
  };
  const fiberCases = shellCases.filter(({ step }) => step.op === "fiber_wrap");
  const tailPrints = (tail: TailResult) => [fiberFingerprint(tail.fibers), tailFingerprint(tail)];

  it.each(tailCases)("$name: the tail as the step runner builds it is bit for bit what was recorded", ({ name, armature, size }) => {
    const outcome = built(name, armature, size);
    if (outcome.kind !== "tail") throw new Error(`${name} should be a tail`);
    expect(tailPrints(outcome.tail)).toEqual(STACKED_TAILS[name]);
  });

  it.each(fiberCases)("$name: its fibers as the step runner builds them are bit for bit what was recorded", ({ name, armature, size }) => {
    const outcome = built(name, armature, size);
    if (outcome.kind !== "shell" || !outcome.shell.fibers) throw new Error(`${name} should be a shell with fibers`);
    expect(fiberFingerprint(outcome.shell.fibers)).toBe(STACKED_FIBERS[name]);
  });

  it.each(MADE_TAILS)("$name: bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    const g = buildArmature(armature, size);
    expect(tailPrints(tailTieIn(params, g, under ?? bareRadiusProfile(g), 4127, materials, "thread_8_0_red"))).toEqual(MADE_TAIL_PRINTS[name]);
  });

  it.each(MADE_FIBERS)("$name: its fibers are bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    const g = buildArmature(armature, size);
    expect(fiberFingerprint(fiberWrap(params, g, under ?? bareRadiusProfile(g), 4127, materials).fibers!)).toBe(MADE_FIBER_PRINTS[name]);
  });

  it("has a recorded fingerprint for every library tail that is built and every library fiber_wrap, and none left over, and no two are the same", () => {
    expect(Object.keys(STACKED_TAILS).sort()).toEqual(tailCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_FIBERS).sort()).toEqual(fiberCases.map(({ name }) => name).sort());
    const prints = [STACKED_TAILS, STACKED_FIBERS, MADE_TAIL_PRINTS, MADE_FIBER_PRINTS].flatMap((recorded) => Object.values(recorded).flat());
    expect(new Set(prints).size).toBe(prints.length);
    expect(prints).toHaveLength(2 + 1 + 2 * 4 + 4);
  });

  it("notices one number that has changed, in any buffer of either set, and a tail's own numbers", () => {
    const { armature, size, step } = tailCases[0]!;
    const g = buildArmature(armature, size);
    const tail = tailTieIn(step.params, g, bareRadiusProfile(g), 0, materials, "thread_8_0_black");
    expect(fiberFingerprint(structuredClone(tail.fibers))).toBe(fiberFingerprint(tail.fibers));
    for (const which of ["barbs", "barbules"] as const) {
      for (const key of ["starts", "positions", "radii_mm", "u", "along", "shade", "depth"] as const) {
        const changed = structuredClone(tail.fibers);
        changed[which][key][5]! += 1e-3 + (key === "starts" ? 1 : 0);
        expect(fiberFingerprint(changed)).not.toBe(fiberFingerprint(tail.fibers));
      }
    }
    expect(tailFingerprint({ ...tail })).toBe(tailFingerprint(tail));
    expect(tailFingerprint({ ...tail, length_mm: tail.length_mm + 1e-9 })).not.toBe(tailFingerprint(tail));
    expect(tailFingerprint({ ...tail, held_mm: [0, tail.held_mm[1] + 1e-9, 0] })).not.toBe(tailFingerprint(tail));
    expect(tailFingerprint({ ...tail, material: "hackle_stems_ginger" })).not.toBe(tailFingerprint(tail));
  });
});
