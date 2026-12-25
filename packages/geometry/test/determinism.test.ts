import { describe, expect, it } from "vitest";
import {
  armatureMesh,
  bareRadiusProfile,
  bead,
  buildArmature,
  caughtUnder,
  cementAt,
  fibersNow,
  fiberWrap,
  frameAtStation,
  headCement,
  herlWrap,
  MAX_WRAP_SEGMENTS,
  pressedByTurns,
  pressedUnder,
  ribAt,
  ribHelix,
  samplePath,
  sinCos,
  stackSteps,
  tailTieIn,
  threadWrap,
  tieIn,
  waistTieIn,
  whipFinish,
  WING_DONE,
  wingCase,
  wingCaseAt,
  wingFromButts,
  wireTieIn,
  wireWrap,
  type ArmatureGeometry,
  type BeadResult,
  type CementPose,
  type FiberBundle,
  type FiberSet,
  type FiberWrapParams,
  type RibHelixParams,
  type ShellResult,
  type TailResult,
  type TailTieInParams,
  type WingPose,
  type WireWrapParams,
  type WireWrapResult,
} from "../src/index";
import { armatureCases, hexTube, library, LIBRARY_BEAD, LIBRARY_CEMENT, LIBRARY_FIBERS, LIBRARY_HERL, LIBRARY_LEAD, LIBRARY_WIRE, materials, nymph, patterns, plasticTube, wireCases, withBeads, type Hook } from "./fixtures";
import { turnOf } from "../src/trig";

const bytes = (array: Float64Array | Float32Array | Uint32Array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);

/** Made-up beads beside the library's: one with a plain bore, and one wide enough for the library's tubes. */
const beads = withBeads({ plain_3_0: { od_mm: 3.0, bore_mm: 1.1, boreStyle: "plain" }, tube_bead: { od_mm: 5.0, bore_mm: 3.2, boreStyle: "countersunk" } });
const beadCases = [
  { name: "the library's bead at station 0 of the size 14 hook", armature: nymph, size: "14", material: LIBRARY_BEAD, station: 0 },
  { name: "a plain bead at station 0.4 of the size 16 hook", armature: nymph, size: "16", material: "plain_3_0", station: 0.4 },
  { name: "a wide bead at station 0.2 of the hex tube", armature: hexTube, size: "10mm", material: "tube_bead", station: 0.2 },
  { name: "a wide bead at station 0.5 of the round tube", armature: plasticTube, size: "25mm", material: "tube_bead", station: 0.5 },
] as const;

describe("determinism", () => {
  it.each(armatureCases)("$name: the same input gives byte-identical buffers, whatever was built in between", ({ armature, size }) => {
    const first = buildArmature(armature, size);
    const firstMesh = armatureMesh(first);
    const firstSamples = first.paths.map((path) => samplePath(path));
    // Build other things in between, to catch state leaking from one call to the next.
    armatureMesh(buildArmature(nymph, size === "14" ? "16" : "14"));
    armatureMesh(buildArmature(library.treble_salmon!, "12"));
    armatureMesh(buildArmature(hexTube, "10mm"));
    const second = buildArmature(armature, size);
    const secondMesh = armatureMesh(second);

    expect(second).toEqual(first);
    for (const key of ["positions", "normals", "indices"] as const) {
      expect(bytes(secondMesh[key]).equals(bytes(firstMesh[key]))).toBe(true);
    }
    expect(secondMesh.groups).toEqual(firstMesh.groups);
    second.paths.forEach((path, k) => {
      const samples = samplePath(path);
      for (const key of ["s_mm", "positions", "tangents", "normals", "binormals", "radii_mm", "segments"] as const) {
        expect(bytes(samples[key]).equals(bytes(firstSamples[k]![key]))).toBe(true);
      }
      expect(bytes(path.starts_mm).equals(bytes(first.paths[k]!.starts_mm))).toBe(true);
      expect(bytes(path.startNormals).equals(bytes(first.paths[k]!.startNormals))).toBe(true);
    });
    expect(bytes(bareRadiusProfile(second).radii_mm).equals(bytes(bareRadiusProfile(first).radii_mm))).toBe(true);
    expect(bytes(bareRadiusProfile(second).cornerRadii_mm).equals(bytes(bareRadiusProfile(first).cornerRadii_mm))).toBe(true);
  });

  it("returns fresh arrays, so a caller that edits one cannot corrupt the next build", () => {
    const a = armatureMesh(buildArmature(nymph, "14"));
    a.positions.fill(0);
    const b = armatureMesh(buildArmature(nymph, "14"));
    expect(b.positions.some((x) => x !== 0)).toBe(true);
  });

  it("shares no vector between builds: editing a frame or a segment of one geometry leaves the next build alone", () => {
    const untouched = structuredClone(buildArmature(nymph, "14"));
    const g = buildArmature(nymph, "14");
    // The types say readonly, so this takes a cast. Plain JavaScript and in-place vector libraries need none.
    const writable = (v: readonly number[]) => v as number[];
    const frame = frameAtStation(g, 0.5);
    writable(frame.tangent)[0] = -1;
    writable(frame.position)[0] = 99;
    writable(frame.normal)[1] = -1;
    // Editing a frame does not reach the geometry it came from.
    expect(g).toEqual(untouched);
    expect(frameAtStation(g, 0.5).tangent).toEqual([1, 0, 0]);
    // Editing the geometry itself does not reach the next build.
    for (const segment of g.paths[0]!.segments) {
      if (segment.kind === "line") {
        writable(segment.dir).fill(7);
        writable(segment.start).fill(7);
      } else {
        for (const v of [segment.center, segment.u, segment.v, segment.axis]) writable(v).fill(7);
      }
    }
    g.paths[0]!.starts_mm.fill(7);
    g.paths[0]!.startNormals.fill(7);
    expect(buildArmature(nymph, "14")).toEqual(untouched);
    expect(frameAtStation(buildArmature(nymph, "16"), 1).position).toEqual([9.8, 0, 0]);
  });

  it("shares no vector between the bends of one hook: wrecking one path leaves the others, and the next build, alone", () => {
    const writable = (v: readonly number[]) => v as number[];
    const wreck = (g: ArmatureGeometry, k: number) => {
      for (const segment of g.paths[k]!.segments) {
        const vectors = segment.kind === "line" ? [segment.dir, segment.start] : [segment.center, segment.u, segment.v, segment.axis];
        for (const v of vectors) writable(v).fill(7);
      }
      for (const knot of g.paths[k]!.radiusKnots) writable(knot).fill(7);
      g.paths[k]!.starts_mm.fill(7);
      g.paths[k]!.startNormals.fill(7);
    };
    for (const [hook, size] of [[library.double_salmon as Hook, "8"], [library.treble_salmon as Hook, "12"]] as const) {
      const untouched = structuredClone(buildArmature(hook, size));
      for (let k = 0; k < hook.points; k++) {
        const g = buildArmature(hook, size);
        wreck(g, k);
        g.paths.forEach((path, other) => {
          if (other !== k) expect(path).toEqual(untouched.paths[other]);
        });
        expect(buildArmature(hook, size)).toEqual(untouched);
      }
    }
  });

  it("shares no vector between tubes: wrecking one tube's path leaves the next build of any tube alone", () => {
    const writable = (v: readonly number[]) => v as number[];
    const untouched = [structuredClone(buildArmature(hexTube, "6mm")), structuredClone(buildArmature(plasticTube, "15mm"))];
    for (const [tube, size] of [[hexTube, "6mm"], [plasticTube, "15mm"]] as const) {
      const g = buildArmature(tube, size);
      const frame = frameAtStation(g, 0.5);
      writable(frame.position).fill(99);
      writable(frame.normal).fill(99);
      for (const segment of g.paths[0]!.segments) {
        if (segment.kind !== "line") throw new Error("a tube is one straight line");
        writable(segment.start).fill(7);
        writable(segment.dir).fill(7);
      }
      for (const knot of g.paths[0]!.radiusKnots) writable(knot).fill(7);
      g.paths[0]!.starts_mm.fill(7);
      g.paths[0]!.startNormals.fill(7);
      expect(buildArmature(hexTube, "6mm")).toEqual(untouched[0]);
      expect(buildArmature(plasticTube, "15mm")).toEqual(untouched[1]);
    }
  });
});

