/**
 * A thread that goes on into the hole of a bead, over the coil of wire that was
 * slid in there: how far in it goes, that nobody who looks in past the rim sees
 * the wire any more, that the bead and all outside it stay as they were, and that
 * the thread in hand comes past the rim meanwhile.
 *
 * What it should be is worked out here on its own, from the header of seating.ts
 * (seatInHole) and the bead's own sizes. seating.test.ts has the other rules about
 * beads, and stack.test.ts a thread that is wound over a coil in full.
 */
import type { Pattern } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  bead,
  buildArmature,
  freeThreadAt,
  profileRadiusAt,
  seatInHole,
  stackSteps,
  threadsInHand,
  threadWrap,
  type BeadHole,
  type RadiusProfile,
  type SeatedSpan,
  type StepOutcome,
  type Vec3,
} from "../src/index";
import { cross, dot, LIBRARY_BEAD, materials, norm, nymph, NYMPH_BEAD, NYMPH_TO_WHIP, plasticTube, sub, vec } from "./fixtures";

/** The nymph with this bead, up to the base for its thorax or up to `id`. */
const flyWith = (material: string, id = "thorax_base", without: readonly string[] = []): Pattern => ({
  ...NYMPH_TO_WHIP,
  steps: NYMPH_TO_WHIP.steps
    .slice(0, NYMPH_TO_WHIP.steps.findIndex((step) => step.id === id) + 1)
    .filter((step) => !without.includes(step.id))
    .map((step) => (step.op === "bead" ? { ...step, params: { ...step.params, material } } : step)),
});
type Built = Extract<StepOutcome, { status: "built" }>;
const built = <K extends Built["kind"]>(outcome: StepOutcome | undefined, kind: K): Extract<Built, { kind: K }> => {
  if (outcome?.status !== "built" || outcome.kind !== kind) throw new Error(`the step should be a built ${kind}: ${outcome?.status === "refused" ? outcome.reason : outcome?.status}`);
  return outcome as Extract<Built, { kind: K }>;
};

/** How far along a line from `eye` the nearest of some triangles is, or Infinity where it meets none. */
function firstMet({ positions, indices }: { readonly positions: ArrayLike<number>; readonly indices: ArrayLike<number> }, eye: Vec3, way: Vec3): number {
  let nearest = Infinity;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => vec(positions, indices[t + k]!)) as [Vec3, Vec3, Vec3];
    const [ab, ac, to] = [sub(b, a), sub(c, a), sub(eye, a)];
    const p = cross(way, ac);
    const det = dot(ab, p);
    if (Math.abs(det) < 1e-12) continue;
    const u = dot(to, p) / det;
    const q = cross(to, ab);
    const v = dot(way, q) / det;
    const far = dot(ac, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && far > 1e-9) nearest = Math.min(nearest, far);
  }
  return nearest;
}

