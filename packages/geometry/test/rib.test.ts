/**
 * The rib_helix operation: where the wire lies on a body, how it comes out
 * from under it and where its end goes, the surface it leaves, the poses it
 * goes through on the way there, the fuzz it is wound over, what it stays
 * clear of on the finished fly, what waits for a generator of its own, and
 * each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings R1 to R8
 * in the header of rib.ts, not with the package's helpers. stack.test.ts has
 * what the step runner does with a rib, golden.test.ts its fingerprints, and
 * wire.test.ts the tube, which is a coil's. The turns of thread that tie it off
 * are tieoff.test.ts's.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  caughtUnder,
  DEFAULT_EMBED,
  fiberWrap,
  frameAtStation,
  FREE_MM,
  LEAD_TURNS,
  LIES_AHEAD,
  profileRadiusAt,
  RIB_DONE,
  RIB_WITHIN,
  ribAt,
  ribHelix,
  samplePath,
  stackSteps,
  threadWrap,
  TUCK_TURNS,
  turnsWound,
  WIRE_SECTIONS_PER_TURN,
  wingCaseAt,
  wireTieIn,
  type ArmatureGeometry,
  type FiberBundle,
  type FiberSet,
  type RadiusProfile,
  type RibHelixParams,
  type RibPose,
  type RibResult,
  type Vec3,
  type WireGeometry,
  type WireTieInResult,
} from "../src/index";
import { BREAK_CIRCLES, BREAKS_AT, CIRCLES_WIDE, END_TURNS, HELD_MM, HELD_PIECES, ribWaits, takesFrom } from "../src/rib";
import { ribBandAt } from "../src/tieoff";
import { MAX_WIRE_SEGMENTS } from "../src/wire";
import { hexTube, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_WIRE, materials, middlesOf, norm, nymph, patterns, plasticTube, sub, toPiece, vec, withWires } from "./fixtures";

/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const THREAD = "thread_8_0_black";
/** The library's fine wire. */
const D = 0.15;
const ZONE = 11.5;
const TWO_PI = 2 * Math.PI;

const hook = buildArmature(nymph, "14");
const roundOf = (radius: (station: number) => number): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: 256 }, (_, i) => radius(i / 255));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};
const threaded = (g: ArmatureGeometry): RadiusProfile => threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, g, bareRadiusProfile(g), 0, materials).over;
/** A body as thick all the way, from station 0.3 to the rear end of the zone. And one that ends where the ribs here do, at station 0.4. */
const body = roundOf((s) => (s >= 0.3 ? 0.7 : 0.27));
const ending = roundOf((s) => (s >= 0.4 ? 0.6 : 0.27));

const asks = (changes: Partial<RibHelixParams> = {}): RibHelixParams => ({ material: LIBRARY_WIRE, from: 1, to: 0.4, turns: 6, direction: "counter", embed: 0.3, ...changes });
interface On {
  readonly g?: ArmatureGeometry;
  readonly under?: RadiusProfile;
  readonly library?: MaterialLibrary;
  readonly tied?: WireTieInResult;
}
const wind = (changes: Partial<RibHelixParams> = {}, { g = hook, under = body, library: from = materials, tied }: On = {}): RibResult => ribHelix(asks(changes), g, under, 0, from, tied);
const tie = (g = hook, station = 1): WireTieInResult => wireTieIn({ material: LIBRARY_WIRE, station }, g, threaded(g), threaded(g), 0, materials, THREAD);
/** The part of the middle line that lies on the body as the reading says: past the way out from under it, and before the end that goes down into it. */
const ridden = ({ geometry, motion, totalTurns }: RibResult) =>
  middlesOf(geometry).flatMap((at, k) => (k >= motion.leads && motion.gone[k]! <= totalTurns - TUCK_TURNS ? [{ at, gone: motion.gone[k]! }] : []));
const highestIn = (profile: RadiusProfile, from: number, to: number): number => {
  let highest = Math.max(profileRadiusAt(profile, Math.max(0, from)), profileRadiusAt(profile, Math.min(1, to)));
  for (let i = 0; i < 256; i++) if (i / 255 > from && i / 255 < to) highest = Math.max(highest, profile.radii_mm[i]!);
  return highest;
};
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);

/** The nymph as the step runner builds it, whole, with its rib wound the given way, and with as many fibers in its tail as given or its own 8. */
const nymphs = (direction: "standard" | "counter" = "standard", tailCount?: number) => {
  const pattern = structuredClone(patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!);
  for (const step of pattern.steps) {
    if (step.op === "rib_helix") step.params.direction = direction;
    if (step.op === "tail_tie_in" && tailCount !== undefined) step.params.count = tailCount;
  }
  const { steps } = stackSteps(pattern, hook, materials);
  const kind = <K extends string>(at: string, named: K) => {
    const outcome = steps[pattern.steps.findIndex((step) => step.id === at)]!;
    if (outcome.status !== "built" || (outcome.kind as string) !== named) throw new Error(`step ${at} of the nymph is a ${named}, and built`);
    return outcome as Extract<typeof outcome, { readonly kind: K }>;
  };
  return { tail: kind("tail", "tail").tail, wire: kind("rib_tiein", "wire_tie_in").tieIn, abdomen: kind("abdomen", "shell").shell, rib: kind("rib", "rib"), bunch: kind("wingcase_tiein", "tie_in").tieIn, folded: kind("wingcase", "wing_case") };
};
const whole = nymphs();
/** The station the nymph's rib ends at: 0.92 mm in front of the abdomen, on the lead. */
const RIB_TO = 0.4;
/** A made-up rib that is tied off with a thread: the turns level where they go, and the rib that is led under them. */
const windTied = (changes: Partial<RibHelixParams> = {}, on: On = {}) => {
  const { g = hook, under = body, library: from = materials } = on;
  const params = asks(changes);
  const wire = from[params.material]!;
  if (wire.kind !== "wire") throw new Error("a rib is wound with a wire");
  const band = ribBandAt(params, g, under, (1 - params.embed!) * wire.diameter_mm, from, THREAD, [], []);
  if (!band) throw new Error("this rib has room for its tie-off");
  return { band, rib: ribHelix(params, g, under, 0, from, on.tied, band) };
};
/** How far on along the wire each side of it goes from one section to the next, at the least, from one of its sections on but for the last piece: less than 0 where the inside of a bend folds back into itself. */
const goesOn = (wire: WireGeometry, from: number) => {
  const line = middlesOf(wire);
  let least = Infinity;
  for (let k = from; k + 2 < line.length; k++) {
    const way = sub(line[k + 1]!, line[k]!);
    for (let side = 0; side < wire.sides; side++) {
      const on = sub(vec(wire.positions, (k + 1) * wire.sides + side), vec(wire.positions, k * wire.sides + side));
      least = Math.min(least, (on[0] * way[0] + on[1] * way[1] + on[2] * way[2]) / norm(way));
    }
  }
  return least;
};
/** How tight a wire bends at its tightest from one of its sections on, as the radius of the bend over the wire's own. */
const tightest = (line: readonly Vec3[], from: number, half = D / 2) => {
  let least = Infinity;
  for (let k = Math.max(2, from); k < line.length; k++) {
    const [a, b] = [sub(line[k - 1]!, line[k - 2]!), sub(line[k]!, line[k - 1]!)];
    const angle = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (norm(a) * norm(b))));
    if (angle > 0) least = Math.min(least, (norm(a) + norm(b)) / 2 / angle);
  }
  return least / half;
};
/** The nymph's rib as it is with no thread in hand: the same params on the same abdomen, with the same wire, and no turns to tie it off. */
const untied = ribHelix(asks({ to: RIB_TO, direction: "standard" }), hook, whole.abdomen.over, 0, materials, whole.wire);

/** The least room between a wire and some fibers, less than 0 where one goes through it: at each fiber's points and between them. And which of them do by more than `most_mm`. */
const roomOf = (wire: readonly Vec3[], set: FiberSet, most_mm = 0.002, half = D / 2) => {
  let least = Infinity;
  const through = new Set<number>();
  for (let f = 0; f < set.fiberCount; f++) {
    for (let p = set.starts[f]!; p < set.starts[f + 1]!; p++) {
      const here = vec(set.positions, p);
      const next = p + 1 < set.starts[f + 1]! ? vec(set.positions, p + 1) : here;
      for (const share of p + 1 < set.starts[f + 1]! ? [0, 0.5] : [0]) {
        const at: Vec3 = [here[0] + (next[0] - here[0]) * share, here[1] + (next[1] - here[1]) * share, here[2] + (next[2] - here[2]) * share];
        for (let k = 1; k < wire.length; k++) {
          if (Math.abs(wire[k]![0] - at[0]) > 0.6) continue;
          const room = toPiece(at, wire[k - 1]!, wire[k]!) - half - set.radii_mm[p]!;
          if (room < least) least = room;
          if (room < -most_mm) through.add(f);
        }
      }
    }
  }
  return { least, through: through.size };
};

describe("the constants the readings are written with", () => {
  it("are the generator's", () => {
    expect([DEFAULT_EMBED, RIB_WITHIN, LEAD_TURNS, TUCK_TURNS, LIES_AHEAD, FREE_MM]).toEqual([0.3, 0.01, 0.4375, 0.25, 0.2, 5]);
    expect(RIB_DONE).toEqual({ take: 1, wind: 1 });
    expect([END_TURNS, HELD_MM, HELD_PIECES, BREAK_CIRCLES, BREAKS_AT, CIRCLES_WIDE]).toEqual([0.25, 2.5, 13, 3, 0.8, 0.27]);
  });
});

