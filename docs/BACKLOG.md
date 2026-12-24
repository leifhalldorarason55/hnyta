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

## Second batch: the Pheasant Tail Nymph (finished)

The first line of the outline below is split into tasks here, and all of them are built. Tasks 5 to 11 and task 14 do not depend on how fibers are drawn. Task 7 drew its shells in a stand-in look, and task 12 has given both of them their fibers since. The fiber spike checkpoint in `docs/DECISIONS.md` has its result, so tasks 12 and 13 did not have to wait for it.

The tasks stand here in the order they were built, and keep the numbers they were given first. The order follows the owner's requests of 2026-12-22: the steps of the tying on screen (tasks 5 and 14, built), then the body shells (task 7, built), then the seeds and the fibers of the pheasant tail (task 10 and part 1 of task 12, built), then the herl, the wing case and the legs (part 2 of task 12, built), then the wire tie-in and the copper rib (tasks 6 and 8, built for wire), then the thread's start and the whip finish (task 9, built), then building only from a change on (task 11, built), and last a check of the whole fly (task 13, built). What each task left waiting stands under it, and so do the questions the owner has not answered. Each operation joins the player's steps as it is built, in the place its step has in the pattern, whatever the order here. When an earlier step of a pattern gains a generator, the recorded fingerprints of the layers above it are recorded again.

### 5. Bead (built)

Add the `bead` operation to `packages/geometry`: a lathed bead with its bore, placed at a station, and the surface it leaves. Nothing is wound on a bead, so the step runner seats a later thread wrap against it and reports the move. Deliver it in two parts: the bead in the stack and drawn in its place, then the bead sliding on in the player.

The owner widened the second part on 2026-12-22, looking at the first on a phone: "Can you add the steps? So first the bead and than the lead or whatever comes first according to the science of tieing a fly". So every drawn step goes on in the pattern's own order, one after another: the bead slides on, the lead is wound behind it and pushed into it, and the thread is wound. The step being tied is named on screen with its instruction, Back and Next move between the steps, and the step list goes to a step.

Done when: the Pheasant Tail Nymph shows its bead with the thread starting behind it, a smaller bead in a test moves the thread's start forward, the bead slides on before the thread plays, the Red Frances is unchanged, and neither the schema nor the content changes.

### 14. Wire wrap: the lead underbody (built)

Add the `wire_wrap` operation: a round wire wound in close turns, and the surface it leaves. A wire wrap is slid on after it is wound, so the step runner seats it into a bead's bore as far as it fits. The owner asked for the lead wire of the reference tying video on 2026-12-22. It adds an operation to the schema (version 1.1.0), a lead wire to the materials, and a step to the Pheasant Tail Nymph, whose thread then starts behind the lead. Winding it on and pushing it into the bead came with the second part of task 5.

Done when: the nymph shows 10 to 12 touching turns of lead behind its bead with the coil's front end inside the countersink, its thread starts behind the coil, the Red Frances is unchanged, and the operation has one example that builds and one that is refused.

### 7. Body shells (built)

Give `fiber_wrap` and `herl_wrap` their shell: a closed surface whose outer radius follows the step's `profile` and never goes below the surface under it, with a front that travels from `from` to `to` as progress runs, and the surface it leaves for the next step. Working assumption: the profile is the shell's surface and the surface later steps stack on, and fibers and flue stand beyond it. The shell is drawn in a stand-in colour taken from the material until task 12. The same shell serves `dubbing_body` when the Red Frances line is reached.

The owner asked for them on 2026-12-22: "start the body shapes once the lead wire is done". The nymph's abdomen met its lead wire, which then reached 0.62 mm from the axis as far back as station 0.54. The abdomen's front was 0.65 mm, which left it almost no thickness there, so it was made 0.8 mm. Since the fly was matched to the reference video (task 12) the abdomen ends behind the lead and its front is 0.65 mm again. That was at station 0.56 then. With the owner's written specification (task 12) the lead ends at station 0.5 and the abdomen at 0.52. The thorax's `to`, station 0.1, lies under the bead, so it is seated to end right behind it. Both numbers, and how the generator reads `bulb` and `cigar` (`packages/geometry/src/shell.ts`, readings S1 to S6), are working assumptions awaiting the owner's confirmation.

What waits: a body on a hex tube, which is refused until a pattern needs one, and `dubbing_body`, which comes with the Red Frances.

Done when: the nymph's abdomen and thorax show as plain shells that sit on the layers below them, and each operation has one example that builds and one that is refused.

### 10. Per-step seeds (built)

Derive each step's seed from the pattern's seed and the step's id, with whole-number arithmetic only, and hand it to the step's generator.

Done when: the same pattern gives the same seeds, editing one step does not change another step's seed, and a test shows that each generator receives its own.

### 12. Fibers (built, but for hair and flat surfaces)

The fiber detail: `tail_tie_in`, `tie_in` for fiber bundles, the fibers of `fiber_wrap`, the flue of `herl_wrap`, and `wing_case` with its legs. How they are drawn follows the fiber spike, whose code is on the branch `claude/fiber-spike`.

**Part 1, the tail and the abdomen (built).** The owner asked for it on 2026-12-22: "start the pheasant tail fibers once the body shapes are done". `tail_tie_in` lays a bunch of fibers on the armature and pins it with thread, and `fiber_wrap` winds a band of fibers on its shell. Both are fibers with barbules, and the app draws them as strips that face the camera. In the player the tail is laid on and pinned, and the abdomen is wound on as a band. The nymph's tail was made as long as its body then, as the reference video has it: 0.78 of the tying zone, where the pattern had 0.5. With the owner's written specification it is 0.67 (below). How the generators read the steps (`packages/geometry/src/fibers.ts`, F1 to F5, `tail.ts`, T1 to T7, and `winding.ts`, A1 to A6) are working assumptions awaiting the owner's confirmation, and so are the numbers the library does not have: how long, how thick and how close together barbules are, and how a fiber's colour runs along it.

Done when: the nymph's tail and abdomen show as fibers that sit on the layers below them, the same seed gives the same fibers, its fibers are at most 60,000 triangles as drawn, at any zoom, all its steps build in under 50 ms, and the new operation has one example that builds and one that is refused.

**Part 2, the herl, the wing case and the legs (built).** It follows from the same request: the owner was told that the wing case, the legs and the herl come after the tail and the abdomen, and then the copper rib. `herl_wrap` winds its herls on the shell, with their flue. `tie_in` lays a flat bunch of fibers on the armature and pins it. `wing_case` folds that bunch over the thorax, ties it down behind the bead and sweeps the outermost tips back as legs. In the player the bunch is laid on as the tail is, the herl goes on with its shell, and the wing case goes in three moves: folded over, tied down, legs back. How the generators read the steps (`packages/geometry/src/flue.ts`, H1 to H6, `tiein.ts`, B1 to B8, and `wingcase.ts`, W1 to W7) are working assumptions awaiting the owner's confirmation, and so are the numbers the library does not have, such as how close together the flue stands.

