/**
 * Hooks for the tests: the single-point hooks in `content/armatures.json`, and
 * a few made-up ones that cover the bend and eye types the content does not.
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
};

export interface Case {
  readonly name: string;
  readonly hook: Hook;
  readonly size: string;
}

const fromContent: Case[] = Object.entries(library).flatMap(([id, armature]) =>
  armature.kind === "hook" && armature.points === 1 ? Object.keys(armature.sizes).map((size) => ({ name: `${id} size ${size}`, hook: armature, size })) : [],
);
const fromFixtures: Case[] = Object.entries(made).flatMap(([id, hook]) => Object.keys(hook.sizes).map((size) => ({ name: `${id} size ${size}`, hook, size })));

/** Every single-point hook and size the tests run over. */
export const cases: readonly Case[] = [...fromContent, ...fromFixtures];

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
