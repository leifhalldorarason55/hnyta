/**
 * FIBER SPIKE, backlog task 4. Throwaway code.
 *
 * The spike's own Vite config, so the app's build (vite.config.ts) stays
 * exactly as it is on main. It builds spike.html alone into dist-spike, with
 * relative asset paths, and names the page index.html there, so the folder
 * can be opened from any address.
 *
 *   pnpm --filter @hnyta/web build:spike
 */
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const OUT = "dist-spike";

/** Vite names a built page after its source file. The spike's page must be index.html. */
function entryAsIndex(): Plugin {
  let outDir = OUT;
  return {
    name: "spike-entry-as-index",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const built = resolve(outDir, "spike.html");
      if (existsSync(built)) renameSync(built, resolve(outDir, "index.html"));
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), entryAsIndex()],
  // Nothing from public/ belongs to the spike, should the app ever get one.
  publicDir: false,
  build: {
    outDir: OUT,
    emptyOutDir: true,
    rolldownOptions: { input: { index: "spike.html" } },
    // The page is one script, so nothing is preloaded. Without the polyfill the built script holds no fetch call at all.
    modulePreload: { polyfill: false },
    // three.js, React and Zod make one chunk, as in the app.
    chunkSizeWarningLimit: 1600,
  },
});
