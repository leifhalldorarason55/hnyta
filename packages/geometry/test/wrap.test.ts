/**
 * The thread_wrap generator: where the ribbon lies, which way it goes round,
 * how it is cut into triangles, the surface it leaves, and what it refuses.
 *
 * Distances to a surface are measured here on their own, against a rounded
 * hexagon written out below, not with the package's own helpers, so the two
 * have to agree.
 */
import { armatureRadius_mm, type Armature, type MaterialLibrary } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import {
  bareRadiusProfile,
  buildArmature,
  cornerRadiusAt,
  frameAtStation,
  HEX_FLATS_PER_CORNERS,
  MAX_WRAP_SEGMENTS,
  MAX_WRAP_TURNS,
  PROFILE_SAMPLES,
  profileRadiusAt,
  threadWrap,
  type ArmatureGeometry,
  type RadiusProfile,
  type ThreadWrapParams,
  type ThreadWrapResult,
  type Vec3,
} from "../src/index";
import { deepestOf, surfaceAfterThread } from "../src/wrap";
import { cross, dot, hexTube, library, materials, norm, nymph, plasticTube, sub, vec, wrapCases, type WrapCase } from "./fixtures";

const width = 0.12;
const thickness = 0.03;
const H = Math.sqrt(3) / 2;
/** Float32 positions about 10 mm from the origin are good to about a millionth of a millimetre. */
const EPS = 3e-6;

const wrap = (
  params: Partial<ThreadWrapParams>,
  armature: Armature = nymph,
  size = "14",
  under?: RadiusProfile,
  library: MaterialLibrary = materials,
): { g: ArmatureGeometry; under: RadiusProfile; result: ThreadWrapResult } => {
  const g = buildArmature(armature, size);
  const surface = under ?? bareRadiusProfile(g);
  const full: ThreadWrapParams = { material: "thread_8_0_black", from: 0.1, to: 0.9, ...params };
  return { g, under: surface, result: threadWrap(full, g, surface, 0, library) };
};

/** Where a point is: its station on the tying zone, and its coordinates across the zone, along N and B. */
function placeOf(g: ArmatureGeometry, p: Vec3): { station: number; n: number; b: number } {
  const start = frameAtStation(g, 0);
  const d = sub(p, start.position);
  return { station: dot(d, start.tangent) / g.tyingZone.length_mm, n: dot(d, start.normal), b: dot(d, start.binormal) };
}

/** A direction's coordinates across the zone, along N and B. */
function directionOf(g: ArmatureGeometry, v: Vec3): { n: number; b: number } {
  const start = frameAtStation(g, 0);
  return { n: dot(v, start.normal), b: dot(v, start.binormal) };
}

/** The six corners of a sharp hexagon `sharp` from the axis, one flat on top: [n, b]. */
const cornersOf = (sharp: number): [number, number][] => [
  [H * sharp, 0.5 * sharp],
  [0, sharp],
  [-H * sharp, 0.5 * sharp],
  [-H * sharp, -0.5 * sharp],
  [0, -sharp],
  [H * sharp, -0.5 * sharp],
];

/** How far, at most, a vertex's normal lies from the nearest of the directions out of a hex tube's six flats and six corners. */
const worstFromPlaces = (g: ArmatureGeometry, result: ThreadWrapResult): number => {
  const directions: [number, number][] = [[1, 0], [0.5, H], [-0.5, H], [-1, 0], [-0.5, -H], [0.5, -H], ...cornersOf(1)];
  const { normals, vertexCount } = result.geometry;
  let worst = 0;
  for (let i = 0; i < vertexCount; i++) {
    const { n, b } = directionOf(g, vec(normals, i));
    worst = Math.max(worst, Math.min(...directions.map(([dn, db]) => Math.hypot(n - dn, b - db))));
  }
  return worst;
};

const UNIT_CORNERS = cornersOf(1);

/**
 * Signed distance from a point across the zone to a sharp hexagon: negative
 * inside. A circle's centre when sharp is 0. It is asked for millions of times,
 * so it makes no lists, and takes one square root.
 */
function toSharpHexagon(n: number, b: number, sharp: number): number {
  if (sharp === 0) return Math.sqrt(n * n + b * b);
  let nearest = Infinity;
  let inside = true;
  for (let k = 0; k < 6; k++) {
    const from = UNIT_CORNERS[k]!;
    const to = UNIT_CORNERS[(k + 1) % 6]!;
    const an = sharp * from[0];
    const ab = sharp * from[1];
    const en = sharp * to[0] - an;
    const eb = sharp * to[1] - ab;
    const t = Math.max(0, Math.min(1, ((n - an) * en + (b - ab) * eb) / (en * en + eb * eb)));
    const dn = n - an - t * en;
    const db = b - ab - t * eb;
    nearest = Math.min(nearest, dn * dn + db * db);
    // The corners go round counter-clockwise in (n, b), so a point outside lies to the right of some edge.
    if (en * (b - ab) - eb * (n - an) < 0) inside = false;
  }
  return inside ? -Math.sqrt(nearest) : Math.sqrt(nearest);
}

/**
 * The direction out of the surface at a point outside a sharp hexagon moved
 * out evenly: from the hexagon's nearest point to the point, or from the axis
 * when sharp is 0.
 */
function outwardAt(n: number, b: number, sharp: number): [number, number] {
  let qn = 0;
  let qb = 0;
  if (sharp > 0) {
    const corners = cornersOf(sharp);
    let nearest = Infinity;
    for (let k = 0; k < 6; k++) {
      const [an, ab] = corners[k]!;
      const [bn, bb] = corners[(k + 1) % 6]!;
      const en = bn - an;
      const eb = bb - ab;
      const t = Math.max(0, Math.min(1, ((n - an) * en + (b - ab) * eb) / (en * en + eb * eb)));
      const d = Math.hypot(n - an - t * en, b - ab - t * eb);
      if (d < nearest) {
        nearest = d;
        qn = an + t * en;
        qb = ab + t * eb;
      }
    }
  }
  const length = Math.hypot(n - qn, b - qb);
  return [(n - qn) / length, (b - qb) / length];
}

/** Float32 normals, and directions worked out from Float32 points a thickness from the corner they turn round. */
const NORMAL_EPS = 1e-4;

/** Distance from a point across the zone to the surface a profile gives at a station. */
function toSurface(n: number, b: number, profile: RadiusProfile, station: number): number {
  const radius = profileRadiusAt(profile, station);
  const corner = cornerRadiusAt(profile, station);
  return toSharpHexagon(n, b, radius - corner) - corner;
}

/**
 * Distance from a point across the zone to the bare armature, worked out from
 * the schema's fields alone: a circle of the schema's bare radius, or for a
 * hex tube a sharp hexagon with its corners there.
 */
function toBare(n: number, b: number, armature: Armature, size: string): number {
  const radius = armatureRadius_mm(armature, size);
  const hex = armature.kind === "tube" && armature.crossSection === "hex";
  return hex ? toSharpHexagon(n, b, radius) : Math.hypot(n, b) - radius;
}

/** The middle of each cross-section, in order. */
function middles(result: ThreadWrapResult): Vec3[] {
  const { positions, sectionCount } = result.geometry;
  return Array.from({ length: sectionCount }, (_, k) => {
    const front = vec(positions, 2 * k);
    const rear = vec(positions, 2 * k + 1);
    return [(front[0] + rear[0]) / 2, (front[1] + rear[1]) / 2, (front[2] + rear[2]) / 2] as Vec3;
  });
}

/** Sections on top of the armature: straight up +Y from the axis. Each turn starts at one. */
const topSections = (g: ArmatureGeometry, result: ThreadWrapResult): number[] =>
  middles(result).flatMap((p, k) => {
    const { n, b } = placeOf(g, p);
    return b === 0 && n > 0 ? [k] : [];
  });

const libraryWrap = ({ armature, size, step, seed }: WrapCase) => {
  const g = buildArmature(armature, size);
  const under = bareRadiusProfile(g);
  return { g, under, result: threadWrap(step.params, g, under, seed, materials) };
};

describe("thread wrap on the library's patterns", () => {
  it("covers two thread steps on a hook and one on a hex tube, and the thread base the Pheasant Tail Nymph had before its lead wire", () => {
    // The nymph's own thread now starts behind its lead, at station 0.51. The made-up pattern keeps the one from 0.08 it had before.
    expect(wrapCases.map(({ name }) => name)).toEqual(["pheasant-tail-nymph-bh base", "pheasant-tail-nymph-bh thorax_base", "red-frances-tube base", "bead-then-thread base"]);
    expect(wrapCases.map(({ armature }) => (armature.kind === "tube" ? armature.crossSection : armature.kind))).toEqual(["hook", "hook", "hex", "hook"]);
    expect(wrapCases.map(({ step }) => step.params.from)).toEqual([0.51, 0.1, 0.5, 0.08]);
  });

  it.each(wrapCases)("$name: every vertex lies one thickness out from the surface, and no edge between two of them dips more than a quarter of it", (c) => {
    const { g, under, result } = libraryWrap(c);
    const t = materials[c.step.params.material]!.kind === "thread" ? thickness : NaN;
    const { positions, indices, vertexCount } = result.geometry;
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      expect(Math.abs(toSurface(n, b, under, station) - t)).toBeLessThan(EPS);
    }
    for (let k = 0; k < indices.length; k += 3) {
      for (let e = 0; e < 3; e++) {
        const p = vec(positions, indices[k + e]!);
        const q = vec(positions, indices[k + ((e + 1) % 3)]!);
        const { station, n, b } = placeOf(g, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]);
        const d = toSurface(n, b, under, station);
        expect(d).toBeGreaterThanOrEqual(0.75 * t - EPS);
        expect(d).toBeLessThanOrEqual(t + EPS);
      }
    }
  });

  it.each(wrapCases)("$name: both edges stay between from and to, a thread's width apart along the axis, and reach both", (c) => {
    const { g, result } = libraryWrap(c);
    const { positions, sectionCount } = result.geometry;
    const L = g.tyingZone.length_mm;
    const lo = Math.min(c.step.params.from, c.step.params.to) * L;
    const hi = Math.max(c.step.params.from, c.step.params.to) * L;
    let min = Infinity;
    let max = -Infinity;
    for (let k = 0; k < sectionCount; k++) {
      const front = placeOf(g, vec(positions, 2 * k));
      const rear = placeOf(g, vec(positions, 2 * k + 1));
      expect(Math.abs((rear.station - front.station) * L - width)).toBeLessThan(EPS);
      expect(Math.abs(rear.n - front.n) + Math.abs(rear.b - front.b)).toBeLessThan(EPS);
      min = Math.min(min, front.station * L);
      max = Math.max(max, rear.station * L);
    }
    expect(Math.abs(min - lo)).toBeLessThan(EPS);
    expect(Math.abs(max - hi)).toBeLessThan(EPS);
  });

  it.each(wrapCases)("$name: goes round in the standard sense, over the top and away from the tier, from start to end", (c) => {
    const { g, result } = libraryWrap(c);
    const across = middles(result).map((p) => placeOf(g, p));
    // Seen from the rear looking forward (along -X), +Y up and +Z to the left: standard turns go from +Y toward +Z.
    for (let k = 1; k < across.length; k++) {
      const turn = across[k - 1]!.n * across[k]!.b - across[k - 1]!.b * across[k]!.n;
      expect(turn).toBeGreaterThan(0);
    }
    // The first section is on top.
    expect(across[0]!.b).toBe(0);
    expect(across[0]!.n).toBeGreaterThan(0);
  });

  it.each(wrapCases)("$name: turns start on top and are one pitch apart", (c) => {
    const { g, result } = libraryWrap(c);
    const tops = topSections(g, result);
    const L = g.tyingZone.length_mm;
    const span = Math.abs(c.step.params.to - c.step.params.from) * L;
    const pitch = c.step.params.pitch_mm ?? (c.step.params.turns !== undefined ? (span - width) / c.step.params.turns : width);
    const turns = (span - width) / pitch;
    expect(tops[0]).toBe(0);
    expect(tops).toHaveLength(Math.floor(turns) + 1);
    const at = middles(result);
    for (let k = 1; k < tops.length; k++) {
      const gone = (placeOf(g, at[tops[k]!]!).station - placeOf(g, at[tops[k - 1]!]!).station) * L;
      expect(Math.abs(gone - Math.sign(c.step.params.to - c.step.params.from) * pitch)).toBeLessThan(EPS);
    }
  });

  it.each(wrapCases)("$name: u runs from 0 to 1 by the turns the thread has gone round, normals point out of it, and every triangle faces out", (c) => {
    const { g, result } = libraryWrap(c);
    const { positions, normals, u, indices, vertexCount, sectionCount, segmentCount } = result.geometry;
    expect(vertexCount).toBe(2 * sectionCount);
    expect(segmentCount).toBe(sectionCount - 1);
    expect(positions).toHaveLength(3 * vertexCount);
    expect(normals).toHaveLength(3 * vertexCount);
    expect(u).toHaveLength(vertexCount);
    expect(indices).toHaveLength(6 * segmentCount);
    expect(u[0]).toBe(0);
    expect(u[vertexCount - 1]).toBe(1);
    // u is the turns the thread has gone round by each section, over all its turns, and rises at every section.
    const round = turnsRoundAt(g, result);
    for (let k = 0; k < sectionCount; k++) {
      expect(u[2 * k]).toBe(u[2 * k + 1]);
      expect(Math.abs(u[2 * k]! * result.totalTurns - round[k]!)).toBeLessThan(0.01);
      if (k > 0) expect(u[2 * k]!).toBeGreaterThan(u[2 * k - 2]!);
    }
    for (let i = 0; i < vertexCount; i++) {
      const normal = vec(normals, i);
      expect(Math.abs(norm(normal) - 1)).toBeLessThan(1e-6);
      // Out of the surface: a step along the normal moves away from it.
      const p = vec(positions, i);
      const near = placeOf(g, p);
      const far = placeOf(g, [p[0] + 0.01 * normal[0], p[1] + 0.01 * normal[1], p[2] + 0.01 * normal[2]]);
      expect(Math.hypot(far.n, far.b)).toBeGreaterThan(Math.hypot(near.n, near.b));
    }
    for (let k = 0; k < segmentCount; k++) {
      expect(Array.from(indices.subarray(6 * k, 6 * k + 6))).toEqual([2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3]);
    }
    for (let k = 0; k < indices.length; k += 3) {
      const [a, b, d] = [indices[k]!, indices[k + 1]!, indices[k + 2]!];
      const face = cross(sub(vec(positions, b), vec(positions, a)), sub(vec(positions, d), vec(positions, a)));
      for (const v of [a, b, d]) expect(dot(face, vec(normals, v))).toBeGreaterThan(0);
    }
  });

  it.each(wrapCases)("$name: the surface after it is raised by one thickness where the thread lies, and nowhere else", (c) => {
    const { g, under, result } = libraryWrap(c);
    const { over } = result;
    const last = PROFILE_SAMPLES - 1;
    const lo = Math.floor(Math.min(c.step.params.from, c.step.params.to) * last);
    const hi = Math.ceil(Math.max(c.step.params.from, c.step.params.to) * last);
    expect(over.radii_mm).toHaveLength(PROFILE_SAMPLES);
    expect(over.cornerRadii_mm).toHaveLength(PROFILE_SAMPLES);
    for (let i = 0; i <= last; i++) {
      const raised = i >= lo && i <= hi;
      expect(over.radii_mm[i]).toBeCloseTo(under.radii_mm[i]! + (raised ? thickness : 0), 12);
      expect(over.cornerRadii_mm[i]).toBeCloseTo(under.cornerRadii_mm[i]! + (raised ? thickness : 0), 12);
    }
    // The raised surface holds every vertex of the thread, where it is.
    const { positions, vertexCount } = result.geometry;
    for (let i = 0; i < vertexCount; i++) {
      const { station, n, b } = placeOf(g, vec(positions, i));
      expect(toSurface(n, b, over, Math.max(0, Math.min(1, station)))).toBeLessThan(EPS);
    }
    // The step leaves the surface it was given as it was.
    expect(Array.from(under.radii_mm)).toEqual(Array.from(bareRadiusProfile(g).radii_mm));
    expect(Array.from(under.cornerRadii_mm)).toEqual(Array.from(bareRadiusProfile(g).cornerRadii_mm));
  });

  it("lies flat on all six of the hex tube's flats, one thickness above them, and turns round its corners", () => {
    const c = wrapCases.find(({ armature }) => armature.kind === "tube" && armature.crossSection === "hex")!;
    const { g, result } = libraryWrap(c);
    const corner = g.bareRadius_mm;
    const flat = corner * HEX_FLATS_PER_CORNERS;
    const { positions, normals, vertexCount } = result.geometry;
    const flats = new Set<number>();
    let onFlats = 0;
    for (let i = 0; i < vertexCount; i++) {
      const { n, b } = placeOf(g, vec(positions, i));
      const normal = directionOf(g, vec(normals, i));
      // On a flat, the point is the flat's distance plus the thickness out along the flat's normal.
      const out = n * normal.n + b * normal.b;
      if (Math.abs(out - (flat + thickness)) > EPS) continue;
      onFlats++;
      for (let k = 0; k < 6; k++) {
        const angle = (k * Math.PI) / 3;
        if (Math.abs(normal.n - Math.cos(angle)) < 1e-6 && Math.abs(normal.b - Math.sin(angle)) < 1e-6) flats.add(k);
      }
    }
    expect([...flats].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(onFlats).toBeGreaterThan(vertexCount / 2);
    // The very first section is the middle of the top flat: straight up, at the flat plus the thickness, to the last bit of a float.
    expect(positions[1]).toBe(Math.fround(flat + thickness));
    expect(positions[2]).toBe(0);
    // A round helix at the corners' radius would float about 0.2 mm above each flat.
    expect(corner - flat).toBeGreaterThan(0.2);
  });

});

