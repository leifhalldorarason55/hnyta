/**
 * Fly pattern schema, v1.4.0 (revised draft)
 *
 * One pattern document drives both the step-by-step player and the designer.
 * This file holds the shapes (Zod), the cross-reference checks that Zod cannot
 * express, and a few small helpers. It has no DOM or three.js dependency.
 *
 * CONVENTIONS
 * - Armature: what the fly is tied on. Either a hook (1, 2 or 3 points) or a tube.
 * - Station: a normalized position along the armature's tying zone.
 *     0 = front end (just behind the hook eye, or the front end of the tube)
 *     1 = rear end  (start of the hook bend, or the rear end of the tube)
 *   The same numbers work on every hook size and on tubes.
 * - Length: { mm } is absolute, { ratio } is a multiple of the tying-zone length.
 * - Profile radii are OUTER radii in mm, measured from the armature axis. The
 *   geometry layer floors them at the surface underneath. On a hex tube that
 *   surface is not round, and the floor is its shape, corners and flats.
 * - Text shown to the user is a map of locale tag -> string, for example
 *   { "en": "...", "is": "..." }. Every text in a pattern must include the
 *   pattern's defaultLocale. A step may omit `text`; the app is then expected
 *   to generate the instruction from the operation and its parameters (that
 *   generator is not written yet).
 * - A step's `text` may have several lines, with a line break between them.
 *   Each line that has words in it is one action, and the app shows them as a
 *   numbered list in that order, one action a line. A text of one line is
 *   shown as it is. This is a rule for showing a text and not for what a file
 *   may hold: every string is as valid as it was, so the version stays as it
 *   is.
 * - Sizes that belong to a material (thread width, wire diameter, bead bore)
 *   live in the materials library, not in the pattern.
 *
 * CHANGES FROM THE DRAFT IN THE RESEARCH REPORT
 * - `hook` became `armature` { model, size, trailingHook? }.
 * - Armature library entries carry `kind: "hook" | "tube"`. Hooks gained
 *   `points` (1 | 2 | 3), `pointSpread_deg` and a per-size `shankDia_mm`.
 * - Every user-facing string became a locale map; patterns gained `defaultLocale`.
 * - `length_ratio_of_shank` became `length: { ratio } | { mm }`.
 * - `taper` and `profile` were merged into `profile`.
 * - `direction` now only means wrap sense ("standard" | "counter"). Travel
 *   direction along the armature is implied by the order of `from` and `to`.
 * - `wing_case` names the tie-in step it folds over (`tieIn`).
 * - Beads carry a numeric `bore_mm`, so fit on the armature can be checked.
 * - Library files are wrapped as { schemaVersion, note?, armatures | materials }.
 *
 * CHANGES IN 1.1.0
 * - `wire_wrap` was added: a round wire wound in close turns, such as a lead
 *   underbody. This is an additive change, so every 1.0.0 pattern is still
 *   valid as it stands.
 * - A file's `schemaVersion` names the version it was written for. This code
 *   reads every 1.x.y. A library file that uses what a version added names
 *   that version or a later one, and the files that use none of it still say
 *   1.0.0. Nothing checks an operation against the version a file names.
 * - How `wire_wrap` differs from `rib_helix`: a wire wrap is a free coil of
 *   close turns that can be slid along the armature after it is wound, as a
 *   lead underbody is pushed into the back of a bead. A rib stays where it is
 *   wound, sunk into the body under it.
 *
 * CHANGES IN 1.2.0
 * - `head_cement` was added: a drop of cement put on the turns of an earlier
 *   `whip_finish`, and the material kind `cement` it is made of. This is an
 *   additive change, so every 1.0.0 and 1.1.0 file is still valid as it stands.
 * - It names the step it is put on (`on`), as a `wing_case` names its `tieIn`,
 *   and gives no station: it goes where that step's turns are.
 * - It gives no amount. The drop is as much as a thin film over those turns
 *   takes, which is the geometry package's to say.
 * - A cement has no colour of its own, because the only one there is is clear.
 *   What is seen of it is how much darker it makes what it lies on, and its
 *   shine.
 *
 * CHANGES IN 1.3.0
 * Five optional fields say what a tier decides at a step and a pattern could not
 * say. This is an additive change: a pattern without them means what it meant,
 * so every 1.0.0, 1.1.0 and 1.2.0 file is still valid as it stands.
 * - `tail_tie_in.tagTo`: how far forward the butts of the tail reach, as a
 *   `tie_in` says it of its tag. They are bound down along the armature, from
 *   there back to the station, or from where the thread hangs if that is over
 *   them. In front of that they are cut off. Without it a few turns right in
 *   front of the station hold them.
 * - `tie_in.threadTo`, for a wire with a `tagTo`: where the thread is left. It
 *   goes out over the tag to `tagTo` and comes back to here, so that it hangs
 *   where the next step needs it. Without it the thread goes over the tag once,
 *   and is left at the station. It is refused on anything but a wire, without a
 *   `tagTo`, on a wire that points to the front, and where it is not between the
 *   two.
 * - `fiber_wrap.count`: how many fibers are wound side by side, in a flat band.
 *   Without it there are as many as fill the space between two turns. It is
 *   refused together with `twistFibers`, whose band has as many as its ropes
 *   take.
 * - `fiber_wrap.direction` and `herl_wrap.direction`: the wrap sense of a body,
 *   as `rib_helix` and `wire_wrap` have it, "standard" without one.
 *
 * CHANGES IN 1.4.0
 * Three optional fields, for a wing case that is folded from the butts of a
 * bunch while its tips become the legs, and for a body of herl wound as a rope.
 * This is an additive change: a pattern without them means what it meant, so
 * every file of 1.0.0 to 1.3.0 is still valid as it stands.
 * - `tie_in.length`, for a bunch of fibers: how long the longest of its free
 *   fibers is, from the station to its tip. Without it they are as long as the
 *   material comes in.
 * - `tie_in.buttLength`, for a bunch of fibers that points to the front and has
 *   a `tagTo`: how much of the longest butt is left free past the turns that
 *   bind the bunch, on the other side from the tips. Without it the butts are
 *   cut off under the turns. A `wing_case` that names such a bunch is folded
 *   from its butts, and `legsFromTips` of its tips go to each side, so that is
 *   at most half of them, and the bunch has to give its `count`. The butts are
 *   not counted against how long the material comes, as those of a tail are not.
 * - `herl_wrap.twistWithThread`: the herls are twisted up with a loop of the
 *   thread in hand into one rope, and that is wound. Without it they go side by
 *   side. It needs a `thread_wrap` before it.
 *
 * LEFT OUT ON PURPOSE (all can be added later without breaking stored patterns)
 * - Named landmarks as stations ("above the barb"), stations past the bend.
 * - Tube liners, junction tubing, hitch holes, bottle and cone-shaped tubes.
 * - Shank and articulated armatures. Wing, cone and throat operations.
 */
