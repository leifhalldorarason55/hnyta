/**
 * The tie-in of a wound body: how many turns bind it and where, how its fibers
 * lie under them, the thread led on to the body's end and pulled tight over
 * what is under it, and the surface it leaves.
 *
 * What it should be is worked out here on its own, from the readings G1 to G5
 * in the header of hold.ts, not with the package's helpers. Every rule has a
 * body that has its part by it, and one beside it that has not.
 */
import { createHash } from "node:crypto";
import type { MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  fiberWrap,
  holdAt,
  herlWrap,
  profileRadiusAt,
  PROFILE_SAMPLES,
  pulledTight,
  stackSteps,
  takesBunch,
  tieIn,
  wireWrap,
  type FiberBand,
  type FiberWrapParams,
  type Found,
  type Hold,
  type RadiusProfile,
  type StepOutcome,
  type WireWrapResult,
} from "../src/index";
import { accepted, library, LIBRARY_FIBERS, LIBRARY_LEAD, materials, nymph, patterns, withFibers } from "./fixtures";

const THREAD = "thread_8_0_black";
/** The size 14 hook's tying length and bare radius, the thread's width and thickness, a fiber's radius, and how far apart two samples of the surface are. */
const ZONE = 11.5;
const BARE = 0.24;
const W = 0.12;
const T = 0.03;
const FIBER = 0.04;
const last = PROFILE_SAMPLES - 1;
const SAMPLE = ZONE / last;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const TWO_PI = 2 * Math.PI;

const hook = buildArmature(nymph, "14");
const bare = bareRadiusProfile(hook);
const at = (mm: number): number => mm / ZONE;
/** A wire 0.18 mm thick, a little thicker than the nymph's rib. */
const WIRE = 0.18;
const BAND: FiberBand = { count: 24, radius_mm: FIBER, along: [0.63, 0.25], shaded: true };

const round = (radiusAt: (mm: number) => number): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => radiusAt(i * SAMPLE));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};
/** A place with nothing tied in on one side alone. */
const plain = (surface: RadiusProfile, coils: readonly WireWrapResult[] = []): Found => ({ surface, top: surface, below: surface, ridge_mm: 0, flank: surface, coils });

/** A body far thicker than what is tied in under it, everywhere. */
const thick = (): number => 5;
const holdOn = (from_mm: number, to_mm: number, found: Found = plain(bare), drawnAt: (station: number) => number = thick, band = BAND, lib: MaterialLibrary = materials, thread = THREAD, hangs_mm?: number): Hold | undefined =>
  holdAt({ from: at(from_mm), to: at(to_mm) }, hook, found, drawnAt, band, 7, lib, thread, hangs_mm);
/** The same with the thread hanging so far from the zone's front. */
const hungAt = (hangs_mm: number, from_mm: number, to_mm: number, found: Found = plain(bare), drawnAt: (station: number) => number = thick): Hold => holdOn(from_mm, to_mm, found, drawnAt, BAND, materials, THREAD, hangs_mm)!;

/** The sections of a ribbon: where the middle of each is along the zone, its place across it, how far out, and its turns. */
const sectionsOf = ({ wrap: { geometry: g, totalTurns } }: Hold) =>
  Array.from({ length: g.sectionCount }, (_, k) => {
    const [a, b] = [6 * k, 6 * k + 3];
    const [y, z] = [g.positions[a + 1]!, g.positions[a + 2]!];
    return { along_mm: (g.positions[a]! + g.positions[b]!) / 2, edges_mm: [g.positions[a]!, g.positions[b]!] as const, y, z, off_mm: Math.hypot(y, z), round: (Math.atan2(z, y) / TWO_PI + 1) % 1, gone: g.u[2 * k]! * totalTurns, normal: [g.normals[a]!, g.normals[a + 1]!, g.normals[a + 2]!] as const };
  });
const fibersOf = ({ fibers }: Hold) =>
  Array.from({ length: fibers.fiberCount }, (_, f) =>
    Array.from({ length: fibers.starts[f + 1]! - fibers.starts[f]! }, (_, k) => {
      const p = fibers.starts[f]! + k;
      return { x: fibers.positions[3 * p]!, off_mm: Math.hypot(fibers.positions[3 * p + 1]!, fibers.positions[3 * p + 2]!), angle: Math.atan2(fibers.positions[3 * p + 2]!, fibers.positions[3 * p + 1]!), radius_mm: fibers.radii_mm[p]!, p };
    }),
  );

const hash = ({ radii_mm, cornerRadii_mm }: RadiusProfile): string => [radii_mm, cornerRadii_mm].reduce((sum, array) => sum.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength)), createHash("sha256")).digest("hex");

const NYMPH = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
type Body = Extract<StepOutcome, { kind: "shell" }>;

describe("G1: the bind", () => {
  it("is five turns, 1.25 widths apart, where half of the body has room for them, and as many as there is room for where it has not", () => {
    const turnsOf = (long_mm: number): number | undefined => holdOn(8, 8 - long_mm)?.bindTurns;
    // n turns take (1.25 n + 1) widths, and half of the body has to have that.
    for (const n of [1, 2, 3, 4, 5]) {
      const long_mm = 2 * (1.25 * n + 1) * W;
      expect(turnsOf(long_mm + 1e-6)).toBe(n);
      expect(turnsOf(long_mm - 1e-6)).toBe(n === 1 ? undefined : n - 1);
    }
    expect([turnsOf(6.9), turnsOf(0.6), turnsOf(0.2)]).toEqual([5, 1, undefined]);
    const { span } = holdOn(8, 4)!;
    expect((span.to - span.from) * ZONE).toBeCloseTo(7.25 * W, 9);
  });

  it("is of the thread in hand, and there is none with a material that is no thread, with none by that name, and with one far too thin to be cut into so few pieces", () => {
    expect(holdOn(8, 4)!.wrap.material).toBe(THREAD);
    const thin = { ...materials, thin: { ...materials[THREAD]!, thickness_mm: 1e-9 }, flat: { ...materials[THREAD]!, thickness_mm: 0 } } as MaterialLibrary;
    for (const [lib, id] of [[materials, LIBRARY_FIBERS], [materials, "nothing"], [thin, "thin"], [thin, "flat"]] as const) expect(holdOn(8, 4, plain(bare), thick, BAND, lib, id)).toBeUndefined();
  });
});

