/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The fiber generators: how many fibers, vertices and triangles a pinned
 * seed gives, that the same seed gives the same bytes, and that the pure
 * modules stay free of three.js, React, the DOM, clocks and inexact Math.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT } from "../src/content-files";
import { fitDistance, SIDE_VIEW } from "../src/scene/framing";
import { bodyRadius, bytesOf, dubbingFuzz, hackleCollar, INVENTED, marabouTail, mul32, NUMBERS, rampColor, seedOf, sequence, shellRingsAt, type FiberSet } from "../src/spike/fibers";
import { buildSets, buildSubject, fitWhole, fixedTriangles, PARTS, SUBJECT, turningDistance, turningFit } from "../src/spike/subject";

const subject = buildSubject(CONTENT);
/** The seed the counts below are pinned to: the library pattern's own. */
const SEED = 4127;

const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((byte, i) => byte === b[i]);

describe("the test subject", () => {
  it("is the library's nymph hook and thread base, with the pattern's seed", () => {
    expect(SUBJECT.armature).toBe("nymph_2xl_2xh");
    expect(SUBJECT.size).toBe("14");
    expect(subject.seed).toBe(SEED);
    expect(subject.on.tyingLength_mm).toBe(11.5);
    // The pattern's thread base, and the thread head the spike adds in front of the collar.
    expect(subject.threads.map((thread) => thread.part)).toEqual(["base", "head"]);
  });

  it("has the triangles of the hook, the thread base, the thread head and the shell that the page adds to the fibers", () => {
    expect(fixedTriangles(subject)).toEqual({ hook: 1896, thread: 2512, head: 594, shell: 3072 });
    expect(subject.shell.triangleCount).toBe(2 * NUMBERS.shellRings.value * NUMBERS.shellSides.value);
  });
});

describe("counts at a pinned seed", () => {
  const at100 = buildSets(subject, 1, SEED);

  it("gives these fibers, vertices and triangles at 100%", () => {
    const { tail, body, collar } = at100;
    // The tail has the barbs and barbules it had before the layout changed: a barb's length is still the first number its generator gives.
    expect({ fibers: tail.fibers, barbs: tail.barbs, barbules: tail.barbules, vertices: tail.vertexCount, triangles: tail.triangleCount }).toEqual({ fibers: 6481, barbs: 30, barbules: 6451, vertices: 65530, triangles: 52568 });
    // 2,235 strands lying on the body and 559 standing out from it: one in five, the library's fuzz of 0.5 times strandHaloPerFuzz.
    expect({ fibers: body.fibers, lying: body.lying, halo: body.halo, vertices: body.vertexCount, triangles: body.triangleCount }).toEqual({ fibers: 2794, lying: 2235, halo: 559, vertices: 41352, triangles: 35764 });
    // 93 barbs, the 2,465 barbules of their webby bases, and the wound stem.
    expect({ fibers: collar.fibers, barbs: collar.barbs, web: collar.web, vertices: collar.vertexCount, triangles: collar.triangleCount }).toEqual({ fibers: 2559, barbs: 93, web: 2465, vertices: 12600, triangles: 7482 });
    expect(tail.fibers + body.fibers + collar.fibers).toBe(11834);
    expect(tail.triangleCount + body.triangleCount + collar.triangleCount).toBe(95814);
    // What the renderer draws at the reference setting: the fibers, the hook, the thread base, the thread head and the shell.
    const fixed = fixedTriangles(subject);
    expect(95814 + fixed.hook + fixed.thread + fixed.head + fixed.shell).toBe(103888);
    // Under the architecture's budget of about 150,000 triangles (section 7), with more than a quarter of it to spare.
    expect(103888).toBeLessThan(150000 * 0.75);
  });

  it("follows from the strips: two vertices at each point, two triangles for each piece", () => {
    const { tail, body, collar } = at100;
    const strip = (pieces: number) => ({ vertices: 2 * (pieces + 1), triangles: 2 * pieces });
    const barb = strip(NUMBERS.tailBarbSegments.value);
    const barbule = strip(NUMBERS.barbuleSegments.value);
    expect(tail.vertexCount).toBe(tail.barbs * barb.vertices + tail.barbules * barbule.vertices);
    expect(tail.triangleCount).toBe(tail.barbs * barb.triangles + tail.barbules * barbule.triangles);
    const strand = strip(NUMBERS.strandSegments.value);
    const standing = strip(NUMBERS.haloSegments.value);
    expect(body.fibers).toBe(body.lying + body.halo);
    expect(body.vertexCount).toBe(body.lying * strand.vertices + body.halo * standing.vertices);
    expect(body.triangleCount).toBe(body.lying * strand.triangles + body.halo * standing.triangles);
    const hackleBarb = strip(NUMBERS.barbSegments.value);
    const webBarbule = strip(NUMBERS.webSegments.value);
    const stem = strip(NUMBERS.collarTurns.value * NUMBERS.stemSegmentsPerTurn.value);
    expect(collar.fibers).toBe(1 + collar.barbs + collar.web);
    expect(collar.vertexCount).toBe(collar.barbs * hackleBarb.vertices + collar.web * webBarbule.vertices + stem.vertices);
    expect(collar.triangleCount).toBe(collar.barbs * hackleBarb.triangles + collar.web * webBarbule.triangles + stem.triangles);
  });

  it("gives these fibers at the other densities", () => {
    const fibers = (density: number) => {
      const sets = buildSets(subject, density, SEED);
      return [sets.tail.fibers, sets.body.fibers, sets.collar.fibers];
    };
    expect(fibers(0.5)).toEqual([3179, 1397, 1295]);
    expect(fibers(2)).toEqual([12876, 5587, 5146]);
    expect(fibers(4)).toEqual([26340, 11175, 10269]);
  });

  it("fills every buffer to its count, with every number in range", () => {
    for (const part of PARTS) {
      const set: FiberSet = at100[part];
      expect(set.positions.length, part).toBe(3 * set.vertexCount);
      expect(set.tangents.length, part).toBe(3 * set.vertexCount);
      expect(set.params.length, part).toBe(4 * set.vertexCount);
      expect(set.colors.length, part).toBe(4 * set.vertexCount);
      expect(set.indices.length, part).toBe(3 * set.triangleCount);
      let bad = 0;
      for (const index of set.indices) if (!(index < set.vertexCount)) bad++;
      for (const value of set.positions) if (!Number.isFinite(value)) bad++;
      for (let v = 0; v < set.vertexCount; v++) {
        const length = Math.hypot(set.tangents[3 * v]!, set.tangents[3 * v + 1]!, set.tangents[3 * v + 2]!);
        if (!(Math.abs(length - 1) < 1e-3)) bad++;
        const side = set.params[4 * v]!;
        const t = set.params[4 * v + 1]!;
        const half = set.params[4 * v + 2]!;
        const u = set.params[4 * v + 3]!;
        if (side !== 1 && side !== -1) bad++;
        if (!(t >= 0 && t <= 1)) bad++;
        if (!(half > 0 && half < 0.2)) bad++;
        if (!(u >= 0 && u <= 1)) bad++;
      }
      expect(bad, part).toBe(0);
    }
  });
});

