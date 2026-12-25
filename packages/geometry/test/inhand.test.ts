/**
 * The thread in hand: where it hangs between the steps' turns, that it is one
 * line from its first turn to its cut, the open turns of a long way, what it
 * keeps clear of while it is held and while it hangs, and that it never jumps.
 *
 * What it should be is worked out here from the readings H1 to H12 in the header
 * of inhand.ts. golden.test.ts has its fingerprints, and what it does beside the
 * fibers, the wires and the legs of a fly is the app's inHand.test.ts to say.
 */
import type { Pattern, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  AT_HAND_MM,
  buildArmature,
  freeThreadAt,
  HANGS_MM,
  profileRadiusAt,
  restack,
  samplePath,
  stackSteps,
  threadsInHand,
  threadWrap,
  type ArmatureGeometry,
  type HandPiece,
  type StepOutcome,
  type ThreadInHand,
  type ThreadWrapResult,
  type Vec3,
} from "../src/index";
import { freeWireAt } from "../src/rib";
import { turnOf } from "../src/trig";
import { hexTube, library, LIBRARY_FIBERS, LIBRARY_LEAD, materials, norm, nymph, NYMPH_THREAD, patterns, plasticTube, sub, toPiece, vec } from "./fixtures";

const THREAD = "thread_8_0_black";
/** The library's thread: how wide it is, how thick, and how far apart open turns of it are. */
const [W, THICK, OPEN] = [0.12, 0.03, 0.96];
const ZONE = 11.5;

const byId = (id: string): Pattern => patterns.find((pattern) => pattern.id === id)!;
const [NYMPH, FRANCES] = [byId("pheasant-tail-nymph-bh"), byId("red-frances-tube")];
const hook = buildArmature(nymph, "14");
/** A fly as it is built, and its threads. */
const tie = (steps: readonly Step[], geometry: ArmatureGeometry = hook, seed = 1) => {
  const { steps: outcomes } = stackSteps({ seed, steps: [...steps] }, geometry, materials);
  return { outcomes, hands: threadsInHand(outcomes, geometry, materials), geometry };
};
const fromLibrary = (pattern: Pattern) => tie(pattern.steps, buildArmature(library[pattern.armature.model]!, pattern.armature.size), pattern.seed);
const [ptn, frances] = [fromLibrary(NYMPH), fromLibrary(FRANCES)];
const [HAND, TUBE] = [ptn.hands[0]!, frances.hands[0]!];
/** The nymph with its base laid all the way to the bend, its tail bound there alone and its wire bound once, from the lead back: so its thread has a long way to go forward before the wire. */
const LONG_WAY = NYMPH.steps.map((step): Step => {
  const changes: Record<string, object> = { base: { to: 1 }, tail: { tagTo: undefined }, rib_tiein: { threadTo: undefined } };
  return { ...step, params: { ...step.params, ...changes[step.id] } } as Step;
});
const led = tie(LONG_WAY, hook, NYMPH.seed);

const wrap = (id: string, from: number, to: number, material = THREAD): Step => ({ id, op: "thread_wrap", params: { material, from, to } });
const bunchAt = (id: string, station: number): Step => ({ id, op: "tie_in", params: { material: LIBRARY_FIBERS, station, count: 6 } });
const whipAt = (id: string, station: number, material?: string): Step => ({ id, op: "whip_finish", params: { station, ...(material && { material }) } });