describe("on the bare armature, worked out from the schema alone", () => {
  const [ptn, , rf, former] = wrapCases;
  const cases: readonly WrapCase[] = [
    // The thread base the Pheasant Tail Nymph had before its lead wire, from station 0.08.
    former!,
    rf!,
    // The Red Frances's thread step on a round tube instead of its hex one.
    { ...rf!, name: "red-frances-tube base on tube_plastic_3mm size 15mm", armature: plasticTube, size: "15mm" },
    // The nymph's thread base as it is now, from station 0.51, behind its lead.
    ptn!,
  ];

  it.each(cases)("$name: every vertex is one thickness out from the bare armature, its normal straight out of it, every triangle at most a quarter of it closer, and the edges reach from and to", (c) => {
    const { g, result } = libraryWrap(c);
    const { positions, normals, indices, vertexCount } = result.geometry;
    const across = Array.from({ length: vertexCount }, (_, i) => placeOf(g, vec(positions, i)));
    for (const { n, b } of across) expect(Math.abs(toBare(n, b, c.armature, c.size) - thickness)).toBeLessThan(EPS);
    // Straight out: from the nearest point of the bare hex tube's sharp hexagon, or from the axis of a round armature.
    const sharp = c.armature.kind === "tube" && c.armature.crossSection === "hex" ? armatureRadius_mm(c.armature, c.size) : 0;
    let worst = 0;
    across.forEach(({ n, b }, i) => {
      const [on, ob] = outwardAt(n, b, sharp);
      const normal = directionOf(g, vec(normals, i));
      worst = Math.max(worst, Math.hypot(normal.n - on, normal.b - ob));
    });
    expect(worst).toBeLessThan(NORMAL_EPS);
    for (let k = 0; k < indices.length; k += 3) {
      const corners = [indices[k]!, indices[k + 1]!, indices[k + 2]!].map((i) => across[i]!);
      const points = [
        ...corners.map((p, e) => ({ n: (p.n + corners[(e + 1) % 3]!.n) / 2, b: (p.b + corners[(e + 1) % 3]!.b) / 2 })),
        { n: (corners[0]!.n + corners[1]!.n + corners[2]!.n) / 3, b: (corners[0]!.b + corners[1]!.b + corners[2]!.b) / 3 },
      ];
      for (const { n, b } of points) {
        const d = toBare(n, b, c.armature, c.size);
        expect(d).toBeGreaterThanOrEqual(0.75 * thickness - EPS);
        expect(d).toBeLessThanOrEqual(thickness + EPS);
      }
    }
    const L = g.tyingZone.length_mm;
    const stations = across.map(({ station }) => station * L);
    expect(Math.abs(Math.min(...stations) - c.step.params.from * L)).toBeLessThan(EPS);
    expect(Math.abs(Math.max(...stations) - c.step.params.to * L)).toBeLessThan(EPS);
  });

  it.each(cases)("$name: no straight edge between two sections is longer than a step round the corners, nor moves along the axis by more than a sixth of the pitch", (c) => {
    const { g, result } = libraryWrap(c);
    const at = middles(result).map((p) => placeOf(g, p));
    const radius = armatureRadius_mm(c.armature, c.size) + thickness;
    const L = g.tyingZone.length_mm;
    const span = Math.abs(c.step.params.to - c.step.params.from) * L;
    const pitch = c.step.params.pitch_mm ?? (c.step.params.turns !== undefined ? (span - width) / c.step.params.turns : width);
    for (let k = 1; k < at.length; k++) {
      expect(Math.hypot(at[k]!.n - at[k - 1]!.n, at[k]!.b - at[k - 1]!.b)).toBeLessThanOrEqual(Math.sqrt(2 * thickness * radius) + EPS);
      expect(Math.abs(at[k]!.station - at[k - 1]!.station) * L).toBeLessThanOrEqual(pitch / 6 + EPS);
    }
  });

  it("makes as many cross-sections as recorded for the library's steps", () => {
    expect(cases.map((c) => libraryWrap(c).result.geometry.sectionCount)).toEqual(SECTION_COUNTS);
  });
});

/**
 * Recorded with the generator: how many cross-sections each wrap above has. A change here is a change in how the thread is cut.
 * The first three are as they were recorded. The fourth came with the lead wire (task 14), when the nymph's thread base moved
 * to start behind the lead: the same thread over a shorter span. It was 608 while that start was at station 0.55, and 663
 * from station 0.51, where the owner's written specification put it. It is 125 since that thread stops after 7 turns, as the
 * reference video has it.
 */
const SECTION_COUNTS = [1257, 1506, 2215, 125];

/** The sections of a wrap, split into its passes and the turns between them: a pass moves along the axis, a turn between passes does not. */
function passesOf(g: ArmatureGeometry, result: ThreadWrapResult): { passes: number[][]; between: number[][] } {
  const at = middles(result).map((p) => placeOf(g, p).station);
  const passes: number[][] = [[0]];
  const between: number[][] = [];
  for (let k = 1; k < at.length; k++) {
    const moving = at[k] !== at[k - 1];
    const lastPass = passes[passes.length - 1]!;
    const lastBetween = between[between.length - 1];
    if (moving) {
      if (lastBetween && lastBetween[lastBetween.length - 1] === k - 1) passes.push([k - 1, k]);
      else lastPass.push(k);
    } else if (lastBetween && lastBetween[lastBetween.length - 1] === k - 1) lastBetween.push(k);
    else between.push([k - 1, k]);
  }
  return { passes, between };
}

/** A profile like the bare one, with some samples changed. */
const changed = (profile: RadiusProfile, edit: (radii: Float64Array, corners: Float64Array) => void): RadiusProfile => {
  const radii_mm = Float64Array.from(profile.radii_mm);
  const cornerRadii_mm = Float64Array.from(profile.cornerRadii_mm);
  edit(radii_mm, cornerRadii_mm);
  return { radii_mm, cornerRadii_mm };
};
const bareOf = (armature: Armature, size: string): RadiusProfile => bareRadiusProfile(buildArmature(armature, size));

/**
 * What a wrap must be on any surface, measured with this file's own distances,
 * for `thread` (8/0 unless given) laid `pitch` apart (its width unless given):
 * - Every section of pass k lies at least k + 1 thicknesses out from every
 *   section of `under` across its width, and so does every section of the
 *   turn in place that rises from pass k onto pass k + 1.
 * - No point of a straight edge between two neighbouring sections lies more
 *   than a quarter of a thickness closer to `under`, across both sections'
 *   widths, than the lower of the two must be. Each edge is checked at
 *   fifteen points evenly along it.
 * - Every step goes round in the standard sense, so no two neighbouring
 *   sections are in the same place and the ribbon never folds back. A
 *   section's two vertices are a width apart along the axis and nowhere else,
 *   so this also makes every triangle's winding face away from the axis.
 * - Every triangle faces the way its vertices' normals do. Each normal is
 *   the normal of the shape its own cross-section rests on, so where the
 *   thread climbs onto a body far taller than the thread is wide, a triangle
 *   between the two can lean more than a right angle from one of them. With
 *   `steep` set, this is not checked for a triangle between two sections
 *   whose middles move further out from the axis than they move round it.
 * - Where all of `under` that a section of pass k could rest on is one and
 *   the same section, as far either side as that pass looks (wrap.ts,
 *   reach_mm) and a sample further, the section lies exactly k + 1
 *   thicknesses out from it, its normals straight out of it.
 * Returns how many sections that last check found.
 */
function expectLaidOn(
  g: ArmatureGeometry,
  result: ThreadWrapResult,
  under: RadiusProfile,
  {
    thread = { width, thickness },
    pitch = thread.width,
    steep = false,
  }: { readonly thread?: { readonly width: number; readonly thickness: number }; readonly pitch?: number; readonly steep?: boolean } = {},
): number {
  const { positions, normals, indices, sectionCount } = result.geometry;
  const last = under.radii_mm.length - 1;
  const across = Array.from({ length: 2 * sectionCount }, (_, v) => placeOf(g, vec(positions, v)));
  const within = (s: number): number => Math.max(0, Math.min(1, s));
  /** How far a point lies out from `under` at its nearest, from one station to another: at both and at every sample between. */
  const heightOver = (n: number, b: number, lo: number, hi: number): number => {
    let least = Math.min(toSurface(n, b, under, within(lo)), toSurface(n, b, under, within(hi)));
    for (let i = Math.ceil(lo * last); i <= Math.floor(hi * last); i++) least = Math.min(least, toSurface(n, b, under, i / last));
    return least;
  };
  const { passes, between } = passesOf(g, result);
  const required = new Float64Array(sectionCount);
  passes.forEach((pass, k) => pass.forEach((s) => (required[s] = Math.max(required[s]!, (k + 1) * thread.thickness))));
  between.forEach((turn, k) => turn.forEach((s) => (required[s] = Math.max(required[s]!, (k + 1) * thread.thickness))));
  let vertices = Infinity;
  let edges = Infinity;
  let sense = Infinity;
  for (let s = 0; s < sectionCount; s++) {
    const [front, rear] = [across[2 * s]!, across[2 * s + 1]!];
    for (const { n, b } of [front, rear]) vertices = Math.min(vertices, heightOver(n, b, front.station, rear.station) - required[s]!);
    if (s === 0) continue;
    const [lastFront, lastRear] = [across[2 * s - 2]!, across[2 * s - 1]!];
    const lo = Math.min(lastFront.station, front.station);
    const hi = Math.max(lastRear.station, rear.station);
    const floor = Math.min(required[s - 1]!, required[s]!) - thread.thickness / 4;
    // The two edges along the thread and the one across each pair of triangles.
    for (const [p, q] of [[lastFront, front], [lastRear, rear], [lastRear, front]] as const) {
      for (let j = 1; j < 16; j++) {
        const f = j / 16;
        edges = Math.min(edges, heightOver(p.n + (q.n - p.n) * f, p.b + (q.b - p.b) * f, lo, hi) - floor);
      }
    }
    sense = Math.min(sense, lastFront.n * front.b - lastFront.b * front.n);
  }
  expect(vertices).toBeGreaterThanOrEqual(-EPS);
  expect(edges).toBeGreaterThanOrEqual(-EPS);
  expect(sense).toBeGreaterThan(0);
  let facing = Infinity;
  let skipped = 0;
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, d] = [indices[k]!, indices[k + 1]!, indices[k + 2]!];
    if (steep) {
      // The segment's two sections, and how far their middles move out from the axis and round it.
      const s = Math.floor(k / 6);
      const [p, q] = [across[2 * s]!, across[2 * s + 2]!];
      const [rp, rq] = [Math.hypot(p.n, p.b), Math.hypot(q.n, q.b)];
      const round = Math.min(rp, rq) * Math.abs(Math.atan2(p.n * q.b - p.b * q.n, p.n * q.n + p.b * q.b));
      if (Math.abs(rq - rp) > round) {
        skipped++;
        continue;
      }
    }
    const face = cross(sub(vec(positions, b), vec(positions, a)), sub(vec(positions, d), vec(positions, a)));
    for (const v of [a, b, d]) facing = Math.min(facing, dot(face, vec(normals, v)));
  }
  expect(facing).toBeGreaterThan(0);
  if (steep) expect(skipped).toBeLessThan(indices.length / 3 / 50);
  const L = g.tyingZone.length_mm;
  let alike = 0;
  let height = 0;
  let pointing = 0;
  passes.forEach((pass, k) => {
    const reach = ((2 * k + 1) * thread.width) / 2 + pitch / 6;
    for (const s of pass) {
      const middle = (across[2 * s]!.station + across[2 * s + 1]!.station) / 2;
      const lo = Math.max(0, Math.floor((middle - reach / L) * last) - 1);
      const hi = Math.min(last, Math.ceil((middle + reach / L) * last) + 1);
      let same = true;
      for (let i = lo + 1; i <= hi; i++) if (under.radii_mm[i] !== under.radii_mm[lo] || under.cornerRadii_mm[i] !== under.cornerRadii_mm[lo]) same = false;
      if (!same) continue;
      alike++;
      const sharp = under.radii_mm[lo]! - under.cornerRadii_mm[lo]!;
      for (const v of [2 * s, 2 * s + 1]) {
        const { station, n, b } = across[v]!;
        height = Math.max(height, Math.abs(toSurface(n, b, under, within(station)) - (k + 1) * thread.thickness));
        const [on, ob] = outwardAt(n, b, sharp);
        const normal = directionOf(g, vec(normals, v));
        pointing = Math.max(pointing, Math.hypot(normal.n - on, normal.b - ob));
      }
    }
  });
  expect(height).toBeLessThan(EPS);
  expect(pointing).toBeLessThan(NORMAL_EPS);
  return alike;
}