describe("the seed", () => {
  it("gives the same bytes for the same seed, and other bytes for another", () => {
    const a = buildSets(subject, 1, SEED);
    const b = buildSets(subject, 1, SEED);
    const c = buildSets(subject, 1, SEED + 1);
    for (const part of PARTS) {
      expect(same(bytesOf(a[part]), bytesOf(b[part])), part).toBe(true);
      expect(same(bytesOf(a[part]), bytesOf(c[part])), part).toBe(false);
    }
  });

  it("multiplies 32-bit integers as Math.imul does, without it", () => {
    const pairs: [number, number][] = [
      [0, 0],
      [1, 0xffffffff],
      [0xffffffff, 0xffffffff],
      [0x6d2b79f5, 0x85ebca6b],
      [0x01000193, 0x811c9dc5],
      [123456789, 987654321],
      [0x80000000, 3],
    ];
    for (const [a, b] of pairs) expect(mul32(a, b), `${a} * ${b}`).toBe(Math.imul(a, b) >>> 0);
  });

  it("steps as mulberry32 does", () => {
    const mulberry32 = (seed: number, count: number): number[] => {
      let a = seed >>> 0;
      return Array.from({ length: count }, () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      });
    };
    for (const seed of [0, 1, SEED, 0xdeadbeef]) expect(sequence(seed, 50)).toEqual(mulberry32(seed, 50));
  });

  it("gives each set its own seed", () => {
    const seeds = ["tail", "body", "collar"].map((id) => seedOf(SEED, id));
    expect(new Set(seeds).size).toBe(3);
    expect(seedOf(SEED, "tail")).not.toBe(seedOf(SEED + 1, "tail"));
  });
});

describe("the table of invented numbers", () => {
  it("lists every number once, each with a unit and a reason", () => {
    expect(INVENTED.length).toBe(Object.keys(NUMBERS).length);
    expect(new Set(INVENTED.map((entry) => entry.id)).size).toBe(INVENTED.length);
    for (const entry of INVENTED) {
      expect(entry.unit.length, entry.id).toBeGreaterThan(0);
      expect(entry.why.length, entry.id).toBeGreaterThan(10);
      expect(entry.why.includes("\n"), entry.id).toBe(false);
    }
  });
});

