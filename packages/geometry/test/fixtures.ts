/**
 * Hooks for the tests: every hook in `content/armatures.json`, and a few
 * made-up ones that cover what the content does not: the other bend and eye
 * types, shanks thicker and thinner than their wire, and doubles and trebles
 * with and without the optional fields.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ArmatureLibraryFile, HookArmature, type Armature } from "@hnyta/schema";
import type { Vec3 } from "../src/index";

export type Hook = Extract<Armature, { kind: "hook" }>;

const contentFile = fileURLToPath(new URL("../../../content/armatures.json", import.meta.url));
export const library = ArmatureLibraryFile.parse(JSON.parse(readFileSync(contentFile, "utf8"))).armatures;

const sizes = {
  "10": { shankLength_mm: 13.5, gap_mm: 5.6, wire_mm: 0.6, eyeOD_mm: 2.0 },
  "14": { shankLength_mm: 9.0, gap_mm: 4.4, wire_mm: 0.45, eyeOD_mm: 1.6 },
};

/** Parsed through the schema, so a fixture can never drift from what the library allows. */
const made: Record<string, Hook> = {
  sproat_up: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, sproat bend, up eye" },
    points: 1,
    sizes,
    bend: { type: "sproat", throatDepthRatio: 1.2 },
    eye: { type: "up", angle_deg: 25 },
    barb: false,
    pointLengthRatio: 0.3,
  }),
  limerick_straight: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, limerick bend, straight eye" },
    points: 1,
    sizes,
    bend: { type: "limerick" },
    eye: { type: "straight" },
    barb: true,
  }),
  round_down_defaults: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, round bend, down eye, no optional fields" },
    points: 1,
    sizes,
    bend: { type: "round" },
    eye: { type: "down" },
    barb: true,
  }),
  // As tight as the builder allows: the eye barely has a hole and the bend barely clears its own wire.
  tight_limerick_up: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, just inside the limits on eye and gap" },
    points: 1,
    sizes: { "2": { shankLength_mm: 8, gap_mm: 1.1, wire_mm: 0.6, eyeOD_mm: 1.26 } },
    bend: { type: "limerick" },
    eye: { type: "up", angle_deg: 60 },
    barb: false,
    pointLengthRatio: 1,
  }),
  // A one-point hook with a shank twice as thick as its wire, and one with a shank thinner than its wire.
  thick_shank_down: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, shank thicker than the wire" },
    points: 1,
    sizes: { "6": { shankLength_mm: 18, gap_mm: 7, wire_mm: 0.8, eyeOD_mm: 2.6, shankDia_mm: 1.6 } },
    bend: { type: "sproat" },
    eye: { type: "down", angle_deg: 30 },
    barb: true,
  }),
  thin_shank_straight: HookArmature.parse({
    kind: "hook",
    label: { en: "Test hook, shank thinner than the wire" },
    points: 1,
    sizes: { "6": { shankLength_mm: 18, gap_mm: 7, wire_mm: 0.8, eyeOD_mm: 2.6, shankDia_mm: 0.5 } },
    bend: { type: "round" },
    eye: { type: "straight" },
    barb: true,
  }),
  // A double that leaves out both optional fields: no spread and no shank diameter.
  double_bare: HookArmature.parse({
    kind: "hook",
    label: { en: "Test double, no spread and no shank diameter given" },
    points: 2,
    sizes: { "6": { shankLength_mm: 15, gap_mm: 6, wire_mm: 0.8, eyeOD_mm: 2.4 } },
    bend: { type: "round" },
    eye: { type: "down" },
    barb: true,
  }),
  // A double opened as far as the schema allows: the two bends lie in one plane, on opposite sides of the shank.
  double_flat: HookArmature.parse({
    kind: "hook",
    label: { en: "Test double, bends 180 degrees apart" },
    points: 2,
    pointSpread_deg: 180,
    sizes: { "4": { shankLength_mm: 20, gap_mm: 8, wire_mm: 1.0, eyeOD_mm: 3.0, shankDia_mm: 1.9 } },
    bend: { type: "sproat", throatDepthRatio: 0.9 },
    eye: { type: "up", angle_deg: 20 },
    barb: false,
    pointLengthRatio: 0.4,
  }),
  // A treble with the bend and eye the library's treble does not have, and a spread that a treble must ignore.
  treble_limerick_up: HookArmature.parse({
    kind: "hook",
    label: { en: "Test treble, limerick bend, up eye, with a spread it should ignore" },
    points: 3,
    pointSpread_deg: 40,
    sizes: { "8": { shankLength_mm: 10, gap_mm: 5.2, wire_mm: 0.7, eyeOD_mm: 2.2, shankDia_mm: 1.4 } },
    bend: { type: "limerick" },
    eye: { type: "up", angle_deg: 15 },
    barb: true,
  }),
};

export interface Case {
  readonly name: string;
  readonly hook: Hook;
  readonly size: string;
}

const casesOf = (hooks: Record<string, Armature>): Case[] =>
  Object.entries(hooks).flatMap(([id, hook]) => (hook.kind === "hook" ? Object.keys(hook.sizes).map((size) => ({ name: `${id} size ${size}`, hook, size })) : []));

/** Every hook and size the tests run over: one, two and three points. */
export const cases: readonly Case[] = [...casesOf(library), ...casesOf(made)];

/** The cases with more than one point. */
export const branched: readonly Case[] = cases.filter(({ hook }) => hook.points > 1);

/** The cases whose shank is drawn at another thickness than their wire. */
export const stepped: readonly Case[] = cases.filter(({ hook, size }) => (hook.sizes[size]!.shankDia_mm ?? hook.sizes[size]!.wire_mm) !== hook.sizes[size]!.wire_mm);

/**
 * Where the tests expect each bend, in degrees from straight down, a positive
 * angle being toward the tier (-Z). Written out here on its own, not read from
 * the package, so the two have to agree.
 */
export function expectedBendAngles_deg(hook: Hook): number[] {
  if (hook.points === 1) return [0];
  if (hook.points === 2) return [(hook.pointSpread_deg ?? 60) / 2, -(hook.pointSpread_deg ?? 60) / 2];
  return [0, 120, -120];
}

/** Turns a vector about the shank's axis (+X) by `deg`. A positive angle swings -Y toward -Z. */
export function turn(v: Vec3, deg: number): Vec3 {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

export const nymph = library.nymph_2xl_2xh as Hook;

/** The nymph hook with some fields replaced, parsed through the schema like every other fixture. */
export const nymphWith = (changes: Record<string, unknown>): Hook => HookArmature.parse({ ...nymph, ...changes });

/** The nymph hook with its size 14 dimensions changed. */
export const nymph14With = (dims: Record<string, number>): Hook => nymphWith({ sizes: { "14": { ...nymph.sizes["14"]!, ...dims } } });

export const vec = (array: ArrayLike<number>, i: number): Vec3 => [array[3 * i]!, array[3 * i + 1]!, array[3 * i + 2]!];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: Vec3, b: Vec3): number => norm(sub(a, b));
/** Angle between two unit vectors, safe against rounding just outside -1..1. */
export const angle = (a: Vec3, b: Vec3): number => Math.atan2(norm(cross(a, b)), dot(a, b));

/** Arc lengths at which a path's radius steps: where two of its knots share an arc length. */
export const stepsOf = (path: { radiusKnots: readonly (readonly [number, number])[] }): number[] =>
  path.radiusKnots.flatMap(([s_mm], i, knots) => (i > 0 && knots[i - 1]![0] === s_mm ? [s_mm] : []));
