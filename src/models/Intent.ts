export type SortDirection = "ascending" | "descending";
export type FilterOperator =
  | "equals"
  | "notEquals"
  | "contains"
  | "greaterThan"
  | "lessThan";

export type IntentAction =
  | "removeColumn"
  | "hideColumn"
  | "showColumn"
  | "sort"
  | "group"
  | "filter"
  | "highlight"
  | "highlightLessThan"
  | "addSign"
  | "colorValue"
  | "colorAnyValue"
  | "changeHeaderColor"
  | "changeHeaderBackground"
  | "changeTableBorderColor"
  | "makeHeaderBold"
  | "colorColumn"
  | "colorColumnBackground"
  | "applyTheme"
  | "compareRecords"
  | "renameColumn"
  | "setColumnWidth"
  | "alignColumn"
  | "tooltipColumn"
  | "search"
  | "resetView"
  | "freezeColumn"
  | "unknown";

export type ThemePreset =
  | "light"
  | "dark"
  | "blue"
  | "green"
  | "corporate"
  | "professional"
  | "modern"
  | "minimal"
  | "glassmorphism"
  | "neumorphism";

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
