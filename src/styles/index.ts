import { assistantCss } from "./assistantCss";
import { printCss } from "./printCss";
import { tableCss } from "./tableCss";

export const STYLE_ELEMENT_ID = "uiwaves-styles";

/** The complete UIWaves stylesheet. The build writes the same CSS to dist/uiwaves.css. */
export function buildStyles(): string {
  return [tableCss(), assistantCss(), printCss()]
    .join("\n")
    .split("\n")
    .map((line) => line.replace(/^ {6}/, ""))
    .join("\n")
    .trim() + "\n";
}

export interface StyleOptions {
  /** false: do not inject a <style> tag (load dist/uiwaves.css yourself). */
  inject?: boolean;
  /** Nonce for the injected <style> tag, for a Content-Security-Policy without 'unsafe-inline'. */
  nonce?: string;
}

/** Adds the UIWaves <style> tag once per document. */
export function ensureStyles(options: StyleOptions = {}): void {
  if (options.inject === false || typeof document === "undefined") {
    return;
  }
  if (document.getElementById(STYLE_ELEMENT_ID)) {
    return;
  }
  const style = document.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  if (options.nonce) {
    style.nonce = options.nonce;
    style.setAttribute("nonce", options.nonce);
  }
  style.textContent = buildStyles();
  document.head.appendChild(style);
}
