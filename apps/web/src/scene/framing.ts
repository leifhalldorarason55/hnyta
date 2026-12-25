/**
 * Camera framing for the scene, as plain math so it can be tested without a
 * renderer. Millimetres, in the geometry package's coordinates: +X runs
 * rearward along the tying zone, +Y points away from the hook point, and a
 * right-handed tier looks from -Z, so the side view puts the eye on the right.
 *
 * What is tied on the armature is framed by the surface it leaves: the radius
 * profile after the pattern's last step (the step runner's `surface`). The
 * whole fly's box holds that surface, the camera at a focused station stands
 * off it, and the closest zoom is set by its largest radius (cameraLimits says
 * what that does and does not keep the camera out of), and stays clear of the
 * ring while a station is focused. On a bare armature that surface is the
 * armature's own.
 *
 * That surface is the finished fly's from the start, so the view stays where
 * it is while the steps go on. Only the ring follows what is on at the moment
 * (reach.ts). Something that slides on comes from outside the fly, and the
 * view holds its whole way too, unless that would make the fly much smaller
 * (framedBox). For fibers that only swing past on their way over the fly it
 * makes a little room, and what that does not hold leaves the picture for a
 * moment (viewBox).
 */

export type V3 = readonly [number, number, number];

export interface Box {
  readonly min: V3;
  readonly max: V3;
}

/** The camera's orientation: unit vectors for screen right, screen up, and the direction it looks. */
export interface Basis {
  readonly right: V3;
  readonly up: V3;
  readonly forward: V3;
}