describe("determinism of the bead", () => {
  const sameBytes = (a: BeadResult, b: BeadResult) => {
    for (const key of ["positions", "normals", "indices"] as const) expect(bytes(b.geometry.mesh[key]).equals(bytes(a.geometry.mesh[key]))).toBe(true);
    for (const key of ["radii_mm", "cornerRadii_mm"] as const) expect(bytes(b.over[key]).equals(bytes(a.over[key]))).toBe(true);
  };

  it.each(beadCases)("$name: the same input gives byte-identical buffers and the same numbers, whatever was built in between", ({ armature, size, material, station }) => {
    const g = buildArmature(armature, size);
    const first = bead({ material, station }, g, bareRadiusProfile(g), 0, beads);
    // Build other things in between, to catch state leaking from one call to the next.
    const other = buildArmature(nymph, size === "14" ? "16" : "14");
    bead({ material: "plain_3_0", station: 0.1 }, other, bareRadiusProfile(other), 9, beads);
    const tube = buildArmature(plasticTube, "15mm");
    bead({ material: "tube_bead", station: 0.3 }, tube, bareRadiusProfile(tube), 3, beads);
    threadWrap({ material: "thread_8_0_black", from: 0.9, to: 0.3 }, other, bareRadiusProfile(other), 1, materials);
    // A fresh geometry and a fresh surface, built from the same input.
    const again = buildArmature(armature, size);
    const second = bead({ material, station }, again, bareRadiusProfile(again), 0, beads);

    sameBytes(first, second);
    expect(second).toEqual(first);
    expect(second.geometry.mesh.groups).toEqual(first.geometry.mesh.groups);
    // Every number is the same to the last bit, the sign of a zero included.
    const numbers = ({ geometry, seat, slide, span }: BeadResult) => {
      const { position, tangent, normal, binormal } = seat.frame;
      return Float64Array.of(geometry.length_mm, geometry.od_mm, geometry.bore_mm, geometry.mesh.vertexCount, seat.path, seat.s_mm, ...position, ...tangent, ...normal, ...binormal, slide.from_mm, slide.to_mm, span.from, span.to);
    };
    expect(bytes(numbers(second)).equals(bytes(numbers(first)))).toBe(true);
    expect(second.keepOut).toEqual(first.keepOut);
  });

  it("returns fresh arrays and a fresh frame, so a caller that edits one bead cannot corrupt the next, the surface it was given or the armature", () => {
    const g = buildArmature(nymph, "14");
    const untouched = structuredClone(g);
    const under = bareRadiusProfile(g);
    const before = structuredClone(under);
    const reference = structuredClone(bead({ material: LIBRARY_BEAD, station: 0 }, g, under, 0, beads));
    const a = bead({ material: LIBRARY_BEAD, station: 0 }, g, under, 0, beads);
    // The types say readonly, so this takes a cast. Plain JavaScript and in-place vector libraries need none.
    const writable = (v: readonly number[]) => v as number[];
    a.geometry.mesh.positions.fill(7);
    a.geometry.mesh.normals.fill(7);
    a.geometry.mesh.indices.fill(7);
    a.over.radii_mm.fill(7);
    a.over.cornerRadii_mm.fill(7);
    for (const v of [a.seat.frame.position, a.seat.frame.tangent, a.seat.frame.normal, a.seat.frame.binormal]) writable(v).fill(7);
    expect(under).toEqual(before);
    expect(g).toEqual(untouched);
    expect(bead({ material: LIBRARY_BEAD, station: 0 }, g, under, 0, beads)).toEqual(reference);
  });

  it("does not write to its params, the surface, the armature or the materials library", () => {
    const g = buildArmature(hexTube, "10mm");
    const params = { material: "tube_bead", station: 0.2 };
    const under = bareRadiusProfile(g);
    const before = structuredClone({ g, params, under, beads });
    bead(params, g, under, 0, beads);
    expect({ g, params, under, beads }).toEqual(before);
    // Frozen all the way down, it still builds: nothing it is given is written to, even in passing.
    const freeze = <T>(value: T): T => {
      if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
        Object.freeze(value);
        for (const inner of Object.values(value)) freeze(inner);
      }
      return value;
    };
    const frozen = bead(freeze({ ...params }), freeze(structuredClone(g)), under, 0, freeze(structuredClone(beads)));
    expect(frozen).toEqual(bead(params, g, under, 0, beads));
  });
});

/** Coils of wire: the library's own step between the stations the pattern gives, and made-up ones the other way round, with turns given, and on a tube. */
const coilCases: readonly { name: string; armature: Hook | typeof plasticTube; size: string; params: WireWrapParams }[] = [
  ...wireCases.map(({ name, armature, size, step }) => ({ name: `${name}, on the bare armature`, armature: armature as Hook, size, params: step.params })),
  { name: "7.5 open turns of lead toward the eye, counter", armature: nymph, size: "14", params: { material: LIBRARY_LEAD, from: 0.8, to: 0.3, turns: 7.5, direction: "counter" } },
  { name: "touching turns of copper wire on the round tube", armature: plasticTube, size: "25mm", params: { material: "copper_wire_small", from: 0.1, to: 0.3 } },
];

describe("determinism of the wire", () => {
  const sameBytes = (a: WireWrapResult, b: WireWrapResult) => {
    for (const key of ["positions", "normals", "u", "indices"] as const) expect(bytes(b.geometry[key]).equals(bytes(a.geometry[key]))).toBe(true);
    for (const key of ["radii_mm", "cornerRadii_mm"] as const) expect(bytes(b.over[key]).equals(bytes(a.over[key]))).toBe(true);
  };

  it.each(coilCases)("$name: the same input gives byte-identical buffers and the same numbers, whatever was built in between", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const first = wireWrap(params, g, bareRadiusProfile(g), 0, materials);
    // Build other things in between, to catch state leaking from one call to the next.
    const other = buildArmature(nymph, size === "14" ? "16" : "14");
    wireWrap({ material: LIBRARY_LEAD, from: 0.9, to: 0.2, direction: "counter" }, other, bareRadiusProfile(other), 9, materials);
    const tube = buildArmature(plasticTube, "15mm");
    wireWrap({ material: "copper_wire_small", from: 0.3, to: 0.7, turns: 9 }, tube, bareRadiusProfile(tube), 3, materials);
    threadWrap({ material: "thread_8_0_black", from: 0.9, to: 0.3 }, other, bareRadiusProfile(other), 1, materials);
    bead({ material: LIBRARY_BEAD, station: 0.1 }, other, bareRadiusProfile(other), 2, materials);
    // A fresh geometry and a fresh surface, built from the same input.
    const again = buildArmature(armature, size);
    const second = wireWrap(params, again, bareRadiusProfile(again), 0, materials);

    sameBytes(first, second);
    expect(second).toEqual(first);
    // Every number is the same to the last bit, the sign of a zero included.
    const numbers = ({ geometry, span, totalTurns }: WireWrapResult) =>
      Float64Array.of(geometry.vertexCount, geometry.sectionCount, geometry.segmentCount, geometry.sides, span.from, span.to, totalTurns);
    expect(bytes(numbers(second)).equals(bytes(numbers(first)))).toBe(true);
    expect(second.material).toBe(first.material);
  });

  it("the nymph's coil as the step runner builds it is byte for byte the same from one run to the next, and each run builds its own", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const coilOf = () => {
      const g = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
      const outcome = stackSteps(pattern, g, materials).steps.find(({ step }) => step.op === "wire_wrap");
      if (outcome?.status !== "built" || outcome.kind !== "wire") throw new Error("the nymph's lead wire is built");
      return outcome;
    };
    const first = coilOf();
    const second = coilOf();
    sameBytes(first.wrap, second.wrap);
    expect(second.wrap).toEqual(first.wrap);
    expect(second.seated).toEqual(first.seated);
    expect(second.wrap).not.toBe(first.wrap);
    expect(second.wrap.geometry.positions).not.toBe(first.wrap.geometry.positions);
  });

  it("returns fresh arrays, so a caller that edits one coil cannot corrupt the next, the surface it was given or the armature", () => {
    const g = buildArmature(nymph, "14");
    const untouched = structuredClone(g);
    const under = bareRadiusProfile(g);
    const before = structuredClone(under);
    const params = wireCases[0]!.step.params;
    const reference = structuredClone(wireWrap(params, g, under, 0, materials));
    const a = wireWrap(params, g, under, 0, materials);
    a.geometry.positions.fill(7);
    a.geometry.normals.fill(7);
    a.geometry.u.fill(7);
    a.geometry.indices.fill(7);
    a.over.radii_mm.fill(7);
    a.over.cornerRadii_mm.fill(7);
    expect(under).toEqual(before);
    expect(g).toEqual(untouched);
    expect(wireWrap(params, g, under, 0, materials)).toEqual(reference);
  });

  it("does not write to its params, the surface, the armature or the materials library", () => {
    const g = buildArmature(plasticTube, "25mm");
    const params: WireWrapParams = { material: "copper_wire_small", from: 0.6, to: 0.2, turns: 12, direction: "counter" };
    const under = bareRadiusProfile(g);
    const before = structuredClone({ g, params, under, materials });
    wireWrap(params, g, under, 0, materials);
    expect({ g, params, under, materials }).toEqual(before);
    // Frozen all the way down, it still builds: nothing it is given is written to, even in passing.
    const freeze = <T>(value: T): T => {
      if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
        Object.freeze(value);
        for (const inner of Object.values(value)) freeze(inner);
      }
      return value;
    };
    const frozen = wireWrap(freeze({ ...params }), freeze(structuredClone(g)), under, 0, freeze(structuredClone(materials)));
    expect(frozen).toEqual(wireWrap(params, g, under, 0, materials));
  });
});

