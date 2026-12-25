/**
 * What the app says of a pattern's steps, in the chosen language. Pure, so the
 * names are checked by the compiler and the rest by tests.
 *
 * - The step list: each step's operation name, its material, whether it is
 *   drawn while some are not, whether what is drawn is only a plain shape for
 *   now, and whether it was moved to rest against something or pushed into it.
 *   Over it stands how many steps are drawn, while some are not (listWords).
 * - The step being tied: its place in the pattern, its name (stepNames), the
 *   material it is made with (madeWith), and the pattern's own text for it as
 *   the actions it tells, one for each of its lines (actionsOf, stepLines).
 * - The fly at rest after its last step (finishedWords).
 * - What a screen reader is told when a button or a key moves the tying, or
 *   starts the step again (arrivalWords).
 * - The progress slider's spoken value (sliderWords).
 * - The speeds the tier can pick (speedWords).
 * - The stations a step is tied at (stationsOf).
 */
import type { Seated, StepOutcome } from "@hnyta/geometry";
import { resolveText, type Armature, type MaterialLibrary, type Pattern, type Step } from "@hnyta/schema";
import { DECIMALS, DEFAULT_LOCALE, translator, type Locale, type MessageKey, type Translate } from "./i18n/catalog";
import { isBare, whereAt, type Move, type PlayState, type Speed, type Timeline, type Where } from "./play";

/** Every operation's name in the catalog. A new operation in the schema fails to compile until it has one. */
export const OP_NAME: { readonly [Op in Step["op"]]: MessageKey } = {
  bead: "op.bead",
  thread_wrap: "op.thread_wrap",
  wire_wrap: "op.wire_wrap",
  tail_tie_in: "op.tail_tie_in",
  tie_in: "op.tie_in",
  fiber_wrap: "op.fiber_wrap",
  herl_wrap: "op.herl_wrap",
  dubbing_body: "op.dubbing_body",
  rib_helix: "op.rib_helix",
  hackle_palmer: "op.hackle_palmer",
  hackle_collar: "op.hackle_collar",
  wing_case: "op.wing_case",
  whip_finish: "op.whip_finish",
  head_cement: "op.head_cement",
};

/** What the list says of a step, while not every step is drawn (stateLine). */
export const STATE_TEXT: { readonly [Status in StepOutcome["status"]]: MessageKey } = {
  built: "step.drawn",
  not_built: "step.notDrawn",
  refused: "step.refused",
};

/** What the list says of a step that was moved: to rest against a bead, into a bead's bore, on into its hole over the wire in there, to leave room behind a bead, or to end behind the tips of a bunch. A new place to move one to fails to compile until it has a message. */
export const SEATED_TEXT: { readonly [Against in Seated["against"]]: MessageKey } = {
  bead: "step.seated.bead",
  bore: "step.seated.bore",
  hole: "step.seated.hole",
  room: "step.seated.room",
  tips: "step.seated.tips",
};

/**
 * The lines the list adds to a step the runner moved: one for each kind of
 * place it was moved to, however many of its ends were moved there. A step
 * that was not moved has none. A step that was moved and then refused has
 * them too: the move is part of why.
 */
export function seatedLines(outcome: StepOutcome): readonly MessageKey[] {
  const seated = "seated" in outcome ? (outcome.seated ?? []) : [];
  return [...new Set(seated.map((move) => SEATED_TEXT[move.against]))];
}

/**
 * Everything the list says of a step under its state: that it is drawn as a
 * plain shape for now, as a body shell is that has no fibers of its own on it
 * yet, and then the lines for a move (seatedLines).
 */
export function noteLines(outcome: StepOutcome): readonly MessageKey[] {
  const plain = outcome.status === "built" && outcome.kind === "shell" && !outcome.shell.fibers;
  return [...(plain ? (["step.plainShape"] as const) : []), ...seatedLines(outcome)];
}

/** The id of the material a step names, if it names one that is in the library. A whip finish may name none, and a wing case folds another step's. */
export function materialOf(step: Step, materials: MaterialLibrary): string | undefined {
  const id = "material" in step.params ? step.params.material : undefined;
  return id !== undefined && Object.prototype.hasOwnProperty.call(materials, id) ? id : undefined;
}

