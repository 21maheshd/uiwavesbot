import { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import { CommandRegistry } from "./CommandRegistry";
import { Engine } from "./Engine";
import { EventBus } from "./EventBus";
import { RegexParser } from "../parser/RegexParser";
import { FloatingAssistant, type AssistantPosition, type AssistantTheme } from "../ui/FloatingAssistant";
import { DOMUtils } from "../utils/DOMUtils";
import { DateUtils } from "../utils/DateUtils";
import { Logger } from "../utils/Logger";
import type { ColumnType } from "../models/Column";
import type { TableModel, TableModelState } from "../models/TableModel";
import type { UIWavesEvents } from "./EventBus";

export interface UIWavesOptions {
  target: string;
  theme?: AssistantTheme;
  position?: AssistantPosition;
  enableQuickColumnActions?: boolean;
  debug?: boolean;
}

export type { UIWavesEvents };

export class UIWaves {
  private readonly events = new EventBus();
  private readonly logger: Logger;
  private readonly assistant: FloatingAssistant;
  private readonly adapter: HtmlTableAdapter;
  private readonly tableModel: TableModel;
  private readonly engine: Engine;
  private cardsViewEnabled = false;

  private constructor(private readonly options: UIWavesOptions) {
    this.logger = new Logger(Boolean(options.debug));

    const table = DOMUtils.query<HTMLTableElement>(options.target);
    this.adapter = new HtmlTableAdapter(table, this.logger);
    this.tableModel = this.adapter.scan();
    this.adapter.render(this.tableModel);

    const commandRegistry = this.buildRegistry();
    const parser = new RegexParser(commandRegistry);

    this.engine = new Engine(parser, this.tableModel, this.adapter, this.events);
    this.assistant = new FloatingAssistant({
      theme: options.theme ?? "light",
      position: options.position ?? "bottom-right",
      anchorElement: table,
      onPrompt: (prompt) => this.prompt(prompt),
      onRequestColumns: () => this.getAvailableColumnNames(),
      onApiRequest: (payload) => {
        void this.loadFromApi(payload.source, {
          method: payload.method,
          headers: payload.headers
        });
      },
      onRequestCommandList: () => this.getSupportedCommandExamples(),
      onRequestThemeCommandList: () => this.getThemeCommandExamples(),
      onToggleCardsView: () => this.toggleCardsView(),
      onIsCardsViewEnabled: () => this.cardsViewEnabled,
      onExport: (format) => this.exportCurrentView(format),
      onUndo: () => this.undo(),
      onRedo: () => this.redo(),
      onReset: () => this.prompt("reset table")
    });

    this.adapter.setRowDoubleClickHandler(({ row }) => {
      const columns = this.tableModel.columns
        .filter((column) => !column.removed)
        .sort((a, b) => a.index - b.index);

      const fields = columns.map((column) => ({
        title: column.name,
        value: this.formatColumnValueForDisplay(column.type, row.cells[column.id] ?? "")
      }));
      this.assistant.showRowDetails(fields);
    });

    this.events.on("afterCommand", ({ action }) => {
      if (action === "resetView" && this.cardsViewEnabled) {
        this.cardsViewEnabled = false;
        this.adapter.setCardsViewEnabled(this.tableModel, false);
      }
      this.assistant.notify(`Executed: ${action}`);
    });

    this.events.on("error", ({ message }) => {
      this.assistant.notify(message, true);
      this.logger.warn(message);
    });

    this.events.on("unknownCommand", ({ prompt }) => {
      this.assistant.addHistory(`Unknown command: ${prompt}`);
    });

    this.events.on("compareRecordsRequested", ({ records }) => {
      this.handleCompareRecords(records);
    });
  }

  public static init(options: UIWavesOptions): UIWaves {
    return new UIWaves(options);
  }

  public on = this.events.on.bind(this.events);

  public prompt(prompt: string): void {
    const prompts = prompt
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    if (prompts.length === 0) {
      return;
    }

    prompts.forEach((item) => {
      this.engine.handlePrompt(item);
    });
  }

  public async loadFromApi(
    source: string,
    requestOptions?: { method?: string; headers?: Record<string, string> }
  ): Promise<void> {
    try {
      this.assistant.notify("Loading API data...");

      const payload = await this.resolveApiPayload(source, requestOptions);
      const records = this.extractRecords(payload);

      if (records.length === 0) {
        throw new Error("No tabular records found in API response.");
      }

      this.tableModel.restore(this.buildTableState(records));
      this.adapter.render(this.tableModel);
      this.engine.clearHistory();

      this.events.emit("apiDataLoaded", {
        url: this.isLikelyRawJsonSource(source) ? "raw-json" : source,
        records: records.length
      });

      this.assistant.notify(`Loaded ${records.length} row(s) from API.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown API error";
      this.events.emit("error", { message: `API request failed: ${message}` });
    }
  }

  private async resolveApiPayload(
    source: string,
    requestOptions?: { method?: string; headers?: Record<string, string> }
  ): Promise<unknown> {
    const trimmed = source.trim();
    if (this.isLikelyRawJsonSource(trimmed)) {
      try {
        return JSON.parse(trimmed) as unknown;
      } catch {
        throw new Error("Raw JSON is invalid. Please provide valid JSON text.");
      }
    }

    const response = await fetch(trimmed, {
      method: requestOptions?.method ?? "GET",
      headers: requestOptions?.headers
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return (await response.json()) as unknown;
  }

  private isLikelyRawJsonSource(source: string): boolean {
    const trimmed = source.trim();
    if (!trimmed) {
      return false;
    }
    return (trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"));
  }

  public undo(): void {
    this.engine.undo();
    this.assistant.notify("Undo complete");
  }

  public redo(): void {
    this.engine.redo();
    this.assistant.notify("Redo complete");
  }

  public destroy(): void {
    this.assistant.destroy();
  }

  private toggleCardsView(): boolean {
    this.cardsViewEnabled = !this.cardsViewEnabled;
    this.adapter.setCardsViewEnabled(this.tableModel, this.cardsViewEnabled);
    return this.cardsViewEnabled;
  }

  private async exportCurrentView(format: "pdf" | "excel"): Promise<void> {
    await this.adapter.exportCurrentView(format, this.tableModel);
  }

  private extractRecords(payload: unknown): Array<Record<string, unknown>> {
    if (Array.isArray(payload)) {
      return this.normalizeArrayRecords(payload);
    }

    if (!this.isRecord(payload)) {
      return [];
    }

    const preferredCollectionKeys = ["data", "items", "results", "rows", "records"];
    for (const key of preferredCollectionKeys) {
      const candidate = payload[key];
      if (Array.isArray(candidate)) {
        return this.normalizeArrayRecords(candidate);
      }
    }

    for (const value of Object.values(payload)) {
      if (Array.isArray(value)) {
        const records = this.normalizeArrayRecords(value);
        if (records.length > 0) {
          return records;
        }
      }
    }

    return [payload];
  }

  private normalizeArrayRecords(values: unknown[]): Array<Record<string, unknown>> {
    const records: Array<Record<string, unknown>> = [];
    values.forEach((value) => {
      if (this.isRecord(value)) {
        records.push(value);
        return;
      }
      records.push({ value });
    });
    return records;
  }

  private buildTableState(records: Array<Record<string, unknown>>): TableModelState {
    const keys: string[] = [];
    const keySet = new Set<string>();

    records.forEach((record) => {
      Object.keys(record).forEach((key) => {
        if (!keySet.has(key)) {
          keySet.add(key);
          keys.push(key);
        }
      });
    });

    const columns = keys.map((key, index) => ({
      id: `col_${index}`,
      name: this.toReadableColumnName(key),
      index,
      visible: true,
      removed: false,
      frozen: false,
      type: "string" as ColumnType
    }));

    const rows = records.map((record, index) => {
      const cells: Record<string, string> = {};
      columns.forEach((column, columnIndex) => {
        const propertyKey = keys[columnIndex];
        cells[column.id] = this.toCellText(record[propertyKey]);
      });

      return {
        id: `row_${index}`,
        originalIndex: index,
        cells,
        visible: true,
        highlighted: false,
        highlightColor: undefined
      };
    });

    columns.forEach((column) => {
      const values = rows.map((row) => row.cells[column.id]);
      column.type = this.inferType(values);
    });

    return { columns, rows, groupedBy: undefined, activeSearch: undefined };
  }

  private toReadableColumnName(property: string): string {
    const spaced = property
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .trim();

    if (!spaced) {
      return "Column";
    }

    return spaced
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(" ");
  }

  private getAvailableColumnNames(): string[] {
    return this.tableModel.columns
      .filter((column) => !column.removed)
      .sort((a, b) => a.index - b.index)
      .map((column) => column.name);
  }

  private inferType(values: string[]): ColumnType {
    const nonEmpty = values.filter((value) => value !== "");
    if (nonEmpty.length === 0) {
      return "string";
    }

    if (nonEmpty.every((value) => !Number.isNaN(Number(value.replace(/,/g, ""))))) {
      return "number";
    }

    if (nonEmpty.every((value) => ["true", "false"].includes(value.toLowerCase()))) {
      return "boolean";
    }

    if (nonEmpty.every((value) => DateUtils.tryParseFlexibleDate(value) !== undefined)) {
      return "date";
    }

    return "string";
  }

  private toCellText(value: unknown): string {
    if (value === null || value === undefined) {
      return "";
    }
    if (typeof value === "object") {
      return JSON.stringify(value);
    }
    return String(value);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  private formatColumnValueForDisplay(type: ColumnType, value: string): string {
    if (!value) {
      return value;
    }

    const shouldFormatAsDate = type === "date" || DateUtils.isLikelyDateString(value);
    if (!shouldFormatAsDate) {
      return value;
    }

    const date = DateUtils.tryParseFlexibleDate(value);
    if (!date) {
      return value;
    }

    const hasTime = DateUtils.hasTimeComponent(value);
    const options: Intl.DateTimeFormatOptions = hasTime
      ? {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      }
      : {
        year: "numeric",
        month: "short",
        day: "2-digit"
      };

    try {
      return new Intl.DateTimeFormat(undefined, options).format(date);
    } catch {
      return hasTime ? date.toLocaleString() : date.toLocaleDateString();
    }
  }

  private getSupportedCommandExamples(): string[] {
    const visibleColumns = this.tableModel.columns
      .filter((column) => !column.removed)
      .sort((a, b) => a.index - b.index);

    if (visibleColumns.length === 0) {
      return ["Reset table"];
    }

    const firstColumn = visibleColumns[0]?.name ?? "Column";
    const secondColumn = visibleColumns[1]?.name ?? firstColumn;
    const thirdColumn = visibleColumns[2]?.name ?? secondColumn;
    const firstColumnId = visibleColumns[0]?.id;
    const firstRowValue =
      firstColumnId !== undefined
        ? this.tableModel.rows.find((row) => row.visible)?.cells[firstColumnId] ?? this.tableModel.rows[0]?.cells[firstColumnId]
        : undefined;
    const sampleValue = (firstRowValue ?? "sample").trim() || "sample";
    const compareSamples = this.tableModel.rows
      .map((row) => row.cells[firstColumnId ?? ""] ?? "")
      .map((value) => value.trim())
      .filter((value) => value.length > 0)
      .slice(0, 3);
    const comparePrompt =
      compareSamples.length >= 2
        ? `Compare these records - ${compareSamples.join(", ")}`
        : "Compare these records - Record A, Record B";

    return [
      `Remove ${firstColumn}`,
      `Delete ${secondColumn} column`,
      `Hide ${thirdColumn}`,
      `Show ${thirdColumn}`,
      `Sort by ${secondColumn} ascending`,
      `Sort by ${secondColumn} descending`,
      `Group by ${thirdColumn}`,
      `Filter ${secondColumn} equals ${sampleValue}`,
      `Filter ${secondColumn} contains ${sampleValue}`,
      `Filter ${secondColumn} greater than ${sampleValue}`,
      `Filter ${secondColumn} less than ${sampleValue}`,
      `Filter ${secondColumn} not equals ${sampleValue}`,
      `Highlight ${sampleValue} rows`,
      `Highlight ${sampleValue} rows with yellow color`,
      `Highlight ${firstColumn} less than 5 with yellow color`,
      `Add $ before the ${secondColumn}`,
      `Add $ after the ${secondColumn}`,
      `Show ${thirdColumn} value ${sampleValue} in red color`,
      `Make ${sampleValue} values red color`,
      "Make Header text color to blue color",
      "Make header background red",
      `Make ${secondColumn} background color to yellow color`,
      "Change table border color to gray color",
      `Make ${secondColumn} yellow color`,
      `Rename ${thirdColumn} to Updated ${thirdColumn}`,
      `Set ${firstColumn} width 20rem`,
      `Align ${secondColumn} content to right`,
      `Add tooltip on ${thirdColumn}`,
      `Search ${sampleValue}`,
      comparePrompt,
      "Freeze first column",
      "Reset table",
      "Clear table"
    ];
  }

  private getThemeCommandExamples(): string[] {
    return [
      "Change to dark mode",
      "Change to light mode",
      "Make the table blue",
      "Make the table green",
      "Apply corporate theme",
      "Use a professional theme",
      "Apply modern theme",
      "Apply minimal theme",
      "Apply glassmorphism",
      "Apply neumorphism"
    ];
  }

  private buildRegistry(): CommandRegistry {
    const registry = new CommandRegistry();

    registry.registerCommand({ verbs: ["remove", "delete"], action: "removeColumn" });
    registry.registerCommand({ verbs: ["change"], target: "mode", action: "applyTheme" });
    registry.registerCommand({ verbs: ["make"], target: "table", action: "applyTheme" });
    registry.registerCommand({ verbs: ["apply"], target: "theme", action: "applyTheme" });
    registry.registerCommand({ verbs: ["apply"], target: "glassmorphism", action: "applyTheme" });
    registry.registerCommand({ verbs: ["apply"], target: "neumorphism", action: "applyTheme" });
    registry.registerCommand({ verbs: ["use"], target: "theme", action: "applyTheme" });
    registry.registerCommand({ verbs: ["change"], target: "header color", action: "changeHeaderColor" });
    registry.registerCommand({ verbs: ["make"], target: "header text", action: "changeHeaderColor" });
    registry.registerCommand({ verbs: ["make"], target: "header background", action: "changeHeaderBackground" });
    registry.registerCommand({ verbs: ["make"], target: "background color", action: "colorColumnBackground" });
    registry.registerCommand({ verbs: ["change"], target: "table border color", action: "changeTableBorderColor" });
    registry.registerCommand({ verbs: ["make"], target: "header bold", action: "makeHeaderBold" });
    registry.registerCommand({ verbs: ["make"], target: "value", action: "colorAnyValue" });
    registry.registerCommand({ verbs: ["make"], target: "color", action: "colorColumn" });
    registry.registerCommand({ verbs: ["hide"], action: "hideColumn" });
    registry.registerCommand({ verbs: ["show"], target: "value", action: "colorValue" });
    registry.registerCommand({ verbs: ["show"], action: "showColumn" });
    registry.registerCommand({ verbs: ["sort"], target: "by", action: "sort" });
    registry.registerCommand({ verbs: ["group"], target: "by", action: "group" });
    registry.registerCommand({ verbs: ["filter"], action: "filter" });
    registry.registerCommand({ verbs: ["highlight"], target: "less than", action: "highlightLessThan" });
    registry.registerCommand({ verbs: ["highlight"], action: "highlight" });
    registry.registerCommand({ verbs: ["add"], action: "addSign" });
    registry.registerCommand({ verbs: ["rename"], action: "renameColumn" });
    registry.registerCommand({ verbs: ["set"], target: "width", action: "setColumnWidth" });
    registry.registerCommand({ verbs: ["align"], target: "content", action: "alignColumn" });
    registry.registerCommand({ verbs: ["add"], target: "tooltip", action: "tooltipColumn" });
    registry.registerCommand({ verbs: ["search"], action: "search" });
    registry.registerCommand({ verbs: ["compare"], target: "records", action: "compareRecords" });
    registry.registerCommand({ verbs: ["reset", "clear"], action: "resetView" });
    registry.registerCommand({ verbs: ["freeze"], action: "freezeColumn" });

    return registry;
  }

  private handleCompareRecords(compareValues: string[]): void {
    const columns = this.tableModel.columns
      .filter((column) => !column.removed)
      .sort((a, b) => a.index - b.index);

    const matchedRows: Array<{ title: string; fields: Array<{ title: string; value: string }> }> = [];

    compareValues.forEach((value) => {
      const normalized = value.trim().toLowerCase();
      if (!normalized) {
        return;
      }

      const exact = this.tableModel.rows.find((row) =>
        Object.values(row.cells).some((cell) => cell.trim().toLowerCase() === normalized)
      );
      const fallback = this.tableModel.rows.find((row) =>
        Object.values(row.cells).some((cell) => cell.trim().toLowerCase().includes(normalized))
      );
      const row = exact ?? fallback;
      if (!row) {
        return;
      }

      const fields = columns.map((column) => ({
        title: column.name,
        value: this.formatColumnValueForDisplay(column.type, row.cells[column.id] ?? "")
      }));

      matchedRows.push({
        title: value.trim(),
        fields
      });
    });

    if (matchedRows.length < 2) {
      this.events.emit("error", {
        message: "Compare needs at least two matching records from the table."
      });
      return;
    }

    this.assistant.showComparisonDetails(matchedRows);
  }
}
