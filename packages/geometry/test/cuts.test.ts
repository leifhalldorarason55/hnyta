/**
 * Where each end is cut and how the scissors lie there, on every armature of
 * otherFlies.ts and every size in the library, also beside a thick body: the
 * blade that stays goes into nothing, neither blade goes into the hook, and the
 * thread in hand hangs outside them.
 *
 * What it should be is worked out here on its own, from the readings C1 to C7
 * in the header of cuts.ts: how far out a blade is comes from its rows, and how
 * high the fly is from the surface the step leaves.
 */
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  BLADE,
  BLADE_CORNERS,
  buildArmature,
  cutHanging,
  cutHeldUp,
  cutLoose,
  cutRope,
  freeThreadAt,
  goesUp,
  OPENS_DEG,
  PROFILE_SAMPLES,
  profileRadiusAt,
  TOOL_SIZE,
  type Cut,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
} from "../src/index";
import { farFrom, outOf, wiresOf } from "./clearance";
import { nymph } from "./fixtures";
import { moreFlies, otherFlies, type OtherFly } from "./otherFlies";

const flies = otherFlies();
const more = moreFlies();
const DEG = 180 / Math.PI;
/** How far behind the tips the blades turn, in millimetres as they are drawn. */
const PIN_MM = 27 * TOOL_SIZE;

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (from: Vec3, ...ways: readonly (readonly [Vec3, number])[]): Vec3 => ways.reduce<Vec3>((at, [way, far]) => [at[0] + way[0] * far, at[1] + way[1] * far, at[2] + way[2] * far], from);

type Kind = "loose" | "butts" | "fibers" | "rope" | "wing" | "hand";
interface Made {
  readonly fly: OtherFly;
  readonly step: number;
  readonly kind: Kind;
  readonly cut: Cut;
  /** The surface there is while it is cut. */
  readonly over: RadiusProfile;
}

/** What a step cuts off, if anything. */
function cutOf(outcome: StepOutcome): Pick<Made, "kind" | "cut" | "over"> | undefined {
  if (outcome.status !== "built") return undefined;
  if (outcome.kind === "thread" && outcome.start) return { kind: "loose", cut: outcome.start.cut, over: outcome.wrap.over };
  if (outcome.kind === "tail" && outcome.tail.butts) return { kind: "butts", cut: outcome.tail.butts.cut, over: outcome.tail.wrap.over };
  if (outcome.kind === "shell" && outcome.ties?.strand) return { kind: outcome.ties.strand.loop ? "rope" : "fibers", cut: outcome.ties.strand.cut, over: outcome.shell.over };
  if (outcome.kind === "wing_case" && outcome.wingCase.fromButts) return { kind: "wing", cut: outcome.wingCase.fromButts.cut, over: outcome.wingCase.wrap.over };
  return undefined;
}

const cuts: readonly (Made & { readonly name: string })[] = [...flies, ...more].flatMap((fly) => [
  ...fly.built.steps.flatMap((outcome, step) => {
    const cut = cutOf(outcome);
    return cut ? [{ name: `${fly.name}, ${outcome.step.id}`, fly, step, ...cut }] : [];
  }),
  ...fly.hands.flatMap(({ cut, pieces }) => {
    const step = pieces.at(-1)!.step;
    const outcome = fly.built.steps[step]!;
    return cut && outcome.status === "built" && outcome.kind === "whip" ? [{ name: `${fly.name}, the thread`, fly, step, kind: "hand" as const, cut, over: outcome.whip.over }] : [];
  }),
]);
const madeOf = (kind: Kind) => cuts.filter((made) => made.kind === kind);

