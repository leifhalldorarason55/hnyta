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

## Second batch: the Pheasant Tail Nymph

The first line of the outline below is split into tasks here. Tasks 5 to 11 and task 14 do not depend on how fibers are drawn. Task 7 drew its shells in a stand-in look, until task 12 gives them their fibers. The abdomen has its fibers now, and the thorax waits for its flue. The fiber spike checkpoint in `docs/DECISIONS.md` has its result, so tasks 12 and 13 no longer wait for it.

The tasks stand here in the order they are to be built, and keep the numbers they were given first. The order follows the owner's requests of 2026-12-22: the steps of the tying on screen (tasks 5 and 14, built), then the body shells (task 7, built), then the seeds and the fibers of the pheasant tail (task 10 and part 1 of task 12, built), then the wire tie-in and the copper rib (tasks 6 and 8), then the thread's start and the whip finish (task 9). Tasks 11 and 13 come last. The rest of task 12 has no place in that order yet. Each operation joins the player's steps as it is built, in the place its step has in the pattern, whatever the order here. When an earlier step of a pattern gains a generator, the recorded fingerprints of the layers above it are recorded again.

### 5. Bead (built)

Add the `bead` operation to `packages/geometry`: a lathed bead with its bore, placed at a station, and the surface it leaves. Nothing is wound on a bead, so the step runner seats a later thread wrap against it and reports the move. Deliver it in two parts: the bead in the stack and drawn in its place, then the bead sliding on in the player.

The owner widened the second part on 2026-12-22, looking at the first on a phone: "Can you add the steps? So first the bead and than the lead or whatever comes first according to the science of tieing a fly". So every drawn step goes on in the pattern's own order, one after another: the bead slides on, the lead is wound behind it and pushed into it, and the thread is wound. The step being tied is named on screen with its instruction, Back and Next move between the steps, and the step list goes to a step.

Done when: the Pheasant Tail Nymph shows its bead with the thread starting behind it, a smaller bead in a test moves the thread's start forward, the bead slides on before the thread plays, the Red Frances is unchanged, and neither the schema nor the content changes.

### 14. Wire wrap: the lead underbody (built)

Add the `wire_wrap` operation: a round wire wound in close turns, and the surface it leaves. A wire wrap is slid on after it is wound, so the step runner seats it into a bead's bore as far as it fits. The owner asked for the lead wire of the reference tying video on 2026-12-22. It adds an operation to the schema (version 1.1.0), a lead wire to the materials, and a step to the Pheasant Tail Nymph, whose thread then starts behind the lead. Winding it on and pushing it into the bead came with the second part of task 5.

Done when: the nymph shows 10 to 12 touching turns of lead behind its bead with the coil's front end inside the countersink, its thread starts behind the coil, the Red Frances is unchanged, and the operation has one example that builds and one that is refused.

### 7. Body shells (built)

Give `fiber_wrap` and `herl_wrap` their shell: a closed surface whose outer radius follows the step's `profile` and never goes below the surface under it, with a front that travels from `from` to `to` as progress runs, and the surface it leaves for the next step. Working assumption: the profile is the shell's surface and the surface later steps stack on, and fibers and flue stand beyond it. The shell is drawn in a stand-in colour taken from the material until task 12. The same shell serves `dubbing_body` when the Red Frances line is reached.

The owner asked for them on 2026-12-22: "start the body shapes once the lead wire is done". The nymph's abdomen meets its lead wire, which reaches 0.62 mm from the axis as far back as station 0.54. The abdomen's front was 0.65 mm, which left it almost no thickness there, so it is now 0.8 mm: at least 0.098 mm over the lead. The thorax's `to`, station 0.1, lies under the bead, so it is seated to end right behind it. Both numbers, and how the generator reads `bulb` and `cigar` (`packages/geometry/src/shell.ts`, readings S1 to S6), are working assumptions awaiting the owner's confirmation.

What waits: the flue and the legs (task 12), which also make the thorax look as full as it does in the reference video. The abdomen's fibers have come since. The dark thread collar the video has in the groove between the thorax and the bead (task 9). A body on a hex tube, which is refused until a pattern needs one, and `dubbing_body`, which comes with the Red Frances.

Done when: the nymph's abdomen and thorax show as plain shells that sit on the layers below them, and each operation has one example that builds and one that is refused.

### 10. Per-step seeds (built)

Derive each step's seed from the pattern's seed and the step's id, with whole-number arithmetic only, and hand it to the step's generator.

Done when: the same pattern gives the same seeds, editing one step does not change another step's seed, and a test shows that each generator receives its own.

### 12. Fibers (part 1 built)

The fiber detail: `tail_tie_in`, `tie_in` for fiber bundles, the fibers of `fiber_wrap`, the flue of `herl_wrap`, and `wing_case` with its legs. How they are drawn follows the fiber spike, whose code is on the branch `claude/fiber-spike`.