describe("G1, G3 and G4: a thread that hangs in the body", () => {
  /** How far apart the turns of a bind are, one after another, in widths of the thread: less than 0 where they go back to the body's start. */
  const pacesOf = (hold: Hold, onward: number): number[] => {
    const whole = sectionsOf(hold).filter(({ gone }) => Math.abs(gone - Math.round(gone)) < 1e-4 && gone < hold.bindTurns + 1e-4);
    return whole.slice(1).map(({ along_mm }, k) => (onward * (along_mm - whole[k]!.along_mm)) / W);
  };

  it.each([
    { name: "to the front", from_mm: 11, to_mm: 5 },
    { name: "to the rear", from_mm: 2, to_mm: 8 },
  ])("binds from there back to where the body starts, and goes on forward over that: a body wound $name", ({ from_mm, to_mm }) => {
    const onward = Math.sign(to_mm - from_mm);
    // So far into the body, and as many turns as come nearest to 1.25 widths for each.
    for (const [in_mm, turns] of [[1.61, 10], [1.2, 8], [0.4, 2], [0.22, 1], [2.9, 19]] as const) {
      const hangs_mm = from_mm + onward * in_mm;
      const hold = hungAt(hangs_mm, from_mm, to_mm);
      const sections = sectionsOf(hold);
      expect(hold.bindTurns, `${in_mm} mm in`).toBe(turns);
      // It goes on from the very place the thread hangs at, with no jump.
      expect(sections[0]!.along_mm).toBeCloseTo(hangs_mm, 5);
      expect(pacesOf(hold, onward)).toEqual(Array.from({ length: turns }, () => expect.closeTo(-(in_mm / W - 0.5) / turns, 3)));
      const atEnd = sections.reduce((best, each) => (Math.abs(each.gone - turns) < Math.abs(best.gone - turns) ? each : best));
      expect(atEnd.along_mm).toBeCloseTo(from_mm + (onward * W) / 2, 4);
      expect([hold.span.from, hold.span.to].map((station) => station * ZONE)).toEqual([from_mm, hangs_mm + (onward * W) / 2].sort((a, b) => a - b).map((mm) => expect.closeTo(mm, 9)));
      // The lead, from there to the body's end, and the fibers from there too.
      expect(onward * (to_mm - sections.at(-1)!.along_mm)).toBeCloseTo(W / 2, 4);
      expect(hold.wrap.totalTurns - turns).toBe(Math.round((6 - W) / (8 * W)));
      expect(hold.exit_mm).toBeCloseTo(from_mm, 9);
    }
  });

  it("does so from one turn away to half of the body, and starts at the body's start where the thread hangs nearer, further or in no known place, or outside the body", () => {
    const usual = holdOn(11, 5)!;
    // A turn takes 2.25 widths, from the thread's far edge, and half of the body is 3 mm.
    const [nearest, furthest] = [11 - 1.75 * W, 8 + W / 2];
    for (const hangs_mm of [nearest - 1e-6, 10, furthest + 1e-6]) expect(sectionsOf(hungAt(hangs_mm, 11, 5))[0]!.along_mm, `${hangs_mm}`).toBeCloseTo(hangs_mm, 5);
    for (const hangs_mm of [nearest + 1e-6, 11, 11.4, furthest - 1e-6, 4]) expect(hungAt(hangs_mm, 11, 5), `${hangs_mm}`).toEqual(usual);
  });

  it("holds the fibers for all of that way, their tips no more uneven than under a bind of five turns", () => {
    const hold = hungAt(9.4, 11, 5);
    const tips = fibersOf(hold).map((points) => points[0]!.x - (9.4 - W / 2));
    expect(Math.min(...tips)).toBeGreaterThanOrEqual(-EPS);
    expect(Math.max(...tips)).toBeLessThanOrEqual(0.35 * 7.25 * W + EPS);
    // The same tips, so uneven, as the same fibers under one of five.
    const five = fibersOf(holdOn(11, 5)!).map((points) => points[0]!.x - (11 - 7.25 * W));
    tips.forEach((tip, f) => expect(tip).toBeCloseTo(five[f]!, 5));
  });

  it("lies one thread higher on its way on, over the bind alone, and leaves the surface so much higher there", () => {
    const [hold, usual] = [hungAt(9.4, 11, 5), holdOn(11, 5)!];
    const sections = sectionsOf(hold);
    // On the far side of the hook, where no fiber is: the bind on the hook, the thread over that, and then the hook again.
    const far = sections.filter(({ round: r }) => r > 0.2 && r < 0.3);
    for (const { gone, along_mm, off_mm } of far) expect(off_mm, `turn ${gone}`).toBeCloseTo(BARE + (gone > hold.bindTurns && along_mm > 9.4 ? 2 : 1) * T, 6);
    expect(far.filter(({ gone, along_mm }) => gone > hold.bindTurns && along_mm > 9.4).length).toBeGreaterThan(3);
    const [high, low] = [hold, usual].map((of) => profileRadiusAt(of.wrap.over, at(10.6))) as [number, number];
    expect(high - low).toBeCloseTo(T, 9);
    // In front of the bind it is as it was.
    for (const mm of [9, 8, 6]) expect(profileRadiusAt(hold.wrap.over, at(mm))).toBeCloseTo(profileRadiusAt(usual.wrap.over, at(mm)), 9);
  });

  it("is moved into the body from its start alone, and still begins where the thread hangs", () => {
    // A body rounded off over 0.4 mm.
    const drawnAt = (station: number): number => {
      const near = Math.min(1, Math.max(0, 1 - (11 - station * ZONE) / 0.4));
      return BARE + 0.4 * Math.sqrt(1 - near * near);
    };
    const hold = hungAt(9.4, 11, 5, plain(bare), drawnAt);
    const in_mm = 11 - hold.exit_mm;
    expect(in_mm).toBeGreaterThan(0.01);
    // By half of what five turns take at the most.
    expect(in_mm).toBeLessThanOrEqual((7.25 * W) / 2);
    expect(sectionsOf(hold)[0]!.along_mm).toBeCloseTo(9.4, 5);
    expect([hold.bindTurns, hold.span.to * ZONE]).toEqual([10, expect.closeTo(hold.exit_mm, 9)]);
    expect(pacesOf(hold, -1).every((pace) => pace < -1)).toBe(true);
  });
});

