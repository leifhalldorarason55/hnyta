/**
 * The free end of a wound body, in every pose from hanging to trimmed: where it
 * leaves the body, which way it points, how long it is, what it stays clear of,
 * and where it goes when the body is tied off.
 *
 * What it should be is worked out here on its own, from the readings L1 to L11
 * in the header of strand.ts, not with the package's helpers. Every rule has a
 * body that has its part by it, and one beside it that has not.
 */
import type { Armature, Material } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  fiberWrap,
  FREE_END_MM,
  herlWrap,
  holdAt,
  profileRadiusAt,
  PROFILE_SAMPLES,
  samplePath,
  STRAND_POINTS,
  strandAt,
  strandOf,
  tieOffAt,
  type ArmatureGeometry,
  type FiberBundle,
  type FiberSet,
  type FiberWrapParams,
  type FloorOf,
  type HerlWrapParams,
  type Hold,
  type KeepOut,
  type RadiusProfile,
  type ShellResult,
  type Strand,
  type StrandPose,
  type TieOff,
} from "../src/index";
import { library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_HERL, materials, nymph } from "./fixtures";

const THREAD = "thread_8_0_black";
const ON_BODY = 8;
const TWO_PI = 2 * Math.PI;
/** How thick the thread of a loop is, in millimetres from its middle. */
const CORD = 0.034;
const last = PROFILE_SAMPLES - 1;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 3e-6;

interface Made {
  readonly geometry: ArmatureGeometry;
  readonly zone_mm: number;
  readonly params: FiberWrapParams | HerlWrapParams;
  readonly shell: ShellResult;
  readonly hold: Hold;
  readonly off: TieOff | undefined;
  readonly strand: Strand;
}

const FIBERS = { material: LIBRARY_FIBERS, turns: 5, profile: { type: "linear", r0_mm: 0.9, r1_mm: 1 }, twistFibers: true } as const;
const HERLS = { material: LIBRARY_HERL, turns: 5, strands: 3, profile: { type: "bulb", rMax_mm: 1.2 } } as const;

/** A body on a bare armature with all that holds it, and its free end or none. */
function tied(kind: "fibers" | "herls", from: number, to: number, { armature = nymph, size = "14", keepOuts = [], on, drawnAt = () => 9, more = {} }: { armature?: Armature; size?: string; keepOuts?: readonly KeepOut[]; on?: (g: ArmatureGeometry) => RadiusProfile; drawnAt?: (station: number) => number; more?: object } = {}): Omit<Made, "strand"> & { strand: Strand | undefined } {
  const geometry = buildArmature(armature, size);
  const found = on?.(geometry) ?? bareRadiusProfile(geometry);
  let hold: Hold | undefined;
  const twisted = "twistWithThread" in more;
  const floorOf: FloorOf = (_, band) => {
    hold = holdAt({ from, to }, geometry, { surface: found, top: found, below: found, ridge_mm: 0, flank: found, coils: [] }, drawnAt, band, 7, materials, THREAD, undefined, twisted);
    return hold!.wrap.over;
  };
  const params = { ...(kind === "fibers" ? FIBERS : HERLS), from, to, ...more } as FiberWrapParams | HerlWrapParams;
  const shell = kind === "fibers" ? fiberWrap(params as FiberWrapParams, geometry, found, 7, materials, floorOf) : herlWrap(params as HerlWrapParams, geometry, found, 7, materials, floorOf);
  const off = tieOffAt(params, geometry, shell, shell.band.radius_mm, materials, THREAD, keepOuts);
  const material: Material = materials[params.material]!;
  return { geometry, zone_mm: geometry.tyingZone.length_mm, params, shell, hold: hold!, off, strand: strandOf(shell, params, geometry, hold!, off, 7, material, keepOuts, ...(twisted ? [CORD] : [])) };
}
const made = (...of: Parameters<typeof tied>): Made => {
  const all = tied(...of);
  if (!all.strand) throw new Error("expected a free end");
  return { ...all, strand: all.strand };
};

const HANGS: StrandPose = { take: 0, wound: 0, tie: 0, trim: 0 };
const TAKEN: StrandPose = { ...HANGS, take: 1 };
const wound = (turns: number): StrandPose => ({ ...TAKEN, wound: turns });
const tiedDown = (turns: number, tie: number): StrandPose => ({ ...wound(turns), tie });

type Point = readonly [number, number, number];
const pointsOf = ({ positions, starts, fiberCount }: FiberSet): Point[][] => Array.from({ length: fiberCount }, (_, f) => Array.from({ length: starts[f + 1]! - starts[f]! }, (_, k) => Array.from(positions.subarray(3 * (starts[f]! + k), 3 * (starts[f]! + k) + 3)) as unknown as Point));
const barbsAt = (strand: Strand, pose: StrandPose): Point[][] => pointsOf(strandAt(strand, pose).barbs);
/** The furthest any point is from where it is in another pose. */
const moved = (a: FiberBundle, b: FiberBundle): number => {
  let most = 0;
  for (const of of ["barbs", "barbules"] as const) a[of].positions.forEach((value, i) => (most = Math.max(most, Math.abs(value - b[of].positions[i]!))));
  return most;
};
const far = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

type Of = readonly ["fibers" | "herls", number, number, { readonly more: { readonly direction: "counter" } }?];
/** How far before the top the tier's side is, in turns the way the body goes. */
const sideOf = (way: { readonly direction?: "counter" | "standard" | undefined }): number => (way.direction === "counter" ? 0.75 : 0.25);
/** Wound the other way round: up the far side and toward the tier over the top. */
const COUNTER = { more: { direction: "counter" } } as const;
const bodies: readonly { readonly name: string; readonly of: Of }[] = [
  { name: "fibers wound to the front", of: ["fibers", 0.9, 0.4] },
  { name: "herls wound to the front", of: ["herls", 0.9, 0.4] },
  { name: "fibers wound to the rear", of: ["fibers", 0.2, 0.7] },
  { name: "herls wound to the rear", of: ["herls", 0.2, 0.7] },
  { name: "fibers wound to the front the other way round", of: ["fibers", 0.9, 0.4, COUNTER] },
  { name: "herls wound to the front the other way round", of: ["herls", 0.9, 0.4, COUNTER] },
  { name: "fibers wound to the rear the other way round", of: ["fibers", 0.2, 0.7, COUNTER] },
];

describe("what it is", () => {
  it.each(bodies)("$name: as many as the body is wound with, 17 points each, 8 of them on the body", ({ of }) => {
    const { strand, shell } = made(...of);
    expect(strand.rest.barbs.fiberCount).toBe(shell.band.count);
    expect(STRAND_POINTS).toBe(17);
    expect(Array.from(strand.rest.barbs.starts)).toEqual(Array.from({ length: shell.band.count + 1 }, (_, f) => 17 * f));
  });

  it.each(bodies)("$name: no pose has two points of a fiber in one place, or a number that is none, and every pose has as many points as the one at rest", ({ of }) => {
    const { strand } = made(...of);
    for (const pose of [HANGS, { ...HANGS, take: 0.5 }, TAKEN, ...Array.from({ length: 41 }, (_, k) => wound(k / 8)), tiedDown(5, 0.2), tiedDown(5, 1), ...[0.05, 0.1, 0.5, 1].flatMap((share) => [{ ...tiedDown(5, 1), lift: share }, { ...tiedDown(5, 1), trim: share }, { ...tiedDown(5, 1), trim: share, aside: 1 }]), { ...HANGS, aside: 0.5 }, { ...HANGS, aside: 1 }]) {
      const at = strandAt(strand, pose);
      for (const set of [at.barbs, at.barbules]) for (const of of ["positions", "radii_mm", "along", "shade", "depth"] as const) expect(set[of].every(Number.isFinite)).toBe(true);
      expect([at.barbs.pointCount, at.barbules.pointCount]).toEqual([strand.rest.barbs.pointCount, strand.rest.barbules.pointCount]);
      for (const fiber of pointsOf(at.barbs)) fiber.forEach((point, k) => k > 0 && expect(far(point, fiber[k - 1]!)).toBeGreaterThan(1e-3));
    }
  });

  it("is plain data: a copy of it gives the same poses, and a pose changes nothing in it", () => {
    const { strand } = made("fibers", 0.9, 0.4);
    const copy = structuredClone(strand);
    const pose = wound(1.7);
    expect(moved(strandAt(copy, pose), strandAt(strand, pose))).toBe(0);
    expect(copy).toEqual(strand);
    expect(moved(strandAt(strand, HANGS), strand.rest)).toBe(0);
  });

  it("each fiber has the shade it has in the body where it leaves it, darker toward its end, and a herl's quill has one shade", () => {
    const { strand, shell } = made("fibers", 0.9, 0.4);
    const { barbs } = strandAt(strand, wound(5));
    const inBody = shell.fibers!.barbs;
    for (let f = 0; f < barbs.fiberCount; f++) {
      expect(barbs.shade[17 * f]).toBeCloseTo(inBody.shade[inBody.starts[f + 1]! - 1]!, 6);
      expect(barbs.along[17 * f]).toBeCloseTo(0.25, 6);
      expect(barbs.along[17 * f + 16]).toBeLessThan(0.1);
    }
    expect(strandAt(strand, TAKEN).barbs.along[0]).toBeCloseTo(0.63, 6);
    expect(strandAt(made("herls", 0.9, 0.4).strand, wound(2)).barbs.shade.every((shade) => shade === 0)).toBe(true);
  });
});

