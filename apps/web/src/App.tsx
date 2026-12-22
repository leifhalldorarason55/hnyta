import { resolveText } from "@hnyta/schema";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PatternEntry } from "./content";
import { CONTENT } from "./content-files";
import { CATALOGS, DEFAULT_LOCALE, LOCALES, pickLocale, translator, type Locale } from "./i18n/catalog";
import { initialPlay, nextPlay, NO_FRAMES, turnOf, type PlayEvent } from "./play";
import { Scene, type FocusRequest, type PlayerLink } from "./scene/Scene";
import { scenePatternOf, type ScenePattern } from "./scene/sceneArmature";
import { SceneBoundary, webglAvailable } from "./scene/SceneBoundary";
import { drawnCount, materialOf, OP_NAME, seatedLines, STATE_TEXT } from "./steps";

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

/** True while the page's address ends in #fps, which shows the frame rate while the thread moves. */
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
  const [resetId, setResetId] = useState(0);
  const [sceneFailed, setSceneFailed] = useState(false);
  /** The labelled view takes keyboard focus, so the focused element carries the view's name and its key help. */
  const [viewElement, setViewElement] = useState<HTMLDivElement | null>(null);
  const focusIds = useRef(0);
  const reducedMotion = useReducedMotion();
  const hasWebgl = useMemo(webglAvailable, []);
  const t = useMemo(() => translator(locale), [locale]);
  const fpsAsked = useFpsAsked();
  const player = useRef<PlayerLink>({ state: initialPlay(reducedMotion), last_ms: null, redraw: null, show: null, showFps: null, fpsCount: NO_FRAMES });
  /** Mirrors player.state.playing, which changes only when the tier or the system acts, for the button's label. */
  const [playing, setPlaying] = useState(player.current.state.playing);
  const progressInput = useRef<HTMLInputElement>(null);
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

  const threads = useMemo(() => (built?.ok ? built.scene.threads : []), [built]);
  const totalTurns = useMemo(() => threads.reduce((sum, thread) => sum + thread.totalTurns, 0), [threads]);

  /** Applies a play event: the state changes, the slider shows it, and the scene draws it. */
  const send = useCallback((event: PlayEvent) => {
    const link = player.current;
    const next = nextPlay(link.state, event);
    // Time starts afresh after any change the tier or the system makes, so the next frame does not jump.
    link.last_ms = null;
    if (next === link.state) return;
    link.state = next;
    setPlaying(next.playing);
    link.show?.(next.progress);
    link.redraw?.();
  }, []);

  // Reduced motion switched on pauses the thread. Switched off, it stays as it is until the tier presses Play.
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
   * The progress slider counts turns, one step a turn, so its keys move the
   * thread a turn at a time. Its thumb and spoken value are set here, not by
   * React, because they change every frame while the thread plays; the spoken
   * value is rewritten only when its words change.
   */
  const turns = turnOf(1, totalTurns).turns;
  const numbers0 = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }), [locale]);
  const showProgress = useCallback(
    (progress: number) => {
      const input = progressInput.current;
      if (!input) return;
      const at = turnOf(progress, totalTurns);
      const value = String(at.turn);
      if (input.value !== value) input.value = value;
      const text = t("play.valuetext", { turn: numbers0.format(at.turn), turns: numbers0.format(at.turns) });
      if (input.getAttribute("aria-valuetext") !== text) input.setAttribute("aria-valuetext", text);
    },
    [numbers0, t, totalTurns],
  );
  useEffect(() => {
    player.current.show = showProgress;
    showProgress(player.current.state.progress);
  }, [showProgress, turns]);

  /** The frame rate, written straight into its line about once a second. It is not a live region: nothing reads it out. */
  const fpsLine = useCallback(
    (fps: number | null) => (fps === null ? t("fps.waiting") : t("fps.value", { fps: numbers0.format(fps) })),
    [numbers0, t],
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

  const seek = (input: HTMLInputElement) => send({ type: "seek", progress: turns > 0 ? Number(input.value) / turns : 1 });

  const choosePattern = (next: string) => {
    setFile(next);
    setFocus(null);
    setStation(START_STATION);
    send({ type: "patternChanged" });
  };

  const focusOn = useCallback((s: number) => {
    setStation(s);
    focusIds.current += 1;
    setFocus({ station: s, id: focusIds.current });
  }, []);

  const showWhole = () => {
    setFocus(null);
    setResetId((id) => id + 1);
  };

  const numbers = useMemo(() => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), [locale]);
  const onSceneError = useCallback(() => setSceneFailed(true), []);

  const showScene = hasWebgl && !sceneFailed && built?.ok === true && entry?.ok === true;
  const kind = entry?.ok ? entry.armature.kind : null;
  const steps = built?.ok ? built.scene.steps : [];
  const counts = drawnCount(steps);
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
            aria-label={t(kind === "tube" ? "view.label.tube" : "view.label.hook")}
          >
            <SceneBoundary fallback={null} onError={onSceneError}>
              <Scene
                armature={built.scene.armature}
                threads={threads}
                beads={built.scene.beads}
                wires={built.scene.wires}
                surface={built.scene.surface}
                player={player.current}
                focus={focus}
                resetId={resetId}
                reducedMotion={reducedMotion}
                onFocus={focusOn}
                keyTarget={viewElement}
              />
            </SceneBoundary>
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

        <div className="panel">
          {showScene && entry?.ok && kind && (
            <>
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
              {threads.length > 0 && (
                <div className="play">
                  {/* Both labels take the same cell, so the button is as wide as the wider one and the slider never moves. */}
                  <button type="button" className="toggle" onClick={() => send({ type: playing ? "pause" : "play" })}>
                    <span className={playing ? undefined : "off"}>{t("play.pause")}</span>
                    <span className={playing ? "off" : undefined}>{t("play.play")}</span>
                  </button>
                  <label htmlFor="progress" aria-hidden="true">
                    {t("play.label")}
                  </label>
                  {/* Left to right: this is time, not a place on the fly. Touching it pauses, even before it moves. */}
                  <input
                    ref={progressInput}
                    id="progress"
                    type="range"
                    min={0}
                    max={turns}
                    step={1}
                    defaultValue={0}
                    aria-label={t("play.slider")}
                    onPointerDown={(e) => seek(e.currentTarget)}
                    onChange={(e) => seek(e.currentTarget)}
                  />
                </div>
              )}
              <div className="station">
                <label htmlFor="station">{t("station.label")}</label>
                <span className="value" aria-hidden="true">
                  {numbers.format(station)}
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
                    aria-valuetext={t("station.valuetext", { value: numbers.format(station) })}
                    onChange={(e) => focusOn(Number(e.target.value))}
                  />
                  <span aria-hidden="true">{t("station.front")}</span>
                </div>
              </div>
              <button type="button" className="reset" onClick={showWhole}>
                {t("view.reset")}
              </button>
              <p className="hint">{t(kind === "tube" ? "station.hint.tube" : "station.hint.hook")}</p>
              <details className="steps">
                <summary>
                  {/* The triangle is drawn by the style sheet, and hidden from screen readers, which say open or closed already. */}
                  <span className="marker" aria-hidden="true" />
                  {t("steps.summary", { drawn: numbers0.format(counts.drawn), total: numbers0.format(counts.total) })}
                </summary>
                {/* A list taller than its box scrolls, so it takes focus: keyboards can scroll it in every browser. */}
                <ol tabIndex={0} aria-label={t("steps.list")}>
                  {steps.map((outcome, i) => {
                    const material = materialOf(outcome.step, CONTENT.materials);
                    return (
                      <li key={`${i}|${outcome.step.id}`} className={outcome.status}>
                        <span className="op">{t(OP_NAME[outcome.step.op])}</span>
                        {material !== undefined && (
                          <span className="material">
                            <span className="sr-only">, </span>
                            {resolveText(CONTENT.materials[material]!.label, locale, DEFAULT_LOCALE)}
                          </span>
                        )}
                        <span className="state">
                          <span className="sr-only">: </span>
                          {t(STATE_TEXT[outcome.status])}
                        </span>
                        {seatedLines(outcome).map((key) => (
                          <span key={key} className="seated">
                            <span className="sr-only">. </span>
                            {t(key)}
                          </span>
                        ))}
                      </li>
                    );
                  })}
                </ol>
              </details>
            </>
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
      </main>
    </div>
  );
}
