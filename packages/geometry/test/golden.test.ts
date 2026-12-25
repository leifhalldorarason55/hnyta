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
 * bead, and the fibers: a tail with the turns that pin it, a bunch that is
 * tied in, a wing case with some of its poses, and the fibers and the herl
 * wound on a body, as the runner builds them with their steps' own seeds, and
 * what ties those bodies in, their free ends in some of their poses and the
 * turns that tie them off. Then
 * come a wire that is tied in and the rib it is wound into, with some of the
 * rib's poses and the fibers it catches, and what ties the nymph's off, with
 * its wire on the way to be broken off. Last come the turns that finish the
 * fly, with the legs under them and the herl beside them on the way and at the
 * end, the loose end the thread starts with, the head cement on those last
 * turns, with two of its poses, and the thread in hand of both flies, with the
 * open turns of its long ways, and the second half that the nymph had once.
 *
 * The nymph's own steps were recorded again when its numbers changed to match
 * a video of the fly, and so was every made-up case that is tied with the
 * library's pheasant tail, whose fibers are longer and less fuzzy since. The
 * wing cases with legs differ for one more reason: their legs came to lie in a
 * fan as they are seen from above.
 *
 * The nymph's own steps were recorded once more when the fly was fitted to the
 * owner's written specification: a 2.8 mm bead, a rib of thinner wire, a longer
 * abdomen in 8 turns, a shorter and lower thorax and a shorter tail of 8
 * fibers. So was every made-up case that is wound with the library's copper
 * wire, which is 0.15 mm thick since.
 *
 * Eleven of the nymph's were recorded again when its thread became dark brown,
 * where it was black. A fingerprint of a thread holds the name of its material,
 * and that is all that differs: with the black one's name in its place each of
 * them is what it was.
 *
 * Three of the nymph's were recorded again when its rib came to be tied off, and
 * no other changed: the rib itself, the turns that bind the wing case's fibers
 * and the thread that ties the thorax's herl in. Those two go over the end of
 * the rib's wire under the hook. On top nothing of the fly moved.
 *
 * The thread in hand came after all of them and moved none: what it lays between
 * the steps' own turns raises no surface that a step is built on.
 *
 * Nine tests of the nymph's were recorded again when its lead came to be wound
 * forward to the bead, where it was wound away from it. The coil lies between the
 * same two places and leaves the same surface, but its turns slope the other way,
 * so the thread that is taken over it to the bead lies up to 0.05 mm elsewhere
 * between them. What is built on that, the thorax, the wing case and the whip
 * finish, moved by less than a millionth of a millimetre.
 *
 * Four made-up ribs were recorded again when the free end of a wire that lies
 * on the bare hook at its bend stopped going straight down for its first
 * 0.09 mm. A rib sets off along that end.
 *
 * Seventeen tests of the nymph's were recorded again when its base came to stop
 * after 7 turns, its tail to be bound along the shank from there, and its wire to
 * be bound by a thread that goes out and comes back. The base, the tail, the wire,
 * what ties the abdomen in and the thread in hand are others. The rib sets off
 * from the bend 0.03 mm nearer to the shank, for there is one thread less under it
 * there. From the wing case's fibers on nothing that is drawn moved: the
 * fingerprints of those steps hold the whole surface too, and that differs by a
 * thousandth of a millimetre at eight samples at the bend. The one long way is
 * another too: it was the one forward to the lead.
 *
 * All tests of the nymph's from its abdomen on were recorded again when that
 * came to be wound with eight flat fibers in nine turns over the rear end of the
 * lead, with its bind laid back from where the thread hangs, its fibers and herl
 * the one way round and its rib the other, that tied off on the lead, and a base
 * of thread laid under the thorax. The abdomen and its rib are others. The herl
 * goes round as often between the same places, the other way about: a point of it
 * is up to 2.1 mm from where it was, across the hook. It lies 0.03 mm further out
 * at the bead, and the thread that binds the wing case's fibers up to 0.27 where
 * it lies on the abdomen now. The wing case is up to 0.12 mm higher where it is
 * folded, for that, and the tips of its legs are up to 0.14 from where they were.
 * The turns that tie it down and the whip finish moved by 0.026 mm at the most,
 * and the drop by 0.01. There are three long ways: none back to the bend, but one
 * ahead of the rib and one to the bead.
 *
 * The second half of the nymph's steps was recorded again when its third bunch
 * came to be bound all along the thorax with its tips over the bead, and its
 * wing case to be folded from the butts of that. The bunch, the wing case, the
 * turns that hold that down, the whip finish and what follows are others. Of the
 * thorax the herl is as many turns of as many herls, but between the abdomen and
 * the tips, where it went up to the bead, and it is tied off behind those. What
 * its steps gave before stands at the end, byte for byte what it was: a wing case
 * folded from tips is made as ever, and no pattern in `content` has one now
 * (fromTips.ts). The first seven steps and the base for the thorax did not move.
 *
 * The base for the nymph's thorax was recorded again when a thread that is wound
 * up to a bead with a coil in it came to go on into the bead's hole. It has three
 * turns more, from 0.37 mm further forward, and on the bare armature it starts
 * where the pattern says now, at 0.1. With it changed the ways of the thread to
 * the bead and back to the thorax, the thread that binds the third bunch over it,
 * all of them by less than a hundred thousandth of a millimetre, and the thread in
 * hand, which goes in there too. A thread in hand says besides where the holes of
 * the fly's beads are, which is all that is new in the nymph whose wing case is
 * folded from tips, and why its first print is another. The surface that later
 * steps lie on, and all of them from the thorax on, are the same.
 *
 * Four tests of the nymph's thorax were recorded again when its herls came to be
 * twisted up with a loop of the thread: the herls, which are those the turns
 * that tie them off press down, what ties them in with their free end, and the
 * thread in hand. They are bound along the whole thorax, with 9 turns where it
 * was 5 at its rear end, so the surface they are wound on is up to 0.26 mm
 * higher, and in the rope each goes round the others, so a point of one is up to
 * 1.87 mm from where it was, round the hook and along it. Its outline is that of
 * before to the last bit, and so are the turns that tie it off, the wing case, the
 * whip finish and the drop. The thread hangs where the herls' bind begins, so it
 * has no long way back to the abdomen, and there are two such ways and not three.
 *
 * Seven tests were recorded again when each end came to say where it is cut
 * (cuts.ts), and what is cut off to go with the hand and no longer to fall, or
 * slide off along its own way. Of a body's free end the pose on its way off is
 * another, and one half lifted came after it. Of the wing case it is what is cut
 * off, there and at the end. A thread in hand has its `cut` besides, and
 * falls from there: with that left out the first print of each is what it was.
 * No pose before a cut, no turn, no surface and nothing that stays on the fly is
 * another. The cuts themselves came last of all.
 *
 * The same three prints of a thread in hand were recorded again when it came to end in
 * the mouth of a bobbin (bobbin.ts). It hangs 3 mm to that and no longer 200, it leans
 * further out from behind the lower part of the hook, whose way the bobbin's tube has
 * to be out of, and gets long along another curve. It says besides where the points of
 * the hook are, and which turns are a whip finish's. With these left out the first
 * print of each is what it was, but for the two leans on the nymph. Its line and what
 * it lays on the hook did not move, and nothing else did.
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
  caughtUnder,
  cementAt,
  fibersNow,
  fiberWrap,
  freeThreadAt,
  headCement,
  herlWrap,
  pressedUnder,
  pressedByTurns,
  PROFILE_SAMPLES,
  RIB_DONE,
  ribAt,
  ribHelix,
  samplePath,
  stackSteps,
  strandAt,
  tailTieIn,
  threadsInHand,
  threadWrap,
  tieIn,
  whipFinish,
  WING_DONE,
  wingCase,
  wingCaseAt,
  wireTieIn,
  wireWrap,
  type ArmatureGeometry,
  type BeadResult,
  type CementCoat,
  type CementResult,
  type Cut,
  type FiberBundle,
  type FiberWrapParams,
  type Hold,
  type HerlWrapParams,
  type RadiusProfile,
  type RibHelixParams,
  type RibPose,
  type RibResult,
  type ShellResult,
  type StepOutcome,
  type Strand,
  type StrandPose,
  type TailResult,
  type TailTieInParams,
  type ThreadEnd,
  type ThreadInHand,
  type ThreadWrapParams,
  type ThreadWrapResult,
  type TieInParams,
  type TieInResult,
  type WhipFinishParams,
  type WhipFinishResult,
  type WingCaseParams,
  type WingCaseResult,
  type WingPose,
  type WireGeometry,
  type WireTieInResult,
  type WireWrapParams,
  type WireWrapResult,
} from "../src/index";
import { armatureCases, beadCases, cementCases, foldCases, hexTube, library, LIBRARY_CEMENT, materials, nymph, patterns, plasticTube, ribCases, shellCases, tailCases, threadPatterns, whipCases, wireCases, withBeads, wrapCases } from "./fixtures";
import { fromTips } from "./fromTips";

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
  "pheasant-tail-nymph-bh base": "f7bd2bf2fc801492",
  "pheasant-tail-nymph-bh thorax_base": "daa5961b69da4c91",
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
    expect(wrapCases).toHaveLength(4);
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
  "pheasant-tail-nymph-bh bead": "4fa0007277701aff",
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
  "pheasant-tail-nymph-bh base": "e722580a25a02bb3",
  "pheasant-tail-nymph-bh thorax_base": "a4a2f993a79457f1",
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
  "pheasant-tail-nymph-bh weight": "86024fccc82fc80c",
};