import { z } from "zod";

export const SCHEMA_VERSION = "1.4.0";

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

const Id = z
  .string()
  .regex(/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/, "use lowercase letters, digits, '_' or '-'");
const LocaleTag = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/, "use a tag such as 'en', 'is' or 'en-GB'");
const SchemaVersion = z.string().regex(/^1\.\d+\.\d+$/, "this code reads schema version 1.x.y");
const Mm = z.number().positive();
const Unit = z.number().min(0).max(1);
const HexColor = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "use #rgb or #rrggbb");
const RangeMm = z.tuple([Mm, Mm]);

export const LocalizedText = z
  .record(LocaleTag, z.string().min(1))
  .refine((t) => Object.keys(t).length > 0, { message: "give the text in at least one locale" });
export type LocalizedText = z.infer<typeof LocalizedText>;

export const Station = z.number().min(0).max(1);

export const Length = z.union([
  z.object({ mm: Mm }).strict(),
  z.object({ ratio: z.number().positive() }).strict(),
]);
export type Length = z.infer<typeof Length>;

/**
 * Outer radius along a span. For "linear", `r0` sits at `from` and `r1` at `to`.
 * For "spline", points are [t, r_mm] with t running 0..1 from `from` to `to`.
 */
export const Profile = z.discriminatedUnion("type", [
  z.object({ type: z.literal("constant"), r_mm: Mm }).strict(),
  z.object({ type: z.literal("linear"), r0_mm: Mm, r1_mm: Mm }).strict(),
  z.object({ type: z.literal("bulb"), rMax_mm: Mm }).strict(),
  z.object({ type: z.literal("cigar"), rMax_mm: Mm }).strict(),
  z.object({ type: z.literal("spline"), points: z.array(z.tuple([Unit, Mm])).min(2) }).strict(),
]);
export type Profile = z.infer<typeof Profile>;

