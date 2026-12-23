# Architecture

This is the design intent for Hnýta. `packages/schema`, `content/`, the first part of `packages/geometry` (the armatures: hooks with one, two or three points, and tubes; and the first eight operations, `bead`, `wire_wrap`, `thread_wrap`, `tail_tie_in`, `tie_in` for bundles of fibers, `fiber_wrap`, `herl_wrap` and `wing_case`) and the first part of `apps/web` (a pattern's armature in 3D, on which its bead, its lead wire, its thread wrap, its tail, its body, its wing case and its legs go on step by step) exist today. So does the first part of the layer stack, a runner that builds those steps of a pattern one on another. Everything else here is a plan drawn from the research report and revised for the armature schema, so treat numbers as targets until the code proves them.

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
          (a rigid part, such as a bead, has none)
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

**`bead` is the second operation built,** in `packages/geometry/src/bead.ts`. A bead is rigid: it keeps its own shape, and nothing is wound on it. Its geometry is a mesh in the bead's own frame, with no `u`. Besides its geometry, material and profile it returns where it sits (`seat`: the centre of its sphere, and the armature's frame there), the way it came (`slide`: the arc lengths its sphere's centre starts from and stops at), the stations of its two rims as built (`span`), the part of the tying zone it keeps later steps out of (`keepOut`, section 5), and the room inside it (`bore`: the free radius from its front rim to its rear rim). The header of that file lists the readings the generator uses, as working assumptions awaiting the owner's confirmation:

- `station` is where the bead's front rim sits: the rim of the small hole, nearest station 0. The bead reaches back from there by its own length.
- The bead is a sphere `od_mm` across, centred on the armature's axis, with a round bore `bore_mm` across along the axis. It has rims where the bore meets the sphere, not flat faces. The play of a real bead on the wire is not modelled.
- With `boreStyle` `plain`, or with none, both rims are the bore's. With `countersunk` the rear of the bore widens into a cone, which makes the bead shorter than a plain one. `slotted` is drawn as countersunk: the slot is not modelled. The materials library gives no countersink size, so the cone's three proportions in `bead.ts` are placeholders.
- The small hole faces the front, and a countersink opens to the rear.
- On a hook the bead goes on over the point and round the bend, and on a tube over the front end. Its bore must clear the bare armature along that way, and whatever is already tied on the stations it passes and covers, so a second bead in the place of a first is refused. That check is good to one profile sample: two beads can overlap by less than a sample. A hook with more than one point takes no bead.
- Its slide starts one bead's width off the armature: beyond the tip of a hook's point, or in front of a tube's front end. From there it moves along the armature's axis and turns with the armature's frame, facing one way throughout, so on a hook the small hole leads. In the bend it is held by its two rims, whose middles stay on the wire's to within hundredths of a millimetre, because a straight bead whose centre followed the wire would have the wire come out through its side. `beadFrameAt` gives its frame part of the way along.
- The seed is not used, because nothing about a bead is random.

The bead's length, its span, its keep-out and its profile all come from the bead as built. The library's bead is 3.0 mm across with a 1.1 mm bore, countersunk. As built it is 2.47 mm long and covers 0.21 of the size 14 hook's tying zone.

**`wire_wrap` is the third operation built,** in `packages/geometry/src/wire.ts`: a round wire wound in close turns, such as a lead underbody. The schema gained it in version 1.1.0. It differs from `rib_helix`: a wire wrap is a free coil that can be slid along the armature after it is wound, and a rib stays where it is wound, sunk into the body under it. Its geometry is a closed tube with twelve sides, so its outline shows short flats close up, and its `u` counts turns as the thread's does. Besides its geometry, material and profile it returns the stations of the coil's two ends as built (`span`) and its `totalTurns`. The header of that file lists the readings the generator uses, as working assumptions awaiting the owner's confirmation:

- `from` and `to` are where the coil's ends stop, so a wire makes (span − diameter) / pitch turns.
- `turns` is the number of turns, made exactly as given. Without it, turns touch. Turns closer than the wire is thick are refused, by the schema's checks on the stations the pattern gives and by the generator on the stations the coil is built at.
- `direction` is "standard" unless the step says otherwise: the way the thread goes round. "counter" is its mirror image. The first turn starts on top.
- Each cross-section rests on the highest point of the surface below within half a diameter of it, so the wire never sinks into what is under it. Turns more than 16 wire diameters apart are the exception: they are cut into sections too far apart to follow a step under them, and the wire can cut through one there.
- The surface it leaves is round, a whole diameter out from the surface below, at the height of the crests. The valleys between turns are not recorded. With open turns that is higher than a thread would really lie between them.
- The wire is cut square at both ends. The tag ends the tier pinches off are not drawn.
- It is wound on a round surface only. On a hex tube the step is refused, until a pattern needs it.
- The seed is not used, because nothing about a coil is random.

**`fiber_wrap` and `herl_wrap` are the fourth and fifth operations built,** both in `packages/geometry/src/shell.ts`: the shape their material builds up, a body shell, such as a nymph's abdomen or its thorax. Both also have the fibers that are wound on them, which are described below. The shell is a closed surface of revolution round the tying zone: a ring of 48 vertices at each end of the span and at every sample of the surface between them, and a flat disc over each end. A ring's `u` is the share of the span behind it. Besides its geometry, material and profile it returns the stations of its two ends as built (`span`), its `totalTurns`, and whether it lies on the surface below with no thickness along part of its way (`level`). The header of that file lists the readings the generator uses, as working assumptions awaiting the owner's confirmation:

- `from` and `to` are where the shell's ends stop.
- The profile runs over the span as built, from `from` to `to`, so a step whose end was moved keeps its whole shape on a shorter span.
- `bulb` and `cigar` start and end on the surface below and reach `rMax_mm` in the middle. `bulb` is half an ellipse, plump with round shoulders, and `cigar` a parabola, slimmer toward both ends. Both stand on the straight line between the surface below their one end and the surface below their other, so a thorax rises at once from the edge of the abdomen it starts on. `spline` is a smooth curve through its points that never goes past them.
- A radius below the surface under it is raised to that surface, so the shell never sinks and can have no thickness along part of its way. A shell with none anywhere is refused.
- The surface it leaves is the shell's own. Fibers and flue stand beyond it.
- `turns` paces the player and says how often the fibers go round, and `strands` says how many herls are wound at once. Neither changes the shape.
- It is built on a round surface only. On a hex tube the step is refused, until a pattern needs it.
- The shape does not use the seed, because nothing about it is random. The fibers on it do.

The nymph's abdomen goes from 0.45 to 0.8 mm from the axis, and is at least 0.098 mm thick over the lead wire. Its thorax is 1.1 mm at its middle, against the bead's 1.5 mm, and ends on the lead right behind the bead. In the groove between the two the wing case's tips come up, and beside them a sliver of lead shows.

**Fibers are middle lines, not triangles.** `packages/geometry/src/fibers.ts` defines how: each fiber is a row of points from its root to its tip. Every point says how thick the fiber is there, when it goes on (`u`), its place on its material's `colorRamp` (`shade`), and how deep it lies among the others (`depth`). A feather's fiber is a barb with short barbules down both its sides, so everything made of fibers comes as two such sets, the barbs and their barbules. The renderer turns them into triangles that face the camera, and darkens them by `depth` and by nothing else. A step has at most 9,000 barbules, and one that asks for more has them thinned evenly. The library names a material's `fiberRadius_mm`, `barbuleDensity`, `colorRamp` and `fiberLength_mm` and does not say how they are measured. The header of the file lists the readings, F1 to F5, as working assumptions awaiting the owner's confirmation. How long and how thick a barbule is, and how many stand on a millimetre at a density of 1, is not in the library at all. Those numbers are the generator's own, chosen by eye beside the owner's reference pictures.

**`tail_tie_in` is the sixth operation built,** in `packages/geometry/src/tail.ts`: a bunch of fibers laid on top of the armature, pinned there with a few turns of thread, and left standing out to the rear. Besides its fibers, its material and its profile it returns the turns that pin them, as a `thread_wrap` makes them, how far over its place the tail is held before it is laid on (`held_mm`), and the stations of the bind's two ends (`span`). It is pinned with the thread the tier has in hand, that of the last `thread_wrap` built before it, which the step runner gives it. The header of that file lists the readings the generator uses, T1 to T7, as working assumptions awaiting the owner's confirmation:

- `station` is the rearmost place the fibers are held. The bind lies in front of it: 5 turns of thread, a width and a quarter apart so that each of them shows, 0.87 mm on the nymph. The butts lie under the turns, side by side on top of the armature. The turns are drawn tight round both: they lie on the butts at the top, run straight down from the outermost of them, and lie on the armature underneath.
- `length` is measured along the fibers from the station to the tips, and is that of the longest fiber, as a tier measures a tail by its tips. A `ratio` is of the tying zone. The others are up to a fifth shorter, so the tips are uneven.
- `splay_deg` is the most a fiber leans away from the armature's direction at the station. The directions fill that cone evenly. A fiber leaves the thread along the armature, bends towards its own direction over the first 1.2 mm, and goes on opening slowly to its tip, so there is no kink at the thread. No part of it goes through the armature: where the bend or a body is in its way, it goes round.
- Behind the station the surface does not change: what comes later is wound under the tail and not over it.
- It is refused when no thread was laid before it, when its bind has no room in front of the station, when its butts do not fit side by side round the armature, or when it asks for fibers longer than the material comes in.
- A tail of hair, and one tied to a surface that is not round, have no generator yet. They are reported as not built and not as refused, because nothing is wrong with the step.

The nymph's tail is 6 fibers, 7.3 to 9.0 mm long behind the bend, with about 2,300 barbules. As the reference video has it, it is as long as the body, so its length in the pattern went from half the tying zone to 0.78 of it.

**The fibers of a `fiber_wrap`** are made in `packages/geometry/src/winding.ts`, from the shell and the step's own seed, and change nothing about the shell. A band of fibers lies side by side and goes round `turns` times, and each turn of it reaches the next. The header of that file lists the readings, A1 to A6, as working assumptions awaiting the owner's confirmation:

- The schema gives no number of fibers. A flat band has as many as fill the pitch. With `twistFibers` the band is ropes of three that wind round each other, so the turns read as fine ridges, and it takes more: 24 fibers on the nymph's abdomen, in 8 ropes. Between two ropes a sliver of the shell can show, on the nymph under a hundredth of it.
- The fibers lie in the shell's surface and not a layer above it. No barb reaches more than 0.1 mm over the shell, unless it is too thick to lie lower.
- A body is lighter where it starts and darker where it ends, because fibers are tied in by their tips and wound towards their roots.
- Each turn lies on most of the barbules of the one before, so about one in eight of them stands free. They stand in tufts and lean back towards where the winding began.
- How long the fibers are is not checked against the library. One that goes round the nymph's abdomen 6 times is 25 mm long, and the library says 8 to 14 mm.

The nymph's abdomen has about 2,630 barbules on its 24 fibers.

**The herl of a `herl_wrap`** is made in `packages/geometry/src/flue.ts`, from the shell and the step's own seed, and changes nothing about the shell. A herl is one long fiber of a peacock's feather: its middle is the quill, and its flue is its barbules, long, fine and close together. The header of that file lists the readings, H1 to H6, as working assumptions awaiting the owner's confirmation:

- `strands` herls are wound side by side, three in a step that does not say, and each goes round `turns` times.
- The quills lie in the shell's surface and show a tenth of their radius. The flue hides the most of that.
- Wound, each turn lies on the flue of the one before, so only the outer part of a barbule stands free: from 0.14 to 0.7 of the material's `flueLength_mm`, more often little than much. About 37 stand on each millimetre of each side of a quill. A real herl has more, and finer.
- The flue stands in tufts and not like a brush. The barbules of one tuft lean one way and run together toward their tips, and one tuft is long and the next short, so the body's outline is ragged.
- A step up of more than 0.02 mm beside the body, such as a bead's rear edge, is a wall. No barbule goes into it: one that would cross its edge ends there, or stands up against it when a wing case presses it down (`clearOfWalls` in `packages/geometry/src/surface.ts`).
- The colour starts at the first of the ramp, which is the herl at a glance. How it moves along the ramp with the angle it is seen from, the material's `iridescence`, is for whoever draws it, because it changes with the eye.

The nymph's thorax is 3 herls that go round 4 times, with 5,085 barbules. Half of its flue ends within 0.16 mm of the shell, and the furthest goes about 0.7 mm out.

**`tie_in` is the seventh operation built,** in `packages/geometry/src/tiein.ts`, for a bundle of fibers: a flat bunch laid on top of the armature, pinned there with the thread in hand, and left lying to the rear or to the front for a later step to use. Its result has the parts a tail's has, and what a wing case has to know of the bunch besides. It is bound as a tail is (`packages/geometry/src/bind.ts`). The header of that file lists the readings, B1 to B8, as working assumptions awaiting the owner's confirmation:

- `station` is the edge the fibers leave the armature over. The bind and the butts lie on the other side of it, up to `tagTo` where the step has one.
- Where a body begins at the station and is higher than what the bind lies on, the fibers go up to its edge at 45 degrees and leave over it, and the bind ends that far short of the station.
- A step that does not say has 10 fibers. The schema has no length for a `tie_in`, so a fiber is as long as the middle of the material's `fiberLength_mm`, or up to 0.08 less. Whoever uses the bunch trims it.
- The free fibers rise over the first millimetre and are out of the way of what is wound in front of them. Later steps are wound under them.
- A `tie_in` of wire, tinsel, herl, hackle or hair has no generator yet, and neither has one on a surface that is not round. They are reported as not built.

The nymph's bunch is 10 fibers with 4,608 barbules. It is bound on the lead, 3.55 to 4.42 mm along the tying zone, and leaves over the front end of the abdomen, with 9.3 to 9.9 mm of each fiber free. The pattern points its tips to the rear and folds the tips forward. The reference video ties the tips forward over the eye and folds the butts, and the pattern is not changed for that.

**`wing_case` is the eighth operation built,** in `packages/geometry/src/wingcase.ts`. It folds the bunch of an earlier `tie_in` forward over the body, ties it down in front with a collar of two turns, which begins and ends under the hook, and sweeps the outermost of its tips back as legs. It makes no fibers of its own: each keeps its length, its thickness, its colours and its barbules, and what is left over is cut away (`spare`). The header of that file lists the readings, W1 to W7, as working assumptions awaiting the owner's confirmation:

- `from` is where the bunch was tied in, and `to` is the front of the case. A `from` more than 0.01 from the `tie_in`'s own station is refused.
- Each fiber goes forward in the plane it was tied in, turns back over itself in a small round, and is pulled tight over the body: straight over a hollow, and not down into it. `arch` is how high the case stands over the body in its middle, as a share of the body's radius there.
- In the case the fibers lie in one another's shadow, so there they are nearly as dark as the core of the bunch, and the case is one dark sheet.
- The collar is as high all along as the highest of what it lies on, because on a slope two flat turns that touch show what is between them.
- `legsFromTips` is the number of legs on each side. A leg comes up in the groove in front of the collar and goes back along its own side of the body, at a little under 45 degrees seen from above. It is 0.56 of the tying zone long, or up to 0.12 of that less.
- What it leaves is round: the case's height all the way round, the height of the fibers that come up in the groove, and nothing of the legs.

A finished step is not enough here, because the fibers move. `wingCaseAt(result, pose)` gives them in any `WingPose`, which says how far each of three moves has gone, one after another: the fold, the collar and the sweep of the legs. In no pose is a fiber longer or shorter than in another, and in none does its middle go into the body. While the bunch swings over it is held by its tips and pulled, so it is nearly straight, and only the tips trail a little. It never goes down on what is behind it first.

The case lies on herl, and a `herl_wrap` knows nothing of the step that comes after it. `pressedUnder(result, fibers, pose)` gives another body's fibers as the case and the collar press them down in a pose.

On the nymph 10 fibers come forward from station 0.4, 3 on each side end as legs 6.1 to 6.2 mm long, which reach a quarter of the way along the abdomen, and 4 are cut at the collar. The case stands 0.27 mm over the thorax and reaches 1.45 mm from the axis at the most, just under the bead's 1.5.

**Animation comes from the same parameters.** Every generator of a material that goes on bit by bit writes `u` in the order it goes on. A rigid part such as a bead has none: progress moves it along its slide. For each step the player animates one number, `p`, and the renderer shows the vertices with `u <= p` (by draw range or in the shader). Looping a step cycles `p`, slow motion scales time, and scrubbing maps a slider to `p`.

The app does this for the operations that are built, in `apps/web/src/scene`. A thread, a coil of wire and a plain body shell are revealed by `u`: the draw range stops at the first section at or past `p`, and the shader cuts the ribbon, the tube or the shell where `u` passes `p`, so the end moves smoothly rather than a section at a time. The thread is drawn matte, pulled towards the camera by the smallest step in depth there is, so it does not flicker against the surface it lies on. It is pulled no further when it is seen edge on, or it would show through a body wound over it. A bead is moved, by the frame the geometry package gives for its place on its way. A tail is moved too, as one piece, from where it is held to its place, and the turns that pin it are revealed as any thread is. Another bunch that is tied in goes on in the same way. A body with fibers has a front of its own, and a wing case takes its poses from the geometry package. Both are described below.

**The timeline** is built in `apps/web/src/play.ts`, from what became of each step. Every built step is one part of it, in the pattern's own order, which is the tying order. A step that is not drawn has no part and takes no time. A part is one or more movements, one after another:

- A bead slides on in 2 seconds, starting and stopping gently.
- A coil of wire is wound at three turns a second, and is then pushed into its bead in 0.8 seconds if the runner says it was wound away from its place (`push_mm`, section 5).
- Thread is wound at five turns a second.
- A tail, or another bunch of fibers, is laid on in 1.2 seconds, starting and stopping gently, and the turns that pin it are then wound at the thread's pace.
- A body grows from the end it is wound from to the other, at an even pace, in 0.6 seconds for each turn of its material.
- A wing case is folded over in 1.5 seconds, tied down in 0.3 seconds for each turn of its collar, and its tips are set in place in 1 second. The fold and the tips start and stop gently.

Between two parts lies a gap of 0.6 seconds on the slider, so the end of one step and the start of the next are two places on it. The Pheasant Tail Nymph's steps take 30.9 seconds: its bead, its lead, its thread, its tail, its abdomen, the fibers of its wing case, its thorax, and the wing case itself with the legs. How long things take is chosen for the eye, not measured at a vise. A new operation joins by naming its movements in one function, `planOf`, which does not compile until every kind of built step has them, and by being drawn: the order, the gaps, the repeating, the slider, Back and Next and the step list come with it.

The rules for playing are pure functions in the same file:

- A step repeats until the tier goes to another one. It plays, with the steps before it on, stays finished for a second and a half, and starts again. Time alone never leads from one step to the next. A timer ends the second and a half, and until then, as while it is paused, the fly draws nothing.
- Next goes to the step after this one, and Back to the one before. That step plays from its start and repeats, also when the fly was paused. A tap on a drawn step in the step list does the same.
- After the last step, Next shows the fly at rest with every drawn step on, and the page says that it is finished, or how many of its steps are drawn so far. Back leads from there to the last step, and Play to the first.
- Pause stops the fly where it is, and Play goes on from there with the same step, or starts it again if it was finished.
- A progress slider covers the whole tying, by time. Moving it pauses the fly where it is put. Its arrow keys stop at every turn of what is wound, a body's too, and every tenth of a slide, a push, a tail's way down, a fold or the tips' way into place, and its page keys at every finished step. A swipe up or down with VoiceOver on an iPhone moves it as an arrow key does: VoiceOver adds the slider's `step` to its value and sends no key, so a change of one step with no finger or mouse button on the slider counts as such a swipe (`sliderMoved`). The step is a ten-thousandth of the way, finer than any drag.
- With reduced motion asked for, the fly starts at rest and finished. Next, Back and a step chosen in the list then show a step finished, so a tier can click through the fly with nothing moving, back to the bare armature. Play still plays the step.
- Choosing another pattern starts with its first step if the fly was playing, and shows the new fly at rest if it was paused.
- A long gap between frames, such as a tab left in the background, counts as a tenth of a second at most.

When a button or the list leads to a step and none of the stations it is tied at is in the picture, because the tier has zoomed in or moved the view elsewhere, the view goes back to the whole fly (`framing.ts`, `isInPicture`). Otherwise it would stand still for as long as the step repeats. A step that is in the picture, if only in part, leaves the view as it is.

The step being tied is on screen while it is tied, right under the view: its place in the pattern, its operation, and the pattern's own instruction. Every step's lines take the same space, as much as the longest needs, so nothing moves when the step changes. A screen reader is told the step once, when the tier moves to it with a button, and not each time it repeats. Taken back to the start, it is told that the hook or the tube is bare. The slider's spoken value says the same as the lines do, so at rest it names no step.

The step list marks the step too. Open on a phone, it lies over the step's lines and the buttons, so it goes away as soon as the tier is done with it (`apps/web/src/stepList.ts`): when a step in it is chosen, on Escape, and when anything outside it is pressed or takes the focus. It is taller than what shows of it there, so it opens scrolled to the step being tied.

Everything the graphics card has to compile for a fly is compiled when the pattern is opened, before anything moves. Left to itself three.js would do it on the first frame that shows each step, and the play would halt there for a moment.

A bead is not drawn, and a tap goes past it, until its slide has started. It takes its colour, metalness and roughness from the materials library, and the app's own default for what the library leaves out: today the library's bead gives no roughness, so it is drawn with the app's 0.35. The scene has lights but nothing round them for a metal to reflect, and a metal shows only what it reflects. So a metal bead is given a small sky to reflect: the hemisphere light's own two colours, set on the bead's material and not on the scene. The app makes that sky once and keeps it for as long as the page is open, because three.js filters every new sky it is handed. The armature looks as it did.

A coil of wire is wound `push_mm` from its place and then moved there as one piece. The step runner builds it in the armature's coordinates, so nothing else places it. The coil's own two caps come last in its triangles, so while it is part wound the app closes it itself with two flat discs, one at its start and one at the cut, and no open tube shows (`apps/web/src/scene/wireEnds.ts`). It takes its colour, metalness and roughness from the materials library, and a metal wire reflects the same sky as a metal bead.

**Fibers are drawn as strips that face the camera.** `apps/web/src/scene/strips.ts` turns a set of fibers into buffers once, when the pattern is opened, and `apps/web/src/scene/FiberMesh.ts` draws them with three.js's own standard material and a few lines added to its shaders. So the fibers are lit by the scene's lamps like the hook and the thread.

- All vertices at a point lie on the fiber's middle line, and the vertex shader moves them apart, square to the fiber and to the line to the camera. A barbule's strip is flat. A barb's has a third row of vertices along its middle, brought nearer to the camera by the barb's radius, because two flat strips that cross at a small angle cut each other off square.
- The fragment shader gives each place across a strip the normal it would have on a round fiber, and makes the edges darker than the middle, as on a feather's fiber: a pale quill with dark barbules lying along it. Along its middle a barb also gives up half of its colour for a warm grey as light as it was. A barbule has no quill and no shine, and about half a barb's light: it mirrors neither the sky nor the lamps, or a grey film would lie over dark flue. The narrower a strip is on screen, the less of its roundness is drawn: none on one too thin to see, and all of it from 3 pixels on. The edge of a fiber does not mirror a lamp behind it, or every fiber would have a dotted white rim.
- A strip is never drawn thinner than a pixel. A fiber that is a pixel wide or more is solid and hides what is behind it. A thinner one is faint, as see-through as it is narrow, and those are drawn after everything solid. Which pieces are which follows from how near the camera is to the middle of the set. Each piece is drawn once, as one of the two, so the count of triangles is the same at every zoom. So a barbule neither breaks up into dots from far away nor turns into a grey blur. The canvas lets the page's background show through it, and the faint pixels come out right on it: beside the same picture drawn on an opaque canvas, in both themes, no pixel differs by more than 3 levels of 255.
- A tap goes past them.
- Fibers that are moved after they were laid on, as a wing case's are, keep their strips. Only what a pose changes is written again: where the points are, the way the fiber goes there, and its light.

**Peacock herl changes with the eye.** Its flue is nearly black, and what colour it shows it mirrors at some angles and not at others. So a material's `iridescence` says how much of its light a barbule gives off only where it glints, and the rest it gives off always (`apps/web/src/scene/iridescence.ts`). A barbule glints where it is seen at an angle of its own, and there it is also further along its ramp, from the colour at a glance toward those the herl turns to in the light. The vertex shader reckons it at each point of a fiber from the angle and from a number that belongs to the fiber, so a glint swells and fades as the fly is turned and does not flicker. Six barbules side by side share a number, as they lean alike, so a glint is a short bright fleck and not a single hair. What lies in the shade of the other fibers hardly glints, so the herl under a wing case stays dark. The nymph's thorax is nearly black with green glints. The library's ramp has no gold in it, so there are no gold ones.

**A bunch is drawn once.** The fibers a wing case folds are drawn by the `tie_in`'s layer until the wing case begins, and by the wing case's own from then on, which starts from the same pose. A layer that a later step changes names that step (`changedBy`), and `showLayers` in `apps/web/src/scene/layers.ts` tells it how far that step is. In the same way the thorax's herl goes down under the case as it comes. The spare ends get thinner while the legs go back, and are gone when they are eight tenths of the way there.

**A body of fibers** is drawn by `apps/web/src/scene/BodyMesh.ts`: its fibers, and under them its shell, darker than any of them, which is the shadow between them. It goes on by winding and not behind a flat front. The band goes round, and the body's edge is a helix that follows its end (`apps/web/src/scene/windingFront.ts`). Near that edge the body comes down to what it is wound on, so there is no wall and nothing hollow to look into, and the shell's edge stays a little behind the fibers', so that fibers come first. The body's two ends are rounded off in the same way, over 0.4 of a turn. Where the armature goes on past an end and what the body is wound on does not, as the thread at the bend does not, that end goes on past it, as far as it goes down, and closes on the bare wire. That rounding is only in the drawing: the generator's shell and the surface it leaves end square. It lowers each point of a fiber by itself, so it can pull the middle of a barbule that leans over a bead down behind the bead's edge, and then the tip shows on the bead alone. One of the nymph's 5,085 does that, seen only from very near. This is a known limit.

A body without fibers is drawn as the plain shell, in the colour in the middle of its material's `colorRamp`, with no shine, and the step list says that it is a plain shape for now. No step of the library's patterns is one any more. While it grows, the app closes its moving front with a disc of its own, as wide as the shell is where the cut is (`apps/web/src/scene/ShellMesh.ts`). The shader lets the side run on for the one pixel its cut is decided by, so nothing shows between the side and the disc. A shell that lies on what is under it with no thickness is pulled a little towards the camera, further than the thread is. One that does not is left where it is, because seen edge on it would show through what goes in front of it.

A double tap on the bead, the coil, the thread or a body, as far as it is on, focuses the view as one on the armature does. A wing case has no body under its fibers, so once it lies down a sheet that is not drawn takes the tap at its height (`WingCaseMesh.ts`). One on a tail's fibers does nothing, because no station lies behind the bend, and neither does one on a bunch that stands up or on the legs. It focuses on the station under the finger, and there is none on a hook's point, low in its bend, or on a bead still on its way there: a double tap on those does nothing, because the station straight above them would take them out of the picture (`framing.ts`, `stationUnderTap`).

The focus ring goes round what is on at its station at that moment: the bare wire first, and then the bead, the coil, the thread, the turns that pin a tail or a bunch, the body once it is there, or the wing case once it lies down (`apps/web/src/scene/reach.ts`). It goes round what is wound on, and the fuzz stands out past it. A bead that slides over the ring on its way covers it.

The view is framed by the surface the last step left and by every fiber, from the start, so it stays where it is while the steps go on: the whole fly's box holds that surface and the fibers (`apps/web/src/scene/sceneBox.ts`), the camera at a focused station stands off it, and the closest zoom is never nearer the point the camera looks at than 1.2 times the largest radius of what is tied on. The view also holds the whole way a bead slides and the place a tail is held, unless that would draw the fly more than a tenth smaller on a phone held upright, and then they come in from the edge. The nymph's tail reaches as far behind the bend as its body is long. So the whole fly is drawn about a quarter smaller on a phone held upright than it was without the tail, and both ways then fit in the view as it is.

The tips of a wing case swing right over the fly, higher than anything on it, and are there for about a second. The view makes room for them, nearer its edge than what stays, but never draws the fly more than a twentieth smaller for it, in a window of any shape (`viewBox`, `seenBox` and `SWING_MARGIN` in `framing.ts`). Where that is not room enough the tips leave the picture at the top on their way over. The nymph is drawn 4 to 5 percent smaller than it was before it had a wing case. The view of an iPhone 14 Pro is 393 by 244 points in an app that leaves the page 660 points of height, and there the tips are out of it for 0.3 of a second. In a window as low and wide as 1280 by 576 it is 0.9 of a second.

That closest zoom is a distance from the point looked at, not a place the camera is kept out of. Looking square on to the armature, the camera stays outside a bead whichever station is focused. With the view turned towards a bead beside the focused station it can still go inside the bead, which is then drawn cut open or not at all: at the front end of the nymph's bead from a turn of about 36 degrees, and just behind the bead from about 66. This is a known limit. The same is true of what is wound on, seen nearly end on: focused on the nymph's abdomen, the camera at its closest goes inside the body from a turn of about 44 degrees near the front, right behind the wing case, and 73 at the rear end, and then its shell is not drawn, its fibers are seen from inside, and the thread and the lead under it show. Keeping the camera's own place out of what is tied on is not built.

| Operation | What the generator builds | How progress reveals it |
|---|---|---|
| `bead` | A lathed bead with its bore, its front rim at a station | It slides along the armature to its station, over a hook's point or a tube's front end |
| `wire_wrap` | A round wire as a closed tube, wound in close turns on the surface below | The draw range follows the turns, a little behind the bead, and then the whole coil is pushed into it |
| `thread_wrap` | A flat ribbon wound in turns on the surface below (a helix on a round one), one pass per layer | The draw range follows the turns |
| `tail_tie_in` | Seeded fiber curves leaving the tie-in station, and the turns that pin them. Built for fibers such as a pheasant's on a round surface | The fibers move from a held pose to the tied pose, then the pinning turns appear |
| `tie_in` | The material's tag end bound along the armature up to `tagTo`. Built for bundles of fibers on a round surface | The material arrives, then the binding turns appear |
| `fiber_wrap`, `herl_wrap`, `dubbing_body` | A body shell whose outer radius follows `profile`, with fiber detail on top. Built so far: the first two, with their fibers | A front travels from `from` to `to` and the body grows behind it |
| `rib_helix` | A wire or tinsel tube on a helix over the current surface, sunk in by `embed` | The draw range follows the helix |
| `hackle_palmer`, `hackle_collar` | A stem helix, or tight turns at one station, with instanced barbs | The stem draws on and barbs appear as it passes them |
| `wing_case` | The fibers an earlier `tie_in` tied in, folded over the span and tied down, with legs from the outermost tips | They fold from rear-pointing to forward, the tie-down turns appear, and then the legs go back and the spare ends are cut |
| `whip_finish` | A few tight turns and a small head | The draw range follows the turns |

A wrap operation implies its own tie-in unless an earlier `tie_in` step for the same material sits at its `from` station. `thread_wrap` does not draw that tie-in yet: it comes with the full Pheasant Tail Nymph. A `wire_wrap` implies none: it is a free coil, and nothing ties it in.

## 5. Radial stacking

Layers stack through a one-dimensional height field: the radius profile `R(s)`, sampled at a fixed number of stations along the tying zone (256 is the starting point).

Each sample records the shape of the surface as well as its size. The surface is a regular hexagon with rounded corners, one flat facing +Y: the profile holds the radius to its corners and the radius its corners are rounded with. A round surface is rounded all the way, its corner radius equal to its radius. A bare hex tube is not rounded at all. A layer of thread adds its thickness to both, so thread on a hex tube lies on the flats and the layers above it round the corners off.

1. An operation reads the profile below it.
2. It places its geometry on that surface.
3. It returns the profile above it, which holds everything it placed and is never inside the one below, at its corners or at its flats.

Where the surface changes along the armature, `thread_wrap` rests each part of the thread on what lies under it and a little either side, never past its own `from` and `to`, where no thread lies.

Profile radii in a pattern are outer radii measured from the axis, and the generator floors them at the surface below. On a hex tube, that floor is the shape below, its corners and its flats. Tie-ins add small bumps. `stackSteps`, in `packages/geometry/src/stack.ts`, builds the stack today. It starts from the bare armature's profile and builds each step on the surface the steps before it left. Only `bead`, `wire_wrap`, `thread_wrap`, `tail_tie_in`, `tie_in`, `fiber_wrap`, `herl_wrap` and `wing_case` have a generator yet. Every other step is listed as not built and leaves the surface as it was, and so does a step its generator refuses, listed with the reason. The app shows that list, and writes the reason a step was refused to the browser's console.

**A step that uses an earlier one's fibers.** A `wing_case` is the one step that is given what another made: the bunch of the `tie_in` its `tieIn` names. If that `tie_in` is not built, neither is the wing case. One whose `tieIn` is no earlier `tie_in`, or was refused, or whose fibers another wing case has folded, is refused. No step's result changes after it is made. So the wing case's own outcome says whose fibers they were (`folds`), for a player to draw them once, and holds the fibers of the bodies in between as the finished case presses them down (`presses`).

**Rigid parts.** A bead does not stack like thread. Its profile holds the bead: over the stations between its rims, each sample becomes the larger of what was there and the sphere's radius, and the surface there is round, on a hex tube too. But nothing is wound on a bead, so radial stacking alone is wrong for it: a thread wrap built on that profile would climb over the bead. So a built bead also reports a keep-out: the stations of the last profile sample in front of it, and of the first one behind it, that it did not write. Between the two, the tying zone is under the bead. An edge is missing where the bead reaches an end of the zone.

**Parts that are slid on.** A wire wrap is wound behind a bead and then pushed forward, so it meets a bead in its own way: it goes into the bead's bore. A built bead reports its bore for that, as points joined by straight lines: its two rims, and on a countersunk bead the place where the cone starts between them. The runner builds a wire wrap on the surface inside the beads: the current surface, with the samples each bead wrote put back to what that bead was put on. So inside a bore the coil lies on the shank and not on the sphere. After it is built, the surface becomes the coil's, except at the samples a bead wrote, which still hold the sphere, and past the far rim of a bead the coil went into, where no wire lies.

A coil that lies in a bore cannot have been wound there. So the runner also gives each built coil a `push_mm`: how far from its place it was wound, for the player to show. It is the least that puts the coil clear of the bead, 0.86 mm on the nymph. It is 0 for a coil that did not go into a bore, and also where the coil could not have been pushed as one rigid piece: over a surface that is not level, past an end of the tying zone, or under another bead (`pushOf` in `seating.ts`). This is a working assumption as well.

**Seating.** `stackSteps` keeps the keep-outs of the beads it has built, and seats each later step against them before it calls the step's generator. The generator is given the moved stations and does not know about beads. For a `thread_wrap`, a `fiber_wrap`, a `herl_wrap` and a `wing_case`:

- An end of a span that lies under a bead moves to the keep-out's edge on the side of the span's other end.
- A span with both ends under a bead is refused, because nothing of it is left.
- A span with one end in front of a bead and the other behind it is refused, with a reason that says to split the step.
- Any other span is not touched, and its step is handed its own parameters.

For a `wire_wrap` one case differs. An end that lies under a bead is taken into the bore, from the side the coil's other end is on, as far as the coil fits: to where the cone is as narrow as the coil is wide, or to the far rim if the bore is wide enough all the way. A coil that does not clear the bore at the rim it meets, or meets a bead that already holds a coil, rests against the bead as a thread does.

Keep-outs are taken one at a time, in the order the beads were built. Two beads side by side are not treated as one, so what becomes of a span from under the front bead to behind the rear one depends on that order and on whether a profile sample lies between the beads (the header of `seating.ts` lists the three outcomes). The library has no pattern with two beads.

Only the `from` and `to` of a `thread_wrap`, a `wire_wrap`, a `fiber_wrap`, a `herl_wrap` and a `wing_case` are seated so far. A tail has a single station, and is never moved: that would move the tail along the hook, which is the pattern's to say. Nor is a `tie_in`, because a later step names its station again, and the two would no longer agree. A `tail_tie_in` or a `tie_in` whose station or bind lies under a bead is refused (`heldClear`). How the other single stations meet a bead is settled with each operation that has one. A step's outcome lists what was moved, whether the step was then built or refused, and the app's step list says that the step was moved to rest against the bead, or pushed into it.

The edges are whole samples so that a seated thread rests on exactly the surface that was there before the bead. The cost is a gap of at most one sample between the bead's rim and the thread: 0.045 mm on the size 14 hook, under half a thread's width. That is the gap where the thread starts, on top of the armature. A wrap's first turn is a helix, as at the start of any thread wrap, so round the armature the bare stretch between the rim and the thread widens by one turn's pitch: to about 0.16 mm on the size 14 hook for turns 0.15 mm apart. In close-up it shows as a thin wedge of bare wire behind the bead.

Seating is a working assumption awaiting the owner's confirmation, not a decision. A station keeps its meaning, a place along the tying zone. But where a later step is built can differ from the station it names by up to the bead's length. The alternative that moves nothing is to refuse any step whose station lies under a bead, and to correct the pattern's stations. Each rule is one pure function in `packages/geometry/src/seating.ts`, `seatSpan` for a thread, a body and a wing case and `seatSlidSpan` for a coil of wire, so it can be changed or taken out without touching a generator.

Seating a coil into a bore is a working assumption too, on top of the bead's, and it is not smooth at its edges. On the nymph a `from` just under the bead, at 0.2156, is built at 0.1407, and one just behind the keep-out's edge, at 0.2157, stays where it is. Any `from` under the bead is moved, forward as well as back. Only that end moves, so the number of turns depends on the size of the bead's countersink, which is a placeholder.

With today's library, the Pheasant Tail Nymph's lead wire asks to start at station 0.08, which is under its bead. The coil is 1.24 mm across and the cone's mouth 2.1 mm, so its front end is built at station 0.1407, 0.85 mm inside the bead. It makes 11.1 touching turns to station 0.54, 2.2 of them in front of the bead's rear rim. The nymph's thread base starts behind the lead, at station 0.55, on the bare shank, and is not moved. Its thorax asks to end at station 0.1, under the bead, and is built to end at 0.2157, right behind it. Its tail is tied in at the bend, on the rear end of the thread, and raises the surface there from 0.27 to 0.38 mm. The abdomen starts over those turns. Its wing case asks to end at station 0.1 as the thorax does, and is built to end at 0.2157 too, with its collar behind that. The Red Frances has no bead and no wire, and its thread is built as before.

Profiles are to be cached per step, so editing step k regenerates only steps k to n. This is what lets the designer swap a bead or a hook size and have every later layer re-seat itself. Nothing is cached yet: the runner builds every step each time.

## 6. Determinism

- A pattern has one `seed`. The step runner gives each step a seed of its own, made from the pattern's seed and the step's id and from nothing else (`packages/geometry/src/seed.ts`, `stepSeed`), and hands it to the step's generator. So adding, moving or changing one step changes no other step's seed. A generator that makes many things makes a seed for each from its own (`childSeed`), so one more fiber leaves the others their own random numbers. Where a fiber lies among the others, and so where it goes, still follows how many there are. Of the eight operations built, those that make fibers use it: a tail, a bunch that is tied in, a wound body of fibers or herl, and a wing case.
- No `Math.random()` and no clock in generators.
- JavaScript only guarantees the same bits on every engine for `+ - * /` and `Math.sqrt`. `Math.sin`, `Math.cos` and their relatives may differ in the last bit. `packages/geometry` therefore has its own `sinCos`, and a test reads its sources and fails on any use of `Math` outside the few members that are exact, `Math.imul` for the seeds among them. CI runs one engine, so identity across engines holds by construction and has not been measured.
- The same pattern produces identical buffers on every device, and editing one step does not reshuffle fibers in another.

## 7. Rendering targets

These come from the research report. The fiber spike in `docs/DECISIONS.md` ran well past the triangle count on one fast phone, but no mid-range phone has been tried, so they stay as they are.

- **Budget on a mid-range phone:** about 150,000 visible triangles, fewer than 100 draw calls, at most two transparent layers, device pixel ratio capped at 2, and rendering on demand when nothing is animating. The nymph as far as it is built is about 111,000 triangles, 77,296 of them its fibers, in 17 draw calls when it is finished. While its legs go back and the ends that are cut away are still there, it is about 118,000 in 19, and never more at any zoom. Its faint fibers are four transparent layers and for that moment five, which is over the target of two: the tail's, the abdomen's, the thorax's, the wing case's and its spare ends'. How fast that runs on a phone has not been measured.
- **Levels of detail:** one level exists, the same on every device: every fiber drawn as a strip (section 4). The plan is real fibers on desktop, fewer fibers plus alpha-tested cards on recent phones, and body shells with normal maps on older phones.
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

**What the app has of this today.** `packages/fsm` does not exist, and the state machine library is a provisional item in `docs/DECISIONS.md`. Until it is built the app plays the fly with a few pure functions and one small state: whether it plays, how far through the timeline it is, how long the step has stayed finished, and whether the fly is at rest after its last step (section 4). A step loops until the tier moves on, as the table's `looping` says, and the fly at rest is its `complete`. `NEXT`, `BACK`, `PAUSE` and `RESUME` exist there, as the events of `nextPlay` in `apps/web/src/play.ts`, together with the slider and the step list, which the table above does not have. Not there: `REPEAT`, x-ray, a camera that follows the step (it only goes back to the whole fly when the step is out of the picture), slow motion, and voice or page-turners. The timeline and how far each step is at a moment do not depend on any of it, so the state machine can take over the events and keep them.

## 9. Text and locales

- Pattern prose (names, descriptions, step text) lives in the pattern as locale maps and must include the pattern's `defaultLocale`. `resolveText()` picks the exact locale, then its language, then the default.
- Interface vocabulary (operation names, buttons) lives in the app's translation catalog, `apps/web/src/i18n/catalog.ts`, not in patterns. English is its reference, and a test checks that every other locale has the same keys and the same placeholders. A message that names a part of the fly is written whole for each armature kind rather than built from a word, because Icelandic changes the word's case with its place in the sentence.
- A step may have no text. The plan is to generate the instruction from the operation and its parameters, per locale, so a user's own design reads correctly in every language. That generator is not built.

## 10. Testing

- **Schema:** `packages/schema/test/examples.test.ts` runs 35 checks with Vitest, 21 of them inputs that must be rejected. `check-examples.ts` runs the same checks as a script.
- **Geometry:** `packages/geometry/test` holds unit tests on the pure functions, the step runner among them, including a scan of the sources for rendering imports, clocks and engine-dependent math. Arc-length mapping error under 1 percent of the tying length. Frames stay continuous around the bend. A layer's profile is never below the one under it, and it holds every part of the thread, checked along every edge and against a slow sample-by-sample reckoning. The thread lies one thickness out from the surface below, on hooks, round tubes and hex tubes, and on surfaces that change along the armature. A wrap's `totalTurns` matches the turns the thread actually goes round, its `u` counts those turns on every pass, and a `turns` given is made exactly. A bead's mesh is closed and faces outwards, and its volume is that of its outline turned about the axis, to within the facets. Its profile holds the sphere between its rims and is unchanged outside them, and each of its refusals has one example that builds and one that is refused. On its way onto a hook the small hole leads, the bead never jumps, and round the bend the wire stays inside both of its holes and never comes out through its side. A coil of wire is a closed tube that faces outwards, with the volume its wire has and the turns its span has room for. It never sinks into the surface below, also where that surface steps up and down (very open turns are the exception, and a test records it), its profile holds every part of it, "counter" is the mirror image of "standard", and each of its refusals has the same two examples. A body shell is a closed surface that faces outwards, whichever way it grows. Each of its rings is where the profile puts it and never inside the surface below, its profile holds every part of it, a bulb and a cigar rise at once from the edge of a higher body, a disc over its front at any moment meets its side exactly, and each of its refusals has the same two examples. Seating is tested case by case, on a hook and on a tube, and through the runner: a smaller bead puts a thread that starts under it further forward and gives it more turns, two beads side by side give the outcomes the header of `seating.ts` lists, a coil that goes right through a bead leaves the surface on its other side alone, and the nymph's coil goes into its bead to the place the test works out from the cone, and is within the bore all the way. How far away the coil was wound is tested case by case as well: moved back by that much, it is clear of the bead and lies on the same level surface. The nymph's thorax ends right behind the bead with its whole shape, and so does its wing case. The runner builds steps in order, each on the surface the last built step left, hands each generator its own step's seed, and reports steps it cannot build and steps a generator refuses. A step's seed depends on the pattern's seed and the step's id and on nothing else. Every fiber of a tail starts under the thread, leaves it without a kink, is no longer than the step asks and no more than a fifth shorter, leans no more than its splay, and goes through no part of the armature, checked all along its line and not only at its points. The turns that pin it touch the butts and the thread below, and go into neither. Wound fibers go round as often as the step says, lie on the shell and no higher than they may, and leave next to none of it bare. No barbule goes into the shell, and none floats off its barb. Herl goes round as often as the step says and in as many strands, its quills show no more than they may, and its flue stands in tufts of its own length and nowhere in the shell or in what is beside it. A bunch that is tied in is bound as a tail is, leaves over the edge of the body behind it, and pointing to the front is the same bunch turned round. In a wing case no piece of a fiber is longer or shorter in one pose than in another, no fiber's middle goes into the body in any pose, no point jumps between two poses, the collar is level and tight over the fibers, the legs go to their own sides outside of the body, and no flue stands above the finished case. Each refusal of a tail, a bunch, a herl or a wing case has the same two examples. The same seed gives identical buffers, and recorded fingerprints of the armature buffers, of the library's bead, of the nymph's lead wire, of its two body shells, of its tail, its bunch, its wing case and the fibers on its bodies and of the library patterns' thread show any change in them, down to the sign of a zero. A hook or tube regenerates in under 50 ms, and so do the library's bead, the nymph's lead wire, each library pattern's thread wrap and all of the nymph's steps together. A designer edit is to take under 200 ms.
- **App:** `apps/web/test` runs with the same Vitest on the app's pure helpers: the catalog, content loading, colour contrast, camera framing, telling a tap from a drag, the timeline and the rules for playing it, Back, Next, the slider's keys and the end of the hold among them, the step list, the lines and the spoken words for the step being tied, in both languages, the thread mesh with its shader cut, checked against three.js's own shaders, the bead's way, place and finish, the coil of wire's winding, its two ends, its push and its finish, a body shell's growing, the disc over its front, its colour and its finish, the strips made from a set of fibers, which of them are solid and which faint, their shader lines, a tail's way down and its pinning, a wing case's three moves with the bunch drawn once all the way, the herl going down under it and the spare ends going, where herl glints, the front of a body being wound and where its ends come down, the sums in the shader of both run in JavaScript beside the same sums in TypeScript, taps that land on what is drawn and go past what is not, and the sky the bead and the wire share. The framing tests use the nymph as it is built: its bead stays on screen all the way onto the hook, and its tail and its bunch where they are held, at the shapes a phone's view has, the tips of its wing case never make it more than a twentieth smaller, in a window of any shape, it fits on screen in the whole-fly view and when focused, the focus ring clears all of it, by very little at the bead's front rim, and seen square on the closest zoom stays outside it. They also record the known limit: with the view turned towards a bead beside the focused station, or nearly end on to the body, the camera at its closest is inside it. For what the camera does at a thread or a coil that no body covers, they use the nymph's first three steps as a fly of their own. The 3D view itself, and the fly playing in it, are checked by hand in a browser.
- **Visual:** screenshot tests are not set up yet. They need a browser in CI, which is a change to CI.

## 11. Not designed yet

- How technique is taught: what hands and tools do during a step.
- Generated step text.
- Named landmarks as stations, stations past the bend, tube liners and junction tubing, hitch holes.
- Wing, cone and throat operations.
- Where measured hook and tube data comes from.
