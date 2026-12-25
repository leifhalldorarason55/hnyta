/**
 * What holds a wound body at its two ends, as the step runner makes it: which
 * bodies have a tie-in of their own, a free end and a tie-off, which are wound
 * with a bunch an earlier step has tied in, and what they are built on and
 * leave. That no body is refused for any of it, and that a step built from a
 * later one is built again when that one changes (stack.ts, windBody).
 *
 * How each part is made is tested where it is made: hold.test.ts,
 * strand.test.ts, tieoff.test.ts. Every rule here has a body that has its part
 * by it, and one beside it that has not.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import { buildArmature, profileRadiusAt, PROFILE_SAMPLES, restack, samplePath, stackSteps, strandAt, type ArmatureGeometry, type RadiusProfile, type StepOutcome, type StrandPose } from "../src/index";
import { accepted, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_HERL, materials, nymph, NYMPH_FROM_TIPS, patterns, plasticTube, withFibers, type FiberWrapStep, type HerlWrapStep, type TieInStep, type WingCaseStep } from "./fixtures";

const ZONE = 11.5;
const THREAD = "thread_8_0_black";
const [W, T] = [0.12, 0.03];
const last = PROFILE_SAMPLES - 1;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;

const hook = buildArmature(nymph, "14");
const TWO = withFibers({ other: { fiberLength_mm: [8, 14] } });

type Body = Extract<StepOutcome, { kind: "shell" }>;
const run = (steps: readonly Step[], geometry: ArmatureGeometry = hook, lib: MaterialLibrary = TWO) => stackSteps({ seed: 7, steps: [...steps] }, geometry, lib);
const bodyOf = (steps: readonly StepOutcome[], id = "body"): Body => {
  const outcome = steps.find(({ step }) => step.id === id);
  if (outcome?.status !== "built" || outcome.kind !== "shell") throw new Error(`${id} is not a built body: ${JSON.stringify(outcome && "reason" in outcome ? outcome.reason : outcome?.status)}`);
  return outcome;
};
/** The two edges of the last section of the thread that ties a body in and is led ahead of it. */
const lastEdges = ({ ties }: Body) => {
  const { positions } = ties!.hold!.wrap.geometry;
  return [6, 3].map((back) => positions.subarray(positions.length - back, positions.length - back + 3) as unknown as readonly [number, number, number]);
};
/** The names of what holds a body. */
const tiesOf = ({ ties }: Body): string[] => Object.keys(ties ?? {}).sort();

const base: Step = { id: "base", op: "thread_wrap", params: { material: THREAD, from: 0.02, to: 1, pitch_mm: 0.15 } };
const body = (from: number, to: number, more: Partial<FiberWrapStep["params"]> = {}, id = "body"): FiberWrapStep => ({ id, op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from, to, turns: 4, profile: { type: "constant", r_mm: 0.7 }, ...more } });
const herl = (from: number, to: number, more: Partial<HerlWrapStep["params"]> = {}, id = "body"): HerlWrapStep => ({ id, op: "herl_wrap", params: { material: LIBRARY_HERL, from, to, turns: 4, profile: { type: "constant", r_mm: 0.9 }, ...more } });
const bunch = (id: string, station: number, more: Partial<TieInStep["params"]> = {}): TieInStep => ({ id, op: "tie_in", params: { material: LIBRARY_FIBERS, station, count: 8, ...more } });
const folds = (id: string, tieIn: string, from: number, to: number): WingCaseStep => ({ id, op: "wing_case", params: { tieIn, from, to } });

