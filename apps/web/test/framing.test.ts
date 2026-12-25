import { armatureMesh, bareRadiusProfile, beadFrameAt, buildArmature, cementAt, profileRadiusAt, ribAt, stackSteps, wingCaseAt, wingLineAt, type FiberBundle, type Frame, type WingCaseResult, type WingPose } from "@hnyta/geometry";
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { fromTips } from "../../../packages/geometry/test/fromTips";
import { liftEnds, partTips, turnedIn } from "../src/play";
import {
  approach,
  boundsOf,
  boxOfBoth,
  cameraLimits,
  centerOf,
  CLOSEST_ZOOM_RADII,
  CLOSEST_ZOOM_RING_THICKNESSES,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_PX,
  fitDistance,
  FIT_MARGIN,
  focusDistance,
  focusRing,
  focusRingClearance_mm,
  focusRingReach_mm,
  focusSpan_mm,
  framedBox,
  PASSING_SMALLER,
  halfFov,
  isDoubleTap,
  isInPicture,
  isTap,
  MOST_SMALLER,
  MOVE_TAU_MS,
  seenBox,
  SIDE_VIEW,
  stationAtX,
  stationPoint,
  stationUnderTap,
  surfaceReach,
  SWING_MARGIN,
  turnedPlaces,
  TAP_SLOP_PX,
  UPRIGHT_ASPECT,
  viewBox,
  wayBox,
  wholeBox,
  withinLimits,
  type Box,
  type V3,
} from "../src/scene/framing";
import { finishedReach, mostBeside, ringSurface } from "../src/scene/reach";
import { makeRing } from "../src/scene/ring";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { sceneBox, wingWay } from "../src/scene/sceneBox";
import { endAt } from "../src/scene/threadEnd";
import { stationsOf } from "../src/steps";

const FOV = 35;
const ASPECTS = [0.45, 0.6, 1, 16 / 9, 3.9];
/** The 3D view of a Pixel 7 held upright: 412 by 477 CSS pixels. */
const PHONE_UPRIGHT = 412 / 477;
/** The 3D view of a Pixel 7 held on its side: 839 by 252 CSS pixels. */
const PHONE_ON_ITS_SIDE = 839 / 252;

/**
 * Projects points with three.js's own camera, not with the code under test:
 * a camera at `eye` looking at `target` with +Y up. Returns normalized device
 * coordinates, which run from -1 to 1 across the visible screen.
 */
function projector(eye: V3, target: V3, aspect: number, up: V3 = [0, 1, 0]) {
  const camera = new PerspectiveCamera(FOV, aspect, 0.001, 10_000);
  camera.position.set(...eye);
  camera.up.set(...up);
  camera.lookAt(new Vector3(...target));
  camera.updateMatrixWorld();
  return (p: V3): [number, number] => {
    const v = new Vector3(...p).project(camera);
    return [v.x, v.y];
  };
}

function corners(box: Box): V3[] {
  return Array.from({ length: 8 }, (_, i): V3 => [
    i & 1 ? box.max[0] : box.min[0],
    i & 2 ? box.max[1] : box.min[1],
    i & 4 ? box.max[2] : box.min[2],
  ]);
}

const sideEye = (target: V3, distance: number): V3 => [target[0], target[1], target[2] - distance];

const library = ArmatureLibraryFile.parse(armaturesJson).armatures;
const LIBRARY = Object.entries(library).flatMap(([id, armature]) =>
  Object.keys(armature.sizes).map((size) => {
    const geometry = buildArmature(armature, size);
    return {
      name: `${id} ${size}`,
      kind: armature.kind,
      hex: geometry.crossSection === "hex",
      box: boundsOf(armatureMesh(geometry).positions),
      L: geometry.tyingZone.length_mm,
      r: geometry.bareRadius_mm,
      reach: surfaceReach(bareRadiusProfile(geometry)),
    };
  }),
);

const hookLike: Box = { min: [-1.8, -4.6, -0.3], max: [13.2, 0.9, 0.3] };

const materials = MaterialLibraryFile.parse(materialsJson).materials;

/** Where a point of a bead's own mesh is drawn: carried to the bead's seat by the seat's frame. */
function seated(frame: Frame, x: number, y: number, z: number): V3 {
  const at = (k: 0 | 1 | 2) => frame.position[k] + x * frame.tangent[k] + y * frame.normal[k] + z * frame.binormal[k];
  return [at(0), at(1), at(2)];
}

/** A library pattern as the app builds it: its armature, its steps built one on another, and every point of what they build. With `through`, only its steps as far as that one, counted from 1. */
function flyOf(json: unknown, through = Infinity) {
  const pattern = Pattern.parse(json);
  const geometry = buildArmature(library[pattern.armature.model]!, pattern.armature.size);
  const stack = stackSteps({ seed: pattern.seed, steps: pattern.steps.slice(0, through) }, geometry, materials);
  const drawn: V3[] = [];
  const beads = [];
  const coils = [];
  const wings: WingCaseResult[] = [];
  /** Every point of the fibers and their barbules, which stand out past what the surface says, and where a tail's are held before they are laid on, and those of a bunch that a wing case is folded from. */
  const fibers: V3[] = [];
  const held: V3[] = [];
  const passing: V3[] = [];
  /** Every point of the tips of a bunch that is bound by its middle, which stand in front of its turns until a wing case makes legs of them. */
  const standing: V3[] = [];
  const free: V3[] = [];
  /** Every point of a drop of head cement, held out from the thread, on its way to it, and sinking. */
  const drops: V3[] = [];
  const pointsOf = ({ barbs, barbules }: FiberBundle): V3[] => [barbs, barbules].flatMap(({ positions, pointCount }) => Array.from({ length: pointCount }, (_, p): V3 => [positions[3 * p]!, positions[3 * p + 1]!, positions[3 * p + 2]!]));
  for (const outcome of stack.steps) {
    if (outcome.status !== "built") continue;
    const points: V3[] = [];
    switch (outcome.kind) {
      // A thread and a coil of wire are built in the armature's own coordinates.
      case "thread":
      case "wire": {
        const at = outcome.wrap.geometry.positions;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        if (outcome.kind === "wire") coils.push({ ...outcome.wrap, points });
        break;
      }
      case "bead": {
        const at = outcome.bead.geometry.mesh.positions;
        for (let i = 0; i < at.length; i += 3) points.push(seated(outcome.bead.seat.frame, at[i]!, at[i + 1]!, at[i + 2]!));
        beads.push({ ...outcome.bead, points, centre: outcome.bead.seat.frame.position, R: outcome.bead.geometry.od_mm / 2 });
        break;
      }
      // So are the fibers of a tail, or of a bunch that is tied in, and the turns that pin them.
      case "tail":
      case "tie_in": {
        const { wrap, held_mm, fibers: laid } = outcome.kind === "tail" ? outcome.tail : outcome.tieIn;
        const butts = outcome.kind === "tie_in" && outcome.tieIn.butts;
        if (butts) standing.push(...pointsOf(laid));
        const at = wrap.geometry.positions;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        const [x, y, z] = held_mm;
        const tail = [laid, ...(butts ? [butts.fibers] : [])].flatMap(pointsOf);
        const over = tail.map((p): V3 => [p[0] + x, p[1] + y, p[2] + z]);
        // On the finished fly a bunch that is folded over is where its wing case has it.
        if (stack.steps.some((other) => other.status === "built" && other.kind === "wing_case" && stack.steps[other.folds] === outcome)) passing.push(...over);
        else {
          fibers.push(...tail);
          held.push(...over);
        }
        break;
      }
      // A body shell is built in the armature's own coordinates too.
      case "shell": {
        const at = outcome.shell.geometry.positions;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        if (outcome.shell.fibers) fibers.push(...pointsOf(outcome.shell.fibers));
        break;
      }
      // The tag of a wire that is tied in and the turns that bind it are on the fly, and so is a rib. The wire's free end is looked at
      // on its own, from where the wire is held until it is wound to the end.
      case "wire_tie_in": {
        const { geometry: wire, wrap, leavesAt, held_mm: [x, y, z] } = outcome.tieIn;
        for (const at of [wire.positions.subarray(0, 3 * wire.sides * (leavesAt + 1)), wrap.geometry.positions]) for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        for (let i = 0; i < wire.positions.length; i += 3) for (const share of [0, 1]) free.push([wire.positions[i]! + share * x, wire.positions[i + 1]! + share * y, wire.positions[i + 2]! + share * z]);
        break;
      }
      case "rib": {
        const { positions: at } = outcome.rib.geometry;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        for (const pose of [...Array.from({ length: 13 }, (_, k) => ({ take: k / 12, wind: 0 })), ...Array.from({ length: 49 }, (_, k) => ({ take: 1, wind: k / 48 }))]) {
          const { positions: posed } = ribAt(outcome.rib, pose);
          for (let i = 0; i < posed.length; i += 3) free.push([posed[i]!, posed[i + 1]!, posed[i + 2]!]);
        }
        break;
      }
      // A wing case and its legs are looked at on their own, in every pose. Its turns are thread like any other.
      case "wing_case": {
        const at = outcome.wingCase.wrap.geometry.positions;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        wings.push(outcome.wingCase);
        break;
      }
      // The turns of a whip finish are thread like any other.
      case "whip": {
        const at = outcome.whip.geometry.positions;
        for (let i = 0; i < at.length; i += 3) points.push([at[i]!, at[i + 1]!, at[i + 2]!]);
        break;
      }
      // The film of a head cement is on the fly. The drop it comes from is looked at on its own.
      case "cement": {
        const { cement } = outcome;
        for (let i = 0; i < 3 * cement.filmVertexCount; i += 3) points.push([cement.coat.positions[i]!, cement.coat.positions[i + 1]!, cement.coat.positions[i + 2]!]);
        for (const pose of [...[0, 0.25, 0.5, 0.75, 1].map((touch) => ({ touch, spread: 0 })), ...[0.1, 0.2, 0.3, 0.4].map((spread) => ({ touch: 1, spread }))]) {
          const { positions: posed } = cementAt(cement, pose);
          for (let i = 3 * cement.filmVertexCount; i < posed.length; i += 3) drops.push([posed[i]!, posed[i + 1]!, posed[i + 2]!]);
        }
        break;
      }
      default:
        // A new kind of built step does not compile until these tests place it.
        outcome satisfies never;
    }
    drawn.push(...points);
  }
  const bare = boundsOf(armatureMesh(geometry).positions);
  const reach = surfaceReach(stack.surface);
  const L = geometry.tyingZone.length_mm;
  const boxOf = (points: readonly V3[]): Box => boundsOf(Float64Array.from(points.flat()));
  const wound = wholeBox(bare, L, reach);
  const box = fibers.length > 0 ? boxOfBoth(wound, boxOf(fibers)) : wound;
  // Every way onto the armature, a bead's and a tail's, and what the app's own view is made for: the fly with those ways, or the fly alone, and with room for what swings past.
  const ways = [...beads.map((bead) => wayBox((share) => beadFrameAt(geometry, bead, share).position, bead.R)), ...(held.length > 0 ? [boxOf(held)] : [])];
  const scene = scenePatternOf({ ok: true, file: pattern.id, pattern: { ...pattern, steps: pattern.steps.slice(0, through) }, armature: library[pattern.armature.model]!, warnings: [] }, materials);
  const framed = sceneBox(scene.armature, scene.layers, surfaceReach(scene.surface), FOV);
  const viewAt = (aspect: number): Box => viewBox(framed, FOV, aspect);
  return { name: pattern.id, geometry, L, r: geometry.bareRadius_mm, surface: stack.surface, reach, bare, wound, box, ways, framed, viewAt, drawn, beads, coils, wings, pointsOf, fibers, held, passing, standing, free, drops, layers: scene.layers };
}

const NYMPH = flyOf(nymphJson);
/** The nymph as its wing case was once folded from the tips of a bunch tied in behind the thorax (fromTips.ts), which is how a bunch with no buttLength is folded still. */
const FROM_TIPS = flyOf(fromTips(nymphJson));
/**
 * A fly that ends at its thread: the nymph's first three steps and no more, its bead, its lead and its thread, which goes all
 * the way to the bend here so that it covers the shank behind the lead. What the camera
 * does at a thread or a coil that no body covers is seen here. It is not a moment in the nymph's play: the app frames a fly by
 * its last step's surface and all its fibers from the start, so on screen the nymph's body and tail set the camera's distances
 * before any of them is on.
 */
const TO_BEND = nymphJson.steps.map((step) => (step.op === "thread_wrap" ? { ...step, params: { ...step.params, to: 1 } } : step)) as typeof nymphJson.steps;
const THREADED = flyOf({ ...nymphJson, steps: TO_BEND }, 3);
const FRANCES = flyOf(francesJson);
const BEAD = NYMPH.beads[0]!;
const LEAD = NYMPH.coils[0]!;

describe("halfFov", () => {
  it("matches worked values", () => {
    const square = halfFov(90, 1);
    expect(square.vertical).toBeCloseTo(Math.PI / 4, 14);
    expect(square.horizontal).toBeCloseTo(Math.PI / 4, 14);
    const wide = halfFov(60, 2);
    expect(wide.vertical).toBeCloseTo(Math.PI / 6, 14);
    expect(wide.horizontal).toBeCloseTo(Math.atan(2 * Math.tan(Math.PI / 6)), 14);
  });

  it("refuses a field of view or aspect that cannot exist", () => {
    expect(() => halfFov(0, 1)).toThrow(/field of view/);
    expect(() => halfFov(180, 1)).toThrow(/field of view/);
    expect(() => halfFov(35, 0)).toThrow(/aspect/);
  });
});

describe("boundsOf and centerOf", () => {
  it("finds the box around packed positions", () => {
    const box = boundsOf(new Float32Array([1, 2, 3, -1, 5, 0, 0, 0, -2]));
    expect(box).toEqual({ min: [-1, 0, -2], max: [1, 5, 3] });
    expect(centerOf(box)).toEqual([0, 2.5, 0.5]);
  });

  it("refuses positions that are not whole triples", () => {
    expect(() => boundsOf(new Float32Array([1, 2]))).toThrow(/triples/);
    expect(() => boundsOf(new Float32Array([1, 2, 3, 4]))).toThrow(/triples/);
  });
});