describe("R1 and R2: the turns, their pitch and their sense", () => {
  it("is on one helix from half a diameter inside from to half a diameter inside to, six even turns of 1.125 mm", () => {
    const pitch = (0.6 * ZONE - D) / 6;
    expect(pitch).toBeCloseTo(1.125, 9);
    const made = wind();
    expect(made).toMatchObject({ material: LIBRARY_WIRE, totalTurns: 6, span: { from: 0.4, to: 1 } });
    for (const { at, gone } of ridden(made)) {
      expect(at[0]).toBeCloseTo(ZONE - D / 2 - pitch * gone, 5);
      // It starts under the hook, and the counter way goes to the far side from there.
      const r = offAxis(at);
      expect(at[1] / r).toBeCloseTo(-Math.cos(TWO_PI * gone), 5);
      expect(at[2] / r).toBeCloseTo(Math.sin(TWO_PI * gone), 5);
    }
    expect(middlesOf(made.geometry).at(-1)![0]).toBeCloseTo(0.4 * ZONE + D / 2, 5);
  });

  it("standard, which it is without a direction, is its mirror image, bit for bit", () => {
    const { direction: _, ...rest } = asks();
    const [counter, standard, silent] = [wind(), wind({ direction: "standard" }), ribHelix(rest, hook, body, 0, materials)];
    expect(Buffer.from(silent.geometry.positions.buffer).equals(Buffer.from(standard.geometry.positions.buffer))).toBe(true);
    const [here, there] = [middlesOf(counter.geometry), middlesOf(standard.geometry)];
    here.forEach(([x, y, z], k) => expect(norm(sub(there[k]!, [x, y, -z]))).toBeLessThan(EPS));
    expect(standard.over.radii_mm).toEqual(counter.over.radii_mm);
  });

  it("goes round the way a coil and a thread of the same name do, whichever way it travels", () => {
    // The standard way is over the top of the hook toward the tier's far side and down there.
    for (const [from, to] of [[1, 0.4], [0.4, 1]] as const) {
      const first = ridden(wind({ from, to, direction: "standard" }, { under: roundOf(() => 0.7) }));
      const turned = (k: number) => Math.sign(first[k]!.at[1] * first[k + 1]!.at[2] - first[k]!.at[2] * first[k + 1]!.at[1]);
      expect(new Set(first.slice(1).map((_, k) => turned(k)))).toEqual(new Set([turned(0)]));
      const thread = threadWrap({ material: THREAD, from, to, pitch_mm: 1 }, hook, bareRadiusProfile(hook), 0, materials).geometry.positions;
      expect(turned(0)).toBe(Math.sign(thread[1]! * thread[3 * 8 + 2]! - thread[2]! * thread[3 * 8 + 1]!));
    }
  });
});

describe("R3: how high it lies", () => {
  it("rests on the body and is sunk in by embed of its diameter, or by 0.3 of it without one", () => {
    for (const [embed, stands] of [[0, 0.15], [0.3, 0.105], [undefined, 0.105], [0.5, 0.075], [1, 0]] as const) {
      const { embed: _, ...rest } = asks();
      const made = ribHelix(embed === undefined ? rest : { ...rest, embed }, hook, body, 0, materials);
      for (const { at } of ridden(made)) expect(offAxis(at) + D / 2).toBeCloseTo(0.7 + stands, 5);
    }
  });

  it("on a surface that changes along its length it rests on the highest within half a diameter, so it is nowhere sunk in deeper", () => {
    // A taper, and a step up and down in the middle of it.
    const under = roundOf((s) => (s < 0.3 ? 0.27 : 0.9 - 0.45 * (s - 0.3) + (s > 0.6 && s < 0.7 ? 0.25 : 0)));
    const made = wind({}, { under });
    let onTheStep = 0;
    for (const { at } of ridden(made)) {
      const rests = highestIn(under, Math.max(0.4, (at[0] - D / 2) / ZONE), Math.min(1, (at[0] + D / 2) / ZONE));
      expect(offAxis(at)).toBeCloseTo(rests + D / 2 - 0.3 * D, 5);
      if (at[0] / ZONE > 0.6 && at[0] / ZONE < 0.7) onTheStep++;
    }
    expect(onTheStep).toBeGreaterThan(WIRE_SECTIONS_PER_TURN / 2);
  });

  it("does so with wires of other sizes, on every round armature the library has, at each of its sizes", () => {
    const wires = withWires({ thin: 0.09, thick: 0.4 });
    let sizes = 0;
    for (const armature of [nymph, library["double_salmon"]!, library["treble_salmon"]!, plasticTube]) {
      for (const size of Object.keys(armature.sizes)) {
        const g = buildArmature(armature, size);
        const [start, zone_mm] = [frameAtStation(g, 0).position, g.tyingZone.length_mm];
        const top = (s: number) => g.bareRadius_mm + 0.5 + 0.4 * (1 - s);
        const under = roundOf(top);
        for (const [material, d] of [["thin", 0.09], [LIBRARY_WIRE, D], ["thick", 0.4]] as const) {
          for (const { at } of ridden(wind({ material }, { g, under, library: wires }))) {
            // The body gets lower toward the rear, so the highest within half a diameter is at the front of that. Fine wire on a long
            // zone has its sections further apart than that, and rests on the highest as far as the next.
            const near = Math.max(d / 2, (0.6 * zone_mm - d) / 6 / WIRE_SECTIONS_PER_TURN);
            const rests = top(Math.max(0.4, (at[0] - start[0] - near) / zone_mm));
            expect(offAxis([0, at[1] - start[1], at[2] - start[2]])).toBeCloseTo(rests + d / 2 - 0.3 * d, 4);
          }
        }
        sizes++;
      }
    }
    expect(sizes).toBe(8);
  });

  it("in turns so open that a section is further from the next than the wire is thick, it is not sunk in deeper between two of them either", () => {
    // 4 mm a turn, 45 of the wire's diameters. The ridge is three samples of the surface wide, and stands wherever it can come between two sections.
    const thin = withWires({ thin: 0.09 });
    let across = 0;
    for (let ridge = 130; ridge < 220; ridge += 1) {
      const under = roundOf((s) => (Math.abs(s * 255 - ridge) < 1.5 ? 0.75 : 0.6));
      const line = ridden(wind({ material: "thin", turns: 1.7 }, { under, library: thin })).map(({ at }) => at);
      for (let k = 1; k < line.length; k++) {
        for (const share of [0.25, 0.5, 0.75, 1]) {
          const at = line[k]!.map((x, i) => line[k - 1]![i]! + (x - line[k - 1]![i]!) * share) as unknown as Vec3;
          const rests = profileRadiusAt(under, at[0] / ZONE);
          // Its sections are 11 degrees apart, and between them its middle sags by 0.004 mm.
          expect(offAxis(at) - 0.09 / 2 + 0.3 * 0.09).toBeGreaterThan(rests - 0.005);
          if (rests > 0.7) across++;
        }
      }
    }
    expect(across).toBeGreaterThan(100);
  });

  it("never goes into the armature, though embed asks for it", () => {
    for (const at of middlesOf(wind({ embed: 1 }, { under: bareRadiusProfile(hook) }).geometry)) expect(offAxis(at)).toBeGreaterThan(0.24 + D / 2 - EPS);
  });
});

describe("the wire's tube", () => {
  it("is as thick as the wire all the way, closed, and has the counts the header states on the nymph: 206 sections, 2496 vertices and 4940 triangles", () => {
    const { geometry } = whole.rib.rib;
    expect([geometry.sectionCount, geometry.vertexCount, geometry.indices.length / 3]).toEqual([206, 2496, 4940]);
    const middles = middlesOf(geometry);
    for (let k = 0; k < geometry.sectionCount; k++) for (let j = 0; j < geometry.sides; j++) expect(norm(sub(vec(geometry.positions, k * geometry.sides + j), middles[k]!))).toBeCloseTo(D / 2, 5);
    // Each edge is walked once each way, by the places at its ends, for a cut has its own vertices.
    const place = (v: number) => vec(geometry.positions, v).map((x) => Math.round(x * 1e5)).join(",");
    const names = Array.from({ length: geometry.vertexCount }, (_, v) => place(v));
    const walked = new Set<string>();
    for (let t = 0; t < geometry.indices.length; t += 3) for (let i = 0; i < 3; i++) walked.add(`${names[geometry.indices[t + i]!]}>${names[geometry.indices[t + ((i + 1) % 3)]!]}`);
    expect(walked.size).toBe(geometry.indices.length);
    for (const edge of walked) expect(walked.has(edge.split(">").reverse().join(">"))).toBe(true);
  });

  it("every vertex carries the turns made before it over all of them, from 0 to 1", () => {
    const { geometry, motion } = wind();
    for (let k = 0; k < geometry.sectionCount; k++) for (let j = 0; j < geometry.sides; j++) expect(geometry.u[k * geometry.sides + j]).toBeCloseTo(motion.gone[k]! / 6, 6);
    expect(motion.gone[0]).toBe(0);
    expect(motion.gone.at(-1)).toBe(6);
  });
});

describe("R4: its start", () => {
  it("is the free end's own place where a wire is tied in: the nymph's wire goes on in one piece, out from under the abdomen and round its edge", () => {
    const { rib, wire, abdomen } = whole;
    const middles = middlesOf(rib.rib.geometry);
    const end = middlesOf(wire.geometry)[wire.leavesAt]!;
    expect(norm(sub(middles[0]!, end))).toBeLessThan(EPS);
    expect(takesFrom(rib.step.op === "rib_helix" ? rib.step.params : asks(), wire)).toBe(true);
    // It leaves the way the tag lies, and comes out past the abdomen's end.
    expect(sub(middles[1]!, middles[0]!)[0]).toBeGreaterThan(0);
    const { leads } = rib.rib.motion;
    const lead = middles.slice(0, leads + 1);
    expect(Math.max(...lead.map(([x]) => x)) - ZONE).toBeGreaterThan(D / 2);
    expect(Math.max(...lead.map(([x]) => x)) - ZONE).toBeLessThan(2 * D);
    // From under the abdomen up to the helix, with no corner on the way.
    expect(offAxis(lead[0]!)).toBeLessThan(profileRadiusAt(abdomen.over, 1) - D / 2);
    expect(offAxis(lead[leads]!)).toBeCloseTo(highestIn(abdomen.over, (lead[leads]![0] - D / 2) / ZONE, 1) + D / 2 - 0.3 * D, 5);
    for (let k = 2; k < middles.length; k++) {
      const [a, b] = [sub(middles[k - 1]!, middles[k - 2]!), sub(middles[k]!, middles[k - 1]!)];
      const angle = Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (norm(a) * norm(b)));
      expect((norm(a) + norm(b)) / 2 / angle, `the bend at section ${k - 1}`).toBeGreaterThan(0.95 * (D / 2));
    }
  });

  it("goes on from the free end's own place also where the wire is tied in a little beside from: there is no gap between the two", () => {
    for (const station of [0.99, 0.995]) {
      const tied = tie(hook, station);
      const first = middlesOf(wind({}, { tied }).geometry)[0]!;
      expect(norm(sub(first, middlesOf(tied.geometry)[tied.leavesAt]!)), `${station}`).toBeLessThan(EPS);
    }
  });

  it("out from under a thick body it goes round behind the shank and stays out of the hook's bend, which comes down right there", () => {
    for (const size of ["14", "16"]) {
      const g = buildArmature(nymph, size);
      const zone_mm = g.tyingZone.length_mm;
      const steel = g.paths.flatMap((path) => {
        const { count, positions, radii_mm } = samplePath(path);
        return Array.from({ length: count }, (_, i) => ({ at: vec(positions, i), r: radii_mm[i]! })).filter(({ at }) => at[0] > zone_mm);
      });
      for (const over_mm of [0.45, 0.8, 1]) {
        const made = wind({}, { g, under: roundOf(() => g.bareRadius_mm + over_mm), tied: tie(g) });
        const lead = middlesOf(made.geometry).slice(0, made.motion.leads + 1);
        let least = Infinity;
        for (let k = 1; k < lead.length; k++) for (const { at, r } of steel) least = Math.min(least, toPiece(at, lead[k - 1]!, lead[k]!) - r - D / 2);
        // Two of its sections are clear, and the straight piece between them passes a hair nearer.
        expect(least, `size ${size}, a body ${over_mm} mm over the shank`).toBeGreaterThan(-0.002);
      }
    }
  });

  it("without a tied-in wire it comes from inside the body, wholly under its surface", () => {
    const first = middlesOf(wind().geometry)[0]!;
    expect(first[0]).toBeCloseTo(ZONE - D, 5);
    expect(offAxis(first)).toBeLessThan(0.7 - D / 2 + EPS);
    expect(first[1]).toBeLessThan(0);
  });

  it("takes the free end of a wire of its own kind, tied in within 0.01 of from, that points away from where the rib goes, and no other", () => {
    const tied = tie();
    for (const changes of [{}, { from: 0.991 }, { direction: "standard" }] as const) expect(takesFrom(asks(changes), tied)).toBe(true);
    for (const changes of [{ from: 0.989 }, { material: "lead_wire_0_38" }, { from: 0.4, to: 1 }] as const) expect(takesFrom(asks(changes), tied)).toBe(false);
    expect(takesFrom(asks({ from: 0.2, to: 0.6 }), wireTieIn({ material: LIBRARY_WIRE, station: 0.2, pointing: "front" }, hook, threaded(hook), threaded(hook), 0, materials, THREAD))).toBe(true);
    // Exactly 0.01 is within it, though 1 less 0.99 comes out a hair more.
    for (const [station, from] of [[1, 0.99], [0.89, 0.9], [0.91, 0.9], [0.69, 0.7], [0.71, 0.7], [0.41, 0.4]] as const) expect(takesFrom(asks({ from, to: 0.2 }), tie(hook, station)), `${station} and ${from}`).toBe(true);
    for (const [station, from] of [[1, 0.9899], [0.8899, 0.9], [0.9101, 0.9]] as const) expect(takesFrom(asks({ from, to: 0.2 }), tie(hook, station)), `${station} and ${from}`).toBe(false);
  });
});

