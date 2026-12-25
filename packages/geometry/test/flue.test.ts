/**
 * The herl of a herl_wrap: how many quills there are, the way they go, how
 * deep they lie, and the flue that stands out of them.
 *
 * What they should be is worked out here on its own, from the readings H1 to
 * H6 in the header of flue.ts, not with the package's helpers. shell.test.ts
 * has the shell under them, which they do not change, and golden.test.ts their
 * fingerprints.
 */
import { MaterialLibrary, type Material, type Profile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  BARBULE_POINTS,
  bareRadiusProfile,
  buildArmature,
  DEFAULT_STRANDS,
  FLUE_FREE,
  FLUE_PER_MM,
  FLUE_RADIUS_MM,
  herlWrap,
  MAX_BARBULES,
  MAX_QUILL_SEGMENTS,
  MAX_STRANDS,
  profileRadiusAt,
  type ArmatureGeometry,
  type FiberBundle,
  type FiberSet,
  type HerlWrapParams,
  type RadiusProfile,
  type ShellResult,
  type Vec3,
} from "../src/index";
import { clearOfWalls } from "../src/surface";
import { dot, LIBRARY_HERL, materials, norm, nymph, plasticTube, sub, vec } from "./fixtures";

const TAU = 2 * Math.PI;
/** Float32 numbers a few millimetres from 0 are good to about a millionth. */
const EPS = 1e-6;
/** The library's herl: a quill 0.24 mm thick, and flue 1.2 mm long. */
const QUILL_R = 0.12;
const FLUE_MM = 1.2;

const hook = buildArmature(nymph, "14");
const tube = buildArmature(plasticTube, "25mm");
const bulb: Profile = { type: "bulb", rMax_mm: 1.1 };

/** The library's herl with other sizes. */
const herlOf = (sizes: Partial<Extract<Material, { kind: "herl" }>>): MaterialLibrary =>
  MaterialLibrary.parse({ ...materials, made: { ...materials[LIBRARY_HERL]!, label: { en: "Test herl" }, ...sizes } });

type Herled = ShellResult & { readonly fibers: FiberBundle };
interface Body {
  readonly name: string;
  readonly g: ArmatureGeometry;
  readonly params: HerlWrapParams;
}
const body = (name: string, g: ArmatureGeometry, params: Partial<HerlWrapParams>): Body => ({ name, g, params: { material: LIBRARY_HERL, from: 0.4, to: 0.21, turns: 4, profile: bulb, ...params } });
const BODIES: readonly Body[] = [
  body("a short thorax", hook, {}),
  body("one herl to the rear", hook, { from: 0.3, to: 0.7, turns: 6.5, strands: 1 }),
  body("a cigar over the whole tube, five herls", tube, { from: 1, to: 0, turns: 8, profile: { type: "cigar", rMax_mm: 2.4 }, strands: 5 }),
  body("a level body that ends in steps", hook, { from: 0.8, to: 0.5, profile: { type: "constant", r_mm: 0.9 } }),
];
const wind = ({ g, params }: Body, seed = 4127, library: MaterialLibrary = materials, under: RadiusProfile = bareRadiusProfile(g)): Herled => {
  const result = herlWrap(params, g, under, seed, library);
  if (!result.fibers) throw new Error("a herl_wrap has herl on it");
  return { ...result, fibers: result.fibers };
};
const thorax = (params: Partial<HerlWrapParams> = {}, seed?: number, library?: MaterialLibrary) => wind(body("", hook, params), seed, library);