**Part 1, the tail and the abdomen (built).** The owner asked for it on 2026-12-22: "start the pheasant tail fibers once the body shapes are done". `tail_tie_in` lays a bunch of fibers on the armature and pins it with thread, and `fiber_wrap` winds a band of fibers on its shell. Both are fibers with barbules, and the app draws them as strips that face the camera. In the player the tail is laid on and pinned, and the abdomen is wound on as a band. The nymph's tail is as long as its body, as the reference video has it: 0.78 of the tying zone, where the pattern had 0.5. How the generators read the steps (`packages/geometry/src/fibers.ts`, F1 to F5, `tail.ts`, T1 to T7, and `winding.ts`, A1 to A6) are working assumptions awaiting the owner's confirmation, and so are the numbers the library does not have: how long, how thick and how close together barbules are, and how a fiber's colour runs along it.

Done when: the nymph's tail and abdomen show as fibers that sit on the layers below them, the same seed gives the same fibers, its fibers are at most 60,000 triangles as drawn, at any zoom, all its steps build in under 50 ms, and the new operation has one example that builds and one that is refused.

**What waits.** The butts of the tail lie under its 5 turns only. A tier lets them run forward under the thread as far as the lead, which leaves an even base and no step at the bend. The abdomen covers that step, so it shows only while the tail is tied in. For the owner to say, beside the reference video: whether the tail is to have more fibers than 6, whether the abdomen is to be slimmer than its profile makes it, and whether the wound fibers are to lean the other way, as they do in the video.

The flue of `herl_wrap`, which also makes the thorax look as full as it does in the reference video. `tie_in` for fiber bundles, and `wing_case` with its legs. A tail of hair and a tail on a hex tube, which the Red Frances needs and which are reported as not built until then.

### 6. Wire tie-in

Add `tie_in` for wire and tinsel: the tag end laid along the armature from `station` to `tagTo`, the turns that bind it, and the surface they leave. A tie-in of a material kind that has no generator yet is reported as not built. Settle how a single `station` is read, and how it is seated against a bead: on the side the thread is on.

Done when: the nymph's copper wire is tied in under the abdomen and raises the surface there, and the operation has one example that builds and one that is refused.

### 8. Rib

Add `rib_helix`: a wire or tinsel on a helix over the current surface, sunk in by `embed`, wound in either sense.

Done when: the nymph's copper rib counter-wraps the abdomen in five even turns and sits on it, and a rib over a surface that changes along its length never sinks below that surface.

### 9. Thread start and whip finish

Add the thread's own tie-in at the start of a pattern's first wrap, and `whip_finish`: a few tight turns and a small head at a station. Settle how the whip finish's `station` is read and seated: beside a bead it lies behind the bead, and it keeps clear of a body that ends at the same station.

Done when: the nymph's whip finish sits right behind the bead, the Red Frances's sits at its own station, and the turns are revealed in order.

### 11. Cached surfaces

Keep each step's result and the surface it left, so that changing step k rebuilds only steps k to n.

Done when: changing the bead or the abdomen profile re-seats every later layer, an unchanged earlier step is not rebuilt, and a pattern rebuilt this way is identical to one built from nothing.

### 13. The whole fly (waits for the rest of task 12)

Done when: the Pheasant Tail Nymph renders from its JSON with no hand-made assets, and the same seed gives the same image.

## After the second batch

Outline only. Turn each line into tasks when you reach it.

- **Full Pheasant Tail Nymph from JSON.** Split into tasks 5 to 14 above. The remaining operations (`bead`, `wire_wrap`, `tail_tie_in`, `tie_in`, `fiber_wrap`, `rib_helix`, `herl_wrap`, `wing_case`, `whip_finish`), the seeded generator, and layer stacking with cached profiles. Done when the fly renders with no hand-made assets, changing the abdomen profile or bead re-seats every later layer, and the same seed gives the same image.
- **Player.** The statechart, step playback with looping, next, back, repeat, pause, speed and scrub, the step text panel, X-ray, the capped cutaway, and keyboard or page-turner control. Tasks 5, 7 and 12 brought part of this to the app without a statechart: the steps in order, next, back, pause, scrub, and the step's text (`docs/ARCHITECTURE.md`, section 8). Still to do here: a step that loops until the tier moves on, repeat, speed, X-ray, the cutaway, a page-turner's keys, and the statechart, whose library is a provisional item to ask about first. Done when all eleven steps play and advance, and X-ray and cutaway toggle without disturbing playback.
- **Red Frances on a tube.** `dubbing_body` and `hackle_palmer`, and the trailing hook drawn behind the tube.
- **Voice.** On-device keyword spotting wired to the same events as the buttons, with a listening toggle and a confirmation sound. The report's target: at least 90 percent of 50 spoken commands recognized at about one metre in kitchen noise, and fewer than two false triggers in ten minutes of background talk.
- **Designer.** Edit bead, hook size, rib turns, body profile and colours against the live document, with validation messages. Done when an edit shows in under 200 ms.
- **Device builds and saving.** The app shell on one iPhone and one Android phone, and saving a user's pattern. Both wait on open items in `docs/DECISIONS.md`.

## Not scheduled

Technique teaching, generated step text, Icelandic voice commands, payments, gear lists, and more patterns.
