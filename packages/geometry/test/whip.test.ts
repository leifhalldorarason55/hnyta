/**
 * The whip_finish operation: where its turns lie, how they are wound and
 * shaped, the surface they leave, the herl they press down, the wing case's
 * legs that go back under them, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings K1 to K6
 * in the header of whip.ts and W8 in wingcase.ts, not with the package's
 * helpers. seating.test.ts has the rule that finds the turns room beside beads,
 * and golden.test.ts the fingerprints.
 *
 * Whether anything shows through the turns is asked of their triangles: `seen`
 * says how far out the thread is, where an eye outside looks straight at the
 * axis.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  DEFAULT_WHIP_TURNS,
  fibersNow,
  fiberWrap,
  MAX_WRAP_SEGMENTS,
  pressedByTurns,
  pressedUnder,
  stackSteps,
  stepSeed,
  WHIP_SECTION,
  whipFinish,
  whipPlace,
  WING_DONE,
  wingCaseAt,
  type ArmatureGeometry,
  type FiberBundle,
  type FiberSet,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
  type WhipFinishParams,
  type WhipFinishResult,
} from "../src/index";
import { floorUnder } from "../src/wingcase";
import { accepted, cross, dot, hexTube, library, LIBRARY_BEAD, LIBRARY_FIBERS, materials, norm, nymph, NYMPH_THREAD, NYMPH_FROM_TIPS, NYMPH_TO_WHIP, patterns, plasticTube, sub, vec, withBeads } from "./fixtures";

/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const THREAD = "thread_8_0_black";
/** The thread's width and thickness, and what a leg is thick. */
const W = 0.12;
const T = 0.03;
const LEG = 0.08;
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
const bare = bareRadiusProfile(hook);
const tube = buildArmature(hexTube, "10mm");
const finish = (params: WhipFinishParams, on: ArmatureGeometry = hook, under: RadiusProfile = bareRadiusProfile(on), legs_mm = 0): WhipFinishResult => whipFinish(params, on, under, 0, materials, THREAD, undefined, legs_mm);

const NYMPH = NYMPH_FROM_TIPS;
/** Which of the nymph's steps this one is, counted from 0. */
const nth = (id: string): number => NYMPH.steps.findIndex((step) => step.id === id);
const FRANCES = patterns.find(({ id }) => id === "red-frances-tube")!;

/** Beads and threads the library does not have. */
const made: MaterialLibrary = {
  ...withBeads({ sunk_2_0: { od_mm: 2, bore_mm: 0.8, boreStyle: "countersunk" }, sunk_2_5: { od_mm: 2.5, bore_mm: 0.9, boreStyle: "countersunk" }, sunk_3_5: { od_mm: 3.5, bore_mm: 1.1, boreStyle: "countersunk" }, bead_2_0: { od_mm: 2, bore_mm: 0.8 }, bead_2_5: { od_mm: 2.5, bore_mm: 0.9 }, bead_3_5: { od_mm: 3.5, bore_mm: 1.1 }, bead_4_0: { od_mm: 4, bore_mm: 1.1 }, bead_4_6: { od_mm: 4.6, bore_mm: 1.1 } }),
  wide_thread: { ...materials[THREAD]!, label: { en: "Test thread" }, flatWidth_mm: 0.2, thickness_mm: 0.05 } as MaterialLibrary[string],
};

interface Changes {
  /** Other parameters for some of the steps, by the step's id. */
  readonly params?: Readonly<Record<string, object>>;
  readonly without?: readonly string[];
  readonly then?: readonly Step[];
  readonly on?: { readonly model: string; readonly size: string };
}
/** A library pattern tied with something changed, as the schema accepts it. */
const tied = ({ params = {}, without = [], then = [], on }: Changes = {}, own = NYMPH) => {
  const steps = [...own.steps.filter(({ id }) => !without.includes(id)).map((step) => ({ ...step, params: { ...step.params, ...params[step.id] } }) as Step), ...then];
  const armature = on ?? own.armature;
  const geometry = buildArmature(library[armature.model]!, armature.size);
  return { ...stackSteps({ seed: own.seed, steps: accepted(armature, steps, made).steps }, geometry, made), zone_mm: geometry.tyingZone.length_mm };
};
/** A built whip_finish's outcome, with what it presses and holds: the last step's, or that of the step with this number. */
const finished = ({ steps }: { readonly steps: readonly StepOutcome[] }, at = steps.length - 1) => {
  const outcome = steps[at]!;
  if (outcome.status !== "built" || outcome.kind !== "whip") throw new Error(`expected a built whip_finish, got ${outcome.status}${outcome.status === "refused" ? `: ${outcome.reason}` : ""}`);
  const held = outcome.holds === undefined ? undefined : steps[outcome.holds]!;
  if (held !== undefined && (held.status !== "built" || held.kind !== "wing_case")) throw new Error("what a whip finish holds is a built wing case");
  return { ...outcome, wingCase: held?.wingCase, before: steps.slice(0, at) };
};

/** The fibers of a body as they were wound, before the turns that tie it off came over them. */
const woundAt = (steps: readonly StepOutcome[], at: number): FiberBundle => {
  const outcome = steps[at]!;
  if (outcome.status !== "built" || outcome.kind !== "shell" || !outcome.wound) throw new Error("expected a built body that is tied off");
  return outcome.wound;
};

/** Whether two buffers hold the same numbers. */
const same = (a: Float32Array, b: Float32Array): boolean => a.length === b.length && a.every((value, i) => value === b[i]);

const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
/** How far round a place is from under the hook, going up on the tier's side, over the top and down on the other: 0 to 1. The thread goes that way. */
const roundFromBelow = (y: number, z: number): number => {
  const from = Math.atan2(z, y) / (2 * Math.PI) + 0.5;
  return from >= 1 ? 0 : from;
};
const radiusOf = (surface: RadiusProfile, x: number, zone_mm = ZONE): number => {
  const at = (x / zone_mm) * 255;
  const i = Math.min(254, Math.floor(at));
  return surface.radii_mm[i]! + (surface.radii_mm[i + 1]! - surface.radii_mm[i]!) * (at - i);
};

/** The cross-sections of the turns, from the first on: how many turns are on there, and its corners from the front foot to the rear one. */
const sectionsOf = ({ geometry, turns }: WhipFinishResult) => {
  expect(geometry.vertexCount).toBe(6 * geometry.sectionCount);
  return Array.from({ length: geometry.sectionCount }, (_, k) => {
    const corners = Array.from({ length: 6 }, (__, v) => vec(geometry.positions, 6 * k + v));
    return { wound: geometry.u[6 * k]! * turns, corners, normals: corners.map((_, v) => vec(geometry.normals, 6 * k + v)), front: corners[1]![0], rear: corners[4]![0] };
  });
};

/**
 * How far from the axis the thread is where a ray from the axis goes out
 * through a place, with only its first `segments` on: the furthest triangle it
 * crosses, or -1 where it crosses none.
 */
const seen = ({ geometry: { positions: p, indices, segmentCount, vertexCount, sectionCount } }: WhipFinishResult) => {
  const [BINS, per] = [360, vertexCount / sectionCount];
  const each = indices.length / segmentCount;
  const near: number[][] = Array.from({ length: BINS }, () => []);
  for (let s = 0; s < segmentCount; s++) {
    const from = roundFromBelow(p[3 * (per * s + 1) + 1]!, p[3 * (per * s + 1) + 2]!);
    let to = roundFromBelow(p[3 * (per * (s + 1) + 1) + 1]!, p[3 * (per * (s + 1) + 1) + 2]!);
    if (to < from) to += 1;
    for (let bin = Math.floor(from * BINS) - 1; bin <= Math.floor(to * BINS) + 1; bin++) near[(bin + BINS) % BINS]!.push(s);
  }
  return (x: number, y: number, z: number, segments = segmentCount): number => {
    const off = Math.hypot(y, z);
    const [c, d] = [y / off, z / off];
    let furthest = -1;
    for (const s of near[Math.min(BINS - 1, Math.floor(roundFromBelow(y, z) * BINS))]!) {
      if (s >= segments) continue;
      for (let i = each * s; i < each * (s + 1); i += 3) {
        // Where the half plane through the axis and the place cuts the triangle's edges: along the axis, and out from it.
        const cut: [number, number][] = [];
        for (let k = 0; k < 3; k++) {
          const [a, b] = [3 * indices[i + k]!, 3 * indices[i + ((k + 1) % 3)]!];
          const [sa, sb] = [p[a + 2]! * c - p[a + 1]! * d, p[b + 2]! * c - p[b + 1]! * d];
          if (sa <= 0 === sb <= 0) continue;
          const q = sa / (sa - sb);
          const out = (p[a + 1]! + (p[b + 1]! - p[a + 1]!) * q) * c + (p[a + 2]! + (p[b + 2]! - p[a + 2]!) * q) * d;
          if (out > 0) cut.push([p[a]! + (p[b]! - p[a]!) * q, out]);
        }
        if (cut.length < 2) continue;
        const [[ax, ar], [bx, br]] = cut as [[number, number], [number, number]];
        if (x < Math.min(ax, bx) - 1e-7 || x > Math.max(ax, bx) + 1e-7) continue;
        furthest = Math.max(furthest, Math.abs(bx - ax) < 1e-9 ? Math.max(ar, br) : ar + (br - ar) * Math.min(1, Math.max(0, (x - ax) / (bx - ax))));
      }
    }
    return furthest;
  };
};

/** Nearer to a turn's edge than this, a place is taken for one beside it. */
const EDGE = 0.003;

