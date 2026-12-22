# Fiber spike

Throwaway code for backlog task 4, "Fiber spike (decision checkpoint)". It lives on the branch `claude/fiber-spike` and never merges into main.

It is one test page. The owner opens it on a phone to judge two things: whether generated hackle, dubbing and marabou look trustworthy, and whether they hold 60 frames a second. The page gives evidence. It decides nothing: `docs/DECISIONS.md` is the source of truth, and the fiber spike checkpoint there is recorded by the owner.

The fly on the page is a test subject, not a pattern. Nothing is added to `content/`, `packages/` or `docs/`, and no package is added.

## Build and open

From the repository root, after `pnpm install`:

```
pnpm --filter @hnyta/web build:spike
```

This writes `apps/web/dist-spike/` (ignored by git): `index.html` and an `assets/` folder with one script and one stylesheet. The paths inside are relative, so the folder works from any address and any sub-path.

- Serve the folder over http or https and open `index.html`. Any static host will do.
- Opening `index.html` straight from disk does not work. Browsers block a module script loaded from a `file://` address.
- To work on it: `pnpm --filter @hnyta/web exec vite --config vite.spike.config.ts`, then open `/spike.html` on the address Vite prints.

The spike has its own Vite config, `apps/web/vite.spike.config.ts`. The app's `vite.config.ts` is untouched, and `pnpm build` builds the app exactly as on main, without this page.

The page makes no network request beyond its own three files. It uses no outside font, script or image. It stores nothing: no cookies and no local storage.

## What is on the page

- The canvas: the library's size 14 nymph hook (`nymph_2xl_2xh`) and its thread base, built with `@hnyta/geometry` as the app builds them, with a marabou tail, a dubbed body (an opaque shell with strands on it), a hackle collar with its wound stem, and a small thread head in front of the collar.
- The readout under the canvas, always in view: frames a second, late frames with what late means, the slowest frame, the display's own rate, fibers (and how many of them are outside the picture), triangles, draw calls, the canvas as the browser made it, pixel ratio, multisampling, and how thin fibers are being drawn. In portrait three more lines sit behind "Show chip and browser": the graphics chip, the browser's own description, and what that description says about a WebView. In landscape they are always shown. All of them are in the copied text either way. No line of the readout is smaller than 11 CSS pixels.
- Controls in the panel below: two fixed views, turning, each part on or off, density, thin fibers, sharpness, shading, a progress slider, "Reference setting", "Measure the display", "Record this reading", "Find the limit" with "Stop", "Pixels or vertices?", the long run, three fields about the phone, and "Copy results". The text that is copied sits behind "Show the text that is copied"; one tap on "Copy results" copies all of it whether it is shown or not.
- "Numbers this test invents": every invented number that sets a size, a count, an angle, a colour or a view, with its reason, behind "Show the 106 numbers". The same list is below. "How this page measures" follows it on the page.

One finger turns the fly. Two fingers zoom and move it.

### The fly

Every fiber is one strip that faces the camera, made from the numbers below and a seed. Nothing is placed by hand and there is no image. How each part is laid out:

- **Marabou tail.** 30 barbs in six loose clumps. A clump has a direction of its own inside a cone of 12 degrees and a way it curls, and a barb takes its clump's, give or take. A barb is straight at the root, turns more and more towards the tip, and wanders a little as it goes. It carries about 20 barbules a millimetre, unevenly placed, standing out on all sides at 15 to 62 degrees, each with a length and a curve of its own.
- **Dubbed body.** The shell's outer radius runs from 0.45 mm at the rear to 0.65 mm at the front. That is the abdomen of the library's Pheasant Tail Nymph, which is tied on this hook: 0.9 to 1.3 mm across, on a wire of 0.48 mm. A test holds the radii equal to the pattern's. On the shell lie 2,235 short crimped strands that set off round the body, as wound dubbing does, stacked from 0.015 to 0.12 mm above it. They are written lowest first, so Blending draws the upper ones over the lower. Another 559 start lying and rise. That is one strand in five: the library's fuzz of 0.5 times `strandHaloPerFuzz`. Most of them are short fuzz at the outline, and a few are long and make the halo. The shell has 32 sides and eight rings on each rounded shoulder. Its colour is the middle of the dubbing's own ramp at 0.65 of its brightness, so a gap between strands reads as more dubbing in shadow.
- **Hackle collar.** The library's `barbsPerMm` of 4 is read as each side of the stem: 8 barbs for each millimetre of the five wound turns, 93 in all. Barbs leave the stem's two sides in turn. The collar leans back 26 degrees; one side leans 10 degrees less and the other 10 more. Each barb curves rearward and curls a little to one side over its outer half, so no two make the same arc. Barbs shorten from the first turn to the last, with a spread from barb to barb, and every barb's strip, measured along its curve, is inside the library's 6 to 9 mm. The first 22% of each barb is the webby base: it carries short barbules, 16 a millimetre, 2,465 in all.
- **Thread head.** The library's `thread_8_0_black`, laid by the geometry package's `threadWrap` on the surface the thread base left: three passes of touching turns over 0.7 mm, 16.5 turns, from the front edge of the collar's stem towards the eye. Only where it sits is the spike's own. It is always drawn, like the thread base, and has no switch.