describe("L1: where it leaves the body", () => {
  it.each(bodies)("$name: at 24 places in every turn, each fiber on what the body is wound on, behind the front by its place in the band", ({ of }) => {
    const { strand, params, zone_mm, hold: { core }, shell } = made(...of);
    const { from, to, turns } = params;
    const pitch_mm = ((to - from) * zone_mm) / turns;
    const lies_mm = of[0] === "fibers" ? 0.04 : 0.4 * 0.12;
    const count = shell.band.count;
    // How far on the band has to go from the tier's side to the top, where its first fiber starts, and which way round that is.
    const [toTop, sense] = of[3] ? [0.75, -1] : [0.25, 1];
    // From where the first turn is well past the tie-in on.
    for (let step = 15; step <= 24 * turns; step++) {
      const on = step / 24;
      barbsAt(strand, wound(on)).forEach((fiber, k) => {
        const behind = (k / count + toTop) % 1;
        const [x, y, z] = fiber[ON_BODY - 1]!;
        expect(x).toBeCloseTo(from * zone_mm + pitch_mm * Math.max(0, on - behind), 5);
        expect(Math.hypot(y, z)).toBeCloseTo(profileRadiusAt(core, x / zone_mm) + lies_mm, 5);
        const angle = Math.atan2(z, y) / TWO_PI - 0.75 - sense * on;
        expect(angle - Math.round(angle)).toBeCloseTo(0, 5);
      });
    }
  });

  it.each(bodies)("$name: that is where the same fiber goes on in the finished body", ({ of }) => {
    const { strand, shell, zone_mm, params: { from, to, turns } } = made(...of);
    const inBody = pointsOf(shell.fibers!.barbs);
    for (const on of [1, 2.4, 3.75, 4.5]) {
      barbsAt(strand, wound(on)).forEach((fiber, k) => {
        const [x, y, z] = fiber[ON_BODY - 1]!;
        // Of all the places the wound fiber has on that side of the hook, the one nearest along it.
        const onThatSide = inBody[k]!.filter(([, py, pz]) => (py * y + pz * z) / (Math.hypot(py, pz) * Math.hypot(y, z)) > Math.cos(TWO_PI / 32));
        const nearest = Math.min(...onThatSide.map(([px]) => Math.abs(px - x)));
        // A place on either side of it is a 32nd of a turn off at the most, and a strand of a rope a rope's width besides.
        expect(nearest).toBeLessThan(((Math.abs(to - from) * zone_mm) / turns) * (1 / 32 + (of[0] === "fibers" ? 0.1 : 0)));
      });
    }
  });

  it("goes from under the thread to there over the first 0.6 of a turn, most of the way at once: a quarter of it is left at half of that", () => {
    for (const [from, to] of [[0.9, 0.4], [0.2, 0.7]] as const) {
      const { strand, hold, zone_mm } = made("fibers", from, to);
      const rootsAt = (pose: StrandPose): Point[] => barbsAt(strand, pose).map((fiber) => fiber[ON_BODY - 1]!);
      const wayTo = (turns: number, k: number): number => from * zone_mm + (((to - from) * zone_mm) / 5) * Math.max(0, turns - (((k / 24 + 0.25) % 1)));
      // A bind that is further into the body than the first fibers to go round, so there is a way to go.
      const further = { ...strand, way: { ...strand.way, exit_mm: hold.exit_mm + Math.sign(to - from) * 0.4 } };
      const exit_mm = further.way.exit_mm;
      for (const [turns, left] of [[1e-9, 1], [0.3, 0.25], [0.45, 0.0625], [0.6, 0], [0.75, 0]] as const) {
        barbsAt(further, wound(turns)).forEach((fiber, k) => expect(fiber[ON_BODY - 1]![0], `${turns}`).toBeCloseTo(wayTo(turns, k) + (exit_mm - wayTo(turns, k)) * left, 5));
      }
      expect(rootsAt(wound(0.6))).toHaveLength(24);
    }
  });

  it.each([["the thread's way", {}], ["the other way round", COUNTER.more]] as const)("goes on from where its own fiber on the body has come to, also of a band with a count, which starts closer: wound %s", (_, way) => {
    const { strand, shell } = made("fibers", 0.9, 0.4, { more: { ...way, twistFibers: undefined, count: 8 } });
    const wounds = pointsOf(shell.fibers!.barbs);
    for (const turns of [0.7, 1, 1.4, 2, 3.7, 5]) {
      barbsAt(strand, wound(turns)).forEach((fiber, k) => {
        // The fibers begin evenly spaced round the armature, and leave it on the tier's side.
        const gone = turns - (sideOf(way) + k / 8) % 1;
        if (gone < 0) return;
        const [on, at] = [wounds[k]!, (gone / 5) * (wounds[k]!.length - 1)];
        const p = Math.min(on.length - 2, Math.floor(at));
        expect(fiber[ON_BODY - 1]![0], `fiber ${k} at ${turns}`).toBeCloseTo(on[p]![0] + (on[p + 1]![0] - on[p]![0]) * (at - p), 2);
      });
    }
  });

  it("begins under the slanted end of the band, which is further back the nearer the front a fiber is wound", () => {
    const { strand } = made("fibers", 0.9, 0.4);
    // The slant is 0.22 of a turn long, over a smooth step of the band's width (front.ts).
    const smooth = (t: number): number => t * t * (3 - 2 * t);
    barbsAt(strand, wound(3)).forEach((fiber, k) => {
      const behind = (k / 24 + 0.25) % 1;
      const turnOf = ([, y, z]: Point): number => Math.atan2(z, y) / TWO_PI;
      const back = (((turnOf(fiber[ON_BODY - 1]!) - turnOf(fiber[0]!)) % 1) + 1) % 1;
      expect(smooth(Math.min(1, (back - 0.04) / 0.22))).toBeCloseTo(1 - behind, 3);
    });
  });

  it("comes out from under the thread that holds it, where the held fiber ends, until the first turn has gone over it, and from the body from then on, whichever way round the body goes", () => {
    for (const [kind, way] of [["fibers", {}], ["herls", {}], ["fibers", COUNTER], ["herls", COUNTER]] as const) {
      const { strand, hold, zone_mm } = made(kind, 0.9, 0.4, way);
      const ends = pointsOf(hold.fibers).map((fiber) => fiber.at(-1)!);
      for (const pose of [HANGS, TAKEN]) {
        barbsAt(strand, pose).forEach((fiber, k) => {
          const [x, y, z] = fiber[0]!;
          // 0.06 mm in from the edge of the thread, on the held fiber.
          expect(x).toBeCloseTo(hold.exit_mm - 0.06, 5);
          expect(x).toBeGreaterThan(hold.span.from * zone_mm);
          expect([y, z]).toEqual([expect.closeTo(ends[k]![1], 5), expect.closeTo(ends[k]![2], 5)]);
        });
      }
      barbsAt(strand, wound(1)).forEach((fiber, k) => expect(far(fiber[0]!, ends[k]!)).toBeGreaterThan(0.1));
    }
  });

  it("leaves the armature where the thread lets it go, also where that is some way into the body, until it is wound", () => {
    // A body drawn so thin at its start that its bind lies further in, and one that is thick enough there.
    const thinTo = (station: number): Made => made("fibers", 0.9, 0.4, { drawnAt: (at) => (at > station ? 0 : 9) });
    for (const [{ strand, hold, zone_mm }, in_mm] of [[thinTo(0.88), 0.23], [thinTo(0.95), 0]] as const) {
      expect(0.9 * zone_mm - hold.exit_mm).toBeGreaterThanOrEqual(in_mm);
      expect(0.9 * zone_mm - hold.exit_mm).toBeLessThan(in_mm + 0.05);
      for (const pose of [HANGS, TAKEN]) for (const fiber of barbsAt(strand, pose)) expect(fiber[ON_BODY - 1]![0]).toBeCloseTo(hold.exit_mm, 5);
      // The first of them to go round is at the body's start by then, the tie-in left behind.
      expect(Math.max(...barbsAt(strand, wound(0.6)).map((fiber) => fiber[ON_BODY - 1]![0]))).toBeCloseTo(0.9 * zone_mm, 5);
    }
  });
});