describe("G6: herls that are to be a rope", () => {
  const roped = (hangs_mm: number | undefined, from_mm: number, to_mm: number): Hold | undefined => holdAt({ from: at(from_mm), to: at(to_mm) }, hook, plain(bare), thick, { count: 3, radius_mm: 0.12, along: [0, 1], shaded: false }, 7, materials, THREAD, hangs_mm, true);
  /** Where the middle of each of a bind's turns is, in millimetres into the body from its start. */
  const turnsIn = (hold: Hold, from_mm: number, onward: number): number[] => sectionsOf(hold).filter(({ gone }) => Math.abs(gone - Math.round(gone)) < 1e-4 && gone < hold.bindTurns + 1e-4).map(({ along_mm }) => onward * (along_mm - from_mm));

  it.each([
    { name: "to the front", from_mm: 9, to_mm: 5 },
    { name: "to the rear", from_mm: 4, to_mm: 8 },
  ])("a body wound $name has them bound all along it: from 4 widths behind its end where the thread hangs there or further on, and from where it hangs where that is inside, back to its start in open turns", ({ from_mm, to_mm }) => {
    const onward = Math.sign(to_mm - from_mm);
    const long_mm = 4;
    const into = (mm: number): number => from_mm + onward * mm;
    for (const [hangs, begins] of [[into(long_mm + W / 2), long_mm - 4 * W], [into(long_mm - W), long_mm - 4 * W], [into(long_mm / 2 + 0.7), long_mm / 2 + 0.7 + W / 2], [into(1.5), 1.5 + W / 2]] as const) {
      const hold = roped(hangs, from_mm, to_mm)!;
      const turns = turnsIn(hold, from_mm, onward);
      expect(turns).toHaveLength(hold.bindTurns + 1);
      // The first and the last of them, each with its outer edge where the bind begins and at the body's start.
      expect(turns[0]).toBeCloseTo(begins - W / 2, 4);
      expect(turns.at(-1)).toBeCloseTo(W / 2, 4);
      const paces = turns.slice(1).map((mm, k) => (turns[k]! - mm) / W);
      for (const pace of paces) expect(pace).toBeCloseTo(paces[0]!, 2);
      expect(Math.abs(paces[0]! - 2.5)).toBeLessThan(0.3);
      // The herls lie under all of it, and the rest of the thread goes on over it to the body's end.
      const lies = fibersOf(hold).flat().map(({ x }) => onward * (x - from_mm));
      expect(Math.min(...lies)).toBeCloseTo(0, 5);
      expect(Math.max(...lies)).toBeLessThan(begins + EPS);
      expect(Math.max(...lies)).toBeGreaterThan(begins - 0.4);
      expect(sectionsOf(hold).at(-1)!.along_mm).toBeCloseTo(to_mm - (onward * W) / 2, 4);
    }
  });

  it("are bound from the body's start as any other where the thread hangs there, in no known place, or outside the body on that side, and other fibers are not bound any further than before", () => {
    for (const hangs of [undefined, 9, 9.5]) {
      const hold = roped(hangs, 9, 5)!;
      const turns = turnsIn(hold, 9, -1);
      expect(turns[0]).toBeCloseTo(W / 2, 4);
      turns.slice(1).forEach((mm, k) => expect((mm - turns[k]!) / W).toBeCloseTo(2.5, 2));
    }
    expect(holdOn(9, 5, plain(bare), thick, BAND, materials, THREAD, 5 - W / 2)!.bindTurns).toBe(5);
  });
});

