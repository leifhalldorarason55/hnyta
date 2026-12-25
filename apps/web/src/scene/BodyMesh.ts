import type { BandPace, FiberBundle, PosedStrand, StrandPose } from "@hnyta/geometry";
import { BufferAttribute, FrontSide, Group, MeshStandardMaterial } from "three";
import { isOn, segmentsFor, type Reveal } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type Drawn, type DrawnMesh } from "./drawn";
import { FIBER_CHUNKS, makeFibers, type SceneFibers } from "./FiberMesh";
import type { V3 } from "./framing";
import { glassOf } from "./glass";
import { bodyGlass, shellLook, underFibersLook } from "./look";
import { onChange, strandPoseOf, tiePoseOf, type Pressing } from "./poses";
import { isWound, woundSpans } from "./reach";
import { giveLines, insertLines, type Shaders } from "./reveal";
import type { SceneShell } from "./ShellMesh";
import { heldAt, trimmedWideAt, wideAt } from "./TailMesh";
import { makeThread, type SceneThread } from "./ThreadMesh";
import { addWindingFront, BEGINS, coveredAt, flatAt, frontOf, reachedAt, settledAt, SHELL_BEHIND, woundAt, type BodyEnds } from "./windingFront";

/** What holds a drawn body at its two ends while it is wound and after, as the scene gets it. A body has as much of it as it has room for. */
export interface SceneTies {
  /** Its tie-in: what it is wound with, held where it starts, and the thread that binds that with its first `bindTurns` turns and is taken ahead with the rest of its `turns`. */
  readonly hold?: { readonly fibers: SceneFibers; readonly thread: SceneThread; readonly bindTurns: number; readonly turns: number };
  /** Its free end: as it hangs from the tie-in, and in any pose. With it, where it is twisted into a rope, the loop of thread it is twisted with, and what is left of it at the turns once it is cut. */
  readonly strand?: { readonly fibers: SceneFibers; readonly loop?: SceneFibers; readonly stub: SceneFibers; readonly at: (pose: StrandPose) => PosedStrand };
  /** The turns of thread that tie it off where it ends, and how much of its end they press flat, in turns of its fibers: none where they lie beside it. Of the shell that is `shellFlat`, so that it stays under the fibers beside them (windingFront.ts, shellClears). */
  readonly off?: { readonly thread: SceneThread; readonly flat: number; readonly shellFlat: number };
}

/** One drawn body of wound fibers, as the scene gets it: a shell, the fibers on it, and what holds them. */
export interface SceneBody extends Omit<SceneShell, "kind" | "look"> {
  readonly kind: "body";
  readonly fibers: SceneFibers;
  /** How many times the fibers go round. */
  readonly turns: number;
  /** How they go along the armature meanwhile, where that is not at one pace. */
  readonly pace?: BandPace;
  /** Which way round they go: 1 the thread's way, and -1 the other. */
  readonly sense: 1 | -1;
  /** How far from the armature's axis the surface under the shell is, at a place along it. */
  readonly underAt: (x_mm: number) => number;
  /** The same without what earlier steps tied in on one side of the armature alone, and with the body's own tie-in: what its front comes down to while it is wound. */
  readonly coreAt: (x_mm: number) => number;
  /** Where the body comes down at its two ends. */
  readonly ends: BodyEnds;
  readonly ties?: SceneTies;
  /** The indices of the steps that lay the fibers down, if any do, in their order: its own, where it is tied off, a rib or a wing case, and then whip finishes. And how each does, from where the one before it left them. */
  readonly changedBy?: readonly number[];
  readonly presses?: readonly Pressing[];
}

/** A drawn body: the shell, with the fibers on it under it, is one of the meshes in its group. */
export interface DrawnBody extends Drawn {
  readonly shell: DrawnMesh["mesh"];
}

/**
 * How far from its place what a body is wound with is held before it is laid
 * there, in the armature's own coordinates, in millimetres: under the hook and
 * out toward the tier. From there its free end comes to where it hangs without
 * going through a hook's point or bend, however the body is wound.
 */
export const HELD_MM: V3 = [0, -1.2, -1.4];

