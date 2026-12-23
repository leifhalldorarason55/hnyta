# Decisions

This file records what is settled for Hnýta and who settled it. Threads treat **Decided** items as fixed, may propose changes to **Provisional** items, and must not pick an answer to an **Open** item on their own.

Last updated: 2026-12-23.

## Product brief (decided by the owner, 2026-12-19)

- A cross-platform app for iOS, Android and the web, for fly fishermen and fly tiers.
- The aim is the best fly-tying learning and design tool there is. It replaces pausing and rewinding video tutorials while working at the vise.
- **Step-by-step assembly.** A fly is tied part by part (hook, bead, thread wraps, tail, ribbing, dubbing, hackle, wings). Each step is a looping, controllable animation driven by a finite state machine that waits for touch or a voice command ("next", "repeat", "zoom", "x-ray") before advancing.
- **Procedural geometry.** Flies are generated from parameters, not modelled and animated by hand: thread wraps, dubbing bodies, ribbing helices and hackle collars along the hook, with real-time material and colour swapping and X-ray or cutaway views of the underbody.
- **Designer sandbox.** Users swap hook geometries, bead sizes and material layers in real time to prototype their own patterns.
- **Monetization.** Subscriptions, pattern packs and affiliate gear lists, on mobile and web.
- Built by one developer.
- The app deploys in Iceland. Working reading, not yet confirmed in these words: Icelandic users are the first market, and the product stays English-first with Icelandic as the second locale.
- **Name: Hnýta.** The repository slug is `hnyta`, because GitHub repository names are ASCII only.

## Decided

| # | Decision | Decided by | Notes |
|---|---|---|---|
| T1 | TypeScript, with Three.js through React Three Fiber, built web-first | Owner, 2026-12-19 | Recommended by the research report and by Claude. The fiber spike below is the checkpoint that could reopen it. |
| T2 | One pattern schema drives both the player and the designer. The armature is a hook (one to three points) or a tube, stations run along the tying zone, and all user-facing text is keyed by locale. | Owner, 2026-12-19 | Implemented in `packages/schema` the same day. The owner has not reviewed the implementation yet. |

## Provisional

Recommended by the research report or by Claude. The owner has not confirmed these, and each is cheap to change at this stage.

| # | Item | Source | Revisit |
|---|---|---|---|
| P1 | App shell: Capacitor around the web app for iOS and Android, plus an installable web app. Expo (React Native) is the fallback if WebView performance disappoints. | Report | Before the first device build |
| P2 | Step logic as an XState statechart | Report | When `packages/fsm` starts |
| P3 | Zod for the schema and validation | Report | Already in use in `packages/schema` |
| P4 | Classic WebGL renderer for the prototype, WebGPU later. Shader code stays separate from geometry code. | Report | After the prototype |
| P5 | Voice through on-device keyword spotting with sherpa-onnx, English commands first. A Bluetooth page-turner and large tap targets are the fallbacks. | Report, Claude | When voice work starts |
| P6 | Supabase as the backend, hosted in an EU region | Report | When accounts or saving start |
| P7 | Store purchases through RevenueCat, web billing through Paddle | Report | Before any paid feature |
| P8 | pnpm workspace, Vite and Vitest | Report | First backlog task |
| P9 | First pattern: Pheasant Tail Nymph. Second: Red Frances on a tube. | Report, Claude | Any time |
| P10 | Schema details Claude changed without being asked: `taper` merged into `profile`; `direction` means wrap sense only; `wing_case` names its tie-in step; beads carry a numeric `bore_mm`; library files are wrapped with a version and a note. | Claude | When the owner reviews the schema |
| P11 | Geometry generators are pure, deterministic and independent of the renderer | Report, Claude | Not expected to change |

## Checkpoint: the fiber spike

Fibers (hackle, dubbing, marabou) are the hardest part to make convincing, and no engine choice removes that risk. The criteria below were proposed by Claude and are not yet confirmed by the owner. Before more is built on T1:

- Render a hackle collar, a dubbed body and a marabou tail from generated geometry.
- Run it on the owner's own phone, inside a WebView. The target is 60 frames per second, with 30 as the floor on a mid-range Android phone.
- The owner judges whether a tier would trust how it looks.

If it fails, the first response is art direction and level of detail, because phone GPU limits are shared by every engine. Changing the engine is the last resort.

**Result, 2026-12-22.** The owner ran the test page on their own phone and said of the fibers: "They look good".

