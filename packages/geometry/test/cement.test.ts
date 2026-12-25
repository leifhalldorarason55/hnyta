/**
 * The head cement: where its film lies and how thick it is, which way it faces,
 * how large a drop it comes from and where that is touched to the thread, what
 * it leaves for the steps after it, its poses, what is refused, and that the
 * step runner hands it the turns it names. The readings C1 to C7 are those in
 * the header of cement.ts.
 */
import type { MaterialLibrary, Step } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  CEMENT_DONE,
  cementAt,
  cornerRadiusAt,
  FILM_MM,
  headCement,
  HELD_MM,
  profileRadiusAt,
  sinCos,
  stackSteps,
  TIERS_SIDE,
  TOUCH_AT,
  WHIP_SECTION,
  whipFinish,
  type ArmatureGeometry,
  type CementCoat,
  type CementPose,
  type CementResult,
  type RadiusProfile,
  type StepOutcome,
  type Vec3,
  type WhipFinishResult,
} from "../src/index";
import { accepted, armatureCases, cross, dist, dot, hexTube, library, LIBRARY_BEAD, LIBRARY_CEMENT, materials, norm, nymph, NYMPH_TO_WHIP, patterns, sub, vec } from "./fixtures";

const THREAD = "thread_8_0_black";
/** What the 32 bits of a buffer's number leave open at a dozen millimetres from 0. */
const EPS = 2e-6;

const NYMPH = patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!;
const hook = buildArmature(nymph, "14");
const ZONE = hook.tyingZone.length_mm;
const LAST = 255;

const cementOn = (id: string, on: string, material = LIBRARY_CEMENT): Step => ({ id, op: "head_cement", params: { material, on } });
/** A built head_cement's outcome. */
function built(outcome: StepOutcome | undefined) {
  if (outcome?.status !== "built" || outcome.kind !== "cement") throw new Error(`expected a built head_cement, got ${outcome?.status ?? "nothing"}${outcome?.status === "refused" ? `: ${outcome.reason}` : ""}`);
  return outcome;
}
function whipOf(outcome: StepOutcome | undefined): WhipFinishResult {
  if (outcome?.status !== "built" || outcome.kind !== "whip") throw new Error("expected a built whip_finish");
  return outcome.whip;
}
const whole = stackSteps(NYMPH, hook, materials);
/** Which of the nymph's steps this one is, counted from 0. */
const nth = (id: string): number => NYMPH.steps.findIndex((step) => step.id === id);
const own = built(whole.steps[nth("cement")]);
const turns = whipOf(whole.steps[nth("whip")]);

/** A whip finish of so many turns on a bare armature, and a head cement on it. */
const onBare = (g: ArmatureGeometry, count: number, station = 0.5): { readonly whip: WhipFinishResult; readonly cement: CementResult } => {
  const whip = whipFinish({ station, turns: count }, g, bareRadiusProfile(g), 0, materials, THREAD);
  return { whip, cement: headCement({ material: LIBRARY_CEMENT, on: "whip" }, g, whip.over, 0, materials, whip) };
};

/** The film's columns: for each place round, its vertices from the front to the rear. */
const columnsOf = ({ filmVertexCount }: CementResult, { geometry: { segmentCount }, turns: count }: WhipFinishResult): number[][] => {
  const round = segmentCount / count;
  const each = filmVertexCount / round;
  return Array.from({ length: round }, (_, j) => Array.from({ length: each }, (_, i) => j * each + i));
};
/** The distance from the axis, and the way out from it on the surface, of a vertex: on a hexagon's flats that way is square to them. */
const outOf = (faces: Float32Array, v: number): Vec3 => {
  const [, y, z] = vec(faces, v);
  return [0, y / Math.hypot(y, z), z / Math.hypot(y, z)];
};
/** How high the thread stands, the way `out`, where a line at x crosses its faces at one of the places round it is cut at. */
function threadAt({ geometry: { positions, segmentCount }, turns: count }: WhipFinishResult, place: number, x: number, out: Vec3): number {
  let highest = -Infinity;
  for (let k = place; k <= segmentCount; k += segmentCount / count) {
    for (let v = WHIP_SECTION * k + 1; v < WHIP_SECTION * k + WHIP_SECTION - 2; v++) {
      const [a, b] = [vec(positions, v), vec(positions, v + 1)];
      if (x < a[0] || x > b[0]) continue;
      const share = b[0] > a[0] ? (x - a[0]) / (b[0] - a[0]) : 0;
      highest = Math.max(highest, dot(a, out) + (dot(b, out) - dot(a, out)) * share);
    }
  }
  return highest;
}