describe("a body that is wound with a thread in hand", () => {
  it.each([
    { name: "fibers wound to the front", step: body(0.8, 0.4) },
    { name: "fibers wound to the rear", step: body(0.2, 0.7) },
    { name: "herl wound to the front", step: herl(0.8, 0.4) },
    { name: "herl wound to the rear", step: herl(0.2, 0.7) },
  ])("$name: is tied in, has a free end and is tied off, and lies on its own tie-in", ({ step }) => {
    const { steps, surface } = run([base, step]);
    const made = bodyOf(steps);
    expect(tiesOf(made)).toEqual(["hold", "off", "strand"]);
    const { hold, off, strand } = made.ties!;
    const before = run([base]).surface;
    expect(made.shell.under).toBe(hold!.wrap.over);
    expect(made.shell.over).toBe(off!.over);
    expect(surface).toBe(off!.over);
    // As many as the body is wound with are held, and go on as the free end.
    expect([hold!.fibers.fiberCount, strand!.rest.barbs.fiberCount]).toEqual([made.shell.band.count, made.shell.band.count]);
    // Its front comes down to the tie-in while it is wound, which is on what was there.
    expect(made.core).toBe(hold!.core);
    expect(made.core.radii_mm.every((radius_mm, i) => radius_mm >= before.radii_mm[i]!)).toBe(true);
    // The thread is led on as far as the body goes, with its edge at the end of it, and the free end leaves the body on that thread.
    const edges = lastEdges(made).map(([x]) => x);
    const { from, to } = step.params;
    expect(to < from ? Math.min(...edges) : Math.max(...edges)).toBeCloseTo(to * ZONE, 5);
  });

  it("has none of the three with no thread in hand, and none of them is taken as something that is missing", () => {
    const { steps } = run([body(0.8, 0.4)]);
    const made = bodyOf(steps);
    for (const key of ["ties", "wound", "takes"]) expect(made).not.toHaveProperty(key);
    expect(made.shell.under.radii_mm).toEqual(run([]).surface.radii_mm);
  });

  it("on a round tube too", () => {
    const tube = buildArmature(plasticTube, "25mm");
    const thick = { profile: { type: "constant", r_mm: 2.4 } } as const;
    expect(tiesOf(bodyOf(run([base, body(0.8, 0.4, thick)], tube).steps))).toEqual(["hold", "off", "strand"]);
    expect(tiesOf(bodyOf(run([body(0.8, 0.4, thick)], tube).steps))).toEqual([]);
  });
});

describe("no body is refused for what holds it", () => {
  it("a short one has a shorter tie-in, and a very short one none: 0.6 mm and 0.2", () => {
    const short = (mm: number): Body => bodyOf(run([base, body(0.6, 0.6 - mm / ZONE, { turns: 1 })]).steps);
    const { hold } = short(0.6).ties!;
    // A bind of one turn, and one of thread led on to the end.
    expect([hold!.bindTurns, hold!.wrap.totalTurns]).toEqual([1, 2]);
    expect(tiesOf(short(0.6))).toEqual(["hold", "off", "strand"]);
    expect(tiesOf(short(0.2))).toEqual(["off"]);
    expect(short(0.2).shell.under.radii_mm).toEqual(run([base]).surface.radii_mm);
  });

  it("one with a thread too thin to be cut into so few pieces as a step may have is wound without what that has no pieces for", () => {
    const tiesWith = (thickness_mm: number): readonly string[] => {
      const fine = { ...materials, fine: { ...materials[THREAD]!, thickness_mm } } as MaterialLibrary;
      const { steps } = run([{ id: "base", op: "thread_wrap", params: { material: "fine", from: 0.97, to: 1, turns: 1 } }, body(0.8, 0.4)], hook, fine);
      expect(steps[0]!.status).toBe("built");
      return tiesOf(bodyOf(steps));
    };
    expect(tiesWith(1e-6)).toEqual(["hold", "off", "strand"]);
    // Its three turns can still be cut fine enough, and those of a tie-in, which are more, cannot.
    expect(tiesWith(1e-7)).toEqual(["off"]);
    expect(tiesWith(1e-8)).toEqual([]);
  });

  it.each([1, 41, 81, 121, 161])("bodies anywhere, long and short, thick and thin, either way, forty of them from number %i on: each is built just where it is built without a thread in hand", (first) => {
    // An even spread of made-up numbers: the fractions of multiples of irrational ones.
    const spread = (k: number, by: number): number => (k * by) % 1;
    const armatures = [hook, buildArmature(nymph, "16"), buildArmature(plasticTube, "15mm")];
    // The thread lies behind all of them, so what they find is the same with it and without.
    const behind: Step = { ...base, params: { material: THREAD, from: 0.9, to: 1 } };
    let [held, off, strands, refused] = [0, 0, 0, 0];
    for (let k = first; k < first + 40; k++) {
      const geometry = armatures[k % armatures.length]!;
      const [from, to] = [0.88 * spread(k, Math.SQRT2), 0.88 * spread(k, Math.sqrt(3))];
      const profile = { type: "constant", r_mm: geometry.bareRadius_mm! * (0.8 + 2 * spread(k, Math.sqrt(5))) } as const;
      const turns = 0.5 + 8 * spread(k, Math.sqrt(7));
      const step = k % 2 ? body(from, to, { turns, profile }) : herl(from, to, { turns, profile });
      const beads: Step[] = k % 5 === 0 && geometry.kind === "hook" ? [{ id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0 } }] : [];
      const alone = run([...beads, step], geometry).steps.at(-1)!;
      const tied = run([...beads, behind, step], geometry).steps.at(-1)!;
      expect(tied.status, JSON.stringify([k, from, to, turns])).toBe(alone.status);
      if (alone.status === "refused") refused++;
      if (tied.status !== "built" || tied.kind !== "shell") continue;
      held += Number(tied.ties?.hold !== undefined);
      off += Number(tied.ties?.off !== undefined);
      strands += Number(tied.ties?.strand !== undefined);
    }
    // Every kind is among them: most have all three, some no more than a tie-off, and a few are refused.
    expect([held, strands].map((count) => count > 25)).toEqual([true, true]);
    expect(off).toBeGreaterThan(held);
    expect(refused).toBeGreaterThan(2);
  });
});

