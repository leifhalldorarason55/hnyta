import type { FiberBundle, WingPose } from "@hnyta/geometry";
import { BufferAttribute, MeshStandardMaterial } from "three";
import { isOn, segmentsFor } from "../play";
import { toBufferGeometry } from "./ArmatureMesh";
import { layerMesh, type Drawn } from "./drawn";
import { makeFibers, type SceneFibers } from "./FiberMesh";
import { underFibersLook } from "./look";
import { isWound, woundSpans } from "./reach";
import type { SceneShell } from "./ShellMesh";
import { addWindingFront, coveredAt, frontOf, reachedAt, SHELL_BEHIND, woundAt, type BodyEnds } from "./windingFront";
import { onChange, poseOf } from "./wingPose";

/** One drawn body of wound fibers, as the scene gets it: a shell, and the fibers on it. */
export interface SceneBody extends Omit<SceneShell, "kind" | "look"> {
  readonly kind: "body";
  readonly fibers: SceneFibers;
  /** How many times the fibers go round. */
  readonly turns: number;
  /** How far from the armature's axis the surface under the shell is, at a place along it. */
  readonly underAt: (x_mm: number) => number;
  /** Where the body comes down at its two ends. */
  readonly ends: BodyEnds;
  /** The index of the wing case step that presses the fibers down, if one does, and the fibers as they are under it in a pose. */
  readonly changedBy?: number;
  readonly pressedAt?: (pose: WingPose) => FiberBundle;
}

/**
 * Makes a body of wound fibers ready to draw: the fibers, and under them the
 * shell, which is the dark between them. The shell's typed arrays are shared
 * with the geometry package, not copied.
 *
 * It goes on by winding. The shell and the fibers follow one front, the end of
 * the band of fibers going round (windingFront.ts), so a plain shell's flat
 * disc is not needed: at its front the body comes down to what is under it.
 *
 * A wing case that is folded over it later presses its fibers down as it comes.
 */
export function makeBody(layer: SceneBody): Drawn {
  const { shell, turns, underAt, ends } = layer;
  const { u, ringCount, sides, positions } = shell;
  const front = frontOf(turns, ends);
  const geometry = toBufferGeometry(shell);
  geometry.setAttribute("u", new BufferAttribute(u, 1));
  geometry.setAttribute("under_mm", new BufferAttribute(Float32Array.from(u, (_, v) => underAt(positions[3 * v]!)), 1));
  const look = underFibersLook(layer.fibers.ramp, layer.fibers.iridescence);
  const material = new MeshStandardMaterial({
    color: look.color,
    metalness: look.metalness,
    roughness: look.roughness,
    // As a plain shell's (ShellMesh.ts).
    polygonOffset: layer.level,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = (shaders) => addWindingFront(shaders, front, SHELL_BEHIND);
  const mesh = layerMesh(geometry, material);
  const first_mm = positions[0]!;
  const fibers = makeFibers(layer.fibers, { front, underAt, span_mm: positions[3 * sides * (ringCount - 1)]! - first_mm }, layer.pressedAt !== undefined);
  mesh.add(...fibers.meshes);
  const spans = woundSpans(positions, ringCount, sides);
  /** Moves the fibers to where they are under the wing case, once for each pose of it. Its legs do not press them. */
  const press = onChange((fold: number, collar: number) => fibers.move(fold > 0 ? layer.pressedAt!({ fold, collar, sweep: 0 }) : layer.fibers.bundle), [0, 0]);
  return {
    mesh,
    show: (reveal, later) => {
      if (layer.pressedAt && later) {
        const { fold, collar } = poseOf(later);
        press(fold, collar);
      }
      const grown = reveal.grow ?? 1;
      mesh.visible = isOn(reveal);
      const wound = woundAt(grown, turns);
      front.wound.value = wound;
      // The indices hold the disc at the start, then the side piece by piece, then the disc at the end. What of them is past the front the shader leaves out.
      const reached = reachedAt(wound, turns);
      geometry.setDrawRange(0, reached < 1 ? 3 * (sides - 2) + 6 * sides * segmentsFor(u, ringCount, reached, sides) : shell.indices.length);
    },
    reachAt: (x_mm, reveal) => (isWound(spans, segmentsFor(u, ringCount, coveredAt(woundAt(reveal.grow ?? 1, turns), turns), sides), x_mm) ? layer.radiusAt(x_mm) : 0),
    dispose: () => {
      geometry.dispose();
      material.dispose();
      fibers.dispose();
    },
  };
}