/** How many places on some fibers stand out of the thread, with `wound` of its turns on, and how many of a long fiber's come out in front of the band. Every fiber is as thick as it is. */
const outOf = (whip: WhipFinishResult, look: ReturnType<typeof seen>, { barbs, barbules }: FiberBundle, wound: number, { every = 1, front = false } = {}) => {
  const segments = Math.floor((whip.geometry.segmentCount * wound) / whip.turns + 1e-9);
  const [from, to] = whip.band_mm;
  let through = 0;
  let inFront = 0;
  const count = (set: FiberSet, long: boolean): void => {
    for (let f = 0; f < set.fiberCount; f += long ? 1 : every) {
      for (let i = set.starts[f]!; i + 1 < set.starts[f + 1]!; i++) {
        for (const share of [0, 0.25, 0.5, 0.75]) {
          const mix = (values: ArrayLike<number>, a: number, b: number): number => values[a]! + (values[b]! - values[a]!) * share;
          const [x, y, z] = [0, 1, 2].map((axis) => mix(set.positions, 3 * i + axis, 3 * i + 3 + axis)) as [number, number, number];
          if (front && long && x < from - EPS) inFront++;
          if (x < from || x > to) continue;
          const off = Math.hypot(y, z) + mix(set.radii_mm, i, i + 1);
          const at = look(x, y, z, segments);
          if (at < 0 || off <= at + EPS) continue;
          if (off > Math.max(look(x - EDGE, y, z, segments), look(x + EDGE, y, z, segments)) + EPS) through++;
        }
      }
    }
  };
  count(barbs, true);
  count(barbules, false);
  return { through, inFront };
};

/** Everything that shows through some turns on their way round: of the legs and the case they hold, and of the herl they press. */
const showsThrough = (outcome: ReturnType<typeof finished>, moments: readonly number[], every = 1) => {
  const { whip, wingCase, presses, before } = outcome;
  const look = seen(whip);
  return moments.reduce((sum, wound) => {
    const bundles = [...(wingCase ? [wingCaseAt(wingCase, WING_DONE, { by: whip, wound }).fibers] : []), ...presses.map(({ step }) => pressedByTurns(whip, fibersNow(before, step)!, wound))];
    return sum + bundles.reduce((through, bundle) => through + outOf(whip, look, bundle, wound, { every }).through, 0);
  }, 0);
};

const whole = tied();
const own = finished(whole);