/**
 * What the surface after a wrap must be: it holds every vertex of the thread
 * and fifteen points evenly along every edge, it is nowhere inside `under`,
 * at its corners or at its flats, and it is a new profile, leaving `under` as
 * it was.
 */
function expectOverHolds(g: ArmatureGeometry, result: ThreadWrapResult, under: RadiusProfile): void {
  const { over } = result;
  const { positions, indices } = result.geometry;
  let worst = -Infinity;
  const inside = (p: Vec3): void => {
    const { station, n, b } = placeOf(g, p);
    worst = Math.max(worst, toSurface(n, b, over, Math.max(0, Math.min(1, station))));
  };
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, d] = [vec(positions, indices[k]!), vec(positions, indices[k + 1]!), vec(positions, indices[k + 2]!)];
    for (const p of [a, b, d]) inside(p);
    for (const [p, q] of [[a, b], [a, d], [b, d]] as const) {
      for (let j = 1; j < 16; j++) inside([p[0] + ((q[0] - p[0]) * j) / 16, p[1] + ((q[1] - p[1]) * j) / 16, p[2] + ((q[2] - p[2]) * j) / 16]);
    }
  }
  expect(worst).toBeLessThan(EPS);
  expect(over.radii_mm).toHaveLength(under.radii_mm.length);
  for (let i = 0; i < under.radii_mm.length; i++) {
    const s = i / (under.radii_mm.length - 1);
    expect(over.radii_mm[i]!).toBeGreaterThanOrEqual(under.radii_mm[i]! - 1e-12);
    expect(flatAt(over, s)).toBeGreaterThanOrEqual(flatAt(under, s) - 1e-12);
    expect(over.cornerRadii_mm[i]!).toBeGreaterThanOrEqual(0);
    expect(over.cornerRadii_mm[i]!).toBeLessThanOrEqual(over.radii_mm[i]!);
  }
  expect(over.radii_mm).not.toBe(under.radii_mm);
  expect(over.cornerRadii_mm).not.toBe(under.cornerRadii_mm);
}

/**
 * The surface after a step, worked out here the slow way, sample by sample,
 * as raise() in wrap.ts describes it, and compared with the one the step gave:
 * - A sample the thread may cover, from the one at or before the lower of
 *   `from` and `to` to the one at or after the higher, looks either way as
 *   far as the outermost pass reaches: its half width, its pass's reach_mm
 *   in wrap.ts, and a segment's advance that its edges mix in. That is all
 *   the layers' widths and two sixths of a pitch, and a micrometre of the
 *   innermost sheet's perimeter in pitches more, the margin a pass's start or
 *   end may add. That perimeter is at least 2 pi thicknesses, and at most 2 pi
 *   times the widest sample there and a thickness: a rounded hexagon's
 *   perimeter is at most 2 pi times its corner radius. It looks a sample
 *   spacing further, but never past `from` or `to`.
 * - The thread lies all its layers out from the smallest rounded hexagon
 *   that holds every sample there and `under` read between samples at both
 *   ends.
 * - The sample becomes that, or, where that does not hold what the sample
 *   held, the smallest rounded hexagon that holds both.
 * - Every other sample is as it was, to the bit.
 * A wider look gives a surface as high or higher at its corners and at its
 * flats, so each sample lies between what the shortest and the longest look
 * give.
 */
function expectOverAsRaised(
  result: ThreadWrapResult,
  under: RadiusProfile,
  {
    from,
    to,
    layers,
    length_mm,
    pitch = width,
    thread = { width, thickness },
  }: {
    readonly from: number;
    readonly to: number;
    readonly layers: number;
    readonly length_mm: number;
    readonly pitch?: number;
    readonly thread?: { readonly width: number; readonly thickness: number };
  },
): void {
  const last = under.radii_mm.length - 1;
  const lowest = Math.min(from, to);
  const highest = Math.max(from, to);
  let widest = 0;
  for (let i = Math.floor(lowest * last); i <= Math.ceil(highest * last); i++) widest = Math.max(widest, under.radii_mm[i]!);
  const look = (layers * thread.width + 2 * (pitch / 6)) / length_mm + 1 / last;
  const shortest = look + (pitch * 1e-3) / (2 * Math.PI * (widest + thread.thickness)) / length_mm;
  const longest = look + (pitch * 1e-3) / (2 * Math.PI * thread.thickness) / length_mm;
  const sectionAt = (radius: number, corner: number) => ({ radius, corner, flat: (radius - corner) * H + corner });
  /** As far at its corners and at its flats as the farthest of some sections: with corners at R and flats at h, its sharp part is (R - h) / (1 - H). */
  const smallest = (sections: readonly { radius: number; flat: number }[]): { radius: number; corner: number } => {
    const radius = Math.max(...sections.map((section) => section.radius));
    const flat = Math.max(...sections.map((section) => section.flat));
    const sharp = Math.min(radius, Math.max(0, (radius - flat) / (1 - H)));
    return { radius, corner: radius - sharp };
  };
  let raised = 0;
  for (let i = 0; i <= last; i++) {
    if (i < Math.floor(lowest * last) || i > Math.ceil(highest * last)) {
      expect(result.over.radii_mm[i]).toBe(under.radii_mm[i]);
      expect(result.over.cornerRadii_mm[i]).toBe(under.cornerRadii_mm[i]);
      continue;
    }
    const station = i / last;
    const own = sectionAt(under.radii_mm[i]!, under.cornerRadii_mm[i]!);
    const [low, high] = [shortest, longest].map((look) => {
      const lo = Math.max(lowest, station - look);
      const hi = Math.min(highest, station + look);
      const seen = [sectionAt(profileRadiusAt(under, lo), cornerRadiusAt(under, lo)), sectionAt(profileRadiusAt(under, hi), cornerRadiusAt(under, hi))];
      for (let j = Math.ceil(lo * last); j <= Math.floor(hi * last); j++) seen.push(sectionAt(under.radii_mm[j]!, under.cornerRadii_mm[j]!));
      const rest = smallest(seen);
      const over = sectionAt(rest.radius + layers * thread.thickness, rest.corner + layers * thread.thickness);
      const after = own.radius <= over.radius && own.flat <= over.flat ? over : smallest([over, own]);
      return sectionAt(after.radius, after.corner);
    });
    const got = sectionAt(result.over.radii_mm[i]!, result.over.cornerRadii_mm[i]!);
    expect(got.radius).toBeGreaterThanOrEqual(low!.radius - 1e-12);
    expect(got.radius).toBeLessThanOrEqual(high!.radius + 1e-12);
    expect(got.flat).toBeGreaterThanOrEqual(low!.flat - 1e-12);
    expect(got.flat).toBeLessThanOrEqual(high!.flat + 1e-12);
    raised++;
  }
  expect(raised).toBeGreaterThan(0);
}

const directionKey = (g: ArmatureGeometry, result: ThreadWrapResult, k: number): string => {
  const { n, b } = directionOf(g, vec(result.geometry.normals, 2 * k));
  return `${Math.round(n * 1e5)},${Math.round(b * 1e5)}`;
};

describe("layers and travel", () => {
  const surfaces = [
    { name: "the nymph hook", armature: nymph as Armature, size: "14" },
    { name: "the hex tube", armature: hexTube as Armature, size: "10mm" },
    { name: "the round tube", armature: plasticTube as Armature, size: "15mm" },
  ];
  const layered = surfaces.flatMap((surface) =>
    [2, 3].flatMap((layers) =>
      [
        { from: 0.2, to: 0.8 },
        { from: 0.8, to: 0.2 },
      ].map((span) => ({ ...surface, layers, ...span, name: `${surface.name}, ${layers} layers from ${span.from} to ${span.to}` })),
    ),
  );

  it.each(layered)("$name: passes go back and forth, each one thickness above the one before, joined by one turn in place", ({ armature, size, layers, from, to }) => {
    const { g, under, result } = wrap({ from, to, layers }, armature, size);
    const L = g.tyingZone.length_mm;
    const { passes, between } = passesOf(g, result);
    expect(passes).toHaveLength(layers);
    expect(between).toHaveLength(layers - 1);
    const at = middles(result).map((p) => placeOf(g, p));
    const height = (k: number): number => toSurface(at[k]!.n, at[k]!.b, under, at[k]!.station);
    passes.forEach((pass, k) => {
      // Every section of pass k is k + 1 thicknesses out, and the pass travels from -> to, then to -> from, and so on.
      for (const s of pass) expect(Math.abs(height(s) - (k + 1) * thickness)).toBeLessThan(EPS);
      const direction = Math.sign(to - from) * (k % 2 === 0 ? 1 : -1);
      for (let i = 1; i < pass.length; i++) expect(Math.sign(at[pass[i]!]!.station - at[pass[i - 1]!]!.station)).toBe(direction);
      const [start, end] = k % 2 === 0 ? [from, to] : [to, from];
      expect(Math.abs(at[pass[0]!]!.station * L - (start * L + Math.sign(end - start) * width / 2))).toBeLessThan(EPS);
      expect(Math.abs(at[pass[pass.length - 1]!]!.station * L - (end * L - Math.sign(end - start) * width / 2))).toBeLessThan(EPS);
    });
    between.forEach((turn, k) => {
      // The turn in place rises from pass k to pass k + 1, never going back down, and goes once round.
      for (let i = 1; i < turn.length; i++) expect(height(turn[i]!)).toBeGreaterThanOrEqual(height(turn[i - 1]!) - EPS);
      expect(Math.abs(height(turn[0]!) - (k + 1) * thickness)).toBeLessThan(EPS);
      expect(Math.abs(height(turn[turn.length - 1]!) - (k + 2) * thickness)).toBeLessThan(EPS);
      expect(directionKey(g, result, turn[0]!)).toBe(directionKey(g, result, turn[turn.length - 1]!));
      // It rises as it goes round, not all at once: by the length gone round so far, over the length of the turn.
      const lengths = [0];
      for (let i = 1; i < turn.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(at[turn[i]!]!.n - at[turn[i - 1]!]!.n, at[turn[i]!]!.b - at[turn[i - 1]!]!.b));
      const round = lengths[lengths.length - 1]!;
      turn.forEach((s, i) => expect(Math.abs(height(s) - (k + 1 + lengths[i]! / round) * thickness)).toBeLessThan(0.03 * thickness));
    });
    // On the surface and off it, round in the standard sense, facing out, across the turns between passes too.
    expectLaidOn(g, result, under);
    // The surface after it is raised by all the layers.
    const lo = Math.floor(Math.min(from, to) * (PROFILE_SAMPLES - 1));
    expect(result.over.radii_mm[lo]).toBeCloseTo(under.radii_mm[lo]! + layers * thickness, 12);
    expect(result.over.cornerRadii_mm[lo]).toBeCloseTo(under.cornerRadii_mm[lo]! + layers * thickness, 12);
  });

  it.each(layered)("$name: every pass and every turn between them is cut at the same directions round the armature, so no turn pokes through the one above", ({ armature, size, layers, from, to }) => {
    const { g, result } = wrap({ from, to, layers }, armature, size);
    const { passes, between } = passesOf(g, result);
    const directions = (sections: number[]) => new Set(sections.map((k) => directionKey(g, result, k)));
    const all = directions(Array.from({ length: result.geometry.sectionCount }, (_, k) => k));
    // Each pass and each turn between passes goes at least once round, so each meets every direction of the grid.
    for (const sections of [...passes, ...between]) expect(directions(sections)).toEqual(all);
  });

  it("reads turns as the number of turns in each pass", () => {
    const { g, result } = wrap({ turns: 10.5 });
    const tops = topSections(g, result);
    expect(tops).toHaveLength(11);
    const at = middles(result);
    const L = g.tyingZone.length_mm;
    for (let k = 1; k < tops.length; k++) {
      const gone = (placeOf(g, at[tops[k]!]!).station - placeOf(g, at[tops[k - 1]!]!).station) * L;
      expect(gone).toBeCloseTo((0.8 * L - width) / 10.5, 5);
    }
  });

  it("lays touching turns edge to edge when the step gives neither pitch nor turns", () => {
    const { g, result } = wrap({});
    const tops = topSections(g, result);
    const { positions } = result.geometry;
    for (let k = 1; k < tops.length; k++) {
      // The front edge of each turn is where the rear edge of the turn before it is.
      const rear = placeOf(g, vec(positions, 2 * tops[k - 1]! + 1)).station;
      const front = placeOf(g, vec(positions, 2 * tops[k]!)).station;
      expect(Math.abs((front - rear) * g.tyingZone.length_mm)).toBeLessThan(EPS);
    }
  });

  it("ends each pass where the turns run out, and starts the next there", () => {
    // 2.5 turns: the first pass ends half way round, under the armature, and the second starts there after its turn in place.
    const { g, result } = wrap({ from: 0.1, to: 0.1 + (width + 2.5 * width) / 11.5, layers: 2 });
    const { passes, between } = passesOf(g, result);
    const end = passes[0]![passes[0]!.length - 1]!;
    expect(directionOf(g, vec(result.geometry.normals, 2 * end)).n).toBeCloseTo(-1, 6);
    expect(between[0]![0]).toBe(end);
    expect(passes[1]![0]).toBe(between[0]![between[0]!.length - 1]);
  });
});