The one change to the content was the text of the nymph's `wingcase_tiein` step, which it did not have. The pattern ties the bunch in with its tips to the rear and folds the tips forward, so the legs are the tips. The reference video ties the tips forward over the eye and folds the butts back over the herl. Tiers do it both ways and the finished fly looks much the same, so the pattern keeps its way. It is the owner's to change.

Done when: the nymph's thorax shows as herl and its wing case and legs as fibers that sit on the layers below them, the same fibers are drawn once from the tie-in to the finished fly, no fiber gets longer or goes through the body on the way, all fibers are at most 90,000 triangles and the whole fly at most 130,000 as drawn (125,000 until the bodies had their ties), at any zoom, all its steps build in under 50 ms once the code is warm, and each new operation has one example that builds and one that is refused. The very first build after the code is loaded takes longer, 140 to 230 ms where it was measured, against 80 to 95 ms before part 2.

**What waits.** The butts of the tail lie under its 5 turns only. A tier lets them run forward under the thread as far as the lead, which leaves an even base and no step at the bend. The abdomen covers that step, so it shows only while the tail is tied in. For the owner to say, beside the reference video: whether the wound fibers are to lean the other way, as they do in the video. One thing is left for a change of its own, for the copper that showed between the abdomen's last fibers was settled on 2026-12-24, when the rib came to be tied off. On a small screen with one pixel to a point, the herl's fine fibers are drawn over the legs from early in the whip finish on, so the legs over the thorax get dimmer all at once: the app draws the faint fibers of its layers in the order of how far off their middles are, and not of the steps.

**Matched to the reference video.** Six more questions stood here, and the owner answered them on 2026-12-23: "change all of those to match the video". So the content was changed. Two things in the generators changed with it: a wing case's legs lie in a fan as they are seen from above too, and a rib's wire no longer grazes the bend before it is taken up. What changed on the fly then (its bead, its tail, where its abdomen ends, how often that goes round and its thorax changed again with the written specification, below):

- The tail has 10 fibers, where it had 6. The video says 6 to 10.
- The abdomen is 0.48 to 0.65 mm from the axis, where it was 0.45 to 0.8, and ends at station 0.56, where the thorax and the wing case begin. It goes round 5 times and not 6.
- The thorax begins at station 0.55, where it began at 0.4, and is 1.275 mm at its middle, where it was 1.1. So it is 3.8 mm long, where it was 2.1. Seen from above it reaches about 1.2 beads back from the band of thread with its flue, where it reached 0.6. In the video that is 1.25 to 1.45 beads.
- The wing case has 12 fibers, where it had 10, and lies closer on the herl: its `arch` is 0.05 and not 0.25.
- Every tip becomes a leg, 6 on each side, where there were 3 and four tips were cut off. Seen from above, as the video shows the finished fly, they lie side by side. Before, one lay over another and a side's legs looked like one thin bundle.
- The herl's colours go from nearly black to yellow-green and gold, where they went to green and violet.

The library's pheasant tail fibers are 10 to 14 mm long, where they were 8 to 14, so that the legs are long enough, and their `barbuleDensity` is 0.5, where it was 0.6, which keeps the fly within its triangles. All of these numbers are placeholders. They were chosen by eye beside the video's pictures, on size 14, and moved where a rule of the tests asked for it: the outline of the abdomen has no step, nothing goes through the rib, no two legs touch, and the thread closes the gap at the bead. They are the owner's to change, and so are the texts of the two steps that say how many fibers are tied in.

**Fitted to the owner's written specification.** On 2026-12-23 the owner pasted a written tying specification for the fly in size 14, without words of their own. Where it gives a size or a count that the pattern file sets and that the fly did not have, the fly follows it. The content changed, and no generator. One rule of the app's view changed as well, which is told further down. What changed on the fly:

- The bead is 2.8 mm across, where it was 3.0. The library has both. As built it is 2.29 mm long and its place ends at station 0.2.
- The tail has 8 fibers and is 0.67 of the tying zone long, 7.7 mm, where it had 10 fibers of 9.0 mm. The specification says 6 to 8 fibers that reach 6 to 8 mm past the bend, about half to two thirds of the shank. The step's text says so in both languages.
- The abdomen goes round 8 times, where it went round 5, and ends at station 0.52, where it ended at 0.56. So it is the rear 0.60 of what lies behind the bead, which is 0.48 of the whole shank, where the specification's heading says the rear 60% of the shank, and the thorax has 3.6 to 3.7 mm behind the bead. The specification says 7 to 9 turns and about 3.5 to 4 mm for the thorax, which it heads "front 40% behind bead". Its 60, its 40 and its 3.5 to 4 mm all hold only when they are taken of what lies behind the bead, so that is how they were read. The lead ends at station 0.5 for that, where it ended at 0.54, and makes 10.1 turns, where it made 11.1. The thread, the wire's tag and the herl begin at station 0.51, and the bunch of the wing case is tied in at 0.52. That station has neighbours that do not build a sound wing case: with all four meeting at 0.51, 0.53 or 0.55 the bunch's fibers leave from under the surface that their own bind leaves, by up to 0.03 mm, and at 0.50, 0.52, 0.54 and 0.56 they are 0.04 mm clear of it. It was so before the fitting too (see what waits, below).
- The copper wire is 0.15 mm thick, where it was 0.18. The rib keeps its 6 turns.
- The thorax is 1.17 mm at its middle, where it was 1.275, so that it stays under the smaller bead. With its flue it is about as wide as the bead, as it was. It was found by trying. At 1.16, 1.17, 1.175 and 1.18 no rule of the tests is broken. Most values from 1.185 to 1.245 break one: two legs come nearer to each other than 0.05 mm, or the wing case does not start where its bunch was tied in. All of that is on size 14, which the pattern names and which is the only size the app ties. On the hook's size 16 the thorax of 1.17 mm lets two neighbouring legs come nearer than 0.05 mm with most seeds: with 25 of the seeds 1 to 40, though not with the pattern's own. On size 14 it is none of the 40, and with the larger bead and thorax that the fly had before it was none on either size. A test records it as a known limit (`packages/geometry/test/wingcase.test.ts`).
- The legs are as the generator makes them: 5.0 to 5.5 mm long from where they leave the thread, which is inside the specification's 5 to 6 mm, in a fan of 32 to 51 degrees as seen from above.

What stayed although the specification differs: the lead wire, which the specification does not have and which the owner asked for on 2026-12-22 ("Add lead wire"), so the thread still starts behind the lead and not with turns behind the bead; the tail tied in before the wire of the rib, as the reference video has it, where the specification ties the wire in first and the tail over it; the wire tied in under the hook and not on the near side; the abdomen wound from a bunch of its own and not from the butts of the tail; the bunch of the wing case tied in with its tips to the rear; and the hook, whose shank is 11.5 mm where the specification says about 12 to 14, and which is a dark grey where it says bronze or black nickel. For the bead and the thread the specification lists several colours, and the owner has answered for both since (further down). The optional pearl tinsel is not built. The drop of head cement was not either, and is since 2026-12-24 (task 9).