/**
 * The same steps as the step runner builds them: slid into the bore of the
 * bead built before them, on the surface inside that bead. The nymph's coil
 * starts where the cone of its bead stops it, so it is a shorter coil than
 * the one above. Recorded in task 14.
 */
const STACKED_WIRES: Record<string, string> = {
  "pheasant-tail-nymph-bh weight": "c9eab52f40f555e8",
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
  "touching turns of copper wire on the 25 mm round tube": "fe8f755de491401d",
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
  "pheasant-tail-nymph-bh abdomen": "c12eb4bbb3d6c011",
  "pheasant-tail-nymph-bh thorax": "e65b994434d0dcea",
};

/**
 * The same steps as the step runner builds them: on the lead and the thread,
 * the thorax on the abdomen's front end too, and seated to end behind the
 * bead. Recorded in task 7, and again when the wire of the rib came: the
 * abdomen lay over that at the bend then, 0.03 mm higher than its own profile,
 * and the thorax begins on the front of the rib. The fibers of the wing case are
 * tied in under the thorax too, and it begins on their bind, 0.11 mm further
 * out than it would without them. Recorded once more when the
 * bodies came to be tied off: the turns are in the surface each leaves.
 * And once more when they came to be tied in: they lie on that.
 */
const STACKED_SHELLS: Record<string, string> = {
  "pheasant-tail-nymph-bh abdomen": "802c424f00d8f0ac",
  "pheasant-tail-nymph-bh thorax": "570e370467e73671",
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
  "pheasant-tail-nymph-bh tail": ["bf07c832f44e2fc7", "4d0d9b65c42be773"],
};

/** The fibers of each library fiber_wrap, as the step runner builds them. Recorded in task 12, again when the wire came that the abdomen lies on at the bend, again when the bodies came to be tied off, and again when they came to be tied in. */
const STACKED_FIBERS: Record<string, string> = {
  "pheasant-tail-nymph-bh abdomen": "b89461bc0cb3bc27",
};

/** The herl of each library herl_wrap, as the step runner builds it. Recorded when the flue came, in task 12, part 2, again when the rib came that the thorax begins on, again when the bodies came to be tied off, and again when they came to be tied in. */
const STACKED_HERLS: Record<string, string> = {
  "pheasant-tail-nymph-bh thorax": "37a0a2239a979f28",
};

/** Each library tie_in of fibers and wing_case, as the step runner builds it: its fibers, and the rest of it. Of a bunch that is bound by its middle, the same of its butts. Of a wing case folded from those, the turns that hold their stubs down too, and its fibers as the tips are parted, as they are stroked back, with the ends lifted, and as those are cut. Recorded when they came, in task 12, part 2, again when the rib came: the bunch leaves over the front of that. And again when the bodies came to be tied off: it is bound on the abdomen's turns. And again when they came to be tied in: the bunch is where it was, but the abdomen it leaves over is higher at the bend, and the wing case is tied down over herl that is held on more thread. And the bunch again when the rib came to be tied off: its fibers are the same, and its turns go over the end of the rib's wire. 50 of their 242 vertices are up to 0.095 mm further out for that, all of them under the hook. */
const STACKED_FOLDS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh wingcase_tiein": ["9260196a3f779a80", "ad9054ca4803c236", "51240455363d71d6", "3562b3b3c462dc62"],
  "pheasant-tail-nymph-bh wingcase": ["6ba69817cd01d127", "08bed4771e4a8cba", "81ee11808f8ae36c", "5ce39a35728b518d", "750576367c7df74c", "049b8e7300c84e22", "a8e5a29fecab8396", "edd914357b805377", "db77d52998176b91", "e568cba8540cde14"],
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
  "six fibers without a splay, on the size 14 hook": ["c9988d5ec75d6bc3", "768775f52ea6b2de"],
  "a tail tied in at station 0.5 of the size 14 hook, over a body behind it": ["c36fb16e9798af7d", "bdfb164d5a5506bb"],
  "20 fibers round the size 14 hook": ["d6c3ff2d9304903b", "ab3df736162bca46"],
  "thick stems on the 25 mm round tube": ["441bfad040d149d5", "7c9312704c8861bd"],
};

/** The fibers of the made-up shells above, which are not twisted, of a twisted band toward the rear, of the same band the other way round, and of a band whose fibers are counted out. */
const MADE_FIBERS: typeof MADE_SHELLS = [
  ...MADE_SHELLS,
  { name: "a twisted band on the size 14 hook, toward the rear", armature: nymph, size: "14", params: { material: "pt_fibers_natural", from: 0.25, to: 0.85, turns: 5.5, profile: { type: "bulb", rMax_mm: 0.9 }, twistFibers: true } },
  { name: "the twisted band the other way round", armature: nymph, size: "14", params: { material: "pt_fibers_natural", from: 0.25, to: 0.85, turns: 5.5, profile: { type: "bulb", rMax_mm: 0.9 }, twistFibers: true, direction: "counter" } },
  { name: "eight fibers by count in nine turns on the size 14 hook, the other way round", armature: nymph, size: "14", params: { material: "pt_fibers_natural", from: 1, to: 0.48, turns: 9, profile: { type: "linear", r0_mm: 0.48, r1_mm: 0.7 }, count: 8, direction: "counter" } },
];
const MADE_FIBER_PRINTS: Record<string, string> = {
  "a cigar on the 25 mm round tube, toward the rear": "2bf7acd1767b1214",
  "a spline on the size 14 hook, both ends between two samples": "1735fcb95839eff8",
  "a constant body on the size 14 hook, over one higher than it from station 0.3 to 0.45": "528a00606375cc91",
  "a twisted band on the size 14 hook, toward the rear": "dc19b53856fece82",
  "the twisted band the other way round": "bca9b6afe4428ff9",
  "eight fibers by count in nine turns on the size 14 hook, the other way round": "ecac871cd494c969",
};

/** Made-up herls, for what the library's does not have: one strand and many, ends between two samples, toward the rear on a tube, and the other way round. */
const MADE_HERLS: readonly { name: string; armature: Armature; size: string; params: HerlWrapParams }[] = [
  { name: "one herl on the size 14 hook, both ends between two samples", armature: nymph, size: "14", params: { material: "peacock_herl", from: 0.8765, to: 0.2345, turns: 7.5, profile: { type: "spline", points: [[0, 0.5], [0.4, 0.9], [1, 0.6]] }, strands: 1 } },
  { name: "eight herls on the 25 mm round tube, toward the rear", armature: plasticTube, size: "25mm", params: { material: "peacock_herl", from: 0.1, to: 0.5, turns: 5, profile: { type: "cigar", rMax_mm: 2.4 }, strands: 8 } },
  { name: "two herls on the size 14 hook, the other way round", armature: nymph, size: "14", params: { material: "peacock_herl", from: 0.5, to: 0.2, turns: 4, profile: { type: "bulb", rMax_mm: 1.1 }, strands: 2, direction: "counter" } },
];
const MADE_HERL_PRINTS: Record<string, string> = {
  "one herl on the size 14 hook, both ends between two samples": "5cd996941085d7c6",
  "eight herls on the 25 mm round tube, toward the rear": "e893dfff556415f1",
  "two herls on the size 14 hook, the other way round": "64cc86c0f0384190",
};