describe("G2: the held fibers", () => {
  const cases = [
    { name: "24 on the bare hook, in layers", hold: holdOn(8, 4)!, rest: BARE, count: 24, thick: FIBER },
    { name: "3 herls, in one", hold: holdOn(8, 4, plain(bare), thick, { count: 3, radius_mm: 0.12, along: [0, 1], shaded: false })!, rest: BARE, count: 3, thick: 0.12 },
    { name: "48 on a thick body", hold: holdOn(8, 4, plain(round(() => 1)), thick, { ...BAND, count: 48 })!, rest: 1, count: 48, thick: FIBER },
    { name: "one", hold: holdOn(8, 4, plain(bare), thick, { ...BAND, count: 1 })!, rest: BARE, count: 1, thick: FIBER },
  ];

  it.each(cases)("$name: straight along the armature within 45 degrees of the tier's side, outside of what they lie on, from their tips in the bind to the edge of it", ({ hold, rest, count }) => {
    const fibers = fibersOf(hold);
    expect(fibers).toHaveLength(count);
    fibers.forEach((points, f) => {
      const [cut, edge] = [points[0]!, points.at(-1)!];
      // Wound to the front, the body starts at the rear end of the bind.
      expect(cut.x).toBeGreaterThanOrEqual(hold.span.from * ZONE - EPS);
      expect(edge.x).toBeCloseTo(hold.span.to * ZONE, 5);
      expect(edge.x).toBeCloseTo(hold.exit_mm, 5);
      for (const { angle, off_mm, radius_mm } of points) {
        expect(angle).toBeCloseTo(edge.angle, 5);
        expect(Math.abs(angle + Math.PI / 2)).toBeLessThanOrEqual(Math.PI / 4 + EPS);
        expect(off_mm - radius_mm).toBeGreaterThanOrEqual(rest - EPS);
      }
      expect(hold.exits[f]! * TWO_PI - TWO_PI).toBeCloseTo(edge.angle, 5);
    });
    // Evenly to both sides of it.
    expect(fibers.reduce((sum, points) => sum + points[0]!.angle + Math.PI / 2, 0)).toBeCloseTo(0, 4);
  });

  it("no two of them end at the same place: their tips lie over the last third of the bind, and one by itself may end short of it too", () => {
    const { span } = cases[0]!.hold;
    const long_mm = (span.to - span.from) * ZONE;
    const short = fibersOf(cases[0]!.hold).map((points) => (points[0]!.x - span.from * ZONE) / long_mm);
    expect(new Set(short).size).toBe(24);
    expect(Math.max(...short)).toBeLessThanOrEqual(0.35 + EPS);
    // Spread over all of that, so no row of tips has a straight end.
    for (const part of [0, 1, 2, 3]) expect(short.filter((share) => share >= (0.35 * part) / 4 && share < (0.35 * (part + 1)) / 4).length, `quarter ${part}`).toBeGreaterThanOrEqual(1);
    // With other seeds they end elsewhere.
    const [one, other] = [7, 8].map((seed) => fibersOf(holdAt({ from: at(8), to: at(4) }, hook, plain(bare), thick, BAND, seed, materials, THREAD)!).map((points) => points[0]!.x));
    expect(one).not.toEqual(other);
  });

  it.each(cases)("$name: half as thick at the edge as they are, thinner to the cut, touching side by side there and never in each other", ({ hold, thick: radius_mm }) => {
    const ends = fibersOf(hold).map((points) => points.at(-1)!);
    for (const points of fibersOf(hold)) {
      expect(points.at(-1)!.radius_mm).toBeCloseTo(radius_mm / 2, 6);
      expect(points[0]!.radius_mm).toBeCloseTo(radius_mm / 4, 6);
      points.forEach(({ radius_mm: r }, k) => k > 0 && expect(r).toBeGreaterThan(points[k - 1]!.radius_mm));
    }
    const apart = (a: (typeof ends)[number], b: (typeof ends)[number]): number => Math.hypot(a.off_mm * Math.cos(a.angle) - b.off_mm * Math.cos(b.angle), a.off_mm * Math.sin(a.angle) - b.off_mm * Math.sin(b.angle));
    let nearest = Infinity;
    ends.forEach((a, i) => ends.slice(i + 1).forEach((b) => (nearest = Math.min(nearest, apart(a, b)))));
    if (ends.length > 1) {
      expect(nearest).toBeGreaterThanOrEqual(radius_mm - EPS);
      expect(nearest).toBeLessThan(1.05 * radius_mm);
    }
  });

  it("lie in no more layers than they need: as many side by side in the lowest as fit within 45 degrees either side", () => {
    // Middles 0.26 mm from the axis, 0.04 mm apart: a quarter of the way round has room for ten steps, so eleven.
    const lowest = fibersOf(holdOn(8, 4)!).filter((points) => points.at(-1)!.off_mm < BARE + FIBER);
    expect(lowest).toHaveLength(Math.floor((Math.PI / 2) / (2 * Math.asin(0.02 / 0.26))) + 1);
    expect(fibersOf(cases[1]!.hold).every((points) => points.at(-1)!.off_mm < BARE + 0.12)).toBe(true);
    // Those on the outside have more light than those under them.
    const { hold } = cases[0]!;
    const depths = fibersOf(hold).map((points) => ({ off_mm: points[0]!.off_mm, depth: hold.fibers.depth[points[0]!.p]! }));
    const furthest = Math.max(...depths.map(({ off_mm }) => off_mm));
    for (const { off_mm, depth } of depths) expect(depth).toBeCloseTo(off_mm > furthest - EPS ? 0.2 : 0.6, 6);
    expect(new Set(depths.map(({ depth }) => depth)).size).toBe(2);
  });

  it("have the shade the same fibers have where the body starts, a little lighter toward the cut, and herls the one of their quills", () => {
    const params: FiberWrapParams = { material: LIBRARY_FIBERS, from: at(8), to: at(4), turns: 4, profile: { type: "constant", r_mm: 0.8 }, twistFibers: true };
    const wound = fiberWrap(params, hook, bare, 7, materials);
    const hold = holdOn(8, 4, plain(bare), thick, wound.band)!;
    fibersOf(hold).forEach((points, f) => {
      const { shade, along } = hold.fibers;
      expect(shade[points.at(-1)!.p]).toBeCloseTo(wound.fibers!.barbs.shade[wound.fibers!.barbs.starts[f]!]!, 6);
      expect(along[points.at(-1)!.p]).toBeCloseTo(0.63, 6);
      expect(along[points[0]!.p]).toBeCloseTo(0.68, 6);
      expect(shade[points[0]!.p]).toBeGreaterThanOrEqual(shade[points.at(-1)!.p]!);
    });
    expect(cases[1]!.hold.fibers.shade.every((shade) => shade === 0)).toBe(true);
  });

  it("lie on the armature as it is at that side: a wire under the hook and a bunch on top do not lift them, and what goes all round does", () => {
    const high = round(() => 0.6);
    const beside: Found = { surface: high, top: high, below: high, ridge_mm: 0, flank: bare, coils: [] };
    const offAt = (hold: Hold): number => Math.min(...fibersOf(hold).map((points) => points.at(-1)!.off_mm));
    expect(offAt(holdOn(8, 4, beside)!)).toBeCloseTo(BARE + FIBER / 2, 6);
    expect(offAt(holdOn(8, 4, plain(high))!)).toBeCloseTo(0.6 + FIBER / 2, 6);
  });
});

