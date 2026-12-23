# Hnýta

Hnýta is a fly-tying learning and design app for iOS, Android and the web. A fly is described once, as a pattern document, and that document drives both the step-by-step 3D player and the designer. Nothing is hand-modelled per fly.

## Read before you start

- `docs/DECISIONS.md` says what is decided, what is provisional and what is open. If a task conflicts with a decided item, stop and say so instead of working around it.
- `docs/ARCHITECTURE.md` explains how the schema, the geometry generators, the layer stack and the state machine fit together.
- The header of `packages/schema/src/pattern-schema.ts` defines stations, lengths, profiles and the locale rules.

## Where things are

- `packages/schema/` holds the pattern schema (Zod), the cross-reference checks, their Vitest tests in `test/`, and `check-examples.ts`, which runs the same checks as a script.
- `packages/geometry/` holds the armature generators: centerlines, frames, the bare radius profile and the armature mesh. It builds hooks with one, two or three points, and round and hexagonal tubes. It also holds the first ten operation generators: `bead` in `src/bead.ts`, `wire_wrap` in `src/wire.ts`, `thread_wrap` in `src/wrap.ts`, `tail_tie_in` in `src/tail.ts`, `tie_in` for bundles of fibers in `src/tiein.ts` and for wire in `src/wiretie.ts`, which binds the wire's tag under the armature and leaves its free end standing, `fiber_wrap` and `herl_wrap` in `src/shell.ts`, with their fibers in `src/winding.ts` and `src/flue.ts`, `rib_helix` for wire in `src/rib.ts`, which winds that free end over a body, gives the wire in any pose on the way and lays the body's fibers down beside it, `wing_case` in `src/wingcase.ts`, which folds a tied-in bunch over the body, ties it down and sweeps its outer tips back as legs, and gives the fibers in any pose on the way, also while later turns of thread come down over the legs, and `whip_finish` in `src/whip.ts`, which winds the last turns level against a bead or at the front, holds down the legs of a wing case and presses the fibers beside it. `src/threadend.ts` lays the loose end that a pattern's first thread is started over. `src/fibers.ts` says what a fiber is, and `src/seed.ts` gives each step its own seed. It also holds the step runner in `src/stack.ts`, which builds a pattern's steps one on another, seats a later thread wrap, body, rib, wing case or whip finish against a bead, refuses a tail, a bunch or a wire that would be held under one, and takes a later wire wrap into its bore (`src/seating.ts`). It keeps a second profile of how high the surface is under the hook, for a wire that is tied in there, and a third without what is tied in on one side alone, which the front of a half wound body comes down to. It hands a rib the free end of the wire tied in where it starts. A build keeps what each step was built from and what it left, and `restack` takes an earlier build and builds only from the first step that differs, with the same result as `stackSteps` gives from nothing. `src/written.ts` writes out what is compared. Two builds share the results they have in common, so a buffer of a result is copied before anything is written to it. No part of the app uses `restack` yet. A built bead says which way it slid on, a built coil how far it was pushed into its bead, the first built thread where its loose end lies, a built rib whose wire it took, a built rib, wing case or whip finish which earlier fibers it presses down, and a built whip finish which wing case's legs it holds. Its `src/types.ts` header defines the coordinate system.
- `content/` holds the armature and material libraries and the patterns.
- `docs/reference/` holds the original research report. It is a historical record: its schema examples are out of date, and the files above win wherever they disagree.
- `apps/web/` is the app: Vite, React and React Three Fiber. It loads every pattern in `content/`, validates it and draws its armature in 3D, with orbit, zoom and focus on a station. It plays a pattern's built steps in the pattern's order, on a timeline built in `src/play.ts`: a bead slides on, a coil of wire is wound and pushed into its bead, thread is wound, a tail, a bunch of fibers or a wire is laid on and bound with thread, a body of fibers or herl is wound on, a rib's free end is taken up and wound over the body, whose fibers lie down beside it, a wing case is folded over, tied down and its tips set as legs, and the whip finish is wound over the roots of the legs. The first thread covers its own loose end, which is then trimmed (`src/scene/threadEnd.ts`), and `src/scene/threadFaces.ts` closes the ends of a thread whose turns are rounded. A tied-in wire is drawn by `src/scene/TiedWireMesh.ts` and a rib by `src/scene/RibMesh.ts`, and `src/scene/poses.ts` turns how far a step is into a pose of its rib or wing case. Fibers are drawn as strips that face the camera (`src/scene/FiberMesh.ts`, `src/scene/strips.ts`), and herl changes colour with the angle of view (`src/scene/iridescence.ts`). It repeats the step being tied until the tier moves on, shows it with its instruction, has Back, Play or Pause, Next, a button that replays the step, a progress slider and four playback speeds, and lists the pattern's steps. The keys of a page-turner do what Back, Play or Pause, and Next do: `src/keys.ts` says which key means what and when it is left alone, and `src/usePlayerKeys.ts` asks it about the page's events. A new control that uses the arrow keys, the page keys or the space bar itself has to be made known to `focusedOf` in `src/keys.ts`. A button over the 3D view switches to X-ray, which draws what goes round something else as a thin film: `src/view.ts` holds how the fly is looked at, outside the playing's state, `src/scene/covers.ts` says which turns of a thread go over something, `src/scene/glass.ts` makes the film, and `src/scene/xray.ts` puts it on a fly's layers or takes it off. Each maker says in `xray` (`src/scene/drawn.ts`) what X-ray changes of its layer. A material that adds lines to three.js's shaders gets them through `giveLines` (`src/scene/reveal.ts`), which names its program, or names it itself as the fibers do: without a name three.js can draw two different ones with the same program. Where Next goes past steps that are not drawn yet, it says which. Its interface text is in `src/i18n/catalog.ts`, and `test/` holds tests of its pure helpers. Check a change to the panel's layout with both patterns in both languages, because the steps button is wider while it counts drawn steps.
- `packages/fsm` does not exist yet. `docs/BACKLOG.md` lists the first tasks.

