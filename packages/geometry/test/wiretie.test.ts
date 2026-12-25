/**
 * The tie_in operation, for a wire: where its tag lies under the hook, the
 * turns that bind it, where its free end stands, the surface it leaves, what
 * waits for a generator of its own, and each thing it refuses.
 *
 * What it should be is worked out here on its own, from the readings E1 to E8
 * in the header of wiretie.ts, not with the package's helpers. stack.test.ts
 * has what the step runner does with a wire, golden.test.ts its fingerprints,
 * and wire.test.ts the tube, which is a coil's.
 */
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  FREE_MM,
  frameAtStation,
  profileRadiusAt,
  samplePath,
  stackSteps,
  TAG_PITCH,
  tailTieIn,
  threadWrap,
  wireTieIn,
  type ArmatureGeometry,
  type RadiusProfile,
  type TieInParams,
  type Vec3,
  type WireTieInResult,
} from "../src/index";
import { wireTieInWaits } from "../src/wiretie";
import { hexTube, library, LIBRARY_BEAD, LIBRARY_FIBERS, LIBRARY_LEAD, LIBRARY_WIRE, materials, middlesOf, norm, nymph, patterns, plasticTube, sub, toPiece, vec, withWires } from "./fixtures";

const DEG = 180 / Math.PI;
/** Float32 numbers a dozen millimetres from 0 are good to about a millionth. */
const EPS = 2e-6;
const THREAD = "thread_8_0_black";
/** The library's fine wire, and its thread. */
const D = 0.15;
const THICK = 0.03;
const WIDE = 0.12;
const ZONE = 11.5;

const hook = buildArmature(nymph, "14");
const threaded = (g: ArmatureGeometry): RadiusProfile => threadWrap({ material: THREAD, from: 0, to: 1, pitch_mm: 0.12 }, g, bareRadiusProfile(g), 0, materials).over;
/** Thread over all of the hook: a level surface at 0.27 mm. */
const level = threaded(hook);
const roundOf = (radius: (station: number) => number): RadiusProfile => {
  const radii_mm = Float64Array.from({ length: 256 }, (_, i) => radius(i / 255));
  return { radii_mm, cornerRadii_mm: Float64Array.from(radii_mm) };
};
const turned = ({ radii_mm, cornerRadii_mm }: RadiusProfile): RadiusProfile => ({ radii_mm: Float64Array.from(radii_mm).reverse(), cornerRadii_mm: Float64Array.from(cornerRadii_mm).reverse() });

const asks = (changes: Partial<TieInParams> = {}): TieInParams => ({ material: LIBRARY_WIRE, station: 0.9, tagTo: 0.4, ...changes });
interface On {
  readonly g?: ArmatureGeometry;
  readonly under?: RadiusProfile;
  readonly below?: RadiusProfile;
  readonly library?: typeof materials;
  readonly thread?: string | undefined;
}
const tie = (changes: Partial<TieInParams> = {}, { g = hook, under = level, below = under, library: from = materials, ...on }: On = {}): WireTieInResult =>
  wireTieIn(asks(changes), g, under, below, 0, from, "thread" in on ? on.thread : THREAD);
/** The middle of each of the tag's sections, from its own end to the station, and those of the free end from the station on. */
const partsOf = (tied: WireTieInResult) => {
  const middles = middlesOf(tied.geometry);
  return { tag: middles.slice(0, tied.leavesAt + 1), free: middles.slice(tied.leavesAt) };
};
const highestIn = (profile: RadiusProfile, from: number, to: number): number => {
  let highest = Math.max(profileRadiusAt(profile, Math.max(0, from)), profileRadiusAt(profile, Math.min(1, to)));
  for (let i = 0; i < 256; i++) if (i / 255 > from && i / 255 < to) highest = Math.max(highest, profile.radii_mm[i]!);
  return highest;
};