describe("G3: where the bind lies", () => {
  /** The outline of a body rounded off over so many millimetres from 8 mm on. */
  const rounded = (thick_mm: number, over_mm: number) => (station: number): number => {
    const near = Math.min(1, Math.max(0, 1 - Math.abs(station * ZONE - 8) / over_mm));
    return BARE + (thick_mm - BARE) * Math.sqrt(1 - near * near);
  };
  const into = (hold: Hold): number => 8 - hold.exit_mm;
  /** The surface at the samples the bind raises: from the one at or before it to the one at or after it. */
  const samplesOf = ({ span }: Hold): number[] => Array.from({ length: PROFILE_SAMPLES }, (_, i) => i).filter((i) => i > span.from * last - 1 + 1e-6 && i < span.to * last + 1 - 1e-6);

  it("at the body's start where the body is thick enough there, and else as little into it as hides it", () => {
    const at0 = holdOn(8, 4)!;
    expect([into(at0), at0.span.to]).toEqual([0, at(8)]);
    const step = (7.25 * W) / 48;
    for (const [thick_mm, over_mm] of [[0.6, 0.4], [0.5, 0.4], [0.45, 0.3]] as const) {
      const drawnAt = rounded(thick_mm, over_mm);
      const hold = holdOn(8, 4, plain(bare), drawnAt)!;
      expect(into(hold)).toBeGreaterThan(0);
      expect(into(hold)).toBeLessThanOrEqual(24 * step + 1e-9);
      expect(into(hold) / step).toBeCloseTo(Math.round(into(hold) / step), 6);
      for (const i of samplesOf(hold)) expect(hold.wrap.over.radii_mm[i]).toBeLessThanOrEqual(drawnAt(i / last) + 0.005 + 1e-12);
      // A step nearer the start it would show.
      const nearer = samplesOf({ ...hold, span: { from: hold.span.from + at(step), to: hold.span.to + at(step) } });
      expect(nearer.some((i) => hold.wrap.over.radii_mm[samplesOf(hold)[3]!]! > drawnAt(i / last) + 0.005)).toBe(true);
    }
  });

  it("at the body's start all the same where the body is nowhere thick enough", () => {
    expect(into(holdOn(8, 4, plain(bare), () => 0.3)!)).toBe(0);
  });

  // The nymph's herls are a rope, bound along the whole thorax: it hides that at its own 1.17 mm, and at 1.1 all but 0.05 mm of it at its front end. Beside each other they are bound at the start alone, and both hide that.
  const THORAXES = [
    { rMax_mm: 1.1, twisted: false, shows_mm: 0.005 },
    { rMax_mm: 1.17, twisted: false, shows_mm: 0.005 },
    { rMax_mm: 1.17, twisted: true, shows_mm: 0.005 },
    { rMax_mm: 1.1, twisted: true, shows_mm: 0.05 },
  ] as const;
  it.each(["14", "16"].flatMap((size) => THORAXES.map((thorax) => ({ size, ...thorax }))))("in the nymph, size $size with a thorax of $rMax_mm mm, a rope of herls $twisted: all of the thorax's is inside it as it is drawn, or all but $shows_mm mm, and all of the abdomen's, which has no more than the tail's thread and the wire's there", ({ size, rMax_mm, twisted, shows_mm }) => {
    const steps = NYMPH.steps.map((step) => (step.id === "thorax" && step.op === "herl_wrap" ? { ...step, params: { ...step.params, twistWithThread: twisted, profile: { type: "bulb" as const, rMax_mm } } } : step));
    const geometry = buildArmature(library[NYMPH.armature.model]!, size);
    const zone_mm = geometry.tyingZone.length_mm;
    const built = stackSteps(accepted({ ...NYMPH.armature, size }, steps), geometry, materials).steps;
    const bodyOf = (id: string) => {
      const index = built.findIndex(({ step }) => step.id === id);
      const { shell, step, ties } = built[index] as Body;
      if (step.op !== "herl_wrap" && step.op !== "fiber_wrap") throw new Error("not a body");
      const { from, turns } = step.params;
      // What was there before anything of its own was tied in, and its outline and its rounded start on that.
      const found = stackSteps({ seed: NYMPH.seed, steps: steps.slice(0, index) }, geometry, materials).surface;
      const params = { ...step.params, to: shell.span.from };
      const { over } = step.op === "herl_wrap" ? herlWrap({ ...step.params, to: shell.span.from }, geometry, found, 0, materials) : fiberWrap(params as FiberWrapParams, geometry, found, 0, materials);
      const drawnAt = (i: number): number => {
        const near = Math.min(1, Math.max(0, 1 - ((from - i / last) * turns) / (0.4 * (from - shell.span.from))));
        return found.radii_mm[i]! + (over.radii_mm[i]! - found.radii_mm[i]!) * Math.sqrt(1 - near * near);
      };
      return { hold: ties!.hold!, from_mm: from * zone_mm, drawnAt };
    };
    const [thorax, abdomen] = [bodyOf("thorax"), bodyOf("abdomen")];
    for (const [{ hold, from_mm, drawnAt }, most_mm] of [[thorax, shows_mm], [abdomen, 0.005]] as const) {
      expect(hold.exit_mm).toBeLessThan(from_mm);
      for (const i of samplesOf(hold)) expect(hold.wrap.over.radii_mm[i]).toBeLessThanOrEqual(drawnAt(i) + most_mm + 1e-9);
    }
    // The abdomen's is moved in by 0.054 mm, for the turns there are one on another no more than twice.
    expect(abdomen.from_mm - abdomen.hold.exit_mm).toBeCloseTo(0.054, 3);
  });
});

describe("G4: the lead", () => {
  it("goes on from the last turn of the bind, in as many whole turns as come nearest to 8 widths, and ends with its edge at the body's end", () => {
    for (const [from_mm, to_mm] of [[8, 4], [8, 7.4], [11.5, 4.6], [2, 9]] as const) {
      const hold = holdOn(from_mm, to_mm)!;
      const sections = sectionsOf(hold);
      const onward = Math.sign(to_mm - from_mm);
      const [first, end] = [sections[0]!, sections.at(-1)!];
      expect(first.along_mm).toBeCloseTo(from_mm + (onward * W) / 2, 5);
      expect(onward > 0 ? end.edges_mm[1] : end.edges_mm[0]).toBeCloseTo(to_mm, 5);
      // Both begin and end on top.
      expect([first.z, end.z]).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
      const leads_mm = Math.abs(to_mm - from_mm) - (1.25 * hold.bindTurns + 1) * W;
      expect(hold.wrap.totalTurns - hold.bindTurns).toBe(Math.max(1, Math.round(leads_mm / (8 * W))));
      // At an even pace: the bind, and then the lead.
      for (const { gone, along_mm } of sections) {
        const [binds, leads] = [Math.min(gone, hold.bindTurns), Math.max(0, gone - hold.bindTurns)];
        expect(Math.abs(along_mm - first.along_mm)).toBeCloseTo(1.25 * W * binds + (leads_mm * leads) / (hold.wrap.totalTurns - hold.bindTurns), 4);
      }
    }
  });

  it("is one ribbon with the bind: its sections go round evenly, the standard way, each a width along the zone, and its triangles face out", () => {
    const hold = holdOn(8, 4)!;
    const { geometry: g, totalTurns } = hold.wrap;
    const sections = sectionsOf(hold);
    expect([g.segmentCount, g.vertexCount, g.indices.length]).toEqual([g.sectionCount - 1, 2 * g.sectionCount, 6 * (g.sectionCount - 1)]);
    sections.forEach(({ round: r, gone, edges_mm, normal, y, z, off_mm }, k) => {
      expect(gone).toBeCloseTo((k * totalTurns) / g.segmentCount, 4);
      expect(r - gone - Math.round(r - gone)).toBeCloseTo(0, 4);
      expect(edges_mm[1] - edges_mm[0]).toBeCloseTo(W, 5);
      expect(Math.hypot(...normal)).toBeCloseTo(1, 6);
      expect((normal[1] * y + normal[2] * z) / off_mm).toBeGreaterThan(0.6);
    });
    for (let t = 0; t < g.indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((j) => g.positions[3 * g.indices[t + i]! + j]!)) as [number[], number[], number[]];
      const [p, q] = [b.map((v, j) => v - a[j]!), c.map((v, j) => v - a[j]!)];
      const face = [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!];
      expect(face[1]! * a[1]! + face[2]! * a[2]!).toBeGreaterThan(0);
    }
  });
});

/** How far from the axis what is under the thread reaches at a place, worked out from what was put there. */
type Under = (along_mm: number, angle: number) => number;
/** A circle across the armature, its middle so far out and so far round, seen from the axis along an angle. */
const circle = (middle_mm: number, radius_mm: number, angle: number): number => {
  const aside = middle_mm * Math.sin(angle);
  return Math.cos(angle) > 0 && Math.abs(aside) < radius_mm ? middle_mm * Math.cos(angle) + Math.sqrt(radius_mm ** 2 - aside ** 2) : 0;
};