const pointsOf = (set: FiberSet, f: number): Vec3[] => Array.from({ length: set.starts[f + 1]! - set.starts[f]! }, (_, k) => vec(set.positions, set.starts[f]! + k));
const fibersOf = (set: FiberSet): Vec3[][] => Array.from({ length: set.fiberCount }, (_, f) => pointsOf(set, f));
const lengthOf = (points: readonly Vec3[]): number => points.slice(1).reduce((sum, point, k) => sum + norm(sub(point, points[k]!)), 0);
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
const angleOf = ([, y, z]: Vec3): number => Math.atan2(z, y);
/** An angle as the nearest to 0 of all those that are the same way round. */
const nearZero = (angle: number): number => angle - TAU * Math.round(angle / TAU);
const share = (of: readonly number[], at: number): number => [...of].sort((a, b) => a - b)[Math.min(of.length - 1, Math.floor(at * of.length))]!;

describe("H1 and H2: the herls and the way they go", () => {
  it.each(BODIES)("$name: every herl starts and stops at the shell's ends, and goes round as often as the step says, over the top and away from the tier", ({ g, params, ...rest }) => {
    const { fibers } = wind({ g, params, ...rest });
    const { barbs } = fibers;
    const zone_mm = g.tyingZone.length_mm;
    const strands = params.strands ?? DEFAULT_STRANDS;
    expect(barbs.fiberCount).toBe(strands);
    fibersOf(barbs).forEach((points, j) => {
      expect(points[0]![0]).toBeCloseTo(params.from * zone_mm, 5);
      expect(points.at(-1)![0]).toBeCloseTo(params.to * zone_mm, 5);
      // The first starts on top, and the others evenly spaced round from it.
      expect(nearZero(angleOf(points[0]!) - (TAU * j) / strands)).toBeCloseTo(0, 5);
      let gone = 0;
      for (let k = 1; k < points.length; k++) {
        const turned = nearZero(angleOf(points[k]!) - angleOf(points[k - 1]!));
        expect(turned).toBeGreaterThan(0);
        gone += turned;
        // At an even pace: as far round as along.
        const along = (points[k]![0] - points[0]![0]) / (points.at(-1)![0] - points[0]![0]);
        expect(gone / (TAU * params.turns)).toBeCloseTo(along, 5);
        expect(barbs.u[barbs.starts[j]! + k]).toBeCloseTo(along, 5);
      }
      expect(gone).toBeCloseTo(TAU * params.turns, 4);
    });
  });

  it.each(BODIES)("$name: with \"counter\" they go the other way round, the mirror of themselves to the last of the flue, on the same shell", ({ g, params, ...rest }) => {
    const [standard, counter] = (["standard", "counter"] as const).map((direction) => wind({ g, params: { ...params, direction }, ...rest })) as [Herled, Herled];
    expect(standard).toEqual(wind({ g, params, ...rest }));
    const flipped = (set: FiberSet): FiberSet => ({ ...set, positions: set.positions.map((value, i) => (i % 3 === 2 ? -value : value)) });
    expect(counter).toEqual({ ...standard, sense: -1, fibers: { barbs: flipped(standard.fibers.barbs), barbules: flipped(standard.fibers.barbules) } });
    expect(counter.fibers).not.toEqual(standard.fibers);
  });

  it("three are wound at once in a step that does not say, and a step that says so many has as many as are drawn", () => {
    expect(DEFAULT_STRANDS).toBe(3);
    expect(thorax().fibers.barbs.fiberCount).toBe(3);
    for (const strands of [1, 2, 5, 12]) expect(thorax({ strands }).fibers.barbs.fiberCount).toBe(strands);
    for (const strands of [13, 40, 1000]) expect(thorax({ strands }).fibers.barbs.fiberCount).toBe(MAX_STRANDS);
  });
});