/** The side view from the tier's seat: looking along +Z with +Y up, so +X (rearward) is to the left. */
export const SIDE_VIEW: Basis = { right: [-1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };

/** Room left around what is framed, as a factor on its half size. */
export const FIT_MARGIN = 1.12;

/**
 * Time constant of camera moves, in milliseconds: each frame closes the gap to
 * the goal by 1 - exp(-dt / tau), so a move is 95% done after about three tau,
 * whatever the frame rate, and a new goal mid-move just bends the path.
 */
export const MOVE_TAU_MS = 110;

/** The share of the remaining gap a camera move closes in a frame that took dt_ms. */
export function approach(dt_ms: number, tau_ms = MOVE_TAU_MS): number {
  return dt_ms <= 0 ? 0 : 1 - Math.exp(-dt_ms / tau_ms);
}

/** The turn round the armature's axis, in radians, that takes the fly's top so many degrees toward the tier, who looks from -Z (play.ts, Turning). */
export const towardTier = (deg: number): number => (-deg * Math.PI) / 180;

/** Packed x, y, z positions on a fly that is turned so far toward the tier. */
export function turnedPlaces(positions: Float32Array, deg: number): Float32Array {
  if (deg === 0) return positions;
  const [sin, cos] = [Math.sin(towardTier(deg)), Math.cos(towardTier(deg))];
  return positions.map((value, i) => (i % 3 === 0 ? value : i % 3 === 1 ? value * cos - positions[i + 1]! * sin : positions[i - 1]! * sin + value * cos));
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The axis-aligned box around packed x, y, z positions. */
export function boundsOf(positions: ArrayLike<number>): Box {
  if (positions.length < 3 || positions.length % 3 !== 0) throw new Error(`positions must hold whole x, y, z triples, got ${positions.length} numbers`);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
  }
  return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
}

export function centerOf(box: Box): V3 {
  return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
}

/**
 * How far a surface reaches from the armature's axis. The surface is the
 * geometry package's radius profile: at each sample a regular hexagon with
 * rounded corners and one flat on top, `radii_mm` to its corners and
 * `cornerRadii_mm` the radius they are rounded with. Where the two are equal
 * the surface is round.
 */
export interface SurfaceReach {
  /** The surface's largest radius. It reaches this far along Z, towards the tier and away, round or hexagonal. */
  readonly largest_mm: number;
  /** How far it reaches along Y, up and down: as far as its radius where it is round, and to its flats where it is hexagonal. */
  readonly upDown_mm: number;
}

/** A hexagon's flats lie this share of the way out to its corners: cos 30 degrees. */
const HEX_FLAT = Math.sqrt(3) / 2;

export function surfaceReach(surface: { readonly radii_mm: ArrayLike<number>; readonly cornerRadii_mm: ArrayLike<number> }): SurfaceReach {
  const { radii_mm, cornerRadii_mm } = surface;
  if (radii_mm.length === 0 || cornerRadii_mm.length !== radii_mm.length) {
    throw new Error(`a surface has at least one radius and as many corner radii, got ${radii_mm.length} and ${cornerRadii_mm.length}`);
  }
  let largest_mm = 0;
  let upDown_mm = 0;
  for (let i = 0; i < radii_mm.length; i++) {
    const radius = radii_mm[i]!;
    const corner = cornerRadii_mm[i]!;
    largest_mm = Math.max(largest_mm, radius);
    upDown_mm = Math.max(upDown_mm, (radius - corner) * HEX_FLAT + corner);
  }
  return { largest_mm, upDown_mm };
}

/**
 * The box round the whole fly: the armature's own box, grown to hold the
 * surface of what is tied on it. The tying zone runs from the origin along
 * +X, and the surface reaches `reach` from it, so the box grows to hold that.
 * A bare armature's box holds its own surface already, and comes back as it
 * was but for the rounding of its mesh.
 */
export function wholeBox(armature: Box, tyingLength_mm: number, reach: SurfaceReach): Box {
  if (!(tyingLength_mm > 0)) throw new Error(`a tying length must be positive, got ${tyingLength_mm}`);
  const { largest_mm: z, upDown_mm: y } = reach;
  return {
    min: [Math.min(armature.min[0], 0), Math.min(armature.min[1], -y), Math.min(armature.min[2], -z)],
    max: [Math.max(armature.max[0], tyingLength_mm), Math.max(armature.max[1], y), Math.max(armature.max[2], z)],
  };
}

/** The smallest box that holds both. */
export function boxOfBoth(a: Box, b: Box): Box {
  return {
    min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
    max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
  };
}

/** How many places along its way something that slides on is looked at, after the first. */
const WAY_PLACES = 128;

/**
 * The box round the whole way of something that slides on: a ball of this
 * radius whose centre is at `centreAt` when it is a share of the way along,
 * from 0 to 1. Between two of the places looked at the way is taken as
 * straight. Round a hook's bend that is short by a hundredth of a millimetre
 * at most, far inside FIT_MARGIN.
 */
export function wayBox(centreAt: (share: number) => V3, radius_mm: number): Box {
  const around = (share: number): Box => {
    const [x, y, z] = centreAt(share);
    return { min: [x - radius_mm, y - radius_mm, z - radius_mm], max: [x + radius_mm, y + radius_mm, z + radius_mm] };
  };
  let box = around(0);
  for (let i = 1; i <= WAY_PLACES; i++) box = boxOfBoth(box, around(i / WAY_PLACES));
  return box;
}

/** Half the vertical and horizontal fields of view, in radians, for a vertical fov in degrees and a width / height aspect. */
export function halfFov(fovDeg: number, aspect: number): { vertical: number; horizontal: number } {
  if (!(fovDeg > 0 && fovDeg < 180)) throw new Error(`a field of view runs between 0 and 180 degrees, got ${fovDeg}`);
  if (!(aspect > 0)) throw new Error(`an aspect ratio must be positive, got ${aspect}`);
  const vertical = (fovDeg * Math.PI) / 360;
  return { vertical, horizontal: Math.atan(Math.tan(vertical) * aspect) };
}

/**
 * How far from the box's centre a camera looking along `basis.forward` must
 * stand for every corner of the box to fit on screen with `margin` to spare.
 * It uses whichever field of view is narrower, so a portrait phone backs the
 * camera off until the whole length fits across.
 */
export function fitDistance(box: Box, basis: Basis, fovDeg: number, aspect: number, margin = FIT_MARGIN): number {
  const { vertical, horizontal } = halfFov(fovDeg, aspect);
  const tanH = Math.tan(horizontal);
  const tanV = Math.tan(vertical);
  const c = centerOf(box);
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    const corner: V3 = [
      (i & 1 ? box.max[0] : box.min[0]) - c[0],
      (i & 2 ? box.max[1] : box.min[1]) - c[1],
      (i & 4 ? box.max[2] : box.min[2]) - c[2],
    ];
    const x = Math.abs(dot(corner, basis.right)) * margin;
    const y = Math.abs(dot(corner, basis.up)) * margin;
    const z = dot(corner, basis.forward); // how much nearer the camera's far side this corner is
    distance = Math.max(distance, x / tanH - z, y / tanV - z);
  }
  return distance;
}

