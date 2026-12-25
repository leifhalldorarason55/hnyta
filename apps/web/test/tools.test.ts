/**
 * The tools as the scene draws them, on every kind of armature: what they are
 * for, that they go into nothing and leave the thread in hand alone, that they
 * are gone when nothing is cut, and that they cost the fly nothing. How they move
 * is in toolMotion.test.ts, and what they cut, as it is drawn, in cuts.test.ts.
 * The bobbin is in bobbin.test.ts, and only what it has in common with the others here.
 */
import { stackSteps, threadsInHand, TOOL_SIZE, withBobbin, type Vec3 } from "@hnyta/geometry";
import type { Step } from "@hnyta/schema";
import { BufferGeometry, Material, Matrix4, Mesh, Raycaster, ShaderLib, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { progressAt, revealAt } from "../src/play";
import type { SceneHand } from "../src/scene/InHandMesh";
import { surfaceReach } from "../src/scene/framing";
import { playLayers, reachOf, showAll } from "../src/scene/layers";
import { heldPoseOf } from "../src/scene/poses";
import type { Shaders } from "../src/scene/reveal";
import { sceneBox } from "../src/scene/sceneBox";
import { nearEye, TOOL_ORDER, type SceneTools } from "../src/scene/ToolMesh";
import { materials } from "../../../packages/geometry/test/fixtures";
import { otherFlies } from "../../../packages/geometry/test/otherFlies";
import { clear_mm, CUTS, every, FLIES, flyOf, frances, isSeen, NEEDLE, nymph, outsideOf, overOf, PIN, placesOf, spanOf, whileCut, type Fly } from "./toolFlies";

describe("what the tools are for", () => {
  it("the nymph has the scissors at its six cuts and the needle at its cement, on every armature, and the Red Frances the scissors for its thread", () => {
    for (const { name, tools } of FLIES.slice(0, -1)) {
      expect([tools.cuts.map(({ goes }) => goes), tools.drops.length], name).toEqual([["trim", "trim", "trim", "trim", "trim", "cut"], 1]);
      expect(new Set(tools.cuts.map(({ step }) => step)).size, name).toBe(6);
    }
    // The bobbin goes by every step from the first turn of thread on, and the needle by the last.
    expect(nymph.tools).toMatchObject({ step: 2, changedBy: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    // Its first thread's loose end is trimmed while the thread is still wound, and no scissors come for it.
    expect(frances.tools).toMatchObject({ step: 0, changedBy: [8], drops: [] });
    for (const { name, tools } of FLIES) expect(tools.threads, name).toHaveLength(1);
    expect(frances.tools.cuts.map(({ goes }) => goes)).toEqual(["cut"]);
    expect(frances.needle).toBeUndefined();
  });

  it("no tool comes for lead or copper, and what is done with those takes the time that it took", () => {
    for (const fly of FLIES) {
      const { steps, timeline } = fly.scene;
      const wires = timeline.parts.filter(({ step }) => ["wire", "wire_tie_in", "rib"].includes((steps[step] as { kind: string }).kind));
      expect(wires).toHaveLength(fly === frances ? 0 : fly.name.includes("no bead") || fly.name.includes(" a ") && !fly.name.includes("size") ? 2 : 3);
      for (const { step, start_s, end_s, stretches } of wires) {
        expect(stretches.map(({ move }) => move)).not.toContain("snip");
        expect(fly.tools.cuts.some((cut) => cut.step === step)).toBe(false);
        for (const time_s of every([start_s, end_s], 5)) {
          fly.show(time_s);
          expect([isSeen(fly.scissors.children[0]!), isSeen(fly.needle!)], `${fly.name}, ${time_s} s`).toEqual([false, false]);
          // Nor a bobbin for the lead, which is wound off no thread.
          if ((steps[step] as { kind: string }).kind === "wire") expect(fly.parts.mesh.visible, `${fly.name}, ${time_s} s`).toBe(false);
        }
      }
    }
    /** What the wire's own moves take, and not the thread's that bind it or tie it off. */
    const lasts = ([[1, "wind"], [1, "nip"], [1, "push"], [4, "bring"], [6, "take"], [6, "wind"], [6, "break"]] as const).map(([step, move]) => spanOf(nymph, step, move)).map(([from_s, to_s]) => to_s - from_s);
    expect(lasts).toEqual([3.38, 1.6, 0.8, 1.2, 1.2, 3, 1.8].map((time_s) => expect.closeTo(time_s, 2)));
    // Its turns go at an even pace from the first on.
    for (const step of [1, 6]) expect(nymph.scene.timeline.parts.find((part) => part.step === step)!.stretches.find(({ move }) => move === "wind")!.pace).toBeUndefined();
  });
});

describe("what the tools go into", () => {
  it.each(CUTS)("$name: the drawn blades go into nothing that is wound there and not into the hook, all the way in, shut and out", ({ fly, step, goes, name, cut: _, ...rest }) => {
    const over = overOf(fly.scene.steps[step]!);
    let least = Infinity;
    for (const time_s of every(whileCut({ fly, step, goes, name, cut: _, ...rest }), 50)) {
      fly.show(time_s);
      if (!isSeen(fly.scissors)) continue;
      for (const half of fly.scissors.children as Mesh[]) least = Math.min(least, clear_mm(fly, over, half, PIN));
    }
    expect(least).toBeGreaterThan(-0.05);
    // They are looked at where the fly is, and not somewhere else.
    expect(least).toBeLessThan(1.5);
  });

  it.each(FLIES.slice(0, -1))("$name: nor do the shanks and the loops, though they are not looked at when a cut is placed", (fly) => {
    for (const { step } of fly.tools.cuts) {
      fly.show(spanOf(fly, step, "snip")[1]);
      for (const half of fly.scissors.children as Mesh[]) expect(clear_mm(fly, overOf(fly.scene.steps[step]!), half), `step ${step + 1}`).toBeGreaterThan(-0.05);
    }
  });

  it.each(FLIES.slice(0, -1))("$name: the needle goes into nothing, on its way in and out", (fly) => {
    const [{ step }] = fly.tools.drops as [SceneTools["drops"][number]];
    const over = overOf(fly.scene.steps[step]!);
    let least = Infinity;
    for (const time_s of every([spanOf(fly, step, "touch")[0], spanOf(fly, step, "spread")[1]], 50)) {
      fly.show(time_s);
      if (isSeen(fly.needle!)) least = Math.min(least, clear_mm(fly, over, fly.needle!, NEEDLE));
    }
    expect(least).toBeGreaterThan(-0.05);
    // Its point is in the middle of the drop, and that lies on the thread.
    expect(least).toBeLessThan(0.3);
  });

  it("the point of the needle is in the drop that it brings, wherever that is", () => {
    const { scene, needle, drawn } = nymph;
    const [from_s, to_s] = spanOf(nymph, 12, "touch");
    const cement = drawn[scene.layers.findIndex(({ kind }) => kind === "cement")]!.mesh as Mesh;
    const { filmVertexCount, coat } = (scene.layers.find(({ kind }) => kind === "cement") as Extract<(typeof scene.layers)[number], { kind: "cement" }>).cement;
    for (const time_s of every([from_s + 0.02, to_s], 10)) {
      nymph.show(time_s, true);
      const ball = placesOf(cement).slice(filmVertexCount, coat.vertexCount);
      const [low, high] = [0, 1, 2].reduce<[number[], number[]]>(([a, b], axis) => [[...a, Math.min(...ball.map((point) => point[axis]!))], [...b, Math.max(...ball.map((point) => point[axis]!))]], [[], []]);
      needle!.updateWorldMatrix(true, false);
      const point = new Vector3().setFromMatrixPosition(needle!.matrixWorld).toArray();
      point.forEach((value, axis) => expect(value, `${time_s} s`).toBeCloseTo((low[axis]! + high[axis]!) / 2, 1));
    }
  });
});

describe("the thread in hand", () => {
  /** Where it is at a moment, as the scene has it. */
  const threadAt = ({ scene: { layers, timeline } }: Fly, time_s: number) => {
    const thread = layers.find(({ kind }) => kind === "hand") as SceneHand;
    const reveals = revealAt(timeline, progressAt(timeline, time_s));
    const parts = new Map(timeline.parts.map(({ step }, i) => [step, reveals[i]!]));
    const pose = heldPoseOf(thread, (step) => parts.get(step) ?? {});
    return pose && withBobbin(thread.hand, pose, pose.toward_deg);
  };
  /** Whether it goes through between the blades as they are drawn, from the tips to the pin: where it goes through their plane, past the edge of the one, or on it, and not yet at the other's. */
  const isBetween = (scissors: Object3D, { at, way, long_mm }: { readonly at: Vec3; readonly way: Vec3; readonly long_mm: number }): boolean => {
    scissors.updateWorldMatrix(true, true);
    const into = new Matrix4().copy(scissors.matrixWorld).invert();
    const [from, to] = [0, long_mm].map((far_mm) => new Vector3(...at).addScaledVector(new Vector3(...way), far_mm).applyMatrix4(into)) as [Vector3, Vector3];
    if (from.z * to.z > 1e-9) return false;
    const { x, y } = from.lerp(to, from.z / (from.z - to.z));
    const [moves] = scissors.children as [Mesh];
    // The pin is at PIN on the X axis, and the moving blade goes from there to its tip.
    const tip = new Vector3().applyMatrix4(moves.matrix);
    if (x < Math.min(0, tip.x) || x > PIN) return false;
    return y > -0.05 && y < (tip.y * (PIN - x)) / (PIN - tip.x);
  };

  it.each(CUTS.filter(({ goes }) => goes === "trim"))("$name: is never between the blades", ({ fly, step, goes }) => {
    let seen = 0;
    for (const time_s of every([spanOf(fly, step, "snip")[0], spanOf(fly, step, goes)[1]], 50)) {
      fly.show(time_s);
      if (!isSeen(fly.scissors)) continue;
      seen++;
      expect(isBetween(fly.scissors, threadAt(fly, time_s)!), `${time_s} s`).toBe(false);
    }
    expect(seen).toBeGreaterThan(60);
  });

  it.each(CUTS.filter(({ goes }) => goes === "cut"))("$name: is between them when it is cut itself, and hangs still by the time they are there", ({ fly, step }) => {
    const [from_s, to_s] = spanOf(fly, step, "snip");
    const there_s = from_s + 0.6 * (to_s - from_s);
    fly.show(there_s);
    expect(isBetween(fly.scissors, threadAt(fly, there_s)!)).toBe(true);
    // From before the tips of the scissors come within 2 mm of it.
    for (const time_s of every([from_s, to_s], 50)) {
      fly.show(time_s);
      const tips = new Vector3().setFromMatrixPosition(fly.scissors.matrix);
      const { cut } = fly.tools.cuts.find(({ goes }) => goes === "cut")!;
      if (isSeen(fly.scissors) && tips.distanceTo(new Vector3(...cut.at)) < 2) expect(threadAt(fly, time_s)!.held, `${time_s} s`).toBeLessThan(1e-9);
    }
  });
});

describe("when the tools are there", () => {
  /** How much is seen of the scissors and the needle. The bobbin is there with either (bobbin.test.ts). */
  const seenOf = ({ scissors, needle }: Fly): number[] => [scissors.children[0] as Mesh, needle].map((mesh) => (mesh && isSeen(mesh) ? (mesh.material as MeshStandardMaterial).opacity : 0));

  it.each(CUTS)("$name: the blades are shut in the first frame in which what they cut goes, and not before", ({ fly, step }) => {
    const [, met_s] = spanOf(fly, step, "snip");
    const [moves, stays] = fly.scissors.children as [Mesh, Mesh];
    fly.show(met_s - 1 / 60);
    expect(Math.abs(moves.rotation.z)).toBeGreaterThan(0.001);
    fly.show(met_s + 1 / 60);
    expect([isSeen(moves), isSeen(stays)]).toEqual([true, true]);
    expect([Math.abs(moves.rotation.z), moves.position.length()]).toEqual([0, 0]);
  });

  it.each(FLIES)("$name: come and go little by little, never two at once, and are gone from the finished fly", (fly) => {
    const { timeline } = fly.scene;
    let before = [0, 0];
    let [most, moments] = [0, 0];
    for (const time_s of every([0, timeline.total_s], 60)) {
      fly.show(time_s);
      const now = seenOf(fly);
      now.forEach((seen, i) => expect(Math.abs(seen - before[i]!), `${time_s} s`).toBeLessThan(0.5));
      expect(Math.min(...now), `${time_s} s`).toBe(0);
      if (Math.max(...now) > 0) moments++;
      [before, most] = [now, Math.max(most, ...now)];
    }
    expect(most).toBe(1);
    // Some 1.5 s for each.
    expect(moments / 60 / (fly.tools.cuts.length + fly.tools.drops.length)).toBeGreaterThan(1.3);
    expect(moments / 60 / (fly.tools.cuts.length + fly.tools.drops.length)).toBeLessThan(2.3);
    fly.show(timeline.total_s);
    expect(fly.parts.mesh.visible).toBe(false);
  });

  it("are the same at a moment however it was reached: from before it and from after it, in all of the tying", () => {
    const pictureAt = (time_s: number): unknown => {
      nymph.show(time_s);
      const { scissors, needle, bobbin, parts } = nymph;
      return [parts.mesh.visible, ...[...(scissors.children as Mesh[]), needle!, bobbin].map((mesh) => {
        if (!isSeen(mesh)) return "hidden";
        mesh.updateWorldMatrix(true, false);
        const { opacity, depthWrite } = mesh.material as MeshStandardMaterial;
        return [mesh.matrixWorld.toArray(), opacity, depthWrite];
      })];
    };
    const moments = every([0, nymph.scene.timeline.total_s], 10);
    const first = moments.map(pictureAt);
    expect(new Set(first.map((picture) => JSON.stringify(picture))).size).toBeGreaterThan(200);
    [...moments].reverse().forEach((time_s, i) => expect(pictureAt(time_s), `${time_s} s`).toEqual(first[moments.length - 1 - i]));
  });

  it("all show themselves for the one frame that makes their programs, also on the finished fly, and are gone again when it is shown", () => {
    nymph.show(nymph.scene.timeline.total_s);
    nymph.parts.warm!();
    expect([...(nymph.scissors.children as Mesh[]), nymph.needle!, nymph.bobbin].map(isSeen)).toEqual([true, true, true, true]);
    expect([...seenOf(nymph), nymph.bobbin.material.opacity]).toEqual([1, 1, 1]);
    nymph.show(nymph.scene.timeline.total_s);
    expect(nymph.parts.mesh.visible).toBe(false);
    // With all the rest of the fly, which is finished and stays so.
    const { drawn, scene: { timeline } } = nymph;
    showAll(drawn, revealAt(timeline, 1));
    expect([...(nymph.scissors.children as Mesh[]), nymph.needle!, nymph.bobbin].map(isSeen)).toEqual([true, true, true, true]);
    expect(drawn.map(({ mesh }) => mesh.visible)).toEqual(drawn.map(() => true));
    nymph.show(timeline.total_s, true);
    expect(nymph.parts.mesh.visible).toBe(false);
  });
});

describe("a fly with two threads", () => {
  // The second is taken in hand while the first still hangs, for nothing cuts that.
  const [{ pattern, geometry }] = otherFlies() as [ReturnType<typeof otherFlies>[number]];
  const wrap = (id: string, material: string, from: number, to: number): Step => ({ id, op: "thread_wrap", params: { material, from, to } });
  const steps: Step[] = [wrap("one", "thread_8_0_black", 0.2, 0.5), wrap("two", "thread_8_0_dark_brown", 0.5, 0.4), { id: "off", op: "whip_finish", params: { material: "thread_8_0_dark_brown", station: 0.35, turns: 3 } } as Step];
  const fly = flyOf({ name: "two threads", geometry, pattern: { ...pattern, steps } });
  const bobbins = fly.parts.mesh.children.slice(-2) as Mesh<BufferGeometry, MeshStandardMaterial>[];

  it("has a bobbin for each, with that thread's colour on its spool, and one of them in hand at a time: the first is put away as the second is taken up", () => {
    const hands = threadsInHand(stackSteps({ seed: 1, steps }, geometry, materials).steps, geometry, materials);
    expect(hands.map(({ until }) => until)).toEqual([1, undefined]);
    expect(fly.tools.threads.map(({ color }) => color)).toEqual(["thread_8_0_black", "thread_8_0_dark_brown"].map((id) => (materials[id] as { color: string }).color));
    const second_s = fly.scene.timeline.parts[1]!.start_s;
    const seenAt = (time_s: number): boolean[] => (fly.show(time_s), bobbins.map(isSeen));
    expect([second_s - 0.3, second_s - 0.01].map(seenAt)).toEqual([[true, false], [true, false]]);
    const both = every([second_s + 0.001, fly.scene.timeline.total_s], 30).map(seenAt);
    expect(both.every(([first]) => !first)).toBe(true);
    expect(both.some(([, second]) => second)).toBe(true);
  });
});

describe("what the tools leave alone", () => {
  const cutting = nymph.tools.cuts.map(({ step }) => spanOf(nymph, step, "snip")[1]);

  it("a tap goes past them to the fly", () => {
    for (const [time_s, half] of cutting.flatMap((time_s) => [[time_s, nymph.scissors.children[0] as Mesh], [time_s, nymph.bobbin]] as const)) {
      nymph.show(time_s);
      nymph.parts.mesh.updateMatrixWorld(true);
      expect(isSeen(half)).toBe(true);
      const blade = outsideOf(half, PIN).map((own) => own.clone().applyMatrix4(half.matrixWorld));
      const inside = blade[20]!.toArray();
      const ray = new Raycaster(new Vector3(inside[0], inside[1], -60), new Vector3(0, 0, 1));
      expect(ray.intersectObject(nymph.parts.mesh, true)).toEqual([]);
      // It is there to be hit: any other mesh in its place would be.
      const other = new Mesh(half.geometry, half.material);
      other.matrixAutoUpdate = false;
      other.matrix.copy(half.matrixWorld);
      other.updateMatrixWorld(true);
      const middle = new Vector3(...inside).lerp(blade[60]!, 0.5);
      expect(new Raycaster(middle.clone().setZ(-60), new Vector3(0, 0, 1)).intersectObject(other).length + new Raycaster(new Vector3(...inside).setZ(-60), new Vector3(0, 0, 1)).intersectObject(other).length).toBeGreaterThan(0);
    }
  });

  it.each(FLIES)("$name: the view of the whole fly and the ring round a place on it are the same with them as without", ({ scene, parts, drawn, tools }) => {
    const without = scene.layers.filter(({ kind }) => kind !== "tools");
    const [withThem, withoutThem] = [scene.layers, without].map((layers) => sceneBox(scene.armature, layers, surfaceReach(scene.surface), 35));
    expect(withThem).toEqual(withoutThem);
    const time_s = spanOf({ scene } as Fly, tools.cuts[0]!.step, "snip")[1];
    const reveals = revealAt(scene.timeline, progressAt(scene.timeline, time_s));
    for (const x_mm of [0, 1, 3, 6]) expect(reachOf(drawn, reveals, x_mm)).toBe(reachOf(drawn.filter((each) => each !== parts), reveals, x_mm));
  });

  // The bobbin is there while the scissors cut, so the tools have 848 triangles and one call more than when the scissors were alone.
  it("the whole picture stays under 150,000 triangles and 100 draw calls with every tool in it that is there at a time, and the tools under 2,100 of the one and 4 of the other", () => {
    const { drawn, scene, show, parts } = nymph;
    /** The triangles and the draw calls of what is seen. A mesh with groups is drawn once for each. Of a pair of meshes that have their strips in common one draws what the other leaves out, so they are counted once. */
    const costOf = (object: Object3D): [triangles: number, calls: number] => {
      let [triangles, calls] = [0, 0];
      const counted = new Set<unknown>();
      object.traverse((each) => {
        if (!(each instanceof Mesh) || !isSeen(each)) return;
        const geometry = each.geometry as BufferGeometry;
        const many = Math.min(geometry.drawRange.count, geometry.getIndex()!.count) / 3;
        if (many === 0) return;
        if (!counted.has(geometry.getIndex()) || object === parts.mesh) triangles += many;
        counted.add(geometry.getIndex());
        calls += Array.isArray(each.material) ? geometry.groups.length : 1;
      });
      return [triangles, calls];
    };
    let [mostOfAll, mostCalls, mostOfTools] = [0, 0, 0];
    for (const [from_s, to_s] of [...nymph.tools.cuts.map(({ step, goes }) => [spanOf(nymph, step, "snip")[0], spanOf(nymph, step, goes)[1]] as const), [spanOf(nymph, 12, "touch")[0], scene.timeline.total_s] as const]) {
      for (const time_s of every([from_s, to_s], 5)) {
        show(time_s, true);
        const all = drawn.map(({ mesh }) => costOf(mesh)).reduce(([a, b], [c, d]) => [a + c, b + d], [scene.armature.mesh.indices.length / 3, 1]);
        const own = costOf(parts.mesh);
        [mostOfAll, mostCalls, mostOfTools] = [Math.max(mostOfAll, all[0]), Math.max(mostCalls, all[1]), Math.max(mostOfTools, own[0])];
        expect(own[1]).toBeLessThan(4);
      }
    }
    expect(mostOfAll).toBeLessThan(150_000);
    expect(mostOfAll).toBeGreaterThan(120_000);
    expect(mostCalls).toBeLessThan(100);
    expect([mostOfTools, nymph.needle!.geometry.getIndex()!.count / 3]).toEqual([2 * 578 + 848, 300]);
  });
});

describe("how the tools are drawn", () => {
  it("at half their true size, after what is solid and before what is seen through, each part in its own colour", () => {
    expect(TOOL_SIZE).toBe(0.5);
    nymph.show(spanOf(nymph, 3, "snip")[1]);
    expect(new Vector3().setFromMatrixScale(nymph.scissors.matrix).toArray()).toEqual(Array(3).fill(expect.closeTo(TOOL_SIZE, 9)));
    for (const mesh of [...(nymph.scissors.children as Mesh[]), nymph.needle!, nymph.bobbin]) {
      expect([mesh.renderOrder, (mesh.material as Material).transparent]).toEqual([TOOL_ORDER, true]);
      const { array } = mesh.geometry.getAttribute("color");
      const colours = new Set(Array.from({ length: array.length / 3 }, (_, i) => array.slice(3 * i, 3 * i + 3).join()));
      expect(colours.size).toBe(mesh === nymph.needle ? 2 : mesh === nymph.bobbin ? 5 : 3);
    }
  });

  it("each hides what is behind it while it is whole, and not while it comes and goes", () => {
    const [half] = nymph.scissors.children as [Mesh<BufferGeometry, MeshStandardMaterial>];
    const [from_s, to_s] = spanOf(nymph, 3, "snip");
    nymph.show(from_s + 0.03);
    expect(half.material.opacity).toBeGreaterThan(0);
    expect([half.material.opacity < 1, half.material.depthWrite]).toEqual([true, false]);
    nymph.show(to_s);
    expect([half.material.opacity, half.material.depthWrite]).toEqual([1, true]);
  });

  it("they fade near the eye, by how far the fly is from it", () => {
    for (const mesh of [nymph.scissors.children[0] as Mesh<BufferGeometry, MeshStandardMaterial>, nymph.needle as Mesh<BufferGeometry, MeshStandardMaterial>, nymph.bobbin]) {
      const shaders: Shaders = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
      mesh.material.onBeforeCompile(shaders as never, undefined as never);
      // All that is as far along it is one distance from the eye, so that the inside of a mouth does not stay when the rest has gone.
      expect(shaders.vertexShader).toContain("vDeep = -(modelViewMatrix * vec4(position.x, 0.0, 0.0, 1.0)).z;");
      expect(shaders.fragmentShader).toContain("diffuseColor.a *= smoothstep(0.55, 0.72, vDeep / away) *");
      // The middle of the tying zone, with the eye 40 mm in front of the axis.
      const camera = { matrixWorldInverse: new Matrix4().makeTranslation(-3, 0, -40) };
      mesh.onBeforeRender(null as never, null as never, camera as never, null as never, null as never, null as never);
      expect((shaders.uniforms.away as { value: number }).value).toBeCloseTo(40, 9);
    }
  });

  it("one whose working end fades there hides nothing behind it, and one whose handle alone does hides it still", () => {
    // For an eye on the far side of the fly, where the mouth of the hanging bobbin is nearer to it than the fly is, and the tips of the scissors that cut the rope are not.
    expect([0.4, 0.55, 0.635, 0.72, 1].map(nearEye)).toEqual([0, 0, expect.closeTo(0.5, 9), 1, 1]);
    nymph.show(spanOf(nymph, 9, "snip")[1]);
    const writesFrom = (mesh: Mesh<BufferGeometry, MeshStandardMaterial>, eye_mm: number): boolean => {
      mesh.updateWorldMatrix(true, false);
      mesh.onBeforeRender(null as never, null as never, { matrixWorldInverse: new Matrix4().makeTranslation(0, 0, -eye_mm) } as never, null as never, null as never, null as never);
      return mesh.material.depthWrite;
    };
    const blade = nymph.scissors.children[1] as Mesh<BufferGeometry, MeshStandardMaterial>;
    expect([blade.material.opacity, nymph.bobbin.material.opacity]).toEqual([1, 1]);
    nymph.bobbin.updateWorldMatrix(true, false);
    const mouth_mm = new Vector3().setFromMatrixPosition(nymph.bobbin.matrixWorld).z;
    expect(mouth_mm).toBeGreaterThan(0.5);
    expect([40, 3 * mouth_mm].map((eye_mm) => writesFrom(nymph.bobbin, eye_mm))).toEqual([true, false]);
    expect([40, 3 * mouth_mm].map((eye_mm) => writesFrom(blade, eye_mm))).toEqual([true, true]);
  });

  it("are let go of with what they are drawn with", () => {
    const at = nymph.scene.layers.findIndex(({ kind }) => kind === "tools");
    const own = playLayers(nymph.scene.layers, nymph.scene.timeline, null)[at]!;
    const [scissors, needle, bobbin] = own.mesh.children as [Object3D, Mesh, Mesh];
    let freed = 0;
    for (const { geometry, material } of [scissors.children[0] as Mesh, needle, bobbin]) for (const each of [geometry, material as Material]) each.addEventListener("dispose", () => freed++);
    own.dispose();
    expect(freed).toBe(6);
  });
});
