import {
  UIWaves,
  INTENT_ACTIONS,
  type UIWavesOptions,
  type UIWavesEvents,
  type UIWavesPermissions,
  type UIWavesState,
  type ColumnDefinition,
  type PromptHandler,
  type PromptResult,
  type PromptParserPlugin,
  type ParserContext,
  type CustomCommand,
  type Intent,
  type IntentAction,
  type ThemeInfo,
  type ThemeName,
  type CommandsTab
} from "./core/UIWaves";
import type { CustomCommandContext, RowView } from "./core/CustomCommands";
import { buildStyles } from "./styles";

export {
  UIWaves as UIWaves,
  INTENT_ACTIONS,
  type UIWavesOptions,
  type UIWavesEvents,
  type UIWavesPermissions,
  type UIWavesState,
  type ColumnDefinition,
  type PromptHandler,
  type PromptResult,
  type PromptParserPlugin,
  type ParserContext,
  type CustomCommand,
  type CustomCommandContext,
  type RowView,
  type Intent,
  type IntentAction,
  type ThemeInfo,
  type ThemeName,
  type CommandsTab
};

const globalUIWaves = {
  init: (options: UIWavesOptions) => UIWaves.init(options),
  /** All available table themes. */
  get themes(): ThemeInfo[] {
    return UIWaves.themes;
  }
};

export const init = globalUIWaves.init;

/** All available table themes (also available as `window.UIWaves.themes` in the browser build). */
export const themes: ThemeInfo[] = UIWaves.themes;

/** The UIWaves stylesheet as text (the same CSS as dist/uiwaves.css), e.g. for server-side rendering. */
export const getStyles = (): string => buildStyles();

if (typeof window !== "undefined") {
  (window as unknown as { UIWaves?: typeof globalUIWaves }).UIWaves = globalUIWaves;
}

export default globalUIWaves;