describe("L2 and L3: which way it goes", () => {
  it.each(bodies)("$name: at every whole turn all of the free part is on the tier's side, straight up, or straight down where it goes the other way round, and between them it goes round", ({ of }) => {
    const { strand } = made(...of);
    const up = of[3] ? -1 : 1;
    /** The way the bundle goes: from the middle of the fibers where they have gathered to the middle of their last points. */
    const wayOf = (pose: StrandPose): Point => {
      const fibers = barbsAt(strand, pose);
      const middle = (k: number): Point => [0, 1, 2].map((i) => fibers.reduce((sum, fiber) => sum + fiber[k]![i]!, 0) / fibers.length) as unknown as Point;
      const [a, b] = [middle(14), middle(16)];
      return [0, 1, 2].map((i) => (b[i]! - a[i]!) / far(a, b)) as unknown as Point;
    };
    const degreesFrom = (way: Point, to: Point): number => (Math.acos(Math.min(1, way[0] * to[0] + way[1] * to[1] + way[2] * to[2])) * 180) / Math.PI;
    for (let turn = 0; turn <= 5; turn++) {
      const pose = wound(turn);
      expect(degreesFrom(wayOf(pose), [0, up, 0])).toBeLessThan(1);
      for (const fiber of barbsAt(strand, pose)) for (const [, , z] of fiber.slice(ON_BODY)) expect(z).toBeLessThan(0);
      if (turn < 5) expect(degreesFrom(wayOf(wound(turn + 0.25)), [0, 0, 1])).toBeLessThan(1);
      if (turn < 5) expect(degreesFrom(wayOf(wound(turn + 0.5)), [0, -up, 0])).toBeLessThan(1);
    }
    // It hangs straight down whichever way it will go, and half way up it points at the tier. Where it sets off downward it is drawn out toward the tier by 0.12 of a turn, and let down again.
    expect(degreesFrom(wayOf(HANGS), [0, -1, 0])).toBeLessThan(1);
    const [half, quarter] = [0.5, 0.25].map((take) => wayOf({ ...HANGS, take })) as [Point, Point];
    if (of[3]) {
      const [out, less] = [0.12 * TWO_PI, 0.06 * TWO_PI];
      expect(degreesFrom(half, [0, -Math.cos(out), -Math.sin(out)])).toBeLessThan(1);
      expect(degreesFrom(quarter, [0, -Math.cos(less), -Math.sin(less)])).toBeLessThan(1);
      expect(moved(strandAt(strand, { ...HANGS, take: 0.75 }), strandAt(strand, { ...HANGS, take: 0.25 }))).toBeLessThan(EPS);
      expect(moved(strandAt(strand, TAKEN), strandAt(strand, HANGS))).toBeLessThan(EPS);
    } else expect(degreesFrom(half, [0, 0, -1])).toBeLessThan(1);
  });

  it("gathers into a round bundle beside the body: 1.05 times as wide as the fibers packed, or 1.3 herls", () => {
    for (const [kind, bundle_mm] of [["fibers", 1.05 * 0.04 * Math.sqrt(24)], ["herls", 1.3 * 0.12]] as const) {
      const { strand, hold: { core }, zone_mm } = made(kind, 0.9, 0.4);
      const lies_mm = kind === "fibers" ? 0.04 : 0.4 * 0.12;
      const gathered = barbsAt(strand, wound(3)).map((fiber) => fiber[14]!);
      const middle = [0, 2].map((i) => gathered.reduce((sum, point) => sum + point[i]!, 0) / gathered.length) as [number, number];
      const widest = Math.max(...gathered.map(([x, , z]) => Math.hypot(x - middle[0], z - middle[1])));
      expect(widest).toBeLessThan(1.02 * bundle_mm);
      expect(widest).toBeGreaterThan(0.6 * bundle_mm);
      // Its middle is one radius out from where it leaves, so its near side goes by the body.
      expect(-middle[1]).toBeCloseTo(profileRadiusAt(core, middle[0] / zone_mm) + lies_mm + bundle_mm, 1);
    }
  });

  it.each(bodies)("$name: sets off with the slope of the winding, which comes on over the first quarter of a turn and goes off as it is tied down", ({ of }) => {
    const { strand, params, zone_mm } = made(...of);
    const pitch_mm = ((params.to - params.from) * zone_mm) / params.turns;
    /** How far along the zone the fibers are together at their first free points, and how far they would be with all of the winding's slope. */
    const slopeAt = (pose: StrandPose): readonly [is: number, would: number] => {
      const fibers = barbsAt(strand, pose);
      const mean = (of: (fiber: Point[]) => number): number => fibers.reduce((sum, fiber) => sum + of(fiber), 0) / fibers.length;
      return [
        mean((fiber) => fiber[ON_BODY]![0] - fiber[ON_BODY - 1]![0]),
        mean((fiber) => {
          const [, y, z] = fiber[ON_BODY - 1]!;
          // How far on it is along the bundle, which goes along a tangent: the rest is out from the axis.
          const on_mm = Math.abs(fiber[ON_BODY]![1]! * -z + fiber[ON_BODY]![2]! * y) / Math.hypot(y, z);
          return ((pitch_mm / (TWO_PI * Math.hypot(y, z))) * on_mm * (1 - on_mm / 1.6) ** 2);
        }),
      ];
    };
    for (const turns of [0.25, 1, 2.3, 5]) {
      const [is, would] = slopeAt(wound(turns));
      // Not quite one: the fibers are not all as long, so they are not all as far on.
      expect(is / would).toBeCloseTo(1, 1);
      expect(Math.abs(is)).toBeGreaterThan(0.08);
    }
    const [half, whole] = slopeAt(wound(0.125));
    expect(half / whole).toBeCloseTo(0.5, 1);
    for (const pose of [HANGS, TAKEN, tiedDown(5, 1)]) expect(slopeAt(pose)[0]).toBeCloseTo(0, 2);
  });

  it("turns with a twisted band, and does not with one that is wound flat", () => {
    /** How far its first fiber goes round the bundle from one place along it to another, seen from the hook. */
    const turnsBy = (strand: Strand): number => {
      const fibers = barbsAt(strand, wound(3));
      const round = (k: number): number => Math.atan2(fibers[0]![k]![2] - fibers.reduce((sum, fiber) => sum + fiber[k]![2]!, 0) / fibers.length, fibers[0]![k]![0] - fibers.reduce((sum, fiber) => sum + fiber[k]![0]!, 0) / fibers.length);
      return round(15) - round(13);
    };
    /** And how far a fiber goes round its rope in the body, over a thirtieth of a turn on: from out to the side toward the front, or toward the rear. */
    const ropeTurnsBy = ({ shell, params, zone_mm }: Made): number => {
      const { barbs } = shell.fibers!;
      // The three of the first rope, half way along: how far each is from their middle, out from the axis and along it.
      const [first, second, third] = [0, 1, 2].map((f) => Math.round((barbs.starts[f]! + barbs.starts[f + 1]!) / 2));
      const angleAt = (k: number): number => {
        const places = [first!, second!, third!].map((p) => [Math.hypot(barbs.positions[3 * (p + k) + 1]!, barbs.positions[3 * (p + k) + 2]!), barbs.positions[3 * (p + k)]!] as const);
        const middle = [0, 1].map((i) => places.reduce((sum, place) => sum + place[i]!, 0) / 3);
        return Math.atan2(places[0]![0] - middle[0]!, places[0]![1] - middle[1]!);
      };
      expect(params.turns).toBe(5);
      expect(zone_mm).toBe(11.5);
      const by = angleAt(1) - angleAt(0);
      return Math.atan2(Math.sin(by), Math.cos(by));
    };
    for (const [from, to, way] of [[0.9, 0.4, -1], [0.2, 0.7, 1]] as const) {
      const all = made("fibers", from, to);
      expect(way * turnsBy(all.strand)).toBeGreaterThan(0.15);
      // Out from the axis is away from the hook there, which is -z, so round the bundle it is the other way about.
      expect(Math.sign(-ropeTurnsBy(all))).toBe(Math.sign(turnsBy(all.strand)));
      expect(Math.abs(turnsBy(made("fibers", from, to, { more: { twistFibers: false } }).strand))).toBeLessThan(0.05);
    }
  });

  it.each(bodies)("$name: goes from one move into the next without a jump, and nowhere faster than its end goes round", ({ of }) => {
    const { strand } = made(...of);
    const near = 1e-9;
    for (const [a, b] of [[TAKEN, wound(near)], [wound(5), tiedDown(5, near)], [tiedDown(5, 1), { ...tiedDown(5, 1), lift: near }]] as const) expect(moved(strandAt(strand, a), strandAt(strand, b))).toBeLessThan(1e-6);
    // Its end goes round 4.5 mm from the axis at the most, and its slope comes on as it does.
    let before = strandAt(strand, TAKEN);
    for (let step = 1; step <= 500; step++) {
      const now = strandAt(strand, wound(step / 100));
      expect(moved(before, now)).toBeLessThan((TWO_PI * 5.2) / 100);
      before = now;
    }
  });
});

