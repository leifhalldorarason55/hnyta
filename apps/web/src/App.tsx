import { resolveText } from "@hnyta/schema";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { PatternEntry } from "./content";
import { CONTENT } from "./content-files";
import { CATALOGS, DEFAULT_LOCALE, LOCALES, pickLocale, type Locale } from "./i18n/catalog";
import { SHORTCUTS, type PlayerKey } from "./keys";
import {
  hereAt,
  initialPlay,
  isElsewhere,
  nextPlay,
  NO_FRAMES,
  placeKey,
  SLIDER_STEP,
  sliderKey,
  sliderMoved,
  SPEEDS,
  type Here,
  type PlayEvent,
  type Speed,
  type Timeline,
  type Way,
} from "./play";
import { fitRoom, LEAST_LINES, moreBelow, shortOf, viewFloor, wholeLines, type Laid } from "./room";
import { surfaceReach } from "./scene/framing";
import { FOV_DEG, Scene, type FocusRequest, type PlayerLink } from "./scene/Scene";
import { scenePatternOf, type ScenePattern } from "./scene/sceneArmature";
import { sceneBox } from "./scene/sceneBox";
import { SceneBoundary, webglAvailable } from "./scene/SceneBoundary";
import { listAfter, scrollOnOpen, type ListEvent } from "./stepList";
import { StepNow } from "./StepText";
import { arrivalWords, drawnCount, finishedWords, listWords, materialOf, noteLines, OP_NAME, sliderWords, speedWords, stateLine, stationsOf, stepLines, stepNames, stillSaid, wordsOf, type Said } from "./steps";
import { usePlayerKeys } from "./usePlayerKeys";
import { INSIDE, isHintShown, nextView, type View } from "./view";

const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

function firstFile(patterns: readonly PatternEntry[]): string | null {
  return (patterns.find((p) => p.ok) ?? patterns[0])?.file ?? null;
}

function useReducedMotion(): boolean {
  const query = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null, []);
  const [reduced, setReduced] = useState(() => query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [query]);
  return reduced;
}

/** Where the slider sits before anyone has focused on a station. */
const START_STATION = 0.5;

/** The timeline of a pattern that could not be drawn. */
const NOTHING_DRAWN: Timeline = { parts: [], total_s: 0 };

