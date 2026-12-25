/**
 * Armatures for the tests: every hook and tube in `content/armatures.json`,
 * and a few made-up ones that cover what the content does not. For hooks: the
 * other bend and eye types, shanks thicker and thinner than their wire, and
 * doubles and trebles with and without the optional fields. For tubes: a
 * cross-section given by name, thin walls, and other sizes and materials.
 * Also the materials and patterns in `content`, made-up beads and wires,
 * patterns put through the schema's own checks, and one made-up pattern that
 * keeps the bead and the thread the Pheasant Tail Nymph had before its lead
 * wire.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  ArmatureLibrary,
  ArmatureLibraryFile,
  HookArmature,
  MaterialLibrary,
  MaterialLibraryFile,
  Pattern,
  SCHEMA_VERSION,
  TubeArmature,
  validatePattern,
  type Armature,
  type Issue,
  type Step,
} from "@hnyta/schema";
import type { Vec3, WireGeometry } from "../src/index";
import { fromTips } from "./fromTips";

export type Hook = Extract<Armature, { kind: "hook" }>;
export type Tube = Extract<Armature, { kind: "tube" }>;

const contentFile = fileURLToPath(new URL("../../../content/armatures.json", import.meta.url));
export const library = ArmatureLibraryFile.parse(JSON.parse(readFileSync(contentFile, "utf8"))).armatures;

const materialsFile = fileURLToPath(new URL("../../../content/materials.json", import.meta.url));
/** Every material in `content/materials.json`. */
export const materials = MaterialLibraryFile.parse(JSON.parse(readFileSync(materialsFile, "utf8"))).materials;

const patternsDir = fileURLToPath(new URL("../../../content/patterns/", import.meta.url));
/** Every pattern in `content/patterns`, in file name order. */
export const patterns: readonly Pattern[] = readdirSync(patternsDir)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => Pattern.parse(JSON.parse(readFileSync(patternsDir + name, "utf8"))));

/** The Pheasant Tail Nymph as far as its whip finish, for the tests of that step and of those before it: the head cement that comes after it has tests of its own (cement.test.ts). */
export const NYMPH_TO_WHIP: Pattern = ((nymph) => ({ ...nymph, steps: nymph.steps.filter(({ op }) => op !== "head_cement") }))(patterns.find(({ id }) => id === "pheasant-tail-nymph-bh")!);
/** The same with a wing case folded from the tips of its bunch, and a thorax right up to the bead (fromTips.ts). */
export const NYMPH_FROM_TIPS: Pattern = fromTips(NYMPH_TO_WHIP);

export type ThreadWrapStep = Extract<Step, { op: "thread_wrap" }>;
export type BeadStep = Extract<Step, { op: "bead" }>;
export type WireWrapStep = Extract<Step, { op: "wire_wrap" }>;
export type RibHelixStep = Extract<Step, { op: "rib_helix" }>;
export type FiberWrapStep = Extract<Step, { op: "fiber_wrap" }>;
export type TieInStep = Extract<Step, { op: "tie_in" }>;
export type WingCaseStep = Extract<Step, { op: "wing_case" }>;
export type TailTieInStep = Extract<Step, { op: "tail_tie_in" }>;
export type HerlWrapStep = Extract<Step, { op: "herl_wrap" }>;
export type WhipFinishStep = Extract<Step, { op: "whip_finish" }>;
export type HeadCementStep = Extract<Step, { op: "head_cement" }>;

/** The library's larger bead: 3.0 mm across, a 1.1 mm bore, countersunk. The Pheasant Tail Nymph had it at first, and the made-up cases are written with it. */
export const LIBRARY_BEAD = "tungsten_bead_copper_3_0";
/** The Pheasant Tail Nymph's bead: 2.8 mm across, a 1.1 mm bore, countersunk. */
export const NYMPH_BEAD = "tungsten_bead_copper_2_8";
/** The Pheasant Tail Nymph's thread. It had the black one at first, which is as wide and as thick, and the made-up cases are written with that. */
export const NYMPH_THREAD = "thread_8_0_dark_brown";