describe("H7: twisted up with a loop of thread", () => {
  /** Each quill's points: how many turns the rope is wound there, how far along the body it is, in turns of it from its start, how far in from the furthest out it may be, in millimetres, and its angle. */
  const placesOf = ({ g, params }: Body, { fibers: { barbs }, over }: Herled) => {
    const zone_mm = g.tyingZone.length_mm;
    const turn_mm = ((params.to - params.from) * zone_mm) / params.turns;
    return fibersOf(barbs).map((points, j) =>
      points.map((point, k) => ({
        gone: (k / (points.length - 1)) * params.turns,
        u: barbs.u[barbs.starts[j]! + k]!,
        along: (point[0] - params.from * zone_mm) / turn_mm,
        inward: profileRadiusAt(over, Math.min(1, Math.max(0, point[0] / zone_mm))) - 0.9 * QUILL_R - offAxis(point),
        off: offAxis(point),
        angle: angleOf(point),
      })),
    );
  };
  const roped = (one: Body): Body => ({ ...one, params: { ...one.params, twistWithThread: true } });
  /** Without the one herl, which has none to go round. */
  const several = BODIES.filter(({ params }) => params.strands !== 1);

  it.each(BODIES)("$name: the herls go round the body as one, on the same shell, in turns that lie level beside each other and go over to the next at the top", (one) => {
    const [rope, beside] = [wind(roped(one)), wind(one)];
    expect({ ...rope, fibers: undefined }).toEqual({ ...beside, fibers: undefined });
    const { turns } = one.params;
    const quills = placesOf(one, rope);
    const steps = Math.ceil(turns) - 1;
    for (const places of quills) for (const { gone, u, angle } of places) {
      // All of them at the same place round the body, and each point where the rope is wound that far.
      expect(nearZero(angle - TAU * gone)).toBeCloseTo(0, 4);
      expect(u).toBeCloseTo(gone / turns, 6);
    }
    // Three evenly round the middle are on the whole at the middle. One alone goes round it, no further than the rest.
    if (quills.length > 1)
      quills[0]!.forEach(({ gone }, k) => {
        const middle = quills.reduce((sum, places) => sum + places[k]!.along / quills.length, 0);
        const over = Math.abs(gone - Math.round(gone));
        if (over > 0.21) expect(middle, `${gone} turns`).toBeCloseTo(0.5 + (Math.floor(gone) * (turns - 1)) / steps, 4);
        else if (Math.round(gone) > 0 && Math.round(gone) < turns && over < 1e-9) expect(middle, `${gone} turns`).toBeCloseTo(0.5 + ((Math.round(gone) - 0.5) * (turns - 1)) / steps, 4);
      });
  });

  it.each(several)("$name: they go round each other two and a half times in each turn of the body, evenly apart, 0.32 of the way to the next turn to either side", (one) => {
    const quills = placesOf(one, wind(roped(one)));
    const middleAt = (k: number): number => quills.reduce((sum, places) => sum + places[k]!.along / quills.length, 0);
    quills.forEach((places, j) =>
      places.forEach(({ gone, along, inward, off }, k) => {
        const round = TAU * (2.5 * gone + j / quills.length);
        expect(along - middleAt(k)).toBeCloseTo(0.32 * Math.cos(round), 4);
        // In as far as it goes round, but never past half way to the axis.
        if (off > (off + inward + 0.9 * QUILL_R) / 2 + 1e-4) expect(inward).toBeCloseTo(0.35 * QUILL_R * (1 - Math.sin(round)), 5);
      }),
    );
  });

  it.each(BODIES)("$name: no quill is further out than one beside the others, and none past the edge of the body", (one) => {
    for (const { inward, along } of placesOf(one, wind(roped(one))).flat()) {
      expect(inward).toBeGreaterThan(-1e-5);
      expect(along).toBeGreaterThan(-1e-5);
      expect(along).toBeLessThan(one.params.turns + 1e-5);
    }
  });

  it("a herl of a rope has 0.93 of the flue of one that lies beside the others, and no more in all than a step may have", () => {
    const longOf = ({ fibers: { barbs } }: Herled) => fibersOf(barbs).reduce((sum, points) => sum + lengthOf(points), 0);
    const perMm = (herled: Herled) => herled.fibers.barbules.fiberCount / longOf(herled);
    expect(perMm(thorax({ twistWithThread: true })) / perMm(thorax())).toBeCloseTo(0.93, 2);
    for (const one of BODIES) expect(wind(roped(one)).fibers.barbules.fiberCount).toBeLessThanOrEqual(MAX_BARBULES);
  });

  it("leaves no bare corner: at every tenth of a turn round a short thorax some quill is within half a turn's width of either edge", () => {
    const quills = placesOf(BODIES[0]!, thorax({ twistWithThread: true })).flat();
    for (let tenth = 0; tenth < 10; tenth++) {
      const here = quills.filter(({ gone }) => Math.abs(gone - tenth / 10 - Math.round(gone - tenth / 10)) < 0.05 + 1e-9).map(({ along }) => along);
      expect([Math.min(...here) < 0.5, Math.max(...here) > 3.5], `${tenth / 10} of a turn`).toEqual([true, true]);
    }
  });

  it("a step that says it is not twisted is one that says nothing", () => {
    expect(thorax({ twistWithThread: false })).toEqual(thorax());
  });
});