/** How many times leastHeight halves the heights it looks between. */
const HEIGHT_HALVINGS = 40;

/**
 * The least height of a view this wide in which the width still decides how
 * large the box is drawn from the side: lower than that, the height decides,
 * and the box is drawn smaller with every pixel the view loses. Higher, the
 * view only has more room over and under the box. In the units of `width`.
 * The same corners and the same margin as fitDistance.
 */
export function leastHeight(box: Box, fovDeg: number, width: number, margin = FIT_MARGIN): number {
  if (!(width > 0)) throw new Error(`a view has a width above 0, got ${width}`);
  const c = centerOf(box);
  /** Whether the width decides the camera's distance in a view of this height. */
  const widthDecides = (height: number): boolean => {
    const { vertical, horizontal } = halfFov(fovDeg, width / height);
    let [across, upright] = [-Infinity, -Infinity];
    for (let i = 0; i < 8; i++) {
      const corner: V3 = [(i & 1 ? box.max[0] : box.min[0]) - c[0], (i & 2 ? box.max[1] : box.min[1]) - c[1], (i & 4 ? box.max[2] : box.min[2]) - c[2]];
      const z = dot(corner, SIDE_VIEW.forward);
      across = Math.max(across, (Math.abs(dot(corner, SIDE_VIEW.right)) * margin) / Math.tan(horizontal) - z);
      upright = Math.max(upright, (Math.abs(dot(corner, SIDE_VIEW.up)) * margin) / Math.tan(vertical) - z);
    }
    return across >= upright;
  };
  // A view as tall as it is wide many times over is decided by its width, and one that is nearly flat by its height.
  let [low, high] = [width / 1000, width * 1000];
  if (widthDecides(low)) return low;
  for (let i = 0; i < HEIGHT_HALVINGS; i++) {
    const middle = Math.sqrt(low * high);
    if (widthDecides(middle)) high = middle;
    else low = middle;
  }
  return high;
}

/** The fly may be drawn this share smaller to hold the way of what slides on, and no more. */
export const MOST_SMALLER = 0.1;

/** The width over the height of the view on a phone held upright: an iPhone 14 Pro's, in an app that leaves the page 660 pixels of height, as measured. */
export const UPRIGHT_ASPECT = 393 / 244;

/**
 * The box the whole-fly view holds: the fly's own, grown to hold the whole way
 * of whatever slides on (`ways`), so that a bead is never outside the picture.
 * That makes the fly itself smaller. If it would be more than MOST_SMALLER
 * smaller on a phone held upright, the box is the fly's alone, and what slides
 * on comes in from the edge of the view. The phone's shape decides for every
 * window, so a pattern starts the same way on each.
 */
export function framedBox(fly: Box, ways: readonly Box[], fovDeg: number): Box {
  const all = ways.reduce(boxOfBoth, fly);
  const smaller = fitDistance(fly, SIDE_VIEW, fovDeg, UPRIGHT_ASPECT) / fitDistance(all, SIDE_VIEW, fovDeg, UPRIGHT_ASPECT);
  return smaller >= 1 - MOST_SMALLER ? all : fly;
}