/** Made-up bunches, for what the library's does not have: a tag, pointing to the front, one fiber, and an edge to climb. */
const MADE_BUNCHES: readonly { name: string; armature: Armature; size: string; under?: RadiusProfile; params: TieInParams }[] = [
  { name: "ten fibers with a tag to station 0.7 of the size 14 hook", armature: nymph, size: "14", params: { material: "pt_fibers_natural", station: 0.95, tagTo: 0.7 } },
  { name: "one fiber that points to the front, on the size 14 hook", armature: nymph, size: "14", params: { material: "pt_fibers_natural", station: 0.5, count: 1, pointing: "front" } },
  {
    name: "sixteen fibers that go up over the end of a body, on the size 14 hook",
    armature: nymph,
    size: "14",
    under: profileOf((s) => (s >= 0.6 ? 0.8 : 0.3), (s) => (s >= 0.6 ? 0.8 : 0.3)),
    params: { material: "pt_fibers_natural", station: 0.6, count: 16 },
  },
  { name: "thick stems on the 25 mm round tube", armature: plasticTube, size: "25mm", params: { material: "hackle_stems_ginger", station: 0.4, count: 6 } },
];
const MADE_BUNCH_PRINTS: Record<string, readonly [fibers: string, rest: string]> = {
  "ten fibers with a tag to station 0.7 of the size 14 hook": ["f78f66f824d5dfce", "5e9761b4098dc52a"],
  "one fiber that points to the front, on the size 14 hook": ["c24f32c478a77207", "b76b09cfe47e571a"],
  "sixteen fibers that go up over the end of a body, on the size 14 hook": ["3f4dd0826ff00cf3", "6e7bec4e6b69ec68"],
  "thick stems on the 25 mm round tube": ["818ff4ce5cfe32b2", "78fe0865ce01aa1a"],
};

/** Made-up wing cases on the size 14 hook, each over a round body on a bunch of ten: without legs and flat, and with four legs on each side and a high arch. And poses of the first, for what a finished one does not show. */
const MADE_CASES: readonly { name: string; params: WingCaseParams; pose?: WingPose }[] = [
  { name: "a flat case without legs", params: { tieIn: "bunch", from: 0.6, to: 0.2, arch: 0 } },
  { name: "a high case with four legs on each side", params: { tieIn: "bunch", from: 0.6, to: 0.25, arch: 0.6, legsFromTips: 4 } },
  { name: "the high case, half folded over", params: { tieIn: "bunch", from: 0.6, to: 0.25, arch: 0.6, legsFromTips: 4 }, pose: { fold: 0.5, collar: 0, sweep: 0 } },
  { name: "the high case, on its way down into the groove", params: { tieIn: "bunch", from: 0.6, to: 0.25, arch: 0.6, legsFromTips: 4 }, pose: { fold: 0.85, collar: 0, sweep: 0 } },
  { name: "the high case, its legs half way back", params: { tieIn: "bunch", from: 0.6, to: 0.25, arch: 0.6, legsFromTips: 4 }, pose: { fold: 1, collar: 1, sweep: 0.5 } },
];
const MADE_CASE_PRINTS: Record<string, readonly [fibers: string, spare: string, herl: string]> = {
  "a flat case without legs": ["11eb2327c069cb5b", "0d6cbd1a0b71c4be", "304ae2094d83ca9d"],
  "a high case with four legs on each side": ["0ccdcd514d8f0744", "93aaa00e7c8045a7", "3fd8232af75e346c"],
  "the high case, half folded over": ["b77a52e85f5248b2", "398a484be2044283", "b5531127029cfbd1"],
  "the high case, on its way down into the groove": ["23e2ba07cd341dc4", "d3e1ca96784fa8be", "c03562a57472a38e"],
  "the high case, its legs half way back": ["f5a538c731514f9f", "fd80f344732bbdc5", "3fd8232af75e346c"],
};