describe("H3: the quill", () => {
  it.each(BODIES)("$name: it shows a tenth of its radius over the shell all the way", (body_) => {
    const { fibers, over } = wind(body_);
    const zone_mm = body_.g.tyingZone.length_mm;
    for (let p = 0; p < fibers.barbs.pointCount; p++) {
      const at = vec(fibers.barbs.positions, p);
      expect(fibers.barbs.radii_mm[p]).toBeCloseTo(QUILL_R, 6);
      expect(offAxis(at) + QUILL_R - profileRadiusAt(over, Math.min(1, Math.max(0, at[0] / zone_mm)))).toBeCloseTo(0.1 * QUILL_R, 5);
    }
  });

  it("one that is thicker than what it is wound on lies half way in it, and does not come out on the other side", () => {
    const fat = wind(body("", hook, { material: "made", profile: { type: "constant", r_mm: 0.4 } }), 0, herlOf({ strandRadius_mm: 0.6 }));
    for (const at of fat.fibers.barbs.positions.length ? fibersOf(fat.fibers.barbs).flat() : []) expect(offAxis(at)).toBeCloseTo(0.2, 5);
  });
});

describe("H4: the flue", () => {
  it("stands free for 0.14 to 0.7 of its length, more often little than much: 5,000 barbules on a short thorax, half of them within 0.2 mm of the shell and none 0.77 out", () => {
    const { fibers, over } = thorax();
    const { barbules } = fibers;
    expect(FLUE_FREE).toEqual([0.14, 0.7]);
    expect(barbules.fiberCount).toBeGreaterThan(4500);
    expect(barbules.fiberCount).toBeLessThan(5700);
    // In the middle of the body, where nothing but the shell is in their way. One that bends back along itself, or lies along the shell, reaches less far than it is long.
    const free = fibersOf(barbules).filter((_, f) => Math.abs(barbules.u[BARBULE_POINTS * f]! - 0.5) < 0.25);
    const lengths = free.map(lengthOf);
    expect(share(lengths, 0.1)).toBeGreaterThan(0.85 * FLUE_FREE[0] * FLUE_MM);
    expect(share(lengths, 0)).toBeGreaterThan(0.5 * FLUE_FREE[0] * FLUE_MM);
    expect(share(lengths, 1)).toBeLessThan(FLUE_FREE[1] * FLUE_MM);
    expect(share(lengths, 0.5)).toBeLessThan(0.3);
    const heights = free.map((points) => offAxis(points.at(-1)!) - profileRadiusAt(over, points.at(-1)![0] / hook.tyingZone.length_mm));
    expect(share(heights, 0.5)).toBeGreaterThan(0.12);
    expect(share(heights, 0.5)).toBeLessThan(0.2);
    expect(share(heights, 0.9)).toBeGreaterThan(0.25);
    expect(share(heights, 1)).toBeLessThan(FLUE_FREE[1] * FLUE_MM - 0.07);
  });

  it("is as long as the material's: half as long a flue stands half as far out", () => {
    const tall = (flueLength_mm: number) => share(fibersOf(thorax({ material: "made" }, 4127, herlOf({ flueLength_mm })).fibers.barbules).map(lengthOf), 0.9);
    expect(tall(0.6) / tall(1.2)).toBeCloseTo(0.5, 1);
    expect(tall(2.4) / tall(1.2)).toBeCloseTo(2, 0);
  });

  it("so many stand on each millimetre of each side of a quill, evenly", () => {
    const { barbs, barbules } = thorax().fibers;
    const long = fibersOf(barbs).map(lengthOf);
    const whole = long.reduce((sum, each) => sum + each, 0);
    expect(barbules.fiberCount / whole / 2).toBeCloseTo(FLUE_PER_MM, 0);
    // By eighths of the way along: no stretch has more than a tenth more or less than its share.
    const eighths = new Array<number>(8).fill(0);
    const shares = new Array<number>(8).fill(0);
    for (let f = 0; f < barbules.fiberCount; f++) eighths[Math.min(7, Math.floor(8 * barbules.u[BARBULE_POINTS * f]!))]!++;
    fibersOf(barbs).forEach((points) => points.slice(1).forEach((point, k) => (shares[Math.min(7, Math.floor((8 * (k + 0.5)) / (points.length - 1)))]! += norm(sub(point, points[k]!)) / whole)));
    eighths.forEach((count, i) => expect(count / barbules.fiberCount / shares[i]!).toBeCloseTo(1, 0.9));
  });

  it("each barbule has as many points as any other, is 0.016 mm thick at its root and a third of that at its tip, and is cut with the shell at its root's place", () => {
    const { barbs, barbules } = thorax().fibers;
    expect(FLUE_RADIUS_MM).toBe(0.016);
    const [x0, x1] = [barbs.positions[0]!, barbs.positions[3 * (barbs.starts[1]! - 1)]!];
    for (let f = 0; f < barbules.fiberCount; f++) {
      const [a, b] = [barbules.starts[f]!, barbules.starts[f + 1]! - 1];
      expect(b - a + 1).toBe(BARBULE_POINTS);
      expect(barbules.radii_mm[a]).toBeCloseTo(FLUE_RADIUS_MM, 6);
      expect(barbules.radii_mm[b]).toBeCloseTo(0.35 * FLUE_RADIUS_MM, 6);
      expect(barbules.u[a]).toBe(barbules.u[b]);
      expect((barbules.positions[3 * a]! - x0) / (x1 - x0)).toBeCloseTo(barbules.u[a]!, 1);
    }
  });
});

