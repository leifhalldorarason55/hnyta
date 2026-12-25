/**
 * The two loose ends of a coil's wire: where they leave it, which way they go,
 * that they keep out of the bead beside them, and how they are nipped off.
 *
 * What they should be is worked out here on its own, from the readings N1 to N5
 * in the header of coilends.ts.
 */
import type { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { bareRadiusProfile, buildArmature, coilEndsAt, stackSteps, wireWrap, WIRE_SECTIONS_PER_TURN, type CoilEnd, type Vec3, type WireGeometry, type WireWrapParams } from "../src/index";
import { cross, dist, dot, LIBRARY_BEAD, LIBRARY_LEAD, materials, middlesOf, norm, nymph, patterns, plasticTube, sub, vec } from "./fixtures";

const RADIUS = 0.19;
const ZONE = 11.5;
const hook = buildArmature(nymph, "14");
const wound = (changes: Partial<WireWrapParams> = {}): WireGeometry =>
  wireWrap({ material: LIBRARY_LEAD, from: 0.5, to: 0.2, ...changes }, hook, bareRadiusProfile(hook), 0, materials).geometry;
const unit = (a: Vec3): Vec3 => [a[0] / norm(a), a[1] / norm(a), a[2] / norm(a)];
const lineOf = ({ wire }: CoilEnd): Vec3[] => middlesOf(wire);
const awayFromAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);

/** The coils the rules are held to: both ways along the hook, both ways round, touching turns and open ones, on a whole number of turns and not. */
const COILS: readonly [name: string, coil: WireGeometry][] = [
  ["wound forward", wound()],
  ["wound to the rear", wound({ from: 0.2, to: 0.5 })],
  ["wound the other way round", wound({ direction: "counter" })],
  ["of 4 open turns", wound({ turns: 4 })],
  ["of 3.4 open turns to the rear, the other way round", wound({ from: 0.2, to: 0.5, turns: 3.4, direction: "counter" })],
];