type Triple = readonly number[];
const dot = (a: Triple, b: Triple): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const unit = (value: number): number => Math.min(1, Math.max(0, value));
/** How near two straight pieces come to each other: `a` and the way `u` from there, `b` and the way `v`. */
function apart(a: Triple, u: Triple, b: Triple, v: Triple): number {
  const w = a.map((value, i) => value - b[i]!);
  const [uu, vv, uv, uw, vw] = [dot(u, u), dot(v, v), dot(u, v), dot(u, w), dot(v, w)];
  const across = uu * vv - uv * uv;
  let s = across > 1e-12 ? unit((uv * vw - uw * vv) / across) : 0;
  const t = unit((uv * s + vw) / vv);
  s = unit((uv * t - uw) / uu);
  return Math.hypot(...w.map((value, i) => value + s * u[i]! - t * v[i]!));
}

/** How near the free part of a body's free end comes to the armature beside it, over all its poses until it is tied off, or over those in which it is held aside, or lifted to be cut. */
function clearance({ geometry, strand, params: { turns }, zone_mm }: Made, how: "wound" | "aside" | "lifted" = "wound"): number {
  const zone = geometry.tyingZone;
  const wires = geometry.paths.flatMap((path, index) => {
    const { count, s_mm, positions: p, radii_mm } = samplePath(path);
    const pieces = Array.from({ length: count - 1 }, (_, k) => {
      const [a, b] = [Array.from(p.subarray(3 * k, 3 * k + 3)), Array.from(p.subarray(3 * k + 3, 3 * k + 6))];
      return { a, b, v: b.map((value, i) => value - a[i]!), r: Math.max(radii_mm[k]!, radii_mm[k + 1]!), past: index !== zone.path || s_mm[k]! >= zone.start_mm + zone_mm - 1e-6 };
    });
    // What is nearer the axis than this is the shank, or the bend where it leaves it.
    return pieces.filter(({ a, b, v, past }) => past && dot(v, v) > 0 && Math.min(Math.hypot(a[1]!, a[2]!), Math.hypot(b[1]!, b[2]!)) > 1);
  });
  const poses = [...Array.from({ length: 13 }, (_, k) => ({ ...HANGS, take: k / 12 })), ...Array.from({ length: 24 * turns + 1 }, (_, k) => wound(k / 24)), ...[0.1, 0.2, 0.3, 1].map((tie) => tiedDown(turns, tie))];
  const held = [0.25, 0.5, 0.75, 1].flatMap((aside) => [HANGS, wound(turns), tiedDown(turns, 0.5), tiedDown(turns, 1)].map((pose) => ({ ...pose, aside })));
  const lifted = Array.from({ length: 21 }, (_, k): StrandPose => ({ ...tiedDown(turns, 1), aside: 1, lift: k / 20 }));
  let least = Infinity;
  for (const pose of how === "aside" ? held : how === "lifted" ? lifted : poses) {
    const { barbs } = strandAt(strand, pose);
    pointsOf(barbs).forEach((fiber, f) => {
      for (let k = ON_BODY; k < 16; k++) {
        const u = fiber[k + 1]!.map((value, i) => value - fiber[k]![i]!);
        for (const { a, v, r } of wires) least = Math.min(least, apart(fiber[k]!, u, a, v) - r - barbs.radii_mm[17 * f + k]!);
      }
    });
  }
  return least;
}

const hooks = Object.entries(library).flatMap(([id, armature]) => (armature.kind === "hook" ? Object.keys(armature.sizes).map((size) => ({ id, size, armature: armature as Armature })) : []));

describe("L4: how long it is", () => {
  it.each(hooks)("$id size $size: goes clear past every other part of the hook by 0.2 mm, wound either way, in every pose, and of the bend by 0.05 where it is held aside, and by 0.2 again on its way to be cut", ({ size, armature }) => {
    for (const of of [["fibers", 1, 0.4], ["herls", 1, 0.4], ["herls", 0.4, 1], ["fibers", 1, 0.4, COUNTER], ["herls", 0.4, 1, COUNTER]] as readonly Of[]) {
      const [kind, from, to, way] = of;
      const body = made(kind, from, to, { armature, size, more: { turns: 3, ...way?.more } });
      expect(clearance(body)).toBeGreaterThan(0.2);
      // Held aside at the very bend of a bare hook, it goes past the side of that, closer but clear of it.
      expect(clearance(body, "aside")).toBeGreaterThan(0.05);
      expect(clearance(body, "lifted")).toBeGreaterThan(0.2);
      expect(body.strand.length_mm).toBeLessThanOrEqual(FREE_END_MM);
      expect(body.strand.length_mm).toBeGreaterThan(2);
    }
  });

  it("is 4 mm where nothing is in its way, and shorter where a hook's point is, by as much as it leaves the body off the axis", () => {
    expect([made("fibers", 0.4, 0.1).strand.length_mm, made("herls", 0.4, 0.1).strand.length_mm]).toEqual([4, 4]);
    const { strand, shell, geometry } = made("fibers", 1, 0.4);
    // The wire beside it is the least distance from the axis of the hook's point, 0.3 mm of which stay free.
    const { positions, radii_mm, count } = samplePath(geometry.paths[geometry.tyingZone.path]!);
    const beside = Math.min(...Array.from({ length: count }, (_, k) => (positions[3 * k]! < geometry.tyingZone.length_mm + 0.45 && Math.hypot(positions[3 * k + 1]!, positions[3 * k + 2]!) > 1 ? Math.hypot(positions[3 * k + 1]!, positions[3 * k + 2]!) - radii_mm[k]! : Infinity)));
    const out = Math.max(...shell.over.radii_mm) + 2 * 1.05 * 0.04 * Math.sqrt(24);
    expect(strand.length_mm).toBeCloseTo(Math.sqrt((beside - 0.3) ** 2 - out ** 2), 1);
    expect(strand.length_mm).toBeLessThan(4);
  });

  it("there is none where less than a millimetre has room: a body so thick that it fills the hook's gape", () => {
    const thick = (r_mm: number) => tied("fibers", 1, 0.4, { more: { profile: { type: "constant", r_mm } } }).strand;
    expect(thick(3.4)!.length_mm).toBeGreaterThan(1);
    for (const r_mm of [3.5, 4, 5]) expect(thick(r_mm)).toBeUndefined();
  });

  it("its fibers differ by up to three tenths, end at 0.3 of their thickness, and a quill is less than half as thick from a third of the way on", () => {
    const { strand } = made("fibers", 0.4, 0.1);
    const lengths = barbsAt(strand, wound(2)).map((fiber) => fiber.at(-1)![1]);
    expect(Math.max(...lengths)).toBeLessThan(4.06);
    expect(Math.min(...lengths)).toBeGreaterThan(0.7 * 4);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(0.6);
    expect(strand.rest.barbs.radii_mm[0]).toBeCloseTo(0.04, 6);
    expect(strand.rest.barbs.radii_mm[16]).toBeCloseTo(0.3 * 0.04, 6);
    const quill = made("herls", 0.4, 0.1).strand.rest.barbs.radii_mm;
    expect([quill[ON_BODY - 1], quill[ON_BODY + 2]]).toEqual([expect.closeTo(0.12, 6), expect.closeTo(0.45 * 0.12, 6)]);
  });
});