/** The corners of a blade every tenth of a millimetre from its tip to its pin, `open` times all the way open for the one that moves, and its edge. */
function* bladeAt({ at, lies, opens, past_mm }: Cut, moves: boolean, open = 1): Generator<{ readonly behind_mm: number; readonly point: Vec3 }> {
  const turn = moves ? (OPENS_DEG / DEG) * open : 0;
  const pin = along(at, [lies, PIN_MM - past_mm]);
  const [ahead, out] = [along([0, 0, 0], [lies, -Math.cos(turn)], [opens, Math.sin(turn)]), along([0, 0, 0], [opens, Math.cos(turn)], [lies, Math.sin(turn)])];
  // The two halves are alike: the second is turned over about their length.
  const hand = moves ? 1 : -1;
  const thick = along([0, 0, 0], [cross(lies, opens), hand]);
  for (let behind_mm = 0; behind_mm <= PIN_MM; behind_mm += 0.1) {
    const row = Math.max(0, BLADE.findIndex(([far]) => far * TOOL_SIZE > behind_mm) - 1);
    const [a, b] = [BLADE[row]!, BLADE[row + 1]!];
    const share = (behind_mm / TOOL_SIZE - a[0]) / (b[0] - a[0]);
    const [, back, deep, edge] = a.map((value, i) => (value + (b[i]! - value) * share) * TOOL_SIZE) as [number, number, number, number];
    const middle = along(pin, [ahead, PIN_MM - behind_mm]);
    for (const [o, t] of [[edge, 0], [0, 0], ...BLADE_CORNERS.map(([share_, thick_]) => [share_ * back, thick_ * deep] as const)] as const) yield { behind_mm, point: along(middle, [out, hand * o], [thick, t]) };
  }
}

describe("which ends have a cut", () => {
  it("the nymph has all six, on every armature it is tied on, and the Red Frances those of what is built of it", () => {
    for (const { name } of flies.slice(0, -1)) expect(cuts.filter(({ fly }) => fly.name === name).map(({ kind }) => kind), name).toEqual(["loose", "butts", "fibers", "rope", "wing", "hand"]);
    expect(cuts.filter(({ fly }) => fly.name === "the Red Frances").map(({ kind }) => kind)).toEqual(["loose", "hand"]);
  });

  it("wire is broken and never cut: no coil, no wire that is tied in and no rib has one", () => {
    const wires = flies[0]!.built.steps.filter((outcome) => outcome.status === "built" && ["bead", "wire", "wire_tie_in", "rib"].includes(outcome.kind));
    expect(wires).toHaveLength(4);
    for (const outcome of wires) expect(Object.keys(outcome)).not.toContain("cut");
  });
});

describe("C5: how the scissors lie to what they cut", () => {
  it.each(cuts)("$name: the ways are of unit length, they open square to how they lie, and turn a face to the tier with the light on it", ({ cut, kind }) => {
    for (const way of [cut.end, cut.lies, cut.opens]) expect(Math.hypot(...way)).toBeCloseTo(1, 9);
    expect(dot(cut.lies, cut.opens)).toBeCloseTo(0, 9);
    // Rolled by 45 degrees about their own length from how they would be edge on.
    const edgeOn = cross(cut.lies, cut.end);
    expect(Math.abs(dot(cut.opens, edgeOn)) / Math.hypot(...edgeOn)).toBeCloseTo(Math.SQRT1_2, 9);
    // The tier looks along z: a blade that opens along that alone does not seem to open.
    expect(Math.abs(cut.opens[2])).toBeLessThan(0.8);
    expect(cut.past_mm).toBeGreaterThan(0.1);
    expect(cut.past_mm).toBeLessThan(0.4);
    // As it opens the moving blade goes on the way of the end: the other is at the turns, or on a rope at the thread.
    if (kind !== "rope") expect(dot(cut.opens, cut.end)).toBeGreaterThan(0.3);
    else expect(cut.opens[0]).toBeGreaterThan(0.65);
  });
});