/** Shells of each profile type, on hooks and on the round tube, growing both ways, with ends on samples and between them. */
const shellTypes: readonly { name: string; armature: Hook | typeof plasticTube; size: string; params: FiberWrapParams }[] = [
  { name: "a taper of six turns on the size 14 hook", armature: nymph, size: "14", params: { material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: { type: "linear", r0_mm: 0.45, r1_mm: 0.8 } } },
  { name: "a bulb on the size 16 hook", armature: nymph, size: "16", params: { material: LIBRARY_FIBERS, from: 0.31, to: 0.62, turns: 3, profile: { type: "bulb", rMax_mm: 0.9 } } },
  {
    name: "a spline on the size 14 hook",
    armature: nymph,
    size: "14",
    params: { material: LIBRARY_FIBERS, from: 0.9, to: 0.123, turns: 8, profile: { type: "spline", points: [[0, 0.4], [0.3, 0.8], [0.7, 0.5], [1, 0.6]] } },
  },
  { name: "a cigar on the whole 25 mm round tube", armature: plasticTube, size: "25mm", params: { material: LIBRARY_FIBERS, from: 0, to: 1, turns: 20, profile: { type: "cigar", rMax_mm: 3 } } },
];

describe("determinism of the body shells", () => {
  const sameBytes = (a: ShellResult, b: ShellResult) => {
    for (const key of ["positions", "normals", "u", "indices"] as const) expect(bytes(b.geometry[key]).equals(bytes(a.geometry[key]))).toBe(true);
    for (const key of ["stations", "radii_mm"] as const) expect(bytes(b.geometry.rings[key]).equals(bytes(a.geometry.rings[key]))).toBe(true);
    for (const key of ["radii_mm", "cornerRadii_mm"] as const) expect(bytes(b.over[key]).equals(bytes(a.over[key]))).toBe(true);
  };

  it.each(shellTypes)("$name: the same input gives byte-identical buffers and the same numbers, whatever was built in between", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const first = fiberWrap(params, g, bareRadiusProfile(g), 0, materials);
    // Build other things in between, to catch state leaking from one call to the next.
    const other = buildArmature(nymph, size === "14" ? "16" : "14");
    herlWrap({ material: LIBRARY_HERL, from: 0.2, to: 0.9, turns: 5, profile: { type: "bulb", rMax_mm: 1.2 } }, other, bareRadiusProfile(other), 9, materials);
    wireWrap({ material: LIBRARY_LEAD, from: 0.9, to: 0.2 }, other, bareRadiusProfile(other), 9, materials);
    bead({ material: LIBRARY_BEAD, station: 0.1 }, other, bareRadiusProfile(other), 2, materials);
    // A fresh geometry and a fresh surface, built from the same input.
    const again = buildArmature(armature, size);
    const second = fiberWrap(params, again, bareRadiusProfile(again), 0, materials);

    sameBytes(first, second);
    expect(second).toEqual(first);
    const numbers = ({ geometry, span, totalTurns }: ShellResult) => Float64Array.of(geometry.vertexCount, geometry.ringCount, geometry.sides, span.from, span.to, totalTurns);
    expect(bytes(numbers(second)).equals(bytes(numbers(first)))).toBe(true);
  });

  it("the nymph's two shells as the step runner builds them are byte for byte the same from one run to the next, and each run builds its own", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const shellsOf = () => stackSteps(pattern, buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials).steps.flatMap((outcome) => (outcome.status === "built" && outcome.kind === "shell" ? [outcome] : []));
    const first = shellsOf();
    const second = shellsOf();
    expect(first).toHaveLength(2);
    first.forEach((outcome, i) => {
      sameBytes(outcome.shell, second[i]!.shell);
      expect(second[i]!.shell).toEqual(outcome.shell);
      expect(second[i]!.seated).toEqual(outcome.seated);
      expect(second[i]!.shell.geometry.positions).not.toBe(outcome.shell.geometry.positions);
    });
  });

  it("returns fresh arrays, so a caller that edits one shell cannot corrupt the next, the surface it was given or the armature", () => {
    const g = buildArmature(nymph, "14");
    const untouched = structuredClone(g);
    const under = bareRadiusProfile(g);
    const before = structuredClone(under);
    const { params } = shellTypes[0]!;
    const reference = structuredClone(fiberWrap(params, g, under, 0, materials));
    const { geometry, over } = fiberWrap(params, g, under, 0, materials);
    for (const array of [geometry.positions, geometry.normals, geometry.u, geometry.indices, geometry.rings.stations, geometry.rings.radii_mm, over.radii_mm, over.cornerRadii_mm]) array.fill(7);
    expect(under).toEqual(before);
    expect(g).toEqual(untouched);
    expect(fiberWrap(params, g, under, 0, materials)).toEqual(reference);
  });

  it("does not write to its params, the surface, the armature or the materials library", () => {
    // Frozen all the way down, it still builds: nothing it is given is written to, even in passing.
    const freeze = <T>(value: T): T => {
      if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
        Object.freeze(value);
        for (const inner of Object.values(value)) freeze(inner);
      }
      return value;
    };
    for (const { armature, size, params } of shellTypes) {
      const g = buildArmature(armature, size);
      const under = bareRadiusProfile(g);
      const before = structuredClone({ g, params, under, materials });
      const made = fiberWrap(params, g, under, 0, materials);
      expect({ g, params, under, materials }).toEqual(before);
      expect(fiberWrap(freeze(structuredClone(params)), freeze(structuredClone(g)), under, 0, freeze(structuredClone(materials)))).toEqual(made);
    }
  });
});

