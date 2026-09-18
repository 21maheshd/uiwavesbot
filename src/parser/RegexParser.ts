import type { Intent, ThemePreset } from "../models/Intent";
import type { CommandRegistry } from "../core/CommandRegistry";
import { IntentFactory } from "./IntentFactory";
import type { PromptParser } from "./PromptParser";

const SYNONYMS: Record<string, string> = {
  delete: "remove",
  desc: "descending",
  asc: "ascending"
};

const DIRECTION_WORDS = new Set(["ascending", "descending"]);

const THEME_KEYWORDS: Array<{ tokens: string[]; preset: ThemePreset }> = [
  { tokens: ["dark"], preset: "dark" },
  { tokens: ["light"], preset: "light" },
  { tokens: ["blue"], preset: "blue" },
  { tokens: ["green"], preset: "green" },
  { tokens: ["corporate"], preset: "corporate" },
  { tokens: ["professional"], preset: "professional" },
  { tokens: ["modern"], preset: "modern" },
  { tokens: ["minimal"], preset: "minimal" },
  { tokens: ["glassmorphism"], preset: "glassmorphism" },
  { tokens: ["neumorphism"], preset: "neumorphism" }
];

const THEME_VERBS = ["change", "make", "apply", "use", "set", "switch"];

export class RegexParser implements PromptParser {
  public constructor(private readonly registry: CommandRegistry) { }

  public parse(prompt: string): Intent {
    const normalized = this.normalize(prompt);
    const command = this.registry.findMatchingDefinition(normalized);

    if (!command) {
      const fallbackTheme = this.parseThemeFallback(normalized, prompt);
      if (fallbackTheme) {
        return fallbackTheme;
      }
      return IntentFactory.unknown(prompt);
    }

    const extractors: Record<string, (text: string, raw: string) => Intent> = {
      removeColumn: this.parseColumnOnly.bind(this, "removeColumn"),
      hideColumn: this.parseColumnOnly.bind(this, "hideColumn"),
      showColumn: this.parseColumnOnly.bind(this, "showColumn"),
      sort: this.parseSort.bind(this),
      group: this.parseGroup.bind(this),
      filter: this.parseFilter.bind(this),
      highlight: this.parseHighlight.bind(this),
      highlightLessThan: this.parseHighlightLessThan.bind(this),
      addSign: this.parseAddSign.bind(this),
      colorValue: this.parseColorValue.bind(this),
      colorAnyValue: this.parseColorAnyValue.bind(this),
      colorColumn: this.parseColorColumn.bind(this),
      colorColumnBackground: this.parseColorColumnBackground.bind(this),
      changeHeaderColor: this.parseHeaderColor.bind(this),
      changeHeaderBackground: this.parseHeaderBackground.bind(this),
      changeTableBorderColor: this.parseTableBorderColor.bind(this),
      makeHeaderBold: this.parseHeaderBold.bind(this),
      compareRecords: this.parseCompareRecords.bind(this),
      applyTheme: this.parseTheme.bind(this),
      renameColumn: this.parseRename.bind(this),
      setColumnWidth: this.parseColumnWidth.bind(this),
      alignColumn: this.parseColumnAlignment.bind(this),
      tooltipColumn: this.parseColumnTooltip.bind(this),
      search: this.parseSearch.bind(this),
      resetView: this.parseReset.bind(this),
      freezeColumn: this.parseFreeze.bind(this)
    };

    const extractor = extractors[command.action];
    if (!extractor) {
      return IntentFactory.unknown(prompt);
    }

    return extractor(normalized, prompt);
  }

  private normalize(prompt: string): string {
    let output = prompt.trim().toLowerCase().replace(/\s+/g, " ");
    Object.entries(SYNONYMS).forEach(([from, to]) => {
      output = output.replace(new RegExp(`\\b${from}\\b`, "g"), to);
    });
    return output;
  }

  private parseColumnOnly(action: "removeColumn" | "hideColumn" | "showColumn", normalized: string, raw: string): Intent {
    const match = normalized.match(/(?:remove|hide|show)\s+(.+?)(?:\s+column)?$/i);
    const column = match?.[1]?.trim();
    return IntentFactory.create({ action, rawPrompt: raw, column: this.toTitle(column) });
  }

  private parseSort(normalized: string, raw: string): Intent {
    const match = normalized.match(/sort\s+(?:by\s+)?(.+?)(?:\s+(ascending|descending))?$/i);
    const column = match?.[1]?.trim();
    const directionToken = match?.[2]?.trim();
    return IntentFactory.create({
      action: "sort",
      rawPrompt: raw,
      column: this.toTitle(column),
      direction: DIRECTION_WORDS.has(directionToken ?? "") ? (directionToken as "ascending" | "descending") : "ascending"
    });
  }

