/**
 * Which turns of a thread go over something: first on made-up surfaces and
 * threads, where one can count along, and then on the wraps the geometry
 * package makes, for a hook, a tube, two layers and a thread that goes toward
 * the front.
 */
import { bareRadiusProfile, buildArmature, profileRadiusAt, stackSteps, type WrapGeometry } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import { loadContent } from "../src/content";
import { ALL_TURNS, coveringTurns, runsOf, TIED_ON_MM, type Span } from "../src/scene/covers";
import { scenePatternOf } from "../src/scene/sceneArmature";

const materials = MaterialLibraryFile.parse(materialsJson).materials;

/** A flat thread that makes so many turns along x, a millimetre a turn, with so many cross-sections in each. */
function threadOf(turns: number, each = 10): WrapGeometry {
  const sectionCount = Math.round(turns * each) + 1;
  const positions = new Float32Array(6 * sectionCount);
  const u = new Float32Array(2 * sectionCount);
  for (let k = 0; k < sectionCount; k++) {
    const x = k / each;
    // Its two edges, a little to either side of its middle.
    positions.set([x - 0.2, 1, 0, x + 0.2, 1, 0], 6 * k);
    u.fill(x / turns, 2 * k, 2 * k + 2);
  }
  return { vertexCount: 2 * sectionCount, positions, normals: new Float32Array(6 * sectionCount), u, indices: new Uint32Array(6 * (sectionCount - 1)), sectionCount, segmentCount: sectionCount - 1 };
}
/** What lies over something between these places. */
const between = (from: number, to: number) => (x_mm: number) => x_mm > from && x_mm < to;
/** Spans in turns, to a millionth. */
const inTurns = (spans: readonly Span[], turns: number) => spans.map((span) => span.map((share) => Math.round(share * turns * 1e6) / 1e6));

describe("the turns of a thread that cover something", () => {
  it("are none on the bare armature, and every one over a coil", () => {
    expect(coveringTurns(threadOf(8), 8, () => false)).toEqual([]);
    expect(coveringTurns(threadOf(8), 8, () => true)).toEqual([[0, 1]]);
    // One that ends in the middle of a turn, too.
    expect(coveringTurns(threadOf(7.4), 7.4, () => true)).toEqual([[0, 1]]);
    expect(coveringTurns(threadOf(0.6), 0.6, () => true)).toEqual([[0, 1]]);
  });

  it("are whole turns, those that touch in one span: over half a coil, over two, and at the thread's own end", () => {
    expect(inTurns(coveringTurns(threadOf(8), 8, between(-1, 4.05)), 8)).toEqual([[0, 4]]);
    // It covers a little more than half of the fifth turn, and a little less.
    expect(inTurns(coveringTurns(threadOf(8), 8, between(-1, 4.55)), 8)).toEqual([[0, 5]]);
    expect(inTurns(coveringTurns(threadOf(8), 8, between(-1, 4.35)), 8)).toEqual([[0, 4]]);
    expect(inTurns(coveringTurns(threadOf(8), 8, (x) => between(0.9, 3.05)(x) || between(5.9, 9)(x)), 8)).toEqual([[1, 3], [6, 8]]);
    expect(inTurns(coveringTurns(threadOf(7.4), 7.4, between(6.9, 9)), 7.4)).toEqual([[7, 7.4]]);
  });

  it("are not made one by a surface that falls beside a bead, where the first few cross-sections read as higher", () => {
    // Four of the ten cross-sections of the first turn.
    expect(coveringTurns(threadOf(8), 8, between(-1, 0.35))).toEqual([]);
  });

  it("go by the middle of each cross-section, whatever its shape", () => {
    // Its rear edge alone is over the coil here.
    expect(coveringTurns(threadOf(1), 1, between(1.05, 9))).toEqual([]);
  });
});