/** The library's lead wire: 0.38 mm across. */
export const LIBRARY_LEAD = "lead_wire_0_38";
/** The library's fine wire, 0.15 mm across: the rib of the Pheasant Tail Nymph. */
export const LIBRARY_WIRE = "copper_wire_small";

/** The library's head cement. */
export const LIBRARY_CEMENT = "head_cement_clear";

/** The library's natural pheasant tail fibers, and its peacock herl. */
export const LIBRARY_FIBERS = "pt_fibers_natural";
export const LIBRARY_HERL = "peacock_herl";

/** The sizes of a made-up bead. */
export interface BeadSizes {
  readonly od_mm: number;
  readonly bore_mm: number;
  readonly boreStyle?: "plain" | "countersunk" | "slotted";
}

/** The library's materials and some made-up beads, parsed through the schema like every other fixture. */
export const withBeads = (beads: Record<string, BeadSizes>): MaterialLibrary =>
  MaterialLibrary.parse({
    ...materials,
    ...Object.fromEntries(Object.entries(beads).map(([id, sizes]) => [id, { kind: "bead", label: { en: `Test bead ${id}` }, pbr: { color: "#888888" }, ...sizes }])),
  });

/** The library's materials and some made-up wires, each given by its diameter in millimetres, parsed through the schema like every other fixture. */
export const withWires = (wires: Record<string, number>): MaterialLibrary =>
  MaterialLibrary.parse({
    ...materials,
    ...Object.fromEntries(Object.entries(wires).map(([id, diameter_mm]) => [id, { kind: "wire", label: { en: `Test wire ${id}` }, diameter_mm, pbr: { color: "#888888", metalness: 1 } }])),
  });

/** What a made-up fiber material may give of its own: the rest is the library's pheasant tail, without its barbules. */
export interface FiberSizes {
  readonly fiberLength_mm?: readonly [number, number];
  readonly fiberRadius_mm?: number;
  readonly barbuleDensity?: number;
}

/** The library's materials and some made-up fibers, parsed through the schema like every other fixture. */
export const withFibers = (fibers: Record<string, FiberSizes>): MaterialLibrary =>
  MaterialLibrary.parse({
    ...materials,
    ...Object.fromEntries(Object.entries(fibers).map(([id, sizes]) => [id, { ...materials[LIBRARY_FIBERS]!, barbuleDensity: undefined, label: { en: `Test fibers ${id}` }, ...sizes }])),
  });

/** The library's armatures and some made-up ones, parsed through the schema. */
export const withArmatures = (armatures: Record<string, Armature>): ArmatureLibrary => ArmatureLibrary.parse({ ...library, ...armatures });

/** What the schema's own checks make of a pattern with these steps: parsed, then checked against the libraries. */
export function checked(
  armature: { readonly model: string; readonly size: string },
  steps: readonly Step[],
  materialLibrary: MaterialLibrary = materials,
  armatureLibrary: ArmatureLibrary = library,
): { readonly pattern: Pattern | undefined; readonly issues: readonly Issue[] } {
  const result = validatePattern({ schemaVersion: SCHEMA_VERSION, id: "test", defaultLocale: "en", name: { en: "Test" }, armature, seed: 7, steps }, armatureLibrary, materialLibrary);
  return { pattern: result.ok ? result.pattern : undefined, issues: result.issues };
}

/**
 * A pattern with these steps that the schema's own checks accept, so what the
 * test then does with it is what the app would do with a stored pattern. It
 * fails the test if they find an error. Warnings pass, as they do in the app.
 */
export function accepted(
  armature: { readonly model: string; readonly size: string },
  steps: readonly Step[],
  materialLibrary: MaterialLibrary = materials,
  armatureLibrary: ArmatureLibrary = library,
): Pattern {
  const { pattern, issues } = checked(armature, steps, materialLibrary, armatureLibrary);
  if (!pattern) throw new Error(`the schema's checks refuse this pattern: ${issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}`);
  return pattern;
}