The progress slider reveals the tail, then the body, then the collar, then the thread head. The head takes a fifth of the share each of the others takes.

What the parts cost at the reference setting (seed 4127), before the layout changed and now:

| Part | Fibers before | Fibers now | Triangles before | Triangles now | What changed |
| --- | --- | --- | --- | --- | --- |
| Tail | 6,481 | 6,481 | 39,666 | 52,568 | A barbule is cut into 4 pieces, not 3, so that it can curve. |
| Body's strands | 5,638 | 2,794 | 45,104 | 35,764 | Half as many strands, of 6 or 8 pieces, not 4. |
| Collar | 94 | 2,559 | 1,808 | 7,482 | 93 barbs of 12 pieces, not 8. The web is 2,465 barbules of one piece each. |
| Body's shell | | | 2,304 | 3,072 | 32 sides, not 24. |
| Thread head | | | 0 | 594 | New. One more draw call. |
| Hook and thread base | | | 4,408 | 4,408 | |
| All | 12,213 | 11,834 | 93,290 | 103,888 | 7 draw calls, where there were 6. |

103,888 triangles is 69% of the 150,000 that `docs/ARCHITECTURE.md`, section 7, gives as the budget for a mid-range phone. That budget is unproven until this spike. At 800%, the top of "Find the limit", the page draws about 779,000, under its cap of a million.

### The two views

- **Whole fly** is fitted to the fly as it is built at 100% density for the seed: every point of the hook, the thread, the shell and the fibers, at every turn angle, with 6% of the picture left clear on each side at the angle where the fly reaches furthest. The same view is used at every density, so the densities are drawn alike. At 400% the longest tail barbs reach a little further and leave about 4% clear.
- **Close: collar and body** does not turn by itself. Choosing it switches "Turn slowly" off, and the button cannot switch it on there: it reads "Turn slowly: off (not in a close view)". Turned about the close view's middle, the tail would swing through the camera. A finger still turns the fly. Turning stays off when the whole fly is chosen again, until the button is pressed.

### Thin fibers

Most fibers are thinner than a pixel at the whole-fly view. The page has three ways to draw them, to compare on the phone. Every position treats the tail, the body and the hackle alike:

- **Blending** (the start): all three are drawn with true alpha blending, never thinner than one pixel and faded to match. The hackle is drawn after the tail and the body. Within a part the fibers are not sorted, so close up a fiber that is behind can show in front.
- **Coverage fade**: all three use alpha to coverage, never thinner than one pixel and faded to match, with no blending. With four samples a pixel has only five levels, and fibers do not build up, so thin fibers look paler.
- **No fade**: every fiber at its true width, with multisampling only. Thin fibers break into dots.

The note under the switch says this for each position, and the readout's "Thin fibers" line and the copied settings say what is in force.

If the canvas is given no multisampling, the coverage fade cannot work. The page says so, and Coverage fade then draws all three parts with blending.

### The reading to record

"Reference setting" puts back the whole fly, all parts, 100% density, the app's sharpness (the phone's pixel ratio held between 1 and 2), progress at the end, blending, and shading on. The close view with everything else as above is called the reference setting in the close view.

"Record this reading" takes a measurement of its own. It stops any turning, puts the chosen fixed view square on, measures the display's own rate with only the hook drawn, then drops half a second and measures three seconds, and lets turning go on as it was. It takes about six seconds in all. The display is measured first so that a reading taken after battery saver came on is stored beside the rate the display has then. It stores frames over time, the late frames with their threshold, the slowest frame, and the fibers, triangles and draw calls of that still picture: one reading for the whole-fly view and one for the close view. While it measures, the button reads "Measuring, about 6 s. Tap to cancel", and a tap cancels it with nothing stored. The view stays square on afterwards, so a view turned by hand is not put back. The live rate on the readout is not changed by it.

## Address options

Add these after a `?`, joined with `&`. Anything left out keeps the page's own start.

| Option | Values |
| --- | --- |
| `density` | per cent: `50`, `100`, `200`, `400` (any number from 10 to 1600 is taken) |
| `view` | `whole`, `close`, `tail` (`tail` has no button; it is for close pictures of the marabou) |
| `parts` | a list from `tail,body,collar`, or `none` |
| `mode` | `blend`, `coverage`, `none` |
| `shading` | `1` or `0` |
| `sharpness` | `1`, `2`, `own` |
| `turn` | `1` or `0`. Not taken in a close view, where the fly never turns by itself. |
| `progress` | `0` to `1` |
| `seed` | a whole number. The start is 4127. There is no control for it on the page. |

For checks only:

| Option | What it does |
| --- | --- |
| `bg` | paints the page behind the canvas, for example `bg=ff00ff`, to show that the page does not shine through the fibers |
| `aa=0` | asks for a canvas with no multisampling |
| `measure=0` | skips the display measurement on load and the one after the first touch |
| `rot` | turns the fly by this many degrees at the start |
| `alpha=1` | makes the canvas wrong on purpose, with an alpha channel, so the opaque-canvas check can show it would notice |

