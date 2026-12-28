import type { ThemeName } from "../core/Themes";

export type SortDirection = "ascending" | "descending";
export type FilterOperator =
  | "equals"
  | "notEquals"
  | "contains"
  | "greaterThan"
  | "lessThan";

/** Every built-in action. Useful for building an LLM schema for a custom parser. */
export const INTENT_ACTIONS = [
  "removeColumn",
  "hideColumn",
  "showColumn",
  "sort",
  "group",
  "filter",
  "highlight",
  "highlightLessThan",
  "addSign",
  "colorValue",
  "colorAnyValue",
  "changeHeaderColor",
  "changeHeaderBackground",
  "changeTableBorderColor",
  "makeHeaderBold",
  "colorColumn",
  "colorColumnBackground",
  "applyTheme",
  "compareRecords",
  "renameColumn",
  "setColumnWidth",
  "alignColumn",
  "tooltipColumn",
  "search",
  "resetView",
  "freezeColumn"
] as const;

export type IntentAction = (typeof INTENT_ACTIONS)[number] | "unknown";


export type ThemePreset = ThemeName;

export interface Intent {
  action: IntentAction;
  rawPrompt: string;
  column?: string;
  targetColumn?: string;
  newName?: string;
  direction?: SortDirection;
  operator?: FilterOperator;
  value?: string | number | boolean;
  condition?: string;
  threshold?: number;
  highlightColor?: string;
  sign?: string;
  signPosition?: "before" | "after";
  targetValue?: string;
  themePreset?: ThemePreset;
  compareValues?: string[];
  query?: string;
  frozenIndex?: number;
  width?: string;
  alignment?: "left" | "right" | "center";
}
