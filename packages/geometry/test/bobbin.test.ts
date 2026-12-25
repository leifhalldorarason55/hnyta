/**
 * The bobbin on the thread in hand: where its mouth is, which way its tube goes, when
 * it is seen, and that the tube is kept out of every hook. What it should be is worked
 * out here from the readings Q1 to Q6 in the header of bobbin.ts. How it is drawn, and
 * that it meets no scissors and no bead, is the app's bobbin.test.ts to say.
 */
import type { Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  AT_HAND_MM,
  bobbinSeen,
  buildArmature,
  FEW_TURNS,
  freeThreadAt,
  goesRound,
  HANGS_MM,
  stackSteps,
  threadsInHand,
  TUBE_LONG_MM,
  TUBE_RADIUS_MM,
  withBobbin,
  type HandPiece,
  type ThreadAndBobbin,
  type ThreadInHand,
  type Vec3,
} from "../src/index";
import { turnOf } from "../src/trig";
import { apart, wiresOf } from "./clearance";
import { library, materials } from "./fixtures";
import { otherFlies } from "./otherFlies";

const FLIES = otherFlies();
const [nymph] = FLIES as [(typeof FLIES)[number]];
const HAND = nymph.hands[0]!;
const turnsOf = ({ turns }: HandPiece): number => Math.abs(turns[turns.length - 1]! - turns[0]!);
const lengthOf = (v: Vec3): number => Math.hypot(...v);
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** A way or a place as it is in the room, on a fly turned so many degrees toward the tier. */
const inRoom = ([x, y, z]: Vec3, toward_deg: number): Vec3 => {
  const rad = (-toward_deg * Math.PI) / 180;
  return [x, y * Math.cos(rad) - z * Math.sin(rad), y * Math.sin(rad) + z * Math.cos(rad)];
};
/** So many poses of a piece from its beginning to its end, at least `perTurn` in each of its turns. On a way ahead the time of a turn goes by before the first of them and after the last. */
const sharesOf = (piece: HandPiece, perTurn: number): readonly number[] => {
  const n = Math.max(perTurn, Math.ceil((turnsOf(piece) + (piece.kind === "ahead" ? 2 : 0)) * perTurn));
  return Array.from({ length: n + 1 }, (_, k) => k / n);
};
/** Every piece of a fly's thread, by its number, that `fits`. */
const piecesOf = ({ pieces }: ThreadInHand, fits: (piece: HandPiece, n: number) => boolean): readonly number[] => pieces.flatMap((piece, n) => (fits(piece, n) ? [n] : []));
const said = (hand: ThreadInHand, n: number): string => `${hand.pieces[n]!.step + 1} ${hand.pieces[n]!.kind} ${hand.pieces[n]!.run}`;

