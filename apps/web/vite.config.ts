import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths, so the built app works from any folder it is served from.
  base: "./",
  plugins: [react()],
  build: {
    // three.js, React Three Fiber, React and Zod make one chunk of about 1.3 MB
    // (about 350 kB gzipped). Splitting it would not make the first view faster.
    chunkSizeWarningLimit: 1600,
  },
});