describe("R5: its end, where no turns tie it off", () => {
  it("goes down into the body over the last quarter turn, until it is wholly under what is in front of to", () => {
    for (const under of [body, roundOf((s) => (s >= 0.4 ? 0.7 : 0.5))]) {
      const made = wind({}, { under });
      const middles = middlesOf(made.geometry);
      const last = middles.at(-1)!;
      expect(offAxis(last) + D / 2).toBeLessThan(profileRadiusAt(under, 0.39));
      expect(offAxis(last)).toBeGreaterThan(0.24 + D / 2 - EPS);
      const gone = (k: number) => made.motion.gone[k]!;
      middles.forEach((at, k) => {
        if (gone(k) >= LEAD_TURNS && gone(k) <= 6 - TUCK_TURNS) expect(offAxis(at)).toBeCloseTo(0.7 + 0.105 - D / 2, 5);
        else if (gone(k) > 6 - TUCK_TURNS + 0.02) expect(offAxis(at)).toBeLessThan(offAxis(middles[k - 1]!));
      });
    }
  });

  it("goes under its own body also where a thicker one is right in front of to, so that no stump stands up between the two", () => {
    const under = roundOf((s) => (s < 0.4 ? 0.9 : 0.6));
    const last = middlesOf(wind({ from: 0.95, to: 0.405 }, { under }).geometry).at(-1)!;
    expect(offAxis(last) + D / 2).toBeLessThan(0.6);
  });

  it("on the nymph the cut end is in front of the abdomen and of the turns that tie that off, sunk into the lead", () => {
    const last = middlesOf(untied.geometry).at(-1)!;
    expect(last[0] / ZONE).toBeCloseTo(RIB_TO + D / 2 / ZONE, 5);
    // The turns reach 0.69 mm and end 0.45 mm behind it, and the lead is 0.62 mm all the way there. The wire's end is a hundredth under that.
    expect(profileRadiusAt(whole.abdomen.over, 0.46)).toBeCloseTo(0.694, 3);
    for (const s of [0.43, RIB_TO]) expect(profileRadiusAt(whole.abdomen.over, s)).toBeCloseTo(0.62, 6);
    expect(offAxis(last) + D / 2).toBeCloseTo(0.61, 5);
  });
});

describe("R5: its end, tied off", () => {
  const { rib: { rib }, abdomen } = whole;
  const line = middlesOf(rib.geometry);
  const bare = middlesOf(untied.geometry);
  const { first } = rib.motion.ends!;

  it("up to the last quarter turn the wire is where it is without a tie-off, to the last bit, and it makes as many turns", () => {
    expect(rib.motion.gone[first]).toBe(6 - END_TURNS);
    expect(first).toBe(rib.motion.leads + (5.75 - LEAD_TURNS) * WIRE_SECTIONS_PER_TURN);
    // The section where it leaves the helix faces the way the bend goes on, and those before it are the very same.
    const { sides } = rib.geometry;
    expect(rib.geometry.positions.slice(0, 3 * sides * first)).toEqual(untied.geometry.positions.slice(0, 3 * sides * first));
    expect(norm(sub(line[first]!, bare[first]!))).toBeLessThan(EPS);
    expect([rib.totalTurns, rib.motion.gone.at(-1), rib.span]).toEqual([6, 6, untied.span]);
  });

  it("it bends off and is straight under the hook when it comes to its end, goes on along the lead, and is cut square 0.01 mm in front of the turns that tie it off", () => {
    const [front, rear] = whole.rib.off!.wrap.band_mm;
    const to = RIB_TO * ZONE;
    const past = line.filter(([x]) => x <= to + EPS);
    expect(past.length).toBeGreaterThan(5);
    for (const [, y, z] of past) {
      expect(y).toBeLessThan(0);
      expect(Math.abs(z)).toBeLessThan(EPS);
    }
    // Going forward all the way, and round only in the last quarter turn.
    for (let k = first + 1; k < line.length; k++) expect(line[k]![0]).toBeLessThan(line[k - 1]![0]);
    expect(line.at(-1)![0]).toBeCloseTo(front - 0.01, 5);
    expect(rear).toBeLessThan(to);
    const { positions, sides, sectionCount } = rib.geometry;
    for (let j = 0; j < sides; j++) expect(positions[3 * (sides * (sectionCount - 1) + j)]).toBeCloseTo(front - 0.01, 5);
  });

  it("its outside is 0.805 mm from the axis at the abdomen's front end, 0.799 over the turns that tie that off, and 0.725 on the lead to where it is cut, sunk in by embed all the way", () => {
    const outsideAt = (x: number) => {
      const k = line.findIndex((at) => at[0] <= x + EPS);
      const share = (line[k - 1]![0] - x) / (line[k - 1]![0] - line[k]![0]);
      return offAxis(line[k - 1]!) + (offAxis(line[k]!) - offAxis(line[k - 1]!)) * share + D / 2;
    };
    expect(outsideAt(0.48 * ZONE)).toBeCloseTo(0.805, 3);
    expect(outsideAt(5.2)).toBeCloseTo(0.7987, 3);
    expect(outsideAt(5.2) - profileRadiusAt(abdomen.over, 5.2 / ZONE)).toBeCloseTo(0.105, 3);
    // The lead is 0.62 mm high there.
    for (const x of [4.8, 4.5, line.at(-1)![0] + 2 * EPS]) expect(outsideAt(x)).toBeCloseTo(0.62 + 0.105, 5);
  });

  it("has no corner where it leaves the helix, nor where it goes down in front of the body: it bends no tighter than one and a half times its own radius, or a third more than that on the smallest hook, and no side of it folds back", () => {
    expect(tightest(line, first)).toBeGreaterThan(1.5);
    expect(goesOn(whole.rib.rib.geometry, first)).toBeGreaterThan(0.005);
    const small = buildArmature(nymph, "16");
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const other = stackSteps(pattern, small, materials).steps[pattern.steps.findIndex(({ id }) => id === "rib")]!;
    if (other.status !== "built" || other.kind !== "rib" || !other.rib.motion.ends) throw new Error("the small nymph's rib is tied off too");
    expect(tightest(middlesOf(other.rib.geometry), other.rib.motion.ends.first)).toBeGreaterThan(1.33);
    expect(goesOn(other.rib.geometry, other.rib.motion.ends.first)).toBeGreaterThan(0.005);
    // Down from a body 0.7 mm thick to the bare thread, at about 2 mm for each along.
    const { rib: steep } = windTied({}, { under: roundOf((s) => (s >= 0.4 ? 0.7 : 0.27)) });
    const down = middlesOf(steep.geometry);
    expect(tightest(down, steep.motion.ends!.first)).toBeGreaterThan(1.05);
    for (let k = steep.motion.ends!.first + 1; k < down.length; k++) expect(offAxis(down[k - 1]!) - offAxis(down[k]!)).toBeLessThan(2.15 * (down[k - 1]![0] - down[k]![0]));
    // There it lies on the shank itself: the thread is thinner than the wire would sink.
    expect(offAxis(down.at(-1)!) + D / 2).toBeCloseTo(0.24 + D, 5);
  });

  it("a rib whose turns do not come out even ends under the hook, on top or beside, as its step has it, and goes straight on from there", () => {
    for (const turns of [1, 2.5, 5.25, 5.75, 5.9, 9]) {
      const { rib: made, band } = windTied({ turns }, { under: ending });
      const to = 0.4 * ZONE;
      const at = middlesOf(made.geometry);
      const last = at.at(-1)!;
      const s = TWO_PI * turns;
      for (const [, y, z] of at.filter(([x]) => x <= to + EPS)) expect(norm(sub([0, y, z], [0, -Math.cos(s) * Math.hypot(y, z), Math.sin(s) * Math.hypot(y, z)])), `${turns} turns`).toBeLessThan(EPS);
      expect(last[0]).toBeCloseTo(band.band_mm[0] - 0.01, 5);
      expect(made.motion.gone[made.motion.ends!.first]).toBe(turns - END_TURNS);
    }
  });

  it("wound to the rear, and wound the standard way, it is the mirror image", () => {
    const even = roundOf((s) => (s >= 0.3 && s <= 0.7 ? 0.6 : 0.27));
    const [forward, back] = [windTied({ from: 0.7, to: 0.3 }, { under: even }), windTied({ from: 0.3, to: 0.7, direction: "standard" }, { under: even })];
    const [a, b] = [middlesOf(forward.rib.geometry), middlesOf(back.rib.geometry)];
    a.forEach(([x, y, z], k) => expect(norm(sub(b[k]!, [ZONE - x, y, -z]))).toBeLessThan(1e-5));
    expect(back.band.span.from).toBeGreaterThan(0.7);
  });

  it("never goes into the armature, though embed asks for it", () => {
    for (const at of middlesOf(windTied({ embed: 1 }, { under: bareRadiusProfile(hook) }).rib.geometry)) expect(offAxis(at)).toBeGreaterThan(0.24 + D / 2 - EPS);
  });
});