/** A profile made from a radius and a corner radius at each station. */
function profileOf(radius: (station: number) => number, corner: (station: number) => number): RadiusProfile {
  const last = PROFILE_SAMPLES - 1;
  return {
    radii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => radius(i / last)),
    cornerRadii_mm: Float64Array.from({ length: PROFILE_SAMPLES }, (_, i) => corner(i / last)),
  };
}

/** Distance from the axis to a profile's flats at a station. */
const flatAt = (profile: RadiusProfile, station: number): number => {
  const radius = profileRadiusAt(profile, station);
  const corner = cornerRadiusAt(profile, station);
  return (radius - corner) * H + corner;
};

/** How far a point lies outside the convex hull of some points in a plane; negative inside. */
function outsideHull(x: number, y: number, points: [number, number][]): number {
  const sorted = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o: [number, number], a: [number, number], b: [number, number]): number =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  // Counter-clockwise: inside is to the left of every edge.
  let worst = -Infinity;
  let outside = false;
  let nearest = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const length = Math.hypot(ex, ey);
    const signed = -turn(a, b, [x, y]) / length;
    if (signed > 0) outside = true;
    worst = Math.max(worst, signed);
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (length * length)));
    nearest = Math.min(nearest, Math.hypot(x - a[0] - t * ex, y - a[1] - t * ey));
  }
  return outside ? nearest : worst;
}

describe("on a surface that is not the same all along", () => {
  const uneven = [
    {
      name: "a round tube with a step up half way",
      armature: plasticTube as Armature,
      size: "15mm",
      under: profileOf((s) => (s < 0.5 ? 1.5 : 1.66), (s) => (s < 0.5 ? 1.5 : 1.66)),
    },
    {
      name: "a hook with a bead-like rise half way",
      armature: nymph as Armature,
      size: "14",
      under: profileOf((s) => (s < 0.5 ? 0.24 : 1.5), (s) => (s < 0.5 ? 0.24 : 1.5)),
    },
    {
      name: "a hex tube with a round collar in the middle",
      armature: hexTube as Armature,
      size: "10mm",
      under: profileOf(() => 1.5, (s) => (s > 0.4 && s < 0.6 ? 1.5 : 0)),
    },
    {
      name: "a hex tube with a wider sharp hex on its front half and a round body on its rear half",
      armature: hexTube as Armature,
      size: "10mm",
      under: profileOf((s) => (s < 0.5 ? 1.6 : 1.5), (s) => (s < 0.5 ? 0 : 1.5)),
    },
    {
      name: "a hook with a gentle taper",
      armature: nymph as Armature,
      size: "14",
      under: profileOf((s) => 0.24 + 0.3 * s, (s) => 0.24 + 0.3 * s),
    },
    // Ridges narrower than what one cross-section rests on, so the samples inside it, not only its ends, decide what it rests on.
    {
      name: "a hook with a round ridge one sample wide",
      armature: nymph as Armature,
      size: "14",
      under: changed(bareOf(nymph, "14"), (radii, corners) => {
        radii[128] = corners[128] = 0.44;
      }),
    },
    {
      name: "a hex tube with a round ridge two samples wide",
      armature: hexTube as Armature,
      size: "10mm",
      under: changed(bareOf(hexTube, "10mm"), (radii, corners) => {
        for (const i of [127, 128]) radii[i] = corners[i] = 1.6;
      }),
    },
    // A rounded hex beside a round body: where the thread rests on the rounded hex, the step's places round the armature
    // are far apart across its corners, so cross-sections are added there.
    {
      name: "a hex tube with a round body on its front half and a rounded hex on its rear half",
      armature: hexTube as Armature,
      size: "10mm",
      under: profileOf((s) => (s < 0.5 ? 1.9 : 2.0), (s) => (s < 0.5 ? 1.9 : 0.3)),
    },
    {
      name: "a hex tube with a rounded hex on its front half and a round body on its rear half",
      armature: hexTube as Armature,
      size: "10mm",
      under: profileOf((s) => (s < 0.5 ? 2.0 : 1.9), (s) => (s < 0.5 ? 0.3 : 1.9)),
    },
    // Two layers of thread already on the hex, beside a round body that is wider than their flats and narrower than their corners.
    {
      name: "a hex tube with two layers of thread on its front half and a round body on its rear half",
      armature: hexTube as Armature,
      size: "10mm",
      under: profileOf((s) => (s < 0.5 ? 1.5 + 2 * thickness : 1.53), (s) => (s < 0.5 ? 2 * thickness : 1.53)),
    },
    {
      name: "a hex tube with a sharp hex ridge one sample wide",
      armature: hexTube as Armature,
      size: "10mm",
      under: changed(bareOf(hexTube, "10mm"), (radii) => {
        radii[128] = 1.7;
      }),
    },
    // Round ridges inside a layer of thread on the hex: lower than the thread at its corners, higher at its flats. What a
    // cross-section rests on over one takes its corners from the thread and its flats from the ridge.
    {
      name: "a hex tube under a layer of thread with a round ridge one sample wide",
      armature: hexTube as Armature,
      size: "10mm",
      under: changed(profileOf(() => 1.5 + thickness, () => thickness), (radii, corners) => {
        radii[128] = corners[128] = 1.51;
      }),
    },
    {
      name: "a hex tube under two layers of thread with a round band two samples wide",
      armature: hexTube as Armature,
      size: "10mm",
      under: changed(profileOf(() => 1.5 + 2 * thickness, () => 2 * thickness), (radii, corners) => {
        for (const i of [127, 128]) radii[i] = corners[i] = 1.5 + thickness;
      }),
    },
  ];
  const cases = uneven.flatMap((surface) => [1, 2, 3].map((layers) => ({ ...surface, layers, name: `${surface.name}, ${layers} layer${layers > 1 ? "s" : ""}` })));

  it.each(cases)("$name: no pass and no edge sinks into what is under it, it goes round in the standard sense, and each pass lies outside the one before", ({ name, armature, size, under, layers }) => {
    const { g, result } = wrap({ from: 0.1, to: 0.9, layers }, armature, size, under);
    const L = g.tyingZone.length_mm;
    const { passes } = passesOf(g, result);
    // Away from where it changes, the surface is the same for a while, and the thread lies exactly on it there.
    const alike = expectLaidOn(g, result, under);
    if (name.startsWith("a hook with a gentle taper")) expect(alike).toBe(0);
    else expect(alike).toBeGreaterThan(result.geometry.sectionCount / 4);
    // Pass k lies outside pass k - 1: every section of pass k is at least a thickness outside the convex hull of the
    // sections of pass k - 1 that lie within a width of it along the axis. (Comparing sections at the same place round
    // the armature would not do: on shapes with flats of different lengths, the same place is not the same direction.)
    const places = middles(result).map((p) => placeOf(g, p));
    for (let k = 1; k < passes.length; k++) {
      const lower = passes[k - 1]!.map((q) => places[q]!).sort((p, q) => p.station - q.station);
      let compared = 0;
      for (const s of passes[k]!) {
        const p = places[s]!;
        const near = lower.filter((q) => Math.abs(q.station - p.station) * L <= width).map((q): [number, number] => [q.n, q.b]);
        if (near.length < 3) continue;
        expect(outsideHull(p.n, p.b, near)).toBeGreaterThanOrEqual(thickness - EPS);
        compared++;
      }
      expect(compared).toBeGreaterThan(passes[k]!.length / 2);
    }
  });

  it.each(cases)("$name: the surface after it holds every part of the thread and all of under, and is no higher than it must be", ({ name, armature, size, under, layers }) => {
    const { g, result } = wrap({ from: 0.1, to: 0.9, layers }, armature, size, under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.1, to: 0.9, layers, length_mm: g.tyingZone.length_mm });
    // Where all of under that a sample looks at is one and the same section (wrap.ts, raise), the surface after the step
    // there is that section and all the layers, no more.
    const last = PROFILE_SAMPLES - 1;
    const look = Math.ceil(((layers * width + (2 * width) / 6 + (width * 1e-3) / (2 * Math.PI * thickness)) / g.tyingZone.length_mm) * last) + 1;
    let exact = 0;
    for (let i = Math.ceil(0.1 * last); i <= Math.floor(0.9 * last); i++) {
      let same = true;
      for (let j = Math.max(0, i - look); j <= Math.min(last, i + look); j++) if (under.radii_mm[j] !== under.radii_mm[i] || under.cornerRadii_mm[j] !== under.cornerRadii_mm[i]) same = false;
      if (!same) continue;
      exact++;
      expect(result.over.radii_mm[i]).toBeCloseTo(under.radii_mm[i]! + layers * thickness, 12);
      expect(result.over.cornerRadii_mm[i]).toBeCloseTo(under.cornerRadii_mm[i]! + layers * thickness, 12);
    }
    if (!name.startsWith("a hook with a gentle taper")) expect(exact).toBeGreaterThan(0);
  });

  it("rests where a sharp hex meets a round body on the smallest rounded hexagon that holds both", () => {
    // Front of the join: a sharp hex reaching 1.6 mm at its corners and 1.386 mm at its flats. Rear: a round body of 1.5 mm.
    // The shape that holds both reaches 1.6 mm at its corners and 1.5 mm at its flats, so its corners are rounded.
    const under = profileOf((s) => (s < 0.5 ? 1.6 : 1.5), (s) => (s < 0.5 ? 0 : 1.5));
    // The first section's window spans samples 125 to 128, across the join between samples 127 and 128.
    const { g, result } = wrap({ from: 0.49, to: 0.53 }, hexTube, "10mm", under);
    const first = placeOf(g, middles(result)[0]!);
    expect(first.station * 255).toBeLessThan(127.5);
    // The first section is on top, over the middle of a flat: a thickness out from the body's 1.5 mm, not the hex's flat.
    expect(first.n).toBeCloseTo(1.5 + thickness, 6);
    expect(first.b).toBe(0);
    // Every section whose window spans the join rests a thickness out from that rounded hexagon.
    const sharp = (1.6 - 1.5) / (1 - H);
    const round = 1.6 - sharp;
    const L = g.tyingZone.length_mm;
    const reach = width / 2 + width / 6;
    let checked = 0;
    middles(result).forEach((m, k) => {
      const x = placeOf(g, m).station * L;
      if (x - reach > (127 / 255) * L || x + reach < (128 / 255) * L) return;
      for (const v of [2 * k, 2 * k + 1]) {
        const { n, b } = placeOf(g, vec(result.geometry.positions, v));
        expect(toSharpHexagon(n, b, sharp) - round).toBeCloseTo(thickness, 5);
        // Its normal points straight out of that shape.
        const [on, ob] = outwardAt(n, b, sharp);
        const normal = directionOf(g, vec(result.geometry.normals, v));
        expect(Math.hypot(normal.n - on, normal.b - ob)).toBeLessThan(NORMAL_EPS);
      }
      checked++;
    });
    expect(checked).toBeGreaterThan(10);
  });

  it("adds cross-sections across the end of a pass, where the turn in place starts on a rounded hex's corner", () => {
    // 30.08 turns a pass ends on a corner of the rounded hex, where the step's places are far apart: the edges into the
    // turn in place and out of it would dip about 0.39 thicknesses, so cross-sections are added across both ends of it.
    const under = profileOf((s) => (s < 0.5 ? 1.9 : 2.0), (s) => (s < 0.5 ? 1.9 : 0.3));
    const { g, result } = wrap({ from: 0.1, to: 0.9, layers: 2, turns: 30.08 }, hexTube, "10mm", under);
    expectLaidOn(g, result, under, { pitch: (0.8 * g.tyingZone.length_mm - width) / 30.08 });
    const { passes, between } = passesOf(g, result);
    expect(passes).toHaveLength(2);
    expect(between).toHaveLength(1);
    const at = middles(result).map((p) => placeOf(g, p));
    const turn = between[0]!;
    // The turn in place stays at the end of the pass, rises steadily from one pass to the next, and goes once round.
    for (const s of turn) expect(at[s]!.station).toBe(at[turn[0]!]!.station);
    const height = (s: number): number => toSurface(at[s]!.n, at[s]!.b, under, at[s]!.station);
    for (let i = 1; i < turn.length; i++) expect(height(turn[i]!)).toBeGreaterThanOrEqual(height(turn[i - 1]!) - EPS);
    expect(height(turn[turn.length - 1]!)).toBeCloseTo(2 * thickness, 5);
    let swept = 0;
    for (let i = 1; i < turn.length; i++) swept += Math.atan2(at[turn[i - 1]!]!.n * at[turn[i]!]!.b - at[turn[i - 1]!]!.b * at[turn[i]!]!.n, at[turn[i - 1]!]!.n * at[turn[i]!]!.n + at[turn[i - 1]!]!.b * at[turn[i]!]!.b);
    // Once round: it ends where it started, on the next pass's sheet, which puts the same place a hair further round.
    expect(Math.abs(swept - 2 * Math.PI)).toBeLessThan(1e-3);
  });
});