/** A fingerprint of everything a bunch is but its fibers. */
function bunchFingerprint({ material, wrap, span, station, pointing, around, leaves_mm, leavesAt, stands, held_mm, length_mm, over }: TieInResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify([material, pointing, wrapFingerprint(wrap)]));
  for (const array of [around, stands, over.radii_mm, over.cornerRadii_mm, Float64Array.of(span.from, span.to, station, leaves_mm, leavesAt, ...held_mm, length_mm)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest("hex").slice(0, 16);
}

/** A fingerprint of everything a wing case is but the fibers that are kept: the spare ends, the collar, the case's line, its numbers and the surface it leaves. */
function caseFingerprint({ material, spare, wrap, span, line_mm, over }: WingCaseResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify([material, fiberFingerprint(spare), wrapFingerprint(wrap)]));
  for (const array of [line_mm, over.radii_mm, over.cornerRadii_mm, Float64Array.of(span.from, span.to)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest("hex").slice(0, 16);
}

const bunchPrints = ({ butts, ...tips }: TieInResult): readonly string[] => [tips, ...(butts ? [butts] : [])].flatMap((end) => [fiberFingerprint(end.fibers), bunchFingerprint(end)]);

/** The poses that a wing case has more of when it is folded from butts. In the last its ends are on their way off, and what is kept is as it will stay. */
const BUTTS_POSES: readonly WingPose[] = [
  { fold: 0, collar: 0, sweep: 0, part: 0.5, lift: 0, trim: 0 },
  { fold: 1, collar: 0, sweep: 0.5, part: 1, lift: 0, trim: 0 },
  { ...WING_DONE, lift: 0.5, trim: 0 },
  { ...WING_DONE, lift: 1, trim: 0.5 },
];
const casePrints = (made: WingCaseResult): readonly string[] => {
  const prints = [fiberFingerprint(made.fibers), caseFingerprint(made)];
  if (!made.fromButts) return prints;
  const posed = BUTTS_POSES.flatMap((pose) => {
    const { fibers, spare } = wingCaseAt(made, pose);
    return (pose.trim === 0 ? [fibers, spare] : [spare]).map(fiberFingerprint);
  });
  return [...prints, wrapFingerprint(made.fromButts.secure), ...posed];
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
  const herlCases = shellCases.filter(({ step }) => step.op === "herl_wrap");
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

  it.each(herlCases)("$name: its herl as the step runner builds it is bit for bit what was recorded", ({ name, armature, size }) => {
    const outcome = built(name, armature, size);
    if (outcome.kind !== "shell" || !outcome.shell.fibers) throw new Error(`${name} should be a shell with herl on it`);
    expect(fiberFingerprint(outcome.shell.fibers)).toBe(STACKED_HERLS[name]);
  });

  it.each(foldCases)("$name: as the step runner builds it, it is bit for bit what was recorded", ({ name, armature, size }) => {
    const outcome = built(name, armature, size);
    if (outcome.kind === "tie_in") expect(bunchPrints(outcome.tieIn)).toEqual(STACKED_FOLDS[name]);
    else if (outcome.kind === "wing_case") expect(casePrints(outcome.wingCase)).toEqual(STACKED_FOLDS[name]);
    else throw new Error(`${name} should be a bunch or a wing case`);
  });

  it.each(MADE_HERLS)("$name: bit for bit what was recorded", ({ name, armature, size, params }) => {
    const g = buildArmature(armature, size);
    expect(fiberFingerprint(herlWrap(params, g, bareRadiusProfile(g), 4127, materials).fibers!)).toBe(MADE_HERL_PRINTS[name]);
  });

  it.each(MADE_BUNCHES)("$name: bit for bit what was recorded", ({ name, armature, size, under, params }) => {
    const g = buildArmature(armature, size);
    const bunch = tieIn(params, g, under ?? bareRadiusProfile(g), 4127, materials, "thread_8_0_red");
    expect([fiberFingerprint(bunch.fibers), bunchFingerprint(bunch)]).toEqual(MADE_BUNCH_PRINTS[name]);
  });

  it.each(MADE_CASES)("$name: its fibers, its spare ends and the herl pressed under it are bit for bit what was recorded", ({ name, params, pose = WING_DONE }) => {
    const g = buildArmature(nymph, "14");
    const tied = tieIn({ material: "pt_fibers_natural", station: 0.6 }, g, bareRadiusProfile(g), 4127, materials, "thread_8_0_red");
    const body = herlWrap({ material: "peacock_herl", from: 0.6, to: params.to, turns: 5, profile: { type: "bulb", rMax_mm: 1 } }, g, tied.over, 4127, materials);
    const made = wingCase(params, g, body.over, 4127, materials, "thread_8_0_red", tied);
    const { fibers, spare } = wingCaseAt(made, pose);
    expect([fibers, spare, pressedUnder(made, body.fibers!, pose)].map(fiberFingerprint)).toEqual(MADE_CASE_PRINTS[name]);
  });

  it("has a recorded fingerprint for every library step that makes fibers and is built, and none left over, and no two are the same", () => {
    expect(Object.keys(STACKED_TAILS).sort()).toEqual(tailCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_FIBERS).sort()).toEqual(fiberCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_HERLS).sort()).toEqual(herlCases.map(({ name }) => name).sort());
    expect(Object.keys(STACKED_FOLDS).sort()).toEqual(foldCases.map(({ name }) => name).sort());
    const prints = [STACKED_TAILS, STACKED_FIBERS, STACKED_HERLS, STACKED_FOLDS, MADE_TAIL_PRINTS, MADE_FIBER_PRINTS, MADE_HERL_PRINTS, MADE_BUNCH_PRINTS].flatMap((recorded) => Object.values(recorded).flat());
    // Parting the legs moves only the legs and the tips that are cut off them, not the herl, so of the made-up cases only the fibers that are kept have to differ from each other.
    prints.push(...Object.values(MADE_CASE_PRINTS).map(([kept]) => kept));
    expect(new Set(prints).size).toBe(prints.length);
    expect(prints).toHaveLength(2 + 1 + 1 + 4 + 10 + 2 * 4 + 6 + 3 + 2 * 4 + 5);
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

/** A fingerprint of a wire's tube: every buffer and count of it. */
function tubeFingerprint({ positions, normals, u, indices, vertexCount, sectionCount, segmentCount, sides }: WireGeometry): string {
  const hash = createHash("sha256");
  for (const array of [positions, normals, u, indices, Float64Array.of(vertexCount, sectionCount, segmentCount, sides)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest("hex").slice(0, 16);
}

/** A fingerprint of everything a wire that is tied in is but its tube: the turns that bind it, its free end, its numbers and the surface it leaves. */
function wireTieFingerprint({ material, wrap, span, station, pointing, leavesAt, free_mm, held_mm, length_mm, over }: WireTieInResult): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify([material, pointing, wrapFingerprint(wrap)]));
  for (const array of [free_mm, over.radii_mm, over.cornerRadii_mm, Float64Array.of(span.from, span.to, station, leavesAt, ...held_mm, length_mm)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest("hex").slice(0, 16);
}

/** A fingerprint of everything a rib is but its tube: its numbers, the surface it leaves, and what its poses are made from. */
function ribFingerprint({ material, span, totalTurns, over, low, motion }: RibResult): string {
  const hash = createHash("sha256");
  hash.update(material);
  // What a rib has only where it is tied off.
  const { ends } = motion;
  if (low && ends) for (const array of [low.radii_mm, low.cornerRadii_mm, Float64Array.of(ends.first, ends.begins, ...ends.held, ...ends.aside, ...ends.up)]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  const { middles_mm, ways, outs, gone, rides_mm, stands, stood, leads, free_mm, stoodLong, turns, sense, wire_mm, sunk_mm } = motion;
  for (const array of [over.radii_mm, over.cornerRadii_mm, middles_mm, ways, outs, gone, rides_mm, stands, stood, Float64Array.of(span.from, span.to, totalTurns, leads, free_mm, stoodLong, turns, sense, wire_mm, sunk_mm)]) {
    hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  }
  return hash.digest("hex").slice(0, 16);
}

/** Each library tie_in of wire and rib_helix, as the step runner builds it: its tube, the rest of it, and for a rib the fibers it catches. Recorded when they came, and the rib again when the bodies came to be tied off: its front end lies beside the abdomen's turns. And again when they came to be tied in: it starts on an abdomen that is higher at the bend. And again when its wire, as it stands before it is taken up, came to be laid clear of the hook's bend. And again when it came to be tied off: its last quarter turn goes on under the hook to the turns that do that, so its end is at 5.13 mm along the zone, where it was at 6.06, and the fibers beside it lie down there. */
const STACKED_RIBS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh rib_tiein": ["2a15becf539ca828", "d68075e95a6dcb5e"],
  "pheasant-tail-nymph-bh rib": ["fa953ce80785db9f", "6d597b1dae594028", "abdb7c2936213e1f"],
};

/** What ties each library rib off, as the step runner builds it: the turns, the surface they and the rib leave, all round and on top, and the wire while it is held, in its circles and once it has parted. Recorded when it came. */
const STACKED_RIB_TIES: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh rib": ["c30314c045540034", "5fd239237ed70feb", "063d4fc87c9803d4", "7525685c324c206d", "ad66f291ab9d95c0", "3f6ff3cb4e50bc07", "8ecb55666c462880"],
};
const RIB_TIE_POSES: readonly RibPose[] = [{ take: 1, wind: 0.98, break: 0 }, { take: 1, wind: 1, break: 0 }, { take: 1, wind: 1, break: 0.5 }, { take: 1, wind: 1, break: 0.92 }];

/** Made-up ribs on a fiber body, for what the library's does not have: the thread's sense, no wire to take, toward the rear, on a tube, and another embed. And poses of the first, for what a finished one does not show. */
const MADE_RIBS: readonly { name: string; armature: Armature; size: string; tie: boolean; params: RibHelixParams; pose?: RibPose }[] = [
  { name: "five turns the standard way on the size 14 hook", armature: nymph, size: "14", tie: true, params: { material: "copper_wire_small", from: 1, to: 0.3, turns: 5, direction: "standard" } },
  { name: "the five turns, their wire half taken", armature: nymph, size: "14", tie: true, params: { material: "copper_wire_small", from: 1, to: 0.3, turns: 5, direction: "standard" }, pose: { take: 0.5, wind: 0 } },
  { name: "the five turns, half wound", armature: nymph, size: "14", tie: true, params: { material: "copper_wire_small", from: 1, to: 0.3, turns: 5, direction: "standard" }, pose: { take: 1, wind: 0.5 } },
  { name: "12 close turns, so close that a fiber is caught by the next one too", armature: nymph, size: "14", tie: true, params: { material: "copper_wire_small", from: 1, to: 0.3, turns: 12, direction: "standard" } },
  { name: "7.5 turns toward the rear of the 25 mm round tube, without a tied-in wire", armature: plasticTube, size: "25mm", tie: false, params: { material: "lead_wire_0_38", from: 0.3, to: 0.9, turns: 7.5, direction: "counter", embed: 0.6 } },
];
const MADE_RIB_PRINTS: Record<string, readonly [tube: string, rest: string, caught: string]> = {
  "five turns the standard way on the size 14 hook": ["5de197b074b8ee75", "02f1a633972bff84", "ab357f440b9bf43c"],
  "the five turns, their wire half taken": ["28f501d43e657dca", "02f1a633972bff84", "96285d00e8a11958"],
  "the five turns, half wound": ["a40c61422d0e663a", "02f1a633972bff84", "add047c3f0a3b508"],
  "12 close turns, so close that a fiber is caught by the next one too": ["b9bb63ad0ef3aaf3", "109615237633ac30", "2ffee0a474da94c5"],
  "7.5 turns toward the rear of the 25 mm round tube, without a tied-in wire": ["f365e8ccff7c3ee0", "143de6eaa4549d01", "8aa8156b281f639a"],
};

describe("recorded ribs", () => {
  it.each(ribCases)("$name: as the step runner builds it, it is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const outcome = stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built") throw new Error(`${name} should be built`);
    if (outcome.kind === "wire_tie_in") expect([tubeFingerprint(outcome.tieIn.geometry), wireTieFingerprint(outcome.tieIn)]).toEqual(STACKED_RIBS[name]);
    else if (outcome.kind === "rib") expect([tubeFingerprint(outcome.rib.geometry), ribFingerprint(outcome.rib), ...outcome.presses.map(({ fibers }) => fiberFingerprint(fibers))]).toEqual(STACKED_RIBS[name]);
    else throw new Error(`${name} should be a wire that is tied in or a rib`);
  });

  it.each(ribCases.filter(({ step }) => step.op === "rib_helix"))("$name: the turns that tie it off, what they leave, and its wire on the way to be broken off, are bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const outcome = stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "rib" || !outcome.off) throw new Error(`${name} should be built, and tied off`);
    const { wrap, over, top } = outcome.off;
    const left = [over, top].map(({ radii_mm, cornerRadii_mm }) => {
      const hash = createHash("sha256");
      for (const array of [radii_mm, cornerRadii_mm]) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
      return hash.digest("hex").slice(0, 16);
    });
    const prints = [whipFingerprint(wrap), ...left, ...RIB_TIE_POSES.map((pose) => tubeFingerprint(ribAt(outcome.rib, pose)))];
    expect(prints).toEqual(STACKED_RIB_TIES[name]);
    expect(new Set(prints).size).toBe(prints.length);
  });

  it.each(MADE_RIBS)("$name: its wire, the rest of it and the fibers it catches are bit for bit what was recorded", ({ name, armature, size, tie, params, pose = RIB_DONE }) => {
    const g = buildArmature(armature, size);
    const bare = bareRadiusProfile(g);
    const tied = tie ? wireTieIn({ material: params.material, station: params.from }, g, bare, bare, 4127, materials, "thread_8_0_red") : undefined;
    const [front, rear] = [Math.min(params.from, params.to), Math.max(params.from, params.to)];
    const body = fiberWrap({ material: "pt_fibers_natural", from: rear, to: front, turns: 9, profile: { type: "constant", r_mm: g.bareRadius_mm + 0.4 } }, g, tied?.over ?? bare, 4127, materials);
    const made = ribHelix(params, g, body.over, 4127, materials, tied);
    expect([tubeFingerprint(ribAt(made, pose)), ribFingerprint(made), fiberFingerprint(caughtUnder(made, body.fibers!, pose))]).toEqual(MADE_RIB_PRINTS[name]);
  });

  it("has a recorded fingerprint for every library step that ties in a wire or winds a rib, and none left over, and no two are the same", () => {
    expect(ribCases).toHaveLength(2);
    expect(Object.keys(STACKED_RIBS).sort()).toEqual(ribCases.map(({ name }) => name).sort());
    // The poses are of one rib, so of them only the wire and the fibers differ from the finished one's.
    const prints = [...Object.values(STACKED_RIBS).flat(), ...Object.values(MADE_RIB_PRINTS).flatMap(([tube, , caught]) => [tube, caught])];
    expect(new Set(prints).size).toBe(prints.length);
    expect(prints).toHaveLength(2 + 3 + 2 * 5);
  });

  it("notices one number that has changed, in the wire, in what binds it, and in what a rib's poses are made from", () => {
    const g = buildArmature(nymph, "14");
    const bare = bareRadiusProfile(g);
    const tied = wireTieIn({ material: "copper_wire_small", station: 1 }, g, bare, bare, 0, materials, "thread_8_0_black");
    expect(wireTieFingerprint(structuredClone(tied))).toBe(wireTieFingerprint(tied));
    expect(wireTieFingerprint({ ...tied, station: tied.station - 1e-9 })).not.toBe(wireTieFingerprint(tied));
    expect(wireTieFingerprint({ ...tied, free_mm: tied.free_mm.map((x, i) => (i === 7 ? x + 1e-9 : x)) })).not.toBe(wireTieFingerprint(tied));
    const made = ribHelix({ material: "copper_wire_small", from: 1, to: 0.5, turns: 3 }, g, bare, 0, materials, tied);
    expect(ribFingerprint(structuredClone(made))).toBe(ribFingerprint(made));
    expect(tubeFingerprint(structuredClone(made.geometry))).toBe(tubeFingerprint(made.geometry));
    for (const key of ["middles_mm", "ways", "outs", "gone", "rides_mm", "stands", "stood"] as const) {
      const changed = structuredClone(made);
      changed.motion[key][4]! += 1e-9;
      expect(ribFingerprint(changed), key).not.toBe(ribFingerprint(made));
    }
    const moved = structuredClone(made.geometry);
    moved.positions[5]! += 1e-3;
    expect(tubeFingerprint(moved)).not.toBe(tubeFingerprint(made.geometry));
  });
});

/** A fingerprint of everything a whip_finish makes: the thread and its surface as any other thread's, and its own numbers. */
function whipFingerprint(result: WhipFinishResult): string {
  const hash = createHash("sha256");
  hash.update(wrapFingerprint(result));
  const { totalTurns, turns, span, band_mm, level_mm, width_mm } = result;
  hash.update(Buffer.from(Float64Array.of(totalTurns, turns, span.from, span.to, ...band_mm, level_mm, width_mm).buffer));
  return hash.digest("hex").slice(0, 16);
}

/** The turns that tie each library body off, as the step runner builds them, with the surface the body and they leave, and its fibers as they were wound. Recorded when they came, and again when the bodies came to be tied in: the thorax's turns lie on the thread that is led there. */
const STACKED_TIE_OFFS: Record<string, readonly [turns: string, over: string, wound: string]> = {
  "pheasant-tail-nymph-bh abdomen": ["81c8d6f2b53211cf", "527b106e40275846", "86ce90900485e955"],
  "pheasant-tail-nymph-bh thorax": ["a42ae7a5520a706c", "4eb8118bbd71c329", "1d76e54c351fddf9"],
};

type Outcome = StepOutcome | undefined;
type Built = Extract<StepOutcome, { readonly status: "built" }>;
function tieOffPrints(outcome: Outcome): readonly string[] {
  if (outcome?.status !== "built" || outcome.kind !== "shell" || !outcome.ties?.off || !outcome.wound) throw new Error("it should be a body that is built, and tied off");
  const { wrap, over, flat_mm, past } = outcome.ties.off;
  const left = createHash("sha256").update(JSON.stringify(past));
  for (const array of [over.radii_mm, over.cornerRadii_mm, Float64Array.of(flat_mm)]) left.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return [whipFingerprint(wrap), left.digest("hex").slice(0, 16), fiberFingerprint(outcome.wound)];
}

describe("recorded tie-offs", () => {
  it.each(shellCases)("$name: the turns that tie it off, and its fibers before them, are bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    expect(tieOffPrints(stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => candidate.step === step))).toEqual(STACKED_TIE_OFFS[name]);
  });

  it("has a recorded fingerprint for every library body, and none left over, and no two are the same", () => {
    expect(Object.keys(STACKED_TIE_OFFS).sort()).toEqual(shellCases.map(({ name }) => name).sort());
    expect(new Set(Object.values(STACKED_TIE_OFFS).flat()).size).toBe(6);
  });
});