describe("the invented numbers that used to stand outside the table", () => {
  // F8: the page said it listed every one, while these were plain literals in the code.
  const read = (name: string): string => readFileSync(new URL(`../src/spike/${name}`, import.meta.url), "utf8");
  const q = subject.params(1);

  it("lists the strand's sideways lean, the area slices, the stem's floor, the tail's axis switch and the view boxes", () => {
    // The strand's sideways lean is now the angle it sets off at, strandLay_deg.
    for (const id of ["strandLay_deg", "strandAreaSlices", "stemMinPieces", "tailSideSwitch", "wholeMargin", "closeAlong", "closeHalfHeight_mm", "closeHalfDepth_mm", "tailAlong", "tailViewHeight_mm", "tailViewHalfDepth_mm"]) {
      expect(INVENTED.some((entry) => entry.id === id), id).toBe(true);
    }
    expect(INVENTED).toHaveLength(106);
  });

  it("draws from the table: changing one of them changes what is built", () => {
    const body = bytesOf(dubbingFuzz(q.body, SEED));
    expect(same(bytesOf(dubbingFuzz({ ...q.body, lay_deg: 0 }, SEED)), body)).toBe(false);
    expect(same(bytesOf(dubbingFuzz({ ...q.body, areaSlices: 8 }, SEED)), body)).toBe(false);
    expect(same(bytesOf(dubbingFuzz({ ...q.body }, SEED)), body)).toBe(true);
    const tail = bytesOf(marabouTail(q.tail, SEED));
    expect(same(bytesOf(marabouTail({ ...q.tail, sideSwitch: 0.001 }, SEED)), tail)).toBe(false);
    // The stem's floor does not come into play at five turns of 32 pieces, as its line in the table says.
    const collar = bytesOf(hackleCollar(q.collar, SEED));
    expect(same(bytesOf(hackleCollar({ ...q.collar, stemMinPieces: 2 }, SEED)), collar)).toBe(true);
    expect(q.collar.turns * q.collar.stemSegmentsPerTurn).toBeGreaterThan(q.collar.stemMinPieces);
  });

  it("takes the close views' boxes from the table", () => {
    const L = subject.on.tyingLength_mm;
    expect(subject.frames.close).toEqual({ min: [L * 0.02, -2.6, -1], max: [L * 0.6, 2.6, 1] });
    expect(subject.frames.tail).toEqual({ min: [L * 0.95, -2.6, -1], max: [L * 1.5, 3.4, 1] });
  });

  it("leaves no number of its own in the generators or the subject, beyond counting and arithmetic", () => {
    const code = (name: string): string => read(name).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/"[^"\n]*"|`[^`]*`/g, '""');
    const literals = (source: string): string[] => [...new Set([...source.matchAll(/(?<![\w.])(\d+\.\d+(?:e-?\d+)?|\d+e-?\d+|\d+)(?![\w.])/g)].map((match) => match[1]!))];
    const fibers = code("fibers.ts");
    const generators = fibers.slice(0, fibers.indexOf("export const NUMBERS")) + fibers.slice(fibers.indexOf("export const INVENTED"));
    // Indexing and strides, halves and quarters for midpoints, byte and 32-bit arithmetic, a turn and its degrees, and guards against dividing by nothing.
    const arithmetic = ["0", "1", "2", "3", "4", "5", "6", "7", "14", "15", "16", "61", "0.25", "0.5", "255", "256", "360", "65536", "4294967296", "6.283185307179586", "1e-9", "1e-12"];
    expect(literals(generators).filter((value) => !arithmetic.includes(value))).toEqual([]);
    expect(literals(code("subject.ts")).filter((value) => !["0", "1", "2", "3", "720", "6.283185307179586"].includes(value))).toEqual([]);
  });
});