describe("fitDistance", () => {
  const cases = [{ name: "a hook-sized box", box: hookLike }, ...LIBRARY.map((a) => ({ name: a.name, box: a.box }))];
  for (const { name, box } of cases) {
    it(`fits ${name} on screen with the margin, tightly, at every aspect`, () => {
      for (const aspect of ASPECTS) {
        const c = centerOf(box);
        const project = projector(sideEye(c, fitDistance(box, SIDE_VIEW, FOV, aspect)), c, aspect);
        let widest = 0;
        for (const corner of corners(box)) {
          const [x, y] = project(corner);
          expect(Math.abs(x), `aspect ${aspect}`).toBeLessThanOrEqual(1 / FIT_MARGIN + 1e-9);
          expect(Math.abs(y), `aspect ${aspect}`).toBeLessThanOrEqual(1 / FIT_MARGIN + 1e-9);
          widest = Math.max(widest, Math.abs(x), Math.abs(y));
        }
        expect(widest, `aspect ${aspect}`).toBeCloseTo(1 / FIT_MARGIN, 6);
      }
    });
  }

  it("backs off further on a portrait screen than on a landscape one", () => {
    expect(fitDistance(hookLike, SIDE_VIEW, FOV, 0.5)).toBeGreaterThan(fitDistance(hookLike, SIDE_VIEW, FOV, 2));
  });
});

describe("the side view", () => {
  it("puts the eye (front, -X) on the right, the rear on the left and +Y up, from the tier's seat at -Z", () => {
    const project = projector([5, 0, -40], [5, 0, 0], 1);
    expect(project([0, 0, 0])[0]).toBeGreaterThan(project([10, 0, 0])[0]);
    expect(project([5, 1, 0])[1]).toBeGreaterThan(0);
    // The basis the fit uses agrees with three.js's camera.
    const ahead = project([5 + SIDE_VIEW.right[0], SIDE_VIEW.right[1], SIDE_VIEW.right[2]]);
    expect(ahead[0]).toBeGreaterThan(0);
  });
});

describe("stations", () => {
  it("maps x to a station along the tying zone, clamped to 0..1", () => {
    expect(stationAtX(0, 11.5)).toBe(0);
    expect(stationAtX(5.75, 11.5)).toBe(0.5);
    expect(stationAtX(11.5, 11.5)).toBe(1);
    expect(stationAtX(-1.2, 11.5)).toBe(0);
    expect(stationAtX(14, 11.5)).toBe(1);
  });

  it("refuses a tying length that is not positive", () => {
    expect(() => stationAtX(1, 0)).toThrow(/tying length/);
  });

  it("puts a station on the axis at station times tying length", () => {
    expect(stationPoint(0.25, 10)).toEqual([2.5, 0, 0]);
  });
});