describe("pulledTight", () => {
  const PER = 96;
  const points = (tight: Float64Array) => Array.from(tight, (r, k) => [r * Math.cos((TWO_PI * k) / PER), r * Math.sin((TWO_PI * k) / PER)] as const);
  /** How much the way turns at a point, as the area of the two steps either side of it: 0 where it is straight, and less than 0 where it bends out. */
  const bend = (all: ReturnType<typeof points>, k: number): number => {
    const [a, b, c] = [all[k - 1]!, all[k]!, all[k + 1]!];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  };

  it("leaves a thread on something round where it is", () => {
    const level = new Float64Array(3 * PER + 1).fill(0.7);
    expect(pulledTight(level, PER)).toEqual(level);
  });

  it("is nowhere under what it lies on, never bends toward the outside, and is straight wherever it is in the air", () => {
    // A lump, a step up and a step down, and a narrow hollow.
    const heights = Float64Array.from({ length: 4 * PER + 1 }, (_, k) => 0.3 + (k > 60 && k < 66 ? 0.12 : 0) + (k > 150 && k < 260 ? 0.35 : 0) - (k > 200 && k < 206 ? 0.2 : 0));
    const tight = pulledTight(heights, PER);
    const all = points(tight);
    let inTheAir = 0;
    for (let k = 1; k < heights.length - 1; k++) {
      expect(tight[k]).toBeGreaterThanOrEqual(heights[k]!);
      expect(bend(all, k)).toBeGreaterThan(-1e-12);
      if (tight[k] === heights[k]) continue;
      inTheAir++;
      expect(Math.abs(bend(all, k))).toBeLessThan(1e-12);
    }
    expect(inTheAir).toBeGreaterThan(20);
    // It comes down from a step on the line that touches the round: from 0.65 to 0.3 mm, that is an angle whose cosine is 0.3 / 0.65.
    const down = Array.from({ length: PER }, (_, n) => 260 + n).find((k) => tight[k] === heights[k])!;
    expect(((down - 259) / PER) * 360).toBeGreaterThan((Math.acos(0.3 / 0.65) * 180) / Math.PI - 4);
    expect(((down - 259) / PER) * 360).toBeLessThan((Math.acos(0.3 / 0.65) * 180) / Math.PI + 4);
  });

  it("runs straight from one place to another less than half a turn on, and not to one further on", () => {
    const pins = (apart: number): Float64Array => Float64Array.from({ length: PER + 1 }, (_, k) => (k === 10 || k === 10 + apart ? 1 : 0.02));
    // Half way between two that are 120 degrees apart the line is half as far out.
    expect(pulledTight(pins(PER / 3), PER)[10 + PER / 6]).toBeCloseTo(0.5, 9);
    expect(pulledTight(pins(PER / 2 + 4), PER)[10 + PER / 4]).toBe(0.02);
  });
});