/** A fingerprint of what ties a body in: its fibers, and the rest of it, with the surface the body is wound on. */
const holdFingerprint = ({ fibers, wrap, bindTurns, span, exit_mm, exits, core }: Hold): readonly [fibers: string, rest: string] => {
  const rest = createHash("sha256").update(wrapFingerprint(wrap));
  for (const array of [exits, core.radii_mm, core.cornerRadii_mm, Float64Array.of(bindTurns, wrap.totalTurns, span.from, span.to, exit_mm)]) rest.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
  return [fiberFingerprint({ barbs: fibers, barbules: fibers }), rest.digest("hex").slice(0, 16)];
};

/** The poses a free end is recorded in: as it hangs, half taken up, on the way round, as the body's last turn is on, going under the thread, going away once it is cut, and half lifted to be cut. */
const strandPoses = ({ way: { turns } }: Strand): readonly StrandPose[] => [
  { take: 0, wound: 0, tie: 0, trim: 0 },
  { take: 0.5, wound: 0, tie: 0, trim: 0 },
  { take: 1, wound: 0.3 * turns, tie: 0, trim: 0 },
  { take: 1, wound: turns, tie: 0, trim: 0 },
  { take: 1, wound: turns, tie: 0.2, trim: 0 },
  { take: 1, wound: turns, tie: 1, trim: 0.4 },
  { take: 1, wound: turns, tie: 1, lift: 0.5, trim: 0 },
];
const strandFingerprints = (strand: Strand): readonly string[] => strandPoses(strand).map((pose) => fiberFingerprint(strandAt(strand, pose)));