describe("K1 and K2: where the turns lie", () => {
  it("the nymph's four are 0.48 mm, right behind the bead, which its station 0.08 is under: from 2.300 to 2.780 mm, with what was moved on the outcome", () => {
    expect(own.whip.band_mm[0]).toBeCloseTo((51 / 255) * ZONE, 9);
    expect(own.whip.band_mm[1]).toBeCloseTo((51 / 255) * ZONE + 4 * W, 9);
    expect(own.whip.band_mm[1]).toBeCloseTo(2.78, 3);
    const to = 51 / 255 + (4 * W) / ZONE;
    expect(own.whip.span).toEqual({ from: 51 / 255, to: expect.closeTo(to, 12) });
    expect(own.seated).toEqual([{ field: "station", asked: 0.08, at: expect.closeTo(to, 12), against: "bead", by: "bead" }]);
  });

  it("the Red Frances's five are 0.6 mm, in front of its station, 0.027 mm from the tube's front end, and nothing is moved", () => {
    const { whip, seated } = finished(tied({}, FRANCES));
    // Station 0.07 lies between two samples of the surface, the 17th and the 18th: the turns end on the one before the first of them.
    expect(whip.band_mm[1]).toBeCloseTo((16 / 255) * 10, 9);
    expect(whip.band_mm[0]).toBeCloseTo((16 / 255) * 10 - 5 * W, 9);
    expect(whip.band_mm[0]).toBeCloseTo(0.027, 3);
    expect(seated).toBeUndefined();
  });

  it.each([
    { name: "station 0.12 of the size 14 hook", on: hook, station: 0.12, turns: 4, band: [0.828, 1.308] },
    { name: "station 1 of the size 14 hook: they end just in front of it", on: hook, station: 1, turns: 4, band: [(254 / 255) * ZONE - 0.48, (254 / 255) * ZONE] },
    { name: "station 0 of the 10 mm hex tube: there is no room in front of it, so they begin at the front end", on: tube, station: 0, turns: 5, band: [0, 0.6] },
    { name: "station 0.05 of the 10 mm hex tube: less room than they need", on: tube, station: 0.05, turns: 5, band: [0, 0.6] },
    { name: "station 0.5 of the 25 mm round tube", on: buildArmature(plasticTube, "25mm"), station: 0.5, turns: 1, band: [(126 / 255) * 25 - W, (126 / 255) * 25] },
  ])("$name", ({ on, station, turns, band }) => {
    const { band_mm, span } = finish({ station, turns }, on);
    expect(band_mm[0]).toBeCloseTo(band[0]!, 3);
    expect(band_mm[1]).toBeCloseTo(band[1]!, 3);
    expect(band_mm[1] - band_mm[0]).toBeCloseTo(turns * W, 9);
    expect([span.from, span.to]).toEqual(band_mm.map((x) => expect.closeTo(x / on.tyingZone.length_mm, 12)));
  });

  it.each([0.4, 0.37, 0.333, 0.25])("a body that ends at the same station, %s, is not under them: they lie on what is in front of it", (station) => {
    const body = fiberWrap({ material: LIBRARY_FIBERS, from: 1, to: station, turns: 6, profile: { type: "constant", r_mm: 0.8 } }, hook, bare, 0, materials).over;
    const whip = finish({ station }, hook, body);
    expect(whip.level_mm).toBeCloseTo(0.24, 9);
    expect(whip.band_mm[1]).toBeLessThan(station * ZONE);
    expect(whip.band_mm[1]).toBeGreaterThan((station - 2 / 255) * ZONE - 1e-9);
    // A body just behind that station keeps its own height.
    expect(whip.over.radii_mm[Math.ceil(station * 255)]).toBe(body.radii_mm[Math.ceil(station * 255)]);
  });

  it("a body does not move them: where a bead and a body leave no room, they lie over the body, as high as the highest of it there", () => {
    // The nymph's thorax reaches the bead. Under the band it is highest where the wing case is tied down.
    const before = own.before[nth("wingcase")]!;
    if (before.status !== "built" || before.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    let highest = 0;
    for (let i = 51; i <= Math.ceil((own.whip.band_mm[1] / ZONE) * 255); i++) highest = Math.max(highest, before.wingCase.over.radii_mm[i]!);
    expect(own.whip.level_mm).toBeLessThanOrEqual(highest + 1e-12);
    expect(own.whip.level_mm).toBeCloseTo(1.1135, 3);
  });
});

describe("K3: the turns", () => {
  it.each([1, 2, 3, 4, 6, 12])("%i of them are as many widths wide, begin and end under the hook, go toward the eye, and touch all the way", (turns) => {
    const whip = finish({ station: 0.5, turns });
    const [front, rear] = whip.band_mm;
    expect(rear - front).toBeCloseTo(turns * W, 9);
    expect([whip.turns, whip.totalTurns, whip.width_mm]).toEqual([turns, turns, W]);
    const sections = sectionsOf(whip);
    const perTurn = whip.geometry.segmentCount / turns;
    expect(Number.isInteger(perTurn)).toBe(true);
    for (const { corners } of [sections[0]!, sections.at(-1)!]) for (const [, y, z] of corners) {
      expect(y).toBeLessThan(0);
      expect(z).toBeCloseTo(0, 9);
    }
    sections.forEach(({ wound, corners, front: a, rear: b }, k) => {
      expect(wound).toBeCloseTo(k === 0 ? 0 : Math.floor((k - 1e-9) / perTurn) + (roundFromBelow(corners[2]![1], corners[2]![2]) || 1), 5);
      // It is a width wide, and in the last half of the first turn, and the first half of the last, spread to at most half as much again. Two turns do both in one place, under the hook, and are two widths wide there.
      expect(b - a).toBeGreaterThan(W - EPS);
      expect(b - a).toBeLessThan((turns < 3 ? turns : 1.5) * W + 0.08 * W + EPS);
      // The first turn begins at the band's rear edge all the way round, and the last ends at its front edge, beside the bead.
      if (wound <= 1) expect(b).toBeCloseTo(rear, 5);
      if (wound >= turns - 1) expect(a).toBeCloseTo(front, 5);
      if (k > 0) {
        expect(a).toBeLessThan(sections[k - 1]!.front + EPS);
        expect(b).toBeLessThan(sections[k - 1]!.rear + EPS);
      }
      const next = sections[k + perTurn];
      // Where it comes round again it covers the edge of the turn before, by a twelfth of its width or more, and leaves none of it bare.
      if (next) expect(next.rear - a).toBeGreaterThan(0.079 * W);
      if (next) expect(next.corners[2]!.slice(1)).toEqual(sections[k]!.corners[2]!.slice(1).map((at) => expect.closeTo((at * offAxis(next.corners[2]!)) / offAxis(sections[k]!.corners[2]!), 5)));
    });
  });

  it("each lies in front of the one before it, on every fly: the nymph's first on the roots of the legs and its last against the bead, and the Red Frances's from its body to the front of the tube", () => {
    for (const { whip } of [own, finished(tied({}, FRANCES))]) {
      const { band_mm, turns, toward } = whip;
      expect(toward).toBe("front");
      // Where each turn is on top of the hook, half way round: the middle of what it covers there.
      const sections = sectionsOf(whip);
      const middles = Array.from({ length: turns }, (_, turn) => sections.find(({ wound }) => wound >= turn + 0.5 - 1e-6)!).map(({ corners }) => (corners[2]![0] + corners[3]![0]) / 2);
      middles.forEach((x, turn) => expect(Math.abs(x - (band_mm[1] - (turn + 0.5) * W))).toBeLessThan(0.1 * W));
    }
  });

  it("those that tie something off go the other way, from the band's front edge back, and lie in the very same band", () => {
    const place = { from: 0.5, to: 0.5 + (4 * W) / ZONE };
    const [ahead, back] = (["front", "rear"] as const).map((toward) => whipFinish({ station: 0.5 }, hook, bare, 0, materials, THREAD, place, 0, bare, 1, toward)) as [WhipFinishResult, WhipFinishResult];
    expect(back.toward).toBe("rear");
    expect(back.band_mm).toEqual(ahead.band_mm);
    const [there, turned] = [sectionsOf(ahead), sectionsOf(back)];
    expect(turned).toHaveLength(there.length);
    turned.forEach(({ front, rear, wound }, k) => {
      expect(front - back.band_mm[0]).toBeCloseTo(back.band_mm[1] - there[k]!.rear, 5);
      expect(back.band_mm[1] - rear).toBeCloseTo(there[k]!.front - back.band_mm[0], 5);
      if (wound <= 1) expect(front).toBeCloseTo(back.band_mm[0], 5);
    });
  });

  it("a step that gives no number gets four", () => {
    expect(DEFAULT_WHIP_TURNS).toBe(4);
    expect(finish({ station: 0.5 })).toEqual(finish({ station: 0.5, turns: 4 }));
    expect(finish({ station: 0.5 }).turns).toBe(4);
  });
});

describe("K4: the level they lie on", () => {
  it("is one all the way round and all along, on the highest of a slope and on the legs, and each turn is a little higher than the one it covers", () => {
    // A body that goes from 0.4 to 0.9 mm over the band.
    const slope = (s: number): number => 0.4 + Math.min(1, Math.max(0, (s - 0.45) / 0.05)) * 0.5;
    const under = { radii_mm: bare.radii_mm.map((_, i) => slope(i / 255)), cornerRadii_mm: bare.radii_mm.map((_, i) => slope(i / 255)) };
    const whip = finish({ station: 0.5 }, hook, under, LEG);
    expect(whip.level_mm).toBeCloseTo(radiusOf(under, whip.band_mm[1]), 6);
    sectionsOf(whip).forEach(({ wound, corners }) => {
      const top = whip.level_mm + LEG + T * (0.75 + (0.25 * wound) / 4);
      for (const shoulder of [corners[2]!, corners[3]!]) expect(offAxis(shoulder)).toBeCloseTo(top, 5);
    });
    expect(offAxis(sectionsOf(own.whip).at(-1)!.corners[2]!)).toBeCloseTo(own.whip.level_mm + LEG + T, 5);
  });

  it("makes no room for legs over a wing case that has none", () => {
    const { whip, holds } = finished(tied({ params: { wingcase: { legsFromTips: 0 } } }));
    expect(holds).toBe(nth("wingcase"));
    expect(whip.level_mm).toBeCloseTo(own.whip.level_mm, 9);
    expect(whip.over.radii_mm[51]).toBeCloseTo(whip.level_mm + T, 6);
  });

  it("follows a hex tube's flats and goes round its corners, a thread's thickness out", () => {
    const { whip } = finished(tied({}, FRANCES));
    const last = sectionsOf(whip).filter(({ wound }) => wound >= 4);
    const across = (angle: number): number => Math.max(...last.map(({ corners }) => corners[2]![1] * Math.cos(angle) + corners[2]![2] * Math.sin(angle)));
    for (let k = 0; k < 6; k++) {
      const [flat, corner] = [across((k * Math.PI) / 3), across((k * Math.PI) / 3 + Math.PI / 6)];
      expect(flat).toBeGreaterThan(1.5 * Math.cos(Math.PI / 6) + 0.9 * T);
      expect(flat).toBeLessThan(1.5 * Math.cos(Math.PI / 6) + T + EPS);
      expect(corner).toBeGreaterThan(1.5 + 0.7 * T);
      expect(corner).toBeLessThan(1.5 + T + EPS);
    }
  });
});

describe("K5: the shape of a turn", () => {
  /** Where the nymph's last turn ends on its bead: at this sample of the surface, 0.23 mm in front of the band. */
  const ON_BEAD = 46;
  const case_ = own.before[nth("wingcase")]!;
  if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
  const under = case_.wingCase.over;

  it("its edges fall by half the thread's thickness from 0.3 of its width in, and it has a wall at each edge down to the surface that was there, but for the last turn's front one, which goes on to the bead", () => {
    const { whip } = own;
    expect(WHIP_SECTION).toBe(6);
    const under = floorUnder(own.wingCase!);
    // How steeply the last turn's face falls to its edge on the bead, beside how it would to an edge that does not go on: from where its shoulder ends up, 0.3 of the most a turn is wide in from the band's edge, which is one and a half times the thread's width and what it reaches in under the next.
    const end = sectionsOf(whip).at(-1)!;
    const shoulder_mm = 0.3 * 1.58 * W;
    const drawnOut = (offAxis(end.corners[2]!) - offAxis(end.corners[1]!)) / (whip.band_mm[0] + shoulder_mm - end.front) / (T / 2 / shoulder_mm);
    // The last turn is the highest, and its edge there lies no further out than the lowest turn's: so it falls a little more than half as steeply.
    expect(drawnOut).toBeGreaterThan(0.2);
    expect(drawnOut).toBeLessThan(0.7);
    for (const { wound, corners, normals, front: edge_mm, rear } of sectionsOf(whip)) {
      const [frontFoot, frontEdge, frontShoulder, rearShoulder, rearEdge, rearFoot] = corners as [Vec3, Vec3, Vec3, Vec3, Vec3, Vec3];
      // The last turn's front edge is there from where the turn begins, and goes there evenly in the half turn before.
      const last = wound >= 3 - 1e-6;
      const gone = Math.min(1, Math.max(0, 2 * wound - 5));
      const front = edge_mm + gone * (whip.band_mm[0] - (ON_BEAD / 255) * ZONE);
      expect(front).toBeGreaterThan(whip.band_mm[0] - EPS);
      if (last) expect(front).toBeCloseTo(whip.band_mm[0], 5);
      expect(frontShoulder[0] - front).toBeCloseTo(0.3 * (rear - front), 5);
      expect(rear - rearShoulder[0]).toBeCloseTo(0.3 * (rear - front), 5);
      for (const [edge, shoulder, foot] of [
        [frontEdge, frontShoulder, frontFoot],
        [rearEdge, rearShoulder, rearFoot],
      ] as const) {
        expect(foot[0]).toBe(edge[0]);
        if (gone > 0 && foot === frontFoot) continue;
        expect(offAxis(shoulder) - offAxis(edge)).toBeCloseTo(T / 2, 5);
        expect(offAxis(foot)).toBeCloseTo(radiusOf(under, foot[0]), 5);
      }
      // On the way there it stands as high as it has come, and its wall goes down to what lies there, or half its thickness where that is higher.
      if (gone > 0 && !last) {
        const onBead_mm = under.radii_mm[ON_BEAD]! + T / 2;
        expect(offAxis(frontEdge)).toBeCloseTo((1 - gone) * (offAxis(frontShoulder) - T / 2) + gone * onBead_mm, 4);
        expect(offAxis(frontFoot)).toBeCloseTo(Math.min(radiusOf(under, frontFoot[0]), offAxis(frontEdge) - T / 2), 4);
      }
      if (last) {
        // It ends where a quarter of its thickness or more still stands out over the bead, and lies on it there as thick as an edge is.
        expect(edge_mm).toBe(Math.fround((ON_BEAD / 255) * ZONE));
        expect(offAxis(frontFoot)).toBeCloseTo(under.radii_mm[ON_BEAD]!, 5);
        expect(offAxis(frontEdge)).toBeCloseTo(under.radii_mm[ON_BEAD]! + T / 2, 5);
      }
      // The walls face along the armature, and the face leans over from its front edge to its rear one. Where it is drawn out on to the bead it is nearly level, and leans by as much less: the light would else find a slope there that is none, and make it pale.
      const steep = 1 + (drawnOut - 1) * gone;
      expect(normals.map((n) => n[0])).toEqual([-1, -0.8 * steep, -0.3 * steep, 0.3, 0.8, 1].map((x) => expect.closeTo(x, 5)));
      normals.forEach((n, v) => {
        expect(norm(n)).toBeCloseTo(1, 6);
        const off = offAxis(corners[v]!);
        if (v > 0 && v < 5) expect((n[1] * corners[v]![1] + n[2] * corners[v]![2]) / off).toBeCloseTo(Math.sqrt(1 - n[0] * n[0]), 5);
      });
    }
  });

  it("an edge goes on to what stands up right beside the band, in front as far up it as two widths and no further out than the thread is, behind to the first of it, and no other edge goes on", () => {
    /** The bare hook, with something on it: how far out it stands at each sample from `from` to `to`, as a bead does on either side of the band. */
    const with_ = (from: number, to: number, r_mm: (sample: number) => number): RadiusProfile => {
      const radii_mm = bare.radii_mm.map((radius, i) => (i >= from && i <= to ? r_mm(i) : radius));
      return { radii_mm, cornerRadii_mm: radii_mm.slice() };
    };
    // The band begins at the 100th sample, or ends there.
    const at = 100 / 255;
    const [behind, inFront] = [{ from: at, to: at + (2 * W) / ZONE }, { from: at - (2 * W) / ZONE, to: at }];
    const wound = (surface: RadiusProfile, place = behind) => sectionsOf(whipFinish({ station: 0.5, turns: 2 }, hook, surface, 0, materials, THREAD, place, LEG));
    const beside = (sample: number): number => Math.fround((sample / 255) * ZONE);
    const [first, last] = [wound(bare, inFront)[0]!, wound(bare).at(-1)!];
    for (const { corners } of wound(bare)) for (const [foot, edge] of [[0, 1], [5, 4]] as const) expect(corners[foot]![0]).toBe(corners[edge]![0]);
    // The lowest edge of the thread, the first turn's, lies this far out, and the last turn's goes on no further out than that. What it holds is 0.32 mm out.
    const edge_mm = 0.24 + LEG + T * 0.75 - T / 2;
    for (const { name, stands, sample, edge, foot } of [
      { name: "a low step, level from there", stands: () => 0.31, sample: 99, edge: 0.31 + T / 2, foot: 0.31 },
      { name: "a high one, as a bead's rim over a bare hook", stands: () => 1.2, sample: 99, edge: edge_mm, foot: edge_mm - T / 2 },
      { name: "one that goes on up: until no more than a quarter of the thread's thickness would stand out over it", stands: (i: number) => 0.3 + 0.0082 * (99 - i), sample: 97, edge: edge_mm, foot: edge_mm - T / 2 },
      { name: "one that goes up slowly: for two widths of the thread and no more", stands: (i: number) => 0.3 + 0.001 * (99 - i), sample: 95, edge: 0.304 + T / 2, foot: 0.304 },
      { name: "one that goes down again: to its top", stands: (i: number) => 0.31 - 0.002 * Math.abs(97 - i), sample: 97, edge: 0.31 + T / 2, foot: 0.31 },
      { name: "one so low that the thread would come down on what it holds: a wall goes down to it", stands: () => 0.265, sample: 99, edge: 0.24 + LEG + T * 0.75 - ((T / 2) * (ZONE / 255 + 0.6 * W)) / (0.6 * W), foot: 0.265 },
    ]) {
      const end = wound(with_(80, 99, stands)).at(-1)!;
      expect([end.corners[0]![0], end.corners[1]![0]], name).toEqual([beside(sample), beside(sample)]);
      expect(offAxis(end.corners[1]!), name).toBeCloseTo(edge, 5);
      expect(offAxis(end.corners[0]!), name).toBeCloseTo(foot, 5);
      expect(end.corners.slice(2)).toEqual(last.corners.slice(2));
      // It leans as steeply as it falls from the last turn's shoulder, which is the highest and 0.3 of the two turns behind the band's edge at the furthest: as far as any edge does where it falls as steeply as one or more so, and less where it is drawn out.
      const steep = Math.min(1, ((0.24 + LEG + T - edge) * 0.6 * W) / ((at * ZONE - beside(sample) + 0.6 * W) * (T / 2)));
      expect(end.normals.map((n) => n[0]), name).toEqual([-1, -0.8 * steep, -0.3 * steep, 0.3, 0.8, 1].map((x) => expect.closeTo(x, 5)));
    }
    // Behind the band it goes to the next sample, however much further up there is to go.
    for (const { stands_mm, edge } of [{ stands_mm: 0.31, edge: 0.31 + T / 2 }, { stands_mm: 0.32, edge: edge_mm }]) {
      const start = wound(with_(101, 120, (i) => stands_mm + 0.001 * (i - 101)), inFront)[0]!;
      expect([start.corners[4]![0], start.corners[5]![0]]).toEqual([beside(101), beside(101)]);
      expect(offAxis(start.corners[4]!)).toBeCloseTo(edge, 5);
      expect(start.corners.slice(0, 4)).toEqual(first.corners.slice(0, 4));
      // The first turn's shoulder is the lowest, and its face falls from there, less steeply than to any edge.
      const steep = ((0.24 + LEG + T * 0.75 - edge) * 0.6 * W) / ((ZONE / 255 + 0.6 * W) * (T / 2));
      expect(steep).toBeLessThan(1);
      expect(start.normals.map((n) => n[0])).toEqual([-1, -0.8, -0.3, 0.3 * steep, 0.8 * steep, 1].map((x) => expect.closeTo(x, 5)));
    }
  });

  it("nothing is seen between the nymph's last turn and its bead, and there is no ledge: it lies on the bead from its rim on, no more than its own thickness out, and no fiber stands in front of it", () => {
    const bead = own.before[0]!;
    if (bead.status !== "built" || bead.kind !== "bead") throw new Error("the nymph begins with its bead");
    const [front, rear] = own.whip.band_mm;
    // The rim is 0.013 mm in front of the turns, and the lead was seen between them.
    const rim_mm = bead.bead.span.to * ZONE;
    expect(front - rim_mm).toBeCloseTo(0.0128, 3);
    const look = seen(own.whip);
    const ends_mm = (ON_BEAD / 255) * ZONE;
    for (let k = 0; k < 40; k++) {
      const [y, z] = [Math.cos(0.1 + (k * Math.PI) / 20), Math.sin(0.1 + (k * Math.PI) / 20)];
      for (let x = ends_mm + 0.001; x < rim_mm; x += 0.02) {
        const out_mm = look(x, y, z) - radiusOf(under, x);
        expect(out_mm).toBeGreaterThan(T / 4);
        // A bead is higher than what the turns lie on further up, and lower at its rim, where the thread goes over from the one to the other.
        if (x < ends_mm + W / 2) expect(out_mm).toBeLessThan(2 * T);
      }
    }
    // What is seen of the thread is 0.705 mm long, 0.252 of the bead's width.
    expect(rear - ends_mm).toBeCloseTo(0.705, 3);
    const fuzz = [wingCaseAt(own.wingCase!, WING_DONE, { by: own.whip, wound: 4 }).fibers.barbules, own.presses[0]!.fibers.barbules];
    for (const { positions } of fuzz) expect(positions.reduce((least, at, v) => (v % 3 === 0 ? Math.min(least, at) : least), Infinity)).toBeGreaterThan(front - EPS);
  });

  it("over a wing case the walls go on in to what lies lower there under the hook, where the case has no fibers: so one does not see in between the turns and the ones that tie it down", () => {
    const { whip, wingCase } = own;
    const collar = wingCase!.wrap.geometry;
    /** How far out the nearest of some turns' outer faces is under the hook, there where the turns of the band are. */
    const lowest = Array.from({ length: collar.vertexCount }, (_, v) => vec(collar.positions, v)).filter(([, y, z]) => y < 0 && Math.abs(z) < 0.05).reduce((least, at) => Math.min(least, offAxis(at)), Infinity);
    expect(lowest).toBeLessThan(whip.level_mm - 0.05);
    // The first three turns' front walls, as the winding comes by under the hook.
    const walls = sectionsOf(whip).filter(({ wound }) => wound > 0.5 && wound < 2.5);
    for (const { corners } of walls) expect(offAxis(corners[0]!)).toBeLessThan(lowest);
    // Without the case's floor they end on the surface it leaves, which is above that.
    const place = { from: whip.span.from, to: whip.span.to };
    const short = whipFinish({ station: whip.span.to, turns: 4 }, hook, under, 0, materials, NYMPH_THREAD, place, 2 * wingCase!.motion.fiber_mm);
    expect(Math.max(...sectionsOf(short).filter(({ wound }) => wound > 0.5 && wound < 2.5).map(({ corners }) => offAxis(corners[0]!)))).toBeGreaterThan(lowest + 0.05);
    // Nothing else of the turns differs.
    expect(short.over).toEqual(whip.over);
    sectionsOf(short).forEach(({ corners }, k) => expect(corners.slice(1, 5)).toEqual(sectionsOf(whip)[k]!.corners.slice(1, 5)));
  });

  it("over a body that is tied off in a notch, with no wing case between, the walls go in to the turns that tie it off, which lie lower than the body's outline that is kept over them", () => {
    const { whip, before } = finished(tied({ without: ["wingcase_tiein", "wingcase"] }));
    const body = before[nth("thorax") - 1]!;
    if (body.status !== "built" || body.kind !== "shell" || !body.ties?.off) throw new Error("the nymph's thorax is tied off");
    const { wrap, past, over: kept } = body.ties.off;
    expect(past).toBe(false);
    const look = seen(wrap);
    // The first two and a half turns' front walls, where the turns that tie the body off lie under them. While those walls ended on the outline, the first turn was a hoop in the air, up to 0.197 mm over them.
    const walls = sectionsOf(whip).filter(({ wound, front }) => wound < 2.5 && front > wrap.band_mm[0] + 0.01 && front < wrap.band_mm[1] - 0.01);
    expect(walls.length).toBeGreaterThan(20);
    let clear_mm = 0;
    for (const { corners } of walls) {
      const [x, y, z] = corners[0]!;
      expect(offAxis([x, y, z]) - look(x, y, z)).toBeLessThan(T + 0.01);
      clear_mm = Math.max(clear_mm, radiusOf(kept, x) - look(x, y, z));
    }
    expect(clear_mm).toBeGreaterThan(0.1);
    // Only the walls' feet are lower for it: the turns lie on the body, as they did.
    const place = { from: whip.span.from, to: whip.span.to };
    const short = whipFinish({ station: whip.span.to, turns: 4 }, hook, kept, 0, materials, NYMPH_THREAD, place);
    expect(short.over).toEqual(whip.over);
    sectionsOf(short).forEach(({ corners }, k) => expect(corners.slice(1, 5)).toEqual(sectionsOf(whip)[k]!.corners.slice(1, 5)));
  });

  it("no piece of a wall is a slanted sheet: each faces nearly the way its foot looks, also where the front edge goes on to the bead", () => {
    // Where the edge went on to the bead all at once, one piece of the wall stood across the groove there, 44 degrees off, and shone nearly white from below.
    for (const { geometry } of [own.whip, finished(tied({}, NYMPH_TO_WHIP)).whip]) {
      const { indices, positions, normals, segmentCount } = geometry;
      for (let k = 0; k < indices.length / 3; k++) {
        const corners = [0, 1, 2].map((c) => indices[3 * k + c]!);
        const across = corners.map((v) => v % WHIP_SECTION);
        const front = across.every((v) => v < 2);
        if (!(front || across.every((v) => v > 3)) || corners.some((v) => v >= WHIP_SECTION * (segmentCount + 1))) continue;
        const [a, b, c] = corners.map((v) => vec(positions, v)) as [Vec3, Vec3, Vec3];
        const face = cross(sub(b, a), sub(c, a));
        if (norm(face) < 1e-9) continue;
        // Its foot looks straight along the armature. Its edge has the normal of the face that begins there.
        for (const v of corners.filter((_, c) => across[c] === 0 || across[c] === 5)) expect(dot(face, vec(normals, v)) / norm(face)).toBeGreaterThan(0.94);
      }
    }
  });

  it.each(["sunk_2_0", "sunk_2_5", "sunk_3_5"])("where the bead is smaller or larger, %s, the thread that goes on to it still lies over what the band holds, from the band's front edge on", (material) => {
    const { whip } = finished(tied({ params: { bead: { material } } }));
    const look = seen(whip);
    expect(sectionsOf(whip).at(-1)!.front).toBeLessThan(whip.band_mm[0] - W);
    for (let k = 0; k < 24; k++) for (const past_mm of [0.0005, 0.01, 0.03]) expect(look(whip.band_mm[0] + past_mm, Math.cos(k + 0.1), Math.sin(k + 0.1))).toBeGreaterThan(whip.level_mm + LEG);
  });

  it.each([
    { name: "on the hook", on: hook, turns: 4 },
    { name: "on the hex tube", on: tube, turns: 5 },
    { name: "one turn", on: hook, turns: 1 },
  ])("every triangle faces out: $name", ({ on, turns }) => {
    const { geometry } = finish({ station: 0.5, turns }, on, undefined, LEG);
    const { indices, positions, normals, vertexCount, segmentCount } = geometry;
    expect(indices).toHaveLength(3 * 10 * segmentCount);
    expect(Math.max(...indices)).toBe(vertexCount - 1);
    for (const values of [positions, normals]) expect(values.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [vec(positions, indices[i]!), vec(positions, indices[i + 1]!), vec(positions, indices[i + 2]!)];
      const [e, f] = [sub(b, a), sub(c, a)];
      const facing: Vec3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      // Round a sharp corner of the tube a wall's foot stays on one line, so a triangle with two corners on it has no width, or is seen edge on from in front.
      const onFoot = on === tube && [0, 1, 2].filter((k) => [0, 5].includes(indices[i + k]! % 6)).length === 2;
      if (!onFoot) expect(norm(facing)).toBeGreaterThan(1e-9);
      for (let k = 0; k < 3; k++) {
        const n = vec(normals, indices[i + k]!);
        expect(facing[0] * n[0] + facing[1] * n[1] + facing[2] * n[2]).toBeGreaterThan(onFoot ? -1e-9 : 0);
      }
    }
  });

  it.each([1, 2, 3, 4, 6, 12])("looked at from outside, %i turns are closed from edge to edge, and nowhere as low as the legs' tops", (turns) => {
    for (const on of [hook, tube]) {
      const whip = finish({ station: 0.5, turns }, on, undefined, LEG);
      const look = seen(whip);
      const [front, rear] = whip.band_mm;
      const flat = on === tube ? Math.cos(Math.PI / 6) : 1;
      let least = Infinity;
      for (let i = 0; i < 12 * turns; i++) {
        const x = front + ((i + 0.5) / (12 * turns)) * (rear - front);
        for (let k = 0; k < 48; k++) {
          const angle = ((k + 0.37) / 48) * 2 * Math.PI;
          const [y, z] = [Math.cos(angle), Math.sin(angle)];
          // On a hexagon the flats lie nearer the axis than its corners do.
          const toFlat = flat === 1 ? 1 : flat / Math.cos(((angle + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6);
          least = Math.min(least, look(x, y, z) - whip.level_mm * toFlat - LEG);
        }
      }
      expect(least).toBeGreaterThan(-EPS);
      expect(least).toBeLessThan(T);
    }
  });
});

describe("K6: what they leave", () => {
  it("the last turn's height over the band, to the first sample at or past each edge, what the last turn leaves where that goes on over the bead, and elsewhere what was there", () => {
    const case_ = own.before[nth("wingcase")]!;
    if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    const [under, over] = [case_.wingCase.over, own.whip.over];
    for (let i = 0; i <= 255; i++) {
      if (i >= 46 && i < 51) continue;
      const covered = i >= 51 && i <= Math.ceil((own.whip.band_mm[1] / ZONE) * 255);
      expect(over.radii_mm[i]).toBe(covered ? over.radii_mm[51] : under.radii_mm[i]);
      expect(over.cornerRadii_mm[i]).toBe(covered ? over.cornerRadii_mm[51] : under.cornerRadii_mm[i]);
    }
    expect(over.radii_mm[51]).toBeCloseTo(own.whip.level_mm + LEG + T, 6);
    expect(over.radii_mm[51]).toBeCloseTo(1.2235, 3);
    // In front of the band no triangle of the last turn stands out over it. It is as high as that turn is where it ends, and the turn begins half as wide again and a sixteenth of the thread's thickness lower: so somewhere round the hook it is that much under it, 0.0091 mm, and nowhere more.
    const look = seen(own.whip);
    for (let i = 46; i < 51; i++) {
      const out_mm = [0.1, 1.1, 2.1, 3.1, 4.1, 5.1].map((angle) => over.radii_mm[i]! - look((i / 255) * ZONE + 1e-6, Math.cos(angle), Math.sin(angle)));
      expect(Math.min(...out_mm)).toBeGreaterThan(-EPS);
      expect(Math.max(...out_mm)).toBeLessThan(0.31 * T);
      expect(Math.min(...out_mm)).toBeLessThan(0.1 * T);
    }
    expect(whole.surface).toBe(over);
  });

  it("on a hex tube it is the tube's own hexagon, rounded by a thread's thickness", () => {
    const { over } = finish({ station: 0.5 }, tube);
    expect(over.radii_mm[120]).toBeCloseTo(1.5 + T, 9);
    expect(over.cornerRadii_mm[120]).toBeCloseTo(T, 9);
  });

  it("the thread it is wound with is the thread in hand after it", () => {
    const then: Step[] = [
      { id: "red", op: "whip_finish", params: { station: 0.9, turns: 2, material: "thread_8_0_red" } },
      { id: "after", op: "whip_finish", params: { station: 0.7, turns: 2 } },
    ];
    const both = tied({ then });
    expect([0, 1, 2].map((more) => finished(both, nth("whip") + more).whip.material)).toEqual([NYMPH_THREAD, "thread_8_0_red", "thread_8_0_red"]);
  });
});

describe("what goes down beside them", () => {
  it("of the nymph's thorax next to nothing: the turns that tie it off have pressed it there already, and what the wing case pressed stays where that put it", () => {
    expect(own.presses.map(({ step }) => step)).toEqual([nth("thorax")]);
    const [before, after] = [fibersNow(own.before, nth("thorax"))!, own.presses[0]!.fibers];
    const case_ = own.before[nth("wingcase")]!;
    if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    expect(before).toBe(case_.presses[0]!.fibers);
    expect(same(after.barbules.positions, pressedByTurns(own.whip, before, 4).barbules.positions)).toBe(true);
    const [front] = own.whip.band_mm;
    let moved = 0;
    for (let p = 0; p < before.barbules.pointCount; p++) if (after.barbules.positions[3 * p + 1] !== before.barbules.positions[3 * p + 1] && before.barbules.positions[3 * p]! > front + EPS) moved++;
    expect(moved).toBeLessThan(5);
  });

  it("of a thorax that no turns of its own hold: a few barbules, and nothing further than 0.4 mm from the band. What stood up against the bead goes in behind the thread, and what the wing case pressed stays where that put it", () => {
    const case_ = own.before[nth("wingcase")]!;
    if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    const before = pressedUnder(case_.wingCase, woundAt(own.before, nth("thorax")), WING_DONE);
    const after = pressedByTurns(own.whip, before, 4);
    const [front, rear] = own.whip.band_mm;
    let [moved, tucked, against] = [0, 0, 0];
    for (const which of ["barbs", "barbules"] as const) {
      expect({ ...after[which], positions: 0 }).toEqual({ ...before[which], positions: 0 });
      for (let p = 0; p < before[which].pointCount; p++) {
        const [a, b] = [vec(before[which].positions, p), vec(after[which].positions, p)];
        if (Math.abs(a[0] - front) < EPS) against++;
        if (norm(sub(a, b)) === 0) continue;
        // The barbules against the bead stand just where the band begins, and go back by no more than their own thickness.
        if (Math.abs(a[0] - front) < EPS && b[0] - a[0] > 0) {
          tucked++;
          expect(b[0] - a[0]).toBeLessThan(before[which].radii_mm[p]! + EPS);
        } else moved++;
        expect(offAxis(b)).toBeLessThan(offAxis(a) + EPS);
        expect(a[0]).toBeGreaterThan(front - 0.4);
        expect(a[0]).toBeLessThan(rear + 0.4);
      }
    }
    expect(moved).toBeGreaterThan(10);
    expect(moved).toBeLessThan(200);
    // Where the band begins stand 73 points of barbules, and every one of them goes in behind it. The other three points there are the ends of the three quills, which stay.
    expect([tucked, against]).toEqual([73, 76]);
  });

  it("herl right under them, with no wing case between: down to what they lie on, and beside them no higher than twice as far out as it is beside", () => {
    const { whip, presses, before } = finished(tied({ without: ["wingcase_tiein", "wingcase"] }));
    expect(presses.map(({ step }) => step)).toEqual([nth("thorax") - 1]);
    const [front, rear] = whip.band_mm;
    // As it was wound: with its own tie-off, which is under these turns, none of it stands so high there.
    const wound = woundAt(before, nth("thorax") - 1);
    const { barbs, barbules } = pressedByTurns(whip, wound, whip.turns);
    let high = 0;
    for (const [set, own_mm] of [[barbs, 1], [barbules, 0]] as const) {
      for (let f = 0; f < set.fiberCount; f++) {
        for (let p = set.starts[f]!; p < set.starts[f + 1]!; p++) {
          const at = vec(set.positions, p);
          const beside = Math.max(0, front - at[0], at[0] - rear);
          if (beside < 0.4) expect(offAxis(at) + own_mm * set.radii_mm[p]!).toBeLessThan(whip.level_mm + 2 * beside + 1e-5);
        }
        // What is rooted behind the front edge does not come out in front of it: there is the bead.
        if (!own_mm && vec(set.positions, set.starts[f]!)[0] >= front) for (let p = set.starts[f]!; p < set.starts[f + 1]!; p++) expect(set.positions[3 * p]!).toBeGreaterThan(front - EPS);
      }
    }
    for (let p = 0; p < wound.barbules.pointCount; p++) {
      const at = vec(wound.barbules.positions, p);
      if (at[0] > front && at[0] < rear && offAxis(at) > whip.level_mm + 0.1) high++;
    }
    expect(high).toBeGreaterThan(100);
  });

  it("goes down as the thread comes to it, and stays down: with nothing wound it is the very herl it was given, and with all of it the outcome's own", () => {
    const { whip, presses, before } = finished(tied({ without: ["wingcase_tiein", "wingcase"] }));
    const tiedOff = fibersNow(before, nth("thorax") - 1)!;
    expect(pressedByTurns(whip, tiedOff, 0)).toBe(tiedOff);
    expect(same(pressedByTurns(whip, tiedOff, whip.turns).barbules.positions, presses[0]!.fibers.barbules.positions)).toBe(true);
    const herl = woundAt(before, nth("thorax") - 1);
    expect(pressedByTurns(whip, herl, 0)).toBe(herl);
    const at = (wound: number) => pressedByTurns(whip, herl, wound).barbules.positions;
    const [quarter, all] = [at(0.25), at(4)];
    let down = 0;
    for (let f = 0; f < herl.barbules.fiberCount; f++) {
      const root = herl.barbules.starts[f]!;
      const passes = Math.min(...[0, 1, 2].map((k) => roundFromBelow(herl.barbules.positions[3 * (root + k) + 1]!, herl.barbules.positions[3 * (root + k) + 2]!)));
      for (let p = 3 * root; p < 3 * herl.barbules.starts[f + 1]!; p++) {
        // A quarter turn on, the thread is at the tier's side of the hook. What is on the other side is still as it was.
        if (passes > 0.5) expect(quarter[p]).toBe(herl.barbules.positions[p]);
        if (passes < 0.2 && herl.barbules.positions[p] !== all[p] && herl.barbules.positions[p] !== quarter[p]) down++;
      }
    }
    expect(down).toBeGreaterThan(20);
    // A body the turns are nowhere near is not touched at all.
    expect(pressedByTurns({ ...whip, band_mm: [9, 9.48] }, herl, 4)).toBe(herl);
  });

  it.each<{ readonly name: string; readonly outcome: ReturnType<typeof finished>; readonly of: "herl" | "case"; readonly upTo?: number }>([
    { name: "herl, four turns", outcome: finished(tied({ without: ["wingcase_tiein", "wingcase"] })), of: "herl" },
    { name: "the flue of a wing case folded from tips, four turns", outcome: own, of: "case" },
    { name: "the same, nine turns", outcome: finished(tied({ params: { whip: { turns: 9 } } })), of: "case" },
    // Its legs lie so low that the first turn is all that comes over any of their flue, but where many turns go on past the case's own.
    { name: "the flue of one folded from butts, twelve turns", outcome: finished(tied({ params: { whip: { turns: 12 } } }, NYMPH_TO_WHIP)), of: "case", upTo: 0.6 },
  ])("what stands in front of the turns that are on goes down further with each turn that follows, and is not down before: $name", ({ outcome, of, upTo = 6 }) => {
    const { whip, wingCase, before, presses } = outcome;
    const at = (wound: number) => (of === "case" ? wingCaseAt(wingCase!, WING_DONE, { by: whip, wound }).fibers : pressedByTurns(whip, woundAt(before, presses[0]!.step), wound)).barbules;
    const sections = sectionsOf(whip);
    const each = whip.geometry.segmentCount / whip.turns;
    /** Where the front edge of the turns is that are on when `turns` whole ones are, there where the thread has gone so far round. */
    const edgeAt = (turns: number, round: number): number => sections[Math.round((turns - 1 + round) * each)]!.front;
    const over = ({ positions }: FiberSet, p: number): number => offAxis(vec(positions, p)) - whip.level_mm;
    for (const wound of [0.6, 1, 2, 3, 4, 5, 6].filter((each) => each < whip.turns - 1 && each <= upTo)) {
      const [now, next] = [at(wound), at(wound + 1)];
      let [highest_mm, falls, cut_mm] = [-Infinity, 0, -Infinity];
      for (let f = 0; f < now.fiberCount; f++) {
        let [last_mm, there] = [0, 0];
        for (let p = now.starts[f]!; p < now.starts[f + 1]!; p++) {
          const [x, y, z] = vec(now.positions, p);
          const round = roundFromBelow(y, z);
          const beside = edgeAt(Math.ceil(wound), round) - x;
          const here_mm = over(now, p);
          // On the last of the way round the next turn is not far off, and at the first of it that one is there.
          if (round > 0.45 && round < 0.95) {
            // Where a barbule goes in under the turns, a straight piece of it is no higher at their edge than the thread is there.
            if (p > now.starts[f]! && there > 0 && beside < 0) cut_mm = Math.max(cut_mm, here_mm + ((last_mm - here_mm) * beside) / (beside - there));
            if (beside > W / 2 && x > whip.band_mm[0]) {
              // The nearer to the turns, the lower.
              if (wound >= 1) expect(here_mm).toBeLessThan(2 * beside + EPS);
              highest_mm = Math.max(highest_mm, here_mm);
              if (over(next, p) < here_mm - 0.02) falls++;
            }
          }
          [last_mm, there] = [here_mm, beside];
        }
      }
      expect(highest_mm, `the highest in front with ${wound} on`).toBeGreaterThan(0.09);
      expect(falls, `how many the turn after ${wound} takes down`).toBeGreaterThan(10);
      // The thread is half as thick at its edge. On the first way round it has not come there yet.
      if (wound >= 1) expect(cut_mm).toBeLessThan(T / 2);
    }
  });
});

describe("a whip finish over the middle of a body", () => {
  const { whip, presses, before } = finished(tied({ params: { whip: { station: 0.7 } } }));
  const wound = fibersNow(before, nth("abdomen"))!;
  const [front, rear] = whip.band_mm;

  it("presses the fibers in front of its turns too, as those behind them", () => {
    expect(presses.map(({ step }) => step)).toEqual([nth("abdomen")]);
    const { barbs, barbules } = presses[0]!.fibers;
    const pressed = [0, 0];
    for (const [now, was] of [[barbs, wound.barbs], [barbules, wound.barbules]] as const) {
      for (let p = 0; p < now.pointCount; p++) {
        const at = vec(now.positions, p);
        const beside = Math.max(front - at[0], at[0] - rear);
        if (beside <= 0 || beside > 0.38) continue;
        // Never higher than twice as far out as it is beside, or than it was.
        expect(offAxis(at) + now.radii_mm[p]!).toBeLessThan(whip.level_mm + 2 * beside + 1e-5);
        if (offAxis(vec(was.positions, p)) - offAxis(at) > 0.01) pressed[at[0] < front ? 0 : 1]!++;
      }
    }
    // Which of them lie so near is chance: 10 in front and 4 behind.
    expect(Math.min(...pressed), String(pressed)).toBeGreaterThan(2);
  });

  it("brings a barbule that comes in from beside the turns to the edge it comes in at, and to no other", () => {
    const { barbules } = presses[0]!.fibers;
    const brought = [0, 0];
    for (let f = 0; f < barbules.fiberCount; f++) {
      for (let p = barbules.starts[f]!; p < barbules.starts[f + 1]!; p++) {
        const [was, now] = [wound.barbules.positions[3 * p]!, barbules.positions[3 * p]!];
        if (was === now) continue;
        const beside = [p - 1, p + 1].filter((q) => q >= barbules.starts[f]! && q < barbules.starts[f + 1]!).map((q) => wound.barbules.positions[3 * q]!);
        // A barbule that stands behind the front edge is held at it by its whole length, and then goes back by its own thickness.
        if (Math.abs(now - front) < 0.02) {
          expect(beside.some((x) => x < front) || was < front + barbules.radii_mm[p]!).toBe(true);
          brought[0]!++;
        } else {
          expect(now).toBeCloseTo(rear, 5);
          expect(beside.some((x) => x > rear)).toBe(true);
          brought[1]!++;
        }
      }
    }
    expect(Math.min(...brought)).toBeGreaterThan(5);
  });

  it("brings one that lies over the one turn that is on, from the one side to the other, to the edge on its root's side: there it stays as the turns after that come on", () => {
    const high_mm = whip.level_mm + 0.1;
    /** Where the middle of a barbule of three points is with one turn on, half way round. */
    const middle = (...xs: readonly number[]) => {
      const flue = { ...wound.barbules, fiberCount: 1, pointCount: 3, starts: Uint32Array.of(0, 3), radii_mm: Float32Array.of(0.01, 0.01, 0.01), positions: Float32Array.from(xs.flatMap((x) => [x, 0, high_mm])) };
      return pressedByTurns(whip, { barbs: { ...wound.barbs, fiberCount: 0 }, barbules: flue }, 1).barbules.positions[3]!;
    };
    const ahead = rear - W - 0.05;
    expect(middle(rear + 0.05, rear - 0.06, ahead)).toBeCloseTo(rear, 5);
    expect(middle(ahead, rear - 0.06, rear + 0.05)).toBeLessThan(rear - 0.9 * W);
  });

  it("presses a long fiber point by point, as the thread comes over each: half a turn on, what is on the far side of the hook is as it was", () => {
    // The herl of the thorax, whose strands go round under the turns: the thread sinks into them.
    // The rule is the one in the title, and it is asked with the turns at eight stations along the thorax. How many points
    // it is asked of is a figure of this fly and of where its herl lies: at a station by itself as few as 3 have gone down
    // half a turn on and as few as 8 are still, so the count is taken over all eight, where it is 37 and 95. Further back
    // the first turn, at the rear of the band, has no herl on the tier's side to come over.
    let [down, still] = [0, 0];
    for (const station of [0.29, 0.3, 0.31, 0.32, 0.33, 0.34, 0.35, 0.36]) {
      const over = finished(tied({ without: ["bead", "wingcase_tiein", "wingcase"], params: { whip: { station } } }));
      const [herl, done] = [fibersNow(over.before, nth("thorax") - 2)!.barbs, over.presses[0]!.fibers.barbs];
      const half = pressedByTurns(over.whip, fibersNow(over.before, nth("thorax") - 2)!, 0.5).barbs;
      let [downHere, stillHere] = [0, 0];
      for (let p = 0; p < herl.pointCount; p++) {
        const [was, now] = [vec(herl.positions, p), vec(half.positions, p)];
        if (norm(sub(was, vec(done.positions, p))) === 0) continue;
        const round = roundFromBelow(was[1], was[2]);
        if (round > 0.66) {
          expect(now, `station ${station}`).toEqual(was);
          stillHere++;
        } else if (round < 0.45 && offAxis(was) - offAxis(now) > 0) downHere++;
      }
      expect(Math.min(downHere, stillHere), `station ${station}: ${downHere} ${stillHere}`).toBeGreaterThan(0);
      down += downHere;
      still += stillHere;
    }
    expect(Math.min(down, still), `${down} ${still}`).toBeGreaterThan(30);
  });
});

describe("two whip finishes beside each other", () => {
  it("the second presses the herl as the first left it, and that is how it is from then on", () => {
    const both = tied({ then: [{ id: "again", op: "whip_finish", params: { station: 0.29, turns: 6 } }] });
    const [first, second] = [finished(both, nth("whip")), finished(both, nth("whip") + 1)];
    const [left, now] = [first.presses, second.presses].map((presses) => presses.find(({ step }) => step === nth("thorax"))!.fibers) as [FiberBundle, FiberBundle];
    const same = (a: FiberBundle, b: FiberBundle) => (["barbs", "barbules"] as const).every((which) => Buffer.from(a[which].positions.buffer).equals(Buffer.from(b[which].positions.buffer)));
    expect(same(now, pressedByTurns(second.whip, left, 6))).toBe(true);
    // From the herl as it was before the first, it would be another.
    expect(same(now, pressedByTurns(second.whip, fibersNow(first.before, nth("thorax"))!, 6))).toBe(false);
    expect(fibersNow(both.steps, nth("thorax"))).toBe(now);
  });
});

describe("W8: the legs under them", () => {
  /** The nymph with a longer abdomen: its thorax starts at station 0.4, is 1.1 mm thick, and is so short that there is no wing case behind a large bead. */
  const SHORT = { abdomen: { to: 0.4 }, rib: { to: 0.4 }, wingcase_tiein: { station: 0.4 }, thorax: { from: 0.4, profile: { type: "bulb", rMax_mm: 1.1 } }, wingcase: { from: 0.4 } };

  it.each([1, 4, 6])("%i turns: no leg, no barbule and no herl shows through the thread, at 16 moments on the way round", (turns) => {
    const outcome = turns === 4 ? own : finished(tied({ params: { whip: { turns } } }));
    expect(outcome.holds).toBe(nth("wingcase"));
    // The moments are closest in the first turn, when the legs go down.
    const moments = Array.from({ length: 16 }, (_, k) => (k < 10 ? 0.1 * (k + 1) : 1 + ((turns - 1) * (k - 9)) / 6)).filter((wound) => wound <= turns);
    expect(showsThrough(outcome, moments, 3)).toBe(0);
  });

  it("the check sees them where they are not held down: the legs as they were swept stand far out of the finished turns", () => {
    const through = outOf(own.whip, seen(own.whip), own.wingCase!.fibers, 4).through;
    expect(through).toBeGreaterThan(500);
  });

  it.each<{ readonly name: string; readonly change: Changes; readonly holds: boolean; readonly turns?: number }>([
    { name: "on a size 16 hook", change: { on: { model: "nymph_2xl_2xh", size: "16" } }, holds: true },
    { name: "behind a 2.0 mm bead", change: { params: { bead: { material: "bead_2_0" } } }, holds: true },
    { name: "behind a 2.5 mm bead", change: { params: { bead: { material: "bead_2_5" } } }, holds: true },
    { name: "behind a 3.5 mm bead", change: { params: { bead: { material: "bead_3_5" } } }, holds: true },
    { name: "behind a 4.0 mm bead", change: { params: { bead: { material: "bead_4_0" } } }, holds: true },
    { name: "behind a 4.6 mm bead", change: { params: { bead: { material: "bead_4_6" } } }, holds: true },
    { name: "behind a 4.0 mm bead that leaves a short thorax no room for a wing case", change: { params: { ...SHORT, bead: { material: "bead_4_0" } } }, holds: false },
    { name: "behind a 4.6 mm bead, over a short thorax and the abdomen", change: { params: { ...SHORT, bead: { material: "bead_4_6" } } }, holds: false },
    { name: "with no bead, at station 0.14", change: { without: ["bead"], params: { whip: { station: 0.14 } } }, holds: true },
    { name: "with no bead, at the pattern's own station, on the bare hook in front of the fly", change: { without: ["bead"] }, holds: false },
    { name: "one leg on each side", change: { params: { wingcase: { legsFromTips: 1 } } }, holds: true },
    { name: "five legs on each side", change: { params: { wingcase: { legsFromTips: 5 } } }, holds: true },
    { name: "a wing case without legs", change: { params: { wingcase: { legsFromTips: 0 } } }, holds: true },
    { name: "no wing case", change: { without: ["wingcase_tiein", "wingcase"] }, holds: false },
    { name: "a wide, thick thread", change: { params: { whip: { material: "wide_thread" } } }, holds: true },
    { name: "a second one over the first, with three turns", change: { then: [{ id: "again", op: "whip_finish", params: { station: 0.08, turns: 3 } }] }, holds: false, turns: 3 },
  ])("nothing shows through: $name", ({ change, holds, turns = 4 }) => {
    const outcome = finished(tied(change));
    expect(outcome.holds !== undefined).toBe(holds);
    expect(outcome.whip.turns).toBe(turns);
    expect(showsThrough(outcome, [0.35, 1.3, turns], 3)).toBe(0);
    if (outcome.wingCase) expect(outOf(outcome.whip, seen(outcome.whip), wingCaseAt(outcome.wingCase, WING_DONE, { by: outcome.whip, wound: turns }).fibers, turns, { every: 7, front: true }).inFront).toBe(0);
  });

  it("nor does a barbule that is longer than the first turn is wide: with that one on alone it goes under it from the one edge to the other, on a leg and in the herl", () => {
    const moments = [0.1, 0.3, 0.5, 0.7, 0.9, 1, 1.25];
    expect(showsThrough(own, moments)).toBe(0);
    const herl = finished(tied({ params: { ...SHORT, bead: { material: "bead_4_0" } } }));
    expect(showsThrough(herl, moments)).toBe(0);
    // There are such barbules in both: their points are on either side of the turn, and none is under it.
    const reachesPast = ({ whip }: ReturnType<typeof finished>, { barbules: { starts, positions, fiberCount } }: FiberBundle): number => {
      const [ahead, rear] = [whip.band_mm[1] - 1.08 * W, whip.band_mm[1]];
      return Array.from({ length: fiberCount }, (_, f) => [starts[f]!, starts[f]! + 1].filter((p) => positions[3 * p]! < ahead && positions[3 * p + 3]! > rear - EPS)).flat().length;
    };
    expect(reachesPast(own, wingCaseAt(own.wingCase!, WING_DONE, { by: own.whip, wound: 1 }).fibers)).toBeGreaterThan(0);
    expect(reachesPast(herl, pressedByTurns(herl.whip, fibersNow(herl.before, nth("thorax"))!, 1))).toBeGreaterThan(0);
  });

  it("nor does one of the herl that is rooted behind the turns and comes out in front of the ones that are on: it goes in at the edge on its root's side", () => {
    // On a fly with no bead the herl goes on behind the band. While such a barbule's middle went to the front edge, the piece from its root cut through the thread, up to 0.034 mm.
    for (const station of [0.16, 0.2]) {
      const outcome = finished(tied({ without: ["bead", "weight"], params: { wingcase: { to: 0.2 }, whip: { station } } }));
      expect(outcome.presses.map(({ step }) => step)).toEqual([nth("thorax") - 2]);
      expect(showsThrough(outcome, [0.4, 0.8, 1.2, 1.6, 2, 2.4, 4])).toBe(0);
    }
    // The same with a bead, where the band is over the middle of the herl.
    expect(showsThrough(finished(tied({ without: ["wingcase_tiein", "wingcase"], params: { whip: { station: 0.35 } } })), [0.4, 0.8, 1.2, 1.6, 2, 2.4, 4])).toBe(0);
  });

  it.each([7, 777])("nor with the flue as another seed has it: %i, with the wing case, and on the herl alone", (seed) => {
    for (const change of [{}, { params: { ...SHORT, bead: { material: "bead_4_6" } } }]) expect(showsThrough(finished(tied(change, { ...NYMPH, seed })), [0.6, 4], 2)).toBe(0);
  });

  it.each([
    { name: "a double hook", on: { model: "double_salmon", size: "8" }, station: 0.12 },
    { name: "a treble hook", on: { model: "treble_salmon", size: "12" }, station: 0.12 },
    { name: "a round tube", on: { model: "tube_plastic_3mm", size: "15mm" }, station: 0.08 },
    { name: "a 6 mm hex tube, which it fills a tenth of", on: { model: "tube_tungsten_hex", size: "6mm" }, station: 0.08 },
  ])("is wound on $name too", ({ on, station }) => {
    const { steps, zone_mm } = tied({ on, without: ["bead", "weight", "tail", "rib_tiein", "abdomen", "rib", "wingcase_tiein", "thorax", "wingcase"], params: { whip: { station } } });
    const { whip, holds, presses } = finished({ steps });
    expect([holds, presses]).toEqual([undefined, []]);
    expect(whip.band_mm[0]).toBeGreaterThanOrEqual(0);
    expect(whip.band_mm[1]).toBeLessThanOrEqual(Math.max(0.48, station * zone_mm) + 1e-9);
    const look = seen(whip);
    for (let k = 0; k < 24; k++) for (const share of [0.01, 0.3, 0.6, 0.99]) expect(look(whip.band_mm[0] + share * 4 * W, Math.cos(k + 0.1), Math.sin(k + 0.1))).toBeGreaterThan(0);
  });

  it("the case that is held is the last one that is under them, by its place alone: a whip finish over the abdomen holds none", () => {
    expect(own.holds).toBe(nth("wingcase"));
    const { steps } = tied({ params: { whip: { station: 0.8 } } });
    expect(finished({ steps })).toMatchObject({ presses: [{ step: nth("abdomen") }] });
    expect(finished({ steps })).not.toHaveProperty("holds");
    // Of two wing cases with their collars in one place it is the later one, whose legs are on top.
    const twice = NYMPH.steps.filter(({ op }) => op === "wing_case" || op === "tie_in").slice(1).map((step) => ({ ...step, id: `${step.id}_2`, params: { ...step.params, ...(step.op === "wing_case" ? { tieIn: "wingcase_tiein_2" } : {}) } }) as Step);
    const pair = finished(tied({ without: ["whip"], then: [...twice, NYMPH.steps[nth("whip")]!] }));
    expect(pair.before.filter((outcome) => outcome.status === "built" && outcome.kind === "wing_case")).toHaveLength(2);
    expect(pair.holds).toBe(nth("wingcase") + 2);
    // One that other turns hold already lies under those.
    const again = finished(tied({ then: [{ id: "again", op: "whip_finish", params: { station: 0.08, turns: 3 } }] }));
    expect(again.holds).toBeUndefined();
    expect(again.whip.level_mm).toBeCloseTo(own.whip.over.radii_mm[51]!, 9);
  });
});

describe("what is refused, each beside one that is built", () => {
  const onHook = (params: object, thread: string | undefined = THREAD, under: RadiusProfile = bare) => () => whipFinish(params as WhipFinishParams, hook, under, 0, made, thread);
  /** The nymph with other numbers for its whip finish, some of which the schema itself would not let through. */
  const last = (params: object, steps: readonly Step[] = NYMPH.steps.slice(0, nth("whip"))) => {
    const { steps: outcomes, surface } = stackSteps({ seed: NYMPH.seed, steps: [...steps, { id: "whip", op: "whip_finish", params: { station: 0.08, ...params } } as Step] }, hook, made);
    return { outcome: outcomes.at(-1)!, outcomes, surface };
  };
  const reasonOf = (params: object, steps?: readonly Step[]): string => {
    const { outcome } = last(params, steps);
    if (outcome.status !== "refused") throw new Error(`expected a refused step, got ${outcome.status}`);
    return outcome.reason;
  };

  it("a station that is none", () => {
    expect(onHook({ station: 0.08 })).not.toThrow();
    expect(onHook({ station: 1.2 })).toThrow("station is from 0 to 1, got 1.2");
    expect(onHook({ station: Number.NaN })).toThrow("station is from 0 to 1, got NaN");
    expect(reasonOf({ station: 1.2 })).toBe("station is from 0 to 1, got 1.2");
  });

  it("a number of turns that is none", () => {
    for (const turns of [4, undefined, 1]) expect(onHook({ station: 0.5, turns })).not.toThrow();
    for (const turns of [0, 2.5, -1, Number.NaN, 2001, "4"]) expect(onHook({ station: 0.5, turns })).toThrow("turns is a whole number from 1 to 2000, got");
    expect(reasonOf({ turns: 2.5 })).toBe("turns is a whole number from 1 to 2000, got 2.5");
  });

  it("more turns than there is room for: behind the nymph's bead there is room for 76, and on the Red Frances for 83", () => {
    expect(last({ turns: 76 }).outcome.status).toBe("built");
    expect(reasonOf({ turns: 77 })).toBe("77 turns of this thread are 9.24 mm wide, and there is no room for them at station 0.08");
    expect(finished(tied({ params: { head: { turns: 83 } } }, FRANCES)).whip.band_mm).toEqual([0, expect.closeTo(9.96, 9)]);
    expect(() => finished(tied({ params: { head: { turns: 84 } } }, FRANCES))).toThrow("84 turns of this thread are 10.08 mm wide, and there is no room for them at station 0.07");
  });

  it("no thread before it and none named, and one that is no thread or in no library", () => {
    expect(last({ material: THREAD }, []).outcome).toMatchObject({ status: "built", whip: { material: THREAD } });
    expect(reasonOf({}, [])).toBe("a whip finish is wound with the thread laid before it, and no thread is laid before this step");
    expect(last({ material: "thread_8_0_red" }).outcome).toMatchObject({ status: "built", whip: { material: "thread_8_0_red" } });
    expect(reasonOf({ material: LIBRARY_BEAD })).toBe(`a whip finish is wound with thread, but "${LIBRARY_BEAD}" is a material of kind "bead"`);
    expect(reasonOf({ material: "no_such_thread" })).toBe(`the step's material "no_such_thread" is not in the materials library`);
  });

  it("a surface the armature could not have", () => {
    expect(onHook({ station: 0.5 }, THREAD, { radii_mm: bare.radii_mm.map((r) => r + 0.2), cornerRadii_mm: bare.cornerRadii_mm.map((r) => r + 0.2) })).not.toThrow();
    expect(onHook({ station: 0.5 }, THREAD, { radii_mm: bare.radii_mm.map((r) => r / 2), cornerRadii_mm: bare.cornerRadii_mm.map((r) => r / 2) })).toThrow();
  });

  it("more pieces than one step may have", () => {
    const fine: MaterialLibrary = { ...made, hair: { ...materials[THREAD]!, flatWidth_mm: 0.004, thickness_mm: 1e-6 } as MaterialLibrary[string] };
    const wound = (turns: number) => () => whipFinish({ station: 0.5, turns, material: "hair" }, hook, bare, 0, fine, undefined);
    expect(wound(2)().geometry.segmentCount).toBeGreaterThan(1000);
    expect(wound(200)).toThrow(`more than the ${MAX_WRAP_SEGMENTS} one step may have`);
  });

  it("a refused one leaves the surface, the thread in hand and what was built as they were", () => {
    const steps = NYMPH.steps.slice(0, nth("whip"));
    const { surface, outcomes } = last({ turns: 0, material: "thread_8_0_red" }, steps);
    const without = stackSteps({ seed: NYMPH.seed, steps }, hook, made);
    expect(outcomes.at(-1)).toMatchObject({ status: "refused" });
    expect(surface.radii_mm).toEqual(without.surface.radii_mm);
    expect(surface.cornerRadii_mm).toEqual(without.surface.cornerRadii_mm);
    // The next one is wound with the nymph's own thread, where it would lie without the refused one.
    const refused = { id: "no", op: "whip_finish", params: { station: 0.08, turns: 0, material: "thread_8_0_red" } } as Step;
    const { outcome } = last({}, [...steps, refused]);
    if (outcome.status !== "built" || outcome.kind !== "whip") throw new Error("the next one is built");
    expect(outcome.whip.material).toBe(NYMPH_THREAD);
    expect(outcome.whip.geometry.positions).toEqual(own.whip.geometry.positions);
    expect(outcome.holds).toBe(nth("wingcase"));
  });
});

describe("the operation contract", () => {
  it("the runner's is the generator's own, with the place whipPlace finds, the legs' thickness and what is under the hook there; the same input gives the same bytes, in fresh arrays, and nothing it was given is written to", () => {
    const step = NYMPH.steps[nth("whip")]!;
    if (step.op !== "whip_finish") throw new Error("the nymph ends with its whip finish");
    const case_ = own.before[nth("wingcase")]!;
    if (case_.status !== "built" || case_.kind !== "wing_case") throw new Error("the nymph's wing case is built");
    const under = case_.wingCase.over;
    const before = JSON.stringify([step, Array.from(under.radii_mm), hook, materials]);
    const place = whipPlace(step.params, hook, materials, NYMPH_THREAD, 256, whole.keepOuts);
    const [once, twice] = [0, 1].map(() => whipFinish(step.params, hook, under, stepSeed(NYMPH.seed, step.id), materials, NYMPH_THREAD, place, 2 * case_.wingCase.motion.fiber_mm, floorUnder(case_.wingCase))) as [WhipFinishResult, WhipFinishResult];
    for (const key of ["positions", "normals", "u", "indices"] as const) {
      expect(once.geometry[key]).toEqual(own.whip.geometry[key]);
      expect(once.geometry[key]).not.toBe(twice.geometry[key]);
      once.geometry[key].fill(0);
      expect(twice.geometry[key]).toEqual(own.whip.geometry[key]);
    }
    once.over.radii_mm.fill(0);
    expect(JSON.stringify([step, Array.from(under.radii_mm), hook, materials])).toBe(before);
  });
});