describe("a body that is wound with a bunch that is tied in already", () => {
  const took = (...before: Step[]): number | undefined => bodyOf(run([base, ...before, body(0.8, 0.4)]).steps).takes;

  it("says which, has no tie-in of its own and no free end, lies on the bunch, and is tied off all the same", () => {
    const { steps } = run([base, bunch("bunch", 0.8), body(0.8, 0.4)]);
    const made = bodyOf(steps);
    expect(made.takes).toBe(1);
    expect(tiesOf(made)).toEqual(["off"]);
    expect(made.wound).toBeDefined();
    expect(made.shell.under.radii_mm).toEqual(run([base, bunch("bunch", 0.8)]).surface.radii_mm);
    // The one beside it that ties its own in says nothing of the kind.
    expect(bodyOf(run([base, body(0.8, 0.4)]).steps)).not.toHaveProperty("takes");
  });

  it("takes the bunch that is tied in where it starts, and none of another material, from another place or that points the way it goes", () => {
    expect(took(bunch("bunch", 0.8))).toBe(1);
    expect(took(bunch("bunch", 0.809))).toBe(1);
    expect(took(bunch("bunch", 0.8, { material: "other" }))).toBeUndefined();
    expect(took(bunch("bunch", 0.82))).toBeUndefined();
    expect(took(bunch("bunch", 0.8, { pointing: "front" }))).toBeUndefined();
    // One that was refused is not there, and neither is one that comes later.
    expect(took(bunch("bunch", 0.8, { count: 0 }))).toBeUndefined();
    expect(bodyOf(run([base, body(0.8, 0.4), bunch("bunch", 0.8)]).steps)).not.toHaveProperty("takes");
  });

  it("of two that fit takes the last, a second body there the first, and a third ties in its own", () => {
    const { steps } = run([base, bunch("one", 0.8), bunch("two", 0.8), body(0.8, 0.6, {}, "a"), body(0.8, 0.5, { profile: { type: "constant", r_mm: 1 } }, "b"), body(0.8, 0.4, { profile: { type: "constant", r_mm: 1.3 } }, "c")]);
    expect(["a", "b", "c"].map((id) => bodyOf(steps, id).takes)).toEqual([2, 1, undefined]);
    expect(["a", "b", "c"].map((id) => tiesOf(bodyOf(steps, id)))).toEqual([["off"], ["off"], ["hold", "off", "strand"]]);
    // A body that takes none leaves it to the next: one that starts elsewhere in between changes nothing.
    const between = run([base, bunch("one", 0.8), body(0.6, 0.5, {}, "a"), body(0.8, 0.6, {}, "b")]).steps;
    expect(["a", "b"].map((id) => bodyOf(between, id).takes)).toEqual([undefined, 1]);
  });

  it("leaves the one a wing case names, though that step comes later, and takes another that fits", () => {
    const withCase = (...before: Step[]) => run([base, ...before, body(0.8, 0.4), folds("case", "one", 0.8, 0.5)]).steps;
    const own = withCase(bunch("one", 0.8));
    expect(bodyOf(own)).not.toHaveProperty("takes");
    expect(tiesOf(bodyOf(own))).toEqual(["hold", "off", "strand"]);
    expect(own.at(-1)!.status).toBe("built");
    expect(bodyOf(withCase(bunch("two", 0.8), bunch("one", 0.8))).takes).toBe(1);
    expect(bodyOf(withCase(bunch("one", 0.8), bunch("two", 0.8))).takes).toBe(2);
    // A wing case that names something else leaves this one free.
    expect(bodyOf(run([base, bunch("one", 0.8), body(0.8, 0.4), folds("case", "nothing", 0.8, 0.5)]).steps).takes).toBe(1);
  });

  it("with no thread in hand there is nothing tied in to take", () => {
    // A bunch needs a thread itself, so there is none to be left without one: it is refused.
    const { steps } = run([bunch("bunch", 0.8), body(0.8, 0.4)]);
    expect(steps.map(({ status }) => status)).toEqual(["refused", "built"]);
    expect(bodyOf(steps)).not.toHaveProperty("takes");
  });
});

