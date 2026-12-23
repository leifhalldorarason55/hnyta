import { BufferAttribute, FrontSide, MeshStandardMaterial } from "three";
import { isOn, segmentsFor } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type Drawn } from "./drawn";
import { FIBER_CHUNKS, makeFibers, type SceneFibers } from "./FiberMesh";
import { glassOf } from "./glass";
import { bodyGlass, shellLook, underFibersLook } from "./look";
import { onChange, type Pressing } from "./poses";
import { isWound, woundSpans } from "./reach";
import { giveLines, insertLines, type Shaders } from "./reveal";
import type { SceneShell } from "./ShellMesh";
import { addWindingFront, coveredAt, frontOf, reachedAt, SHELL_BEHIND, woundAt, type BodyEnds } from "./windingFront";

/** One drawn body of wound fibers, as the scene gets it: a shell, and the fibers on it. */
export interface SceneBody extends Omit<SceneShell, "kind" | "look"> {
  readonly kind: "body";
  readonly fibers: SceneFibers;
  /** How many times the fibers go round. */
  readonly turns: number;
  /** How far from the armature's axis the surface under the shell is, at a place along it. */
  readonly underAt: (x_mm: number) => number;
  /** The same without what is tied in on one side of the armature alone: what the body's front comes down to while it is wound. */
  readonly coreAt: (x_mm: number) => number;
  /** Where the body comes down at its two ends. */
  readonly ends: BodyEnds;
  /** The indices of the later steps that lay the fibers down, if any do, in their order: a rib or a wing case, and then whip finishes. And how each does, from where the one before it left them. */
  readonly changedBy?: readonly number[];
  readonly presses?: readonly Pressing[];
}

/**
 * Makes a body of wound fibers ready to draw: the fibers, and under them the
 * shell, which is the dark between them. The shell's typed arrays are shared
 * with the geometry package, not copied.
 *
 * It goes on by winding. The shell and the fibers follow one front, the end of
 * the band of fibers going round (windingFront.ts), so a plain shell's flat
 * disc is not needed: at its front the body comes down to what is under it.
 * The shell mirrors nothing, as a barbule does not (FiberMesh.ts). It keeps its
 * normals where its front comes down, so there it would be lit as if it were
 * seen edge on, and a lamp behind it showed on it as a grey patch.
 *
 * A rib that is wound over it later lays its fibers down beside the wire as it
 * comes by, a wing case that is folded over it presses them down, and so do the
 * turns of a whip finish beside its end.
 */
export function makeBody(layer: SceneBody): Drawn {
  const { shell, turns, underAt, coreAt, ends } = layer;
  const { u, ringCount, sides, positions } = shell;
  const front = frontOf(turns, ends);
  const geometry = toBufferGeometry(shell);
  geometry.setAttribute("u", new BufferAttribute(u, 1));
  geometry.setAttribute("under_mm", new BufferAttribute(Float32Array.from(u, (_, v) => underAt(positions[3 * v]!)), 1));
  geometry.setAttribute("core_mm", new BufferAttribute(Float32Array.from(u, (_, v) => coreAt(positions[3 * v]!)), 1));
  const look = underFibersLook(layer.fibers.ramp, layer.fibers.iridescence);
  const material = new MeshStandardMaterial({
    color: look.color,
    metalness: look.metalness,
    roughness: look.roughness,
    // Where it lies on what is under it, it is pulled forward by the smallest step in depth there is, twice, and no further where it is
    // seen edge on, as a plain shell is (ShellMesh.ts): there it would come through its own fibers and through a rib wound over them.
    polygonOffset: layer.level,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -2,
  });
  const lines = "body";
  const cut = (shaders: Shaders) => addWindingFront(shaders, front, SHELL_BEHIND);
  giveLines(material, lines, (shaders) => {
    cut(shaders);
    shaders.fragmentShader = insertLines(shaders.fragmentShader, FIBER_CHUNKS.fragmentLight, "\tmaterial.specularF90 = 0.0;\n\tmaterial.specularColorBlended = vec3(0.0);", "after");
  });
  // In X-ray the shell stands for the whole body, so it is in the colour of the fibers and not of the dark between them.
  const glass = glassOf(material, bodyGlass(shellLook(layer.fibers.ramp).color), FrontSide, cut, lines);
  const mesh = layerMesh(geometry, material);
  const first_mm = positions[0]!;
  const fibers = makeFibers(layer.fibers, { front, underAt, coreAt, span_mm: positions[3 * sides * (ringCount - 1)]! - first_mm }, layer.presses !== undefined);
  mesh.add(...fibers.meshes);
  const spans = woundSpans(positions, ringCount, sides);
  /** Moves the fibers to where a later step has them, once for each pose of it, or, with none, back to how they were wound. */
  const press = onChange<readonly number[]>((by, ...moves) => fibers.move(by === undefined ? layer.fibers.bundle : layer.presses![by]!.at(...moves)), []);
  return {
    mesh,
    show: (reveal, ...later) => {
      if (layer.presses) {
        // The last of them that has begun has the fibers now.
        const by = later.map(isOn).lastIndexOf(true);
        press(...(by < 0 ? [] : [by, ...layer.presses[by]!.poseOf(later[by]!)]));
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
    xray: { ...NO_XRAY, glass: [{ mesh, solid: material, worn: glass }], plainOnly: fibers.meshes },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      glass.dispose();
      fibers.dispose();
    },
  };
}