describe("C6: what the blades go into", () => {
  it.each(cuts)("$name: the blade that stays is out of all that is wound there, and of the hook, from its tip to its pin", ({ fly, cut, over }) => {
    const zone_mm = fly.geometry.tyingZone.length_mm;
    const wires = wiresOf(fly.geometry);
    let least = Infinity;
    for (const { point } of bladeAt(cut, false)) {
      const [x, y, z] = point;
      if (x >= 0 && x <= zone_mm) least = Math.min(least, outOf(over, x / zone_mm, y, z));
      for (const wire of wires) least = Math.min(least, farFrom(point, wire));
    }
    expect(least).toBeGreaterThan(0.02);
  });

  it("they are open by a millimetre and a tenth to either side of what is cut", () => expect(2 * Math.sin(OPENS_DEG / DEG / 2) * PIN_MM).toBeCloseTo(2.2, 1));

  it.each(cuts)("$name: the blade that comes to it goes into nothing on its way, but for what is cut", ({ fly, cut, over }) => {
    const zone_mm = fly.geometry.tyingZone.length_mm;
    const wires = wiresOf(fly.geometry);
    for (const open of [1, 0.85, 0.6, 0.4, 0.3, 0.15, 0.05, 0]) {
      let least = Infinity;
      for (const { point } of bladeAt(cut, true, open)) {
        const [x, y, z] = point;
        if (x >= 0 && x <= zone_mm) least = Math.min(least, outOf(over, x / zone_mm, y, z));
        for (const wire of wires) least = Math.min(least, farFrom(point, wire));
      }
      expect(least, `${open} open`).toBeGreaterThan(-0.05);
    }
  });

  it("where the best way is not clear another is, and nothing is cut further out than it has to be for that", () => {
    const geometry = buildArmature(nymph, "14");
    const zone_mm = geometry.tyingZone.length_mm;
    const bare = bareRadiusProfile(geometry);
    const wall = (from: number, to: number, r_mm: number): RadiusProfile => {
      const radii_mm = bare.radii_mm.map((r, i) => (i / (PROFILE_SAMPLES - 1) >= from && i / (PROFILE_SAMPLES - 1) <= to ? Math.max(r, r_mm) : r));
      return { radii_mm, cornerRadii_mm: radii_mm.slice() };
    };
    const root: Vec3 = [0.6 * zone_mm, 0.3, 0];
    const up: Vec3 = [0, 1, 0];
    const riseOf = ({ lies }: Cut): number => Math.asin(lies[1]) * DEG;
    const asideOf = ({ lies }: Cut): number => Math.atan2(-lies[2], -lies[0]) * DEG;
    const free = cutHeldUp(root, up, 0.4, geometry, bare);
    expect([riseOf(free), asideOf(free), free.at[1]]).toEqual([expect.closeTo(12, 6), expect.closeTo(0, 6), expect.closeTo(0.7, 9)]);
    // Something as high as a bead 4 mm in front is gone over more steeply.
    const over = cutHeldUp(root, up, 0.4, geometry, wall(0.15, 0.25, 1.6));
    expect(riseOf(over)).toBeGreaterThan(13);
    expect(over.at[1]).toBeCloseTo(0.7, 9);
    // Right in front, there is no way but further out.
    const close = cutHeldUp(root, up, 0.4, geometry, wall(0.3, 0.57, 1.2));
    expect(close.at[1]).toBeGreaterThan(1.1);
    expect(close.at[1]).toBeLessThan(1.7);
  });

  it("where nothing is clear it is the way that has the most room of those looked through, and nothing is refused", () => {
    const geometry = buildArmature(nymph, "14");
    const zone_mm = geometry.tyingZone.length_mm;
    /** How much room both blades have, all of the one that stays and the tip of the other. */
    const roomOf = (cut: Cut, over: RadiusProfile): number => {
      const places = [...bladeAt(cut, false), ...[1, 0.75, 0.5, 0.35, 0.2, 0.1, 0].flatMap((open) => [...bladeAt(cut, true, open)].filter(({ behind_mm }) => behind_mm <= 1.5))];
      return Math.min(...places.filter(({ behind_mm, point: [x] }) => behind_mm <= 9.25 && x >= 0 && x <= zone_mm).map(({ point: [x, y, z] }) => outOf(over, x / zone_mm, y, z)));
    };
    /** The same cut with the scissors so many degrees over level, rolled either way, as long as one sees them open. */
    const others = (cut: Cut, rises: readonly number[]): readonly Cut[] =>
      rises.flatMap((rise) => {
        const lies: Vec3 = [-Math.cos(rise / DEG), Math.sin(rise / DEG), 0];
        const edgeOn = cross(lies, cut.end);
        const square = along([0, 0, 0], [edgeOn, 1 / Math.hypot(...edgeOn)]);
        return [1, -1]
          .map((hand) => along([0, 0, 0], [square, Math.SQRT1_2], [cross(lies, square), hand * Math.SQRT1_2]))
          .map((way): Cut => ({ ...cut, lies, opens: dot(way, cut.end) > 0 ? way : along([0, 0, 0], [way, -1]) }))
          .filter(({ opens }) => Math.abs(opens[2]) < 0.8);
      });
    // Thread that hangs in a gap between two walls, which are nearer to it than the blades are wide.
    const radii_mm = Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => (Math.abs((i / (PROFILE_SAMPLES - 1)) * zone_mm - 4) < 0.3 ? 0.5 : 2));
    const gap: RadiusProfile = { radii_mm, cornerRadii_mm: radii_mm.slice() };
    const hanging = cutHanging([4, 0, 0.5], [0, -1, 0], geometry, gap);
    const rises = Array.from({ length: 25 }, (_, k) => -26 - 2 * k);
    const rooms = others(hanging, rises).map((cut) => roomOf(cut, gap));
    expect(Math.max(...rooms)).toBeLessThan(0);
    expect(Math.max(...rooms) - Math.min(...rooms)).toBeGreaterThan(0.3);
    expect(roomOf(hanging, gap)).toBeGreaterThan(Math.max(...rooms) - 0.02);
    // And in something that all of it is deep inside.
    const deep = new Float64Array(PROFILE_SAMPLES).fill(9);
    const buried: RadiusProfile = { radii_mm: deep, cornerRadii_mm: deep.slice() };
    const inside = [cutHeldUp([5, 0.3, 0], [0, 1, 0], 0.4, geometry, buried), cutLoose([5, 0.5, 0], [Math.cos(0.6), Math.sin(0.6), 0], geometry, buried), cutRope((far_mm) => [5 + far_mm, -far_mm, 0], [Math.SQRT1_2, -Math.SQRT1_2, 0], 1, geometry, buried)];
    for (const { at, lies, opens } of inside) for (const value of [...at, ...lies, ...opens]) expect(Number.isFinite(value)).toBe(true);
  });
});