/** What ties each library body in, as the step runner builds it, and its free end in some poses. Recorded when they came. The thread that ties the thorax in was recorded again when the rib came to be tied off: 50 of its 514 vertices, all of them under the hook, go over the end of the rib's wire there, up to 0.095 mm further out. */
const STACKED_TIE_INS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh abdomen": ["35a32e488504f536", "89a4b4a874ad5ea4", "cc1890797e32bb66", "744efdce9a73f065", "213c34bf88b8f73d", "ede8898df21191b2", "5c5bf182bb605f61", "a4ebe748201a4229", "1b3e643672518781"],
  "pheasant-tail-nymph-bh thorax": ["a6d1a0eff23edf5c", "06d383c2fc72124c", "d847c551b119a19d", "eaf3a0e5278720fa", "b12f7298a84ffd40", "66e9eed37ff5b7a8", "3381a61f8bf5bb81", "ea73adf6ea717cbe", "5ff4521e8b603751"],
};

function heldBy(outcome: Outcome): { readonly hold: Hold; readonly strand: Strand } {
  if (outcome?.status !== "built" || outcome.kind !== "shell" || !outcome.ties?.hold || !outcome.ties.strand) throw new Error("it should be a body that is built, tied in, and has a free end");
  return { hold: outcome.ties.hold, strand: outcome.ties.strand };
}

describe("recorded tie-ins and free ends", () => {
  const tiesOf = (name: string, armature: Armature, size: string): { readonly hold: Hold; readonly strand: Strand } => {
    const pattern = patterns.find((candidate) => name.startsWith(`${candidate.id} `))!;
    return heldBy(stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => name === `${pattern.id} ${candidate.step.id}`));
  };

  it.each(shellCases)("$name: what ties it in, and its free end in seven poses, are bit for bit what was recorded", ({ name, armature, size }) => {
    const { hold, strand } = tiesOf(name, armature, size);
    expect([...holdFingerprint(hold), ...strandFingerprints(strand)]).toEqual(STACKED_TIE_INS[name]);
  });

  it("has a recorded fingerprint for every library body, and none left over, and no two are the same", () => {
    expect(Object.keys(STACKED_TIE_INS).sort()).toEqual(shellCases.map(({ name }) => name).sort());
    expect(new Set(Object.values(STACKED_TIE_INS).flat()).size).toBe(18);
  });

  it("notices one number that has changed, in the thread, in the surface under the body, and in what the free end's poses are made from", () => {
    const { name, armature, size } = shellCases[0]!;
    const { hold, strand } = tiesOf(name, armature, size);
    const [fibers, rest] = holdFingerprint(hold);
    const others = [structuredClone(hold), structuredClone(hold), structuredClone(hold), { ...hold, exit_mm: hold.exit_mm + 1e-12 }];
    others[0]!.wrap.geometry.positions[7]! += 1e-3;
    others[1]!.core.radii_mm[200]! += 1e-12;
    others[2]!.exits[3]! += 1e-12;
    for (const other of others) expect(holdFingerprint(other)).toEqual([fibers, expect.not.stringMatching(rest)]);
    const paler = structuredClone(hold);
    paler.fibers.shade[5]! += 1e-3;
    expect(holdFingerprint(paler)).toEqual([expect.not.stringMatching(fibers), rest]);
    const shorter = structuredClone(strand);
    shorter.way.lengths_mm[2]! -= 1e-3;
    strandFingerprints(shorter).forEach((print, n) => expect(print, `pose ${n}`).not.toBe(strandFingerprints(strand)[n]));
  });
});

/** A fingerprint of the loose end a thread starts with. */
const endFingerprint = ({ cord, radius_mm, heldPieces, leaves_mm }: ThreadEnd): string =>
  createHash("sha256")
    .update(tubeFingerprint(cord))
    .update(Buffer.from(Float64Array.of(radius_mm, heldPieces, ...leaves_mm).buffer))
    .digest("hex")
    .slice(0, 16);

/** Each library whip_finish, as the step runner builds it: the thread, and then the fibers of the wing case it holds and of each body it presses, when it is done, with 0.4 of a turn on and with 1.4. The nymph's thorax ends behind its turns now, so it presses none. Recorded when the whip finish came, and again when the bodies came to be tied off: its turns are where they were, but the surface under them is not. And again when they came to be tied in, for the same reason: the foot of its first turn, inside the bead, goes down no further than the thread led there. And again when its turns came to go toward the eye: the moment at 0.4 of a turn came with that, for the first turn at the rear takes the legs down now. The finished turns' outer face is 0.019 mm from where it was at the most and 0.006 on average, the nymph's surface is 0.0035 mm higher in front of the band and else as it was, no leg has moved, and of their barbules one point has, by 0.020 mm: it is right at the end of what the turns press behind them, and that fades out now. */
const STACKED_WHIPS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh whip": ["928393fb1ba14e74", "39c1c880753ec454", "7432ab7d171487b0", "799a83a99ac35082"],
  "red-frances-tube head": ["aecd80a92af4fa29"],
};

/** Made-up ones on a bare armature, for what the library's do not have: one turn, many turns at the front end, a round tube, the default count. Those of more than one turn were recorded again when the turns came to go toward the eye. One turn goes round in place, and is what it was. */
const MADE_WHIPS: readonly { name: string; armature: Armature; size: string; params: WhipFinishParams; legs_mm?: number }[] = [
  { name: "one turn at station 0.5 of the size 14 hook", armature: nymph, size: "14", params: { station: 0.5, turns: 1 } },
  { name: "12 turns at the front end of the 10 mm hex tube, over legs", armature: hexTube, size: "10mm", params: { station: 0, turns: 12 }, legs_mm: 0.08 },
  { name: "the turns a step gets that gives none, at the rear end of the 25 mm round tube", armature: plasticTube, size: "25mm", params: { station: 1 } },
];
const MADE_WHIP_PRINTS: Record<string, string> = {
  "one turn at station 0.5 of the size 14 hook": "b03ce7e0b14e12b1",
  "12 turns at the front end of the 10 mm hex tube, over legs": "47bef4b9ab3065d6",
  "the turns a step gets that gives none, at the rear end of the 25 mm round tube": "3a0cb4839ba723d4",
};

/** The loose end of the first thread of each library pattern, and of the made-up one's. Recorded when it came. */
const THREAD_ENDS: Record<string, string> = {
  "pheasant-tail-nymph-bh base": "3ec5a4cd12fb0003",
  "red-frances-tube base": "5d055e1b1ce5b66b",
  "bead-then-thread base": "efa68c734982113e",
};

/** The turns, the legs under them and the herl beside them, done, with 0.4 of a turn on and with 1.4, of the whip finish at this place among the steps. */
function whipPrints(steps: readonly StepOutcome[], at: number): readonly string[] {
  const outcome = steps[at]!;
  if (outcome.status !== "built" || outcome.kind !== "whip") throw new Error("it should be a whip finish that is built");
  const { whip, holds, presses } = outcome;
  const folded = holds === undefined ? undefined : steps[holds];
  const held = [whip.turns, 0.4, 1.4].flatMap((wound) => (folded?.status === "built" && folded.kind === "wing_case" ? [fiberFingerprint(wingCaseAt(folded.wingCase, WING_DONE, { by: whip, wound }).fibers)] : []));
  const pressed = presses.flatMap(({ step: of, fibers }) => [fibers, ...[0.4, 1.4].map((wound) => pressedByTurns(whip, fibersNow(steps.slice(0, at), of)!, wound))].map(fiberFingerprint));
  return [whipFingerprint(whip), ...held, ...pressed];
}

