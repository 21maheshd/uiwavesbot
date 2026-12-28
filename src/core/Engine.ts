import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import { ApplyThemeCommand } from "../commands/ApplyThemeCommand";
import { AddSignCommand } from "../commands/AddSignCommand";
import { AlignColumnCommand } from "../commands/AlignColumnCommand";
import { ChangeHeaderBackgroundCommand } from "../commands/ChangeHeaderBackgroundCommand";
import type { Command } from "../commands/Command";
import { ChangeHeaderColorCommand } from "../commands/ChangeHeaderColorCommand";
import { ChangeTableBorderColorCommand } from "../commands/ChangeTableBorderColorCommand";
import { ColorAnyValueCommand } from "../commands/ColorAnyValueCommand";
import { ColorColumnBackgroundCommand } from "../commands/ColorColumnBackgroundCommand";
import { ColorColumnCommand } from "../commands/ColorColumnCommand";
import { ColorValueCommand } from "../commands/ColorValueCommand";
import { FilterCommand } from "../commands/FilterCommand";
import { FreezeColumnCommand } from "../commands/FreezeColumnCommand";
import { GroupCommand } from "../commands/GroupCommand";
import { HideColumnCommand } from "../commands/HideColumnCommand";
import { HighlightCommand } from "../commands/HighlightCommand";
import { HighlightLessThanCommand } from "../commands/HighlightLessThanCommand";
import { MakeHeaderBoldCommand } from "../commands/MakeHeaderBoldCommand";
import { RemoveColumnCommand } from "../commands/RemoveColumnCommand";
import { RenameColumnCommand } from "../commands/RenameColumnCommand";
import { ResetViewCommand } from "../commands/ResetViewCommand";
import { SearchCommand } from "../commands/SearchCommand";
import { ShowColumnCommand } from "../commands/ShowColumnCommand";
import { SortCommand } from "../commands/SortCommand";
import { SetColumnWidthCommand } from "../commands/SetColumnWidthCommand";
import { TooltipColumnCommand } from "../commands/TooltipColumnCommand";
import type { EventBus } from "./EventBus";
import type { Intent } from "../models/Intent";
import type { TableModel } from "../models/TableModel";
import type { PromptParser } from "../parser/PromptParser";
import { Validator } from "../utils/Validator";
import { CustomCommandSet, CustomTableCommand, type CustomCommandMatch } from "./CustomCommands";

/** Returns a reason when the action may not run, or undefined when it may. */
export type CommandGuard = (action: string) => string | undefined;

/** Optional parser that runs before the built-in one. Return undefined (or action "unknown") to fall back. */
export type IntentResolver = (prompt: string) => Intent | undefined;

const MAX_NESTED_DEPTH = 8;

/** Outcome of running one prompt (one `;`-separated part). */
export interface PromptResult {
  /** The prompt text that was run */
  prompt: string;
  /** True when the command was understood, validated and applied */
  success: boolean;
  /** The resolved action, e.g. "sort" or "applyTheme" (when it was understood) */
  action?: string;
  /** Human-readable reason when success is false */
  error?: string;
  /** Optional message from a custom command */
  message?: string;
}