/** A tail as long as the nymph's body, one spread wide that goes round the bend, and thick ones on a tube. */
const tailTypes: readonly { name: string; armature: Hook | typeof plasticTube; size: string; params: TailTieInParams }[] = [
  { name: "a tail of six fibers on the size 14 hook", armature: nymph, size: "14", params: { material: LIBRARY_FIBERS, station: 1, count: 6, length: { ratio: 0.78 }, splay_deg: 8 } },
  { name: "18 fibers round the size 16 hook", armature: nymph, size: "16", params: { material: LIBRARY_FIBERS, station: 0.95, count: 18, length: { mm: 8 }, splay_deg: 30 } },
  { name: "stems on the 25 mm round tube", armature: plasticTube, size: "25mm", params: { material: "hackle_stems_ginger", station: 1, count: 12, length: { mm: 18 } } },
];
const TAIL_THREAD = "thread_8_0_black";

describe("determinism of the fibers", () => {
  /** Every buffer of a tail, or of the fibers on a body. */
  type Fibered = Pick<TailResult | ShellResult, "fibers">;
  const buffersOf = ({ fibers }: Fibered) =>
    [fibers!.barbs, fibers!.barbules].flatMap((set) => [set.starts, set.positions, set.radii_mm, set.u, set.along, set.shade, set.depth]);
  const sameBytes = (a: readonly (Float32Array | Uint32Array)[], b: readonly (Float32Array | Uint32Array)[]) => {
    expect(b).toHaveLength(a.length);
    a.forEach((array, i) => expect(bytes(b[i]!).equals(bytes(array))).toBe(true));
  };

  it.each(tailTypes)("$name: the same input gives byte-identical buffers, whatever was built in between, and another seed gives others", ({ armature, size, params }) => {
    const build = (seed: number) => {
      const g = buildArmature(armature, size);
      return tailTieIn(params, g, bareRadiusProfile(g), seed, materials, TAIL_THREAD);
    };
    const first = build(11);
    const other = build(12);
    const second = build(11);
    sameBytes(buffersOf(first), buffersOf(second));
    expect({ ...second, fibers: null }).toEqual({ ...first, fibers: null });
    expect(bytes(other.fibers.barbs.positions).equals(bytes(first.fibers.barbs.positions))).toBe(false);
  });

  it.each(shellTypes)("the fibers of $name: the same input gives byte-identical buffers, twisted or not, and another seed gives others", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    for (const twistFibers of [true, false]) {
      const build = (seed: number) => fiberWrap({ ...params, twistFibers }, g, bareRadiusProfile(g), seed, materials);
      const first = build(11);
      const other = build(12);
      sameBytes(buffersOf(first), buffersOf(build(11)));
      expect(bytes(other.fibers!.barbs.positions).equals(bytes(first.fibers!.barbs.positions))).toBe(false);
    }
  });

  /** Every bundle of fibers the step runner makes of the nymph, each under its step's id. */
  const nymphsFibers = (): (Fibered & { readonly name: string })[] => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    return stackSteps(pattern, buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials).steps.flatMap((outcome) => {
      const name = outcome.step.id;
      if (outcome.status !== "built") return [];
      switch (outcome.kind) {
        case "tail":
          return [{ name, fibers: outcome.tail.fibers }];
        case "tie_in":
          return [{ name, fibers: outcome.tieIn.fibers }];
        case "shell":
          return [{ name, fibers: outcome.shell.fibers }];
        case "rib":
          return outcome.presses.map(({ step, fibers }) => ({ name: `step ${step}, caught`, fibers }));
        case "wing_case":
          return [{ name, fibers: outcome.wingCase.fibers }, { name: `${name}, cut away`, fibers: outcome.wingCase.spare }, ...outcome.presses.map(({ step, fibers }) => ({ name: `step ${step}, pressed`, fibers }))];
        default:
          return [];
      }
    });
  };

  it("the nymph's fibers as the step runner builds them, all of them, are byte for byte the same from one run to the next, and each run builds its own", () => {
    const [first, second] = [nymphsFibers(), nymphsFibers()];
    expect(first.map(({ name }) => name)).toEqual(["tail", "abdomen", "step 5, caught", "wingcase_tiein", "thorax", "wingcase", "wingcase, cut away", "step 9, pressed"]);
    first.forEach((made, i) => {
      sameBytes(buffersOf(made), buffersOf(second[i]!));
      expect(second[i]!.fibers!.barbs.positions).not.toBe(made.fibers!.barbs.positions);
    });
  });

  /** A bunch, a body with herl on it and a wing case, each on what the one before left. */
  const folded = (seed: number) => {
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g);
    const tied = tieIn({ material: LIBRARY_FIBERS, station: 0.6, count: 8 }, g, under, seed, materials, TAIL_THREAD);
    const body = herlWrap({ material: LIBRARY_HERL, from: 0.6, to: 0.3, turns: 5, profile: { type: "bulb", rMax_mm: 1 } }, g, tied.over, seed, materials);
    const made = wingCase({ tieIn: "bunch", from: 0.6, to: 0.3, legsFromTips: 2 }, g, body.over, seed, materials, TAIL_THREAD, tied);
    return { g, under, tied, body, made };
  };

  it("a bunch, herl and a wing case: the same input gives byte-identical buffers, whatever was built in between, and another seed gives others", () => {
    const every = ({ tied, body, made }: ReturnType<typeof folded>) => [tied, body, made, { fibers: made.spare }].map(buffersOf);
    const first = every(folded(11));
    const other = every(folded(12));
    const second = every(folded(11));
    first.forEach((buffers, i) => {
      sameBytes(buffers, second[i]!);
      // The herls themselves are wound at an even pace: it is their flue the seed is for, so it is a barbule's place that is looked at.
      expect(bytes(other[i]![8]!).equals(bytes(buffers[8]!))).toBe(false);
    });
  });

  it("a wing case's poses are byte for byte the same whenever they are asked for and in whatever order, and are made of fresh arrays", () => {
    const { made } = folded(11);
    const poses: readonly WingPose[] = [{ fold: 0, collar: 0, sweep: 0 }, { fold: 0.4, collar: 0, sweep: 0 }, { fold: 1, collar: 0.5, sweep: 0 }, { fold: 1, collar: 1, sweep: 0.5 }, WING_DONE];
    const at = (pose: WingPose) => wingCaseAt(made, pose);
    const first = poses.map(at);
    const back = [...poses].reverse().map(at).reverse();
    first.forEach((pose, i) => {
      sameBytes(buffersOf(pose), buffersOf(back[i]!));
      sameBytes(buffersOf({ fibers: pose.spare }), buffersOf({ fibers: back[i]!.spare }));
    });
    sameBytes(buffersOf(made), buffersOf(first[4]!));
    for (const set of [first[0]!.fibers.barbs, first[0]!.fibers.barbules, first[0]!.spare.barbs, first[0]!.spare.barbules]) set.positions.fill(7);
    sameBytes(buffersOf(at(poses[0]!)), buffersOf(back[0]!));
  });

  it("neither writes to what it was given: the surface under it, or the bunch a wing case folds", () => {
    const { g, under, tied, body, made } = folded(11);
    const before = { bare: Array.from(bareRadiusProfile(g).radii_mm), bunch: buffersOf(folded(11).tied).map((array) => bytes(array).toString("base64")) };
    for (const array of [...buffersOf(made), ...buffersOf({ fibers: made.spare }), made.over.radii_mm, made.over.cornerRadii_mm, made.wrap.geometry.positions]) array.fill(7);
    expect(Array.from(under.radii_mm)).toEqual(before.bare);
    expect(buffersOf(tied).map((array) => bytes(array).toString("base64")).every((each, i) => each === before.bunch[i])).toBe(true);
    expect(Array.from(body.over.radii_mm)).toEqual(Array.from(folded(11).body.over.radii_mm));
  });

  it("a tail is built of fresh arrays, and does not write to its params, the surface, the armature or the materials library", () => {
    const freeze = <T>(value: T): T => {
      if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
        Object.freeze(value);
        for (const inner of Object.values(value)) freeze(inner);
      }
      return value;
    };
    for (const { armature, size, params } of tailTypes) {
      const g = buildArmature(armature, size);
      const under = bareRadiusProfile(g);
      const before = structuredClone({ g, params, under, materials });
      const reference = tailTieIn(params, g, under, 0, materials, TAIL_THREAD);
      const wrecked = tailTieIn(freeze(structuredClone(params)), freeze(structuredClone(g)), under, 0, freeze(structuredClone(materials)), TAIL_THREAD);
      for (const array of [...buffersOf(wrecked), wrecked.over.radii_mm, wrecked.over.cornerRadii_mm, wrecked.wrap.geometry.positions]) array.fill(7);
      expect({ g, params, under, materials }).toEqual(before);
      const again = tailTieIn(params, g, under, 0, materials, TAIL_THREAD);
      sameBytes(buffersOf(reference), buffersOf(again));
      expect(again.over).toEqual(reference.over);
    }
  });
});