describe("H5: the tufts", () => {
  /** How a barbule leans, along the axis, for each part it stands out: its first piece. */
  const leans = (herled: Herled, f: number): number => {
    const [root, next] = pointsOf(herled.fibers.barbules, f);
    const way = sub(next!, root!);
    return way[0] / norm(way);
  };

  it("neighbours on one side of a quill lean alike and run together to their tips, and those a tuft away do not", () => {
    const herled = thorax();
    const { barbules } = herled.fibers;
    // They come along the quill, one side and the other in turn.
    const together: number[] = [];
    const apart: number[] = [];
    const nearer: number[] = [];
    for (let f = 0; f + 40 < barbules.fiberCount; f += 2) {
      if (barbules.u[BARBULE_POINTS * (f + 40)]! < barbules.u[BARBULE_POINTS * f]!) continue;
      together.push(Math.abs(leans(herled, f) - leans(herled, f + 2)));
      apart.push(Math.abs(leans(herled, f) - leans(herled, f + 40)));
      // How much more the one further along the quill sets off back along it than the other does.
      const [a, b] = [pointsOf(barbules, f), pointsOf(barbules, f + 4)];
      const quill = sub(b[0]!, a[0]!);
      const sets = (points: readonly Vec3[]): number => {
        const way = sub(points.at(-1)!, points[0]!);
        return dot(way, quill) / norm(way) / norm(quill);
      };
      nearer.push(sets(a) - sets(b));
    }
    expect(share(together, 0.5)).toBeLessThan(0.6 * share(apart, 0.5));
    expect(share(nearer, 0.5)).toBeGreaterThan(0.05);
  });

  it("some tufts are long and some short, so the outline is ragged", () => {
    const { barbules } = thorax().fibers;
    // The longest of each eight neighbours on one side.
    const tallest: number[] = [];
    for (let f = 0; f + 16 < barbules.fiberCount; f += 16) tallest.push(Math.max(...[0, 2, 4, 6].map((k) => lengthOf(pointsOf(barbules, f + k)))));
    expect(share(tallest, 0.1)).toBeLessThan(0.25);
    expect(share(tallest, 0.9)).toBeGreaterThan(0.5);
  });

  it("the flue stands out from the body's own slope: at both ends of a bulb it leans out over what is there, and in the middle to neither side", () => {
    const herled = thorax({}, 1);
    const { barbules } = herled.fibers;
    const by = (low: number, high: number): number => {
      const some = Array.from({ length: barbules.fiberCount }, (_, f) => f).filter((f) => barbules.u[BARBULE_POINTS * f]! >= low && barbules.u[BARBULE_POINTS * f]! < high);
      return some.reduce((sum, f) => sum + leans(herled, f), 0) / some.length;
    };
    // The step goes to the front, so u is 0 at the rear.
    expect(by(0, 0.12)).toBeGreaterThan(0.3);
    expect(by(0.88, 1)).toBeLessThan(-0.3);
    expect(Math.abs(by(0.4, 0.6))).toBeLessThan(0.15);
  });
});

