/**
 * The step being tied, as the page shows it. No state and no measuring: what
 * App.tsx knows about the page comes in, so the markup is tested as it is
 * written out (test/instructions.test.ts).
 */
import type { StepLines } from "./steps";

/**
 * The text of the step being tied, from the actions it tells (steps.ts,
 * actionsOf): one action is shown as it is, several as a numbered list, one
 * action a line. A step that has no text shows nothing.
 */
export function StepText({ actions }: { readonly actions: readonly string[] }) {
  if (actions.length === 0) return null;
  if (actions.length === 1) return <p>{actions[0]}</p>;
  return (
    <ol>
      {actions.map((action, i) => (
        <li key={i}>{action}</li>
      ))}
    </ol>
  );
}

/**
 * One step's lines in the cell of the step being tied: its place and name,
 * what it is made with, the steps before it that are not drawn, and its text
 * with the mark's strip under it (app.css, `.now .more`). Every step's lines
 * lie in the cell, and all but the current one's are kept invisible.
 *
 * The current step's text takes the focus where it is taller than its room
 * (`scrolls`), so that a keyboard can scroll it, and tells keys.ts so in
 * data-keys. `label` names it for a screen reader then. The mark is drawn by
 * the style sheet and is nothing to read out.
 */
export function StepNow({
  line: { step, place, material, gap, actions },
  current,
  scrolls,
  label,
  onScroll,
}: {
  readonly line: StepLines;
  readonly current: boolean;
  readonly scrolls: boolean;
  readonly label: string;
  readonly onScroll?: () => void;
}) {
  return (
    <div className={current ? undefined : "off"}>
      <p className="place">{place}</p>
      {material !== undefined && <p className="with">{material}</p>}
      {gap !== undefined && <p className="gap">{gap}</p>}
      {actions.length > 0 && (
        <>
          <div className="text" data-step={step} onScroll={onScroll} {...(current && scrolls ? { tabIndex: 0, role: "group", "aria-label": label, "data-keys": "instruction" } : {})}>
            <StepText actions={actions} />
          </div>
          <span className="more" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