/**
 * A made-up pattern: the Pheasant Tail Nymph's first two steps as they were
 * before its lead wire (docs/BACKLOG.md, task 14), on the nymph's hook and
 * with the nymph's seed: the 3.0 mm bead it had then, and a thread base that
 * starts at station 0.08, under the bead, so the step runner seats it behind
 * the bead. The library's own thread now starts behind the lead, at 0.51, and
 * is not moved, and its bead is the 2.8 mm one. So what was tested and
 * recorded with the 3.0 mm bead and that thread is tested with this pattern,
 * with the same numbers: how a bead seats a thread, and the thread's
 * fingerprints.
 */
export const beadThenThread: Pattern = (() => {
  const result = validatePattern(
    {
      schemaVersion: "1.0.0",
      id: "bead-then-thread",
      defaultLocale: "en",
      name: { en: "A bead, then a thread from under it" },
      armature: { model: "nymph_2xl_2xh", size: "14" },
      seed: 4127,
      steps: [
        { id: "bead", op: "bead", params: { material: LIBRARY_BEAD, station: 0.0 } },
        { id: "base", op: "thread_wrap", params: { material: "thread_8_0_black", from: 0.08, to: 1.0, pitch_mm: 0.15, layers: 1 } },
      ],
    },
    library,
    materials,
  );
  if (!result.ok) throw new Error(`the schema's checks refuse the made-up pattern: ${result.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}`);
  return result.pattern;
})();

/** The patterns whose thread steps the tests lay: every pattern in `content/patterns`, then the made-up one above. */
export const threadPatterns: readonly Pattern[] = [...patterns, beadThenThread];

export interface WrapCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: ThreadWrapStep;
  readonly seed: number;
}

/** Every thread_wrap step of every pattern in `content` and of the made-up pattern above, with the armature it is tied on. */
export const wrapCases: readonly WrapCase[] = threadPatterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) =>
    step.op === "thread_wrap"
      ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step, seed: pattern.seed }]
      : [],
  ),
);

export interface WireCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: WireWrapStep;
  readonly seed: number;
}

/** Every wire_wrap step of every pattern in `content`, with the armature it is wound on. */
export const wireCases: readonly WireCase[] = patterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) =>
    step.op === "wire_wrap" ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step, seed: pattern.seed }] : [],
  ),
);

export interface ShellCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: FiberWrapStep | HerlWrapStep;
  readonly seed: number;
}

/** Every fiber_wrap and herl_wrap step of every pattern in `content`, with the armature it is wrapped on. */
export const shellCases: readonly ShellCase[] = patterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) =>
    step.op === "fiber_wrap" || step.op === "herl_wrap"
      ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step, seed: pattern.seed }]
      : [],
  ),
);

export interface TailCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: TailTieInStep;
}

/** Every tail_tie_in step of every pattern whose fibers are a bundle and whose armature is round: the ones a tail is built for so far. */
export const tailCases: readonly TailCase[] = patterns.flatMap((pattern) => {
  const armature = library[pattern.armature.model]!;
  const round = armature.kind === "hook" || armature.crossSection === "round";
  return pattern.steps.flatMap((step) =>
    step.op === "tail_tie_in" && round && materials[step.params.material]?.kind === "fiber_bundle" ? [{ name: `${pattern.id} ${step.id}`, armature, size: pattern.armature.size, step }] : [],
  );
});

export interface FoldCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: TieInStep | WingCaseStep;
}

/** Every tie_in step of every pattern whose material is a bundle of fibers and whose armature is round, and every wing_case step: the ones that are built so far. */
export const foldCases: readonly FoldCase[] = patterns.flatMap((pattern) => {
  const armature = library[pattern.armature.model]!;
  const round = armature.kind === "hook" || armature.crossSection === "round";
  return pattern.steps.flatMap((step) =>
    step.op === "wing_case" || (step.op === "tie_in" && round && materials[step.params.material]?.kind === "fiber_bundle") ? [{ name: `${pattern.id} ${step.id}`, armature, size: pattern.armature.size, step }] : [],
  );
});

export interface RibCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: TieInStep | RibHelixStep;
}

