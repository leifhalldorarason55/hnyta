import { type Mesh, type RadiusProfile } from "@hnyta/geometry";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { Quaternion, Vector3, type DirectionalLight, type Group, type PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { countFrame, frameGap_s, holdLeft_s, isMoving, isSameHold, nextPlay, revealAt, turnedAt, type FrameCount, type PlayState, type Timeline } from "../play";
import type { View } from "../view";
import { ArmatureMesh } from "./ArmatureMesh";
import {
  approach,
  cameraLimits,
  centerOf,
  fitDistance,
  focusDistance,
  isDoubleTap,
  isInPicture,
  SIDE_VIEW,
  stationPoint,
  stationUnderTap,
  surfaceReach,
  towardTier,
  withinLimits,
  viewBox,
  type Framed,
  type Tap,
  type V3,
} from "./framing";
import { playLayers, reachOf, showAll, showLayers, type SceneLayer } from "./layers";
import { HEMISPHERE, type Look } from "./look";
import { controlsMay, isOtherPointer, pressDown, pressMove, pressUp, type Press } from "./press";
import { finishedReach, mostBeside, ringSurface } from "./reach";
import { makeRing } from "./ring";
import { sceneBox } from "./sceneBox";
import { skyFor } from "./sky";
import { setXray } from "./xray";

/** Vertical field of view of the camera, in degrees. */
export const FOV_DEG = 35;

/** Each press of + or - zooms by this factor. */
const KEY_ZOOM = 0.85;

export interface SceneArmature {
  /** Changes whenever the armature or its size changes. */
  readonly key: string;
  readonly mesh: Mesh;
  readonly look: Look;
  readonly tyingLength_mm: number;
  readonly bareRadius_mm: number;
}

/**
 * What the app and the scene share to play the tying. It is read and moved
 * on in every frame, so it is kept out of React's state: a frame changes it
 * without rendering the page again.
 */
export interface PlayerLink {
  /** The play state. While a step plays, each frame moves it on. */
  state: PlayState;
  /** When the last frame that moved the tying on was drawn, or null to start time afresh. */
  last_ms: number | null;
  /** Draws a frame. Set by the scene. */
  redraw: (() => void) | null;
  /** Whether the view shows any of the fly from one station to another, as the camera stands now. Set by the scene. */
  inPicture: ((stations: readonly [number, number]) => boolean) | null;
  /** Shows the progress outside the scene, as on a slider. Set by the app, and called every frame. */
  show: ((progress: number) => void) | null;
  /** Shows the frames drawn each second while the fly is played, about once a second. Set by the app if it shows them. */
  showFps: ((fps: number) => void) | null;
  /** The frames counted towards the next frame-rate reading. The app sets it back to none whenever the frame rate is asked for afresh. */
  fpsCount: FrameCount;
}

/** A request to focus on a station. A new id refocuses even on the same station. */
export interface FocusRequest {
  readonly station: number;
  readonly id: number;
}

export interface SceneProps {
  readonly armature: SceneArmature;
  /** What is tied on it, in the order it goes on. */
  readonly layers: readonly SceneLayer[];
  /** When each layer goes on. */
  readonly timeline: Timeline;
  /** The surface after the pattern's last step. The view is framed by it: the whole fly, a focused station and the closest zoom. */
  readonly surface: RadiusProfile;
  readonly player: PlayerLink;
  /** How the fly is looked at. A change draws one frame and does nothing else: the tying, the layers and the camera stay as they are. */
  readonly view: View;
  readonly focus: FocusRequest | null;
  /** Changing it frames the whole fly again, in side view. */
  readonly resetId: number;
  readonly reducedMotion: boolean;
  readonly onFocus: (station: number) => void;
  /**
   * The focusable element around the view that takes the keyboard: arrow keys
   * move the view, Shift and an arrow key turn it, + and - zoom. Without one,
   * the view has no keyboard control.
   */
  readonly keyTarget: HTMLElement | null;
}

/** Where a camera move is heading: the point looked at, the direction from it to the camera, and the distance. */
interface Goal {
  readonly target: Vector3;
  readonly direction: Vector3;
  readonly distance: number;
}

const v3 = (v: V3) => new Vector3(v[0], v[1], v[2]);
/** The direction from the target to a camera in side view: towards the tier, at -Z. */
const SIDE_DIRECTION = v3(SIDE_VIEW.forward).negate();

/** How the last pointer gesture on the view ended, so a click can tell a tap from the end of a drag. */
export interface GestureLog {
  /** Counts the gestures that have ended, so two taps can be told to be one after the other. */
  count: number;
  tapped: boolean;
}

function CameraRig({
  framed,
  armature,
  surface,
  largest_mm,
  focus,
  resetId,
  reducedMotion,
  keyTarget,
  gestures,
  player,
}: {
  /** What the whole-fly view is made for (viewBox). */
  framed: Framed;
  armature: SceneArmature;
  surface: RadiusProfile;
  /** The surface's largest radius. */
  largest_mm: number;
  focus: FocusRequest | null;
  resetId: number;
  reducedMotion: boolean;
  keyTarget: HTMLElement | null;
  gestures: RefObject<GestureLog>;
  player: PlayerLink;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const controlsRef = useRef<OrbitControls | null>(null);
  const headlight = useRef<DirectionalLight>(null);
  const goal = useRef<Goal | null>(null);
  const lastFrame_ms = useRef<number | null>(null);
  /** True while the view is the whole-fly fit and nobody has moved it, so a resize refits it. */
  const fitted = useRef(true);
  /** The focused station while nobody has moved the view since, so a resize refocuses it. */
  const focusedOn = useRef<number | null>(null);
  /** True while this component, not the tier, is updating the controls. */
  const selfUpdate = useRef(false);

  const updateControls = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    selfUpdate.current = true;
    controls.update();
    selfUpdate.current = false;
    // OrbitControls sets the camera's rotation after the world matrix was last updated, and a click
    // can be raycast before the next frame renders, so bring the matrix up to date now.
    controls.object.updateMatrixWorld();
  }, []);

  useEffect(() => {
    const canvas = gl.domElement;
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    // The keyboard can turn and move the view too: arrow keys pan, and with Shift or Ctrl they rotate.
    if (keyTarget) controls.listenToKeyEvents(keyTarget);
    // Any change the tier makes (pointer, wheel or keys) ends the fitted or focused view and any camera move.
    const onChange = () => {
      if (!selfUpdate.current) {
        fitted.current = false;
        focusedOn.current = null;
        goal.current = null;
      }
      invalidate();
    };
    // A tap must not move the view, but the controls turn it as soon as a pointer moves at all. So while
    // a gesture could still be a tap, they follow its pointers but may not turn the view (see controlsMay).
    // Once the gesture is past a tap, the view catches up at once.
    let press: Press | null = null;
    /** Every pointer that came down on the view and is down now, whichever gesture it started. */
    let onView: readonly number[] = [];
    const hold = () => {
      const may = controlsMay(press);
      controls.enableRotate = may.rotate;
      controls.enablePan = may.pan;
    };
    // Runs before the controls see a new gesture: they start one only if turning and moving are on.
    const onAnyPointerDown = (event: PointerEvent) => {
      if (event.isPrimary && event.target === canvas) {
        controls.enableRotate = true;
        controls.enablePan = true;
      }
    };
    // Runs after the controls have started the gesture.
    const onPointerDown = (event: PointerEvent) => {
      press = pressDown(press, event);
      if (!onView.includes(event.pointerId)) onView = [...onView, event.pointerId];
      hold();
    };
    // The controls take any finger's moves as their own, even a finger resting on the panel. The moves and
    // lifts of pointers that did not come down on the view are found here, before anything else sees them,
    // and kept from the controls further on, in onOtherPointer.
    let other: PointerEvent | null = null;
    // Runs before the controls see the move, so the move that ends a tap already turns the view.
    const onPointerMove = (event: PointerEvent) => {
      other = isOtherPointer(press, onView, event.pointerId) ? event : null;
      press = pressMove(press, event);
      hold();
    };
    const onPointerUp = (event: PointerEvent) => {
      other = isOtherPointer(press, onView, event.pointerId) ? event : null;
      onView = onView.filter((id) => id !== event.pointerId);
      const next = pressUp(press, event);
      press = next.press;
      if (next.ended) gestures.current = { count: gestures.current.count + 1, tapped: next.ended.tapped };
      hold();
    };
    // On the document, added before the controls add theirs at each gesture's start, so it runs first.
    // The page's own controls, such as the slider, have had the event by then.
    const onOtherPointer = (event: PointerEvent) => {
      if (event === other) event.stopImmediatePropagation();
    };
    // Keys are not a pointer: they may turn and move the view even while a pointer rests on it.
    const onAnyKeyDown = (event: KeyboardEvent) => {
      if (event.target === keyTarget) {
        controls.enableRotate = true;
        controls.enablePan = true;
      }
    };
    const onKey = (event: KeyboardEvent) => {
      // The controls have had the key by now: hold the view again if a pointer rests on it.
      hold();
      const zoom = event.key === "+" || event.key === "=" ? KEY_ZOOM : event.key === "-" || event.key === "_" ? 1 / KEY_ZOOM : 0;
      if (!zoom || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      const offset = camera.position.clone().sub(controls.target);
      const distance = Math.min(Math.max(offset.length() * zoom, controls.minDistance), controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(offset.normalize(), distance);
      controls.update();
    };
    // Rendering on demand means nothing redraws a restored context unless asked.
    const onRestored = () => invalidate();
    const doc = canvas.ownerDocument;
    const view = doc.defaultView;
    controls.addEventListener("change", onChange);
    view?.addEventListener("pointerdown", onAnyPointerDown, true);
    canvas.addEventListener("pointerdown", onPointerDown);
    view?.addEventListener("pointermove", onPointerMove, true);
    view?.addEventListener("pointerup", onPointerUp, true);
    view?.addEventListener("pointercancel", onPointerUp, true);
    doc.addEventListener("pointermove", onOtherPointer);
    doc.addEventListener("pointerup", onOtherPointer);
    view?.addEventListener("keydown", onAnyKeyDown, true);
    keyTarget?.addEventListener("keydown", onKey);
    canvas.addEventListener("webglcontextrestored", onRestored);
    controlsRef.current = controls;
    return () => {
      controls.removeEventListener("change", onChange);
      view?.removeEventListener("pointerdown", onAnyPointerDown, true);
      canvas.removeEventListener("pointerdown", onPointerDown);
      view?.removeEventListener("pointermove", onPointerMove, true);
      view?.removeEventListener("pointerup", onPointerUp, true);
      view?.removeEventListener("pointercancel", onPointerUp, true);
      doc.removeEventListener("pointermove", onOtherPointer);
      doc.removeEventListener("pointerup", onOtherPointer);
      view?.removeEventListener("keydown", onAnyKeyDown, true);
      keyTarget?.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (keyTarget) controls.stopListenToKeyEvents();
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gestures, gl, invalidate, keyTarget, updateControls]);

  const aspect = width > 0 && height > 0 ? width / height : 0;
  /** The box the whole-fly view shows in this window. Nothing is framed before the window has a size. */
  const box = useMemo(() => (aspect > 0 ? viewBox(framed, FOV_DEG, aspect) : framed.held), [aspect, framed]);
  /** The finished surface's radius at the focused station and right beside it, or null when no station is focused. The ring is never wider than one round that (reach.ts, ringSurface), so the camera is clear of it at every step. */
  const focusedRadius_mm = focus ? finishedReach(surface, focus.station, armature.tyingLength_mm) : null;

  /** Sets the zoom range and clipping planes for the current fly, window and focused station. */
  const applyLimits = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls || aspect <= 0) return;
    const limits = cameraLimits(box, armature.bareRadius_mm, largest_mm, focusedRadius_mm, FOV_DEG, aspect);
    controls.minDistance = limits.minDistance;
    controls.maxDistance = limits.maxDistance;
    camera.near = limits.near;
    camera.far = limits.far;
    camera.updateProjectionMatrix();
  }, [armature.bareRadius_mm, aspect, box, camera, focusedRadius_mm, largest_mm]);

  /** Moves the camera to a goal, at once or smoothly. The zoom range must be set for the goal first (applyLimits). */
  const moveTo = useCallback(
    (asked: Goal, animate: boolean) => {
      const controls = controlsRef.current;
      if (!controls) return;
      // The controls hold the camera inside the zoom range, so a goal outside it would never be reached.
      const next: Goal = { ...asked, distance: withinLimits(asked.distance, controls) };
      if (animate) {
        goal.current = next;
        lastFrame_ms.current = null;
      } else {
        goal.current = null;
        controls.target.copy(next.target);
        camera.position.copy(next.target).addScaledVector(next.direction, next.distance);
        updateControls();
      }
      invalidate();
    },
    [camera, invalidate, updateControls],
  );

  const fitWhole = useCallback(
    (animate: boolean) => {
      if (aspect <= 0) return;
      applyLimits();
      const distance = fitDistance(box, SIDE_VIEW, FOV_DEG, aspect);
      moveTo({ target: v3(centerOf(box)), direction: SIDE_DIRECTION.clone(), distance }, animate);
      fitted.current = true;
      focusedOn.current = null;
    },
    [applyLimits, aspect, box, moveTo],
  );

  // The effects below list only the value that should trigger them. The callbacks
  // they use read the latest props, and must not refire them when, say, a resize
  // gives fitWhole a new identity.

  // A new pattern, armature or size: frame the whole fly at once, in side view.
  useEffect(() => fitWhole(false), [armature.key]);

  // "Whole fly": frame it again, moving there smoothly.
  const firstReset = useRef(resetId);
  useEffect(() => {
    if (resetId !== firstReset.current) fitWhole(!reducedMotion);
  }, [resetId]);

  /** Frames a station, keeping the direction the tier is looking from. */
  const focusAt = useCallback(
    (station: number, animate: boolean) => {
      const controls = controlsRef.current;
      if (!controls || aspect <= 0) return;
      const direction = goal.current?.direction.clone() ?? camera.position.clone().sub(controls.target);
      if (direction.lengthSq() === 0) direction.copy(SIDE_DIRECTION);
      direction.normalize();
      // The camera stands off the surface at the station and right beside it: the bare armature's, or what is tied on there.
      const distance = focusDistance(box, armature.tyingLength_mm, finishedReach(surface, station, armature.tyingLength_mm), FOV_DEG, aspect);
      moveTo({ target: v3(stationPoint(station, armature.tyingLength_mm)), direction, distance }, animate);
      fitted.current = false;
      focusedOn.current = station;
    },
    [armature.tyingLength_mm, aspect, box, camera, moveTo, surface],
  );

  // three.js gives the canvas a whole number of pixels by rounding down, and draws on the nearest whole number of them. Once it has
  // drawn into something else and come back, it rounds down there too. In a view whose size on the screen is no whole number of pixels
  // the two are one apart, so the same moment would be another picture after the window changed size, or after another fly. Told to
  // come back now, it rounds down at once.
  const dpr = useThree((s) => s.viewport.dpr);
  useEffect(() => {
    gl.setRenderTarget(null);
    invalidate();
  }, [dpr, gl, height, invalidate, width]);

  // The window changed size: new zoom limits, with the camera brought inside them. A view nobody has
  // moved since it was fitted or focused is fitted or focused again for the new shape.
  useEffect(() => {
    if (fitted.current) {
      fitWhole(false);
    } else if (focusedOn.current !== null) {
      applyLimits();
      focusAt(focusedOn.current, goal.current !== null);
    } else {
      applyLimits();
      updateControls();
      invalidate();
    }
  }, [width, height]);

  // Focus on a station, or none any more. The ring sets how close the view may zoom, so the zoom range comes first.
  useEffect(() => {
    applyLimits();
    if (focus) focusAt(focus.station, !reducedMotion);
  }, [focus?.id]);

  useEffect(() => {
    player.inPicture = (stations) => isInPicture(stations, armature.tyingLength_mm, (place) => v3(place).project(camera).toArray());
    return () => {
      player.inPicture = null;
    };
  }, [armature.tyingLength_mm, camera, player]);

  // Moves swing the camera around the point it looks at, so it never passes through the armature.
  useFrame(() => {
    const controls = controlsRef.current;
    if (controls && headlight.current) {
      headlight.current.position.copy(camera.position);
      headlight.current.target.position.copy(controls.target);
      headlight.current.target.updateMatrixWorld();
    }
    const g = goal.current;
    if (!g || !controls) {
      lastFrame_ms.current = null;
      return;
    }
    const now = performance.now();
    const k = approach(lastFrame_ms.current === null ? 16 : Math.min(now - lastFrame_ms.current, 100));
    lastFrame_ms.current = now;
    const offset = camera.position.clone().sub(controls.target);
    let distance = offset.length();
    const direction = distance > 0 ? offset.divideScalar(distance) : g.direction.clone();
    controls.target.lerp(g.target, k);
    distance += (g.distance - distance) * k;
    const turn = new Quaternion().setFromUnitVectors(direction, g.direction);
    direction.applyQuaternion(new Quaternion().slerp(turn, k)).normalize();
    const done =
      controls.target.distanceTo(g.target) < 1e-4 * g.distance &&
      Math.abs(distance - g.distance) < 1e-4 * g.distance &&
      direction.angleTo(g.direction) < 1e-4;
    if (done) {
      controls.target.copy(g.target);
      camera.position.copy(g.target).addScaledVector(g.direction, g.distance);
      goal.current = null;
    } else {
      camera.position.copy(controls.target).addScaledVector(direction, distance);
    }
    updateControls();
    if (!done) invalidate();
  });

  return <directionalLight ref={headlight} intensity={1.1} />;
}