describe.each([NYMPH_BEAD, LIBRARY_BEAD])("the nymph's lead in the hole of the bead %s", (material) => {
  it.each(["14", "16"])("size %s: is covered by the thread, seen from behind past the rim from 24 sides, and shows without the step", (size) => {
    const hook = buildArmature(nymph, size);
    const zone_mm = hook.tyingZone.length_mm;
    const { steps } = stackSteps(flyWith(material), hook, materials);
    const { bore } = built(steps[0], "bead").bead;
    const [cone, mouth] = [bore[1]!, bore[2]!].map(({ station, radius_mm }) => ({ x: station * zone_mm, r: radius_mm })) as [{ x: number; r: number }, { x: number; r: number }];
    const [lead, base] = [built(steps[1], "wire").wrap, built(steps[7], "thread")];
    // Where the thread's outer face lies on the lead in there.
    const lies_mm = profileRadiusAt(lead.over, (mouth.x - 0.2) / zone_mm) + 0.03;
    const reaches_mm = Math.sqrt(mouth.r ** 2 - lies_mm ** 2);
    const starts_mm = Math.min(...base.wrap.geometry.positions.filter((_, i) => i % 3 === 0));
    expect(mouth.x - starts_mm).toBeCloseTo(reaches_mm / 2, 5);
    expect(mouth.x - starts_mm).toBeGreaterThan(0.36);
    // It lies inside the hole, and clear of the cone, all the way in.
    const { positions, vertexCount } = base.wrap.geometry;
    for (let v = 0; v < vertexCount; v++) {
      const [x, y, z] = vec(positions, v);
      if (x > mouth.x) continue;
      expect(Math.hypot(y, z)).toBeLessThan(cone.r + ((mouth.r - cone.r) * (x - cone.x)) / (mouth.x - cone.x));
    }
    // A look that just comes in past the rim, goes in 0.45 mm for each one across, and gets as near to the axis as 0.02 mm under the top of the wire.
    const deep_mm = lies_mm - 0.05;
    const seen = (outcome: typeof base | undefined): string[] =>
      Array.from({ length: 24 }, (_, k) => {
        const angle = (2 * Math.PI * k) / 24;
        const at = (r: number, a: number, x: number): Vec3 => [x, r * Math.cos(a), r * Math.sin(a)];
        const rim = at(mouth.r - 0.001, angle, mouth.x);
        const meets = at(deep_mm, angle + Math.acos(deep_mm / mouth.r), mouth.x - 0.45 * reaches_mm);
        const across = sub(meets, rim);
        const way: Vec3 = [across[0] / norm(across), across[1] / norm(across), across[2] / norm(across)];
        const eye: Vec3 = [rim[0] - 3 * way[0], rim[1] - 3 * way[1], rim[2] - 3 * way[2]];
        const [wire, thread] = [firstMet(lead.geometry, eye, way), outcome ? firstMet(outcome.wrap.geometry, eye, way) : Infinity];
        return thread < wire ? "thread" : wire < Infinity ? "lead" : "nothing";
      });
    expect(new Set(seen(base))).toEqual(new Set(["thread"]));
    // Without it such a look meets a turn of the wire, or goes by between two.
    expect(seen(undefined).filter((what) => what === "lead").length).toBeGreaterThan(8);
    // The base as the pattern had it once, which stopped at the bead's edge.
    const short = flyWith(material).steps.map((step) => (step.id === "thorax_base" ? { ...step, params: { ...step.params, from: built(steps[0], "bead").bead.keepOut.rear! } } : step)) as Pattern["steps"];
    expect(seen(built(stackSteps({ seed: 1, steps: short }, hook, materials).steps[7], "thread")).filter((what) => what === "lead").length).toBeGreaterThan(8);
  });
});