/* ------------------------------------------------------------------ */
/* Armatures                                                           */
/* ------------------------------------------------------------------ */

const SizeKey = z.string().min(1);
const ArmatureSource = z.object({ maker: z.string().min(1), model: z.string().min(1) }).strict();
const nonEmpty = { message: "list at least one size" };

const HookSize = z
  .object({
    shankLength_mm: Mm, // behind the eye to the start of the bend: the tying zone
    gap_mm: Mm,
    wire_mm: Mm,
    eyeOD_mm: Mm,
    shankDia_mm: Mm.optional(), // effective shank diameter; set it for brazed doubles and trebles
  })
  .strict();

export const HookArmature = z
  .object({
    kind: z.literal("hook"),
    label: LocalizedText,
    source: ArmatureSource.optional(),
    points: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    pointSpread_deg: z.number().positive().max(180).optional(), // doubles: angle between the two bends
    sizes: z.record(SizeKey, HookSize).refine((s) => Object.keys(s).length > 0, nonEmpty),
    bend: z
      .object({
        type: z.enum(["round", "sproat", "limerick"]),
        throatDepthRatio: z.number().positive().optional(),
      })
      .strict(),
    eye: z
      .object({
        type: z.enum(["down", "up", "straight"]),
        angle_deg: z.number().min(0).max(90).optional(),
      })
      .strict(),
    barb: z.boolean(),
    pointLengthRatio: z.number().positive().max(1).optional(),
  })
  .strict();

const TubeSize = z.object({ length_mm: Mm, od_mm: Mm, bore_mm: Mm }).strict();

export const TubeArmature = z
  .object({
    kind: z.literal("tube"),
    label: LocalizedText,
    source: ArmatureSource.optional(),
    tubeMaterial: z.enum(["plastic", "aluminium", "copper", "brass", "tungsten"]),
    crossSection: z.enum(["round", "hex"]).optional(), // defaults to round
    sizes: z.record(SizeKey, TubeSize).refine((s) => Object.keys(s).length > 0, nonEmpty),
  })
  .strict();

export const Armature = z.discriminatedUnion("kind", [HookArmature, TubeArmature]);
export type Armature = z.infer<typeof Armature>;

export const ArmatureLibrary = z.record(Id, Armature);
export type ArmatureLibrary = z.infer<typeof ArmatureLibrary>;

export const ArmatureLibraryFile = z
  .object({ schemaVersion: SchemaVersion, note: z.string().optional(), armatures: ArmatureLibrary })
  .strict();

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

const Pbr = z.object({ color: HexColor, metalness: Unit.optional(), roughness: Unit.optional() }).strict();
const ColorRamp = z.array(HexColor).min(1);

export const Material = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("thread"), label: LocalizedText, flatWidth_mm: Mm, thickness_mm: Mm, color: HexColor }).strict(),
  z.object({ kind: z.literal("wire"), label: LocalizedText, diameter_mm: Mm, pbr: Pbr }).strict(),
  z.object({ kind: z.literal("tinsel"), label: LocalizedText, shape: z.enum(["flat", "oval", "round"]), width_mm: Mm, pbr: Pbr }).strict(),
  z.object({
    kind: z.literal("bead"),
    label: LocalizedText,
    od_mm: Mm,
    bore_mm: Mm,
    boreStyle: z.enum(["plain", "countersunk", "slotted"]).optional(),
    pbr: Pbr,
  }).strict(),
  z.object({
    kind: z.literal("fiber_bundle"),
    label: LocalizedText,
    fiberLength_mm: RangeMm,
    fiberRadius_mm: Mm,
    barbuleDensity: Unit.optional(),
    colorRamp: ColorRamp,
  }).strict(),
  z.object({
    kind: z.literal("hair"),
    label: LocalizedText,
    fiberLength_mm: RangeMm,
    fiberRadius_mm: Mm,
    crinkle: Unit.optional(),
    colorRamp: ColorRamp,
  }).strict(),
  z.object({
    kind: z.literal("herl"),
    label: LocalizedText,
    strandRadius_mm: Mm,
    flueLength_mm: Mm,
    iridescence: Unit.optional(),
    colorRamp: ColorRamp,
  }).strict(),
  z.object({ kind: z.literal("dubbing"), label: LocalizedText, fiberRadius_mm: Mm, fuzz: Unit.optional(), colorRamp: ColorRamp }).strict(),
  z.object({
    kind: z.literal("hackle"),
    label: LocalizedText,
    stemRadius_mm: Mm,
    barbLength_mm: RangeMm,
    barbsPerMm: z.number().positive(),
    colorRamp: ColorRamp,
  }).strict(),
  z.object({
    kind: z.literal("cement"),
    label: LocalizedText,
    darkens: Unit, // how much of its light the thread under it loses: 0 none, 1 all of it
    roughness: Unit, // how sharp the light on it is: 0 like a mirror, 1 matte
  }).strict(),
]);
export type Material = z.infer<typeof Material>;