/**
 * The id of the material a built step is made with: the one it names, or the
 * one it takes from an earlier step, as a wing case its bunch and a whip finish
 * the thread in hand. None for a step that is not built, or whose material the
 * library does not have. A new kind of built step fails to compile until it
 * says which.
 */
export function madeWith(outcome: StepOutcome, materials: MaterialLibrary): string | undefined {
  if (outcome.status !== "built") return undefined;
  const id = ((): string => {
    switch (outcome.kind) {
      case "bead":
        return outcome.bead.material;
      case "thread":
      case "wire":
        return outcome.wrap.material;
      case "shell":
        return outcome.shell.material;
      case "tail":
        return outcome.tail.material;
      case "tie_in":
      case "wire_tie_in":
        return outcome.tieIn.material;
      case "rib":
        return outcome.rib.material;
      case "wing_case":
        return outcome.wingCase.material;
      case "whip":
        return outcome.whip.material;
      case "cement":
        return outcome.cement.material;
    }
  })();
  return Object.prototype.hasOwnProperty.call(materials, id) ? id : undefined;
}

/**
 * A step's text as the actions it tells, in the order they are done: one for
 * each of its lines that has words in it. A text of one line is one action.
 * The schema's header gives the rule.
 */
export const actionsOf = (text: string): readonly string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

/** The stations a step is tied at, as the pattern gives them: the first and the last of its span, or one station twice. What is tied in with a tag end is bound as far as that goes, and a head cement goes where the whip finish is that it names among `steps`, the pattern's. */
export function stationsOf({ params }: Step, steps: readonly Step[]): readonly [number, number] {
  if ("on" in params) {
    // The schema's checks hold it to be there.
    const whip = steps.find(({ id }) => id === params.on);
    if (whip?.op !== "whip_finish") throw new Error(`a head cement goes on a whip_finish, and "${params.on}" is none of the pattern's`);
    return [whip.params.station, whip.params.station];
  }
  const [a, b] = "station" in params ? [params.station, ("tagTo" in params ? params.tagTo : undefined) ?? params.station] : [params.from, params.to];
  return [Math.min(a, b), Math.max(a, b)];
}

/** How many of the steps are drawn, and how many there are. */
export function drawnCount(outcomes: readonly StepOutcome[]): { readonly drawn: number; readonly total: number } {
  return { drawn: outcomes.filter((outcome) => outcome.status === "built").length, total: outcomes.length };
}

/** What the list says of whether a step is drawn, or null once all of them are: then there is nothing left to tell. */
export function stateLine({ status }: StepOutcome, outcomes: readonly StepOutcome[]): MessageKey | null {
  const { drawn, total } = drawnCount(outcomes);
  return drawn === total ? null : STATE_TEXT[status];
}

/** What the button over the list says: what the list is of, or, while some of its steps are not drawn, how many are. */
export function listWords(outcomes: readonly StepOutcome[], { t, whole }: Words): string {
  const { drawn, total } = drawnCount(outcomes);
  return drawn === total ? t("steps.list") : t("steps.summary", { drawn: whole.format(drawn), total: whole.format(total) });
}

/** One language's messages and ways of writing numbers, made once and kept: making a number format is slow, and the slider's words are written many times a second. */
export interface Words {
  readonly locale: Locale;
  readonly t: Translate;
  /** A whole number, such as a step's place. */
  readonly whole: Intl.NumberFormat;
  /** A share from 0 to 1, in whole percent. */
  readonly percent: Intl.NumberFormat;
  /** A number with up to two decimals, and no more of them than it has. */
  readonly decimal: Intl.NumberFormat;
  /** A number with two decimals, also where they are noughts, as a station. */
  readonly hundredths: Intl.NumberFormat;
}

export function wordsOf(locale: Locale): Words {
  return {
    locale,
    t: translator(locale),
    whole: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    percent: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }),
    decimal: new Intl.NumberFormat(DECIMALS[locale], { maximumFractionDigits: 2 }),
    hundredths: new Intl.NumberFormat(DECIMALS[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  };
}

