/**
 * The Pheasant Tail Nymph with the second half it had until its steps followed
 * the reference video: its third bunch is tied in behind the thorax with its
 * tips to the rear, the thorax goes right up to the bead, and the wing case is
 * folded from the tips of that bunch, some of which are then swept back as legs.
 *
 * It is the example of a wing case folded from tips. That is how every bunch
 * without a `buttLength` is folded, and no pattern in `content` has one any
 * more, so the tests of it are written with this fly, here and in the app. All
 * that these steps do not give, as the first seven, the seed and the texts, is
 * the library's own nymph.
 */
const SECOND_HALF: Readonly<Record<string, object>> = {
  thorax_base: { material: "thread_8_0_dark_brown", from: 0.2, to: 0.51, pitch_mm: 0.12, layers: 1 },
  wingcase_tiein: { material: "pt_fibers_natural", station: 0.52, count: 12, pointing: "rear" },
  thorax: { material: "peacock_herl", strands: 3, from: 0.52, to: 0.1, turns: 4, profile: { type: "bulb", rMax_mm: 1.17 }, direction: "counter" },
  wingcase: { tieIn: "wingcase_tiein", from: 0.52, to: 0.1, arch: 0.07, legsFromTips: 6 },
  whip: { station: 0.08, turns: 4 },
};

/** The library's nymph with those steps, parsed or as its file has it. */
export function fromTips<P extends { readonly steps: readonly { readonly id: string; readonly params: object }[] }>(nymph: P): P {
  const missing = Object.keys(SECOND_HALF).filter((id) => !nymph.steps.some((step) => step.id === id));
  if (missing.length > 0) throw new Error(`the nymph has no step called ${missing.join(" or ")}`);
  return { ...nymph, steps: nymph.steps.map((step) => (step.id in SECOND_HALF ? { ...step, params: SECOND_HALF[step.id]! } : step)) };
}