/** True while the page's address ends in #fps, which shows the frame rate while the fly is played. */
function useFpsAsked(): boolean {
  const [asked, setAsked] = useState(() => window.location.hash === "#fps");
  useEffect(() => {
    const onChange = () => setAsked(window.location.hash === "#fps");
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return asked;
}

export function App() {
  const patterns = CONTENT.patterns;
  const [locale, setLocale] = useState<Locale>(() =>
    pickLocale(navigator.languages.length > 0 ? navigator.languages : [navigator.language]),
  );
  const [file, setFile] = useState<string | null>(() => firstFile(patterns));
  const [station, setStation] = useState(START_STATION);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  /** How the fly is looked at. It is no part of the playing, which goes on as it was (view.ts). */
  const [view, setView] = useState<View>("normal");
  const [resetId, setResetId] = useState(0);
  const [sceneFailed, setSceneFailed] = useState(false);
  /** The labelled view takes keyboard focus, so the focused element carries the view's name and its key help. */
  const [viewElement, setViewElement] = useState<HTMLDivElement | null>(null);
  const focusIds = useRef(0);
  /** True until the tier focuses on a station the first time, by a double tap or by the slider. */
  const [unfocused, setUnfocused] = useState(true);
  const reducedMotion = useReducedMotion();
  const hasWebgl = useMemo(webglAvailable, []);
  const words = useMemo(() => wordsOf(locale), [locale]);
  const { t } = words;
  const fpsAsked = useFpsAsked();
  const player = useRef<PlayerLink>({ state: initialPlay(reducedMotion), last_ms: null, redraw: null, inPicture: null, show: null, showFps: null, fpsCount: NO_FRAMES });
  /** Mirrors player.state.playing, which changes only when the tier or the system acts, for the button's label. */
  const [playing, setPlaying] = useState(player.current.state.playing);
  /** Mirrors player.state.speed, which only the tier changes, for the picker. */
  const [speed, setSpeed] = useState(player.current.state.speed);
  const progressInput = useRef<HTMLInputElement>(null);
  /** The value the progress slider was last given, as it holds it, and whether a pointer is down on it (play.ts, sliderMoved). */
  const slider = useRef({ value: 0, held: false });
  const stepList = useRef<HTMLDetailsElement>(null);
  const fpsText = useRef<HTMLParagraphElement | null>(null);
  /** The last frame rate counted, kept so a change of language can write it again. */
  const lastFps = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const entry = patterns.find((p) => p.file === file) ?? null;

  const built = useMemo((): { ok: true; scene: ScenePattern } | { ok: false } | null => {
    if (!entry) return null;
    if (!entry.ok) return { ok: false };
    try {
      return { ok: true, scene: scenePatternOf(entry, CONTENT.materials) };
    } catch (error) {
      console.error(`The armature of ${entry.file} could not be built:`, error);
      return { ok: false };
    }
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    if (!entry.ok) console.error(`${entry.file} did not validate:`, entry.issues);
    else if (entry.warnings.length > 0) console.warn(`${entry.file} has warnings:`, entry.warnings);
  }, [entry]);

  // A step the geometry package refused is listed as "could not be drawn"; why goes to the console, in English.
  useEffect(() => {
    if (!entry?.ok || !built?.ok) return;
    for (const outcome of built.scene.steps) {
      if (outcome.status === "refused") console.error(`Step ${outcome.step.id} of ${entry.file} could not be drawn: ${outcome.reason}`);
    }
  }, [built, entry]);

  const showScene = hasWebgl && !sceneFailed && built?.ok === true && entry?.ok === true;
  const timeline = built?.ok ? built.scene.timeline : NOTHING_DRAWN;
  const patternSteps = entry?.ok ? entry.pattern.steps : null;
  const names = useMemo(() => stepNames(patternSteps ?? [], CONTENT.materials, words), [patternSteps, words]);
  const lines = useMemo(() => (entry?.ok && built?.ok ? stepLines(entry.pattern, built.scene.steps, CONTENT.materials, timeline, names, words) : []), [built, entry, names, timeline, words]);
  const finished = useMemo(() => finishedWords(built?.ok ? built.scene.steps : [], words), [built, words]);
  const [here, setHere] = useState<Here>(() => hereAt(timeline, player.current.state, reducedMotion));
  /** The same, as it is at this moment: React's own follows when it next draws the page. */
  const hereNow = useRef(here);
  /** What a screen reader was told after the tier moved the tying with a button. Null again once that is no longer so (play.ts, isElsewhere). */
  const [lastSaid, setLastSaid] = useState<Said | null>(null);
  const said = stillSaid(lastSaid, words);
  const saidIds = useRef(0);

  /** The cell of the step being tied. The text in it has a room of its own, and a longer one scrolls inside that (room.ts). */
  const nowCell = useRef<HTMLDivElement>(null);
  /** The steps whose text is taller than its room, by their index, as "5,8". */
  const [tooTall, setTooTall] = useState("");
  /** The box the whole-fly view holds, which says how low the view may get before the fly is drawn smaller. */
  const held = useMemo(() => (built?.ok ? sceneBox(built.scene.armature, built.scene.layers, surfaceReach(built.scene.surface), FOV_DEG).held : null), [built]);

  /** Shows the mark under the text of the step being tied while it goes on below what shows of it. */
  const markMore = useCallback(() => {
    const cell = nowCell.current;
    const text = cell?.querySelector<HTMLElement>(":scope > div:not(.off) .text");
    cell?.toggleAttribute("data-more", !!text && moreBelow({ top: text.scrollTop, height: text.clientHeight, content: text.scrollHeight }));
  }, []);

  /**
   * Gives the text its room (room.ts): all that the longest needs where that costs nothing, and else the most that costs
   * no more than three lines do, in whole lines, over a strip for the mark. A text that was scrolled keeps its place.
   */
  const fitText = useCallback(() => {
    const cell = nowCell.current;
    const main = cell?.closest(".main");
    const [view, panel, play] = [main?.querySelector(".view"), cell?.closest<HTMLElement>(".panel"), main?.querySelector(".play")];
    const rows = [...(main?.querySelectorAll(".station, .reset") ?? [])];
    const texts = [...(cell?.querySelectorAll<HTMLElement>(".text") ?? [])];
    if (!cell || !view || !panel || !play || texts.length === 0) return;
    const tops = texts.map((text) => text.scrollTop);
    cell.style.removeProperty("--room");
    cell.removeAttribute("data-scrolls");
    const needed = Math.max(...texts.map((text) => text.scrollHeight));
    const line = parseFloat(getComputedStyle(texts[0]!).lineHeight) || 0;
    const least = LEAST_LINES * line;
    /** The panel's own padding at its foot: a control whose foot is in it is at the very edge of what is seen. */
    const foot = parseFloat(getComputedStyle(panel).paddingBottom) || 0;
    /** The page as it is laid out now. Where the panel scrolls by itself, it is measured as if it were at its top. */
    const laid = (): Laid => {
      const [viewBox, panelBox] = [view.getBoundingClientRect(), panel.getBoundingClientRect()];
      const seen = Math.min(panelBox.bottom, window.innerHeight) - foot - panel.scrollTop;
      return {
        view: viewBox.height,
        floor: viewFloor(held, FOV_DEG, viewBox.width),
        pageOver: document.documentElement.scrollHeight - window.innerHeight,
        playOver: play.getBoundingClientRect().bottom - seen,
        stationOver: Math.max(...rows.map((row) => row.getBoundingClientRect().bottom)) - seen,
      };
    };
    if (needed > Math.ceil(least) && shortOf(laid()) > 0) {
      // Some text is too long: the strip for the mark lies under every one, so it is part of what the room costs.
      cell.setAttribute("data-scrolls", "");
      const room = fitRoom(needed, least, line, (room) => {
        cell.style.setProperty("--room", `${room}px`);
        return laid();
      });
      if (room < Math.ceil(needed)) cell.style.setProperty("--room", `${wholeLines(room, line)}px`);
      else cell.style.removeProperty("--room");
    }
    texts.forEach((text, i) => (text.scrollTop = tops[i]!));
    setTooTall(texts.filter((text) => text.scrollHeight > text.clientHeight + 1).map((text) => text.dataset.step).join(","));
    markMore();
  }, [held, markMore]);
  // Before the page is painted, and again when the window changes: a new language or pattern has other texts, and another window other room.
  useLayoutEffect(() => {
    fitText();
    window.addEventListener("resize", fitText);
    return () => window.removeEventListener("resize", fitText);
  }, [fitText, lines]);
  // A step's text starts at its top: the last one may have been scrolled. So does the first step's on the bare hook, where it is the current one too, and every text in a new language or of another pattern.
  const place = placeKey(here);
  useLayoutEffect(() => {
    for (const text of nowCell.current?.querySelectorAll(".text") ?? []) text.scrollTop = 0;
    markMore();
  }, [place, lines, markMore]);

  /** Applies a play event: the state changes, the slider shows it, and the scene draws it. */
  const send = useCallback((event: PlayEvent) => {
    const link = player.current;
    const next = nextPlay(link.state, event);
    // Time starts afresh after any change the tier or the system makes, so the next frame does not jump.
    link.last_ms = null;
    if (next === link.state) return;
    link.state = next;
    setPlaying(next.playing);
    setSpeed(next.speed);
    link.show?.(next.progress);
    link.redraw?.();
  }, []);

  const showWhole = () => {
    setFocus(null);
    setResetId((id) => id + 1);
  };
  /** Goes back to the whole fly when the step a button has led to is out of the picture, as when the tier has zoomed in elsewhere: the view would stand still for as long as that step repeats. */
  const showStep = () => {
    const { step: at } = hereNow.current;
    if (at !== null && patternSteps && player.current.inPicture?.(stationsOf(patternSteps[at]!, patternSteps)) === false) showWhole();
  };

  /** Applies Back, Next, a step chosen in the list or "Replay step", and has what it leads to read out, once: a step that repeats by itself is not said again. */
  const goBy = (event: Extract<PlayEvent, { type: "step" | "goTo" | "repeat" }>) => {
    const before = player.current.state;
    send(event);
    const now = player.current.state;
    if (now === before || !entry?.ok) return;
    showStep();
    const text = arrivalWords(now, timeline, lines, finished, entry.armature.kind, words);
    saidIds.current += 1;
    setLastSaid(text === null ? null : { id: saidIds.current, words, text });
  };
  const step = (way: Way) => goBy({ type: "step", way, timeline, reducedMotion });
  /** Applies the speed picked, by the value of its option. */
  const pickSpeed = (value: string) => {
    const picked = SPEEDS.find((one): one is Speed => String(one) === value);
    if (picked !== undefined) send({ type: "speed", speed: picked });
  };
  /** Applies the button that is Pause or Play. From the fly at rest, Play leads to the first step. */
  const pauseOrPlay = () => {
    const { finished: atRest } = player.current.state;
    send(playing ? { type: "pause" } : { type: "play", timeline });
    if (atRest) showStep();
  };

  // Reduced motion switched on pauses the fly. Switched off, it stays as it is until the tier presses Play, Back or Next, or chooses a step.
  useEffect(() => {
    if (reducedMotion) send({ type: "reducedMotion" });
  }, [reducedMotion, send]);

  // A hidden page draws no frames; when it is shown again, time starts afresh.
  useEffect(() => {
    const onVisibility = () => {
      player.current.last_ms = null;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /**
   * Shows where the tying is, outside the scene. The slider's thumb and spoken
   * value are set here, not by React, because they change every frame while
   * the fly is played; the spoken value is rewritten only when its words
   * change. React hears only of another step, of the armature being bare or no
   * longer bare, or of Back or Next coming or going.
   */
  const showProgress = useCallback(
    (progress: number) => {
      const next = hereAt(timeline, player.current.state, reducedMotion);
      const last = hereNow.current;
      if (isElsewhere(next, last) || next.back !== last.back || next.next !== last.next) {
        hereNow.current = next;
        setHere(next);
        // goBy, which moves the tying through here, says the new one after this.
        if (isElsewhere(next, last)) setLastSaid(null);
      }
      const input = progressInput.current;
      const text = sliderWords(player.current.state, timeline, names, finished, words);
      if (!input || text === null) return;
      input.value = String(progress);
      slider.current.value = Number(input.value);
      if (input.getAttribute("aria-valuetext") !== text) input.setAttribute("aria-valuetext", text);
    },
    [finished, names, reducedMotion, timeline, words],
  );
  // Before the page is painted, so another pattern never shows the last one's step for a moment.
  useLayoutEffect(() => {
    player.current.show = showProgress;
    showProgress(player.current.state.progress);
  }, [showProgress]);

  /** The frame rate, written straight into its line about once a second. It is not a live region: nothing reads it out. */
  const fpsLine = useCallback(
    (fps: number | null) => (fps === null ? t("fps.waiting") : t("fps.value", { fps: words.whole.format(fps) })),
    [t, words],
  );
  const showFps = useCallback(
    (fps: number) => {
      lastFps.current = fps;
      if (fpsText.current) fpsText.current.textContent = fpsLine(fps);
    },
    [fpsLine],
  );
  /** Fills the line whenever it is put on the page, and again in a new language: a view drawn afresh starts with its words. */
  const fpsRef = useCallback(
    (element: HTMLParagraphElement | null) => {
      fpsText.current = element;
      if (element) element.textContent = fpsLine(lastFps.current);
    },
    [fpsLine],
  );
  useEffect(() => {
    player.current.showFps = fpsAsked ? showFps : null;
  }, [fpsAsked, showFps]);
  // Asked for or put away, the frame rate starts afresh: no frames counted before, and no old reading on the line.
  useEffect(() => {
    player.current.fpsCount = NO_FRAMES;
    lastFps.current = null;
  }, [fpsAsked]);

  /** A finger or a mouse button down on the slider pauses the fly where it is, even before the slider moves. */
  const holdSlider = () => {
    slider.current.held = true;
    send({ type: "seek", progress: player.current.state.progress });
  };
  // A pointer that came down on the slider can be lifted anywhere.
  useEffect(() => {
    const letGo = () => {
      slider.current.held = false;
    };
    window.addEventListener("pointerup", letGo, true);
    window.addEventListener("pointercancel", letGo, true);
    return () => {
      window.removeEventListener("pointerup", letGo, true);
      window.removeEventListener("pointercancel", letGo, true);
    };
  }, []);
  const onSliderChange = (input: HTMLInputElement) => {
    const { value: from, held } = slider.current;
    const progress = sliderMoved(timeline, player.current.state.progress, { from, to: Number(input.value), held });
    if (progress !== null) send({ type: "seek", progress });
  };
  /** The slider's keys go from notch to notch and from step to step (play.ts, sliderKey), not by the browser's own even steps. */
  const onSliderKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const progress = sliderKey(timeline, player.current.state.progress, event.key);
    if (progress === null) return;
    event.preventDefault();
    send({ type: "seek", progress });
  };

  const choosePattern = (next: string) => {
    setFile(next);
    setFocus(null);
    setStation(START_STATION);
    setLastSaid(null);
    send({ type: "patternChanged" });
  };

  const focusOn = useCallback((s: number) => {
    setStation(s);
    setUnfocused(false);
    focusIds.current += 1;
    setFocus({ station: s, id: focusIds.current });
  }, []);

  /** A key of a page-turner does what the button does (keys.ts). */
  const onPlayerKey = (key: PlayerKey) => {
    tellList({ type: "player", inside: !!stepList.current?.contains(document.activeElement) });
    if (key === "pauseOrPlay") pauseOrPlay();
    else step(key);
  };
  const moveFocus = usePlayerKeys(showScene && lines.length > 0 ? onPlayerKey : null);

  /** Puts the open list of steps away when an event says so (stepList.ts). */
  const tellList = useCallback((event: ListEvent) => {
    const list = stepList.current;
    if (!list?.open) return;
    const after = listAfter(event);
    if (after.open) return;
    list.open = false;
    const button = list.querySelector("summary");
    if (after.focusButton && button) moveFocus(button);
  }, [moveFocus]);

  // An instruction that had the focus hands it to the next step's, where that scrolls too: its own is hidden with the step, and the focus would fall to the page.
  useLayoutEffect(() => {
    const [cell, had] = [nowCell.current, document.activeElement];
    if (!cell || !(had instanceof HTMLElement) || !had.classList.contains("text") || !cell.contains(had)) return;
    const text = cell.querySelector<HTMLElement>(":scope > div:not(.off) .text[tabindex]");
    if (text && text !== had) moveFocus(text);
  }, [here.step, moveFocus]);
  /** Has the list show the step being tied as it opens (stepList.ts). Only the list scrolls: the page stays where it is. */
  const showCurrentStep = () => {
    const list = stepList.current?.open ? stepList.current.querySelector("ol") : null;
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]');
    // The list is positioned, so a step's offset is from the list's own top.
    if (list && current) list.scrollTop = scrollOnOpen({ height: list.clientHeight, content: list.scrollHeight }, { top: current.offsetTop, height: current.offsetHeight });
  };
  // On the window and before anything else, so what is pressed cannot keep the press to itself, as the 3D view might.
  useEffect(() => {
    const onPress = (event: PointerEvent) => tellList({ type: "press", inside: event.target instanceof Node && !!stepList.current?.contains(event.target) });
    window.addEventListener("pointerdown", onPress, true);
    return () => window.removeEventListener("pointerdown", onPress, true);
  }, [tellList]);

  const onSceneError = useCallback(() => setSceneFailed(true), []);

  const kind = entry?.ok ? entry.armature.kind : null;
  /** What the view that is on shows, in words, or nothing for the plain fly. */
  const shownLine = INSIDE.find((one) => one.view === view)?.line;
  const steps = built?.ok ? built.scene.steps : [];
  const { drawn, total } = drawnCount(steps);
  const notice = !hasWebgl || sceneFailed ? t("webgl.missing") : patterns.length === 0 ? t("pattern.none") : t("pattern.invalid");

  return (
    <div className="app">
      <header className="bar">
        <h1>{t("app.title")}</h1>
        <label className="pick pattern">
          <span className="sr-only">{t("pattern.picker")}</span>
          <select value={file ?? ""} onChange={(e) => choosePattern(e.target.value)} disabled={patterns.length === 0}>
            {patterns.map((p) => (
              <option key={p.file} value={p.file}>
                {p.ok ? resolveText(p.pattern.name, locale, p.pattern.defaultLocale) : t("pattern.failedOption", { file: p.file })}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="main">
        {showScene && built?.ok && kind ? (
          <div
            ref={setViewElement}
            className="view scene"
            role="group"
            tabIndex={0}
            data-keys="view"
            aria-label={t(kind === "tube" ? "view.label.tube" : "view.label.hook")}
          >
            <SceneBoundary fallback={null} onError={onSceneError}>
              <Scene
                armature={built.scene.armature}
                layers={built.scene.layers}
                timeline={timeline}
                surface={built.scene.surface}
                player={player.current}
                view={view}
                focus={focus}
                resetId={resetId}
                reducedMotion={reducedMotion}
                onFocus={focusOn}
                keyTarget={viewElement}
              />
            </SceneBoundary>
            {/* On small screens, which have no room for the hint under the view: a shorter one lies over the view at first (view.ts). The
                style sheet shows one of the two hints, never both. */}
            {isHintShown({ tapped: !unfocused, bare: here.bare || timeline.parts.length === 0, view }) && <p className="hint">{t(kind === "tube" ? "station.hint.short.tube" : "station.hint.short.hook")}</p>}
            {/* Its words are written by fpsRef and showFps, not by React. */}
            {fpsAsked && <p className="fps" ref={fpsRef} />}
          </div>
        ) : (
          <div className="view">
            <p className="notice" role="alert">
              {notice}
            </p>
          </div>
        )}

        {/* Over the view but not inside it: there the 3D view's own keys would be theirs too. */}
        {showScene && built?.ok && built.scene.layers.length > 0 && (
          <>
            <div className="inside" role="group" aria-label={t("view.inside")}>
              {INSIDE.map(({ view: one, event, label, line }) => (
                <Fragment key={one}>
                  <button type="button" aria-pressed={view === one} aria-describedby={`inside-${one}`} onClick={() => setView((now) => nextView(now, event))}>
                    {t(label)}
                  </button>
                  <span id={`inside-${one}`} hidden>
                    {t(line)}
                  </span>
                </Fragment>
              ))}
            </div>
            {/* What one is looking at. A screen reader has it with the button. */}
            {shownLine && (
              <p className="inside-line" aria-hidden="true">
                {t(shownLine)}
              </p>
            )}
          </>
        )}

        <div className="panel">
          {showScene && entry?.ok && kind && (
            <>
              {lines.length > 0 && (
                <>
                  {/* Every step's lines take the same cell, all but the current one's kept invisible, so the cell is as tall as the
                      longest and nothing moves when the step changes. It is not a live region: while the fly plays, nothing reads it out.
                      A text of several actions is a numbered list. One that is taller than its room scrolls, and then takes the focus,
                      so a keyboard can scroll it too (StepText.tsx, room.ts). */}
                  <div ref={nowCell} className="now" role="group" aria-label={t("step.now")}>
                    {lines.map((line) => (
                      <StepNow key={line.step} line={line} current={line.step === here.step} scrolls={tooTall.split(",").includes(String(line.step))} label={t("step.text")} onScroll={markMore} />
                    ))}
                    <div className={here.step === null ? undefined : "off"}>
                      <p className="place">{finished}</p>
                    </div>
                  </div>
                  <p className="sr-only" role="status">
                    {said && <span key={said.id}>{said.text}</span>}
                  </p>
                  <div className="play">
                    {/* Left to right: this is time, not a place on the fly. Touching it pauses, even before it moves. */}
                    <input
                      ref={progressInput}
                      type="range"
                      min={0}
                      max={1}
                      step={SLIDER_STEP}
                      defaultValue={0}
                      aria-label={t("play.slider")}
                      onPointerDown={holdSlider}
                      onKeyDown={onSliderKey}
                      onChange={(e) => onSliderChange(e.currentTarget)}
                    />
                    {/* Like Back and Next it stays in reach of the keyboard where it does nothing. */}
                    <button type="button" className="replay" aria-disabled={here.step === null} onClick={() => goBy({ type: "repeat", timeline })}>
                      {t("play.repeat")}
                    </button>
                    {/* Back and Next stay in reach of the keyboard at their ends, where they do nothing: a button that is switched off
                        while it has the focus loses it. */}
                    <div className="moves">
                      <button type="button" aria-disabled={!here.back} aria-keyshortcuts={SHORTCUTS.back} onClick={() => step(-1)}>
                        {t("play.back")}
                      </button>
                      {/* Both labels take the same cell, so the button is as wide as the wider one and its neighbours never move. */}
                      <button type="button" className="toggle" aria-keyshortcuts={SHORTCUTS.pauseOrPlay} onClick={pauseOrPlay}>
                        <span className={playing ? undefined : "off"}>{t("play.pause")}</span>
                        <span className={playing ? "off" : undefined}>{t("play.play")}</span>
                      </button>
                      <button type="button" aria-disabled={!here.next} aria-keyshortcuts={SHORTCUTS.next} onClick={() => step(1)}>
                        {t("play.next")}
                      </button>
                    </div>
                  </div>
                </>
              )}
              <div className="station">
                <label htmlFor="station">{t("station.label")}</label>
                <span className="value" aria-hidden="true">
                  {words.hundredths.format(station)}
                </span>
                {/* Right to left, so the slider's ends match the side view: the front of the fly is on the right. */}
                <div className="slider">
                  <span aria-hidden="true">{t("station.rear")}</span>
                  <input
                    id="station"
                    type="range"
                    dir="rtl"
                    min={0}
                    max={1}
                    step={0.01}
                    value={station}
                    aria-valuetext={t("station.valuetext", { value: words.hundredths.format(station) })}
                    onChange={(e) => focusOn(Number(e.target.value))}
                  />
                  <span aria-hidden="true">{t("station.front")}</span>
                </div>
              </div>
              <button type="button" className="reset" onClick={showWhole}>
                {t("view.reset")}
              </button>
              <p className="hint">{t(kind === "tube" ? "station.hint.tube" : "station.hint.hook")}</p>
              <p className="what">
                <strong>{resolveText(entry.pattern.name, locale, entry.pattern.defaultLocale)}</strong>
                <span className="armature">
                  <span className="label">{resolveText(entry.armature.label, locale, DEFAULT_LOCALE)}</span>{" "}
                  {/* The space after the dot is hidden with it, so a screen reader gets one space between the two. It does
                      not break, so the dot always starts the size's line. */}
                  <span className="sep" aria-hidden="true">
                    {"·\u00a0"}
                  </span>
                  <span className="size">{t("armature.size", { size: entry.pattern.armature.size })}</span>
                </span>
              </p>
            </>
          )}
          <div className="last">
            {showScene && (
              <details
                ref={stepList}
                className={drawn === total ? "steps" : "steps counted"}
                onToggle={showCurrentStep}
                onKeyDown={(e) => tellList({ type: "key", key: e.key })}
                onBlur={(e) => e.relatedTarget && tellList({ type: "focus", inside: e.currentTarget.contains(e.relatedTarget) })}
              >
                <summary>
                  {/* The triangle is drawn by the style sheet, and hidden from screen readers, which say open or closed already. */}
                  <span className="marker" aria-hidden="true" />
                  {listWords(steps, words)}
                </summary>
                {/* A list taller than its box scrolls, so it takes focus: keyboards can scroll it in every browser. */}
                <ol tabIndex={0} data-keys="list" aria-label={t("steps.list")}>
                  {steps.map((outcome, i) => {
                    const material = materialOf(outcome.step, CONTENT.materials);
                    const state = stateLine(outcome, steps);
                    const says = (
                      <>
                        <span className="op">{t(OP_NAME[outcome.step.op])}</span>
                        {material !== undefined && (
                          <span className="material">
                            <span className="sr-only">, </span>
                            {resolveText(CONTENT.materials[material]!.label, locale, DEFAULT_LOCALE)}
                          </span>
                        )}
                        {state !== null && (
                          <span className="state">
                            <span className="sr-only">: </span>
                            {t(state)}
                          </span>
                        )}
                        {noteLines(outcome).map((key) => (
                          <span key={key} className="note">
                            <span className="sr-only">. </span>
                            {t(key)}
                          </span>
                        ))}
                      </>
                    );
                    return (
                      <li key={`${i}|${outcome.step.id}`} className={outcome.status}>
                        {outcome.status === "built" ? (
                          <button
                            type="button"
                            aria-current={i === here.step ? "step" : undefined}
                            onClick={() => {
                              tellList({ type: "chosen" });
                              goBy({ type: "goTo", step: i, timeline, reducedMotion });
                            }}
                          >
                            {says}
                          </button>
                        ) : (
                          says
                        )}
                      </li>
                    );
                  })}
                </ol>
              </details>
            )}
            {showScene && lines.length > 0 && (
              <label className="speed">
                <span>{t("play.speed")}</span>
                <select value={speed} onChange={(e) => pickSpeed(e.target.value)}>
                  {SPEEDS.map((one) => (
                    <option key={one} value={one}>
                      {speedWords(one, words)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="pick locale">
              <span className="sr-only">{t("locale.picker")}</span>
              <select value={locale} onChange={(e) => isLocale(e.target.value) && setLocale(e.target.value)}>
                {LOCALES.map((l) => (
                  <option key={l} value={l} lang={l}>
                    {CATALOGS[l]["locale.self"]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </main>
    </div>
  );
}
