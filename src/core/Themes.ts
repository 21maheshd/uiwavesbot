/**
 * Theme registry: the single source of truth for table themes.
 * Each theme is a set of CSS custom properties applied to the UIWaves table root.
 * Developers can override any token in their own CSS, e.g. `.uiwaves-root { --uw-accent: #e11d48; }`.
 */

export type ThemeName =
  | "light"
  | "dark"
  | "graphite"
  | "corporate"
  | "ocean"
  | "forest"
  | "sunset"
  | "rose"
  | "aurora"
  | "minimal"
  | "high-contrast";

export interface ThemeTokens {
  /** Table surface */
  surface: string;
  /** Body text */
  text: string;
  /** Secondary text (sort icons, card keys, placeholders) */
  muted: string;
  /** Cell and frame borders */
  border: string;
  /** Header background (any CSS background, gradients allowed) */
  headerBg: string;
  /** Header text */
  headerText: string;
  /** Even-row background (solid color so frozen cells stay opaque) */
  rowAlt: string;
  /** Row hover background */
  rowHover: string;
  /** Accent for focus rings, active sort, chips */
  accent: string;
  /** Soft accent background (chips, group rows) */
  accentSoft: string;
  /** Text on top of accentSoft */
  accentText: string;
  /** Default highlight color for "Highlight ... rows" */
  highlight: string;
  /** Filter row background */
  filterBg: string;
  /** Input background */
  inputBg: string;
  /** Outer frame shadow */
  shadow: string;
}

export interface ThemeDefinition {
  name: ThemeName;
  label: string;
  description: string;
  /** Words that select this theme in a prompt (matched as whole words) */
  keywords: string[];
  /** Example prompt shown in the command catalog */
  prompt: string;
  /** Whether the theme is dark (used to pick readable defaults) */
  dark: boolean;
  tokens: ThemeTokens;
}

const lightBase: ThemeTokens = {
  surface: "#ffffff",
  text: "#0a1324",
  muted: "#5b6b82",
  border: "#e2e8f2",
  headerBg: "#f6f8fc",
  headerText: "#1e293b",
  rowAlt: "#ffffff",
  rowHover: "#f3f7ff",
  accent: "#2563eb",
  accentSoft: "#eaf1ff",
  accentText: "#1d4ed8",
  highlight: "#fef3c7",
  filterBg: "#fbfcfe",
  inputBg: "#ffffff",
  shadow: "0 1px 2px rgba(10, 19, 36, 0.05), 0 8px 24px -12px rgba(10, 19, 36, 0.12)"
};

