import { configDefaults, defineConfig } from "vitest/config";

/**
 * The test that holds the generators to their time limits. It reads the clock,
 * so it runs before the others and by itself: beside them it would measure how
 * busy the machine is, and not how fast the generators are.
 */
const timed = ["packages/geometry/test/determinism.test.ts"];

export default defineConfig({
  test: {
    projects: [
      { test: { name: "timed", include: timed, sequence: { groupOrder: 0 } } },
      {
        test: {
          name: "rest",
          include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...timed],
          sequence: { groupOrder: 1 },
        },
      },
    ],
  },
});