Where the fly is not as the specification has it:

- The legs' tips lie 5.5 to 7.3 mm along the zone, beside the rear end of the thorax and the front quarter of the abdomen, and not level with the middle of the abdomen, which is at 8.7 mm. A leg of 5 to 6 mm that leaves the thread right behind the bead at 45 degrees ends about where the abdomen begins, so the specification's length, its angle and its reach do not all hold at once.
- The rib's turns are 0.9 mm apart, where it says 1 to 1.2 mm on a shank of 12 to 14 mm.
- The wing case lies 1.5 mm wide over the thorax, seen from above, where it says about 2.5 to 3 mm for its 10 to 12 fibers. How close the generator lays them was not changed.
- The abdomen's band is drawn from 15 fibers, in 5 ropes of three, where it says 6 to 8. That is a rule of the generator (`packages/geometry/src/winding.ts`), which was not changed.
- The thread base starts 6 to 8 turns behind the bead there, and behind the lead here.
- Its counts of thread turns hold where the fly had them already: 5 turns on the tail, 3 to tie off each body and 4 in the whip finish. They do not hold elsewhere, because the generators set them and no generator changed. The wire is bound along the underside with 18 turns, where it says 4 to 5 at the bend. The bunch of the wing case and the herl are each bound with 5, where it says 3 to 4. The wing case is tied down with 2, where it says 3 and then 2 or 3 more over the legs. The rib's wire is tied off with 3 turns over it, as it says, since 2026-12-24, and without the 2 behind it.
- Its second step says a wire of 0.1 mm, where its table says 0.1 to 0.15. The fly has 0.15.

In the app the fly is shorter than it was, and the fibers of the wing case are as long as they were. So their tips take more of the view while they are folded over. In the lower view of an iPhone 14 Pro, 393 by 244 points, they are out at the top for 0.45 of a second, by about a third of half its height (42 points), where it was 0.36 of a second and about a fifth (26 points). In a window of 1280 by 576 they are out at the top for 0.8 of a second and again for half a second while the tips are set, where it was 0.7 and a quarter of a second. The rule did not change: the fly is drawn at most a twentieth smaller for what only swings past (`PASSING_SMALLER`). How far out the tips then are is a figure of the framing test that follows the fly, and it was raised for this fly, from under 1.23 of half the height to under 1.37. To bring it back to where it was, the fly would have to be drawn about a tenth smaller through the whole tying, and not a twentieth. That is for the owner to say.

One thing in the view was put right for it. In that window of 1280 by 576 a few tips also passed the edge in front of the fly on their way down, by five pixels and for less than a tenth of a second, and in the other windows they came within one percent of that edge. The view grew evenly on all sides toward what swings past, until the window's height allowed no more, and left room along its width unused. Now it takes that room too (`viewBox` in `apps/web/src/scene/framing.ts`), which costs the fly nothing in size. The tips stay 2 percent inside that edge in every window where they go out at the top, and what there is no room for goes out at the top and nowhere else, as the test says, in every window. On a phone held upright on the whole screen all of the swing is in view, and there the tips come to 0.992 of the way to that edge, where it was 0.987. Where the tips go out at the top, the fly now sits further to the rear of the picture than it would have: 0.2 mm in the lower view of an iPhone 14 Pro, 0.4 mm in the window of 1280 by 576, and 0.5 mm at the most, in every view more than about 2.3 times as wide as it is high.

Two more figures of the framing test followed the fly. Beside the fly before it has its bunch, the finished fly is drawn 6.5 percent smaller at the most, where it was 6.2. And the free end of the rib's wire comes to 0.68 of the way from the middle of the picture to its edge in the low and wide window, where it came to 0.61. Both are well inside the picture.

The numbers inside the specification's ranges were chosen here, on size 14, and moved where a rule of the tests asked for it. The owner has not been asked about them, nor about the text of the tail's step in either language. They are the owner's to change.

What waits from the fitting, each for a change of its own:

- The fan of a wing case's legs (`packages/geometry/src/wingcase.ts`, W4) is to keep neighbouring legs 0.05 mm apart whatever the thorax under them, and the test of that rule is then to be asked on size 16 as well, and with more seeds than four.
- A bunch that is tied in at a station that falls on a sample of the surface, or less than a sample behind the end of its own bind, can have its fibers leave from under the surface that the bind leaves (`packages/geometry/src/tiein.ts`). A wing case folded from it then fails its check. On size 14 a made-up bunch at 0.39, 0.4, 0.405 or 0.41 does so, and one at 0.395 does not. It was there before the fitting, and the thinner wire of the rib moved it onto 0.4. It wants a test that moves the station in steps of a fifth of a sample.
- The test that no barbule goes through the bead takes the bead for a ball cut off at its rear rim. A barbule that only reaches into the open mouth of the countersink counts as going through. On size 16 the fitted fly has one such barbule with its own seed, 0.17 mm inside the mouth's edge and in no metal. The test is to take the bead as it is built, with its bore, and then to be asked on size 16 too.
- For the tier who reviews the Icelandic: the app names the tail's step "Stélfesting" and the step's own text says "skott", two words for the tail on one screen. It was so before the fitting.
- The framing test looks at the tips while they are folded over and when they are done, and is to look at them while they are set as legs too, and in a view 2.3 times as wide as it is high: under the old rule they passed the edge in front of the fly then as well, by eight pixels in the window of 1280 by 576.

**Coloured after the owner's answer.** Asked on 2026-12-23 "Which colours do you want for the bead and the thread?", the owner answered with a text that begins: "For a classic, all-around trout and char setup, I would go with a matte copper or dull gold tungsten bead paired with dark brown 8/0 thread." What changed on the fly:

- The thread is dark brown, `#3d2817`, where it was black. The library has it as a thread of its own (`thread_8_0_dark_brown`), as wide and as thick as the black one, so no shape changed. The nymph's base names it. What ties the other parts in and off and the whip finish are of the thread in hand, so they follow.
- The bead is matte copper, where it was polished. Its colour is as it was. Its `roughness` is 0.55 in the library, where the library gave none and the app drew 0.35. The owner names two beads. Matte copper was taken here, because it comes first and the bead was copper already. The owner was told so and has not answered yet. Dull gold is a small change later.

The shade and the roughness were chosen here, by looking at the fly at a phone's size in the light and the dark colour scheme. Of five browns, the darkest comes close to black on the bare hook, two redder ones look reddish in the band behind the bead, and a lighter one stands out from the hook least of all. Of six values from 0.5 to 0.75, at 0.5 the two lamps still show on the bead as two spots, from 0.6 on it looks less and less like metal, and at 0.75 it looks like orange clay. Turned so that it is seen from above, the bead is more even and more orange than from the side, and looks less like metal. A darker and redder copper (`#b05c30`) looks to the eye more like copper from both. It was tried and not taken, because the bead looks matte in the colour it had. Shade, colour and roughness are the owner's to change.