describe("a step that is built from what a later one says: restack", () => {
  const bytes = ({ steps }: { readonly steps: readonly StepOutcome[] }) =>
    steps.map((outcome) =>
      outcome.status !== "built" || outcome.kind !== "shell"
        ? outcome.status
        : { takes: outcome.takes, ties: tiesOf(outcome), over: Buffer.from(outcome.shell.over.radii_mm.buffer).toString("base64"), fibers: Buffer.from(outcome.shell.fibers!.barbs.positions.buffer).toString("base64").length },
    );
  const pattern = (...steps: Step[]) => ({ seed: 7, steps });
  const alone = pattern(base, bunch("other", 0.3), bunch("one", 0.8), body(0.8, 0.4));
  const cased = pattern(...alone.steps, folds("case", "one", 0.8, 0.5));
  const elsewhere = pattern(...alone.steps, folds("case", "other", 0.3, 0.1));

  it("a wing case that is added, taken away or given another bunch has the body before it built again, as from nothing, and none before that", () => {
    const [plain, folded, away] = [alone, cased, elsewhere].map((of) => stackSteps(of, hook, TWO)) as [ReturnType<typeof stackSteps>, ReturnType<typeof stackSteps>, ReturnType<typeof stackSteps>];
    expect([plain, folded, away].map(({ steps }) => bodyOf(steps).takes)).toEqual([2, undefined, 2]);
    for (const [before, now, whole] of [[plain, cased, folded], [folded, alone, plain], [folded, elsewhere, away], [away, cased, folded]] as const) {
      const after = restack(before, now, hook, TWO);
      expect(bytes(after)).toEqual(bytes(whole));
      expect(after.steps.map((outcome, index) => outcome === before.steps[index]).slice(0, 4)).toEqual([true, true, true, before === plain && whole === away]);
    }
  });

  it("one that names a bunch the body could not take anyway builds nothing before it again", () => {
    const before = stackSteps(alone, hook, TWO);
    const [other, material] = [restack(before, elsewhere, hook, TWO), pattern(base, bunch("one", 0.8, { material: "other" }), body(0.8, 0.4))];
    // The bunch at 0.3 is of the body's material: a body is built again for that too, and comes out as it was.
    expect(bytes(other).slice(0, 4)).toEqual(bytes(before));
    const apart = stackSteps(material, hook, TWO);
    const after = restack(apart, pattern(...material.steps, folds("case", "one", 0.8, 0.5)), hook, TWO);
    expect(after.steps.slice(0, 3).every((outcome, index) => outcome === apart.steps[index])).toBe(true);
  });
});