describe("H6: the colour", () => {
  it("the quills are at the start of the ramp and deep, and the flue mostly near it, up to 0.4 along in a few tufts, and lets the light in toward its tips", () => {
    const { barbs, barbules } = thorax().fibers;
    expect(new Set(barbs.shade)).toEqual(new Set([0]));
    expect(new Set(barbs.depth)).toEqual(new Set([1]));
    const shades = Array.from({ length: barbules.fiberCount }, (_, f) => barbules.shade[BARBULE_POINTS * f]!);
    expect(share(shades, 0.5)).toBeLessThan(0.12);
    expect(share(shades, 0.97)).toBeGreaterThan(0.3);
    expect(share(shades, 1)).toBeLessThanOrEqual(0.4);
    for (let f = 0; f < barbules.fiberCount; f++) {
      const [a, b] = [barbules.starts[f]!, barbules.starts[f + 1]! - 1];
      expect(barbules.depth[a]).toBe(1);
      expect(barbules.depth[b]).toBe(0);
    }
  });
});

describe("where the flue may not be", () => {
  it.each(BODIES)("$name: none of it is in the shell, or in what is beside it", (body_) => {
    for (const seed of [1, 4127]) {
      const { fibers, over } = wind(body_, seed);
      const { positions, pointCount } = fibers.barbules;
      const zone_mm = body_.g.tyingZone.length_mm;
      let least = Infinity;
      for (let p = 0; p < pointCount; p++) {
        const at = vec(positions, p);
        // The roots are in the quills, which lie in the shell.
        if (p % BARBULE_POINTS === 0 || at[0] < 0 || at[0] > zone_mm) continue;
        least = Math.min(least, offAxis(at) - profileRadiusAt(over, at[0] / zone_mm));
      }
      // Where a body ends in a step, the last digit of x is a few of its radius.
      expect(least).toBeGreaterThan(-10 * EPS);
    }
  });

  it("against a wall beside the body it bends up, and does not lie over it; over a body no higher than itself it lies", () => {
    // A thing 1.5 mm out in front of station 0.2, as a bead is, and then nothing there.
    const zone_mm = hook.tyingZone.length_mm;
    const bare = bareRadiusProfile(hook);
    const walled: RadiusProfile = { radii_mm: Float64Array.from(bare.radii_mm, (r, i) => (i <= 50 ? 1.5 : r)), cornerRadii_mm: Float64Array.from(bare.cornerRadii_mm, (r, i) => (i <= 50 ? 1.5 : r)) };
    const from = 0.4;
    const to = 51 / 255;
    const past = (under: RadiusProfile): number[] => {
      const { positions, pointCount } = wind(body("", hook, { from, to }), 4127, materials, under).fibers.barbules;
      return Array.from({ length: pointCount }, (_, p) => positions[3 * p]!).filter((x) => x < (50 / 255) * zone_mm);
    };
    expect(past(bare).length).toBeGreaterThan(200);
    const over = past(walled);
    // Only what is over its edge already goes on over it.
    expect(over.length).toBeLessThan(20);
  });

  it.each([
    { name: "in front of it", from: 0.4, to: 51 / 255, walls: (i: number) => i <= 50 },
    { name: "behind it", from: 0.4, to: 51 / 255, walls: (i: number) => i >= 103 },
    { name: "in front, one with a hollow in its end, which the herl is wound into", from: 0.4, to: 48 / 255, walls: (i: number) => i <= 50 },
  ])("no barbule goes through the edge of a wall $name: it stands up in front of it, or it goes over", ({ from, to, walls }) => {
    const zone_mm = hook.tyingZone.length_mm;
    const [WALL, BODY] = [1, 0.8];
    const bare = bareRadiusProfile(hook);
    const of = (radii: Float64Array) => Float64Array.from(radii, (r, i) => (walls(i) ? WALL : r));
    const under: RadiusProfile = { radii_mm: of(bare.radii_mm), cornerRadii_mm: of(bare.cornerRadii_mm) };
    const { fibers } = wind(body("", hook, { from, to, profile: { type: "constant", r_mm: BODY } }), 4127, materials, under);
    let [near, through] = [0, 0];
    for (const points of fibersOf(fibers.barbules)) {
      let below = false;
      for (let k = 1; k < points.length; k++) {
        const [a, b] = [points[k - 1]!, points[k]!];
        for (let share = 0; share <= 1; share += 0.1) {
          const x = a[0] + share * (b[0] - a[0]);
          const off = Math.hypot(a[1] + share * (b[1] - a[1]), a[2] + share * (b[2] - a[2]));
          const sample = (x / zone_mm) * 255;
          // Past the shell's own end, where the sample to each side of a place is the wall's.
          const past = x < to * zone_mm - 1e-3 || x > from * zone_mm + 1e-3;
          if (!past || !walls(Math.floor(sample + 1e-6)) || !walls(Math.ceil(sample - 1e-6))) continue;
          if (off < WALL - 0.02) below = true;
          else if (below) through++;
        }
      }
      if (Math.min(...points.map(([x]) => Math.min(Math.abs(x - to * zone_mm), Math.abs(x - from * zone_mm)))) < 0.1) near++;
      if (below) through++;
    }
    expect(near).toBeGreaterThan(200);
    expect(through).toBe(0);
  });

  it("a steep piece that clips a wall's edge on its way out stands up in front of the wall, and one that is over the edge before it comes to it goes on", () => {
    const zone_mm = hook.tyingZone.length_mm;
    const wall: RadiusProfile = { radii_mm: Float64Array.from({ length: 256 }, (_, i) => (i <= 54 ? 1.08 : 0.62)), cornerRadii_mm: Float64Array.from({ length: 256 }, (_, i) => (i <= 54 ? 1.08 : 0.62)) };
    const edge_mm = (55 / 255) * zone_mm;
    /** A piece from right at the wall, 0.009 mm along and a tenth out: a fifth of the way between two samples. */
    const ends = (from_mm: number, away: 1 | -1 = -1, on = wall, at_mm = edge_mm) => clearOfWalls(on, zone_mm, at_mm, [at_mm, from_mm, 0], [at_mm + away * 0.009, from_mm + 0.1, 0], away);
    expect(ends(0.995)).toBe(edge_mm);
    expect(ends(1.085)).toBeCloseTo(edge_mm - 0.009, 12);
    const back: RadiusProfile = { radii_mm: Float64Array.from(wall.radii_mm).reverse(), cornerRadii_mm: Float64Array.from(wall.cornerRadii_mm).reverse() };
    const rear_mm = (200 / 255) * zone_mm;
    expect(ends(0.995, 1, back, rear_mm)).toBe(rear_mm);
    expect(ends(1.085, 1, back, rear_mm)).toBeCloseTo(rear_mm + 0.009, 12);
  });
});