describe("R6: the surface it leaves", () => {
  it("is as high as the wire's outside over the whole span, round, and what it was in front of the rib and at to", () => {
    const { over } = wind();
    for (let i = 0; i < 256; i++) {
      const s = i / 255;
      expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
      expect(over.radii_mm[i]).toBeGreaterThanOrEqual(body.radii_mm[i]!);
      if (s < 0.4) expect(over.radii_mm[i]).toBe(body.radii_mm[i]);
    }
    // As high as the crests all the way, from a quarter turn behind to on: also halfway between two turns, though they are 1.125 mm apart
    // and the body lies bare there. What comes later rests on the crests.
    const crest = (gone: number) => profileRadiusAt(over, (ZONE - D / 2 - 1.125 * gone) / ZONE);
    for (let gone = 1; gone < 5.6; gone += 0.5) expect(crest(gone)).toBeCloseTo(0.805, 5);
  });

  it("is over every part of the wire that stands out of the body", () => {
    for (const made of [wind(), wind({ embed: 0 }), wind({ turns: 1.5, to: 0.7 })]) {
      for (let v = 0; v < made.geometry.vertexCount; v++) {
        const at = vec(made.geometry.positions, v);
        if (at[0] <= 0.4 * ZONE || at[0] >= ZONE) continue;
        expect(offAxis(at)).toBeLessThan(profileRadiusAt(made.over, at[0] / ZONE) + 0.002);
      }
    }
  });

  it("the nymph's own end leaves 0.63 mm at 0.4 without a tie-off, where it is under the lead and the wire is only coming up behind it, and the rib 0.105 over the abdomen and more behind that", () => {
    const { over } = untied;
    expect(profileRadiusAt(over, RIB_TO)).toBeCloseTo(0.628, 3);
    for (const s of [0.6, 0.7, 0.8]) expect(profileRadiusAt(over, s)).toBeGreaterThan(profileRadiusAt(whole.abdomen.over, s) + 0.105);
    // At the bend the wire goes to the hook's edge past the abdomen, over the 0.48 mm that is under it there.
    expect(profileRadiusAt(over, 1)).toBeCloseTo(0.582, 3);
  });

  it("is the same with a tie-off, on top and to the sides. Under the hook the end of the wire is on it too: past the rib's end alone, and round", () => {
    const { band, rib: tied } = windTied({}, { under: ending });
    const { over, low } = tied;
    expect(over).toEqual(wind({}, { under: ending }).over);
    const [front, to] = [band.band_mm[0], 0.4 * ZONE];
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * ZONE;
      expect(low!.cornerRadii_mm[i]).toBe(low!.radii_mm[i]);
      // Behind its end, and further in front than the wire reaches, it is the same.
      if (x > to || x < front - 0.01 - D / 2 - ZONE / 255) expect(low!.radii_mm[i], `${x} mm`).toBe(over.radii_mm[i]);
      else if (x > front && x < to - ZONE / 255) expect(low!.radii_mm[i], `${x} mm`).toBeGreaterThan(over.radii_mm[i]! + 0.1);
    }
    // It is over all of the wire there, as far as the turns go.
    for (const at of middlesOf(tied.geometry)) if (at[0] <= to && at[0] >= front) expect(offAxis(at) + D / 2).toBeLessThan(profileRadiusAt(low!, at[0] / ZONE) + 1e-6);
    expect(wind()).not.toHaveProperty("low");
    expect(wind().motion).not.toHaveProperty("ends");
  });
});

