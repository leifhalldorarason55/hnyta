import { armatureMesh, buildArmature } from "@hnyta/geometry";
import { ArmatureLibraryFile } from "@hnyta/schema";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import {
  approach,
  boundsOf,
  cameraLimits,
  centerOf,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_PX,
  fitDistance,
  FIT_MARGIN,
  focusDistance,
  focusRing,
  focusRingReach_mm,
  focusSpan_mm,
  halfFov,
  isDoubleTap,
  isTap,
  MOVE_TAU_MS,
  SIDE_VIEW,
  stationAtX,
  stationPoint,
  TAP_SLOP_PX,
  type Box,
  type V3,
} from "../src/scene/framing";

const FOV = 35;
const ASPECTS = [0.45, 0.6, 1, 16 / 9, 3.9];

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
      box: boundsOf(armatureMesh(geometry).positions),
      L: geometry.tyingZone.length_mm,
      r: geometry.bareRadius_mm,
    };
  }),
);

const hookLike: Box = { min: [-1.8, -4.6, -0.3], max: [13.2, 0.9, 0.3] };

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

  it("refuses a bare radius that is not positive", () => {
    expect(() => focusRing(0)).toThrow(/bare radius/);
    expect(() => focusRing(Number.NaN)).toThrow(/bare radius/);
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
        const limits = cameraLimits(a.box, a.r, FOV, aspect);
        expect(limits.maxDistance).toBeCloseTo(4 * fit, 9);
        expect(limits.minDistance).toBeGreaterThanOrEqual(3 * a.r);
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
