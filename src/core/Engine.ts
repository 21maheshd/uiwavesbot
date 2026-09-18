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

export class Engine {
  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];
  private readonly commandFactories: Record<string, (intent: Intent) => Command | undefined>;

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

  public handlePrompt(prompt: string): void {
    this.events.emit("beforeCommand", { prompt });

    const intent = this.parser.parse(prompt);
    if (intent.action === "unknown") {
      this.events.emit("unknownCommand", { prompt });
      this.events.emit("error", { message: "Unknown command." });
      return;
    }

    const errors = Validator.validateIntent(intent, this.table);
    if (errors.length > 0) {
      this.events.emit("error", { message: errors.join(" ") });
      return;
    }

    if (intent.action === "compareRecords") {
      this.events.emit("compareRecordsRequested", { records: intent.compareValues ?? [] });
      this.events.emit("afterCommand", { prompt, action: intent.action });
      return;
    }

    const command = this.createCommand(intent);
    if (!command) {
      this.events.emit("unknownCommand", { prompt });
      return;
    }

    this.events.emit("beforeRender", { action: intent.action });
    try {
      command.execute(this.table);
      this.undoStack.push(command);
      this.redoStack.length = 0;
      this.events.emit("afterRender", { action: intent.action });
      this.events.emit("afterCommand", { prompt, action: intent.action });
    } catch (error) {
      this.events.emit("error", { message: "Failed to execute command.", detail: error });
    }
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