describe("sinCos", () => {
  it("stays within an absolute error of 2e-16 of Math.sin and Math.cos, out to a million radians", () => {
    let worst = 0;
    const probe = (x: number) => {
      const [s, c] = sinCos(x);
      worst = Math.max(worst, Math.abs(s - Math.sin(x)), Math.abs(c - Math.cos(x)));
    };
    for (let i = 0; i <= 20000; i++) probe(-4 * Math.PI + (8 * Math.PI * i) / 20000);
    for (let i = 0; i <= 20000; i++) probe(-1e6 + i * 99.99371);
    for (let i = 0; i <= 2000; i++) probe(1e6 - i * 0.0137);
    // Multiples of pi / 2, where one of the two results crosses zero.
    for (let k = -600000; k <= 600000; k += 997) probe((k * Math.PI) / 2);
    expect(worst).toBeLessThan(2e-16);
  });

  it("stays on the unit circle and handles the easy angles", () => {
    expect(sinCos(0)).toEqual([0, 1]);
    for (const x of [0.1, 1, 2, 3, 4, 5, 6, -1, -2.5, 100, -1000]) {
      const [s, c] = sinCos(x);
      expect(Math.abs(s * s + c * c - 1)).toBeLessThan(4e-16);
    }
    expect(sinCos(Math.PI / 2)[0]).toBe(1);
    expect(sinCos(Math.PI)[1]).toBe(-1);
    expect(sinCos(-Math.PI / 2)[0]).toBe(-1);
    expect(Math.abs(sinCos(Math.PI / 6)[0] - 0.5)).toBeLessThan(2e-16);
  });

  it("gives these exact bits on every engine", () => {
    // Recorded from this implementation. If another JavaScript engine ever gives different bits here,
    // the promise of identical buffers on every device is broken and this test says so.
    expect(sinCos(1)).toEqual([0.8414709848078965, 0.5403023058681398]);
    expect(sinCos(0.5)).toEqual([0.479425538604203, 0.8775825618903728]);
    expect(sinCos(2.5)).toEqual([0.5984721441039564, -0.8011436155469337]);
    expect(sinCos(-4)).toEqual([0.7568024953079282, -0.6536436208636119]);
    // These two differ from V8's Math.cos(0.7) and Math.sin(2) in the last bit, so a sinCos that
    // quietly handed the work to the engine would fail here.
    expect(sinCos(0.7)).toEqual([0.644217687237691, 0.7648421872844884]);
    expect(sinCos(2)).toEqual([0.9092974268256816, -0.4161468365471424]);
    expect(sinCos(1e6)).toEqual([-0.34999350217129294, 0.9367521275331447]);
  });

  it("rejects angles that are not numbers, and angles past its supported range", () => {
    expect(() => sinCos(Number.NaN)).toThrow(/finite/);
    expect(() => sinCos(Infinity)).toThrow(/finite/);
    expect(() => sinCos(1e6 + 1)).toThrow(/takes angles up to 1000000 radians/);
    expect(() => sinCos(-1e22)).toThrow(/takes angles up to 1000000 radians/);
    expect(sinCos(-1e6)).toEqual([0.34999350217129294, 0.9367521275331447]);
  });
});

/** A rib that takes a wire tied in before it, both ways round and at two sizes, and one without on a tube, toward the rear. */
const ribTypes: readonly { name: string; armature: Hook | typeof plasticTube; size: string; tie: boolean; params: RibHelixParams }[] = [
  { name: "a rib of six turns to station 0.4 on the size 14 hook", armature: nymph, size: "14", tie: true, params: { material: LIBRARY_WIRE, from: 1, to: 0.4, turns: 6, direction: "counter", embed: 0.3 } },
  { name: "a rib on the size 16 hook, the standard way", armature: nymph, size: "16", tie: true, params: { material: LIBRARY_WIRE, from: 0.95, to: 0.35, turns: 4.5 } },
  { name: "a rib of lead on the 25 mm round tube, toward the rear", armature: plasticTube, size: "25mm", tie: false, params: { material: LIBRARY_LEAD, from: 0.1, to: 0.8, turns: 9, embed: 0 } },
];

