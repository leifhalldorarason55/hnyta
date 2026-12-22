# Hnýta

A fly-tying learning and design app for iOS, Android and the web. A fly is described once, as a pattern document, and that document drives both the step-by-step 3D player and the designer.

**Status:** pre-prototype. The pattern schema, the workspace tooling, the armature generator (hooks with one, two or three points, and tubes), the first six operation generators (`bead`, `wire_wrap`, `thread_wrap`, `tail_tie_in` and `fiber_wrap`, and `herl_wrap` as a plain body shape) and a first web app exist. The app draws each pattern's armature in 3D and ties the fly on it step by step, in the pattern's order: the bead slides on, the lead wire is wound and pushed into it, the thread goes on turn by turn, the tail's fibers are laid on and pinned with thread, the abdomen's fibers are wound on over it, and the thorax grows on as a plain shape, without its flue yet. It shows the current step's instruction, and the tier can go back, on, or to any drawn step. The rest of a fly is not drawn yet, because the other generators do not exist. See `docs/BACKLOG.md`.

## Layout

| Path | What it holds |
|---|---|
| `CLAUDE.md` | Rules for Claude threads working in this repository |
| `docs/DECISIONS.md` | What is decided, provisional and open |
| `docs/ARCHITECTURE.md` | How schema, geometry, layers and the state machine fit together |
| `docs/BACKLOG.md` | The first two batches of tasks and the outline after them |
| `docs/PROJECT-INSTRUCTIONS.md` | The text pasted into the Claude project settings |
| `docs/reference/` | The original research report, kept as a historical record |
| `packages/schema/` | Pattern schema (Zod), cross-reference checks and their Vitest tests |
| `packages/geometry/` | Armature centerlines, frames, radius profiles and mesh, the bead, the wire wrap, the thread wrap, the tail, the body shells, the fibers wound on them and the step runner, as plain typed arrays |
| `apps/web/` | The web app: Vite, React and React Three Fiber |
| `.github/workflows/` | CI: type-check and tests on every pull request |
| `content/` | Armature and material libraries and the patterns |

## Develop

Needs Node 22.12 or newer (CI uses the version in `.nvmrc`) and pnpm. With Corepack enabled, `pnpm` switches to the version pinned in `package.json` on its own.

```sh
pnpm install
pnpm typecheck
pnpm test
```

To run the app, `pnpm dev` serves it locally and prints its address. `pnpm build` builds it into `apps/web/dist`, a folder of static files that works from any path it is served at.

`pnpm test` runs every package's tests. The schema tests check `content/`: the libraries and both patterns must validate, and the deliberately broken variants must be rejected. The same checks also run as a script with `pnpm check-examples`. The geometry tests check the armature generator, hooks and tubes, the bead, the wire wrap, the thread wrap, the tail, the body shells and their fibers, the seeds and the step runner against the acceptance lines in `docs/BACKLOG.md`. The app's tests check its interface text in every language, how it loads `content/`, the contrast of its colours, its camera framing, how it tells a tap from a drag, the timeline and the rules for playing it, the step list and the words for the current step, the focus ring, the thread's mesh and shader cut, the bead's way, place and finish, the wire's winding, push and finish, how a body shell grows, its front and its finish, the strips fibers are drawn as and their shader lines, how a tail is laid on and pinned, and how a body of fibers is wound.

## Caveats

All dimensions in `content/` are placeholders, and the Icelandic strings, in the patterns and in the app, are drafts that need review by a tier.