/** Every tie_in and rib_helix step of every pattern whose material is a wire and whose armature is round: the ones that are built so far. */
export const ribCases: readonly RibCase[] = patterns.flatMap((pattern) => {
  const armature = library[pattern.armature.model]!;
  const round = armature.kind === "hook" || armature.crossSection === "round";
  return pattern.steps.flatMap((step) =>
    (step.op === "tie_in" || step.op === "rib_helix") && round && materials[step.params.material]?.kind === "wire" ? [{ name: `${pattern.id} ${step.id}`, armature, size: pattern.armature.size, step }] : [],
  );
});

export interface WhipCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: WhipFinishStep;
}

/** Every whip_finish step of every pattern, with the armature it is wound on. */
export const whipCases: readonly WhipCase[] = patterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) => (step.op === "whip_finish" ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step }] : [])),
);

export interface CementCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: HeadCementStep;
}

/** Every head_cement step of every pattern, with the armature it is put on. */
export const cementCases: readonly CementCase[] = patterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) => (step.op === "head_cement" ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step }] : [])),
);

export interface BeadCase {
  readonly name: string;
  readonly armature: Armature;
  readonly size: string;
  readonly step: BeadStep;
  readonly seed: number;
}

/** Every bead step of every pattern, with the armature it is put on. */
export const beadCases: readonly BeadCase[] = patterns.flatMap((pattern) =>
  pattern.steps.flatMap((step) =>
    step.op === "bead" ? [{ name: `${pattern.id} ${step.id}`, armature: library[pattern.armature.model]!, size: pattern.armature.size, step, seed: pattern.seed }] : [],
  ),
);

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

/** Tubes the library does not have, parsed through the schema like the hooks above. */
const madeTubes: Record<string, Tube> = {
  // A thick-walled round tube that names its cross-section instead of leaving it to the default.
  brass_round_named: TubeArmature.parse({
    kind: "tube",
    label: { en: "Test tube, round by name, thick wall" },
    tubeMaterial: "brass",
    crossSection: "round",
    sizes: { "12mm": { length_mm: 12, od_mm: 4, bore_mm: 1.2 } },
  }),
  // A round tube whose wall is a twentieth of a millimetre thick.
  aluminium_thin_wall: TubeArmature.parse({
    kind: "tube",
    label: { en: "Test tube, round, thin wall" },
    tubeMaterial: "aluminium",
    sizes: { "20mm": { length_mm: 20, od_mm: 2, bore_mm: 1.9 } },
  }),
  // A hex tube whose bore leaves about 0.03 mm of wall at the middle of each flat.
  copper_hex_thin_flats: TubeArmature.parse({
    kind: "tube",
    label: { en: "Test tube, hexagonal, thin at the flats" },
    tubeMaterial: "copper",
    crossSection: "hex",
    sizes: { "8mm": { length_mm: 8, od_mm: 4, bore_mm: 3.4 } },
  }),
  // A long hex tube with a narrow bore, in two sizes.
  brass_hex_long: TubeArmature.parse({
    kind: "tube",
    label: { en: "Test tube, hexagonal, long with a narrow bore" },
    tubeMaterial: "brass",
    crossSection: "hex",
    sizes: { "30mm": { length_mm: 30, od_mm: 5, bore_mm: 0.8 }, "16mm": { length_mm: 16, od_mm: 3.5, bore_mm: 1 } },
  }),
};

export interface TubeCase {
  readonly name: string;
  readonly tube: Tube;
  readonly size: string;
}

const tubeCasesOf = (armatures: Record<string, Armature>): TubeCase[] =>
  Object.entries(armatures).flatMap(([id, tube]) => (tube.kind === "tube" ? Object.keys(tube.sizes).map((size) => ({ name: `${id} size ${size}`, tube, size })) : []));

/** Every tube and size the tests run over, round and hexagonal. */
export const tubeCases: readonly TubeCase[] = [...tubeCasesOf(library), ...tubeCasesOf(madeTubes)];