describe("determinism of a wire that is tied in and of the rib it becomes", () => {
  const poses = [{ take: 0, wind: 0 }, { take: 0.4, wind: 0 }, { take: 1, wind: 0.7 }, { take: 1, wind: 1 }];
  /** All a rib step makes: the wire tied in where there is one, a body on that, the rib, its poses, and the fibers it has caught in each. */
  const build = ({ armature, size, tie, params }: (typeof ribTypes)[number]) => {
    const g = buildArmature(armature, size);
    const bare = bareRadiusProfile(g);
    const tied = tie ? wireTieIn({ material: params.material, station: params.from }, g, bare, bare, 5, materials, TAIL_THREAD) : undefined;
    const body = fiberWrap({ material: LIBRARY_FIBERS, from: 1, to: 0.1, turns: 12, profile: { type: "constant", r_mm: g.bareRadius_mm + 0.4 } }, g, tied?.over ?? bare, 5, materials);
    const rib = ribHelix(params, g, body.over, 5, materials, tied);
    return { g, bare, tied, body, rib, posed: poses.map((pose) => ({ wire: ribAt(rib, pose), caught: caughtUnder(rib, body.fibers!, pose) })) };
  };
  const arraysOf = ({ tied, rib, posed }: ReturnType<typeof build>) => [
    ...(tied ? [tied.geometry.positions, tied.geometry.normals, tied.geometry.u, tied.geometry.indices, tied.wrap.geometry.positions, tied.free_mm, tied.over.radii_mm, tied.over.cornerRadii_mm] : []),
    ...[rib.geometry, ...posed.map(({ wire }) => wire)].flatMap(({ positions, normals, u, indices }) => [positions, normals, u, indices]),
    ...[rib.over.radii_mm, rib.over.cornerRadii_mm, rib.motion.middles_mm, rib.motion.ways, rib.motion.outs, rib.motion.gone, rib.motion.rides_mm, rib.motion.stands, rib.motion.stood],
    ...posed.flatMap(({ caught }) => [caught.barbs, caught.barbules]).flatMap(({ positions, depth }) => [positions, depth]),
  ];

  it.each(ribTypes)("$name: the same input gives byte-identical buffers, whatever was built in between", (type) => {
    const first = build(type);
    build(ribTypes[type === ribTypes[0] ? 1 : 0]!);
    const [was, now] = [arraysOf(first), arraysOf(build(type))];
    expect(now).toHaveLength(was.length);
    was.forEach((array, i) => expect(bytes(now[i]!).equals(bytes(array)), `array ${i}`).toBe(true));
  });

  it("neither writes to what it is given, and each returns arrays of its own, so a caller that edits one cannot corrupt the next", () => {
    for (const type of ribTypes) {
      const { g, bare, tied, body } = build(type);
      const [bareBefore, overBefore, tiedBefore] = [structuredClone(bare), structuredClone(body.over), structuredClone(tied)];
      const reference = build(type);
      const spoiled = ribHelix(type.params, g, body.over, 5, materials, tied);
      for (const array of [spoiled.geometry.positions, spoiled.over.radii_mm, spoiled.over.cornerRadii_mm, spoiled.motion.middles_mm, spoiled.motion.stood]) array.fill(7);
      const same = (a: Float32Array | Float64Array, b: Float32Array | Float64Array) => expect(bytes(a).equals(bytes(b))).toBe(true);
      same(bare.radii_mm, bareBefore.radii_mm);
      same(body.over.radii_mm, overBefore.radii_mm);
      if (tied && tiedBefore) same(tied.free_mm, tiedBefore.free_mm);
      same(ribHelix(type.params, g, body.over, 5, materials, tied).geometry.positions, reference.rib.geometry.positions);
    }
  });

  it("the nymph's own rib, the turns that tie it off, what they leave and its wire on the way to be broken off are byte for byte the same from one build to the next, and nothing that was built before is written to", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const ribOf = (size: string) => {
      const { steps, kept } = stackSteps(pattern, buildArmature(library[pattern.armature.model]!, size), materials);
      const outcome = steps[6]!;
      if (outcome.status !== "built" || outcome.kind !== "rib" || !outcome.off) throw new Error("the nymph's rib is tied off");
      const { rib, off, presses } = outcome;
      const wires = [{ take: 1, wind: 0.95, break: 0 }, { take: 1, wind: 1, break: 0 }, { take: 1, wind: 1, break: 0.4 }, { take: 1, wind: 1, break: 0.9 }, { take: 1, wind: 1, break: 1 }].map((pose) => ribAt(rib, pose));
      const { surface, below, top, core } = kept.steps[6]!.left;
      return {
        found: kept.steps[5]!.left.surface.radii_mm,
        arrays: [
          ...[rib.geometry, off.wrap.geometry, ...wires].flatMap(({ positions, normals, u, indices }) => [positions, normals, u, indices]),
          ...[rib.low!, off.over, off.top, surface, below, top, core].flatMap(({ radii_mm, cornerRadii_mm }) => [radii_mm, cornerRadii_mm]),
          ...presses.flatMap(({ fibers: { barbs, barbules } }) => [barbs.positions, barbules.positions, barbules.depth]),
        ],
      };
    };
    const first = ribOf("14");
    const copy = structuredClone(first);
    ribOf("16");
    const second = ribOf("14");
    expect(second.arrays).toHaveLength(first.arrays.length);
    for (const now of [first, second]) {
      expect(bytes(now.found).equals(bytes(copy.found))).toBe(true);
      now.arrays.forEach((array, i) => expect(bytes(array).equals(bytes(copy.arrays[i]!)), `array ${i}`).toBe(true));
    }
  });
});

describe("determinism of the head cement", () => {
  const wetted = (g = buildArmature(nymph, "14")) => {
    const whip = whipFinish({ station: 0.3, turns: 3 }, g, bareRadiusProfile(g), 0, materials, TAIL_THREAD);
    return headCement({ material: LIBRARY_CEMENT, on: "whip" }, g, whip.over, 0, materials, whip);
  };
  const buffersOf = ({ coat, indices, over, motion }: ReturnType<typeof wetted>) => [coat.positions, coat.normals, coat.wet, indices, over.radii_mm, over.cornerRadii_mm, motion.feet, motion.faces, motion.thick_mm, motion.away_mm];

  it("the same input gives byte-identical buffers, and so do its poses, whenever they are asked for and in whatever order", () => {
    const first = wetted();
    wetted(buildArmature(hexTube, "10mm"));
    const second = wetted();
    buffersOf(second).forEach((array, i) => expect(bytes(array).equals(bytes(buffersOf(first)[i]!)), `buffer ${i}`).toBe(true));
    const poses: readonly CementPose[] = [{ touch: 0, spread: 0 }, { touch: 0.5, spread: 0 }, { touch: 1, spread: 0.1 }, { touch: 1, spread: 0.7 }, { touch: 1, spread: 1 }];
    const back = [...poses].reverse().map((pose) => cementAt(second, pose)).reverse();
    poses.map((pose) => cementAt(first, pose)).forEach((coat, i) => {
      for (const key of ["positions", "normals", "wet"] as const) expect(bytes(coat[key]).equals(bytes(back[i]![key])), `pose ${i}: ${key}`).toBe(true);
    });
  });
});

describe("turnOf", () => {
  it("is how far round a place is, in turns from 0 to 1, to the last few bits of what sinCos was given", () => {
    for (let k = 0; k < 4096; k++) {
      const turn = k / 4096;
      const [s, c] = sinCos(2 * Math.PI * turn);
      const off = Math.abs(turnOf(0.7 * c, 0.7 * s) - turn);
      expect(Math.min(off, 1 - off)).toBeLessThan(1e-15);
    }
    expect([turnOf(1, 0), turnOf(0, 1), turnOf(-1, 0), turnOf(0, -1)]).toEqual([0, 0.25, 0.5, 0.75]);
    expect(() => turnOf(0, 0)).toThrow("a place on the axis is not round it anywhere");
  });

  it("gives these exact bits on every engine", () => {
    // Recorded from this implementation, as sinCos's are.
    expect([turnOf(3, 1), turnOf(-0.2, 0.9), turnOf(-5, -4), turnOf(0.01, -2)]).toEqual([0.05120819117478336, 0.28480224363653195, 0.6073883562613613, 0.750795768084103]);
  });
});