/** The place a piece begins at (0) or ends at (-1), and any other. */
const placeOf = ({ line, turns }: HandPiece, k: number): Vec3 => vec(line, k < 0 ? turns.length + k : k);
const turnsOf = ({ turns }: HandPiece): number => turns[turns.length - 1]! - turns[0]!;
const offAxis = ([, y, z]: Vec3): number => Math.hypot(y, z);
/** The pieces that end with the thread hanging. */
const hanging = ({ pieces }: ThreadInHand): readonly HandPiece[] => pieces.filter(({ kind }) => kind === "rest" || kind === "ahead" || kind === "waits");
const aheadOf = (outcomes: readonly StepOutcome[], id: string): ThreadWrapResult | undefined => {
  const outcome = outcomes.find(({ step }) => step.id === id)!;
  if (outcome.status !== "built") throw new Error(`${id} is ${outcome.status}${outcome.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return "ahead" in outcome ? outcome.ahead : undefined;
};

describe("H2 and H3: where the thread hangs", () => {
  it("on the nymph: on its short base, at the bend, right over the point of the hook, in front of the abdomen, where the rib is tied off, behind the bead and at the abdomen's front end with the base for the thorax between, and right behind the bead, in the order of its steps", () => {
    expect(hanging(HAND).map((piece) => [piece.step + 1, piece.kind, piece.run, Number(placeOf(piece, -1)[0].toFixed(2))])).toEqual([
      [3, "rest", "wind", 6.95],
      [4, "rest", "wind", 11.44],
      [5, "rest", "wind", 9.95],
      [6, "rest", "lead", 5.16],
      [6, "rest", "tie", 5.4],
      [7, "ahead", "tie", 4.26],
      [7, "rest", "tie", 4.49],
      [8, "ahead", "wind", 2.36],
      [8, "rest", "wind", 5.8],
      [9, "rest", "wind", 2.6],
      // Where the herls are bound, while a loop of it is made.
      [10, "rest", "loop", 5.65],
      [10, "rest", "lead", 2.66],
      [10, "rest", "tie", 2.9],
      [11, "rest", "tie", 2.51],
      [11, "rest", "wind", 2.69],
      // The whip finish goes toward the eye, and ends right behind the bead.
      [12, "rest", "wind", 2.36],
    ]);
  });

  it("H13: where a loop of it is made for a rope it hangs where the herls are bound meanwhile, and then goes once round there before it is led on, and a body whose herls are not twisted has none of that", () => {
    const at = HAND.pieces.findIndex(({ step, run }) => step === 9 && run === "loop");
    const [bind, rest, over, lead] = HAND.pieces.slice(at - 1, at + 3);
    expect([bind, rest, over, lead].map((piece) => [piece!.kind, piece!.run])).toEqual([["turns", "bind"], ["rest", "loop"], ["reach", "loop"], ["turns", "lead"]]);
    expect(turnsOf(rest!) + turnsOf(over!)).toBeCloseTo(1, 5);
    expect(offAxis(placeOf(rest!, -1))).toBeCloseTo(placeOf(rest!, -1)[2], 5);
    // Where one piece ends the next begins, and the lead starts where the bind ended.
    for (const [a, b] of [[bind, rest], [rest, over], [over, lead], [bind, lead]] as const) expect(Math.hypot(...placeOf(a!, -1).map((v, axis) => v - placeOf(b!, 0)[axis]!))).toBeLessThan(0.001);
    const loose = NYMPH.steps.map((step): Step => (step.op === "herl_wrap" ? { ...step, params: { ...step.params, twistWithThread: false } } : step));
    expect(tie(loose).hands[0]!.pieces.some(({ run }) => run === "loop")).toBe(false);
  });

  it("follows what is built, and no list of places: with a longer lead and a shorter abdomen it hangs further back there", () => {
    const steps = NYMPH.steps.map((step): Step => {
      if (step.id === "weight" && step.op === "wire_wrap") return { ...step, params: { ...step.params, from: 0.6 } };
      if (step.id === "abdomen" && step.op === "fiber_wrap") return { ...step, params: { ...step.params, to: 0.58 } };
      return ["base", "tail", "rib_tiein"].includes(step.id) ? ({ ...step, params: { ...step.params, ...(step.op === "thread_wrap" ? { from: 0.61, to: 0.71 } : { tagTo: 0.61 }) } } as Step) : step;
    });
    const [start, bend, wire, front] = hanging(tie(steps.slice(0, 6)).hands[0]!);
    expect(placeOf(start!, -1)[0]).toBeCloseTo(0.71 * ZONE - W / 2, 1);
    expect(placeOf(bend!, -1)[0]).toBeCloseTo(ZONE - W / 2, 1);
    expect(placeOf(wire!, -1)[0]).toBeCloseTo(0.87 * ZONE - W / 2, 1);
    expect(placeOf(front!, -1)[0]).toBeCloseTo(5.16 + 0.1 * ZONE, 1);
    // Where it has a long way to go first it hangs at the end of that too, beside where the next turns begin.
    const [, , ahead, , over] = hanging(led.hands[0]!);
    expect([ahead!.kind, over!.kind]).toEqual(["ahead", "rest"]);
    expect(placeOf(ahead!, -1)[0]).toBeCloseTo(0.51 * ZONE + W / 2, 2);
    expect(placeOf(over!, -1)[0]).toBeCloseTo(5.162, 2);
  });

  it.each([["the nymph", ptn], ["the Red Frances", frances]] as const)("on %s: always a quarter of a turn from the top, on the far side, and down from there, straight but for as little as it has to lean", (_, { hands: [hand] }) => {
    for (const piece of hanging(hand!)) {
      const [x, y, z] = placeOf(piece, -1);
      const said = `step ${piece.step + 1}, ${piece.kind}, at ${x}`;
      expect(z, said).toBeGreaterThan(0.2);
      expect(Math.abs(turnOf(y, z) - 0.25), said).toBeLessThan(0.002);
      expect(Math.abs(piece.turns[piece.turns.length - 1]! % 1), said).toBeCloseTo(0.25, 4);
      const { way, long_mm, held } = freeThreadAt(hand!, { piece: hand!.pieces.indexOf(piece), share: 1 });
      expect([way[0], long_mm, held], said).toEqual([0, HANGS_MM, 0]);
      // Straight down but over the lower part of the hook, where the tail and the wire are bound. There it leans away from the tier, by more than the 2 degrees
      // that the thread alone would need: what hangs behind the wire is the tube of the bobbin, ten times as thick (H8).
      const leans = (Math.atan2(way[2], -way[1]) * 180) / Math.PI;
      expect(leans, said).toBeCloseTo(hand === HAND ? ({ 3: 9.4, 4: 8.5 }[piece.step] ?? 0) : 0, 1);
    }
  });

  it("goes on round beside its own last turn, as far out as that, and is let back along it where it ends under the hook", () => {
    const [rest, back] = [HAND.pieces[1]!, HAND.pieces.find(({ step, kind }) => step === 6 && kind === "rest")!];
    expect(turnsOf(rest)).toBeCloseTo(0.383, 3);
    // The base lies on the bare hook, 0.24 mm thick, and so does the rest of its turn: less than half of its width is over the turn before.
    expect(offAxis(placeOf(rest, 0))).toBeCloseTo(0.27, 6);
    for (let k = 0; k < rest.turns.length; k++) expect(Math.abs(offAxis(placeOf(rest, k)) - 0.27)).toBeLessThan(0.005);
    // The turns that tie the rib off end under the hook, over the wire. On the far side they lie beside it, and so does the thread that hangs from them.
    expect(turnsOf(back)).toBeCloseTo(-0.25, 6);
    expect(offAxis(placeOf(back, 0))).toBeCloseTo(0.755, 3);
    expect(offAxis(placeOf(back, -1))).toBeCloseTo(0.65, 2);
    expect(back.laidTo).toBe(HAND.pieces[HAND.pieces.indexOf(back) - 1]!.laidTo);
  });

  it("H3: is out of the abdomen's way while that is wound, on the lead where the abdomen will be tied off", () => {
    const abdomen = ptn.outcomes[5]!;
    if (abdomen.status !== "built" || abdomen.kind !== "shell") throw new Error("the nymph's sixth step is its abdomen");
    const rest = HAND.pieces.find(({ step, run, kind }) => step === 5 && run === "lead" && kind === "rest")!;
    const [x, y, z] = placeOf(rest, -1);
    expect(x + W / 2).toBeLessThan(abdomen.shell.span.from * ZONE - 0.2);
    expect(x).toBeCloseTo(abdomen.ties!.off!.wrap.band_mm[0] + W / 2, 1);
    expect(Math.hypot(y, z)).toBeCloseTo(abdomen.ties!.off!.wrap.level_mm + THICK, 6);
    // It does not go through the edge of the lead on its way up there.
    const lead = ptn.outcomes[1]!;
    if (lead.status !== "built" || lead.kind !== "wire") throw new Error("the nymph's second step is its lead");
    for (let k = 0; k < rest.turns.length; k++) {
      const [at, ...yz] = placeOf(rest, k);
      if (at - W / 2 < lead.wrap.span.to * ZONE - 0.1) expect(Math.hypot(...yz)).toBeGreaterThanOrEqual(0.62);
    }
  });
});

describe("H2: beside its own last turn", () => {
  it("stays as far out as that turn where the tube beside it is bare, and climbs on to it only as its middle comes over it", () => {
    // Turns side by side on a round tube, that end so much of a turn before the place where the thread hangs.
    const geometry = buildArmature(plasticTube, "15mm");
    const bare = 1.5 + THICK;
    const climbed = [0.2, 0.45, 0.6, 0.7].map((share) => {
      const from = 0.5 + 0.5 * (W / 15);
      const { hands } = tie([wrap("base", from, from + ((5.25 - share + 1) * W) / 15)], geometry);
      const rest = hands[0]!.pieces.at(-1)!;
      expect([rest.kind, turnsOf(rest)]).toEqual(["rest", expect.closeTo(share, 2)]);
      return (offAxis(placeOf(rest, -1)) - bare) / THICK;
    });
    expect(climbed).toEqual([0, 0, 0.2, 0.4].map((share) => expect.closeTo(share, 1)));
  });

  it("does not go into the hook where its last turn has just come down off a coil, on the way to the next turns: it is never further in than the lower of the two", () => {
    const lead: Step = { id: "lead", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.08, to: 0.4 } };
    const { outcomes, hands } = tie([lead, wrap("base", 0.45, 1), whipAt("whip", 0.03)]);
    expect(aheadOf(outcomes, "whip")!.totalTurns).toBeGreaterThan(1);
    const { pieces } = hands[0]!;
    const n = pieces.findIndex(({ kind, step }) => kind === "ahead" && step === 2);
    const [way, reach] = [pieces[n]!, pieces[n + 1]!];
    // In its last turn the way is on the lead still, 0.62 mm out, and then down on the bare hook.
    const lastTurn = Array.from(way.turns.keys()).filter((k) => way.turns[k]! > way.turns.at(-1)! - 1);
    expect(Math.max(...lastTurn.map((k) => offAxis(placeOf(way, k))))).toBeGreaterThan(0.5);
    expect([offAxis(placeOf(reach, 0)), offAxis(placeOf(reach, -1))]).toEqual([expect.closeTo(0.27, 6), expect.closeTo(0.2625, 4)]);
    for (let k = 0; k < reach.turns.length; k++) expect(offAxis(placeOf(reach, k)), `turn ${reach.turns[k]}`).toBeGreaterThan(0.26);
  });
});

describe("H1: one line", () => {
  it.each([["the nymph", ptn], ["the Red Frances", frances]] as const)("on %s each piece begins where the one before it ended, but where the way is not known, and only a thread that is let back turns back", (_, { hands }) => {
    expect(hands).toHaveLength(1);
    const { pieces } = hands[0]!;
    pieces.forEach((piece, n) => {
      const said = `piece ${n}, step ${piece.step + 1}, ${piece.kind}`;
      for (let k = 1; k < piece.turns.length; k++) expect((piece.turns[k]! - piece.turns[k - 1]!) * Math.sign(turnsOf(piece)), said).toBeGreaterThanOrEqual(0);
      if (turnsOf(piece) < 0) expect([piece.kind, turnsOf(piece) > -0.2501], said).toEqual(["rest", true]);
      const before = pieces[n - 1];
      if (!before || piece.kind === "waits") return;
      expect(norm(sub(placeOf(piece, 0), placeOf(before, -1))), said).toBeLessThan(1e-5);
      expect(piece.turns[0]!, said).toBeCloseTo(before.turns[before.turns.length - 1]!, 5);
    });
    expect(pieces.filter(({ kind }) => kind === "waits")).toHaveLength(hands[0] === TUBE ? 1 : 0);
    expect(pieces.at(-1)!.kind).toBe("cut");
  });

  it("goes along the very turns the steps draw, so the thread leaves them where their player cuts them", () => {
    const outcome = ptn.outcomes[3]!;
    if (outcome.status !== "built" || outcome.kind !== "tail") throw new Error("the nymph's fourth step is its tail");
    const { geometry } = outcome.tail.wrap;
    const n = HAND.pieces.findIndex(({ step, kind }) => step === 3 && kind === "turns");
    for (const k of [0, 17, 60, geometry.segmentCount]) {
      const middle = [0, 1, 2].map((axis) => (geometry.positions[6 * k + axis]! + geometry.positions[6 * k + 3 + axis]!) / 2) as unknown as Vec3;
      expect(norm(sub(freeThreadAt(HAND, { piece: n, share: geometry.u[2 * k]! }).at, middle))).toBeLessThan(1e-6);
    }
  });

  it("H4: is out as far as the next turns by the time it comes round to the tier's side, where what they bind hangs", () => {
    const reach = HAND.pieces.find(({ step, kind }) => step === 5 && kind === "reach")!;
    for (let k = 0; k < reach.turns.length; k++) {
      if (reach.turns[k]! - reach.turns[0]! < 0.3) continue;
      expect(placeOf(reach, k)[0]).toBeCloseTo(placeOf(reach, -1)[0], 6);
      // The held fibers reach 0.38 mm there, and the thread over them lies on them.
      if (Math.abs((reach.turns[k]! % 1) - 0.75) < 0.05) expect(offAxis(placeOf(reach, k))).toBeGreaterThan(0.38);
    }
  });
});

describe("H5 and H10: a long way", () => {
  const way = aheadOf(led.outcomes, "rib_tiein")!;

  it("is laid before a wire is brought that is bound from the lead back, with the thread at the bend: six open turns forward, and in no other step", () => {
    expect(way.totalTurns).toBe(6);
    expect(way.material).toBe(NYMPH_THREAD);
    const { positions, vertexCount } = way.geometry;
    const xs = Array.from({ length: vertexCount }, (_, v) => positions[3 * v]!);
    expect([xs[0]!, xs[vertexCount - 1]!].map((x) => x.toFixed(2))).toEqual(["11.38", "5.99"]);
    const ledIn = ({ outcomes }: typeof led) => outcomes.filter((outcome) => outcome.status === "built" && "ahead" in outcome).map(({ step }) => step.id);
    // The nymph's rib and the base for its thorax come after in both (below).
    expect(ledIn(led)).toEqual(["rib_tiein", "rib", "thorax_base"]);
    // The nymph's thread hangs over the point of the hook then, inside its abdomen, and the turns that bind that start from there. It is taken
    // ahead of the rib, one turn, and from the turns that tie that off to the bead, where the base for the thorax starts, two. The third bunch is
    // bound from the abdomen to the bead, and the thorax's herls, which are to be a rope, from there back to the abdomen, so they need no way.
    expect(ledIn(ptn)).toEqual(["rib", "thorax_base"]);
    expect(["rib", "thorax_base"].map((id) => aheadOf(ptn.outcomes, id)!.totalTurns)).toEqual([1, 2]);
    // Herls that are wound beside each other are bound where the thorax starts, and the thread goes back there first, over that bind, three.
    const beside = tie(NYMPH.steps.map((step): Step => (step.op === "herl_wrap" ? { ...step, params: { ...step.params, twistWithThread: false } } : step)));
    expect(ledIn(beside)).toEqual(["rib", "thorax_base", "thorax"]);
    expect(aheadOf(beside.outcomes, "thorax")!.totalTurns).toBe(3);
  });

  it("is made where the next turns start more than an open turn away, and is not where they start nearer", () => {
    const waysTo = (station: number) => aheadOf(tie([wrap("base", 0.5, 1), bunchAt("bunch", station)]).outcomes, "bunch");
    // The thread hangs at 11.44, and a bunch's turns begin 0.81 mm in front of its station.
    const nearest = (11.44 - OPEN + 0.81) / ZONE;
    expect(waysTo(nearest + 0.004)).toBeUndefined();
    expect(waysTo(nearest - 0.004)?.totalTurns).toBe(1);
    // As many turns as come nearest to 0.96 mm for each.
    for (const [station, turns] of [[0.8, 3], [0.7, 4], [0.65, 5]] as const) expect(waysTo(station)?.totalTurns, `at ${station}`).toBe(turns);
  });

  it("lies tight on what is there: on the tail's turns at the bend, on the base, and nowhere in either", () => {
    const { positions, sectionCount } = way.geometry;
    const before = led.outcomes[3]!;
    if (before.status !== "built" || before.kind !== "tail") throw new Error("the nymph's fourth step is its tail");
    const { over, below } = before.tail;
    let least = Infinity;
    for (let k = 0; k < sectionCount; k++) {
      const [x, y, z] = vec(positions, 2 * k);
      const off = Math.hypot(y, z);
      const station = (x + W / 2) / ZONE;
      const said = `at ${x}, ${turnOf(y, z)}`;
      expect(off, said).toBeLessThanOrEqual(profileRadiusAt(over, Math.min(1, station + 0.01)) + THICK + 0.11);
      expect(off, said).toBeGreaterThanOrEqual(profileRadiusAt(below, Math.min(1, station)) + THICK - 1e-6);
      least = Math.min(least, off);
      // Past the tail's turns it is down on the base within half a turn.
      if (x < 10.1) expect(off, said).toBeCloseTo(0.3, 6);
    }
    expect(least).toBeCloseTo(0.3, 6);
  });

  it("changes nothing of the step it leads to, nor of any after it: its turns are pulled flat over it", () => {
    // A thread that starts anew has no way before it, though it is wound at the same places on the same surface.
    const [on, anew] = [tie([wrap("base", 0.5, 1), wrap("second", 0.6, 0.8), bunchAt("bunch", 0.75)]), tie([wrap("base", 0.5, 1, NYMPH_THREAD), wrap("second", 0.6, 0.8), bunchAt("bunch", 0.75)])];
    expect([aheadOf(on.outcomes, "second")?.totalTurns, aheadOf(anew.outcomes, "second")]).toEqual([5, undefined]);
    for (const n of [1, 2]) {
      const [a, b] = [on, anew].map(({ outcomes }) => outcomes[n]!) as [StepOutcome, StepOutcome];
      if (a.status !== "built" || b.status !== "built") throw new Error("both are built");
      const bare = ({ ahead, ...rest }: Extract<StepOutcome, { kind: "thread" }>) => rest;
      expect(a.kind === "thread" ? bare(a) : a).toEqual(b.kind === "thread" ? bare(b) : b);
    }
  });

  it("goes first under a body that has no tie-in of its own, however short it is, and the thread waits past the body", () => {
    const body: Step = { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.7, to: 0.6, turns: 3, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.6 } } };
    const bunch: Step = { id: "bunch", op: "tie_in", params: { material: LIBRARY_FIBERS, station: 0.7, count: 8, pointing: "rear" } };
    const { outcomes, hands } = tie([wrap("base", 0.5, 1), bunch, body]);
    const wound = outcomes[2]!;
    if (wound.status !== "built" || wound.kind !== "shell") throw new Error("the body is built");
    expect([wound.takes, wound.ties?.hold, wound.ties?.off !== undefined]).toEqual([1, undefined, true]);
    // From the bunch's last turn at 8 mm to 6.6 in front of the body: 1.4 mm.
    expect(wound.ahead?.totalTurns).toBe(1);
    const own = hands[0]!.pieces.filter(({ step }) => step === 2);
    expect(own.map(({ kind, run }) => `${kind} ${run}`)).toEqual(["ahead tie", "reach tie", "turns tie", "rest tie"]);
    expect(placeOf(own[0]!, -1)[0]).toBeLessThan(0.6 * ZONE);
    expect(turnsOf(own[1]!)).toBeCloseTo(0.25, 5);
  });

  it("goes under such a body also where it is shorter than one open turn, and where other steps would have none", () => {
    const body: Step = { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.7, to: 0.66, turns: 1, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.6 } } };
    const bunch: Step = { id: "bunch", op: "tie_in", params: { material: LIBRARY_FIBERS, station: 0.7, count: 8, pointing: "rear" } };
    const { outcomes, hands } = tie([wrap("base", 0.5, 1), bunch, body]);
    expect(aheadOf(outcomes, "body")?.totalTurns).toBe(1);
    const way = hands[0]!.pieces.find(({ kind, step }) => kind === "ahead" && step === 2)!;
    const far_mm = placeOf(way, 0)[0] - placeOf(way, -1)[0];
    expect(far_mm).toBeGreaterThan(W);
    expect(far_mm).toBeLessThan(OPEN - 0.1);
  });

  it("is taken out of the way of a rib that is wound over the place the thread hangs at, however short that is, and not of one that ends behind it", () => {
    const body: Step = { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.9, to: 0.6, turns: 4, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.6 } } };
    const wire: Step = { id: "wire", op: "tie_in", params: { material: "copper_wire_small", station: 0.9, tagTo: 0.6 } };
    const ribTo = (to: number) => {
      const { outcomes, hands } = tie([wrap("base", 0.5, 1), wire, body, { id: "rib", op: "rib_helix", params: { material: "copper_wire_small", from: 0.9, to, turns: 4 } }]);
      const rib = outcomes[3]!;
      if (rib.status !== "built" || rib.kind !== "rib") throw new Error("the rib is built");
      const pieces = hands[0]!.pieces.filter(({ step }) => step === 3);
      return { turns: rib.ahead?.totalTurns, kinds: pieces.map(({ kind }) => kind), hung_mm: placeOf(pieces[0]!, 0)[0], waits_mm: placeOf(pieces[0]!, -1)[0], front_mm: rib.rib.span.from * ZONE };
    };
    // Its wire ends 0.2 mm in front of where the thread hangs, and further on: less than an open turn, one, and two.
    for (const [to, turns] of [[0.56, 1], [0.5, 1], [0.42, 2]] as const) {
      const { front_mm, hung_mm, waits_mm, ...made } = ribTo(to);
      expect(made, `to ${to}`).toEqual({ turns, kinds: ["ahead", "reach", "turns", "rest"] });
      expect(front_mm).toBeLessThan(hung_mm - 0.1);
      expect(waits_mm).toBeLessThan(front_mm);
    }
    // One that ends where the body does goes past behind the thread, which stays where it is.
    const behind = ribTo(0.6);
    expect(behind.front_mm).toBeGreaterThan(behind.hung_mm);
    expect([behind.turns, behind.kinds[0]]).toEqual([undefined, "reach"]);
  });

  it("lies on the wire of a coil that nothing covers, and in the grooves between its turns no deeper than the wire lets it", () => {
    const lead: Step = { id: "lead", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.1, to: 0.5 } };
    const { outcomes } = tie([lead, wrap("base", 0.51, 0.8), bunchAt("bunch", 0.25)]);
    const [coil, way] = [outcomes[0]!, aheadOf(outcomes, "bunch")!];
    if (coil.status !== "built" || coil.kind !== "wire") throw new Error("the lead is built");
    const { positions, sides, sectionCount } = coil.wrap.geometry;
    const middles = Array.from({ length: sectionCount }, (_, k) => [0, 1, 2].map((axis) => Array.from({ length: sides }, (_none, j) => positions[3 * (k * sides + j) + axis]!).reduce((sum, value) => sum + value, 0) / sides) as unknown as Vec3);
    let [deepest, touches] = [Infinity, 0];
    for (let k = 0; k < way.geometry.sectionCount; k++) {
      // The middle of its inner face.
      const [a, b] = [vec(way.geometry.positions, 2 * k), vec(way.geometry.positions, 2 * k + 1)];
      const inner = 1 - THICK / offAxis(a);
      const at: Vec3 = [(a[0] + b[0]) / 2, a[1] * inner, a[2] * inner];
      if (at[0] > 0.48 * ZONE) continue;
      const room = Math.min(...middles.map((middle) => norm(sub(at, middle)))) - 0.19;
      deepest = Math.min(deepest, room);
      if (room < 0.02) touches++;
    }
    expect(deepest).toBeGreaterThan(-0.005);
    expect(touches).toBeGreaterThan(20);
  });

  it("sets off from where the thread was let back to, though it lies further out than that a little later", () => {
    const body: Step = { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.9, to: 0.7, turns: 4, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.6 } } };
    const { outcomes, hands } = tie([wrap("base", 0.4, 1), body, bunchAt("bunch", 0.45)]);
    const way = aheadOf(outcomes, "bunch")!;
    expect(way.totalTurns).toBeGreaterThan(1);
    const { pieces } = hands[0]!;
    const n = pieces.findIndex(({ kind, step }) => kind === "ahead" && step === 2);
    expect(turnsOf(pieces[n - 1]!)).toBeCloseTo(-0.25, 5);
    expect(norm(sub(placeOf(pieces[n]!, 0), placeOf(pieces[n - 1]!, -1)))).toBeLessThan(1e-9);
    // The way itself lies on those turns, and the line is on it from a quarter of a turn on.
    const middleOf = (section: number): Vec3 => [0, 1, 2].map((axis) => (way.geometry.positions[6 * section + axis]! + way.geometry.positions[6 * section + 3 + axis]!) / 2) as unknown as Vec3;
    expect(offAxis(middleOf(0)) - offAxis(placeOf(pieces[n]!, 0))).toBeGreaterThan(0.02);
    const quarter = way.geometry.segmentCount / way.totalTurns / 4;
    for (const k of [quarter, 2 * quarter, way.geometry.segmentCount]) expect(norm(sub(placeOf(pieces[n]!, k), middleOf(k))), `section ${k}`).toBeLessThan(1e-9);
  });

  it("is laid by the runner from the very place the thread was let back to, and not from where the turns before it ended, further on along the hook", () => {
    const wire: Step = { id: "wire", op: "tie_in", params: { material: "copper_wire_small", station: 0.95, tagTo: 0.51 } };
    const { outcomes, hands } = tie([wrap("base", 0.4, 1), wire, bunchAt("bunch", 0.6)]);
    const { positions } = aheadOf(outcomes, "bunch")!.geometry;
    const back = hands[0]!.pieces.find(({ kind, step }) => kind === "rest" && step === 1)!;
    expect(turnsOf(back)).toBeLessThan(-0.1);
    expect(placeOf(back, 0)[0] - placeOf(back, -1)[0]).toBeGreaterThan(0.03);
    expect((positions[0]! + positions[3]!) / 2).toBeCloseTo(placeOf(back, -1)[0], 5);
  });

  it("H6: is not laid over a step that is not built or is refused, across a bead, or on a surface that is not round: there the thread hangs where the next turns start as their step begins", () => {
    const hair: Step = { id: "hair", op: "dubbing_body", params: { material: "dubbing_wool_red", from: 0.9, to: 0.8, profile: { type: "linear", r0_mm: 1, r1_mm: 1 } } };
    const late: Step = { id: "late", op: "wing_case", params: { tieIn: "none", from: 0.9, to: 0.7 } };
    const bead: Step = { id: "bead", op: "bead", params: { material: "tungsten_bead_copper_3_0", station: 0.6 } };
    const kindsIn = (steps: readonly Step[], geometry?: ArmatureGeometry) => {
      const { outcomes, hands } = tie(steps, geometry);
      return [aheadOf(outcomes, "bunch")?.totalTurns, hands.map(({ pieces }) => pieces.filter(({ kind }) => kind === "ahead" || kind === "waits").map(({ kind, step }) => `${kind} ${step}`))];
    };
    expect(kindsIn([wrap("base", 0.8, 1), bunchAt("bunch", 0.4)])).toEqual([8, [["ahead 1"]]]);
    for (const between of [hair, late]) expect(kindsIn([wrap("base", 0.8, 1), between, bunchAt("bunch", 0.4)])).toEqual([undefined, [["waits 2"]]]);
    expect(kindsIn([wrap("base", 0.8, 1), bead, bunchAt("bunch", 0.4)])).toEqual([undefined, [["waits 2"]]]);
    // Over a step that is not built it is not known how the thread came there, however near the next turns are.
    const beside = bunchAt("bunch", 0.99);
    expect(kindsIn([wrap("base", 0.8, 1), beside])).toEqual([undefined, [[]]]);
    for (const between of [hair, late]) expect(kindsIn([wrap("base", 0.8, 1), between, beside])).toEqual([undefined, [["waits 2"]]]);
    const [round, hex] = [buildArmature(plasticTube, "15mm"), buildArmature(hexTube, "10mm")];
    const head = (geometry: ArmatureGeometry) => {
      const { outcomes, hands } = tie([wrap("base", 0.5, 1), whipAt("bunch", 0.08)], geometry);
      return [aheadOf(outcomes, "bunch")?.totalTurns, hands[0]!.pieces.some(({ kind }) => kind === "waits")];
    };
    // The first turn of a whip finish is the one at its rear edge, and so near is the way there.
    expect(head(round)).toEqual([14, false]);
    expect(head(hex)).toEqual([undefined, true]);
    // From its first moment on.
    const waits = TUBE.pieces.findIndex(({ kind }) => kind === "waits");
    const now = freeThreadAt(TUBE, { piece: waits, share: 1e-9 });
    expect([now.at[0], now.held, now.long_mm]).toEqual([expect.closeTo(0.5627, 3), 0, HANGS_MM]);
  });
});

describe("H11 and H12: where a thread begins and ends", () => {
  const kindsOf = (steps: readonly Step[]) => tie(steps).hands.map(({ material, pieces, until }) => [material, pieces.at(-1)!.kind, pieces.map(({ step }) => step).filter((step, n, all) => step !== all[n - 1]), until]);

  it("a fly without thread has none, nor has one with only a bead and a coil", () => {
    expect(tie([]).hands).toEqual([]);
    expect(tie([{ id: "bead", op: "bead", params: { material: "tungsten_bead_copper_3_0", station: 0 } }, { id: "lead", op: "wire_wrap", params: { material: LIBRARY_LEAD, from: 0.3, to: 0.5 } }]).hands).toEqual([]);
  });

  it("is cut after a whip finish that nothing with the same thread comes after, and else goes on", () => {
    expect(kindsOf([wrap("base", 0.5, 1)])).toEqual([[THREAD, "rest", [0], undefined]]);
    expect(kindsOf([wrap("base", 0.5, 1), whipAt("whip", 0.4)])).toEqual([[THREAD, "cut", [0, 1], undefined]]);
    expect(kindsOf([wrap("base", 0.5, 1), whipAt("whip", 0.4), whipAt("again", 0.4)])).toEqual([[THREAD, "cut", [0, 1, 2], undefined]]);
  });

  it("a thread wrap after a whip finish begins a new one, and so does any turn of another thread, with no way from the old one's place", () => {
    const two = [wrap("base", 0.5, 1), whipAt("whip", 0.4), wrap("second", 0.8, 0.9), whipAt("end", 0.75)];
    expect(kindsOf(two)).toEqual([[THREAD, "cut", [0, 1], 2], [THREAD, "cut", [2, 3], undefined]]);
    expect(aheadOf(tie(two).outcomes, "second")).toBeUndefined();
    const other = [wrap("base", 0.5, 1), whipAt("whip", 0.4, "thread_8_0_red")];
    expect(kindsOf(other)).toEqual([[THREAD, "rest", [0], 1], ["thread_8_0_red", "cut", [1], undefined]]);
    expect(aheadOf(tie(other).outcomes, "whip")).toBeUndefined();
  });

  it("falls straight down once it is cut, from where the blades met: right under the turns it comes from", () => {
    const piece = HAND.pieces.length - 1;
    const [whole, half, gone] = [0, 0.5, 1].map((share) => freeThreadAt(HAND, { piece, share }));
    expect([whole!.gone, half!.gone, gone!.gone]).toEqual([0, 0.5, 1]);
    expect(whole!.at).toEqual(freeThreadAt(HAND, { piece: piece - 1, share: 1 }).at);
    const { at, end } = HAND.cut!;
    // The cut is on the thread that hangs there, and lower than any of the turns.
    const down_mm = norm(sub(at, whole!.at));
    at.forEach((value, i) => expect(value).toBeCloseTo(whole!.at[i]! + down_mm * whole!.way[i]!, 9));
    expect(end).toEqual(whole!.way);
    const turns = HAND.pieces.filter(({ step, kind }) => step === HAND.pieces[piece]!.step && kind === "turns").flatMap(({ line }) => Array.from({ length: line.length / 3 }, (_, k) => line[3 * k + 1]!));
    expect(at[1]).toBeLessThan(Math.min(...turns) - 0.3);
    for (const now of [half!, gone!]) expect([now.at[0], now.at[2], now.way]).toEqual([at[0], at[2], whole!.way]);
    expect(at[1] - gone!.at[1]).toBeCloseTo(14, 9);
    expect(at[1] - half!.at[1]).toBeLessThan(4);
  });

  it("only a thread that is cut has a cut", () => {
    expect(tie([wrap("base", 0.5, 1)]).hands[0]).not.toHaveProperty("cut");
    expect(tie([wrap("base", 0.5, 1), whipAt("whip", 0.4), wrap("second", 0.8, 0.9)]).hands.map(({ cut }) => cut !== undefined)).toEqual([true, false]);
  });
});

/** Every piece of a thread at so many moments for each turn, and at the least at so many, and the free thread there. */
function* posesOf(hand: ThreadInHand, perTurn: number, least = perTurn) {
  for (const [piece, own] of hand.pieces.entries()) {
    const many = Math.max(least, Math.ceil(Math.abs(turnsOf(own)) * perTurn));
    for (let k = 0; k <= many; k++) yield { own, piece, share: k / many, many, now: freeThreadAt(hand, { piece, share: k / many }) };
  }
}

/** The least distance between two straight pieces, neither of them a point. */
function apart(p: Vec3, q: Vec3, a: Vec3, b: Vec3): number {
  const [along, other, from] = [sub(q, p), sub(b, a), sub(p, a)];
  const dot = (v: Vec3, w: Vec3): number => v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
  const [aa, ab, bb, af, bf] = [dot(along, along), dot(along, other), dot(other, other), dot(along, from), dot(other, from)];
  const flat = aa * bb - ab * ab;
  const [s, t] = [(ab * bf - bb * af) / flat, (aa * bf - ab * af) / flat];
  // Where they are nearest past an end of either, one of the four ends is nearest to the other piece.
  if (!(flat > 1e-12 && s >= 0 && s <= 1 && t >= 0 && t <= 1)) return Math.min(toPiece(p, a, b), toPiece(q, a, b), toPiece(a, p, q), toPiece(b, p, q));
  return norm([0, 1, 2].map((axis) => from[axis]! + s * along[axis]! - t * other[axis]!) as unknown as Vec3);
}

describe("H7, H8 and H9: the free thread", () => {
  it("is 4 mm long while it is wound, and leans along the hook as the turns do, by no more than half a millimetre for each out, and not where a piece begins or ends, but in a bead's hole, where it leans out past the rim", () => {
    expect(HAND.held_mm).toBe(AT_HAND_MM);
    let most = 0;
    for (const { own, share, now } of posesOf(HAND, 24)) {
      if (own.kind !== "turns") continue;
      expect([now.long_mm, now.held]).toEqual([AT_HAND_MM, 1]);
      expect(Math.abs(norm(now.way) - 1)).toBeLessThan(1e-12);
      // Along the tangent: square to the way out of the axis, and on round.
      const [, y, z] = now.at;
      expect(Math.abs(now.way[1] * y + now.way[2] * z)).toBeLessThan(1e-9);
      expect(now.way[2] * y - now.way[1] * z).toBeGreaterThan(0);
      const leans = Math.abs(now.way[0]) / Math.hypot(now.way[1], now.way[2]);
      // The base for the thorax begins in the hole of the nymph's bead, whose rim is at 2.287 mm and 0.98 mm in radius: there it leans as hole.test.ts says.
      const [deep_mm, across_mm] = [HAND.radius_mm + 2.2867 - now.at[0], Math.sqrt(0.98 ** 2 - y * y - z * z)];
      const past = deep_mm > 0 ? deep_mm / across_mm : 0;
      expect(leans).toBeLessThanOrEqual(Math.max(0.5, past + 1e-3));
      if (share === 0 || share === 1) expect(leans).toBeLessThan(past > 0 ? past + 1e-3 : 1e-9);
      if (!(past > 0)) most = Math.max(most, leans);
    }
    expect(most).toBeGreaterThan(0.3);
  });

  it("stays clear of every hook of the library, its bend and its points, held, hanging and on the way from one to the other: by 0.1 mm at the least, and shorter where a hook leaves less room", () => {
    const held: Record<string, number> = {};
    // A smaller fly beside the nymph, whose thread is taken up right over a treble's lower point.
    const small = [wrap("base", 0.94, 1), { id: "tail", op: "tail_tie_in", params: { material: LIBRARY_FIBERS, station: 1, count: 8, length: { ratio: 0.6 } } } as Step, whipAt("whip", 0.9)];
    for (const [model, armature] of Object.entries(library)) {
      if (armature.kind !== "hook") continue;
      for (const size of Object.keys(armature.sizes)) {
        const geometry = buildArmature(armature, size);
        const [hands, others] = [NYMPH.steps, small].map((steps) => tie(steps, geometry, NYMPH.seed).hands) as [readonly ThreadInHand[], readonly ThreadInHand[]];
        expect([hands.length, others.length], `${model} ${size}`).toEqual([1, 1]);
        // The wire of the hook past its shank, in pieces.
        const pieces = geometry.paths.flatMap((path) => {
          const { count, positions, radii_mm } = samplePath(path);
          return Array.from({ length: count - 1 }, (_, k) => ({ a: vec(positions, k), b: vec(positions, k + 1), r: Math.max(radii_mm[k]!, radii_mm[k + 1]!) })).filter(({ a, b }) => a[1] < -1 || b[1] < -1);
        });
        const lowest = Math.min(...pieces.map(({ a, b }) => Math.min(a[1], b[1])));
        held[`${model} ${size}`] = Number(hands[0]!.held_mm.toFixed(2));
        for (const hand of [...hands, ...others]) {
          for (const { own, now, share } of posesOf(hand, 24, 100)) {
            if (now.gone > 0) continue;
            // As much of it as is no lower than the hook.
            const long_mm = Math.min(now.long_mm, 1 - lowest);
            const end = [0, 1, 2].map((axis) => now.at[axis]! + long_mm * now.way[axis]!) as unknown as Vec3;
            for (const { a, b, r } of pieces) {
              if (Math.max(now.at[0], end[0]) < Math.min(a[0], b[0]) - 1 || Math.min(now.at[0], end[0]) > Math.max(a[0], b[0]) + 1) continue;
              const room = apart(now.at, end, a, b) - r - hand.radius_mm;
              if (room < 0.1) expect.fail(`${model} ${size}, step ${own.step + 1}, ${own.kind} at ${share}: ${room} mm from the hook`);
            }
          }
        }
      }
    }
    expect(held).toEqual({ "nymph_2xl_2xh 14": 4, "nymph_2xl_2xh 16": 3.33, "double_salmon 8": 4, "double_salmon 10": 4, "treble_salmon 12": 3.62, "treble_salmon 14": 3.03 });
  });

  it.each([
    ["leans out of the way of the wire of a rib that is wound the other way round than the thread and comes past on the tier's side, and would be in it if it hung straight down", "counter", 0.48],
    ["hangs straight down beside the nymph's own rib, whose wire comes down on the far side: no lean of 14 degrees keeps it clear, and the wire goes through it for a moment (a known limit)", "standard", 0.4],
  ] as const)("%s", (_, direction, to) => {
    const { outcomes, hands } = tie(NYMPH.steps.map((step): Step => (step.op === "rib_helix" ? { ...step, params: { ...step.params, direction, to } } : step)), hook, NYMPH.seed);
    const hand = hands[0]!;
    const outcome = outcomes[6]!;
    if (outcome.status !== "built" || outcome.kind !== "rib") throw new Error("the nymph's seventh step is its rib");
    const { motion } = outcome.rib;
    // Where it hangs while the rib is wound: where the abdomen's tie-off left it, or taken ahead of the rib from there.
    const piece = hand.pieces.findIndex(({ step, kind, run }) => (direction === "counter" ? step === 5 && kind === "rest" && run === "tie" : step === 6 && kind === "ahead"));
    const now = freeThreadAt(hand, { piece, share: 1 });
    /** Over how much of the winding the wire is in the way, and how deep. */
    let inIt = 0;
    const roomOf = (way: Vec3): number => {
      let least = Infinity;
      inIt = 0;
      for (let k = 0; k <= 600; k++) {
        const before = least;
        let here = Infinity;
        const wire = freeWireAt(motion, k / 600, now.at[0], 1);
        for (let p = 1; p < wire.length; p++) {
          for (let share = 0; share <= 1; share += 0.25) {
            const at = [0, 1, 2].map((axis) => wire[p - 1]![axis]! + share * (wire[p]![axis]! - wire[p - 1]![axis]!)) as unknown as Vec3;
            here = Math.min(here, toPiece(at, now.at, [now.at[0] + 9 * way[0], now.at[1] + 9 * way[1], now.at[2] + 9 * way[2]]) - motion.wire_mm - hand.radius_mm);
          }
        }
        least = Math.min(before, here);
        if (here < 0) inIt++;
      }
      return least;
    };
    if (direction === "counter") {
      expect(now.way[2]).toBeGreaterThan(0.05);
      expect(roomOf(now.way)).toBeGreaterThan(0);
      expect(roomOf([0, -1, 0])).toBeLessThan(0);
    } else {
      expect(now.way).toEqual([0, -1, 0]);
      expect(roomOf(now.way)).toBeGreaterThan(-0.05);
      expect(inIt / 600).toBeLessThan(0.01);
    }
  });

  it("hangs straight down where it is taken out of the way first, as it is where the rib will be wound right over the place it hangs from: the wire does not move until then", () => {
    const wire = (id: string, station: number): Step => ({ id, op: "tie_in", params: { material: "copper_wire_small", station, tagTo: 0.45 } });
    const { outcomes, hands } = tie([wrap("base", 0.4, 1), wire("wire", 0.95), bunchAt("bunch", 0.7), { id: "rib", op: "rib_helix", params: { material: "copper_wire_small", from: 0.95, to: 0.5, turns: 5 } }]);
    expect(outcomes.map(({ status }) => status)).toEqual(Array(4).fill("built"));
    const rest = hands[0]!.pieces.filter(({ step, kind }) => step === 2 && kind === "rest").at(-1)!;
    expect(placeOf(rest, -1)[0]).toBeCloseTo(8, 0);
    expect(rest.leans).toEqual([0, 0]);
    const ahead = hands[0]!.pieces.find(({ step, kind }) => step === 3 && kind === "ahead")!;
    expect(placeOf(ahead, -1)[0]).toBeLessThan(0.5 * ZONE);
  });

  it.each([["counter", 0.56, 4], ["standard", 0.54, 3]] as const)("nor does it lean out of the way of a wire while it waits to be taken there, where the %s rib would come by near enough for that", (direction, to, turns) => {
    const body: Step = { id: "body", op: "fiber_wrap", params: { material: LIBRARY_FIBERS, from: 0.9, to: 0.6, turns: 4, profile: { type: "linear", r0_mm: 0.5, r1_mm: 0.6 } } };
    const wire: Step = { id: "wire", op: "tie_in", params: { material: "copper_wire_small", station: 0.9, tagTo: 0.45 } };
    const { outcomes, hands } = tie([wrap("base", 0.45, 1), wire, body, { id: "rib", op: "rib_helix", params: { material: "copper_wire_small", from: 0.9, to, turns, direction } }]);
    expect(aheadOf(outcomes, "rib")?.totalTurns).toBe(1);
    const own = hands[0]!.pieces.filter(({ step, kind }) => (step === 2 && kind === "rest") || (step === 3 && kind === "ahead"));
    expect(own.map(({ kind, run }) => `${kind} ${run}`)).toEqual(["rest lead", "rest tie", "ahead tie"]);
    // Leaning would be by 14 degrees for the one and by 9 for the other.
    for (const { leans } of own) expect(leans).toEqual([0, 0]);
  });

  it("nor does it lean by more than 14 degrees for a wire: where it would need more, it hangs straight down", () => {
    const ribbed = (station: number) => {
      const wire: Step = { id: "wire", op: "tie_in", params: { material: "copper_wire_small", station: 0.95, tagTo: 0.45 } };
      const rib: Step = { id: "rib", op: "rib_helix", params: { material: "copper_wire_small", from: 0.95, to: 0.6, turns: 3, direction: "counter" } };
      const { outcomes, hands } = tie([wrap("base", 0.4, 1), wire, bunchAt("bunch", station), rib]);
      expect(outcomes.map(({ status }) => status)).toEqual(Array(4).fill("built"));
      return hands[0]!.pieces.filter(({ step, kind }) => step === 2 && kind === "rest").at(-1)!.leans[1];
    };
    // Just in front of the rib 7 degrees are enough. It needs more the further forward it hangs: 12.6 a twentieth of a millimetre on, and over 14 a fiftieth further.
    expect(ribbed(0.6)).toBeCloseTo(0.118, 2);
    expect(ribbed(0.596)).toBeCloseTo(0.223, 2);
    expect(ribbed(0.594)).toBe(0);
  });

  it.each([["the nymph", HAND, 0], ["the Red Frances", TUBE, 1]] as const)("on %s never jumps: from one moment to the next it goes half as far when the moments are twice as close, in every piece and from one to the next, but where it is not known how it came", (_, hand, jumps) => {
    const placesAt = ({ at, way }: { readonly at: Vec3; readonly way: Vec3 }) => [at, [0, 1, 2].map((axis) => at[axis]! + 4 * way[axis]!) as unknown as Vec3];
    hand.pieces.forEach((own, piece) => {
      const many = Math.max(200, Math.ceil(Math.abs(turnsOf(own)) * 200));
      const furthest = (of: number): number => {
        // Once it is cut, what is left of it is the piece under the blades (H11), so there it is looked at from that moment on.
        let [most, before] = [0, placesAt(freeThreadAt(hand, { piece, share: own.kind === "cut" ? 1e-9 : 0 }))];
        for (let k = 1; k <= of; k++) {
          const next = placesAt(freeThreadAt(hand, { piece, share: k / of }));
          most = Math.max(most, norm(sub(next[0]!, before[0]!)), norm(sub(next[1]!, before[1]!)));
          before = next;
        }
        return most;
      };
      const [once, twice] = [furthest(many), furthest(2 * many)];
      expect(twice, `piece ${piece}, ${own.kind}`).toBeLessThanOrEqual(0.6 * once + 1e-9);
    });
    let seen = 0;
    for (let piece = 1; piece < hand.pieces.length; piece++) {
      const [ends, begins] = [freeThreadAt(hand, { piece: piece - 1, share: 1 }), freeThreadAt(hand, { piece, share: 0 })];
      const moved = placesAt(begins).map((at, n) => norm(sub(at, placesAt(ends)[n]!)));
      if (hand.pieces[piece]!.kind === "waits") {
        expect(moved[0]).toBeGreaterThan(9);
        seen++;
        continue;
      }
      expect(Math.max(...moved), `into piece ${piece}, ${hand.pieces[piece]!.kind}`).toBeLessThan(1e-4);
      expect([begins.held, begins.long_mm]).toEqual([ends.held, ends.long_mm]);
    }
    expect(seen).toBe(jumps);
  });

  it("H9: gets short before it goes round, and long after it, and is turned down before it is longer than when it is held", () => {
    for (const { own, share, now } of [...posesOf(HAND, 60), ...posesOf(led.hands[0]!, 60)]) {
      const made = Math.abs(now.laid % 1 || (share > 0.5 ? 1 : 0));
      if (own.kind === "reach" && made > 0.35 && made < 1) expect(now.long_mm).toBe(AT_HAND_MM);
      if (own.kind === "rest" && now.long_mm > AT_HAND_MM + 1e-9) expect(now.way[1]).toBeLessThan(-0.99);
      // The way ahead is two turns or six, and it is long for the first and the last three quarters of one at the most.
      if (own.kind === "ahead" && Math.min(share, 1 - share) * turnsOf(own) > 0.78) expect(now.long_mm).toBe(AT_HAND_MM);
      // It gets long last of all: while it goes round at all it is a hand's breadth at the most, and 200 mm once it hangs still.
      if (["reach", "rest"].includes(own.kind) && turnsOf(own) !== 0 && share > 0.2 && share < 0.6) expect(now.long_mm, `${own.kind} at ${share}`).toBeLessThan(20);
    }
  });
});

describe("what it leaves on the hook", () => {
  it("is a ribbon as wide as the thread, one part for each piece that goes on, whose u is the piece and how much of it is made", () => {
    const { laid, pieces } = HAND;
    expect(laid.indices.length).toBe(pieces.at(-1)!.laidTo);
    expect(laid.indices.length / 3).toBeLessThan(1000);
    let [from, before] = [0, 0];
    pieces.forEach((piece, n) => {
      const isLaid = ["ahead", "reach", "rest"].includes(piece.kind) && turnsOf(piece) > 0;
      expect(piece.laidTo - before, `piece ${n}`).toBe(isLaid ? 6 * (piece.turns.length - 1) : 0);
      for (let i = before; i < piece.laidTo; i++) expect(Math.floor(laid.indices[i]! / 2) - from).toBeLessThan(piece.turns.length);
      if (isLaid) {
        piece.turns.forEach((at, k) => {
          const [a, b] = [vec(laid.positions, 2 * (from + k)), vec(laid.positions, 2 * (from + k) + 1)];
          expect(b[0] - a[0]).toBeCloseTo(W, 5);
          expect(norm(sub([(a[0] + b[0]) / 2, a[1], a[2]], placeOf(piece, k)))).toBeLessThan(1e-6);
          expect(laid.u[2 * (from + k)]).toBeCloseTo(n + (at - piece.turns[0]!) / turnsOf(piece), 5);
          // It faces out from the hook, also where it climbs up on the lead.
          const [, y, z] = vec(laid.normals, 2 * (from + k));
          expect(y * a[1] + z * a[2]).toBeGreaterThan(0.6 * Math.hypot(a[1], a[2]));
        });
        from += piece.turns.length;
      }
      before = piece.laidTo;
    });
  });

  it("follows the flats of a six-sided tube, over the thread that is there and never in the tube", () => {
    const base = threadWrap(FRANCES.steps[0]!.op === "thread_wrap" ? FRANCES.steps[0]!.params : (undefined as never), frances.geometry, { radii_mm: new Float64Array(256).fill(1.5), cornerRadii_mm: new Float64Array(256) }, 0, materials);
    expect(base.totalTurns).toBeGreaterThan(40);
    // How far out it is on the flat it is nearest to, each 60 degrees from the next, the first on top.
    const onFlat = ([, y, z]: Vec3): number => Math.max(...Array.from({ length: 6 }, (_, k) => y * Math.cos((k * Math.PI) / 3) + z * Math.sin((k * Math.PI) / 3)));
    const flat = 1.5 * (Math.sqrt(3) / 2);
    for (const { step, kind, turns, line } of TUBE.pieces) {
      if (kind !== "rest" && kind !== "reach") continue;
      // Half a turn more behind the base, over bare tube: it lies on that, and nobody sees in under it.
      const most = step === 0 ? 1.25 : 2.5;
      for (let k = 0; k < turns.length; k++) {
        for (const share of k + 1 < turns.length ? [0, 0.5] : [0]) {
          const [a, b] = [vec(line, k), vec(line, Math.min(k + 1, turns.length - 1))];
          const out = onFlat([0, 1, 2].map((axis) => a[axis]! + share * (b[axis]! - a[axis]!)) as unknown as Vec3);
          expect(out, `${kind}, turn ${turns[k]}`).toBeGreaterThan(flat + 0.5 * THICK);
          expect(out, `${kind}, turn ${turns[k]}`).toBeLessThan(flat + most * THICK);
        }
      }
    }
  });

  it("keeps the held thread off a six-sided tube: it points along the flat it lies on, or out from it", () => {
    const onFlat = ([, y, z]: Vec3): number => Math.max(...Array.from({ length: 6 }, (_, k) => y * Math.cos((k * Math.PI) / 3) + z * Math.sin((k * Math.PI) / 3)));
    const flat = 1.5 * (Math.sqrt(3) / 2);
    for (const { own, now } of posesOf(TUBE, 60)) {
      if (own.kind !== "turns") continue;
      for (const on of [0.1, 0.3, 0.8, 1.5, 3]) expect(onFlat([0, 1, 2].map((axis) => now.at[axis]! + on * now.way[axis]!) as unknown as Vec3)).toBeGreaterThan(flat);
    }
  });
});

describe("a thread with every other change to the pattern", () => {
  it("is built again from the first step that differs, with the same way and the same line as from nothing", () => {
    const [long, plain] = [{ ...NYMPH, steps: LONG_WAY }, NYMPH.steps];
    // The nymph's own too, whose short base and tail are turned into those of the other.
    expect(threadsInHand(restack(stackSteps({ ...NYMPH, steps: plain }, hook, materials), long, hook, materials).steps, hook, materials)).toEqual(led.hands);
    const changed = LONG_WAY.map((step): Step => (step.id === "tail" && step.op === "tail_tie_in" ? { ...step, params: { ...step.params, count: 6 } } : step));
    const without = LONG_WAY.filter(({ id }) => id !== "tail");
    const first = stackSteps(long, hook, materials);
    for (const steps of [changed, without]) {
      const [again, fresh] = [restack(first, { ...NYMPH, steps }, hook, materials), stackSteps({ ...NYMPH, steps }, hook, materials)];
      expect(aheadOf(again.steps, "rib_tiein")!.totalTurns).toBe(6);
      expect(aheadOf(again.steps, "rib_tiein")).toEqual(aheadOf(fresh.steps, "rib_tiein"));
      expect(threadsInHand(again.steps, hook, materials)).toEqual(threadsInHand(fresh.steps, hook, materials));
    }
    // Without the tail's turns under it the way is another, though it goes between the same places.
    const bare = aheadOf(restack(first, { ...NYMPH, steps: without }, hook, materials).steps, "rib_tiein")!;
    expect(Math.max(...bare.geometry.positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.3, 5);
    expect(Math.max(...aheadOf(first.steps, "rib_tiein")!.geometry.positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.41, 2);
  });

  it("writes to nothing it is given", () => {
    const written = JSON.stringify(ptn.outcomes, (_, value: unknown) => (ArrayBuffer.isView(value) ? Array.from(value as Float64Array) : value));
    threadsInHand(ptn.outcomes, hook, materials);
    expect(JSON.stringify(ptn.outcomes, (_, value: unknown) => (ArrayBuffer.isView(value) ? Array.from(value as Float64Array) : value))).toBe(written);
  });
});