describe("R7: the poses", () => {
  const { rib, wire } = whole;
  const at = (pose: RibPose) => middlesOf(ribAt(rib.rib, pose));
  const longOf = (line: readonly Vec3[]) => line.slice(1).reduce((sum, p, k) => sum + norm(sub(p, line[k]!)), 0);

  it("begins as the free end stands and ends as the finished rib, and each has the finished one's sections and triangles where no turns tie it off, and 13 sections more where they do", () => {
    expect(ribAt(rib.rib, RIB_DONE)).toBe(rib.rib.geometry);
    expect(ribAt(untied, RIB_DONE)).toBe(untied.geometry);
    const stood = at({ take: 0, wind: 0 });
    const free = Array.from({ length: wire.free_mm.length / 3 }, (_, k) => vec(wire.free_mm, k));
    // Every place on the one line is on the other, to within the sag of its pieces.
    for (const p of stood) expect(Math.min(...free.slice(1).map((to, k) => toPiece(p, free[k]!, to)))).toBeLessThan(0.01);
    expect(norm(sub(stood[0]!, free[0]!))).toBeLessThan(EPS);
    expect(norm(sub(stood.at(-1)!, free.at(-1)!))).toBeLessThan(0.02);
    for (const pose of [{ take: 0, wind: 0 }, { take: 0.5, wind: 0 }, { take: 1, wind: 0 }, { take: 1, wind: 0.5 }]) {
      const made = ribAt(untied, pose);
      expect([made.sectionCount, made.vertexCount]).toEqual([195, 2364]);
      expect(made.indices).toBe(untied.geometry.indices);
      expect(made.u).toBe(untied.geometry.u);
      const held = ribAt(rib.rib, pose);
      expect([held.sectionCount, held.vertexCount, held.indices.length / 3]).toEqual([219, 2652, 5252]);
    }
  });

  it.each(["counter", "standard"] as const)("wound the %s way, it starts from the same place all the way, moves without a jump, and its wire is 5 mm long until it is wound", (direction) => {
    const { rib: made } = direction === "standard" ? whole : nymphs(direction);
    const lineAt = (pose: RibPose) => middlesOf(ribAt(made.rib, pose));
    const wayOf = (line: readonly Vec3[]) => sub(line.at(-1)!, line.at(-2)!);
    const between = (a: Vec3, b: Vec3) => Math.acos(Math.min(1, a.reduce((sum, x, i) => sum + x * b[i]!, 0) / (norm(a) * norm(b))));
    let before = lineAt({ take: 0, wind: 0 });
    let [furthest, swung] = [0, 0];
    for (let k = 1; k <= 60; k++) {
      const here = lineAt({ take: k / 60, wind: 0 });
      expect(norm(sub(here[0]!, before[0]!))).toBeLessThan(EPS);
      expect(longOf(here)).toBeCloseTo(FREE_MM, 3);
      furthest = Math.max(furthest, ...here.map((p, i) => norm(sub(p, before[i]!))));
      swung += between(wayOf(before), wayOf(here));
      before = here;
    }
    // Its tip goes furthest: in a sixtieth of the way less than an eighth of the wire's length. The standard way it has to go
    // round to the other side, a whole turn or nearly, and goes less than 1/4.4 of its length for each turn that it swings.
    if (direction === "standard") expect(swung / TWO_PI).toBeCloseTo(1, 1);
    expect(furthest).toBeLessThan(FREE_MM * (direction === "counter" ? 1 / 8 : swung / TWO_PI / 4.4));
    // The winding takes over where the taking ended.
    const winds = lineAt({ take: 1, wind: 0 });
    expect(Math.max(...winds.map((p, i) => norm(sub(p, before[i]!))))).toBeLessThan(1e-4);
  });

  it("swings round to its side evenly, with a gentle start and stop: nowhere does it whip round, and nowhere on the way does it stand still", () => {
    for (const { rib: made } of [whole, nymphs("counter")]) {
      // The way the free end's last piece points, over the first 0.4 of the taking.
      const ways = Array.from({ length: 21 }, (_, k) => {
        const line = middlesOf(ribAt(made.rib, { take: (0.4 * k) / 20, wind: 0 }));
        const way = sub(line.at(-1)!, line.at(-2)!);
        return way.map((x) => x / norm(way)) as unknown as Vec3;
      });
      const angles = ways.slice(1).map((way, k) => Math.acos(Math.min(1, way.reduce((sum, x, i) => sum + x * ways[k]![i]!, 0))));
      const all = angles.reduce((sum, angle) => sum + angle, 0);
      const eased = (s: number) => s * s * (3 - 2 * s);
      angles.forEach((angle, k) => expect(angle / all).toBeCloseTo(eased((k + 1) / 20) - eased(k / 20), 2));
    }
  });

  it("while it is wound, what is wound lies where it ends, and the rest stands straight out from there and gets shorter, most of it in the last turn", () => {
    const done = middlesOf(untied.geometry);
    // 1.72 mm of the 5 went round the edge.
    const { free_mm } = untied.motion;
    expect(free_mm).toBeCloseTo(3.28, 2);
    for (let k = 1; k < 24; k++) {
      const line = middlesOf(ribAt(untied, { take: 1, wind: k / 24 }));
      const gone = LEAD_TURNS + (6 - LEAD_TURNS) * (k / 24);
      const wound = untied.motion.gone.findIndex((g) => g > gone);
      for (let i = 0; i < wound; i++) expect(norm(sub(line[i]!, done[i]!))).toBeLessThan(EPS);
      const rest = line.slice(wound);
      const [a, b] = [rest[0]!, rest.at(-1)!];
      for (const p of rest) expect(toPiece(p, a, b)).toBeLessThan(EPS);
      // From the first section that is not on yet to the tip: a section less than all of it.
      const count = line.length;
      expect(norm(sub(b, a))).toBeCloseTo((free_mm * (1 - (k / 24) ** 6) * (count - 1 - wound)) / (count - wound), 3);
    }
    expect(longOf(middlesOf(ribAt(untied, { take: 1, wind: 1 })))).toBeCloseTo(longOf(done), 9);
  });

  /** The wire of a hook but for its shank, a place every tenth of a millimetre: the bend, and the straight piece after it that comes forward under the shank to the point. */
  const behindShank = (g: ArmatureGeometry) =>
    g.paths.flatMap((path) => {
      const { count, positions, radii_mm } = samplePath(path);
      return Array.from({ length: count - 1 }, (_, i) => i).flatMap((i) => {
        const [from, to] = [vec(positions, i), vec(positions, i + 1)];
        const steps = Math.ceil(norm(sub(to, from)) / 0.1);
        const part = (a: number, b: number, k: number) => a + ((b - a) * k) / steps;
        return Array.from({ length: steps + 1 }, (_, k) => ({ at: [part(from[0], to[0], k), part(from[1], to[1], k), part(from[2], to[2], k)] as Vec3, r: part(radii_mm[i]!, radii_mm[i + 1]!, k) }));
      });
    }).filter(({ at: p }) => p[0] > g.tyingZone.length_mm + 0.05 || offAxis(p) > 1);

  it("nothing of it goes through the hook, the tail or the abdomen on the way, whichever way it is wound", () => {
    const parts = behindShank(hook);
    // The point is 2.3 mm in front of the rear end of the zone, and 4.6 mm below it.
    expect(Math.min(...parts.map(({ at: p }) => p[0]))).toBeLessThan(ZONE - 2);
    // The more fibers the tail has, the further round the shank they lie, and the nearer the outer ones are to the wire on its way: its own 8 leave 0.35 mm, 10 of them 0.28, and 6 of them 0.4.
    for (const [direction, count, room_mm] of [["counter", 8, 0.34], ["standard", 8, 0.34], ["counter", 10, 0.27], ["standard", 10, 0.27], ["counter", 6, 0.38], ["standard", 6, 0.38]] as const) {
      const { rib: { rib: made }, tail, abdomen } = nymphs(direction, count);
      expect(tail.fibers.barbs.fiberCount).toBe(count);
      const { positions, pointCount } = tail.fibers.barbs;
      const fibers = Array.from({ length: pointCount }, (_, p) => vec(positions, p)).filter(([x]) => x > ZONE + 0.3);
      for (const pose of [...Array.from({ length: 11 }, (_, k) => ({ take: k / 10, wind: 0 })), ...Array.from({ length: 6 }, (_, k) => ({ take: 1, wind: (k + 1) / 6 }))]) {
        const line = middlesOf(ribAt(made, pose));
        const where = `${direction}, ${count} fibers in the tail, ${JSON.stringify(pose)}`;
        let [steel, tails] = [Infinity, Infinity];
        for (let k = 1; k < line.length; k++) {
          const [a, b] = [line[k - 1]!, line[k]!];
          for (const { at: p, r } of parts) steel = Math.min(steel, toPiece(p, a, b) - r - D / 2);
          if (Math.max(a[0], b[0]) > ZONE) for (const p of fibers) tails = Math.min(tails, toPiece(p, a, b) - 0.04 - D / 2);
          // It may touch the body, and sink in as deep as the rib is, and 0.002 mm more: right at the front it already goes straight on, and the body gets thicker forward.
          if (b[0] < ZONE - D && k > made.motion.leads && made.motion.gone[k]! < 6 - TUCK_TURNS) expect(offAxis(b), where).toBeGreaterThan(profileRadiusAt(abdomen.over, b[0] / ZONE) + D / 2 - 0.3 * D - 2e-3);
        }
        expect(steel, where).toBeGreaterThan(0);
        expect(tails, where).toBeGreaterThan(room_mm);
      }
    }
  });

  it.each([
    ["nymph_2xl_2xh", "14"],
    ["nymph_2xl_2xh", "16"],
    ["double_salmon", "8"],
    ["double_salmon", "10"],
  ] as const)("the free end is taken up past the bends and the points of %s %s, whichever way it is wound, with bodies from 0.1 to 1 mm over the shank", (model, size) => {
    const g = buildArmature(library[model]!, size);
    const parts = behindShank(g);
    const tied = tie(g);
    for (const direction of ["counter", "standard"] as const) {
      for (const over_mm of [0.1, 0.25, 0.45, 0.8, 1]) {
        const made = wind({ direction }, { g, under: roundOf(() => g.bareRadius_mm + over_mm), tied });
        // It is past the point in a moment, so the swing is looked at closely.
        for (const take of [...Array.from({ length: 40 }, (_, k) => k / 100), 0.4, 0.6, 0.8, 1]) {
          const line = middlesOf(ribAt(made, { take, wind: 0 }));
          // What is past the way out is straight all the way, so one piece is all of it.
          const [a, b] = [line[made.motion.leads]!, line.at(-1)!];
          let least = Infinity;
          for (const { at: p, r } of parts) least = Math.min(least, toPiece(p, a, b) - r - D / 2);
          const where = `${direction}, a body ${over_mm} mm over the shank, ${take} of the way`;
          expect(least, where).toBeGreaterThan(0);
          // Tied in, it stands right beside the bend. On its way across under the shank there is a wire's thickness of room, and more.
          if (direction === "standard" && take >= 0.1) expect(least, where).toBeGreaterThan(D);
        }
      }
    }
  });

  it("as it was tied in on the nymph it lies right beside the hook's bend, and is never in it, however a rib's turns cut it into pieces, nor as it sets off", () => {
    const parts = behindShank(hook);
    const roomAt = (made: RibResult, take: number) => {
      const line = middlesOf(ribAt(made, { take, wind: 0 }));
      let least = Infinity;
      for (let k = 1; k < line.length; k++) for (const { at: p, r } of parts) least = Math.min(least, toPiece(p, line[k - 1]!, line[k]!) - r - D / 2);
      return least;
    };
    for (const r_mm of [0.5, 0.7]) {
      for (const turns of [3, 5, 6, 7.5, 9]) {
        const made = wind({ turns }, { under: roundOf(() => r_mm), tied: wire });
        const where = `${turns} turns on a body of ${r_mm} mm`;
        expect(roomAt(made, 0), where).toBeLessThan(2e-3);
        for (const take of [0, 0.02, 0.05, 0.08]) expect(roomAt(made, take), `${where}, ${take} of the way`).toBeGreaterThan(0);
      }
    }
  });

  it("nor does one that is wound to the rear stand in the wire in front of the zone", () => {
    for (const size of ["14", "16"]) {
      const g = buildArmature(nymph, size);
      const front = g.paths.flatMap((path) => {
        const { count, positions, radii_mm } = samplePath(path);
        return Array.from({ length: count }, (_, i) => ({ at: vec(positions, i), r: radii_mm[i]! })).filter(({ at: p }) => p[0] < 0);
      });
      expect(front.length).toBeGreaterThan(5);
      const tied = wireTieIn({ material: LIBRARY_WIRE, station: 0, tagTo: 0.5, pointing: "front" }, g, threaded(g), threaded(g), 0, materials, THREAD);
      for (let turns = 3; turns <= 9; turns += 0.5) {
        const line = middlesOf(ribAt(wind({ from: 0, to: 0.6, turns }, { g, under: roundOf(() => 0.7), tied }), { take: 0, wind: 0 }));
        expect(line.at(-1)![0]).toBeLessThan(-2);
        for (const { at: p, r } of front) for (let k = 1; k < line.length; k++) expect(toPiece(p, line[k - 1]!, line[k]!) - r - D / 2, `size ${size}, ${turns} turns`).toBeGreaterThan(0);
      }
    }
  });

  it("and it goes the way the free end itself does, without a corner of its own, where a thick body and many turns cut it into long pieces and then short ones, and where no tail lies between it and the steel", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    for (const [size, tail] of [["14", true], ["16", true], ["14", false], ["16", false]] as const) {
      const g = buildArmature(nymph, size);
      const steps = pattern.steps.slice(0, 5).filter(({ op }) => tail || op !== "tail_tie_in");
      const last = stackSteps({ seed: pattern.seed, steps }, g, materials).steps.at(-1)!;
      if (last.status !== "built" || last.kind !== "wire_tie_in") throw new Error("the nymph's fifth step ties its wire in");
      const { free_mm } = last.tieIn;
      const free = Array.from({ length: free_mm.length / 3 }, (_, k) => vec(free_mm, k));
      for (const [r_mm, turns] of [[0.65, 6], [0.8, 6], [1.3, 35], [1.6, 30], [2, 20]] as const) {
        const line = middlesOf(ribAt(wind({ to: 0.1, turns }, { g, under: roundOf(() => r_mm), tied: last.tieIn }), { take: 0, wind: 0 }));
        const where = `size ${size}, ${tail ? "with" : "without"} a tail, ${turns} turns on a body of ${r_mm} mm`;
        const off = Math.max(...line.map((at) => Math.min(...free.slice(1).map((b, k) => toPiece(at, free[k]!, b)))));
        expect(off, where).toBeLessThan(0.006);
        // The free end bends by no more than 9 degrees from one of its pieces to the next, and a rib's pieces are up to twice as long.
        const ways = line.slice(1).map((b, k) => sub(b, line[k]!));
        const corners = ways.slice(1).map((b, k) => Math.acos(Math.min(1, ways[k]!.reduce((sum, x, axis) => sum + x * b[axis]!, 0) / (norm(ways[k]!) * norm(b)))));
        expect((Math.max(...corners) * 180) / Math.PI, where).toBeLessThan(22);
      }
    }
  });

  it("a rib without a tied-in wire has nothing to take, and stands where its winding starts from the first", () => {
    const made = wind();
    expect(made.motion.stood).toHaveLength(0);
    const first = middlesOf(ribAt(made, { take: 0, wind: 0 }));
    middlesOf(ribAt(made, { take: 1, wind: 0 })).forEach((p, k) => expect(norm(sub(p, first[k]!))).toBeLessThan(EPS));
    // It has as much wire as one that is tied in: what the way out from under the body does not take stands free.
    const { leads, free_mm } = made.motion;
    expect(longOf(first)).toBeCloseTo(FREE_MM, 4);
    expect(free_mm).toBeCloseTo(FREE_MM - longOf(first.slice(0, leads + 1)), 4);
    expect(free_mm).toBeGreaterThan(FREE_MM / 2);
  });

  it("keeps nine tenths of its free wire until two thirds of the way, and more than half of it until the last turn", () => {
    const freeAt = (turn: number) => {
      const line = middlesOf(ribAt(untied, { take: 1, wind: (turn - LEAD_TURNS) / (6 - LEAD_TURNS) }));
      const wound = untied.motion.gone.findIndex((g) => g > turn);
      return norm(sub(line.at(-1)!, line[wound - 1]!));
    };
    expect(freeAt(4) / untied.motion.free_mm).toBeGreaterThan(0.9);
    expect(freeAt(5) / untied.motion.free_mm).toBeGreaterThan(0.6);
    expect(freeAt(5.95) / untied.motion.free_mm).toBeLessThan(0.1);
  });

  it("on the edge of a tube's thick body it is laid down as long as it will be, so it goes no deeper into the body on the way than it lies at the end", () => {
    const g = buildArmature(plasticTube, "15mm");
    const [start, zone_mm] = [frameAtStation(g, 0).position, g.tyingZone.length_mm];
    const top = g.bareRadius_mm + 1.2;
    for (const direction of ["counter", "standard"] as const) {
      const made = ribHelix(asks({ direction }), g, roundOf(() => top), 0, materials, tie(g));
      expect(made.motion.stoodLong).toBeLessThan(0.8);
      let deepest = 0;
      for (let k = 0; k <= 48; k++) {
        for (const [x, y, z] of middlesOf(ribAt(made, { take: k / 48, wind: 0 })).slice(made.motion.leads + 1)) {
          if (x - start[0] < zone_mm - D) deepest = Math.max(deepest, top + D / 2 - 0.3 * D - Math.hypot(y - start[1], z - start[2]));
        }
      }
      // It lies 0.3 of its thickness deep. Between two sections the straight piece sags a little further.
      expect(deepest, direction).toBeLessThan(0.011);
    }
  });

  it("on a tube so thick that the way round its edge takes more than the free end has, half of that still stands free", () => {
    const g = buildArmature(plasticTube, "25mm");
    const made = ribHelix(asks(), g, roundOf(() => 3.5), 0, materials, tie(g));
    expect(made.motion.free_mm).toBe(FREE_MM / 2);
    for (let k = 0; k <= 10; k++) for (const x of ribAt(made, { take: k / 10, wind: 0 }).positions) if (!Number.isFinite(x)) throw new Error("a pose has a place that is no number");
    expect(longOf(middlesOf(ribAt(made, { take: 0, wind: 0 })))).toBeCloseTo(FREE_MM, 2);
  });
});

