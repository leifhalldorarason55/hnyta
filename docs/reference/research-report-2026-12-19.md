# Research report: Fly-Tying 3D Learning & Design App, Recommended Architecture (December 2026)

> **Historical reference.** A research task produced this report on 2026-12-19, before the project had a name. It is copied here as written, except that direct quotes from third-party sources are paraphrased. Where it conflicts with `docs/DECISIONS.md`, `docs/ARCHITECTURE.md` or `packages/schema`, those win. In particular, the schema examples in section 2 predate the armature and locale revision. Numbers in square brackets refer to the source list at the end.

Build it web-first in TypeScript with Three.js through React Three Fiber, driven by one parametric JSON pattern schema and an XState statechart, and ship it to iOS and Android inside a thin Capacitor shell, with RevenueCat for store purchases and Paddle (not Stripe) for web billing, because Stripe does not onboard Iceland-based businesses.[1] The runner-up is the same TypeScript/R3F core inside an Expo (React Native) app. Pick that one if native UI and native speech APIs end up mattering more than having a single rendering path.

## TL;DR

- **Engine:** Three.js/R3F is the best fit. It gives you runtime tube/sweep geometry, instancing and clipping-plane cutaways, and it is the only option that reaches iOS, Android and the web from one codebase without a heavy runtime. WebGPU now ships in Safari 26 on iOS 26, and the renderer falls back to WebGL 2 automatically. Unity and Godot are weaker on mobile web. Rive cannot generate parametric 3D geometry, so it is useful for UI micro-animation only.
- **Architecture:** a versioned JSON pattern (hook model + materials + ordered operations positioned by arc length along the hook spline) feeds pure geometry generators. Each generator also exposes a `progress ∈ [0,1]` reveal, so the step animation and the designer sandbox render from the same data with no baked keyframes. Voice, touch and pedal all send the same events into one statechart.
- **Voice and money:** voice uses an on-device keyword spotter (sherpa-onnx, open-source) with native speech APIs and a Bluetooth page-turner as fallbacks. Picovoice sells to enterprises and is not priced for a solo developer. For monetization, use App Store/Play billing through RevenueCat on mobile and Paddle (merchant of record, accepts Iceland) on the web. Lemon Squeezy closed new sign-ups on 16 November 2026 and Stripe does not support Iceland-registered businesses.

## Key Findings

1. **WebGPU is now on every major mobile platform except Firefox for Android.** Safari 26 (September 2025) turned it on by default on iOS 26, Android Chrome has had it since version 121, and three.js's `WebGPURenderer` falls back to WebGL 2 where it is missing.[2] Three.js r187 (30 October 2026) is current.[3] WebGL 2 is still the safe baseline: devices that can't update to iOS 26 don't get WebGPU, and Firefox on Android had it only in pre-release builds as of August 2026.[4][5]
2. **Stripe is not an option for an Icelandic seller.** Stripe's business-country list does not include Iceland: the Icelandic payments provider Kling wrote in its October 2026 "Stripe in Iceland" guide that Iceland was missing from the list when it checked that month, while the other Nordic countries were on it. Stripe Managed Payments covers 37 locations and Iceland is not one of them. Lemon Squeezy stops processing payments on 31 March 2027.[6] **Paddle** accepts sellers from everywhere except 28 sanctioned countries and regions, acts as merchant of record (it handles buyer VAT/sales tax), charges 5% + 50¢ per transaction,[7][8] and is a first-class RevenueCat Web billing engine.[9]
3. **Apple and Google remit Icelandic VAT on store sales.** Apple's Schedule 2/3 exhibit (dated 18 November 2026) lists Iceland as a region where Apple collects and remits tax, with no exception for local developers.[10] Google Play does the same when its billing system is used.[11] Iceland's standard VAT rate is 24% (reduced rate 11%), and Skatturinn requires foreign sellers of electronic services to register once B2C sales pass ISK 2,000,000 in any 12-month period.[12][13]
4. **External purchase links are open in the US and the EEA, but the rules are still moving.** US iOS apps can link to web checkout at 0% Apple commission while a district court sets a cost-based rate after the Ninth Circuit's 11 December 2025 ruling. A Supreme Court petition is pending, so treat 0% as temporary.[14][15][16] Google introduced tiered fees in the US/UK/EEA on 30 June 2026 and started collecting fees on US alternative-billing and external-link purchases on 1 October 2026. Auto-renewing subscriptions on those programs are charged 10%.[17][18]
5. **Picovoice does not fit a solo developer.** Its own FAQ describes it as a B2B company serving enterprises and says it has no free or paid plans for personal or non-commercial use.[19] The cheapest commercial plan, Foundation, is listed by exploreai.directory (October 2026) at $6,000 per year, limited to startups under five years old with at most 20 employees and under $50 million in funding, with Enterprise at $30,000/yr. A Picovoice team member confirmed in GitHub issue #1574 on the Porcupine repo (May 2026) that Free Tier AccessKeys would be disabled on 30 June 2026, that features using them would then stop working, and that no non-commercial tier was planned.
6. **Prior art exists, and you can beat it.** Pishtech's *Fly Tying Simulator* (iOS, $19.99, Android) already lets users build flies in 3D with a guided tying mode.[20] *Flybench*, an open-source PWA under AGPL-3.0, renders scrubbable 3D step animations from text recipes written in KDL and has a "vise mode".[21] Neither offers hands-free voice control, an X-ray/cutaway inspection view, or a parametric hook library, so those three are your differentiators.

---

## 1. 3D / Procedural Graphics Engines

### Comparison