/**
 * Makes a body of wound fibers ready to draw: the fibers, and under them the
 * shell, which is the dark between them, and the ties that hold both. The
 * shell's typed arrays are shared with the geometry package, not copied.
 *
 * It begins with what it is wound with, the held fibers and their free end,
 * which come to their place as one piece. The thread binds them and is taken
 * ahead. That stays on the armature, and the body goes over it. The free end
 * is posed by the geometry package at every moment, and nothing of that is made
 * up here: it is held aside while thread is wound past it, is taken up, goes
 * round with the front of the body, goes in under the turns that tie the body
 * off, is lifted, and is cut. What is cut off goes with the hand, and the short
 * ends that are left slip in under the turns. After that neither is drawn
 * any more. The loop of thread that herls are twisted with is a part of it, drawn
 * as one more fiber, in the thread's colour, from when it is drawn out.
 *
 * It goes on by winding. The shell and the fibers follow one front, the end of
 * the band of fibers going round (windingFront.ts), so a plain shell's flat
 * disc is not needed: at its front the body comes down to what is under it.
 * The shell mirrors nothing, as a barbule does not (FiberMesh.ts). It keeps its
 * normals where its front comes down, so there it would be lit as if it were
 * seen edge on, and a lamp behind it showed on it as a grey patch.
 *
 * Once it is all wound the turns that tie it off come over its end. Its last
 * edge closes under them, and its fibers go down under them and beside them.
 * Where the turns lie on the body itself, the shell goes down there with them,
 * and beside them as far as the fibers over it do.
 *
 * A rib that is wound over it later lays its fibers down beside the wire as it
 * comes by, a wing case that is folded over it presses them down, and so do the
 * turns of a whip finish beside its end.
 */
