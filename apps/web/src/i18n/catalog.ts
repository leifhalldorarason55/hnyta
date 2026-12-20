/**
 * Interface text for the app, one map per locale. Pattern text (names, step
 * text) does not live here: it comes from the pattern's own locale maps.
 *
 * English is the reference. Every other locale must have exactly its keys, and
 * a test checks that each string keeps the same {placeholders}. The Icelandic
 * strings are drafts that need review by a tier.
 */
const en = {
  "app.title": "Hnýta",
  "pattern.picker": "Pattern",
  "pattern.invalid": "This pattern could not be loaded. Details are in the browser console.",
  "pattern.none": "No pattern could be loaded.",
  "pattern.failedOption": "{file} (could not be loaded)",
  "armature.size": "Size {size}",
  "locale.picker": "Language",
  "locale.self": "English",
  "station.label": "Station",
  "station.valuetext": "{value}: 0 is the front, 1 the rear",
  "station.hint.hook": "Drag the slider or double-tap the hook to focus on a station.",
  "station.hint.tube": "Drag the slider or double-tap the tube to focus on a station.",
  "station.front": "Front",
  "station.rear": "Rear",
  "view.reset": "Whole fly",
  "view.label.hook": "3D view of the hook. Drag to turn it, pinch or scroll to zoom. With the keyboard, arrow keys move it, Shift and an arrow key turn it, and plus and minus zoom.",
  "view.label.tube": "3D view of the tube. Drag to turn it, pinch or scroll to zoom. With the keyboard, arrow keys move it, Shift and an arrow key turn it, and plus and minus zoom.",
  "webgl.missing": "This browser cannot show 3D graphics, so the fly cannot be drawn here.",
} as const;

export type MessageKey = keyof typeof en;
export type Catalog = Readonly<Record<MessageKey, string>>;

const is: Catalog = {
  "app.title": "Hnýta",
  "pattern.picker": "Uppskrift",
  "pattern.invalid": "Ekki tókst að hlaða þessari uppskrift. Nánar í vafraborðinu (console).",
  "pattern.none": "Ekki tókst að hlaða neinni uppskrift.",
  "pattern.failedOption": "{file} (ekki tókst að hlaða)",
  "armature.size": "Stærð {size}",
  "locale.picker": "Tungumál",
  "locale.self": "Íslenska",
  "station.label": "Staðsetning",
  "station.valuetext": "{value}: 0 er fremst, 1 aftast",
  "station.hint.hook": "Dragðu sleðann eða pikkaðu tvisvar á öngulinn til að skoða einn stað nánar.",
  "station.hint.tube": "Dragðu sleðann eða pikkaðu tvisvar á túpuna til að skoða einn stað nánar.",
  "station.front": "Framan",
  "station.rear": "Aftan",
  "view.reset": "Öll flugan",
  "view.label.hook": "Þrívíddarmynd af önglinum. Dragðu til að snúa honum, klíptu eða skrunaðu til að þysja. Með lyklaborði færa örvalyklar hann, Shift og örvalykill snúa honum, og plús og mínus þysja.",
  "view.label.tube": "Þrívíddarmynd af túpunni. Dragðu til að snúa henni, klíptu eða skrunaðu til að þysja. Með lyklaborði færa örvalyklar hana, Shift og örvalykill snúa henni, og plús og mínus þysja.",
  "webgl.missing": "Þessi vafri getur ekki sýnt þrívíddarmyndir, svo ekki er hægt að teikna fluguna hér.",
};

export const CATALOGS = { en, is } as const satisfies Record<string, Catalog>;
export type Locale = keyof typeof CATALOGS;
export const LOCALES = Object.keys(CATALOGS) as readonly Locale[];
export const DEFAULT_LOCALE: Locale = "en";

/** The interface locale for a browser's preferred languages: the first whose language we have, else English. */
export function pickLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split("-")[0];
    const hit = LOCALES.find((l) => l === language);
    if (hit) return hit;
  }
  return DEFAULT_LOCALE;
}

/** The {names} a message uses, sorted. */
export function placeholders(message: string): string[] {
  return [...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();
}

/** A message with its {placeholders} filled in. A placeholder with no value is left as it is. */
export function format(message: string, values: Readonly<Record<string, string | number>> = {}): string {
  return message.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}

/** The translate function for one locale. */
export function translator(locale: Locale) {
  const catalog: Catalog = CATALOGS[locale];
  return (key: MessageKey, values?: Readonly<Record<string, string | number>>): string => format(catalog[key], values);
}
export type Translate = ReturnType<typeof translator>;