describe("C1 to C4: from which side", () => {
  it.each(cuts)("$name: from the front and above, or below for a rope and for the thread", ({ cut, kind }) => {
    const rise = Math.asin(cut.lies[1]) * DEG;
    if (kind === "rope") {
      // From below, and from behind the thread that hangs in front of it.
      expect(rise).toBeCloseTo(-53.13, 1);
      expect(cut.lies[0]).toBeGreaterThan(0.3);
    } else {
      expect(cut.lies[0]).toBeLessThan(-0.5);
      if (kind === "hand") expect(rise).toBeCloseTo(-26, 6);
      else expect(rise).toBeGreaterThan(3);
      if (kind !== "hand" && kind !== "loose") expect(rise).toBeLessThan(20);
    }
  });

  it("a loose end that points to the front is cut from the rear", () => {
    const { geometry } = flies[0]!;
    const bare = bareRadiusProfile(geometry);
    const [s, c] = [Math.sin(35 / DEG), Math.cos(35 / DEG)];
    const [back, front] = [cutLoose([6, 0.6, 0], [c, s, 0], geometry, bare), cutLoose([6, 0.6, 0], [-c, s, 0], geometry, bare)];
    expect(back.lies[0]).toBeLessThan(0);
    expect(front.lies[0]).toBeGreaterThan(0);
    expect(front.lies[1]).toBeCloseTo(back.lies[1], 9);
  });

  it.each(madeOf("loose"))("$name: as square to it as they are clear", ({ cut }) => expect(Math.abs(dot(cut.lies, cut.end))).toBeLessThan(0.21));

  it.each(madeOf("hand"))("$name: right under the turns the thread comes from, and past nothing but the thread", ({ fly, cut, over }) => {
    const station = cut.at[0] / fly.geometry.tyingZone.length_mm;
    // 0.35 mm, or on a hexagon up to so much more as its flat is lower than its corners.
    const under_mm = -cut.at[1] - profileRadiusAt(over, station);
    expect(under_mm).toBeCloseTo(0.35, 6);
    expect(cut.end[1]).toBeLessThan(-0.9);
  });
});