describe("R7: the wire of a rib that is tied off, held and then broken off", () => {
  const { rib: { rib, off }, abdomen } = whole;
  const at = (pose: RibPose, made = rib) => middlesOf(ribAt(made, pose));
  const own = rib.geometry.sectionCount;
  const unit = (a: Vec3): Vec3 => a.map((x) => x / norm(a)) as unknown as Vec3;
  const pointsOf = (line: readonly Vec3[]) => unit(sub(line.at(-1)!, line.at(-2)!));
  /** The furthest any place on the wire goes in one of so many equal parts of a move. Asked across the wire, for its places slide along where it is straight. */
  const furthest = (poseOf: (share: number) => RibPose, parts: number) => {
    let most = 0;
    let before = at(poseOf(0));
    for (let i = 1; i <= parts; i++) {
      const now = at(poseOf(i / parts));
      for (const p of now) {
        let least = Infinity;
        for (let k = 1; k < before.length; k++) least = Math.min(least, toPiece(p, before[k - 1]!, before[k]!));
        most = Math.max(most, least);
      }
      before = now;
    }
    return most;
  };

  it("no move makes a jump: in half the time the wire goes about half as far, all the way through", () => {
    for (const [name, poseOf, most_mm] of [
      // It goes round to the other side here, nearly a whole turn, and so more than twice as far as it goes the other way.
      ["taken", (share: number) => ({ take: share, wind: 0, break: 0 }), 1.7],
      ["laid under the hook", (share: number) => ({ take: 1, wind: 0.9 + 0.1 * share, break: 0 }), 0.6],
      // It ends just before it is gone.
      ["broken off", (share: number) => ({ take: 1, wind: 1, break: 0.999 * share }), 0.4],
    ] as const) {
      const [once, twice] = [furthest(poseOf, 40), furthest(poseOf, 80)];
      expect(once, name).toBeLessThan(most_mm);
      expect(twice, name).toBeLessThan(0.6 * once);
    }
    // And from one move to the next.
    const line = at({ take: 1, wind: 1, break: 0 });
    for (const p of at({ take: 1, wind: 1, break: 1e-6 })) expect(Math.min(...line.slice(1).map((b, k) => toPiece(p, line[k]!, b)))).toBeLessThan(1e-4);
  });

  it("the front goes along the wire at one speed to the very end, though the way under the hook is longer than the rest of its turn", () => {
    const gone = (wind: number) => turnsWound(rib.motion, wind);
    expect([gone(0), gone(1)]).toEqual([LEAD_TURNS, 6]);
    expect(turnsWound(untied.motion, 0.5)).toBe(LEAD_TURNS + (6 - LEAD_TURNS) / 2);
    const long = (from: number, to: number) => middlesOf(rib.geometry).slice(from, to + 1).reduce((sum, p, k, all) => sum + (k > 0 ? norm(sub(p, all[k - 1]!)) : 0), 0);
    const { ends, leads } = rib.motion;
    const [round, on] = [long(leads, ends!.first), long(ends!.first, own - 1)];
    expect(gone(round / (round + on))).toBeCloseTo(6 - END_TURNS, 6);
    // Halfway in time from there it is about halfway along, to the end of the piece it is in: the pieces are a tenth of the way at the most.
    const front = at({ take: 1, wind: 1 - (0.5 * on) / (round + on), break: 0 });
    const done = middlesOf(rib.geometry);
    const laid = done.findIndex((p, k) => norm(sub(p, front[k]!)) > 1e-5);
    expect(long(ends!.first, laid) / on).toBeGreaterThan(0.4);
    expect(long(ends!.first, laid) / on).toBeLessThan(0.75);
  });

  it("while the turns go over it the free end is 2.5 mm long and points forward and out at 43 degrees, from where the wire is cut", () => {
    const held = at({ take: 1, wind: 1, break: 0 });
    const way = pointsOf(held);
    // It would be 45, but the bead is 1.9 mm in front of it: near enough for it to stand a little further out.
    expect(norm(sub(way, [-0.6782, -0.7348, 0]))).toBeLessThan(1e-3);
    const free = held.slice(own - 1);
    expect(free.slice(1).reduce((sum, p, k) => sum + norm(sub(p, free[k]!)), 0)).toBeCloseTo(HELD_MM, 2);
    expect(norm(sub(free[0]!, middlesOf(rib.geometry).at(-1)!))).toBeLessThan(0.002);
    // It bends to that at its root, no tighter than its own radius.
    expect(tightest(held, own)).toBeGreaterThan(1);
  });

  it("with something higher in front it is held further out, and its circles stay clear of that", () => {
    const leans = [3, 1, 0.6, 0.3, 0.15].map((gap_mm) => {
      const wall_mm = 0.4 * ZONE - 0.45 - gap_mm;
      const under = roundOf((s) => (s * ZONE < wall_mm ? 1.4 : s >= 0.4 ? 0.6 : 0.27));
      const { rib: made, band } = windTied({}, { under });
      const [front] = band.band_mm;
      // The surface falls from the wall to the thread over one of its samples.
      let last = 0;
      under.radii_mm.forEach((radius_mm, i) => (last = radius_mm > 1 ? (i / 255) * ZONE : last));
      expect(front).toBeGreaterThan(last);
      for (let k = 0; k <= 32; k++) {
        for (const p of at({ take: 1, wind: 1, break: (0.8 * k) / 32 }, made).slice(made.geometry.sectionCount)) {
          const clear = Math.max(p[0] - last, offAxis(p) - 1.4);
          expect(clear, `${gap_mm} mm in front, ${k} of 32`).toBeGreaterThan(D / 2 - 0.01);
        }
      }
      return -pointsOf(at({ take: 1, wind: 1, break: 0 }, made))[0];
    });
    // The eye is near enough here for it to lean a little less than 45 degrees even with the wall 3 mm off.
    expect(leans[0]).toBeGreaterThan(0.65);
    expect(leans[0]).toBeLessThan(Math.SQRT1_2);
    leans.slice(1).forEach((lean, k) => expect(lean).toBeLessThan(leans[k]!));
    // Right beside it even a little back: as far as its circles are wide.
    expect(leans.at(-1)).toBeGreaterThan(-0.27);
    expect(leans.at(-1)).toBeLessThan(0);
  });

  it("goes round in three circles, one way all through, that grow over the first of them, 15 degrees to each side", () => {
    const { held, aside, up } = rib.motion.ends!;
    const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const [a, b] of [[held, aside], [held, up], [aside, up]] as const) expect(dot(a, b)).toBeCloseTo(0, 12);
    let [turned, before] = [0, NaN];
    const wide: number[] = [];
    for (let k = 1; k <= 96; k++) {
      const way = pointsOf(at({ take: 1, wind: 1, break: (BREAKS_AT * k) / 96 }));
      const [across, along] = [Math.hypot(dot(way, aside), dot(way, up)), dot(way, held)];
      const angle = Math.atan2(dot(way, aside), dot(way, up));
      if (k > 1) {
        const step = angle - before - TWO_PI * Math.round((angle - before) / TWO_PI);
        expect(step).toBeGreaterThan(0);
        turned += step;
      }
      before = angle;
      wide.push((Math.atan2(across, along) * 180) / Math.PI);
    }
    expect(turned / TWO_PI).toBeCloseTo((BREAK_CIRCLES * 95) / 96, 3);
    wide.slice(1, 32).forEach((angle, k) => expect(angle).toBeGreaterThanOrEqual(wide[k]!));
    for (const angle of wide.slice(32)) expect(angle).toBeCloseTo(15.1, 1);
  });

  it("nothing of the rib itself moves while that goes on, and the free end parts from it at the cut, goes off and gets thinner until it is gone", () => {
    const { positions, normals, sides } = rib.geometry;
    const poseAt = (share: number) => ribAt(rib, { take: 1, wind: 1, break: share });
    for (const share of [1e-6, 0.2, 0.5, 0.8, 0.85, 0.95, 0.999]) {
      const now = poseAt(share);
      expect(now.sectionCount).toBe(own + HELD_PIECES);
      expect(now.positions.subarray(0, 3 * sides * own)).toEqual(positions.subarray(0, 3 * sides * own));
      expect(now.normals.subarray(0, 3 * sides * own)).toEqual(normals.subarray(0, 3 * sides * own));
      for (const x of now.positions) if (!Number.isFinite(x)) throw new Error("a pose has a place that is no number");
    }
    const wideAt = (now: ReturnType<typeof poseAt>, section: number) => {
      const middle = middlesOf(now)[section]!;
      return Math.max(...Array.from({ length: sides }, (_, j) => norm(sub(vec(now.positions, sides * section + j), middle))));
    };
    // Whole until it parts, and nothing jumps as it does.
    const [whole, parts] = [poseAt(BREAKS_AT), poseAt(BREAKS_AT + 1e-7)];
    for (let k = 0; k < whole.sectionCount; k++) expect(wideAt(whole, k), `section ${k}`).toBeCloseTo(D / 2, 5);
    middlesOf(whole).forEach((p, k) => expect(norm(sub(p, middlesOf(parts)[k]!))).toBeLessThan(2.1e-3));
    // From then on two sections have no thickness, one at the rib's cut and one at the piece's.
    const cut = middlesOf(rib.geometry).at(-1)!;
    const gaps = [0.85, 0.9, 0.95, 0.99].map((share) => {
      const now = poseAt(share);
      const line = middlesOf(now);
      expect([wideAt(now, own), wideAt(now, own + 1)].map((x) => x < 1e-6)).toEqual([true, true]);
      expect(norm(sub(line[own]!, cut))).toBeLessThan(EPS);
      expect(norm(sub(line[own + 1]!, line[own + 2]!))).toBeLessThan(EPS);
      return norm(sub(line[own + 1]!, cut));
    });
    gaps.slice(1).forEach((gap, k) => expect(gap).toBeGreaterThan(gaps[k]!));
    expect(gaps.at(-1)).toBeCloseTo(1.5, 1);
    const thick = [0.81, 0.86, 0.9, 0.95, 0.999].map((share) => wideAt(poseAt(share), own + 6) / (D / 2));
    expect(thick[0]).toBeCloseTo(1, 3);
    expect(thick[1]).toBeCloseTo(1, 3);
    thick.slice(2).forEach((now, k) => expect(now).toBeLessThan(thick[k + 1]!));
    expect(thick.at(-1)).toBeLessThan(1e-3);
    // Its end is closed as thin as it is.
    const late = poseAt(0.95);
    const cap = Array.from({ length: sides }, (_, j) => vec(late.positions, sides * (late.sectionCount + 1) + j));
    expect(Math.max(...cap.map((p) => norm(sub(p, middlesOf(late).at(-1)!)))) / (D / 2)).toBeCloseTo(wideAt(late, late.sectionCount - 1) / (D / 2), 4);
    // The finished rib is the package's own again. A pose that does not say how far this is is a finished one.
    expect(poseAt(1)).toBe(rib.geometry);
    expect(ribAt(rib, { take: 1, wind: 1 })).toBe(rib.geometry);
    expect(ribAt(untied, { take: 1, wind: 1, break: 0 })).toBe(untied.geometry);
  });

  it.each([
    ["nymph_2xl_2xh", "14", 0.4],
    ["nymph_2xl_2xh", "16", 0.4],
    ["double_salmon", "8", 0.7],
    ["double_salmon", "10", 0.7],
    ["treble_salmon", "14", 0.4],
  ] as const)("on %s %s it stays clear of the bends and the points as it is laid under the hook, held and moved round, whichever way it is wound, forward and to the rear, also where it is tied off right beside the eye or the bend", (model, size, to) => {
    const g = buildArmature(library[model]!, size);
    const zone_mm = g.tyingZone.length_mm;
    const [start, ...rest] = [frameAtStation(g, 0).position];
    expect(rest).toEqual([]);
    const steel = g.paths.flatMap((path) => {
      const { count, positions, radii_mm } = samplePath(path);
      return Array.from({ length: count }, (_, i) => ({ at: vec(positions, i), r: radii_mm[i]! }));
    }).filter(({ at: p }) => p[0] - start[0] > zone_mm + 0.05 || p[0] - start[0] < -0.05 || Math.hypot(p[1] - start[1], p[2] - start[2]) > g.bareRadius_mm + 0.8);
    const top = g.bareRadius_mm + 0.35;
    for (const [span, room_mm] of [[{ from: 1, to }, 0.2], [{ from: 0.2, to: 0.8 }, 0.2], [{ from: 1, to: 0.12 }, 0.1], [{ from: 0.1, to: 0.88 }, 0.1]] as const) {
      const [least, most] = [Math.min(span.from, span.to), Math.max(span.from, span.to)];
      for (const direction of ["counter", "standard"] as const) {
        const under = roundOf((s) => (s >= least && s <= most ? top : g.bareRadius_mm + 0.03));
        const { rib: made } = windTied({ ...span, direction }, { g, under });
        const last = made.geometry.sectionCount - 1;
        for (const pose of [...Array.from({ length: 5 }, (_, k) => ({ take: 1, wind: 0.86 + 0.035 * k, break: 0 })), ...Array.from({ length: 13 }, (_, k) => ({ take: 1, wind: 1, break: (BREAKS_AT * k) / 12 }))]) {
          const line = at(pose, made);
          const where = `${span.from} to ${span.to}, ${direction}, ${JSON.stringify(pose)}`;
          let room = Infinity;
          for (let k = made.motion.leads + 1; k < line.length; k++) for (const { at: p, r } of steel) room = Math.min(room, toPiece(p, line[k - 1]!, line[k]!) - r - D / 2);
          expect(room, where).toBeGreaterThan(room_mm);
          // In front of its turns it is no deeper in what is there than the rib is anywhere.
          if (pose.wind === 1) for (const p of line.slice(last)) {
            const s = (p[0] - start[0]) / zone_mm;
            if (s < 0 || s > 1) continue;
            expect(Math.hypot(p[1] - start[1], p[2] - start[2]) - D / 2, where).toBeGreaterThan(profileRadiusAt(under, s) - 0.3 * D - 1e-3);
          }
        }
      }
    }
  });

  it("on the nymph it is clear of the lead and of the bead in front of it all the while", () => {
    expect(off!.wrap.band_mm[0]).toBeGreaterThan(4.1);
    let past = 0;
    for (let k = 0; k <= 24; k++) {
      for (const p of at({ take: 1, wind: 1, break: (BREAKS_AT * k) / 24 }).slice(own)) {
        const s = p[0] / ZONE;
        expect(offAxis(p) - D / 2).toBeGreaterThan(profileRadiusAt(abdomen.over, s) - 0.3 * D - 1e-3);
        if (s < 0.3) past++;
      }
    }
    expect(past).toBeGreaterThan(50);
  });
});