describe("rests only on what lies between from and to", () => {
  // A bead-like rise up to station 0.07, with the thread from 0.08; and one from 0.93 to the rear, with the thread from 0.92 toward the eye.
  const bare = bareOf(nymph, "14");
  const last = PROFILE_SAMPLES - 1;
  const sides = [
    { name: "a rise just before from", from: 0.08, to: 0.9, rise: (i: number) => i / last < 0.07 },
    { name: "a rise just behind from, the thread laid toward the eye", from: 0.92, to: 0.2, rise: (i: number) => i / last > 0.93 },
  ];
  const cases = sides.flatMap((side) => [1, 2].map((layers) => ({ ...side, layers, name: `${side.name}, ${layers} layer${layers > 1 ? "s" : ""}` })));

  it.each(cases)("$name: lifts no part of the thread, nor the surface after it", ({ from, to, rise, layers }) => {
    const under = changed(bare, (radii, corners) => {
      for (let i = 0; i <= last; i++) if (rise(i)) radii[i] = corners[i] = 1.5;
    });
    const { g, result } = wrap({ from, to, layers }, nymph, "14", under);
    const at = middles(result).map((p) => placeOf(g, p));
    const { passes } = passesOf(g, result);
    passes.forEach((pass, k) => {
      for (const s of pass) expect(Math.abs(toSurface(at[s]!.n, at[s]!.b, bare, at[s]!.station) - (k + 1) * thickness)).toBeLessThan(EPS);
    });
    expectLaidOn(g, result, under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from, to, layers, length_mm: g.tyingZone.length_mm });
    // The thread is the one it would be on the bare hook, to the last bit.
    const plain = wrap({ from, to, layers }, nymph, "14", bare).result.geometry;
    for (const key of ["positions", "normals", "u", "indices"] as const) expect(Buffer.from(result.geometry[key].buffer).equals(Buffer.from(plain[key].buffer))).toBe(true);
    // The surface after it: the bare hook and all the layers wherever the thread may lie, the rise as it was.
    const lo = Math.floor(Math.min(from, to) * last);
    const hi = Math.ceil(Math.max(from, to) * last);
    for (let i = 0; i <= last; i++) {
      if (rise(i)) expect(result.over.radii_mm[i]).toBe(1.5);
      else if (i >= lo && i <= hi) expect(result.over.radii_mm[i]).toBeCloseTo(bare.radii_mm[i]! + layers * thickness, 12);
      else expect(result.over.radii_mm[i]).toBe(bare.radii_mm[i]);
    }
  });
});

describe("keeps what the thread does not cover", () => {
  it("keeps a rise at the sample just outside from, though the surface after the step is raised there", () => {
    // From 0.08 is 20.4 samples in: sample 20 lies outside the span, and the surface after the step is raised over it,
    // as the profile between it and sample 21 holds thread. A rise at sample 20 stays as it was, not lowered to the thread.
    const under = changed(bareOf(nymph, "14"), (radii, corners) => {
      radii[20] = corners[20] = 1.5;
    });
    const { g, result } = wrap({ from: 0.08, to: 0.9 }, nymph, "14", under);
    expectLaidOn(g, result, under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.08, to: 0.9, layers: 1, length_mm: g.tyingZone.length_mm });
    expect(result.over.radii_mm[20]).toBe(1.5);
    expect(result.over.cornerRadii_mm[20]).toBe(1.5);
  });

  it("keeps a sharp rise at the sample just outside from as it was, to the bit", () => {
    // The rise reaches further than the thread there both at its corners and at its flats, so it stays exactly as it was.
    const under = changed(bareOf(nymph, "14"), (radii, corners) => {
      radii[20] = 1.5;
      corners[20] = 0;
    });
    const { g, result } = wrap({ from: 0.08, to: 0.9 }, nymph, "14", under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.08, to: 0.9, layers: 1, length_mm: g.tyingZone.length_mm });
    expect(result.over.radii_mm[20]).toBe(1.5);
    expect(result.over.cornerRadii_mm[20]).toBe(0);
  });

  it("joins a sharp ridge at the sample just outside from and the thread beside it into the smallest shape that holds both", () => {
    // The thread rests on the hook read between samples 20 and 21 at from, part of the way up the ridge. The ridge's
    // corners reach further than the thread's, and the thread's flats further than the ridge's: neither holds the other.
    const ridge = 0.34;
    const under = changed(bareOf(nymph, "14"), (radii, corners) => {
      radii[20] = ridge;
      corners[20] = 0;
    });
    const { g, result } = wrap({ from: 0.08, to: 0.9 }, nymph, "14", under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.08, to: 0.9, layers: 1, length_mm: g.tyingZone.length_mm });
    const thread = profileRadiusAt(under, 0.08) + thickness;
    const threadFlat = flatAt(under, 0.08) + thickness;
    expect(thread).toBeLessThan(ridge);
    expect(threadFlat).toBeGreaterThan(ridge * H);
    expect(result.over.radii_mm[20]).toBe(ridge);
    expect(flatAt(result.over, 20 / (PROFILE_SAMPLES - 1))).toBeCloseTo(threadFlat, 12);
  });

  it("joins a round ridge at the sample just outside from and the thread beside it the other way round", () => {
    // On the bare hex tube the thread beside the ridge rests part of the way up it. Its corners reach further than the
    // ridge's and its flats less far, so the surface after it takes its corners from the thread and its flats from the ridge.
    const ridge = 1.52;
    const under = changed(bareOf(hexTube, "10mm"), (radii, corners) => {
      radii[20] = corners[20] = ridge;
    });
    const { g, result } = wrap({ from: 0.08, to: 0.9 }, hexTube, "10mm", under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.08, to: 0.9, layers: 1, length_mm: g.tyingZone.length_mm });
    const thread = profileRadiusAt(under, 0.08) + thickness;
    const threadFlat = flatAt(under, 0.08) + thickness;
    expect(thread).toBeGreaterThan(ridge);
    expect(threadFlat).toBeLessThan(ridge);
    expect(result.over.radii_mm[20]).toBeCloseTo(thread, 12);
    expect(flatAt(result.over, 20 / (PROFILE_SAMPLES - 1))).toBeCloseTo(ridge, 12);
  });
});

describe("on a surface with ridges one sample wide at both ends of the tying zone and in the middle", () => {
  const ridged = (armature: Armature, size: string, edit: (radii: Float64Array, corners: Float64Array, i: number) => void): RadiusProfile =>
    changed(bareOf(armature, size), (radii, corners) => {
      for (const i of [0, 128, PROFILE_SAMPLES - 1]) edit(radii, corners, i);
    });
  const surfaces = [
    {
      name: "the nymph hook",
      armature: nymph as Armature,
      size: "14",
      under: ridged(nymph, "14", (radii, corners, i) => {
        radii[i] = corners[i] = radii[i]! + 0.2;
      }),
    },
    {
      name: "the hex tube",
      armature: hexTube as Armature,
      size: "10mm",
      under: ridged(hexTube, "10mm", (radii, _, i) => {
        radii[i] = radii[i]! + 0.2;
      }),
    },
  ];
  const cases = surfaces.flatMap((surface) =>
    [
      { from: 0, to: 1 },
      { from: 1, to: 0 },
    ].flatMap((span) => [1, 2].map((layers) => ({ ...surface, ...span, layers, name: `${surface.name}, from ${span.from} to ${span.to}, ${layers} layer${layers > 1 ? "s" : ""}` }))),
  );

  it.each(cases)("$name: no part of the thread sinks into a ridge, and the surface after it holds them all", ({ armature, size, under, from, to, layers }) => {
    const { g, result } = wrap({ from, to, layers }, armature, size, under);
    expectLaidOn(g, result, under);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from, to, layers, length_mm: g.tyingZone.length_mm });
  });
});

describe("on a surface that steps, with turns far apart or a thread far wider than 8/0", () => {
  // A round body on the bare hook. A straight edge between a cross-section that rests on the body's end and the next one,
  // a segment's advance further on, that rests on the hook, lies over the hook a little beyond where the next one rests.
  const bodies = [0.6, 1.0].map((radius) => ({
    radius,
    under: changed(bareOf(nymph, "14"), (radii, corners) => {
      for (let i = 0; i < PROFILE_SAMPLES; i++) {
        const s = i / (PROFILE_SAMPLES - 1);
        if (s > 0.3 && s < 0.7) radii[i] = corners[i] = radius;
      }
    }),
  }));
  const pitched = bodies.flatMap(({ radius, under }) =>
    [2.4, 3.0].flatMap((pitch) =>
      [
        { from: 0.1, to: 0.9 },
        { from: 0.9, to: 0.1 },
      ].flatMap((span) => [1, 4].map((layers) => ({ under, pitch, layers, ...span, name: `a body ${radius} mm out, pitch ${pitch} mm, from ${span.from} to ${span.to}, ${layers} layer${layers > 1 ? "s" : ""}` }))),
    ),
  );

  it.each(pitched)("$name: the surface after it holds every part of the thread", ({ under, pitch, layers, from, to }) => {
    const { g, result } = wrap({ from, to, layers, pitch_mm: pitch }, nymph, "14", under);
    expectLaidOn(g, result, under, { pitch });
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from, to, layers, length_mm: g.tyingZone.length_mm, pitch });
  });

  it.each(bodies)("a body $radius mm out under flat floss 1.5 mm wide, its turns touching: the surface after it holds every part of the floss", ({ under }) => {
    const floss = { width: 1.5, thickness: 0.1 };
    for (const layers of [1, 2]) {
      const { g, result } = wrap({ material: "floss", layers }, nymph, "14", under, withThread("floss", floss.width, floss.thickness));
      expectOverHolds(g, result, under);
      expectOverAsRaised(result, under, { from: 0.1, to: 0.9, layers, length_mm: g.tyingZone.length_mm, pitch: floss.width, thread: floss });
    }
  });
});

