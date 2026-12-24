/**
 * The room the text of the step being tied gets on the page (room.ts), and the
 * least height of a view in which the fly keeps its size (framing.ts).
 */
import { ArmatureLibraryFile, MaterialLibraryFile, Pattern } from "@hnyta/schema";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import nymphJson from "../../../content/patterns/pheasant-tail-nymph-bh.json";
import francesJson from "../../../content/patterns/red-frances-tube.json";
import { fitRoom, LEAST_LINES, LEAST_VIEW_PX, moreBelow, shortOf, viewFloor, wholeLines, type Laid } from "../src/room";
import { fitDistance, leastHeight, SIDE_VIEW, surfaceReach, type Box } from "../src/scene/framing";
import { FOV_DEG } from "../src/scene/Scene";
import { scenePatternOf } from "../src/scene/sceneArmature";
import { sceneBox } from "../src/scene/sceneBox";

const library = ArmatureLibraryFile.parse(armaturesJson).armatures;
const materials = MaterialLibraryFile.parse(materialsJson).materials;

/** The box the whole-fly view holds for a pattern, as App.tsx gets it. */
function heldOf(json: unknown): Box {
  const pattern = Pattern.parse(json);
  const scene = scenePatternOf({ ok: true, file: pattern.id, pattern, armature: library[pattern.armature.model]!, warnings: [] }, materials);
  return sceneBox(scene.armature, scene.layers, surfaceReach(scene.surface), FOV_DEG).held;
}

/** How large a box is drawn in a view of this size: pixels to a millimetre at its middle, up to a factor that is the same for every size. */
const drawn = (box: Box, width: number, height: number) => height / fitDistance(box, SIDE_VIEW, FOV_DEG, width / height);

describe("the least height of a view in which the width decides how large a box is drawn", () => {
  /** Four times as long as it is tall, and flat: seen from the side it fills a view four times as wide as it is tall. */
  const flat: Box = { min: [-10, -2.5, 0], max: [10, 2.5, 0] };

  it("is the view's width over the box's own shape, for a box with no depth", () => {
    expect(leastHeight(flat, FOV_DEG, 400)).toBeCloseTo(100, 6);
    expect(leastHeight(flat, FOV_DEG, 1000)).toBeCloseTo(250, 6);
    expect(leastHeight({ min: [-3, -6, 0], max: [3, 6, 0] }, FOV_DEG, 400)).toBeCloseTo(800, 5);
  });

  it("is where the box stops being drawn at one size and gets smaller with the height", () => {
    const least = leastHeight(flat, FOV_DEG, 400);
    expect(drawn(flat, 400, least * 2)).toBeCloseTo(drawn(flat, 400, least), 6);
    expect(drawn(flat, 400, least * 5)).toBeCloseTo(drawn(flat, 400, least), 6);
    expect(drawn(flat, 400, least * 0.8) / drawn(flat, 400, least)).toBeCloseTo(0.8, 6);
    expect(drawn(flat, 400, least * 0.5) / drawn(flat, 400, least)).toBeCloseTo(0.5, 6);
  });

  it("holds for the nymph and for the Red Frances as they are framed: lower, each is smaller by as much as the view is, and higher, it is never smaller", () => {
    for (const json of [nymphJson, francesJson]) {
      const held = heldOf(json);
      const least = leastHeight(held, FOV_DEG, 393);
      expect(drawn(held, 393, least * 0.8) / drawn(held, 393, least)).toBeCloseTo(0.8, 6);
      for (const taller of [1.2, 1.5, 2]) expect(drawn(held, 393, least * taller) / drawn(held, 393, least)).toBeGreaterThanOrEqual(1);
      // It is a share of the width: twice as wide a view may be twice as tall before the width decides.
      expect(leastHeight(held, FOV_DEG, 786)).toBeCloseTo(2 * least, 6);
    }
  });

  it("is not where a taller view stops helping: a box with depth is seen a little larger from further off, so the nymph loses a few hundredths of its size on the way down to it", () => {
    const held = heldOf(nymphJson);
    // The view of a phone of 393 by 660 was 238.6 pixels tall, and of 393 by 760 it was 338.6. With the nymph's texts they are 186 and 184.8.
    const [short, tall] = [drawn(held, 393, 186) / drawn(held, 393, 238.6), drawn(held, 393, 184.8) / drawn(held, 393, 338.6)];
    expect(short).toBeGreaterThan(0.975);
    expect(short).toBeLessThan(1);
    expect(tall).toBeGreaterThan(0.955);
    expect(tall).toBeLessThan(short);
  });

  it("refuses a view with no width", () => {
    expect(() => leastHeight(flat, FOV_DEG, 0)).toThrow("a width above 0");
  });
});