export function makeBody(layer: SceneBody): DrawnBody {
  const { shell, turns, pace, sense, underAt, coreAt, ends, ties: { hold, strand, off } = {} } = layer;
  const { u, ringCount, sides, positions } = shell;
  const front = frontOf(turns, sense, ends, pace);
  /** The shell's own: the same front, and its end flat a little further. */
  const shellFront = { ...front, tied: { value: front.tied.value } };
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
  const cut = (shaders: Shaders) => addWindingFront(shaders, shellFront, SHELL_BEHIND);
  giveLines(material, lines, (shaders) => {
    cut(shaders);
    shaders.fragmentShader = insertLines(shaders.fragmentShader, FIBER_CHUNKS.fragmentLight, "\tmaterial.specularF90 = 0.0;\n\tmaterial.specularColorBlended = vec3(0.0);", "after");
  });
  // In X-ray the shell stands for the whole body, so it is in the colour of the fibers and not of the dark between them.
  const glass = glassOf(material, bodyGlass(shellLook(layer.fibers.ramp).color), FrontSide, cut, lines);
  const mesh = layerMesh(geometry, material);
  const first_mm = positions[0]!;
  const fibers = makeFibers(layer.fibers, { front, underAt, coreAt, span_mm: positions[3 * sides * (ringCount - 1)]! - first_mm, even: pace === undefined }, layer.presses !== undefined);
  mesh.add(...fibers.meshes);
  const [bound, tiedOff] = [hold && makeThread(hold.thread), off && makeThread(off.thread)];
  const [held, free, loop, stub] = [hold && makeFibers(hold.fibers), ...[strand?.fibers, strand?.loop, strand?.stub].map((some) => some && makeFibers(some, undefined, true))];
  // The body, its threads and the free end come and go one after another, so none of them can hang under another.
  const all = new Group();
  all.add(mesh, ...[bound, tiedOff].flatMap((thread) => (thread ? [thread.mesh] : [])), ...[held, free, loop, stub].flatMap((some) => some?.meshes ?? []));
  const spans = woundSpans(positions, ringCount, sides);
  /** How far on the turns of its two threads are, as a thread's mesh takes it. */
  const boundAt = ({ bind = 1, lead = 1 }: Reveal): Reveal => ({ wind: hold ? (bind * hold.bindTurns + lead * (hold.turns - hold.bindTurns)) / hold.turns : 0 });
  const tiedOffAt = (reveal: Reveal): Reveal => ({ wind: tiePoseOf(reveal) });
  /** How often the band has gone round, and how far its last edge has moved up by itself: as the turns come over it, or, where no turns do, as its free end is trimmed. */
  const windingOf = (reveal: Reveal): { readonly wound: number; readonly settled: number } => {
    const grown = reveal.grow ?? 1;
    return strand ? { wound: grown * turns, settled: settledAt(reveal.tie ?? reveal.trim ?? 1) } : { wound: woundAt(grown, turns), settled: 0 };
  };
  /** Moves the fibers to where its tie-off or a later step has them, once for each pose of it, or, with none, back to how they were wound. */
  const press = onChange<readonly number[]>((by, ...moves) => fibers.move(by === undefined ? layer.fibers.bundle : layer.presses![by]!.at(...moves)), []);
  const drawnOut = loop ? 0 : 1;
  const poseFree = onChange((take: number, wound: number, tie: number, lift: number, trim: number, aside: number, loopOut: number, twist: number) => {
    const posed = strand!.at({ take, wound, tie, lift, trim, aside, ...(loop && { loop: loopOut, twist }) });
    free!.move(posed);
    if (posed.loop) loop!.move({ barbs: posed.loop, barbules: strand!.loop!.bundle.barbules });
    if (posed.stub) stub!.move({ barbs: posed.stub, barbules: strand!.stub.bundle.barbules });
  }, [0, 0, 0, 0, 0, 0, drawnOut, drawnOut]);
  return {
    mesh: all,
    shell: mesh,
    show: (reveal, ...later) => {
      if (layer.presses) {
        // The last of them that has begun to lay the fibers down has them now. A body that grows has not begun to be tied off.
        const poses = layer.presses.map(({ poseOf }, i) => (later[i] && isOn(later[i]) ? poseOf(later[i]) : []));
        const by = poses.map((moves) => moves.some((share) => share > 0)).lastIndexOf(true);
        press(...(by < 0 ? [] : [by, ...poses[by]!]));
      }
      all.visible = isOn(reveal);
      // Its fibers go with the shell they are on. Whether they are drawn themselves is X-ray's to say.
      mesh.visible = all.visible && (reveal.grow ?? 1) > 0;
      const { wound, settled } = windingOf(reveal);
      front.wound.value = wound;
      for (const [{ tied }, flat] of [[front, off?.flat], [shellFront, off?.shellFlat]] as const) tied.value = [strand ? sense * BEGINS : 0, settled, flatAt(tiePoseOf(reveal), flat ?? 0)];
      bound?.show(boundAt(reveal));
      tiedOff?.show(tiedOffAt(reveal));
      const laid = reveal.lay ?? 1;
      for (const some of [held, free]) {
        if (!some) continue;
        for (const each of some.meshes) each.position.set(...heldAt(HELD_MM, laid));
        some.wide.value = wideAt(laid);
      }
      if (free) {
        const { take, wound: on, tie, lift, trim, aside, loop: loopOut = 1, twist = 1 } = strandPoseOf(reveal, turns, off !== undefined);
        free.wide.value *= trimmedWideAt(trim);
        for (const each of free.meshes) each.visible = trim < 1;
        if (loop) {
          loop.wide.value = trimmedWideAt(trim);
          for (const each of loop.meshes) each.visible = loopOut > 0 && trim < 1;
        }
        for (const each of stub!.meshes) each.visible = trim > 0 && trim < 1;
        if (all.visible && trim < 1) poseFree(take, on, tie, lift, trim, aside, loopOut, twist);
      }
      // The indices hold the disc at the start, then the side piece by piece, then the disc at the end. What of them is past the front the shader leaves out.
      const reached = reachedAt(wound, turns, pace);
      geometry.setDrawRange(0, reached < 1 ? 3 * (sides - 2) + 6 * sides * segmentsFor(u, ringCount, reached, sides) : shell.indices.length);
    },
    reachAt: (x_mm, reveal) => {
      const { wound, settled } = windingOf(reveal);
      const body_mm = isWound(spans, segmentsFor(u, ringCount, coveredAt(wound, turns, settled, pace), sides), x_mm) ? layer.radiusAt(x_mm) : 0;
      return Math.max(body_mm, bound?.reachAt(x_mm, boundAt(reveal)) ?? 0, tiedOff?.reachAt(x_mm, tiedOffAt(reveal)) ?? 0);
    },
    // The films lie over each other as what they stand for does: the thread that ties it in, the body over it, and the thread over the body's end. What the thread holds is solid, and so is the free end.
    xray: { ...NO_XRAY, glass: [...(bound?.xray.glass ?? []), { mesh, solid: material, worn: glass }, ...(tiedOff?.xray.glass ?? [])], plainOnly: fibers.meshes },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      glass.dispose();
      for (const part of [fibers, bound, tiedOff, held, free, loop, stub]) part?.dispose();
    },
  };
}