/** The materials library with one more thread in it. */
const withThread = (id: string, flatWidth_mm: number, thickness_mm: number): MaterialLibrary => ({
  ...materials,
  [id]: { ...materials.thread_8_0_black!, flatWidth_mm, thickness_mm } as MaterialLibrary[string],
});
const refusal = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("expected a refusal, but the wrap was built");
};
describe("on a surface whose flats are all but gone", () => {
  // A hex tube's section rounded until its flats are shorter than the thread could ever show. Cutting the step's own
  // shape would crowd two places at each end of every flat, a hair apart: slivers, and triangles with no area.
  const nearlyRound = [1e-12, 1e-9, 1e-6, 1e-4, 1e-3].map((short) => ({
    name: `corners rounded to ${short} mm short of round`,
    under: profileOf(() => 1.6, () => 1.6 - short),
    to: 0.9,
  }));
  const taper = [0.999, 0.9999, 0.99999].map((to) => ({
    name: `a hex rounding off toward the rear, the thread to ${to}`,
    under: profileOf(() => 1.5, (s) => 1.5 * s),
    to,
  }));
  const cases = [...nearlyRound, ...taper].flatMap((surface) => [1, 2].map((layers) => ({ ...surface, layers, name: `${surface.name}, ${layers} layer${layers > 1 ? "s" : ""}` })));

  it.each(cases)("$name: no two cross-sections crowd together, and every triangle has room", ({ under, to, layers }) => {
    const { g, result } = wrap({ from: 0.1, to, layers }, hexTube, "10mm", under);
    const alike = expectLaidOn(g, result, under);
    if (to === 0.9) expect(alike).toBeGreaterThan(result.geometry.sectionCount / 2);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.1, to, layers, length_mm: g.tyingZone.length_mm });
    const { positions, indices, u, sectionCount } = result.geometry;
    const at = middles(result);
    let closest = Infinity;
    for (let k = 1; k < sectionCount; k++) closest = Math.min(closest, Math.hypot(...sub(at[k]!, at[k - 1]!)));
    // No closer than a micrometre, the closest a pass's end may come to a place: every cross-section here rests on a shape
    // about as wide as the step's, so the step's places keep their spacing on it.
    expect(closest).toBeGreaterThan(0.9e-3);
    let smallest = Infinity;
    for (let k = 0; k < indices.length; k += 3) {
      const [a, b, d] = [vec(positions, indices[k]!), vec(positions, indices[k + 1]!), vec(positions, indices[k + 2]!)];
      smallest = Math.min(smallest, Math.hypot(...cross(sub(b, a), sub(d, a))) / 2);
    }
    expect(smallest).toBeGreaterThan(1e-6);
    for (let k = 1; k < sectionCount; k++) expect(u[2 * k]!).toBeGreaterThan(u[2 * k - 2]!);
  });

  it("cuts a turn where the flats are all but gone as it cuts one round a circle", () => {
    const round = wrap({}, hexTube, "10mm", profileOf(() => 1.6, () => 1.6)).result.geometry;
    for (const short of [1e-9, 1e-4]) {
      expect(wrap({}, hexTube, "10mm", profileOf(() => 1.6, () => 1.6 - short)).result.geometry.sectionCount).toBe(round.sectionCount);
    }
    // Flats two micrometres long are long enough to keep: their ends are a micrometre from the middle of the top flat.
    expect(wrap({}, hexTube, "10mm", profileOf(() => 1.6, () => 1.6 - 2e-3)).result.geometry.sectionCount).toBeGreaterThan(round.sectionCount);
  });

  it.each([1, 2].flatMap((layers) => [1e-4, 1.5e-3].map((short) => ({ layers, short }))))(
    "cuts a turn where the flats are all but gone on the circle through its corners, just past a step count there, flats $short mm, $layers layer(s)",
    ({ layers, short }) => {
      // The radius at which a corner of the outermost sheet's circle through the corners is cut into just over 6 steps
      // (wrap.ts, gridOf), so into 7. A circle a hair smaller, such as the one the body's corners are rounded on, would be
      // cut into 6, and the thread cast from it would have other cross-sections: fewer, or more where its edges are halved.
      const outer = 2 * thickness * ((6 + 1e-4) / (Math.PI / 3)) ** 2;
      const radius = outer - layers * thickness;
      const round = wrap({ layers }, nymph, "14", profileOf(() => radius, () => radius)).result;
      const { g, result } = wrap({ layers }, nymph, "14", profileOf(() => radius, () => radius - short));
      expect(result.geometry.sectionCount).toBe(round.geometry.sectionCount);
      // Each cross-section is cast onto the body along the direction of its place on that circle.
      const angle = (p: Vec3): number => {
        const { n, b } = placeOf(g, p);
        return Math.atan2(b, n);
      };
      const onCircle = middles(round);
      let worst = 0;
      middles(result).forEach((p, k) => {
        const d = Math.abs(angle(p) - angle(onCircle[k]!));
        worst = Math.max(worst, Math.min(d, 2 * Math.PI - d));
      });
      expect(worst).toBeLessThan(1e-6);
    },
  );

  it.each([
    {
      name: "given by its two ends alone, so no sample lies between from and to",
      body: (flats: number): RadiusProfile => ({ radii_mm: Float64Array.of(1.6, 1.6), cornerRadii_mm: Float64Array.of(1.6 - flats, 1.6 - flats) }),
    },
    {
      name: "in the middle of the tube",
      body: (flats: number): RadiusProfile => profileOf((s) => (s > 0.4 && s < 0.6 ? 1.6 : 1.5), (s) => (s > 0.4 && s < 0.6 ? 1.6 - flats : 0)),
    },
    {
      name: "between sharp parts of the same radius in front of it and behind it",
      body: (flats: number): RadiusProfile => profileOf((s) => (s > 0.3 && s < 0.7 ? 1.6 : 1.5), (s) => (s > 0.45 && s < 0.55 ? 1.6 - flats : 0)),
    },
  ])("keeps flats two micrometres long on a body $name: the step is cut as a hexagon, not as a circle", ({ body }) => {
    // Where one section of `under` reaches farthest both at its corners and at its flats, the step's shape is that section
    // as it is (wrap.ts, hull). Worked back from how far its corners and flats reach, its flats would come out a hair under
    // two micrometres, and the step would be cut as a circle.
    const round = wrap({}, hexTube, "10mm", body(0)).result.geometry.sectionCount;
    expect(wrap({}, hexTube, "10mm", body(2e-3)).result.geometry.sectionCount).toBeGreaterThan(round);
  });

  it.each([3, 4].flatMap((pieces) => [1.5e-3, 1.999e-3].flatMap((flats) => [1, 2].map((layers) => ({ pieces, flats, layers })))))(
    "a near-round body cut as a circle where its steps are as long as they may be, $pieces to a corner, flats $flats mm, $layers layer(s): no edge comes closer to it than it may",
    ({ pieces, flats, layers }) => {
      // The radius at which a corner of the outermost sheet's circle is cut into just under `pieces` steps, each as long as a
      // quarter of a thickness allows (wrap.ts, gridOf). Cast onto the body, whose corners turn about a point off the axis,
      // an edge between two of them would come a hair more than that quarter closer to it, so such edges are halved.
      const outer = 2 * thickness * ((pieces - 1e-5) / (Math.PI / 3)) ** 2;
      const radius = outer - layers * thickness;
      const under = profileOf(() => radius, () => radius - flats);
      const { g, result } = wrap({ layers }, nymph, "14", under);
      expectLaidOn(g, result, under);
      expectOverHolds(g, result, under);
    },
  );

  it.each([
    { layers: 1, f: 0.5 },
    { layers: 1, f: 0.99 },
    { layers: 2, f: 0.5 },
    { layers: 2, f: 0.99 },
  ])(
    "a round body where the steps are as long as they may be, a pass's start or end $f of a margin from a place, $layers layer(s): no edge comes closer to it than it may",
    ({ layers, f }) => {
      // A pass's start or end within MIN_STEP_MM of a place takes that place (wrap.ts, walk), so the segment beside it spans
      // a whole step of the grid and up to that margin more. Where each step is as long as a quarter of a thickness allows,
      // three to a corner, its edge would come a hair closer than that, so such edges are halved too. 20 + 1/18 turns end a
      // pass at a place; one layer ends just past it, and with two the second pass starts just short of one.
      const outer = 2 * thickness * ((3 - 1e-5) / (Math.PI / 3)) ** 2;
      const radius = outer - layers * thickness;
      const margin = 1e-3 / (2 * Math.PI * outer);
      const turns = 20 + 1 / 18 + (layers === 1 ? f : -f) * margin;
      const under = profileOf(() => radius, () => radius);
      const { g, result } = wrap({ turns, layers }, nymph, "14", under);
      expectLaidOn(g, result, under);
      expectOverHolds(g, result, under);
    },
  );

  it("casts a step's places onto a thinner part of what is under it, closer together there in proportion, every triangle with room", () => {
    // A body whose flats are just long enough to keep, on the bare hook: the cross-sections that rest on the hook are cast
    // from the body's places onto it, so a micrometre between places is about the hook's radius over the body's there.
    const body = 1.2;
    for (const flats of [2e-3, 2.1e-3, 4e-3]) {
      const under = changed(bareOf(nymph, "14"), (radii, corners) => {
        for (let i = 0; i < PROFILE_SAMPLES; i++) {
          const s = i / (PROFILE_SAMPLES - 1);
          if (s > 0.4 && s < 0.6) {
            radii[i] = body;
            corners[i] = body - flats;
          }
        }
      });
      const { g, result } = wrap({}, nymph, "14", under);
      expectLaidOn(g, result, under);
      expectOverHolds(g, result, under);
      const { positions, indices, u, sectionCount } = result.geometry;
      const at = middles(result);
      let closest = Infinity;
      for (let k = 1; k < sectionCount; k++) closest = Math.min(closest, Math.hypot(...sub(at[k]!, at[k - 1]!)));
      expect(closest).toBeGreaterThan(0.9e-3 * ((g.bareRadius_mm + thickness) / (body + thickness)));
      let smallest = Infinity;
      for (let k = 0; k < indices.length; k += 3) {
        const [a, b, d] = [vec(positions, indices[k]!), vec(positions, indices[k + 1]!), vec(positions, indices[k + 2]!)];
        smallest = Math.min(smallest, Math.hypot(...cross(sub(b, a), sub(d, a))) / 2);
      }
      expect(smallest).toBeGreaterThan(1e-6);
      for (let k = 1; k < sectionCount; k++) expect(u[2 * k]!).toBeGreaterThan(u[2 * k - 2]!);
    }
  });
});

describe("on a body far taller than the thread is wide", () => {
  // A sharp hex body on the bare hook: the thread climbs from the hook to the body's flats over a few cross-sections,
  // close together along the axis, by as much as 0.45 mm between two of them, nearly four thread widths.
  const last = PROFILE_SAMPLES - 1;
  const bodies = [
    { name: "a sharp hex body 1 mm out", radius: 1.0, starts: 0.3222 },
    { name: "a sharp hex body 2 mm out", radius: 2.0, starts: 0.3 },
  ];
  it.each(bodies)("$name: the thread lies on both and its winding faces out, though a normal can lean from a triangle on the climb", ({ radius, starts }) => {
    const bare = bareOf(nymph, "14");
    const under = changed(bare, (radii, corners) => {
      for (let i = 0; i <= last; i++) {
        if (i / last > starts && i / last < 0.7) {
          radii[i] = radius;
          corners[i] = 0;
        }
      }
    });
    const { g, result } = wrap({ pitch_mm: 0.4 }, nymph, "14", under);
    expect(expectLaidOn(g, result, under, { pitch: 0.4, steep: true })).toBeGreaterThan(0);
    expectOverHolds(g, result, under);
    expectOverAsRaised(result, under, { from: 0.1, to: 0.9, layers: 1, length_mm: g.tyingZone.length_mm, pitch: 0.4 });
  });
});

describe("how deep an edge goes into what is under it", () => {
  /** The deepest of many places along it, for a surface whose depth at a place is `depthAt`. */
  const slowly = (from: readonly [number, number], to: readonly [number, number], depthAt: (n: number, b: number) => number): number =>
    Math.max(...Array.from({ length: 4001 }, (_, i) => depthAt(from[0] + ((to[0] - from[0]) * i) / 4000, from[1] + ((to[1] - from[1]) * i) / 4000)));

  it("is how much nearer the axis it comes than a round surface, whether it passes the axis, ends in front of it, or is no longer than a point", () => {
    const edges: [[number, number], [number, number]][] = [
      [[0.5, 0], [0, 0.5]], [[0.5, 0.1], [-0.6, 0.12]], [[0.5, 0], [0.7, 0.1]], [[0.7, 0.1], [0.5, 0]], [[0.3, 0.3], [-0.3, -0.3]], [[0.2, -0.4], [0.2, -0.4]], [[0, 0.4], [0.001, 0.4]],
    ];
    for (const [from, to] of edges) {
      const deepest = deepestOf(from, to, { sharp: 0, round: 0.45 });
      const reckoned = slowly(from, to, (n, b) => 0.45 - Math.hypot(n, b));
      expect(deepest).toBeGreaterThanOrEqual(reckoned - 1e-12);
      expect(deepest).toBeLessThan(reckoned + 2e-4);
    }
    expect(deepestOf([0.5, 0], [0, 0.5], { sharp: 0, round: 0.45 })).toBeCloseTo(0.45 - Math.SQRT1_2 / 2, 12);
    // A hexagon with next to no corners is round for all that it matters.
    for (const [from, to] of edges) expect(deepestOf(from, to, { sharp: 0, round: 0.45 })).toBeCloseTo(deepestOf(from, to, { sharp: 1e-9, round: 0.45 }), 6);
  });
});

describe("halves every edge that needs it, and only those", () => {
  it("checks an edge where only one of its two cross-sections rests on something other than the step's shape", () => {
    // A sharp hex reaching 1.6 mm on the front half and a round body of 1.5 mm on the rear: the step's shape is the
    // rounded hexagon that holds both. With turns 2.4 mm apart in three layers, the third pass has an edge from a
    // cross-section that rests on the sharp hex, 3.35 degrees before one of its corners, to one 3.35 degrees after it that
    // rests on the step's shape. Unhalved, it would pass 0.83 thicknesses inside the sheet that pass lies on.
    const under = profileOf((s) => (s < 0.5 ? 1.6 : 1.5), (s) => (s < 0.5 ? 0 : 1.5));
    const { g, result } = wrap({ from: 0.1, to: 0.9, layers: 3, pitch_mm: 2.4 }, hexTube, "10mm", under);
    expectLaidOn(g, result, under, { pitch: 2.4 });
  });

  it("checks an edge against what lies up to half a width before its front cross-section", () => {
    // A round collar 2 mm out from sample 25 to 76 makes the step's shape a circle, cut every 8.57 degrees. Behind it a
    // sharp hex reaching 1.8 mm runs to sample 150, then the bare tube. Just behind sample 150 the cross-sections still
    // rest on the sharp hex, which lies under the front of the thread there: an edge between two of them across one of its
    // corners would pass 1.2 thicknesses inside the hex unless it is halved.
    const under = changed(bareOf(hexTube, "10mm"), (radii, corners) => {
      for (let i = 25; i <= 76; i++) radii[i] = corners[i] = 2.0;
      for (let i = 77; i <= 150; i++) {
        radii[i] = 1.8;
        corners[i] = 0;
      }
    });
    const { g, result } = wrap({ from: 0.05, to: 0.95 }, hexTube, "10mm", under);
    expectLaidOn(g, result, under);
  });

  it("judges an edge of a turn in place against the lower of its two ends, so a turn that needs no halving keeps the step's places", () => {
    // A round collar in the middle of a sharp hex tube: the step's shape is the collar's circle, cut every 10 degrees for
    // two layers. The turn in place at the rear rests on the sharp hex. Its edge from the corner at -150 degrees to -140
    // comes less than a quarter of a thickness closer to the hex than its lower end, so it is not halved. Judged against
    // its higher end, it would be.
    const under = profileOf(() => 1.5, (s) => (s > 0.4 && s < 0.6 ? 1.5 : 0));
    const { g, result } = wrap({ from: 0.1, to: 0.9, layers: 2 }, hexTube, "10mm", under);
    expectLaidOn(g, result, under);
    const { between } = passesOf(g, result);
    expect(between).toHaveLength(1);
    const turn = between[0]!;
    const at = middles(result).map((p) => placeOf(g, p));
    const degrees = turn.map((s) => (Math.atan2(at[s]!.b, at[s]!.n) * 180) / Math.PI);
    // Between where it starts and where it ends, every cross-section of the turn is at one of the step's places, once round.
    for (const d of degrees.slice(1, -1)) expect(Math.abs(d / 10 - Math.round(d / 10))).toBeLessThan(1e-4);
    expect(turn.length).toBeGreaterThan(36);
  });

  it.each([
    { thick: 1e-3, a: 0.9 },
    { thick: 1.2e-3, a: 0.78 },
  ])("a thread $thick mm thick on the bare hex tube, a pass ending $a of the way round a corner: halves its last edge as often as it needs", ({ thick, a }) => {
    // The sheet's corners are rounded by the thread's thickness, so the micrometre by which a pass's end may pass a place
    // (wrap.ts, MIN_STEP_MM) is most of a corner. A pass that ends far round the first corner after the top skips the
    // place at the corner's start, so its last edge runs from a place on the flat before it to well round the corner.
    // Halved once, the half that reaches round the corner still cuts it by nearly as much, so it must be halved again.
    const perimeter = 6 * 1.5 + 2 * Math.PI * thick;
    const turns = 20 + (0.75 + (a * Math.PI * thick) / 3) / perimeter;
    const { g, under, result } = wrap({ material: "thin", turns }, hexTube, "10mm", undefined, withThread("thin", 0.12, thick));
    expectLaidOn(g, result, under, { thread: { width: 0.12, thickness: thick }, pitch: (0.8 * g.tyingZone.length_mm - 0.12) / turns });
  });

  it("on a tube far thinner than MIN_STEP_MM, halves an edge whose two ends lie deep inside a sharp ridge between them", () => {
    // A round tube 0.1 micrometres across with a thread 0.05 micrometres thick. A round collar 0.4 micrometres across makes
    // the step's shape a circle cut two pieces to a corner, and its perimeter is so short that a pass's end takes a place up
    // to 0.64 of a turn away. The pass's last edge then spans 240 degrees, from a place whose window ends before a sharp hex
    // ridge to the end, whose window starts after it. What is under that edge holds the ridge, and both of its ends lie
    // well inside the ridge's sharp hexagon.
    const t = 5e-5;
    const tiny: Armature = { ...plasticTube, sizes: { tiny: { length_mm: 10, od_mm: 1e-4, bore_mm: 5e-5 } } };
    const count = 4001;
    const last = count - 1;
    const collar = (s: number): boolean => s >= 0.4 && s <= 0.45;
    const ridge = (s: number): boolean => s >= 0.71 && s <= 0.75;
    const under: RadiusProfile = {
      radii_mm: Float64Array.from({ length: count }, (_, i) => (collar(i / last) || ridge(i / last) ? 2e-4 : 5e-5)),
      cornerRadii_mm: Float64Array.from({ length: count }, (_, i) => (collar(i / last) ? 2e-4 : ridge(i / last) ? 0 : 5e-5)),
    };
    const { g, result } = wrap({ material: "tiny", from: 0.2, to: 0.8, turns: 3 }, tiny, "tiny", under, withThread("tiny", 0.05, t));
    expectLaidOn(g, result, under, { thread: { width: 0.05, thickness: t }, pitch: (0.6 * g.tyingZone.length_mm - 0.05) / 3 });
    expectOverHolds(g, result, under);
  });
});

