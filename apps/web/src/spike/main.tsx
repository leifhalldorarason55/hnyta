/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The page: the canvas, the readout beside it, and the panel of controls.
 * Its labels are English and hard-coded on purpose: this page never ships,
 * so it stays out of the app's translation catalog.
 *
 * The page makes no network request, stores nothing and sends nothing. The
 * owner's results leave it only through the clipboard, from a tap.
 */
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { CONTENT } from "../content-files";
import { bytesOf, INVENTED, type Invented, type InventedPart } from "./fibers";
import {
  ABOVE_DISPLAY,
  baselineMessage,
  clockStepOf,
  DISPLAY_CUT_MS,
  DISPLAY_FELL_UNDER,
  DISPLAY_STRETCH_MS,
  DISPLAY_STRETCHES,
  fmtCount,
  fmtDensity,
  HELD_AT_OR_UNDER,
  HOLDS_30,
  HOLDS_60,
  INTERRUPT_MS,
  LATE_HEADING,
  LATE_OVER_MS,
  lateCell,
  limitDisplayLine,
  limitSentences,
  LONG_BLOCK_MS,
  longRunLine,
  rateNote,
  rateValue,
  ratioLine,
  readingLine,
  readoutLines,
  RECORD_MS,
  resultsText,
  SETTLE_MS,
  STEP_MS,
  type LimitRow,
  type OwnerFields,
} from "./measure";
import {
  appRatio,
  DENSITIES,
  describeSettings,
  MODE_LABEL,
  MODE_NOTE,
  parseOptions,
  PART_LABEL,
  referenceState,
  turnAllowed,
  turnText,
  type Device,
  type Mode,
  type Settings,
  type Sharpness,
  type TestOptions,
} from "./settings";
import { createStage, type Snapshot, type Stage } from "./stage";
import { buildSubject, PARTS, SUBJECT, type Subject } from "./subject";
import "./spike.css";

/* ------------------------------------------------------------------ */
/* Small pieces                                                         */
/* ------------------------------------------------------------------ */

function Group({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="group">
      <h2>{title}</h2>
      {children}
      {note ? <p className="note">{note}</p> : null}
    </section>
  );
}

interface Option<T> {
  readonly value: T;
  readonly label: string;
}

