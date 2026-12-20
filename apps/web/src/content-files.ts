/** Reads every file in content/ at build time. Adding a pattern file adds it to the app. */
import armatures from "../../../content/armatures.json";
import materials from "../../../content/materials.json";
import { loadContent } from "./content";

const patternModules: Record<string, unknown> = import.meta.glob("../../../content/patterns/*.json", {
  eager: true,
  import: "default",
});

const patterns = Object.fromEntries(
  Object.entries(patternModules).map(([path, json]) => [path.slice(path.lastIndexOf("/") + 1), json]),
);

export const CONTENT = loadContent(armatures, materials, patterns);