describe("E1 and E2: the station and the tag", () => {
  it("lies straight under the hook from the station to tagTo, and the free end leaves over the station, to the rear", () => {
    const tied = tie();
    const { tag, free } = partsOf(tied);
    expect(tag[0]![0]).toBeCloseTo(0.4 * ZONE, 5);
    expect(tag.at(-1)![0]).toBeCloseTo(0.9 * ZONE, 5);
    for (const [k, [x, y, z]] of tag.entries()) {
      expect(Math.abs(z)).toBeLessThan(EPS);
      expect(y).toBeLessThan(0);
      if (k > 0) expect(x).toBeGreaterThan(tag[k - 1]![0]);
    }
    for (const [x] of free.slice(1)) expect(x).toBeGreaterThan(0.9 * ZONE);
    expect(tied).toMatchObject({ material: LIBRARY_WIRE, station: 0.9, pointing: "rear", span: { from: 0.4, to: 0.9 }, length_mm: 5 });
  });

  it("without a tagTo it is as long as five of its own turns take: 1.62 mm", () => {
    const { tagTo: _, ...rest } = asks();
    const tied = wireTieIn(rest, hook, level, level, 0, materials, THREAD);
    expect(tied.wrap.totalTurns).toBe(5);
    expect((0.9 - tied.span.from) * ZONE).toBeCloseTo((5 * 2.5 + 1) * WIDE, 9);
    expect(partsOf(tied).tag[0]![0]).toBeCloseTo(0.9 * ZONE - 1.62, 5);
  });

  it("one that points to the front is the same thing turned round, but that its free end goes to its own side", () => {
    const under = roundOf((s) => (s < 0.5 ? 0.27 : 0.4));
    const [rear, front] = [tie({}, { under }), tie({ station: 0.1, tagTo: 0.6, pointing: "front" }, { under: turned(under) })];
    expect(front.span.from).toBeCloseTo(0.1, 12);
    expect(front.span.to).toBeCloseTo(0.6, 12);
    const [there, back] = [middlesOf(front.geometry), middlesOf(rear.geometry)];
    expect(there).toHaveLength(back.length);
    there.forEach(([x, y, z], k) => {
      expect(ZONE - x).toBeCloseTo(back[k]![0], 5);
      expect(y).toBeCloseTo(back[k]![1], 5);
      expect(z).toBeCloseTo(back[k]![2], 5);
    });
    for (let i = 0; i < 256; i++) expect(front.over.radii_mm[i]).toBeCloseTo(rear.over.radii_mm[255 - i]!, 12);
  });
});

describe("E3: what it lies on", () => {
  it("beds into the thread by the thickness of the thread that binds it, and never into the hook", () => {
    // Thread at 0.27 mm: the wire goes down to 0.24, which is the shank.
    for (const [, y] of partsOf(tie()).tag) expect(-y).toBeCloseTo(0.24 + D / 2, 5);
    // On something thicker it goes as deep, and on the bare shank not at all.
    for (const [, y] of partsOf(tie({}, { under: roundOf(() => 0.5) })).tag) expect(-y).toBeCloseTo(0.47 + D / 2, 5);
    for (const [, y] of partsOf(tie({}, { under: bareRadiusProfile(hook) })).tag) expect(-y).toBeCloseTo(0.24 + D / 2, 5);
  });

  it("on a surface that changes along its length it is over the highest within half a diameter of it, less that, and comes up to a step no steeper than one in five", () => {
    const under = roundOf((s) => (s < 0.5 ? 0.3 : s < 0.55 ? 0.6 : s < 0.7 ? 0.6 - (s - 0.55) * 2 : 0.3));
    const { tag } = partsOf(tie({}, { under }));
    let atRest = 0;
    tag.forEach(([x, y], k) => {
      const rests = Math.max(0.24, highestIn(under, (x - D / 2) / ZONE, (x + D / 2) / ZONE) - THICK) + D / 2;
      expect(-y).toBeGreaterThan(rests - 1e-5);
      if (-y < rests + 1e-5) atRest++;
      if (k > 0) expect(Math.abs((y - tag[k - 1]![1]) / (x - tag[k - 1]![0]))).toBeLessThan(0.2 + 1e-3);
    });
    // It lies on all but the ways up to the step: on the front of it 0.3 mm of rise take 1.5 mm.
    expect(atRest / tag.length).toBeGreaterThan(0.6);
    expect(atRest).toBeLessThan(tag.length);
  });

  it("goes down again behind a step as gently as it goes up to one", () => {
    // The steps up and down that a body's or a coil's square end makes.
    for (const under of [roundOf((s) => (s < 0.6 ? 0.6 : 0.3)), roundOf((s) => (s < 0.6 ? 0.3 : 0.6)), roundOf((s) => (s > 0.55 && s < 0.7 ? 0.6 : 0.3))]) {
      const { tag } = partsOf(tie({}, { under }));
      const slopes = tag.slice(1).map(([x, y], k) => Math.abs((y - tag[k]![1]) / (x - tag[k]![0])));
      expect(Math.max(...slopes)).toBeLessThan(0.2 + 1e-3);
      expect(Math.max(...slopes)).toBeGreaterThan(0.2 - 1e-3);
    }
  });

  it("lies on what is really under the hook where a tail is tied in on top, and not where the round surface says", () => {
    const tail = tailTieIn({ material: LIBRARY_FIBERS, station: 0.9, count: 6, length: { mm: 8 } }, hook, level, 0, materials, THREAD);
    // The butts are 0.08 mm thick, and a thread lies over them. Under the hook there is that thread alone.
    expect(profileRadiusAt(tail.over, 0.87)).toBeCloseTo(0.38, 9);
    expect(profileRadiusAt(tail.below, 0.87)).toBeCloseTo(0.3, 9);
    const { tag } = partsOf(tie({}, { under: tail.over, below: tail.below }));
    expect(-tag.at(-1)![1]).toBeCloseTo(0.27 + D / 2, 5);
    expect(-partsOf(tie({}, { under: tail.over })).tag.at(-1)![1]).toBeCloseTo(0.35 + D / 2, 5);
  });

  it("on every round armature the library has, at each of its sizes, it lies on the thread there", () => {
    let sizes = 0;
    for (const armature of [nymph, library["double_salmon"]!, library["treble_salmon"]!, plasticTube]) {
      for (const size of Object.keys(armature.sizes)) {
        const g = buildArmature(armature, size);
        const start = frameAtStation(g, 0).position;
        const { tag } = partsOf(tie({ station: 1 }, { g, under: threaded(g) }));
        for (const [k, [x, y, z]] of tag.entries()) {
          expect(x - start[0]).toBeGreaterThan(0.4 * g.tyingZone.length_mm - 1e-4);
          const off = Math.hypot(y - start[1], z - start[2]);
          // Its very end lies clear of the bend that begins right there.
          if (k < tag.length - 1) expect(off).toBeCloseTo(g.bareRadius_mm + D / 2, 5);
          else expect(off - g.bareRadius_mm - D / 2).toBeLessThan(0.002);
          expect(off).toBeGreaterThan(g.bareRadius_mm + D / 2 - 1e-5);
          expect(y).toBeLessThan(start[1]);
        }
        sizes++;
      }
    }
    expect(sizes).toBe(8);
  });
});