describe("L5: beside a bead", () => {
  const geometry = buildArmature(nymph, "14");
  const seated = bead({ material: LIBRARY_BEAD, station: 0 }, geometry, bareRadiusProfile(geometry), 0, materials);
  const keepOut: KeepOut = { ...seated.keepOut, by: "bead" };

  it.each(["fibers", "herls"] as const)("%s wound up to one keep their bundle's radius and a fiber clear of it, and with no bead they go straight on", (kind) => {
    const to = keepOut.rear!;
    const beside = (keepOuts: readonly KeepOut[]): number => {
      const { strand } = made(kind, 0.6, to, { keepOuts, more: { turns: 3 } });
      return Math.min(...barbsAt(strand, tiedDown(3, 1)).flatMap((fiber) => fiber.slice(13).map(([x]) => x))) - to * 11.5;
    };
    // The outermost fibers of the bundle touch the plane the bead's keep-out ends at, less the fiber it keeps off.
    const lies_mm = kind === "fibers" ? 0.04 : 0.4 * 0.12;
    expect(beside([keepOut])).toBeGreaterThanOrEqual(lies_mm - EPS);
    expect(beside([])).toBeLessThan(lies_mm);
    // It is the bundle that lies further off, as round as ever, and not its fibers that are pressed flat on that plane.
    const across = (keepOuts: readonly KeepOut[]): number => {
      const at = barbsAt(made(kind, 0.6, to, { keepOuts, more: { turns: 3 } }).strand, tiedDown(3, 1)).map((fiber) => fiber[14]![0]);
      return Math.max(...at) - Math.min(...at);
    };
    expect(across([keepOut])).toBeCloseTo(across([]), 5);
  });

  it.each(["fibers", "herls"] as const)("%s wound to the rear up to a bead that is behind them keep clear of that as well", (kind) => {
    const behind = bead({ material: LIBRARY_BEAD, station: 0.62 }, geometry, bareRadiusProfile(geometry), 0, materials);
    const to = behind.keepOut.front!;
    const beside = (keepOuts: readonly KeepOut[]): number => {
      const { strand } = made(kind, 0.3, to, { keepOuts, more: { turns: 3 } });
      return to * 11.5 - Math.max(...barbsAt(strand, tiedDown(3, 1)).flatMap((fiber) => fiber.slice(13).map(([x]) => x)));
    };
    const lies_mm = kind === "fibers" ? 0.04 : 0.4 * 0.12;
    expect(beside([{ ...behind.keepOut, by: "bead" }])).toBeGreaterThanOrEqual(lies_mm - EPS);
    expect(beside([])).toBeLessThan(lies_mm);
  });

  it.each(["fibers", "herls"] as const)("%s: no part of one is in the bead's metal, in any pose", (kind) => {
    const { strand } = made(kind, 0.6, keepOut.rear!, { keepOuts: [keepOut], more: { turns: 3 } });
    // The metal is the bead's sphere, 3 mm across, up to the plane of its rear rim.
    const rim = seated.span.to * 11.5;
    const middle = seated.seat.frame.position[0];
    for (const pose of [HANGS, TAKEN, ...Array.from({ length: 73 }, (_, k) => wound(k / 24)), tiedDown(3, 0.2), tiedDown(3, 1), { ...tiedDown(3, 0.5), aside: 1 }]) {
      for (const fiber of barbsAt(strand, pose)) for (const [x, y, z] of fiber) expect(x > rim || Math.hypot(x - middle, y, z) > 1.5).toBe(true);
    }
  });
});

describe("L6: the end", () => {
  it.each(bodies)("$name: tied down, every one goes in under the turns that hold it, and none lies over what they lie on", ({ of }) => {
    const { strand, off, zone_mm } = made(...of);
    const [front, rear] = [off!.wrap.span.from * zone_mm, off!.wrap.span.to * zone_mm];
    const radius_mm = of[0] === "fibers" ? 0.04 : 0.4 * 0.12;
    for (const tie of [0.4, 0.7, 1]) {
      for (const fiber of barbsAt(strand, tiedDown(5, tie))) {
        const [x, y, z] = fiber[ON_BODY - 1]!;
        expect(Math.hypot(y, z) + radius_mm).toBeCloseTo(off!.wrap.level_mm, 5);
        expect(x).toBeGreaterThan(front);
        expect(x).toBeLessThan(rear);
        // Those that come from under the body are no higher in the band either.
        for (const [at, py, pz] of fiber.slice(0, ON_BODY)) if (at > front && at < rear) expect(Math.hypot(py, pz) + radius_mm).toBeLessThanOrEqual(off!.wrap.level_mm + EPS);
      }
    }
    // Before the turns go on they are where the winding left them.
    expect(barbsAt(strand, tiedDown(5, 0)).every((fiber) => fiber[ON_BODY - 1]![0] > front && fiber[ON_BODY - 1]![0] < rear)).toBe(false);
  });

  it("without a tie-off they stay where the winding left them", () => {
    // Half a millimetre of a body between two walls: no room past its end, and more than a third of it for a notch.
    const walls = (g: ArmatureGeometry): RadiusProfile => {
      const radii_mm = Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => (i / last < 0.448 ? 1.5 : bareRadiusProfile(g).radii_mm[i]!));
      return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
    };
    const { strand, off } = made("fibers", 0.53, 0.45, { on: walls, more: { turns: 1, profile: { type: "constant", r_mm: 0.9 } } });
    expect(off).toBeUndefined();
    const at = (tie: number): Point[] => barbsAt(strand, tiedDown(1, tie)).map((fiber) => fiber[ON_BODY - 1]!);
    expect(at(1)).toEqual(at(0));
  });
});

describe("L8: held aside", () => {
  /** How far along the armature and how far across it each fiber goes from its first free point to its end. */
  const goes = (strand: Strand, pose: StrandPose): readonly (readonly [along: number, across: number])[] =>
    barbsAt(strand, pose).map((fiber) => {
      const [a, b] = [fiber[ON_BODY]!, fiber[STRAND_POINTS - 1]!];
      return [b[0] - a[0], Math.hypot(b[1] - a[1], b[2] - a[2])];
    });

  it.each(bodies)("$name: leans 40 degrees along the armature toward where the body starts, as long as it was, while it hangs and while it is tied off, and nothing of it on the body moves", ({ of }) => {
    const { strand } = made(...of);
    const back = of[2] < of[1] ? 1 : -1;
    for (const pose of [HANGS, tiedDown(5, 0), tiedDown(5, 1)]) {
      const [upright, leaning] = [goes(strand, pose), goes(strand, { ...pose, aside: 1 })];
      leaning.forEach(([along, across], f) => {
        const [own, far_mm] = upright[f]!;
        // Its fibers gather into the bundle on the way, whichever way it points, so that part is as it was.
        expect((back * (along - own)) / Math.sin((40 * Math.PI) / 180)).toBeCloseTo(far_mm, 1);
        expect(across / Math.cos((40 * Math.PI) / 180)).toBeCloseTo(far_mm, 1);
      });
      const [still, held] = [pose, { ...pose, aside: 1 }].map((each) => barbsAt(strand, each).map((fiber) => fiber.slice(0, ON_BODY)));
      expect(held).toEqual(still);
    }
  });

  it("goes there gently, and a pose that says nothing of it has it upright", () => {
    const { strand } = made("herls", 0.9, 0.4);
    expect(strandAt(strand, { ...HANGS, aside: 0 })).toEqual(strandAt(strand, HANGS));
    const leaned = (aside: number): number => goes(strand, { ...HANGS, aside })[0]![0];
    const [none, all] = [leaned(0), leaned(1)];
    expect(all - none).toBeGreaterThan(1.7);
    expect((leaned(0.5) - none) / (all - none)).toBeGreaterThan(0.45);
    expect((leaned(0.5) - none) / (all - none)).toBeLessThan(0.6);
    for (const [aside, share] of [[0.05, 0.02], [0.95, 0.98]] as const) expect(Math.abs((leaned(aside) - none) / (all - none) - share)).toBeLessThan(0.02);
  });
});