/** The fly may be drawn this share smaller to make room for what only swings past, and no more. It is there for a second, and the fly for the whole of the tying. */
export const PASSING_SMALLER = 0.05;

/** What the whole-fly view is made for: the box it holds, and that box grown to hold what only swings past as well. */
export interface Framed {
  readonly held: Box;
  readonly passing: Box;
}

/** How many times viewBox halves the way from the one box to the other to find how far it may go. */
const HALVINGS = 20;

/**
 * The box the whole-fly view shows in a window of this shape: the one it holds,
 * grown toward the one that has room for what swings past too, as far as the
 * fly is not drawn more than PASSING_SMALLER smaller for it. How much of the
 * way that is depends on the window. On a phone held upright on the whole
 * screen it is all of it. In a wide, low window it is little, and there the
 * tips leave the picture at the top while they are over the fly.
 *
 * The box grows evenly along every side until the window's height or its width
 * allows no more. Then the other of the two still has room that costs the fly
 * nothing, and the box takes that as well. So what the height cannot hold goes
 * out at the top, and not past the front or the rear edge too.
 */
export function viewBox({ held, passing }: Framed, fovDeg: number, aspect: number): Box {
  const nearest = fitDistance(held, SIDE_VIEW, fovDeg, aspect);
  /** The box between the two, along each axis its own share of the way from the one to the other. */
  const between = (shares: V3): Box => {
    const at = (a: V3, b: V3): V3 => [a[0] + shares[0] * (b[0] - a[0]), a[1] + shares[1] * (b[1] - a[1]), a[2] + shares[2] * (b[2] - a[2])];
    return { min: at(held.min, passing.min), max: at(held.max, passing.max) };
  };
  const fits = (box: Box): boolean => nearest / fitDistance(box, SIDE_VIEW, fovDeg, aspect) >= 1 - PASSING_SMALLER;
  if (fits(passing)) return passing;
  /** The largest share from `least` on whose box still fits. */
  const furthest = (least: number, boxAt: (share: number) => Box): number => {
    let [low, high] = [least, 1];
    for (let i = 0; i < HALVINGS; i++) {
      const middle = (low + high) / 2;
      if (fits(boxAt(middle))) low = middle;
      else high = middle;
    }
    return low;
  };
  const even = furthest(0, (share) => between([share, share, share]));
  const shares: [number, number, number] = [even, even, even];
  for (const k of [0, 1, 2] as const) {
    const along = (share: number): Box => between([k === 0 ? share : shares[0], k === 1 ? share : shares[1], k === 2 ? share : shares[2]]);
    shares[k] = fits(along(1)) ? 1 : furthest(even, along);
  }
  return between(shares);
}

/** Room left at the edge of the view beside what only swings past, as FIT_MARGIN is for what is framed. It is there for a moment, so it may come much nearer. */
export const SWING_MARGIN = 1.03;

/**
 * A box to frame so that some places beside the fly, packed x, y, z, are in the
 * whole-fly view with `margin` to spare: `fly`, grown to hold each place where
 * it is seen from the side, farther out the nearer it is to the camera. It is
 * for thin things that reach far toward the camera, over the middle of the
 * picture, as legs do. A box round those would leave room for its own nearest
 * corners, where there is nothing. So along Z this box is the fly's.
 */
export function seenBox(fly: Box, positions: ArrayLike<number>, fovDeg: number, margin = FIT_MARGIN): Box {
  const middle = centerOf(fly);
  const away_mm = fitDistance(fly, SIDE_VIEW, fovDeg, UPRIGHT_ASPECT);
  const [min, max] = [[...fly.min] as [number, number, number], [...fly.max] as [number, number, number]];
  // How many times as far from its middle as the box the view reaches, there: the box's nearest side is what the camera stands off for.
  const wider = (FIT_MARGIN / margin) * (away_mm / (away_mm - (fly.max[2] - fly.min[2]) / 2));
  for (const k of [0, 1] as const) {
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      const seen = middle[k] + ((positions[i + k]! - middle[k]) * away_mm) / (away_mm + positions[i + 2]! - middle[2]);
      low = Math.min(low, seen);
      high = Math.max(high, seen);
    }
    // So a side of the box, for the view to reach so far with the other side where it is:
    const sideFor = (reached: number, other: number) => (2 * reached + (wider - 1) * other) / (wider + 1);
    const [before, after] = [sideFor(low, max[k]), sideFor(high, min[k])];
    if (before < min[k] && after > max[k]) [min[k], max[k]] = [(low + high) / 2 - (high - low) / 2 / wider, (low + high) / 2 + (high - low) / 2 / wider];
    else if (before < min[k]) min[k] = before;
    else if (after > max[k]) max[k] = after;
  }
  return boxOfBoth(fly, { min, max });
}