describe("the wire's tube", () => {
  const tied = tie();
  const { positions, normals, indices, sides, sectionCount, vertexCount } = tied.geometry;

  it("is round and as thick as the wire all the way, from a square cut to its tip", () => {
    const middles = middlesOf(tied.geometry);
    for (let k = 0; k < sectionCount; k++) for (let j = 0; j < sides; j++) expect(norm(sub(vec(positions, k * sides + j), middles[k]!))).toBeCloseTo(D / 2, 5);
    // The cut at the tag's front end lies across the hook.
    for (let j = 0; j < sides; j++) expect(positions[3 * j]).toBeCloseTo(0.4 * ZONE, 5);
    for (let v = 0; v < vertexCount; v++) expect(norm(vec(normals, v))).toBeCloseTo(1, 5);
    expect(indices.length / 3).toBe(2 * sides * (sectionCount - 1) + 2 * (sides - 2));
  });

  it("the free end's middle is given beside it, from the station to the tip", () => {
    const { free } = partsOf(tied);
    expect(tied.free_mm).toHaveLength(3 * free.length);
    free.forEach((at, k) => expect(norm(sub(at, vec(tied.free_mm, k)))).toBeLessThan(EPS));
  });

  it("the nymph's has 88 sections, 1080 vertices and 2108 triangles, as the header says", () => {
    const pattern = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
    const outcome = stackSteps(pattern, hook, materials).steps[4]!;
    if (outcome.status !== "built" || outcome.kind !== "wire_tie_in") throw new Error("the nymph's wire is tied in");
    const { geometry, wrap, over, leavesAt } = outcome.tieIn;
    expect([geometry.sectionCount, geometry.vertexCount, geometry.indices.length / 3]).toEqual([88, 1080, 2108]);
    expect(leavesAt).toBe(57);
    // Out in 6 turns and home in 13, to right over the point of the hook.
    expect([outcome.tieIn.outTurns, wrap.totalTurns]).toEqual([6, 19]);
    expect(middlesOf({ ...wrap.geometry, sides: 2 }).at(-1)![0]).toBeCloseTo(0.87 * ZONE - WIDE / 2, 5);
    // The thread hung at the bend, right where these turns set off, so none are led there.
    expect(outcome).not.toHaveProperty("ahead");
    // Its middle is 0.315 mm from the axis, and 0.345 where the tail's first turns lie on the base; the surface over it is at 0.45 and 0.48 as far as the thread comes home, and at 0.42 behind that.
    const middles = middlesOf(geometry);
    expect([5, 12, 30, leavesAt - 1].map((k) => -middles[k]![1])).toEqual([0.315, 0.345, 0.315, 0.315].map((mm) => expect.closeTo(mm, 5)));
    expect([0.62, 0.7, 0.9, 0.95].map((station) => profileRadiusAt(over, station))).toEqual([0.48, 0.45, 0.42, 0.42].map((mm) => expect.closeTo(mm, 9)));
  });
});