describe("G5: the thread pulled tight", () => {
  /** That no section is under what is there, and how far the sections that touch nothing are off it, with the test's own sum of what is there. */
  const standsOff = (hold: Hold, under: Under, from = 0): number[] => {
    const offs = sectionsOf(hold).filter(({ gone }) => gone >= from).map(({ along_mm, y, z, off_mm }) => off_mm - T - under(along_mm, Math.atan2(z, y)));
    expect(Math.min(...offs)).toBeGreaterThan(-2e-3);
    return offs;
  };
  /** The held fibers under the thread, their ends half a width further on. */
  const fibersUnder = (hold: Hold): Under => {
    const all = fibersOf(hold);
    return (along_mm, angle) =>
      all.reduce((high, points) => {
        const [cut, edge] = [points[0]!, points.at(-1)!];
        const share = Math.min(1, (Math.abs(along_mm - cut.x) + W / 2) / Math.abs(edge.x - cut.x));
        if ((cut.x < edge.x ? along_mm + W / 2 : -along_mm + W / 2) < (cut.x < edge.x ? cut.x : -cut.x)) return high;
        const radius_mm = cut.radius_mm + (edge.radius_mm - cut.radius_mm) * share;
        return Math.max(high, circle(cut.off_mm + (edge.off_mm - cut.off_mm) * share, radius_mm, angle - edge.angle));
      }, 0);
  };

  it("on a bare hook the lead lies on it all round, and the bind over the fibers and straight down from them on either side", () => {
    const hold = holdOn(8, 4)!;
    const under: Under = (along_mm, angle) => Math.max(BARE, fibersUnder(hold)(along_mm, angle));
    // From the turn after the bind it is on the hook.
    expect(Math.max(...standsOff(hold, under, hold.bindTurns + 1))).toBeLessThan(1e-5);
    const bind = sectionsOf(hold).filter(({ gone }) => gone > 1 && gone < 4);
    const furthest = Math.max(...bind.map(({ off_mm }) => off_mm));
    // As high as the surface it leaves there, less what the fibers are thinner by toward their tips.
    const level_mm = hold.wrap.over.radii_mm[Math.round(((hold.span.from + hold.span.to) / 2) * last)]!;
    expect(furthest).toBeLessThanOrEqual(level_mm + EPS);
    expect(furthest).toBeGreaterThan(level_mm - 0.01);
    // On the far side of the hook it lies on the hook.
    for (const { off_mm, round: r } of bind) if (r > 0.2 && r < 0.3) expect(off_mm).toBeCloseTo(BARE + T, 6);
  });

  it("goes over a wire under the hook and lies on the hook beside it, and over a bunch on top the same way", () => {
    const wired: Found = { ...plain(round(() => BARE + WIRE)), top: bare, flank: bare };
    const under: Under = (_, angle) => Math.max(BARE, circle(BARE + 0.09, 0.09, angle - Math.PI));
    const wireLead = holdOn(8, 4, wired)!;
    const offs = standsOff(wireLead, under, wireLead.bindTurns + 1);
    const lead = sectionsOf(wireLead).filter(({ gone }) => gone >= wireLead.bindTurns + 1);
    lead.forEach(({ round: r, off_mm }, k) => {
      if (Math.abs(r - 0.5) < 1e-6) expect(off_mm).toBeCloseTo(BARE + WIRE + T, 5);
      if (Math.abs(r - 0.5) > 0.25) expect(offs[k]).toBeLessThan(1e-5);
    });
    // Nor does the bind stand off on top or on the far side, where there is neither wire nor fiber under it.
    for (const { gone, round: r, off_mm } of sectionsOf(wireLead)) if (gone > 1 && gone < 4 && r > 0.05 && r < 0.3) expect(off_mm).toBeCloseTo(BARE + T, 6);
    const bunched: Found = { ...plain(round(() => 0.5)), below: bare, flank: bare };
    for (const { gone, round: r, off_mm } of sectionsOf(holdOn(8, 4, bunched)!)) {
      if (gone < 6) continue;
      if (r < 0.16 || r > 0.84) expect(off_mm).toBeCloseTo(0.5 + T, 6);
      if (Math.abs(r - 0.5) < 0.1) expect(off_mm).toBeCloseTo(BARE + T, 6);
    }
  });

  /** A coil from 3 to 6 mm on the bare hook, and how far out its wire is at a place, from its own helix. */
  const D = 0.38;
  const coiled = (from_mm: number, to_mm: number, direction: "standard" | "counter" = "standard") => {
    const coil = wireWrap({ material: LIBRARY_LEAD, from: at(from_mm), to: at(to_mm), direction }, hook, bare, 0, materials);
    const onward = Math.sign(to_mm - from_mm);
    const turns = (Math.abs(to_mm - from_mm) - D) / D;
    const under: Under = (along_mm, angle) => {
      let high = BARE;
      const share = (((direction === "standard" ? angle : -angle) / TWO_PI) % 1 + 1) % 1;
      for (let gone = share; gone <= turns; gone++) {
        const off = Math.max(0, Math.abs(along_mm - (from_mm + onward * (D / 2 + gone * D))) - W / 2);
        if (off < D / 2) high = Math.max(high, BARE + D / 2 + Math.sqrt((D / 2) ** 2 - off ** 2));
      }
      return high;
    };
    return { coil, under };
  };

  it.each([
    { name: "wound to the front", from: 2, to: 6.1, direction: "standard" as const },
    { name: "wound to the rear", from: 6.1, to: 2, direction: "standard" as const },
    { name: "wound the other way round", from: 2, to: 6.1, direction: "counter" as const },
  ])("where a coil ends, no open turn hangs in a loop: a coil $name", ({ from, to, direction }) => {
    const { coil, under } = coiled(from, to, direction);
    // How far a thread is in the air at the most when it is tight: from one crest to the next, straight past the hook without going through it.
    const straight = (2 * Math.acos(BARE / (BARE + D))) / TWO_PI;
    let loops = 0;
    for (const start of [9.6, 9.7, 9.8, 9.9, 10, 10.1, 10.2, 10.3, 10.4, 10.5]) {
      const hold = holdOn(start, 3, plain(coil.over, [coil]))!;
      const sections = sectionsOf(hold);
      const offs = standsOff(hold, under);
      const lead = sections.findIndex(({ gone }) => gone >= hold.bindTurns + 1);
      const perTurn = (sections.length - 1) / hold.wrap.totalTurns;
      let inTheAir = 0;
      for (let k = lead; k < sections.length - 1; k++) {
        inTheAir = offs[k]! > 0.01 ? inTheAir + 1 : 0;
        expect(inTheAir / perTurn).toBeLessThan(straight);
      }
      expect(Math.max(...sections.filter(({ along_mm }) => along_mm < 5.5).map(({ off_mm }) => off_mm))).toBeCloseTo(BARE + D + T, 2);
      // With the coil read as high as its crests to its very end, the turn that crosses that end stands a whole wire off the hook, half way round and more.
      const crests = holdOn(start, 3, plain(coil.over))!;
      const off = standsOff(crests, under).slice(lead);
      if (off.filter((mm) => mm > 0.9 * D).length / perTurn > 0.25) loops++;
    }
    expect(loops).toBeGreaterThanOrEqual(5);
  });

  it("a coil that something has gone over since is as high as that, all along it", () => {
    const { coil } = coiled(2, 6.1);
    const wrapped = round((mm) => (mm > 1.9 && mm < 6.2 ? BARE + D + T : BARE));
    const hold = holdOn(9.8, 3, plain(wrapped, [coil]))!;
    for (const { along_mm, off_mm } of sectionsOf(hold)) if (along_mm < 6) expect(off_mm).toBeCloseTo(BARE + D + 2 * T, 6);
  });

  it("reads nothing past its own two ends: the lead's last turn beside a bead lies on what is there and not on the bead", () => {
    // A bead right in front of 4 mm, as the sample beside the body's end has it.
    const end = 89 * SAMPLE;
    const beaded = round((mm) => (mm < end - EPS ? 1.2 : 0.6));
    const hold = holdOn(8, end, plain(beaded))!;
    const lastTurn = sectionsOf(hold).filter(({ gone }) => gone > hold.wrap.totalTurns - 1);
    for (const { off_mm } of lastTurn) expect(off_mm).toBeCloseTo(0.6 + T, 6);
    // What it leaves there is what it found, at the bead's sample and at the body's own, and one thread over it from the next one on.
    expect([88, 89, 90].map((i) => hold.wrap.over.radii_mm[i])).toEqual([1.2, 0.6, expect.closeTo(0.6 + T, 12)]);
  });
});