describe("a thread's segments in runs", () => {
  const wrap = threadOf(8);
  const count = wrap.segmentCount;

  it("are all of them, each once and in order, whatever covers", () => {
    for (const covers of [[], ALL_TURNS, [[0, 0.25]], [[0.25, 0.5]], [[0.125, 0.5], [0.75, 1]], [[0.3, 0.301]], [[0.3, 0.301], [0.302, 0.303]]] as (readonly Span[])[]) {
      const runs = runsOf(wrap, covers);
      let at = 0;
      for (const run of runs) {
        expect(run.from).toBe(at);
        expect(run.count).toBeGreaterThan(0);
        at += run.count;
      }
      expect(at, JSON.stringify(covers)).toBe(count);
    }
  });

  it("say which of them cover: all, none, or whole turns of ten segments", () => {
    expect(runsOf(wrap, [])).toEqual([{ from: 0, count, covers: false }]);
    expect(runsOf(wrap, ALL_TURNS)).toEqual([{ from: 0, count, covers: true }]);
    expect(runsOf(wrap, [[1 / 8, 3 / 8]])).toEqual([{ from: 0, count: 10, covers: false }, { from: 10, count: 20, covers: true }, { from: 30, count: 50, covers: false }]);
    expect(runsOf(wrap, [[0, 1 / 8], [7 / 8, 1]])).toEqual([{ from: 0, count: 10, covers: true }, { from: 10, count: 60, covers: false }, { from: 70, count: 10, covers: true }]);
  });

  it("give a segment that a span ends in the middle of to the earlier run", () => {
    expect(runsOf(wrap, [[0.055, 0.105]])).toEqual([{ from: 0, count: 5, covers: false }, { from: 5, count: 4, covers: true }, { from: 9, count: 71, covers: false }]);
  });

  it("count sections and not vertices, also in a thread with six corners to a section", () => {
    const six = { ...wrap, vertexCount: 6 * wrap.sectionCount, u: Float32Array.from({ length: 6 * wrap.sectionCount }, (_, v) => wrap.u[2 * Math.floor(v / 6)]!) };
    expect(runsOf(six, [[0, 0.5]])).toEqual(runsOf(wrap, [[0, 0.5]]));
  });
});

/** The turns of each thread of its own that X-ray sees through, in the order of the steps, for a pattern with these changes. */
function coversOf(json: { readonly steps: readonly { readonly op: string; readonly params: object }[] }, change: (step: (typeof json.steps)[number]) => object = () => ({})) {
  const steps = json.steps.map((step) => ({ ...step, params: { ...step.params, ...change(step) } }));
  const { patterns, materials: library } = loadContent(armaturesJson, materialsJson, { "fly.json": { ...json, steps } });
  const entry = patterns[0]!;
  if (!entry.ok) throw new Error(entry.issues.map(({ message }) => message).join());
  return scenePatternOf(entry, library).layers.flatMap((layer) => (layer.kind === "thread" ? [{ turns: layer.start?.turns, covers: layer.covers, layer }] : []));
}

