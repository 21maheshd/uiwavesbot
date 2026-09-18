import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import JavaScriptObfuscator from "javascript-obfuscator";

function obfuscateMinifiedBundle() {
  return {
    name: "uiwaves-obfuscate-minified-bundle",
    generateBundle(_options: unknown, bundle: Record<string, { type: string; code?: string }>) {
      Object.entries(bundle).forEach(([fileName, artifact]) => {
        if (artifact.type !== "chunk" || !artifact.code) {
          return;
        }

        if (!fileName.endsWith(".min.js")) {
          return;
        }

        const result = JavaScriptObfuscator.obfuscate(artifact.code, {
          compact: true,
          identifierNamesGenerator: "hexadecimal",
          stringArray: true,
          stringArrayThreshold: 0.65,
          transformObjectKeys: true,
          disableConsoleOutput: true,
          deadCodeInjection: false,
          controlFlowFlattening: false,
          splitStrings: false,
          selfDefending: false,
          renameGlobals: false
        });

        artifact.code = result.getObfuscatedCode();
      });
    }
  };
}

export default defineConfig({
  build: {
    minify: "terser",
    cssMinify: "esbuild",
    terserOptions: {
      compress: {
        passes: 2,
        drop_console: true,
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
    sourcemap: false,
    rollupOptions: {
      plugins: [obfuscateMinifiedBundle()],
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
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts"]
  }
});