| Criterion | **Three.js / R3F** | **Babylon.js** | **Unity 6** | **Godot 4.x** | **Rive** |
|---|---|---|---|---|---|
| Language / learning curve for a Python engineer | TypeScript + React. Moderate: the math is familiar, React's mental model is new | TypeScript. Moderate; more "engine-like", less React | C#. Moderate to steep; heavy editor workflow | GDScript feels close to Python (easiest syntax), but C# cannot export to web | Visual editor + Luau scripting |
| Runtime procedural mesh (tubes, helices, sweeps) | Excellent: `BufferGeometry`, `TubeGeometry`, curve classes, full control of vertex buffers | Excellent: `MeshBuilder.ExtrudeShapeCustom`, `CreateTube` with radius function | Excellent: `Mesh` API, Burst/Jobs for heavy generation | Good: `SurfaceTool`/`ArrayMesh` | **None.** A 2D vector engine. It cannot sweep a 3D tube along a hook spline |
| Instanced fibers (hackle, marabou, dubbing) | `InstancedMesh`, `BatchedMesh`, custom line/strand shaders | Thin instances, very fast | GPU instancing, VFX Graph | MultiMesh | N/A |
| Cutaway / X-ray shaders | Clipping planes are built in. The stencil-capped section technique has an official example. Fresnel via `onBeforeCompile` or TSL node materials | Clip planes are built in. Node Material Editor | Shader Graph, mature | Visual shaders | 2D masks only |
| Camera / touch | drei `CameraControls`/`OrbitControls`, focus-on-bounds helpers | ArcRotateCamera with good touch support | Write your own or use Cinemachine | Write your own | N/A |
| WebGPU status | `WebGPURenderer` since r171, auto WebGL 2 fallback, TSL compiles to WGSL and GLSL | Mature WebGPU engine (9.x releases active through Nov 2026) | WebGPU backend available; web builds are heavy | Web export targets WebGL 2 only via the Compatibility renderer | N/A |
| Mobile web | Small bundle, fast start | Larger bundle than three, good | Multi-MB WASM downloads and slow start, poor fit on mobile browsers | Known Safari WebGL 2 issues and iOS crash/reload bugs in recent 4.x web exports[22][23] | Excellent, but 2D |
| Native app embedding | Capacitor/WebView (WebGL in WKWebView runs on Metal via ANGLE). Expo: `expo-gl` + R3F native, or `react-native-wgpu` (RN 0.81+, needs a small R3F patch). R3F v10 moves native into `@react-three/native` | `@babylonjs/react-native` 2.0.x (requires Babylon.js ≥ 9.0)[24] | Unity as a Library inside native apps (heavy, fragile with RN) | Native iOS/Android exports are good; app-shell integration (IAP, accounts) is DIY | Native runtimes for all platforms |
| License / cost | MIT, free | Apache-2.0, free | Personal free under $200K revenue+funding. Pro $2,310/seat/yr. Runtime Fee cancelled 12 Sep 2024[25][26] | MIT, free | Free plan (splash screen on exports). Cadet $9/seat/mo, Voyager $32, Enterprise $120. MIT runtimes, no royalties[27][28][29] |
| One codebase → iOS + Android + Web | **Yes** | Yes | Yes for native. Web is the weak link | Native yes. Web is the weak link on iOS | Yes (2D) |

### Verdict per engine

- **Three.js / React Three Fiber: recommended.** Everything the fly system needs is in the core library or the drei helpers: arc-length curve parameterization (`Curve.getPointAt`, `getSpacedPoints`, `computeFrenetFrames`), custom `BufferGeometry` writers, `InstancedMesh`, local and global clipping planes, and stencil buffers for capped cross-sections. It also has the biggest ecosystem of examples and the best odds that an AI coding assistant writes correct code for you, which matters for someone new to TypeScript. For the MVP, use the classic `WebGLRenderer`: clipping, stencil caps, `onBeforeCompile` and every drei helper are battle-tested there. Keep your geometry generators independent of the renderer so you can move to `WebGPURenderer` + TSL later. The geometry code doesn't change, only the shader layer. WebGPU's benefits, such as GPU compute for fiber simulation, are not needed to prove the concept.
- **Babylon.js: strongest alternative engine.** It is more batteries-included (inspector, GUI, physics, Node Material Editor), Microsoft maintains it actively (9.37–9.38 releases in November 2026),[30][31] and Babylon React Native is maintained and tracks Babylon 9.[32] Pick it if you prefer one opinionated engine over React's composition model. The ecosystem around R3F (drei, React state libraries, examples) is larger, and the React UI layer you need anyway for menus, paywalls and the designer makes R3F the more coherent choice.
- **Unity 6:** a strong procedural toolset, but the cross-platform story is the wrong shape for this product. Unity web builds are heavy on mobile browsers. Embedding Unity as a Library into an RN/native app for subscriptions and accounts adds a second app architecture. C# is one more language to learn. Personal is free under $200K in revenue and funding, and the Runtime Fee is gone.[33][34] One third-party pricing tracker says Personal is meant for gaming and entertainment projects, so check whether an educational/utility app fits that wording.[35]
- **Godot 4.x:** GDScript is the most Python-like option and MIT licensing is ideal. But the web export is WebGL 2-only through the Compatibility renderer, C# projects cannot export to web, the docs warn that Safari has more WebGL 2 issues, and GitHub issues document iOS browser crash/reload bugs in 4.4–4.5 web exports.[36][23] Store billing, accounts and voice plugins are all integration work you would do yourself. It's a good choice for a native-only game, but a poor one for a web-plus-subscriptions product.
- **Rive:** it has state machines, data binding through ViewModels and Luau scripting, but it is an authored-vector engine.[27][37][38] It cannot generate a thread-wrap helix around a parametric hook, and it cannot do 3D cutaways. Use it only for 2D UI assets such as the onboarding mascot or animated step icons, and keep it out of the core.

---

## 2. Procedural Fly-Tying Architecture

### 2.1 Core principle: one schema, two consumers

```text
Pattern JSON ──► validate (Zod) ──► resolve (hook model + materials library)
      │                                       │
      ▼                                       ▼
 Step list ──► Build stack: for i in steps: layer_i = op_i.generate(params_i, radiusProfile_{<i})
      │                                       │
      ▼                                       ▼
 Tutorial player: renders layers 0..k-1 complete, layer k at progress p(t)
 Designer sandbox: renders all layers at p=1, re-generates on edit
```

Every operation is a **pure function** `(params, hookSpline, underlyingRadius, seed) → { geometry, materialRef, newRadiusProfile, reveal(p) }`. The tutorial animates `p` from 0 to 1. The designer edits `params` and regenerates. Nothing is baked.

### 2.2 Parametric hook definition

Hook sizes are not standardized across manufacturers: a size 14 from one brand differs from another. So store **measured models** keyed by manufacturer and model number, and keep the size number only as a lookup key.

```json
{
  "id": "nymph_2xl_2xh",
  "label": "Nymph hook, 2XL, 2X heavy",
  "sizes": {
    "14": { "shankLength_mm": 11.5, "gap_mm": 4.6, "wire_mm": 0.48, "eyeOD_mm": 1.6 },
    "16": { "shankLength_mm": 9.8,  "gap_mm": 3.9, "wire_mm": 0.43, "eyeOD_mm": 1.4 }
  },
  "bend": { "type": "round", "throatDepthRatio": 1.0 },
  "eye":  { "type": "down", "angle_deg": 30 },
  "barb": true,
  "pointLengthRatio": 0.35
}
```

The values above are illustrative. Measure real hooks with calipers, or photograph them against a grid, for the hooks you actually ship.

