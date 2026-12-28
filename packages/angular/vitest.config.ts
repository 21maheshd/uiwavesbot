import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Runs the built Angular wrapper (dist/angular) against the core source, with Angular from this folder. */
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@angular\/(core|common|compiler|platform-browser)$/, replacement: here("./node_modules/@angular/$1") },
      { find: /^rxjs$/, replacement: here("./node_modules/rxjs") },
      { find: /^uiwavesbot$/, replacement: here("../../src/index.ts") },
      { find: /^uiwavesbot-angular$/, replacement: here("../../dist/angular/fesm2022/uiwavesbot-angular.mjs") }
    ]
  },
  test: {
    root: here("."),
    environment: "jsdom",
    include: ["test/**/*.test.ts"],
    server: { deps: { inline: [/@angular/, /uiwavesbot-angular/] } }
  }
});