/** A row of buttons of which one is pressed. */
function Choice<T extends string | number>({ name, options, value, disabled, onPick }: { name: string; options: readonly Option<T>[]; value: T; disabled: boolean; onPick: (value: T) => void }) {
  return (
    <div className="row" role="group" aria-label={name}>
      {options.map((option) => (
        <button key={String(option.value)} type="button" data-control={`${name}-${option.value}`} aria-pressed={option.value === value} disabled={disabled} onClick={() => onPick(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ name, label, on, disabled, onChange }: { name: string; label: string; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" data-control={name} aria-pressed={on} disabled={disabled} onClick={() => onChange(!on)}>
      {label}: {on ? "on" : "off"}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* The readout                                                          */
/* ------------------------------------------------------------------ */

/**
 * The readout beside the canvas. React draws its lines once. After that the
 * values are written straight into the page about once a second, so a reading
 * does not make the whole panel draw again.
 */
const ReadoutStrip = memo(function ReadoutStrip({ stage }: { stage: Stage }) {
  const ref = useRef<HTMLDListElement>(null);
  const [lines] = useState(() => readoutLines(stage.readout()));
  // In portrait the lines that say what ran are folded away until asked for. The copied results always carry them.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const cells = new Map<string, HTMLElement>();
    ref.current?.querySelectorAll<HTMLElement>("[data-line]").forEach((cell) => cells.set(cell.dataset.line ?? "", cell));
    const show = (): void => {
      for (const line of readoutLines(stage.readout())) {
        const cell = cells.get(line.id);
        if (cell && cell.textContent !== line.value) cell.textContent = line.value;
      }
    };
    show();
    return stage.onTick(show);
  }, [stage]);
  return (
    <dl className={open ? "readout open" : "readout"} ref={ref} aria-label="Readout" data-readout>
      {lines.map((line) => (
        <div key={line.id} className={`line line-${line.id}${line.fold === true ? " fold" : ""}`}>
          <dt>{line.short ?? line.label}</dt>
          <dd data-line={line.id}>{line.value}</dd>
        </div>
      ))}
      <button type="button" className="more" data-control="readout-more" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide chip and browser" : "Show chip and browser"}
      </button>
    </dl>
  );
});

/* ------------------------------------------------------------------ */
/* Find the limit                                                       */
/* ------------------------------------------------------------------ */

function LimitTable({ rows }: { rows: readonly LimitRow[] }) {
  return (
    <div className="scroll-x">
      <table className="limit" data-limit-table>
        <thead>
          <tr>
            <th>Density</th>
            <th>Fibers</th>
            <th>Triangles</th>
            <th>Frames a second</th>
            <th>{LATE_HEADING.charAt(0).toUpperCase() + LATE_HEADING.slice(1)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.density}>
              <td>{fmtDensity(row.density)}</td>
              <td>{fmtCount(row.fibers)}</td>
              <td>{fmtCount(row.triangles)}</td>
              <td>
                {rateValue(row)}
                {rateNote(row) !== null ? <span className="cell-note">{rateNote(row)}</span> : null}
              </td>
              <td>{lateCell(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The numbers the test invents                                         */
/* ------------------------------------------------------------------ */

const PART_TITLE: Readonly<Record<InventedPart, string>> = {
  placement: "Where the parts sit",
  hackle: "Hackle collar",
  dubbing: "Dubbed body",
  marabou: "Marabou tail",
  shading: "Shading",
  drawing: "Drawing",
  view: "The fixed views",
};

const valueText = (value: Invented["value"]): string => (typeof value === "object" ? `${value[0]} to ${value[1]}` : String(value));

const seconds = (ms: number): string => String(ms / 1000);

const InventedNumbers = memo(function InventedNumbers({ subject }: { subject: Subject }) {
  // The list is long, so it waits behind a button. Copy results carries every number whether it is shown or not.
  const [shown, setShown] = useState(false);
  const parts = [...new Set(INVENTED.map((entry) => entry.part))];
  const hackle = CONTENT.materials[SUBJECT.hackle];
  const dubbing = CONTENT.materials[SUBJECT.dubbing];
  const thread = CONTENT.materials[SUBJECT.thread];
  return (
    <section className="group" data-invented>
      <h2>Numbers this test invents</h2>
      <p className="note">
        None of these is measured and none is a decision. The library has no marabou, no barb thickness, and no dubbing fiber length or amount, so the test uses its own numbers. This list holds every one of them that sets a size, a count, an angle, a colour or a
        view: {INVENTED.length} in all. Copy results copies them too.
      </p>
      <div className="row">
        <button type="button" className="small" data-control="show-invented" aria-expanded={shown} onClick={() => setShown(!shown)}>
          {shown ? "Hide the numbers" : `Show the ${INVENTED.length} numbers`}
        </button>
      </div>
      {shown ? (
        <div data-invented-list>
          {parts.map((part) => (
            <div key={part}>
              <h3>{PART_TITLE[part]}</h3>
              <ul className="numbers">
                {INVENTED.filter((entry) => entry.part === part).map((entry) => (
                  <li key={entry.id}>
                    <b>{entry.id}</b> = {valueText(entry.value)} <span className="unit">({entry.unit})</span>
                    <br />
                    {entry.why}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <h3>Taken from the library, not invented</h3>
          <ul className="numbers">
            <li>
              Hook <b>{SUBJECT.armature}</b> size {SUBJECT.size} and its thread base, from the library's {SUBJECT.pattern}: tying length {subject.on.tyingLength_mm} mm.
            </li>
            {hackle?.kind === "hackle" ? (
              <li>
                <b>{SUBJECT.hackle}</b>: stem radius {hackle.stemRadius_mm} mm, barb length {hackle.barbLength_mm[0]} to {hackle.barbLength_mm[1]} mm, {hackle.barbsPerMm} barbs per mm, colours {hackle.colorRamp.join(" ")}.
              </li>
            ) : null}
            {dubbing?.kind === "dubbing" ? (
              <li>
                <b>{SUBJECT.dubbing}</b>: fiber radius {dubbing.fiberRadius_mm} mm, fuzz {String(dubbing.fuzz)}, colours {dubbing.colorRamp.join(" ")}.
              </li>
            ) : null}
            {thread?.kind === "thread" ? (
              <li>
                <b>{SUBJECT.thread}</b>, for the thread head: flat width {thread.flatWidth_mm} mm, thickness {thread.thickness_mm} mm, colour {thread.color}. The geometry package's thread wrap lays it in touching turns.
              </li>
            ) : null}
            <li>The camera's field of view, the lights and the side-on direction are the app's own.</li>
          </ul>
        </div>
      ) : null}
      <h3>How this page measures</h3>
      <ul className="numbers" data-how>
        <li>A rate is frames divided by time, counted with the app's own frame counter.</li>
        <li>
          "Holds 60" means at least {HOLDS_60} frames a second, and "holds 30" at least {HOLDS_30}: 8% under the mark, so noise at the display's cap does not trip it.
        </li>
        <li>
          A frame is late when it takes longer than {LATE_OVER_MS} ms: one and a half frames at 60, whatever the display's rate. After a change, a frame is not looked at until the rate counter has started again, so the page's own hitch is not a late frame.
        </li>
        <li>
          The display's own rate is the best of {DISPLAY_STRETCHES} stretches of {seconds(DISPLAY_STRETCH_MS)} s with only the hook drawn. A stretch starts again when one frame in it takes longer than {DISPLAY_CUT_MS} ms. The page measures it on load,
          again after the first touch, and at the start of Record this reading, Find the limit and Pixels or vertices. A measurement it makes by itself replaces the stored rate when it is higher, or when it is under{" "}
          {Math.round(DISPLAY_FELL_UNDER * 100)}% of it, which is what a display's cap falling looks like; Measure the display always replaces it. A reading more than {Math.round((ABOVE_DISPLAY - 1) * 100)}% above the stored rate shows it was measured too low,
          and the page raises it to that reading.
        </li>
        <li>A display's own rate of {HELD_AT_OR_UNDER} or less is treated as a display held at about 30, not as a result.</li>
        <li>
          Record this reading measures for itself: turning stops, the fixed view goes to its fixed angle, the display's own rate is measured with only the hook drawn, then {seconds(SETTLE_MS)} s is dropped and {seconds(RECORD_MS)} s is
          measured. Find the limit measures each step for {seconds(STEP_MS)} s after the same wait,
          which starts once the first frame after the change has been drawn. A step that reads under a mark is measured once more and the better reading is kept.
        </li>
        <li>
          One frame longer than {seconds(INTERRUPT_MS)} s inside a measured step or stretch is an interruption, as when the page was hidden: the step or stretch starts again. After three in one step, the step is marked interrupted and left out.
        </li>
        <li>
          "Fibers" counts every fiber of the parts that are switched on, and says how many of them are in a part wholly outside the picture. "Triangles" and "Draw calls" are what the renderer drew in the last frame, so such a part is left out of those two.
        </li>
        <li>A long-run stretch measured after Find the limit or Pixels or vertices has run says "after a load test": the phone may still be warm from it.</li>
        <li>Blending blends each part's fibers in the order they were made, not from back to front. Close up, a fiber that is behind can show in front.</li>
      </ul>
    </section>
  );
});

/* ------------------------------------------------------------------ */
/* The panel                                                            */
/* ------------------------------------------------------------------ */

type CopyState = { readonly kind: "idle" } | { readonly kind: "copied"; readonly at: string; readonly length: number } | { readonly kind: "manual"; readonly text: string };

interface PanelProps {
  readonly stage: Stage;
  readonly subject: Subject;
  readonly device: Device;
  readonly test: TestOptions;
}

function Panel({ stage, subject, device, test }: PanelProps) {
  const snap = useSyncExternalStore(stage.subscribe, stage.snapshot);
  const [owner, setOwner] = useState<OwnerFields>({ phone: "", app: "", saverOff: false });
  const [copy, setCopy] = useState<CopyState>({ kind: "idle" });
  const [tailNote, setTailNote] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const resultsRef = useRef<HTMLPreElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;

  const settings = snap.settings;
  const busy = snap.run !== null;
  const locked = busy || snap.lost;
  const recording = snap.run?.kind === "record";
  const reference = referenceState(settings, device);
  const set = (change: Partial<Settings>): void => stage.set(change);

  /** The copied results as they stand now. */
  const buildResults = useCallback((): string => {
    const now = stage.snapshot();
    const notes: string[] = [];
    if (now.samples === 0) notes.push("No multisampling was granted, so the coverage fade is unavailable: Coverage fade draws all three parts with blending instead.");
    if (now.moved) notes.push("The view has been turned or zoomed by hand since a view button was pressed.");
    if (now.lost) notes.push("The browser took the graphics context away. Nothing is being drawn.");
    if (now.run !== null) notes.push(`A measurement is running: ${now.run.step}.`);
    return resultsText({
      when: new Date().toString(),
      owner: ownerRef.current,
      readout: readoutLines(stage.readout()),
      settings: describeSettings(now.settings, device, now.samples),
      reference: now.moved ? "other" : referenceState(now.settings, device),
      notes,
      readings: now.readings,
      limit: now.limit,
      running: now.run !== null && now.run.kind !== "display",
      ratio: now.ratio,
      longRun: now.longRun,
      longCut: now.longCut,
      seed: now.settings.seed,
      invented: INVENTED,
    });
  }, [stage, device]);

  // The results text waits behind a button. While it is shown it follows the readout, about once a second.
  useEffect(() => {
    window.__spikeResults = buildResults;
    if (!showResults) return undefined;
    const show = (): void => {
      if (resultsRef.current) resultsRef.current.textContent = buildResults();
    };
    show();
    return stage.onTick(show);
  }, [stage, buildResults, showResults]);
  useEffect(() => {
    if (resultsRef.current) resultsRef.current.textContent = buildResults();
  }, [owner, buildResults]);

  /** Copies the results from the tap. If the browser refuses, the text is shown in a box, selected, to copy by hand. */
  const copyResults = async (): Promise<void> => {
    const text = buildResults();
    const done = (): void => setCopy({ kind: "copied", at: new Date().toLocaleTimeString(), length: text.length });
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      done();
      return;
    } catch {
      // Refused or not there: fall through to the older way, and then to copying by hand.
    }
    flushSync(() => setCopy({ kind: "manual", text }));
    const box = boxRef.current;
    if (!box) return;
    box.focus();
    box.select();
    box.setSelectionRange(0, text.length);
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    if (copied) done();
  };

  /** Starts the reading's own measurement, or cancels it while it runs. */
  const record = (): void => {
    if (recording) {
      stage.stop();
      return;
    }
    setTailNote(settings.view === "tail");
    if (settings.view !== "tail") stage.record();
  };
  const recordNote = tailNote ? "A reading is recorded in the Whole fly view or the Close view. Press one of the two view buttons first." : snap.recordNote;

  const sharpness: readonly Option<Sharpness>[] = [
    { value: "1", label: "1" },
    { value: "2", label: "2" },
    { value: "own", label: `Phone's own (${Math.round(device.pixelRatio * 100) / 100})` },
  ];
  const modes: readonly Option<Mode>[] = (["blend", "coverage", "none"] as const).map((mode) => ({ value: mode, label: MODE_LABEL[mode] }));
  const densities: readonly Option<number>[] = DENSITIES.map((density) => ({ value: density, label: fmtDensity(density) }));
  const rows = snap.run?.kind === "limit" ? snap.limitRows : (snap.limit?.rows ?? []);
  const baseline = snap.baseline;

  return (
    <>
      <ReadoutStrip stage={stage} />
      <div className="panel" data-panel>
        {snap.lost ? <p className="notice warn">The browser took the graphics context away, so nothing is being drawn. Reload the page.</p> : null}
        {busy && snap.run ? (
          <div className="notice running" data-running>
            <p>
              Measuring {snap.run.step} (step {Math.min(snap.run.stepIndex + 1, snap.run.steps)} of {snap.run.steps}). Keep the page open and do not touch the fly.
            </p>
            <button type="button" data-control="stop-top" onClick={() => stage.stop()}>
              Stop
            </button>
          </div>
        ) : null}
        {baseline !== null && baseline.kind !== "ok" ? (
          <p className="notice warn" data-display-warning>
            {baselineMessage(baseline)}
          </p>
        ) : null}
        {snap.samples === 0 ? (
          <p className="notice warn" data-no-samples>
            This canvas was given no multisampling, so the coverage fade cannot work here. Coverage fade draws all three parts with blending instead, so it looks the same as Blending.
          </p>
        ) : null}

        <Group title="View" note={snap.moved ? "The view has been moved by hand. A view button puts it back." : "One finger turns the fly. Two fingers zoom and move it."}>
          <div className="row" role="group" aria-label="view">
            <button type="button" data-control="view-whole" aria-pressed={settings.view === "whole" && !snap.moved} disabled={locked} onClick={() => stage.view("whole")}>
              Whole fly
            </button>
            <button type="button" data-control="view-close" aria-pressed={settings.view === "close" && !snap.moved} disabled={locked} onClick={() => stage.view("close")}>
              Close: collar and body
            </button>
          </div>
          <div className="row">
            <button type="button" data-control="turn" aria-pressed={settings.turn} disabled={locked || !turnAllowed(settings.view)} onClick={() => set({ turn: !settings.turn })}>
              {turnText(settings)}
            </button>
            <button type="button" data-control="reference" disabled={locked} onClick={() => stage.reference()}>
              Reference setting
            </button>
          </div>
          <p className="note" data-reference-state>
            {snap.moved || reference === "other" ? "This is not the reference setting." : reference === "reference-close" ? "This is the reference setting, in the close view." : "This is the reference setting."}
            {turnAllowed(settings.view) ? "" : " The fly does not turn by itself in a close view, where the tail would swing through the camera. A finger still turns it."}
          </p>
        </Group>

        <Group title="Parts">
          <div className="row" role="group" aria-label="parts">
            {PARTS.map((part) => (
              <button key={part} type="button" data-control={`part-${part}`} aria-pressed={settings.parts[part]} disabled={locked} onClick={() => set({ parts: { ...settings.parts, [part]: !settings.parts[part] } })}>
                {PART_LABEL[part]}: {settings.parts[part] ? "on" : "off"}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Density" note="100% is the test fly as designed. Above 100% is a load test, not a better fly.">
          <Choice name="density" options={densities} value={settings.density} disabled={locked} onPick={(density) => set({ density })} />
        </Group>

        <Group title="Thin fibers">
          <Choice name="mode" options={modes} value={settings.mode} disabled={locked} onPick={(mode) => set({ mode })} />
          <p className="note" data-mode-note>
            How a fiber thinner than a pixel is drawn.
            {(["blend", "coverage", "none"] as const).map((mode) => (
              <span key={mode} className={mode === settings.mode ? "mode-line chosen" : "mode-line"}>
                {MODE_NOTE[mode]}
              </span>
            ))}
          </p>
        </Group>

        <Group title="Sharpness (pixel ratio)" note={`The app draws at ${appRatio(device.pixelRatio)} on this phone: the phone's own ratio, held between 1 and 2.`}>
          <Choice name="sharpness" options={sharpness} value={settings.sharpness} disabled={locked} onPick={(value) => set({ sharpness: value })} />
        </Group>

        <Group title="Shading">
          <div className="row">
            <Toggle name="shading" label="Shading" on={settings.shading} disabled={locked} onChange={(shading) => set({ shading })} />
          </div>
        </Group>

        <Group title={`Progress: ${Math.round(settings.progress * 100)}%`} note="Reveals the tail, then the body, then the collar, then the thread head, in the order they go on.">
          <input
            className="slider"
            type="range"
            data-control="progress"
            aria-label="Progress"
            min={0}
            max={1000}
            step={1}
            value={Math.round(settings.progress * 1000)}
            disabled={locked}
            onChange={(event) => set({ progress: Number(event.currentTarget.value) / 1000 })}
          />
        </Group>

        <Group title="Measure">
          {baseline !== null && baseline.kind === "ok" ? (
            <p className="note" data-display-ok>
              {baselineMessage(baseline)}
            </p>
          ) : null}
          {baseline === null ? <p className="note">The display's own rate has not been measured yet.</p> : null}
          <div className="row">
            <button type="button" data-control="measure-display" disabled={locked} onClick={() => stage.measureDisplay()}>
              Measure the display
            </button>
            <button type="button" data-control="record" disabled={snap.lost || (busy && !recording)} onClick={record}>
              {recording ? "Measuring, about 6 s. Tap to cancel" : "Record this reading"}
            </button>
          </div>
          <p className="note">Record takes about six seconds. It first measures the display with only the hook drawn, then the fly for three seconds, held still and square on.</p>
          {recordNote ? (
            <p className="note" data-record-note>
              {recordNote}
            </p>
          ) : null}
          <p className="note" data-readings>
            Recorded, whole fly: {readingLine(snap.readings.whole)}
            <br />
            Recorded, close: {readingLine(snap.readings.close)}
          </p>
        </Group>

        <Group title="Find the limit" note="Fixes the view on the whole fly without turning, then raises the density step by step until the rate falls under 27.6 or the steps run out. A step that reads under 55.2 or 27.6 is measured twice, so it can take up to a minute. Your settings come back afterwards.">
          <div className="row">
            <button type="button" data-control="find-limit" disabled={locked} onClick={() => stage.findLimit()}>
              Find the limit
            </button>
            <button type="button" data-control="stop" disabled={!busy || snap.run?.kind === "display"} onClick={() => stage.stop()}>
              Stop
            </button>
          </div>
          {rows.length > 0 ? <LimitTable rows={rows} /> : null}
          {snap.limit !== null && snap.run?.kind !== "limit" ? (
            <ul className="sentences" data-limit-sentences>
              <li>{limitDisplayLine(snap.limit.baseline)}.</li>
              {limitSentences(snap.limit).map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          ) : null}
          <div className="row">
            <button type="button" className="small" data-control="check-ratio" disabled={locked} onClick={() => stage.checkRatio()}>
              Pixels or vertices?
            </button>
          </div>
          <p className="note" data-ratio>
            {snap.ratio === null ? "Reads the rate at pixel ratio 1 and at 2, both at 200% density, and says which costs more." : ratioLine(snap.ratio)}
          </p>
        </Group>

        <Group
          title="Long run"
          note={`The rate of each ${LONG_BLOCK_MS / 1000} seconds (two whole turns of the fly) at one setting. The log starts again when a setting changes, and when Find the limit or Pixels or vertices ends.`}
        >
          <p className="note" data-long-run>
            {longRunLine(snap.longRun, snap.longCut)}
          </p>
        </Group>

        <Group title="About this phone">
          <label className="field">
            <span>Phone make and model</span>
            <input type="text" data-control="owner-phone" value={owner.phone} autoComplete="off" onChange={(event) => setOwner({ ...owner, phone: event.currentTarget.value })} />
          </label>
          <label className="field">
            <span>Which app this page was opened in</span>
            <input type="text" data-control="owner-app" value={owner.app} autoComplete="off" onChange={(event) => setOwner({ ...owner, app: event.currentTarget.value })} />
          </label>
          <label className="check">
            <input type="checkbox" data-control="owner-saver" checked={owner.saverOff} onChange={(event) => setOwner({ ...owner, saverOff: event.currentTarget.checked })} />
            <span>Battery saver or Low Power Mode is off</span>
          </label>
        </Group>

        <Group title="Copy results" note="Nothing is stored and nothing is sent. Copy results copies everything from one tap: the readout, the settings, the readings, the limit table, the long run and every invented number.">
          <div className="row">
            <button type="button" className="primary" data-control="copy" onClick={() => void copyResults()}>
              Copy results
            </button>
          </div>
          {copy.kind === "copied" ? (
            <p className="note" data-copy-state="copied">
              Copied at {copy.at} ({fmtCount(copy.length)} characters). Paste it where you want it.
            </p>
          ) : null}
          {copy.kind === "manual" ? (
            <>
              <p className="notice warn" data-copy-state="manual">
                This browser did not let the page copy. The text is selected in the box below: copy it by hand.
              </p>
              <textarea ref={boxRef} className="results-box" data-results-box readOnly rows={12} value={copy.text} />
            </>
          ) : null}
          <div className="row">
            <button type="button" className="small" data-control="show-results" aria-expanded={showResults} onClick={() => setShowResults(!showResults)}>
              {showResults ? "Hide the text" : "Show the text that is copied"}
            </button>
          </div>
          {showResults ? <pre ref={resultsRef} className="results" data-results /> : null}
        </Group>

        <InventedNumbers subject={subject} />

        <section className="group">
          <h2>What this page is</h2>
          <p className="note">
            A throwaway test page for backlog task 4. It draws one test fly with generated fibers so you can judge on your phone whether it looks trustworthy and how fast it draws. The fly is a test subject, not a pattern. Every fiber is one flat strip that
            faces the camera, so close up the fibers are flat lines. Colours pass through the same tone mapping as the hook and thread, which shifts them from the library's exact colours.
          </p>
          {test.background !== null ? <p className="note">Test option: the page behind the canvas is painted {test.background}.</p> : null}
          {test.alphaCanvas ? <p className="notice warn">Test option: the canvas has an alpha channel on purpose. This is not how the page is meant to run.</p> : null}
        </section>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Start                                                                */
/* ------------------------------------------------------------------ */

/** The smallest step the browser's clock was seen to take, in milliseconds, or null if it did not move in time. */
function probeClock(): number | null {
  const readings: number[] = [performance.now()];
  const start = readings[0]!;
  let last = start;
  for (let i = 0; i < 2_000_000 && readings.length < 16; i++) {
    const now = performance.now();
    if (now !== last) {
      readings.push(now);
      last = now;
    }
    if (now - start > 80) break;
  }
  return clockStepOf(readings);
}

async function sha256(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) return "unavailable";
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** What a script reads to check the page. Nothing here is used by the page itself. */
interface SpikeHandle {
  readonly ready: boolean;
  readonly error: string | null;
  readonly stage: Stage | null;
  readonly device: Device;
  readonly test: TestOptions;
  readonly clockStep_ms: number | null;
  /** The measured numbers, the settings, the counts and the last limit table. */
  readonly state: () => (Snapshot & Record<string, unknown>) | null;
  /** The text Copy results would copy now. */
  readonly results: () => string | null;
  /** SHA-256 of each set's typed arrays. */
  readonly hashes: () => Promise<Record<string, string> | null>;
}

declare global {
  interface Window {
    __spike?: SpikeHandle;
    /** Set by Panel so a script can read the same text the button copies. */
    __spikeResults?: () => string;
  }
}

function start(): void {
  const root = document.getElementById("root");
  if (!root) throw new Error("spike.html has no #root element");
  const device: Device = {
    pixelRatio: window.devicePixelRatio || 1,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  const clockStep_ms = probeClock();

  const view = document.createElement("div");
  view.className = "view";
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "The test fly. One finger turns it, two fingers zoom.");
  view.append(canvas);
  const side = document.createElement("div");
  side.className = "side";
  root.append(view, side);

  let stage: Stage | null = null;
  let subject: Subject | null = null;
  let error: string | null = null;
  let test: TestOptions = { background: null, antialias: true, measureOnLoad: true, turned_deg: 0, alphaCanvas: false };
  try {
    subject = buildSubject(CONTENT);
    const options = parseOptions(window.location.search, device, subject.seed);
    test = options.test;
    if (test.background !== null) {
      // A check only: paint the page behind the canvas, to show the canvas does not let it through.
      document.documentElement.style.background = test.background;
      document.body.style.background = test.background;
      view.style.background = test.background;
    }
    stage = createStage({ canvas, holder: view, subject, device, settings: options.settings, test, clockStep_ms, when: () => new Date().toString() });
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  }

  const live = stage;
  window.__spike = {
    ready: live !== null,
    error,
    stage: live,
    device,
    test,
    clockStep_ms,
    state: () => {
      if (!live) return null;
      const snap = live.snapshot();
      const readout = live.readout();
      return {
        ...snap,
        readout,
        lines: readoutLines(readout),
        frames: live.frames(),
        info: live.info(),
        pose: live.pose(),
        limitSentences: snap.limit ? limitSentences(snap.limit) : null,
        ratioLine: snap.ratio ? ratioLine(snap.ratio) : null,
        longRunLine: longRunLine(snap.longRun, snap.longCut),
        reference: referenceState(snap.settings, device),
      };
    },
    results: () => window.__spikeResults?.() ?? null,
    hashes: async () => {
      if (!live) return null;
      const sets = live.sets();
      return { tail: await sha256(bytesOf(sets.tail)), body: await sha256(bytesOf(sets.body)), collar: await sha256(bytesOf(sets.collar)) };
    },
  };

  if (live && subject) {
    createRoot(side).render(<Panel stage={live} subject={subject} device={device} test={test} />);
  } else {
    const message = document.createElement("p");
    message.className = "notice warn failed";
    message.textContent = `The test page could not start: ${error ?? "unknown reason"}`;
    side.append(message);
  }
}

start();