The generator builds a **piecewise centerline** (eye loop → straight shank → bend arc/ellipse → point) and reparameterizes it by arc length *s* (millimetres from the eye). All tying stations are expressed as **normalized shank stations** (0 = behind eye, 1 = start of bend) and converted to *s*. That way "tie in at 0.95" works on any hook size and model.

For the tube cross-section along the hook, use **parallel-transport (rotation-minimizing) frames** rather than raw Frenet frames. Frenet frames flip at inflection points, and a wrap helix needs a stable "up" vector around the bend.

### 2.3 Materials library

```json
{
  "copper_wire_small": { "kind": "wire", "diameter_mm": 0.18, "pbr": { "color": "#b87333", "metalness": 1, "roughness": 0.35 } },
  "pt_fibers_natural": { "kind": "fiber_bundle", "fiberLength_mm": [8, 14], "fiberRadius_mm": 0.04,
                          "barbuleDensity": 0.6, "colorRamp": ["#3b2a1a", "#8a5a2b", "#c79a5b"] },
  "peacock_herl":      { "kind": "herl", "strandRadius_mm": 0.12, "flueLength_mm": 1.2, "iridescence": 0.7,
                          "colorRamp": ["#1f3d2b", "#2e6b4f", "#6b3d8a"] },
  "thread_8_0_black":  { "kind": "thread", "flatWidth_mm": 0.12, "thickness_mm": 0.03, "color": "#111" },
  "tungsten_bead_copper_3_0": { "kind": "bead", "od_mm": 3.0, "bore": "countersunk", "pbr": { "color": "#c46a32", "metalness": 1 } }
}
```

### 2.4 Example pattern: Pheasant Tail Nymph (beadhead variant)

```json
{
  "schemaVersion": "1.0.0",
  "id": "pheasant-tail-nymph-bh",
  "name": "Beadhead Pheasant Tail Nymph",
  "hook": { "model": "nymph_2xl_2xh", "size": "14" },
  "seed": 4127,
  "steps": [
    { "id": "bead",       "op": "bead",          "params": { "material": "tungsten_bead_copper_3_0", "station": 0.0 },
      "text": "Slide the bead onto the hook, small hole first." },
    { "id": "base",       "op": "thread_wrap",   "params": { "material": "thread_8_0_black", "from": 0.08, "to": 1.0,
                             "pitch_mm": 0.15, "layers": 1, "direction": "away_from_eye" },
      "text": "Start thread behind the bead and lay a base to the bend." },
    { "id": "tail",       "op": "tail_tie_in",   "params": { "material": "pt_fibers_natural", "count": 6,
                             "station": 1.0, "length_ratio_of_shank": 0.5, "splay_deg": 8 },
      "text": "Tie in 6 pheasant-tail fibers, tail half a shank long." },
    { "id": "rib_tiein",  "op": "tie_in",        "params": { "material": "copper_wire_small", "station": 1.0, "tagTo": 0.4 } },
    { "id": "abdomen",    "op": "fiber_wrap",    "params": { "material": "pt_fibers_natural", "from": 1.0, "to": 0.4,
                             "turns": 6, "taper": { "type": "linear", "r0_mm": 0.45, "r1_mm": 0.65 }, "twistFibers": true },
      "text": "Wrap the fibers forward to form a slim, tapered abdomen." },
    { "id": "rib",        "op": "rib_helix",     "params": { "material": "copper_wire_small", "from": 1.0, "to": 0.4,
                             "turns": 5, "direction": "counter", "embed": 0.3 },
      "text": "Counter-wrap the wire in 5 evenly spaced turns." },
    { "id": "wingcase_tiein", "op": "tie_in",    "params": { "material": "pt_fibers_natural", "station": 0.4, "count": 10,
                             "pointing": "rear" } },
    { "id": "thorax",     "op": "herl_wrap",     "params": { "material": "peacock_herl", "strands": 3, "from": 0.4, "to": 0.1,
                             "turns": 4, "profile": { "type": "bulb", "rMax_mm": 1.1 } },
      "text": "Wrap peacock herl to build a full thorax." },
    { "id": "wingcase",   "op": "wing_case",     "params": { "from": 0.4, "to": 0.1, "arch": 0.25, "legsFromTips": 3 },
      "text": "Pull the fibers over the thorax, tie down, split tips as legs." },
    { "id": "whip",       "op": "whip_finish",   "params": { "station": 0.08, "turns": 4 },
      "text": "Whip finish behind the bead." }
  ]
}
```

Notes on the schema:

- `from`/`to` are normalized shank stations, and direction is implied by their order.
- `turns` and `pitch_mm` are interchangeable; the resolver derives one from the other.
- `taper` and `profile` are named functions (linear, bulb, cigar, reverse taper, or a custom spline with control points), so the designer can expose them as sliders.

### 2.5 Operation → geometry → animation mapping

| Operation | Geometry generator | Animation from the same parameters |
|---|---|---|
| `bead` | Lathe of a countersunk profile, slid onto the spline | Translate along *s* from the point to the station, `p` → position |
| `thread_wrap` | Flat ribbon swept along a helix *s(θ) = s0 + pitch·θ/2π* at radius *r_under(s)+t/2*, with a slight crowning offset per layer | Reveal draw range: render vertices with θ ≤ p·θmax (index `drawRange` or a vertex attribute `u` compared to a uniform) |
| `tail_tie_in` | N instanced fiber curves (quadratic Béziers with seeded length/splay jitter), plus a few thread turns pinning them | Fibers lerp from a "held above" pose to the tied pose, then wrap reveal |
| `rib_helix` | Round `TubeGeometry` along a helix over the *current outer* radius, sunk in by `embed` | Same draw-range reveal. In X-ray mode, highlight it with a fresnel/emissive overlay |
| `fiber_wrap` / `dubbing_body` | Body shell = surface of revolution of the taper profile r(s), with normal-mapped fiber detail and optional short instanced fuzz fibers (shell-texturing) | Profile grows: `r_display(s) = r_under(s) + p_local(s)·Δr(s)`, with `p_local` a moving front along *s* |
| `hackle_palmer` / `hackle_collar` | Stem helix + instanced barbs (lines or thin cards) oriented by the frame's normal with seeded splay. Collar = dense turns at one station | Stem draw-range reveal, and barbs spawn when the stem passes their *s* |
| `herl_wrap` | Twisted strand tubes + instanced flue cards; profile "bulb" | Same as `fiber_wrap` |
| `wing_case` | Lofted ribbon from the tie-in station over the thorax's outer radius (arch parameter), with fiber striations in the texture | Hinge rotation from rearward to forward (p → angle), then tie-down wraps |
| `whip_finish` | A few tight thread turns + head cone | Draw-range reveal; optional tool ghost |

