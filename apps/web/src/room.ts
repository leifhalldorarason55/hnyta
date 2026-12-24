/**
 * How much room the text of the step being tied gets on the page. Pure, as the
 * rules for playing are, so it is tested without a browser. App.tsx measures
 * the page and asks these rules.
 *
 * Every step's lines share one cell, which is as tall as the tallest of them,
 * so nothing under it moves when the step changes (app.css, `.now`). A step's
 * text is a list of the actions it tells, and the longest is much taller than
 * what a phone has left under the 3D view. So the text has a room: it is no
 * taller than that, and a longer one scrolls inside it. The heading and the
 * material over it stay. Under a room that is too small for some step lies a
 * strip with a mark, which shows while there is more below. The room is a
 * whole number of lines, so no line is cut at its foot before it is scrolled.
 *
 * THE ROOM
 * The text gets the height the view can lose before its height decides how
 * large the fly is drawn (viewFloor), as long as the page does not scroll for
 * it and neither Back, Play and Next nor the station's row leave what is seen
 * of the panel. Down to there the fly keeps its size but for a few hundredths:
 * a view that is lower for the same width looks from nearer, and what is deep
 * is then drawn a little smaller. Under it the fly would shrink as fast as the
 * view. The text always gets LEAST_LINES lines, as it had before it was a
 * list, and more wherever more costs nothing that the least does not cost
 * already: where the page scrolls anyway, or the view is under its floor
 * anyway, the room is as large as leaves that as it is. Only for Back, Play
 * and Next it gets fewer, down to one line: they stay in sight where they can
 * (fitRoom). A text that needs less than its room takes what it needs, and
 * the view keeps the rest.
 */
import { leastHeight, type Box } from "./scene/framing";

/** The view is never asked to be lower than this, in CSS pixels. It is the view's own least height in app.css (`.main`). */
export const LEAST_VIEW_PX = 180;

/** The text's room is never less than this many of its lines, or than the whole of a text that has fewer. */
export const LEAST_LINES = 3;

/** A share of a pixel that is no shortage: sizes are measured in parts of a pixel, and rounded. */
const HAIR_PX = 0.5;

/**
 * How low a view this wide may get for the text: the height at which its
 * width stops deciding how large the box it holds is drawn (leastHeight), and
 * never under LEAST_VIEW_PX. `held` is the box the
 * whole-fly view holds (sceneBox), or null where no fly is drawn.
 */
export function viewFloor(held: Box | null, fovDeg: number, width: number): number {
  return held === null || !(width > 0) ? LEAST_VIEW_PX : Math.max(LEAST_VIEW_PX, leastHeight(held, fovDeg, width));
}

/** The page as it is laid out with the text's room as it is now, in CSS pixels. */
export interface Laid {
  /** How tall the 3D view is. */
  readonly view: number;
  /** How low it may get (viewFloor). */
  readonly floor: number;
  /** How much taller the page is than the window: above 0, the page scrolls. */
  readonly pageOver: number;
  /** How far the foot of Back, Play and Next lies under what is seen of the panel: above 0, they are out of sight. */
  readonly playOver: number;
  /** The same for the row of the station and "Whole fly". It lies under the buttons, so on a phone held sideways, where the panel scrolls by itself, it is the first to go. */
  readonly stationOver: number;
}

/** How much too tall the text's room is: by how much the view is under its floor, the page taller than the window, or the buttons or the station's row out of sight, whichever is most. 0 where it costs nothing. */
export function shortOf({ view, floor, pageOver, playOver, stationOver }: Laid): number {
  const short = Math.max(floor - view, pageOver, playOver, stationOver);
  return short > HAIR_PX ? short : 0;
}

/** The largest whole number from `holds` on and under `fails` for which `ok` holds. It holds at the first and not at the second, and once it has failed it never holds again. */
function largest(holds: number, fails: number, ok: (n: number) => boolean): number {
  let [low, high] = [holds, fails];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (ok(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * The room for the text, in whole pixels. `needed` is what the longest text
 * needs, `least` is LEAST_LINES of its lines and `bare` is one line.
 * `laidWith` lays the page out with a room and measures it. A larger room
 * never costs less than a smaller one, so the largest that will do is found
 * by halving, in about ten layouts.
 *
 * - All that is needed, where that costs nothing.
 * - Else the largest room that costs no more than the least does. Where the
 *   least costs nothing, that is the largest that costs nothing. Where the
 *   page scrolls anyway, or the view is under its floor whatever the text
 *   gets, it is as much as leaves that alone.
 * - Where the least puts Back, Play and Next out of sight, fewer lines, down
 *   to one, as many as keep them in sight. If one line does not either, the
 *   least.
 */
export function fitRoom(needed: number, least: number, bare: number, laidWith: (room: number) => Laid): number {
  const most = Math.ceil(needed);
  const low = Math.min(most, Math.ceil(least));
  if (most <= low) return most;
  const all = shortOf(laidWith(most));
  if (all === 0) return most;
  const atLeast = laidWith(low);
  const out = (room: number): boolean => laidWith(room).playOver > HAIR_PX;
  if (atLeast.playOver > HAIR_PX) {
    const one = Math.min(low, Math.ceil(bare));
    return one < low && !out(one) ? largest(one, low, (room) => !out(room)) : low;
  }
  const base = shortOf(atLeast) + HAIR_PX;
  return all <= base ? most : largest(low, most, (room) => shortOf(laidWith(room)) <= base);
}

/** A room cut down to a whole number of the text's lines, so that no line is cut at its foot. A room of less than a line stays. */
export const wholeLines = (room: number, line: number): number => (line > 0 && room >= line ? Math.floor(room / line + 1e-6) * line : room);

/** A box that scrolls, in pixels: how far it is scrolled, how much of it shows, and how tall all of it is. */
export interface Scrolled {
  readonly top: number;
  readonly height: number;
  readonly content: number;
}

/** Whether there is more of a text below what shows of it. Less than a pixel is none: a browser scrolls in parts of one. */
export const moreBelow = ({ top, height, content }: Scrolled): boolean => content - height - top > 1;