describe("the focus ring", () => {
  it("hugs a thick armature and stands clear of a thin wire", () => {
    const wire = focusRing(0.24);
    expect(wire.radius_mm).toBeCloseTo(0.24 + 0.12, 12);
    expect(wire.thickness_mm).toBeCloseTo(0.0168, 12);
    const thin = focusRing(0.1);
    expect(thin.radius_mm).toBeCloseTo(0.17, 12);
    expect(thin.thickness_mm).toBe(0.012);
    const tube = focusRing(1.5);
    expect(tube.radius_mm).toBeCloseTo(1.62, 12);
    expect(tube.thickness_mm).toBe(0.06);
    expect(focusRingReach_mm(1.5)).toBeCloseTo(1.68, 12);
  });

  it("refuses a surface radius that is not positive", () => {
    expect(() => focusRing(0)).toThrow(/surface's radius must be positive/);
    expect(() => focusRing(Number.NaN)).toThrow(/surface's radius must be positive/);
  });
});

describe("focus", () => {
  it("spans a third of the tying zone, or at least two and a half radii", () => {
    expect(focusSpan_mm(11.5, 0.24)).toBeCloseTo(11.5 / 3, 12);
    expect(focusSpan_mm(6, 1.5)).toBe(3.75);
  });

  /** Points all over the ring's surface: a torus round the x axis at the station. */
  const ringPoints = (s: V3, r: number): V3[] => {
    const { radius_mm: rho, thickness_mm: t } = focusRing(r);
    const points: V3[] = [];
    for (let i = 0; i < 72; i++) {
      for (let j = 0; j < 8; j++) {
        const a = (i * Math.PI) / 36;
        const b = (j * Math.PI) / 4;
        const out = rho + t * Math.cos(b);
        points.push([s[0] + t * Math.sin(b), s[1] + out * Math.cos(a), s[2] + out * Math.sin(a)]);
      }
    }
    return points;
  };
  // Looking from the tier's seat, from above, from the front, and at a slant (unit directions from the station to the camera).
  const DIRECTIONS: { name: string; dir: V3; up: V3 }[] = [
    { name: "side", dir: [0, 0, -1], up: [0, 1, 0] },
    { name: "top", dir: [0, 1, 0], up: [0, 0, 1] },
    { name: "front", dir: [-1, 0, 0], up: [0, 1, 0] },
    { name: "slant", dir: [-0.5, 0.5, -Math.SQRT1_2], up: [0, 1, 0] },
  ];

  for (const a of LIBRARY) {
    it(`on ${a.name}, keeps the whole ring in view from every side, and zooms in on hooks`, () => {
      for (const aspect of ASPECTS) {
        const fit = fitDistance(a.box, SIDE_VIEW, FOV, aspect);
        const d = focusDistance(a.box, a.L, a.r, FOV, aspect);
        if (a.kind === "hook") expect(d, `aspect ${aspect}`).toBeLessThan(fit * 0.75);
        // Past the whole fit only as far as the ring needs, which is a little on a short, thick tube.
        expect(d, `aspect ${aspect}`).toBeLessThanOrEqual(fit * 1.05);
        for (const station of [0, 0.5, 1]) {
          const s = stationPoint(station, a.L);
          for (const { name, dir, up } of DIRECTIONS) {
            const project = projector([s[0] + dir[0] * d, s[1] + dir[1] * d, s[2] + dir[2] * d], s, aspect, up);
            for (const p of ringPoints(s, a.r)) {
              const [x, y] = project(p);
              expect(Math.max(Math.abs(x), Math.abs(y)), `${name}, aspect ${aspect}, station ${station}`).toBeLessThanOrEqual(1);
            }
          }
        }
        // When the span sets the distance, it fits across the screen in side view.
        const half = focusSpan_mm(a.L, a.r) / 2;
        const spanOnly = (half * FIT_MARGIN) / Math.tan(halfFov(FOV, aspect).horizontal) + a.r;
        if (Math.abs(d - spanOnly) < 1e-9) {
          const s = stationPoint(0.5, a.L);
          const project = projector(sideEye(s, d), s, aspect);
          expect(Math.abs(project([s[0] + half, 0, 0])[0])).toBeLessThanOrEqual(1);
        }
      }
    });
  }

  it("on a short, thick tube in a very wide window, stands back only as far as the ring needs", () => {
    const tube = LIBRARY.find((a) => a.name === "tube_tungsten_hex 6mm");
    expect(tube, "the 6 mm hex tube in the library").toBeDefined();
    const { box, L, r } = tube!;
    const aspect = 3.9;
    const reach = focusRingReach_mm(r);
    const tan = Math.tan(halfFov(FOV, aspect).vertical);
    const ringNeeds = reach * Math.sqrt(1 + (FIT_MARGIN / tan) ** 2);
    const fit = fitDistance(box, SIDE_VIEW, FOV, aspect);
    expect(ringNeeds).toBeGreaterThan(fit);
    expect(focusDistance(box, L, r, FOV, aspect)).toBeCloseTo(ringNeeds, 9);
  });
});

describe("whether a step is in the picture", () => {
  /** Where three.js's own camera has a place, in depth too, looking square on to a station from so far. */
  const seenFrom = (target: V3, distance: number, aspect: number, dir: V3 = [0, 0, -1]) => {
    const camera = new PerspectiveCamera(FOV, aspect, 0.01, 1000);
    camera.position.set(target[0] + dir[0] * distance, target[1] + dir[1] * distance, target[2] + dir[2] * distance);
    camera.lookAt(new Vector3(...target));
    camera.updateMatrixWorld();
    return (place: V3): V3 => new Vector3(...place).project(camera).toArray();
  };
  const steps = Pattern.parse(nymphJson).steps;
  const DRAWN = [0, 1, 2, 3, 5, 7, 8, 9, 10, 12];
  /** The nymph's drawn steps that are in the picture with a station focused, on a phone held upright. */
  const inFocus = (station: number) => {
    const distance = focusDistance(NYMPH.viewAt(UPRIGHT_ASPECT), NYMPH.L, finishedReach(NYMPH.surface, station, NYMPH.L), FOV, UPRIGHT_ASPECT);
    return DRAWN.filter((i) => isInPicture(stationsOf(steps[i]!, steps), NYMPH.L, seenFrom(stationPoint(station, NYMPH.L), distance, UPRIGHT_ASPECT)));
  };

  it("with a station focused, is so for the steps tied near it and for no other", () => {
    // Focused near the front, the thread, the tail and the body behind it are out of sight. The wing case's bunch is bound almost to the bead.
    expect(inFocus(0.1)).toEqual([0, 1, 7, 8, 9, 10, 12]);
    // A little behind the bead the front end of the abdomen comes into the picture, on the rear of the lead.
    expect(inFocus(0.25)).toEqual([1, 5, 7, 8, 9, 10, 12]);
    // In the middle, the bead in front and the tail at the bend.
    expect(inFocus(0.5)).toEqual([1, 2, 3, 5, 7, 8, 9, 10]);
    expect(inFocus(1)).toEqual([3, 5]);
  });

  it("in the whole-fly view, is so for every step, in every window", () => {
    for (const aspect of ASPECTS) {
      const box = NYMPH.viewAt(aspect);
      const project = seenFrom(centerOf(box), fitDistance(box, SIDE_VIEW, FOV, aspect), aspect);
      for (const step of steps) expect(isInPicture(stationsOf(step, steps), NYMPH.L, project), `aspect ${aspect}, ${step.id}`).toBe(true);
    }
  });

  it("is not so for what lies behind the camera, nor above or below the picture", () => {
    const [front, rear] = [stationPoint(0, 10), stationPoint(1, 10)];
    // Looking rearward along the axis from its middle, and forward.
    expect(isInPicture([0, 0.4], 10, seenFrom(rear, 5, 1.6, [-1, 0, 0]))).toBe(false);
    expect(isInPicture([0, 0.4], 10, seenFrom(front, 5, 1.6, [1, 0, 0]))).toBe(true);
    expect(isInPicture([0, 1], 10, seenFrom([5, 9, 0], 10, 1.6))).toBe(false);
  });

  it("misses no stretch that crosses the picture, however near the camera comes: it always shows more of the axis than lies between two places looked at", () => {
    for (const a of LIBRARY) {
      for (const aspect of ASPECTS) {
        const { minDistance } = cameraLimits(a.box, a.r, a.reach.largest_mm, null, FOV, aspect);
        for (let i = 0; i <= 200; i++) expect(isInPicture([0, 1], a.L, seenFrom(stationPoint(i / 200, a.L), minDistance, aspect)), `${a.name}, aspect ${aspect}, station ${i / 200}`).toBe(true);
      }
    }
  });
});

describe("a surface's reach", () => {
  const HEX_FLAT = Math.sqrt(3) / 2;

  it("is its radius both ways where it is round, and only to its flats up and down where it is hexagonal", () => {
    const round = { radii_mm: [0.24, 0.24], cornerRadii_mm: [0.24, 0.24] };
    expect(surfaceReach(round)).toEqual({ largest_mm: 0.24, upDown_mm: 0.24 });
    const hex = { radii_mm: [1.5, 1.5], cornerRadii_mm: [0, 0] };
    expect(surfaceReach(hex).largest_mm).toBe(1.5);
    expect(surfaceReach(hex).upDown_mm).toBeCloseTo(1.5 * HEX_FLAT, 12);
    // A layer of thread 0.03 mm thick on that tube: its corners rounded by its thickness.
    const threaded = { radii_mm: [1.53, 1.53], cornerRadii_mm: [0.03, 0.03] };
    expect(surfaceReach(threaded).largest_mm).toBe(1.53);
    expect(surfaceReach(threaded).upDown_mm).toBeCloseTo(1.5 * HEX_FLAT + 0.03, 12);
  });

  it("takes each from wherever along the zone it is largest", () => {
    // A hex tube with a round bead on its middle, thinner across its flats than the tube is across its corners.
    const beadOnHex = { radii_mm: [1.5, 1.4, 1.5], cornerRadii_mm: [0, 1.4, 0] };
    expect(surfaceReach(beadOnHex)).toEqual({ largest_mm: 1.5, upDown_mm: 1.4 });
    const bump = { radii_mm: [0.24, 1.2, 1.5, 0.24], cornerRadii_mm: [0.24, 1.2, 1.5, 0.24] };
    expect(surfaceReach(bump)).toEqual({ largest_mm: 1.5, upDown_mm: 1.5 });
  });

  it("reads typed arrays, as the geometry package's profiles are", () => {
    expect(surfaceReach({ radii_mm: Float64Array.of(1, 2), cornerRadii_mm: Float64Array.of(1, 2) })).toEqual({ largest_mm: 2, upDown_mm: 2 });
  });

  it("refuses a surface with no samples, or with more radii than corner radii", () => {
    expect(() => surfaceReach({ radii_mm: [], cornerRadii_mm: [] })).toThrow(/at least one radius/);
    expect(() => surfaceReach({ radii_mm: [1, 1], cornerRadii_mm: [1] })).toThrow(/as many corner radii/);
  });

  for (const a of LIBRARY) {
    it(`of bare ${a.name} is what its own mesh reaches along the tying zone`, () => {
      expect(a.reach.largest_mm).toBe(a.r);
      expect(a.reach.upDown_mm).toBeCloseTo(a.hex ? a.r * HEX_FLAT : a.r, 12);
      // The mesh is Float32, so its box and the reach agree to rounding.
      const whole = wholeBox(a.box, a.L, a.reach);
      for (const k of [0, 1, 2] as const) {
        expect(whole.min[k], `min ${k}`).toBeCloseTo(a.box.min[k], 6);
        expect(whole.max[k], `max ${k}`).toBeCloseTo(a.box.max[k], 6);
      }
      // A tube's own box is that reach exactly: nothing but the tube is in it.
      if (a.kind === "tube") {
        expect(a.box.max[1]).toBeCloseTo(a.reach.upDown_mm, 6);
        expect(a.box.max[2]).toBeCloseTo(a.reach.largest_mm, 6);
      }
    });
  }
});

describe("the whole fly's box", () => {
  it("grows the armature's box to hold the surface along the tying zone, and never shrinks it", () => {
    const armature: Box = { min: [-2, -5, -0.8], max: [14, 0.24, 0.8] };
    expect(wholeBox(armature, 11.5, { largest_mm: 1.5, upDown_mm: 1.5 })).toEqual({ min: [-2, -5, -1.5], max: [14, 1.5, 1.5] });
    expect(wholeBox(armature, 11.5, { largest_mm: 1.5, upDown_mm: 1.3 })).toEqual({ min: [-2, -5, -1.5], max: [14, 1.3, 1.5] });
    expect(wholeBox(armature, 11.5, { largest_mm: 0.5, upDown_mm: 0.2 })).toEqual(armature);
    // A tying zone longer than the box is held too: the surface runs its whole length.
    expect(wholeBox({ min: [1, -1, -1], max: [9, 1, 1] }, 10, { largest_mm: 1, upDown_mm: 1 })).toEqual({ min: [0, -1, -1], max: [10, 1, 1] });
  });

  it("refuses a tying length that is not positive", () => {
    expect(() => wholeBox(hookLike, 0, { largest_mm: 1, upDown_mm: 1 })).toThrow(/tying length/);
  });

  for (const fly of [NYMPH, FRANCES]) {
    it(`holds everything drawn on ${fly.name}, with no room to spare`, () => {
      expect(fly.drawn.length).toBeGreaterThan(1000);
      const [least, most] = [Array(3).fill(Infinity) as number[], Array(3).fill(-Infinity) as number[]];
      for (const point of [...fly.drawn, ...fly.fibers]) {
        for (const k of [0, 1, 2] as const) {
          least[k] = Math.min(least[k]!, point[k]);
          most[k] = Math.max(most[k]!, point[k]);
        }
      }
      for (const k of [0, 1, 2] as const) {
        // The surface is sampled, so a bead's widest ring can stand a few millionths of a millimetre outside it.
        expect(least[k]!, `axis ${k}`).toBeGreaterThanOrEqual(fly.box.min[k] - 1e-5);
        expect(most[k]!, `axis ${k}`).toBeLessThanOrEqual(fly.box.max[k] + 1e-5);
      }
      // What is tied on reaches the box's sides: towards the tier and away to within a hundredth of a millimetre, and upwards too.
      expect(fly.box.max[2] - most[2]!).toBeLessThan(0.01);
      expect(least[2]! - fly.box.min[2]).toBeLessThan(0.01);
      expect(fly.box.max[1] - most[1]!).toBeLessThan(0.01);
      // Each side is where the surface or a fiber is furthest out.
      const out = (k: 1 | 2, way: 1 | -1) => Math.max(...fly.fibers.map((point) => way * point[k]));
      expect(fly.box.max[2]).toBe(Math.max(fly.reach.largest_mm, out(2, 1)));
      expect(-fly.box.min[2]).toBe(Math.max(fly.reach.largest_mm, out(2, -1)));
      expect(fly.box.max[1]).toBe(Math.max(fly.reach.upDown_mm, out(1, 1)));
    });
  }

  it("is 2.8 mm tall and deep round the nymph's bead, and the Red Frances's is its tube and one layer of thread", () => {
    // Half the bead's width, or as much less as a ball falls away over half a sample of the surface: under 0.0002 mm.
    for (const reach_mm of [NYMPH.reach.largest_mm, NYMPH.reach.upDown_mm]) {
      expect(reach_mm).toBeLessThanOrEqual(1.4);
      expect(reach_mm).toBeGreaterThan(1.4 - 0.0002);
    }
    expect(NYMPH.bare.max[1]).toBeCloseTo(0.24, 6);
    expect(FRANCES.reach.largest_mm).toBeCloseTo(1.5 + 0.03, 12);
    expect(FRANCES.reach.upDown_mm).toBeCloseTo((1.5 * Math.sqrt(3)) / 2 + 0.03, 12);
  });

  it("is the same for what is wound on the nymph with its body as without it: the bead is its widest part", () => {
    expect(NYMPH.reach).toEqual(THREADED.reach);
    expect(NYMPH.wound).toEqual(THREADED.wound);
    // With no fibers on it, a fly's box is that of what is wound on it and no more.
    expect(THREADED.fibers).toEqual([]);
    expect(THREADED.framed.held).toEqual(boxOfBoth(THREADED.wound, THREADED.ways[0]!));
    // Not because the body is missing: more is drawn, and further out than the lead.
    expect(NYMPH.drawn.length).toBeGreaterThan(THREADED.drawn.length + 9000);
    expect(profileRadiusAt(NYMPH.surface, 0.3)).toBeGreaterThan(profileRadiusAt(THREADED.surface, 0.3) + 0.4);
  });

  it("holds the fibers of a body on a fly without a bead, where nothing else stands out as far", () => {
    const only = flyOf({ ...nymphJson, steps: nymphJson.steps.filter(({ id }) => id === "abdomen") });
    expect([only.beads, only.held]).toEqual([[], []]);
    const [top, side] = [Math.max(...only.fibers.map(([, y]) => y)), Math.max(...only.fibers.map(([, , z]) => z))];
    // The fuzz stands out past the surface the body leaves.
    expect(top).toBeGreaterThan(only.wound.max[1] + 0.1);
    expect(only.framed.held.max[1]).toBeCloseTo(top, 6);
    expect(only.framed.held.max[2]).toBeCloseTo(side, 6);
  });

  it("reaches as far behind as the nymph's tail does, and to the other sides as far as the bead or the longest of its thorax's flue, which the thread that ties it off leaves standing out a little past the bead on top and on both sides", () => {
    const tip = Math.max(...NYMPH.fibers.map(([x]) => x));
    // The tail is two thirds as long as the shank, so it stands well out behind the bend.
    expect(tip).toBeGreaterThan(NYMPH.wound.max[0] + 5);
    // The hook's bend is still its lowest point and the bead its front.
    expect([NYMPH.box.min[0], NYMPH.box.min[1], NYMPH.box.max[0]]).toEqual([NYMPH.wound.min[0], NYMPH.wound.min[1], tip]);
    // On top, away from the tier and toward the tier. It was 0.33, 0.29 and 0.29 while the herls lay beside each other: those of a rope lie deeper.
    expect([NYMPH.box.max[1] - BEAD.R, -NYMPH.box.min[2] - BEAD.R, NYMPH.box.max[2] - BEAD.R]).toEqual([expect.closeTo(0.150, 3), expect.closeTo(0.172, 3), expect.closeTo(0.278, 3)]);
    // Without the thorax the bead is the widest: the abdomen's fibers and the tail lie inside its breadth.
    const before = flyOf(nymphJson, 8);
    expect(before.box).toEqual({ min: before.wound.min, max: [tip, before.wound.max[1], before.wound.max[2]] });
    expect(before.wound.max[2]).toBeCloseTo(BEAD.R, 3);
    expect(FRANCES.box).toEqual(FRANCES.wound);
  });

  /** The furthest any point lies from the middle of the screen, in the side view that fits `box`: 1 is the screen's edge. */
  const furthest = (points: readonly V3[], box: Box, aspect: number): number => {
    const c = centerOf(box);
    const project = projector(sideEye(c, fitDistance(box, SIDE_VIEW, FOV, aspect)), c, aspect);
    return Math.max(...points.map((point) => Math.max(...project(point).map(Math.abs))));
  };

  it("fits the nymph's bead on screen with the margin, upright and on its side", () => {
    for (const aspect of [...ASPECTS, PHONE_ON_ITS_SIDE]) {
      expect(furthest(BEAD.points, NYMPH.box, aspect), `aspect ${aspect}`).toBeLessThanOrEqual(1 / FIT_MARGIN + 1e-5);
    }
  });

  it("is needed for that: the armature's own box cuts the bead off on a phone held on its side", () => {
    expect(furthest(BEAD.points, NYMPH.bare, PHONE_ON_ITS_SIDE)).toBeGreaterThan(1);
    expect(furthest(BEAD.points, NYMPH.bare, 3.9)).toBeGreaterThan(1);
    // Upright, the armature's own box already had room for it.
    expect(furthest(BEAD.points, NYMPH.bare, 0.45)).toBeLessThan(1);
  });
});

describe("the station under a double tap", () => {
  const { L } = NYMPH;
  const under = (point: V3) => stationUnderTap(point, L, NYMPH.reach.largest_mm);

  it("is the one the finger is over, on the bare shank and on anything that is tied on it", () => {
    for (const k of [0, 0.13, 0.5, 0.87, 1]) {
      for (const r of [0, 0.24, 0.62, 1.5]) for (const point of [[k * L, r, 0], [k * L, 0, -r], [k * L, -r * 0.6, -r * 0.8]] as const) expect(under(point)).toBeCloseTo(k, 12);
    }
  });

  it("is the front for the hook's whole eye, and the rear for the start of the bend", () => {
    const { positions } = armatureMesh(NYMPH.geometry);
    let eye = 0;
    for (let i = 0; i < positions.length; i += 3) {
      if (positions[i]! >= 0) continue;
      eye++;
      expect(under([positions[i]!, positions[i + 1]!, positions[i + 2]!])).toBe(0);
    }
    expect(eye).toBeGreaterThan(100);
    expect(under([L + 1, -0.3, -0.2])).toBe(1);
  });

  it("is none on the hook's point or low in its bend, though a station lies straight above", () => {
    expect(under([7.4, -4.6, -0.1])).toBeNull();
    expect(under([13.9, -2.4, -0.2])).toBeNull();
  });

  it("is none on the bead while it is on the point or low in the bend, and is the one under it as it slides along the shank", () => {
    const at = BEAD.geometry.mesh.positions;
    for (const [share, found] of [[1e-6, false], [0.1, false], [0.25, false], [0.7, true], [0.85, true], [1, true]] as const) {
      const frame = beadFrameAt(NYMPH.geometry, BEAD, share);
      for (let i = 0; i < at.length; i += 30) {
        const point = seated(frame, at[i]!, at[i + 1]!, at[i + 2]!);
        expect(under(point), `share ${share}`).toBe(found ? stationAtX(point[0], L) : null);
      }
    }
  });

  it("is there for every place on a tube, however short and thick it is", () => {
    for (const point of FRANCES.drawn) expect(stationUnderTap(point, FRANCES.L, FRANCES.reach.largest_mm)).toBe(stationAtX(point[0], FRANCES.L));
    expect(stationUnderTap([1.5, 3, 0], 3, 3)).toBe(0.5);
  });
});

describe("the ring while the fly is tied", () => {
  it("goes round what is on at its station, and never wider than round the finished fly", () => {
    expect(ringSurface(0.24, 1.5)).toBe(0.24);
    expect(ringSurface(0.62, 0.62)).toBe(0.62);
    // The surface is sampled, so the ball itself can reach a little further than the profile says.
    expect(ringSurface(1.4969, 1.4963)).toBe(1.4963);
  });

  it("is out of sight while a bead slides over it", () => {
    expect(ringSurface(1.5, 0.27)).toBeNull();
    expect(ringSurface(focusRingReach_mm(0.27) + 1e-9, 0.27)).toBeNull();
    expect(ringSurface(focusRingReach_mm(0.27), 0.27)).toBe(0.27);
  });

  it("is drawn as wide as it is asked for, across the armature and over the fly, and made again only when that changes", () => {
    const { mesh, fit, dispose } = makeRing(0.24);
    const size = () => ({ radius_mm: mesh.geometry.parameters.radius, thickness_mm: mesh.geometry.parameters.tube });
    expect(size()).toEqual(focusRing(0.24));
    const [first] = [mesh.geometry];
    let freed = 0;
    first.addEventListener("dispose", () => freed++);
    fit(0.24);
    expect(mesh.geometry).toBe(first);
    fit(1.5);
    expect(size()).toEqual(focusRing(1.5));
    expect(freed).toBe(1);
    fit(null);
    expect(mesh.visible).toBe(false);
    fit(1.5);
    expect(mesh.visible).toBe(true);
    // Every point of it is at the station's own x, to within its thickness.
    mesh.updateMatrixWorld();
    const at = mesh.geometry.getAttribute("position");
    for (let i = 0; i < at.count; i++) expect(Math.abs(new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).x)).toBeLessThanOrEqual(focusRing(1.5).thickness_mm + 1e-6);
    expect(mesh.material.depthTest).toBe(false);
    expect(mesh.renderOrder).toBeGreaterThan(0);
    const gone = [mesh.geometry, mesh.material].map((part) => {
      let count = 0;
      (part as { addEventListener: (type: "dispose", listener: () => void) => void }).addEventListener("dispose", () => count++);
      return () => count;
    });
    dispose();
    expect(gone.map((count) => count())).toEqual([1, 1]);
  });
});

describe("the box of a way", () => {
  it("of two boxes is the smallest that holds both", () => {
    const a: Box = { min: [0, -1, 2], max: [1, 5, 3] };
    const b: Box = { min: [-2, 0, 2.5], max: [0.5, 6, 2.6] };
    const both: Box = { min: [-2, -1, 2], max: [1, 6, 3] };
    expect(boxOfBoth(a, b)).toEqual(both);
    expect(boxOfBoth(b, a)).toEqual(both);
    expect(boxOfBoth(a, a)).toEqual(a);
  });

  it("holds a ball all along the way of its centre", () => {
    const straight = wayBox((share) => [10 * share, -3, 1], 1.5);
    expect(straight).toEqual({ min: [-1.5, -4.5, -0.5], max: [11.5, -1.5, 2.5] });
    // Round a half circle, whose ends are not its furthest places.
    const round = wayBox((share) => [-2 * Math.sin(Math.PI * share), 2 * Math.cos(Math.PI * share), 0], 0.5);
    expect(round.min[0]).toBeCloseTo(-2.5, 3);
    expect(round.max[0]).toBeCloseTo(0.5, 12);
    expect([round.min[1], round.max[1]]).toEqual([expect.closeTo(-2.5, 12), expect.closeTo(2.5, 12)]);
  });

  it("of the nymph's bead starts below the point of the hook and in front of it, and holds every point of the bead on its way", () => {
    const [way] = NYMPH.ways as [Box];
    expect(way.min[1]).toBeCloseTo(-4.6 - 1.4, 6);
    const at = BEAD.geometry.mesh.positions;
    for (let step = 0; step <= 500; step++) {
      const frame = beadFrameAt(NYMPH.geometry, BEAD, step / 500);
      for (let i = 0; i < at.length; i += 30) {
        const point = seated(frame, at[i]!, at[i + 1]!, at[i + 2]!);
        for (const k of [0, 1, 2] as const) {
          expect(point[k]).toBeGreaterThan(way.min[k] - 0.01);
          expect(point[k]).toBeLessThan(way.max[k] + 0.01);
        }
      }
    }
  });
});

describe("the box the view holds", () => {
  /** An iPhone 14 Pro's view upright in an app with bars of its own, upright on the whole screen in the two languages, and on its side, with and without bars; and a desktop window's. */
  const VIEWS = [393 / 244, 393 / 352, 393 / 374, 465 / 287, 528 / 340, 1280 / 576];

  /** Where a nymph's wing case and its legs are in a pose, and what is cut away while there is any of it. */
  const wingAt = ({ wings, pointsOf }: typeof NYMPH, pose: WingPose): V3[] => {
    const { fibers, spare } = wingCaseAt(wings[0]!, pose);
    return [...pointsOf(fibers), ...(pose.sweep < 1 ? pointsOf(spare) : [])];
  };

  /** Where a place is seen in the whole-fly view in a window of this shape: -1 to 1 across the picture and up it. */
  const seenIn = (fly: typeof NYMPH, aspect: number) => {
    const view = fly.viewAt(aspect);
    const c = centerOf(view);
    return projector(sideEye(c, fitDistance(view, SIDE_VIEW, FOV, aspect)), c, aspect);
  };
  /** How large the fly is drawn in one view beside another. */
  const sizeIn = (box: Box, beside: Box, aspect: number): number => fitDistance(beside, SIDE_VIEW, FOV, aspect) / fitDistance(box, SIDE_VIEW, FOV, aspect);

  it("holds the nymph's bead on screen all the way, and its tail where it is held, at the shapes a phone's view has", () => {
    expect(NYMPH.ways).toHaveLength(2);
    const still = NYMPH.ways.reduce(boxOfBoth, NYMPH.box);
    expect(NYMPH.framed.held).toEqual(boxOfBoth(NYMPH.framed.held, still));
    // Before there is a wing case that is all it holds, and nothing swings past.
    const before = flyOf(nymphJson, 8);
    expect(before.wings).toHaveLength(0);
    expect(before.framed.held).toEqual(before.ways.reduce(boxOfBoth, before.box));
    expect(before.framed.passing).toEqual(before.framed.held);
    // The tail is held higher than anything on the fly, until the tips of a bunch stand over the bead: they are in front of that, and higher.
    expect(before.framed.held.max[1] - before.box.max[1]).toBeCloseTo(1.77, 2);
    expect(FROM_TIPS.framed.held.max[1] - FROM_TIPS.box.max[1]).toBeCloseTo(1.44, 2);
    expect(NYMPH.framed.held.max[1] - before.framed.held.max[1]).toBeCloseTo(0.89, 2);
    const at = BEAD.geometry.mesh.positions;
    for (const aspect of VIEWS) {
      const seen = seenIn(NYMPH, aspect);
      for (let step = 0; step <= 200; step++) {
        const frame = beadFrameAt(NYMPH.geometry, BEAD, step / 200);
        for (let i = 0; i < at.length; i += 30) {
          const [x, y] = seen(seated(frame, at[i]!, at[i + 1]!, at[i + 2]!));
          expect(Math.max(Math.abs(x), Math.abs(y)), `aspect ${aspect}, ${step}/200`).toBeLessThan(0.95);
        }
      }
      expect(NYMPH.held.length).toBeGreaterThan(5000);
      for (const point of NYMPH.held) expect(Math.max(...seen(point).map(Math.abs)), `aspect ${aspect}, the held tail`).toBeLessThan(0.95);
    }
  });

  it("draws a nymph at most a twentieth smaller for the tips that a wing case is folded from and that swing over it, in every window, and gives them all the room that leaves", () => {
    expect(PASSING_SMALLER).toBe(0.05);
    const before = flyOf(nymphJson, 8);
    // The fold is looked at in 100 moments, which finds how high the tips come to 0.0001 of half the picture and how far aside to
    // 0.001, as 400 moments show. In 24 moments they were missed by 0.002 and by 0.003.
    const swinging = Array.from({ length: 100 }, (_, i) => wingAt(FROM_TIPS, { fold: i / 99, collar: 0, sweep: 0 })).flat();
    const done = wingAt(FROM_TIPS, { fold: 1, collar: 1, sweep: 1 });
    for (const aspect of VIEWS) {
      const seen = seenIn(FROM_TIPS, aspect);
      const size = sizeIn(FROM_TIPS.viewAt(aspect), FROM_TIPS.framed.held, aspect);
      let [highest, aside] = [-1, 0];
      for (const point of swinging) {
        const [x, y] = seen(point);
        highest = Math.max(highest, y);
        aside = Math.max(aside, Math.abs(x), -y);
      }
      expect(size, `aspect ${aspect}`).toBeGreaterThan(0.9499);
      // The legs and the flue of the thorax are why it is more beside the fly before it had the bunch: 6.5 percent at the most.
      expect(sizeIn(FROM_TIPS.viewAt(aspect), before.viewAt(aspect), aspect), `aspect ${aspect}`).toBeGreaterThan(0.935);
      // What there is no room for goes out at the top, and nowhere else, in the widest window too.
      expect(aside, `aspect ${aspect}`).toBeLessThan(1);
      if (highest > 1) {
        expect(size, `aspect ${aspect}`).toBeLessThan(0.9501);
        // There the height is what holds the view back, and the view takes the room that the width still has: the tips stay 2 percent
        // inside the edge in front of the fly. Grown evenly on all sides and no further, it left them within one percent of that
        // edge, and in the widest window five pixels of 1280 past it.
        expect(aside, `aspect ${aspect}`).toBeLessThan(0.985);
      }
      // On a phone upright on the whole screen it is all in view.
      if (aspect < 1.2) expect(highest, `aspect ${aspect}`).toBeLessThan(1);
      // How far out they are in a phone's lower views is a figure of this fly, and no rule: the twentieth above is the rule,
      // and this is what it leaves. It is 1.369, 1.382 and 1.288 of half the height. With the longer tail that the fly had
      // before, it was drawn smaller, and they were 1.215, 1.228 and 1.140.
      if (aspect < 2) expect(highest, `aspect ${aspect}`).toBeLessThan(1.385);
      if (aspect < 2) for (const point of FROM_TIPS.passing) expect(Math.max(...seen(point).map(Math.abs)), `aspect ${aspect}, the held bunch`).toBeLessThan(0.95);
      // Finished, it is as far from the edge as the rest of the fly is.
      const finished = Math.max(...done.map((point) => Math.max(...seen(point).map(Math.abs))));
      expect(finished, `aspect ${aspect}`).toBeLessThan(1 / FIT_MARGIN + 0.01);
    }
  });

  it("has the tips that stand over the nymph's bead for three steps well inside every view, and draws the fly at most a twentieth smaller for the butts that are folded over it, which are in it all the way over", () => {
    const before = flyOf(nymphJson, 8);
    const tiedIn = { part: 0, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 };
    const shares = Array.from({ length: 21 }, (_, i) => i / 20);
    // Every pose of it, with the fly turned toward the tier as far as it is then (play.ts).
    const moves = {
      part: shares.map((part) => ({ pose: { ...tiedIn, part }, turned_deg: turnedIn(partTips().turning!, part) })),
      fold: shares.map((fold) => ({ pose: { ...tiedIn, part: 1, fold }, turned_deg: 40 })),
      set: shares.map((sweep) => ({ pose: { ...tiedIn, part: 1, fold: 1, sweep }, turned_deg: 40 })),
      lift: shares.map((lift) => ({ pose: { ...tiedIn, part: 1, fold: 1, sweep: 1, collar: 1, lift }, turned_deg: turnedIn(liftEnds().turning!, lift) })),
    };
    const placesIn = (poses: (typeof moves)["part"]): V3[] =>
      poses.flatMap(({ pose, turned_deg }) => {
        const { fibers, spare } = wingCaseAt(NYMPH.wings[0]!, pose);
        return [fibers, spare].flatMap(({ barbs, barbules }) => [barbs, barbules]).flatMap(({ positions }) => {
          const at = turnedPlaces(positions, turned_deg);
          return Array.from({ length: at.length / 3 }, (_, i): V3 => [at[3 * i]!, at[3 * i + 1]!, at[3 * i + 2]!]);
        });
      });
    const swinging = Object.entries(moves).map(([move, poses]) => [move, placesIn(poses)] as const);
    expect(NYMPH.standing.length).toBeGreaterThan(500);
    for (const aspect of VIEWS) {
      const seen = seenIn(NYMPH, aspect);
      const furthest = (points: readonly V3[]) => points.reduce((most, point) => Math.max(most, ...seen(point).map(Math.abs)), 0);
      // 1 is the edge.
      expect(furthest(NYMPH.standing), `aspect ${aspect}, the tips`).toBeLessThan(0.88);
      expect(sizeIn(NYMPH.viewAt(aspect), NYMPH.framed.held, aspect), `aspect ${aspect}`).toBeGreaterThan(0.9499);
      // The tips in front of the bead are most of why it is more beside the fly before it had the bunch: 6.6 percent on a phone held upright,
      // and 10.6 in the wide window, where the height is what holds the view back.
      expect(sizeIn(NYMPH.viewAt(aspect), before.viewAt(aspect), aspect), `aspect ${aspect}`).toBeGreaterThan(aspect < 2 ? 0.934 : 0.894);
      expect(furthest(NYMPH.passing), `aspect ${aspect}, the held bunch`).toBeLessThan(aspect < 2 ? 0.88 : 1);
      for (const [move, points] of swinging) {
        // The butts roll over, so they stay in the picture in the wide window too. While they swung over nearly straight they went out at its top, to 1.26 of half the height.
        // The far tips touch its top edge there while they are parted.
        expect(furthest(points), `aspect ${aspect}, ${move}`).toBeLessThan(aspect >= 2 && move !== "fold" ? 1.01 : 0.98);
      }
      // Finished, it is as far from the edge as the rest of the fly is.
      expect(furthest(wingAt(NYMPH, { fold: 1, collar: 1, sweep: 1 })), `aspect ${aspect}`).toBeLessThan(1 / FIT_MARGIN + 0.01);
    }
  });

  it("has next to nothing of either fly under the buttons in its top left corner, on a phone, on a tablet and in a wide window", () => {
    // The style sheet puts them there: 8 pixels from the side and 4 from the top, 44 high, and 87 wide with the longest word there is for them.
    expect(readFileSync(new URL("../src/app.css", import.meta.url), "utf8")).toMatch(/\.inside \{ [^}]*align-self: start; justify-self: start; [^}]*padding: 4px 8px;/);
    const [across, down] = [8 + 87, 4 + 44];
    const shares = Array.from({ length: 11 }, (_, i) => i / 10);
    const poses = [...shares.map((fold) => ({ part: 1, fold, sweep: 0, collar: 0, lift: 0, trim: 0 })), ...shares.map((sweep) => ({ part: 1, fold: 1, sweep, collar: 1, lift: sweep, trim: 0 }))];
    const tiedOn = (fly: typeof NYMPH): V3[] => {
      const sliding = fly.beads.flatMap((bead) => shares.flatMap((share) => bead.points.map((p): V3 => p.map((v, a) => v + beadFrameAt(fly.geometry, bead, share).position[a]! - bead.centre[a]!) as unknown as V3)));
      const wings = fly.wings.flatMap((wing) => poses.flatMap((pose) => Object.values(wingCaseAt(wing, pose)).flatMap(fly.pointsOf)));
      return [...corners(fly.bare), ...fly.drawn, ...fly.fibers, ...fly.standing, ...fly.passing, ...fly.free, ...fly.drops, ...sliding, ...wings];
    };
    /** How many pixels the lowest button lies over any of these places, in a view of this size. `at` says how far in from its side a place is, as a share of half the width. */
    const covered = (places: readonly V3[], fly: typeof NYMPH, [wide, high]: readonly [number, number], at: (x: number) => number = (x) => 1 + x): number => {
      const seen = seenIn(fly, wide / high);
      return places.reduce((most, place) => {
        const [x, y] = seen(place);
        return (at(x) * wide) / 2 < across ? Math.max(most, down - ((1 - y) * high) / 2) : most;
      }, 0);
    };
    for (const fly of [NYMPH, FRANCES]) {
      const on = tiedOn(fly);
      for (const size of [[320, 180], [393, 186], [430, 212], [528, 340], [768, 356], [1280, 299]] as const) {
        const shown = `${fly.name} in ${size.join(" by ")}`;
        // The upper corner of the bare tube comes within half a pixel of it on one phone, at either end alike.
        expect(covered(on, fly, size), shown).toBeLessThan(fly === FRANCES ? 1 : 0.01);
        // There the tail's ends are 4 or 5 pixels under it for the moment they are held over the hook.
        expect(covered(fly.held, fly, size), `${shown}, the held tail`).toBeLessThan(size[0] === 393 ? 5 : 0.01);
        // In the other corner, where the buttons were, the ends of the tips that a tier is to judge the length of lie under them.
        if (fly === NYMPH && size[0] === 393) expect(covered(fly.standing, fly, size, (x) => 1 - x), `${shown}, the tips and the other corner`).toBeGreaterThan(0);
      }
    }
  });

  it("is not made for the free end of a wire: the fly is drawn as large as without it, and it is well inside the view all the same", () => {
    const scene = scenePatternOf({ ok: true, file: "nymph", pattern: Pattern.parse(nymphJson), armature: library["nymph_2xl_2xh"]!, warnings: [] }, materials);
    const without = scene.layers.filter(({ kind }) => kind !== "tied_wire" && kind !== "rib");
    expect(without).toHaveLength(scene.layers.length - 2);
    expect(sceneBox(scene.armature, without, surfaceReach(scene.surface), FOV)).toEqual(NYMPH.framed);
    expect(NYMPH.free.length).toBeGreaterThan(100_000);
    for (const aspect of VIEWS) {
      const seen = seenIn(NYMPH, aspect);
      let furthest = 0;
      for (let i = 0; i < NYMPH.free.length; i += 7) furthest = Math.max(furthest, ...seen(NYMPH.free[i]!).map(Math.abs));
      // 1 is the edge. It comes nearest to it in the low and wide window, 0.689, as the rib is wound: it stays long until the last turn.
      // In a phone's views it is 0.54 to 0.59. Those are figures of this fly: as it was before, with its longer tail, the nearest was 0.606.
      expect(furthest, `aspect ${aspect}`).toBeLessThan(0.69);
    }
  });

  it("is not made for the drop of head cement either: the fly is drawn as large as without it, and the drop is well inside every view, held out from the thread, on its way to it and sinking", () => {
    const without = flyOf(nymphJson, 12);
    // The film is a hundredth of a millimetre on turns that are lower than the bead.
    expect(NYMPH.framed).toEqual(without.framed);
    expect(NYMPH.drops).toHaveLength(9 * 266);
    for (const aspect of VIEWS) {
      const seen = seenIn(NYMPH, aspect);
      const furthest = Math.max(...NYMPH.drops.flatMap((point) => seen(point).map(Math.abs)));
      // 1 is the edge. It is 0.480 to 0.512.
      expect(furthest, `aspect ${aspect}`).toBeLessThan(0.52);
    }
  });

  it("is not made for the loose end a thread is started over: on a phone held upright all of it is in the view of either fly, as it stands and as it goes, and the nymph's is in every one", () => {
    for (const [fly, shapes] of [[NYMPH, VIEWS], [FRANCES, VIEWS.filter((aspect) => aspect <= 393 / 244)]] as const) {
      const [thread] = fly.layers.filter((layer) => layer.kind === "thread");
      const { start } = thread!;
      if (!start) throw new Error("a fly's first thread has a loose end");
      const { positions } = start.end.cord;
      for (const aspect of shapes) {
        const seen = seenIn(fly, aspect);
        let furthest = 0;
        // Until it begins to get thinner, three fifths of the way.
        // The nymph's is drawn away after its few turns, until it is thin, and the tube's falls on the way.
        const falling = Array.from({ length: 13 }, (_, i) => (fly === NYMPH ? endAt(start, 1, i / 20) : endAt(start, (6 + i / 4) / start.turns)));
        for (const { moved_mm: [x_mm, y_mm, z_mm] } of [endAt(start, 0), ...falling]) {
          for (let v = 0; v < positions.length; v += 3) furthest = Math.max(furthest, ...seen([positions[v]! + x_mm, positions[v + 1]! + y_mm, positions[v + 2]! + z_mm]).map(Math.abs));
        }
        // 1 is the edge. What the hand draws off goes up as far as 0.71 of the way there in the widest view, where it fell before and came to 0.6. The tube is drawn large, and its thread's end comes to 0.99 on its way down, toward the tier and past the tube.
        expect(furthest, `${fly.name}, aspect ${aspect}`).toBeLessThan(fly === NYMPH ? 0.72 : 1);
      }
    }
    // The box itself does not know of it: the tube is no higher than its thread.
    expect(FRANCES.framed.passing).toEqual(FRANCES.framed.held);
  });

  it("has the legs of the nymph in it under the whip finish too, as far from the edge as the rest of the fly", () => {
    const wing = NYMPH.layers.find((layer) => layer.kind === "wing_case")!;
    if (wing.kind !== "wing_case") throw new Error("the nymph has a wing case");
    for (const aspect of VIEWS) {
      const seen = seenIn(NYMPH, aspect);
      for (const held of [0.2, 0.5, 1]) {
        const { positions } = wing.at({ fold: 1, collar: 1, sweep: 1 }, held).fibers.barbs;
        let furthest = 0;
        for (let v = 0; v < positions.length; v += 3) furthest = Math.max(furthest, ...seen([positions[v]!, positions[v + 1]!, positions[v + 2]!]).map(Math.abs));
        expect(furthest, `aspect ${aspect}, ${held} of the turns`).toBeLessThan(1 / FIT_MARGIN + 0.01);
      }
    }
  });

  it("looks at enough of a wing case's poses, folded from tips or from butts: with ten times as many it would hold hardly more", () => {
    const shares = (count: number) => Array.from({ length: count }, (_, i) => i / (count - 1));
    const tiedIn = { part: 0, fold: 0, sweep: 0, collar: 0, lift: 0, trim: 0 };
    const fromTipsPoses = [...shares(101).map((fold) => ({ fold, collar: 0, sweep: 0, turned_deg: 0 })), ...shares(41).map((sweep) => ({ fold: 1, collar: 1, sweep, turned_deg: 0 }))];
    // One that is folded from butts parts its tips first, sets them as legs before they are tied down, and lifts its ends, on a fly that is turned meanwhile.
    const fromButtsPoses = [
      ...shares(61).map((part) => ({ ...tiedIn, part, turned_deg: turnedIn(partTips().turning!, part) })),
      ...shares(101).map((fold) => ({ ...tiedIn, part: 1, fold, turned_deg: 40 })),
      ...shares(61).map((sweep) => ({ ...tiedIn, part: 1, fold: 1, sweep, turned_deg: 40 })),
      ...shares(41).map((lift) => ({ ...tiedIn, part: 1, fold: 1, sweep: 1, collar: 1, lift, turned_deg: turnedIn(liftEnds().turning!, lift) })),
    ];
    for (const [fly, poses] of [[FROM_TIPS, fromTipsPoses], [NYMPH, fromButtsPoses]] as const) {
      const wing = fly.layers.find((layer) => layer.kind === "wing_case");
      if (wing?.kind !== "wing_case") throw new Error("both have a wing case");
      const seen = boundsOf(wingWay(wing));
      const all = poses.map(({ turned_deg, ...pose }) => [wingCaseAt(fly.wings[0]!, pose), turned_deg] as const)
        .flatMap(([{ fibers, spare }, deg]) => [boundsOf(turnedPlaces(fibers.barbs.positions, deg)), boundsOf(turnedPlaces(spare.barbs.positions, deg))])
        .reduce(boxOfBoth);
      for (const k of [0, 1, 2] as const) {
        expect(seen.min[k] - all.min[k], `${fly === NYMPH ? "butts" : "tips"}, axis ${k}`).toBeLessThan(0.1);
        expect(all.max[k] - seen.max[k], `${fly === NYMPH ? "butts" : "tips"}, axis ${k}`).toBeLessThan(0.1);
      }
    }
  });

  it("draws a fly no more than a tenth smaller for what slides on, on a phone held upright: the nymph with no tail by about 5 percent, and with its tail, which makes room, not at all", () => {
    expect(UPRIGHT_ASPECT).toBe(393 / 244);
    const before = flyOf(nymphJson, 8);
    for (const aspect of [393 / 244, 393 / 352, 393 / 374]) {
      expect(sizeIn(THREADED.viewAt(aspect), THREADED.box, aspect)).toBeGreaterThan(0.94);
      expect(sizeIn(THREADED.viewAt(aspect), THREADED.box, aspect)).toBeLessThan(0.96);
      expect(sizeIn(before.viewAt(aspect), before.box, aspect)).toBeGreaterThan(0.999);
    }
  });

  it("is the fly's alone when a way would make it more than a tenth smaller, or when nothing slides on", () => {
    const fly: Box = { min: [0, -2, -1], max: [15, 2, 1] };
    /** A way that reaches this far in front of the fly, and how small the fly would be drawn with it in view. */
    const reaching = (mm: number): Box => ({ min: [-mm, -1, -1], max: [3, 1, 1] });
    const size = (box: Box) => fitDistance(fly, SIDE_VIEW, FOV, UPRIGHT_ASPECT) / fitDistance(box, SIDE_VIEW, FOV, UPRIGHT_ASPECT);
    expect(MOST_SMALLER).toBe(0.1);
    let held = 0;
    let left = 0;
    for (let mm = 0.1; mm < 4; mm += 0.1) {
      const all = boxOfBoth(fly, reaching(mm));
      const holds = size(all) >= 0.9;
      expect(framedBox(fly, [reaching(mm)], FOV), `${mm} mm`).toEqual(holds ? all : fly);
      if (holds) held++;
      else left++;
    }
    expect(held).toBeGreaterThan(5);
    expect(left).toBeGreaterThan(5);
    expect(framedBox(fly, [], FOV)).toEqual(fly);
    // Every way counts, not only the first.
    expect(framedBox(fly, [reaching(0.1), { min: [14, -1, -1], max: [15.5, 1, 1] }], FOV).max[0]).toBe(15.5);
    expect(FRANCES.framed.held).toEqual(FRANCES.box);
  });

  it("is grown for what swings past as far as the fly is not drawn too small for it, by the shape of the window", () => {
    const held: Box = { min: [0, -2, -1], max: [15, 2, 1] };
    const swinging = (mm: number): Box => ({ min: [-0.2, -2, -1], max: [15, 2 + mm, 1] });
    for (const aspect of [0.8, 1.6, 2.2, 4]) {
      let before = 1;
      for (const mm of [0, 0.4, 2, 9, 40]) {
        const passing = swinging(mm);
        const box = viewBox({ held, passing }, FOV, aspect);
        const size = sizeIn(box, held, aspect);
        // It holds the fly and never more than what swings past.
        expect(boxOfBoth(box, held)).toEqual(box);
        expect(boxOfBoth(box, passing)).toEqual(passing);
        expect(size, `${mm} mm, aspect ${aspect}`).toBeGreaterThan(1 - PASSING_SMALLER - 1e-9);
        expect(size).toBeLessThan(before + 1e-5);
        before = size;
        // All of it where there is room, and else no less than there is room for.
        if (sizeIn(passing, held, aspect) >= 1 - PASSING_SMALLER) expect(box).toEqual(passing);
        else expect(size, `${mm} mm, aspect ${aspect}`).toBeLessThan(1 - PASSING_SMALLER + 1e-4);
      }
    }
    // The same swing is held in a tall window, and not in a low one.
    expect(viewBox({ held, passing: swinging(9) }, FOV, 0.8)).toEqual(swinging(9));
    expect(viewBox({ held, passing: swinging(9) }, FOV, 4).max[1]).toBeLessThan(3);
    // Where nothing swings past it is what it was.
    expect(viewBox({ held, passing: held }, FOV, 1.6)).toEqual(held);
  });

  it("takes the room that the window still has along its other side, when its height or its width lets the box grow no more", () => {
    const held: Box = { min: [0, -2, -1], max: [15, 2, 1] };
    /** What swings past reaches this far over the fly and this far in front of it. */
    const swinging = (up_mm: number, front_mm: number): Box => ({ min: [-front_mm, -2, -1], max: [15, 2 + up_mm, 1] });
    // A low window: its height holds 9 mm over the fly back, and its width has room for all of 1 mm in front.
    for (const aspect of [4.5, 6]) {
      const passing = swinging(9, 1);
      const box = viewBox({ held, passing }, FOV, aspect);
      expect(box.min[0], `aspect ${aspect}`).toBe(-1);
      expect(box.max[1], `aspect ${aspect}`).toBeLessThan(4);
      expect(box.max[1], `aspect ${aspect}`).toBeGreaterThan(2.05);
      expect(sizeIn(box, held, aspect), `aspect ${aspect}`).toBeCloseTo(1 - PASSING_SMALLER, 4);
      // The fly is drawn no smaller for that than it is for the 9 mm alone.
      expect(box.max[1], `aspect ${aspect}`).toBeCloseTo(viewBox({ held, passing: swinging(9, 0) }, FOV, aspect).max[1], 4);
    }
    // A tall one: its width holds 9 mm in front back, and its height has room for all of 1 mm over the fly.
    const tall = viewBox({ held, passing: swinging(1, 9) }, FOV, 0.8);
    expect(tall.max[1]).toBe(3);
    expect(tall.min[0]).toBeLessThan(-0.5);
    expect(tall.min[0]).toBeGreaterThan(-2);
    expect(sizeIn(tall, held, 0.8)).toBeCloseTo(1 - PASSING_SMALLER, 4);
    // Where neither has room for it all, the side with room left takes as much as there is, and no more.
    const both = viewBox({ held, passing: swinging(40, 9) }, FOV, 2.2);
    expect(both.min[0]).toBeLessThan(-0.3);
    expect(both.min[0]).toBeGreaterThan(-9);
    expect(sizeIn(both, held, 2.2)).toBeCloseTo(1 - PASSING_SMALLER, 4);
    // A hair more along either side and the fly would be drawn more than a twentieth smaller.
    for (const [k, by] of [[0, -0.01], [1, 0.01]] as const) {
      const more: Box = k === 0 ? { min: [both.min[0] + by, both.min[1], both.min[2]], max: both.max } : { min: both.min, max: [both.max[0], both.max[1] + by, both.max[2]] };
      expect(sizeIn(more, held, 2.2), `axis ${k}`).toBeLessThan(1 - PASSING_SMALLER);
    }
  });

  it("gives a place beside the fly room by where it is seen, and none for what is only near", () => {
    const fly: Box = { min: [0, -4, -1], max: [15, 4, 1] };
    // Over the middle of the picture, however near: the camera stands about 20 mm off.
    expect(seenBox(fly, [7.5, 0, -8], FOV)).toEqual(fly);
    expect(seenBox(fly, [], FOV)).toEqual(fly);
    /** How far from the middle of the picture a place is seen, in the view that fits a box: 1 is its edge. */
    const seenAt = (box: Box, place: V3): number => {
      const c = centerOf(box);
      const project = projector(sideEye(c, fitDistance(box, SIDE_VIEW, FOV, UPRIGHT_ASPECT)), c, UPRIGHT_ASPECT);
      return Math.max(...project(place).map(Math.abs));
    };
    for (const place of [[7, 6, 0], [7, -7, -3], [19, 1, 2], [-3, 0, -4], [-2, 6, -3]] as const) {
      for (const margin of [FIT_MARGIN, SWING_MARGIN]) {
        const box = seenBox(fly, place, FOV, margin);
        expect(seenAt(fly, place), `${place}`).toBeGreaterThan(1 / margin);
        // It is on screen with its margin, give or take what the camera moves for it, and no nearer the middle than the fly's own length makes it.
        expect(seenAt(box, place), `${place}, margin ${margin}`).toBeLessThan(Math.min(1, 1 / margin + 0.035));
        expect(seenAt(box, place), `${place}, margin ${margin}`).toBeGreaterThan(1 / margin - 0.12);
        // The fly is held as before, and toward the tier the box is the fly's.
        expect(boxOfBoth(box, fly)).toEqual(box);
        expect([box.min[2], box.max[2]]).toEqual([-1, 1]);
      }
    }
    // With a place past each end of the fly it has both, as near its edges as one alone would be, and the middle between them.
    for (const [first, second, k] of [[[-3, 0, -4], [18, 0, -4], 0], [[7, 6, -2], [7, -6, -2], 1]] as const) {
      const box = seenBox(fly, [...first, ...second], FOV);
      for (const place of [first, second]) expect(seenAt(box, place), `${place}`).toBeLessThan(1 / FIT_MARGIN + 0.035);
      expect(Math.max(seenAt(box, first), seenAt(box, second)), `${first} and ${second}`).toBeGreaterThan(1 / FIT_MARGIN - 0.12);
      expect(centerOf(box)[k], `${first} and ${second}`).toBeCloseTo((first[k] + second[k]) / 2, 0);
    }
  });

  it("does not take the bunch a wing case is folded from for a part of the finished fly: a nymph without its tail is no higher than its thorax and its case, or than the tips that stand over the bead until they are legs", () => {
    const boxesOf = (pattern: Pattern) => {
      const steps = pattern.steps.filter(({ op }) => op !== "tail_tie_in");
      const scene = scenePatternOf({ ok: true, file: "no-tail", pattern: { ...pattern, steps }, armature: library[pattern.armature.model]!, warnings: [] }, materials);
      expect(scene.layers.filter(({ kind }) => kind === "tail")).toHaveLength(1);
      return sceneBox(scene.armature, scene.layers, surfaceReach(scene.surface), FOV);
    };
    const tips = boxesOf(fromTips(Pattern.parse(nymphJson)));
    expect(tips.held.max[1]).toBeGreaterThan(1.4);
    expect(tips.held.max[1]).toBeCloseTo(FROM_TIPS.box.max[1], 6);
    expect(tips.passing.max[1]).toBeGreaterThan(8);
    // The tips stand up to 4.4 mm over the axis, and the view has room for them. The butts, on their way over, only swing past.
    const butts = boxesOf(Pattern.parse(nymphJson));
    expect(Math.max(...NYMPH.standing.map(([, y]) => y))).toBeCloseTo(4.4, 1);
    expect(butts.held.max[1]).toBeCloseTo(4, 2);
    expect(butts.passing.max[1]).toBeGreaterThan(butts.held.max[1] + 1.5);
  });
});