describe("E4: the turns that bind it", () => {
  const tied = tie();
  const { positions, sectionCount } = tied.wrap.geometry;

  it("run along the whole tag two and a half widths of the thread apart, so the wire shows between them", () => {
    expect(TAG_PITCH).toBe(2.5);
    expect(tied.wrap.material).toBe(THREAD);
    // One width more than they travel is thread.
    expect(tied.wrap.totalTurns).toBeCloseTo((0.5 * ZONE - WIDE) / (2.5 * WIDE), 9);
    const xs = Array.from({ length: 2 * sectionCount }, (_, v) => positions[3 * v]!);
    expect(Math.min(...xs)).toBeCloseTo(0.4 * ZONE, 5);
    expect(Math.max(...xs)).toBeCloseTo(0.9 * ZONE, 5);
  });

  it("are pulled tight: over the wire a thread's thickness out, straight down from it on both sides, and on the surface over the top", () => {
    let [over, on, between] = [0, 0, 0];
    for (let v = 0; v < 2 * sectionCount; v++) {
      const [, y, z] = vec(positions, v);
      const off = Math.hypot(y, z);
      const fromWire = Math.hypot(y + 0.24 + D / 2, z);
      // Clear of the wire by its own thickness, and of what is under it.
      expect(fromWire).toBeGreaterThan(D / 2 + THICK - 1e-4);
      expect(off).toBeGreaterThan(0.27 + THICK - 1e-4);
      if (Math.abs(fromWire - D / 2 - THICK) < 1e-3) over++;
      else if (Math.abs(off - 0.3) < 1e-3) on++;
      else between++;
      if (y > 0) expect(off).toBeCloseTo(0.3, 5);
    }
    expect(over).toBeGreaterThan(0);
    expect(on).toBeGreaterThan(over);
    expect(between).toBeLessThan(on);
  });

  it("do not lie on what stands right past the tag's two ends, as the nymph's lead does in front of it: no loop of them stands up in the open", () => {
    // A coil in front of the tag and a body behind the station, each half a sample away. A turn is 2.7 samples wide.
    const under = roundOf((s) => (s < 0.394 || s > 0.905 ? 0.62 : 0.27));
    const { wrap } = tie({}, { under });
    for (let v = 0; v < 2 * wrap.geometry.sectionCount; v++) {
      const [, y, z] = vec(wrap.geometry.positions, v);
      if (y > 0) expect(Math.hypot(y, z)).toBeCloseTo(0.3, 5);
    }
  });
});

