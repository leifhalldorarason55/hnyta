/**
 * The Pheasant Tail Nymph on other armatures, for what has to hold wherever a
 * fly is tied and not on one hook alone: the smaller hook, both without a bead
 * and its lead, a double, a treble and a plastic tube. A thicker shank has a
 * thicker body, or the body would lie inside it, and with no bead in front the
 * last turns lie a little further back. The Red Frances is on its own hexagonal
 * tube.
 */
import type { Pattern, Step } from "@hnyta/schema";
import { buildArmature, stackSteps, threadsInHand, type ArmatureGeometry, type SteppedPattern, type ThreadInHand } from "../src/index";
import { library, materials, patterns } from "./fixtures";

/** A fly on an armature, built. */
export interface OtherFly {
  readonly name: string;
  readonly pattern: Pattern;
  readonly geometry: ArmatureGeometry;
  readonly built: SteppedPattern;
  readonly hands: readonly ThreadInHand[];
}

const patternOf = (id: string): Pattern => patterns.find((pattern) => pattern.id === id)!;
const nymph = patternOf("pheasant-tail-nymph-bh");

/** The nymph on another armature, without its bead and lead, and `up_mm` thicker. */
const without = (model: string, size: string, up_mm: number): Pattern => ({
  ...nymph,
  armature: { model, size },
  steps: nymph.steps.flatMap((step): Step[] => {
    if (step.op === "bead" || step.op === "wire_wrap") return [];
    if (step.op === "wing_case") return [{ ...step, params: { ...step.params, to: 0.2 } }];
    if (step.op === "whip_finish") return [{ ...step, params: { ...step.params, station: 0.16 } }];
    if (step.op === "tail_tie_in") return [{ ...step, params: { ...step.params, length: { mm: 5.5 } } }];
    if (step.op === "fiber_wrap" || step.op === "herl_wrap") {
      const { profile } = step.params;
      if (profile.type === "spline") return [{ ...step, params: { ...step.params, profile: { ...profile, points: profile.points.map(([at, r_mm]): [number, number] => [at, r_mm + up_mm]) } } } as Step];
      if (profile.type === "bulb") return [{ ...step, params: { ...step.params, profile: { ...profile, rMax_mm: profile.rMax_mm + up_mm } } } as Step];
    }
    return [step];
  }),
});

/** Every one of them, by what it is called in a test. */
export const OTHER_PATTERNS: readonly (readonly [name: string, pattern: Pattern])[] = [
  ["the nymph", nymph],
  ["the nymph on a size 16 hook", { ...nymph, armature: { ...nymph.armature, size: "16" } }],
  ["the nymph with no bead", without("nymph_2xl_2xh", "14", 0)],
  ["the nymph with no bead on a size 16 hook", without("nymph_2xl_2xh", "16", 0)],
  ["the nymph on a double", without("double_salmon", "10", 0.6)],
  ["the nymph on a treble", without("treble_salmon", "12", 0.35)],
  ["the nymph on a plastic tube", without("tube_plastic_3mm", "15mm", 1.5)],
  ["the Red Frances", patternOf("red-frances-tube")],
];

/** How much thicker the nymph is on each armature of the library. */
const THICKER: Readonly<Record<string, number>> = { nymph_2xl_2xh: 0, double_salmon: 0.6, treble_salmon: 0.35, tube_tungsten_hex: 1.5, tube_plastic_3mm: 1.5 };

/** The nymph on every other size there is in the library, and on every one with a thicker abdomen and a thorax that is much thicker than the turns beside it. On some of them a step or two of it is refused, and what is built is looked at. */
export const MORE_PATTERNS: readonly (readonly [name: string, pattern: Pattern])[] = Object.entries(library).flatMap(([model, { sizes }]) =>
  Object.keys(sizes).flatMap((size) => {
    const [thin, thicker] = [0, 0.2].map((up_mm) => without(model, size, THICKER[model]! + up_mm)) as [Pattern, Pattern];
    const thick: Pattern = { ...thicker, steps: thicker.steps.map((step): Step => (step.op === "herl_wrap" && step.params.profile.type === "bulb" ? { ...step, params: { ...step.params, profile: { ...step.params.profile, rMax_mm: step.params.profile.rMax_mm + 0.2 } } } : step)) };
    const known = OTHER_PATTERNS.some(([, { armature }]) => armature.model === model && armature.size === size);
    return [...(known ? [] : [[`the nymph on ${model} ${size}`, thin] as const]), [`a thick nymph on ${model} ${size}`, thick] as const];
  }),
);

const builtOn = ([name, pattern]: readonly [string, Pattern]): OtherFly => {
  const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
  const built = stackSteps(pattern, geometry, materials);
  return { name, pattern, geometry, built, hands: threadsInHand(built.steps, geometry, materials) };
};

/** Every one of the first, built, and of the others. */
export const otherFlies = (): readonly OtherFly[] => OTHER_PATTERNS.map(builtOn);
export const moreFlies = (): readonly OtherFly[] => MORE_PATTERNS.map(builtOn);