describe("L10 and L11: lifted, and cut", () => {
  const ROPE = { more: { twistWithThread: true } } as const;
  const ends: readonly { readonly name: string; readonly of: Readonly<Parameters<typeof tied>> }[] = [...bodies, { name: "a rope wound to the front", of: ["herls", 0.9, 0.4, ROPE] }, { name: "a rope wound to the rear", of: ["herls", 0.2, 0.7, ROPE] }];
  /** The way it is held to be cut: up, a little to the front and toward the tier, or, a rope, down and back and toward the tier. */
  const wayOf = (strand: Strand): Point => {
    const way: Point = strand.loop ? [0.63, -0.6, -0.5] : [-0.22, 1, -0.2];
    return way.map((value) => value / Math.hypot(...way)) as unknown as Point;
  };
  const LIFTED = { ...tiedDown(5, 1), aside: 1, lift: 1 };
  const free = (fiber: readonly Point[]): readonly Point[] => fiber.slice(ON_BODY - 1);
  const longOf = (line: readonly Point[]): number => line.slice(1).reduce((sum, point, k) => sum + far(point, line[k]!), 0);
  const middleOf = (points: readonly Point[]): Point => [0, 1, 2].map((i) => points.reduce((sum, point) => sum + point[i]!, 0) / points.length) as unknown as Point;
  /** The way all of it goes from where it comes out from under the turns: the middle of its fibers' own. */
  const goesTo = (fibers: readonly (readonly Point[])[]): Point => {
    const ways = fibers.map((fiber) => {
      const [a, b] = [free(fiber)[0]!, fiber.at(-1)!];
      return b.map((value, i) => (value - a[i]!) / far(a, b)) as unknown as Point;
    });
    const all = middleOf(ways);
    return all.map((value) => value / Math.hypot(...all)) as unknown as Point;
  };

  it.each(ends)("$name: goes to the way it is held to be cut and to no other, as long as it was, and nothing of it on the body moves", ({ of }) => {
    const { strand } = made(...of);
    const [before, after] = [barbsAt(strand, { ...LIFTED, lift: 0 }), barbsAt(strand, LIFTED)];
    expect(dot(goesTo(before), wayOf(strand))).toBeLessThan(0.9);
    expect(dot(goesTo(after), wayOf(strand))).toBeGreaterThan(0.995);
    after.forEach((fiber, f) => {
      expect(fiber.slice(0, ON_BODY)).toEqual(before[f]!.slice(0, ON_BODY));
      expect(Math.abs(longOf(free(fiber)) - longOf(free(before[f]!)))).toBeLessThan(0.15);
    });
  });

  it.each(ends)("$name: goes there without a jump, and round by the tier's side where it hung the other way", ({ of }) => {
    const { strand } = made(...of);
    expect(strandAt(strand, { ...LIFTED, lift: 0 })).toEqual(strandAt(strand, { ...tiedDown(5, 1), aside: 1 }));
    const [from, to] = [goesTo(barbsAt(strand, { ...LIFTED, lift: 0 })), wayOf(strand)];
    let before = strandAt(strand, { ...LIFTED, lift: 0 });
    for (let k = 1; k <= 200; k++) {
      const now = strandAt(strand, { ...LIFTED, lift: k / 200 });
      expect(moved(before, now)).toBeLessThan(0.14);
      before = now;
    }
    if (dot(from, to) > -0.5) return;
    expect(goesTo(barbsAt(strand, { ...LIFTED, lift: 0.5 }))[2]).toBeLessThan(-0.8);
  });

  it("a pose that is trimmed and says nothing of being lifted is lifted all the way", () => {
    const { strand } = made("fibers", 0.9, 0.4);
    for (const trim of [0.01, 0.6]) expect(strandAt(strand, { ...tiedDown(5, 1), aside: 1, trim })).toEqual(strandAt(strand, { ...LIFTED, trim }));
  });

  it.each(ends)("$name: is cut where `cut` says, square to the way it goes, and at the moment of the cut nothing has moved", ({ of }) => {
    const { strand } = made(...of);
    const { cut } = strand;
    const [lifted, met] = [barbsAt(strand, LIFTED), strandAt(strand, { ...LIFTED, trim: 1e-6 })];
    cut.end.forEach((value, i) => expect(value).toBeCloseTo(wayOf(strand)[i]!, 9));
    expect(far(cut.at, middleOf(lifted.map((fiber) => free(fiber)[0]!)))).toBeCloseTo(strand.way.cut_mm, 1);
    expect(strandAt(strand, LIFTED)).not.toHaveProperty("stub");
    const goesOn = strand.loop ? 0.15 : 0;
    const [stubs, pieces] = [pointsOf(met.stub!), pointsOf(met.barbs)];
    pieces.forEach((piece, f) => {
      const [stub, own] = [stubs[f]!, free(lifted[f]!)];
      expect(stub[0]).toEqual(own[0]);
      // As far from where it comes out as it says, and the piece goes on from there: together they are the fiber that was held up.
      expect(Math.abs(far(stub.at(-1)!, own[0]!) - strand.way.cut_mm)).toBeLessThan(0.002);
      own.forEach((point, k) => {
        const now = free(piece)[k]!;
        if (far(point, own[0]!) > strand.way.cut_mm) expect(Math.abs(far(now, point) - goesOn)).toBeLessThan(1e-4);
        else expect(far(now, stub.at(-1)!) - goesOn).toBeLessThan(0.05);
      });
    });
  });

  it.each(ends)("$name: what is cut off goes with the hand, and what is left slips in under the turns", ({ of }) => {
    const { strand } = made(...of);
    const lifted = barbsAt(strand, LIFTED);
    // Up and toward the tier, or, a rope, on along its own way and down.
    const way = wayOf(strand);
    const gone = strand.loop ? [1.75 * way[0], 1.75 * way[1] - 2, 1.75 * way[2] - 0.8] : [0, 3.4, -1.2];
    const done = strandAt(strand, { ...LIFTED, trim: 1 });
    pointsOf(done.barbs).forEach((fiber, f) => fiber.at(-1)!.forEach((value, i) => expect(value - lifted[f]!.at(-1)![i]!).toBeCloseTo(gone[i]!, 5)));
    const long = (trim: number): number => longOf(pointsOf(strandAt(strand, { ...LIFTED, trim }).stub!)[0]!);
    expect(Math.abs(long(0.3) - strand.way.cut_mm)).toBeLessThan(0.1);
    expect([long(0.55) / long(0.3), long(0.8)]).toEqual([expect.closeTo(0.5, 1), 0]);
    // More than half of the way of what is cut off is left when it is half gone, and there is a gap at once.
    const at = (trim: number): number => far(barbsAt(strand, { ...LIFTED, trim })[0]!.at(-1)!, lifted[0]!.at(-1)!);
    expect(at(0.5) / at(1)).toBeLessThan(0.45);
    expect(at(0.2)).toBeGreaterThan(strand.loop ? 0.15 : 0.45);
  });

  it.each(ends)("$name: the fuzz of what is left stays on it and goes in with it, and the rest goes with its fiber", ({ of }) => {
    const { strand } = made(...of);
    const { hosts } = strand.way;
    const lifted = barbsAt(strand, LIFTED).flat();
    const points = lifted.length / strand.rest.barbs.fiberCount;
    const [was, now, done] = [LIFTED, { ...LIFTED, trim: 0.25 }, { ...LIFTED, trim: 1 }].map((pose) => pointsOf(strandAt(strand, pose).barbules));
    let [stays, goes] = [0, 0];
    hosts.forEach((on, f) => {
      const [a, b] = [lifted[Math.floor(on)]!, lifted[Math.floor(on) + 1]!];
      const host = a.map((value, i) => value + (on % 1) * (b[i]! - value)) as unknown as Point;
      const root = lifted[points * Math.floor(on / points) + ON_BODY - 1]!;
      if (far(host, root) < strand.way.cut_mm - 1e-4) {
        stays++;
        expect(far(now![f]![0]!, was![f]![0]!)).toBeLessThan(1e-5);
        for (const point of done![f]!) expect(far(point, root)).toBeLessThan(1e-5);
      } else if (far(host, root) > strand.way.cut_mm + 1e-4) {
        goes++;
        expect(far(now![f]![0]!, was![f]![0]!)).toBeGreaterThan(0.15);
      }
    });
    expect(stays).toBeGreaterThan(0);
    expect(goes).toBeGreaterThan(50);
  });

  it.each(ends.slice(-2))("$name: the two sides of its loop stay in one piece at the bottom, while it is lifted and while it goes", ({ of }) => {
    const { strand } = made(...of);
    /** The longest step from one point of the loop to the next on its free part, bottom and all. */
    const stepOf = (pose: StrandPose): number => {
      const loop = pointsOf(strandAt(strand, pose).loop!)[0]!.slice(ON_BODY - 1, 1 - ON_BODY);
      return Math.max(...loop.slice(1).map((point, k) => far(point, loop[k]!)));
    };
    const held = stepOf({ ...LIFTED, lift: 0 });
    for (let k = 1; k <= 20; k++) {
      expect(stepOf({ ...LIFTED, lift: k / 20 }), `lifted ${k / 20}`).toBeLessThan(held + 0.05);
      expect(stepOf({ ...LIFTED, trim: k / 20 }), `cut ${k / 20}`).toBeLessThan(held + 0.05);
    }
  });

  it("both sides of a rope's loop are cut with it, and go off with it", () => {
    const { strand } = made("herls", 0.9, 0.4, ROPE);
    const loopAt = (pose: StrandPose): Point[] => pointsOf(strandAt(strand, pose).loop!)[0]!;
    const [lifted, gone] = [loopAt(LIFTED), loopAt({ ...LIFTED, trim: 1 })];
    const way = wayOf(strand);
    const bottom = (lifted.length - 1) / 2;
    [1.75 * way[0], 1.75 * way[1] - 2, 1.75 * way[2] - 0.8].forEach((goes, i) => expect(gone[bottom]![i]! - lifted[bottom]![i]!).toBeCloseTo(goes, 5));
    const front = Math.min(...gone.map((point) => dot(point, way)));
    expect(front).toBeGreaterThan(dot(strand.cut.at, way) + 1);
  });
});

