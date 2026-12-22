/**
 * Seeds: what a step's seed is made from, and the random numbers drawn from
 * it. stack-seed.test.ts has which seed the step runner hands each generator.
 */
import { describe, expect, it } from "vitest";
import { childSeed, randomFrom, stepSeed } from "../src/index";
import { patterns } from "./fixtures";

const isSeed = (value: number): boolean => Number.isInteger(value) && value >= 0 && value < 2 ** 32 && !Object.is(value, -0);

describe("a step's seed", () => {
  it("is a whole number from 0 to 2^32 - 1, and the same for the same pattern seed and step id", () => {
    for (const seed of [0, 1, 4127, 2 ** 31, 2 ** 32 - 1, 2 ** 32, Number.MAX_SAFE_INTEGER]) {
      for (const id of ["tail", "abdomen", "", "a very long id ".repeat(20), "þráður"]) {
        expect(isSeed(stepSeed(seed, id))).toBe(true);
        expect(stepSeed(seed, id)).toBe(stepSeed(seed, id));
      }
    }
  });

  it("differs for every step of a library pattern, and for every one of 5000 ids", () => {
    for (const pattern of patterns) expect(new Set(pattern.steps.map((step) => stepSeed(pattern.seed, step.id))).size).toBe(pattern.steps.length);
    expect(new Set(Array.from({ length: 5000 }, (_, i) => stepSeed(4127, `step_${i}`))).size).toBe(5000);
    // Ids of the same letters in another order, or one letter apart.
    expect(new Set(["ab", "ba", "abc", "acb", "a", "b"].map((id) => stepSeed(0, id))).size).toBe(6);
  });

  it("reads the whole of the pattern's seed, and not only its last 32 bits", () => {
    const seeds = [0, 1, 2 ** 31, 2 ** 32, 2 ** 32 + 1, 2 ** 33, 2 ** 52, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1];
    expect(new Set(seeds.map((seed) => stepSeed(seed, "tail"))).size).toBe(seeds.length);
  });

  it("has these exact values on every engine", () => {
    // Recorded from this implementation. A pattern's fibers are what they are because of them: a change here reshuffles every fly.
    expect([stepSeed(0, ""), stepSeed(0, "tail"), stepSeed(1, "tail"), stepSeed(4127, "tail"), stepSeed(4127, "abdomen")]).toEqual([2337197272, 3727093781, 883918774, 3390705670, 2341158454]);
    expect([stepSeed(2 ** 32, "tail"), stepSeed(Number.MAX_SAFE_INTEGER, "tail")]).toEqual([1249059340, 2215483111]);
  });
});

describe("the seed of one of many", () => {
  it("is a seed of its own for each number, for any seed, and never the seed it came from", () => {
    for (const seed of [0, 1, 4127, 2 ** 32 - 1]) {
      const children = Array.from({ length: 5000 }, (_, i) => childSeed(seed, i));
      expect(children.every(isSeed)).toBe(true);
      expect(new Set([seed, ...children]).size).toBe(5001);
    }
    expect([childSeed(0, 0), childSeed(0, 1), childSeed(4127, 7)]).toEqual([2462723854, 1020716019, 2327138530]);
  });
});

describe("random numbers", () => {
  it("are from 0 up to 1 and never 1, the same for the same seed and others for another", () => {
    const draw = (seed: number, count: number): number[] => {
      const random = randomFrom(seed);
      return Array.from({ length: count }, () => random());
    };
    const drawn = draw(4127, 20_000);
    expect(drawn.every((value) => value >= 0 && value < 1)).toBe(true);
    expect(draw(4127, 20_000)).toEqual(drawn);
    expect(draw(4128, 20)).not.toEqual(drawn.slice(0, 20));
    // Two generators do not share a place in the order.
    const [a, b] = [randomFrom(9), randomFrom(9)];
    a();
    expect(a()).toBe((b(), b()));
    expect([...draw(0, 3), ...draw(4127, 3)]).toEqual([0.5733975800685585, 0.23765396769158542, 0.10578142385929823, 0.9926399048417807, 0.11681126058101654, 0.23900920804589987]);
  });

  it("are spread evenly: each tenth gets a tenth of them, and the next does not follow from the last", () => {
    for (const seed of [0, 1, 2, 4127]) {
      const random = randomFrom(seed);
      const count = 20_000;
      const tenths = new Array<number>(10).fill(0);
      const pairs = new Array<number>(16).fill(0);
      let before = random();
      for (let i = 0; i < count; i++) {
        const value = random();
        tenths[Math.floor(10 * value)]!++;
        pairs[4 * Math.floor(4 * before) + Math.floor(4 * value)]!++;
        before = value;
      }
      // A tenth is 2000 of them, give or take 42. Five times that is not chance.
      for (const each of tenths) expect(Math.abs(each - count / 10)).toBeLessThan(215);
      for (const each of pairs) expect(Math.abs(each - count / 16)).toBeLessThan(175);
    }
  });

  it("of seeds next to each other are not alike: the first of 1000 of them are spread evenly too", () => {
    const quarters = new Array<number>(4).fill(0);
    for (let seed = 0; seed < 1000; seed++) quarters[Math.floor(4 * randomFrom(seed)())]!++;
    for (const each of quarters) expect(Math.abs(each - 250)).toBeLessThan(70);
  });
});