describe("E8: a thread that goes out over the tag and comes back", () => {
  const tied = tie({ threadTo: 0.8 });
  const { positions, normals, u, sectionCount } = tied.wrap.geometry;
  /** Each cross-section: its middle along the hook, how far from the axis it is, and how many turns are on by there. */
  const sections = Array.from({ length: sectionCount }, (_, k) => {
    const [a, b] = [vec(positions, 2 * k), vec(positions, 2 * k + 1)];
    return { x: (a[0] + b[0]) / 2, y: a[1], z: a[2], off: Math.hypot(a[1], a[2]), gone: u[2 * k]! * tied.wrap.totalTurns, wide: b[0] - a[0] };
  });

  it("goes out from the station in open turns, 8 widths apart as near as a whole number of them allows, and home to threadTo in turns 2.5 apart", () => {
    // 5.63 mm out, 0.96 mm to a turn, and 4.48 mm home, 0.3 mm to a turn.
    expect(tied.outTurns).toBe(6);
    expect(tied.wrap.totalTurns).toBe(6 + 15);
    expect(sections[0]!.x).toBeCloseTo(0.9 * ZONE - WIDE / 2, 5);
    expect(sections.at(-1)!.x).toBeCloseTo(0.8 * ZONE - WIDE / 2, 5);
    for (const { x, gone, wide } of sections) {
      const due = gone <= 6 ? 0.9 * ZONE - WIDE / 2 - (5.63 * gone) / 6 : 0.4 * ZONE + WIDE / 2 + (4.48 * (gone - 6)) / 15;
      expect(x).toBeCloseTo(due, 5);
      expect(wide).toBeCloseTo(WIDE, 5);
    }
    // It is one thread, that sets off from the top and goes round without a break, the standard way.
    expect(sections[0]!.z).toBeCloseTo(0, 5);
    for (let k = 1; k < sections.length; k++) {
      const [a, b] = [sections[k - 1]!, sections[k]!];
      const round = Math.atan2(a.y * b.z - a.z * b.y, a.y * b.y + a.z * b.z);
      expect(round).toBeGreaterThan(0.05);
      expect(round).toBeLessThan(0.25);
      expect(Math.abs(a.off - b.off)).toBeLessThan(0.08);
    }
    // One that binds the same tag once has none of this.
    expect(tie()).not.toHaveProperty("outTurns");
  });

  it("is pulled tight over the wire and lies on what is on top, and goes over itself where it comes back across its own way out", () => {
    const out = sections.filter(({ gone }) => gone <= 6);
    const home = sections.filter(({ gone }) => gone > 6 + 1e-9);
    for (const { y, z, off } of sections) {
      // Its thickness is out from the hook, so beside the lowest line of the wire it is a little nearer to that than under it.
      expect(Math.hypot(y + 0.24 + D / 2, z)).toBeGreaterThan(D / 2 + (Math.abs(z) < 0.01 ? THICK - 1e-3 : 0.7 * THICK));
      expect(off).toBeGreaterThan(0.27 + THICK - 1e-4);
    }
    for (const { y, off } of out) if (y > 0.15) expect(off).toBeCloseTo(0.3, 5);
    /** How far out the way out is at the same angle right under a place on the way home, where it is there. */
    const under = ({ x, y, z, off }: (typeof sections)[number]) =>
      out.filter((at) => Math.abs(at.x - x) < WIDE - 0.02 && (at.y * y + at.z * z) / (at.off * off) > 0.9999).map((at) => at.off);
    let [crossed, down] = [0, 0];
    for (const at of home) {
      for (const off of under(at)) {
        expect(at.off).toBeGreaterThan(off + THICK - 2e-3);
        crossed++;
      }
      if (at.y > 0.15 && Math.abs(at.off - 0.3) < 1e-4) down++;
    }
    // It crosses the way out more than once a turn, and lies right on the surface between.
    expect(crossed).toBeGreaterThan(30);
    expect(down).toBeGreaterThan(60);
    for (let v = 0; v < normals.length / 3; v++) expect(norm(vec(normals, v))).toBeCloseTo(1, 5);
  });

  it("the wire is the same, and the surface is one thread higher from the tag's end to threadTo and nowhere else", () => {
    const once = tie();
    expect(tied.geometry).toEqual(once.geometry);
    expect(tied.span).toEqual(once.span);
    const [first, end] = [Math.floor(0.4 * 255), Math.ceil(0.8 * 255)];
    for (let i = 0; i < 256; i++) {
      expect(tied.over.radii_mm[i]).toBeCloseTo(once.over.radii_mm[i]! + (i >= first && i <= end ? THICK : 0), 12);
      expect(tied.over.cornerRadii_mm[i]).toBe(tied.over.radii_mm[i]);
    }
    // Nothing of the thread stands out of it.
    for (const { x, off } of sections) expect(off).toBeLessThan(highestIn(tied.over, x / ZONE - 0.005, x / ZONE + 0.005) + 1e-5);
  });

  it("lies on all that is found there, and not on a surface as high all round as its highest", () => {
    // A bunch on top that is 0.1 mm thick, which only the top and the surface as a whole are raised by.
    const bunch = roundOf(() => 0.37);
    const found = { surface: bunch, top: bunch, below: level, flank: level, ridge_mm: 0, coils: [] };
    const { wrap } = wireTieIn(asks({ threadTo: 0.8 }), hook, bunch, level, 0, materials, THREAD, found);
    let [top, side] = [0, Infinity];
    for (let v = 0; v < 2 * wrap.geometry.sectionCount; v++) {
      const [, y, z] = vec(wrap.geometry.positions, v);
      if (y > 0 && Math.abs(z) < 0.02) top = Math.max(top, Math.hypot(y, z));
      if (Math.abs(y) < 0.05) side = Math.min(side, Math.hypot(y, z));
    }
    expect(top).toBeGreaterThan(0.37 + THICK - 1e-3);
    expect(side).toBeLessThan(0.33);
  });

  it("nowhere stands out of the surface it leaves, also where it comes down with the wire from something higher", () => {
    // From 0.6 mm down to the level by 0.2 mm on each millimetre, as the ground behind a coil goes.
    const down = roundOf((s) => Math.max(0.27, Math.min(0.6, 0.6 - 0.2 * ZONE * (s - 0.45))));
    for (const tagTo of [0.36, 0.37, 0.43]) {
      const { wrap, over } = tie({ tagTo, threadTo: 0.8 }, { under: down });
      for (let v = 0; v < 2 * wrap.geometry.sectionCount; v++) {
        const [x, y, z] = vec(wrap.geometry.positions, v);
        expect(Math.hypot(y, z)).toBeLessThan(profileRadiusAt(over, x / ZONE) + EPS);
      }
    }
  });
});