describe("L9: twisted up with a loop of the thread", () => {
  const TWISTED = { more: { twistWithThread: true } } as const;
  const ropes: readonly { readonly name: string; readonly of: Parameters<typeof tied> }[] = [
    { name: "to the front", of: ["herls", 0.9, 0.4, TWISTED] },
    { name: "to the rear", of: ["herls", 0.2, 0.7, TWISTED] },
    { name: "to the front the other way round", of: ["herls", 0.9, 0.4, { more: { ...TWISTED.more, ...COUNTER.more } }] },
  ];
  const BESIDE: StrandPose = { ...HANGS, loop: 1, twist: 0 };
  const loopAt = (strand: Strand, pose: StrandPose): Point[] => pointsOf(strandAt(strand, pose).loop!)[0]!;
  const longOf = (line: readonly Point[]): number => line.slice(1).reduce((sum, point, k) => sum + far(point, line[k]!), 0);
  /** Which way round its own middle a line of a rope goes as it runs on: 1 as a right-handed screw does, and -1 the other way. */
  const handOf = (lines: readonly Point[][], first: number, end: number): number => {
    const middle = (k: number): Point => [0, 1, 2].map((i) => lines.reduce((sum, line) => sum + line[k]![i]! / lines.length, 0)) as unknown as Point;
    let screw = 0;
    for (let k = first; k < end; k++) {
      const [m, n] = [middle(k), middle(k + 1)];
      const [on, a, b] = [[0, 1, 2].map((i) => n[i]! - m[i]!), [0, 1, 2].map((i) => lines[0]![k]![i]! - m[i]!), [0, 1, 2].map((i) => lines[0]![k + 1]![i]! - n[i]!)] as [number[], number[], number[]];
      screw += on[0]! * (a[1]! * b[2]! - a[2]! * b[1]!) + on[1]! * (a[2]! * b[0]! - a[0]! * b[2]!) + on[2]! * (a[0]! * b[1]! - a[1]! * b[0]!);
    }
    return Math.sign(screw);
  };

  it.each(ropes)("wound $name: a loop of thread is drawn out beside the herls, from nothing to a little longer than they are, on the side the body goes to and clear of them, with a round bottom", ({ of }) => {
    const { strand, params, hold } = made(...of);
    const onward = Math.sign(params.to - params.from);
    expect(new Set(strand.loop!.radii_mm)).toEqual(new Set([Math.fround(CORD)]));
    const none = loopAt(strand, { ...HANGS, loop: 0, twist: 0 });
    // Not drawn out, it is where it leaves the hook, but for how far that sets off.
    for (const point of none.slice(ON_BODY)) expect(far(point, none[ON_BODY]!)).toBeLessThan(0.5);
    const out = loopAt(strand, BESIDE);
    const herls = barbsAt(strand, BESIDE);
    const lowest = (line: readonly Point[]): number => Math.max(...line.map((point) => far(point, line[ON_BODY]!)));
    const longest = Math.max(...herls.map(lowest));
    // Its bottom stands clear past their tips, or a tier could not see that it is the longer.
    expect(lowest(out) / longest).toBeGreaterThan(1.07);
    expect(lowest(out) / longest).toBeLessThan(1.1);
    // Both its ends lie on the body where the bind is, a thread's width apart or so.
    const [begin, end] = [out[0]!, out.at(-1)!];
    expect(Math.abs(begin[0] - hold.exit_mm)).toBeLessThan(0.3);
    expect(far(begin, end)).toBeLessThan(0.15);
    // Clear of the herls once it is away from the hook: both its sides on the side the body goes to, and open.
    const half = (out.length - 1) / 2;
    const quarter = Math.round(half * 0.7);
    const middle_mm = herls.reduce((sum, herl) => sum + herl.at(-3)![0] / herls.length, 0);
    for (const point of out.slice(quarter, out.length - quarter)) expect(onward * (point[0] - middle_mm)).toBeGreaterThan(0.6);
    expect(far(out[quarter]!, out[out.length - 1 - quarter]!)).toBeCloseTo(0.44, 1);
    // The bottom bends the same everywhere, and nowhere sharply.
    const bends = Array.from({ length: 9 }, (_, k) => {
      const [a, b, c] = [out[half - 5 + k]!, out[half - 4 + k]!, out[half - 3 + k]!];
      const [on, next] = [[0, 1, 2].map((i) => b[i]! - a[i]!), [0, 1, 2].map((i) => c[i]! - b[i]!)] as [number[], number[]];
      return (Math.acos(Math.min(1, on.reduce((sum, value, i) => sum + value * next[i]!, 0) / (Math.hypot(...on) * Math.hypot(...next)))) * 180) / Math.PI;
    });
    expect(Math.max(...bends)).toBeLessThan(25);
    expect(bends.reduce((sum, bend) => sum + bend, 0)).toBeGreaterThan(140);
  });

  it.each(ropes)("wound $name: twisting brings the loop in among the herls and turns them all round each other, the way the body's rope goes, and none gets longer or shorter by more than a sixteenth", ({ of }) => {
    const { strand, shell } = made(...of);
    const rest = longOf(loopAt(strand, BESIDE));
    const herls = barbsAt(strand, BESIDE).map((herl) => longOf(herl.slice(ON_BODY)));
    for (let k = 0; k <= 20; k++) {
      const pose = { ...BESIDE, twist: k / 20 };
      expect(Math.abs(longOf(loopAt(strand, pose)) / rest - 1), `twist ${k / 20}`).toBeLessThan(0.0625);
      barbsAt(strand, pose).forEach((herl, j) => expect(Math.abs(longOf(herl.slice(ON_BODY)) / herls[j]! - 1), `twist ${k / 20}, herl ${j}`).toBeLessThan(0.0625));
    }
    const twisted = { ...BESIDE, twist: 1 };
    const [rope, loop] = [barbsAt(strand, twisted), loopAt(strand, twisted)];
    // Away from the hook the herls' points lie round one line straight down, all as far from it, and the loop's lie as near to it.
    const ends = [ON_BODY + 9, ON_BODY + 17] as const;
    const middle = (k: number): Point => [0, 1, 2].map((i) => rope.reduce((sum, herl) => sum + herl[k]![i]! / rope.length, 0)) as unknown as Point;
    const [x, z] = ([0, 2] as const).map((i) => {
      const across = rope.flatMap((herl) => herl.slice(ends[0], ends[1] + 1).map((point) => point[i]));
      return (Math.min(...across) + Math.max(...across)) / 2;
    }) as [number, number];
    const offLine = (point: Point): number => Math.hypot(point[0] - x, point[2] - z);
    const off = rope.flatMap((herl) => herl.slice(ends[0], ends[1] + 1).map(offLine));
    expect(Math.min(...off)).toBeGreaterThan(0.1);
    expect(Math.max(...off)).toBeLessThan(0.2);
    for (const point of loop.slice(ON_BODY + 9, ON_BODY + 14)) expect(offLine(point)).toBeLessThan(0.2);
    // They are drawn together as they are twisted: they hung further apart.
    const shortest = Math.max(...rope.map((herl) => herl.at(-1)![1]));
    const downAt = (herl: readonly Point[], y: number): Point => {
      const k = herl.findIndex((point, i) => i >= ON_BODY && point[1] < y);
      const share = (herl[k - 1]![1] - y) / (herl[k - 1]![1] - herl[k]![1]);
      return [0, 1, 2].map((i) => herl[k - 1]![i]! + (herl[k]![i]! - herl[k - 1]![i]!) * share) as unknown as Point;
    };
    const apart = (lines: readonly Point[][]): number => far(downAt(lines[0]!, shortest + 0.2), downAt(lines[1]!, shortest + 0.2));
    expect(apart(barbsAt(strand, BESIDE)) / apart(rope)).toBeCloseTo(1.6, 1);
    // Each goes once round the others in just under 2 mm of its way down.
    const roundIt = ([px, , pz]: Point): number => Math.atan2(pz - z, px - x);
    let turned = 0;
    for (let k = ends[0]; k < ends[1]; k++) turned += Math.abs(((roundIt(rope[0]![k + 1]!) - roundIt(rope[0]![k]!) + 3 * Math.PI) % TWO_PI) - Math.PI);
    const mmEach = (TWO_PI * (rope[0]![ends[0]]![1] - rope[0]![ends[1]]![1])) / turned;
    expect(mmEach).toBeGreaterThan(1.7);
    expect(mmEach).toBeLessThan(2);
    // The same way round as on the body, and none of that before.
    const body = pointsOf(shell.fibers!.barbs);
    expect(handOf(rope, ...ends)).toBe(handOf(body, 40, 90));
    expect(handOf(body, 40, 90)).not.toBe(0);
    const turnedBy = (pose: StrandPose): number => {
      const [first, end] = [ends[0], ends[1]].map((k) => {
        const [herl, on] = [barbsAt(strand, pose)[0]![k]!, [0, 1, 2].map((i) => barbsAt(strand, pose).reduce((sum, each) => sum + each[k]![i]! / 3, 0))];
        return herl[0] - on[0]!;
      }) as [number, number];
      return Math.abs(first - end);
    };
    expect(turnedBy(BESIDE)).toBeLessThan(0.02);
  });

  it.each(ropes)("wound $name: all its herls leave the body at one place, which is the middle of the rope that is wound there, also while that steps over to its next turn", ({ of }) => {
    const { strand, shell, params } = made(...of);
    const barbs = pointsOf(shell.fibers!.barbs);
    const pieces = barbs[0]!.length - 1;
    const behind = sideOf(params);
    for (let turns = 1; turns <= 5; turns += 1 / 32) {
      const leave = barbsAt(strand, wound(turns)).map((herl) => herl[ON_BODY - 1]![0]);
      expect(Math.max(...leave) - Math.min(...leave)).toBeLessThan(1e-6);
      const k = Math.round(((turns - behind) / 5) * pieces);
      const middle_mm = barbs.reduce((sum, herl) => sum + herl[k]![0] / barbs.length, 0);
      expect(Math.abs(leave[0]! - middle_mm), `after ${turns} turns`).toBeLessThan(0.02);
    }
  });

  it("a pose that says neither has the loop drawn out and twisted, and goes on as any other: nothing jumps on its way", () => {
    const { strand } = made("herls", 0.9, 0.4, TWISTED);
    expect(strandAt(strand, HANGS)).toEqual(strandAt(strand, { ...HANGS, loop: 1, twist: 1 }));
    expect(strandAt(strand, { ...HANGS, loop: 0, twist: 0 })).toEqual({ ...strand.rest, loop: strand.loop });
    // From one pose to the next, each a hundredth further, no point goes further than its share of the way.
    const steps = 100;
    for (const at of [(k: number): StrandPose => ({ ...HANGS, aside: 1, loop: k / steps, twist: 0 }), (k: number): StrandPose => ({ ...HANGS, twist: k / steps }), (k: number): StrandPose => ({ ...HANGS, take: k / steps })]) {
      let before: StrandPose = at(0);
      for (let k = 1; k <= steps; k++) {
        const [was, is] = [strandAt(strand, before), strandAt(strand, at(k))];
        for (const [a, b] of [[was.barbs, is.barbs], [was.loop!, is.loop!]] as const) {
          const to = pointsOf(b).flat();
          expect(Math.max(...pointsOf(a).flat().map((point, p) => far(point, to[p]!)))).toBeLessThan(0.25);
        }
        before = at(k);
      }
    }
  });

  it("there is no loop where the herls are not twisted, or of fibers, and a pose that says something of one changes nothing there", () => {
    for (const kind of ["fibers", "herls"] as const) {
      const { strand } = made(kind, 0.9, 0.4);
      expect(strand).not.toHaveProperty("loop");
      expect(strandAt(strand, { ...TAKEN, loop: 0.5, twist: 0.5 })).toEqual(strandAt(strand, TAKEN));
      expect(strandAt(strand, TAKEN)).not.toHaveProperty("loop");
    }
  });
});

