import {
  armatureMesh,
  bareRadiusProfile,
  beadFrameAt,
  buildArmature,
  caughtUnder,
  cementAt,
  coilEndsAt,
  ENDS,
  floorOf,
  joined,
  pressedByTurns,
  pressedUnder,
  profileRadiusAt,
  ribAt,
  RIB_DONE,
  roomFor,
  samplePath,
  stackSteps,
  strandAt,
  threadsInHand,
  turnsWound,
  WING_DONE,
  wingCaseAt,
  wingLineAt,
  type ArmatureGeometry,
  type BodyTies,
  type CoilEndsPose,
  type Butts,
  type Cut,
  type FiberBundle,
  type RadiusProfile,
  type ShellResult,
  type StepOutcome,
  type ThreadEnd,
  type ThreadInHand,
  type ThreadWrapResult,
} from "@hnyta/geometry";
import type { MaterialLibrary } from "@hnyta/schema";
import type { LoadedPattern } from "../content";
import { timelineOf, turningParts, type Reveal, type Timeline } from "../play";
import type { SceneBody, SceneTies } from "./BodyMesh";
import { ALL_TURNS, coveringTurns, TIED_ON_MM, type Span } from "./covers";
import { stationAtX, type V3 } from "./framing";
import type { SceneLayer } from "./layers";
import { beadLook, longHex, lookOf, rampOf, shellLook, TOOL_LOOK, wireLook } from "./look";
import { ribPoseOf, tiePoseOf, whipPoseOf, wingPoseOf, type Pressing } from "./poses";
import type { SceneArmature } from "./Scene";
import type { SceneThread } from "./ThreadMesh";
import type { SceneCut, SceneTools } from "./ToolMesh";
import { shellClears, type BodyEnds } from "./windingFront";

/** What the scene draws for a pattern, and what became of each of its steps. */
export interface ScenePattern {
  readonly armature: SceneArmature;
  /** Every built step as it is drawn, in the order of the steps, and after them the tools, if any is needed, and the threads in hand. */
  readonly layers: readonly SceneLayer[];
  /** When each step goes on: one part for each that is built, in the same order. */
  readonly timeline: Timeline;
  /** The surface after the last step: what the view is framed by. */
  readonly surface: RadiusProfile;
  /** One outcome for each of the pattern's steps, in its order. */
  readonly steps: readonly StepOutcome[];
}

/** How far past a body's end what is behind it is looked at, in millimetres: further than the surface takes to fall from one of its samples to the next. */
const PAST_MM = 0.1;

/**
 * Where a body of wound fibers comes down at its two ends (windingFront.ts):
 * on what is just past them. Where that is lower than what the body is wound
 * on, the end goes as far past as it goes down. Where it is as high or higher,
 * or there is no armature past the end, the body stops where it is.
 */
export function bodyEnds(geometry: ArmatureGeometry, { geometry: { positions, ringCount, sides }, under }: Pick<ShellResult, "geometry" | "under">): BodyEnds {
  const { path, start_mm, length_mm } = geometry.tyingZone;
  const { count, s_mm } = samplePath(geometry.paths[path]!);
  const [first, last] = [positions[0]!, positions[3 * sides * (ringCount - 1)]!];
  const radiusAt = (x_mm: number): number => profileRadiusAt(under, stationAtX(x_mm, length_mm));
  const endAt = (x_mm: number, away: number) => {
    const past = x_mm + away * PAST_MM;
    // Past the tying zone the armature is bare.
    const beyond_mm = past >= 0 && past <= length_mm ? radiusAt(past) : start_mm + past >= 0 && start_mm + past <= s_mm[count - 1]! ? geometry.bareRadius_mm : Infinity;
    const radius_mm = Math.min(radiusAt(x_mm), beyond_mm);
    return { past_mm: away * (radiusAt(x_mm) - radius_mm), radius_mm };
  };
  const away = last < first ? 1 : -1;
  return [endAt(first, away), endAt(last, -away)];
}