describe("how low the view may get", () => {
  it("is where the fly would be drawn smaller, and never under the view's own least height, which is the style sheet's", () => {
    const [nymph, frances] = [heldOf(nymphJson), heldOf(francesJson)];
    // On a phone held upright both flies are long and low: the view's own least height is what holds.
    expect(leastHeight(nymph, FOV_DEG, 393)).toBeGreaterThan(150);
    expect(leastHeight(nymph, FOV_DEG, 393)).toBeLessThan(LEAST_VIEW_PX);
    expect(leastHeight(frances, FOV_DEG, 393)).toBeLessThan(LEAST_VIEW_PX);
    expect(viewFloor(nymph, FOV_DEG, 393)).toBe(LEAST_VIEW_PX);
    expect(viewFloor(frances, FOV_DEG, 393)).toBe(LEAST_VIEW_PX);
    // In a wide window the fly's own shape holds.
    expect(viewFloor(nymph, FOV_DEG, 1080)).toBe(leastHeight(nymph, FOV_DEG, 1080));
    expect(viewFloor(nymph, FOV_DEG, 1080)).toBeGreaterThan(400);
    // With no fly drawn, or no view to speak of, it is the least height alone.
    expect(viewFloor(null, FOV_DEG, 1080)).toBe(LEAST_VIEW_PX);
    expect(viewFloor(nymph, FOV_DEG, 0)).toBe(LEAST_VIEW_PX);
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    expect(css).toContain(`.main { display: grid; grid-template-rows: minmax(${LEAST_VIEW_PX}px, 1fr) auto; }`);
  });
});

describe("how much too tall the text's room is", () => {
  const fine: Laid = { view: 240, floor: 180, pageOver: 0, playOver: -40, stationOver: -90 };

  it("is nothing while the view is over its floor, the page does not scroll and the buttons are in sight", () => {
    expect(shortOf(fine)).toBe(0);
    expect(shortOf({ ...fine, view: 180 })).toBe(0);
    // Sizes come in parts of a pixel: less than half of one is no shortage, and a whole one is.
    expect(shortOf({ ...fine, view: 179.6 })).toBe(0);
    expect(shortOf({ ...fine, view: 179 })).toBe(1);
    expect(shortOf({ ...fine, playOver: 1 })).toBe(1);
  });

  it("is what the view is under its floor, what the page is taller than the window, or how far the buttons or the station's row are out of sight, whichever is most", () => {
    expect(shortOf({ ...fine, view: 150 })).toBe(30);
    expect(shortOf({ ...fine, pageOver: 12 })).toBe(12);
    expect(shortOf({ ...fine, playOver: 25 })).toBe(25);
    expect(shortOf({ ...fine, stationOver: 7 })).toBe(7);
    expect(shortOf({ view: 150, floor: 180, pageOver: 45, playOver: 25, stationOver: 40 })).toBe(45);
    expect(shortOf({ view: 150, floor: 180, pageOver: 5, playOver: 25, stationOver: 60 })).toBe(60);
  });
});

