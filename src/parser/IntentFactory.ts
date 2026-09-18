import type { FilterOperator, Intent, IntentAction, SortDirection, ThemePreset } from "../models/Intent";

interface CreateIntentInput {
  action: IntentAction;
  rawPrompt: string;
  column?: string;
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
  newName?: string;
  frozenIndex?: number;
  width?: string;
  alignment?: "left" | "right" | "center";
}

export class IntentFactory {
  public static create(input: CreateIntentInput): Intent {
    return {
      action: input.action,
      rawPrompt: input.rawPrompt,
      column: input.column,
      direction: input.direction,
      operator: input.operator,
      value: input.value,
      condition: input.condition,
      threshold: input.threshold,
      highlightColor: input.highlightColor,
      sign: input.sign,
      signPosition: input.signPosition,
      targetValue: input.targetValue,
      themePreset: input.themePreset,
      compareValues: input.compareValues,
      query: input.query,
      newName: input.newName,
      frozenIndex: input.frozenIndex,
      width: input.width,
      alignment: input.alignment
    };
  }

  public static unknown(rawPrompt: string): Intent {
    return {
      action: "unknown",
      rawPrompt
    };
  }
}