  private parseGroup(normalized: string, raw: string): Intent {
    const match = normalized.match(/group\s+(?:by\s+)?(.+)$/i);
    return IntentFactory.create({
      action: "group",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim())
    });
  }

  private parseFilter(normalized: string, raw: string): Intent {
    const match = normalized.match(
      /filter\s+(.+?)\s+(equals|contains|greater than|less than|not equals)\s+(.+)$/i
    );
    if (!match) {
      return IntentFactory.create({ action: "filter", rawPrompt: raw });
    }

    const operatorMap: Record<string, "equals" | "contains" | "greaterThan" | "lessThan" | "notEquals"> = {
      equals: "equals",
      contains: "contains",
      "greater than": "greaterThan",
      "less than": "lessThan",
      "not equals": "notEquals"
    };

    const [, column, operatorRaw, rawValue] = match;
    return IntentFactory.create({
      action: "filter",
      rawPrompt: raw,
      column: this.toTitle(column.trim()),
      operator: operatorMap[operatorRaw.toLowerCase()],
      value: this.parseValue(rawValue)
    });
  }

  private parseHighlight(normalized: string, raw: string): Intent {
    const match = normalized.match(/highlight\s+(.+?)(?:\s+rows?)?(?:\s+with\s+(.+?)\s+colou?r)?$/i);
    return IntentFactory.create({
      action: "highlight",
      rawPrompt: raw,
      condition: this.toTitle(match?.[1]?.trim()),
      highlightColor: this.normalizeColor(match?.[2])
    });
  }

  private parseHighlightLessThan(normalized: string, raw: string): Intent {
    const match = normalized.match(
      /highlight\s+(.+?)\s+less\s+than\s+(.+?)(?:\s+with\s+(.+?)\s+colou?r)?$/i
    );

    const thresholdRaw = match?.[2]?.trim();
    const thresholdNumeric = thresholdRaw ? Number(thresholdRaw.replace(/,/g, "")) : Number.NaN;

    return IntentFactory.create({
      action: "highlightLessThan",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      threshold: Number.isFinite(thresholdNumeric) ? thresholdNumeric : undefined,
      highlightColor: this.normalizeColor(match?.[3])
    });
  }

  private parseAddSign(_normalized: string, raw: string): Intent {
    const match = raw.match(/add\s+(.+?)\s+(before|after)\s+(?:the\s+)?(.+)$/i);
    return IntentFactory.create({
      action: "addSign",
      rawPrompt: raw,
      sign: match?.[1],
      signPosition: (match?.[2]?.trim().toLowerCase() as "before" | "after" | undefined) ?? undefined,
      column: this.toTitle(match?.[3]?.replace(/\s+column$/i, "").trim())
    });
  }

  private parseColorValue(normalized: string, raw: string): Intent {
    const match = normalized.match(/show\s+(.+?)\s+value\s+(.+?)\s+in\s+(.+?)\s+colou?r$/i);
    return IntentFactory.create({
      action: "colorValue",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      targetValue: match?.[2]?.trim(),
      highlightColor: this.normalizeColor(match?.[3])
    });
  }

  private parseColorAnyValue(normalized: string, raw: string): Intent {
    const match = normalized.match(/make\s+(.+?)\s+values?\s+(.+?)\s+colou?r$/i);
    return IntentFactory.create({
      action: "colorAnyValue",
      rawPrompt: raw,
      targetValue: match?.[1]?.trim(),
      highlightColor: this.normalizeColor(match?.[2])
    });
  }

  private parseColorColumn(normalized: string, raw: string): Intent {
    const match = normalized.match(/make\s+(.+?)\s+(.+?)\s+colou?r$/i);
    return IntentFactory.create({
      action: "colorColumn",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      highlightColor: this.normalizeColor(match?.[2])
    });
  }

  private parseColorColumnBackground(normalized: string, raw: string): Intent {
    const match = normalized.match(/make\s+(.+?)\s+background\s+colou?r\s+to\s+(.+?)(?:\s+colou?r)?$/i);
    return IntentFactory.create({
      action: "colorColumnBackground",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      highlightColor: this.normalizeColor(match?.[2])
    });
  }

  private parseHeaderColor(normalized: string, raw: string): Intent {
    const match = normalized.match(/(?:change|make)\s+header\s+(?:text\s+)?color\s+(?:to\s+)?(.+?)(?:\s+colou?r)?$/i);
    return IntentFactory.create({
      action: "changeHeaderColor",
      rawPrompt: raw,
      highlightColor: this.normalizeColor(match?.[1])
    });
  }

  private parseHeaderBackground(normalized: string, raw: string): Intent {
    const match = normalized.match(/make\s+header\s+background\s+(.+?)(?:\s+colou?r)?$/i);
    return IntentFactory.create({
      action: "changeHeaderBackground",
      rawPrompt: raw,
      highlightColor: this.normalizeColor(match?.[1])
    });
  }

  private parseTableBorderColor(normalized: string, raw: string): Intent {
    const match = normalized.match(/change\s+table\s+border\s+color\s+to\s+(.+?)(?:\s+colou?r)?$/i);
    return IntentFactory.create({
      action: "changeTableBorderColor",
      rawPrompt: raw,
      highlightColor: this.normalizeColor(match?.[1])
    });
  }

  private parseHeaderBold(_normalized: string, raw: string): Intent {
    return IntentFactory.create({
      action: "makeHeaderBold",
      rawPrompt: raw
    });
  }

  private parseCompareRecords(normalized: string, raw: string): Intent {
    const match = normalized.match(/compare\s+(?:these\s+)?records?\s*-\s*(.+)$/i);
    const compareValues = (match?.[1] ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    return IntentFactory.create({
      action: "compareRecords",
      rawPrompt: raw,
      compareValues
    });
  }

  private parseTheme(normalized: string, raw: string): Intent {
    const matched = THEME_KEYWORDS.find(({ tokens }) =>
      tokens.every((token) => normalized.includes(token))
    );

    return IntentFactory.create({
      action: "applyTheme",
      rawPrompt: raw,
      themePreset: matched?.preset
    });
  }

  private parseThemeFallback(normalized: string, raw: string): Intent | undefined {
    const hasThemeVerb = THEME_VERBS.some((verb) => normalized.includes(verb));
    if (!hasThemeVerb) {
      return undefined;
    }

    const matched = THEME_KEYWORDS.find(({ tokens }) =>
      tokens.every((token) => normalized.includes(token))
    );

    if (!matched) {
      return undefined;
    }

    return IntentFactory.create({
      action: "applyTheme",
      rawPrompt: raw,
      themePreset: matched.preset
    });
  }

  private parseRename(normalized: string, raw: string): Intent {
    const match = normalized.match(/rename\s+(.+?)\s+to\s+(.+)$/i);
    return IntentFactory.create({
      action: "renameColumn",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      newName: this.toTitle(match?.[2]?.trim())
    });
  }

  private parseColumnWidth(normalized: string, raw: string): Intent {
    const match = normalized.match(/set\s+(.+?)\s+width\s+(\d+(?:\.\d+)?(?:px|%|rem))$/i);
    return IntentFactory.create({
      action: "setColumnWidth",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      width: match?.[2]
    });
  }

  private parseColumnAlignment(normalized: string, raw: string): Intent {
    const match = normalized.match(/align\s+(.+?)\s+content\s+to\s+(left|right|center)$/i);
    return IntentFactory.create({
      action: "alignColumn",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim()),
      alignment: match?.[2] as "left" | "right" | "center" | undefined
    });
  }

  private parseColumnTooltip(normalized: string, raw: string): Intent {
    const match = normalized.match(/add\s+tooltip\s+on\s+(.+?)(?:\s+column)?$/i);
    return IntentFactory.create({
      action: "tooltipColumn",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim())
    });
  }

  private parseSearch(normalized: string, raw: string): Intent {
    const match = normalized.match(/search\s+(.+)$/i);
    return IntentFactory.create({
      action: "search",
      rawPrompt: raw,
      query: match?.[1]?.trim()
    });
  }

  private parseReset(_normalized: string, raw: string): Intent {
    return IntentFactory.create({ action: "resetView", rawPrompt: raw });
  }

  private parseFreeze(normalized: string, raw: string): Intent {
    if (/freeze\s+first\s+column/i.test(normalized)) {
      return IntentFactory.create({ action: "freezeColumn", rawPrompt: raw, frozenIndex: 0 });
    }
    const match = normalized.match(/freeze\s+(.+?)\s+column/i);
    return IntentFactory.create({
      action: "freezeColumn",
      rawPrompt: raw,
      column: this.toTitle(match?.[1]?.trim())
    });
  }

  private parseValue(rawValue: string): string | number | boolean {
    const trimmed = rawValue.trim();
    if (trimmed.toLowerCase() === "true") {
      return true;
    }
    if (trimmed.toLowerCase() === "false") {
      return false;
    }
    const numeric = Number(trimmed.replace(/,/g, ""));
    if (!Number.isNaN(numeric) && trimmed !== "") {
      return numeric;
    }
    return trimmed;
  }

  private toTitle(value?: string): string | undefined {
    if (!value) {
      return undefined;
    }
    return value
      .split(" ")
      .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
      .join(" ");
  }

  private normalizeColor(color?: string): string | undefined {
    if (!color) {
      return undefined;
    }
    const normalized = color.trim().toLowerCase();
    const aliases: Record<string, string> = {
      red: "#ffdddd",
      green: "#ddffdd",
      yellow: "#fff4bf",
      blue: "#ddeaff",
      orange: "#ffe5cc",
      pink: "#ffe0ef"
    };
    return aliases[normalized] ?? normalized;
  }
}