`window.__spike` gives a script the page's numbers: `state()` (settings, counts, the readout, the display's rate, the limit table, the pixel-ratio check, recorded readings, the long run), `results()` (the text "Copy results" builds), `hashes()` (a hash of every generated buffer), and `stage` (the same actions the buttons take).

## Files

| File | What it holds |
| --- | --- |
| `fibers.ts` | The generators and the table of invented numbers. Pure: plain typed arrays out, no three.js, React or DOM. |
| `subject.ts` | The test fly: the hook, the thread base, where the parts sit, the three fiber sets for a density and seed, the boxes of the close views and the fit of the whole-fly view. Pure. |
| `settings.ts` | The settings, the reference setting, what each thin-fiber position does, where turning is allowed, and the address options. Pure. |
| `measure.ts` | Every measurement rule and every sentence the page reports. Pure. |
| `strands.ts` | The fiber material and its shaders. |
| `stage.ts` | The three.js scene, the frame loop, and the measurement runs. |
| `main.tsx`, `spike.css` | The page. |
| `../../spike.html`, `../../vite.spike.config.ts` | The entry page and the spike's own build. |
| `../../test/spike-fibers.test.ts`, `../../test/spike-measure.test.ts` | Tests of the generators, the table and the whole-fly fit, and of `measure.ts` and `settings.ts`. |

English labels are hard-coded on this page on purpose. The app's rule about the translation catalog does not apply to throwaway code that never merges.

## How the page measures

