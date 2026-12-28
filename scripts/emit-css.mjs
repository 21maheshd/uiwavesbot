// Writes dist/uiwaves.css from the built bundle, so the file always matches what UIWaves injects.
import { writeFileSync } from "node:fs";
import { getStyles } from "../dist/uiwaves.es.js";

const css = getStyles();
writeFileSync(new URL("../dist/uiwaves.css", import.meta.url), css);
console.log(`dist/uiwaves.css  ${(css.length / 1024).toFixed(2)} kB`);