describe("where the bobbin is", () => {
  it.each(FLIES)("$name: at the end of the free thread at every moment, with a tube that goes one way", ({ hands: [hand] }) => {
    hand!.pieces.forEach((piece, n) => {
      for (const share of sharesOf(piece, 12)) {
        const { at, way, long_mm, mouth, tube } = withBobbin(hand!, { piece: n, share });
        expect(lengthOf(minus(mouth, [at[0] + long_mm * way[0], at[1] + long_mm * way[1], at[2] + long_mm * way[2]])), said(hand!, n)).toBeLessThan(1e-9);
        expect([lengthOf(way), lengthOf(tube)], said(hand!, n)).toEqual([expect.closeTo(1, 9), expect.closeTo(1, 9)]);
      }
    });
  });

  it("is the free thread as inhand.ts gives it where it hangs, and where the thread goes round the tier's side it is lower than that, and nowhere higher", () => {
    let dips = 0;
    HAND.pieces.forEach((piece, n) => {
      for (const share of sharesOf(piece, 24)) {
        const [own, now] = [freeThreadAt(HAND, { piece: n, share }), withBobbin(HAND, { piece: n, share })];
        expect(now.at).toEqual(own.at.map((value) => expect.closeTo(value, 12)));
        if (own.held === 0) expect([now.way, now.long_mm]).toEqual([own.way.map((value) => expect.closeTo(value, 12)), own.long_mm]);
        expect(now.way[1]).toBeLessThan(own.way[1] + 1e-12);
        // On the far side it is as ever, and with no bobbin on it too.
        if (own.way[2] >= 0 || now.seen === 0) expect(now.way[1]).toBeCloseTo(own.way[1], 12);
        else if (own.held === 1 && own.way[2] < -0.9 && now.seen === 1) {
          expect(now.way[1], said(HAND, n)).toBeLessThan(own.way[1] - 0.2);
          dips++;
        }
      }
    });
    expect(dips).toBeGreaterThan(20);
  });

  it.each(FLIES)("$name: goes on without a jump, from each piece of the thread's line into the next and all through it: at a sixtieth of a turn by no more than a millimetre and 27 degrees", ({ hands: [hand] }) => {
    let before: ThreadAndBobbin | undefined;
    let [far_mm, turned] = [0, 0];
    hand!.pieces.forEach((piece, n) => {
      if (piece.kind === "cut") return;
      // Steps that are not built yet leave it elsewhere: there it waits, and nothing is drawn between.
      if (piece.kind === "waits") before = undefined;
      for (const share of sharesOf(piece, 60)) {
        const now = withBobbin(hand!, { piece: n, share });
        if (before && Math.min(now.seen, before.seen) > 0) {
          far_mm = Math.max(far_mm, lengthOf(minus(now.mouth, before.mouth)));
          turned = Math.max(turned, (Math.acos(Math.min(1, now.tube.reduce((sum, value, axis) => sum + value * before!.tube[axis]!, 0))) * 180) / Math.PI);
          expect(Math.abs(now.seen - before.seen), `${said(hand!, n)} ${share}`).toBeLessThan(0.21);
        }
        before = now;
      }
    });
    expect(far_mm).toBeLessThan(1);
    // Most of all as a short way ahead goes over the top, where the thread leans along the shank as well: 26.1.
    expect(turned).toBeLessThan(27);
  });
});

const seenOf = (hand: ThreadInHand, n: number, share: number): number => bobbinSeen(hand, { piece: n, share });