describe("L7: its fuzz", () => {
  it.each(["fibers", "herls"] as const)("%s have barbules on the free part alone, that lean back to the body and stay on their fiber in every pose", (kind) => {
    const { strand } = made(kind, 0.9, 0.4);
    const { hosts } = strand.way;
    expect(strand.rest.barbules.fiberCount).toBe(hosts.length);
    expect(hosts.length).toBeGreaterThan(200);
    const [least, most] = kind === "fibers" ? [14, 28] : [45, 70];
    let opens = 0;
    for (const pose of [HANGS, TAKEN, wound(1.25), wound(3.4), tiedDown(5, 1)]) {
      const at = strandAt(strand, pose);
      const barbs = pointsOf(at.barbs).flat();
      pointsOf(at.barbules).forEach(([foot, , tip], f) => {
        const on = hosts[f]!;
        expect(on % 17).toBeGreaterThanOrEqual(ON_BODY);
        const [a, b] = [barbs[Math.floor(on)]!, barbs[Math.floor(on) + 1]!];
        const stands = [0, 1, 2].map((i) => a[i]! + (on % 1) * (b[i]! - a[i]!)) as unknown as Point;
        expect(far(foot!, stands)).toBeLessThan(0.13);
        if (pose.wound !== 1.25) return;
        // Made in this pose: how far it opens from the way back along its fiber.
        const [way, back] = [[0, 1, 2].map((i) => tip![i]! - foot![i]!), [0, 1, 2].map((i) => a[i]! - b[i]!)];
        opens += (Math.acos((way[0]! * back[0]! + way[1]! * back[1]! + way[2]! * back[2]!) / (Math.hypot(...way) * Math.hypot(...back))) * 180) / Math.PI / hosts.length;
      });
    }
    expect(opens).toBeGreaterThan(least);
    expect(opens).toBeLessThan(most);
  });

  it("a barbule grows lighter or darker as its fiber does there, and a herl's keeps its shade", () => {
    const { strand } = made("fibers", 0.9, 0.4);
    const [before, after] = [strandAt(strand, TAKEN), strandAt(strand, wound(5))];
    const shadeOn = ({ barbs }: FiberBundle, on: number): number => barbs.shade[Math.floor(on)]! + (on % 1) * (barbs.shade[Math.floor(on) + 1]! - barbs.shade[Math.floor(on)]!);
    let most = 0;
    strand.way.hosts.forEach((on, f) => {
      const p = before.barbules.starts[f]!;
      const fiber = shadeOn(after, on) - shadeOn(before, on);
      const [was, is] = [before.barbules.shade[p]!, after.barbules.shade[p]!];
      // Neither end of the scale is passed.
      if (is > 0 && is < 1) expect(is - was).toBeCloseTo(fiber, 5);
      most = Math.max(most, Math.abs(is - was));
    });
    expect(most).toBeGreaterThan(0.1);
    const herls = made("herls", 0.9, 0.4).strand;
    expect(strandAt(herls, wound(5)).barbules.shade).toEqual(strandAt(herls, TAKEN).barbules.shade);
  });

  it("has none of a material without barbules", () => {
    const { shell, params, geometry, hold, off } = made("fibers", 0.9, 0.4);
    const smooth = { ...materials[LIBRARY_FIBERS]!, barbuleDensity: 0 } as Material;
    expect(strandOf(shell, params, geometry, hold, off, 7, smooth, [])!.rest.barbules.fiberCount).toBe(0);
  });
});
