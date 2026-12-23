import { ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { REVEAL_CHUNKS, type Shaders } from "../src/scene/reveal";
import { addWindingFront, BAND_END, coveredAt, ENDS, FRONT_VERTEX, frontOf, leadOf, nearEnds, NOSE, outAt, reachedAt, restAt, SHELL_BEHIND, thickAt, woundAt, type BodyEnds } from "../src/scene/windingFront";

const TURNS = [6, 4, 1, 0.4, 17.5];
const SHARES = Array.from({ length: 21 }, (_, i) => i / 20);
const ROUNDS = Array.from({ length: 12 }, (_, i) => i / 12 - 0.5);
/** Two ends that differ from each other in everything: the first goes on past itself and down, and the last stops where it is. */
const ENDINGS: BodyEnds = [
  { past_mm: 0.14, radius_mm: 0.24 },
  { past_mm: 0, radius_mm: 0.6 },
];

/**
 * The shader's own functions, run here: they are plain sums, so their lines
 * are JavaScript once the types are taken off them and the few sums on two
 * numbers at a time are written as calls.
 */
function shaderAt(wound: number, turns: number, ends: BodyEnds, under_mm: number, core_mm: number) {
  const bodyOf = (kind: string, fn: string, given: string): string => {
    const found = new RegExp(`${kind} ${fn}\\(${given}\\) \\{([^}]*)\\}`).exec(FRONT_VERTEX);
    if (!found) throw new Error(`the vertex shader has no ${fn}`);
    return found[1]!.replace(/\b(float|vec2) (?=\w+ =)/g, "const ").replace(/length\(at\.yz\)/g, "Math.hypot(at.y, at.z)").replace(/(restAt\(\w+, share\))\.y/g, "$1[1]").replace(/ends\.xz/g, "[ends[0], ends[2]]").replace(/ends\.y/g, "ends[1]").replace(/ends\.w/g, "ends[3]").replace(/\bnear\.x/g, "near[0]").replace(/\bnear\.y/g, "near[1]");
  };
  const near = bodyOf("vec2", "nearEnds", "float share");
  // The one line that reckons with two numbers at once: checked as text, and written out for each of the two.
  expect(near.trim()).toBe(`return max(vec2(0.0), 1.0 - vec2(share, 1.0 - share) * turns / ${ENDS.toFixed(4)});`);
  const lines = `
    const { sqrt, max, min } = Math;
    const vec2 = (x, y) => [x, y];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const mix = (a, b, t) => a + (b - a) * t;
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const fract = (x) => x - Math.floor(x);
    const atan = Math.atan2;
    const RECIPROCAL_PI2 = 0.5 / Math.PI;
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const nearEnds = (share) => [share, 1 - share].map((each) => max(0, 1 - each * turns / ${ENDS}));
    const leadOf = (at, share) => {${bodyOf("float", "leadOf", "vec3 at, float share")}};
    const upAt = (at, share) => {${bodyOf("float", "upAt", "vec3 at, float share")}};
    const roundedAt = (share) => {${bodyOf("float", "roundedAt", "float share")}};
    const thickAt = (at, share) => {${bodyOf("float", "thickAt", "vec3 at, float share")}};
    const restAt = (under, share) => {${bodyOf("vec2", "restAt", "float under, float share")}};
    const outAt = (at, share) => {${bodyOf("float", "outAt", "vec3 at, float share")}};
    return { leadOf, thickAt, restAt, outAt };`;
  return new Function("wound", "turns", "ends", "under_mm", "core_mm", lines)(wound, turns, frontOf(turns, ends).ends.value, under_mm, core_mm) as {
    readonly leadOf: (at: { y: number; z: number }, share: number) => number;
    readonly thickAt: (at: { y: number; z: number }, share: number) => number;
    readonly restAt: (under_mm: number, share: number) => readonly [past_mm: number, radius_mm: number];
    readonly outAt: (at: { y: number; z: number }, share: number) => number;
  };
}

describe("the front of a body that is wound", () => {
  it("has nothing on before it starts, and at the end all of it at its full thickness but for its two rounded ends", () => {
    for (const turns of TURNS) {
      expect(woundAt(0, turns)).toBe(0);
      for (const share of SHARES)
        for (const round of ROUNDS) {
          expect(leadOf(woundAt(0, turns), turns, share, round)).toBeLessThanOrEqual(0);
          expect(thickAt(woundAt(0, turns), turns, share, round)).toBe(0);
          for (const grown of [1, 1.2]) {
            expect(leadOf(woundAt(grown, turns), turns, share, round)).toBeGreaterThanOrEqual(NOSE);
            const inTurns = Math.min(share, 1 - share) * turns;
            if (inTurns >= ENDS) expect(thickAt(woundAt(grown, turns), turns, share, round)).toBe(1);
          }
        }
    }
  });

  it("goes on evenly, and has no jump as the last of it goes on: just before the end the body is as it is at the end", () => {
    for (const turns of TURNS) {
      const step = woundAt(0.2, turns) - woundAt(0.1, turns);
      for (const grown of [0.3, 0.5, 0.9]) expect(woundAt(grown, turns) - woundAt(grown - 0.1, turns)).toBeCloseTo(step, 12);
      for (const share of SHARES) for (const round of ROUNDS) expect(thickAt(woundAt(1 - 1e-9, turns), turns, share, round)).toBeCloseTo(thickAt(woundAt(1, turns), turns, share, round), 6);
    }
  });

  it("never goes back: what is on stays on, and only gets thicker", () => {
    for (const share of SHARES)
      for (const round of ROUNDS) {
        let [lead, thick] = [-Infinity, 0];
        for (let i = 0; i <= 200; i++) {
          const wound = woundAt(i / 200, 6);
          const [now, nowThick] = [leadOf(wound, 6, share, round), thickAt(wound, 6, share, round)];
          expect(now).toBeGreaterThanOrEqual(lead - 1e-9);
          expect(nowThick).toBeGreaterThanOrEqual(thick - 1e-9);
          [lead, thick] = [now, nowThick];
        }
      }
  });

  it("is a helix round the armature: at one moment the edge runs most of a turn's length along the body, with no break in it", () => {
    const wound = 3.4;
    /** How far along the body the edge is on this side, in turns. */
    const edgeAt = (round: number) => leadOf(wound, 6, 0, round);
    const edges = Array.from({ length: 1000 }, (_, i) => edgeAt(i / 1000));
    // From a turn behind the band's end, just ahead of it, to where the slanted end is over.
    expect(Math.min(...edges)).toBeCloseTo(wound - 1, 2);
    expect(Math.max(...edges)).toBeGreaterThan(wound - BAND_END);
    expect(Math.max(...edges)).toBeLessThan(wound - BAND_END + 0.02);
    edges.forEach((edge, i) => expect(Math.abs(edge - edges[(i + 999) % 1000]!)).toBeLessThan(0.01));
    // The band's end is at 0.4 of a turn: the body is thickest behind it, and falls away before it.
    expect(edgeAt(0.4 - BAND_END)).toBeGreaterThan(edgeAt(0.4 + 0.01) + 0.7);
  });

  it("comes down to what is under it at its edge, and at both ends of the body, round and not as a wall", () => {
    const wound = 3.4;
    for (const round of ROUNDS) {
      const edge = leadOf(wound, 6, 0, round) / 6;
      expect(thickAt(wound, 6, edge, round)).toBeCloseTo(0, 9);
      expect(thickAt(wound, 6, edge + 0.01, round)).toBe(0);
    }
    const done = woundAt(1, 6);
    const endAt = (turnsIn: number) => thickAt(done, 6, turnsIn / 6, 0);
    expect(endAt(0)).toBe(0);
    expect(endAt(ENDS / 2)).toBeCloseTo(Math.sqrt(0.75), 12);
    expect(endAt(ENDS)).toBe(1);
    for (const turnsIn of [0, 0.1, 0.3]) expect(thickAt(done, 6, 1 - turnsIn / 6, 0)).toBeCloseTo(endAt(turnsIn), 9);
  });

  it("lies on the surface under it but at its two ends, where it goes on past the end and down as far as each end says", () => {
    for (const turns of TURNS)
      for (const share of SHARES) {
        const { past_mm, radius_mm } = restAt(turns, share, 0.38, ENDINGS);
        const [first, last] = nearEnds(turns, share);
        expect([first, last].every((near) => near >= 0 && near <= 1)).toBe(true);
        if (first === 0 && last === 0) expect([past_mm, radius_mm]).toEqual([0, 0.38]);
        if (last === 0) expect([past_mm, radius_mm]).toEqual([expect.closeTo(0.14 * first, 12), expect.closeTo(0.38 - 0.14 * first, 12)]);
      }
    // Long enough that one end is well away from the other.
    expect(restAt(6, 0, 0.38, ENDINGS)).toEqual({ past_mm: 0.14, radius_mm: expect.closeTo(0.24, 12) });
    expect(restAt(6, 1, 0.6, ENDINGS)).toEqual({ past_mm: 0, radius_mm: expect.closeTo(0.6, 12) });
    expect(nearEnds(6, 0)).toEqual([1, 0]);
    expect(nearEnds(6, ENDS / 6)[0]).toBeCloseTo(0, 12);
  });

  it("comes down at its edge to what goes all the way round under it, and not to what is tied in on one side alone, and is on the higher surface once it is done", () => {
    // A wire tied in under the hook, 0.45 mm out, and thread everywhere else, 0.27: the nymph's abdomen.
    const [under_mm, core_mm, off_mm] = [0.45, 0.27, 0.7];
    const wound = 3.4;
    for (const round of ROUNDS) {
      const edge = leadOf(wound, 6, 0, round) / 6;
      expect(outAt(wound, 6, edge, round, off_mm, under_mm, core_mm, ENDINGS) * off_mm).toBeCloseTo(core_mm, 9);
      expect(outAt(wound, 6, edge - NOSE / 6, round, off_mm, under_mm, core_mm, ENDINGS)).toBeCloseTo(1, 9);
    }
    for (const turns of TURNS)
      for (const share of SHARES)
        for (const round of ROUNDS) {
          let before = 0;
          for (let i = 0; i <= 40; i++) {
            const now = outAt(woundAt(i / 40, turns), turns, share, round, off_mm, under_mm, core_mm, ENDINGS);
            expect(now).toBeGreaterThanOrEqual(before - 1e-9);
            before = now;
          }
          // Done, it is where it would be if all of that surface were as high as its highest.
          const { radius_mm } = restAt(turns, share, under_mm, ENDINGS);
          const thick = thickAt(woundAt(1, turns), turns, share, round);
          const rest = Math.min(1, radius_mm / off_mm);
          expect(before).toBeCloseTo(rest + (1 - rest) * thick, 12);
        }
  });

  it("says how much of the body is on all the way round, and how much of it has anything on it", () => {
    for (let i = 0; i <= 100; i++) {
      const wound = woundAt(i / 100, 6);
      const leads = (share: number) => ROUNDS.map((round) => leadOf(wound, 6, share, round));
      const [covered, reached] = [coveredAt(wound, 6), reachedAt(wound, 6)];
      expect(covered).toBeLessThanOrEqual(reached);
      // The edge is at most a turn behind the band's end, and never ahead of it.
      if (covered > 0) expect(Math.min(...leads(Math.max(0, covered - 1 / 6)))).toBeGreaterThanOrEqual(-1e-9);
      if (reached < 1) expect(Math.max(...leads(reached))).toBeLessThanOrEqual(1e-9);
    }
    expect([coveredAt(woundAt(0, 6), 6), reachedAt(woundAt(0, 6), 6), coveredAt(woundAt(1, 6), 6), reachedAt(woundAt(1, 6), 6)]).toEqual([0, 0, 1, 1]);
  });
});

describe("the front's shader lines", () => {
  const added = (behind?: number): Shaders => {
    const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    addWindingFront(shaders, frontOf(6, ENDINGS), behind);
    return shaders;
  };

  it("work out the same as the sums written here, at every place and moment", () => {
    for (const turns of TURNS)
      for (const grown of [0, 0.13, 0.5, 0.86, 1]) {
        const wound = woundAt(grown, turns);
        const shader = shaderAt(wound, turns, ENDINGS, 0.38, 0.27);
        for (const share of SHARES) {
          const rest = restAt(turns, share, 0.38, ENDINGS);
          expect(shader.restAt(0.38, share)).toEqual([expect.closeTo(rest.past_mm, 9), expect.closeTo(rest.radius_mm, 9)]);
          for (const round of ROUNDS) {
            const at = { y: 0.6 * Math.cos(2 * Math.PI * round), z: 0.6 * Math.sin(2 * Math.PI * round) };
            // On the very side the band's end is at, rounding decides on which side of it a place is, and both are the edge.
            const gone = wound - round - Math.floor(wound - round);
            if (Math.min(gone, 1 - gone) < 1e-6) continue;
            expect(shader.leadOf(at, share)).toBeCloseTo(leadOf(wound, turns, share, round), 6);
            expect(shader.thickAt(at, share)).toBeCloseTo(thickAt(wound, turns, share, round), 4);
            expect(shader.outAt(at, share)).toBeCloseTo(outAt(wound, turns, share, round, 0.6, 0.38, 0.27, ENDINGS), 4);
          }
        }
      }
  });

  it("go into the installed three.js's standard shaders, press every vertex down once and cut what is past the edge", () => {
    const { vertexShader, fragmentShader, uniforms } = added();
    expect(vertexShader).toContain(FRONT_VERTEX);
    expect(vertexShader).toContain(`${REVEAL_CHUNKS.vertexBegin}\n\tvLead = leadOf(position, u);\n\ttransformed = pressed(position, u);`);
    expect(vertexShader.split("transformed = pressed").length).toBe(2);
    // As far from the axis as outAt says, and as far along the armature as restAt says.
    expect(FRONT_VERTEX).toContain("return vec3(at.x + restAt(under_mm, share).x, at.yz * outAt(at, share));");
    expect(fragmentShader).toContain("varying float vLead;");
    expect(fragmentShader).toContain(`if (vLead < 0.0000) discard;\n${REVEAL_CHUNKS.fragmentClip}`);
    expect(Object.keys(uniforms).sort()).toEqual(["ends", "turns", "wound"]);
    expect(uniforms.ends).toEqual({ value: [0.14, 0.24, 0, 0.6] });
    // The shell's own front is a little behind that of the fibers on it.
    expect(SHELL_BEHIND).toBeGreaterThan(0);
    expect(added(SHELL_BEHIND).fragmentShader).toContain(`if (vLead < ${SHELL_BEHIND.toFixed(4)}) discard;`);
  });

  it("are refused by a shader without the chunks they go after", () => {
    expect(() => addWindingFront({ vertexShader: "void main() {}", fragmentShader: "void main() {}", uniforms: {} }, frontOf(1, ENDINGS))).toThrow(/exactly once/);
  });
});