describe("the nymph's two bodies", () => {
  const NYMPH = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
  const at = (size: string, fly: Pick<typeof NYMPH, "steps"> = NYMPH) => {
    const geometry = buildArmature(library[NYMPH.armature.model]!, size);
    const steps = accepted({ ...NYMPH.armature, size }, fly.steps).steps;
    const zone_mm = geometry.tyingZone.length_mm;
    const before = (id: string): Step[] => steps.slice(0, steps.findIndex((step) => step.id === id));
    /** What goes all round where a body is tied in, without what lies on one side alone: a body of 0.2 mm, which has no room for a tie-in of its own, says it of all the zone. */
    const coreFoundBy = (id: string): RadiusProfile => {
      const short = bodyOf(stackSteps({ seed: NYMPH.seed, steps: [...before(id), body(0.55, 0.55 - 0.2 / zone_mm, { turns: 1, profile: { type: "constant", r_mm: 0.9 } }, "short")] }, geometry, materials).steps, "short");
      if (short.ties?.hold) throw new Error("a body of 0.2 mm has no tie-in");
      return short.core;
    };
    return { geometry, zone_mm, steps: stackSteps({ seed: NYMPH.seed, steps }, geometry, materials).steps, foundBy: (id: string): RadiusProfile => stackSteps({ seed: NYMPH.seed, steps: before(id) }, geometry, materials).surface, coreFoundBy };
  };
  const SIZES = ["14", "16"].map((size) => ({ size, ...at(size) }));
  /** The same fly with a thorax that goes right up to the bead (fromTips.ts). The library's own ends behind the tips of a bunch. */
  const TO_BEAD = ["14", "16"].map((size) => ({ size, ...at(size, NYMPH_FROM_TIPS) }));

  it.each(SIZES)("size $size: each ties its own in, though the wing case's fibers are of the abdomen's material, is tied off, and has a free end", ({ steps }) => {
    for (const id of ["abdomen", "thorax"]) {
      expect(tiesOf(bodyOf(steps, id))).toEqual(["hold", "off", "strand"]);
      expect(bodyOf(steps, id)).not.toHaveProperty("takes");
    }
  });

  it.each(SIZES)("size $size: behind the tips of a bunch the thorax's thread ends on the fibers on top, one thread over them and no more", ({ steps, foundBy, coreFoundBy, zone_mm }) => {
    const { shell } = bodyOf(steps, "thorax");
    const first = Math.round(shell.span.from * last);
    const [onTop_mm, round_mm] = [foundBy("thorax").radii_mm[first]!, coreFoundBy("thorax").radii_mm[first]!];
    // The 12 fibers lie there, 0.08 mm thick, on what goes all round.
    expect(onTop_mm - round_mm).toBeCloseTo(0.08, 4);
    const edges = lastEdges(bodyOf(steps, "thorax"));
    const far = Math.max(...edges.map(([, y, z]) => Math.hypot(y, z)));
    expect(far).toBeLessThan(onTop_mm + T + EPS);
    expect(far).toBeGreaterThan(onTop_mm - 0.05);
    expect(Math.min(...edges.map(([x]) => x))).toBeCloseTo(shell.span.from * zone_mm, 5);
  });

  it.each(TO_BEAD)("size $size: the thread led ahead ends no more than one thread over what goes all round there, also right behind the bead, and under the turns that tie the body off", ({ steps, zone_mm, foundBy, coreFoundBy }) => {
    for (const id of ["abdomen", "thorax"]) {
      const { shell, ties, step } = bodyOf(steps, id);
      const to = id === "thorax" ? shell.span.from : (step as FiberWrapStep).params.to;
      const edges = lastEdges(bodyOf(steps, id));
      const first = Math.round(to * last);
      // What is there on top, for that is where the thread ends: what goes all round, without a wire that is tied in under the hook.
      const [found_mm, off] = [coreFoundBy(id).radii_mm[first]!, ties!.off!];
      const far = Math.max(...edges.map(([, y, z]) => Math.hypot(y, z)));
      // Both end on the lead: on a crest of it one thread over the surface, and between two of them a little lower.
      expect(far, id).toBeLessThan(found_mm + T + EPS);
      expect(far, id).toBeGreaterThan(found_mm - 0.05);
      expect(Math.min(...edges.map(([x]) => x)), id).toBeCloseTo(to * zone_mm, 5);
      expect(far, id).toBeLessThan(Math.max(...off.wrap.geometry.positions.reduce<number[]>((most, _, i, p) => (i % 3 === 1 ? [Math.max(most[0]!, Math.hypot(p[i]!, p[i + 1]!))] : most), [0])));
      // The bead itself stands far over it, at the very next sample.
      expect(found_mm, id).toBeLessThanOrEqual(foundBy(id).radii_mm[first]!);
      if (id === "thorax") expect(foundBy(id).radii_mm[first - 1]!).toBeGreaterThan(found_mm + 0.3);
    }
  });

  it.each(SIZES)("size $size: the open front of each comes down outside the thread that ties it in, and not to where the wire under the hook or the bunch on top is", ({ steps, zone_mm, coreFoundBy }) => {
    for (const id of ["abdomen", "thorax"]) {
      const { ties, core, shell } = bodyOf(steps, id);
      const { positions, vertexCount } = ties!.hold!.wrap.geometry;
      const end_mm = shell.span.from * zone_mm;
      let most = -Infinity;
      for (let v = 0; v < vertexCount; v++) {
        const [x, y, z] = [positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!];
        // To either side, within 30 degrees of level, and up to the sample at the body's end, which is as it was.
        if (Math.abs(z) > Math.abs(y) * Math.sqrt(3) && x > end_mm + zone_mm / last) most = Math.max(most, Math.hypot(y, z) - profileRadiusAt(core, x / zone_mm));
      }
      expect(most, id).toBeLessThan(EPS);
      expect(most, id).toBeGreaterThan(-0.01);
      // All the way round it is as high as the highest of them, and the front is not.
      expect(core.radii_mm.every((radius_mm, i) => radius_mm <= shell.under.radii_mm[i]!), id).toBe(true);
      const least = core.radii_mm.reduce((apart_mm, radius_mm, i) => Math.max(apart_mm, shell.under.radii_mm[i]! - radius_mm), 0);
      // The rib's wire is 0.15 mm thick, less what it beds into the thread, and the turns that bind it are on it. The bunch is lower beside what the thread crosses there.
      expect(least, id).toBeGreaterThan(id === "abdomen" ? 0.14 : 0.04);
      // At the body's end, and in front of that, it is as it was found.
      const end = Math.floor(shell.span.from * last + 1e-9);
      expect(Array.from(core.radii_mm.subarray(0, end + 1)), id).toEqual(Array.from(coreFoundBy(id).radii_mm.subarray(0, end + 1)));
    }
  });

  const HANGS: StrandPose = { take: 0, wound: 0, tie: 0, trim: 0 };
  it.each(SIZES)("size $size: with the turns that tie the body off all on, no root of the free end lies over what they lie on, and none is outside them", ({ steps }) => {
    for (const id of ["abdomen", "thorax"]) {
      const { ties, shell } = bodyOf(steps, id);
      const { barbs } = strandAt(ties!.strand!, { take: 1, wound: shell.totalTurns, tie: 1, trim: 0 });
      const { level_mm, band_mm } = ties!.off!.wrap;
      for (let f = 0; f < barbs.fiberCount; f++) {
        const p = barbs.starts[f]! + 7;
        expect(Math.hypot(barbs.positions[3 * p + 1]!, barbs.positions[3 * p + 2]!)).toBeLessThan(level_mm + EPS);
        expect(barbs.positions[3 * p]!).toBeGreaterThan(band_mm[0] - EPS);
        expect(barbs.positions[3 * p]!).toBeLessThan(band_mm[1] + EPS);
      }
    }
  });

  it.each(SIZES)("size $size: the free end keeps 0.4 mm clear of the hook beside the shank and out of the bead's metal, from hanging until it is tied down", ({ steps, geometry, zone_mm }) => {
    const zone = geometry.tyingZone;
    const wire = geometry.paths.flatMap((path, index) => {
      const { count, s_mm, positions, radii_mm } = samplePath(path);
      return Array.from({ length: count }, (_, k) => ({ at: Array.from(positions.subarray(3 * k, 3 * k + 3)), r: radii_mm[k]!, past: index !== zone.path || s_mm[k]! >= zone.start_mm + zone_mm - 1e-6 })).filter(({ at, past }) => past && Math.hypot(at[1]!, at[2]!) > 1);
    });
    expect(wire.length).toBeGreaterThan(10);
    const placed = steps[0]!;
    if (placed.status !== "built" || placed.kind !== "bead") throw new Error("the nymph's bead is built");
    const [middle, ball_mm, rim_mm] = [placed.bead.seat.frame.position[0], 1.5, placed.bead.span.to * zone_mm];
    for (const id of ["abdomen", "thorax"]) {
      const { ties, shell } = bodyOf(steps, id);
      const turns = shell.totalTurns;
      const poses: StrandPose[] = [...Array.from({ length: 13 }, (_, k) => ({ ...HANGS, take: k / 12 })), ...Array.from({ length: 24 * turns + 1 }, (_, k) => ({ ...HANGS, take: 1, wound: k / 24 })), ...[0.2, 0.4, 1].map((tie) => ({ take: 1, wound: turns, tie, trim: 0 }))];
      let nearest = Infinity;
      for (const pose of poses) {
        const { barbs } = strandAt(ties!.strand!, pose);
        for (let p = 0; p < barbs.pointCount; p++) {
          const [x, y, z] = [barbs.positions[3 * p]!, barbs.positions[3 * p + 1]!, barbs.positions[3 * p + 2]!];
          if (p % barbs.starts[1]! >= 8) for (const { at, r } of wire) nearest = Math.min(nearest, Math.hypot(x - at[0]!, y - at[1]!, z - at[2]!) - r - barbs.radii_mm[p]!);
          if (x < rim_mm && Math.hypot(x - middle, y, z) < ball_mm) throw new Error(`${id}: a point of the free end is in the bead, at ${JSON.stringify(pose)}`);
        }
      }
      expect(nearest, id).toBeGreaterThan(0.4);
    }
  });

  it("the thread led ahead lies on the lead's wire and on the shank behind it, and comes down between the two at once, with no loop under the hook", () => {
    const { steps } = SIZES[0]!;
    const { ties } = bodyOf(steps, "abdomen");
    const { positions, sectionCount } = ties!.hold!.wrap.geometry;
    const lead = steps.find((outcome) => outcome.status === "built" && outcome.kind === "wire")!;
    if (lead.status !== "built" || lead.kind !== "wire") throw new Error("the lead is built");
    const coilEnd_mm = lead.wrap.geometry.positions.reduce((most, x, i) => (i % 3 === 0 ? Math.max(most, x) : most), 0);
    // Within a millimetre behind the lead's end, where a turn that was as high there as on the lead stood 0.38 mm off the thread base.
    const behind = Array.from({ length: sectionCount }, (_, k) => 6 * k).flatMap((p) => {
      const [x, y, z] = [(positions[p]! + positions[p + 3]!) / 2, positions[p + 1]!, positions[p + 2]!];
      return x > coilEnd_mm + W / 2 && x < coilEnd_mm + 1 ? [{ off_mm: Math.hypot(y, z), under: y < 0 }] : [];
    });
    expect(behind.some(({ under }) => under)).toBe(true);
    // The highest is under the hook, over the end of the rib's wire: that is 0.15 mm thick and bedded a thread deep, at the most in the tail's first turns on the base, and the thread that binds it goes over it twice. So 0.48 and one thread, and not the lead's 0.62.
    for (const { off_mm } of behind) expect(off_mm).toBeLessThan(0.27 + 0.15 + 3 * T + 0.001);
    // Beside that it lies on the base and on the thread that binds the wire, there and back.
    expect(Math.min(...behind.map(({ off_mm }) => off_mm))).toBeLessThan(0.27 + 3 * T + 0.001);
  });
});
