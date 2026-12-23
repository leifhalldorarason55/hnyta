import { readFileSync } from "node:fs";
import { ArmatureLibraryFile, MaterialLibraryFile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import materialsJson from "../../../content/materials.json";
import { BEAD_FINISH, beadLook, contrast, FOCUS_RING_COLOR, HEMISPHERE, LOOKS, lookOf, luminance, PLATE, rampOf, rgbOf, SHELL_FINISH, shellLook, SKY, skyPixels, THREAD_FINISH, wireLook } from "../src/scene/look";

describe("contrast", () => {
  it("matches WCAG's worked values", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#ffffff")).toBe(1);
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 12);
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 12);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
  it("refuses a colour that is not #rrggbb", () => {
    expect(() => luminance("#fff")).toThrow(/rrggbb/);
  });
});

describe("rgbOf", () => {
  it("reads red, green and blue from 0 to 255, in either case", () => {
    expect(rgbOf("#000000")).toEqual([0, 0, 0]);
    expect(rgbOf("#ffffff")).toEqual([255, 255, 255]);
    expect(rgbOf("#8a8070")).toEqual([138, 128, 112]);
    expect(rgbOf("#C46A32")).toEqual([196, 106, 50]);
  });
  it("refuses a colour that is not #rrggbb", () => {
    expect(() => rgbOf("#fff")).toThrow(/rrggbb/);
    expect(() => rgbOf("c46a32")).toThrow(/rrggbb/);
    expect(() => rgbOf("#c46a3g")).toThrow(/rrggbb/);
  });
});

describe("a bead's finish", () => {
  const beads = Object.entries(MaterialLibraryFile.parse(materialsJson).materials).flatMap(([id, material]) => (material.kind === "bead" ? [{ id, material }] : []));

  it("is the library's own colour, metalness and roughness where it gives them", () => {
    expect(beadLook({ color: "#c46a32", metalness: 1, roughness: 0.2 })).toEqual({ color: "#c46a32", metalness: 1, roughness: 0.2 });
    expect(beadLook({ color: "#123456", metalness: 0.4, roughness: 0 })).toEqual({ color: "#123456", metalness: 0.4, roughness: 0 });
    // Nothing is capped or swapped: a metalness or roughness of 0 is the library's word, not a missing one.
    expect(beadLook({ color: "#123456", metalness: 0, roughness: 1 })).toEqual({ color: "#123456", metalness: 0, roughness: 1 });
  });

  it("is not metal, and as smooth as the library's copper wire, where the library says nothing", () => {
    expect(BEAD_FINISH).toEqual({ metalness: 0, roughness: 0.35 });
    expect(beadLook({ color: "#abcdef" })).toEqual({ color: "#abcdef", metalness: 0, roughness: 0.35 });
    expect(beadLook({ color: "#abcdef", metalness: 1 })).toEqual({ color: "#abcdef", metalness: 1, roughness: 0.35 });
    expect(beadLook({ color: "#abcdef", roughness: 0.6 })).toEqual({ color: "#abcdef", metalness: 0, roughness: 0.6 });
    const wire = MaterialLibraryFile.parse(materialsJson).materials["copper_wire_small"];
    if (wire?.kind !== "wire") throw new Error("the library has its small copper wire");
    expect(wire.pbr.roughness).toBe(BEAD_FINISH.roughness);
  });

  it("gives the library's two beads their copper at full metalness, and the 2.8 mm one the matte finish the library gives it", () => {
    expect(beads.map(({ id, material }) => [id, beadLook(material.pbr)])).toEqual([
      ["tungsten_bead_copper_3_0", { color: "#c46a32", metalness: 1, roughness: 0.35 }],
      ["tungsten_bead_copper_2_8", { color: "#c46a32", metalness: 1, roughness: 0.55 }],
    ]);
  });
});

describe("a material's colours", () => {
  it("are the library's own, a short one written out: the schema takes #rgb as well as #rrggbb", () => {
    expect(rampOf({ colorRamp: ["#321", "#a63", "#ABC", "#102030"] })).toEqual(["#332211", "#aa6633", "#AABBCC", "#102030"]);
    expect(rampOf({ colorRamp: ["#321"] }).map(rgbOf)).toEqual([[0x33, 0x22, 0x11]]);
  });
});