describe("E5: the free end", () => {
  it("is 5 mm long, and leaves along the hook and bends to the far side and a little down", () => {
    expect(FREE_MM).toBe(5);
    const { free } = partsOf(tie());
    expect(free.slice(1).reduce((sum, at, k) => sum + norm(sub(at, free[k]!)), 0)).toBeCloseTo(5, 4);
    const way = (a: Vec3, b: Vec3): Vec3 => {
      const d = sub(b, a);
      return [d[0] / norm(d), d[1] / norm(d), d[2] / norm(d)];
    };
    expect(way(free[0]!, free[1]!)[0]).toBeGreaterThan(0.999);
    const [x, y, z] = way(free.at(-2)!, free.at(-1)!);
    expect(Math.atan2(z, x) * DEG).toBeCloseTo(32, 1);
    expect(Math.asin(-y) * DEG).toBeCloseTo(14, 1);
    // No corner anywhere.
    for (let k = 2; k < free.length; k++) {
      const [a, b] = [way(free[k - 2]!, free[k - 1]!), way(free[k - 1]!, free[k]!)];
      expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeGreaterThan(Math.cos(8 / DEG));
    }
  });

  it("from the very end of the zone it goes through no part of any hook in the library, at each size: it leaves the shank it is bedded down to, and is off the bend and the point", () => {
    for (const armature of [nymph, library["double_salmon"]!, library["treble_salmon"]!]) {
      for (const size of Object.keys(armature.sizes)) {
        const g = buildArmature(armature, size);
        const zone_mm = g.tyingZone.length_mm;
        const { free } = partsOf(tie({ station: 1 }, { g, under: threaded(g) }));
        let least = Infinity;
        for (const path of g.paths) {
          const { count, positions, radii_mm } = samplePath(path);
          for (let i = 0; i < count; i++) {
            const at = vec(positions, i);
            if (at[0] < zone_mm && at[1] > -g.bareRadius_mm) continue;
            for (let k = 1; k < free.length; k++) least = Math.min(least, toPiece(at, free[k - 1]!, free[k]!) - radii_mm[i]! - D / 2);
          }
        }
        expect(least, `${size}`).toBeGreaterThan(-EPS);
        expect(least, `${size}`).toBeLessThan(1);
      }
    }
  });

  it("leaves the bare shank at the bend as it leaves one with something on it: without a corner, though the hook's wire bends down right there", () => {
    for (const armature of [nymph, library["double_salmon"]!, library["treble_salmon"]!]) {
      for (const size of Object.keys(armature.sizes)) {
        const g = buildArmature(armature, size);
        for (const under of [bareRadiusProfile(g), threaded(g), roundOf(() => g.bareRadius_mm + 0.2)]) {
          const { tag, free } = partsOf(tie({ station: 1 }, { g, under }));
          const line = [...tag.slice(-3), ...free.slice(1)];
          const ways = line.slice(1).map((at, k) => sub(at, line[k]!));
          const corners = ways.slice(1).map((b, k) => Math.acos(Math.min(1, (ways[k]![0] * b[0] + ways[k]![1] * b[1] + ways[k]![2] * b[2]) / (norm(ways[k]!) * norm(b)))) * DEG);
          expect(Math.max(...corners), `size ${size} at ${under.radii_mm[255]} mm`).toBeLessThan(12);
        }
      }
    }
  });

  it("to the front too: past the front end of the zone it touches the hook's wire at the most", () => {
    for (const size of ["14", "16"]) {
      const g = buildArmature(nymph, size);
      const front = g.paths.flatMap((path) => {
        const { count, positions, radii_mm } = samplePath(path);
        return Array.from({ length: count }, (_, i) => ({ at: vec(positions, i), r: radii_mm[i]! })).filter(({ at }) => at[0] < 0);
      });
      for (const station of [0.02, 0]) {
        const { free } = partsOf(tie({ station, tagTo: 0.5, pointing: "front" }, { g, under: threaded(g) }));
        expect(free.at(-1)![0]).toBeLessThan(-2);
        let least = Infinity;
        for (let k = 1; k < free.length; k++) for (const { at, r } of front) least = Math.min(least, toPiece(at, free[k - 1]!, free[k]!) - r - D / 2);
        expect(least, `size ${size}, station ${station}`).toBeGreaterThan(-1e-3);
      }
    }
  });

  it("does not go through a body that is higher just past the station", () => {
    const under = roundOf((s) => (s <= 0.705 ? 0.27 : 0.8));
    const { free } = partsOf(tie({ station: 0.7 }, { under }));
    for (const [x, y, z] of free) if (x > 0.72 * ZONE && x < ZONE) expect(Math.hypot(y, z)).toBeGreaterThan(0.77 + D / 2 - 0.01);
  });
});