describe("the runner", () => {
  const hook = buildArmature(nymph, "14");

  it("says that the thread went into the hole, and where to", () => {
    const { steps } = stackSteps(flyWith(NYMPH_BEAD), hook, materials);
    const { seated } = built(steps[7], "thread");
    expect(seated).toEqual([{ field: "from", asked: 0.1, at: expect.closeTo(1.9205 / 11.5, 4), against: "hole", by: "bead" }]);
  });

  it("leaves everything outside the bead as a thread does that ends at its edge, and inside it what was there, on every side of the hook", () => {
    const pattern = flyWith(NYMPH_BEAD);
    const { kept } = stackSteps(pattern, hook, materials);
    const [before, after] = [kept.steps[6]!.left, kept.steps[7]!.left];
    const edge = 51;
    for (const name of ["surface", "below", "top", "core"] as const) {
      for (const of of ["radii_mm", "cornerRadii_mm"] as const) {
        expect(Array.from(after[name][of].slice(0, edge)), `${name} ${of}`).toEqual(Array.from(before[name][of].slice(0, edge)));
      }
      // Behind it, one thickness over the lead.
      for (let i = edge; i < 80; i++) expect(after[name].radii_mm[i]).toBeCloseTo(before[name].radii_mm[i]! + 0.03, 9);
    }
    // The thread's own result has what is inside the bead.
    const { over } = built(stackSteps(pattern, hook, materials).steps[7], "thread").wrap;
    expect(over.radii_mm[45]).toBeCloseTo(0.24 + 0.38 + 0.03, 9);
    expect([after.keepOuts, after.beads]).toEqual([before.keepOuts, before.beads]);
  });

  it("winds a thread up to the edge of a bead that holds nothing, as ever: bit for bit the one from there", () => {
    const [steps, short] = [flyWith(NYMPH_BEAD, "thorax_base", ["weight"]), flyWith(NYMPH_BEAD, "thorax_base", ["weight"])].map((pattern, n) => ({
      seed: pattern.seed,
      steps: pattern.steps.map((step) => (n === 1 && step.id === "thorax_base" && step.op === "thread_wrap" ? { ...step, params: { ...step.params, from: 51 / 255 } } : step)),
    })) as [Pattern, Pattern];
    const [asked, there] = [steps, short].map((pattern) => built(stackSteps(pattern, hook, materials).steps.at(-1), "thread")) as [Extract<Built, { kind: "thread" }>, Extract<Built, { kind: "thread" }>];
    expect(asked.seated).toEqual([{ field: "from", asked: 0.1, at: 51 / 255, against: "bead", by: "bead" }]);
    expect(asked.wrap).toEqual(there.wrap);
    expect(there.seated).toBeUndefined();
  });

  it("starts the first thread of a fly in there over its loose end, on the wire", () => {
    const { steps } = stackSteps({ seed: 7, steps: [...flyWith(NYMPH_BEAD, "weight").steps, { id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.1, to: 0.4, pitch_mm: 0.12 } }] as Pattern["steps"] }, hook, materials);
    const { start, seated } = built(steps[2], "thread");
    expect(seated![0]!.against).toBe("hole");
    const { cord } = start!;
    const under = built(steps[1], "wire").wrap.over;
    for (let v = 0; v < cord.vertexCount; v++) {
      const [x, y, z] = vec(cord.positions, v);
      expect(Math.hypot(y, z)).toBeGreaterThan(profileRadiusAt(under, Math.max(0, x / 11.5)) - 1e-3);
    }
  });

  it("takes the thread to right beside the bead first, and holds it past the rim while it is wound in there", () => {
    const { steps } = stackSteps(flyWith(NYMPH_BEAD, "wingcase_tiein"), hook, materials);
    const [hand] = threadsInHand(steps, hook, materials);
    const { bore, keepOut } = built(steps[0], "bead").bead;
    const mouth = { x: bore[2]!.station * 11.5, r: bore[2]!.radius_mm };
    const ahead = hand!.pieces.findIndex(({ step, kind }) => step === 7 && kind === "ahead");
    expect(freeThreadAt(hand!, { piece: ahead, share: 1 }).at[0]).toBeCloseTo(keepOut.rear! * 11.5 + 0.06, 6);
    let deepest = 0;
    let before: Vec3 | undefined;
    for (let piece = ahead; piece < hand!.pieces.length; piece++) {
      if (hand!.pieces[piece]!.step !== 7) continue;
      const moments = 32 * 60;
      for (let k = 0; k <= moments; k++) {
        const { at, way, long_mm, held } = freeThreadAt(hand!, { piece, share: k / moments });
        // It turns with the turns and never jumps.
        if (before) expect(Math.acos(Math.min(1, dot(before, way)))).toBeLessThan(0.15);
        before = way;
        const off_mm = Math.hypot(at[1], at[2]);
        deepest = Math.max(deepest, mouth.x - at[0]);
        if (off_mm >= mouth.r) continue;
        // Where it is as far out as the rim it has come out of the hole by its own thickness, while it is taken up too.
        const [across, outward] = [Math.hypot(way[1], way[2]), (at[1] * way[1] + at[2] * way[2]) / Math.hypot(way[1], way[2])];
        const out = (Math.sqrt(outward ** 2 + mouth.r ** 2 - off_mm ** 2) - outward) / across;
        if (out < long_mm) expect(at[0] + way[0] * out).toBeGreaterThan(mouth.x + 0.03);
      }
    }
    expect(deepest).toBeGreaterThan(0.3);
  });
});

