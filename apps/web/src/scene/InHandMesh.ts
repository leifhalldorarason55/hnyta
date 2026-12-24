/**
 * The thread in hand as it is drawn: from the first turn of a thread until it is
 * cut, the tier sees where it leaves the hook. Where that is, which way the
 * thread goes from there and how long it is comes from the geometry package
 * (inhand.ts), and which moment of it is shown from poses.ts.
 *
 * It is two things:
 * - What lies on the hook between the turns that the steps draw themselves: the
 *   open turns of a long way, and the parts of a turn before and after a step's
 *   own. A flat ribbon, drawn as any thread is, as far as it is laid. It stays on
 *   the finished fly, under what comes after it. X-ray sees through it, as
 *   through any thread that goes over something.
 * - The free thread: a strip that faces the camera and is written again for each
 *   pose. It is held out from the hook while it is wound, and fades at the hand
 *   that is not shown. Between the turns it hangs down toward the foot of the
 *   picture, and fades just above the line of words there. What is in front of it
 *   hides it, and so the hook's lower part covers it for a moment, which is what
 *   shows that it hangs behind. Seen from above it goes away from the eye, and
 *   fades on the way, or it would be a short stick with a blunt end. X-ray leaves
 *   it solid: nothing goes round it.
 *
 * It is one thread's, from the step that starts it to the one that cuts it, so it
 * is told how far each of them is, as other layers are told of a step that changes
 * them (layers.ts, showLayers). A tap goes past it, and the view is not made any
 * wider for it (sceneBox.ts).
 */
import { AT_HAND_MM, freeThreadAt, type FreeThread, type ThreadInHand, type WrapGeometry } from "@hnyta/geometry";
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, Vector2, Vector3, type Camera, type WebGLRenderer } from "three";
import { isOn, segmentsFor, type Reveal } from "../play";
import { toBufferGeometry } from "./buffers";
import { NO_XRAY, type Drawn } from "./drawn";
import { FIBER_CHUNKS } from "./FiberMesh";
import { glassOf } from "./glass";
import { HAND_PT, ROUNDED_THREAD_FINISH, THREAD_FINISH, threadGlass } from "./look";
import { handPoseOf, onChange } from "./poses";
import { isWound, woundSpans } from "./reach";
import { addReveal, giveLines, insertLines, REVEAL_CHUNKS, type RevealUniform, type Shaders } from "./reveal";
import { glsl } from "./windingFront";

/** A thread in hand, as the scene gets it. */
export interface SceneHand {
  readonly kind: "hand";
  /** Changes whenever the thread does. */
  readonly key: string;
  /** The index of the step that starts it, in the pattern's steps. */
  readonly step: number;
  /** The indices of the later steps that wind it, and of the one from which another thread is in hand, in their order. */
  readonly changedBy: readonly number[];
  readonly hand: ThreadInHand;
  /** The long ways it is taken ahead on, each with the step it leads to and how far from the axis the surface is that it leaves. */
  readonly ways: readonly { readonly step: number; readonly wrap: WrapGeometry; readonly radiusAt: (x_mm: number) => number }[];
  /** The thread's colour, from the materials library. */
  readonly color: string;
}

/** A thread in hand made ready to draw: `mesh` holds what lies on the hook and the free thread. */
export interface DrawnHand extends Drawn {
  readonly laid: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly free: Mesh<BufferGeometry, MeshStandardMaterial>;
}

/** How many points the free thread is drawn with, and how many of them are where it fades while it is held. */
const POINTS = 14;
const FADING = 4;

/** Over how much of its end it fades while it is held, in millimetres. */
const FADES_MM = 1.2;

/** Longer than this it hangs, and fades over the last of its pieces alone, in millimetres. From the side the picture ends before that. */
const HANGS_FROM_MM = 5 * AT_HAND_MM;

/** Seen from below, the hanging thread comes at the eye. It fades from the first of these on, as a share of the way from the camera to where it leaves the hook, and is gone at the second. */
const NEAR = { fades: 0.45, gone: 0.25 } as const;

/** Seen from above, it goes away from the eye, and fades in the same way. From the side all of it is about as far away as where it leaves the hook, and none of it fades. */
const FAR = { fades: 1.4, gone: 3 } as const;

/** How far above the foot of the view it fades, and from where down it is gone, in points: above the line of words that lies there on a phone, and in X-ray everywhere (app.css). */
const FOOT_PT = { fades: 30, gone: 20 } as const;

/** How round it is lit: the most it is turned to the side at its two edges, as a sine. */
const ROUND = 0.9;