Animating a **progress uniform or draw range** costs nothing at runtime and is deterministic. Looping a step just means cycling `p` with an ease curve. "Slow-mo" scales `dt`. "Scrub" maps a slider to `p`.

### 2.6 Radial layer stacking

Keep a **radius profile** `R_i(s)` sampled at, say, 256 stations along *s* (plus a separate eye-side cone for the bead/head). Each operation:

1. Queries `R_{i-1}(s)` for its inner surface.
2. Emits geometry offset from that surface.
3. Returns `R_i(s) = max(R_{i-1}(s), R_{i-1}(s) + contribution(s))`.

Tie-in bumps (tag ends under thread) are small additive Gaussian contributions. This is a 1-D height-field model. It is cheap and stable, and it is what makes the designer "just work": swap a 3 mm bead for a 2.5 mm one, or a slimmer taper, and everything above re-seats automatically. Cache `R_i` per step and regenerate only steps ≥ the edited one.

### 2.7 Determinism, LOD and mobile budgets

- **Seeding:** use a single pattern `seed`, with per-step seeds derived as `hash(seed, step.id)` using a small PRNG such as mulberry32 or PCG. Editing one step doesn't reshuffle fibers elsewhere, and shared patterns render identically on every device.
- **LOD tiers:** High (desktop): instanced fibers with real geometry. Medium (recent phones): fewer fibers plus alpha-tested cards. Low (older phones/WebGL fallback): body shells with normal maps only, and hackle as cards.
- **Budgets for a mid-range phone at 60 fps:** about 150k triangles visible, under 100 draw calls (instancing keeps all hackle barbs in one call), at most 2 transparent layers (X-ray shell + highlight), device-pixel-ratio capped at 2, and on-demand rendering (`frameloop="demand"` in R3F) when nothing animates, to save battery at the vise.
- **Transparency sorting:** avoid many overlapping transparent meshes. For X-ray, render the outer layers with a fresnel rim using depth-write off and a fixed `renderOrder`, and render the inspected layer opaque on top. For cutaways, prefer **clipping planes with stencil caps** (opaque, no sorting problems) over transparency.

### 2.8 FSM / statechart design

Use **XState** in TypeScript. Its statecharts give you hierarchical and parallel states, which you need because "x-ray" and "zoom" are orthogonal to playback.

```text
tutorial (parallel)
├── playback
│   ├── idle ──START──► playing
│   ├── playing ──END_OF_CLIP──► looping
│   ├── looping ──NEXT──► (stepIndex+1) playing  | REPEAT ► playing | BACK ► (stepIndex-1) playing
│   ├── paused  ◄──PAUSE── playing/looping  ──RESUME──► previous
│   └── complete (after whip_finish)
├── view
│   ├── normal ◄─XRAY_TOGGLE─► xray
│   └── (xray substates: shell | cutaway)
└── camera
    ├── orbit (user) ◄─ZOOM─► focused(stepTarget) ─TIMEOUT/RESET─► orbit
```