/** How close and how far the tier may zoom, and the camera's clipping planes, for a window of this aspect. */
export interface Limits {
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly near: number;
  readonly far: number;
}

/** The closest zoom is never nearer the point looked at than this many of the surface's largest radii. */
export const CLOSEST_ZOOM_RADII = 1.2;

/**
 * While a station is focused, the closest zoom keeps the camera this many of
 * the ring's thicknesses from the ring.
 *
 * The ring is as thick as it must be to show from the focus distance, and it
 * is drawn over the fly. From much nearer it covers the view: 1.2 radii from
 * the axis of a 3 mm bead is two of its thicknesses from the ring round the
 * bead, and the whole screen turns the ring's colour. From twenty thicknesses
 * the ring is a line under six degrees wide. Twenty is also no nearer than the
 * closest zoom already comes to the ring on any bare armature in the library,
 * so it changes none of them.
 */
export const CLOSEST_ZOOM_RING_THICKNESSES = 20;

/**
 * `box` is the one the whole-fly view holds. The closest zoom is a few of the bare armature's
 * radii from the point the camera looks at, and never nearer that point than
 * CLOSEST_ZOOM_RADII of the largest radius of anything tied on.
 *
 * That is a distance from the point looked at, not a place the camera is
 * kept out of. With that point on the axis, as after a focus, a camera that
 * looks square on to the armature stays outside a bead, and its near plane
 * with it, whichever station it looks at. So does one that looks at a
 * station under the bead's middle, from any side, because the ring there
 * holds it further back still. It does not stay outside a bead beside the
 * point looked at once the view is turned towards that bead: focused at the
 * front end of the nymph's bead, the camera at its closest is inside the bead
 * from a turn of about 38 degrees, and just behind the bead from about 75,
 * and the bead is drawn cut open or not at all. Nor does it stay outside a
 * body seen nearly end on: focused on the nymph's abdomen, it is inside the
 * body from a turn of about 48 degrees near the front and 69 at the rear end,
 * and then its shell is not drawn, its fibers are seen from inside, and the
 * thread and the lead under it show.
 * The same was true before there were beads, of the wire and the thread, and
 * it is true of a coil of wire that no body covers. Keeping the camera's own
 * place out of what is tied on, and not only its distance from the point it
 * looks at, is not built: it has to hold the goal of a camera move out as
 * well as the camera, or the move never comes to rest.
 *
 * `focusedRadius_mm` is the surface's radius at the focused station and right
 * beside it, or null when no station is focused. While one is, the closest
 * zoom also stays clear of its ring (CLOSEST_ZOOM_RING_THICKNESSES).
 */
export function cameraLimits(box: Box, bareRadius_mm: number, largestRadius_mm: number, focusedRadius_mm: number | null, fovDeg: number, aspect: number): Limits {
  const fit = fitDistance(box, SIDE_VIEW, fovDeg, aspect);
  const clearOfRing = focusedRadius_mm === null ? 0 : focusRingClearance_mm(focusedRadius_mm);
  const minDistance = Math.max(3 * bareRadius_mm, fit / 40, CLOSEST_ZOOM_RADII * largestRadius_mm, clearOfRing);
  return { minDistance, maxDistance: fit * 4, near: Math.max(0.01, minDistance / 20), far: fit * 20 };
}

