# Hnýta

A fly-tying learning and design app for iOS, Android and the web. A fly is described once, as a pattern document, and that document drives both the step-by-step 3D player and the designer.

**Status:** pre-prototype. The pattern schema, the workspace tooling, the armature generator (hooks with one, two or three points, and tubes), the first eleven operation generators (`bead`, `wire_wrap`, `thread_wrap`, `tail_tie_in`, `tie_in` for bundles of fibers and for wire, `fiber_wrap`, `herl_wrap`, `rib_helix` for wire, `wing_case`, `whip_finish` and `head_cement`) and a first web app exist. The app draws each pattern's armature in 3D and ties the fly on it step by step, in the pattern's order: the bead slides on, the lead wire is wound, its ends are nipped off and it is pushed into it, the thread is started over its own loose end and goes on turn by turn, the tail's fibers are laid on and bound with thread along the shank, their butts are lifted and cut, a copper wire is laid under the hook and bound, the abdomen's fibers are tied in, wound on over it with their free end going round, tied off and trimmed, the wire is wound over them as a rib, tied off with thread and broken away, a base of thread is wound over the lead and all those ends, more fibers are bound by their middle with their tips to the front, the thorax's peacock herl is tied in behind the tips, twisted with a loop of the thread into a rope, wound and tied off, the tips are parted to both sides as legs and the butts folded over the thorax as a wing case, the same turns hold both, the butts are cut, the thread is tied off with a whip finish, and a drop of head cement is put on it. All the while the thread is seen in hand, from its first turn until it is cut: it goes round with the turns and hangs down behind the hook between them, out of a bobbin. Scissors come to what is cut, and a needle brings the head cement. The app shows the current step's instruction, and the tier can go back, on, or to any drawn step, replay a step from its beginning, pick one of four speeds, and go back, on, or pause with the keys a Bluetooth page-turner or a foot pedal sends. On the Pheasant Tail Nymph that is every one of its 13 steps. On the Red Frances it is the thread and the head, and the rest waits for its generators. A button switches to X-ray, which shows what lies under the bead, the bodies and the thread. See `docs/BACKLOG.md`.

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
| `packages/geometry/` | Armature centerlines, frames, radius profiles and mesh, the bead, the wire wrap, the thread wrap, the tail, the tied-in bunch, the tied-in wire and its rib, the body shells with their fibers and herl, the wing case with its legs, the whip finish, the head cement and the step runner, as plain typed arrays |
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

`pnpm test` runs every package's tests. The file that holds the geometry generators to their time limits runs first and by itself (`vitest.config.ts`), so that the other tests do not slow it down. The schema tests check `content/`: the libraries and both patterns must validate, and the deliberately broken variants must be rejected. The same checks also run as a script with `pnpm check-examples`. The geometry tests check the armature generator, hooks and tubes, the bead, the wire wrap, the thread wrap, the tail, the tied-in bunch, the tied-in wire, the body shells with their fibers and herl, the rib and the wing case in every pose, the whip finish with what goes down under it, the head cement on it, where the scissors cut and the bobbin hangs, the loose end a thread starts with, the seeds, the step runner and its rebuilding from a changed step on against the acceptance lines in `docs/BACKLOG.md`. The app's tests check its interface text in every language, how it loads `content/`, the contrast of its colours, its camera framing, how it tells a tap from a drag, the timeline and the rules for playing it, the playback speed among them, what a page-turner's keys do, what X-ray sees through and that the plain view is untouched by it, the step list and the words for the current step, the focus ring, the thread's mesh and shader cut, the bead's way, place and finish, the wire's winding, push and finish, how a body shell grows, its front and its finish, the strips fibers are drawn as and their shader lines, how a tail is laid on and pinned, how a body of fibers is wound, how a wire is tied in and wound as a rib, how a wing case is folded over, how the whip finish is wound over the legs and the herl beside it, how the head cement comes to it and spreads, how the thread's loose end is covered and cut, where the scissors, the needle and the bobbin are, that they go into nothing and that a finished fly has none, how herl glints, and that every pattern in `content/` gives the scene the same each time it is built from its JSON.

## Caveats

All dimensions in `content/` are placeholders, and the Icelandic strings, in the patterns and in the app, are drafts that need review by a tier.