describe("focus on the nymph's bead", () => {
  /** Points all over the ring's surface: a torus round the x axis at the station. */
  const ringPoints = (s: V3, r: number): V3[] => {
    const { radius_mm: rho, thickness_mm: t } = focusRing(r);
    const points: V3[] = [];
    for (let i = 0; i < 72; i++) {
      for (let j = 0; j < 16; j++) {
        const a = (i * Math.PI) / 36;
        const b = (j * Math.PI) / 8;
        const out = rho + t * Math.cos(b);
        points.push([s[0] + t * Math.sin(b), s[1] + out * Math.cos(a), s[2] + out * Math.sin(a)]);
      }
    }
    return points;
  };
  const fromCentre = (p: V3): number => Math.hypot(p[0] - BEAD.centre[0], p[1] - BEAD.centre[1], p[2] - BEAD.centre[2]);
  /** The stations the slider can stop at that lie under the bead. */
  const UNDER = Array.from({ length: 20 }, (_, k) => k / 100);

  it("has the bead where the test expects it: from station 0 to a little short of 0.2, 2.8 mm across", () => {
    expect(BEAD.span.from).toBe(0);
    expect(BEAD.span.to).toBeGreaterThan(0.19);
    expect(BEAD.span.to).toBeLessThan(0.2);
    expect(BEAD.R).toBe(1.4);
    for (const point of BEAD.points) expect(fromCentre(point)).toBeLessThanOrEqual(BEAD.R + 1e-6);
  });

  it("puts the ring round the bead, clear of it, at every station under it", () => {
    for (const station of UNDER) {
      const r = finishedReach(NYMPH.surface, station, NYMPH.L);
      const ring = focusRing(r);
      expect(r, `station ${station}`).toBeGreaterThan(NYMPH.r);
      expect(ring.radius_mm - ring.thickness_mm, `station ${station}`).toBeGreaterThan(r);
      for (const point of ringPoints(stationPoint(station, NYMPH.L), r)) expect(fromCentre(point), `station ${station}`).toBeGreaterThan(BEAD.R);
    }
  });

  it("would bury the ring in the bead if it went round the bare hook there", () => {
    for (const station of UNDER.slice(1)) {
      for (const point of ringPoints(stationPoint(station, NYMPH.L), NYMPH.r)) expect(fromCentre(point), `station ${station}`).toBeLessThan(BEAD.R);
    }
  });

  // Looking from the tier's seat, from above, from the front, from the rear, and at a slant (unit directions from the station to the camera).
  const DIRECTIONS: { name: string; dir: V3; up: V3 }[] = [
    { name: "side", dir: [0, 0, -1], up: [0, 1, 0] },
    { name: "top", dir: [0, 1, 0], up: [0, 0, 1] },
    { name: "front", dir: [-1, 0, 0], up: [0, 1, 0] },
    { name: "rear", dir: [1, 0, 0], up: [0, 1, 0] },
    { name: "slant", dir: [-0.5, 0.5, -Math.SQRT1_2], up: [0, 1, 0] },
  ];
  /** The furthest any point of the bead lies from the middle of the screen, focused on a station from `distance` away: 1 is the screen's edge. */
  const furthest = (station: number, distance: number, aspect: number, dir: V3, up: V3): number => {
    const s = stationPoint(station, NYMPH.L);
    const project = projector([s[0] + dir[0] * distance, s[1] + dir[1] * distance, s[2] + dir[2] * distance], s, aspect, up);
    return Math.max(...BEAD.points.map((point) => Math.max(...project(point).map(Math.abs))));
  };

  it("fits the whole bead on screen from every side when focused at station 0.1, at every aspect", () => {
    const r = finishedReach(NYMPH.surface, 0.1, NYMPH.L);
    expect(r).toBeGreaterThan(1.39);
    for (const aspect of [...ASPECTS, PHONE_ON_ITS_SIDE]) {
      const d = focusDistance(NYMPH.viewAt(aspect), NYMPH.L, r, FOV, aspect);
      // No further back than the whole fly.
      expect(d, `aspect ${aspect}`).toBeLessThan(fitDistance(NYMPH.viewAt(aspect), SIDE_VIEW, FOV, aspect));
      for (const { name, dir, up } of DIRECTIONS) expect(furthest(0.1, d, aspect, dir, up), `${name}, aspect ${aspect}`).toBeLessThanOrEqual(1);
    }
  });

  it("would let the bead overflow a phone held on its side if it stood off the bare hook's radius", () => {
    const d = focusDistance(NYMPH.bare, NYMPH.L, NYMPH.r, FOV, PHONE_ON_ITS_SIDE);
    expect(furthest(0.1, d, PHONE_ON_ITS_SIDE, [0, 0, -1], [0, 1, 0])).toBeGreaterThan(1);
  });

  it("stands as close to the thread behind the bead and the lead as to a bare hook with one layer of thread on it", () => {
    for (const station of [0.6, 0.9, 1]) {
      const r = finishedReach(THREADED.surface, station, THREADED.L);
      expect(r, `station ${station}`).toBeCloseTo(THREADED.r + 0.03, 12);
      for (const aspect of ASPECTS) {
        const here = focusDistance(THREADED.viewAt(aspect), THREADED.L, r, FOV, aspect);
        const bare = focusDistance(THREADED.bare, THREADED.L, THREADED.r, FOV, aspect);
        expect(here - bare, `aspect ${aspect}`).toBeGreaterThan(0);
        expect(here - bare, `aspect ${aspect}`).toBeLessThan(0.2);
      }
    }
  });

  it("sets the closest zoom at least 1.2 of the bead's radii from the point looked at, with the near plane nearer the camera than the bead's radius is", () => {
    for (const aspect of [...ASPECTS, PHONE_ON_ITS_SIDE]) {
      const limits = cameraLimits(NYMPH.viewAt(aspect), NYMPH.r, NYMPH.reach.largest_mm, null, FOV, aspect);
      expect(limits.minDistance, `aspect ${aspect}`).toBeGreaterThanOrEqual(CLOSEST_ZOOM_RADII * NYMPH.reach.largest_mm);
      expect(limits.minDistance, `aspect ${aspect}`).toBeGreaterThan(BEAD.R);
      // This compares distances only. The tests below place a camera, and say where it then is.
      expect(limits.near, `aspect ${aspect}`).toBeLessThan(limits.minDistance - BEAD.R);
      expect(limits.minDistance, `aspect ${aspect}`).toBeLessThan(focusDistance(NYMPH.viewAt(aspect), NYMPH.L, finishedReach(NYMPH.surface, 0.1, NYMPH.L), FOV, aspect));
    }
    expect(CLOSEST_ZOOM_RADII).toBe(1.2);
    // On a phone, the bead decides the closest zoom: 1.2 of its radii.
    for (const aspect of [PHONE_UPRIGHT, PHONE_ON_ITS_SIDE]) {
      expect(cameraLimits(NYMPH.viewAt(aspect), NYMPH.r, NYMPH.reach.largest_mm, null, FOV, aspect).minDistance).toBeCloseTo(1.2 * 1.4, 3);
    }
  });

  it("would let the camera inside the bead on a phone if only the bare hook set the closest zoom", () => {
    for (const aspect of [PHONE_UPRIGHT, PHONE_ON_ITS_SIDE]) {
      expect(cameraLimits(NYMPH.viewAt(aspect), NYMPH.r, NYMPH.r, null, FOV, aspect).minDistance, `aspect ${aspect}`).toBeLessThan(BEAD.R);
    }
  });

  /**
   * Where the camera stands, looking at a station from `distance` away, with
   * the view turned `deg` from the side view about the upright: towards the
   * front of the fly (-X) when positive, towards the rear when negative. The
   * bead is a ball on the axis and the station is on the axis, so how far the
   * camera is from the bead depends only on the angle between its direction
   * and the axis: turning this one way covers looking from every side.
   */
  const turnedEye = (station: number, distance: number, deg: number): V3 => {
    const a = (deg * Math.PI) / 180;
    const s = stationPoint(station, NYMPH.L);
    return [s[0] - distance * Math.sin(a), s[1], s[2] - distance * Math.cos(a)];
  };
  /** The zoom range and clipping planes with a station focused, of the nymph or of the fly that ends at its thread. */
  const focusedAt = (station: number, aspect: number, fly = NYMPH) => cameraLimits(fly.viewAt(aspect), fly.r, fly.reach.largest_mm, finishedReach(fly.surface, station, fly.L), FOV, aspect);
  const PHONE = [PHONE_UPRIGHT, PHONE_ON_ITS_SIDE];
  /**
   * What a camera is inside of, if anything: the bead, or else what is wound behind it, which it is inside when it is nearer
   * the axis than the surface is at the camera's own station. Off the ends of the tying zone nothing is tied on.
   */
  const insideOf = (fly: typeof NYMPH, eye: V3): "bead" | "body" | null => {
    if (fromCentre(eye) < BEAD.R) return "bead";
    const station = eye[0] / fly.L;
    return station > 0 && station < 1 && Math.hypot(eye[1], eye[2]) < profileRadiusAt(fly.surface, station) ? "body" : null;
  };
  /** The first whole degree at which the camera at its closest is inside something, turned to the front (1) or to the rear (-1), and what it is inside of. */
  const firstInside = (fly: typeof NYMPH, station: number, aspect: number, way: 1 | -1): { deg: number; of: "bead" | "body" } | null => {
    const { minDistance } = focusedAt(station, aspect, fly);
    for (let deg = 0; deg <= 180; deg++) {
      const of = insideOf(fly, turnedEye(station, minDistance, way * deg));
      if (of !== null) return { deg, of };
    }
    return null;
  };

  it("from the side, keeps the camera at its closest outside the bead, near plane and all, whichever station is focused", () => {
    for (const aspect of PHONE) {
      for (let k = 0; k <= 100; k++) {
        const limits = focusedAt(k / 100, aspect);
        const eye = turnedEye(k / 100, limits.minDistance, 0);
        expect(fromCentre(eye), `station ${k / 100}`).toBeGreaterThan(BEAD.R);
        // The side view looks along +Z: every point of the bead is further in front of the camera than the near plane.
        const nearest = Math.min(...BEAD.points.map((point) => point[2] - eye[2]));
        expect(nearest, `station ${k / 100}`).toBeGreaterThan(limits.near);
      }
    }
  });

  it("focused under the bead's middle, from station 0.05 to 0.20, keeps the camera outside the bead however the view is turned", () => {
    for (const aspect of PHONE) {
      for (let k = 5; k <= 20; k++) {
        const { minDistance } = focusedAt(k / 100, aspect);
        // The ring there holds the camera further back than the bead's 1.2 radii.
        expect(minDistance, `station ${k / 100}`).toBeGreaterThan(CLOSEST_ZOOM_RADII * BEAD.R + 0.3);
        for (let deg = -180; deg < 180; deg += 5) expect(fromCentre(turnedEye(k / 100, minDistance, deg)), `station ${k / 100}, turned ${deg}`).toBeGreaterThan(BEAD.R);
      }
    }
  });

  it("does not keep a turned camera out of the nymph's bead beside the focused station, nor out of its body: the closest zoom is a distance from the point looked at (a known limit)", () => {
    for (const aspect of PHONE) {
      const at = (station: number, way: 1 | -1) => firstInside(NYMPH, station, aspect, way);
      // At the bead's front rim, turned to the rear, and just behind the bead, turned to the front. The ring round the rim
      // holds the camera at 1.73 mm at the first, and the ring round the cement on the whip finish at 2.488 mm at the other, and not at the bead's 1.68.
      expect(focusedAt(0, aspect).minDistance).toBeCloseTo(1.733, 3);
      expect(at(0, -1)).toEqual({ deg: 38, of: "bead" });
      expect(focusedAt(0.22, aspect).minDistance).toBeCloseTo(2.4878, 3);
      expect(at(0.22, 1)).toEqual({ deg: 70, of: "bead" });
      // In the middle of the thorax the bead is still what the camera meets first. At its rear end it is the wing case, for the
      // ring there goes round the thorax beside it, and holds the camera far enough out to pass the bead.
      expect(at(0.36, 1)).toEqual({ deg: 61, of: "bead" });
      expect(at(0.51, 1)).toEqual({ deg: 58, of: "body" });
      // Along the abdomen it is the body: right behind the thorax the wing case over it, which stands high, and then the body
      // itself with the crests of its rib, seen more and more nearly end on towards the rear, where it is thinner.
      expect(at(0.54, 1)).toEqual({ deg: 46, of: "body" });
      expect(at(0.7, 1)).toEqual({ deg: 65, of: "body" });
      expect(at(1, 1)).toEqual({ deg: 69, of: "body" });
      // Those are the least turns: from no stop of the slider is the camera inside the bead before 38 degrees or the body before 46.
      const all = Array.from({ length: 101 }, (_, k) => [at(k / 100, 1), at(k / 100, -1)]).flat();
      const least = (what: "bead" | "body") => Math.min(...all.flatMap((met) => (met?.of === what ? [met.deg] : [])));
      expect([least("bead"), least("body")]).toEqual([38, 46]);
    }
  });

  it("nor out of the bead on a fly that ends at its thread, from a smaller turn just behind it (a known limit)", () => {
    for (const aspect of PHONE) {
      // Station 0.21 is just behind the bead, where the lead comes out of it. The point looked at is 1.13 mm from the bead's
      // centre and the closest zoom 1.68 mm from that point: turned 35 degrees towards the front, the camera is inside the bead.
      const behind = focusedAt(0.21, aspect, THREADED).minDistance;
      expect(behind).toBeCloseTo(1.68, 2);
      expect(fromCentre(stationPoint(0.21, THREADED.L))).toBeCloseTo(1.13, 2);
      expect(fromCentre(turnedEye(0.21, behind, 34))).toBeGreaterThan(BEAD.R);
      expect(fromCentre(turnedEye(0.21, behind, 35))).toBeLessThan(BEAD.R);
      expect(fromCentre(turnedEye(0.21, behind, 90))).toBeLessThan(BEAD.R);
      // Turned the other way, towards the rear, it swings away from the bead.
      expect(fromCentre(turnedEye(0.21, behind, -60))).toBeGreaterThan(BEAD.R);
      // Station 0 is the bead's front rim. Turned 38 degrees towards the rear, the same.
      const front = focusedAt(0, aspect, THREADED).minDistance;
      expect(front).toBeCloseTo(1.733, 3);
      expect(fromCentre(turnedEye(0, front, -37))).toBeGreaterThan(BEAD.R);
      expect(fromCentre(turnedEye(0, front, -38))).toBeLessThan(BEAD.R);
    }
  });

  it("nor out of the wire and a thread that no body covers, seen nearly end on, which was so before there were beads (a known limit)", () => {
    /** Whether a camera is inside the surface of what is tied on: nearer the axis than the surface is at the camera's own station. */
    const inside = (eye: V3): boolean => Math.hypot(eye[1], eye[2]) < profileRadiusAt(THREADED.surface, stationAtX(eye[0], THREADED.L));
    // On a fly that ends at its thread, focused at station 0.6, where the surface is 0.27 mm from the axis, and turned towards
    // the rear, where there is nothing but thread.
    expect(profileRadiusAt(THREADED.surface, 0.6)).toBeCloseTo(0.27, 12);
    for (const aspect of PHONE) {
      const { minDistance } = focusedAt(0.6, aspect, THREADED);
      expect(inside(turnedEye(0.6, minDistance, -80)), `aspect ${aspect}`).toBe(false);
      expect(inside(turnedEye(0.6, minDistance, -83)), `aspect ${aspect}`).toBe(true);
    }
    // With the bare hook alone setting the closest zoom, as before the bead, an upright phone's camera came to 0.84 mm,
    // and was inside the same surface from a smaller turn.
    const before = cameraLimits(THREADED.bare, THREADED.r, THREADED.r, null, FOV, PHONE_UPRIGHT).minDistance;
    expect(before).toBeCloseTo(0.84, 2);
    expect(inside(turnedEye(0.6, before, -70))).toBe(false);
    expect(inside(turnedEye(0.6, before, -73))).toBe(true);
  });
});