Dark brown stands out less from the bare hook than black did: its contrast with the hook's colour is 2.2 to 1, where black had 3.0. The turns, the front of the winding and the loose end can still be told on a phone. In X-ray the thread inside the abdomen stands out less too, because the abdomen's film is brown as well.

A tail of hair and a tail on a hex tube, which the Red Frances needs and which are reported as not built until then. So are a bunch of hair and one on a flat surface.

### 6. Wire tie-in (built for wire)

Add `tie_in` for wire and tinsel: the tag end laid along the armature from `station` to `tagTo`, the turns that bind it, and the surface they leave. A tie-in of a material kind that has no generator yet is reported as not built. Task 12 built `tie_in` for bundles of fibers and read its `station` as the edge the fibers leave over, never moved for a bead, because a later step names that station again. A wire's is read alike.

The owner asked for it on 2026-12-22: "start the copper wire rib once the fibers are done". The nymph's copper wire is laid along the underside of the hook and bound there with thread, and 5 mm of its free end stand out at the bend until the rib takes it. In the player it is brought under the hook as the tail is laid on, and then bound. It lies on what is really under the hook, where a tail tied in on top leaves only its thread. The nymph's `tagTo` went from 0.4 to 0.55, right behind the lead, where the reference video stops the wire, and is 0.51 since the lead ends at station 0.5. On the lead it would not fit under the abdomen. The step has a text now, which it did not have. How the generator reads the step (`packages/geometry/src/wiretie.ts`, E1 to E7) is a working assumption awaiting the owner's confirmation.

What waits: a `tie_in` of tinsel, and one on a flat surface, which come with the Red Frances. They are reported as not built.

Done when: the nymph's copper wire is tied in under the abdomen and raises the surface there by no more than 0.03 mm over the abdomen's own profile, and the operation has one example that builds and one that is refused.

### 8. Rib (built for wire)

Add `rib_helix`: a wire or tinsel on a helix over the current surface, sunk in by `embed`, wound in either sense.

It comes from the same request. The nymph's rib has six turns, where the pattern had five: the owner was told that it would have six unless they would rather have another number, and named none. The wire comes out from under the rear end of the abdomen, goes round against the fibers, and its end goes on under the hook in front, where three turns of thread tie it off and the wing case's fibers are tied in over it ("The rib's wire tied off and broken away", below). What it is wound over lies down beside it, so the wire shows as a clean line. In the player the free end is taken up from the bend and then wound forward turn by turn, and it is drawn once all the way. How the generator reads the step (`packages/geometry/src/rib.ts`, R1 to R8) is a working assumption awaiting the owner's confirmation. For the owner to say, beside the reference video: whether the wire is to be sunk in less or more than 0.3 of its thickness, and whether it is to be gold, as it is there, where the library's is copper.

What waits: a rib of tinsel, and one on a flat surface, which come with the Red Frances. They are reported as not built.

Done when: the nymph's copper rib counter-wraps the abdomen in six even turns and sits on it, and a rib over a surface that changes along its length never sinks below that surface.

### 9. Thread start and whip finish (built)

Add the thread's own tie-in at the start of a pattern's first wrap, and `whip_finish`: a few tight turns and a small head at a station.

The turns lie in front of their station, and end short of a body that ends there. Beside a bead they lie right behind it. Behind a wing case they go over the roots of the legs and over the collar, and hold the legs back, so that the legs leave from the rear edge of the thread, as they do in the reference video. The herl beside them goes down as the thread comes by. The first thread of a pattern is started over its own loose end. How the generators read the steps (`packages/geometry/src/whip.ts`, K1 to K6, `wingcase.ts`, W8, and `threadend.ts`, E1) are working assumptions awaiting the owner's confirmation.

The app winds the turns, with the step's instruction, as the last step of the Red Frances and the last but one of the nymph. The legs go down under the first turn, one after another, and each later turn takes the place they come out at further back. The herl goes down beside them. The thread's loose end is there when the first thread starts, is covered turn by turn, and is trimmed once six turns hold it. With the whip finish, and since then the head cement after it, every step of the nymph is drawn, and the app says that the fly is finished. On the Red Frances the first step and the last are drawn, and the seven between them wait for their generators.

For the owner to say, beside the reference video: whether the nymph is to have more than 4 turns, which are 0.17 of the bead's width where the video's are about 0.23 (6 turns would be 0.26), whether the thread behind the nymph's bead is to pull in what is under it, to about 0.6 of the bead's width as it does there, where it lies level at 0.87, whether the Red Frances's head is to lie further back than 0.03 mm from the tube's front end, and whether the thread's cut is ever to be shown. The cement stood here too, and is built now (below). Whether the nymph's thread is to be rust brown as it is in the video stood here too, and the owner has answered it: it is dark brown (task 12).

**The drop of head cement, added on 2026-12-24.** The owner's written specification ends with "Clear Head Cement or UV Resin, 1 tiny pin-drop", and the reference video puts a drop on its whip finish. So the nymph has a twelfth step, `head_cement`, which names its whip finish. A clear drop comes to the thread behind the bead, sinks, and spreads round it as a thin film: the thread is a little darker and shines, and its turns are still told. The Red Frances has no such step.

What was assumed, and is the owner's to change: a film 0.012 mm thick, a drop that holds as much as the film, which on the nymph is 0.48 mm across, put on halfway between the top and the tier's own side, a film that takes 35 percent of the light behind it and is as glossy as a `roughness` of 0.25 (`content/materials.json`), and 2.6 seconds for the step. The step's texts, its name and the material's label are drafts in both languages. The readings are C1 to C7 in `packages/geometry/src/cement.ts`. The owner has not been asked about any of it.

For the owner to say, beside the reference video:

- whether the cement is glossy enough. The drop is easy to see at a phone's size, but the finished film is a small change there, because the band it lies on is about 13 by 35 points: a little darker, with two short rows of glints. The library's two numbers set it, and much more of it soon looks like a ring of plastic;
- whether the drop is to be larger, as the video's words "a nice liberal drop" have it, or tiny, as the specification has it and as it is;
- whether the drop is to spread faster. It takes 1.8 seconds, of which the gloss is seen running for about half a second from the view the app opens with. For about the last second the film goes round the far side, and nothing moves in the picture;
- for the tier who reviews the Icelandic: the app named the whip finish "Lokahnútur" while the texts said "endahnút". Since the instructions were rewritten on 2026-12-24 the app's name is "Endahnútur" too (below, "The nymph's instructions for a beginner").

Known, and seen close up only: from the front, the top of the band shows a pale corner with a straight edge, where a lamp grazes it, because the thread and so the film have 30 places round. The thread had it before, and the film makes it a little whiter.

Not done, and each a change of its own. No fly in the library is tied so:

- cement on turns that a tail or a bunch tied in further forward passes over is built, and its drop comes in through those fibers;
- on a hexagonal tube the finished film leaves a thin grey line along the band's outline, seen close up. On a round thread it leaves none.