/** What a step is called while it is the one being tied. */
export interface StepName {
  readonly operation: string;
  /** Its material, in brackets, where another step has the same operation with another material: two tie-ins of a fly are not the same step. The progress slider says it. The page has every step's material on a line of its own (StepLines). */
  readonly material?: string;
}

/** A step's operation, or its place, with its material behind it where that is part of its name. */
const withMaterial = (words: string, material: string | undefined): string => (material === undefined ? words : `${words} ${material}`);

/** What each of a pattern's steps is called while it is the one being tied. */
export function stepNames(steps: readonly Step[], materials: MaterialLibrary, { locale, t }: Pick<Words, "locale" | "t">): readonly StepName[] {
  return steps.map((step) => {
    const operation = t(OP_NAME[step.op]);
    const material = materialOf(step, materials);
    const hasDouble = steps.some((other) => other.op === step.op && materialOf(other, materials) !== material);
    return material === undefined || !hasDouble ? { operation } : { operation, material: t("step.material", { material: resolveText(materials[material]!.label, locale, DEFAULT_LOCALE) }) };
  });
}

/** What the app shows of a step while it is the one being tied. */
export interface StepLines {
  /** The step's index in the pattern's steps. */
  readonly step: number;
  /** Its place in the pattern and its operation, as "Step 2 of 11: Wire wrap". The place counts every step of the pattern, drawn or not. */
  readonly place: string;
  /** What it is made with, as "Material: Lead wire, 0.38 mm": the library's own label, for every step that is made with a material, also one that takes it from an earlier step (madeWith). */
  readonly material?: string;
  /** That the steps right before it are not drawn yet, as "Steps 2 to 8 are not drawn yet.", where some are not: Next goes past them. */
  readonly gap?: string;
  /** The pattern's own instruction as the actions it tells (actionsOf): several are shown as a numbered list, one as it is. None for a step that has no text, which then shows its place alone. */
  readonly actions: readonly string[];
}

/** The lines of every step that can be the one being tied, in the timeline's order: a step that is not drawn never is. `outcomes` are the step runner's for the pattern's steps, and `names` is stepNames' for them. */
export function stepLines(
  pattern: Pick<Pattern, "defaultLocale" | "steps">,
  outcomes: readonly StepOutcome[],
  materials: MaterialLibrary,
  timeline: Timeline,
  names: readonly StepName[],
  { locale, t, whole }: Words,
): readonly StepLines[] {
  return timeline.parts.map(({ step }, part) => {
    const { text } = pattern.steps[step]!;
    const { operation } = names[step]!;
    const made = outcomes[step] && madeWith(outcomes[step], materials);
    const material = made === undefined ? undefined : t("step.with", { material: resolveText(materials[made]!.label, locale, DEFAULT_LOCALE) });
    const place = t("step.place", { step: whole.format(step + 1), steps: whole.format(names.length), operation });
    // The steps between the drawn one before it and this one, counted from 1.
    const [first, last] = [(timeline.parts[part - 1]?.step ?? -1) + 2, step];
    const gap = first === last ? t("step.gap.one", { step: whole.format(first) }) : t("step.gap.many", { first: whole.format(first), last: whole.format(last) });
    return { step, place, ...(material === undefined ? {} : { material }), ...(first <= last ? { gap } : {}), actions: text === undefined ? [] : actionsOf(resolveText(text, locale, pattern.defaultLocale)) };
  });
}

/** What the app says of the fly at rest after its last step: that it is finished, or, while some of its steps are not drawn, how many are. */
export function finishedWords(outcomes: readonly StepOutcome[], { t, whole }: Words): string {
  const { drawn, total } = drawnCount(outcomes);
  return drawn === total ? t("step.finished") : t("step.finished.soFar", { drawn: whole.format(drawn), total: whole.format(total) });
}