describe("recorded whip finishes, and the end the thread starts with", () => {
  it.each(whipCases)("$name: as the step runner builds it, with the legs under it and the herl beside it, it is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const { steps } = stackSteps(pattern, buildArmature(armature, size), materials);
    expect(whipPrints(steps, steps.findIndex((candidate) => candidate.step === step))).toEqual(STACKED_WHIPS[name]);
  });

  it.each(MADE_WHIPS)("$name: bit for bit what was recorded", ({ name, armature, size, params, legs_mm }) => {
    const g = buildArmature(armature, size);
    expect(whipFingerprint(whipFinish(params, g, bareRadiusProfile(g), 0, materials, "thread_8_0_red", undefined, legs_mm))).toBe(MADE_WHIP_PRINTS[name]);
  });

  /** The first thread of each pattern: a later one goes on with it, and is started over nothing. */
  const firstThreads = wrapCases.filter(({ step }) => threadPatterns.some(({ steps }) => steps.find(({ op }) => op === "thread_wrap") === step));

  it.each(firstThreads)("$name: the loose end it is started over is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = threadPatterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const outcome = stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "thread" || !outcome.start) throw new Error(`${name} should be built, over a loose end`);
    expect(endFingerprint(outcome.start)).toBe(THREAD_ENDS[name]);
  });

  it("has a recorded fingerprint for every library whip_finish and every first thread, and none left over, and no two are the same", () => {
    expect(whipCases).toHaveLength(2);
    expect(Object.keys(STACKED_WHIPS).sort()).toEqual(whipCases.map(({ name }) => name).sort());
    expect(firstThreads.length).toBeLessThan(wrapCases.length);
    expect(Object.keys(THREAD_ENDS).sort()).toEqual(firstThreads.map(({ name }) => name).sort());
    const prints = [STACKED_WHIPS, MADE_WHIP_PRINTS, THREAD_ENDS].flatMap((recorded) => Object.values(recorded).flat());
    expect(new Set(prints).size).toBe(prints.length);
    expect(prints).toHaveLength(4 + 1 + 3 + 3);
  });

  it("notices one number that has changed, in the turns and in the loose end", () => {
    const g = buildArmature(nymph, "14");
    const whip = whipFinish({ station: 0.5 }, g, bareRadiusProfile(g), 0, materials, "thread_8_0_black");
    expect(whipFingerprint(structuredClone(whip))).toBe(whipFingerprint(whip));
    expect(whipFingerprint({ ...whip, level_mm: whip.level_mm + 1e-9 })).not.toBe(whipFingerprint(whip));
    expect(whipFingerprint({ ...whip, span: { ...whip.span, to: whip.span.to + 1e-9 } })).not.toBe(whipFingerprint(whip));
    const moved = structuredClone(whip);
    moved.geometry.normals[5]! += 1e-3;
    expect(whipFingerprint(moved)).not.toBe(whipFingerprint(whip));
    const { steps } = stackSteps({ seed: 0, steps: [{ id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.5, to: 1 } }] }, g, materials);
    const laid = steps[0]!;
    if (laid.status !== "built" || laid.kind !== "thread" || !laid.start) throw new Error("the thread should be built, over a loose end");
    expect(endFingerprint(structuredClone(laid.start))).toBe(endFingerprint(laid.start));
    expect(endFingerprint({ ...laid.start, heldPieces: laid.start.heldPieces + 1 })).not.toBe(endFingerprint(laid.start));
  });
});

/** Fingerprints of a head cement: everything it makes and the surface it leaves, and then the drop on its way and the film half spread. */
function cementFingerprints(result: CementResult): string[] {
  const print = (...arrays: readonly (Float32Array | Float64Array | Uint32Array)[]): string => {
    const hash = createHash("sha256").update(result.material);
    for (const array of arrays) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    return hash.digest("hex").slice(0, 16);
  };
  const of = ({ positions, normals, wet, vertexCount }: CementCoat) => [positions, normals, wet, Float64Array.of(vertexCount)];
  const { coat, indices, over, span, filmIndexCount, filmVertexCount, motion } = result;
  const { feet, faces, thick_mm, away_mm, furthest_mm, at, out, radius_mm, half_mm } = motion;
  return [
    print(...of(coat), indices, over.radii_mm, over.cornerRadii_mm, Float64Array.of(span.from, span.to, filmIndexCount, filmVertexCount), feet, faces, thick_mm, away_mm, Float64Array.of(furthest_mm, ...at, ...out, radius_mm, half_mm)),
    print(...of(cementAt(result, { touch: 0.5, spread: 0 }))),
    print(...of(cementAt(result, { touch: 1, spread: 0.4 }))),
  ];
}

/** Each library head_cement as the step runner builds it, and one on three turns on the flats of a hex tube: the finished film, the drop half way to the thread, and the film 0.4 of the way on. Recorded when they came, and again when the turns under them came to go toward the eye: no point of the nymph's film is more than 0.017 mm from where it was. */
const CEMENTS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh cement": ["b2ddb6a70610c609", "43dcd6641226b666", "3e5b39fb56708ece"],
  "three turns on a hex tube": ["e198d8c35a39df49", "af733d04a67ed81e", "9c36689f4c0fadf8"],
};

describe("recorded head cements", () => {
  const onHex = (): CementResult => {
    const g = buildArmature(hexTube, "10mm");
    const whip = whipFinish({ station: 0.4 }, g, bareRadiusProfile(g), 0, materials, "thread_8_0_black");
    return headCement({ material: LIBRARY_CEMENT, on: "whip" }, g, whip.over, 0, materials, whip);
  };

  it.each(cementCases)("$name: as the step runner builds it, with two of its poses, it is bit for bit what was recorded", ({ name, armature, size, step }) => {
    const pattern = patterns.find((candidate) => name === `${candidate.id} ${step.id}`)!;
    const outcome = stackSteps(pattern, buildArmature(armature, size), materials).steps.find((candidate) => candidate.step === step);
    if (outcome?.status !== "built" || outcome.kind !== "cement") throw new Error(`${name} should be built`);
    expect(cementFingerprints(outcome.cement)).toEqual(CEMENTS[name]);
  });

  it("three turns on a hex tube: bit for bit what was recorded", () => {
    expect(cementFingerprints(onHex())).toEqual(CEMENTS["three turns on a hex tube"]);
  });

  it("has recorded fingerprints for every library head_cement and none left over, and no two are the same", () => {
    expect(Object.keys(CEMENTS).sort()).toEqual([...cementCases.map(({ name }) => name), "three turns on a hex tube"].sort());
    expect(new Set(Object.values(CEMENTS).flat()).size).toBe(2 * 3);
  });

  it("notices one number that has changed", () => {
    const made = onHex();
    expect(cementFingerprints(structuredClone(made))).toEqual(cementFingerprints(made));
    const others = [structuredClone(made), structuredClone(made), structuredClone(made)];
    others[0]!.coat.wet[70]! += 1e-3;
    others[1]!.over.radii_mm[100]! += 1e-12;
    // The one the drop is nearest to, which is wet early on.
    const near = made.motion.away_mm.reduce((best, away, v, all) => (away < all[best]! ? v : best), 0);
    others[2]!.motion.thick_mm[near]! += 1e-6;
    for (const other of others) expect(cementFingerprints(other)[0]).not.toBe(cementFingerprints(made)[0]);
    expect(cementFingerprints(others[2]!)[2]).not.toBe(cementFingerprints(made)[2]);
  });
});

/** The prints of a thread in hand: its line, what it lays on the hook, and the free thread at three moments of every piece. */
function handFingerprints({ pieces, laid, ...rest }: ThreadInHand): readonly string[] {
  const print = (...parts: readonly (string | Float64Array | Float32Array | Uint32Array)[]): string => {
    const hash = createHash("sha256");
    for (const part of parts) hash.update(typeof part === "string" ? part : Buffer.from(part.buffer, part.byteOffset, part.byteLength));
    return hash.digest("hex").slice(0, 16);
  };
  const poses = pieces.flatMap((_, piece) => [0, 0.4, 1].map((share) => freeThreadAt({ pieces, laid, ...rest }, { piece, share })));
  return [
    print(JSON.stringify(rest), ...pieces.flatMap(({ turns, line, ...piece }) => [JSON.stringify(piece), turns, line])),
    print(String(laid.vertexCount), laid.positions, laid.normals, laid.u, laid.indices),
    print(JSON.stringify(poses)),
  ];
}
/** Recorded when it came, and again when the turns of a whip finish came to go toward the eye: the thread goes to the rear edge of the band and is cut at its front, 0.36 mm further forward than before on the nymph and 0.48 on the Red Frances. */
const HANDS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh": ["082780c85bb73fc6", "47250e5410ace07f", "30ae24e0786bd771"],
  "red-frances-tube": ["392ad2619bf0de19", "d92558f7d3177f5a", "c776f44755f28e79"],
};
/** The nymph's long ways: the turn that takes the thread out of the way of its rib, those to the bead, where the base for its thorax starts, and those from the bead back to where that is tied in. */
const WAYS = { rib: "72febf4d5e571176", thorax_base: "1e5fa839762c6454" };

