import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist/renderer",
    emptyOutDir: true,
    sourcemap: false,
    // The renderer ships as a SINGLE IIFE bundle that scripts/inline-renderer-bundle.mjs
    // inlines into one <script> in the WKWebView index.html (it asserts exactly one
    // entrypoint). Code-splitting / manualChunks would emit multiple chunks and BREAK
    // that inline step, and buys nothing for a local file:// load (no network, no lazy
    // fetch). So the >500kB advisory is expected here — raise the threshold rather than
    // split. ~508kB min / ~135kB gzip is React 19 + Astryx primitives, largely required.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: { format: "iife" },
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    coverage: { reporter: ["text", "html"] },
  },
});