describe("how the fibers are laid out", () => {
  const sets = buildSets(subject, 1, SEED);
  const q = subject.params(1);

  /** The strips of a set, in the order they were written: for each, its first vertex and how many points it has. */
  function stripsOf(set: FiberSet): { at: number; points: number }[] {
    const out: { at: number; points: number }[] = [];
    for (let v = 0; v < set.vertexCount; v += 2) {
      if (set.params[4 * v + 1] === 0) out.push({ at: v, points: 0 });
      out[out.length - 1]!.points++;
    }
    return out;
  }
  const pointOf = (set: FiberSet, strip: { at: number }, k: number): [number, number, number] => {
    const v = strip.at + 2 * k;
    return [set.positions[3 * v]!, set.positions[3 * v + 1]!, set.positions[3 * v + 2]!];
  };
  /** A strip's length along its curve. */
  const lengthOf = (set: FiberSet, strip: { at: number; points: number }): number => {
    let sum = 0;
    for (let k = 1; k < strip.points; k++) {
      const a = pointOf(set, strip, k - 1);
      const b = pointOf(set, strip, k);
      sum += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    return sum;
  };
  /** A strip's half width at its root, in mm. Each kind of fiber has its own. */
  const rootHalf = (set: FiberSet, strip: { at: number }): number => set.params[4 * strip.at + 2]!;
  const isHalf = (value: number, half_mm: number): boolean => Math.abs(value - half_mm) < 1e-6;

  it("takes the body's radii from the abdomen of the library's Pheasant Tail Nymph", () => {
    const entry = CONTENT.patterns.find((pattern) => pattern.file === SUBJECT.pattern);
    const abdomen = entry?.ok ? entry.pattern.steps.find((step) => step.id === "abdomen") : undefined;
    if (abdomen?.op !== "fiber_wrap" || abdomen.params.profile.type !== "linear") throw new Error("the library's Pheasant Tail Nymph has no abdomen with a linear profile");
    expect(NUMBERS.bodyRearRadius_mm.value).toBe(abdomen.params.profile.r0_mm);
    expect(NUMBERS.bodyFrontRadius_mm.value).toBe(abdomen.params.profile.r1_mm);
    // 0.9 to 1.3 mm across, on a hook whose wire is 0.48 mm.
    expect([q.body.rFrom_mm, q.body.rTo_mm]).toEqual([0.45, 0.65]);
  });

  it("lays most of the body's strands round the body, the lowest first, and stands the rest out as fuzz and halo", () => {
    const body = sets.body;
    const strips = stripsOf(body);
    expect(strips).toHaveLength(body.fibers);
    const above = (point: readonly [number, number, number]): number => Math.hypot(point[1], point[2]) - bodyRadius(q.body, point[0]);
    // Lying strands come first. They stay in the mat, close to the shell, and never go under it.
    let round = 0;
    let along = 0;
    let highest = 0;
    let lowest = Infinity;
    for (const strip of strips.slice(0, body.lying)) {
      expect(strip.points).toBe(NUMBERS.strandSegments.value + 1);
      for (let k = 0; k < strip.points; k++) {
        const point = pointOf(body, strip, k);
        highest = Math.max(highest, above(point));
        lowest = Math.min(lowest, above(point));
        if (k === 0) continue;
        const before = pointOf(body, strip, k - 1);
        const piece = Math.hypot(point[0] - before[0], point[1] - before[1], point[2] - before[2]);
        const out = Math.hypot(point[1], point[2]) - Math.hypot(before[1], before[2]);
        along += Math.abs(point[0] - before[0]);
        round += Math.sqrt(Math.max(0, piece * piece - (point[0] - before[0]) * (point[0] - before[0]) - out * out));
      }
    }
    expect(lowest).toBeGreaterThan(NUMBERS.strandMat_mm.value[0] - 1e-4);
    expect(highest).toBeLessThan(0.4);
    // Dubbing is wound on: the lying strands go round the body more than along it, by about 1.35 to 1.
    expect(round).toBeGreaterThan(1.25 * along);
    expect(round).toBeLessThan(1.5 * along);
    // The lowest first, so with blending the upper ones are drawn over them.
    const roots = strips.slice(0, body.lying).map((strip) => above(pointOf(body, strip, 0)));
    expect(roots[0]!).toBeCloseTo(NUMBERS.strandMat_mm.value[0], 3);
    expect(roots[roots.length - 1]!).toBeCloseTo(NUMBERS.strandMat_mm.value[1], 3);
    expect(roots.every((root, i) => i === 0 || root > roots[i - 1]! - 1e-4)).toBe(true);
    // The standing strands come last. Each starts lying and ends higher; a few reach well clear of the body.
    const standing = strips.slice(body.lying);
    expect(standing).toHaveLength(body.halo);
    expect(body.halo).toBe(Math.round(body.fibers * q.body.fuzz * NUMBERS.strandHaloPerFuzz.value));
    const tips = standing.map((strip) => above(pointOf(body, strip, strip.points - 1)));
    expect(standing.every((strip) => strip.points === NUMBERS.haloSegments.value + 1)).toBe(true);
    expect(tips.filter((tip) => tip > NUMBERS.strandMat_mm.value[1]).length).toBeGreaterThan(0.8 * tips.length);
    expect(tips.filter((tip) => tip > 0.5).length).toBeGreaterThan(20);
    expect(Math.max(...tips)).toBeLessThan(NUMBERS.haloLength_mm.value[1]);
    // More fuzz in the library's dubbing means more strands standing out, and none means none.
    expect(dubbingFuzz({ ...q.body, fuzz: 1 }, SEED).halo).toBe(2 * body.halo);
    expect(dubbingFuzz({ ...q.body, fuzz: 0 }, SEED).halo).toBe(0);
  });

  it("keeps every hackle barb inside the library's range along its strip, with barbs on both sides of the stem and a webby base", () => {
    const collar = sets.collar;
    const strips = stripsOf(collar);
    expect(strips).toHaveLength(collar.fibers);
    // The stem first, then each barb followed by its web.
    expect(isHalf(rootHalf(collar, strips[0]!), q.collar.stemRadius_mm)).toBe(true);
    const barbs = strips.filter((strip) => isHalf(rootHalf(collar, strip), NUMBERS.barbRadius_mm.value));
    const web = strips.filter((strip) => isHalf(rootHalf(collar, strip), NUMBERS.webRadius_mm.value));
    expect([barbs.length, web.length]).toEqual([collar.barbs, collar.web]);
    expect(isHalf(rootHalf(collar, strips[1]!), NUMBERS.barbRadius_mm.value)).toBe(true);
    expect(isHalf(rootHalf(collar, strips[2]!), NUMBERS.webRadius_mm.value)).toBe(true);
    // The library's hackle_cock_ginger: barbs 6 to 9 mm. Each strip, measured along its curve, is inside that, and they are not all alike.
    const lengths = barbs.map((strip) => lengthOf(collar, strip));
    expect(q.collar.barbLength_mm).toEqual([6, 9]);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(9);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(1.5);
    // 4 barbs per mm read as each side of the stem: 8 for each mm of the stem's five turns.
    const turn = Math.hypot(2 * Math.PI * (0.27 + q.collar.stemRadius_mm), 2 * q.collar.stemRadius_mm);
    expect(collar.barbs).toBe(Math.round(q.collar.barbsPerMm * 2 * q.collar.turns * turn));
    // The two sides in turn: the front side leans back less than the rear side. The lean is the share of a barb's first direction that points to the rear.
    const lean = (strip: { at: number }): number => collar.tangents[3 * strip.at]!;
    const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
    const front = mean(barbs.filter((_, i) => i % 2 === 0).map(lean));
    const rear = mean(barbs.filter((_, i) => i % 2 === 1).map(lean));
    expect(rear - front).toBeGreaterThan(0.25);
    expect(mean(barbs.map(lean))).toBeCloseTo(Math.sin((NUMBERS.collarSweep_deg.value * Math.PI) / 180), 1);
    // No two barbs make the same arc: the tips' sideways curl differs from barb to barb.
    expect(new Set(barbs.map((strip) => collar.tangents[3 * (strip.at + 2 * (strip.points - 1)) + 1]!.toFixed(3))).size).toBeGreaterThan(80);
    // The web is short, and all of it is close to the stem: inside the webby share of the longest barb, and a barbule's length past that.
    const R = 0.27 + q.collar.stemRadius_mm;
    for (const strip of web) {
      expect(lengthOf(collar, strip)).toBeLessThanOrEqual(NUMBERS.webLength_mm.value[1] + 1e-4);
      const tip = pointOf(collar, strip, strip.points - 1);
      const from = pointOf(collar, strips[0]!, 0);
      expect(Math.hypot(tip[1], tip[2]) - R + Math.abs(tip[0] - from[0])).toBeLessThan(NUMBERS.webShare.value * 9 * 2 + NUMBERS.webLength_mm.value[1] + 1.2);
    }
    // Without a web there are only the barbs and the stem.
    expect(hackleCollar({ ...q.collar, webPerMm: 0 }, SEED).fibers).toBe(1 + collar.barbs);
  });

  it("builds the tail in loose clumps of barbs that curl towards their tips", () => {
    const tail = sets.tail;
    const barbs = stripsOf(tail).filter((strip) => isHalf(rootHalf(tail, strip), NUMBERS.tailBarbRadius_mm.value));
    expect(barbs).toHaveLength(tail.barbs);
    const L = subject.on.tyingLength_mm;
    const first = (set: FiberSet, strip: { at: number }): string => [0, 1, 2].map((k) => set.tangents[3 * strip.at + k]!.toFixed(4)).join(" ");
    for (const strip of barbs) {
      // A barb is as long as it is meant to be, measured along its strip.
      const length = lengthOf(tail, strip);
      expect(length).toBeGreaterThan(L * NUMBERS.tailLengthSpread.value[0] - 1e-3);
      expect(length).toBeLessThan(L * NUMBERS.tailLengthSpread.value[1] + 1e-3);
      // It curls: its tip is nearer its root than its length, and it turns more over its outer half than over its inner half.
      const root = pointOf(tail, strip, 0);
      const middle = pointOf(tail, strip, (strip.points - 1) / 2);
      const tip = pointOf(tail, strip, strip.points - 1);
      expect(Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2])).toBeLessThan(length);
      const turned = (a: number, b: number): number => {
        let dot = 0;
        for (let k = 0; k < 3; k++) dot += tail.tangents[3 * (strip.at + 2 * a) + k]! * tail.tangents[3 * (strip.at + 2 * b) + k]!;
        return Math.acos(Math.min(1, dot));
      };
      expect(turned((strip.points - 1) / 2, strip.points - 1)).toBeGreaterThan(turned(0, (strip.points - 1) / 2));
      expect(middle[0]).toBeGreaterThan(root[0]);
    }
    // Every barb sets off its own way, within its clump's cone.
    expect(new Set(barbs.map((strip) => first(tail, strip))).size).toBe(tail.barbs);
    // The clumps are what spreads them: with one clump and no spread inside it, every barb sets off the same way.
    const one = marabouTail({ ...q.tail, clumps: 1, clumpSpread_deg: 0 }, SEED);
    const oneBarbs = stripsOf(one).filter((strip) => isHalf(rootHalf(one, strip), NUMBERS.tailBarbRadius_mm.value));
    expect(new Set(oneBarbs.map((strip) => first(one, strip))).size).toBe(1);
    // With six clumps and no spread inside them, there are at most six ways.
    const six = marabouTail({ ...q.tail, clumpSpread_deg: 0 }, SEED);
    const sixBarbs = stripsOf(six).filter((strip) => isHalf(rootHalf(six, strip), NUMBERS.tailBarbRadius_mm.value));
    const ways = new Set(sixBarbs.map((strip) => first(six, strip))).size;
    expect(ways).toBeGreaterThan(1);
    expect(ways).toBeLessThanOrEqual(NUMBERS.tailClumps.value);
  });

  it("winds the thread head with the geometry package's thread_wrap, in the library's black thread, in front of the collar", () => {
    const head = subject.threads.find((thread) => thread.part === "head");
    const thread = CONTENT.materials[SUBJECT.thread];
    if (!head || thread?.kind !== "thread") throw new Error("the subject has no thread head, or the library no such thread");
    expect(SUBJECT.thread).toBe("thread_8_0_black");
    expect(head.color).toBe(thread.color);
    // Three passes of touching turns over 0.7 mm: (0.7 - 0.12) / 0.12 turns in each, and a turn in place between passes.
    const each = (NUMBERS.headLength_mm.value - thread.flatWidth_mm) / thread.flatWidth_mm;
    expect(head.totalTurns).toBeCloseTo(NUMBERS.headLayers.value * each + NUMBERS.headLayers.value - 1, 9);
    // It lies between the front edge of the collar's stem and the eye, and nowhere under the stem.
    let front = Infinity;
    let back = -Infinity;
    for (let i = 0; i < head.wrap.positions.length; i += 3) {
      front = Math.min(front, head.wrap.positions[i]!);
      back = Math.max(back, head.wrap.positions[i]!);
    }
    const collar = sets.collar;
    let stemFront = Infinity;
    for (let v = 0; v < 2 * (NUMBERS.collarTurns.value * NUMBERS.stemSegmentsPerTurn.value + 1); v++) stemFront = Math.min(stemFront, collar.positions[3 * v]!);
    expect(back).toBeCloseTo(stemFront - q.collar.stemRadius_mm, 4);
    expect(front).toBeCloseTo(back - NUMBERS.headLength_mm.value, 4);
    expect(front).toBeGreaterThan(0);
    // The head stands on the bare hook in front of the thread base, three thicknesses proud of it at most.
    let outer = 0;
    for (let i = 0; i < head.wrap.positions.length; i += 3) outer = Math.max(outer, Math.hypot(head.wrap.positions[i + 1]!, head.wrap.positions[i + 2]!));
    expect(outer).toBeLessThanOrEqual(0.24 + thread.thickness_mm + NUMBERS.headLayers.value * thread.thickness_mm + 1e-6);
    expect(outer).toBeGreaterThan(0.24 + (NUMBERS.headLayers.value - 1) * thread.thickness_mm);
    expect(fixedTriangles(subject).head).toBe(head.wrap.indices.length / 3);
  });

  it("gives the shell rounded shoulders in even steps, 32 sides, and a colour from the dubbing's own ramp", () => {
    const rings = shellRingsAt(q.body);
    const L = subject.on.tyingLength_mm;
    expect(rings).toHaveLength(NUMBERS.shellRings.value + 1);
    expect(rings[0]!).toBeCloseTo(NUMBERS.bodyFrom.value * L, 9);
    expect(rings[rings.length - 1]!).toBeCloseTo(NUMBERS.bodyTo.value * L, 9);
    expect(Array.from(rings).every((x, i) => i === 0 || x < rings[i - 1]!)).toBe(true);
    // Each shoulder has eight rings, in equal steps of the quarter turn that rounds it: closest together at the body's
    // end, where the shoulder is steepest. The shell before had three rings on a shoulder, evenly spaced, and showed steps.
    const each = NUMBERS.shellShoulderRings.value;
    expect(each).toBe(8);
    expect(rings[0]! - rings[each]!).toBeCloseTo(NUMBERS.bodyShoulder_mm.value, 9);
    expect(rings[rings.length - 1 - each]! - rings[rings.length - 1]!).toBeCloseTo(NUMBERS.bodyShoulder_mm.value, 9);
    for (let i = 1; i < each; i++) {
      expect(rings[i]! - rings[i + 1]!, `ring ${i}`).toBeGreaterThan(rings[i - 1]! - rings[i]!);
      // The same quarter turn at the other end.
      expect(rings[rings.length - 1 - i]! - rings[rings.length - i]!).toBeCloseTo(rings[i - 1]! - rings[i]!, 9);
    }
    // The shell's outer radius at the two ends of the straight part between the shoulders is the profile's.
    expect(bodyRadius(q.body, rings[each]!)).toBeGreaterThan(NUMBERS.bodyRearRadius_mm.value);
    expect(bodyRadius(q.body, rings[rings.length - 1 - each]!)).toBeLessThan(NUMBERS.bodyFrontRadius_mm.value);
    expect(bodyRadius(q.body, rings[0]!)).toBeCloseTo(0.27, 6);
    expect(subject.shell.vertexCount).toBe((NUMBERS.shellRings.value + 1) * NUMBERS.shellSides.value);
    expect(NUMBERS.shellSides.value).toBe(32);
    for (let v = 0; v < subject.shell.vertexCount; v++) {
      const length = Math.hypot(subject.shell.normals[3 * v]!, subject.shell.normals[3 * v + 1]!, subject.shell.normals[3 * v + 2]!);
      expect(Math.abs(length - 1)).toBeLessThan(1e-5);
    }
    // The middle of #a50f15 and #d7191c, at 0.65 of its brightness.
    expect(rampColor(["#a50f15", "#d7191c"], 0.5)).toBe("#be1419");
    expect(subject.shellColor).toBe("#7c0d10");
  });
});