describe("recorded threads in hand", () => {
  const handsOf = (pattern: (typeof patterns)[number]) => {
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, geometry, materials);
    return { steps, hands: threadsInHand(steps, geometry, materials) };
  };

  it.each(patterns)("$id: its one thread, from its first turn to its cut, is bit for bit what was recorded", (pattern) => {
    const { hands } = handsOf(pattern);
    expect(hands).toHaveLength(1);
    expect(handFingerprints(hands[0]!)).toEqual(HANDS[pattern.id]);
  });

  it("the nymph's long ways are bit for bit what was recorded, each on the outcome of the step it leads to, and no other step has one", () => {
    const ways = patterns.flatMap((pattern) => handsOf(pattern).steps.flatMap((outcome) => (outcome.status === "built" && "ahead" in outcome && outcome.ahead ? [[outcome.step.id, wrapFingerprint(outcome.ahead)]] : [])));
    expect(ways).toEqual(Object.entries(WAYS));
  });

  it("has recorded fingerprints for every pattern and none left over, no two the same, and notices one number that has changed", () => {
    expect(Object.keys(HANDS).sort()).toEqual(patterns.map(({ id }) => id).sort());
    expect(new Set([...Object.values(HANDS).flat(), ...Object.values(WAYS)]).size).toBe(2 * 3 + 2);
    const [hand] = handsOf(patterns[0]!).hands;
    const prints = handFingerprints(hand!);
    expect(handFingerprints(structuredClone(hand!))).toEqual(prints);
    const [longer, moved] = [{ ...hand!, held_mm: hand!.held_mm + 1e-9 }, structuredClone(hand!)];
    moved.laid.positions[7]! += 1e-3;
    expect(handFingerprints(longer)[0]).not.toBe(prints[0]);
    expect(handFingerprints(moved)).toEqual([prints[0], expect.not.stringMatching(prints[1]!), prints[2]]);
  });
});

/**
 * The second half that the nymph had until its wing case came to be folded from
 * the butts of its third bunch (fromTips.ts), as it was recorded in the tables
 * above while it was the library's: the bunch, the thorax with its herl, its
 * tie-off and its tie-in, the wing case, the whip finish, the head cement and the
 * thread in hand. A pattern that has such steps gets the same fly as ever. Its
 * whip finish, its cement and its thread were recorded again when the turns of a
 * whip finish came to go toward the eye. Finished, no point of the case or the
 * legs has moved, 3 points of the herl have, by 0.013 mm at the most, and the
 * turns and the film are as near to where they were as the library's nymph's.
 */
const FROM_TIPS = {
  bunch: ["80f68788d3f4ec7e", "ae8b35459a59f31a"],
  thorax: ["fdbfba74a77186ce", "3f9b474d06d7200d"],
  tieOff: ["8c382a9d6a62f9d8", "e47ab18a4da3ae18", "828c3085978b5cfe"],
  tieIn: ["c4ed0dc5afa60534", "79692228adea05dc", "fc2ae4f4119f91ba", "df71226478458a16", "d07b2536828a964e", "ca8e27085b5c5c07", "d05ac2119585149e", "4665db486cf9627b", "9cf5a2a439814c00"],
  wingcase: ["2990268173f3f540", "fd7f6a880c8e8504"],
  whip: ["8fe4af1a1ea66716", "b54a2a0a3f74db48", "51f5c2fbe2371ba6", "df2cb143b3da5b65", "1dadfd753a6d95c7", "343fafa515456dd8", "1dadfd753a6d95c7"],
  cement: ["b8bac9aa03822686", "9a08a796e11680f1", "654d741e9fba3ae7"],
  hand: ["c72540d08eb73fb5", "2d73cb896856c375", "38373f9e1003b93f"],
};

describe("recorded second half of a nymph whose wing case is folded from tips", () => {
  const pattern = fromTips(patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!);
  const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
  const { steps } = stackSteps(pattern, geometry, materials);
  const nth = (id: string): number => steps.findIndex(({ step }) => step.id === id);
  const built = <K extends Built["kind"]>(id: string, kind: K): Extract<Built, { readonly kind: K }> => {
    const outcome = steps[nth(id)]!;
    if (outcome.status !== "built" || outcome.kind !== kind) throw new Error(`${id} should be a built ${kind}`);
    return outcome as Extract<Built, { readonly kind: K }>;
  };

  it("is bit for bit what was recorded", () => {
    const thorax = built("thorax", "shell");
    const { hold, strand } = heldBy(thorax);
    expect({
      bunch: bunchPrints(built("wingcase_tiein", "tie_in").tieIn),
      thorax: [shellFingerprint(thorax.shell), fiberFingerprint(thorax.shell.fibers!)],
      tieOff: tieOffPrints(thorax),
      tieIn: [...holdFingerprint(hold), ...strandFingerprints(strand)],
      wingcase: casePrints(built("wingcase", "wing_case").wingCase),
      whip: whipPrints(steps, nth("whip")),
      cement: cementFingerprints(built("cement", "cement").cement),
      hand: threadsInHand(steps, geometry, materials).flatMap(handFingerprints),
    }).toEqual(FROM_TIPS);
  });
});

/** Where each end of a library fly is cut, and how the scissors lie there, in the order of its steps, with the thread itself last. That was recorded again when the turns of a whip finish came to go toward the eye: it is cut where the last of them is, beside the bead. */
const CUTS: Record<string, readonly string[]> = {
  "pheasant-tail-nymph-bh": ["ab673361ad35d4ed", "35643d75578c0fe4", "d59314c0840e58af", "c04c1fb5b1707c41", "f0778d432fdd730e", "bccbb2e699db9d5d"],
  "red-frances-tube": ["3c31c9b4f0409431", "4bfe30d4c0751e94"],
};

describe("recorded cuts", () => {
  const cutsOf = (pattern: (typeof patterns)[number]): readonly Cut[] => {
    const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, geometry, materials);
    const ends = steps.flatMap((outcome) => {
      if (outcome.status !== "built") return [];
      if (outcome.kind === "thread") return [outcome.start?.cut];
      if (outcome.kind === "tail") return [outcome.tail.butts?.cut];
      if (outcome.kind === "shell") return [outcome.ties?.strand?.cut];
      return outcome.kind === "wing_case" ? [outcome.wingCase.fromButts?.cut] : [];
    });
    return [...ends, ...threadsInHand(steps, geometry, materials).map(({ cut }) => cut)].filter((cut) => cut !== undefined);
  };
  const cutPrint = ({ at, end, lies, opens, past_mm }: Cut): string => createHash("sha256").update(Buffer.from(Float64Array.of(...at, ...end, ...lies, ...opens, past_mm).buffer)).digest("hex").slice(0, 16);

  it.each(patterns.map((pattern) => ({ name: pattern.id, pattern })))("$name: every cut is bit for bit what was recorded", ({ name, pattern }) => {
    expect(cutsOf(pattern).map(cutPrint)).toEqual(CUTS[name]);
  });

  it("has recorded fingerprints for every pattern and none left over, no two the same, and notices one number that has changed", () => {
    expect(Object.keys(CUTS).sort()).toEqual(patterns.map(({ id }) => id).sort());
    expect(new Set(Object.values(CUTS).flat()).size).toBe(6 + 2);
    const [cut] = cutsOf(patterns[0]!);
    expect(cutPrint(structuredClone(cut!))).toBe(cutPrint(cut!));
    expect(cutPrint({ ...cut!, past_mm: cut!.past_mm + 1e-12 })).not.toBe(cutPrint(cut!));
  });
});