- **Inputs map to events:** voice ("next", "repeat", "back", "zoom", "x-ray", "pause"), on-screen buttons, keyboard, and Bluetooth page-turners (which send arrow/PageDown key events) all dispatch the same events. The FSM never knows the source.
- **Guards:** `NEXT` is disallowed while a step's mandatory "check" substate is active, for example "confirm 5 rib turns".
- **Context:** `stepIndex`, `loopCount`, `speed`, `cameraTarget` (derived from the active step's station range), and `listening` (voice state).
- The 3D layer *subscribes* to the FSM. It derives which layers are complete, which is animating, and the reveal `p`.

### 2.9 Designer sandbox, validation, versioning and storage

- The sandbox is the **same renderer** with the playback state forced to "all complete". It has a property panel generated from each operation's parameter schema.
- **Validation:** define each op's parameters as a **Zod** schema (discriminated union on `op`), and generate JSON Schema from it for tooling and external authors. Add semantic validators too: stations inside the shank, turns > 0, required tie-in before wrap, and material kind compatible with the op.
- **Versioning:** use semver `schemaVersion` plus a chain of migrations (`1.0 → 1.1` functions) run at load time. Never mutate stored user patterns in place without bumping the version.
- **Storage:** Supabase (Postgres with JSONB pattern documents, row-level security per user, auth, storage for thumbnails) is the most solo-friendly choice. Hosting in an EU region keeps you clean on GDPR, which applies in Iceland through the EEA. Firebase is fine too, but Postgres lets you query patterns by material or hook. Keep official patterns as static JSON in the app bundle or on a CDN so they work offline, and sync only user designs and entitlements.

### 2.10 Prior art and references

- **Fly Tying Simulator** (Pishtech): a 3D fly builder with a guided tying mode, parametric choices (hackle size and density, dubbing taper profiles, multi-colour dubbing, wing styles), and a community library.[39][20] It is the closest competitor; study its UX and differentiate on voice, X-ray and hook accuracy.
- **Flybench** (github.com/ebner/flybench): open-source (AGPL-3.0) recipes in KDL, validated and simulated into scrubbable 3D animations, with a technique library, learning path and vise mode, installable as an offline PWA.[21] It is very useful as a reference for recipe design. **Do not copy its code into a closed-source app**, because AGPL would require you to open-source yours.
- **Recipe/inventory apps** (Fly Tyer's Bench, FlyBox, Fishbug) do step-by-step text/photo instructions and material inventories, not 3D.[40][41][42][43] They signal demand for "tie with what I have" features, which your materials library enables later.[40][43]
- **Rendering literature to borrow from:** procedural yarn/fiber models (ply-twist helices, as in Cornell's procedural yarn work), knitting stitch meshes, shell-texturing fur, hair cards and Marschner-style strand shading for barbules and herl iridescence, and three.js's clipping-stencil example for capped cutaways.

---

## 3. Cross-Platform Wrapper & Voice Control

### 3.1 App wrapper comparison

| Option | 3D path | In-app purchases | Solo-dev experience | Store-review notes |
|---|---|---|---|---|
| **Capacitor + web app (recommended)** | Same R3F canvas in WKWebView / Android WebView (WebGL 2 on Metal via ANGLE on iOS; WebGPU where the WebView exposes it) | RevenueCat Capacitor SDK for StoreKit/Play Billing; RevenueCat Web + Paddle for browser | One codebase, one renderer, web dev loop; native plugins only for purchases, speech, keep-awake, haptics | Must feel like an app (offline content, native IAP, no "website in a box"); a rich 3D tool with IAP passes Guideline 4.2 comfortably |
| **Expo / React Native (runner-up)** | R3F native via `expo-gl` (WebGL 2-style context; `expo-gl` 55.x published May 2026) or `react-native-wgpu` (WebGPU on Metal/Vulkan via Dawn, RN 0.81+, R3F needs a patch; Expo has a WebGPU template).[44][45] Or embed the web canvas in a WebView/DOM component | `react-native-purchases` (RevenueCat), the most mature path | Native UI and the best speech libs (`expo-speech-recognition`: on-device, contextual strings).[46] The cost is two render environments to test (web vs native GL), with custom shaders porting differently | Standard native app |
| **Flutter** | No first-class three.js-grade 3D; you'd embed a WebView or Unity anyway | Good IAP plugins + RevenueCat | Dart is easy, but you'd still write the 3D in JS or C# | Fine |
| **Unity** | Native 3D excellent | Unity IAP or RevenueCat Unity SDK | Building UI-heavy screens (paywalls, pattern browser, accounts) in Unity is slow | Fine natively; web build weak on phones |
| **PWA only** | Same as Capacitor | **No store IAP on iOS**; web billing only | Simplest | Not in stores, so weaker discovery; iOS PWA mic/background limits |

**Why Capacitor over Expo for you:** the product *is* the 3D canvas. With Capacitor the canvas, shaders, FSM and schema run in one environment (the browser engine) on all three platforms, so you debug one renderer, not two. Expo wins if you later want fully native screens, or if WebView performance disappoints on low-end Android. Because the core packages (`schema`, `geometry`, `fsm`) are plain TypeScript with no DOM dependencies, migrating to Expo later means swapping the shell, not rewriting.

### 3.2 Voice control options

| Option | Platforms | Cost / license | Fit for a 6-word command set |
|---|---|---|---|
| **sherpa-onnx keyword spotting (recommended primary)** | iOS, Android (native), **Web/WASM** (runs inside the WebView too) | Open-source (Apache-2.0), no fees | Open-vocabulary KWS: list "next / repeat / back / zoom / x-ray / pause" in a keywords file with no retraining. Small streaming Zipformer models: the English `sherpa-onnx-kws-zipformer-gigaspeech-3.3M` model in the sherpa-onnx docs is about 3.3 MB and was trained on GigaSpeech XL (10,000 h). Pair with Silero VAD to save battery. RN wrappers exist but are young and described as in development. |
| **Native speech APIs** (iOS `SpeechAnalyzer` on iOS 26, `SFSpeechRecognizer` before it; Android `SpeechRecognizer` on-device on Android 13+) | iOS/Android | Free | Good accuracy, contextual-strings biasing, on-device.[46][47][48] But they are full dictation engines that need session restarts for continuous listening and show the system mic indicator. Best as a fallback or for "say anything" features. |
| **Web Speech API** | Chrome (cloud by default, on-device option since Chrome 139), Safari (prefixed `webkitSpeechRecognition`, Apple dictation), Firefox desktop on-device since v160[49][50][51][52] | Free | Unreliable for always-on use on iPhone: continuous mode is reported to keep the mic open without returning final text.[49] Fine as a web-only "push-to-talk" fallback. |
| **Picovoice Porcupine + Rhino** | All | Enterprise-oriented: no personal plan per the official FAQ, MAU-based billing. Foundation is listed at $6,000/yr by exploreai.directory, and only for startups under five years old with 20 or fewer employees. Free Tier keys were disabled on 30 June 2026, as confirmed by a Picovoice team member on GitHub | Technically ideal (wake word + speech-to-intent, noise-robust), commercially wrong for a pre-revenue solo app. Revisit only if KWS accuracy is a proven blocker. |
| **openWakeWord / custom KWS** | All (ONNX/TFLite) | Open-source | Requires running a training pipeline per keyword; more work than sherpa-onnx's open-vocabulary mode. |
| **Vosk / whisper.cpp (tiny/base)** | All | Open-source | Overkill: Whisper is batch-oriented and has higher latency and battery cost for 1-word commands. Vosk with a restricted grammar works but is older tech. |

**Design rules for hands-free at the vise:**

- **Push-to-arm, not always-on by default.** A large "Listening" toggle keeps the mic hot only while a tutorial session is active, with VAD gating so the KWS model runs only during speech. Stop on background. This keeps battery reasonable and avoids App Store privacy friction. Write a clear `NSMicrophoneUsageDescription` (plus `NSSpeechRecognitionUsageDescription` if you use Apple speech) and state "processed on device" in the privacy label.
- **Noise and accents:** use two-syllable or distinctive commands where possible ("next step", "x-ray", "go back"). Let users set per-keyword sensitivity thresholds, and offer a quick 10-second calibration. Confirm each command with a subtle chime and an on-screen toast so false triggers are obvious and reversible ("back").
- **Fallbacks:** Bluetooth page-turner or foot pedal (they appear as keyboard input, so map PageDown/ArrowRight → NEXT), giant tap zones (the whole right third of the screen = next), auto-advance timers per step, and keep-screen-awake.

### 3.3 Monetization & deployment for an Iceland-based developer

**What works from Iceland:**

| Tool | Available to an Iceland-based seller? | Notes |
|---|---|---|
| Apple App Store (IAP, subscriptions) | Yes | Apple is the reseller and remits Icelandic VAT (Iceland listed in the Schedule 2/3 tax exhibit with no local-developer exception).[10] Small Business Program: 15% |
| Google Play Billing | Yes | Google remits Icelandic VAT on Play-billed sales. New tiered US/UK/EEA structure since 30 June 2026: for small developers, 10% service fee + 5% billing fee[11][53] |
| **RevenueCat** | Yes (it is not a processor) | Use for entitlement sync across iOS/Android/Web. Its web engines are RevenueCat Billing (**requires Stripe**, so not available to you), Stripe Billing (not available) and **Paddle Billing (works)**[54][55] |
| **Paddle** (merchant of record) | **Yes** | 5% + 50¢ per transaction; handles VAT/sales tax worldwide; supported in RevenueCat Web SDK, purchase links, funnels and in-app web checkout[56][8] |
| Stripe | **No** for an Icelandic entity | The only route is a US LLC via Stripe Atlas, which adds US tax filings and isn't worth it at MVP scale[1] |
| Lemon Squeezy | **No (shutting down)** | New sign-ups closed 16 Nov 2026; processing ends 31 Mar 2027[6] |
| Stripe Managed Payments | **No** | 37 supported business locations; Iceland not among them[57] |
| Other MoRs (alternatives to Paddle) | Listed as available for Iceland | AgentaOS's "Stripe Supported Countries 2026" table (providers re-checked 5 Dec 2026) marks Iceland "Yes" for Dodo Payments, Creem and Polar. AgentaOS is itself a competing merchant of record, so verify directly |

**Store rules (late 2026):**

- **Apple, US:** link-outs to web checkout are allowed with no entitlement and currently **0% commission**, pending a district-court cost-based rate.[58][15] A US law-firm analysis notes the IAP requirement (Guideline 3.1.1) still applies, so offer IAP alongside the link.[14] **EU/EEA:** Apple's newer terms allow your own in-app checkout at 20% commission, and RevenueCat supports this with Stripe or Paddle Billing.[59]
- **Google, US:** linking and alternative billing are allowed. Fees on those transactions have applied since 1 October 2026 (10% on auto-renewing subscriptions).[60][18] **EEA** (includes Iceland): External Offers / Billing Choice programs.[61]
- **Affiliate links to physical gear** are not "digital goods", so the IAP rules don't apply (Apple Guideline 3.1.3(e) covers goods consumed outside the app). Plain outbound links are fine on both stores. Disclose affiliate relationships (FTC-style disclosure is required by US networks).[62][63]
- **Recommendation:** don't build steering flows for the MVP. Ship IAP on mobile, Paddle on the web, and RevenueCat to unify entitlements by user ID. Add US link-outs later only if the margin difference justifies it, and keep the code behind a remote flag because the US commission can change by court order.

**VAT summary for you (confirm with an Icelandic accountant):**

- Iceland's standard VAT rate is 24%.[64][13]
- Apple, Google and Paddle each act as reseller or merchant of record and collect consumer VAT.[11][10][7] You invoice them, not consumers, which keeps you out of per-country consumer VAT registration.
- Register for Icelandic VAT once your taxable turnover passes ISK 2,000,000 in 12 months,[65][66] and ask whether your B2B supplies to foreign platforms are zero-rated exports of services.

**Affiliate programs for an Iceland-based affiliate:**

- **AvantLink** (the main outdoor/fly-fishing network) runs US, CA and AU networks. Its FAQ says US-network affiliates can be paid by Tipalti wire to most international bank accounts (fees apply), but the same FAQ also says the bank must be "native to that network".[67] Read that as ACH/direct deposit needing a US bank, and plan on wire or PayPal.[68][69] Merchants approve each affiliate individually.
  - Fly-fishing merchants on AvantLink: AvidMax (6%, 30-day cookie), Atlas Fly Fishing ("up to 20%"), Flylab memberships (15%).[70][71][72]
- **Sportfish (UK)** on Rakuten (MID 49304): 5–10%.[73]
- **Orvis UK:** in-house program, 10% referral fee (the page may be dated).[74]
- **Trident Fly Fishing** on FlexOffers: 4%, 60-day cookie (other sources report 5–10%).[75][76]
- **Amazon Associates:** accepts international affiliates and pays non-US affiliates by direct deposit (where supported), gift certificate ($10 minimum) or cheque ($100 minimum). Iceland's inclusion in Amazon's 52-country local-bank list is **unconfirmed**. Non-US individuals file a W-8BEN.[77][78][79][80] Amazon has no Icelandic storefront, so you'd need separate accounts per marketplace (amazon.com, .co.uk, .de).
- **Not found:** J. Stockard, Feather-Craft, Fly Fish Food, Fulling Mill and Sage/Far Bank had no discoverable affiliate programs.
- **Strategy:** build gear lists as data (`material → [retailer offers]`) and resolve them by user region, so EU/UK users get Sportfish/Orvis UK links and US users get AvantLink merchants.

---

## 4. Recommended MVP Architecture & Prototype Plan

### 4.1 The stack

| Layer | Choice |
|---|---|
| Language | TypeScript (strict). Python habits transfer well; skip classes, write pure functions + types |
| Build | Vite + React; pnpm monorepo: `packages/schema`, `packages/geometry`, `packages/fsm`, `apps/web` |
| 3D | three.js (r18x) via React Three Fiber + drei; `WebGLRenderer` for MVP, renderer-agnostic generators for a later `WebGPURenderer`/TSL move |
| State | XState (statechart) + a small React store (Zustand) for UI-only state |
| Schema | Zod (+ generated JSON Schema), semver migrations |
| Shell | Capacitor (iOS/Android); PWA for web |
| Voice | sherpa-onnx KWS (WASM in the web layer first; native plugin later if latency/battery need it) + Web Speech / native speech as fallback; Bluetooth page-turner via keyboard events |
| Purchases | RevenueCat (StoreKit/Play) + RevenueCat Web with **Paddle Billing** |
| Backend | Supabase (auth, Postgres JSONB patterns, storage), EU region |
| Analytics/crash | Sentry or equivalent (post-MVP) |

**Runner-up stack:** the same packages inside **Expo (React Native)**, with the 3D running natively via `@react-three/native`/`expo-gl` (or `react-native-wgpu` once R3F's native WebGPU path stabilizes), `expo-speech-recognition` for native on-device speech, and `react-native-purchases`. Choose it if WebView performance on low-end Android is unacceptable, or if you want native UI polish.

### 4.2 Key risks and mitigations

| Risk | Mitigation |
|---|---|
| Fiber materials (hackle, marabou, herl) look "CG" or cost too much | Week 1 spike on one fiber technique; cap counts by LOD tier; lean on normal-mapped shells + rim lighting; PTN chosen first because it needs fewer free fibers than a Woolly Bugger |
| WebView GPU performance on mid/low Android | On-demand rendering, DPR cap, LOD tiers; benchmark on a ~€200 Android in week 1; Expo native as escape hatch |
| Voice false triggers in a noisy room / accents | Thresholds per keyword, VAD gating, confirmation chime, "back" always available; pedal + tap fallbacks |
| TypeScript/React learning curve | Keep geometry as pure TS math modules (closest to your Python/controls style), unit-test them with Vitest; React only at the edges |
| Store fee/rule churn (US litigation, Google programs) | Use IAP as the baseline, keep web checkout behind remote config, let RevenueCat abstract entitlements |
| Payment availability from Iceland | Paddle now; keep a second MoR (e.g., Dodo Payments or Creem) evaluated as backup[57] |
| Hook accuracy credibility with expert tyers | Measure real hooks; publish the model IDs; let users report corrections |

### 4.3 Time assumption and scaling

The plan assumes **about 20 hours/week (side project), so about 80 hours total.** Scale it as follows:

| Weekly hours | Calendar time for this plan |
|---|---|
| About 10 h/week | 8 weeks (stretch each "week" to two) |
| 15–20 h/week | 4–5 weeks as written |
| Full-time (about 40 h/week) | About 2 weeks. Use weeks 3–4 for the Woolly Bugger (palmered hackle, marabou tail) and the Capacitor/IAP integration |

### 4.4 Four-week milestone plan (Pheasant Tail Nymph)

**Week 1: Hook, spline, first wraps (foundation)**

- Deliverables:
  - Monorepo scaffold.
  - `hook` generator (eye/shank/bend/point centerline, arc-length param, parallel-transport frames, tube mesh) from one measured hook model in two sizes.
  - Radius-profile data structure.
  - `thread_wrap` ribbon helix with a draw-range reveal.
  - R3F scene with orbit/zoom and focus-on-station.
  - One fiber-rendering spike (instanced tail fibers).
- Acceptance:
  - Switching hook size 14↔16 regenerates the hook in under 50 ms.
  - The thread wrap animates 0→1 smoothly at 60 fps on a mid-range phone browser.
  - Unit tests pass for arc-length mapping (error < 1% of shank length).

**Week 2: Full PTN geometry from JSON**

- Deliverables:
  - Zod schema v1.0.0 and the PTN JSON.
  - Operations: `bead`, `tail_tie_in`, `tie_in`, `fiber_wrap` (tapered shell + fiber normal detail), `rib_helix` (riding on the outer radius), `herl_wrap` (bulb thorax), `wing_case`, `whip_finish`.
  - Seeded PRNG.
  - Layer stacking with cached profiles.
- Acceptance:
  - The finished PTN renders entirely from JSON with no hand-modelled assets.
  - Changing abdomen taper or bead size re-seats all later layers correctly.
  - The same seed gives an identical image; the scene stays under 150k triangles.

**Week 3: Statechart, step playback, X-ray/cutaway**

- Deliverables:
  - XState machine (playback ∥ view ∥ camera); step player that loops the active step with completed layers static.
  - Controls: next/back/repeat/pause, speed, scrub.
  - Step text panel.
  - X-ray mode: fresnel shell on outer layers, highlighted inner layer.
  - Cutaway: a clipping plane along the shank axis with stencil-capped cross-section, showing thread base → fibers → rib.
  - Keyboard/page-turner mapping.
- Acceptance:
  - All 10 PTN steps play, loop and advance with buttons or keyboard.
  - X-ray and cutaway toggle without breaking playback state.
  - The capped section shows the correct layer order.
  - No visible transparency-sorting artifacts at the default camera.

**Week 4: Voice, sandbox, device builds**

- Deliverables:
  - sherpa-onnx KWS in the web layer with VAD and the six commands wired as FSM events, plus a listening toggle and confirmation chime.
  - Web Speech fallback on desktop Chrome.
  - Minimal designer sandbox: bead size, hook size, rib turns, abdomen taper and material colour swaps, editing the live JSON with validation errors shown.
  - Save/load a user pattern to Supabase.
  - Capacitor builds on one iPhone and one Android phone.
  - Stretch: RevenueCat sandbox purchase unlocking a "pattern pack" entitlement.
- Acceptance:
  - In a kitchen-noise test at about 1 m, ≥ 90% of 50 spoken commands are recognized, with fewer than 2 false triggers in 10 minutes of background talk.
  - The sandbox edit → regenerated fly takes under 200 ms.
  - The app runs on both phones at ≥ 30 fps, with 60 fps targeted on the iPhone.

### 4.5 Defer until after the prototype

- Woolly Bugger and other fiber-heavy patterns: palmered hackle, marabou, dry-fly collars and wings.
- Migrating to `WebGPURenderer`/TSL and GPU-compute fiber simulation.
- Native sherpa-onnx plugin (replacing WASM), wake-word-style always-on mode, multi-language commands.
- Paddle web checkout, US/EU link-out flows, pricing experiments.
- Community sharing, pattern marketplace, "tie with what I have" inventory, AI photo-to-pattern.
- Affiliate gear lists (data model only in the MVP; integrate networks after approval from AvantLink/Rakuten merchants).
- Accessibility pass, localization (Icelandic/Nordic markets are a natural early audience).

## Caveats

- Several monetization facts are **legally unsettled or move fast**: Apple's US link-out commission (court remand plus a pending Supreme Court petition), Google's program fees, and Picovoice's pricing. Picovoice's official site and third-party trackers disagree on plan prices, while the end of the Free Tier on 30 June 2026 was confirmed by a Picovoice team member in GitHub issue #1574 on the Porcupine repo, which also says no non-commercial tier is planned. Recheck them before launch.
- Stripe's exclusion of Iceland comes from Kling, an Icelandic payments provider, whose October 2026 guide says Iceland was not on stripe.com/global when it checked that month, and from MoR directories, not from a Stripe statement. Your own attempt to register will settle it.
- Affiliate commissions listed come from program pages that may be dated, and the Trident and Orvis rates conflict across sources.[81][82][83] Every merchant approves affiliates individually.
- The Icelandic VAT threshold wording for domestic sellers was confirmed through secondary sources quoting Skatturinn. The 24% rate is confirmed directly.[13] Get Icelandic tax advice on how platform payouts are treated.
- `react-native-wgpu`, R3F v10's `@react-three/native`, and the sherpa-onnx React Native wrappers are young and fast-moving. Pin versions.[84][85]
- Hook dimensions in the examples are illustrative placeholders. Measure real hooks before publishing.

## Sources

1. kling: <https://kling.is/en/guides/stripe-in-iceland>
2. threejsresources: <https://threejsresources.com/webgpu/browser-support>
3. utsubo: <https://www.utsubo.com/blog/threejs-2026-what-changed>
4. utsubo: <https://www.utsubo.com/blog/webgpu-threejs-migration-guide>
5. Wikipedia: <https://en.wikipedia.org/wiki/WebGPU>
6. transactbridge: <https://www.transactbridge.com/blog/lemon-squeezy-shutting-down-migration-guide>
7. tagada: <https://www.tagada.io/processors/paddle/supported-countries>
8. founderpayouts: <https://founderpayouts.com/provider/paddle/>
9. revenuecat: <https://www.revenuecat.com/docs/web/overview>
10. developer.apple.com: <https://developer.apple.com/support/downloads/terms/exhibits/Exhibits-to-Schedule-2-and-3-English.pdf>
11. support.google.com: <https://support.google.com/googleplay/android-developer/answer/138000?hl=en>
12. acodei: <https://www.acodei.com/blog/stripe-tax-iceland-voes-digital-services-quickbooks>
13. skatturinn: <https://www.skatturinn.is/english/companies/value-added-tax/>
14. technologylaw.fkks.com: <https://technologylaw.fkks.com/post/102mp7y/update-your-app-external-purchase-developments-for-apple-google>
15. tiun: <https://tiun.io/blog/ios-external-payments-us-cost-2026>
16. beancount: <https://beancount.io/blog/2026/07/11/apple-app-store-external-purchase-links-accounting-guide>
17. tech-insider: <https://tech-insider.org/epic-google-play-store-changes-2026/>
18. refundhalt: <https://refundhalt.com/blog/google-play-us-alternative-billing-refunds>
19. picovoice: <https://picovoice.ai/docs/faq/general/>
20. appadvice: <https://appadvice.com/app/fly-tying-simulator/6480147286>
21. github: <https://github.com/ebner/flybench>
22. github: <https://github.com/godotengine/godot/issues/107390>
23. getplaytests: <https://getplaytests.dev/guides/godot-web-export-itch>
24. npmjs: <https://www.npmjs.com/package/@babylonjs/react-native?activeTab=readme>
25. ai-game: <https://ai-game.dev/blog/unity-pricing-unreal-royalties-2026>
26. aplusgamesstudio: <https://aplusgamesstudio.com/blog/unity-pricing-2026>
27. vijaytalksai: <https://vijaytalksai.com/rive-review/>
28. saastruecost: <https://saastruecost.com/guides/rive-pricing-decoded/>
29. rive: <https://rive.app/pricing>
30. gamedev: <https://gamedev.net/news/7210-babylonjs-9371-released/>
31. gamedev: <https://gamedev.net/news/7159-babylonjs-9370-released/>
32. socket: <https://socket.dev/npm/package/@babylonjs/react-native>
33. mycplus: <https://www.mycplus.com/game-development/game-engines/unity-game-engine/>
34. sekin: <https://sekin.in/game-engine-licensing-explained-2026-unity-fees-unreal-royalties-and-godots-mit-model/>
35. scaplet: <https://scaplet.com/software-pricing/unity>
36. github: <https://github.com/godotengine/godot/issues/110187>
37. hedrick: <https://hedrick.io/post/rive-animation-guide-2026>
38. saasoffers: <https://saasoffers.tech/offers/rive>
39. play.google.com: <https://play.google.com/store/apps/details?id=com.pishtech.fts&hl=en_AU>
40. apps.apple.com: <https://apps.apple.com/us/app/fly-tyers-bench/id6757624153>
41. play.google.com: <https://play.google.com/store/apps/details?id=app.fishbug.android&hl=en>
42. apps.apple.com: <https://apps.apple.com/mo/app/flybox-fly-tyers-best-friend/id6809549658?l=en-GB>
43. flytyersbench: <https://www.flytyersbench.app/>
44. github: <https://github.com/DaveyEke/react-native-webgpu>
45. dev: <https://dev.to/grzott/the-react-native-game-engine-gap-in-2026-rnge-skia-phaser-in-webview-expo-gl-55hp>
46. github: <https://github.com/jamsch/expo-speech-recognition>
47. github: <https://github.com/orielhaim/expo-speech>
48. reactnative: <https://reactnative.directory/package/@hzblj/expo-speech>
49. micdrop: <https://micdrop.dev/blog/web-speech-api>
50. textintoaudio: <https://textintoaudio.com/speech-recognition-browser-support>
51. textintoaudio: <https://textintoaudio.com/browser-support>
52. blog.addpipe.com: <https://blog.addpipe.com/a-deep-dive-into-the-web-speech-api/>
53. forasoft: <https://www.forasoft.com/blog/article/distribute-android-apps-beyond-google-play>
54. revenuecat: <https://www.revenuecat.com/docs/web/web-billing/web-sdk>
55. community.revenuecat.com: <https://community.revenuecat.com/third-party-integrations-53/add-airwallex-as-a-payment-provider-for-web-billing-7814>
56. revenuecat: <https://www.revenuecat.com/docs/tools/paywalls/creating-paywalls/web-purchase-button>
57. merchantofrecordfinder: <https://www.merchantofrecordfinder.com/blog/lemon-squeezy-shutting-down>
58. forasoft: <https://www.forasoft.com/blog/article/how-to-avoid-apple-pay-commission-204>
59. revenuecat: <https://www.revenuecat.com/blog/company/everything-we-announced-at-app-growth-annual-2026>
60. futigo: <https://futigo.io/insights/google-play-vs-app-store-fees-2026>
61. appcharge: <https://www.appcharge.com/blog/making-sense-of-google-payment-programs-ecl-billing-choice-level-up-and-the-global-model>
62. support.avantlink.com: <https://support.avantlink.com/hc/en-us/articles/204641015-AvantLink-Compliance-Overview>
63. duradero: <https://duradero.com/pages/affilate>
64. skatturinn: <https://www.skatturinn.is/fagadilar/akvardandi-bref/obeinir-skattar/akvardandi-bref-2-2025-english-version>
65. snap-ledger: <https://snap-ledger.ai/insights/iceland-sole-trader-freelancer>
66. euroref: <https://euroref.dev/is/vat>
67. support.avantlink.com: <https://support.avantlink.com/hc/en-us/articles/204796409-Affiliate-Commission-Payout-FAQ>
68. avantlink: <https://www.avantlink.com/avantlink-switches-new-affiliate-payment-solution-tipalti/>
69. affpaying: <https://www.affpaying.com/avantlink?filter=proofs>
70. flylab: <https://www.flylab.fish/affiliate>
71. avidmax: <https://www.avidmax.com/affiliate-program/>
72. atlasflyfishing: <https://www.atlasflyfishing.com/pages/affiliate-program>
73. sportfish: <https://www.sportfish.co.uk/become-an-affiliate>
74. orvis: <https://www.orvis.co.uk/intro.aspx?subject=217>
75. nichepursuits: <https://www.nichepursuits.com/fishing-affiliate-programs/>
76. flexoffers: <https://www.flexoffers.com/affiliate-programs/trident-fly-fishing-affiliate-program/>
77. affiliate-program.amazon.com: <https://affiliate-program.amazon.com/resource-center/receive-your-international-affiliate-earnings-in-your-local-bank?cid=cardsitestripe&ac-ms-src=cardsitestripe>
78. affiliate-program.amazon.com: <https://affiliate-program.amazon.com/help/node/topic/GGD9H76RMDDNEWAE>
79. affloc: <https://affloc.com/how-to-set-up-amazon-associates-for-uk-canada-and-germany/>
80. mypryme: <https://www.mypryme.com/blog/amazon-associates-from-nigeria>
81. getlasso: <https://getlasso.co/affiliate/trident-fly-fishing/>
82. getlasso: <https://getlasso.co/affiliate/orvis/>
83. onemorecupof-coffee: <https://onemorecupof-coffee.com/best-outdoor-gear-affiliate-programs/>
84. github: <https://github.com/AlexDumo/OpenMarch-timeline/issues/428>
85. docs.pmnd.rs: <https://r3f.docs.pmnd.rs/next/development/native-migration>