/** What the free thread's lines read. */
export interface HandUniforms {
  /** How many pixels a millimetre is on screen, one millimetre from the camera, and how many pixels a point is. */
  readonly pixels: RevealUniform;
  readonly dpr: RevealUniform;
  /** How far the camera is from where the thread leaves the hook, in millimetres. */
  readonly away: RevealUniform;
  /** The radius of the thread's cord. */
  readonly radius_mm: RevealUniform;
}

/**
 * Turns three.js's standard shaders into the free thread's: the vertices at a
 * point move apart, square to the thread and to the line to the camera, as wide
 * as the cord is and never less than HAND_PT. The fragment shader lights the
 * strip as a round cord, and fades it where the attribute `aside` says so, where
 * it is much nearer to the camera than the hook or much further away, and at the
 * foot of the view. `normal` holds the way the thread goes.
 */
export function addHand(shaders: Shaders, uniforms: HandUniforms): void {
  Object.assign(shaders.uniforms, uniforms);
  const vertex = insertLines(
    shaders.vertexShader,
    REVEAL_CHUNKS.vertexCommon,
    "attribute vec2 aside;\nuniform float pixels;\nuniform float dpr;\nuniform float radius_mm;\nvarying float vAcross;\nvarying float vSolid;\nvarying float vDeep;",
    "after",
  );
  shaders.vertexShader = insertLines(
    vertex,
    FIBER_CHUNKS.vertexProject,
    `	vec3 toward = normalize(-mvPosition.xyz);
	vec3 across = cross(vNormal, toward);
	float square = length(across);
	across = square > 1e-4 ? across / square : vec3(1.0, 0.0, 0.0);
	vDeep = -mvPosition.z;
	mvPosition.xyz += across * aside.x * max(radius_mm, ${glsl(HAND_PT / 2)} * dpr * max(vDeep, 1e-4) / pixels);
	vAcross = aside.x;
	vSolid = aside.y;
	gl_Position = projectionMatrix * mvPosition;`,
    "after",
  );
  let fragment = insertLines(shaders.fragmentShader, REVEAL_CHUNKS.fragmentCommon, "uniform float away;\nuniform float dpr;\nvarying float vAcross;\nvarying float vSolid;\nvarying float vDeep;", "after");
  fragment = insertLines(
    fragment,
    REVEAL_CHUNKS.fragmentClip,
    `	float asFar = vDeep / away;
	diffuseColor.a = vSolid * smoothstep(${glsl(NEAR.gone)}, ${glsl(NEAR.fades)}, asFar) * (1.0 - smoothstep(${glsl(FAR.fades)}, ${glsl(FAR.gone)}, asFar));
	diffuseColor.a *= smoothstep(${glsl(FOOT_PT.gone)} * dpr, ${glsl(FOOT_PT.fades)} * dpr, gl_FragCoord.y);
	if (diffuseColor.a < 0.01) discard;`,
    "before",
  );
  shaders.fragmentShader = insertLines(
    fragment,
    FIBER_CHUNKS.fragmentNormal,
    `	vec3 way = normalize(vNormal);
	vec3 toward = normalize(vViewPosition);
	vec3 across = cross(way, toward);
	float square = length(across);
	across = square > 1e-4 ? across / square : vec3(1.0, 0.0, 0.0);
	float off = ${glsl(ROUND)} * clamp(vAcross, -1.0, 1.0);
	normal = normalize(across * off + toward * sqrt(1.0 - off * off));`,
    "after",
  );
}

/** Where the free thread's points are along it, in millimetres, and how solid each is: closer together at the end that fades, and near the hook on one that hangs. */
export function pointsOf({ long_mm, gone }: Pick<FreeThread, "long_mm" | "gone">): readonly (readonly [along_mm: number, solid: number])[] {
  // It fades as it falls, and is gone before it has fallen all the way.
  const left = Math.max(0, 1 - 1.2 * gone);
  if (long_mm > HANGS_FROM_MM) return Array.from({ length: POINTS }, (_, k) => [(k / (POINTS - 1)) ** 3 * long_mm, k === POINTS - 1 ? 0 : left]);
  const fades_mm = Math.min(FADES_MM, long_mm / 2);
  const held = POINTS - FADING;
  return Array.from({ length: POINTS }, (_, k) =>
    k < held ? [((long_mm - fades_mm) * k) / (held - 1), left] : [long_mm - fades_mm + (fades_mm * (k - held + 1)) / FADING, left * (1 - (k - held + 1) / FADING)],
  );
}