describe("the room for the text", () => {
  /** A line of the text as it is set, 15 pixels at a line height of 1.35, three of them, and one. */
  const LINE = 20.25;
  const [least, bare] = [LEAST_LINES * LINE, LINE];
  /** A page that is fine whatever the text gets, but for what a test says of it. */
  const page = (of: (room: number) => Partial<Laid>) => (room: number): Laid => ({ view: 400, floor: 180, pageOver: 0, playOver: -100, stationOver: -50, ...of(room) });
  /** A phone of 393 by 660 held upright: the view and the text's room share 279 pixels, and the view may not get under 180. */
  const phone = page((room) => ({ view: 279 - room }));

  it("is all the longest text needs where that costs nothing, and all of a text that is shorter than three lines", () => {
    expect(LEAST_LINES).toBe(3);
    expect(fitRoom(344, least, bare, page(() => ({})))).toBe(344);
    expect(fitRoom(343.4, least, bare, page(() => ({})))).toBe(344);
    // Shorter than the least, it is not asked what it costs.
    expect(fitRoom(41, least, bare, () => { throw new Error("measured"); })).toBe(41);
  });

  it("is else the most that costs nothing, in whole pixels, found in about ten layouts", () => {
    let layouts = 0;
    const counted = (room: number) => (layouts++, phone(room));
    expect(fitRoom(344, least, bare, counted)).toBe(99);
    expect(layouts).toBeLessThanOrEqual(12);
    expect(shortOf(phone(99))).toBe(0);
    expect(shortOf(phone(100))).toBeGreaterThan(0);
    // A taller phone has a hundred pixels more to share, and a wider text needs fewer lines.
    expect(fitRoom(344, least, bare, page((room) => ({ view: 379 - room })))).toBe(199);
    expect(fitRoom(150, least, bare, page((room) => ({ view: 379 - room })))).toBe(150);
  });

  it("comes to rest: asked again with what it gave, it gives the same", () => {
    const room = fitRoom(344, least, bare, phone);
    expect(fitRoom(room, least, bare, phone)).toBe(room);
    expect(fitRoom(344, least, bare, phone)).toBe(room);
  });

  it("is three lines at least where more would cost: the page scrolls anyway, or the view is under its floor whatever the text gets", () => {
    // A small phone: the page is taller than the window with any text at all.
    expect(fitRoom(405, least, bare, page((room) => ({ view: 180, pageOver: 60 + room })))).toBe(Math.ceil(least));
    // A wide window: the view is under the height at which the fly keeps its size, and gets lower with every pixel of text.
    expect(fitRoom(304, least, bare, page((room) => ({ view: 500 - room, floor: 618 })))).toBe(Math.ceil(least));
  });

  it("is more than three lines where more costs no more than three do: the page scrolls by the same, and the view is as low", () => {
    // Beside something taller than three lines of it, the text has that height for nothing.
    expect(fitRoom(304, least, bare, page((room) => ({ view: 180, pageOver: 60 + Math.max(0, room - 150) })))).toBe(150);
    expect(fitRoom(304, least, bare, page((room) => ({ view: 500 - Math.max(0, room - 110), floor: 618 })))).toBe(110);
    // And all it needs, where even that costs no more.
    expect(fitRoom(140, least, bare, page((room) => ({ view: 180, pageOver: 60 + Math.max(0, room - 150) })))).toBe(140);
  });

  it("keeps the station's row in sight where three lines leave it there, as on a phone held sideways", () => {
    // The panel scrolls by itself, so the view and the page say nothing: the row under the buttons is the first to go.
    const sideways = page((room) => ({ playOver: room - 150, stationOver: room - 90 }));
    expect(fitRoom(486, least, bare, sideways)).toBe(90);
    // Where three lines put it out of sight already, the text has three lines and no more.
    expect(fitRoom(486, least, bare, page((room) => ({ playOver: room - 150, stationOver: room - 30 })))).toBe(Math.ceil(least));
  });

  it("gives Back, Play and Next the room of its three lines where they would be out of sight, down to one line", () => {
    // Three lines put the buttons 17 pixels under the edge: the text has as much as keeps them in sight.
    expect(fitRoom(527, least, bare, page((room) => ({ playOver: room - 44, stationOver: room + 40 })))).toBe(44);
    // One line at least.
    expect(fitRoom(527, least, bare, page((room) => ({ playOver: room - 21, stationOver: room + 40 })))).toBe(Math.ceil(bare));
    // Where not even one line brings them back, it has its three.
    expect(fitRoom(527, least, bare, page((room) => ({ playOver: room + 5, stationOver: room + 40 })))).toBe(Math.ceil(least));
  });

  it("is cut down to whole lines, so that no line is cut at its foot", () => {
    expect(wholeLines(99 - 12, LINE)).toBe(4 * LINE);
    expect(wholeLines(Math.ceil(least), LINE)).toBe(least);
    expect(wholeLines(Math.ceil(bare), LINE)).toBe(bare);
    expect(wholeLines(81, LINE)).toBe(81);
    expect(wholeLines(80.9, LINE)).toBe(3 * LINE);
    // Less than a line stays, and so does any room where the line has no height.
    expect(wholeLines(12, LINE)).toBe(12);
    expect(wholeLines(99, 0)).toBe(99);
  });

  it("is in the style sheet: the text is no taller than its room and scrolls, and the mark is under it, drawn by the sheet, where some text is too long", () => {
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    expect(css).toContain(".now .text { font-size: 15px; line-height: 1.35; max-height: var(--room, none); overflow-y: auto;");
    expect(css).toContain('.now .more::before { content: "▾"; }');
    expect(css).toContain(".now .more { display: none; height: 12px;");
    expect(css).toContain(".now[data-scrolls] .more { display: block; visibility: hidden; }");
    expect(css).toContain(".now[data-more] > div:not(.off) .more { visibility: visible; }");
    // Nothing lies over the text.
    expect(css).not.toContain(".now[data-more]::after");
  });
});

describe("whether a text goes on below what shows of it", () => {
  it("does while it is scrolled short of its end, and not at its end or where all of it shows", () => {
    expect(moreBelow({ top: 0, height: 99, content: 344 })).toBe(true);
    expect(moreBelow({ top: 200, height: 99, content: 344 })).toBe(true);
    expect(moreBelow({ top: 245, height: 99, content: 344 })).toBe(false);
    // A browser stops a part of a pixel short of the end.
    expect(moreBelow({ top: 244.4, height: 99, content: 344 })).toBe(false);
    expect(moreBelow({ top: 0, height: 60, content: 60 })).toBe(false);
  });
});
