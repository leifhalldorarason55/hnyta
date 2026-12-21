# Architecture

This is the design intent for Hnýta. `packages/schema`, `content/`, the first part of `packages/geometry` (the armatures: hooks with one, two or three points, and tubes; and the first operation, `thread_wrap`) and the first part of `apps/web` (a pattern's armature in 3D, with its thread wrap playing on it) exist today. So does the first part of the layer stack, a runner that builds a pattern's thread wraps one on another. Everything else here is a plan drawn from the research report and revised for the armature schema, so treat numbers as targets until the code proves them.

## 1. One document, two consumers

```text
pattern JSON
   │  validate              packages/schema
   ▼
resolved pattern            armature + size, materials looked up
   │  build the stack       packages/geometry
   ▼
layers 0..n                 one per step, each built on the surface below it
   │
   ├─ player:   layers before the current step complete, current step at progress p
   └─ designer: every layer at p = 1, regenerated from the edited step onward
```

The player and the designer render the same layers from the same document. Nothing is keyframed or baked.

## 2. Packages

Dependencies point one way, from the bottom of this list to the top.

| Package | Job | May import |
|---|---|---|
| `packages/schema` | Shapes, cross-reference checks, small helpers | Zod only |
| `packages/geometry` | Armature centerlines, frames, radius profiles, operation generators | `schema` |
| `packages/fsm` | The player statechart | `schema` |
| `apps/web` | React Three Fiber scene, interface, voice, app shell | everything |

`schema`, `geometry` and `fsm` never import three.js, React or DOM APIs. Generators return plain typed arrays, so the renderer can be replaced without touching them.

## 3. Armatures

An armature is what the fly is tied on: a hook or a tube.

- **Tying zone and stations.** Every armature has a tying zone. A station is a position along it from 0 (front: behind the hook eye, or the front end of a tube) to 1 (rear: start of the hook bend, or the rear end of a tube). `tyingLength_mm()` gives the zone's length. Because steps use stations, the same step list works on any size and on either kind.
- **Coordinates.** Right-handed, in millimetres. The origin is station 0. +X runs rearward along the tying zone, so station u sits at (u × tying length, 0, 0). +Y points away from the hook point, and +Z = X × Y, so a right-handed tier looks from −Z. The header of `packages/geometry/src/types.ts` is the reference.
- **Hook centerline.** Eye, straight shank, bend and point form one piecewise curve, reparameterized by arc length in millimetres. It is built only from straight lines and circular arcs, so arc length is exact and the station mapping needs no lookup table.
- **Field readings.** The schema does not say how `gap_mm`, `eyeOD_mm`, `eye.angle_deg`, `bend.type`, `bend.throatDepthRatio` and `pointLengthRatio` are measured, how the bends of a double or treble sit around the shank, or what a double's spread is when `pointSpread_deg` is absent, and it gives the barb no size. The header of `packages/geometry/src/hook.ts` lists the readings the generator uses, and `HOOK_SHAPE_PLACEHOLDERS` in the same file holds the shape numbers the library does not carry. The header of `packages/geometry/src/tube.ts` does the same for tubes: how `od_mm` is measured on a hex tube, which way its flats face, and that `tubeMaterial` does not change the shape. These readings, for hooks and tubes alike, are working assumptions awaiting the owner's confirmation, not decisions.
- **Frames.** Cross-sections and wraps are oriented with rotation-minimizing (parallel-transport) frames, not Frenet frames. Frenet frames flip where curvature changes sign, and a wrap needs a stable "up" around the bend. The frame is anchored with its normal on +Y in the tying zone and carried both ways from there, so "up" on the shank is the same for every armature whatever its eye.
- **Hooks with two or three points.** One shank, with the bends arranged around its axis: two bends separated by `pointSpread_deg` on a double, three at 120 degrees on a treble. Every bend is the same curve turned about the shank, so `gap_mm` holds in each bend's own plane. The first path carries the eye, the shank and one bend. Each further bend is a path of its own that leaves the first at station 1 and starts with the shank's frame, so the tying zone and the station mapping are those of a one-point hook.
- **Shank thickness.** The shank is drawn at `shankDia_mm` on any hook that gives one, and at `wire_mm` otherwise. Where the two differ, the radius steps at stations 0 and 1 and the mesh closes each step with a flat shoulder. The bare radius profile is the radius the shank is drawn with.
- **Tube.** A straight axis `length_mm` long, `od_mm` outside and `bore_mm` inside, with a round or hexagonal cross-section. The whole tube is the tying zone, with station 0 at its front end. The mesh is hollow: an outside, a round bore and a flat ring at each end. A hex tube has one flat facing +Y, and its `od_mm` is read across the corners, so the bare radius `od_mm / 2` is the radius of its corners. Thread laid on the bare tube lies on the flats and turns round the corners (section 5). A trailing hook can be drawn behind it. The hook is for display and takes no steps, and the geometry package does not draw it yet.
- The bare armature's radius is the first radius profile (section 5).

## 4. Operations

Each step names one operation. An operation is a pure function:

```text
generate(params, armature, under, seed, materials) -> { geometry, material, over }

under     radius profile of the surface this layer is built on
materials the materials library, where the step's material is looked up
geometry  typed arrays, including a per-vertex progress coordinate u in 0..1
material  id into the materials library
over      radius profile after this layer
```

**`thread_wrap` is the first operation built,** in `packages/geometry/src/wrap.ts`. Like the armature fields, the schema does not say how all of a thread wrap's fields are read, and the header of that file lists the readings the generator uses, as working assumptions awaiting the owner's confirmation:

- `from` and `to` are where the thread's edges stop, so a pass makes (span − width) / pitch turns.
- `pitch_mm` is how far the thread moves along the axis in one turn. `turns` is the number of turns in each pass, made exactly as given. With neither, turns touch, and turns closer than the thread's width are refused.
- Turns go round in the standard sense whichever way the thread travels, and the first turn starts on top.
- With more than one layer, the passes go back and forth, the first from `from` to `to`, and the thread makes one turn in place between two passes.
- The thread is a flat ribbon `flatWidth_mm` wide, lying one `thickness_mm` out from the surface below. Only its outer face is drawn.
- The seed is not used, because nothing in a thread base is random.

The generator also returns `totalTurns`: every pass's turns, and the one turn in place between each pass and the next. The player paces the thread by it, and the thread's `u` counts the same turns: a cross-section's `u` is the turns made before it over `totalTurns`. At an even pace, then, every turn takes the same time, on every pass and in place, though an outer pass's turns are longer than an inner one's.

**Animation comes from the same parameters.** Every generator writes `u` in the order the material goes on. The player animates one number, `p`, and the renderer shows the vertices with `u <= p` (by draw range or in the shader). Looping a step cycles `p`, slow motion scales time, and scrubbing maps a slider to `p`.

The app does this for the thread today, in `apps/web/src/scene`. The draw range stops at the first section at or past `p`, and the shader cuts the ribbon where `u` passes `p`, so the thread's end moves smoothly within a turn rather than a section at a time. The thread is drawn matte, pulled a little towards the camera so it does not flicker against the surface it lies on. The rules for playing are pure functions in `apps/web/src/play.ts`:

- The thread goes on at five turns a second, the finished wrap stays for a second and a half, and then it starts again. Frames are drawn only while the thread moves: a timer ends the hold, and a paused thread draws nothing until something changes.
- Pause and Play stop and start it. Play on a finished wrap starts it again.
- A progress slider runs from the front of the thread to its end, one step per turn. Moving it pauses the thread where it is put.
- With reduced motion asked for, the thread starts paused and finished.
- Choosing another pattern restarts a playing thread and shows a paused one finished.
- A long gap between frames, such as a tab left in the background, counts as a tenth of a second at most.

Only the pattern's built steps are drawn. If there is more than one, they go on one after another as a single run, each taking time by its turns. Each library pattern has one so far. Stepping from one step to the next when the tier asks comes with the player's state machine (section 8).

| Operation | What the generator builds | How progress reveals it |
|---|---|---|
| `bead` | A lathed bead with its bore, placed at a station | It slides along the armature to its station |
| `thread_wrap` | A flat ribbon wound in turns on the surface below (a helix on a round one), one pass per layer | The draw range follows the turns |
| `tail_tie_in` | Seeded fiber curves leaving the tie-in station, and the turns that pin them | Fibers move from a held pose to the tied pose, then the pinning turns appear |
| `tie_in` | The material's tag end bound along the armature up to `tagTo` | The material arrives, then the binding turns appear |
| `fiber_wrap`, `herl_wrap`, `dubbing_body` | A body shell whose outer radius follows `profile`, with fiber detail on top | A front travels from `from` to `to` and the shell grows behind it |
| `rib_helix` | A wire or tinsel tube on a helix over the current surface, sunk in by `embed` | The draw range follows the helix |
| `hackle_palmer`, `hackle_collar` | A stem helix, or tight turns at one station, with instanced barbs | The stem draws on and barbs appear as it passes them |
| `wing_case` | A ribbon of the tied-in fibers folded over the span | It folds from rear-pointing to forward, then the tie-down turns appear |
| `whip_finish` | A few tight turns and a small head | The draw range follows the turns |

A wrap operation implies its own tie-in unless an earlier `tie_in` step for the same material sits at its `from` station. `thread_wrap` does not draw that tie-in yet: it comes with the full Pheasant Tail Nymph.

## 5. Radial stacking

Layers stack through a one-dimensional height field: the radius profile `R(s)`, sampled at a fixed number of stations along the tying zone (256 is the starting point).

Each sample records the shape of the surface as well as its size. The surface is a regular hexagon with rounded corners, one flat facing +Y: the profile holds the radius to its corners and the radius its corners are rounded with. A round surface is rounded all the way, its corner radius equal to its radius. A bare hex tube is not rounded at all. A layer of thread adds its thickness to both, so thread on a hex tube lies on the flats and the layers above it round the corners off.

1. An operation reads the profile below it.
2. It places its geometry on that surface.
3. It returns the profile above it, which holds everything it placed and is never inside the one below, at its corners or at its flats.

Where the surface changes along the armature, `thread_wrap` rests each part of the thread on what lies under it and a little either side, never past its own `from` and `to`, where no thread lies.

Profile radii in a pattern are outer radii measured from the axis, and the generator floors them at the surface below. On a hex tube, that floor is the shape below, its corners and its flats. Tie-ins add small bumps. `stackSteps`, in `packages/geometry/src/stack.ts`, builds the stack today. It starts from the bare armature's profile and builds each step on the surface the steps before it left. Only `thread_wrap` has a generator yet. Every other step is listed as not built and leaves the surface as it was, and so does a step the generator refuses, listed with the reason. The app shows that list, and writes the reason a step was refused to the browser's console.

Profiles are to be cached per step, so editing step k regenerates only steps k to n. This is what lets the designer swap a bead or a hook size and have every later layer re-seat itself. Nothing is cached yet: the runner builds every step each time.

## 6. Determinism

- A pattern has one `seed`. Each step derives its own from the pattern seed and the step id, and feeds a small pseudo-random generator. The runner passes the pattern's seed through unchanged for now: deriving a step's own waits for the first operation that reads one, and `thread_wrap` does not.
- No `Math.random()` and no clock in generators.
- JavaScript only guarantees the same bits on every engine for `+ - * /` and `Math.sqrt`. `Math.sin`, `Math.cos` and their relatives may differ in the last bit. `packages/geometry` therefore has its own `sinCos`, and a test reads its sources and fails on any use of `Math` outside the few members that are exact. CI runs one engine, so identity across engines holds by construction and has not been measured.
- The same pattern produces identical buffers on every device, and editing one step does not reshuffle fibers in another.

## 7. Rendering targets

These come from the research report and are unproven until the fiber spike in `docs/DECISIONS.md`.

- **Budget on a mid-range phone:** about 150,000 visible triangles, fewer than 100 draw calls, at most two transparent layers, device pixel ratio capped at 2, and rendering on demand when nothing is animating.
- **Levels of detail:** real instanced fibers on desktop, fewer fibers plus alpha-tested cards on recent phones, and body shells with normal maps on older phones.
- **X-ray:** outer layers drawn as a rim-lit shell without depth writes and in a fixed order, with the inspected layer opaque.
- **Cutaway:** a clipping plane along the axis with a stencil-capped section. It stays opaque, which avoids transparency sorting.

## 8. Player state machine

Three regions run in parallel, because the view and the camera are independent of playback.

| Region | States |
|---|---|
| Playback | idle, playing, looping, paused, complete |
| View | normal, x-ray (shell or cutaway) |
| Camera | orbit, focused on the current step's station range |

Events: `START`, `NEXT`, `BACK`, `REPEAT`, `PAUSE`, `RESUME`, `XRAY_TOGGLE`, `ZOOM`, `RESET`.

Voice, touch, keyboard and Bluetooth page-turners all send these same events, and the machine does not know which one did. The 3D layer subscribes to the machine and derives which layers are complete, which one is animating, and `p`.

## 9. Text and locales

- Pattern prose (names, descriptions, step text) lives in the pattern as locale maps and must include the pattern's `defaultLocale`. `resolveText()` picks the exact locale, then its language, then the default.
- Interface vocabulary (operation names, buttons) lives in the app's translation catalog, `apps/web/src/i18n/catalog.ts`, not in patterns. English is its reference, and a test checks that every other locale has the same keys and the same placeholders. A message that names a part of the fly is written whole for each armature kind rather than built from a word, because Icelandic changes the word's case with its place in the sentence.
- A step may have no text. The plan is to generate the instruction from the operation and its parameters, per locale, so a user's own design reads correctly in every language. That generator is not built.

## 10. Testing

- **Schema:** `packages/schema/test/examples.test.ts` runs 29 checks with Vitest, 18 of them inputs that must be rejected. `check-examples.ts` runs the same checks as a script.
- **Geometry:** `packages/geometry/test` holds unit tests on the pure functions, the step runner among them, including a scan of the sources for rendering imports, clocks and engine-dependent math. Arc-length mapping error under 1 percent of the tying length. Frames stay continuous around the bend. A layer's profile is never below the one under it, and it holds every part of the thread, checked along every edge and against a slow sample-by-sample reckoning. The thread lies one thickness out from the surface below, on hooks, round tubes and hex tubes, and on surfaces that change along the armature. A wrap's `totalTurns` matches the turns the thread actually goes round, its `u` counts those turns on every pass, and a `turns` given is made exactly. The runner builds steps in order, each on the surface the last built step left, passes the pattern's seed through, and reports steps it cannot build and steps the generator refuses. The same seed gives identical buffers, and recorded fingerprints of the armature buffers and of the library patterns' thread show any change in them, down to the sign of a zero. A hook or tube regenerates in under 50 ms, and so does each library pattern's thread wrap. A designer edit is to take under 200 ms.
- **App:** `apps/web/test` runs with the same Vitest on the app's pure helpers: the catalog, content loading, colour contrast, camera framing, telling a tap from a drag, the rules for playing the thread, the end of the hold among them, the step list, and the thread mesh with its shader cut, checked against three.js's own shaders. The 3D view itself, and the thread playing in it, are checked by hand in a browser.
- **Visual:** screenshot tests are not set up yet. They need a browser in CI, which is a change to CI.

## 11. Not designed yet

- How technique is taught: what hands and tools do during a step.
- Generated step text.
- Named landmarks as stations, stations past the bend, tube liners and junction tubing, hitch holes.
- Wing, cone and throat operations.
- Where measured hook and tube data comes from.