/** Makes a thread in hand ready to draw. */
export function makeHand({ step, changedBy, hand, ways, color }: SceneHand): DrawnHand {
  const steps = [step, ...changedBy];
  const { pieces, laid } = hand;

  // What lies on the hook.
  const ribbon = toBufferGeometry(laid);
  ribbon.setAttribute("u", new BufferAttribute(laid.u, 1));
  const p: RevealUniform = { value: 0 };
  // In front of what it lies on by the smallest step in depth there is, as any thread is (ThreadMesh.ts).
  const solid = new MeshStandardMaterial({ color, ...THREAD_FINISH, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 });
  const cut = (shaders: Shaders) => addReveal(shaders, p);
  giveLines(solid, "reveal", cut);
  const glass = glassOf(solid, threadGlass(color), DoubleSide, cut, "reveal");
  const onHook = new Mesh(ribbon, solid);

  // The free thread.
  const strip = new BufferGeometry();
  const own = { position: 3, normal: 3, aside: 2 } as const;
  const attributes = Object.fromEntries(Object.entries(own).map(([name, size]) => [name, new BufferAttribute(new Float32Array(2 * POINTS * size), size).setUsage(DynamicDrawUsage)])) as Record<keyof typeof own, BufferAttribute>;
  for (const [name, attribute] of Object.entries(attributes)) strip.setAttribute(name, attribute);
  strip.setIndex(Array.from({ length: POINTS - 1 }, (_, k) => [2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3]).flat());
  const material = new MeshStandardMaterial({ color, ...ROUNDED_THREAD_FINISH, side: DoubleSide, transparent: true, forceSinglePass: true });
  const uniforms: HandUniforms = { pixels: { value: 1 }, dpr: { value: 1 }, away: { value: 1 }, radius_mm: { value: hand.radius_mm } };
  giveLines(material, "hand", (shaders) => addHand(shaders, uniforms));
  const free = new Mesh(strip, material);
  // It is written again for every pose, and most of it is out of the picture.
  free.frustumCulled = false;
  const size = new Vector2();
  const leaves = new Vector3();
  const seen = new Vector3();
  free.onBeforeRender = (renderer: WebGLRenderer, _scene: unknown, camera: Camera) => {
    uniforms.pixels.value = (camera.projectionMatrix.elements[5]! * renderer.getDrawingBufferSize(size).y) / 2;
    uniforms.dpr.value = renderer.getPixelRatio();
    uniforms.away.value = Math.max(1e-4, -seen.copy(leaves).applyMatrix4(free.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z);
  };

  const mesh = new Group();
  mesh.add(onHook, free);
  for (const each of [onHook, free]) each.raycast = () => undefined;

  const pose = onChange((piece: number, share: number) => {
    const now = freeThreadAt(hand, { piece, share });
    p.value = now.laid;
    ribbon.setDrawRange(0, pieces[piece]!.laidTo);
    free.visible = now.gone < 1;
    leaves.set(...now.at);
    pointsOf(now).forEach(([along_mm, solidly], k) => {
      for (const side of [0, 1]) {
        attributes.position.setXYZ(2 * k + side, now.at[0] + now.way[0] * along_mm, now.at[1] + now.way[1] * along_mm, now.at[2] + now.way[2] * along_mm);
        attributes.normal.setXYZ(2 * k + side, ...now.way);
        attributes.aside.setXY(2 * k + side, 2 * side - 1, solidly);
      }
    });
    for (const attribute of Object.values(attributes)) attribute.needsUpdate = true;
  }, [NaN, NaN]);
  const poseOf = (reveals: readonly Reveal[]) => handPoseOf(hand, (of) => reveals[steps.indexOf(of)] ?? {});

  const spans = ways.map(({ step: to, wrap, radiusAt }) => ({ wrap, radiusAt, spans: woundSpans(wrap.positions, wrap.sectionCount, 2), piece: pieces.findIndex(({ step: at, kind }) => at === to && kind === "ahead") }));
  return {
    mesh,
    laid: onHook,
    free,
    show: (...reveals) => {
      const now = poseOf(reveals);
      mesh.visible = now !== undefined;
      if (!now) return;
      pose(now.piece, now.share);
      // Once another thread is in hand this one is not, and what it has laid stays.
      const last = hand.until === undefined ? undefined : reveals[steps.indexOf(hand.until)];
      free.visible = freeThreadAt(hand, now).gone < 1 && !(last && isOn(last));
    },
    // The ring goes round what is wound on the armature: the long ways. What is less than a turn is not round it.
    reachAt: (x_mm, ...reveals) => {
      const now = poseOf(reveals);
      if (!now) return 0;
      const upTo = freeThreadAt(hand, now).laid;
      return spans.reduce((most, { wrap, radiusAt, spans: along, piece }) => (isWound(along, segmentsFor(wrap.u, wrap.sectionCount, upTo - piece), x_mm) ? Math.max(most, radiusAt(x_mm)) : most), 0);
    },
    xray: { ...NO_XRAY, glass: [{ mesh: onHook, solid, worn: glass }] },
    dispose: () => {
      for (const each of [ribbon, solid, glass, strip, material]) each.dispose();
    },
  };
}