/** Every armature and size the tests run over: the hooks, then the tubes. */
export const armatureCases: readonly { readonly name: string; readonly armature: Armature; readonly size: string }[] = [
  ...cases.map(({ name, hook, size }) => ({ name, armature: hook, size })),
  ...tubeCases.map(({ name, tube, size }) => ({ name, armature: tube, size })),
];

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
export const hexTube = library.tube_tungsten_hex as Tube;
export const plasticTube = library.tube_plastic_3mm as Tube;

/** A tube with some fields replaced, parsed through the schema. */
export const tubeWith = (tube: Tube, changes: Record<string, unknown>): Tube => TubeArmature.parse({ ...tube, ...changes });

/** The nymph hook with some fields replaced, parsed through the schema like every other fixture. */
export const nymphWith = (changes: Record<string, unknown>): Hook => HookArmature.parse({ ...nymph, ...changes });

/** The nymph hook with its size 14 dimensions changed. */
export const nymph14With = (dims: Record<string, number>): Hook => nymphWith({ sizes: { "14": { ...nymph.sizes["14"]!, ...dims } } });

export const vec = (array: ArrayLike<number>, i: number): Vec3 => [array[3 * i]!, array[3 * i + 1]!, array[3 * i + 2]!];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

/** How far a point is from the straight piece between two others. */
export function toPiece(p: Vec3, a: Vec3, b: Vec3): number {
  const along = sub(b, a);
  const from = sub(p, a);
  const t = Math.min(1, Math.max(0, dot(from, along) / Math.max(dot(along, along), 1e-18)));
  return norm(sub(from, [along[0] * t, along[1] * t, along[2] * t]));
}

/** The middle of each of a wire's sections: the mean of the vertices round it. */
export function middlesOf({ positions, sides, sectionCount }: WireGeometry): Vec3[] {
  return Array.from({ length: sectionCount }, (_, k) => {
    const sum = [0, 0, 0];
    for (let j = 0; j < sides; j++) for (let i = 0; i < 3; i++) sum[i]! += positions[3 * (k * sides + j) + i]!;
    return [sum[0]! / sides, sum[1]! / sides, sum[2]! / sides];
  });
}
/** How far from the axis the outermost part of a mesh is where a ray goes out from the axis, `x_mm` along it and so many degrees round from straight down toward +z: 0 where it meets none. */
export function reachOut({ positions, indices }: { readonly positions: ArrayLike<number>; readonly indices: ArrayLike<number> }, x_mm: number, degrees: number): number {
  const [y, z] = [-Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  let most = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const corners = [vec(positions, indices[t]!), vec(positions, indices[t + 1]!), vec(positions, indices[t + 2]!)] as const;
    const [a, b, c] = corners;
    if (x_mm < Math.min(a[0], b[0], c[0]) || x_mm > Math.max(a[0], b[0], c[0])) continue;
    // How far aside of the ray each corner is, and how far out along it.
    const aside = corners.map((p) => p[1] * z - p[2] * y) as [number, number, number];
    const det = (aside[1] - aside[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (aside[0] - aside[2]);
    if (Math.abs(det) < 1e-14) continue;
    const first = ((aside[1] - aside[2]) * (x_mm - c[0]) - (c[0] - b[0]) * aside[2]) / det;
    const second = ((aside[2] - aside[0]) * (x_mm - c[0]) - (a[0] - c[0]) * aside[2]) / det;
    const shares = [first, second, 1 - first - second];
    if (shares.some((share) => share < -1e-9)) continue;
    most = Math.max(most, shares.reduce((sum, share, i) => sum + share * (corners[i]![1] * y + corners[i]![2] * z), 0));
  }
  return most;
}

export const dist = (a: Vec3, b: Vec3): number => norm(sub(a, b));
/** Angle between two unit vectors, safe against rounding just outside -1..1. */
export const angle = (a: Vec3, b: Vec3): number => Math.atan2(norm(cross(a, b)), dot(a, b));

/** Arc lengths at which a path's radius steps: where two of its knots share an arc length. */
export const stepsOf = (path: { radiusKnots: readonly (readonly [number, number])[] }): number[] =>
  path.radiusKnots.flatMap(([s_mm], i, knots) => (i > 0 && knots[i - 1]![0] === s_mm ? [s_mm] : []));
