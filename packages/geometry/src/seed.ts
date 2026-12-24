/**
 * Seeds: where every random choice in this package comes from.
 *
 * A pattern carries one seed. Each step has a seed of its own, made from the
 * pattern's seed and the step's id and from nothing else, so editing, adding,
 * moving or taking out one step changes no other step's seed. The step runner
 * makes it (stack.ts) and hands it to the step's generator. A generator that
 * makes many things makes a seed for each of them from its own (`childSeed`),
 * so that one more fiber, or more barbules on one of them, leaves the others
 * their own random numbers. What is made of those can still follow the count:
 * the place of a fiber among the others, and where it goes, does.
 *
 * WHERE THE ARITHMETIC COMES FROM
 * Everything here is whole-number arithmetic modulo 2^32, which every
 * JavaScript engine does exactly: ^, >>>, + and Math.imul. Three well-known
 * pieces are written out from their arithmetic, all in the public domain:
 * - `mix` is the finaliser of Austin Appleby's MurmurHash3 (fmix32). It takes
 *   each 32-bit number to another one, no two to the same.
 * - `stepSeed` reads the id with FNV-1a, by Glenn Fowler, Landon Curt Noll and
 *   Kiem-Phong Vo, a character at a time where theirs takes a byte, and puts
 *   the result through `mix`.
 * - `randomFrom` is SplitMix's design, by Guy Steele, Doug Lea and Christine
 *   Flood, at 32 bits: a counter that goes up by the golden ratio's share of
 *   2^32, each value put through `mix`. It gives every 32-bit number once in
 *   2^32 draws and then starts over.
 */

/** The golden ratio's share of 2^32, made odd: the step of SplitMix's counter. */
const GOLDEN = 0x9e3779b9;

/** One 32-bit whole number to another, scattered: MurmurHash3's finaliser. */
function mix(value: number): number {
  let h = value >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The seed of one step: a whole number from 0 to 2^32 - 1. `patternSeed` is
 * the pattern's own, any whole number from 0 up, and all of it counts, not
 * only its last 32 bits. The same two always give the same seed.
 */
export function stepSeed(patternSeed: number, stepId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < stepId.length; i++) h = Math.imul(h ^ stepId.charCodeAt(i), 0x01000193);
  const low = patternSeed >>> 0;
  const high = Math.floor(patternSeed / 0x100000000) >>> 0;
  return mix(mix(mix(h) ^ low) + high);
}

/** The seed of one of the things a generator makes, by its number from 0 up: a whole number from 0 to 2^32 - 1. Two numbers never share one. */
export function childSeed(seed: number, index: number): number {
  return mix(mix(seed) + Math.imul(index + 1, GOLDEN));
}

/** Numbers from 0 up to 1, never 1 itself, one for each call. The same seed gives the same numbers in the same order. */
export function randomFrom(seed: number): () => number {
  // Kept with its sign, which mix does not look at: a whole number that size needs no memory of its own.
  let counter = seed | 0;
  return () => {
    counter = (counter + GOLDEN) | 0;
    // mix, written out: a fly asks for 150,000 numbers, and this is the quicker way to give them.
    let h = counter;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
  };
}
