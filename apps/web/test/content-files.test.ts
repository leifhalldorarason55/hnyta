import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT } from "../src/content-files";

describe("the app's content", () => {
  it("is every pattern file in content/patterns, and every one loads", () => {
    const files = readdirSync(new URL("../../../content/patterns/", import.meta.url))
      .filter((f) => f.endsWith(".json"))
      .sort();
    expect(files.length).toBeGreaterThan(0);
    expect(CONTENT.patterns.map((p) => p.file)).toEqual(files);
    for (const entry of CONTENT.patterns) expect(entry.ok, entry.file).toBe(true);
  });
});