describe("focus on a lead wire that no body covers: the nymph's, on a fly that ends at its thread", () => {
  /** The stations the slider can stop at where the coil is in view: from just behind the bead to the coil's rear end. */
  const OVER = Array.from({ length: 31 }, (_, k) => (20 + k) / 100);
  const PHONE = [PHONE_UPRIGHT, PHONE_ON_ITS_SIDE];
  /** The coil's outer radius: the shank's, and the wire's whole diameter. */
  const OUT = 0.24 + 0.38;
  const fromAxis = (p: V3): number => Math.hypot(p[1], p[2]);

  it("has the coil where the test expects it: from inside the bead to station 0.5, 1.24 mm across", () => {
    expect(THREADED.coils).toHaveLength(1);
    expect(LEAD.span.from).toBeLessThan(BEAD.span.to);
    expect(LEAD.span.to).toBe(0.5);
    expect(Math.max(...LEAD.points.map(fromAxis))).toBeCloseTo(OUT, 6);
    expect(OVER[0]).toBeGreaterThan(BEAD.span.to);
    expect(OVER.at(-1)).toBe(0.5);
    for (const station of OVER) expect(profileRadiusAt(THREADED.surface, station), `station ${station}`).toBeCloseTo(OUT, 12);
  });

  it("puts the ring round the coil, clear of it, at every station it is in view", () => {
    for (const station of OVER) {
      const ring = focusRing(finishedReach(THREADED.surface, station, THREADED.L));
      expect(ring.radius_mm - ring.thickness_mm, `station ${station}`).toBeGreaterThan(OUT + 0.05);
    }
    // Round the bare hook there, the ring would be buried in the lead.
    expect(focusRingReach_mm(THREADED.r)).toBeLessThan(OUT);
  });

  it("stands off the coil: further back than off a bare hook, and nearer than off the bead", () => {
    for (const aspect of [...ASPECTS, PHONE_ON_ITS_SIDE]) {
      const lead = focusDistance(THREADED.viewAt(aspect), THREADED.L, finishedReach(THREADED.surface, 0.4, THREADED.L), FOV, aspect);
      expect(lead, `aspect ${aspect}`).toBeGreaterThan(focusDistance(THREADED.bare, THREADED.L, THREADED.r, FOV, aspect));
      expect(lead, `aspect ${aspect}`).toBeLessThan(focusDistance(THREADED.viewAt(aspect), THREADED.L, finishedReach(THREADED.surface, 0.11, THREADED.L), FOV, aspect));
    }
  });

  it("fits the coil's whole height on screen at the focused station, at every aspect", () => {
    const station = 0.4;
    const s = stationPoint(station, THREADED.L);
    /** The furthest up or down the screen any point of the coil lies, within half a millimetre of the station, seen from the side from `distance` away. */
    const tallest = (distance: number, aspect: number): number => {
      const project = projector(sideEye(s, distance), s, aspect);
      return Math.max(...LEAD.points.filter((point) => Math.abs(point[0] - s[0]) < 0.5).map((point) => Math.abs(project(point)[1])));
    };
    for (const aspect of [...ASPECTS, PHONE_ON_ITS_SIDE]) {
      expect(tallest(focusDistance(THREADED.viewAt(aspect), THREADED.L, finishedReach(THREADED.surface, station, THREADED.L), FOV, aspect), aspect), `aspect ${aspect}`).toBeLessThan(0.9);
    }
    // In a very wide window, standing off the bare hook's radius would cut the coil off.
    expect(tallest(focusDistance(THREADED.bare, THREADED.L, THREADED.r, FOV, 3.9), 3.9)).toBeGreaterThan(1);
  });

  /** Where the camera stands, looking at a station from `distance` away, with the view turned `deg` from the side view about the upright, towards the front of the fly. */
  const turnedEye = (station: number, distance: number, deg: number): V3 => {
    const a = (deg * Math.PI) / 180;
    const s = stationPoint(station, THREADED.L);
    return [s[0] - distance * Math.sin(a), s[1], s[2] - distance * Math.cos(a)];
  };
  const closest = (station: number, aspect: number) => cameraLimits(THREADED.viewAt(aspect), THREADED.r, THREADED.reach.largest_mm, finishedReach(THREADED.surface, station, THREADED.L), FOV, aspect);

  it("from the side, keeps the camera at its closest outside the coil, near plane and all", () => {
    for (const aspect of PHONE) {
      for (const station of OVER) {
        const limits = closest(station, aspect);
        // The bead's 1.2 radii decide it here too: the coil's ring asks for less. Only at the first station, right beside the
        // bead, the ring has the bead's rim to clear, and asks for more.
        const closest_mm = station === OVER[0] ? 2.3456 : 1.68;
        expect(limits.minDistance, `station ${station}`).toBeCloseTo(closest_mm, 3);
        const eye = turnedEye(station, limits.minDistance, 0);
        const nearest = Math.min(...LEAD.points.map((point) => point[2] - eye[2]));
        expect(nearest, `station ${station}`).toBeCloseTo(closest_mm - OUT, 2);
        expect(nearest, `station ${station}`).toBeGreaterThan(limits.near);
      }
    }
  });

  it("does not keep a camera out of the coil seen nearly end on, from a turn of 69 degrees (a known limit)", () => {
    const inside = (eye: V3): boolean => fromAxis(eye) < profileRadiusAt(THREADED.surface, stationAtX(eye[0], THREADED.L));
    for (const aspect of PHONE) {
      // Two stations on the lead, and one on the thread just behind it, from where the turn is back towards the lead.
      for (const station of [0.4, 0.5, 0.6]) {
        const { minDistance } = closest(station, aspect);
        expect(inside(turnedEye(station, minDistance, 68)), `aspect ${aspect}, station ${station}`).toBe(false);
        expect(inside(turnedEye(station, minDistance, 69)), `aspect ${aspect}, station ${station}`).toBe(true);
      }
    }
  });
});