export const MaterialLibrary = z.record(Id, Material);
export type MaterialLibrary = z.infer<typeof MaterialLibrary>;

export const MaterialLibraryFile = z
  .object({ schemaVersion: SchemaVersion, note: z.string().optional(), materials: MaterialLibrary })
  .strict();

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */

/** Wrap sense. "standard" goes over the top and away from the tier. */
const WrapSense = z.enum(["standard", "counter"]);
const Turns = z.number().positive();

const step = <Op extends string, P extends z.ZodTypeAny>(op: Op, params: P) =>
  z.object({ id: Id, op: z.literal(op), params, text: LocalizedText.optional() }).strict();

export const Step = z.discriminatedUnion("op", [
  step("bead", z.object({ material: Id, station: Station }).strict()),
  step(
    "thread_wrap",
    z.object({
      material: Id,
      from: Station,
      to: Station,
      pitch_mm: Mm.optional(), // give pitch_mm or turns, or neither for touching turns
      turns: Turns.optional(),
      layers: z.number().int().min(1).optional(),
    }).strict(),
  ),
  step(
    "wire_wrap",
    z.object({
      material: Id, // a wire
      from: Station,
      to: Station,
      turns: Turns.optional(), // omit for touching turns
      direction: WrapSense.optional(),
    }).strict(),
  ),
  step(
    "tail_tie_in",
    z.object({
      material: Id,
      station: Station,
      count: z.number().int().positive(),
      length: Length,
      splay_deg: z.number().min(0).max(90).optional(),
      tagTo: Station.optional(), // how far forward the butts reach that are bound down along the armature
    }).strict(),
  ),
  step(
    "tie_in",
    z.object({
      material: Id,
      station: Station,
      count: z.number().int().positive().optional(),
      pointing: z.enum(["front", "rear"]).optional(),
      tagTo: Station.optional(), // how far the tag end is bound down along the armature
      threadTo: Station.optional(), // for a wire with a tagTo: where the thread is left, once it has gone out over the tag to there and come back
      length: Length.optional(), // for a bunch of fibers: how long the longest free one is, from the station to its tip; omit for as long as the material comes
      buttLength: Length.optional(), // for a bunch that points to the front, with a tagTo: how much of the longest butt is left free past the turns. Not counted against how long the material comes
    }).strict(),
  ),
  step(
    "fiber_wrap",
    z.object({
      material: Id,
      from: Station,
      to: Station,
      turns: Turns,
      profile: Profile,
      twistFibers: z.boolean().optional(),
      count: z.number().int().positive().optional(), // how many fibers lie side by side in a flat band; omit for as many as fill the pitch
      direction: WrapSense.optional(),
    }).strict(),
  ),
  step(
    "herl_wrap",
    z.object({
      material: Id,
      from: Station,
      to: Station,
      turns: Turns,
      strands: z.number().int().positive().optional(),
      twistWithThread: z.boolean().optional(), // the herls go round as one rope, twisted up with a loop of the thread in hand; omit for side by side
      profile: Profile,
      direction: WrapSense.optional(),
    }).strict(),
  ),
  step("dubbing_body", z.object({ material: Id, from: Station, to: Station, profile: Profile, fuzz: Unit.optional() }).strict()),
  step(
    "rib_helix",
    z.object({ material: Id, from: Station, to: Station, turns: Turns, direction: WrapSense.optional(), embed: Unit.optional() }).strict(),
  ),
  step(
    "hackle_palmer",
    z.object({ material: Id, from: Station, to: Station, turns: Turns, barbLength: Length.optional(), direction: WrapSense.optional() }).strict(),
  ),
  step(
    "hackle_collar",
    z.object({
      material: Id,
      station: Station,
      turns: Turns,
      barbLength: Length.optional(),
      sweep_deg: z.number().min(0).max(90).optional(),
    }).strict(),
  ),
  step(
    "wing_case",
    z.object({
      tieIn: Id, // id of the earlier tie_in step whose fibers are folded over
      from: Station,
      to: Station,
      arch: Unit.optional(),
      legsFromTips: z.number().int().min(0).optional(), // how many of the tips become legs on each side
    }).strict(),
  ),
  step(
    "whip_finish",
    z.object({
      station: Station,
      turns: z.number().int().positive().optional(),
      material: Id.optional(), // defaults to the thread already on the armature
    }).strict(),
  ),
  step(
    "head_cement",
    z.object({
      material: Id, // a cement
      on: Id, // id of the earlier whip_finish step whose turns the drop is put on
    }).strict(),
  ),
]);
export type Step = z.infer<typeof Step>;