The workspace is a pnpm monorepo with strict TypeScript and Vitest. Run `pnpm install` once, then `pnpm typecheck` and `pnpm test` from the repository root. CI runs those two commands on every pull request. `pnpm dev` serves the app locally, and `pnpm build` builds it into `apps/web/dist`.

## Rules

- TypeScript in strict mode. Prefer pure functions and plain data. Use a class only where a library requires one.
- `packages/schema`, `packages/geometry` and `packages/fsm` must not import three.js, React or DOM APIs. Geometry generators return plain typed arrays, so the renderer stays replaceable.
- Generators are deterministic. All randomness comes from the pattern's `seed`, with a per-step seed derived from the seed and the step id. No `Math.random()` and no clock. In `packages/geometry`, trigonometry goes through its own `sinCos`, because `Math.sin` and its relatives can differ between JavaScript engines; a test enforces this.
- Patterns are in millimetres and stations. A station is 0..1 along the armature's tying zone, 0 at the front and 1 at the rear. Never store pixels or scene units in a pattern.
- Never model, bake or special-case an asset for one fly. If a pattern needs something new, add or extend an operation.
- Text a user sees is never hard-coded. Pattern prose goes in locale maps and must include the pattern's `defaultLocale`. Interface text goes in the app's translation catalog, `apps/web/src/i18n/catalog.ts`, in every locale it lists.
- An additive schema change bumps the minor version. A change that breaks stored patterns needs a migration function and an entry in `docs/DECISIONS.md`, and you ask first.
- Do not copy code from other fly-tying projects. Flybench is AGPL-3.0 and is reference only.

## Before you call work done

1. Run `pnpm typecheck` and `pnpm test` from the repository root and confirm both pass.
2. For a new operation or a new check, add one example that passes and one that is rejected.
3. In your final message, state what you ran and paste the summary line.

## Ask first

- Adding a runtime dependency.
- Breaking the schema, or changing what a station, length or profile means.
- Anything that touches payments, store configuration, user data or analytics.

## Known placeholders

- Every dimension in `content/` is illustrative until someone measures real hooks and tubes.
- The Icelandic strings are drafts and need review by a tier.