/** How much of a body's last end the turns that tie it off press flat, in turns of the body: of its fibers, and of the shell under them. */
function flatsOf(geometry: ArmatureGeometry, { geometry: { positions, ringCount, sides }, over, under, totalTurns }: ShellResult, flat_mm: number): { readonly flat: number; readonly shellFlat: number } {
  const [first, last] = [positions[0]!, positions[3 * sides * (ringCount - 1)]!];
  const pitch_mm = Math.abs(last - first) / totalTurns;
  if (flat_mm === 0) return { flat: 0, shellFlat: 0 };
  const at = (surface: RadiusProfile, x_mm: number): number => profileRadiusAt(surface, stationAtX(x_mm, geometry.tyingZone.length_mm));
  // How thick the body is behind the turns, where they end and where it is rounded off to.
  const back = Math.sign(first - last);
  const [beside, round] = [last + back * flat_mm, last + back * (flat_mm + ENDS * pitch_mm)];
  const high_mm = Math.max(at(over, beside), at(over, round)) - at(under, beside);
  return { flat: flat_mm / pitch_mm, shellFlat: (flat_mm + shellClears(high_mm, pitch_mm)) / pitch_mm };
}

/** The step that changes what an earlier one laid down, as its layer takes it: a wing case that folds its fibers, a rib that winds its wire, or a whip finish that holds its legs. Nothing where there is none. */
function changedBy(steps: readonly StepOutcome[], step: number): { readonly changedBy?: readonly number[] } {
  const by = steps.findIndex(
    (outcome) => outcome.status === "built" && ((outcome.kind === "wing_case" && outcome.folds === step) || (outcome.kind === "rib" && outcome.takes === step) || (outcome.kind === "whip" && outcome.holds === step)),
  );
  return by < 0 ? {} : { changedBy: [by] };
}

/** How a rib or a wing case lays down the fibers of a body from how the body's own step left them. `finished` is how it leaves them, which the runner has made already. */
function pressingOf(outcome: Extract<StepOutcome, { kind: "rib" | "wing_case" }>, before: FiberBundle, finished: FiberBundle): Pressing {
  if (outcome.kind === "rib") {
    const { rib, off } = outcome;
    // The turns that tie it off press them once its wire has caught them, where they come over any of them or beside. On the nymph they lie clear of the abdomen.
    const caught = off && caughtUnder(rib, before, RIB_DONE);
    const turns = off && caught && pressedByTurns(off.wrap, caught, off.wrap.turns) !== caught ? off.wrap : undefined;
    const poseOf = (later: Reveal) => {
      const { take, wind } = ribPoseOf(later);
      return [take, wind, turns ? tiePoseOf(later) : 1];
    };
    return {
      poseOf,
      at: (take, wind, tie) => {
        if (take !== RIB_DONE.take || wind !== RIB_DONE.wind) return caughtUnder(rib, before, { take, wind });
        return turns && caught && tie < 1 ? pressedByTurns(turns, caught, tie * turns.turns) : finished;
      },
    };
  }
  const { wingCase } = outcome;
  // Its legs do not press them.
  const poseOf = (later: Reveal) => {
    const { fold, collar } = wingPoseOf(later);
    return [fold, collar];
  };
  return { poseOf, at: (fold, collar) => (fold === WING_DONE.fold && collar === WING_DONE.collar ? finished : pressedUnder(wingCase, before, { fold, collar, sweep: 0 })) };
}

/**
 * What lays down the fibers of a body, as the body's layer takes it, and how
 * each does. The first is the body's own step, where the body is tied off: its
 * turns press them before any later step does. Of two later ribs or wing cases
 * over one body it is the first: the runner makes the second's from the fibers
 * as the body's step left them too, so neither knows of the other (stack.ts). A
 * whip finish goes on from where the one before it here has left them.
 */
function pressedBy(steps: readonly StepOutcome[], step: number, { shell, wound, ties }: Extract<StepOutcome, { kind: "shell" }>): { readonly changedBy?: readonly number[]; readonly presses?: readonly Pressing[] } {
  /** The fibers as the last of them leaves them. */
  let now = shell.fibers;
  if (!now) return {};
  const by: number[] = [];
  const presses: Pressing[] = [];
  if (ties?.off && wound) {
    const [{ wrap }, tied] = [ties.off, now];
    by.push(step);
    presses.push({ poseOf: (own) => [tiePoseOf(own)], at: (tie) => (tie === 1 ? tied : pressedByTurns(wrap, wound, tie * wrap.turns)) });
  }
  /** Whether a rib or a wing case has them. */
  let taken = false;
  steps.forEach((outcome, index) => {
    if (outcome.status !== "built" || !("presses" in outcome)) return;
    const finished = outcome.presses.find((pressed) => pressed.step === step)?.fibers;
    if (!finished || !now) return;
    const before = now;
    if (outcome.kind === "whip") {
      const { whip } = outcome;
      const after = pressedByTurns(whip, before, whip.turns);
      presses.push({ poseOf: (later) => [whipPoseOf(later)], at: (wind) => (wind === 1 ? after : pressedByTurns(whip, before, wind * whip.turns)) });
      now = after;
    } else {
      if (taken) return;
      taken = true;
      presses.push(pressingOf(outcome, before, finished));
      now = finished;
    }
    by.push(index);
  });
  return by.length > 0 ? { changedBy: by, presses } : {};
}