describe("the thread in hand", () => {
  /** Whether a straight thread from `at` on `way` is ever between the open blades: past the edge of the one that stays and not yet at the one that moves. */
  const between = (cut: Cut, at: Vec3, way: Vec3, long_mm: number): boolean => {
    const thick = cross(cut.lies, cut.opens);
    for (let far_mm = 0; far_mm <= long_mm; far_mm += 0.02) {
      const from = along(at, [way, far_mm], [cut.at, -1]);
      const [behind_mm, open_mm, beside_mm] = [dot(from, cut.lies) + cut.past_mm, dot(from, cut.opens), dot(from, thick)];
      // No blade is thicker there than this, and the thread is 0.05 mm to either side of its middle.
      if (behind_mm < -0.05 || behind_mm > PIN_MM || Math.abs(beside_mm) > 0.12 + 0.05 * behind_mm) continue;
      if (open_mm > -0.05 && open_mm < Math.sin(OPENS_DEG / DEG) * (PIN_MM - behind_mm) + 0.05) return true;
    }
    return false;
  };

  it.each(cuts.filter(({ kind }) => kind !== "hand"))("$name: hangs outside the blades, open or shut", ({ fly, step, cut }) => {
    const [hand] = fly.hands;
    const rests = hand!.pieces.flatMap((piece, n) => (piece.step === step && piece.kind === "rest" ? [n] : []));
    expect(rests.length).toBeGreaterThan(0);
    for (const piece of rests) {
      const { at, way } = freeThreadAt(hand!, { piece, share: 1 });
      expect(way[1]).toBeLessThan(-0.9);
      expect(between(cut, at, way, 20)).toBe(false);
    }
  });

  it.each(madeOf("hand"))("$name: is between them where it is cut itself, so that the look above can see it", ({ fly, cut }) => {
    const [hand] = fly.hands;
    const piece = hand!.pieces.length - 1;
    const { at, way } = freeThreadAt(hand!, { piece, share: 0 });
    expect(between(cut, at, way, 20)).toBe(true);
  });
});

describe("C7: the hand takes it", () => {
  it("up and a little toward the tier, slowly at first and further all the time", () => {
    expect([goesUp(0), goesUp(1)]).toEqual([[0, 0], [expect.closeTo(3.4, 9), expect.closeTo(1.2, 9)]]);
    let before = 0;
    for (let k = 1; k <= 50; k++) {
      const [up_mm, toward_mm] = goesUp(k / 50);
      expect(up_mm).toBeGreaterThan(before);
      expect(up_mm).toBeCloseTo(3.4 * (k / 50) ** 1.25, 9);
      expect(toward_mm).toBeCloseTo(1.2 * (k / 50) ** 2, 9);
      before = up_mm;
    }
  });
});
