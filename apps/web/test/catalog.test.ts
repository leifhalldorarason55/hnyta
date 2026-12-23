import { describe, expect, it } from "vitest";
import { CATALOGS, DECIMALS, DEFAULT_LOCALE, format, LOCALES, pickLocale, placeholders, translator, type MessageKey } from "../src/i18n/catalog";
import { INSIDE } from "../src/view";

const reference = CATALOGS[DEFAULT_LOCALE];
const keys = Object.keys(reference) as MessageKey[];

describe("interface catalog", () => {
  it("offers English and Icelandic, English first", () => {
    expect(LOCALES).toEqual(["en", "is"]);
    expect(DEFAULT_LOCALE).toBe("en");
  });

  for (const locale of LOCALES) {
    it(`${locale} has exactly the English keys, none empty, with the same placeholders`, () => {
      const catalog = CATALOGS[locale];
      expect(Object.keys(catalog).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        expect(catalog[key].trim(), `${locale} ${key}`).not.toBe("");
        expect(placeholders(catalog[key]), `${locale} ${key}`).toEqual(placeholders(reference[key]));
      }
    });
  }

  it("keeps the hint that lies over the view to one line of a phone's width, clear of the bead on its way onto the hook", () => {
    for (const locale of LOCALES) {
      // At the hint's 13 pixels a letter is about 6 wide, and a phone 360 pixels wide leaves it 328.
      for (const key of ["station.hint.short.hook", "station.hint.short.tube"] as const) expect(CATALOGS[locale][key].length, `${locale} ${key}`).toBeLessThanOrEqual(50);
    }
  });

  it("lets the count of drawn steps break in two, each short enough to stand beside the speed and the language on a phone", () => {
    for (const locale of LOCALES) {
      // At the button's 14 pixels a letter is about 6.5 wide, and a phone 360 pixels wide leaves its words 95.
      const lines = format(CATALOGS[locale]["steps.summary"], { drawn: "11", total: "12" }).split(" ");
      expect(lines, locale).toHaveLength(2);
      for (const line of lines) expect(line.length, `${locale} ${line}`).toBeLessThanOrEqual(14);
    }
  });

  it("keeps the line that says what one is looking at, which has the hint's place, as short as that", () => {
    for (const locale of LOCALES) for (const { line } of INSIDE) expect(CATALOGS[locale][line].length, `${locale} ${line}`).toBeLessThanOrEqual(50);
  });

  it("writes decimals the same way in every locale that stands in for one the browser does not know", () => {
    for (const locale of LOCALES) {
      expect(DECIMALS[locale][0]).toBe(locale);
      for (const other of DECIMALS[locale]) {
        for (const digits of [0, 2]) {
          const written = (l: string) => [0, 0.25, 0.5, 1, 2, 0.07].map((n) => new Intl.NumberFormat(l, { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(n));
          expect(written(other), `${locale} as ${other}`).toEqual(written(locale));
        }
      }
    }
  });

  it("names each language in that language", () => {
    expect(CATALOGS.en["locale.self"]).toBe("English");
    expect(CATALOGS.is["locale.self"]).toBe("Íslenska");
  });
});

describe("pickLocale", () => {
  it("takes the first preferred language it has, by language", () => {
    expect(pickLocale(["is-IS", "en-US"])).toBe("is");
    expect(pickLocale(["de-DE", "is"])).toBe("is");
    expect(pickLocale(["EN-gb"])).toBe("en");
  });

  it("falls back to English", () => {
    expect(pickLocale(["de-DE", "fr"])).toBe("en");
    expect(pickLocale([])).toBe("en");
  });
});

describe("format", () => {
  it("fills placeholders, and leaves one with no value as it is", () => {
    expect(format("Size {size}", { size: "14" })).toBe("Size 14");
    expect(format("{a} and {b}", { a: 1 })).toBe("1 and {b}");
    expect(placeholders("{b} then {a}, {b}")).toEqual(["a", "b", "b"]);
  });

  it("translates through the chosen locale", () => {
    expect(translator("en")("armature.size", { size: "10mm" })).toBe("Size 10mm");
    expect(translator("is")("armature.size", { size: "10mm" })).toBe("Stærð 10mm");
  });
});