describe("speed", () => {
  const switches = [
    { name: "the nymph hook", armature: nymph, sizes: ["14", "16"] },
    { name: "the double", armature: library.double_salmon as Hook, sizes: ["8", "10"] },
    { name: "the treble", armature: library.treble_salmon as Hook, sizes: ["12", "14"] },
    { name: "the hex tube", armature: hexTube, sizes: ["6mm", "10mm"] },
    { name: "the round tube", armature: plasticTube, sizes: ["15mm", "25mm"] },
  ] as const;

  it.each(switches)("regenerates $name when switching between two sizes in under 50 ms", ({ armature, sizes }) => {
    const rebuild = (size: string) => {
      const g = buildArmature(armature, size);
      bareRadiusProfile(g);
      return armatureMesh(g);
    };
    for (let i = 0; i < 20; i++) rebuild(sizes[i % 2]!);

    // The median of 31 switches: one stall on a shared CI machine cannot fail it, but a slow generator will.
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      rebuild(sizes[i % 2]!);
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(50);
  });

  it.each(armatureCases)("$name: the mesh stays small, which does not depend on the machine's clock", ({ armature, size }) => {
    const mesh = armatureMesh(buildArmature(armature, size));
    expect(mesh.vertexCount).toBeLessThanOrEqual(2000);
    expect(mesh.indices.length / 3).toBeLessThanOrEqual(4000);
  });

  it.each(beadCases)("builds $name in well under 50 ms", ({ armature, size, material, station }) => {
    const g = buildArmature(armature, size);
    const under = bareRadiusProfile(g);
    const build = () => bead({ material, station }, g, under, 0, beads);
    for (let i = 0; i < 20; i++) build();

    // The median of 31 builds, as for the armatures: one stall on a shared CI machine cannot fail it, but a slow generator will.
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(10);
  });

  it.each(beadCases)("$name: the bead's mesh stays small, which does not depend on the machine's clock", ({ armature, size, material, station }) => {
    const g = buildArmature(armature, size);
    const { mesh } = bead({ material, station }, g, bareRadiusProfile(g), 0, beads).geometry;
    expect(mesh.vertexCount).toBeLessThanOrEqual(1392);
    expect(mesh.indices.length / 3).toBeLessThanOrEqual(2496);
  });

  it.each(coilCases)("winds $name in well under 50 ms", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const under = bareRadiusProfile(g);
    const build = () => wireWrap(params, g, under, 0, materials);
    for (let i = 0; i < 20; i++) build();

    // The median of 31 builds, as for the armatures: one stall on a shared CI machine cannot fail it, but a slow generator will.
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(50);
  });

  it.each(shellTypes)("grows $name in well under 50 ms", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const under = bareRadiusProfile(g);
    const build = () => fiberWrap(params, g, under, 0, materials);
    for (let i = 0; i < 20; i++) build();

    // The median of 31 builds, as for the armatures: one stall on a shared CI machine cannot fail it, but a slow generator will.
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(20);
  });

  it.each(tailTypes)("ties in $name in well under 50 ms", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const under = bareRadiusProfile(g);
    const build = () => tailTieIn(params, g, under, 0, materials, TAIL_THREAD);
    for (let i = 0; i < 20; i++) build();
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(20);
  });

  /** The median of 31 runs, after a few that do not count: one stall on a shared CI machine cannot fail it, but a slow generator will. */
  const median_ms = (run: () => unknown): number => {
    for (let i = 0; i < 10; i++) run();
    const times = Array.from({ length: 31 }, () => {
      const started = performance.now();
      run();
      return performance.now() - started;
    });
    return times.sort((a, b) => a - b)[15]!;
  };

  it("ties in a bunch, winds herl and folds a wing case, each in well under 50 ms, and makes one of its poses in a part of a frame", () => {
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g);
    const bunch = () => tieIn({ material: LIBRARY_FIBERS, station: 0.6 }, g, under, 0, materials, TAIL_THREAD);
    const tied = bunch();
    const body = () => herlWrap({ material: LIBRARY_HERL, from: 0.6, to: 0.3, turns: 5, profile: { type: "bulb", rMax_mm: 1 } }, g, tied.over, 0, materials);
    const herl = body();
    const fold = () => wingCase({ tieIn: "bunch", from: 0.6, to: 0.3, legsFromTips: 3 }, g, herl.over, 0, materials, TAIL_THREAD, tied);
    const made = fold();
    expect(median_ms(bunch)).toBeLessThan(20);
    expect(median_ms(body)).toBeLessThan(20);
    expect(median_ms(fold)).toBeLessThan(25);
    // What a player makes anew for a frame of the fold: the bunch, and the herl it presses down.
    expect(median_ms(() => [wingCaseAt(made, { fold: 0.7, collar: 0, sweep: 0 }), pressedUnder(made, herl.fibers!, { fold: 0.7, collar: 0, sweep: 0 })])).toBeLessThan(10);
  });

  it("binds a bunch by its middle and folds a wing case from its butts, each in well under 50 ms, and makes a frame of any of its moves in a part of a frame", () => {
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g);
    const bind = () => waistTieIn({ material: LIBRARY_FIBERS, station: 0.3, tagTo: 0.6, pointing: "front", count: 12, length: { ratio: 0.5 }, buttLength: { ratio: 0.56 } }, g, under, 0, materials, TAIL_THREAD);
    const tied = bind();
    const herl = herlWrap({ material: LIBRARY_HERL, from: 0.6, to: 0.32, turns: 4, profile: { type: "bulb", rMax_mm: 1 } }, g, tied.over, 0, materials);
    const fold = () => wingFromButts({ tieIn: "bunch", from: 0.6, to: 0.28, legsFromTips: 6 }, g, herl.over, 0, materials, TAIL_THREAD, tied);
    const made = fold();
    expect(median_ms(bind)).toBeLessThan(20);
    expect(median_ms(fold)).toBeLessThan(25);
    for (const pose of [{ fold: 0, collar: 0, sweep: 0, part: 0.5 }, { fold: 0.7, collar: 0, sweep: 0 }, { fold: 1, collar: 0, sweep: 0.5 }, { ...WING_DONE, trim: 0.5 }]) {
      expect(median_ms(() => [wingCaseAt(made, pose), pressedUnder(made, herl.fibers!, pose)])).toBeLessThan(10);
    }
  });

  it("winds a whip finish in a part of a millisecond or two, and makes a frame of it, with the legs it holds and the herl it presses down, in under 10 ms", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const g = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, g, materials);
    const nth = (id: string) => pattern.steps.findIndex((step) => step.id === id);
    const [folded, last] = [steps[nth("wingcase")]!, steps[nth("whip")]!];
    if (folded.status !== "built" || folded.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    if (last.status !== "built" || last.kind !== "whip") throw new Error("the nymph's whip finish is built");
    expect(median_ms(() => whipFinish({ station: 0.08, turns: 4 }, g, folded.wingCase.over, 0, materials, TAIL_THREAD))).toBeLessThan(5);
    const before = steps.slice(0, nth("whip"));
    // What a player makes anew for a frame of the winding: the wing case with its legs on their way down, and the herl beside the turns.
    const frame = (wound: number) => [wingCaseAt(folded.wingCase, WING_DONE, { by: last.whip, wound }), last.presses.map(({ step }) => pressedByTurns(last.whip, fibersNow(before, step)!, wound))];
    for (const wound of [0.4, 2.5]) expect(median_ms(() => frame(wound))).toBeLessThan(10);
  });

  it("puts head cement on the nymph's whip finish, and makes a frame of it, each in a part of a millisecond or two", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const g = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const { steps } = stackSteps(pattern, g, materials);
    const nth = (id: string) => pattern.steps.findIndex((step) => step.id === id);
    const [whip, last] = [steps[nth("whip")]!, steps[nth("cement")]!];
    if (whip.status !== "built" || whip.kind !== "whip") throw new Error("the nymph's whip finish is built");
    if (last.status !== "built" || last.kind !== "cement") throw new Error("the nymph's head cement is built");
    expect(median_ms(() => headCement({ material: LIBRARY_CEMENT, on: "whip" }, g, whip.whip.over, 0, materials, whip.whip))).toBeLessThan(5);
    for (const pose of [{ touch: 0.5, spread: 0 }, { touch: 1, spread: 0.2 }]) expect(median_ms(() => cementAt(last.cement, pose))).toBeLessThan(5);
  });

  it("ties in a wire and winds a rib, each in well under 50 ms, and makes one of its poses in a part of a frame", () => {
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g);
    const tie = () => wireTieIn({ material: LIBRARY_WIRE, station: 1, tagTo: 0.4 }, g, under, under, 0, materials, TAIL_THREAD);
    const tied = tie();
    const body = fiberWrap({ material: LIBRARY_FIBERS, from: 1, to: 0.4, turns: 6, profile: { type: "linear", r0_mm: 0.45, r1_mm: 0.8 } }, g, tied.over, 0, materials);
    const rib = () => ribHelix({ material: LIBRARY_WIRE, from: 1, to: 0.4, turns: 6, direction: "counter" }, g, body.over, 0, materials, tied);
    const made = rib();
    expect(median_ms(tie)).toBeLessThan(20);
    expect(median_ms(rib)).toBeLessThan(20);
    // What a player makes anew for a frame of the winding: the wire, and the fibers it is wound over.
    for (const pose of [{ take: 0.6, wind: 0 }, { take: 1, wind: 0.6 }]) expect(median_ms(() => [ribAt(made, pose), caughtUnder(made, body.fibers!, pose)])).toBeLessThan(10);
  });

  it("the finished nymph's fibers, all of them together, are at most 90,000 triangles as the app draws them, about 75,000; and while the butts are cut, with what is then cut away, about 79,000", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const { steps } = stackSteps(pattern, buildArmature(library[pattern.armature.model]!, pattern.armature.size), materials);
    // A piece of a barb is a ridge of four triangles, and one of a barbule a strip of two.
    const pieces = ({ pointCount, fiberCount }: FiberSet) => pointCount - fiberCount;
    const triangles = ({ barbs, barbules }: FiberBundle) => 4 * pieces(barbs) + 2 * pieces(barbules);
    const each = new Map<string, number>();
    for (const outcome of steps) {
      if (outcome.status !== "built") continue;
      if (outcome.kind === "tail") each.set("tail", triangles(outcome.tail.fibers));
      if (outcome.kind === "tie_in") each.set("bunch", triangles(outcome.tieIn.fibers) + triangles(outcome.tieIn.butts!.fibers));
      if (outcome.kind === "shell") each.set(outcome.step.id, triangles(outcome.shell.fibers!));
      // Under the rib the abdomen is drawn from fibers of its own too.
      if (outcome.kind === "rib") expect(outcome.presses.map(({ fibers }) => triangles(fibers))).toEqual([each.get("abdomen")]);
      if (outcome.kind !== "wing_case") continue;
      each.set("case and legs", triangles(outcome.wingCase.fibers));
      each.set("cut away", triangles(outcome.wingCase.spare));
      // The thorax under the case is drawn from fibers of its own, as many as the ones they take the place of.
      expect(outcome.presses.map(({ fibers }) => triangles(fibers))).toEqual([each.get("thorax")]);
    }
    const of = (...names: string[]) => names.reduce((sum, name) => sum + each.get(name)!, 0);
    expect(of("tail", "abdomen", "bunch")).toBeLessThan(of("tail", "abdomen", "thorax", "case and legs"));
    // It was about 80,000 with a wing case folded from tips. The butts of a bunch have fewer barbules than its tips, and there is one bunch still.
    expect(of("tail", "abdomen", "thorax", "case and legs")).toBeGreaterThan(74_000);
    expect(of("tail", "abdomen", "thorax", "case and legs")).toBeLessThan(77_000);
    expect(of("tail", "abdomen", "thorax", "case and legs", "cut away")).toBeLessThan(90_000);
    expect(of("tail", "abdomen", "thorax", "case and legs", "cut away")).toBeLessThan(81_000);
  });

  it("the whole nymph, with everything any step makes drawn at once, is at most 140,000 triangles, its two pieces of copper wire about 7,050 of them, the turns that tie its rib off 1,260, its whip finish 1,200 and its head cement 2,040, and the end its thread starts with 236 more until that is trimmed, and the drop of cement 528 until it has sunk in", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const g = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const triangles = ({ barbs, barbules }: FiberBundle) => 4 * (barbs.pointCount - barbs.fiberCount) + 2 * (barbules.pointCount - barbules.fiberCount);
    const { steps } = stackSteps(pattern, g, materials);
    let [all, copper] = [armatureMesh(g).indices.length / 3, 0];
    for (const outcome of steps) {
      if (outcome.status !== "built") continue;
      if (outcome.kind === "bead") all += outcome.bead.geometry.mesh.indices.length / 3;
      if (outcome.kind === "wire" || outcome.kind === "thread") all += outcome.wrap.geometry.indices.length / 3;
      if (outcome.kind === "tail") all += triangles(outcome.tail.fibers) + outcome.tail.wrap.geometry.indices.length / 3;
      if (outcome.kind === "shell") all += triangles(outcome.shell.fibers!) + outcome.shell.geometry.indices.length / 3;
      if (outcome.kind === "wire_tie_in") [all, copper] = [all + outcome.tieIn.wrap.geometry.indices.length / 3, copper + outcome.tieIn.geometry.indices.length / 3];
      if (outcome.kind === "rib") [all, copper] = [all + outcome.off!.wrap.geometry.indices.length / 3, copper + outcome.rib.geometry.indices.length / 3];
      if (outcome.kind === "rib") expect(outcome.off!.wrap.geometry.indices.length / 3).toBe(1260);
      // The bunch itself is folded into the wing case, which has its fibers, those of its two ends. Its turns of thread stay.
      if (outcome.kind === "tie_in") all += outcome.tieIn.wrap.geometry.indices.length / 3;
      if (outcome.kind === "wing_case") all += triangles(outcome.wingCase.fibers) + triangles(outcome.wingCase.spare) + (outcome.wingCase.wrap.geometry.indices.length + outcome.wingCase.fromButts!.secure.geometry.indices.length) / 3;
      // The legs that go under it and the herl beside it are the wing case's and the thorax's own fibers, in other places.
      if (outcome.kind === "whip") all += outcome.whip.geometry.indices.length / 3;
      if (outcome.kind === "whip") expect(outcome.whip.geometry.indices.length / 3).toBe(1200);
      if (outcome.kind === "cement") all += outcome.cement.indices.length / 3;
      if (outcome.kind === "cement") expect([outcome.cement.filmIndexCount / 3, outcome.cement.indices.length / 3]).toEqual([2040, 2040 + 528]);
      if (outcome.kind === "thread" && outcome.start) expect(outcome.start.cord.indices.length / 3).toBe(236);
    }
    expect(copper).toBe(2108 + 4940);
    expect(all + copper).toBeLessThan(140_000);
  });

  it("a shell on a surface the package makes has at most 256 rings of 48: 12384 vertices and 24572 triangles", () => {
    for (const { armature, size, params } of shellTypes) {
      const g = buildArmature(armature, size);
      const { geometry } = fiberWrap({ ...params, from: 0, to: 1 }, g, bareRadiusProfile(g), 0, materials);
      expect([geometry.ringCount, geometry.vertexCount, geometry.indices.length / 3]).toEqual([256, 12384, 24572]);
    }
  });

  it("builds the nymph's bead, coil, thread, tail, wire, two shells, rib, bunch, wing case, whip finish and head cement, fibers and all, as the step runner does, in under 50 ms", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const g = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
    const build = () => stackSteps(pattern, g, materials);
    for (let i = 0; i < 5; i++) build();
    const times: number[] = [];
    for (let i = 0; i < 31; i++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(50);
  });

  it.each(coilCases)("$name: the coil's mesh stays within a thread's, which does not depend on the machine's clock", ({ armature, size, params }) => {
    const g = buildArmature(armature, size);
    const { geometry } = wireWrap(params, g, bareRadiusProfile(g), 0, materials);
    // The side of a coil may have as many triangles as a thread, 100,000, and its two caps add twelve.
    expect(geometry.indices.length / 3).toBeLessThanOrEqual(2 * MAX_WRAP_SEGMENTS + 12);
    // These are far smaller: the nymph's lead is under 10,000, and copper wire half-way along the tube the most, 24,860.
    expect(geometry.indices.length / 3).toBeLessThan(26_000);
  });

  it("no bead, however small its bore or thin its wall, has more than 29 rings and 26 bands of 48: 1392 vertices and 2496 triangles", () => {
    // The sphere's arc has at most 11 steps of 7.5 degrees either side of the equator: a twelfth would be the pole. With
    // the equator and the two rims that is 25 rings and 24 bands, and a cone and a bore add 4 rings and 2 bands.
    const extremes = withBeads({
      most: { od_mm: 8.0, bore_mm: 0.5, boreStyle: "slotted" },
      most_plain: { od_mm: 4.0, bore_mm: 0.5 },
      pinhole: { od_mm: 3.0, bore_mm: 0.5, boreStyle: "countersunk" },
      pinhole_plain: { od_mm: 3.0, bore_mm: 0.5 },
      ring: { od_mm: 3.0, bore_mm: 2.9 },
    });
    const g = buildArmature(nymph, "14");
    const counts = Object.fromEntries(
      ["most", "most_plain", "pinhole", "pinhole_plain", "ring"].map((material) => {
        const { mesh } = bead({ material, station: 0 }, g, bareRadiusProfile(g), 0, extremes).geometry;
        return [material, [mesh.vertexCount / 48, mesh.indices.length / 3 / 96]];
      }),
    );
    expect(counts).toEqual({ most: [29, 26], most_plain: [27, 25], pinhole: [26, 23], pinhole_plain: [25, 23], ring: [7, 5] });
  });
});