- **Speed.** An iPhone 14 Pro, with the page opened inside the Claude app. With the whole fly in view, every step from 50% to 800% density read between 56 and 60 frames per second on a 60 Hz display, at a pixel ratio of 2. The last step drew 95,575 fibers and 779,420 triangles.
- **Not tested.** The close view, a long run as the phone warms up, and a mid-range Android phone, so the floor of 30 is still unproven.
- **What follows.** T1 stands, and the fiber tasks in `docs/BACKLOG.md` go ahead.

## Open

The owner decides these. Threads do not.

1. **Technique teaching.** Procedural 3D shows what goes where and in what order, but not how hands and tools perform a pinch wrap or a whip finish. Options: animated tools, short clips of real hands, or both, as a reusable library linked from steps.
2. **App shell.** Confirm P1 before the first device build.
3. **iOS builds.** They need macOS, and the development laptop runs Windows. Options: a cloud macOS build service, or a Mac.
4. **Legal form.** Selling as an individual or through a company. It affects the store accounts, VAT registration and which contact details are published.
5. **Icelandic voice commands.** They need a small model of their own, because the English keyword model does not cover Icelandic.
6. **Gear lists in Iceland.** Direct referral deals with local fly shops, affiliate networks, or both.
7. **Measurements.** Where real hook and tube dimensions come from, and how users report corrections.
8. **Pricing.** The split between subscription and pattern packs.
9. **Weekly time budget.** The report's four-week plan assumed about 20 hours a week. The owner has not stated a figure.

## Facts to verify before launch

Collected on 2026-12-19 from the research report and follow-up searches. This is a checklist, not legal advice. Rules and prices change, so check each one again before acting on it.

### Payments and tax