describe("the whole-fly view", () => {
  const FOV = 35;
  const T = Math.tan((FOV * Math.PI) / 360);

  /** The largest share of the half picture any point takes, sideways and upright, over a whole turn. 1 is the edge. */
  function reach(lists: readonly ArrayLike<number>[], center: readonly [number, number, number], distance: number, aspect: number): { readonly sideways: number; readonly upright: number } {
    let sideways = 0;
    let upright = 0;
    for (let step = 0; step < 360; step++) {
      const a = (step * Math.PI) / 180;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      for (const list of lists) {
        for (let i = 0; i + 2 < list.length; i += 3) {
          const dx = list[i]! - center[0];
          const dy = list[i + 1]! - center[1];
          const dz = list[i + 2]! - center[2];
          // Turned about the upright axis, with the camera `distance` away along -Z.
          const x = dx * cos + dz * sin;
          const depth = distance + (dz * cos - dx * sin);
          sideways = Math.max(sideways, Math.abs(x) / (depth * T * aspect));
          upright = Math.max(upright, Math.abs(dy) / (depth * T));
        }
      }
    }
    return { sideways, upright };
  }

  it("measures the middle, the extents and the turning radius of the points it is given", () => {
    const fit = turningFit([[0, -1, 0, 10, 3, 0], [5, 1, 4]], FOV, 1);
    expect(fit.center).toEqual([5, 1, 2]);
    expect(fit.box).toEqual({ min: [0, -1, 0], max: [10, 3, 4] });
    expect(fit.radius_mm).toBeCloseTo(Math.sqrt(29), 12);
    expect(fit.tanHalf).toBeCloseTo(T, 12);
    expect(() => turningFit([[]], FOV, 1)).toThrow();
  });

  it("holds every point at every turn angle with the margin to spare, and no more than that", () => {
    const points: number[] = [];
    const numbers = sequence(7, 300);
    for (let i = 0; i < 100; i++) points.push(numbers[3 * i]! * 27 - 6, numbers[3 * i + 1]! * 9 - 5, numbers[3 * i + 2]! * 8 - 4);
    for (const aspect of [0.5, 0.96, 1.9]) {
      const fit = turningFit([points], FOV, 1.06);
      const { sideways, upright } = reach([points], fit.center, turningDistance(fit, aspect), aspect);
      // Whichever way binds comes within a degree's step of 1 / 1.06; the other stays inside it.
      expect(Math.max(sideways, upright), `aspect ${aspect}`).toBeLessThanOrEqual(1 / 1.06 + 1e-9);
      expect(Math.max(sideways, upright), `aspect ${aspect}`).toBeGreaterThan(1 / 1.06 - 1e-3);
    }
  });

  it("fits the fly as it is drawn, closer than the old box of largest values, and inside the edge all the way round", () => {
    const sets = buildSets(subject, 1, SEED);
    const fit = fitWhole(subject, sets, FOV);
    const lists = [subject.mesh.positions, ...subject.threads.map((thread) => thread.wrap.positions), subject.shell.positions, sets.tail.positions, sets.body.positions, sets.collar.positions];
    // A phone held upright (the canvas of a Pixel 7 is 412 x 428) and one on its side.
    for (const aspect of [412 / 428, 360 / 326, 1.9]) {
      const distance = turningDistance(fit, aspect);
      // F7: the old view stood back for a box 27.3 mm long and 19.9 mm high and deep, with 12% to spare.
      expect(distance, `aspect ${aspect}`).toBeLessThan(fitDistance(subject.frames.whole, SIDE_VIEW, FOV, aspect) * 0.9);
      const { sideways, upright } = reach(lists, fit.center, distance, aspect);
      // 6% of the picture clear on each side: the fly reaches 88% of the way from the middle to an edge, and no further.
      expect(Math.max(sideways, upright), `aspect ${aspect}`).toBeLessThanOrEqual(1 - 2 * NUMBERS.wholeMargin.value + 1e-9);
      expect(Math.max(sideways, upright), `aspect ${aspect}`).toBeGreaterThan(0.865);
    }
    expect(NUMBERS.wholeMargin.value).toBe(0.06);
    // The measured fly lies inside the old box.
    for (let k = 0; k < 3; k++) {
      expect(fit.box.min[k]!).toBeGreaterThanOrEqual(subject.frames.whole.min[k]! - 1e-6);
      expect(fit.box.max[k]!).toBeLessThanOrEqual(subject.frames.whole.max[k]! + 1e-6);
    }
  }, 60_000);

  it("still holds the fly at other densities, which are drawn in the same view", () => {
    // The view is fitted once, at 100%, so it is the same at every density. More barbs reach a little further:
    // at 400% and 800% the longest reach 92.3% of the way to an edge at the worst turn angle, where the fit allows 88%.
    const fit = fitWhole(subject, buildSets(subject, 1, SEED), FOV);
    const aspect = 412 / 428;
    // Both edges of a strip hold the same point, so every other vertex is enough.
    const centerline = (positions: Float32Array): Float32Array => positions.filter((_, i) => i % 6 < 3);
    for (const density of [0.5, 2, 4, 8]) {
      const sets = buildSets(subject, density, SEED);
      const { sideways, upright } = reach([centerline(sets.tail.positions), centerline(sets.collar.positions)], fit.center, turningDistance(fit, aspect), aspect);
      expect(Math.max(sideways, upright), `density ${density}`).toBeLessThan(0.93);
    }
  }, 60_000);
});