/** How far a surface reaches the way `out`: its nearest corner's share of that and its rounding. A hexagon has its corners 30 degrees to either side of up, and every 60 degrees from there. */
const reachOf = (surface: RadiusProfile, station: number, [, y, z]: Vec3): number => {
  const [radius, corner] = [profileRadiusAt(surface, station), cornerRadiusAt(surface, station)];
  const aside_deg = (((((Math.atan2(z, y) * 180) / Math.PI) % 60) + 60) % 60) - 30;
  return (radius - corner) * Math.cos((aside_deg * Math.PI) / 180) + corner;
};

describe("C1: where the film lies", () => {
  // The thread's front edge ends on the bead 0.045 mm further back than it did when the wing case was folded from tips: the ground under
  // the whip finish is the wing case's last two turns now, so the turn beside the bead lies lower there. The film is as much shorter, with a row less, and the drop smaller.
  it("on the nymph from where the last turn ends on the bead to the rear edge of the first: 2.12 to 2.78 mm along the zone, all the way round", () => {
    const [from_mm, to_mm] = [own.cement.span.from * ZONE, own.cement.span.to * ZONE];
    expect(from_mm).toBeCloseTo(2.1196, 4);
    expect(to_mm).toBeCloseTo(turns.band_mm[1], 6);
    expect(to_mm).toBeCloseTo(2.78, 4);
    // Further forward than the band itself: up the bead, as far as the thread is drawn there.
    expect(from_mm).toBeLessThan(turns.band_mm[0] - 0.15);
    const { positions } = own.cement.coat;
    const film = Array.from({ length: own.cement.filmVertexCount }, (_, v) => vec(positions, v));
    expect(Math.min(...film.map(([x]) => x))).toBeCloseTo(from_mm, 5);
    expect(Math.max(...film.map(([x]) => x))).toBeCloseTo(to_mm, 5);
    for (const column of columnsOf(own.cement, turns)) {
      expect(positions[3 * column[0]!]).toBeCloseTo(from_mm, 5);
      expect(positions[3 * column.at(-1)!]).toBeCloseTo(to_mm, 5);
    }
    // Thirty places round, as the turns have, and the last is beside the first.
    expect(columnsOf(own.cement, turns)).toHaveLength(30);
    expect(own.on).toBe(nth("whip"));
    expect(own).not.toHaveProperty("seated");
  });

  it("the film is closed round the armature: each of its edges but those at its two ends has a triangle on either side", () => {
    const { indices, filmIndexCount } = own.cement;
    const edges = new Map<string, number>();
    for (let i = 0; i < filmIndexCount; i += 3) {
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
        const key = `${indices[i + a]} ${indices[i + b]}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect([...edges.values()].every((times) => times === 1)).toBe(true);
    const open = [...edges.keys()].filter((key) => !edges.has(key.split(" ").reverse().join(" ")));
    expect(open).toHaveLength(2 * 30);
  });
});

/** How finely the straight pieces of the film between two rows are looked at. */
const BETWEEN = 8;

describe("C2 and C3: how thick it is, and its face", () => {
  it.each(
    armatureCases.filter(({ name }) => Object.keys(library).some((id) => name.startsWith(id))).flatMap(({ name, armature, size }) => [1, 2, 5, 40].map((count) => ({ name: `${name}, ${count} turns`, armature, size, count }))),
  )("$name: 0.012 mm over the thread but for the last 0.05 mm at each end, never under it, never outside the surface it leaves, and facing out", ({ armature, size, count }) => {
    const g = buildArmature(armature, size);
    const zone = g.tyingZone.length_mm;
    const { whip, cement } = onBare(g, count, 0.8);
    const { positions, normals } = cement.coat;
    const bounds = [cement.span.from * zone, cement.span.to * zone] as const;
    let [least, most, inside, outside, under] = [Infinity, -Infinity, 0, -Infinity, Infinity];
    columnsOf(cement, whip).forEach((column, place) => {
      const out = outOf(normals, column[0]!);
      column.forEach((v, i) => {
        const p = vec(positions, v);
        const [x] = p;
        const over = dot(p, out) - threadAt(whip, place, x, out);
        const near = Math.min(x - bounds[0], bounds[1] - x);
        if (near > 0.05 + EPS) [least, most, inside] = [Math.min(least, over), Math.max(most, over), inside + 1];
        if (i === 0 || i === column.length - 1) expect(Math.abs(over)).toBeLessThan(EPS);
        outside = Math.max(outside, dot(p, out) - reachOf(cement.over, x / zone, out));
        if (i + 1 === column.length) return;
        const q = vec(positions, column[i + 1]!);
        for (let step = 1; step < BETWEEN; step++) {
          const share = step / BETWEEN;
          under = Math.min(under, dot(p, out) + (dot(q, out) - dot(p, out)) * share - threadAt(whip, place, p[0] + (q[0] - p[0]) * share, out));
        }
      });
    });
    // A band of one turn of thread is 0.12 mm, and has a middle too.
    expect(inside).toBeGreaterThan(0);
    expect(least).toBeGreaterThan(FILM_MM - EPS);
    expect(most).toBeLessThan(FILM_MM + EPS);
    expect(outside).toBeLessThan(EPS);
    // Nor between its rows, where it runs straight and the thread has its grooves.
    expect(under).toBeGreaterThan(-EPS);
    for (let i = 0; i < cement.filmIndexCount; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => cement.indices[i + k]!) as [number, number, number];
      const face = cross(sub(vec(positions, b), vec(positions, a)), sub(vec(positions, c), vec(positions, a)));
      expect(norm(face)).toBeGreaterThan(0);
      for (const v of [a, b, c]) expect(dot(face, vec(normals, v))).toBeGreaterThan(0);
    }
    for (let v = 0; v < cement.coat.vertexCount; v++) expect(norm(vec(normals, v))).toBeCloseTo(1, 5);
  });

  it("on the nymph, whose last turn climbs the bead, it does not go under the thread either", () => {
    let under = Infinity;
    columnsOf(own.cement, turns).forEach((column, place) => {
      const out = outOf(own.cement.coat.normals, column[0]!);
      for (let i = 0; i + 1 < column.length; i++) {
        const [p, q] = [vec(own.cement.coat.positions, column[i]!), vec(own.cement.coat.positions, column[i + 1]!)];
        for (let step = 0; step <= BETWEEN; step++) {
          const share = step / BETWEEN;
          under = Math.min(under, dot(p, out) + (dot(q, out) - dot(p, out)) * share - threadAt(turns, place, p[0] + (q[0] - p[0]) * share, out));
        }
      }
    });
    expect(under).toBeGreaterThan(-EPS);
  });

  it("the light finds it rounded from its front to its rear, and the turns under it with a quarter of what they lean", () => {
    const { normals } = own.cement.coat;
    columnsOf(own.cement, turns).forEach((column, place, all) => {
      const leans = column.map((v) => normals[3 * v]!);
      expect(leans[0]).toBeLessThan(-0.3);
      expect(leans.at(-1)).toBeGreaterThan(0.3);
      // At the first and the last vertex the thread leans too: by 0.8 behind, and by less in front, where it is drawn out on to the bead.
      expect(leans.at(-1)).toBeCloseTo(0.32 + 0.25 * 0.8, 6);
      // It leans back toward the front again at each of the three grooves. At the two places on either side of where the winding ends under the hook there are two: the last turn ends over its own beginning there, and the one before it goes out over the bead beside it.
      const back = leans.filter((lean, i) => i > 0 && lean < leans[i - 1]! - 0.02).length;
      expect(back, `place ${place}`).toBeGreaterThanOrEqual(place < 2 || place >= all.length - 2 ? 2 : 3);
      expect(back).toBeLessThanOrEqual(6);
    });
  });

  it("is wet by as much as it is thick, on the nymph 1,050 vertices and 2,040 triangles of film, and 266 and 528 of drop, of which none is left", () => {
    const { coat, filmVertexCount, filmIndexCount, indices, motion } = own.cement;
    expect([filmVertexCount, filmIndexCount / 3, coat.vertexCount - filmVertexCount, (indices.length - filmIndexCount) / 3]).toEqual([1050, 2040, 266, 528]);
    coat.wet.forEach((wet, v) => {
      if (v < filmVertexCount) expect(wet).toBeCloseTo(motion.thick_mm[v]! / FILM_MM, 6);
      else expect(wet).toBe(0);
    });
    expect(Math.max(...coat.wet)).toBe(1);
    // The film's triangles have the film's vertices, and the drop's have the drop's, every one of them.
    expect(new Set(indices.subarray(0, filmIndexCount))).toEqual(new Set(Array.from({ length: filmVertexCount }, (_, v) => v)));
    expect(new Set(indices.subarray(filmIndexCount))).toEqual(new Set(Array.from({ length: coat.vertexCount - filmVertexCount }, (_, v) => filmVertexCount + v)));
  });

  it("follows every turn of a long band: six rows to the width of a turn, however many there are", () => {
    for (const count of [1, 3, 17, 60]) {
      const { whip, cement } = onBare(hook, count, 0.9);
      expect(columnsOf(cement, whip)[0]).toHaveLength(6 * count + 1);
    }
  });
});

/** The volume under a film, from its triangles: each one's share of the thread under it, times how thick the film is over it. */
function volumeOf({ indices, filmIndexCount, motion }: CementResult): number {
  let volume = 0;
  for (let i = 0; i < filmIndexCount; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[i + k]!) as [number, number, number];
    const face = cross(sub(vec(motion.feet, b), vec(motion.feet, a)), sub(vec(motion.feet, c), vec(motion.feet, a)));
    // The part of it that is square to the way straight out, which is what the film is thick along.
    volume += (Math.hypot(face[1], face[2]) / 2) * ((motion.thick_mm[a]! + motion.thick_mm[b]! + motion.thick_mm[c]!) / 3);
  }
  return volume;
}

describe("C4 and C5: the drop", () => {
  it.each([
    { name: "the nymph's", cement: own.cement, across: 0.465 },
    { name: "one turn on the hook", cement: onBare(hook, 1).cement, across: 0.138 },
    { name: "five turns on the hex tube", cement: onBare(buildArmature(hexTube, "10mm"), 5).cement, across: 0.49 },
  ])("$name holds as much as its film does", ({ cement, across }) => {
    const { radius_mm } = cement.motion;
    expect(2 * radius_mm).toBeCloseTo(across, 2);
    const ball = (4 / 3) * Math.PI * radius_mm ** 3;
    expect(ball / volumeOf(cement)).toBeGreaterThan(0.99);
    expect(ball / volumeOf(cement)).toBeLessThan(1.01);
  });

  it("is touched to the middle of the film, halfway between the top and the tier's side, on the thread that is there", () => {
    expect(TOUCH_AT).toBe((1 + TIERS_SIDE) / 2);
    expect(TOUCH_AT).toBe(0.875);
    const { at, out, half_mm } = own.cement.motion;
    expect(at[0]).toBeCloseTo(((own.cement.span.from + own.cement.span.to) / 2) * ZONE, 6);
    expect(half_mm).toBeCloseTo(((own.cement.span.to - own.cement.span.from) / 2) * ZONE, 6);
    // Up and toward the tier, who sits at -Z.
    const [s, c] = sinCos(TOUCH_AT * 2 * Math.PI);
    expect(out).toEqual([0, c, s]);
    expect(out[1]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(out[2]).toBeCloseTo(-Math.SQRT1_2, 12);
    const off = Math.hypot(at[1], at[2]);
    expect(off).toBeGreaterThan(turns.level_mm);
    expect(off).toBeLessThan(profileRadiusAt(turns.over, at[0] / ZONE) + EPS);
  });
});

describe("C6: what it leaves", () => {
  it("0.012 mm more from the sample at the film's front edge to the one behind its rear edge, and the very surface it found elsewhere", () => {
    const before = turns.over;
    const [first, end] = [Math.floor(own.cement.span.from * LAST + 1e-3), Math.ceil(own.cement.span.to * LAST)];
    expect([first, end]).toEqual([47, 62]);
    for (const of of ["radii_mm", "cornerRadii_mm"] as const) {
      own.cement.over[of].forEach((value, i) => expect(value).toBe(i >= first && i <= end ? before[of][i]! + FILM_MM : before[of][i]!));
    }
    expect(whole.surface).toBe(own.cement.over);
    expect(FILM_MM).toBe(0.012);
  });

  it("a later thread over it lies higher by as much, and is the one the tier had in hand", () => {
    const wound = (...steps: Step[]) => whipOf(stackSteps({ seed: 1, steps: [...NYMPH_TO_WHIP.steps, ...steps, { id: "more", op: "whip_finish", params: { station: 0.08 } }] }, hook, materials).steps.at(-1));
    const [with_, without] = [wound(cementOn("cement", "whip")), wound()];
    expect(with_.level_mm - without.level_mm).toBeCloseTo(FILM_MM, 12);
    expect(with_.material).toBe(without.material);
  });
});

/** The drop's vertices in a pose. */
const dropIn = ({ filmVertexCount }: CementResult, { positions, vertexCount }: CementCoat): Vec3[] => Array.from({ length: vertexCount - filmVertexCount }, (_, v) => vec(positions, filmVertexCount + v));
const wetOf = (cement: CementResult, pose: CementPose) => cementAt(cement, pose).wet;

describe("C7: the poses", () => {
  const { cement } = own;
  const { at, out, radius_mm } = cement.motion;
  const middleOf = (points: readonly Vec3[]): Vec3 => [0, 1, 2].map((k) => (Math.min(...points.map((p) => p[k]!)) + Math.max(...points.map((p) => p[k]!))) / 2) as unknown as Vec3;

  it("the drop is a whole ball that is held 1 mm out, comes straight in, and stands on the thread when it touches it, with the thread still dry", () => {
    expect(HELD_MM).toBe(1);
    for (const touch of [0, 0.3, 1]) {
      const coat = cementAt(cement, { touch, spread: 0 });
      const ball = dropIn(cement, coat);
      const middle: Vec3 = [0, 1, 2].map((k) => at[k]! + out[k]! * (radius_mm + 1 - touch)) as unknown as Vec3;
      for (const p of ball) expect(dist(p, middle)).toBeCloseTo(radius_mm, 5);
      expect(dist(middleOf(ball), middle)).toBeLessThan(0.01);
      expect(Math.min(...ball.map((p) => dot(sub(p, at), out)))).toBeCloseTo(1 - touch, 5);
      coat.wet.forEach((wet, v) => expect(wet).toBe(v < cement.filmVertexCount ? 0 : 1));
      // It faces out of its middle, and so do its triangles.
      for (let v = cement.filmVertexCount; v < coat.vertexCount; v++) expect(dot(vec(coat.normals, v), sub(vec(coat.positions, v), middle))).toBeCloseTo(radius_mm, 5);
      for (let i = cement.filmIndexCount; i < cement.indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => vec(coat.positions, cement.indices[i + k]!)) as [Vec3, Vec3, Vec3];
        expect(dot(cross(sub(b, a), sub(c, a)), sub(a, middle))).toBeGreaterThan(1e-5);
      }
    }
  });

  it("the film runs out from where the drop was touched, there first and on the far side last, and is nowhere taken back", () => {
    const { away_mm, furthest_mm } = cement.motion;
    expect(furthest_mm).toBeCloseTo(3.57, 2);
    const moments = [0, 0.1, 0.25, 0.4, 0.6, 0.8, 0.95, 1].map((spread) => wetOf(cement, { touch: 1, spread }));
    moments.slice(1).forEach((wet, k) => wet.subarray(0, cement.filmVertexCount).forEach((value, v) => expect(value).toBeGreaterThanOrEqual(moments[k]![v]!)));
    /** How much of its finished film each vertex has, for those far enough from the film's ends to have one. */
    const shares = (wet: Float32Array) => Array.from(away_mm, (away, v) => ({ away, share: wet[v]! / cement.coat.wet[v]! })).filter((_, v) => cement.coat.wet[v]! > 0.5).sort((a, b) => a.away - b.away);
    for (const wet of moments.slice(2, 6)) {
      const each = shares(wet);
      each.forEach(({ share }, i) => expect(share).toBeLessThanOrEqual((each[i - 1]?.share ?? 1) + 1e-6));
      expect(each[0]!.share).toBe(1);
      expect(each.at(-1)!.share).toBe(0);
    }
    // So far round as over the thread: the furthest is under the armature, on the far side from the tier.
    const [, y, z] = vec(cement.motion.feet, away_mm.indexOf(furthest_mm));
    expect(dot([0, y, z], out)).toBeLessThan(-1.1);
  });

  it("the drop sinks and is gone 0.45 of the way on: it only gets lower and fainter, and stays inside the film's ends", () => {
    let [lower, fainter] = [Infinity, 1];
    for (const spread of [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.44]) {
      const coat = cementAt(cement, { touch: 1, spread });
      const ball = dropIn(cement, coat);
      const top = Math.max(...ball.map((p) => dot(sub(p, at), out)));
      const wet = coat.wet[cement.filmVertexCount]!;
      expect(top).toBeLessThan(lower + EPS);
      expect(wet).toBeLessThanOrEqual(fainter);
      expect(wet).toBeGreaterThan(0);
      [lower, fainter] = [top, wet];
      const xs = ball.map(([x]) => x);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(cement.span.from * ZONE - EPS);
      expect(Math.max(...xs)).toBeLessThanOrEqual(cement.span.to * ZONE + EPS);
      for (const values of [coat.positions, coat.normals, coat.wet]) expect(values.every(Number.isFinite)).toBe(true);
    }
    expect(lower).toBeLessThan(0.02);
    for (const spread of [0.45, 0.7, 0.99]) {
      const coat = cementAt(cement, { touch: 1, spread });
      expect(coat.wet.subarray(cement.filmVertexCount).every((wet) => wet === 0)).toBe(true);
      for (const values of [coat.positions, coat.normals]) expect(values.every(Number.isFinite)).toBe(true);
    }
  });

  it("neither move jumps: in a two hundredth of one, nothing that shows goes a hundredth of a millimetre, or gets a tenth of a film wetter or drier", () => {
    const parts = 200;
    const poses = Array.from({ length: 2 * parts + 1 }, (_, i): CementPose => (i <= parts ? { touch: i / parts, spread: 0 } : { touch: 1, spread: i / parts - 1 }));
    let before = cementAt(cement, poses[0]!);
    let [furthest, wetter] = [0, 0];
    for (const pose of poses.slice(1)) {
      const here = cementAt(cement, pose);
      for (let v = 0; v < here.vertexCount; v++) {
        wetter = Math.max(wetter, Math.abs(here.wet[v]! - before.wet[v]!));
        if (here.wet[v]! > 0 || before.wet[v]! > 0) furthest = Math.max(furthest, dist(vec(here.positions, v), vec(before.positions, v)));
      }
      before = here;
    }
    // It is 0.0080 mm as the drop sinks, 0.005 as it is brought, and 0.064 of a film.
    expect(furthest).toBeLessThan(0.01);
    expect(furthest).toBeGreaterThan(0.005);
    expect(wetter).toBeLessThan(0.1);
  });

  it("half spread, the film stands over the thread by as much as it is wet, and faces the way the finished one does", () => {
    const coat = cementAt(cement, { touch: 1, spread: 0.5 });
    const { feet } = cement.motion;
    for (let v = 0; v < cement.filmVertexCount; v++) {
      expect(dist(vec(coat.positions, v), vec(feet, v))).toBeCloseTo(coat.wet[v]! * FILM_MM, 5);
      expect(vec(coat.normals, v)).toEqual(vec(cement.coat.normals, v));
    }
  });

  it("with everything done it is the finished one's own buffers, and any other pose is made anew and writes to nothing", () => {
    expect(cementAt(cement, CEMENT_DONE)).toBe(cement.coat);
    expect(cementAt(cement, { touch: 1, spread: 1 })).toBe(cement.coat);
    const was = JSON.stringify([cement.coat, cement.motion].map((each) => Object.values(each).map((value) => (ArrayBuffer.isView(value) ? Array.from(value as Float32Array) : value))));
    const [once, twice] = [0, 1].map(() => cementAt(cement, { touch: 1, spread: 0.3 })) as [CementCoat, CementCoat];
    expect(once).toEqual(twice);
    for (const key of ["positions", "normals", "wet"] as const) {
      expect(once[key]).not.toBe(twice[key]);
      once[key].fill(7);
    }
    expect(JSON.stringify([cement.coat, cement.motion].map((each) => Object.values(each).map((value) => (ArrayBuffer.isView(value) ? Array.from(value as Float32Array) : value))))).toBe(was);
  });
});

describe("what is refused, and what is not", () => {
  const base: Step = { id: "base", op: "thread_wrap", params: { material: THREAD, from: 0.3, to: 0.05 } };
  const whip: Step = { id: "whip", op: "whip_finish", params: { station: 0.2, turns: 4 } };
  const over: Step = { id: "over", op: "thread_wrap", params: { material: THREAD, from: 0.3, to: 0.05 } };
  /** The last step of these on a bare hook, and the surface it leaves. */
  const last = (...steps: Step[]) => {
    const { steps: outcomes, surface } = stackSteps({ seed: 1, steps }, hook, materials);
    return { outcome: outcomes.at(-1)!, surface };
  };
  const reasonOf = (...steps: Step[]): string => {
    const { outcome } = last(...steps);
    if (outcome.status !== "refused") throw new Error(`expected a refused step, got ${outcome.status}`);
    return outcome.reason;
  };

  it("a step the schema accepts is built, on a hook, with a bead and on a hex tube, and says whose turns it is on", () => {
    expect(built(last(base, whip, cementOn("cement", "whip")).outcome).on).toBe(1);
    const { steps } = accepted(NYMPH.armature, [{ id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0 } }, base, { ...whip, params: { station: 0.08 } } as Step, cementOn("cement", "whip")]);
    expect(built(last(...steps).outcome).on).toBe(2);
    const frances = patterns.find(({ id }) => id === "red-frances-tube")!;
    const tube = accepted(frances.armature, [...frances.steps, cementOn("cement", frances.steps.at(-1)!.id)]);
    expect(built(stackSteps(tube, buildArmature(hexTube, "10mm"), materials).steps.at(-1)).cement.filmVertexCount).toBeGreaterThan(0);
  });

  it("names no step before it, or one that is no whip finish, or one that was refused", () => {
    expect(reasonOf(base, whip, cementOn("cement", "nope"))).toBe('head cement goes on an earlier whip_finish, and no step before it has the id "nope"');
    // A whip finish that comes later is no step before it.
    expect(reasonOf(base, cementOn("cement", "whip"))).toBe('head cement goes on an earlier whip_finish, and no step before it has the id "whip"');
    expect(reasonOf(base, whip, cementOn("cement", "base"))).toBe('head cement goes on an earlier whip_finish, and the step "base" is a thread_wrap');
    expect(reasonOf(base, { ...whip, params: { station: 0.2, turns: 0 } } as Step, cementOn("cement", "whip"))).toBe('the step "whip", on whose turns it goes, was refused, so there are none');
  });

  it("a material that is no cement, or none by that name", () => {
    expect(reasonOf(base, whip, cementOn("cement", "whip", THREAD))).toBe(`head cement is a cement, but "${THREAD}" is a material of kind "thread"`);
    expect(reasonOf(base, whip, cementOn("cement", "whip", "varnish"))).toBe('the step\'s material "varnish" is not in the materials library');
  });

  it("turns that something lies over, a first coat of cement too, and not where a thread lies clear of them", () => {
    expect(reasonOf(base, whip, over, cementOn("cement", "whip"))).toMatch(/^something lies over the turns of "whip" at station 0\.15\d*, and head cement goes on them before it$/);
    expect(reasonOf(base, whip, cementOn("first", "whip"), cementOn("cement", "whip"))).toMatch(/^something lies over the turns of "whip" at station 0\.15/);
    const clear: Step = { ...over, params: { material: THREAD, from: 0.9, to: 0.5 } } as Step;
    const beside = built(last(base, whip, clear, cementOn("cement", "whip")).outcome);
    expect(beside.on).toBe(1);
    expect(beside.cement.coat.positions).toEqual(built(last(base, whip, cementOn("cement", "whip")).outcome).cement.coat.positions);
    // One that covers no more than the last sample the film would raise is over them too, and one a sample further back is not.
    const edge = Math.ceil(whipOf(last(base, whip).outcome).span.to * LAST);
    const from = (sample: number): Step => ({ ...over, params: { material: THREAD, from: 0.5, to: (sample + 0.5) / LAST } }) as Step;
    expect(reasonOf(base, whip, from(edge), cementOn("cement", "whip"))).toContain(`at station ${Number((edge / LAST).toPrecision(6))},`);
    expect(last(base, whip, from(edge + 1), cementOn("cement", "whip")).outcome.status).toBe("built");
  });

  it("a surface that differs from the one the turns left in the rounding of its corners alone", () => {
    const { whip: wound } = onBare(buildArmature(hexTube, "10mm"), 4);
    const rounder = { radii_mm: wound.over.radii_mm, cornerRadii_mm: wound.over.cornerRadii_mm.map((r) => r + 0.01) };
    expect(() => headCement({ material: LIBRARY_CEMENT, on: "whip" }, buildArmature(hexTube, "10mm"), rounder, 0, materials, wound)).toThrow('something lies over the turns of "whip"');
  });

  it("a surface the armature could not have", () => {
    const { whip: wound } = onBare(hook, 4);
    const thin = { radii_mm: wound.over.radii_mm.map((r) => r / 2), cornerRadii_mm: wound.over.cornerRadii_mm.map((r) => r / 2) };
    expect(() => headCement({ material: LIBRARY_CEMENT, on: "whip" }, hook, thin, 0, materials, wound)).toThrow("lies inside the bare hook");
  });

  it("a refused one leaves the surface as it was, and the next one is put on where it was to go", () => {
    const { surface } = last(base, whip, cementOn("no", "whip", THREAD));
    expect(surface).toEqual(last(base, whip).surface);
    expect(built(last(base, whip, cementOn("no", "whip", THREAD), cementOn("cement", "whip")).outcome).cement.over).toEqual(built(last(base, whip, cementOn("cement", "whip")).outcome).cement.over);
  });
});

describe("the operation contract", () => {
  it("the runner's is the generator's own on the whip finish's turns and its surface; the same input gives the same bytes, in fresh arrays, whatever the seed, and nothing it was given is written to", () => {
    const step = NYMPH.steps[nth("cement")]!;
    if (step.op !== "head_cement") throw new Error("the nymph ends with its head cement");
    const plain = (library_: MaterialLibrary, whip: WhipFinishResult, under: RadiusProfile) =>
      JSON.stringify([step, library_, Array.from(under.radii_mm), Array.from(under.cornerRadii_mm), Array.from(whip.geometry.positions), Array.from(whip.geometry.normals), Array.from(whip.over.radii_mm)]);
    const before = plain(materials, turns, turns.over);
    const [once, twice] = [0, 99].map((seed) => headCement(step.params, hook, turns.over, seed, materials, turns)) as [CementResult, CementResult];
    expect(once).toEqual(own.cement);
    expect(twice).toEqual(own.cement);
    for (const key of ["positions", "normals", "wet"] as const) {
      once.coat[key].fill(0);
      expect(twice.coat[key]).toEqual(own.cement.coat[key]);
    }
    once.indices.fill(0);
    once.over.radii_mm.fill(0);
    once.over.cornerRadii_mm.fill(0);
    expect(twice).toEqual(own.cement);
    expect(plain(materials, turns, turns.over)).toBe(before);
  });
});