/**
 * What is tied on the armature, the ring round the focused station, and the
 * clock that plays it. While a step plays, every frame moves it on and asks for
 * the next frame. While it stays finished before it starts again, and paused,
 * frames are drawn only when something changes, and a timer ends the hold. A
 * tap on any layer is a tap on the fly. It also turns the fly where a step has
 * it turned (play.ts, Turning): stations are along the axis that goes round, so
 * a tap still finds the right one.
 */
function Layers({
  fly,
  layers,
  timeline,
  player,
  view,
  armature,
  surface,
  focus,
  onClick,
}: {
  /** All that is drawn of the fly, the armature too. */
  fly: RefObject<Group | null>;
  layers: readonly SceneLayer[];
  timeline: Timeline;
  player: PlayerLink;
  view: View;
  armature: SceneArmature;
  /** The surface after the pattern's last step. */
  surface: RadiusProfile;
  focus: FocusRequest | null;
  onClick: (event: ThreeEvent<MouseEvent>) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const drawn = useMemo(() => {
    // One sky for every metal bead, wire and tool, on this pattern and on the next: it outlives the layers (sky.ts, sharedSky).
    const sky = skyFor(layers.filter((layer) => "look" in layer));
    return playLayers(layers, timeline, sky);
  }, [layers, timeline]);
  /**
   * The layers of the flies shown before this one, the last at the end. They are freed only once this one has been drawn, and the last
   * is kept even then, until the next change of fly. three.js throws a program away with the last material that needs it, and this
   * fly and the next need much the same ones: making them all again would stop the page for a good part of a second.
   */
  const past = useRef<(typeof drawn)[]>([]);
  const freePast = useCallback((keep: number) => {
    for (const layers of past.current.splice(0, Math.max(0, past.current.length - keep))) for (const { dispose } of layers) dispose();
  }, []);
  useEffect(() => () => void past.current.push(drawn), [drawn]);
  useEffect(() => () => freePast(0), [freePast]);
  // The graphics card's programs are made now, while nothing moves. Left to itself three.js makes each on the first frame that shows
  // its layer, which is in the middle of the play, and the fly would halt for a moment just as a step starts.
  useEffect(() => {
    gl.compile(scene, camera);
  }, [camera, drawn, gl, scene]);
  /** The layers that have been drawn once each way (the start of each frame, below). */
  const warmed = useRef<typeof drawn | null>(null);
  const ring = useMemo(() => makeRing(armature.bareRadius_mm), [armature.bareRadius_mm]);
  useEffect(() => ring.dispose, [ring]);
  /** The timer that ends the hold, and the held state it was set for. */
  const hold = useRef<{ readonly state: PlayState; readonly timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(
    () => () => {
      if (hold.current) clearTimeout(hold.current.timer);
      hold.current = null;
    },
    [],
  );

  useEffect(() => {
    player.redraw = invalidate;
    invalidate();
    return () => {
      if (player.redraw === invalidate) player.redraw = null;
    };
  }, [invalidate, player]);
  useEffect(() => invalidate(), [invalidate, view]);

  useFrame(() => {
    // A graphics card makes a program in earnest only when something is drawn with it. So a new fly is drawn once in X-ray and once
    // without before it is first shown, or the play would halt for a moment where a step first draws something in a new way, and at
    // the first press of the X-ray button, because films have programs of their own. It is all of the fly, because a draw range of
    // nothing draws nothing, but on one pixel, and the frame below goes over it at once. It has to be the canvas: a program is made
    // for the colours of what it draws on. This comes before the clock is read, so that no step loses the time it takes.
    if (warmed.current !== drawn) {
      warmed.current = drawn;
      showAll(drawn, revealAt(timeline, 1));
      gl.setScissorTest(true);
      gl.setScissor(0, 0, 1, 1);
      for (const xray of [true, false]) {
        setXray(drawn, xray);
        gl.render(scene, camera);
      }
      gl.setScissorTest(false);
      freePast(1);
    }
    let state = player.state;
    const now = performance.now();
    if (isMoving(timeline, state)) {
      // The time since the last frame that moved the tying on. After a pause, the hold or a new start there is none: that time
      // was not spent drawing frames, so it neither moves the tying on nor counts towards the frame rate.
      const since = player.last_ms;
      state = nextPlay(state, { type: "tick", dt_s: frameGap_s(now, since), timeline });
      player.last_ms = now;
      player.state = state;
      if (player.showFps) {
        const { count, fps } = countFrame(player.fpsCount, now, since);
        player.fpsCount = count;
        if (fps !== null) player.showFps(fps);
      }
      // Moving, the next frame moves it on. At the step's end it holds: that frame shows it finished, and the timer below takes over.
      if (isMoving(timeline, state)) invalidate();
    } else {
      player.last_ms = null;
    }
    // One timer for each hold, set on the first frame that shows it, whatever drew that frame. Any change to the state, as a
    // pause, makes a timer set before it do nothing. Another speed alone does not: the hold goes on as it was.
    const left_s = holdLeft_s(timeline, state);
    if (hold.current && !isSameHold(hold.current.state, state)) {
      clearTimeout(hold.current.timer);
      hold.current = null;
    }
    if (left_s !== null && !hold.current) {
      const holding = state;
      const timer = setTimeout(() => {
        hold.current = null;
        if (!isSameHold(player.state, holding)) return;
        player.state = nextPlay(player.state, { type: "holdEnded", timeline });
        player.last_ms = null;
        invalidate();
      }, left_s * 1000);
      hold.current = { state: holding, timer };
    }
    const reveals = revealAt(timeline, state.progress);
    showLayers(drawn, reveals);
    if (fly.current) fly.current.rotation.x = towardTier(turnedAt(timeline, reveals));
    setXray(drawn, view === "xray");
    // The ring goes round what is on at the station and right beside it now, so on a bead it goes round the bead, once the bead is there.
    if (focus) {
      const reachNow = (x_mm: number) => Math.max(armature.bareRadius_mm, reachOf(drawn, reveals, x_mm));
      ring.fit(ringSurface(mostBeside(reachNow, focus.station * armature.tyingLength_mm), finishedReach(surface, focus.station, armature.tyingLength_mm)));
    }
    player.show?.(state.progress);
  });

  return (
    <>
      {drawn.map(({ key, mesh }) => (
        <primitive key={key} object={mesh} onClick={onClick} />
      ))}
      {focus && <primitive object={ring.mesh} position={stationPoint(focus.station, armature.tyingLength_mm)} />}
    </>
  );
}

export function Scene({ armature, layers, timeline, surface, player, view, focus, resetId, reducedMotion, onFocus, keyTarget }: SceneProps) {
  const reach = useMemo(() => surfaceReach(surface), [surface]);
  const framed = useMemo(() => sceneBox(armature, layers, reach, FOV_DEG), [armature, layers, reach]);
  const gestures = useRef<GestureLog>({ count: 0, tapped: false });
  const fly = useRef<Group>(null);
  /** The last tap on the armature or on anything tied on it, and which gesture it was. */
  const lastTap = useRef<{ readonly tap: Tap; readonly gesture: number } | null>(null);

  /** A tap on the armature or on anything tied on it: the second of two focuses on the station under it, if there is one there. */
  const onFlyClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      // The click that ends a drag is not a tap.
      const ended = gestures.current;
      if (!ended.tapped) {
        lastTap.current = null;
        return;
      }
      event.stopPropagation();
      const tap: Tap = { time_ms: event.nativeEvent.timeStamp, x_px: event.nativeEvent.clientX, y_px: event.nativeEvent.clientY };
      // Two taps make a double tap only if no other gesture came between them.
      const previous = lastTap.current?.gesture === ended.count - 1 ? lastTap.current.tap : null;
      if (isDoubleTap(previous, tap)) {
        lastTap.current = null;
        const { x, y, z } = event.point;
        const station = stationUnderTap([x, y, z], armature.tyingLength_mm, reach.largest_mm);
        if (station !== null) onFocus(station);
      } else {
        lastTap.current = { tap, gesture: ended.count };
      }
    },
    [armature.tyingLength_mm, onFocus, reach.largest_mm],
  );

  return (
    <Canvas frameloop="demand" dpr={[1, 2]} gl={{ alpha: true, antialias: true }} camera={{ fov: FOV_DEG, near: 0.02, far: 2000, position: [0, 0, -60] }}>
      <hemisphereLight args={[HEMISPHERE.sky, HEMISPHERE.ground, HEMISPHERE.intensity]} />
      <directionalLight position={[-20, 30, -40]} intensity={1.6} />
      <directionalLight position={[30, -10, 30]} intensity={0.6} />
      <group ref={fly}>
        <ArmatureMesh mesh={armature.mesh} look={armature.look} onClick={onFlyClick} />
        <Layers fly={fly} layers={layers} timeline={timeline} player={player} view={view} armature={armature} surface={surface} focus={focus} onClick={onFlyClick} />
      </group>
      <CameraRig
        framed={framed}
        armature={armature}
        surface={surface}
        largest_mm={reach.largest_mm}
        focus={focus}
        resetId={resetId}
        reducedMotion={reducedMotion}
        keyTarget={keyTarget}
        gestures={gestures}
        player={player}
      />
    </Canvas>
  );
}
