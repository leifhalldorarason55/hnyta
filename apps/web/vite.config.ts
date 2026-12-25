import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths, so the built app works from any folder it is served from.
  base: "./",
  plugins: [react()],
  build: {
    // three.js, React Three Fiber, React, Zod and the app's own code make one chunk of
    // about 1.6 MB (about 475 kB gzipped). Splitting it would not make the first view
    // faster. The limit is a little over that, to say when it grows again.
    chunkSizeWarningLimit: 1700,
  },
});