describe("a body shell's finish", () => {
  const library = MaterialLibraryFile.parse(materialsJson).materials;

  it("is the colour in the middle of the material's ramp, the later of the two there when their number is even", () => {
    expect(shellLook(["#000001"]).color).toBe("#000001");
    expect(shellLook(["#000001", "#000002"]).color).toBe("#000002");
    expect(shellLook(["#000001", "#000002", "#000003"]).color).toBe("#000002");
    expect(shellLook(["#000001", "#000002", "#000003", "#000004"]).color).toBe("#000003");
  });

  it("has no shine, less than thread has, so a smooth shape does not look like plastic", () => {
    expect(SHELL_FINISH).toEqual({ metalness: 0, roughness: 1 });
    expect(SHELL_FINISH.roughness).toBeGreaterThan(THREAD_FINISH.roughness);
    expect(shellLook(["#abcdef"])).toEqual({ color: "#abcdef", metalness: 0, roughness: 1 });
  });

  it("gives every fiber and herl in the library one of its own colours", () => {
    const ramps = Object.values(library).flatMap((material) => (material.kind === "fiber_bundle" || material.kind === "herl" ? [material.colorRamp] : []));
    expect(ramps.length).toBeGreaterThanOrEqual(2);
    for (const ramp of ramps) expect(ramp).toContain(shellLook(ramp).color);
  });
});

describe("a wire's finish", () => {
  const library = MaterialLibraryFile.parse(materialsJson).materials;

  it("is the library's own colour, metalness and roughness", () => {
    const lead = library["lead_wire_0_38"];
    if (lead?.kind !== "wire") throw new Error("the library has its lead wire");
    expect(wireLook(lead.pbr)).toEqual({ color: "#7b828a", metalness: 1, roughness: 0.45 });
    const copper = library["copper_wire_small"];
    if (copper?.kind !== "wire") throw new Error("the library has its small copper wire");
    expect(wireLook(copper.pbr)).toEqual({ color: "#b87333", metalness: 1, roughness: 0.35 });
    // The lead is duller than the copper: a rougher metal, and a grey one, no channel far from the others.
    expect(wireLook(lead.pbr).roughness).toBeGreaterThan(wireLook(copper.pbr).roughness);
    const channels = rgbOf(lead.pbr.color);
    expect(Math.max(...channels) - Math.min(...channels)).toBeLessThan(16);
  });

  it("reads a missing number as a bead's is read, and keeps a 0 that is given", () => {
    expect(wireLook({ color: "#abcdef" })).toEqual({ color: "#abcdef", ...BEAD_FINISH });
    expect(wireLook({ color: "#abcdef", metalness: 0, roughness: 0 })).toEqual({ color: "#abcdef", metalness: 0, roughness: 0 });
  });
});

describe("the sky a metal bead reflects", () => {
  const pixels = skyPixels();
  const row = (y: number) => [...pixels.subarray(4 * SKY.width * y, 4 * SKY.width * y + 3)];

  it("is made of the hemisphere light's own two colours, the light's as they were", () => {
    expect(HEMISPHERE).toEqual({ sky: "#ffffff", ground: "#8a8070", intensity: 1.2 });
    expect(row(0)).toEqual([...rgbOf(HEMISPHERE.ground)]);
    expect(row(SKY.height - 1)).toEqual([...rgbOf(HEMISPHERE.sky)]);
  });

  it("is 4 pixels by 64, opaque, and the same all the way round", () => {
    expect(SKY).toEqual({ width: 4, height: 64, horizon: 0.2 });
    expect(pixels).toHaveLength(4 * 4 * 64);
    for (let y = 0; y < SKY.height; y++) {
      for (let x = 0; x < SKY.width; x++) {
        const at = 4 * (y * SKY.width + x);
        expect([...pixels.subarray(at, at + 3)], `row ${y}, column ${x}`).toEqual(row(y));
        expect(pixels[at + 3], `row ${y}, column ${x}`).toBe(255);
      }
    }
  });

  it("is the ground's colour below the horizon and the sky's above it, turning from one to the other across it", () => {
    const ground = [...rgbOf(HEMISPHERE.ground)];
    const sky = [...rgbOf(HEMISPHERE.sky)];
    // The turn takes `horizon` of the height, half of it either side of the middle.
    const first = Math.ceil(SKY.height * (0.5 - SKY.horizon / 2) - 0.5);
    const last = Math.floor(SKY.height * (0.5 + SKY.horizon / 2) - 0.5);
    expect([first, last]).toEqual([26, 37]);
    for (let y = 0; y < first; y++) expect(row(y), `row ${y}`).toEqual(ground);
    for (let y = last + 1; y < SKY.height; y++) expect(row(y), `row ${y}`).toEqual(sky);
    // Across it every row is lighter than the one below, and each is somewhere between the two colours.
    for (let y = first; y <= last; y++) {
      for (let c = 0; c < 3; c++) {
        expect(row(y)[c]!, `row ${y}`).toBeGreaterThan(row(y - 1)[c]!);
        expect(row(y)[c]!, `row ${y}`).toBeGreaterThan(ground[c]!);
        expect(row(y)[c]!, `row ${y}`).toBeLessThan(sky[c]!);
      }
    }
    // The horizon itself is half way between them: the two rows either side of it are as far from it as each other.
    for (let c = 0; c < 3; c++) expect(row(31)[c]! + row(32)[c]!).toBe(ground[c]! + sky[c]!);
  });

  it("turns smoothly: slowly at the turn's two ends and fastest at the horizon, not at one even rate", () => {
    const ground = rgbOf(HEMISPHERE.ground);
    const sky = rgbOf(HEMISPHERE.sky);
    /** How far up the turn the middle of a row is, from 0 at its foot to 1 at its top. */
    const along = (y: number): number => ((y + 0.5) / SKY.height - 0.5) / SKY.horizon + 0.5;
    for (let y = 26; y <= 37; y++) {
      const t = along(y);
      const k = t * t * (3 - 2 * t);
      expect(row(y), `row ${y}`).toEqual([0, 1, 2].map((c) => Math.round(ground[c]! + (sky[c]! - ground[c]!) * k)));
    }
    // The first row of the turn is 7 percent of the way up it, and its colour has moved 1.4 percent of the way: an even
    // blend would have moved it 7 percent, to [146, 137, 122].
    expect(along(26)).toBeCloseTo(0.0703, 4);
    expect(row(25)).toEqual([138, 128, 112]);
    expect(row(26)).toEqual([140, 130, 114]);
    // And one step of a row is largest across the horizon.
    const step = (y: number): number => row(y)[0]! - row(y - 1)[0]!;
    expect(step(32)).toBeGreaterThan(step(27));
    expect(step(32)).toBeGreaterThan(step(37));
  });

  it("is made afresh each time, so nothing that draws with it can change another's", () => {
    expect(skyPixels()).not.toBe(pixels);
    expect(skyPixels()).toEqual(pixels);
  });
});