describe("the closest zoom while a station is focused", () => {
  /** Points all over the ring at a station: a torus round the x axis, 72 steps round the armature and 32 round the ring's own thickness. */
  const ringPoints = (s: V3, r: number): V3[] => {
    const { radius_mm: rho, thickness_mm: t } = focusRing(r);
    const points: V3[] = [];
    for (let i = 0; i < 72; i++) {
      for (let j = 0; j < 32; j++) {
        const a = (i * Math.PI) / 36;
        const b = (j * Math.PI) / 16;
        const out = rho + t * Math.cos(b);
        points.push([s[0] + t * Math.sin(b), s[1] + out * Math.cos(a), s[2] + out * Math.sin(a)]);
      }
    }
    return points;
  };
  /**
   * How much of the screen's width the ring at a station covers, seen from the side from `distance` away with the camera
   * looking at the station: 1 is the whole width. From there the ring is a bar down the middle of the screen, widest where
   * it is nearest the camera.
   */
  const ringAcross = (fly: { L: number }, station: number, r: number, distance: number, aspect: number): number => {
    const s = stationPoint(station, fly.L);
    const project = projector(sideEye(s, distance), s, aspect);
    return Math.max(...ringPoints(s, r).map((point) => Math.abs(project(point)[0])));
  };
  /** Every station the slider can stop at. */
  const STATIONS = Array.from({ length: 101 }, (_, k) => k / 100);
  const PHONES = [PHONE_UPRIGHT, PHONE_ON_ITS_SIDE];

  it("keeps the camera twenty of the ring's thicknesses from the ring", () => {
    expect(CLOSEST_ZOOM_RING_THICKNESSES).toBe(20);
    // A thin wire, the nymph's hook, a salmon double, a tube, and a 3 mm bead: the ring's centre line and twenty thicknesses.
    expect(focusRingClearance_mm(0.1)).toBeCloseTo(0.17 + 20 * 0.012, 12);
    expect(focusRingClearance_mm(0.24)).toBeCloseTo(0.36 + 20 * 0.0168, 12);
    expect(focusRingClearance_mm(0.85)).toBeCloseTo(0.97 + 20 * 0.0595, 12);
    expect(focusRingClearance_mm(1.5)).toBeCloseTo(1.62 + 20 * 0.06, 12);
    for (const r of [0.1, 0.24, 0.85, 1.5, 4]) {
      const ring = focusRing(r);
      expect((focusRingClearance_mm(r) - ring.radius_mm) / ring.thickness_mm, `radius ${r}`).toBeCloseTo(20, 9);
      // Further out than the ring reaches, so the camera is outside the ring.
      expect(focusRingClearance_mm(r), `radius ${r}`).toBeGreaterThan(focusRingReach_mm(r));
    }
    expect(() => focusRingClearance_mm(0)).toThrow(/surface's radius must be positive/);
  });

  it("goes round a ring that is clear of the finished nymph at every station, bead, body and all", () => {
    // The ring is drawn over the fly, so one that ran into it would still show, but it would no longer go round it.
    let least = { clear: Infinity, station: NaN };
    for (const station of STATIONS) {
      for (const [x, y, z] of ringPoints(stationPoint(station, NYMPH.L), finishedReach(NYMPH.surface, station, NYMPH.L))) {
        // Off the front of the tying zone and past its rear there is only the bare wire.
        const at = x / NYMPH.L;
        const clear = Math.hypot(y, z) - (at < 0 || at > 1 ? NYMPH.r : profileRadiusAt(NYMPH.surface, at));
        if (clear < least.clear) least = { clear, station };
      }
    }
    // The ring goes round the highest of what is at its station and right beside it. So nowhere does it come nearer than its
    // gap less its own thickness, though the surface steps up beside it: at the bead's front rim, at the rear edge of the
    // whip finish and at the rear end of the thorax.
    expect(least.clear).toBeGreaterThan(0.0599);
    expect(least.clear).toBeLessThan(0.0601);
  });

  it("goes round what steps up right beside its station too: by the station alone it would run into the thorax, right behind its rear end", () => {
    const station = 0.529;
    expect(profileRadiusAt(NYMPH.surface, station)).toBeLessThan(0.81);
    const beside = finishedReach(NYMPH.surface, station, NYMPH.L);
    expect(beside).toBeCloseTo(profileRadiusAt(NYMPH.surface, station - 0.06 / NYMPH.L), 12);
    /** How far a ring round this radius is from the surface, where it comes nearest. */
    const clearOf = (radius_mm: number) => Math.min(...ringPoints(stationPoint(station, NYMPH.L), radius_mm).map(([x, y, z]) => Math.hypot(y, z) - profileRadiusAt(NYMPH.surface, x / NYMPH.L)));
    // By 0.21 mm: the wing case stands that much over the ring there.
    expect(clearOf(profileRadiusAt(NYMPH.surface, station))).toBeLessThan(-0.1);
    expect(clearOf(beside)).toBeGreaterThan(0.0599);
  });

  it("looks for what steps up as far to either side as the thickest ring reaches, and no further", () => {
    const x_mm = 0.21 * NYMPH.L;
    const step = (at_mm: number) => (x: number) => (x >= at_mm ? 2 : 1);
    expect([mostBeside(step(x_mm + 0.0599), x_mm), mostBeside(step(x_mm + 0.0601), x_mm)]).toEqual([2, 1]);
    expect(mostBeside((x) => (x <= x_mm - 0.0599 ? 2 : 1), x_mm)).toBe(2);
    expect(Math.max(...[0.1, 0.24, 1, 1.5, 5].map((r) => focusRing(r).thickness_mm))).toBe(0.06);
    // Off either end of the zone the surface is the one at the end.
    expect(finishedReach(NYMPH.surface, 1, NYMPH.L)).toBeCloseTo(profileRadiusAt(NYMPH.surface, 1), 1);
  });

  it("is no nearer the ring than that, at every station of the nymph and of the Red Frances", () => {
    for (const fly of [NYMPH, FRANCES]) {
      for (const aspect of [...ASPECTS, ...PHONES]) {
        const unfocused = cameraLimits(fly.viewAt(aspect), fly.r, fly.reach.largest_mm, null, FOV, aspect);
        for (const station of STATIONS) {
          const r = finishedReach(fly.surface, station, fly.L);
          const ring = focusRing(r);
          const limits = cameraLimits(fly.viewAt(aspect), fly.r, fly.reach.largest_mm, r, FOV, aspect);
          const label = `${fly.name}, aspect ${aspect}, station ${station}`;
          expect((limits.minDistance - ring.radius_mm) / ring.thickness_mm, label).toBeGreaterThanOrEqual(20 - 1e-9);
          // A focus only ever moves the closest zoom out, and leaves the furthest where it was.
          expect(limits.minDistance, label).toBeGreaterThanOrEqual(unfocused.minDistance);
          expect(limits.minDistance, label).toBe(Math.max(unfocused.minDistance, focusRingClearance_mm(r)));
          expect(limits.maxDistance, label).toBe(unfocused.maxDistance);
          expect(limits.far, label).toBe(unfocused.far);
          // The near plane stays in front of the ring and of the surface at the station.
          expect(limits.near, label).toBeLessThan(limits.minDistance - focusRingReach_mm(r));
        }
      }
    }
  });

  it("on the nymph's bead is the ring's clearance, 2.72 mm from the axis, and behind it the body's ring decides where the body is thick, and the bead's 1.2 radii elsewhere", () => {
    for (const aspect of PHONES) {
      for (const fly of [THREADED, NYMPH]) {
        const at = (station: number) => cameraLimits(fly.viewAt(aspect), fly.r, fly.reach.largest_mm, finishedReach(fly.surface, station, fly.L), FOV, aspect).minDistance;
        // Station 0.11 is the bead's thickest place the slider can stop at.
        expect(profileRadiusAt(fly.surface, 0.11)).toBeCloseTo(1.4, 3);
        expect(at(0.11), `aspect ${aspect}`).toBeCloseTo(1.52 + 20 * 0.06, 3);
        // Where the body is more than 0.65 mm from the axis, at the thorax and along the front of the abdomen as far as the
        // crests of its rib are that high, its own ring holds the camera further out. Along the thinner rest of the abdomen the bead
        // decides, as it does all along a fly that ends at its thread.
        for (const station of [0.25, 0.3, 0.5, 0.7, 0.8, 0.9]) {
          const clearance = focusRingClearance_mm(finishedReach(fly.surface, station, fly.L));
          expect(clearance > 1.68, `aspect ${aspect}, station ${station}`).toBe(fly === NYMPH && station < 0.75);
          expect(at(station), `aspect ${aspect}, station ${station}`).toBeCloseTo(Math.max(1.2 * fly.reach.largest_mm, clearance), 5);
        }
      }
    }
  });

  it("leaves the ring a bar under a fifth of a phone's screen wide, at every station of the nymph", () => {
    for (const aspect of PHONES) {
      for (const station of STATIONS) {
        const r = finishedReach(NYMPH.surface, station, NYMPH.L);
        const { minDistance } = cameraLimits(NYMPH.viewAt(aspect), NYMPH.r, NYMPH.reach.largest_mm, r, FOV, aspect);
        expect(ringAcross(NYMPH, station, r, minDistance, aspect), `aspect ${aspect}, station ${station}`).toBeLessThan(0.2);
      }
    }
    // Upright, where the screen is narrowest, the ring round the bead is the widest of them: 18% of the width.
    const r = finishedReach(NYMPH.surface, 0.11, NYMPH.L);
    const { minDistance } = cameraLimits(NYMPH.viewAt(PHONE_UPRIGHT), NYMPH.r, NYMPH.reach.largest_mm, r, FOV, PHONE_UPRIGHT);
    expect(ringAcross(NYMPH, 0.11, r, minDistance, PHONE_UPRIGHT)).toBeGreaterThan(0.18);
    expect(ringAcross(NYMPH, 0.11, r, minDistance, PHONE_UPRIGHT)).toBeLessThan(0.19);
  });

  it("is needed for that: from the bead's 1.2 radii the ring round the bead covers an upright phone's whole screen", () => {
    const r = finishedReach(NYMPH.surface, 0.11, NYMPH.L);
    const { minDistance } = cameraLimits(NYMPH.viewAt(PHONE_UPRIGHT), NYMPH.r, NYMPH.reach.largest_mm, null, FOV, PHONE_UPRIGHT);
    expect(minDistance).toBeCloseTo(1.68, 3);
    // Three of its thicknesses from the camera, the ring reaches past both edges of the screen.
    expect((minDistance - focusRing(r).radius_mm) / focusRing(r).thickness_mm).toBeLessThan(3.01);
    expect(ringAcross(NYMPH, 0.11, r, minDistance, PHONE_UPRIGHT)).toBeGreaterThan(1);
    // On its side the screen is wider, and the ring covers a third of it.
    expect(ringAcross(NYMPH, 0.11, r, minDistance, PHONE_ON_ITS_SIDE)).toBeGreaterThan(0.3);
  });

  it("changes no bare armature in the library, nor the Red Frances as it is tied", () => {
    for (const a of LIBRARY) {
      for (const aspect of [...ASPECTS, ...PHONES]) {
        const label = `${a.name}, aspect ${aspect}`;
        const unfocused = cameraLimits(a.box, a.r, a.reach.largest_mm, null, FOV, aspect);
        expect(cameraLimits(a.box, a.r, a.reach.largest_mm, a.r, FOV, aspect), label).toEqual(unfocused);
        expect(focusRingClearance_mm(a.r), label).toBeLessThan(unfocused.minDistance);
      }
    }
    for (const aspect of [...ASPECTS, ...PHONES]) {
      const unfocused = cameraLimits(FRANCES.viewAt(aspect), FRANCES.r, FRANCES.reach.largest_mm, null, FOV, aspect);
      // Three radii of the bare tube, as before anything was tied on it.
      expect(unfocused.minDistance, `aspect ${aspect}`).toBe(3 * FRANCES.r);
      for (const station of STATIONS) {
        const r = finishedReach(FRANCES.surface, station, FRANCES.L);
        expect(cameraLimits(FRANCES.viewAt(aspect), FRANCES.r, FRANCES.reach.largest_mm, r, FOV, aspect), `aspect ${aspect}, station ${station}`).toEqual(unfocused);
      }
    }
  });

  it("never holds a focus back: the camera focuses from further away than its own ring's clearance", () => {
    for (const fly of [NYMPH, FRANCES]) {
      for (const aspect of [...ASPECTS, ...PHONES]) {
        for (const station of STATIONS) {
          const r = finishedReach(fly.surface, station, fly.L);
          expect(focusDistance(fly.viewAt(aspect), fly.L, r, FOV, aspect), `${fly.name}, aspect ${aspect}, station ${station}`).toBeGreaterThan(focusRingClearance_mm(r));
        }
      }
    }
    for (const a of LIBRARY) {
      for (const aspect of ASPECTS) expect(focusDistance(a.box, a.L, a.r, FOV, aspect), `${a.name}, aspect ${aspect}`).toBeGreaterThan(focusRingClearance_mm(a.r));
    }
  });
});

describe("a distance inside the zoom range", () => {
  const limits = { minDistance: 1.8, maxDistance: 140 };

  it("is the distance asked for when that is in range, and the nearest end of the range when it is not", () => {
    expect(withinLimits(5, limits)).toBe(5);
    expect(withinLimits(1.8, limits)).toBe(1.8);
    expect(withinLimits(140, limits)).toBe(140);
    expect(withinLimits(1.2, limits)).toBe(1.8);
    expect(withinLimits(0, limits)).toBe(1.8);
    expect(withinLimits(141, limits)).toBe(140);
    expect(withinLimits(Infinity, limits)).toBe(140);
  });

  it("leaves every focus on the nymph where it was asked for, at the aspects a phone has and the others in this file", () => {
    for (const aspect of [...ASPECTS, PHONE_UPRIGHT, PHONE_ON_ITS_SIDE]) {
      for (let k = 0; k <= 100; k++) {
        const r = finishedReach(NYMPH.surface, k / 100, NYMPH.L);
        const asked = focusDistance(NYMPH.viewAt(aspect), NYMPH.L, r, FOV, aspect);
        expect(withinLimits(asked, cameraLimits(NYMPH.viewAt(aspect), NYMPH.r, NYMPH.reach.largest_mm, r, FOV, aspect)), `aspect ${aspect}, station ${k / 100}`).toBe(asked);
      }
    }
  });

  it("holds a focus on a thread that no body covers at the closest zoom in a window five times as wide as it is tall", () => {
    // On a fly that ends at its thread. The thread is thin, so in so wide a window its focus stands nearer than 1.2 of the bead's radii.
    const r = finishedReach(THREADED.surface, 0.9, THREADED.L);
    expect(r).toBeCloseTo(0.27, 12);
    const asked = focusDistance(THREADED.viewAt(5), THREADED.L, r, FOV, 5);
    const limits5 = cameraLimits(THREADED.viewAt(5), THREADED.r, THREADED.reach.largest_mm, r, FOV, 5);
    expect(limits5.minDistance).toBeCloseTo(1.68, 3);
    expect(asked).toBeLessThan(limits5.minDistance);
    expect(asked).toBeGreaterThan(1.5);
    expect(withinLimits(asked, limits5)).toBe(limits5.minDistance);
    // The lead is thicker, and its ring already keeps the focus further out than that.
    expect(focusDistance(THREADED.viewAt(5), THREADED.L, finishedReach(THREADED.surface, 0.5, THREADED.L), FOV, 5)).toBeGreaterThan(limits5.minDistance);
  });
});

describe("isTap", () => {
  it("counts one pointer that stayed within the slop as a tap, wobble included", () => {
    expect(isTap(1, 0)).toBe(true);
    expect(isTap(1, 1)).toBe(true);
    expect(isTap(1, TAP_SLOP_PX)).toBe(true);
  });

  it("counts a press that travelled past the slop, or a second finger, as moving the view", () => {
    expect(isTap(1, TAP_SLOP_PX + 0.5)).toBe(false);
    expect(isTap(2, 0)).toBe(false);
    expect(isTap(0, 0)).toBe(false);
  });
});

describe("cameraLimits", () => {
  it("lets the tier zoom out to four whole fits and in to a few radii, with the near plane inside the closest zoom", () => {
    for (const a of LIBRARY) {
      for (const aspect of ASPECTS) {
        const fit = fitDistance(a.box, SIDE_VIEW, FOV, aspect);
        // On a bare armature the surface's largest radius is the armature's own, and the few radii decide.
        expect(a.reach.largest_mm).toBe(a.r);
        const limits = cameraLimits(a.box, a.r, a.reach.largest_mm, null, FOV, aspect);
        expect(limits.maxDistance).toBeCloseTo(4 * fit, 9);
        expect(limits.minDistance).toBeGreaterThanOrEqual(3 * a.r);
        expect(limits.minDistance).toBe(Math.max(3 * a.r, fit / 40));
        expect(limits.minDistance).toBeLessThan(focusDistance(a.box, a.L, a.r, FOV, aspect));
        expect(limits.near).toBeLessThan(limits.minDistance - a.r);
        expect(limits.far).toBeGreaterThan(limits.maxDistance + 2 * Math.hypot(...a.box.max.map((m, k) => m - a.box.min[k]!)));
      }
    }
  });
});

describe("approach", () => {
  it("closes 1 - exp(-dt / tau) of the gap, so two short frames equal one long one", () => {
    expect(approach(0)).toBe(0);
    expect(approach(-5)).toBe(0);
    expect(approach(MOVE_TAU_MS)).toBeCloseTo(1 - Math.exp(-1), 12);
    const twice = 1 - (1 - approach(8)) * (1 - approach(8));
    expect(twice).toBeCloseTo(approach(16), 12);
    expect(approach(3 * MOVE_TAU_MS)).toBeGreaterThan(0.95);
  });
});

describe("isDoubleTap", () => {
  const first = { time_ms: 1000, x_px: 100, y_px: 200 };
  it("counts a second tap close in time and place, including at the same instant", () => {
    expect(isDoubleTap(first, { time_ms: 1000 + DOUBLE_TAP_MS, x_px: 100 + DOUBLE_TAP_PX, y_px: 200 })).toBe(true);
    expect(isDoubleTap(first, { time_ms: 1000, x_px: 100, y_px: 200 })).toBe(true);
  });
  it("refuses a tap too late, too far away, before the first, or with no first tap", () => {
    expect(isDoubleTap(first, { time_ms: 1001 + DOUBLE_TAP_MS, x_px: 100, y_px: 200 })).toBe(false);
    expect(isDoubleTap(first, { time_ms: 1100, x_px: 100, y_px: 201 + DOUBLE_TAP_PX })).toBe(false);
    expect(isDoubleTap(first, { time_ms: 999, x_px: 100, y_px: 200 })).toBe(false);
    expect(isDoubleTap(null, first)).toBe(false);
  });
});