describe("the rule by itself", () => {
  const level = (radius_mm: number): RadiusProfile => ({ radii_mm: new Float64Array(256).fill(radius_mm), cornerRadii_mm: new Float64Array(256).fill(radius_mm) });
  /** A bead from station 0.3 to 0.5 of a zone of 10 mm, 0.5 mm in radius inside and 0.9 at its two mouths, with a wire in it that is `high_mm` out from the axis. */
  const hole = (high_mm: number, coil: BeadHole["coil"] = { from: 0.35, to: 0.8 }, bore: BeadHole["bore"] = [{ station: 0.3, radius_mm: 0.5 }, { station: 0.44, radius_mm: 0.5 }, { station: 0.5, radius_mm: 0.9 }]): BeadHole => ({
    by: "bead",
    keepOut: { front: 0.29, rear: 0.51 },
    span: { from: 0.3, to: 0.5 },
    bore,
    holds: true,
    under: level(high_mm),
    ...(coil && { coil }),
  });
  const seated = (at = 0.51, field: "from" | "to" = "from"): SeatedSpan<{ from: number; to: number }> => ({ params: field === "from" ? { from: at, to: 0.9 } : { from: 0.1, to: at }, seated: [{ field, asked: 0.4, at, against: "bead", by: "bead" }] });

  it("goes half as far in as it is from the wire out to the rim, along the tangent", () => {
    // 0.54 mm out with the thread on it, and the rim is 0.9: 0.72 mm across, so 0.36 mm in. The cone narrows to that far in at 0.54.
    const { params, seated: moves } = seatInHole(seated(), [hole(0.51)], 0.03, 10);
    expect(params.from).toBeCloseTo(0.5 - 0.036, 12);
    expect(params.to).toBe(0.9);
    expect(moves).toEqual([{ field: "from", asked: 0.4, at: params.from, against: "hole", by: "bead" }]);
  });

  it("goes no further than it fits the cone: over a thicker wire, or in a shallow one", () => {
    // 0.8 out: the cone is that wide a quarter of its length in, 0.15 mm, and half the way across is 0.206.
    expect(seatInHole(seated(), [hole(0.77)], 0.03, 10).params.from).toBeCloseTo(0.5 - 0.015, 12);
    // Two layers of thread are taken for as thick as they are.
    expect(seatInHole(seated(), [hole(0.77)], 0.06, 10).params.from).toBeCloseTo(0.5 - 0.06 * (0.07 / 0.4), 12);
  });

  it("stays at the edge where the rim is no wider than the wire with the thread on it, where no wire comes out on that side, and of a bead without one", () => {
    const rests = seated();
    for (const bead of [hole(0.88), hole(0.51, { from: 0.1, to: 0.45 }), { ...hole(0.51), coil: undefined } as unknown as BeadHole]) expect(seatInHole(rests, [bead], 0.03, 10)).toBe(rests);
  });

  it("goes in from the front as it does from behind, where a coil comes out in front", () => {
    const mirrored: BeadHole["bore"] = [{ station: 0.3, radius_mm: 0.9 }, { station: 0.36, radius_mm: 0.5 }, { station: 0.5, radius_mm: 0.5 }];
    const { params } = seatInHole(seated(0.29, "to"), [hole(0.51, { from: 0.1, to: 0.45 }, mirrored)], 0.03, 10);
    expect(params.to).toBeCloseTo(0.3 + 0.036, 12);
  });

  it("goes into a straight hole too, and leaves alone what other moves say and a second bead", () => {
    const straight: BeadHole["bore"] = [{ station: 0.3, radius_mm: 0.9 }, { station: 0.5, radius_mm: 0.9 }];
    expect(seatInHole(seated(), [hole(0.51, { from: 0.35, to: 0.8 }, straight)], 0.03, 10).params.from).toBeCloseTo(0.5 - 0.036, 12);
    const other = seated();
    expect(seatInHole(other, [{ ...hole(0.51), by: "another" }], 0.03, 10)).toBe(other);
    // One end moved into each of two beads.
    const both: SeatedSpan<{ from: number; to: number }> = { params: { from: 0.51, to: 0.69 }, seated: [...seated().seated, { field: "to", asked: 0.75, at: 0.69, against: "bead", by: "rear" }] };
    const front: BeadHole = { ...hole(0.51), coil: { from: 0.35, to: 0.8 } };
    const rear: BeadHole = { ...front, by: "rear", keepOut: { front: 0.69, rear: 0.91 }, span: { from: 0.7, to: 0.9 }, bore: [{ station: 0.7, radius_mm: 0.9 }, { station: 0.76, radius_mm: 0.5 }, { station: 0.9, radius_mm: 0.5 }] };
    const { params, seated: moves } = seatInHole(both, [front, rear], 0.03, 10);
    expect([params.from, params.to]).toEqual([expect.closeTo(0.464, 12), expect.closeTo(0.736, 12)]);
    expect(moves.map(({ against }) => against)).toEqual(["hole", "hole"]);
  });
});

it("a bead on a tube with a coil behind it takes the thread in as well: nothing of the rule is the nymph's", () => {
  const tube = buildArmature(plasticTube, "25mm");
  const wide = { ...materials, wide: { ...materials[LIBRARY_BEAD]!, od_mm: 6, bore_mm: 4.2, style: "countersunk" } } as unknown as typeof materials;
  const placed = bead({ material: "wide", station: 0 }, tube, bareRadiusProfile(tube), 7, wide);
  const steps = [
    { id: "bead", op: "bead", params: { material: "wide", station: 0 } },
    { id: "weight", op: "wire_wrap", params: { material: "lead_wire_0_38", from: 0.6, to: 0.05 } },
    { id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.05, to: 0.5, pitch_mm: 0.12 } },
  ] as Pattern["steps"];
  const outcome = built(stackSteps({ seed: 7, steps }, tube, wide).steps[2], "thread");
  expect(outcome.seated).toMatchObject([{ against: "hole" }]);
  expect(outcome.seated![0]!.at).toBeLessThan(placed.bore.at(-1)!.station);
  const alone = threadWrap({ material: "thread_8_0_black", from: outcome.seated![0]!.at, to: 0.5, pitch_mm: 0.12 }, tube, built(stackSteps({ seed: 7, steps: steps.slice(0, 2) }, tube, wide).steps[1], "wire").wrap.over, 7, wide);
  expect(outcome.wrap.geometry).toEqual(alone.geometry);
});