describe("the armature on the stage", () => {
  it("every look, and the focus ring, stands out from both plates by at least 3:1", () => {
    for (const plate of Object.values(PLATE)) {
      for (const look of LOOKS) expect(contrast(look.color, plate), `${look.color} on ${plate}`).toBeGreaterThanOrEqual(3);
      expect(contrast(FOCUS_RING_COLOR, plate)).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives every library armature one of those looks", () => {
    for (const armature of Object.values(ArmatureLibraryFile.parse(armaturesJson).armatures)) {
      expect(LOOKS).toContain(lookOf(armature));
    }
  });

  it("can be told from the stage, and read, on the buttons that look inside the fly, lit and unlit", () => {
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    const named = (value: string): string => (value === "var(--stage-ink)" ? /--stage-ink: (#[0-9a-f]{6});/.exec(css)![1]! : value === "#fff" ? "#ffffff" : value);
    /** The three colours of a button's rule: of its words, its fill and its border. */
    const button = (selector: string) => {
      const rule = css.split("\n").find((line) => line.startsWith(`${selector} {`))!;
      const part = (name: string, pattern: string) => named(new RegExp(`[ ;]${name}: ${pattern}`).exec(rule)![1]!);
      const colour = "(var\\(--stage-ink\\)|#[0-9a-f]{3,6})";
      return { words: part("color", colour), fill: part("background", colour), border: part("border(?:-color)?", `(?:1px solid )?${colour}`) };
    };
    const [unlit, lit] = [button(".inside button"), button('.inside button[aria-pressed="true"]')];
    for (const { words, fill } of [unlit, lit]) expect(contrast(words, fill)).toBeGreaterThanOrEqual(4.5);
    const ring = /\.inside button:focus-visible \{ outline: 3px solid (#[0-9a-f]{6})/.exec(css)![1]!;
    // The lit button's border is white and only sets it off: its fill is what tells it from the stage.
    for (const plate of Object.values(PLATE)) for (const colour of [unlit.border, lit.fill, ring]) expect(contrast(colour, plate), `${colour} on ${plate}`).toBeGreaterThanOrEqual(3);
  });

  it("is not cut off by the lines over its foot, which have no plate of their own: the one in X-ray has a halo in the stage's colour, as it is read close up too", () => {
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    const [hint, line] = [".view .hint", ".inside-line"].map((selector) => css.split("\n").find((one) => one.startsWith(`${selector} { `) && one.includes("text-align"))!);
    for (const rule of [hint, line]) expect(rule).not.toContain("background");
    expect(line).toMatch(/text-shadow: (0 0 \dpx var\(--stage\)(, )?)+;/);
  });

  it("uses the same plate colours as app.css", () => {
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    expect(css).toContain(`--stage: light-dark(${PLATE.light}, ${PLATE.dark});`);
  });
});