Done when: the nymph's whip finish sits right behind the bead, the Red Frances's sits at its own station, and the turns are revealed in order.

### 11. Cached surfaces (built)

Keep each step's result and the surface it left, so that changing step k rebuilds only steps k to n.

A build keeps both, and `restack` takes an earlier build and builds from the first step that differs (`packages/geometry/src/stack.ts`). What counts as a difference is in that file's header and in `docs/ARCHITECTURE.md`, section 5.

What waits: no part of the app uses it yet, because nothing in the app edits a pattern. The designer is to. Another seed, another armature or size and any change in the materials library build every step again, also where a step uses none of what changed.

Done when: changing the bead or the abdomen profile re-seats every later layer, an unchanged earlier step is not rebuilt, and a pattern rebuilt this way is identical to one built from nothing.

### 13. The whole fly (built)

Every step of the nymph is built and drawn, and the fly was checked as a whole on 2026-12-23.

**From its JSON, with no hand-made assets.** The built app loads a page, a script and a stylesheet, and no picture, model or texture. No name of a fly, a step or a material stands in the code. `apps/web/test/wholeFly.test.ts` takes every pattern in `content/` from its JSON to everything the scene is given and holds it to this: the same each time, however a moment is reached, only the fibers changed by another seed, nothing changed by other names for its materials, and no step refused.

**The same seed gives the same image.** Pictures are not compared in the tests, because that needs a browser in CI. It was done once outside the repository, in Chromium drawing by software. Each picture was the canvas read back pixel by pixel: at a phone's size at 61 moments, from the bare hook to the finished fly, and in four other windows at two. The moments were visited forwards, backwards and out of order. Pages opened anew gave the same pixels. After the window had been resized, or another fly shown, they did not: the edges had moved by less than a pixel, and on some screens one pixel had another colour. Both are put right, and there is no differing pixel left. Another device may still give slightly other pixels.

**What else the check put right.** The front of a half wound body was an open mouth, because the wire under the hook held it off the thread all the way round. It comes down to the thread now. The edge of the thread seemed to float above the hook where it was seen past it. The herl's quills shone grey between its turns, and the dark under them shone grey at the front while it was wound. A fiber's or a herl's colour written as `#rgb` stopped the whole view. Framing the view took as long as building the fly, and takes about a quarter of that now. The step list no longer says of a fly whose steps are all drawn that they are, and the nymph's two tie-ins are told apart by their materials.

What it found and left: the wound fibers and the herl had no tie-in and no tie-off, which they have since (the outline below), and two questions for the owner, under tasks 9 and 12. No real phone was tried.

Done when: the Pheasant Tail Nymph renders from its JSON with no hand-made assets, and the same seed gives the same image.

## After the second batch

Outline only. Turn each line into tasks when you reach it.

- **Full Pheasant Tail Nymph from JSON.** Built, as tasks 5 to 14 above. The other operations it needed (`bead`, `wire_wrap`, `tail_tie_in`, `tie_in`, `fiber_wrap`, `rib_helix`, `herl_wrap`, `wing_case`, `whip_finish`, `head_cement`), the seeded generator, and layer stacking with cached profiles. Done when the fly renders with no hand-made assets, changing the abdomen profile or bead re-seats every later layer, and the same seed gives the same image.
- **Tie-in and tie-off of wound fibers and herl.** Built. Every `fiber_wrap` and `herl_wrap` that is wound with a thread in hand now shows what it is wound with laid on at `from` and bound there, the thread taken ahead, the free end taken up and going round with the front of the winding, three turns of thread that hold it at `to`, and the rest trimmed. In X-ray the tie-in shows through the body. The nymph's abdomen takes 11.2 seconds for it, of which 4.8 are the winding, and its thorax 8.4, of which 2.4 are. How the generators do it (`packages/geometry/src/hold.ts`, G1 to G5, `strand.ts`, L1 to L7, `tieoff.ts`, O1 to O5, and `shell.ts`, S7) is a working assumption awaiting the owner's confirmation. So are the instructions of the two steps, which now say all of it: **both the English and the Icelandic text are drafts for the owner to change, and the owner has not been asked about them.** For the owner to say, beside the reference video:
  - whether the abdomen is to be tied in with fewer fibers. It shows the 15 that its band is drawn from, where the video ties in six to ten and the owner's written specification six to eight;
  - whether the herl is to be tied in right behind the bead, as the video's words say, and not at the rear of the thorax, where the pattern starts it and where the video's picture shows it hanging;
  - whether the herl is to be tied in by its tips, as the fibers are. The video says so of the fibers only;
  - whether three turns are right for tying a body off, where a wing case is tied down with two;
  - whether the two steps are too long now that they repeat. Taking the thread ahead and trimming are the parts to shorten.

  Known, and seen close up only: the herls go through the fibers that stand up for the wing case during their first two turns, and the abdomen's free end grazes the ribbing wire where it leaves the hook. The herl reaches a little way into the bead near the end of the winding, which shows in X-ray. The wing case's collar stands clear of the turns that tie the thorax off until the whip finish covers both. On the smallest phone, 320 by 568, the tip of the herl passes the X-ray button's edge in Icelandic, and in a window of 1280 by 576 what is trimmed leaves the picture at the top. It was checked in Chromium with software drawing only. No phone, no Safari and no Firefox was tried, so how smoothly the free end goes round there is open.