export const THEMES: ThemeDefinition[] = [
  {
    name: "light",
    label: "Light",
    description: "Clean, neutral default that fits most products.",
    keywords: ["light", "default"],
    prompt: "Change to light mode",
    dark: false,
    tokens: lightBase
  },
  {
    name: "dark",
    label: "Dark",
    description: "Deep navy surfaces with cyan accents.",
    keywords: ["dark", "night"],
    prompt: "Change to dark mode",
    dark: true,
    tokens: {
      surface: "#0d1a36",
      text: "#e7edf7",
      muted: "#93a4bf",
      border: "#1f2f52",
      headerBg: "#070f22",
      headerText: "#f1f5fb",
      rowAlt: "#0f1f40",
      rowHover: "#15284f",
      accent: "#22d3ee",
      accentSoft: "#123a4d",
      accentText: "#a5f3fc",
      highlight: "#3b3410",
      filterBg: "#0a1530",
      inputBg: "#0d1a36",
      shadow: "0 10px 30px -12px rgba(0, 0, 0, 0.6)"
    }
  },
  {
    name: "graphite",
    label: "Graphite",
    description: "Neutral charcoal dark mode for dense, data-heavy screens.",
    keywords: ["graphite", "charcoal", "slate"],
    prompt: "Apply graphite theme",
    dark: true,
    tokens: {
      surface: "#18181b",
      text: "#f4f4f5",
      muted: "#a1a1aa",
      border: "#2e2e33",
      headerBg: "#111113",
      headerText: "#fafafa",
      rowAlt: "#1d1d21",
      rowHover: "#26262b",
      accent: "#a78bfa",
      accentSoft: "#2e2648",
      accentText: "#ddd6fe",
      highlight: "#3d3517",
      filterBg: "#141417",
      inputBg: "#18181b",
      shadow: "0 10px 30px -12px rgba(0, 0, 0, 0.7)"
    }
  },
  {
    name: "corporate",
    label: "Corporate",
    description: "Navy header and zebra rows for reports and back-office tools.",
    keywords: ["corporate", "professional", "business", "enterprise"],
    prompt: "Apply corporate theme",
    dark: false,
    tokens: {
      ...lightBase,
      border: "#dbe3ef",
      headerBg: "#1e3a8a",
      headerText: "#ffffff",
      rowAlt: "#f7f9fd",
      rowHover: "#edf2fc",
      accent: "#1d4ed8",
      accentSoft: "#e3ebfb",
      accentText: "#1e3a8a"
    }
  },
  {
    name: "ocean",
    label: "Ocean",
    description: "Calm teal header with cool, airy rows.",
    keywords: ["ocean", "teal", "blue", "sea"],
    prompt: "Apply ocean theme",
    dark: false,
    tokens: {
      ...lightBase,
      text: "#0b2530",
      border: "#d3e9ee",
      headerBg: "#0e7490",
      headerText: "#ffffff",
      rowAlt: "#f3fbfc",
      rowHover: "#e4f6f9",
      accent: "#0891b2",
      accentSoft: "#dcf4f8",
      accentText: "#0e7490",
      filterBg: "#f7fcfd"
    }
  },
  {
    name: "forest",
    label: "Forest",
    description: "Emerald header for finance, sustainability and health data.",
    keywords: ["forest", "emerald", "green"],
    prompt: "Apply forest theme",
    dark: false,
    tokens: {
      ...lightBase,
      text: "#0c2219",
      border: "#d5ebdf",
      headerBg: "#047857",
      headerText: "#ffffff",
      rowAlt: "#f4fbf7",
      rowHover: "#e6f6ed",
      accent: "#059669",
      accentSoft: "#dcf5e8",
      accentText: "#047857",
      filterBg: "#f8fdfa"
    }
  },
  {
    name: "sunset",
    label: "Sunset",
    description: "Warm amber accents for friendly, consumer-facing tables.",
    keywords: ["sunset", "amber", "orange", "warm"],
    prompt: "Apply sunset theme",
    dark: false,
    tokens: {
      ...lightBase,
      text: "#2a160a",
      muted: "#7c5a45",
      border: "#f3e0cf",
      headerBg: "#fff4e8",
      headerText: "#9a3412",
      rowAlt: "#fffaf5",
      rowHover: "#fff1e3",
      accent: "#ea580c",
      accentSoft: "#ffedd9",
      accentText: "#c2410c",
      highlight: "#fde68a",
      filterBg: "#fffcf8"
    }
  },
  {
    name: "rose",
    label: "Rose",
    description: "Soft rose tones with crisp contrast.",
    keywords: ["rose", "pink", "berry"],
    prompt: "Apply rose theme",
    dark: false,
    tokens: {
      ...lightBase,
      text: "#2b0d17",
      muted: "#86566a",
      border: "#f5dbe3",
      headerBg: "#fff1f4",
      headerText: "#9f1239",
      rowAlt: "#fff8fa",
      rowHover: "#ffeef2",
      accent: "#e11d48",
      accentSoft: "#ffe4ea",
      accentText: "#be123c",
      filterBg: "#fffbfc"
    }
  },
  {
    name: "aurora",
    label: "Aurora",
    description: "Indigo header with the UIWaves cyan-to-violet gradient accent.",
    keywords: ["aurora", "gradient", "brand", "modern", "vibrant"],
    prompt: "Apply aurora theme",
    dark: false,
    tokens: {
      ...lightBase,
      border: "#e4e3f7",
      headerBg: "#3b2fc9",
      headerText: "#ffffff",
      rowAlt: "#fafaff",
      rowHover: "#f1f0ff",
      accent: "#7657f5",
      accentSoft: "#efebff",
      accentText: "#5b3fd6",
      filterBg: "#fbfbff"
    }
  },
  {
    name: "minimal",
    label: "Minimal",
    description: "No frame, no fills: just content and hairlines.",
    keywords: ["minimal", "clean", "simple", "plain"],
    prompt: "Apply minimal theme",
    dark: false,
    tokens: {
      ...lightBase,
      border: "#eef1f5",
      headerBg: "#ffffff",
      headerText: "#5b6b82",
      rowHover: "#f8fafc",
      accent: "#0a1324",
      accentSoft: "#f1f4f8",
      accentText: "#0a1324",
      filterBg: "#ffffff",
      shadow: "none"
    }
  },
  {
    name: "high-contrast",
    label: "High contrast",
    description: "Maximum legibility for accessibility (WCAG AAA text contrast).",
    keywords: ["contrast", "accessible", "accessibility"],
    prompt: "Apply high contrast theme",
    dark: false,
    tokens: {
      surface: "#ffffff",
      text: "#000000",
      muted: "#1f1f1f",
      border: "#000000",
      headerBg: "#000000",
      headerText: "#ffffff",
      rowAlt: "#f2f2f2",
      rowHover: "#e6e6e6",
      accent: "#0040c1",
      accentSoft: "#ffff00",
      accentText: "#000000",
      highlight: "#ffff00",
      filterBg: "#ffffff",
      inputBg: "#ffffff",
      shadow: "none"
    }
  }
];

