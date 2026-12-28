import { defineConfig } from "vite";

/**
 * Builds the React wrapper (uiwavesbot/react). It imports the core from "uiwavesbot",
 * so apps get one copy of UIWaves; React is a peer dependency.
 * Its type declarations come from the main build (dist/react/index.d.ts).
 */
export default defineConfig({
  build: {
    outDir: "dist/react",
    emptyOutDir: false,
    sourcemap: true,
    minify: false,
    lib: {
      entry: "src/react/index.ts",
      formats: ["es", "cjs"],
      fileName: (format) => (format === "es" ? "index.js" : "index.cjs")
    },
    rollupOptions: {
      external: ["react", "react/jsx-runtime", "uiwavesbot"]
    }
  }
});