describe("a large step", () => {
  it("is thinned, and not refused: fewer barbules, and then fewer herls", () => {
    const { barbs, barbules } = wind(body("", tube, { from: 0, to: 1, turns: 30, strands: 6, profile: { type: "constant", r_mm: 2.5 } })).fibers;
    expect(barbs.fiberCount).toBe(6);
    expect(barbules.fiberCount).toBeLessThanOrEqual(MAX_BARBULES);
    expect(barbules.fiberCount).toBeGreaterThan(0.95 * MAX_BARBULES);
    // A short thorax is not thinned.
    expect(thorax().fibers.barbules.fiberCount).toBeLessThan(0.7 * MAX_BARBULES);
    const long = wind(body("", tube, { from: 0, to: 1, turns: 100, strands: 12, profile: { type: "constant", r_mm: 2.5 } })).fibers.barbs;
    expect(long.fiberCount).toBeLessThan(12);
    expect(long.fiberCount).toBeGreaterThan(0);
    expect(long.pointCount - long.fiberCount).toBeLessThanOrEqual(MAX_QUILL_SEGMENTS);
  });
});

describe("the seed", () => {
  it("another gives other flue on the same quills", () => {
    const [a, b, c] = [thorax({}, 1).fibers, thorax({}, 1).fibers, thorax({}, 2).fibers];
    const bytes = (array: Float32Array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    expect(bytes(a.barbules.positions).equals(bytes(b.barbules.positions))).toBe(true);
    expect(bytes(a.barbules.positions).equals(bytes(c.barbules.positions))).toBe(false);
    expect(bytes(a.barbs.positions).equals(bytes(c.barbs.positions))).toBe(true);
  });
});

describe("what is refused, each beside one that is built", () => {
  const refusal = (params: Partial<HerlWrapParams>, library?: MaterialLibrary): string => {
    try {
      thorax(params, 0, library);
    } catch (error) {
      return (error as Error).message;
    }
    throw new Error("expected the step to be refused");
  };

  it("strands that are no whole number from 1 up", () => {
    for (const strands of [1, 2, 30]) expect(thorax({ strands }).fibers.barbs.fiberCount).toBeGreaterThan(0);
    for (const strands of [0, -1, 2.5, Number.NaN, "3" as unknown as number]) expect(refusal({ strands })).toMatch(/^strands is a whole number of herls from 1 up, got /);
  });

  it("a herl without a thickness, or without flue; the same with both is built", () => {
    // The schema refuses such a material too, so these are made without it.
    const odd = (sizes: object): MaterialLibrary => ({ ...materials, made: { ...materials[LIBRARY_HERL]!, ...sizes } as Material });
    expect(thorax({ material: "made" }, 0, odd({ strandRadius_mm: 0.05, flueLength_mm: 0.5 })).fibers.barbs.fiberCount).toBe(3);
    for (const sizes of [{ strandRadius_mm: 0 }, { strandRadius_mm: Number.NaN }]) expect(refusal({ material: "made" }, odd(sizes))).toMatch(/strandRadius_mm/);
    for (const sizes of [{ flueLength_mm: 0 }, { flueLength_mm: -1 }]) expect(refusal({ material: "made" }, odd(sizes))).toMatch(/flueLength_mm/);
  });
});