export class Engine {
  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];
  private readonly commandFactories: Record<string, (intent: Intent) => Command | undefined>;
  public readonly customCommands = new CustomCommandSet();
  private guard?: CommandGuard;
  private resolver?: IntentResolver;
  private nestedDepth = 0;

  public constructor(
    private readonly parser: PromptParser,
    private readonly table: TableModel,
    private readonly adapter: HtmlTableAdapter,
    private readonly events: EventBus
  ) {
    this.commandFactories = {
      removeColumn: (intent) =>
        intent.column ? new RemoveColumnCommand(this.adapter, intent.column) : undefined,
      hideColumn: (intent) =>
        intent.column ? new HideColumnCommand(this.adapter, intent.column) : undefined,
      showColumn: (intent) =>
        intent.column ? new ShowColumnCommand(this.adapter, intent.column) : undefined,
      sort: (intent) =>
        intent.column ? new SortCommand(this.adapter, intent.column, intent.direction ?? "ascending") : undefined,
      group: (intent) => (intent.column ? new GroupCommand(this.adapter, intent.column) : undefined),
      filter: (intent) =>
        intent.column && intent.operator && intent.value !== undefined
          ? new FilterCommand(this.adapter, intent.column, intent.operator, intent.value)
          : undefined,
      highlight: (intent) =>
        intent.condition ? new HighlightCommand(this.adapter, intent.condition, intent.highlightColor) : undefined,
      highlightLessThan: (intent) =>
        intent.column && intent.threshold !== undefined
          ? new HighlightLessThanCommand(
            this.adapter,
            intent.column,
            intent.threshold,
            intent.highlightColor ?? "#fff4bf"
          )
          : undefined,
      addSign: (intent) =>
        intent.column && intent.sign && intent.signPosition
          ? new AddSignCommand(this.adapter, intent.column, intent.sign, intent.signPosition)
          : undefined,
      colorValue: (intent) =>
        intent.column && intent.targetValue && intent.highlightColor
          ? new ColorValueCommand(this.adapter, intent.column, intent.targetValue, intent.highlightColor)
          : undefined,
      colorAnyValue: (intent) =>
        intent.targetValue && intent.highlightColor
          ? new ColorAnyValueCommand(this.adapter, intent.targetValue, intent.highlightColor)
          : undefined,
      colorColumn: (intent) =>
        intent.column && intent.highlightColor
          ? new ColorColumnCommand(this.adapter, intent.column, intent.highlightColor)
          : undefined,
      colorColumnBackground: (intent) =>
        intent.column && intent.highlightColor
          ? new ColorColumnBackgroundCommand(this.adapter, intent.column, intent.highlightColor)
          : undefined,
      changeHeaderColor: (intent) =>
        intent.highlightColor ? new ChangeHeaderColorCommand(this.adapter, intent.highlightColor) : undefined,
      changeHeaderBackground: (intent) =>
        intent.highlightColor ? new ChangeHeaderBackgroundCommand(this.adapter, intent.highlightColor) : undefined,
      changeTableBorderColor: (intent) =>
        intent.highlightColor ? new ChangeTableBorderColorCommand(this.adapter, intent.highlightColor) : undefined,
      makeHeaderBold: () => new MakeHeaderBoldCommand(this.adapter),
      applyTheme: (intent) =>
        intent.themePreset ? new ApplyThemeCommand(this.adapter, intent.themePreset) : undefined,
      renameColumn: (intent) =>
        intent.column && intent.newName
          ? new RenameColumnCommand(this.adapter, intent.column, intent.newName)
          : undefined,
      setColumnWidth: (intent) =>
        intent.column && intent.width ? new SetColumnWidthCommand(this.adapter, intent.column, intent.width) : undefined,
      alignColumn: (intent) =>
        intent.column && intent.alignment
          ? new AlignColumnCommand(this.adapter, intent.column, intent.alignment)
          : undefined,
      tooltipColumn: (intent) =>
        intent.column ? new TooltipColumnCommand(this.adapter, intent.column) : undefined,
      search: (intent) => (intent.query ? new SearchCommand(this.adapter, intent.query) : undefined),
      resetView: () => new ResetViewCommand(this.adapter),
      freezeColumn: (intent) => new FreezeColumnCommand(this.adapter, intent.frozenIndex ?? 0)
    };
  }

  public setGuard(guard: CommandGuard | undefined): void {
    this.guard = guard;
  }

  public setResolver(resolver: IntentResolver | undefined): void {
    this.resolver = resolver;
  }

  /** The intent the prompt resolves to: the plugged-in parser first, then the built-in parser. */
  public parse(prompt: string): Intent {
    if (this.resolver) {
      const intent = this.resolver(prompt);
      if (intent && intent.action !== "unknown") {
        return { ...intent, rawPrompt: intent.rawPrompt || prompt };
      }
    }
    return this.parser.parse(prompt);
  }

  /** The built-in regex parser only. */
  public parseBuiltIn(prompt: string): Intent {
    return this.parser.parse(prompt);
  }

  /** Resolves a prompt to the action it would run (custom command name or intent action), without running it. */
  public resolveAction(prompt: string): string {
    const custom = this.customCommands.find(prompt);
    return custom ? custom.command.name : this.parse(prompt).action;
  }

  public handlePrompt(prompt: string): PromptResult {
    this.events.emit("beforeCommand", { prompt });

    const custom = this.customCommands.find(prompt);
    if (custom) {
      return this.runCustom(custom, prompt);
    }

    let intent: Intent;
    try {
      intent = this.parse(prompt);
    } catch (error) {
      const message = `Parser failed: ${error instanceof Error ? error.message : String(error)}`;
      this.events.emit("error", { message, detail: error });
      return { prompt, success: false, error: message };
    }
    if (intent.action === "unknown") {
      const message = "Unknown command.";
      this.events.emit("unknownCommand", { prompt });
      this.events.emit("error", { message });
      return { prompt, success: false, error: message };
    }

    return this.runIntent(intent, prompt);
  }

  /** Validates and executes an already-parsed intent (used by prompts and by programmatic APIs like setTheme). */
  public runIntent(intent: Intent, prompt: string): PromptResult {
    const denied = this.checkGuard(intent.action, prompt);
    if (denied) {
      return denied;
    }

    const errors = Validator.validateIntent(intent, this.table);
    if (errors.length > 0) {
      const message = errors.join(" ");
      this.events.emit("error", { message });
      return { prompt, success: false, action: intent.action, error: message };
    }

    if (intent.action === "compareRecords") {
      this.events.emit("compareRecordsRequested", { records: intent.compareValues ?? [] });
      this.events.emit("afterCommand", { prompt, action: intent.action });
      return { prompt, success: true, action: intent.action };
    }

    const command = this.createCommand(intent);
    if (!command) {
      const message = "Unknown command.";
      this.events.emit("unknownCommand", { prompt });
      this.events.emit("error", { message });
      return { prompt, success: false, error: message };
    }

    return this.execute(command, intent.action, prompt);
  }

  /** Runs a command as one undo step. A command that throws is rolled back. */
  public execute(command: Command, action: string, prompt: string): PromptResult {
    this.events.emit("beforeRender", { action });
    try {
      command.execute(this.table);
    } catch (error) {
      try {
        command.undo();
      } catch {
        // nothing more we can do; the error below is what matters
      }
      const message = error instanceof Error && error.message ? error.message : "Failed to execute command.";
      this.events.emit("error", { message, detail: error });
      return { prompt, success: false, action, error: message };
    }
    this.undoStack.push(command);
    this.redoStack.length = 0;
    this.events.emit("afterRender", { action });
    this.events.emit("afterCommand", { prompt, action });
    const message = command instanceof CustomTableCommand ? command.message : undefined;
    return message ? { prompt, success: true, action, message } : { prompt, success: true, action };
  }

  private runCustom(found: CustomCommandMatch, prompt: string): PromptResult {
    const action = found.command.name;
    const denied = this.checkGuard(action, prompt);
    if (denied) {
      return denied;
    }
    const command = new CustomTableCommand(this.adapter, found, prompt, (nested, table) => this.runNested(nested, table));
    return this.execute(command, action, prompt);
  }

  /** Runs a prompt inside a custom command: same undo step, no history entry or events of its own. */
  private runNested(prompt: string, table: TableModel): PromptResult {
    if (this.nestedDepth >= MAX_NESTED_DEPTH) {
      return { prompt, success: false, error: "Too many nested commands." };
    }
    this.nestedDepth += 1;
    try {
      const custom = this.customCommands.find(prompt);
      if (custom) {
        const action = custom.command.name;
        const reason = this.guard?.(action);
        if (reason) {
          return { prompt, success: false, action, error: reason };
        }
        const command = new CustomTableCommand(this.adapter, custom, prompt, (inner, t) => this.runNested(inner, t));
        command.execute(table);
        return { prompt, success: true, action };
      }
      const intent = this.parse(prompt);
      if (intent.action === "unknown") {
        return { prompt, success: false, error: "Unknown command." };
      }
      const reason = this.guard?.(intent.action);
      if (reason) {
        return { prompt, success: false, action: intent.action, error: reason };
      }
      const errors = Validator.validateIntent(intent, table);
      if (errors.length > 0) {
        return { prompt, success: false, action: intent.action, error: errors.join(" ") };
      }
      if (intent.action === "compareRecords") {
        return { prompt, success: false, action: intent.action, error: "Compare can't run inside another command." };
      }
      const command = this.createCommand(intent);
      if (!command) {
        return { prompt, success: false, action: intent.action, error: "Unknown command." };
      }
      command.execute(table);
      return { prompt, success: true, action: intent.action };
    } catch (error) {
      return { prompt, success: false, error: error instanceof Error ? error.message : String(error) };
    } finally {
      this.nestedDepth -= 1;
    }
  }

  private checkGuard(action: string, prompt: string): PromptResult | undefined {
    const reason = this.guard?.(action);
    if (!reason) {
      return undefined;
    }
    this.events.emit("commandDenied", { prompt, action, reason });
    this.events.emit("error", { message: reason });
    return { prompt, success: false, action, error: reason };
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undo(): void {
    const command = this.undoStack.pop();
    if (!command) {
      return;
    }
    command.undo();
    this.redoStack.push(command);
  }

  public redo(): void {
    const command = this.redoStack.pop();
    if (!command) {
      return;
    }
    command.execute(this.table);
    this.undoStack.push(command);
  }

  public clearHistory(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }

  private createCommand(intent: Intent): Command | undefined {
    const factory = this.commandFactories[intent.action];
    return factory ? factory(intent) : undefined;
  }
}
