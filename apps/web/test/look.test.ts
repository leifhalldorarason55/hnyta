import { readFileSync } from "node:fs";
import { ArmatureLibraryFile } from "@hnyta/schema";
import { describe, expect, it } from "vitest";
import armaturesJson from "../../../content/armatures.json";
import { contrast, FOCUS_RING_COLOR, LOOKS, lookOf, luminance, PLATE } from "../src/scene/look";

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

  it("uses the same plate colours as app.css", () => {
    const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
    expect(css).toContain(`--stage: light-dark(${PLATE.light}, ${PLATE.dark});`);
  });
});
