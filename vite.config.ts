import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

export default defineConfig({
  build: {
    minify: "terser",
    cssMinify: "esbuild",
    terserOptions: {
      compress: {
        passes: 2,
        drop_debugger: true
      },
      mangle: true,
      format: {
        comments: false
      }
    },
    lib: {
      entry: "src/index.ts",
      name: "UIWaves",
      formats: ["es", "umd", "iife"],
      fileName: (format) => {
        if (format === "iife") {
          return "uiwaves.min.js";
        }
        return `uiwaves.${format}.js`;
      }
    },
    // source maps let teams audit and debug the shipped code
    sourcemap: true,
    // dist/uiwaves.css is written by scripts/emit-css.mjs after the build
    rollupOptions: {
      output: {
        exports: "named"
      }
    }
  },
  plugins: [
    dts({
      include: ["src"],
      outDir: "dist"
    })
  ],
  resolve: {
    // the React wrapper imports the core by package name; resolve it to source in tests
    alias: { uiwavesbot: "/src/index.ts" }
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts"]
  }
});
