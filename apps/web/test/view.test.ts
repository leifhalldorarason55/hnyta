import { describe, expect, it } from "vitest";
import { CATALOGS, LOCALES } from "../src/i18n/catalog";
import { INSIDE, nextView } from "../src/view";

describe("the view of the fly", () => {
  it("is switched on by its button, and off again by the same one", () => {
    expect(nextView("normal", "XRAY_TOGGLE")).toBe("xray");
    expect(nextView("xray", "XRAY_TOGGLE")).toBe("normal");
  });

  it("has a button for each view but the plain one, which switches that view and says what it shows in every language", () => {
    expect(new Set(INSIDE.map(({ view }) => view)).size).toBe(INSIDE.length);
    for (const { view, event, label, line } of INSIDE) {
      expect(view).not.toBe("normal");
      expect(nextView("normal", event)).toBe(view);
      expect(nextView(view, event)).toBe("normal");
      for (const locale of LOCALES) expect(CATALOGS[locale][label]).not.toBe(CATALOGS[locale][line]);
    }
  });
});