describe("the threads of the library's flies", () => {
  it("cover their own loose end with the six turns that hold it, and nothing else on the bare armature", () => {
    for (const json of [nymphJson, francesJson]) {
      const [base] = coversOf(json);
      expect(inTurns(base!.covers, base!.turns!)).toEqual([[0, 6]]);
    }
  });

  it("cover something with every turn of the nymph's whip finish, and nothing with the Red Frances', which is on the bare tube", () => {
    expect(coversOf(nymphJson)[1]!.covers).toEqual([[0, 1]]);
    expect(coversOf(francesJson)[1]!.covers).toEqual([]);
  });

  it("go over the loose end again in a second layer, and those turns count as well", () => {
    // The nymph's base is too short for two layers that lie apart, so it goes on to the bend here.
    const two = (json: Parameters<typeof coversOf>[0]) => coversOf(json, ({ op }) => (op === "thread_wrap" ? { layers: 2, ...(json === nymphJson ? { to: 1 } : {}) } : {}))[0]!;
    for (const json of [nymphJson, francesJson]) {
      const { covers, turns } = two(json);
      const [first, second, ...rest] = inTurns(covers, turns!) as [number, number][];
      expect(rest).toEqual([]);
      expect(first).toEqual([0, 6]);
      // The last ones, since the second layer ends where the first began: six of them and what there is of another.
      expect(second![1]).toBeCloseTo(turns!, 5);
      expect(turns! - second![0]).toBeGreaterThan(6);
      expect(turns! - second![0]).toBeLessThan(7);
    }
  });

  it("go by where the end lies when the thread is wound toward the front as well", () => {
    const [base] = coversOf(nymphJson, ({ op }) => (op === "thread_wrap" ? { from: 1, to: 0.6 } : {}));
    expect(inTurns(base!.covers, base!.turns!)).toEqual([[0, 6]]);
  });

  it("cover the lead where they are wound over it, and only there", () => {
    const [base] = coversOf(nymphJson, ({ op }) => (op === "thread_wrap" ? { from: 0.3, to: 1 } : {}));
    const [entry] = loadContent(armaturesJson, materialsJson, { "fly.json": nymphJson }).patterns;
    if (!entry?.ok) throw new Error("the nymph loads");
    const g = buildArmature(entry.armature, entry.pattern.armature.size);
    const [, lead] = stackSteps(entry.pattern, g, materials).steps;
    if (lead?.status !== "built" || lead.kind !== "wire") throw new Error("the nymph's second step is its lead");
    const [first, ...others] = base!.covers;
    expect(others).toEqual([]);
    expect(first![0]).toBe(0);
    expect(first![1]).toBeLessThan(0.6);
    // Every turn it counts lies over the lead for more than half of its way, and the next one does not.
    const { wrap } = base!.layer;
    const onLead = (from: number, to: number) => {
      const places = Array.from({ length: wrap.sectionCount }, (_, k) => k).filter((k) => wrap.u[2 * k]! >= from && wrap.u[2 * k]! < to);
      const middle_mm = (k: number) => (wrap.positions[6 * k]! + wrap.positions[6 * k + 3]!) / 2;
      return places.filter((k) => profileRadiusAt(lead.wrap.over, middle_mm(k) / g.tyingZone.length_mm) > g.bareRadius_mm + TIED_ON_MM).length / places.length;
    };
    const turn = 1 / base!.turns!;
    expect(onLead(first![1] - turn, first![1])).toBeGreaterThan(0.45);
    expect(onLead(first![1], first![1] + turn)).toBeLessThan(0.55);
  });

  it("cover what a body is wound with where they tie it in, on the bare hook as well, and nothing where they go on from there", () => {
    const [base] = nymphJson.steps.filter(({ op }) => op === "thread_wrap");
    const [body] = nymphJson.steps.filter(({ op }) => op === "fiber_wrap");
    // The body starts well in front of the thread, and nothing else is on the hook.
    const steps = [
      { ...base!, params: { ...base!.params, from: 0.95, to: 1 } },
      { ...body!, params: { ...body!.params, from: 0.7, to: 0.4 } },
    ];
    const [entry, ...others] = loadContent(armaturesJson, materialsJson, { "fly.json": { ...nymphJson, steps } }).patterns;
    if (!entry?.ok || others.length > 0) throw new Error("the plain body loads");
    const [layer] = scenePatternOf(entry, materials).layers.filter((each) => each.kind === "body");
    const { thread, turns, bindTurns } = layer!.ties!.hold!;
    expect([turns, bindTurns]).toEqual([8, 5]);
    expect(inTurns(thread.covers, turns)).toEqual([[0, bindTurns]]);
  });

  it("cover what any earlier step tied on, as far as it goes, whatever kind of step that is", () => {
    // The nymph without its lead and the base for its thorax, with the wing case's bunch tied in at one place, as it once was (fromTips.ts), in front of its rib's tie-off, on a thread base that is no more than a few turns at the rear and with a tail pinned there alone, and so far tied: then a thread over all of it.
    const steps = fromTips(nymphJson).steps.filter(({ op, id }) => op !== "wire_wrap" && id !== "thorax_base").map((step) => step.id === "wingcase_tiein" ? { ...step, params: { ...step.params, station: 0.42 } } : (step.op === "thread_wrap" ? { ...step, params: { ...step.params, from: 0.96, to: 1, pitch_mm: 0.12 } } : step.op === "tail_tie_in" ? { ...step, params: { ...step.params, tagTo: undefined } } : step));
    const over = { id: "over", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.12, to: 1 }, text: { en: "Over it all." } };
    /** Where the glass begins after so many steps, as a station. It goes on from there to the rear end. */
    const beginsAfter = (many: number): number => {
      const { covers } = coversOf({ ...nymphJson, steps: [...steps.slice(0, many), over] }).at(-1)!;
      expect(covers.map(([, to]) => to), `after ${many} steps`).toEqual([1]);
      return 0.12 + covers[0]![0] * 0.88;
    };
    const [base, tail, wire, abdomen, rib, bunch, thorax] = [2, 3, 4, 5, 6, 7, 8].map(beginsAfter) as [number, number, number, number, number, number, number];
    expect(base).toBeGreaterThan(0.94);
    // The turns that pin a tail go on in front of the station it is tied in at, and the wire's as far as its tag.
    expect(tail).toBeLessThan(base - 0.02);
    expect(wire).toBeLessThan(0.52);
    // The front of the abdomen is at 0.48, and the turns that tie it off go on from there to 0.44, further than the wire's tag. Those that tie its rib off go on to 0.36.
    expect(abdomen).toBeLessThan(0.45);
    expect(abdomen).toBeLessThan(wire);
    expect(rib).toBeLessThan(abdomen - 0.06);
    expect(rib).toBeLessThan(0.38);
    // The turns that bind the wing case's bunch go on to 0.34 here.
    expect(bunch).toBeLessThan(0.35);
    expect(bunch).toBeLessThan(rib - 0.01);
    expect(thorax).toBeCloseTo(0.12, 6);
  });

  it("a surface counts as something tied on where a single layer of any thread of the library raised it, and never on the bare armature", () => {
    for (const material of Object.values(materials)) if (material.kind === "thread") expect(material.thickness_mm).toBeGreaterThan(2 * TIED_ON_MM);
    for (const armature of Object.values(ArmatureLibraryFile.parse(armaturesJson).armatures)) {
      const size = Object.keys(armature.sizes)[0]!;
      const g = buildArmature(armature, size);
      expect(Math.max(...bareRadiusProfile(g).radii_mm)).toBeLessThan(g.bareRadius_mm + TIED_ON_MM);
    }
  });
});