describe("R8: the fuzz", () => {
  const { rib, abdomen } = whole;
  const bundle = abdomen.fibers!;
  const wire = middlesOf(rib.rib.geometry);
  const caught = caughtUnder(rib.rib, bundle, RIB_DONE);
  const same = (a: Float32Array, b: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
  /** How many points of a set lie over the wire, seen from outside: over its middle and further out. */
  const liesOver = (line: readonly Vec3[], set: FiberSet) => {
    let over = 0;
    for (let p = 0; p < set.pointCount; p++) {
      const at = vec(set.positions, p);
      if (at[0] > line[0]![0] || at[0] < line.at(-1)![0]) continue;
      if (line.some((w) => norm(sub(w, at)) < D && Math.abs(w[0] - at[0]) < D / 4 && offAxis(at) > offAxis(w) && at[1] * w[1] + at[2] * w[2] > offAxis(at) * offAxis(w) * Math.cos(D / 4 / offAxis(w)))) over++;
    }
    return over;
  };
  const moved = (now: FiberSet, was: FiberSet) => {
    const all = new Set<number>();
    for (let f = 0; f < was.fiberCount; f++) for (let i = 3 * was.starts[f]!; i < 3 * was.starts[f + 1]!; i++) if (now.positions[i] !== was.positions[i]) all.add(f);
    return all;
  };

  it("the runner's own are these: the abdomen's fibers, laid down by the finished rib", () => {
    expect(rib.presses).toHaveLength(1);
    expect(rib.presses[0]!.step).toBe(5);
    expect(same(rib.presses[0]!.fibers.barbules.positions, caught.barbules.positions)).toBe(true);
  });

  it("of the barbules that stood through the wire, about a sixth of them all, none is left that shows: what still touches it does so under its middle, by less than a hundredth of a millimetre", () => {
    const before = roomOf(wire, bundle.barbules);
    expect(before.through / bundle.barbules.fiberCount).toBeGreaterThan(0.15);
    expect(before.through / bundle.barbules.fiberCount).toBeLessThan(0.2);
    // Some went through its very middle: the room is less than none by more than half the wire.
    expect(before.least).toBeLessThan(-D / 2);
    // From the helix on, also where the wire leaves it and goes on under the hook: the way out from under the body is inside the fuzz.
    const helix = wire.slice(rib.rib.motion.leads);
    expect(roomOf(helix, caught.barbules).least).toBeGreaterThan(-0.0125);
    expect(roomOf(helix, caught.barbules, 0.01).through).toBeLessThan(3);
    expect(liesOver(helix, caught.barbules)).toBe(0);
  });

  it("is laid down as well where the wire is tied off on the body itself, and goes on along it: what is in its way is caught under it, and nothing is pushed along the body with it", () => {
    for (const [to, turns] of [[0.6, 5], [0.7, 6], [0.72, 4], [0.8, 3]] as const) {
      const { rib: short } = windTied({ to, turns, direction: "standard" }, { under: abdomen.over, tied: whole.wire });
      const now = caughtUnder(short, bundle, RIB_DONE);
      // Laid down beside the wire a barbule goes a little way along the body with its tip: all but a handful of the 6,000 points of them less than a quarter of a millimetre.
      const along = Array.from({ length: now.barbules.pointCount }, (_, p) => Math.abs(now.barbules.positions[3 * p]! - bundle.barbules.positions[3 * p]!));
      expect(Math.max(...along), `to ${to}`).toBeLessThan(0.45);
      expect(along.filter((far) => far > 0.25).length, `to ${to}`).toBeLessThan(6);
      const line = middlesOf(short.geometry).slice(short.motion.leads);
      expect(roomOf(line, bundle.barbules).through, `to ${to}`).toBeGreaterThan(80);
      const room = roomOf(line, now.barbules, 0.01);
      expect(room.through, `to ${to}`).toBeLessThan(2);
      expect(room.least, `to ${to}`).toBeGreaterThan(-0.025);
      expect(liesOver(line, now.barbules), `to ${to}`).toBe(0);
    }
  });

  it("moves only what is near the wire, further from the axis nothing, and changes no fiber's count, thickness or place in the order", () => {
    for (const [now, was] of [[caught.barbs, bundle.barbs], [caught.barbules, bundle.barbules]] as const) {
      for (const field of ["starts", "radii_mm", "u", "along", "shade"] as const) expect(now[field]).toBe(was[field]);
      expect(now.fiberCount).toBe(was.fiberCount);
      for (let p = 0; p < was.pointCount; p++) {
        const [a, b] = [vec(now.positions, p), vec(was.positions, p)];
        expect(offAxis(a)).toBeLessThan(offAxis(b) + EPS);
        expect(now.depth[p]).toBeGreaterThanOrEqual(was.depth[p]!);
        // Round the body it stays where it was.
        if (offAxis(a) > 0.1) expect(Math.abs(a[1] * b[2] - a[2] * b[1]) / (offAxis(a) * offAxis(b))).toBeLessThan(1e-5);
      }
    }
    // The barbs lie on the body, and go no further down than to the body itself, but where the wire comes out from under them.
    for (let p = 0; p < bundle.barbs.pointCount; p++) {
      const at = vec(caught.barbs.positions, p);
      if (at[0] > ZONE - D) continue;
      const was = offAxis(vec(bundle.barbs.positions, p));
      expect(offAxis(at)).toBeGreaterThan(Math.min(was, profileRadiusAt(abdomen.over, Math.min(1, at[0] / ZONE))) - 0.02);
    }
  });

  it("does not write to the fibers it is given, and gives them back as they were until the wire is on its way", () => {
    const copy: FiberBundle = structuredClone(bundle);
    const first = caughtUnder(rib.rib, bundle, { take: 0, wind: 0 });
    caughtUnder(rib.rib, bundle, { take: 1, wind: 0.5 });
    for (const set of ["barbs", "barbules"] as const) {
      expect(same(bundle[set].positions, copy[set].positions)).toBe(true);
      expect(same(bundle[set].depth, copy[set].depth)).toBe(true);
      expect(same(first[set].positions, copy[set].positions)).toBe(true);
    }
  });

  it("happens as the wire comes by: more of it at each step on, what is laid down stays, and what is ahead of the front stands", () => {
    let before = 0;
    for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const now = caughtUnder(rib.rib, bundle, { take: 1, wind: share });
      const count = moved(now.barbules, bundle.barbules).size;
      expect(count).toBeGreaterThan(before);
      before = count;
      const front = turnsWound(rib.rib.motion, share);
      const pitch = ((1 - RIB_TO) * ZONE - D) / 6;
      for (let p = 0; p < bundle.barbules.pointCount; p++) {
        const x = bundle.barbules.positions[3 * p]!;
        const gone = (ZONE - D / 2 - x) / pitch;
        const [is, was, ends] = [now, bundle, caught].map(({ barbules }) => vec(barbules.positions, p)) as [Vec3, Vec3, Vec3];
        if (gone > front + 1.2) expect(norm(sub(is, was))).toBe(0);
        if (gone > 0.8 && gone < front - 0.8) expect(norm(sub(is, ends))).toBeLessThan(EPS);
      }
    }
    expect(before).toBeLessThanOrEqual(moved(caught.barbules, bundle.barbules).size);
  });

  it("lays down the fuzz of a body wound toward the rear, and of one whose rib goes to the rear, as well", () => {
    const ground = threaded(hook);
    const made = fiberWrap({ material: LIBRARY_FIBERS, from: 0.4, to: 1, turns: 10, profile: { type: "constant", r_mm: 0.7 } }, hook, ground, 11, materials);
    for (const [from, to] of [[1, 0.4], [0.4, 1]] as const) {
      const over = ribHelix(asks({ from, to }), hook, made.over, 0, materials);
      const { gone, leads } = over.motion;
      const helix = middlesOf(over.geometry).filter((_, k) => k >= leads && gone[k]! < 6 - TUCK_TURNS);
      expect(roomOf(helix, made.fibers!.barbules).through).toBeGreaterThan(200);
      expect(roomOf(helix, caughtUnder(over, made.fibers!, RIB_DONE).barbules, 0.012).through).toBeLessThan(4);
    }
  });
});