export const DEFAULT_THEME: ThemeName = "light";

export function getTheme(name: string | undefined): ThemeDefinition | undefined {
  if (!name) {
    return undefined;
  }
  const normalized = name.trim().toLowerCase().replace(/\s+/g, "-");
  return THEMES.find((theme) => theme.name === normalized);
}

/** Finds a theme mentioned in free text, matching whole words only ("highlight" never means "light"). */
export function findThemeInText(text: string): ThemeDefinition | undefined {
  const normalized = text.toLowerCase();
  if (/\bhigh[\s-]?contrast\b/.test(normalized)) {
    return getTheme("high-contrast");
  }
  return THEMES.find((theme) =>
    theme.keywords.some((keyword) => new RegExp(`\\b${keyword}\\b`).test(normalized))
  );
}

const TOKEN_TO_VAR: Record<keyof ThemeTokens, string> = {
  surface: "--uw-surface",
  text: "--uw-text",
  muted: "--uw-muted",
  border: "--uw-border",
  headerBg: "--uw-header-bg",
  headerText: "--uw-header-text",
  rowAlt: "--uw-row-alt",
  rowHover: "--uw-row-hover",
  accent: "--uw-accent",
  accentSoft: "--uw-accent-soft",
  accentText: "--uw-accent-text",
  highlight: "--uw-highlight",
  filterBg: "--uw-filter-bg",
  inputBg: "--uw-input-bg",
  shadow: "--uw-shadow"
};

/** Generates one CSS rule per theme, e.g. `.uiwaves-theme-ocean { --uw-accent: ...; }`. */
export function buildThemeCss(): string {
  return THEMES.map((theme) => {
    const declarations = (Object.keys(TOKEN_TO_VAR) as Array<keyof ThemeTokens>)
      .map((key) => `${TOKEN_TO_VAR[key]}: ${theme.tokens[key]};`)
      .join(" ");
    const scheme = theme.dark ? " color-scheme: dark;" : " color-scheme: light;";
    return `.uiwaves-root.uiwaves-theme-${theme.name} { ${declarations}${scheme} }`;
  }).join("\n");
}