- A rate is frames divided by time. Every frame goes through `countFrame` from `apps/web/src/play.ts`, the app's own counter. That counter starts a run on its first frame and times from its second, so each restart leaves two frames untimed.
- The canvas draws every frame while the page is visible, whether or not the fly turns.
- The display's own rate is measured with only the hook drawn, as the best of four stretches of half a second: the highest frames over time. A stretch starts again when one frame in it takes longer than 250 ms, at most eight times in one measurement. The page measures it on load, and once more by itself about a third of a second after the first touch on the page has ended, because some phones hold a page back until it is touched. "Record this reading", "Find the limit" and "Pixels or vertices?" each measure it again at their start. A measurement the page makes by itself replaces the stored rate when it is higher, or when it is under 90% of it: that is what the display's cap falling looks like, as when battery saver comes on during a visit. A lower figure inside that margin is the measurement's own scatter and the higher one stays. "Measure the display" always replaces it. While the display is being measured, "Frames a second", the late frames and the slowest frame read "measuring", because those frames are of the bare hook and not of the fly.
- The guard on that rate: a reading more than 3% above the stored rate, or one that holds 60 while the stored rate says 60 cannot be read, shows the stored rate was measured too low. The page raises it to that reading, says so ("raised from 45.0 by a later reading"), and takes back the sentence that 60 cannot be read. So that sentence never stands above a row or a reading that reads 60.
- At 31 or less the page says the display is being held at about 30 and names the likely causes in place of a result. Under 24 it says the measurement itself was slow. This third case is the spike's own addition.
- A frame is late when it takes longer than 25 ms: one and a half frames at 60, whatever the display's rate. The threshold is printed with every share: on the readout, in the limit table's heading, in each recorded reading and in the copied text. On the readout, late frames and the slowest frame cover the last five seconds. After the counter starts again (a setting change, a rebuild, the end of a run) no frame is looked at until it is counting, so the page's own hitch is neither a late frame nor the slowest frame. Both are shown only when the browser's clock is fine enough to time one frame, and are marked as not available otherwise.
- "Holds 60" means at least 55.2 frames a second and "holds 30" at least 27.6: 8% under the mark.
- "Find the limit" fixes the view (whole fly, no turning, blending, the app's sharpness) and steps the density through 50, 70, 100, 140, 200, 280, 400, 560 and 800%, stopping before a step that would pass a million triangles and after a step under 27.6. Each step waits half a second, counted from the first frame drawn after the rebuild, and then measures about 2.5 seconds. A step that reads under 55.2 or under 27.6 is measured once more and the better reading is kept: the table marks it "better of 2" and a sentence under it gives the other reading. When a step fails a mark and a later step holds it, the page gives no limit for that mark. It says the readings were not steady and lists the rows.
- One frame longer than a second inside a measured step, a display stretch, a recorded reading or a long-run stretch is an interruption, as when the page was hidden with no event. The step or stretch starts again. After the third such frame in one step of "Find the limit" the row is marked "interrupted" and left out of the sentences, and the run goes on to the next step. "Record this reading" then stores nothing and says so, and "Pixels or vertices?" says that it does not tell.
- "Pixels or vertices?" reads the rate at pixel ratio 1 and at 2, both at 200% density. It says "this does not tell" when the second reading is not slower than the first, or when either reading is within 4% of the display's own rate or of that rate divided by 2, 3 or 4, because the display's refresh then sets the reading. Otherwise it gives the two frame times and a percentage that it calls rough.
- The long run logs the rate of each 36 seconds at one setting: two whole turns of the fly at 20 degrees a second. A stretch cut short by hiding the page, turning the phone, changing a setting or a frame longer than a second is dropped and started again. The log starts again when "Find the limit" or "Pixels or vertices?" ends, and every stretch measured after either says "after a load test" for the rest of the visit, because the phone may still be warm. The time shown is clock time since the log started.
- "Fibers" counts every fiber of the parts that are switched on, and says how many of them are in a part wholly outside the picture, which the renderer does not draw. "Triangles" and "Draw calls" are what the renderer drew in the last frame. "Canvas" is the drawing buffer the browser made, and says so when that is not the size the page asked for.

At the reference setting with seed 4127 the page draws 11,834 fibers (tail 6,481, body 2,794, collar 2,559) as 103,888 triangles in 7 draw calls: 95,814 fiber triangles, plus 1,896 for the hook, 2,512 for the thread base, 594 for the thread head and 3,072 for the body's shell. The close view draws 51,320 triangles in 6 draw calls, with the tail's 6,481 fibers outside the picture.

## Numbers this test invents

None of these is measured and none is a decision. The library has no marabou, no barb thickness, and no dubbing fiber length or amount, so the test uses its own numbers. `NUMBERS` in `fibers.ts` is the source. It holds every invented number that sets a size, a count, an angle, a colour or a view: 106 in all. The page shows the same list, and this copy was made from the table in the code.

What is left as plain numbers in the generators is counting and arithmetic: indices and strides, halves and quarters for midpoints, bytes, a turn in degrees, the constants of the seeded number generator, and guards against dividing by nothing. A test holds that line. The camera's field of view, the lights and the clipping planes are the app's own, from `apps/web/src/scene/Scene.tsx`.

Taken from the library, not invented:

- Hook nymph_2xl_2xh size 14 and its thread base, from the library's pheasant-tail-nymph-bh.json: tying length 11.5 mm.
- hackle_cock_ginger: stem radius 0.1 mm, barb length 6 to 9 mm, 4 barbs per mm, colours #a8672c #d39a55.
- dubbing_wool_red: fiber radius 0.015 mm, fuzz 0.5, colours #a50f15 #d7191c.
- thread_8_0_black, for the thread head: flat width 0.12 mm, thickness 0.03 mm, colour #111.

### Where the parts sit

| Number | Value | Why |
| --- | --- | --- |
| `tailStation` | 1 (station) | The tail is tied in at the rear end of the tying zone. |
| `bodyFrom` | 0.97 (station) | The body starts just in front of the tail's tie-in. |
| `bodyTo` | 0.18 (station) | The body stops at the rear edge of the collar's stem, so no thread shows between them. |
| `bodyRearRadius_mm` | 0.45 (mm) | Outer radius of the body's shell at its rear end: the rear radius of the abdomen of the library's Pheasant Tail Nymph, which is tied on this hook. A test holds the two equal. |
| `bodyFrontRadius_mm` | 0.65 (mm) | Outer radius of the shell at its front end: the front radius of that same abdomen, 1.3 mm across on a wire of 0.48 mm. The profile between is a straight line. |
| `bodyShoulder_mm` | 0.5 (mm) | Each end of the body rounds down to the thread over this length, so the shell has no step. |
| `collarStation` | 0.17 (station) | Where the stem's first turn sits, right in front of the body. The stem winds forward from here. |
| `collarTurns` | 5 (turns) | Turns of hackle, touching. A dense collar, so the collar is a fair load. |
| `collarSweep_deg` | 26 (degrees) | How far the barbs lean back from square to the shank, on average: a little, as a collar stroked back. |
| `headLength_mm` | 0.7 (mm) | Length of the thread head, from the front edge of the collar towards the eye: about five touching turns of the library's 8/0 thread in each pass. |
| `headLayers` | 3 (passes) | Passes of thread in the head, back and forth, so it stands a little proud of the shank. The geometry package's thread_wrap lays them. |
| `headProgress` | 0.2 (of a part's share) | How much of the progress slider the head takes, against 1 for each of the tail, the body and the collar. It goes on last. |

### Hackle collar

| Number | Value | Why |
| --- | --- | --- |
| `barbRadius_mm` | 0.028 (mm) | The library's hackle has no barb thickness. A guess for a cock hackle barb. |
| `barbSides` | 2 (sides) | The library does not say whether barbsPerMm counts one side of the stem or both. Read as each side: 4 barbs per mm on each of the feather's two sides, so 8 for each mm of stem. |
| `barbSpacingJitter` | 0.6 (of a spacing) | How unevenly the barbs sit along the stem. |
| `barbSideSplay_deg` | 10 (degrees) | Barbs come off the stem's two sides in turn. One side leans this much less than the collar's lean and the other this much more, as the two sides of a wound feather part. |
| `barbSweepSpread_deg` | 20 (degrees) | Spread of the lean from barb to barb, so the collar is not a perfect cone. |
| `barbAroundSpread_deg` | 30 (degrees) | Spread of each barb's direction round the shank. |
| `barbLengthTaper` | 0.4 (of the library's range) | Barbs shorten by this share of the library's range from the first turn to the last, as they do along a feather. |
| `barbLengthJitter` | 0.4 (of the library's range) | Spread of a barb's length about that, from barb to barb. Every barb stays inside the library's range. |
| `barbBend` | 0.06 to 0.3 (of its length) | How far a barb curves rearward along its length. |
| `barbBendSide` | 0.16 (of its length) | How far a barb's outer half may curl to either side round the shank, so no two barbs make the same arc. |
| `barbTipWidth` | 0.25 (of the root's) | Width of a barb at its tip. |
| `barbSegments` | 12 (pieces) | Pieces a barb's strip is cut into. |
| `webShare` | 0.22 (of a barb) | The webby base: the part of a barb next to the stem that carries barbules. |
| `webPerMm` | 16 (per mm of barb) | Barbules along the webby base. No counted source. |
| `webLength_mm` | 0.18 to 0.5 (mm) | Length of a web barbule next to the stem. At the outer end of the web it is half this. |
| `webRadius_mm` | 0.008 (mm) | Thickness of a web barbule, as a marabou barbule's. |
| `webAngle_deg` | 25 to 50 (degrees) | Angle between a web barbule and its barb. They leave to the two sides in turn, towards the barbs beside it. |
| `webTurn_deg` | 25 (degrees) | How far a web barbule may turn about its barb, out of the feather's flat, either way. |
| `webTipWidth` | 0.4 (of the root's) | Width of a web barbule at its tip. |
| `webSegments` | 1 (pieces) | Pieces a web barbule's strip is cut into: it is short and straight. |
| `stemSegmentsPerTurn` | 32 (pieces) | Pieces of the wound stem's strip in one turn. |
| `stemMinPieces` | 8 (pieces) | The wound stem's strip is never cut into fewer pieces than this. With 5 turns of 32 pieces it does not come into play. |
| `stemDarken` | 0.8 (of the ramp's dark end) | The stem is drawn a little darker than the darkest barb. |
| `collarGrow` | 0.12 (of the collar's progress) | How long a barb takes to grow as the stem passes it. |
| `collarDepth_mm` | 2 (mm) | Depth in the bundle falls from 1 at the stem to 0 this far out. |

### Dubbed body

| Number | Value | Why |
| --- | --- | --- |
| `strandsPerMm2` | 90 (per mm2 of shell) | The library's dubbing has no amount. A drawing budget, not a count of real fibers. |
| `strandHaloPerFuzz` | 0.4 (share for each 1 of fuzz) | The library does not say what fuzz means. Here it sets how many strands stand out from the body: this share of them times the fuzz, so 1 in 5 at the library's 0.5. The rest lie on the body. |
| `strandLength_mm` | 0.4 to 1.8 (mm) | The library's dubbing has no fiber length. A lying strand is the visible piece of a fiber: the shortest, plus the range times two random shares, so most are short. |
| `haloLength_mm` | 0.3 to 2.2 (mm) | Length of a strand that stands out. It starts lying and rises. The shortest, plus the range times two random shares: most are short fuzz at the outline, and a few are long and make the halo. |
| `strandLay_deg` | 55 (degrees) | A strand sets off round the body, either way, turned towards the shank's line by up to this much: dubbing is wound on, so its fibers mostly go round. |
| `strandCrimp_deg` | 24 (degrees) | The crimp of a lying strand. Each piece turns from the one before by half the turn before it plus up to this, either way, so a strand curls one way for a while and then the other. |
| `strandClimb_deg` | 7 (degrees) | Each piece of a lying strand may rise or dip by up to this, so strands cross over and under. |
| `haloCrimp_deg` | 14 (degrees) | The crimp of a standing strand, made the same way. Its pieces are shorter, so the turns are smaller. How steeply each piece stands is kinked by up to this too. |
| `haloStand_deg` | 25 to 80 (degrees) | How steeply a standing strand stands out from the body at its tip. It rises evenly from lying to this. |
| `strandMat_mm` | 0.015 to 0.12 (mm) | Lying strands start between these heights above the shell, the lowest first in the buffer, so a strand drawn later lies on top. The lower one is the library's fiber radius, and no strand goes below it. |
| `strandTipWidth` | 0.5 (of the root's) | Width of a strand at its tip. |
| `strandSegments` | 6 (pieces) | Pieces a lying strand's strip is cut into. |
| `haloSegments` | 8 (pieces) | Pieces a standing strand's strip is cut into: more, because it stands clear where its curve shows. |
| `bodyGrow` | 0.08 (of the body's progress) | How long a strand takes to grow as the body's front passes it. |
| `bodyDepth_mm` | 0.15 (mm) | Depth in the bundle falls from 1 on the shell to 0 this far out from it: just past the top of the lying strands, so what stands clear of them is drawn at full brightness. |
| `shellRampAt` | 0.5 (of the ramp) | The shell under the strands takes its colour from the middle of the dubbing's own ramp. |
| `shellShade` | 0.65 (of that colour) | The shell is drawn at this share of that colour, about as dark as the lowest strands are shaded, so a gap between strands reads as more dubbing in shadow. |
| `shellRoughness` | 0.95 (0..1) | The shell under the strands is drawn matte. |
| `shellRings` | 48 (rings) | Rings of the shell's mesh along the body, the shoulders' among them. |
| `shellShoulderRings` | 8 (rings) | Of those, the rings on each rounded shoulder, in equal steps of the quarter turn that rounds it: closest together at the body's end, where the shoulder is steepest, so it shows no steps. |
| `shellSides` | 32 (sides) | Sides of the shell's mesh round the body. |
| `strandAreaSlices` | 64 (slices) | The shell's area is added up in this many slices along the body, to spread the strands evenly over it. |

### Marabou tail

| Number | Value | Why |
| --- | --- | --- |
| `tailBarbs` | 30 (barbs) | Barbs in the tail at 100% density. |
| `tailLength` | 1 (of the tying length) | Length of the tail, like the schema's length ratio. |
| `tailLengthSpread` | 0.78 to 1.12 (of that length) | Barbs are not all the same length. |
| `tailSplay_deg` | 12 (degrees) | Half angle of the cone the clumps spread in. |
| `tailClumps` | 6 (clumps) | The barbs hang together in this many loose clumps, each with a direction and a curl of its own. |
| `tailClumpSpread_deg` | 7 (degrees) | Half angle of the cone a clump's barbs spread in about its direction. The depth in the bundle falls from 1 on the tail's axis to 0 this far off it. |
| `tailRise` | 0.06 (share) | The tail lifts slightly above the shank's line. |
| `tailTieIn_mm` | 0.22 (mm) | Radius of the spot on top of the shank the barbs leave from. |
| `tailTieInAlong_mm` | 0.4 (mm) | Length of shank the barbs' roots are spread along. |
| `tailTieInLift_mm` | 0.05 (mm) | The barbs' roots sit this far above the thread. |
| `tailCurl` | 0.15 to 0.7 (share) | How far a barb's direction has turned by its tip. The turning grows with the square of the way along, so a barb is straight at the root and curls towards the tip. |
| `tailCurlOwn` | 0.35 (of a turn) | A barb curls the way its clump does, give or take half of this. |
| `tailWobble` | 0.05 (share) | Each piece of a barb also turns at random by up to this, times the way along, so tips wander. |
| `tailBarbRadius_mm` | 0.022 (mm) | Thickness of a marabou barb at its root. |
| `tailBarbTipWidth` | 0.2 (of the root's) | Width of a barb at its tip. |
| `tailBarbSegments` | 16 (pieces) | Pieces a barb's strip is cut into. |
| `tailBarbShare` | 0.8 (of the tail's progress) | The barbs grow over this share of the tail's progress; each barbule takes the rest. |
| `barbulesPerMm` | 20 (per mm of barb) | No counted source. A real plume may carry up to twice this. |
| `barbuleLength_mm` | 1.2 to 3 (mm) | Barbules are long at the base of a barb and short at its tip. |
| `barbuleLengthSpread` | 0.45 to 1.5 (of that length) | Barbules are not all the same length. |
| `barbuleRadius_mm` | 0.008 (mm) | Thickness of a barbule: far under a pixel at phone size, which is the point of the test. |
| `barbuleTipWidth` | 0.4 (of the root's) | Width of a barbule at its tip. |
| `barbuleSegments` | 4 (pieces) | Pieces a barbule's strip is cut into. |
| `barbuleTurn_deg` | 137.5 (degrees) | Each barbule leaves the barb this far round from the one before, so they stand out on all sides. |
| `barbuleTurnSpread_deg` | 150 (degrees) | Spread of that direction: wide, so the barbules do not read as a spiral. |
| `barbuleLift_deg` | 15 to 62 (degrees) | Angle between a barbule and its barb. |
| `barbuleDroop` | -0.15 to 0.8 (of its length) | How far a barbule curves towards the barb's tip. Under nothing, it curves back. |
| `barbuleSway` | 0.45 (of its length) | How far a barbule may curve to either side. |
| `tailShadeSpread` | 0.35 (of the ramp) | How far a barbule's colour may differ from its barb's. |
| `tailCore_mm` | 0.25 (mm) | Radius of the shadowed middle of the bundle at the tie-in, for the depth in the bundle. |
| `tailRamp` | #3d4419 #6f7a2c #a3a85a (colours) | Olive. The library has no marabou to take a ramp from. |
| `tailSideSwitch` | 0.8 (of 1) | The two sideways directions of a barb or a clump, which curl and barbules are counted from, are built against the upright axis. Once the square of its upward share reaches this, they are built against the axis towards the tier instead. |

### Shading

| Number | Value | Why |
| --- | --- | --- |
| `rampPick` | one random place on the ramp for each fiber (reading) | The library's colour ramps have no direction. The same reading for all three parts. |
| `shadeRoot` | 0.55 (of the colour) | Brightness of a fiber at its root. |
| `shadeRootUntil` | 0.6 (of its length) | The root's darkening has faded out this far along a fiber. |
| `shadeCore` | 0.45 (of the colour) | Brightness of a fiber at the core of its bundle, standing in for self-shadowing. |
| `shadeAmbient` | 0.55 (of the colour) | Brightness of a fiber that points straight at the key light. |
| `shadeKey` | 0.6 (of the colour) | Added for a fiber square to the key light (lighting along the fiber). |

### Drawing

| Number | Value | Why |
| --- | --- | --- |
| `minWidth_px` | 1 (pixel) | A thinner fiber is drawn this wide and faded to match, except in the No fade mode. |
| `turn_degPerSecond` | 20 (degrees a second) | How fast the fly turns when Turn slowly is on. |

### The fixed views

| Number | Value | Why |
| --- | --- | --- |
| `wholeMargin` | 0.06 (of the picture) | The whole-fly view stands back until the fly, as measured at 100%, leaves this share of the picture clear on each side at the turn angle where it reaches furthest. |
| `closeAlong` | 0.02 to 0.6 (of the tying length) | The close view's box along the shank: the collar and the front half of the body. |
| `closeHalfHeight_mm` | 2.6 (mm) | The close view's box reaches this far above and below the shank's line. |
| `closeHalfDepth_mm` | 1 (mm) | The close view's box reaches this far towards and away from the tier. |
| `tailAlong` | 0.95 to 1.5 (of the tying length) | The box of the close view of the tail along the shank. That view is for pictures only: no button leads to it. |
| `tailViewHeight_mm` | -2.6 to 3.4 (mm) | That box from below the shank's line to above it. |
| `tailViewHalfDepth_mm` | 1 (mm) | That box towards and away from the tier. |

## What was checked

Everything below ran in a headless Chromium that draws WebGL in software, set up as a Pixel 7 and as a 360 x 640 phone. Nothing here ran on a phone. Where a check needed frame times, a script gave the page a made-up clock and an invented stream of frames. No frame rate from this machine is a result.

- `pnpm typecheck` and `pnpm test` from the repository root.
- The app's own `pnpm build` gives the same files, byte for byte, as main's.
- The generators: fiber, vertex and triangle counts at a pinned seed; the same seed gives identical buffers and another seed different ones; in the browser the buffers hash the same on every load.
- How the fibers are laid out, in tests: the body's radii equal the library pattern's; lying strands stay in the mat, go round the body more than along it (about 1.35 to 1) and are written lowest first; one strand in five stands out; every hackle barb's strip is 6 to 9 mm along its curve; the two sides of the stem lean differently; the web stays next to the stem; tail barbs are as long as they are meant to be, turn more over their outer half than their inner half, and set off in at most six ways when a clump has no spread; the thread head lies between the collar's front edge and the eye and has the turns the geometry package gives it. Four deliberate faults in the generators each made one of these tests fail.
- Every function in `measure.ts` and `settings.ts`: rates, late frames, the display's stretches and its guard, the density steps, the bracket sentences, the pixel-ratio sentences, the long run, the readout's lines and the copied text.
- The built page loads with no page error, no console error and no request beyond its own three files, and sets no cookie or storage. The software renderer's own driver prints four performance warnings on the first page a browser opens; they are not the page's.
- With a made-up clock, each of these now comes out right, and came out wrong on the page as first built: a slow first second and a half at load; one hitch of 180 to 250 ms in the display measurement; a 30 s stall in it; a later measurement lower than a good stored one; a reading above the stored rate; a density change with a slow first draw; a 120 Hz display with the scene at 60; a hitch, and a 40 s stall, in one step of "Find the limit"; a step cut three times; a step that fails with later steps holding; pixel-ratio readings that snap to the display's refresh, and a second reading that is not slower; a 100 s stall in the long run; the long run after a load test; "Record this reading" on a made-up phone that draws slower while the fly turns.
- The close view: it never turns by itself, draws the same triangles in the same calls throughout (51,320 in 6 since the layout changed), and a finger still turns it (real touch events).
- The thin-fiber switch: the hackle alone now differs between Blending and Coverage fade (it was the same picture before), and the three parts report the same method in every position.
- The whole-fly view at twelve turn angles in portrait at both sizes and in landscape: side on, the fly takes 84 to 85% of the width in portrait (73 to 75% on the page as first built) and never touches an edge. At 400%, at the angles where the tail reaches furthest, about 4% of the width stays clear.
- Layout at 360 x 640 and 412 x 839 in portrait and at 863 x 360 in landscape: the three folded lines, the smallest text in the readout, the length of the panel, and one tap on "Copy results" putting the whole text on the clipboard with the results text and the list still folded.
- The canvas size the browser really made, at six sizes, one of them past the browser's limit.
- The WebView line for more descriptions, among them an app that puts its own name and a bracket first, and Samsung Internet.
- After the layout of the fibers changed, on the final build: `pnpm typecheck`, `pnpm test`, the app's build against main's, the spike's build, and no change to the lockfile or any dependency list. The made-up-clock checks of the measuring rules were run again and pass, with the three counts they pin brought up to date (11,834 fibers, 103,888 triangles in 7 calls, and 51,320 in 6 in the close view). The checks that need the page really drawn were run again too: loading and requests, the buffers' hashes (equal in Node and in the browser), the whole-fly view at twelve angles and at 400%, the thin-fiber switch, the layout at three sizes, touch in the close view, and the fibers outside the picture. The progress slider was looked at in pictures at 20, 50, 80 and 96%: tail, then body, then collar, then head.
- From the first build, not repeated after the fixes: every control of the first build at least 44 CSS pixels tall; the opaque-canvas check over a magenta and a green page; a coarse clock; a refused copy and a missing clipboard; dark mode; the built script holding no `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, storage or cookie call.

## What was not checked

- Any phone, and any real graphics chip. Every frame rate seen so far came from a software renderer or a made-up clock and says nothing about a phone.
- Any iPhone, Safari or WebKit browser at all.
- Any in-app browser or WebView.
- A real battery saver or Low Power Mode, and whether a real phone holds a page back until it is touched. The measurement after the first touch was only driven by a script.
- A really hidden page, a locked phone, or a call coming in.
- Whether 250 ms and one second are the right lengths for a hitch and an interruption on a real phone. They are the reviewers' figures, tried only against invented streams.
- Whether the fibers look trustworthy. That is the owner's judgement to make on the phone. The pictures were only read by the session that made them, on a software renderer.
- Whether the layouts are right for real materials. No hackle, dubbing or marabou was measured: barb thickness, the web, the strands' crimp and the marabou's clumps and curl are all invented numbers.
- The claim that the frame loop allocates nothing is from reading the code, not from a measurement. `countFrame` returns two small objects a frame; that part is the app's own counter.
- `vite.spike.config.ts` is outside the app's `tsconfig.json`, so `pnpm typecheck` does not cover it.

## Known problems

- Every fiber is one flat strip that faces the camera. Close up the fibers are flat lines, with no thickness and no shadow on each other. Hackle barbs close up read as straw, not as barbs with a sheen.
- The collar is as sparse as the library's hackle makes it: 4 barbs per mm on each side of five turns of stem is 93 barbs, and at their tips they stand about half a millimetre apart. It reads as a collar, but a thin and wiry one. Only a denser hackle in the library, or more turns, would change that.
- The body is an even, slightly tapered cylinder. A real dubbed body is lumpier, and shows the turns of the dubbing rope. Under 50% density, which only the address option gives, the shell shows between the strands as a smooth dark red surface.
- The marabou still reads, close up, as barbs with barbules: straight hairs off a spine, not down. Each barbule is four straight pieces. The tail is darker in the middle than before, because barbules now lie closer to their barbs.
- The thread head is a plain cylinder of thread in three passes, with no taper, no whip finish and no varnish. It has no switch of its own: it is drawn whether the collar is on or off, and when it leaves the picture the triangle count falls by its 594 with no line saying so.
- Blending is unsorted within a part. Close on the tail, fibers show in the order they were made, which flattens the marabou. The body's strands are written lowest first, so the upper ones are drawn over the lower, but they are not sorted by how far they are from the camera. The hackle is drawn after the tail and the body, so with blending a hackle barb that lies behind body strands or tail fibers can still show over them. The body's shell, the hook and the thread still hide what is behind them.
- The coverage fade makes thin fibers much paler at the whole-fly view. That is the method, with four samples; it may differ on a phone that grants more or fewer.
- Colours pass through the same tone mapping as the hook and thread, which shifts them from the library's exact colours.
- The first touch on the page starts a display measurement about a third of a second after the touch ends. For about two and a half seconds only the hook is drawn and the controls are locked. If that first touch pressed "Record this reading" or a load test, the measurement comes after it.
- The display's own rate can stand as "raised by a later reading" when its own measurement was low. The page says so and asks for "Measure the display". A display that really runs slower than a stored rate (the phone switched to a lower refresh rate) is only corrected by that button.
- A stretch of the long run says "after a load test" for the rest of the visit once a load test has run, however long ago. Opening the page again clears it.
- "Record this reading" leaves the view square on. A view turned or zoomed by hand is not put back.
- The whole-fly view is fitted at 100%. At 400% and above the longest tail barbs reach further and leave about 4% of the width clear in place of 6%.
- The page draws 103,888 triangles at the reference setting where it drew 93,290 before the layout changed, so a reading taken now is of an 11% heavier picture. It is still the page's own reference, and under the budget.
- "Show chip and browser" is 26 CSS pixels tall, to keep the readout short. Every other control is at least 44.
- The working controls are a longer scroll than before the fixes: "Record this reading" is about 1,050 to 1,080 CSS pixels down the panel (940 to 960 before), because the note under the thin-fiber switch now says what each position does to each part. The panel as a whole is about 3,300 pixels long in place of about 8,000.
- The page cannot tell a WebView from Safari on an iPhone, and on Android an app can change the browser's description. The field "Which app this page was opened in" is there for that.