/* ------------------------------------------------------------------ */
/* Pattern                                                             */
/* ------------------------------------------------------------------ */

const ArmatureRef = z.object({ model: Id, size: SizeKey }).strict();

export const Pattern = z
  .object({
    schemaVersion: SchemaVersion,
    id: Id,
    defaultLocale: LocaleTag,
    name: LocalizedText,
    description: LocalizedText.optional(),
    armature: z
      .object({
        model: Id,
        size: SizeKey,
        trailingHook: ArmatureRef.optional(), // tubes only: the hook hung behind the tube, for display
      })
      .strict(),
    seed: z.number().int().min(0),
    steps: z.array(Step).min(1),
  })
  .strict();
export type Pattern = z.infer<typeof Pattern>;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Length of the tying zone in mm: the distance that stations 0..1 span. */
export function tyingLength_mm(armature: Armature, size: string): number {
  if (armature.kind === "hook") {
    const s = armature.sizes[size];
    if (!s) throw new Error(`hook has no size "${size}"`);
    return s.shankLength_mm;
  }
  const s = armature.sizes[size];
  if (!s) throw new Error(`tube has no size "${size}"`);
  return s.length_mm;
}

/** Radius of the bare armature in the tying zone, in mm. */
export function armatureRadius_mm(armature: Armature, size: string): number {
  if (armature.kind === "hook") {
    const s = armature.sizes[size];
    if (!s) throw new Error(`hook has no size "${size}"`);
    return (s.shankDia_mm ?? s.wire_mm) / 2;
  }
  const s = armature.sizes[size];
  if (!s) throw new Error(`tube has no size "${size}"`);
  return s.od_mm / 2;
}

/** Converts a Length to mm for a given armature and size. */
export function length_mm(length: Length, armature: Armature, size: string): number {
  return "mm" in length ? length.mm : length.ratio * tyingLength_mm(armature, size);
}

/** Largest outer radius a profile reaches, in mm. */
export function profileMaxRadius_mm(profile: Profile): number {
  switch (profile.type) {
    case "constant":
      return profile.r_mm;
    case "linear":
      return Math.max(profile.r0_mm, profile.r1_mm);
    case "bulb":
    case "cigar":
      return profile.rMax_mm;
    case "spline":
      return Math.max(...profile.points.map(([, r]) => r));
  }
}

/**
 * Picks the string to show. Order: exact locale ("is-IS"), its language ("is"),
 * the pattern's default locale, then whatever exists.
 */
export function resolveText(text: LocalizedText, locale: string, defaultLocale: string): string {
  const language = locale.split("-")[0] ?? locale;
  const hit = [locale, language, defaultLocale].find((tag) => tag in text);
  return (hit !== undefined ? text[hit] : Object.values(text)[0]) ?? "";
}

function collectTexts(p: Pattern): { path: string; text: LocalizedText }[] {
  const out: { path: string; text: LocalizedText }[] = [{ path: "name", text: p.name }];
  if (p.description) out.push({ path: "description", text: p.description });
  p.steps.forEach((s, i) => {
    if (s.text) out.push({ path: `steps.${i}.text`, text: s.text });
  });
  return out;
}

/** Lists the texts in a pattern that lack one of the given locales. */
export function missingTranslations(p: Pattern, locales: readonly string[]): { path: string; missing: string[] }[] {
  return collectTexts(p)
    .map(({ path, text }) => ({ path, missing: locales.filter((l) => !(l in text)) }))
    .filter((entry) => entry.missing.length > 0);
}