- **The nymph's instructions for a beginner.** Written on 2026-12-24. The owner, who was reviewing the nymph on a phone, asked for the exact name of each material, the number of turns and the like, and how the ends of each wrap are made fast, "since this will be a tutorial for a beginner". Each of the twelve steps now tells every action in it, one a line, in English and Icelandic (`content/patterns/pheasant-tail-nymph-bh.json`). The app shows such a text as a numbered list, and under a step's heading it shows the library's label of what the step is made with (`docs/ARCHITECTURE.md`, section 4). A number in a text is the number the build makes, and `apps/web/test/instructions.test.ts` holds both languages to it. How a beginner is taught each end was read on teaching pages before the texts were written, and no sentence was taken from any of them. Every dimension is still a placeholder, and the owner has seen none of the new words yet.

  What was assumed, and is the owner's to change:
  - the words of all twelve texts, in both languages, and the line "Material:" over them;
  - where the build and the owner's two sources differ, the texts follow the build, because that is what the animation shows. The abdomen is tied in with 15 fibers, where the video has six to ten and the written specification six to eight. The tail is bound with 5 turns and the wire with open turns from the lead to the bend. The wing case's fibers are tied in by their cut ends with the tips to the rear, where the video has the tips forward. The herls are wound side by side, where both sources twist them with thread. The wing case is tied down with 2 turns, and the whip finish alone holds the legs;
  - the lead is "10 turns". The build makes 10.13, and the progress slider's spoken value counts the last part of a turn as one more, so a screen reader hears "of 11";
  - two things have no number, because no tier counts them: the turns of the thread base and the open turns that bind the wire. The open turns that take the thread to the lead before those have one since 2026-12-24, when they were built. One more has none because the build makes no number for it: the piece of wire to cut ("about as long as a finger", where 5 mm of it are drawn);
  - no text names the barb, because none is drawn. They say "where the shank starts to bend";
  - how much room the instruction gets (`apps/web/src/room.ts`: the view's floor of 180 points, three lines at least, and the strip of 12 points for the mark in `app.css`). With the nymph the view of a phone of 393 by 660 is 186 points tall, where it was 238.6, and 4 lines of the instruction show. A step needs 8 to 20 lines there in either language, so every step scrolls. On a phone of 393 by 760 the view is 185 points tall, where it was 338.6, and 9 lines show: two steps then show whole in English and one in Icelandic. The view is that low at every state, also at the finished fly and the bare hook, where the place under it is empty but for one line, because the place of the step being tied never changes its height. Back, Play and Next are where they were;
  - what the picture pays for it on those two phones, measured in Chromium at a picture every 0.05 of a second. The finished fly is drawn 310 points wide on 393 by 660, where it was 315, and 309 on 393 by 760, where it was 322. In step 10, which took 3.1 seconds then, the wing case's tips are cut at the top edge for 1.1 seconds: 0.75 on their way over and 0.35 more while they are set as legs. It was 0.45 of a second on the 660 phone and never on the 760 phone. Their ends lie under the X-ray button for 1.85 seconds, where it was 0.4 and never. In step 1 the bead starts its slide in the band of the hint at the foot of the view, with up to 98 points of it there, where it was 29. The hint goes away when the tier first focuses on a station;
  - what could be chosen instead, each a change of its own. A higher floor on a taller phone: on 393 by 760 the view and the text share 367 points, so a view of 240 would leave 6 lines. A higher floor on every phone: on 393 by 660 they share 267 points, so a view of 200 would leave 3 lines. Keeping the tips clear of the X-ray button and the bead clear of the hint is a change to how the view frames what swings past (`framing.ts`), and no part of this one;
  - on a phone held sideways 3 lines show, and the text scrolls beside the view. The station slider and "Whole fly" are in sight where they were before (852 by 393, 760 by 393, and 667 by 375 in English), and Back, Play and Next end up to 29 points lower than they did, for the material's line and the mark's strip. At 844 by 340 the foot of "Whole fly" is now under the edge, where the slider beside it was already. On 568 by 320 in Icelandic the instruction has one line, so that Back, Play and Next stay in sight;
  - in a wide window the view is at the height where the fly keeps its size, and the instruction has what is left: 3 lines of 15 at 1440 by 900 beside a view of 623 points, 3 at 1440 by 700 and at 1280 by 576, 4 at 1024 by 768, and 5 at 1080 by 800, where the view is 483 points tall in English and 464 in Icelandic and was 572 and 523. The fly is 849 and 846 points wide there, where it was 858 and 854. At 760 by 900 15 lines show of 19 in English and 22 in Icelandic, and the fly is 597 points wide where it was 620. A desktop reader would be better served by more lines and a smaller fly, or by a column for the instruction that is as tall as the panel. Either is a change of its own and the owner's choice;
  - the Red Frances's two drawn steps show their thread under the heading as well, so its view is 20 points lower than it was. Its texts are as they were, one line each;
  - the list behind the Steps button still shows no material for the wing case and the whip finish. Only the step being tied does.

  What the texts say and the animation does not show yet. Each is a tier's own move, and no hand or tool is drawn in any step yet. The owner has said since that they are to be animated tools (`docs/DECISIONS.md`, open item 1):
  - step 1: the hook held in the fingers while the bead goes on, and clamped after;
  - step 2: the lead wire broken off at both ends of the coil. The coil has clean ends from its first turn;
  - step 3 and every step after it: the bobbin that the thread hangs from. The thread itself is drawn since 2026-12-24 ("Teaching the technique", below). The text can say "let the bobbin hang" once one is drawn;
  - step 3: the hand that holds the loose end. The cut is shown, the scissors are not;
  - step 4: the fibers cut from the feather and pinched on top, and the butts cut off. They come as short as the turns that bind them. The 5 turns are wound toward the place where the thread hung from 0.75 mm in front of it, and the text gives them no order;
  - step 5: the wire cut from its spool;
  - step 6: the fibers twisted by hand. The wound fibers are drawn twisted;
  - step 8: the butts cut off, as in step 4;
  - step 9: the brittle tips of the herls cut away before they are tied in;
  - step 10: the fingers that pull the fibers tight, part the tips and stroke them back;
  - step 11: the knot itself, which is the thread's end drawn under its own turns. Only the 4 turns are shown, from the bead back, and then the thread is cut and falls. One line cannot teach a beginner this knot. It is to be shown with an animated tool (open item 1);
  - step 12: the needle that brings the drop, and the drying.

  For the tier who reviews the Icelandic. All of it is a draft. One word stands for one thing in the texts and in the app's names, and these are the choices:
  - whip finish: "endahnútur" everywhere now. The app's name was "Lokahnútur" and is "Endahnútur". Three Icelandic pages of two sites say "endahnútur", one says "lokahnútur";
  - kept as it was, and rare on the Icelandic pages that were read: "tvinni" for the tying thread. One sentence of one page has it, one recipe on a shop's page lists "Tvinni" with a black 8/0 thread, and a word list has "tvinnakefli". The usual words are "þráður" and "hnýtingarþráður";
  - kept as they were, and not found on any Icelandic page that was read: "vængslíður" (the pages say "vænghús"), "fætur" for a fly's legs ("lappir"), "hauslakk" ("lakk" or "flugulakk"), "blývír" (one recipe says "blýþráður"), "undirlag", and the two compounds "fasanafanir" and "páfuglsfanir", whose parts are found. They stayed because the library's labels, the app's names and the Red Frances's texts use them, and a change belongs in all of those at once;
  - the tail is "stél" in the texts now, as in the app's name "Stélfesting": step 4 says "Þær eru stélið". The texts said "skott", which the pages' recipes use more;
  - new in the texts, and found on Icelandic pages: "afturbúkur" for the abdomen, "hnútajárn" for the whip finish tool, "þvinga" for the vise, "auga", "oddur" and "nál";
  - new in the texts, and not found: "gisnir vafningar" for open turns, "fastir vafningar" for tight ones, "strengur" for the twisted fibers, "þín megin" and "fjærhliðin" for the tier's side and the far side;
  - four wordings were changed on 2026-12-24 after a review that read the language and ran nothing, and are for the tier to judge. Step 3: "Haltu áfram að vefja aftur eftir leggnum" stands where "Vefðu áfram aftur" stood, which reads as "wind on again". Step 4: "Haltu þeim föstum ... milli þumals og vísifingurs", where "Klíptu þær fastar" stood. Step 11: "hnúturinn sem festir tvinnann í lokin", where "hnúturinn sem lýkur tvinnanum" stood. Step 12: "Láttu lakkið hvorki fara á fæturna né í auga öngulsins", where "Haltu lakkinu frá fótunum og úr auga öngulsins" stood;
  - a cut end is "afklipptur endi" in steps 8 and 9, and every cut is "klipptu". The pages' word for the bobbin holder, "keflishalda", is in no text;
  - still two words in the app's names: a step of pheasant tail fibers is "Trefjavafningur" while every text and label says "fanir", and "fanir" stands for the fibers and for the herl alike. A tie-in is "Festing" where the texts say "festu" and "hnýttu".

  What the reviews of 2026-12-24 found and this change does not mend, each a change of its own:
  - A test of the page itself. The rules for the instruction's room, the markup of the step being tied and the keys are tested. What `App.tsx` does with them on the page is checked by scripts in a browser only: the measuring, the text put back to its top at a new step, the focus handed on, and the listener for a window that changes. A test of that needs a page in the tests, which is a new package, so ask first.
  - More lines for the instruction in a wide window, as listed above.
  - A cue at the top of an instruction that is scrolled part way. Only its foot is marked.
  - From the bare hook, Next plays step 1, whose text is on screen there already, so a text that the tier scrolled there stays where it is.
  - The view at the finished fly and at the bare hook, which could have the height back that the instruction does not use there. Then Back, Play and Next would move between those two states and the steps.

- **The rib's wire tied off and broken away.** Built on 2026-12-24, from the same words of the owner as the instructions: "the details of securing the ends of each wrap need to be as well". The text of step 7 told it, and the animation did not show it. Now the wire goes straight on under the hook at the front of the abdomen, three turns of thread go over it, and the rest of it is moved round in small circles until it breaks off at the thread (`packages/geometry/src/tieoff.ts`, O6 to O8, and `rib.ts`, R5 and R7). It is part of every `rib_helix` of wire that is wound with a thread in hand, as the ties of a body are part of theirs, and no field of the schema was added for it. The step takes 6.3 seconds, where it took 3.6. No tool is drawn.

  What was assumed, and is the owner's to change. The owner has not been asked about any of it:
  - 3 turns, as on the bodies and as the written specification has it over the wire. Its 2 more behind the wire are not made;
  - they lie in front of the turns that tie the abdomen off, and not on them. On them they would lift the thorax and the wing case by about 0.02 mm, and the shortest leg would be left right at the specification's 5 mm, where it is 5.01;
  - the wire is held forward and out at 45 degrees while they go on, with 2.5 mm of it drawn;
  - three circles, 15 degrees to each side, in 1.44 seconds, and 0.36 more for the piece to go;
  - the words of step 7 in both languages, and what the slider tells a screen reader of the new move ("wire broken off"). The Icelandic is a draft. The text has five actions where it had four, so on a phone of 393 by 660 it was 16 lines in English and 15 in Icelandic, where it had been 12, and is 17 in both since the thread in hand. The view is as tall as it was.

  What stays, each a change of its own:
  - a rib with no room for the turns in front of its end has none: at a bead, or where the turns that tie its body off have taken the room. A tier would tie it off on the body's last turns then;
  - the turns begin in front, at 5.14 mm along the zone, and the thread was left behind the abdomen's own turns, at about 5.85. The thread goes over to there once the rib is wound;
  - between the turns that bind the wing case's fibers, which are a quarter of a width apart, a little copper shows from below, and at their lower edge from the side, from step 8 until the thorax is wound over it in step 9;
  - a body is round. So one that is wound right in front of a rib, with no bunch between them, is as thick all round as the end of the wire is out under the hook. A body slimmer than that bulges there, and one so short that it lies wholly over the wire is refused, though it was built before. No pattern in `content/` has one;
  - a second rib over the same body does not know the end of the first from its turns: where both end under the hook its wire lies up to 0.07 mm deep in the first one's, and where it ends on top it stands up to 0.35 mm off. No pattern in `content/` has two;
  - the piece that is broken off a rib wound to the rear can fly through a hook's bend before it is gone, by up to 0.11 mm on the size 16 nymph hook and 0.34 on a small treble. No pattern in `content/` winds one that way;
  - it was looked at in Chromium with software drawing only, on no phone, in no Safari and no Firefox.
- **What the ties of a body leave out.** Each of these is a task of its own, for when a pattern or the owner asks for it:
  - The free end of a bunch that a body takes. Where an earlier `tie_in` has bound a body's fibers, the body has no tie-in of its own and is tied off, but the bunch stands where it was tied in and does not go round. It needs a free end that starts on the bunch's fibers, and the bunch hidden as it is taken. No pattern in `content/` has one.
  - The herls twisted together in a loop of thread before they are wound, and the thread base wound back over before them. The schema has no word for either.
  - A small tuft of butts in front of the turns that tie a body off, as the reference video shows for a moment. Under the wing case's bunch it would have to be pressed flat.
  - Ties on a hexagonal tube, once bodies are built there.
  - The thread led ahead beside the end of a coil in two cases: where a thread base covers the coil it stands up to 0.5 mm clear just past its end, and where a wire is bound right up against the coil it goes through the wire's turns. All of it is under the finished body. No pattern in `content/` has either.
  - The name of the move on the screen. A body's step has ten, and which one is going on is only in what the slider tells a screen reader. Whether to show it beside the slider is the owner's to say.
- **Teaching the technique.** The owner asked on 2026-12-24 for the technique of tying to be shown in detail, "like where start the thread and where to stop", with its tips and tricks, and answered open item 1 with "Animated tools" (`docs/DECISIONS.md`). In this order, each a change of its own: the end of the rib tied off and broken away, which is done (2026-12-24); the thread in hand, which hangs from the hook where the tier left it and goes along as it winds, done the same day; the nymph's steps brought in line with how the reference video ties them; the other ends that are cut or broken off; the tools; and a tip and a usual mistake beside a step.

  **The thread in hand.** From its first turn to its cut one sees where the thread is: it goes round with the turns, held close, hangs down behind the hook between them, and is taken in open turns that stay on the hook where the way is long (`packages/geometry/src/inhand.ts`, H1 to H12, and `apps/web/src/scene/InHandMesh.ts`). Where it hangs follows from what is built, on every pattern, and no field of the schema was added for it. Asked "Should the thread hang behind the hook, or in front as in your video?", with a sheet of six moments from a trial, the owner answered "Hang it behind".

  What was assumed, and is the owner's to change. The owner has been asked about none of it but the side:
  - 4 mm of it are drawn while it is held, and the end fades where the hand would be. No hand and no bobbin is drawn;
  - it is 1.5 points wide, with no mark where it leaves the hook and no light edge. Between the turns it hangs toward the foot of the picture and fades just above the line of words there, so that it crosses out no letter. Seen from above it fades on its way down;
  - 0.3 seconds to take it up, 0.5 to let it hang and 0.9 to cut it. The nymph's steps take 70.0 seconds with that, where they took 61.5. The owner was told about 70 and about 60 before it was built. At a quarter of the speed the abdomen takes 45 seconds, where it took 40;
  - after a tie it is let hang while the tier already reaches for the scissors, and the abdomen's fibers and the herls are wound with it hanging in front of them;
  - what it lays between the steps' own turns makes nothing thicker, not the six open turns to the lead either. The plan for this piece counted those as one more layer. On size 14 the turns that tie the abdomen's fibers in then showed at the bend, so that was left;
  - on the finished flies all of that is covered but in one place: at the rear end of the Red Frances's tube the thread goes on for 0.58 of a turn to where it hangs, and lies on a strip of bare tube there, up to 0.1 mm wide, that its last turn leaves open. So the thread now reaches the tube's rear edge on those sides. The finished nymph differs by a trace at the two ends of its thorax: 39 dots of a picture 786 by 370, one of them by a tenth and the rest by less, which is not seen at eight times the size;
  - while the rib is wound the thread leans 7 degrees away from the tier, so that the wire comes past it on its way to the tie-off. In the side view on a phone its foot moves by less than 2 points. A tier holds the bobbin aside there;
  - over steps that are not drawn it goes from one place to the other unseen, on the Red Frances from the rear end to the head;
  - the sentences that say where to let it hang, in both languages, and what the slider tells a screen reader of the new moves. The Icelandic is a draft.

  What stays, each a change of its own:
  - the thorax is wound right up to the bead, and its last edge goes over the place where the thread hangs, 0.06 mm behind the bead. Close up the thread comes out between the two;
  - the thread goes through the free end of a body's fibers. As it is taken up for the turns that tie them in, and again as it ties them off, it goes round through the fibers where they hang: all 12 of the abdomen's and all 3 herls, middle through middle, up to 4 mm out from the hook, for 0.04 to 0.08 seconds each time at the normal speed. A tier holds the free end aside there, and so could the app. What else a step is just binding, the thread touches at the root as it goes over it, by up to 0.05 mm;
  - where the next turns are right beside a bead, or the end of a coil, the held thread can lean into that for a moment on its way there. It is kept clear of the hook alone. No pattern in `content/` has it: the nymph's thread comes within 0.04 mm of its bead. A made-up fly of a 2.8 mm bead, thread behind it and a whip finish at 0.08 on the size 16 hook has the thread 0.25 mm inside the bead, and one with a body bound across the end of a bare lead has it 0.2 mm inside the lead's last turn;
  - on a thick tube the thread seems to hang from the wrong place, for the camera is near and the far side of the tube is drawn nearer to the middle of the picture. On the Red Frances, on a phone of 393 by 660, it comes from under the bare tube 23 points behind the whip finish, whose turns are 19 points wide there, and at the end of step 1 it hangs 28 points in front of the tube's rear edge. On the nymph it comes out 4 points behind the knot on a phone, and 10 in a window of 1280 by 800, in step 11. It is to be settled when the Red Frances is drawn, with the owner: the thread could leave a thick tube from further under it, still behind, or something could show where it leaves its turns;
  - the first turn of a whip finish is drawn about three times as wide as the next ones, because it takes in the room up to the bead. Close up in step 11 one now sees a thin thread feed that wide strip at its rear corner. That turn could be as wide as the others, with the room to the bead a shape of its own under it;
  - what the slider tells a screen reader while the thread is let hang after a tie, and before it is cut: it names the move that goes on beside that, so it says "excess trimmed" or "wire broken off" while the thread still comes round, and "thread cut" while the thread is still whole. The slider's keys never stop there;
  - where a rib is wound right over the place the thread hangs from, its wire goes through the thread at each turn. No pattern in `content/` winds one so. If the nymph's rib comes to end where the thread waits in front of the abdomen's own turns, as in the reference video, look at it again;
  - on a hexagonal tube no long way is laid, as no body is built there yet: the thread hangs where the next turns start from the first moment of their step;
  - a pale thread would be hard to see on the stage and would need a dark edge. The library has none;
  - it was looked at in Chromium with software drawing only, on no phone, in no Safari and no Firefox, and no tier has seen it move.
- **The tips at the wing case's collar, laid clear in fewer moves.** Found on 2026-12-24, when the nymph was made quicker to build. The collar begins 0.09 mm behind the bead, and there `laidClear` (`packages/geometry/src/clear.ts`) moves 24 pieces of the tips 37 to 200 times each, by less and less. That is all but 20 of the 3,223 moves the whole fly takes, and about 1 of its 30 ms. Fewer moves would leave those tips in slightly other places, so the recorded fingerprints would change.
- **Player.** The statechart, step playback with looping, next, back, repeat, pause, speed and scrub, the step text panel, X-ray, and keyboard or page-turner control. Tasks 5, 7 and 12 brought part of this to the app without a statechart: the steps in order, next, back, pause, scrub, and the step's text (`docs/ARCHITECTURE.md`, section 8). Since then a step also loops until the tier moves on. Part 1 of the rest is built too: four playback speeds, a button that replays the step from its beginning, and a page-turner's keys. They were checked in Chromium only, with a keyboard's keys: no real page-turner or pedal, no Safari and no Firefox was tried. X-ray is built as well, as part 2: a button over the 3D view draws the bead, the bodies and the turns of thread that cover something as thin films, at every step, and leaves the playing as it is. In Chromium with software drawing, on both flies, the plain pictures are the same as before it, pixel by pixel but for a few at the end of a whip finish (`docs/DECISIONS.md`), also after switching it on and off. No phone was tried, so how fast it is there, how long the first fly takes to show (in software drawing 0.8 seconds longer than before, because it is drawn once in X-ray first), and whether the films read in daylight are open. For a tier to judge: the piece of the loose end that the first turns hold is thicker than the thread, so it stands through the glass turns and can look as if it lay on them, and the dark thread that binds the tail and the wire is hardly seen over the dark thread base. On a wide screen and on the smallest phone the tips of the wing case pass under the button for half of that step. The cutaway that stood here was dropped: the owner said on 2026-12-23 that it is not necessary. Still to do here: the statechart, whose library is a provisional item to ask about first. Done when all twelve steps play and advance, and X-ray toggles without disturbing playback.
- **Red Frances on a tube.** `dubbing_body` and `hackle_palmer`, and the trailing hook drawn behind the tube.
- **Voice.** On-device keyword spotting wired to the same events as the buttons, with a listening toggle and a confirmation sound. The report's target: at least 90 percent of 50 spoken commands recognized at about one metre in kitchen noise, and fewer than two false triggers in ten minutes of background talk.
- **Designer.** Edit bead, hook size, rib turns, body profile and colours against the live document, with validation messages. Done when an edit shows in under 200 ms.
- **Device builds and saving.** The app shell on one iPhone and one Android phone, and saving a user's pattern. Both wait on open items in `docs/DECISIONS.md`.

## Not scheduled

Generated step text, Icelandic voice commands, payments, gear lists, and more patterns.