describe("what it leaves", () => {
  const coil = wireWrap({ material: LIBRARY_LEAD, from: at(2), to: at(6.1) }, hook, bare, 0, materials);
  const step = round((mm) => (mm > 5 && mm < 6 ? 0.7 : BARE));
  const holds: readonly { readonly name: string; readonly hold: Hold; readonly before: RadiusProfile; readonly to_mm: number }[] = [
    { name: "on the bare hook", hold: holdOn(8, 4)!, before: bare, to_mm: 4 },
    { name: "wound to the rear", hold: holdOn(3, 9)!, before: bare, to_mm: 9 },
    { name: "over the end of a coil", hold: holdOn(10, 3, plain(coil.over, [coil]))!, before: coil.over, to_mm: 3 },
    { name: "over a step", hold: holdOn(9, 3, plain(step))!, before: step, to_mm: 3 },
  ];

  it.each(holds)("$name: every place of the thread and every fiber is on it or under it, one thread over what was there along all of it, and nothing is changed at the body's end or past it", ({ hold, before, to_mm }) => {
    const { wrap, span, core } = hold;
    const { over } = wrap;
    /** How far a place is from the body's end into the body, in samples. */
    const into = (x: number): number => (Math.sign(hold.exit_mm - to_mm) * (x - to_mm)) / SAMPLE;
    const { positions, vertexCount } = wrap.geometry;
    let [most, atEnd] = [-Infinity, -Infinity];
    for (let v = 0; v < vertexCount; v++) {
      const out_mm = Math.hypot(positions[3 * v + 1]!, positions[3 * v + 2]!) - profileRadiusAt(over, positions[3 * v]! / ZONE);
      if (into(positions[3 * v]!) >= 1) most = Math.max(most, out_mm);
      else atEnd = Math.max(atEnd, out_mm);
    }
    for (const points of fibersOf(hold)) for (const { x, off_mm, radius_mm } of points) most = Math.max(most, off_mm + radius_mm - profileRadiusAt(over, x / ZONE));
    expect(most).toBeLessThan(EPS);
    // Its edge lies at the body's end, on a sample that is as it was, and that is the one thread it stands over it.
    expect(atEnd).toBeLessThan(T + EPS);
    const xs = sectionsOf(hold).flatMap(({ edges_mm }) => edges_mm);
    const [front, rear] = [Math.min(...xs) / SAMPLE, Math.max(...xs) / SAMPLE];
    over.radii_mm.forEach((radius_mm, i) => {
      expect(over.cornerRadii_mm[i]).toBe(radius_mm);
      if (i < front - 1 || i > rear + 1 || into(i * SAMPLE) <= EPS) return expect(radius_mm, `${i}`).toBe(before.radii_mm[i]);
      if (i >= front + EPS && i <= rear - EPS) expect(radius_mm, `${i}`).toBeGreaterThanOrEqual(before.radii_mm[i]! + T - 1e-12);
    });
    // Over the bind it is level, up to the samples beside its two edges.
    const inBind = Array.from(over.radii_mm).filter((_, i) => i / last > span.from && i / last < span.to);
    expect(new Set(inBind).size).toBe(1);
    // With nothing on one side alone, it is the same without what is.
    expect(hash(core)).toBe(hash(over));
  });

  it("what a body's front comes down to has the tie-in on it, and not what is tied in on one side: a wire under the hook, or a bunch on top", () => {
    for (const [high_mm, found] of [
      [BARE + WIRE, { ...plain(round(() => BARE + WIRE)), top: bare, flank: bare }],
      [0.5, { ...plain(round(() => 0.5)), below: bare, flank: bare }],
    ] as const) {
      const { wrap, core, span } = holdOn(8, 4, found)!;
      const alone = holdOn(8, 4)!;
      core.radii_mm.forEach((radius_mm, i) => {
        const at_mm = i * SAMPLE;
        expect(radius_mm).toBeLessThanOrEqual(wrap.over.radii_mm[i]!);
        if (at_mm <= 4 || at_mm > 8 + SAMPLE) expect(radius_mm).toBe(bare.radii_mm[i]);
        // Elsewhere at least as high as it is with neither, and lower than the wire or the bunch: over the bind there are fibers, and along the lead the armature and one thread, or a little more where that comes down from them.
        else expect([radius_mm >= alone.core.radii_mm[i]!, i / last > span.from || radius_mm < high_mm]).toEqual([true, true]);
      });
      // Along the lead over a wire it is but a hair more than one thread over the armature.
      const lead = Array.from(core.radii_mm).filter((_, i) => i * SAMPLE > 4 + SAMPLE && i * SAMPLE < span.from * ZONE - 1);
      expect(Math.max(...lead)).toBeLessThan(high_mm === 0.5 ? 0.5 : BARE + T + 0.03);
      // No place of the thread that is beside the armature stands out of it.
      for (const { round: r, off_mm, edges_mm } of sectionsOf(holdOn(8, 4, found)!)) {
        if (Math.abs(Math.cos(TWO_PI * r)) < 0.5 && Math.min(...edges_mm) > 4 + SAMPLE) for (const x of edges_mm) expect(off_mm).toBeLessThanOrEqual(profileRadiusAt(core, x / ZONE) + EPS);
      }
    }
  });

  it("the same number of samples from the body's end is left alone at every station it may end at", () => {
    // Between two samples and on one: a body that ends on a sample leaves that one, and the sample before a body that ends between two is its own.
    for (const to_mm of [89 * SAMPLE, 89.4 * SAMPLE]) {
      const { over } = holdOn(8, to_mm)!.wrap;
      expect([88, 89, 90].map((i) => over.radii_mm[i])).toEqual([BARE, BARE, expect.closeTo(BARE + T, 12)]);
    }
  });

  it("the surface it was given is not written to", () => {
    const kept = round(() => 0.3);
    holdOn(8, 4, plain(kept));
    expect(kept).toEqual(round(() => 0.3));
  });
});

describe("a body wound to the rear", () => {
  it("is tied in as the same body wound to the front is, the other way about", () => {
    const mirrored = ({ radii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm).reverse(), cornerRadii_mm: Float64Array.from(radii_mm).reverse() });
    const surface = round((mm) => (mm > 5 && mm < 6 ? 0.7 : BARE));
    const [front, rear] = [holdOn(9, 3, plain(surface))!, holdOn(ZONE - 9, ZONE - 3, plain(mirrored(surface)))!];
    expect([rear.bindTurns, rear.wrap.totalTurns]).toEqual([front.bindTurns, front.wrap.totalTurns]);
    expect([rear.span.from, rear.span.to, rear.exit_mm]).toEqual([expect.closeTo(1 - front.span.to, 9), expect.closeTo(1 - front.span.from, 9), expect.closeTo(ZONE - front.exit_mm, 9)]);
    Array.from(rear.wrap.over.radii_mm).reverse().forEach((radius_mm, i) => expect(radius_mm).toBeCloseTo(front.wrap.over.radii_mm[i]!, 6));
    // The thread goes round the same way, so it has the same way out from the axis turn by turn.
    const [a, b] = [sectionsOf(front), sectionsOf(rear)];
    a.forEach(({ off_mm, along_mm }, k) => expect([b[k]!.off_mm, b[k]!.along_mm]).toEqual([expect.closeTo(off_mm, 4), expect.closeTo(ZONE - along_mm, 4)]));
  });
});

describe("takesBunch", () => {
  const surface = round(() => 0.3);
  const bunch = (station: number, pointing: "front" | "rear", material = LIBRARY_FIBERS) => tieIn({ material, station, count: 8, pointing }, hook, surface, 0, withFibers({ other: { fiberLength_mm: [8, 14] } }), THREAD);
  const body = { material: LIBRARY_FIBERS, from: 0.8, to: 0.4 };

  it("is a bunch of the body's own material, tied in where it starts and pointing away from where it goes", () => {
    expect(takesBunch(body, bunch(0.8, "rear"))).toBe(true);
    expect(takesBunch(body, bunch(0.81, "rear"))).toBe(true);
    expect(takesBunch({ ...body, from: 0.4, to: 0.8 }, bunch(0.4, "front"))).toBe(true);
  });

  it("is not one of another material, one that lies the other way, or one tied in further off", () => {
    expect(takesBunch(body, bunch(0.8, "rear", "other"))).toBe(false);
    expect(takesBunch(body, bunch(0.8, "front"))).toBe(false);
    expect(takesBunch({ ...body, from: 0.4, to: 0.8 }, bunch(0.4, "rear"))).toBe(false);
    expect(takesBunch(body, bunch(0.82, "rear"))).toBe(false);
  });
});