/* ------------------------------------------------------------------ */
/* Checks that need the libraries                                      */
/* ------------------------------------------------------------------ */

export interface Issue {
  level: "error" | "warning";
  path: string;
  message: string;
}

type MaterialKind = Material["kind"];

/**
 * A pitch this much under a wire's diameter, as a fraction of it, still counts
 * as touching turns: rounding, not overlap. The geometry package's wire_wrap
 * generator refuses on the same expression with the same tolerance.
 */
const WIRE_PITCH_TOLERANCE = 1e-9;

/** The kinds of material that come as a bunch of fibers, each with a tip and a butt. */
const BUNCH_KINDS: readonly MaterialKind[] = ["fiber_bundle", "hair"];

/** Which material kinds each operation accepts. */
const OP_MATERIAL_KINDS: Partial<Record<Step["op"], readonly MaterialKind[]>> = {
  bead: ["bead"],
  thread_wrap: ["thread"],
  wire_wrap: ["wire"],
  whip_finish: ["thread"],
  tail_tie_in: ["fiber_bundle", "hair"],
  tie_in: ["wire", "tinsel", "fiber_bundle", "hair", "herl", "hackle"],
  fiber_wrap: ["fiber_bundle"],
  herl_wrap: ["herl"],
  dubbing_body: ["dubbing"],
  rib_helix: ["wire", "tinsel"],
  hackle_palmer: ["hackle"],
  hackle_collar: ["hackle"],
  head_cement: ["cement"],
};

export function checkLibraries(armatures: ArmatureLibrary, materials: MaterialLibrary): Issue[] {
  const issues: Issue[] = [];
  for (const [id, a] of Object.entries(armatures)) {
    if (a.kind === "tube") {
      for (const [size, s] of Object.entries(a.sizes)) {
        if (s.bore_mm >= s.od_mm) {
          issues.push({ level: "error", path: `armatures.${id}.sizes.${size}`, message: "bore_mm must be smaller than od_mm" });
        }
      }
    } else {
      if (a.pointSpread_deg !== undefined && a.points !== 2) {
        issues.push({ level: "warning", path: `armatures.${id}.pointSpread_deg`, message: "pointSpread_deg only applies to double hooks" });
      }
      for (const [size, s] of Object.entries(a.sizes)) {
        if (a.points > 1 && s.shankDia_mm === undefined) {
          issues.push({
            level: "warning",
            path: `armatures.${id}.sizes.${size}`,
            message: "no shankDia_mm on a double or treble; the shank will be drawn at wire_mm, which is too thin",
          });
        }
      }
    }
  }
  for (const [id, m] of Object.entries(materials)) {
    const range = "fiberLength_mm" in m ? m.fiberLength_mm : "barbLength_mm" in m ? m.barbLength_mm : undefined;
    if (range && range[0] > range[1]) {
      issues.push({ level: "error", path: `materials.${id}`, message: "length range must be [min, max]" });
    }
  }
  return issues;
}