/**
 * A distance the camera is asked to stand at, brought inside the zoom range.
 * The controls hold the camera inside that range whatever it is asked, so a
 * move to a distance outside it would never arrive. The closest zoom can lie
 * further out than a focus asks for: in a very wide window a focus on a thin
 * station stands close, and a bead elsewhere on the fly keeps the closest
 * zoom outside itself.
 */
export function withinLimits(distance: number, limits: Pick<Limits, "minDistance" | "maxDistance">): number {
  return Math.min(Math.max(distance, limits.minDistance), limits.maxDistance);
}

/** The station under a point, clamped to the tying zone: station u sits at x = u * tying length. */
export function stationAtX(x_mm: number, tyingLength_mm: number): number {
  if (!(tyingLength_mm > 0)) throw new Error(`a tying length must be positive, got ${tyingLength_mm}`);
  const u = x_mm / tyingLength_mm;
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/**
 * The station a double tap focuses on, for the point of the fly under it, or
 * null when it has none. A focus shows focusSpan_mm of the armature round the
 * station, and a place further than half of that from the axis would be above
 * or below the picture: the point of a hook, the lower part of its bend, or a
 * bead that is still on its way there. No station is under those, though one
 * may lie straight above, so a tap on them focuses on nothing. `largest_mm` is
 * the surface's largest radius: everything tied on the zone is near enough, and
 * so is a bead as it slides along it.
 */
export function stationUnderTap([x, y, z]: V3, tyingLength_mm: number, largest_mm: number): number | null {
  return Math.hypot(y, z) <= focusSpan_mm(tyingLength_mm, largest_mm) / 2 ? stationAtX(x, tyingLength_mm) : null;
}

/** The point on the armature's axis at a station. */
export function stationPoint(station: number, tyingLength_mm: number): V3 {
  return [station * tyingLength_mm, 0, 0];
}

/** How many places along a stretch of the axis isInPicture looks at, after the first. The closest zoom shows more of the axis than lies between two of them. */
const STRETCH_PLACES = 64;

/**
 * Whether the view shows any of the armature's axis from one station to
 * another. `project` gives where the camera has a place: in the picture each of
 * its three numbers, across, up and in depth, lies from -1 to 1.
 *
 * The app asks it of the step that a button leads to. That step repeats until
 * the tier goes on, so out of the picture it would leave a view that stands
 * still for good.
 */
export function isInPicture([from, to]: readonly [number, number], tyingLength_mm: number, project: (place: V3) => V3): boolean {
  for (let i = 0; i <= STRETCH_PLACES; i++) {
    const place = stationPoint(from + ((to - from) * i) / STRETCH_PLACES, tyingLength_mm);
    if (project(place).every((at) => Math.abs(at) <= 1)) return true;
  }
  return false;
}

/**
 * The ring that marks a focused station. It hugs the surface there with a
 * small gap: on a thin wire the gap is most of the ring, so it still reads,
 * and on a thick tube or a bead it stays close, so it never towers over it.
 *
 * `surfaceRadius_mm`, here and in the functions below, is the radius of the
 * surface at the focused station and right beside it (reach.ts, finishedReach):
 * the bare armature's, or that of whatever is tied on there. The ring itself goes round what is on at the moment
 * (reach.ts). The camera stands off the finished surface, so it stays where it
 * is as the steps go on.
 */
export interface FocusRing {
  /** Radius of the ring's centre line, from the armature's axis. */
  readonly radius_mm: number;
  /** Radius of the ring's tube. */
  readonly thickness_mm: number;
}

export function focusRing(surfaceRadius_mm: number): FocusRing {
  if (!(surfaceRadius_mm > 0)) throw new Error(`the surface's radius must be positive, got ${surfaceRadius_mm}`);
  const gap = Math.min(0.7 * surfaceRadius_mm, 0.12);
  const thickness = Math.min(Math.max(0.07 * surfaceRadius_mm, 0.012), 0.06);
  return { radius_mm: surfaceRadius_mm + gap, thickness_mm: thickness };
}

/** How far the ring reaches from the armature's axis, its thickness included. */
export function focusRingReach_mm(surfaceRadius_mm: number): number {
  const ring = focusRing(surfaceRadius_mm);
  return ring.radius_mm + ring.thickness_mm;
}

/**
 * How far from the armature's axis the camera stays, at the closest zoom on a
 * focused station, for the ring there to stay a line across the screen:
 * CLOSEST_ZOOM_RING_THICKNESSES of the ring's thicknesses out from its centre
 * line. A camera that looks at the station from the side is nearest the ring,
 * so from every other side the ring is narrower still.
 */
export function focusRingClearance_mm(surfaceRadius_mm: number): number {
  const ring = focusRing(surfaceRadius_mm);
  return ring.radius_mm + CLOSEST_ZOOM_RING_THICKNESSES * ring.thickness_mm;
}

/**
 * How much of the armature's length a focus on one station shows across the
 * screen: a third of the tying zone, but never less than two and a half radii.
 */
export function focusSpan_mm(tyingLength_mm: number, surfaceRadius_mm: number): number {
  return Math.max(tyingLength_mm / 3, 2.5 * surfaceRadius_mm);
}

/**
 * How far from a station the camera stands to focus on it.
 *
 * The span runs across the horizontal field of view, as the tying zone does in
 * side view. That distance is capped at the whole-fly fit, so on a short
 * tube the camera moves to the station without zooming out. The whole ring must
 * always be in view, from whatever direction the tier is looking, so the
 * camera never comes closer than the ring needs: a sphere of the ring's reach
 * fits both fields of view at that distance. On a short, thick tube in a wide
 * window that is a little further back than the whole fit.
 *
 * The ring is as wide as the surface at the station, so a focus on a bead
 * stands back far enough to show the bead there. What stands taller than the
 * ring beside the station can still reach past the screen's edge, as the bend
 * does at station 1.
 */
export function focusDistance(
  box: Box,
  tyingLength_mm: number,
  surfaceRadius_mm: number,
  fovDeg: number,
  aspect: number,
  margin = FIT_MARGIN,
): number {
  const { vertical, horizontal } = halfFov(fovDeg, aspect);
  const across = ((focusSpan_mm(tyingLength_mm, surfaceRadius_mm) / 2) * margin) / Math.tan(horizontal) + surfaceRadius_mm;
  // A sphere of radius R seen from distance d spans R / sqrt(d^2 - R^2) in tangent units, so it fits
  // inside the narrower field of view with the margin when d = R * sqrt(1 + (margin / tan)^2).
  const reach = focusRingReach_mm(surfaceRadius_mm);
  const ring = reach * Math.hypot(1, margin / Math.tan(Math.min(vertical, horizontal)));
  return Math.max(ring, Math.min(across, fitDistance(box, SIDE_VIEW, fovDeg, aspect, margin)));
}

/** A press that travels further than this on screen, in CSS pixels, is a drag, not a tap. */
export const TAP_SLOP_PX = 8;

/**
 * Whether a pointer gesture is a tap: one pointer that has not travelled past
 * the slop. A tap never moves the view; see press.ts.
 */
export function isTap(pointers: number, travel_px: number): boolean {
  return pointers === 1 && travel_px <= TAP_SLOP_PX;
}

/** Two taps count as a double tap when they land this close together in time and on screen. */
export const DOUBLE_TAP_MS = 350;
export const DOUBLE_TAP_PX = 24;

export interface Tap {
  readonly time_ms: number;
  readonly x_px: number;
  readonly y_px: number;
}

export function isDoubleTap(first: Tap | null, second: Tap): boolean {
  if (!first) return false;
  const dt = second.time_ms - first.time_ms;
  return dt >= 0 && dt <= DOUBLE_TAP_MS && Math.hypot(second.x_px - first.x_px, second.y_px - first.y_px) <= DOUBLE_TAP_PX;
}
