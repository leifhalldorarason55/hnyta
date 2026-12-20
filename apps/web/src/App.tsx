import { resolveText } from "@hnyta/schema";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PatternEntry } from "./content";
import { CONTENT } from "./content-files";
import { CATALOGS, DEFAULT_LOCALE, LOCALES, pickLocale, translator, type Locale } from "./i18n/catalog";
import { Scene, type FocusRequest, type SceneArmature } from "./scene/Scene";
import { sceneArmatureOf } from "./scene/sceneArmature";
import { SceneBoundary, webglAvailable } from "./scene/SceneBoundary";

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

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const entry = patterns.find((p) => p.file === file) ?? null;

  const built = useMemo((): { ok: true; scene: SceneArmature } | { ok: false } | null => {
    if (!entry) return null;
    if (!entry.ok) return { ok: false };
    try {
      return { ok: true, scene: sceneArmatureOf(entry) };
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

  const choosePattern = (next: string) => {
    setFile(next);
    setFocus(null);
    setStation(START_STATION);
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
                armature={built.scene}
                focus={focus}
                resetId={resetId}
                reducedMotion={reducedMotion}
                onFocus={focusOn}
                keyTarget={viewElement}
              />
            </SceneBoundary>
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