describe("Q1 and Q2: when it is seen", () => {
  const seen = (n: number, share: number, hand = HAND): number => seenOf(hand, n, share);
  /** So many turns into a piece. */
  const after = (n: number, turns: number): number => turns / turnsOf(HAND.pieces[n]!);

  it("goes round in the first turn of every run of thread but a body's lead and a whip finish, and all the way round in one that ties something off or down or takes the thread a short way ahead", () => {
    const round = piecesOf(HAND, (_, n) => goesRound(HAND, n));
    expect(round.map((n) => said(HAND, n))).toEqual(["3 turns wind", "4 turns wind", "5 turns wind", "6 turns bind", "6 turns tie", "7 ahead tie", "7 turns tie", "8 ahead wind", "8 turns wind", "9 turns wind", "10 turns bind", "10 turns tie", "11 turns tie", "11 turns wind"]);
    const few = round.filter((n) => turnsOf(HAND.pieces[n]!) <= FEW_TURNS);
    expect(few.map((n) => said(HAND, n))).toEqual(["6 turns tie", "7 ahead tie", "7 turns tie", "8 ahead wind", "10 turns tie", "11 turns tie", "11 turns wind"]);
    for (const n of few) for (const share of sharesOf(HAND.pieces[n]!, 30)) expect(seen(n, share), said(HAND, n)).toBe(1);
    const first = round.find((n) => !few.includes(n))!;
    for (const n of round.filter((each) => !few.includes(each))) {
      // It is there from the start, but for the very first thread, where nothing was before it.
      expect([seen(n, 0), seen(n, after(n, 0.2)), seen(n, after(n, 0.9))], said(HAND, n)).toEqual([n === first ? 0 : 1, 1, 1]);
      expect(seen(n, after(n, 1.15)), said(HAND, n)).toBeCloseTo(0.5, 9);
      for (const turns of [1.4, 1.6, 2, 5]) expect(seen(n, after(n, turns)), said(HAND, n)).toBe(0);
    }
    for (const n of piecesOf(HAND, ({ kind }, each) => kind === "turns" && !round.includes(each))) for (const share of [0, 0.3, 1]) expect(seen(n, share), said(HAND, n)).toBe(0);
  });

  it.each(FLIES)("$name: hangs whole at the end of every wait, and all through one before turns", ({ hands: [hand] }) => {
    for (const n of piecesOf(hand!, ({ kind }) => kind === "rest" || kind === "ahead" || kind === "waits")) {
      expect(withBobbin(hand!, { piece: n, share: 1 }), said(hand!, n)).toMatchObject({ seen: 1, held: 0, long_mm: HANGS_MM, shows_mm: 100 });
    }
    // It is whole on the way to where it goes round, and gone well before turns that the thread makes alone.
    for (const n of piecesOf(hand!, ({ kind }) => kind === "reach")) {
      const alone = !goesRound(hand!, n + 1);
      expect([seen(n, 0, hand!), seen(n, 0.6, hand!), seen(n, 1, hand!)], said(hand!, n)).toEqual(alone ? [1, 0, 0] : [1, 1, 1]);
    }
  });

  it("on a way ahead of a few turns it is whole all the way: the nymph's one before the rib and two before the base for the thorax", () => {
    const ways = piecesOf(HAND, ({ kind }) => kind === "ahead");
    expect(ways.map((n) => [HAND.pieces[n]!.step + 1, turnsOf(HAND.pieces[n]!)])).toEqual([[7, 1], [8, 2]]);
    for (const n of ways) for (const share of sharesOf(HAND.pieces[n]!, 60)) expect(seen(n, share), said(HAND, n)).toBe(1);
  });

  it("on a longer one it goes as the thread is taken up and comes back as that is let hang, and is not seen in the turns between", () => {
    const way = HAND.pieces.find(({ kind }) => kind === "ahead")!;
    const longer = (turns: number) => ({ pieces: [{ ...way, turns: Float64Array.of(0, turns) }] });
    for (const turns of [4, 9]) expect([0, 0.8 / (turns + 2), 0.5, 1 - 0.8 / (turns + 2), 1].map((share) => bobbinSeen(longer(turns), { piece: 0, share }))).toEqual([1, 0, 0, 0, 1].map((value) => expect.closeTo(value, 9)));
    expect(bobbinSeen(longer(FEW_TURNS), { piece: 0, share: 0.5 })).toBe(1);
  });

  it("no more of it than the end of its tube goes round, and all of it hangs", () => {
    for (const n of piecesOf(HAND, (_, each) => goesRound(HAND, each))) expect(withBobbin(HAND, { piece: n, share: 0.4 }).shows_mm, said(HAND, n)).toBe(8);
  });
});

