# Backlog

Send tasks to the project conversation one or two at a time. Each task below is written so it can be pasted as is. The acceptance lines come from the research report's plan, adjusted for the armature schema.

## First batch

### 1. Scaffold the workspace

Set up a pnpm workspace with strict TypeScript and Vitest. Give `packages/schema` a `package.json`, move the checks in `check-examples.ts` into Vitest tests, and add a GitHub Actions workflow that runs type-checking and tests on every pull request. Use current stable versions and record them in the pull request description. Update the commands in `CLAUDE.md` and `README.md`.

Done when: a fresh clone passes install, type-check and tests with one command each, and CI is green.

### 2. Armature centerlines

Create `packages/geometry`. Generate the centerline and tube mesh for a single-point hook from an armature and size: eye, shank, bend and point, reparameterized by arc length, with rotation-minimizing frames. Then add doubles and trebles, then tubes (round and hexagonal). Expose the tying zone, a station-to-arc-length mapping, and the bare radius profile.

Done when: arc-length mapping error is under 1 percent of the tying length, frames are continuous around the bend, switching between two sizes regenerates in under 50 ms, and the generator has no rendering imports.

### 3. First wrap on screen

Create `apps/web` with Vite, React and React Three Fiber. Show the hook with orbit, zoom and focus-on-station. Implement `thread_wrap` as a ribbon on a helix over the radius profile, with a progress value that reveals it from 0 to 1.

Done when: the Pheasant Tail Nymph's thread base animates smoothly on a phone browser, and the wrap sits on the armature for both a hook and a tube.

### 4. Fiber spike (decision checkpoint)

Build the quickest honest test of fiber rendering: a hackle collar, a dubbed body and a marabou tail from generated geometry, with a frame-rate readout. This is throwaway code on its own branch.

Done when: it runs on the owner's phone and the owner has recorded the result in `docs/DECISIONS.md` under the fiber spike checkpoint.

## After the first batch

Outline only. Turn each line into tasks when you reach it.

- **Full Pheasant Tail Nymph from JSON.** The remaining operations (`bead`, `tail_tie_in`, `tie_in`, `fiber_wrap`, `rib_helix`, `herl_wrap`, `wing_case`, `whip_finish`), the seeded generator, and layer stacking with cached profiles. Done when the fly renders with no hand-made assets, changing the abdomen profile or bead re-seats every later layer, and the same seed gives the same image.
- **Player.** The statechart, step playback with looping, next, back, repeat, pause, speed and scrub, the step text panel, X-ray, the capped cutaway, and keyboard or page-turner control. Done when all ten steps play and advance, and X-ray and cutaway toggle without disturbing playback.
- **Red Frances on a tube.** `dubbing_body` and `hackle_palmer`, and the trailing hook drawn behind the tube.
- **Voice.** On-device keyword spotting wired to the same events as the buttons, with a listening toggle and a confirmation sound. The report's target: at least 90 percent of 50 spoken commands recognized at about one metre in kitchen noise, and fewer than two false triggers in ten minutes of background talk.
- **Designer.** Edit bead, hook size, rib turns, body profile and colours against the live document, with validation messages. Done when an edit shows in under 200 ms.
- **Device builds and saving.** The app shell on one iPhone and one Android phone, and saving a user's pattern. Both wait on open items in `docs/DECISIONS.md`.

## Not scheduled

Technique teaching, generated step text, Icelandic voice commands, payments, gear lists, and more patterns.