describe("with a thread far thinner than the corners it turns round", () => {
  it("on a surface the same all along, gives each cross-section the normal of its place on the step's sheet, to a float's precision", () => {
    // Two layers of a thread a nanometre thick on the bare hex tube. The outermost sheet's corners are rounded by two
    // thicknesses, so each corner is cut in two (wrap.ts, gridOf): every place is on a flat, at a flat's end or in the
    // middle of a corner, and each pass ends on a flat. Where a cross-section rests on the step's shape it lies at its
    // place, so its normal is a flat's direction or a corner's.
    const g = buildArmature(hexTube, "10mm");
    const to = 0.1 + (2.2 * width) / g.tyingZone.length_mm;
    const { result } = wrap({ material: "thin", from: 0.1, to, layers: 2 }, hexTube, "10mm", undefined, withThread("thin", width, 1e-6));
    expect(worstFromPlaces(g, result)).toBeLessThan(1e-6);
  });

  it("on the bare hex tube with one sample a hair wider, gives each cross-section the normal of its place, cast ones too, to a float's precision", () => {
    // One sample at the step's end 1e-13 mm wider: the step's shape is that sample's. A cross-section of the first pass
    // whose window does not reach that sample rests on the bare tube instead, so it is cast (wrap.ts, exitOf) from its
    // place on the step's sheet onto the sheet a thickness out from the bare tube. Where the ray from the axis meets one of
    // that sheet's corners, it is rounded by a nanometre about a point 1.5 mm out. Every other cross-section rests on the
    // step's shape and lies at its place.
    const g = buildArmature(hexTube, "10mm");
    const to = 0.1 + (2.2 * width) / g.tyingZone.length_mm;
    const under = changed(bareOf(hexTube, "10mm"), (radii) => (radii[Math.floor(to * (PROFILE_SAMPLES - 1))] = 1.5 + 1e-13));
    const { result } = wrap({ material: "thin", from: 0.1, to, layers: 2 }, hexTube, "10mm", under, withThread("thin", width, 1e-6));
    expect(worstFromPlaces(g, result)).toBeLessThan(1e-6);
  });
});

/** How many times the middle of the thread goes round the axis, from the angle each cross-section turns through after the one before. */
/** For each cross-section, how many times the thread has gone round the armature's axis by then, from the direction of its middle. */
function turnsRoundAt(g: ArmatureGeometry, result: ThreadWrapResult): number[] {
  const round = [0];
  let total = 0;
  let previous: number | undefined;
  for (const p of middles(result)) {
    const { n, b } = placeOf(g, p);
    const angle = Math.atan2(b, n);
    if (previous !== undefined) {
      let step = angle - previous;
      // No two cross-sections are as much as half a turn apart, so the step is the short way round.
      if (step > Math.PI) step -= 2 * Math.PI;
      if (step < -Math.PI) step += 2 * Math.PI;
      total += step;
      round.push(total / (2 * Math.PI));
    }
    previous = angle;
  }
  return round;
}

/** How many times the thread goes round the armature's axis in all. */
function turnsGoneRound(g: ArmatureGeometry, result: ThreadWrapResult): number {
  return turnsRoundAt(g, result).at(-1)!;
}

describe("the surface after a thread_wrap, asked for without the thread", () => {
  const params = (more: Partial<ThreadWrapParams> = {}): ThreadWrapParams => ({ material: "thread_8_0_black", from: 0.2, to: 0.7, ...more });
  const [hook, hex] = [buildArmature(nymph, "14"), buildArmature(hexTube, "10mm")];
  const stepped = (g: ArmatureGeometry): RadiusProfile => {
    const { radii_mm, cornerRadii_mm } = bareRadiusProfile(g);
    const up = (mm: number, i: number): number => mm + (i > 0.45 * (PROFILE_SAMPLES - 1) ? 0.2 : 0);
    return { radii_mm: radii_mm.map(up), cornerRadii_mm: cornerRadii_mm.map(up) };
  };

  it.each([
    { name: "once along a hook", g: hook, more: {} },
    { name: "toward the front, in three layers", g: hook, more: { from: 0.7, to: 0.2, layers: 3 } },
    { name: "in open turns", g: hook, more: { pitch_mm: 0.15 } },
    { name: "in turns of its own number, on a hex tube", g: hex, more: { turns: 12, layers: 2 } },
  ])("is the one the thread leaves, to the last bit: $name", ({ g, more }) => {
    for (const under of [bareRadiusProfile(g), stepped(g)]) {
      const { over } = threadWrap(params(more), g, under, 1, materials);
      expect(surfaceAfterThread(params(more), g, under, materials)).toEqual(over);
      expect(over).not.toEqual(under);
    }
  });

  it("is refused for the reasons the thread is", () => {
    const reason = (make: () => unknown): string => {
      try {
        make();
      } catch (error) {
        return (error as Error).message;
      }
      throw new Error("it should be refused");
    };
    for (const more of [{ material: "no_such_thread" }, { to: 0.2 }, { pitch_mm: 0.05 }, { layers: 0 }, { turns: 0.5 }, { from: 0.2, to: 0.205 }]) {
      const under = bareRadiusProfile(hook);
      expect(reason(() => surfaceAfterThread(params(more), hook, under, materials))).toBe(reason(() => threadWrap(params(more), hook, under, 1, materials)));
    }
  });
});

describe("how many times the thread goes round", () => {
  it.each(wrapCases)("$name: the step's passes, worked out from the schema alone, and the thread goes round as often", (c) => {
    const { g, result } = libraryWrap(c);
    const { params } = c.step;
    const zone = g.tyingZone.length_mm;
    // Library patterns give a pitch or nothing, which is touching turns.
    expect(params.turns).toBeUndefined();
    expect(params.layers ?? 1).toBe(1);
    const expected = ((Math.abs(params.to - params.from) * zone - width) / (params.pitch_mm ?? width));
    expect(result.totalTurns).toBeCloseTo(expected, 12);
    expect(turnsGoneRound(g, result)).toBeCloseTo(result.totalTurns, 6);
  });

  it("is about 69.7 turns for the thread base the Pheasant Tail Nymph had from station 0.08, about 6.9 for the one it has right behind its lead, about 38.3 for the one under its thorax on a hook with no bead, whose hole it starts in, and about 40.7 for the Red Frances'", () => {
    const [nymphBase, thoraxBase, tubeBase, formerBase] = wrapCases.map((c) => libraryWrap(c).result.totalTurns);
    expect(formerBase).toBeCloseTo((0.92 * 11.5 - 0.12) / 0.15, 9);
    expect(formerBase).toBeCloseTo(69.733, 3);
    expect(nymphBase).toBeCloseTo((0.1 * 11.5 - 0.12) / 0.15, 9);
    expect(thoraxBase).toBeCloseTo((0.41 * 11.5 - 0.12) / 0.12, 9);
    expect(thoraxBase).toBeCloseTo(38.292, 3);
    expect(nymphBase).toBeCloseTo(6.867, 3);
    expect(tubeBase).toBeCloseTo((0.5 * 10 - 0.12) / 0.12, 9);
    expect(tubeBase).toBeCloseTo(40.667, 3);
  });

  it("counts every pass and the one turn in place between each pass and the next", () => {
    const one = wrap({ pitch_mm: 0.3 }).result;
    const { g, result: two } = wrap({ pitch_mm: 0.3, layers: 2 });
    expect(two.totalTurns).toBeCloseTo(2 * one.totalTurns + 1, 12);
    expect(turnsGoneRound(g, two)).toBeCloseTo(two.totalTurns, 6);
    const three = wrap({ turns: 7, layers: 3 }, hexTube, "10mm");
    // A step that gives its turns makes exactly that many, even where the pitch they make, divided back into the travel, does not
    // give them back: from 0.12 to 0.82 on the hook that gives 6.999999999999999.
    expect(three.result.totalTurns).toBe(3 * 7 + 2);
    expect(wrap({ from: 0.12, to: 0.82, turns: 7 }).result.totalTurns).toBe(7);
    expect(wrap({ from: 0.12, to: 0.82, turns: 7, layers: 3 }).result.totalTurns).toBe(23);
    expect(turnsGoneRound(three.g, three.result)).toBeCloseTo(23, 6);
  });

  it("counts turns in u on every pass, though an outer pass's turns are longer than an inner one's", () => {
    const steps: readonly { name: string; params: Partial<ThreadWrapParams>; armature?: Armature; size?: string }[] = [
      { name: "3 layers on the size 14 hook", params: { from: 0.08, to: 1, layers: 3 } },
      { name: "2 layers back along the hook", params: { from: 0.9, to: 0.2, pitch_mm: 0.25, layers: 2 } },
      { name: "2 layers on the hex tube", params: { material: "thread_8_0_red", from: 0.5, to: 1, layers: 2 }, armature: hexTube, size: "10mm" },
      { name: "3 layers of 7 turns on the plastic tube", params: { from: 0.2, to: 0.8, turns: 7, layers: 3 }, armature: plasticTube, size: "25mm" },
    ];
    for (const { name, params, armature, size } of steps) {
      const { g, result } = wrap(params, armature, size);
      const { u, sectionCount } = result.geometry;
      const round = turnsRoundAt(g, result);
      let byLength = 0;
      let length = 0;
      const lengths = [0];
      const at = middles(result);
      for (let k = 1; k < sectionCount; k++) lengths.push((length += norm(sub(at[k]!, at[k - 1]!))));
      for (let k = 0; k < sectionCount; k++) {
        expect(Math.abs(u[2 * k]! * result.totalTurns - round[k]!), `${name}, section ${k}`).toBeLessThan(0.01);
        byLength = Math.max(byLength, Math.abs((lengths[k]! / length) * result.totalTurns - round[k]!));
      }
      // Measured by length along the thread instead, the turns would be out by ten times what this allows somewhere: the test can tell.
      expect(byLength, name).toBeGreaterThan(0.1);
    }
  });
});

