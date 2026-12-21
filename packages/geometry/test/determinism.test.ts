import { describe, expect, it } from "vitest";
import { armatureMesh, bareRadiusProfile, buildArmature, frameAtStation, samplePath, sinCos, type ArmatureGeometry } from "../src/index";
import { armatureCases, hexTube, library, nymph, plasticTube, type Hook } from "./fixtures";

const bytes = (array: Float64Array | Float32Array | Uint32Array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);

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
});
