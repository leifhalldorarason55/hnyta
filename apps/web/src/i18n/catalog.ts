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
  "station.hint.hook": "Drag the station slider or double-tap the hook to focus on a station.",
  "station.hint.tube": "Drag the station slider or double-tap the tube to focus on a station.",
  "station.hint.short.hook": "Double-tap the hook to focus on a station.",
  "station.hint.short.tube": "Double-tap the tube to focus on a station.",
  "station.front": "Front",
  "station.rear": "Rear",
  "view.reset": "Whole fly",
  "view.inside": "Look inside",
  "view.xray": "X-ray",
  "view.xray.line": "See-through, to show what is covered.",
  "view.label.hook": "3D view of the hook. Drag to turn it, pinch or scroll to zoom. With the keyboard, arrow keys move it, Shift and an arrow key turn it, and plus and minus zoom.",
  "view.label.tube": "3D view of the tube. Drag to turn it, pinch or scroll to zoom. With the keyboard, arrow keys move it, Shift and an arrow key turn it, and plus and minus zoom.",
  "webgl.missing": "This browser cannot show 3D graphics, so the fly cannot be drawn here.",
  "play.pause": "Pause",
  "play.play": "Play",
  "play.back": "Back",
  "play.next": "Next",
  "play.repeat": "Replay step",
  "play.speed": "Speed",
  "play.speed.value": "{speed}×",
  "play.slider": "Tying progress",
  "play.at.slide": "Step {step} of {steps}, {operation}: {share} of the way on",
  "play.at.wind": "Step {step} of {steps}, {operation}: turn {turn} of {turns}",
  "play.at.nip": "Step {step} of {steps}, {operation}: ends nipped off, {share}",
  "play.at.push": "Step {step} of {steps}, {operation}: {share} pushed in",
  "play.at.lay": "Step {step} of {steps}, {operation}: fibers laid in place, {share}",
  "play.at.bring": "Step {step} of {steps}, {operation}: wire laid in place, {share}",
  "play.at.take": "Step {step} of {steps}, {operation}: free end taken up, {share}",
  "play.at.loop": "Step {step} of {steps}, {operation}: loop of thread made, {share}",
  "play.at.twist": "Step {step} of {steps}, {operation}: twisted into a rope, {share}",
  "play.at.grow": "Step {step} of {steps}, {operation}: body built up, turn {turn} of {turns}",
  "play.at.part": "Step {step} of {steps}, {operation}: tips parted to both sides, {share}",
  "play.at.fold": "Step {step} of {steps}, {operation}: folded over the body, {share}",
  "play.at.tie": "Step {step} of {steps}, {operation}: tied down, turn {turn} of {turns}",
  "play.at.set": "Step {step} of {steps}, {operation}: tips set in place, {share}",
  "play.at.bind": "Step {step} of {steps}, {operation}: tied in, turn {turn} of {turns}",
  "play.at.lead": "Step {step} of {steps}, {operation}: thread taken ahead, turn {turn} of {turns}",
  "play.at.lift": "Step {step} of {steps}, {operation}: ends lifted, {share}",
  "play.at.snip": "Step {step} of {steps}, {operation}: scissors brought in, {share}",
  "play.at.trim": "Step {step} of {steps}, {operation}: excess trimmed, {share}",
  "play.at.break": "Step {step} of {steps}, {operation}: wire broken off, {share}",
  "play.at.touch": "Step {step} of {steps}, {operation}: drop brought to the thread, {share}",
  "play.at.spread": "Step {step} of {steps}, {operation}: drop spreading round the thread, {share}",
  "play.at.reach": "Step {step} of {steps}, {operation}: thread taken up, {share}",
  "play.at.over": "Step {step} of {steps}, {operation}: thread brought over, {share}",
  "play.at.rest": "Step {step} of {steps}, {operation}: thread let hang, {share}",
  "play.at.cut": "Step {step} of {steps}, {operation}: thread cut, {share}",
  "fps.value": "Frames per second while the fly is played: {fps}",
  "fps.waiting": "Frames per second while the fly is played: not counted yet",
  "step.now": "Where the tying is",
  "step.place": "Step {step} of {steps}: {operation}",
  "step.material": "({material})",
  // Under a step's heading: the library's own label of what the step is made with.
  "step.with": "Material: {material}",
  // An action of a step that has several, as a screen reader is told it. On the page the list numbers them.
  "step.action": "{number}. {action}",
  // The name of a step's text where it is too long for its place and scrolls.
  "step.text": "Instruction",
  "step.gap.one": "Step {step} is not drawn yet.",
  "step.gap.many": "Steps {first} to {last} are not drawn yet.",
  "step.bare.hook": "The bare hook, with nothing on it yet.",
  "step.bare.tube": "The bare tube, with nothing on it yet.",
  "step.finished": "The finished fly",
  "step.finished.soFar": "The fly so far, with {drawn} of its {total} steps drawn",
  // It stands on a button, and breaks only after its colon where a phone has no room for it on one line.
  "steps.summary": "Steps\u00a0drawn: {drawn}\u00a0of\u00a0{total}",
  "steps.list": "Steps",
  "step.drawn": "Drawn",
  "step.notDrawn": "Not drawn yet",
  "step.refused": "Could not be drawn",
  "step.plainShape": "A plain shape for now",
  "step.seated.bead": "Moved to rest against the bead",
  "step.seated.bore": "Pushed into the bead",
  "step.seated.hole": "Wound on in under the edge of the bead",
  "step.seated.room": "Moved back to leave room behind the bead",
  "step.seated.tips": "Moved to end behind the tips of the fibers",
  "op.bead": "Bead",
  "op.thread_wrap": "Thread wrap",
  "op.wire_wrap": "Wire wrap",
  "op.tail_tie_in": "Tail tie-in",
  "op.tie_in": "Tie-in",
  "op.fiber_wrap": "Fiber wrap",
  "op.herl_wrap": "Herl wrap",
  "op.dubbing_body": "Dubbed body",
  "op.rib_helix": "Rib",
  "op.hackle_palmer": "Palmered hackle",
  "op.hackle_collar": "Hackle collar",
  "op.wing_case": "Wing case",
  "op.whip_finish": "Whip finish",
  "op.head_cement": "Head cement",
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
  "station.hint.hook": "Dragðu staðsetningarsleðann eða pikkaðu tvisvar á öngulinn til að skoða einn stað nánar.",
  "station.hint.tube": "Dragðu staðsetningarsleðann eða pikkaðu tvisvar á túpuna til að skoða einn stað nánar.",
  "station.hint.short.hook": "Pikkaðu tvisvar á öngulinn til að skoða nánar.",
  "station.hint.short.tube": "Pikkaðu tvisvar á túpuna til að skoða nánar.",
  "station.front": "Framan",
  "station.rear": "Aftan",
  "view.reset": "Öll flugan",
  "view.inside": "Horft inn í fluguna",
  "view.xray": "Röntgen",
  "view.xray.line": "Gegnsæ, svo það sem er undir sjáist.",
  "view.label.hook": "Þrívíddarmynd af önglinum. Dragðu til að snúa honum, klíptu eða skrunaðu til að þysja. Með lyklaborði færa örvalyklar hann, Shift og örvalykill snúa honum, og plús og mínus þysja.",
  "view.label.tube": "Þrívíddarmynd af túpunni. Dragðu til að snúa henni, klíptu eða skrunaðu til að þysja. Með lyklaborði færa örvalyklar hana, Shift og örvalykill snúa henni, og plús og mínus þysja.",
  "webgl.missing": "Þessi vafri getur ekki sýnt þrívíddarmyndir, svo ekki er hægt að teikna fluguna hér.",
  "play.pause": "Gera hlé",
  "play.play": "Spila",
  "play.back": "Til baka",
  "play.next": "Áfram",
  "play.repeat": "Endurtaka skref",
  "play.speed": "Hraði",
  "play.speed.value": "{speed}×",
  "play.slider": "Framvinda hnýtingar",
  "play.at.slide": "Skref {step} af {steps}, {operation}: {share} af leiðinni",
  "play.at.wind": "Skref {step} af {steps}, {operation}: vafningur {turn} af {turns}",
  "play.at.nip": "Skref {step} af {steps}, {operation}: endar klipnir af, {share}",
  "play.at.push": "Skref {step} af {steps}, {operation}: ýtt inn, {share}",
  "play.at.lay": "Skref {step} af {steps}, {operation}: fanir lagðar á sinn stað, {share}",
  "play.at.bring": "Skref {step} af {steps}, {operation}: vír lagður á sinn stað, {share}",
  "play.at.take": "Skref {step} af {steps}, {operation}: lausi endinn tekinn upp, {share}",
  "play.at.loop": "Skref {step} af {steps}, {operation}: tvinnalykkja gerð, {share}",
  "play.at.twist": "Skref {step} af {steps}, {operation}: snúið saman í streng, {share}",
  "play.at.grow": "Skref {step} af {steps}, {operation}: búkur byggður upp, vafningur {turn} af {turns}",
  "play.at.part": "Skref {step} af {steps}, {operation}: oddum skipt til hliðanna, {share}",
  "play.at.fold": "Skref {step} af {steps}, {operation}: lagt fram yfir búkinn, {share}",
  "play.at.tie": "Skref {step} af {steps}, {operation}: hnýtt niður, vafningur {turn} af {turns}",
  "play.at.set": "Skref {step} af {steps}, {operation}: oddum komið fyrir, {share}",
  "play.at.bind": "Skref {step} af {steps}, {operation}: hnýtt inn, vafningur {turn} af {turns}",
  "play.at.lead": "Skref {step} af {steps}, {operation}: tvinninn færður fram, vafningur {turn} af {turns}",
  "play.at.lift": "Skref {step} af {steps}, {operation}: endum lyft, {share}",
  "play.at.snip": "Skref {step} af {steps}, {operation}: skærin borin að, {share}",
  "play.at.trim": "Skref {step} af {steps}, {operation}: afgangur klipptur, {share}",
  "play.at.break": "Skref {step} af {steps}, {operation}: vír brotinn af, {share}",
  "play.at.touch": "Skref {step} af {steps}, {operation}: dropi borinn að tvinnanum, {share}",
  "play.at.spread": "Skref {step} af {steps}, {operation}: dropinn dreifist um tvinnann, {share}",
  "play.at.reach": "Skref {step} af {steps}, {operation}: tvinninn tekinn upp, {share}",
  "play.at.over": "Skref {step} af {steps}, {operation}: tvinninn færður yfir, {share}",
  "play.at.rest": "Skref {step} af {steps}, {operation}: tvinninn látinn hanga, {share}",
  "play.at.cut": "Skref {step} af {steps}, {operation}: tvinninn klipptur, {share}",
  "fps.value": "Rammar á sekúndu meðan flugan spilast: {fps}",
  "fps.waiting": "Rammar á sekúndu meðan flugan spilast: ekki talið enn",
  "step.now": "Staða hnýtingar",
  "step.place": "Skref {step} af {steps}: {operation}",
  "step.material": "({material})",
  "step.with": "Efni: {material}",
  "step.action": "{number}. {action}",
  "step.text": "Leiðbeining",
  "step.gap.one": "Skref {step} er ekki teiknað enn.",
  "step.gap.many": "Skref {first} til {last} eru ekki teiknuð enn.",
  "step.bare.hook": "Ber öngull, ekkert komið á hann enn.",
  "step.bare.tube": "Ber túpa, ekkert komið á hana enn.",
  "step.finished": "Fullhnýtt fluga",
  "step.finished.soFar": "Flugan hingað til. Teiknuð skref: {drawn} af {total}",
  "steps.summary": "Teiknuð\u00a0skref: {drawn}\u00a0af\u00a0{total}",
  "steps.list": "Skref",
  "step.drawn": "Teiknað",
  "step.notDrawn": "Ekki teiknað enn",
  "step.refused": "Ekki hægt að teikna",
  "step.plainShape": "Einfalt form í bili",
  "step.seated.bead": "Fært upp að kúlunni",
  "step.seated.bore": "Ýtt inn í kúluna",
  "step.seated.hole": "Vafið áfram inn undir brún kúlunnar",
  "step.seated.room": "Fært aftur til að skilja eftir pláss aftan við kúluna",
  "step.seated.tips": "Fært svo að það endi aftan við oddana á fönunum",
  "op.bead": "Kúla",
  "op.thread_wrap": "Tvinnavafningur",
  "op.wire_wrap": "Vírvafningur",
  "op.tail_tie_in": "Stélfesting",
  "op.tie_in": "Festing",
  "op.fiber_wrap": "Trefjavafningur",
  "op.herl_wrap": "Fanavafningur",
  "op.dubbing_body": "Dubbaður búkur",
  "op.rib_helix": "Vöf",
  "op.hackle_palmer": "Fjöður vafin eftir búk",
  "op.hackle_collar": "Fjaðrakragi",
  "op.wing_case": "Vængslíður",
  "op.whip_finish": "Endahnútur",
  "op.head_cement": "Hauslakk",
};

export const CATALOGS = { en, is } as const satisfies Record<string, Catalog>;
export type Locale = keyof typeof CATALOGS;
export const LOCALES = Object.keys(CATALOGS) as readonly Locale[];
export const DEFAULT_LOCALE: Locale = "en";

/**
 * The locales to ask Intl for when a number with decimals is written, the
 * first it knows being used. Chromium knows no Icelandic and would write such a
 * number as the browser's own language does. Danish writes them as Icelandic
 * does, with a comma.
 */
export const DECIMALS: { readonly [L in Locale]: readonly string[] } = { en: ["en"], is: ["is", "da"] };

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