describe.each(COILS)("the ends of a coil %s", (_, coil) => {
  const middles = middlesOf(coil);
  const [starts, second] = middles as [Vec3, Vec3];

  it("N2: the first is 2 mm long, goes on from the coil's own first section, and stands up out of the way whatever is wound", () => {
    for (const w of [0, 0.3, 1]) {
      const line = lineOf(coilEndsAt(coil, RADIUS, { wound: w, nip: 0 })[0]);
      expect(dist(line[0]!, starts)).toBeLessThan(1e-6);
      expect(line.slice(1).reduce((sum, at, k) => sum + dist(at, line[k]!), 0)).toBeCloseTo(2, 5);
      // It leaves back along the wire, and what it ends up as is mostly up.
      expect(dot(unit(sub(line[1]!, line[0]!)), unit(sub(starts, second)))).toBeCloseTo(1, 5);
      const stands = unit(sub(line.at(-1)!, line.at(-2)!));
      expect(stands[1]).toBeGreaterThan(0.9);
      // Back, and not on: a coil wound the standard way starts over the top and away from the tier, so this leans toward the tier.
      expect(Math.sign(stands[2])).toBe(-Math.sign(second[2]));
    }
  });

  it("N3: the last is 4 mm long, and goes on straight from where the coil has got to", () => {
    const { u, sides, sectionCount } = coil;
    for (const w of [0, 0.002, 0.25, 0.5, 0.777, 0.999, 1]) {
      const line = lineOf(coilEndsAt(coil, RADIUS, { wound: w, nip: 0 })[1]);
      let k = 0;
      while (k < sectionCount - 2 && u[(k + 1) * sides]! <= w) k++;
      const [a, b] = [middles[k]!, middles[k + 1]!];
      const share = (w - u[k * sides]!) / (u[(k + 1) * sides]! - u[k * sides]!);
      const cut: Vec3 = [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
      expect(dist(line[0]!, cut), `wound ${w}`).toBeLessThan(1e-5);
      expect(line.slice(1).reduce((sum, at, i) => sum + dist(at, line[i]!), 0)).toBeCloseTo(4, 5);
      const goes = unit(sub(line.at(-1)!, line.at(-2)!));
      expect(dot(goes, unit([0, b[1] - a[1], b[2] - a[2]])), `wound ${w}`).toBeCloseTo(1, 5);
      // Straight on, it lies no deeper than a chord between two of the coil's sections does, and its far end stands well out.
      for (const place of line) expect(awayFromAxis(place)).toBeGreaterThan(awayFromAxis(starts) * Math.cos(Math.PI / WIRE_SECTIONS_PER_TURN) - 1e-6);
      expect(awayFromAxis(line.at(-1)!)).toBeGreaterThan(3.9);
    }
  });

  it("N4: neither goes along the armature by more than a hundredth of a millimetre past the coil's own end", () => {
    for (const w of [0, 0.4, 1]) {
      for (const end of coilEndsAt(coil, RADIUS, { wound: w, nip: 0 })) {
        const line = lineOf(end);
        for (const [x] of line) expect(Math.abs(x - line[0]![0])).toBeLessThan(0.02);
        expect(Math.abs(line.at(-1)![0] - line[1]![0])).toBeLessThan(1e-6);
      }
    }
  });

  it("N5: they part one after the other, get thinner on the way, are gone at the end, and never come back into the coil", () => {
    const at = (nip: number) => coilEndsAt(coil, RADIUS, { wound: 1, nip });
    const [whole, half, done] = [at(0), at(0.5), at(1)];
    expect(whole.map(({ thick }) => thick)).toEqual([1, 1]);
    // Halfway the first is gone, and the last is as it was.
    expect(half.map(({ thick }) => thick)).toEqual([0, 1]);
    expect(half[1].wire.positions).toEqual(whole[1].wire.positions);
    expect(done.map(({ thick }) => thick)).toEqual([0, 0]);
    for (const n of [0, 1] as const) {
      let [thick, out] = [1, awayFromAxis(lineOf(whole[n])[0]!)];
      for (let i = 1; i <= 50; i++) {
        const end = at((n + i / 50) / 2)[n];
        const line = lineOf(end);
        expect(end.thick).toBeLessThanOrEqual(thick);
        // Where it parted from the coil goes away from the hook all the way, so no part of it is wound wire again.
        expect(awayFromAxis(line[0]!), `end ${n}, ${i}`).toBeGreaterThan(out);
        [thick, out] = [end.thick, awayFromAxis(line[0]!)];
        // It is drawn as thick as it says.
        if (end.thick > 0) expect(dist(vec(end.wire.positions, 0), line[0]!)).toBeCloseTo(RADIUS * end.thick, 5);
      }
      // It ends up below where it was.
      expect(lineOf(done[n])[0]![1]).toBeLessThan(lineOf(whole[n])[0]![1] + 1e-6);
    }
  });

  it("each is a closed tube whose faces look out, with as many vertices in every pose, so a renderer can write one pose over another", () => {
    const counts = new Set<string>();
    for (const pose of [{ wound: 0, nip: 0 }, { wound: 0.6, nip: 0 }, { wound: 1, nip: 0.2 }, { wound: 1, nip: 0.9 }, { wound: 1, nip: 1 }]) {
      coilEndsAt(coil, RADIUS, pose).forEach(({ wire }, n) => {
        counts.add(`${n}: ${wire.vertexCount} ${wire.indices.length}`);
        const key = (i: number) => vec(wire.positions, i).map((v) => v.toFixed(5)).join();
        const edges = new Map<string, number>();
        for (let t = 0; t < wire.indices.length; t += 3) {
          const [a, b, c] = [wire.indices[t]!, wire.indices[t + 1]!, wire.indices[t + 2]!];
          for (const [p, q] of [[a, b], [b, c], [c, a]] as const) edges.set(`${key(p)} ${key(q)}`, (edges.get(`${key(p)} ${key(q)}`) ?? 0) + 1);
          if (pose.nip > 0) continue;
          const facing = cross(sub(vec(wire.positions, b), vec(wire.positions, a)), sub(vec(wire.positions, c), vec(wire.positions, a)));
          expect(dot(facing, vec(wire.normals, a))).toBeGreaterThan(0);
        }
        if (pose.nip < 1) for (const [edge, times] of edges) expect(edges.get(edge.split(" ").reverse().join(" "))).toBe(times);
        for (let i = 0; i < wire.vertexCount; i++) expect(norm(vec(wire.normals, i))).toBeCloseTo(1, 5);
      });
    }
    expect(counts.size).toBe(2);
  });

  it("does not touch the coil, and gives the same again", () => {
    const before = [coil.positions, coil.normals, coil.u, coil.indices].map((array) => array.slice());
    const first = coilEndsAt(coil, RADIUS, { wound: 0.7, nip: 0 });
    expect([coil.positions, coil.normals, coil.u, coil.indices]).toEqual(before);
    expect(coilEndsAt(coil, RADIUS, { wound: 0.7, nip: 0 })).toEqual(first);
  });
});

it("a coil wound the other way round has its ends in the mirror", () => {
  const [standard, counter] = [wound(), wound({ direction: "counter" })].map((coil) => coilEndsAt(coil, RADIUS, { wound: 0.62, nip: 0 }).map(lineOf));
  standard!.forEach((line, n) =>
    line.forEach(([x, y, z], k) => {
      const mirrored = counter![n]![k]!;
      expect([mirrored[0], mirrored[1], -mirrored[2]]).toEqual([expect.closeTo(x, 5), expect.closeTo(y, 5), expect.closeTo(z, 5)]);
    }),
  );
});

describe("the ends of a coil that is wound right beside a bead", () => {
  const { seed, steps } = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
  const coilOf = (params: Partial<WireWrapParams>) => {
    const [bead, lead] = steps as [Step, Step];
    if (lead.op !== "wire_wrap") throw new Error("the nymph's second step is its lead");
    const built = stackSteps({ seed, steps: [bead, { ...lead, params: { ...lead.params, ...params } }] }, hook, materials).steps;
    const [slid, coil] = built;
    if (slid?.status !== "built" || slid.kind !== "bead" || coil?.status !== "built" || coil.kind !== "wire") throw new Error("both are built");
    return { rear_mm: slid.bead.span.to * ZONE, ...coil };
  };

  it.each([
    ["the last of the nymph's, which is wound up to its bead", 0.5, 0.08],
    ["the first of one that is wound away from its bead", 0.08, 0.5],
  ])("%s, stays out of the bead until it is nipped off", (_, from, to) => {
    const { rear_mm, wrap, push_mm } = coilOf({ from, to });
    expect(push_mm).toBeGreaterThan(0.5);
    let nearest = Infinity;
    for (let i = 0; i <= 60; i++) {
      for (const { wire, thick } of coilEndsAt(wrap.geometry, RADIUS, { wound: Math.min(1, i / 40), nip: Math.max(0, (i - 40) / 20) })) {
        if (thick > 0) for (let v = 0; v < wire.vertexCount; v++) nearest = Math.min(nearest, wire.positions[3 * v]! + push_mm);
      }
    }
    // The coil is wound right behind the bead, and an end leans over by less than the hundredth of a millimetre there is between them.
    expect(nearest).toBeGreaterThan(rear_mm);
    expect(nearest).toBeLessThan(rear_mm + 0.02);
  });

  it("the nymph's lead lies where it lay when it was wound away from the bead, and leaves the same surface", () => {
    const [forward, rearward] = [coilOf({}), coilOf({ from: 0.08, to: 0.5 })];
    expect(steps[1]!.params).toMatchObject({ from: 0.5, to: 0.08 });
    expect(forward.wrap.span).toEqual(rearward.wrap.span);
    expect(forward.push_mm).toBe(rearward.push_mm);
    expect(forward.wrap.totalTurns).toBe(rearward.wrap.totalTurns);
    expect(forward.wrap.over).toEqual(rearward.wrap.over);
  });
});

it("a coil on a tube has them too, whatever it is wound on is wide", () => {
  const tube = buildArmature(plasticTube, Object.keys(plasticTube.sizes)[0]!);
  const { geometry } = wireWrap({ material: LIBRARY_LEAD, from: 0.7, to: 0.3 }, tube, bareRadiusProfile(tube), 0, materials);
  const [first, last] = coilEndsAt(geometry, RADIUS, { wound: 1, nip: 0 }).map(lineOf);
  expect(dist(first![0]!, middlesOf(geometry)[0]!)).toBeLessThan(1e-6);
  expect(dist(last![0]!, middlesOf(geometry).at(-1)!)).toBeLessThan(1e-5);
  for (const end of [first!, last!]) expect(awayFromAxis(end.at(-1)!)).toBeGreaterThan(awayFromAxis(end[0]!) + 1);
});