describe("Q3: hanging", () => {
  it.each(FLIES)("$name: straight on from the thread, and down in the room, however far the fly is turned toward the tier", ({ hands: [hand] }) => {
    for (const n of piecesOf(hand!, ({ kind }) => kind === "rest" || kind === "waits")) {
      const own = freeThreadAt(hand!, { piece: n, share: 1 });
      for (const toward_deg of [0, 20, 40]) {
        const now = withBobbin(hand!, { piece: n, share: 1 }, toward_deg);
        const about = `${said(hand!, n)}, turned ${toward_deg}`;
        expect(now.tube, about).toEqual(now.way.map((value) => expect.closeTo(value, 9)));
        // The thread hangs as it does on a fly that is not turned: straight down, but for what it leans out of a hook's way.
        const [way, at] = [inRoom(now.way, toward_deg), inRoom(now.at, toward_deg)];
        expect(way, about).toEqual(own.way.map((value) => expect.closeTo(value, 9)));
        expect(at, about).toEqual(own.at.map((value) => expect.closeTo(value, 9)));
      }
    }
  });

  it("the thread lies on round the far side of a fly that is turned, as far out as its last turn, and at one place on a fly that is not", () => {
    const [n] = piecesOf(HAND, ({ kind, run, step }) => kind === "rest" && run === "tie" && step === 9);
    const own = freeThreadAt(HAND, { piece: n!, share: 1 });
    const { at, lies } = withBobbin(HAND, { piece: n!, share: 1 }, 40);
    expect(lies.map(([, y, z]) => turnOf(y, z))).toEqual([0, 40 / 3, 80 / 3].map((deg) => expect.closeTo(0.25 + deg / 360, 4)));
    expect(turnOf(at[1], at[2])).toBeCloseTo(0.25 + 40 / 360, 4);
    for (const [x, y, z] of [...lies, at]) expect([x, Math.hypot(y, z)]).toEqual([own.at[0], expect.closeTo(Math.hypot(own.at[1], own.at[2]), 9)]);
    expect(withBobbin(HAND, { piece: n!, share: 1 }).lies).toEqual(Array(3).fill(own.at.map((value) => expect.closeTo(value, 12))));
    // Taken up again it goes with the fly, as the turns do that it is wound in.
    const held = withBobbin(HAND, { piece: n! + 1, share: 1 }, 40);
    expect(held.lies).toEqual(Array(3).fill(held.at.map((value) => expect.closeTo(value, 9))));
  });
});

describe("Q4: going round", () => {
  it("the tube points away from the line that a tier looks along, by 35 degrees at the least, forward and never back", () => {
    for (const { name, hands: [hand] } of FLIES) {
      let least = 180;
      for (const n of piecesOf(hand!, ({ kind }, each) => kind === "ahead" || goesRound(hand!, each))) {
        for (const share of sharesOf(hand!.pieces[n]!, 60)) {
          const { tube, seen } = withBobbin(hand!, { piece: n, share });
          if (seen === 0) continue;
          least = Math.min(least, (Math.acos(-tube[2]) * 180) / Math.PI);
          expect(tube[0], `${name}: ${said(hand!, n)} ${share}`).toBeLessThan(1e-9);
        }
      }
      expect(least, name).toBeGreaterThan(35);
    }
  });
});