type Built = Extract<StepOutcome, { status: "built" }>;

/**
 * The surface a built step left, for the next one to go on. For a coil of wire
 * it is the one inside the beads, so where a bead is it lacks the ball. That
 * does no harm here: a thread is seated against a bead and never lies on one.
 */
function overOf(outcome: Built): RadiusProfile {
  switch (outcome.kind) {
    case "thread":
    case "wire":
      return outcome.wrap.over;
    case "whip":
      return outcome.whip.over;
    case "cement":
      return outcome.cement.over;
    case "bead":
      return outcome.bead.over;
    case "tail":
      return outcome.tail.over;
    case "tie_in":
    case "wire_tie_in":
      return outcome.tieIn.over;
    case "shell":
      return outcome.shell.over;
    case "rib":
      return outcome.rib.over;
    case "wing_case":
      return outcome.wingCase.over;
    default:
      // A new kind of built step does not compile until it says what it leaves.
      return outcome satisfies never;
  }
}

/** How far past the two ends of what a thread holds a turn still goes over it, in millimetres. */
const BESIDE_END_MM = 0.02;

/**
 * The turns of a thread that X-ray sees through (covers.ts): those that go over
 * something tied on, and those over what the thread itself holds, which lies
 * between the two places `holds_mm` along the armature: the loose end it is
 * started over, or the fibers it ties in. The second go by where that lies and
 * not by how many turns hold it: in a thread wrap of two layers the second
 * comes back over it. `before` is the surface the thread was wound on.
 */
function threadCovers(geometry: ArmatureGeometry, before: RadiusProfile, wrap: Pick<ThreadWrapResult, "geometry" | "totalTurns">, holds_mm?: readonly [number, number]): readonly Span[] {
  const { bareRadius_mm, tyingZone } = geometry;
  const overWhatItHolds = (x_mm: number) => holds_mm !== undefined && x_mm > Math.min(...holds_mm) - BESIDE_END_MM && x_mm < Math.max(...holds_mm) + BESIDE_END_MM;
  const overSomething = (x_mm: number) => profileRadiusAt(before, stationAtX(x_mm, tyingZone.length_mm)) > bareRadius_mm + TIED_ON_MM;
  return coveringTurns(wrap.geometry, wrap.totalTurns, (x_mm) => overWhatItHolds(x_mm) || overSomething(x_mm));
}

/** Where the loose end lies that a thread is started over. It can lie either way along the armature: a thread may be wound toward the front. */
const endOf = ({ cord, leaves_mm }: ThreadEnd): readonly [number, number] => [cord.positions[0]!, leaves_mm[0]];

/**
 * What the tier's tools are for: every end that is cut in a move of its own, and
 * every drop of cement. Each generator says how its own end is cut (the geometry
 * package's cuts.ts). The scissors come where the timeline has them brought
 * ("snip"), so a loose end that is trimmed while turns go on has none.
 */
function toolsFor(steps: readonly StepOutcome[], hands: readonly ThreadInHand[], { parts }: Timeline): Pick<SceneTools, "cuts" | "drops"> {
  const ownCut = (outcome: Built): Cut | undefined => {
    switch (outcome.kind) {
      case "thread":
        return outcome.start?.cut;
      case "tail":
        return outcome.tail.butts?.cut;
      case "shell":
        return outcome.ties?.strand?.cut;
      case "wing_case":
        return outcome.wingCase.fromButts?.cut;
      default:
        return undefined;
    }
  };
  const cuts = steps.flatMap((outcome, step): readonly SceneCut[] => {
    const cut = outcome.status === "built" ? ownCut(outcome) : undefined;
    return cut ? [{ step, goes: "trim", cut }] : [];
  });
  const threads = hands.flatMap(({ cut, pieces }): readonly SceneCut[] => (cut ? [{ step: pieces[pieces.length - 1]!.step, goes: "cut", cut }] : []));
  const isBrought = ({ step }: SceneCut): boolean => parts.some((part) => part.step === step && part.stretches.some(({ move }) => move === "snip"));
  const drops = steps.flatMap((outcome, step) => (outcome.status === "built" && outcome.kind === "cement" ? [{ step, motion: outcome.cement.motion }] : []));
  return { cuts: [...cuts, ...threads].filter(isBrought), drops };
}