export function checkPattern(p: Pattern, armatures: ArmatureLibrary, materials: MaterialLibrary): Issue[] {
  const issues: Issue[] = [];
  const err = (path: string, message: string) => void issues.push({ level: "error", path, message });
  const warn = (path: string, message: string) => void issues.push({ level: "warning", path, message });

  // Every text must exist in the pattern's default locale.
  for (const { path, text } of collectTexts(p)) {
    if (!(p.defaultLocale in text)) err(path, `no text for the default locale "${p.defaultLocale}"`);
  }

  // Armature and size must exist.
  const armature = armatures[p.armature.model];
  let radius: number | undefined;
  let zone_mm: number | undefined;
  if (!armature) {
    err("armature.model", `unknown armature "${p.armature.model}"`);
  } else if (!(p.armature.size in armature.sizes)) {
    err("armature.size", `armature "${p.armature.model}" has no size "${p.armature.size}"`);
  } else {
    radius = armatureRadius_mm(armature, p.armature.size);
    zone_mm = tyingLength_mm(armature, p.armature.size);
  }

  // A trailing hook only makes sense behind a tube, and it must be a hook.
  const trailing = p.armature.trailingHook;
  if (trailing) {
    if (armature && armature.kind !== "tube") {
      err("armature.trailingHook", "only a tube takes a trailing hook; on a hook armature the fly is tied on the hook itself");
    }
    const hook = armatures[trailing.model];
    if (!hook) err("armature.trailingHook.model", `unknown armature "${trailing.model}"`);
    else if (hook.kind !== "hook") err("armature.trailingHook.model", `"${trailing.model}" is a ${hook.kind}; a trailing hook must be a hook`);
    else if (!(trailing.size in hook.sizes)) err("armature.trailingHook.size", `hook "${trailing.model}" has no size "${trailing.size}"`);
  }

  const earlier = new Map<string, Step>(); // step id -> step, for the steps already seen
  let threadStarted = false;

  p.steps.forEach((s, i) => {
    const at = `steps.${i}`;
    const params = s.params;

    if (earlier.has(s.id)) err(`${at}.id`, `step id "${s.id}" is used twice`);

    // Material must exist and suit the operation.
    let material: Material | undefined;
    if ("material" in params && params.material !== undefined) {
      material = materials[params.material];
      const allowed = OP_MATERIAL_KINDS[s.op];
      if (!material) {
        err(`${at}.params.material`, `unknown material "${params.material}"`);
      } else if (allowed && !allowed.includes(material.kind)) {
        err(`${at}.params.material`, `${s.op} cannot use a ${material.kind} material; expected ${allowed.join(" or ")}`);
      }
    }

    if ("from" in params && params.from === params.to) {
      err(`${at}.params`, "from and to are the same station, so the span has no length");
    }

    if (s.op === "thread_wrap") {
      if (s.params.pitch_mm !== undefined && s.params.turns !== undefined) {
        err(`${at}.params`, "give pitch_mm or turns, not both");
      }
      threadStarted = true;
    }

    // A wire wrap that gives its turns must have room for them side by side. The wire's middle runs from half a
    // diameter inside one end of the span to half a diameter inside the other, so the turns are (span - diameter) / turns apart.
    if (s.op === "wire_wrap" && s.params.turns !== undefined && material?.kind === "wire" && zone_mm !== undefined) {
      const span = Math.abs(s.params.to - s.params.from) * zone_mm;
      const d = material.diameter_mm;
      const pitch = (span - d) / s.params.turns;
      if (pitch < d * (1 - WIRE_PITCH_TOLERANCE)) {
        err(
          `${at}.params.turns`,
          `${s.params.turns} turns of a wire ${d.toFixed(2)} mm across would lie on each other in the ${span.toFixed(2)} mm from station ${s.params.from} to ${s.params.to}: ` +
            `touching turns make ${Math.max(0, span / d - 1).toFixed(2)} there, so give fewer turns, or none for touching turns`,
        );
      }
    }

    // The butts of a tail lie in front of the place its fibers leave the armature.
    if (s.op === "tail_tie_in" && s.params.tagTo !== undefined && !(s.params.tagTo < s.params.station)) {
      err(`${at}.params.tagTo`, `the butts of a tail are bound down in front of it: tagTo ${s.params.tagTo} has to be less than station ${s.params.station}`);
    }

    // The thread that binds a wire goes out over its tag to tagTo, and comes back to threadTo.
    if (s.op === "tie_in" && s.params.threadTo !== undefined) {
      const { station, tagTo, threadTo, pointing } = s.params;
      const path = `${at}.params.threadTo`;
      if (material !== undefined && material.kind !== "wire") {
        err(path, `threadTo is for a wire that is tied in, and "${s.params.material}" is a ${material.kind}`);
      } else if (tagTo === undefined) {
        err(path, "threadTo is where the thread is left once it has gone out over the wire to tagTo and come back, so the step needs a tagTo");
      } else if (pointing === "front") {
        err(path, "threadTo is for a wire whose free end points to the rear");
      } else if (!(threadTo > tagTo && threadTo <= station)) {
        err(path, `the thread is left behind tagTo ${tagTo} and no further back than station ${station}, got threadTo ${threadTo}`);
      }
    }

    // How long a bunch of fibers is at its two ends. The butts are bound down behind tips that point to the front, and stand free past that.
    if (s.op === "tie_in") {
      const { station, tagTo, pointing, length, buttLength } = s.params;
      const inBunch = material === undefined || BUNCH_KINDS.includes(material.kind);
      const noBunch = (field: string): string => `${field} is for a bunch of fibers, and "${s.params.material}" is a ${material?.kind}`;
      if (length !== undefined && !inBunch) err(`${at}.params.length`, noBunch("length"));
      if (buttLength !== undefined) {
        const path = `${at}.params.buttLength`;
        if (!inBunch) err(path, noBunch("buttLength"));
        else if (pointing !== "front") err(path, 'only a bunch whose tips point to the front can leave its butts free, so give it pointing "front"');
        else if (tagTo === undefined) err(path, "the butts are left free past the turns that bind the bunch, so the step needs a tagTo to say how far those go");
        else if (!(tagTo > station)) err(`${at}.params.tagTo`, `the butts of a bunch that points to the front are bound down behind it: tagTo ${tagTo} has to be more than station ${station}`);
      }
    }

    if (s.op === "herl_wrap" && s.params.twistWithThread === true && !threadStarted) {
      err(`${at}.params.twistWithThread`, "the herls are twisted up with a loop of the thread in hand, and no thread is on the armature yet; add a thread_wrap first");
    }

    if (s.op === "fiber_wrap" && s.params.count !== undefined && s.params.twistFibers === true) {
      err(`${at}.params.count`, "count is of fibers that lie side by side in a flat band, and a band with twistFibers has as many as its ropes take; give one or the other");
    }

    if (s.op === "whip_finish" && s.params.material === undefined && !threadStarted) {
      err(`${at}.params`, "no thread is on the armature yet; add a thread_wrap first or name a material");
    }

    if (s.op === "bead" && material?.kind === "bead" && armature && radius !== undefined) {
      if (material.bore_mm <= 2 * radius) {
        err(
          `${at}.params.material`,
          `bead bore ${material.bore_mm} mm will not slide over the ${armature.kind} (${(2 * radius).toFixed(2)} mm)`,
        );
      }
      if (armature.kind === "hook" && armature.points > 1) {
        warn(`${at}`, "a bead cannot pass the bends of a double or treble hook");
      }
    }

    if ((s.op === "fiber_wrap" || s.op === "herl_wrap" || s.op === "dubbing_body") && radius !== undefined) {
      const rMax = profileMaxRadius_mm(s.params.profile);
      if (rMax <= radius) {
        warn(`${at}.params.profile`, `profile peaks at ${rMax} mm, inside the bare armature (${radius.toFixed(2)} mm), so nothing will show`);
      }
    }

    if (s.op === "wing_case") {
      const tied = earlier.get(s.params.tieIn);
      if (tied === undefined) err(`${at}.params.tieIn`, `no earlier step with id "${s.params.tieIn}"`);
      else if (tied.op !== "tie_in") err(`${at}.params.tieIn`, `step "${s.params.tieIn}" is a ${tied.op}; a wing case folds over a tie_in`);
      else {
        // Folded from the butts, the tips are all there is for the legs of both sides. So the bunch has to say how many it has: how many one has that does not say is the generator's to know.
        const { buttLength, count } = tied.params;
        const { legsFromTips } = s.params;
        if (buttLength !== undefined && legsFromTips !== undefined && legsFromTips > 0) {
          if (count === undefined) err(`${at}.params.legsFromTips`, `the legs are the tips of "${s.params.tieIn}", which does not say how many fibers it has; give it a count`);
          else if (2 * legsFromTips > count) err(`${at}.params.legsFromTips`, `${legsFromTips} legs on each side take ${2 * legsFromTips} tips, and "${s.params.tieIn}" has ${count} fibers`);
        }
      }
    }

    if (s.op === "head_cement") {
      const op = earlier.get(s.params.on)?.op;
      if (op === undefined) err(`${at}.params.on`, `no earlier step with id "${s.params.on}"`);
      else if (op !== "whip_finish") err(`${at}.params.on`, `step "${s.params.on}" is a ${op}; head cement goes on a whip_finish`);
    }

    earlier.set(s.id, s);
  });

  return issues;
}

/* ------------------------------------------------------------------ */
/* One call for the app: parse, then check                             */
/* ------------------------------------------------------------------ */

export type ValidationResult = { ok: true; pattern: Pattern; issues: Issue[] } | { ok: false; issues: Issue[] };

export function validatePattern(raw: unknown, armatures: ArmatureLibrary, materials: MaterialLibrary): ValidationResult {
  const parsed = Pattern.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        level: "error" as const,
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    };
  }
  const issues = checkPattern(parsed.data, armatures, materials);
  if (issues.some((issue) => issue.level === "error")) return { ok: false, issues };
  return { ok: true, pattern: parsed.data, issues };
}