describe("Q5: in the gape of a hook", () => {
  /** Runs of two and a half turns, in all of which the bobbin goes round, one after another all along the zone of an armature. */
  const along = (model: string, size: string) => {
    const geometry = buildArmature(library[model]!, size);
    const zone_mm = geometry.tyingZone.length_mm;
    const steps = Array.from({ length: 24 }, (_, k): Step => {
      const from = 0.03 + k * 0.04;
      return { id: `wrap-${k}`, op: "thread_wrap", params: { material: "thread_8_0_black", from, to: from + 0.3 / zone_mm } };
    });
    const { steps: built } = stackSteps({ seed: 1, steps }, geometry, materials);
    return { geometry, hand: threadsInHand(built, geometry, materials)[0]! };
  };
  const HOOKS = Object.entries(library).flatMap(([model, { sizes, kind }]) => (kind === "hook" ? Object.keys(sizes).map((size) => [`${model}, ${size}`, model, size] as const) : []));

  it("asks for it on every hook there is, on each side that one points to", () => {
    expect(HOOKS).toHaveLength(6);
    const points = HOOKS.map(([name, model, size]) => [name.split("_")[0], along(model, size).hand.points!.map(({ around }) => Number(around.toFixed(2)))]);
    expect(Object.fromEntries(points)).toEqual({ nymph: [0.5], double: [expect.closeTo(0.58, 1), expect.closeTo(0.42, 1)], treble: [0.5, 0.83, 0.17] });
    expect(nymph.hands[0]!.points![0]).toMatchObject({ x_mm: expect.closeTo(9.2, 1), out_mm: expect.closeTo(4.6, 1), wire_mm: expect.closeTo(0.24, 2) });
    expect(FLIES.filter(({ name }) => /tube|Frances/.test(name)).every(({ hands: [hand] }) => hand!.points === undefined)).toBe(true);
  });

  it.each(HOOKS)("%s: neither the tube nor the thread goes into the wire, wherever along the shank and however far round it is", (_, model, size) => {
    const { geometry, hand } = along(model, size);
    const wires = wiresOf(geometry);
    let [tube_mm, thread_mm] = [Infinity, Infinity];
    let [atTube, atThread, looked, short] = ["", "", 0, 0];
    hand.pieces.forEach((piece, n) => {
      for (const share of sharesOf(piece, 60)) {
        const now = withBobbin(hand, { piece: n, share });
        if (now.seen === 0) continue;
        looked++;
        if (now.held === 1 && now.long_mm < 0.7 * AT_HAND_MM) short++;
        for (const { a, v, r } of wires) {
          if (Math.abs(a[0] - now.mouth[0]) > TUBE_LONG_MM + 2) continue;
          // The thread begins on the shank, so for that it is what lies further out that counts.
          const tube = apart(now.mouth, now.tube, TUBE_LONG_MM, a, v) - r - TUBE_RADIUS_MM;
          const thread = Math.hypot(a[1], a[2]) > 1 ? apart(now.at, now.way, now.long_mm, a, v) - r - hand.radius_mm : Infinity;
          if (tube < tube_mm) [tube_mm, atTube] = [tube, `${said(hand, n)} ${share.toFixed(3)} at ${now.at[0].toFixed(2)} mm`];
          if (thread < thread_mm) [thread_mm, atThread] = [thread, `${said(hand, n)} ${share.toFixed(3)} at ${now.at[0].toFixed(2)} mm`];
        }
      }
    });
    expect([looked > 5000, short > 200]).toEqual([true, true]);
    expect(tube_mm, atTube).toBeGreaterThan(0.09);
    expect(thread_mm, atThread).toBeGreaterThan(0.7);
  }, 30_000);

  it.each(HOOKS)("%s: on a way ahead of a few turns the tube stays as far out of the wire, forward and to the rear, and near the gape and in it the thread goes alone", (_, model, size) => {
    const geometry = buildArmature(library[model]!, size);
    const wires = wiresOf(geometry);
    const share = 0.3 / geometry.tyingZone.length_mm;
    const wrap = (id: string, from: number, to: number): Step => ({ id, op: "thread_wrap", params: { material: "thread_8_0_black", from, to } });
    let [least_mm, round, alone] = [Infinity, 0, 0];
    // From one end of the zone to the other, a step at a time, over a gap that takes three turns at the most.
    for (let front = 0.02; front < 0.8; front += 0.02) {
      const rear = front + 2.2 / geometry.tyingZone.length_mm;
      if (rear + share > 1) break;
      for (const steps of [[wrap("a", front, front + share), wrap("b", rear, rear + share)], [wrap("a", rear + share, rear), wrap("b", front + share, front)]]) {
        const [hand] = threadsInHand(stackSteps({ seed: 1, steps }, geometry, materials).steps, geometry, materials);
        const [n] = piecesOf(hand!, (piece) => piece.kind === "ahead" && turnsOf(piece) <= FEW_TURNS);
        // On the thinnest shank it is no longer than an ordinary way to a step's turns, here and there.
        if (n === undefined) continue;
        const piece = hand!.pieces[n]!;
        expect(goesRound(hand!, n)).toBe(seenOf(hand!, n, 0.5) === 1);
        if (!goesRound(hand!, n)) {
          alone++;
          expect(Math.max(piece.line[0]!, piece.line[piece.line.length - 3]!)).toBeGreaterThan(hand!.points![0]!.x_mm - 3);
          continue;
        }
        round++;
        for (const share of sharesOf(piece, 60)) {
          const { mouth, tube } = withBobbin(hand!, { piece: n, share });
          for (const { a, v, r } of wires) if (Math.abs(a[0] - mouth[0]) < TUBE_LONG_MM + 2) least_mm = Math.min(least_mm, apart(mouth, tube, TUBE_LONG_MM, a, v) - r - TUBE_RADIUS_MM);
        }
      }
    }
    // The treble's shank is so short that its smaller size has only two of them in front.
    expect([round > 1, alone > 5]).toEqual([true, true]);
    expect(least_mm).toBeGreaterThan(0.5);
  }, 30_000);

  it("the thread is as long as ever in front of the gape, and on a tube", () => {
    for (const { name, hands: [hand] } of FLIES) {
      const first_mm = Math.min(Infinity, ...(hand!.points ?? []).map(({ x_mm }) => x_mm)) - 0.01;
      for (const n of piecesOf(hand!, (piece, each) => piece.kind === "turns" && goesRound(hand!, each) && Math.max(piece.line[0]!, piece.line[piece.line.length - 3]!) < first_mm - 1.5)) {
        for (const share of sharesOf(hand!.pieces[n]!, 24)) expect(withBobbin(hand!, { piece: n, share }).long_mm, `${name}: ${said(hand!, n)}`).toBe(hand!.held_mm);
      }
    }
  });
});