/**
 * Builds what the scene draws for a pattern: its armature, and its steps built
 * one on another. Throws if the geometry package refuses the armature. A step
 * it refuses is in `steps`, with the reason.
 */
export function scenePatternOf(entry: LoadedPattern, materials: MaterialLibrary): ScenePattern {
  const { model, size } = entry.pattern.armature;
  const geometry = buildArmature(entry.armature, size);
  const { steps, surface } = stackSteps(entry.pattern, geometry, materials);
  const layers: SceneLayer[] = [];
  /** The surface that the last built step left, or the bare armature. */
  let left = bareRadiusProfile(geometry);
  /** How far from the axis a surface is at a place along the armature. */
  const radiusOf = (surface: RadiusProfile) => (x_mm: number) => profileRadiusAt(surface, stationAtX(x_mm, geometry.tyingZone.length_mm));
  /** The thread that a step binds something with, for the step's layer. Undefined where its material is no thread, which no generator makes one of. */
  const threadOf = (key: string, step: number, wrap: Pick<ThreadWrapResult, "geometry" | "over" | "material">, covers: readonly Span[]): SceneThread | undefined => {
    const pinned = materials[wrap.material];
    return pinned?.kind === "thread" ? { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color, covers } : undefined;
  };
  /** What holds a body at its two ends, for the body's layer. `drawnAs` is how its fibers are coloured, and `before` the surface the step was built on. */
  const tiesOf = (key: string, step: number, { hold, off, strand }: BodyTies, shell: ShellResult, drawnAs: Omit<SceneBody["fibers"], "bundle">, before: RadiusProfile): SceneTies => {
    const { length_mm } = geometry.tyingZone;
    const bound = hold && threadOf(key, step, hold.wrap, threadCovers(geometry, before, hold.wrap, [hold.span.from * length_mm, hold.span.to * length_mm]));
    // The turns that tie it off go over the end of the body, so X-ray sees through all of them.
    const tiedOff = off && threadOf(key, step, off.wrap, ALL_TURNS);
    return {
      ...(hold && bound && { hold: { fibers: { ...drawnAs, bundle: { barbs: hold.fibers, barbules: roomFor(0, 0) } }, thread: bound, bindTurns: hold.bindTurns, turns: hold.wrap.totalTurns } }),
      ...(strand && { strand: { fibers: { ...drawnAs, bundle: strand.rest }, ...(strand.loop && bound && { loop: { ramp: [longHex(bound.color), longHex(bound.color)] as const, bundle: { barbs: strand.loop, barbules: roomFor(0, 0) } } }), stub: { ...drawnAs, bundle: { barbs: strand.stub, barbules: roomFor(0, 0) } }, at: (pose) => strandAt(strand, pose) } }),
      ...(off && tiedOff && { off: { thread: tiedOff, ...flatsOf(geometry, shell, off.flat_mm) } }),
    };
  };
  /** Adds fibers that are laid on and pinned with thread: a tail, or a bunch tied in for a wing case. `butts` are those a tail has in front of its turns. */
  const layBunch = (key: string, step: number, { fibers, held_mm, material: id, wrap, butts }: { readonly fibers: FiberBundle; readonly held_mm: V3; readonly material: string; readonly wrap: ThreadWrapResult; readonly butts?: Butts }, standsInFront?: true): void => {
    const [material, pinned] = [materials[id], materials[wrap.material]];
    if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") return;
    const thread = { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color, covers: ALL_TURNS } as const;
    layers.push({ kind: "tail", key, step, fibers: { bundle: fibers, ramp: rampOf(material) }, held_mm, thread, ...(butts && { buttsAt: butts.at }), ...(standsInFront && { standsInFront }), ...changedBy(steps, step) });
  };
  steps.forEach((outcome, step) => {
    if (outcome.status !== "built") return;
    const before = left;
    left = overOf(outcome);
    const key = `${entry.file}|${outcome.step.id}`;
    // Each generator refuses every other kind of material, so the kinds below always match; the checks keep the types honest.
    switch (outcome.kind) {
      case "thread": {
        const material = materials[outcome.wrap.material];
        const { wrap, start } = outcome;
        if (material?.kind !== "thread") break;
        layers.push({ kind: "thread", key, step, wrap: wrap.geometry, turns: wrap.totalTurns, radiusAt: radiusOf(wrap.over), color: material.color, covers: threadCovers(geometry, before, wrap, start && endOf(start)), ...(start && { start: { end: start, turns: wrap.totalTurns } }) });
        break;
      }
      case "whip": {
        const { whip } = outcome;
        const material = materials[whip.material];
        if (material?.kind === "thread") layers.push({ kind: "thread", key, step, wrap: whip.geometry, radiusAt: radiusOf(whip.over), color: material.color, covers: threadCovers(geometry, before, whip) });
        break;
      }
      case "cement": {
        const { cement } = outcome;
        const material = materials[cement.material];
        if (material?.kind === "cement") layers.push({ kind: "cement", key, step, cement, at: (pose) => cementAt(cement, pose), radiusAt: radiusOf(cement.over), finish: { darkens: material.darkens, roughness: material.roughness } });
        break;
      }
      case "bead": {
        const { bead } = outcome;
        const material = materials[bead.material];
        if (material?.kind !== "bead") break;
        const frameAt = (share: number) => beadFrameAt(geometry, bead, share);
        layers.push({ kind: "bead", key, step, mesh: bead.geometry.mesh, radius_mm: bead.geometry.od_mm / 2, frameAt, look: beadLook(material.pbr) });
        break;
      }
      case "wire": {
        const material = materials[outcome.wrap.material];
        if (material?.kind !== "wire") break;
        const { geometry: wrap, over } = outcome.wrap;
        const endsAt = (pose: CoilEndsPose) => coilEndsAt(wrap, material.diameter_mm / 2, pose);
        layers.push({ kind: "wire", key, step, wrap, push_mm: outcome.push_mm, radiusAt: radiusOf(over), endsAt, look: wireLook(material.pbr) });
        break;
      }
      case "tail":
        layBunch(key, step, outcome.tail);
        break;
      case "tie_in": {
        // One that is bound by its middle is laid on in one piece, so its two ends are drawn as one.
        const { fibers, butts, held_mm, material, wrap } = outcome.tieIn;
        layBunch(key, step, { fibers: butts ? joined(fibers, butts.fibers) : fibers, held_mm, material, wrap }, butts && true);
        break;
      }
      case "shell": {
        const { shell, core, wound, ties } = outcome;
        const material = materials[shell.material];
        if (material?.kind !== "fiber_bundle" && material?.kind !== "herl") break;
        const plain = { key, step, shell: shell.geometry, radiusAt: radiusOf(shell.over), level: shell.level } as const;
        // A shell whose fibers are not built yet is all there is to see of it.
        const { fibers } = shell;
        if (!fibers) {
          layers.push({ ...plain, kind: "shell", look: shellLook(rampOf(material)) });
          break;
        }
        const drawnAs = { ramp: rampOf(material), ...(material.kind === "herl" && { iridescence: material.iridescence }) };
        layers.push({
          ...plain,
          kind: "body",
          fibers: { ...drawnAs, bundle: wound ?? fibers },
          turns: shell.totalTurns,
          ...(shell.band.pace && { pace: shell.band.pace }),
          sense: shell.sense,
          underAt: radiusOf(shell.under),
          coreAt: radiusOf(core),
          ends: bodyEnds(geometry, shell),
          ...(ties && { ties: tiesOf(key, step, ties, shell, drawnAs, before) }),
          ...pressedBy(steps, step, outcome),
        });
        break;
      }
      case "wire_tie_in": {
        const { geometry: wire, leavesAt, material: id, wrap, held_mm } = outcome.tieIn;
        const [material, pinned] = [materials[id], materials[wrap.material]];
        if (material?.kind !== "wire" || pinned?.kind !== "thread") break;
        const thread = { kind: "thread", key, step, wrap: wrap.geometry, radiusAt: radiusOf(wrap.over), color: pinned.color, covers: ALL_TURNS } as const;
        layers.push({ kind: "tied_wire", key, step, wire, leavesAt, look: wireLook(material.pbr), held_mm, thread, ...changedBy(steps, step) });
        break;
      }
      case "rib": {
        const { rib, off } = outcome;
        const material = materials[rib.material];
        if (material?.kind !== "wire") break;
        // The winding starts where the wire is on its helix.
        const liesTo = (wound: number) => turnsWound(rib.motion, wound) / rib.totalTurns;
        const thread = off && threadOf(key, step, off.wrap, ALL_TURNS);
        layers.push({ kind: "rib", key, step, wire: rib.geometry, at: (pose) => ribAt(rib, pose), liesTo, radiusAt: radiusOf(rib.over), look: wireLook(material.pbr), ...(thread && { thread }) });
        break;
      }
      case "wing_case": {
        const { wingCase } = outcome;
        const material = materials[wingCase.material];
        const pinned = materials[wingCase.wrap.material];
        if (material?.kind !== "fiber_bundle" || pinned?.kind !== "thread") break;
        const { length_mm } = geometry.tyingZone;
        const ramp = rampOf(material);
        const holding = changedBy(steps, step);
        const holder = steps[holding.changedBy?.[0] ?? -1];
        const floorAt = radiusOf(floorOf(steps.slice(0, step), wingCase.motion.under));
        const drawn = (wrap: SceneThread["wrap"]): SceneThread => ({ kind: "thread", key, step, wrap, radiusAt: radiusOf(wingCase.over), color: pinned.color, covers: ALL_TURNS, floorAt });
        const whip = holder?.status === "built" && holder.kind === "whip" ? holder.whip : undefined;
        layers.push({
          kind: "wing_case",
          key,
          step,
          fibers: { bundle: wingCase.fibers, ramp },
          spare: { bundle: wingCase.spare, ramp },
          at: (pose, held = 0) => wingCaseAt(wingCase, pose, whip && { by: whip, wound: held * whip.turns }),
          lineAt: (pose) => wingLineAt(wingCase, pose),
          ...holding,
          thread: drawn(wingCase.wrap.geometry),
          ...(wingCase.fromButts && { secure: drawn(wingCase.fromButts.secure.geometry) }),
          span_mm: [wingCase.span.from * length_mm, wingCase.span.to * length_mm],
          around: Math.max(...wingCase.motion.around.map(Math.abs)),
        });
        break;
      }
      default:
        // A new kind of built step does not compile until the scene draws it.
        outcome satisfies never;
    }
  });
  // The tools, and the threads in hand, over all that is tied on. Each thread belongs to the step that starts it, and is told of every later one that winds it, and of the one that starts the next.
  const hands = threadsInHand(steps, geometry, materials);
  const timeline = timelineOf(steps, hands);
  const { cuts, drops } = toolsFor(steps, hands, timeline);
  const turning = turningParts(timeline);
  const inOrder = (of: readonly number[]): readonly number[] => [...new Set(of)].sort((a, b) => a - b);
  // What a thread goes by, and so its bobbin: the fly is turned in the steps it hangs in.
  const goesBy = ({ pieces, until }: ThreadInHand): readonly number[] => [...pieces.map(({ step }) => step), ...(until === undefined ? [] : [until]), ...turning.map(({ step }) => step).filter((step) => step > pieces[0]!.step)];
  const threads = hands.flatMap((hand) => {
    const material = materials[hand.material];
    return material?.kind === "thread" ? [{ hand, turning, color: material.color }] : [];
  });
  const [first, ...others] = inOrder([...[...cuts, ...drops].map(({ step }) => step), ...hands.flatMap(goesBy)]);
  if (first !== undefined) layers.push({ kind: "tools", key: `${entry.file}|tools`, step: first, changedBy: others, look: TOOL_LOOK, cuts, drops, threads, middle_mm: geometry.tyingZone.length_mm / 2 });
  threads.forEach(({ hand, color }, n) => {
    const [first, ...others] = inOrder(goesBy(hand));
    const ways = others.flatMap((step) => {
      const outcome = steps[step]!;
      return outcome.status === "built" && "ahead" in outcome && outcome.ahead ? [{ step, wrap: outcome.ahead.geometry, radiusAt: radiusOf(outcome.ahead.over) }] : [];
    });
    layers.push({ kind: "hand", key: `${entry.file}|hand ${n + 1}`, step: first!, changedBy: others, hand, turning, ways, color });
  });
  return {
    armature: {
      key: `${entry.file}|${model}|${size}`,
      mesh: armatureMesh(geometry),
      look: lookOf(entry.armature),
      tyingLength_mm: geometry.tyingZone.length_mm,
      bareRadius_mm: geometry.bareRadius_mm,
    },
    layers,
    timeline,
    surface,
    steps,
  };
}