/**
 * What a screen reader is told once Back, Next, a key that does the same, a step
 * chosen in the list or "Replay step" has moved the tying to `state`: the step's
 * place and name, its material, the steps before it that are not drawn, and its
 * text, each action with its number where there are several, or, for
 * the fly at rest after its last step, `finished`, which is finishedWords'. When it has
 * come to rest with nothing on, it is that the armature is bare. The first step
 * is the current one there too, so its own words would say again what they said
 * when it was finished. Null with nothing to play. `lines` is stepLines' for
 * the same timeline.
 */
export function arrivalWords(state: PlayState, timeline: Timeline, lines: readonly StepLines[], finished: string, kind: Armature["kind"], { t, whole }: Words): string | null {
  const where = whereAt(timeline, state.progress);
  if (!where) return null;
  if (state.finished) return finished;
  if (isBare(state)) return t(kind === "tube" ? "step.bare.tube" : "step.bare.hook");
  const { place: at, material, gap, actions } = lines[where.part]!;
  const place = material === undefined ? at : `${at}. ${material}`;
  const told = actions.length === 1 ? actions : actions.map((action, i) => t("step.action", { number: whole.format(i + 1), action }));
  const more = [...(gap === undefined ? [] : [gap]), ...told];
  return more.length === 0 ? place : `${place}. ${more.join(" ")}`;
}

/** Something said to a screen reader, and the language it was said in. */
export interface Said {
  /** Counts what has been said, so the same words said again are new. */
  readonly id: number;
  readonly words: Words;
  readonly text: string;
}

/**
 * What was said, for as long as the page is in the language it was said in.
 * After that it is gone, and not said again in the new one: the tier has moved
 * nothing, and the old words would be read with the new language's sounds.
 */
export const stillSaid = (said: Said | null, words: Words): Said | null => (said?.words === words ? said : null);

/** What the progress slider says of each way a step goes on. A new move fails to compile until it has a message. */
export const MOVE_TEXT: { readonly [M in Move]: MessageKey } = {
  slide: "play.at.slide",
  wind: "play.at.wind",
  nip: "play.at.nip",
  push: "play.at.push",
  lay: "play.at.lay",
  bring: "play.at.bring",
  take: "play.at.take",
  loop: "play.at.loop",
  twist: "play.at.twist",
  grow: "play.at.grow",
  part: "play.at.part",
  fold: "play.at.fold",
  tie: "play.at.tie",
  set: "play.at.set",
  bind: "play.at.bind",
  lead: "play.at.lead",
  lift: "play.at.lift",
  snip: "play.at.snip",
  trim: "play.at.trim",
  break: "play.at.break",
  touch: "play.at.touch",
  spread: "play.at.spread",
  ahead: "play.at.lead",
  reach: "play.at.reach",
  over: "play.at.over",
  rest: "play.at.rest",
  hang: "play.at.rest",
  cut: "play.at.cut",
};

/** What the progress slider says of the step going on: which it is, and how far it is, in turns for what is wound, grown, bound, taken ahead or tied down and as a share for every other move. `names` is stepNames' for the pattern's steps. */
export function progressWords(where: Where, names: readonly StepName[], { t, whole, percent }: Words): string {
  const { operation, material } = names[where.step]!;
  return t(MOVE_TEXT[where.move], {
    step: whole.format(where.step + 1),
    steps: whole.format(names.length),
    operation: withMaterial(operation, material),
    turn: whole.format(where.turn),
    turns: whole.format(where.turns),
    share: percent.format(where.moved),
  });
}

/** What a speed is called where the tier picks one, as "0.25×". */
export const speedWords = (speed: Speed, { t, decimal }: Words): string => t("play.speed.value", { speed: decimal.format(speed) });

/** The progress slider's spoken value: the step going on (progressWords), or, for the fly at rest after its last step, `finished`, as the panel says it (finishedWords). Null with nothing to play. */
export function sliderWords(state: PlayState, timeline: Timeline, names: readonly StepName[], finished: string, words: Words): string | null {
  const where = whereAt(timeline, state.progress);
  if (!where) return null;
  return state.finished ? finished : progressWords(where, names, words);
}