describe("E6 and E7: what it leaves, and where it is held", () => {
  it("leaves a round surface a wire and a thread over what the wire rests on, from the tag's end to the station, and nothing changed past them", () => {
    const { over } = tie();
    const [first, end] = [Math.floor(0.4 * 255), Math.ceil(0.9 * 255)];
    for (let i = 0; i < 256; i++) {
      expect(over.radii_mm[i]).toBeCloseTo(i >= first && i <= end ? 0.24 + D + THICK : 0.27, 9);
      expect(over.cornerRadii_mm[i]).toBe(over.radii_mm[i]);
    }
  });

  it("where what is on top is higher than the wire below, the thread over that is the surface", () => {
    const { over } = tie({}, { under: roundOf(() => 0.8), below: level });
    expect(profileRadiusAt(over, 0.6)).toBeCloseTo(0.83, 9);
  });

  it("is held straight below its place, as far as 0.35 of its free end is long", () => {
    expect(tie().held_mm).toEqual([0, -1.75, 0]);
  });
});

describe("what is refused, each beside one that is built", () => {
  const builds = (changes: Partial<TieInParams> = {}, on: On = {}) => expect(tie(changes, on).geometry.sectionCount).toBeGreaterThan(0);
  const refused = (changes: Partial<TieInParams>, reason: string | RegExp, on: On = {}) => expect(() => tie(changes, on)).toThrow(reason);

  it("a material that is not in the library, that is no wire, or that has no thickness", () => {
    refused({ material: "no_such_wire" }, /no_such_wire/);
    refused({ material: LIBRARY_BEAD }, 'is a material of kind "bead"');
    for (const diameter_mm of [0, -0.1, Number.NaN]) refused({}, `"${LIBRARY_WIRE}"'s diameter_mm must be`, { library: { ...materials, [LIBRARY_WIRE]: { ...materials[LIBRARY_WIRE]!, diameter_mm } as (typeof materials)[string] } });
    builds();
    builds({ material: "thin" }, { library: withWires({ thin: 0.09 }) });
  });

  it("no thread before it, one that is not in the library, and one that is no thread", () => {
    refused({}, "a wire is tied in with the thread laid before it, and no thread is laid before this step", { thread: undefined });
    refused({}, /no_such_thread/, { thread: "no_such_thread" });
    refused({}, 'a wire is tied in with thread, but "lead_wire_0_38" is a material of kind "wire"', { thread: LIBRARY_LEAD });
    builds({}, { thread: "thread_8_0_red" });
  });

  it("a station or a tagTo that is not one, a direction that is neither end, and more wires than one", () => {
    for (const station of [-0.1, 1.1, Number.NaN]) refused({ station }, "station is a station from 0 to 1, got");
    for (const tagTo of [-0.1, 2, Number.NaN]) refused({ tagTo }, "tagTo is a station from 0 to 1, got");
    refused({ pointing: "up" as "front" }, 'pointing is "front" or "rear", got "up"');
    refused({ count: 2 }, "count is of fibers, and a step ties in one wire, got 2");
    builds({ count: 1, pointing: "rear" });
  });

  it("no room for the tag, whichever way it points, and a tagTo with no room for a turn or on the wrong side", () => {
    refused({ station: 0.14, tagTo: undefined }, "the 5 turns that bind the wire take 1.62 mm in front of station 0.14, and there are only 1.61 mm; tie it in further back, or give a tagTo");
    refused({ station: 0.86, tagTo: undefined, pointing: "front" }, "take 1.62 mm behind station 0.86, and there are only 1.61 mm; tie it in further forward, or give a tagTo");
    builds({ station: 0.141, tagTo: undefined });
    builds({ station: 0.859, tagTo: undefined, pointing: "front" });
    // One turn is two and a half widths of travel and the width it has itself: 0.42 mm.
    const reason = /^the wire is bound from station 0\.9 to tagTo .*, in front of it, and there is not room for one turn of thread between them; move tagTo further from the station$/;
    for (const tagTo of [0.9 - 0.41 / ZONE, 0.9, 0.95]) refused({ tagTo }, reason);
    builds({ tagTo: 0.9 - 0.43 / ZONE });
    refused({ pointing: "front" }, /, behind it, and there is not room/);
  });

  it("a threadTo that is no station, on a wire without a tagTo or that points forward, that is not on the tag, or with no room for a turn", () => {
    for (const threadTo of [-0.1, 1.2, Number.NaN]) refused({ threadTo }, "threadTo is a station from 0 to 1, got");
    refused({ threadTo: 0.8, tagTo: undefined }, "threadTo is where the thread is left that goes out over the wire to its tagTo and back, and there is no tagTo");
    refused({ station: 0.1, tagTo: 0.6, pointing: "front", threadTo: 0.3 }, "threadTo is for a wire whose free end points to the rear, and this one points to the front");
    for (const threadTo of [0.3, 0.4, 0.95]) refused({ threadTo }, `the thread is left on the wire it binds, from tagTo 0.4 to station 0.9, got threadTo ${threadTo}`);
    refused({ threadTo: 0.4 + 0.41 / ZONE }, "and there is not room for one turn of it between them; move threadTo further back");
    builds({ threadTo: 0.4 + 0.43 / ZONE });
    builds({ threadTo: 0.9 });
  });

  it("a surface that is not one the armature could have, above or below, and one that is not round where it is bound", () => {
    refused({}, /./, { under: roundOf(() => 0.1) });
    refused({}, /./, { below: roundOf(() => 0.1) });
    refused({}, "the underside has 2 samples, and the surface it is part of 256", { below: { radii_mm: Float64Array.of(0.3, 0.3), cornerRadii_mm: Float64Array.of(0.3, 0.3) } });
    const flatAt = (sample: number) => ({ radii_mm: level.radii_mm, cornerRadii_mm: level.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    refused({}, "A tie_in is built on a round surface only: a wire laid on a flat is not built yet", { under: flatAt(150) });
    builds({}, { under: flatAt(50) });
  });
});

describe("a tie_in of a wire that waits for a generator of its own", () => {
  const waits = (changes: Partial<TieInParams>, g = hook, surface = level) => wireTieInWaits(asks(changes), g, surface, materials, THREAD);

  it("is one on flats where it would be bound, and no other", () => {
    const hexes = buildArmature(hexTube, "10mm");
    expect(waits({}, hexes, bareRadiusProfile(hexes))).toBe(true);
    const flatAt = (sample: number): RadiusProfile => ({ radii_mm: level.radii_mm, cornerRadii_mm: level.cornerRadii_mm.map((r, i) => (i === sample ? 0.05 : r)) });
    expect(waits({}, hook, flatAt(150))).toBe(true);
    expect(waits({}, hook, flatAt(50))).toBe(false);
    expect(waits({ tagTo: undefined }, hook, flatAt(150))).toBe(false);
    expect(waits({ station: 0.1, tagTo: 0.6, pointing: "front" }, hook, flatAt(100))).toBe(true);
    expect(waits({})).toBe(false);
    for (const changes of [{ station: 2 }, { tagTo: -1 }]) expect(waits(changes, hexes, bareRadiusProfile(hexes))).toBe(false);
  });
});