describe("Q6: the cut", () => {
  it.each(FLIES)("$name: the bobbin falls with the thread it hangs from, whole at first and gone before that has fallen all the way", ({ hands: [hand] }) => {
    const n = hand!.pieces.length - 1;
    expect(hand!.pieces[n]!.kind).toBe("cut");
    const poses = [0, 0.02, 0.2, 0.4, 0.6, 0.8, 1].map((share) => withBobbin(hand!, { piece: n, share }));
    expect([poses[0]!.seen, poses[5]!.seen, poses[6]!.seen]).toEqual([1, 0, 0]);
    expect(poses[1]!.seen).toBeGreaterThan(0.99);
    poses.slice(1).forEach(({ mouth: [x, y, z], seen }, k) => {
      const { mouth, seen: before } = poses[k]!;
      expect([x, z]).toEqual([expect.closeTo(mouth[0], 9), expect.closeTo(mouth[2], 9)]);
      expect(y).toBeLessThan(mouth[1]);
      expect(seen).toBeLessThanOrEqual(before);
    });
    // Its mouth is where it was as the blades meet: what falls is the thread under them.
    const hung = withBobbin(hand!, { piece: n - 1, share: 1 });
    expect(lengthOf(minus(poses[0]!.mouth, hung.mouth))).toBeLessThan(1e-9);
    const falling = withBobbin(hand!, { piece: n, share: 1e-6 });
    expect(lengthOf(minus(falling.mouth, hung.mouth))).toBeLessThan(1e-6);
    expect(falling.long_mm).toBeLessThan(hung.long_mm);
  });
});

describe("what it is worked out from", () => {
  it("is the same to the last bit whenever it is asked for, in arrays of its own, and nothing that it is given is written to", () => {
    const before = structuredClone(HAND);
    const posesOf = () => HAND.pieces.flatMap((_, piece) => [0, 0.37, 1].map((share) => withBobbin(HAND, { piece, share }, 17)));
    const first = posesOf();
    const kept = structuredClone(first);
    for (const { at, way, mouth, tube, lies } of first) for (const each of [at, way, mouth, tube, ...lies]) (each as unknown as number[]).fill(NaN);
    expect(posesOf()).toEqual(kept);
    expect(HAND).toEqual(before);
  });
});