describe("the pure modules", () => {
  const read = (name: string): string => readFileSync(new URL(`../src/spike/${name}`, import.meta.url), "utf8");
  /** The source without its comments. No string in these files holds a comment marker. */
  const code = (name: string): string => read(name).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  const importsOf = (source: string): string[] => [...source.matchAll(/\bfrom\s+"([^"]+)"/g)].map((match) => match[1]!);
  // The members of Math that ECMAScript requires to be exact: the list packages/geometry/test/purity.test.ts allows.
  const INEXACT_MATH = /\bMath\b(?!\s*\.\s*(?:PI|sqrt|abs|min|max|floor|ceil|round|trunc|sign|fround)\b)/;

  it("the generators use no randomness, no clock, no inexact Math and nothing from a renderer", () => {
    for (const name of ["fibers.ts", "subject.ts"]) {
      const source = code(name);
      expect(INEXACT_MATH.test(source), `${name}: Math outside its exact members`).toBe(false);
      expect(/\*\*/.test(source), `${name}: the ** operator`).toBe(false);
      expect(/\b(Date|performance|setTimeout|setInterval|crypto)\b/.test(source), `${name}: a clock or randomness`).toBe(false);
      expect(/\b(document|window|navigator|requestAnimationFrame|HTMLElement|WebGL\w*|THREE)\b/.test(source), `${name}: a browser global`).toBe(false);
    }
    expect(importsOf(code("fibers.ts"))).toEqual(["@hnyta/geometry"]);
  });

  it("the generators, the measurements and the settings import no three.js, React or DOM code", () => {
    const allowed = /^(@hnyta\/geometry|@hnyta\/schema|\.\/(fibers|subject)|\.\.\/(play|content|scene\/framing))$/;
    for (const name of ["fibers.ts", "subject.ts", "measure.ts", "settings.ts"]) {
      for (const target of importsOf(code(name))) expect(allowed.test(target), `${name} imports ${target}`).toBe(true);
    }
    for (const name of ["measure.ts", "settings.ts"]) {
      const source = code(name);
      expect(/\b(Date|performance|setTimeout|setInterval|document|window|navigator|requestAnimationFrame)\b/.test(source), `${name}: a clock or a browser global`).toBe(false);
    }
  });
});