describe("the fly around it", () => {
  it.each(["counter", "standard"] as const)("nothing that is tied on later goes through the nymph's rib, wound the %s way", (direction) => {
    const { rib: { rib }, bunch, folded } = direction === "standard" ? whole : nymphs(direction);
    // As far as it is seen: in front of 5.98 mm the thorax lies over it.
    const from = (x_mm: number) => middlesOf(rib.geometry).filter(([x]) => x > x_mm);
    const wire = from(6.02);
    expect(wire.length).toBeGreaterThan(150);
    const roomsOf = (line: readonly Vec3[], bundles: readonly FiberBundle[]) => bundles.flatMap(({ barbs, barbules }) => [roomOf(line, barbs).least, roomOf(line, barbules).least]);
    for (const room of roomsOf(wire, [bunch.fibers, bunch.butts!.fibers, folded.presses[0]!.fibers, folded.wingCase.fibers])) expect(room).toBeGreaterThan(0.03);
    // Right at the thorax's edge too: its three herls come together there into one rope, which begins on the wire's near side.
    for (const room of roomsOf(from(5.94), [bunch.fibers, bunch.butts!.fibers, folded.presses[0]!.fibers, folded.wingCase.fibers])) expect(room).toBeGreaterThan(0.03);
  });

  it("nor do the wing case's fibers and the legs on their way", () => {
    // Under the thread that binds them they lie on it, a fiber's radius of 0.04 mm out from it but for some thousandths, and behind that thread they are clear of it.
    // That was one thousandth while the bunch was bound in one place, behind the turns that tie the wire off. It is bound all along the thorax now, and lies
    // over those turns. It comes down behind each step no steeper than a fiber can (waist.ts, M3), which between two of its points is 0.005 mm nearer to the wire at the most.
    const all = middlesOf(whole.rib.rib.geometry);
    const seen = all.filter(([x]) => x > 5.94);
    for (const pose of [{ fold: 0.1, collar: 0, sweep: 0 }, { fold: 0.5, collar: 0, sweep: 0 }, { fold: 1, collar: 1, sweep: 0 }, { fold: 1, collar: 1, sweep: 0.5 }]) {
      const { fibers, spare } = wingCaseAt(whole.folded.wingCase, pose);
      for (const set of [fibers.barbs, spare.barbs]) expect([roomOf(all, set).least > 0.035, roomOf(seen, set).least > 0.1]).toEqual([true, true]);
    }
  });
});

describe("a rib_helix that waits for a generator of its own", () => {
  const waits = (changes: Partial<RibHelixParams>, under = body) => ribWaits(asks(changes), under, materials);

  it("is one of tinsel, or one over flats, and no other", () => {
    const tinsel = Object.entries(materials).find(([, { kind }]) => kind === "tinsel")![0];
    expect(waits({ material: tinsel })).toBe(true);
    expect(waits({}, bareRadiusProfile(buildArmature(hexTube, "10mm")))).toBe(true);
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: body.radii_mm, cornerRadii_mm: body.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(waits({}, flatAt(150))).toBe(true);
    expect(waits({}, flatAt(50))).toBe(false);
    expect(waits({})).toBe(false);
    for (const changes of [{ material: LIBRARY_BEAD }, { material: "no_such_wire" }, { from: 2 }, { turns: 0 }]) expect(waits(changes)).toBe(false);
  });
});

describe("what is refused, each beside one that is built", () => {
  const builds = (changes: Partial<RibHelixParams> = {}, on: On = {}) => expect(wind(changes, on).geometry.sectionCount).toBeGreaterThan(0);
  const refused = (changes: Partial<RibHelixParams>, reason: string | RegExp, on: On = {}) => expect(() => wind(changes, on)).toThrow(reason);

  it("a material that is not in the library, that is no wire, or that has no thickness", () => {
    refused({ material: "no_such_wire" }, /no_such_wire/);
    refused({ material: LIBRARY_BEAD }, 'rib_helix winds wire so far, but "tungsten_bead_copper_3_0" is a material of kind "bead"');
    for (const diameter_mm of [0, -0.1, Number.NaN]) refused({}, `"${LIBRARY_WIRE}"'s diameter_mm must be`, { library: { ...materials, [LIBRARY_WIRE]: { ...materials[LIBRARY_WIRE]!, diameter_mm } as MaterialLibrary[string] } });
    builds();
    builds({ material: "thin" }, { library: withWires({ thin: 0.05 }) });
  });

  it("an end that is not a station, two that are the same, and a span no longer than the wire is thick", () => {
    for (const changes of [{ from: 1.1 }, { from: Number.NaN }]) refused(changes, "from is a station from 0 to 1, got");
    for (const changes of [{ to: -0.1 }, { to: Number.NaN }]) refused(changes, "to is a station from 0 to 1, got");
    refused({ from: 0.5, to: 0.5 }, "from and to are the same station (0.5), so there is nothing to wind");
    refused({ from: 0.51, to: 0.5, turns: 1 }, /^from 0\.51 to 0\.5 is 0\.115 mm, which leaves no room for a wire 0\.15 mm across to travel$/);
    builds({ from: 0.54, to: 0.5, turns: 1 });
    builds({ from: 0, to: 1 }, { under: roundOf(() => 0.5) });
  });

  it("turns that would lie on each other, fewer than one, and more than a coil may have", () => {
    // 6.75 mm of travel have room for 45 turns of a wire 0.15 mm across.
    refused({ turns: 45.1 }, /^turns 0\.149667 mm apart would lie on each other, the wire being 0\.15 mm across; give fewer turns, or a longer span$/);
    builds({ turns: 44.9 });
    refused({ turns: 0.9 }, "a rib makes at least one turn, got 0.9");
    for (const turns of [0, -3, Number.NaN]) refused({ turns }, "turns must be");
    builds({ turns: 1 });
    const hair = withWires({ hair: 0.02 });
    // 32 segments for each turn, and 16 for the way out from under the body.
    expect([MAX_WIRE_SEGMENTS, WIRE_SECTIONS_PER_TURN]).toEqual([4166, 32]);
    refused({ material: "hair", turns: 130 }, "a rib of 130 turns would have more than the 4166 segments along the wire that one step may have; use fewer turns", { library: hair });
    builds({ material: "hair", turns: 129 }, { library: hair });
  });

  it("a direction the schema does not have, and an embed that is not from 0 to 1", () => {
    refused({ direction: "left" as "counter" }, 'direction is "standard" or "counter", got "left"');
    for (const embed of [-0.01, 1.01, Number.NaN]) refused({ embed }, "embed is from 0 to 1, got");
    builds({ embed: 0 });
    builds({ embed: 1 });
  });

  it("a surface that is not one the armature could have, and one that is not round under the rib", () => {
    refused({}, /./, { under: roundOf(() => 0.1) });
    refused({}, /./, { under: { radii_mm: Float64Array.of(0.3), cornerRadii_mm: Float64Array.of(0.3) } });
    builds({}, { under: bareRadiusProfile(hook) });
    const flatAt = (sample: number) => ({ radii_mm: body.radii_mm, cornerRadii_mm: body.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    refused({}, "A rib_helix is wound on a round surface only: a wire that runs straight across flats is not built yet", { under: flatAt(150) });
    builds({}, { under: flatAt(50) });
  });
});