describe("refusals, each beside a step that is built", () => {
  it("looks the thread up in the materials library, and lays only thread", () => {
    expect(() => wrap({ material: "thread_8_0_red" })).not.toThrow();
    expect(refusal(() => wrap({ material: "thread_8_0_green" }))).toMatch(/"thread_8_0_green" is not in the materials library/);
    // An id that every object has is not a material either.
    expect(refusal(() => wrap({ material: "constructor" }))).toMatch(/"constructor" is not in the materials library/);
    expect(refusal(() => wrap({ material: "tungsten_bead_copper_3_0" }))).toMatch(/thread_wrap lays thread, but "tungsten_bead_copper_3_0" is a material of kind "bead"/);
  });

  it("needs a thread with a width and a thickness more than 0", () => {
    expect(() => wrap({ material: "fine" }, nymph, "14", undefined, withThread("fine", 0.05, 0.01))).not.toThrow();
    expect(refusal(() => wrap({ material: "flat" }, nymph, "14", undefined, withThread("flat", 0.12, 0)))).toMatch(/"flat"'s thickness_mm must be a number more than 0, got 0/);
    expect(refusal(() => wrap({ material: "narrow" }, nymph, "14", undefined, withThread("narrow", 0, 0.03)))).toMatch(/"narrow"'s flatWidth_mm must be a number more than 0, got 0/);
    expect(refusal(() => wrap({ material: "odd" }, nymph, "14", undefined, withThread("odd", Number.NaN, 0.03)))).toMatch(/flatWidth_mm must be a number more than 0, got NaN/);
    expect(refusal(() => wrap({ material: "odd" }, nymph, "14", undefined, withThread("odd", 0.12, Infinity)))).toMatch(/thickness_mm must be a number more than 0, got Infinity/);
  });

  it("takes from and to as stations from 0 to 1, in either order, and not the same", () => {
    expect(() => wrap({ from: 0, to: 1 })).not.toThrow();
    expect(() => wrap({ from: 1, to: 0 })).not.toThrow();
    expect(refusal(() => wrap({ from: -0.1, to: 0.5 }))).toMatch(/from is a station from 0 to 1, got -0.1/);
    expect(refusal(() => wrap({ from: 0.1, to: 1.2 }))).toMatch(/to is a station from 0 to 1, got 1.2/);
    expect(refusal(() => wrap({ from: Number.NaN, to: 0.5 }))).toMatch(/from is a station from 0 to 1, got NaN/);
    expect(refusal(() => wrap({ from: 0.4, to: 0.4 }))).toMatch(/from and to are the same station \(0.4\)/);
    // A station the step runner worked out, such as a profile sample's, is shown to six figures.
    expect(refusal(() => wrap({ from: 55 / 255, to: 55 / 255 }))).toBe("from and to are the same station (0.215686), so there is nothing to wrap");
  });

  it("takes layers as a whole number from 1 up", () => {
    expect(() => wrap({ layers: 1 })).not.toThrow();
    expect(() => wrap({ layers: 3 })).not.toThrow();
    expect(refusal(() => wrap({ layers: 0 }))).toMatch(/layers is a whole number from 1 up, got 0/);
    expect(refusal(() => wrap({ layers: 1.5 }))).toMatch(/layers is a whole number from 1 up, got 1.5/);
  });

  it("takes pitch_mm or turns, not both, and each more than 0", () => {
    expect(() => wrap({ pitch_mm: 0.3 })).not.toThrow();
    expect(() => wrap({ turns: 20 })).not.toThrow();
    expect(refusal(() => wrap({ pitch_mm: 0.3, turns: 20 }))).toMatch(/give pitch_mm or turns, not both/);
    expect(refusal(() => wrap({ pitch_mm: 0 }))).toMatch(/pitch_mm must be a number more than 0, got 0/);
    expect(refusal(() => wrap({ pitch_mm: -1 }))).toMatch(/pitch_mm must be a number more than 0, got -1/);
    expect(refusal(() => wrap({ pitch_mm: Number.NaN }))).toMatch(/pitch_mm must be a number more than 0, got NaN/);
    expect(refusal(() => wrap({ turns: 0 }))).toMatch(/turns must be a number more than 0, got 0/);
  });

  it("needs room between from and to for the thread to travel", () => {
    // The hex tube's tying zone is 10 mm: 0.012 of it is exactly the thread's width.
    expect(() => wrap({ from: 0.5, to: 0.53 }, hexTube, "10mm")).not.toThrow();
    expect(refusal(() => wrap({ from: 0, to: 0.012 }, hexTube, "10mm"))).toMatch(/leaves no room for a thread 0.12 mm wide to travel/);
    // The stations are shown to six figures, like the span: one of them may be a profile sample the step runner moved an end to.
    expect(refusal(() => wrap({ from: 55 / 255, to: 0.22 }))).toBe("from 0.215686 to 0.22 is 0.0496078 mm, which leaves no room for a thread 0.12 mm wide to travel");
    expect(refusal(() => wrap({ from: 0.22, to: 55 / 255 }))).toBe("from 0.22 to 0.215686 is 0.0496078 mm, which leaves no room for a thread 0.12 mm wide to travel");
  });

  it("will not lay turns closer than the thread is wide", () => {
    expect(() => wrap({ pitch_mm: 0.12 })).not.toThrow();
    // Touching turns given as a count: from 0.1 to 0.132 on the size 14 hook, the pitch worked out from that count is a
    // rounding step under the width. That is not overlap, and is built.
    const travel = 0.032 * buildArmature(nymph, "14").tyingZone.length_mm - width;
    const touching = travel / width;
    expect(travel / touching).toBeLessThan(width);
    expect(() => wrap({ to: 0.132, turns: touching })).not.toThrow();
    expect(refusal(() => wrap({ pitch_mm: 0.119 }))).toMatch(/turns 0.119 mm apart would lie over each other, the thread being 0.12 mm wide/);
    // The rounding allowed is far finer than a millionth of the width.
    expect(refusal(() => wrap({ pitch_mm: width * (1 - 1e-6) }))).toMatch(/mm apart would lie over each other/);
    // Turns that do not fit side by side in the span come to the same thing.
    expect(refusal(() => wrap({ turns: 200 }))).toMatch(/mm apart would lie over each other/);
  });

  it("makes at least one turn in each pass", () => {
    // From 0.5 to 0.53 on the hex tube: 0.3 mm, room for 1.5 turns of touching thread.
    expect(() => wrap({ from: 0.5, to: 0.53 }, hexTube, "10mm")).not.toThrow();
    expect(refusal(() => wrap({ from: 0.5, to: 0.53, pitch_mm: 0.25 }, hexTube, "10mm"))).toMatch(/each pass would make 0.72 turns; a thread_wrap makes at least one/);
  });

  it("caps the turns of one step", () => {
    // 75.7 turns to a pass on the size 14 nymph hook, and one turn in place between passes.
    expect(() => wrap({ layers: 21 })).not.toThrow();
    // 27 passes of 75.67 turns, and 26 turns in place between them.
    expect(refusal(() => wrap({ layers: 27 }))).toMatch(new RegExp(`this step makes 2069 turns, more than the ${MAX_WRAP_TURNS} one step may make`));
    // Exactly at the cap: 23 passes of 86 turns and 22 between them make 2000, and so do 667 passes of 2. The turn cap allows
    // them, so it is the segments they would have that are refused. 1001 passes of 1 make 2001, and the turn cap refuses them.
    // From station 0 to 1 the pitch, divided back into the travel, gives 86.00000000000001 turns: the step's own 86 are used.
    expect(refusal(() => wrap({ from: 0, to: 1, turns: 86, layers: 23 }))).toMatch(new RegExp(`more than the ${MAX_WRAP_SEGMENTS} segments one step may have`));
    expect(refusal(() => wrap({ from: 0.08, to: 1, turns: 2, layers: 667 }))).toMatch(new RegExp(`more than the ${MAX_WRAP_SEGMENTS} segments one step may have`));
    expect(refusal(() => wrap({ from: 0.08, to: 1, turns: 1, layers: 1001 }))).toMatch(new RegExp(`this step makes 2001 turns, more than the ${MAX_WRAP_TURNS} one step may make`));
  });

  it("caps the segments of one step, counted from the step's own cross-sections before anything is made", () => {
    expect(wrap({ layers: 8 }, plasticTube, "25mm").result.geometry.segmentCount).toBeLessThanOrEqual(MAX_WRAP_SEGMENTS);
    expect(refusal(() => wrap({ layers: 9 }, plasticTube, "25mm"))).toMatch(new RegExp(`more than the ${MAX_WRAP_SEGMENTS} segments one step may have`));
    // At the cap itself: 8 layers to station 0.9336 make 49,980 segments, and to 0.934 they would make 50,004.
    expect(wrap({ layers: 8, to: 0.9336 }, plasticTube, "25mm").result.geometry.segmentCount).toBe(49_980);
    expect(refusal(() => wrap({ layers: 8, to: 0.934 }, plasticTube, "25mm"))).toBe(
      `this step would have more than the ${MAX_WRAP_SEGMENTS} segments one step may have; use fewer layers or turns, or a thicker thread`,
    );
  });

  it("caps the segments of one step again with the cross-sections added where the surface changes", () => {
    // A round body beside a rounded hex on the hex tube: 10 layers to 0.9 make 44,565 segments with those added. To 1, the
    // step's own cross-sections are within the cap, but with those added it would pass it.
    const under = profileOf((s) => (s < 0.5 ? 1.9 : 2.0), (s) => (s < 0.5 ? 1.9 : 0.3));
    expect(wrap({ layers: 10, from: 0, to: 0.9 }, hexTube, "10mm", under).result.geometry.segmentCount).toBe(44_565);
    expect(refusal(() => wrap({ layers: 10, from: 0, to: 1 }, hexTube, "10mm", under))).toMatch(
      new RegExp(`more than the ${MAX_WRAP_SEGMENTS} segments one step may have, with those added where the surface under it changes`),
    );
  });

  it("caps the segments of one turn, for a thread so thin that its turns would need too many", () => {
    // A tenth of a micrometre thick: over 1,000 segments a turn on the 14 hook, over a short span.
    const thin = withThread("thin", 0.12, 1e-7);
    expect(() => wrap({ material: "thin", from: 0.1, to: 0.125 }, nymph, "14", undefined, thin)).not.toThrow();
    const thinner = withThread("thinner", 0.12, 1e-9);
    expect(refusal(() => wrap({ material: "thinner", from: 0.1, to: 0.125 }, nymph, "14", undefined, thinner))).toMatch(
      new RegExp(`one turn of this thread would need \\d+ segments, more than the ${MAX_WRAP_SEGMENTS} one step may have`),
    );
  });

  it("needs a surface of at least two samples, with a corner radius for each radius", () => {
    const bare = bareOf(nymph, "14");
    expect(() => wrap({}, nymph, "14", { radii_mm: Float64Array.of(0.3, 0.3), cornerRadii_mm: Float64Array.of(0.3, 0.3) })).not.toThrow();
    expect(refusal(() => wrap({}, nymph, "14", { radii_mm: Float64Array.of(0.3), cornerRadii_mm: Float64Array.of(0.3) }))).toMatch(/a profile needs at least 2 samples, got 1/);
    expect(refusal(() => wrap({}, nymph, "14", { radii_mm: bare.radii_mm, cornerRadii_mm: bare.cornerRadii_mm.subarray(1) }))).toMatch(
      /a profile needs as many corner radii as radii, got 255 and 256/,
    );
  });

  it("needs each corner radius from 0 up to its radius, and every number finite", () => {
    const bare = bareOf(hexTube, "10mm");
    // Rounded a little, a hex tube's surface still holds it.
    expect(() => wrap({}, hexTube, "10mm", changed(bare, (_, f) => f.fill(0.2)))).not.toThrow();
    expect(refusal(() => wrap({}, hexTube, "10mm", changed(bare, (_, f) => (f[7] = 1.6))))).toMatch(/sample 7 has radius 1.5 and corner radius 1.6/);
    expect(refusal(() => wrap({}, hexTube, "10mm", changed(bare, (_, f) => (f[7] = -0.1))))).toMatch(/sample 7 has radius 1.5 and corner radius -0.1/);
    expect(refusal(() => wrap({}, hexTube, "10mm", changed(bare, (r) => (r[7] = Number.NaN))))).toMatch(/sample 7 has radius NaN/);
    expect(refusal(() => wrap({}, hexTube, "10mm", changed(bare, (r, f) => ((r[7] = Infinity), (f[7] = 0)))))).toMatch(/sample 7 has radius Infinity/);
  });

  it("will not lay thread on a surface that lies inside the bare armature", () => {
    // The size 16 hook's wire is thinner than the 14's: its surface fits on the 14, but the 14's does not fit on the 16.
    expect(() => wrap({}, nymph, "16", bareOf(nymph, "14"))).not.toThrow();
    expect(refusal(() => wrap({}, nymph, "14", bareOf(nymph, "16")))).toMatch(
      /sample 0 of the profile lies inside the bare hook: it reaches 0.215 mm at its corners and 0.215 mm at its flats, and the hook reaches 0.24 mm and 0.24 mm/,
    );
    // A sharp hex round a hook: corners at 0.28 mm put its flats at 0.2425 mm, outside the 0.24 mm wire; corners at 0.25 mm do not.
    expect(() => wrap({}, nymph, "14", profileOf(() => 0.28, () => 0))).not.toThrow();
    expect(refusal(() => wrap({}, nymph, "14", profileOf(() => 0.25, () => 0)))).toMatch(/at its flats, and the hook reaches 0.24 mm and 0.24 mm/);
    // Round, a hex tube's surface must reach its corners.
    expect(() => wrap({}, hexTube, "10mm", profileOf(() => 1.5, () => 1.5))).not.toThrow();
    expect(refusal(() => wrap({}, hexTube, "10mm", profileOf(() => 1.45, () => 1.45)))).toMatch(/lies inside the bare tube: it reaches 1.45 mm at its corners/);
    expect(refusal(() => wrap({}, hexTube, "10mm", profileOf(() => 1.49, () => 0)))).toMatch(/lies inside the bare tube: it reaches 1.49 mm at its corners/);
  });
});

describe("the same step gives the same thread", () => {
  const bytes = (array: Float64Array | Float32Array | Uint32Array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const same = (a: ThreadWrapResult, b: ThreadWrapResult): void => {
    for (const key of ["positions", "normals", "u", "indices"] as const) expect(bytes(b.geometry[key]).equals(bytes(a.geometry[key]))).toBe(true);
    expect([b.geometry.vertexCount, b.geometry.sectionCount, b.geometry.segmentCount]).toEqual([a.geometry.vertexCount, a.geometry.sectionCount, a.geometry.segmentCount]);
    expect(bytes(b.over.radii_mm).equals(bytes(a.over.radii_mm))).toBe(true);
    expect(bytes(b.over.cornerRadii_mm).equals(bytes(a.over.cornerRadii_mm))).toBe(true);
    expect(b.material).toEqual(a.material);
  };

  it.each(wrapCases)("$name: byte for byte, whatever was built in between", (c) => {
    const first = libraryWrap(c).result;
    for (const other of wrapCases) libraryWrap(other);
    wrap({ layers: 3, from: 0.8, to: 0.2 }, hexTube, "6mm");
    wrap({ turns: 7 }, plasticTube, "15mm");
    same(first, libraryWrap(c).result);
  });

  it.each(wrapCases)("$name: the seed changes nothing, as no part of a thread wrap is random", (c) => {
    const first = libraryWrap(c).result;
    for (const seed of [1, 2 ** 31, -7]) same(first, libraryWrap({ ...c, seed }).result);
  });

  it("returns fresh arrays, so a caller that edits one cannot change the next", () => {
    const a = wrap({}).result;
    a.geometry.positions.fill(0);
    a.over.radii_mm.fill(0);
    const b = wrap({}).result;
    expect(b.geometry.positions.some((x) => x !== 0)).toBe(true);
    expect(b.over.radii_mm.every((x) => x > 0)).toBe(true);
  });

  it.each(wrapCases)("$name: builds in under 50 ms", (c) => {
    libraryWrap(c);
    const times: number[] = [];
    // The median of 31 builds: one stall on a shared CI machine cannot fail it, but a slow generator will.
    for (let k = 0; k < 31; k++) {
      const started = performance.now();
      libraryWrap(c);
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[15]!).toBeLessThan(50);
  });

  it("raises the surface after the step in time in proportion to the profile's samples, not to their square", () => {
    // Every sample of the surface after the step looks a few widths either way. On a profile of 65,536 samples,
    // looking afresh for each one took seconds; sliding one window along takes milliseconds.
    const g = buildArmature(nymph, "14");
    const under = bareRadiusProfile(g, 65_536);
    const build = (): ThreadWrapResult => threadWrap({ material: "thread_8_0_black", from: 0.08, to: 1, pitch_mm: 0.15 }, g, under, 0, materials);
    const { over } = build();
    const times: number[] = [];
    for (let k = 0; k < 5; k++) {
      const started = performance.now();
      build();
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    expect(times[2]!).toBeLessThan(400);
    // And it is still exactly the bare hook and one thickness wherever the thread lies.
    for (const i of [Math.ceil(0.08 * 65_535), 32_768, 65_535]) expect(over.radii_mm[i]).toBeCloseTo(under.radii_mm[i]! + thickness, 12);
  });
});