- Stripe was reported as not onboarding Iceland-based businesses. [Kling guide](https://kling.is/en/guides/stripe-in-iceland)
- Paddle, a merchant of record, was reported to accept Icelandic sellers, and RevenueCat supports it for web billing. [RevenueCat web overview](https://www.revenuecat.com/docs/web/overview)
- Lemon Squeezy was reported as closed to new sign-ups and winding down.
- Apple and Google were reported to remit Icelandic VAT on store sales. The standard rate is 24 percent, and the registration threshold was reported as ISK 2,000,000 of taxable turnover in 12 months. [Skatturinn on VAT](https://www.skatturinn.is/english/companies/value-added-tax/)

### Iceland-specific rules

- Advertising aimed at Icelandic consumers must be in Icelandic. [Act 57/2005](https://www.althingi.is/lagas/nuna/2005057.html)
- A provider of electronic services must keep its name, kennitala, postal and email address and VAT number easy to find. [Act 30/2002](https://www.althingi.is/lagas/156a/2002030.html)
- GDPR applies through Act 90/2018, and Persónuvernd is the regulator. [Persónuvernd](https://personuvernd.is/information-in-english/greinar/nr/437)

### Stores

- App Store metadata cannot be localized into Icelandic. Google Play listings can. [Apple](https://developer.apple.com/help/app-store-connect/reference/app-store-localizations/), [Google](https://support.google.com/googleplay/android-developer/answer/9844778)
- For a developer who counts as a trader, selling in the EU makes Apple show a verified address, phone number and email on the product page. [Apple on trader status](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-compliance-information)
- External purchase links and store fees were in flux in both the US and the EEA. Section 3.3 of the research report has the state as of December 2026.

### Voice

- Picovoice was reported as priced for enterprises, with its free tier ended in June 2026.
- The sherpa-onnx keyword model the report recommends covers English only. Open Icelandic speech data exists under CC BY 4.0. [Samrómur](https://openslr.org/112/)

### Market

- Red Frances and Sunray Shadow lead Icelandic salmon fishing, and the Frances is commonly tied on trebles and small tungsten tubes. [Fish Partner](https://fishpartner.com/icelandic-salmon-flies/)
- Prior art to study: Fly Tying Simulator (Pishtech) and Flybench (open source, AGPL-3.0).

## Change log

- 2026-12-19: File created. T1 and the name confirmed by the owner. Schema revised for tubes and locale-keyed text.
- 2026-12-20: The owner approved task 3 in three pull requests. The surface that layers stack on records its cross-section, so a thread follows a hex tube's flats.
- 2026-12-21: The owner approved part 3 of task 3, including a Pause/Play button. Under reduced motion the thread starts paused and finished. A pattern change keeps a paused thread paused and shows it finished, and restarts a playing one. Play at the end starts over.
- 2026-12-21: The owner changed how threads run: "I want you to just keep working without having to merge or confirm." Asked whether Claude should also merge its own pull requests into `main` once CI passes, the owner answered: "Merge them yourself". So Claude goes from one task to the next without waiting for a go-ahead, and merges its own pull requests once CI passes. `docs/PROJECT-INSTRUCTIONS.md` still says to ask before merging, and this entry is the later word. Decided and Open items stay the owner's.
- 2026-12-21: Task 4, the fiber spike, goes ahead on that instruction as proposed: throwaway code on the branch `claude/fiber-spike` with no pull request, and English-only labels on its test page. The checkpoint's criteria stay unconfirmed, and its result is the owner's to record.
- 2026-12-22: The owner judged the fiber spike's look: "They look good". The result is recorded under the checkpoint, with what was not tested. No Decided, Provisional or Open item changed.
- 2026-12-22: The owner sent a tying video of the Beadhead Pheasant Tail Nymph as the reference for that fly, with its transcript and screenshots, and asked for its weighted underbody: "Add lead wire". So the schema gains a `wire_wrap` operation and becomes version 1.1.0, an additive change, the materials library gains a lead wire, and the nymph gains a step and starts its thread behind the lead, as the video does. The pattern's other differences from the video (the tail's length, the rib's turns, the colours of the bead and the thread, head cement) are not changed.
- 2026-12-22: Looking at the nymph's bead and lead on a phone, the owner asked: "Can you add the steps? So first the bead and than the lead or whatever comes first according to the science of tieing a fly". So the app now plays the tying in the pattern's own order: the bead slides on, the lead is wound and pushed into it, then the thread is wound. The current step and its instruction are on screen, with Back and Next. No state machine and no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-22: The owner asked for the nymph's body: "start the body shapes once the lead wire is done". So its abdomen and thorax are now built and grow on in the player, as plain shapes without their fibers. The abdomen's front is raised from 0.65 to 0.8 mm, so that it covers the lead. That number, and how the generator reads the two steps (readings S1 to S6 in the header of `packages/geometry/src/shell.ts`), are working assumptions and the owner's to change. The schema is unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-22: The owner asked for the nymph's fibers: "start the pheasant tail fibers once the body shapes are done". So its tail and its abdomen are now fibers with barbules: the tail is laid on and pinned with thread, and the abdomen is wound on as a band. The thorax stays a plain shape until its flue is built. Each step now has a seed of its own. The one change to the content is the nymph's tail step: its length goes from half the tying zone to 0.78 of it, as long as the body, as in the reference video, and its text says so. That number, how the generators read the steps (readings F1 to F5, T1 to T7 and A1 to A6 in the headers of `fibers.ts`, `tail.ts` and `winding.ts` in `packages/geometry/src`) and the sizes and colours the library does not give are working assumptions and the owner's to change. The schema and the materials library are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-22: The owner asked: "start the pheasant tail fibers once the body shapes are done" and "start the copper wire rib once the fibers are done", and was told that the wing case, the legs and the peacock herl come after the tail and the abdomen, and then the rib. So the nymph's thorax is now peacock herl with its flue, and its wing case and legs are fibers: a bunch is tied in behind the thorax, folded over it, tied down behind the bead, and its outermost tips are swept back as legs. The player shows each of those moves. No barbule mirrors the lamps any more, which was meant from the start and did not work, so the tail and the abdomen are drawn a little darker and browner than before. The one change to the content is the text of the nymph's `wingcase_tiein` step, which had none, in English and Icelandic. The fibers' direction follows the pattern, which ties the bunch in with its tips to the rear and folds the tips forward, where the reference video ties the tips forward and folds the butts. How the generators read the steps (readings H1 to H6, B1 to B8 and W1 to W7 in the headers of `flue.ts`, `tiein.ts` and `wingcase.ts` in `packages/geometry/src`) and the sizes the library does not give are working assumptions and the owner's to change. The schema and the materials library are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-22: The owner asked: "I want to be able to change between steps and each step should be on reparations until the user changes to next or before". So the app now repeats the step being tied, as the decided item on step-by-step assembly says, and only the tier moves it on. Next, Back and the step list lead to a step that plays and repeats, also after a pause. This replaces two earlier rules for a fly that plays: that it goes through all of its steps by itself (2026-12-22), and that Play at the end starts the whole fly over (2026-12-21), which now holds only for the fly at rest after its last step. At a step's end, Play repeats that step. When a button leads to a step that is out of the picture, because the tier has zoomed in elsewhere, the view goes back to the whole fly, or it would stand still for as long as the step repeats. That, and how long a step stays finished before it repeats, 1.5 seconds, are working assumptions and the owner's to change. No new package was added, the schema and the content are unchanged, and no Decided, Provisional or Open item changed.
- 2026-12-22: The owner had asked: "start the copper wire rib once the fibers are done", and was told that the wire's end is bound along the hook at the rear, under the abdomen, that it is wound forward in open turns over the abdomen against the fibers, and that it would have 6 turns unless they would rather have another number. They named none. So the nymph's copper wire is now tied in under the hook and wound over the abdomen as its rib, by two operations of the geometry package: `tie_in` for wire, and `rib_helix`. The player shows both: the wire is brought under the hook and bound, and after the abdomen its free end is taken up and wound forward, and the abdomen's fibers lie down beside it as it comes by. Of the wire a tier holds only 5 mm are drawn. The changes to the content are the nymph's two wire steps: the wire is tied in from the bend to right behind the lead, station 0.55, where the pattern had 0.4 and where the reference video stops it, that step has a text, which it had not, and the rib has 6 turns where it had 5, in the step and in its text, all in English and Icelandic. How the generators read the two steps (readings E1 to E7 and R1 to R8 in the headers of `wiretie.ts` and `rib.ts` in `packages/geometry/src`) are working assumptions and the owner's to change. A rib or a tie-in of tinsel, and one on a surface that is not round, wait for the Red Frances. The schema and the materials library are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: The nymph's last step and the start of its thread are built (backlog task 9). `whip_finish` winds a few touching turns level round the front of the fly: on the nymph right behind the bead, over the groove, the wing case's collar and the roots of the legs, which it holds back, and on the Red Frances as its small head. The herl beside the turns goes down as the thread comes by. The first thread of a pattern is started over its own loose end, which is trimmed once six turns hold it. The player winds the whip finish at 1.5 turns a second, and with it every step of the nymph is built and drawn. The focus ring now goes round the highest of what is within 0.06 mm of its station, because it ran into what steps up right beside it. Where Next goes past steps that are not drawn yet, as on the Red Frances, the page now says which. How the generators read the steps (readings K1 to K6, W8 and E1 in the headers of `whip.ts`, `wingcase.ts` and `threadend.ts` in `packages/geometry/src`), the pace, the way the loose end falls and the sizes the schema and the library do not give are working assumptions and the owner's to change. The schema, the materials library and the content are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: A pattern can be built again from a changed step on (backlog task 11). A build now keeps what each step was built from and what it left, and `restack` in `packages/geometry` takes an earlier build and builds only from the first step that differs, with the same result as a build from nothing. The step runner was split into one function for each kind of step it builds, and what it builds is unchanged. No part of the app uses the rebuild yet: it is there for the designer. The schema, the materials library, the content and the app are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: The Pheasant Tail Nymph was checked as a whole (backlog task 13), and with that the second batch is finished. It is drawn from its JSON with no hand-made asset, and the same seed gives the same image. That was compared pixel by pixel in a browser outside the repository, and new tests hold it from the JSON to everything the scene is given, for every pattern in `content/`. What the check put right is in the drawing: a picture that changed by a hair after the window was resized or another fly was shown, the open front of a half wound body, a thread edge that seemed to float, grey slivers in the herl, and a material colour written as `#rgb`, which stopped the view. The step list no longer says that steps are drawn once all of them are, and the nymph's two tie-ins are named with their materials. The wound fibers and the herl still show no tie-in and no tie-off, which is written down as a task. The schema, the materials library and the content are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: The player gains a playback speed, a replay button and a page-turner's keys (backlog, "Player", part 1). The tier picks a quarter, a half, one or two times the pace. It changes how fast time runs through a step and nothing else, so a step still repeats until the tier moves on, and still stays finished for 1.5 seconds. "Replay step" starts the step being tied from its beginning. Page down and the right arrow do what Next does, page up and the left arrow what Back does, and the space bar what Pause or Play does. After a touch or a click they do so wherever the focus is, and a control reached with the keyboard keeps its own keys. The speed is not stored between visits. The replay button stands beside the progress slider, which is shorter for it, and the speed between the steps and the language. On a phone of the owner's size Back, Pause and Next have not moved, and the 3D view has lost 6 points of its height, with either fly. For that, while the button over the steps counts the drawn ones, as on the Red Frances, it may break its words onto two lines, and the picker stands beside it without the word "Speed". In a browser that knows no Icelandic numbers, as Chromium, the app now writes Icelandic decimals with a comma. The four speeds, the words and the places of the controls are working assumptions and the owner's to change. The schema, the materials library, the content and the geometry package are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: The player gains an X-ray view (backlog, "Player", part 2). A button over the 3D view shows the fly with what goes round something else drawn as a thin film: the bead, the abdomen and the thorax, and the turns of thread that lie over something tied on or over the thread's own loose end. The hook or tube, the lead, the ribbing wire and the fibers of the tail, the wing case and the legs stay solid. These are working assumptions and the owner's to change. It holds at every step, the one being tied with it, where the plan in `docs/ARCHITECTURE.md` had the inspected layer opaque, because that would hide just what a covering step covers. The wound fibers of the abdomen and the thorax are left out, so in X-ray their winding is seen as a smooth shape that grows. The piece of the loose end that the turns hold is drawn as thick as the end is, so it stands through them. The view stays on until the tier switches it off, also at "Whole fly" and with another fly, and is off after a reload. The button stands in the top right corner over the view, with one line at its foot while it is on. The words are X-ray and Röntgen, and the Icelandic is a draft like the rest. How strong the films are was chosen by eye. It changes nothing in the playing. In the plain view the edge at the end of a whip finish is drawn as it was meant to be, which it was not when a plain thread had been drawn before it: a few pixels. The schema, the materials library, the content and the geometry package are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
- 2026-12-23: The cutaway view is dropped from the plan. The owner said: "Cutaway view is totally not necessary". None of it was on `main`. `docs/BACKLOG.md` and `docs/ARCHITECTURE.md` no longer plan it, and X-ray stays as the way to look inside the fly. The Decided item "Procedural geometry" names "X-ray or cutaway views", which X-ray covers, so its wording is left as it is. No Decided, Provisional or Open item changed.
- 2026-12-23: The nymph's abdomen and thorax are now tied in, tied off and trimmed (backlog, "Tie-in and tie-off of wound fibers and herl"). Before, both were there from their first turn. A body's step now does what a tier does: its fibers or herls are laid on where it starts and bound by their tips with the thread in hand, the thread is taken ahead, the free end is taken up and goes round with the front of the body, three turns of thread tie it off, and what is left is trimmed. X-ray shows the tie-in through the body. It holds for every `fiber_wrap` and `herl_wrap` that is wound with a thread in hand, in any pattern, and no body is refused for it. The two steps take 9.1 and 6.9 seconds, where they took 3.6 and 2.4, and the whole nymph 53.6, where it took 43.6. These are working assumptions and the owner's to change: how the generators do it (readings G1 to G5, L1 to L7, O1 to O5 and S7 in the headers of `hold.ts`, `strand.ts`, `tieoff.ts` and `shell.ts` in `packages/geometry/src`), and with that:
  - the abdomen is tied in with the 24 fibers its band is drawn from, where the reference video ties in six to ten;
  - the herl is tied in at the rear of the thorax, where the pattern starts it. The video's words say just behind the bead, and its picture shows the herl hanging at the rear;
  - the herl is tied in by its tips as the fibers are, which the video says of the fibers only;
  - a bunch that a wing case folds over is not taken by a body of the same material that starts there, which is an exception to the rule that a `tie_in` at a body's `from` is that body's tie-in;
  - three turns tie a body off, and a wing case is tied down with two;
  - the seven moves of such a step and how long each takes;
  - the finished legs lie up to 0.1 mm from where they did on the size 14 nymph, and up to 0.2 mm in size 16 or with another bead, because the wing case's fibers are now bound on the turns that tie the abdomen off.

  The one change to the content is the instructions of those two steps, in English and Icelandic, which now tell all of it. Both languages' texts are drafts for the owner to change, and the owner has not been asked about them. Three things were put right on the way. A herl's barbule can no longer cut through a bead's rim between its two ends. The surface that a half wound body's front comes down to now counts the thread that binds a tail, a bunch or a wire, and the body's own tie-in, and leaves out only what an earlier step's thread holds. And the thread that is taken ahead lies tight on what is really there, a coil's turns among it, so that it does not hang in a loop where the lead ends. `restack` builds a body again also when a later wing case changes which bunch it names. The schema and the materials library are unchanged, no new package was added, and no Decided, Provisional or Open item changed.
