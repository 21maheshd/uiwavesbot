import { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import { CommandRegistry } from "./CommandRegistry";
import { Engine, type PromptResult } from "./Engine";
import { EventBus } from "./EventBus";
import { THEMES, getTheme, type ThemeName } from "./Themes";
import { RegexParser } from "../parser/RegexParser";
import { FloatingAssistant, type AssistantPosition, type AssistantTheme } from "../ui/FloatingAssistant";
import { DOMUtils } from "../utils/DOMUtils";
import { DateUtils } from "../utils/DateUtils";
import { Logger } from "../utils/Logger";
import { ensureStyles } from "../styles";
import { BaseTableCommand } from "../commands/BaseTableCommand";
import type { ColumnType } from "../models/Column";
import { INTENT_ACTIONS, type Intent, type IntentAction } from "../models/Intent";
import { TableModel, type TableModelState } from "../models/TableModel";
import type { UIWavesEvents } from "./EventBus";
import type { CustomCommand } from "./CustomCommands";

/**
 * Intercepts text the user submits in the assistant (or via "Run" in the commands catalog).
 * Call `next()` to run it as a UIWaves command (optionally with rewritten text) and inspect the results;
 * skip `next()` to handle the input yourself, e.g. send it to your own backend or LLM.
 */
export type PromptHandler = (
  input: string,
  next: (input?: string) => PromptResult[]
) => void | PromptResult[] | Promise<void | PromptResult[]>;

export type CommandsTab = "commands" | "themes";

export interface ThemeInfo {
  name: ThemeName;
  label: string;
  description: string;
  dark: boolean;
  /** A prompt that applies the theme, e.g. "Apply ocean theme" */
  prompt: string;
}

/** A column for setData() / the data option: a property key, or { key, label, type }. Keys may be dot paths ("customer.name"). */
export type ColumnDefinition = string | { key: string; label?: string; type?: ColumnType };

/**
 * What users may do. Permissions apply to every command, whether typed in the assistant
 * or run with prompt(), so a restricted view can't be bypassed from the panel.
 */
export interface UIWavesPermissions {
  /** Only these actions may run: built-in names like "sort" or "filter" (see INTENT_ACTIONS), or custom command names. */
  allowedCommands?: string[];
  /** These actions may never run (checked after allowedCommands). */
  blockedCommands?: string[];
  /** Show the Export menu (PDF / Excel). Default true. */
  allowExport?: boolean;
  /** Show the "API URL or raw JSON" box in the assistant. Default true. */
  allowDataLoading?: boolean;
  /** Show the Cards view toggle. Default true. */
  allowCardsView?: boolean;
  /**
   * Where loadFromApi may fetch from: "api.example.com", "*.example.com", "https://api.example.com:8443"
   * or "self" (this page's origin). Default: any http(s) URL.
   */
  allowedApiHosts?: string[];
}

/** A saved view: the full table state (data, columns, sort, filters, styling). JSON-serializable. */
export interface UIWavesState {
  version: 1;
  table: TableModelState;
  cardsView: boolean;
}

export interface ParserContext {
  /** Current column names, in display order */
  columns: string[];
  /** The built-in parser, to fall back to or post-process */
  parseBuiltIn(prompt: string): Intent;
}

/**
 * A parser that runs before the built-in one. Return an Intent to run it, or undefined / null /
 * { action: "unknown" } to fall back to the built-in parser. Must be synchronous; for an LLM or other
 * async work, use onPrompt and call runIntent() with the result.
 */
export type PromptParserPlugin =
  | ((prompt: string, context: ParserContext) => Intent | null | undefined)
  | { parse(prompt: string, context: ParserContext): Intent | null | undefined };

export interface UIWavesOptions {
  /**
   * CSS selector or element. May be a <table> (with or without rows), or a container:
   * the first <table> inside it is used, or an empty one is created for data loaded later.
   */
  target: string | HTMLElement;
  /** Assistant panel color scheme. Default "light". */
  theme?: AssistantTheme;
  /** Rows to show instead of the table's own markup (same as calling setData after init). */
  data?: Array<Record<string, unknown>>;
  /** Columns for `data`: order, labels and types. Default: every key found in the rows. */
  columns?: ColumnDefinition[];
  /** A saved view from getState() to start from. It becomes the view "Reset table" returns to. */
  state?: UIWavesState;
  /** What users may do. See UIWavesPermissions. */
  permissions?: UIWavesPermissions;
  /** Your own commands. See registerCommand(). */
  commands?: CustomCommand[];
  /** A parser that runs before the built-in one. See PromptParserPlugin. */
  parser?: PromptParserPlugin;
  /** Initial table theme, e.g. "ocean". Default "light". See UIWaves.themes. */
  tableTheme?: ThemeName;
  /** Apply UIWaves table styling and themes. Set false to keep your own table CSS. Default true. */
  styleTable?: boolean;
  /** Where the assistant starts. Default "bottom-right". */
  position?: AssistantPosition;
  /** Intercept user-submitted prompts. See PromptHandler. */
  onPrompt?: PromptHandler;
  /**
   * Inject the UIWaves <style> tag. Default true. Set false when you load dist/uiwaves.css
   * yourself, e.g. under a Content-Security-Policy that blocks inline styles.
   */
  injectStyles?: boolean;
  /** Nonce added to the injected <style> tag, so it passes a CSP like `style-src 'nonce-…'`. */
  nonce?: string;
  /** @deprecated No longer used; quick column actions are always on. */
  enableQuickColumnActions?: boolean;
  debug?: boolean;
}

export type { UIWavesEvents, PromptResult, ThemeName, CustomCommand, Intent, IntentAction };
export { INTENT_ACTIONS };

/** Restores a full saved state as one undoable step. */
class RestoreStateCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly state: TableModelState
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    table.restore(this.state);
    this.adapter.render(table);
  }
}

export class UIWaves {
  private readonly events = new EventBus();
  private readonly logger: Logger;
  private readonly assistant: FloatingAssistant;
  private readonly adapter: HtmlTableAdapter;
  private readonly tableModel: TableModel;
  private readonly engine: Engine;
  private cardsViewEnabled = false;
  private promptHandler?: PromptHandler;
  private destroyed = false;
  private permissions: UIWavesPermissions = {};
  private parserPlugin?: PromptParserPlugin;
  private readonly createdTable?: HTMLTableElement;

  /** All available table themes. */
  public static get themes(): ThemeInfo[] {
    return THEMES.map(({ name, label, description, dark, prompt }) => ({ name, label, description, dark, prompt }));
  }

  private constructor(private readonly options: UIWavesOptions) {
    this.logger = new Logger(Boolean(options.debug));
    this.promptHandler = options.onPrompt;

    ensureStyles({ inject: options.injectStyles, nonce: options.nonce });

    const { table, created } = UIWaves.resolveTable(options.target);
    this.createdTable = created ? table : undefined;
    this.adapter = new HtmlTableAdapter(table, this.logger, { styled: options.styleTable !== false });
    this.tableModel = this.adapter.scan();
    if (options.data !== undefined) {
      this.tableModel.rebase(this.buildTableState(UIWaves.requireRecords(options.data), options.columns));
    }

    if (options.tableTheme) {
      const theme = getTheme(options.tableTheme);
      if (theme) {
        this.tableModel.appearance = { ...this.tableModel.appearance, theme: theme.name };
        this.tableModel.setInitialAppearance(this.tableModel.appearance);
      } else {
        this.logger.warn(`Unknown tableTheme '${options.tableTheme}'. Available: ${THEMES.map((t) => t.name).join(", ")}`);
      }
    }
    this.adapter.render(this.tableModel);

    const commandRegistry = this.buildRegistry();
    const parser = new RegexParser(commandRegistry);

    this.engine = new Engine(parser, this.tableModel, this.adapter, this.events);
    this.engine.setGuard((action) => this.denyReason(action));
    this.engine.setResolver((prompt) => this.runParserPlugin(prompt));
    this.parserPlugin = options.parser;
    (options.commands ?? []).forEach((command) => this.engine.customCommands.register(command));
    this.assistant = new FloatingAssistant({
      theme: options.theme ?? "light",
      position: options.position ?? "bottom-right",
      anchorElement: this.adapter.getRootElement(),
      onPrompt: (prompt) => this.submitUserPrompt(prompt),
      onRequestColumns: () => this.getAvailableColumnNames(),
      onApiRequest: (payload) => {
        if (this.permissions.allowDataLoading === false) {
          this.events.emit("error", { message: "Loading data isn't allowed here." });
          return;
        }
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
      if (action !== "setState") {
        this.assistant.notify(`Executed: ${action}`);
      }
      if (action !== "compareRecords") {
        this.emitChange(action);
      }
    });

    this.adapter.setUserChangeHandler((reason) => this.emitChange(reason));
    this.setPermissions(options.permissions ?? {});
    if (options.state) {
      this.setState(options.state, { asBaseline: true });
    }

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

  private static resolveTable(target: string | HTMLElement): { table: HTMLTableElement; created: boolean } {
    const element = typeof target === "string" ? DOMUtils.query<HTMLElement>(target) : target;
    if (!element) {
      throw new Error("UIWaves: target element was not provided.");
    }
    if (element instanceof HTMLTableElement) {
      return { table: element, created: false };
    }
    const nested = element.querySelector("table");
    if (nested) {
      return { table: nested, created: false };
    }
    // A container without a table: create one for data passed with setData() or loadFromApi().
    const created = document.createElement("table");
    element.appendChild(created);
    return { table: created, created: true };
  }

  private static requireRecords(rows: unknown): Array<Record<string, unknown>> {
    if (!Array.isArray(rows)) {
      throw new Error("UIWaves: data must be an array of row objects.");
    }
    return rows.map((row) =>
      typeof row === "object" && row !== null && !Array.isArray(row) ? (row as Record<string, unknown>) : { value: row }
    );
  }

  /** Subscribe to a runtime event. Returns an unsubscribe function. */
  public on = this.events.on.bind(this.events);

  /**
   * Runs one or more commands (separate with ";") directly, bypassing any prompt handler.
   * Returns one result per command so you can react to failures.
   */
  public prompt(prompt: string): PromptResult[] {
    return prompt
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .map((item) => this.engine.handlePrompt(item));
  }

  /**
   * Sets (or clears, with undefined) the handler that intercepts user-submitted prompts.
   * See PromptHandler.
   */
  public setPromptHandler(handler: PromptHandler | undefined): void {
    this.promptHandler = handler;
  }

  /** Opens the commands catalog, on the table commands or themes tab. */
  public showCommands(tab: CommandsTab = "commands"): void {
    this.assistant.showCommands(tab === "themes" ? "theme" : "default");
  }

  /** Closes the commands catalog. */
  public hideCommands(): void {
    this.assistant.hideCommands();
  }

  /** Example commands generated from the current columns (what the catalog shows). */
  public getCommands(): string[] {
    return this.getSupportedCommandExamples();
  }

  /** Opens the assistant panel. */
  public open(): void {
    this.assistant.open();
  }

  /** Closes the assistant panel. */
  public close(): void {
    this.assistant.close();
  }

  /** Toggles the assistant panel; returns true when it is now open. */
  public toggle(): boolean {
    return this.assistant.toggle();
  }

  public isOpen(): boolean {
    return this.assistant.isOpen();
  }

  /** Opens the assistant and focuses its input, optionally pre-filled with text. */
  public focusPrompt(text?: string): void {
    this.assistant.focusPrompt(text);
  }

  // ---------------------------------------------------------------- data

  /**
   * Replaces the table's rows. Use this from React, Angular or Vue instead of re-rendering the table markup.
   * The view (sort, filters, styling) starts fresh; the theme is kept. "Reset table" returns to this data.
   */
  public setData(rows: Array<Record<string, unknown>>, options: { columns?: ColumnDefinition[] } = {}): void {
    this.replaceData(UIWaves.requireRecords(rows), options.columns);
    this.emitChange("data");
  }

  /**
   * The rows as they are shown now (after filters, search and sort), keyed by column name.
   * Pass { includeHidden: true } for every row and column.
   */
  public getData(options: { includeHidden?: boolean } = {}): Array<Record<string, string>> {
    const columns = this.tableModel.columns
      .filter((column) => !column.removed && (options.includeHidden || column.visible))
      .sort((a, b) => a.index - b.index);
    return this.tableModel.rows
      .filter((row) => options.includeHidden || row.visible)
      .map((row) => Object.fromEntries(columns.map((column) => [column.name, row.cells[column.id] ?? ""])));
  }

  // ---------------------------------------------------------------- saved views

  /** The full current state (data, columns, sort, filters, styling). Save it as JSON and pass it to setState(). */
  public getState(): UIWavesState {
    return JSON.parse(
      JSON.stringify({ version: 1, table: this.tableModel.snapshot(), cardsView: this.cardsViewEnabled })
    ) as UIWavesState;
  }

  /**
   * Restores a state from getState(). Undoable, unless { asBaseline: true }, which also makes it the
   * view "Reset table" returns to (e.g. a user's saved default view).
   */
  public setState(state: UIWavesState, options: { asBaseline?: boolean } = {}): void {
    const table = UIWaves.validateState(state);
    if (options.asBaseline) {
      this.tableModel.rebase(table);
      this.engine.clearHistory();
      this.adapter.render(this.tableModel);
    } else {
      this.engine.execute(new RestoreStateCommand(this.adapter, table), "setState", "setState");
    }
    const cardsView = Boolean(state.cardsView) && this.permissions.allowCardsView !== false;
    if (cardsView !== this.cardsViewEnabled) {
      this.toggleCardsView();
    } else if (this.cardsViewEnabled) {
      this.adapter.setCardsViewEnabled(this.tableModel, true);
    }
    this.assistant.refreshCommands();
    if (options.asBaseline) {
      this.emitChange("setState");
    }
  }

  private static validateState(state: unknown): TableModelState {
    const fail = (why: string): never => {
      throw new Error(`UIWaves: invalid state (${why}). Pass a value returned by getState().`);
    };
    if (typeof state !== "object" || state === null) {
      return fail("not an object");
    }
    const candidate = state as Partial<UIWavesState>;
    if (candidate.version !== 1) {
      return fail(`unsupported version ${String(candidate.version)}`);
    }
    const table = candidate.table as Partial<TableModelState> | undefined;
    if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) {
      return fail("missing columns or rows");
    }
    table.columns.forEach((column, index) => {
      if (!column || typeof column.id !== "string" || typeof column.name !== "string") {
        fail(`column ${index} needs an id and a name`);
      }
    });
    table.rows.forEach((row, index) => {
      if (!row || typeof row.id !== "string" || typeof row.cells !== "object" || row.cells === null) {
        fail(`row ${index} needs an id and cells`);
      }
    });
    return TableModel.cloneState(table as TableModelState);
  }

  // ---------------------------------------------------------------- permissions

  /** Changes what users may do (e.g. after a role change). Replaces the previous permissions. */
  public setPermissions(permissions: UIWavesPermissions): void {
    this.permissions = {
      ...permissions,
      allowedCommands: permissions.allowedCommands ? [...permissions.allowedCommands] : undefined,
      blockedCommands: permissions.blockedCommands ? [...permissions.blockedCommands] : undefined,
      allowedApiHosts: permissions.allowedApiHosts ? [...permissions.allowedApiHosts] : undefined
    };
    if (this.permissions.allowCardsView === false && this.cardsViewEnabled) {
      this.toggleCardsView();
    }
    this.assistant.setFeatures({
      cardsView: this.permissions.allowCardsView !== false,
      export: this.permissions.allowExport !== false,
      dataLoading: this.permissions.allowDataLoading !== false,
      themes: this.isAllowed("applyTheme")
    });
    this.assistant.refreshCommands();
  }

  public getPermissions(): UIWavesPermissions {
    return JSON.parse(JSON.stringify(this.permissions)) as UIWavesPermissions;
  }

  /** True when the action (built-in name or custom command name) may run. */
  public isAllowed(action: string): boolean {
    return this.denyReason(action) === undefined;
  }

  private denyReason(action: string): string | undefined {
    const { allowedCommands, blockedCommands } = this.permissions;
    if (allowedCommands && !allowedCommands.includes(action)) {
      return `"${action}" isn't allowed here.`;
    }
    if (blockedCommands?.includes(action)) {
      return `"${action}" isn't allowed here.`;
    }
    return undefined;
  }

  private checkApiUrl(source: string): void {
    let url: URL;
    try {
      url = new URL(source, window.location.href);
    } catch {
      throw new Error("That isn't a valid URL.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Only http and https URLs can be loaded.");
    }
    const hosts = this.permissions.allowedApiHosts;
    if (!hosts) {
      return;
    }
    const hostname = url.hostname.toLowerCase();
    const allowed = hosts.some((raw) => {
      const entry = raw.trim().toLowerCase();
      if (!entry) {
        return false;
      }
      if (entry === "self") {
        return url.origin === window.location.origin;
      }
      if (entry.includes("://")) {
        try {
          return new URL(entry).origin === url.origin;
        } catch {
          return false;
        }
      }
      if (entry.startsWith("*.")) {
        return hostname.endsWith(entry.slice(1));
      }
      return entry.includes(":") ? url.host.toLowerCase() === entry : hostname === entry;
    });
    if (!allowed) {
      throw new Error(`Loading data from ${url.host} isn't allowed here.`);
    }
  }

  // ---------------------------------------------------------------- custom commands & parser

  /**
   * Adds your own command. It's matched before the built-in commands, shows in the commands catalog
   * (via examples), is undoable as one step, and can be allowed or blocked by name in permissions.
   *
   * @example
   * bot.registerCommand({
   *   name: "showOverdue",
   *   match: "show overdue invoices",
   *   examples: ["Show overdue invoices"],
   *   run: (ctx) => { ctx.showRows((row) => row.values.Status === "Overdue"); }
   * });
   */
  public registerCommand(command: CustomCommand): void {
    this.engine.customCommands.register(command);
    this.assistant.refreshCommands();
  }

  /** Removes a custom command. Returns false if there was none with that name. */
  public unregisterCommand(name: string): boolean {
    const removed = this.engine.customCommands.unregister(name);
    this.assistant.refreshCommands();
    return removed;
  }

  /** Your registered custom commands. */
  public getCustomCommands(): CustomCommand[] {
    return this.engine.customCommands.list();
  }

  /** Sets (or clears, with undefined) the parser that runs before the built-in one. */
  public setParser(parser: PromptParserPlugin | undefined): void {
    this.parserPlugin = parser;
  }

  /** What a prompt would do, without running it: the intent from your parser or the built-in one. */
  public parse(prompt: string): Intent {
    return this.engine.parse(prompt);
  }

  /**
   * Runs an intent you built yourself, e.g. JSON returned by an LLM. It's validated, checked against
   * permissions and undoable like any command.
   */
  public runIntent(intent: Intent): PromptResult {
    const prompt = intent && typeof intent.rawPrompt === "string" && intent.rawPrompt ? intent.rawPrompt : String(intent?.action);
    if (!intent || typeof intent !== "object" || typeof intent.action !== "string") {
      const message = "runIntent needs an object with an action.";
      this.events.emit("error", { message });
      return { prompt, success: false, error: message };
    }
    if (intent.action === "unknown" || !(INTENT_ACTIONS as readonly string[]).includes(intent.action)) {
      const message = `Unknown action '${intent.action}'.`;
      this.events.emit("error", { message });
      return { prompt, success: false, error: message };
    }
    return this.engine.runIntent({ ...intent, rawPrompt: prompt }, prompt);
  }

  private runParserPlugin(prompt: string): Intent | undefined {
    const plugin = this.parserPlugin;
    if (!plugin) {
      return undefined;
    }
    const context: ParserContext = {
      columns: this.getAvailableColumnNames(),
      parseBuiltIn: (text) => this.engine.parseBuiltIn(text)
    };
    const intent = typeof plugin === "function" ? plugin(prompt, context) : plugin.parse(prompt, context);
    if (!intent || typeof intent !== "object" || typeof intent.action !== "string") {
      return undefined;
    }
    if (intent.action !== "unknown" && !(INTENT_ACTIONS as readonly string[]).includes(intent.action)) {
      this.logger.warn(`Parser returned unknown action '${intent.action}'; using the built-in parser.`);
      return undefined;
    }
    return intent;
  }

  private emitChange(reason: string): void {
    this.events.emit("stateChange", { reason });
  }

  // ---------------------------------------------------------------- themes

  /** Applies a table theme by name (undoable, like any command). */
  public setTheme(name: ThemeName): PromptResult {
    const theme = getTheme(name);
    const prompt = `Apply ${name} theme`;
    if (!theme) {
      const message = `Unknown theme '${name}'. Available: ${THEMES.map((t) => t.name).join(", ")}`;
      this.events.emit("error", { message });
      return { prompt, success: false, error: message };
    }
    return this.engine.runIntent({ action: "applyTheme", rawPrompt: prompt, themePreset: theme.name }, prompt);
  }

  /** The current table theme name. */
  public getTheme(): ThemeName {
    return getTheme(this.tableModel.appearance.theme)?.name ?? "light";
  }

  /** All available table themes. */
  public getThemes(): ThemeInfo[] {
    return UIWaves.themes;
  }

  private submitUserPrompt(input: string): void {
    const next = (value?: string): PromptResult[] => this.prompt(value ?? input);
    if (!this.promptHandler) {
      next();
      return;
    }
    try {
      const outcome = this.promptHandler(input, next);
      if (outcome && typeof (outcome as Promise<unknown>).then === "function") {
        (outcome as Promise<unknown>).catch((error: unknown) => this.reportHandlerError(error));
      }
    } catch (error) {
      this.reportHandlerError(error);
    }
  }

  private reportHandlerError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.events.emit("error", { message: `Prompt handler failed: ${message}`, detail: error });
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

      this.replaceData(records);
      this.emitChange("data");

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

    this.checkApiUrl(trimmed);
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
    if (!this.engine.canUndo()) {
      this.assistant.notify("Nothing to undo");
      return;
    }
    this.engine.undo();
    this.assistant.notify("Undo complete");
    this.emitChange("undo");
  }

  public redo(): void {
    if (!this.engine.canRedo()) {
      this.assistant.notify("Nothing to redo");
      return;
    }
    this.engine.redo();
    this.assistant.notify("Redo complete");
    this.emitChange("redo");
  }

  /** Removes the assistant and restores the table to how it was before init(). Safe to call twice. */
  public destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.assistant.destroy();
    this.adapter.destroy();
    this.createdTable?.remove();
  }

  private toggleCardsView(): boolean {
    if (!this.cardsViewEnabled && this.permissions.allowCardsView === false) {
      return false;
    }
    this.cardsViewEnabled = !this.cardsViewEnabled;
    this.adapter.setCardsViewEnabled(this.tableModel, this.cardsViewEnabled);
    this.emitChange("cardsView");
    return this.cardsViewEnabled;
  }

  /** New data becomes the baseline ("Reset table" returns to it); the current theme and styling are kept. */
  private replaceData(records: Array<Record<string, unknown>>, columns?: ColumnDefinition[]): void {
    this.tableModel.rebase({ ...this.buildTableState(records, columns), appearance: this.tableModel.appearance });
    if (this.cardsViewEnabled) {
      this.adapter.setCardsViewEnabled(this.tableModel, true);
    }
    this.adapter.render(this.tableModel);
    this.engine.clearHistory();
    this.assistant.refreshCommands();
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

  private buildTableState(records: Array<Record<string, unknown>>, definitions?: ColumnDefinition[]): TableModelState {
    const specs: Array<{ key: string; label?: string; type?: ColumnType }> = [];
    if (definitions && definitions.length > 0) {
      definitions.forEach((definition) => {
        const spec = typeof definition === "string" ? { key: definition } : definition;
        if (!spec || typeof spec.key !== "string" || !spec.key) {
          throw new Error("UIWaves: each column needs a key.");
        }
        specs.push(spec);
      });
    } else {
      const keySet = new Set<string>();
      records.forEach((record) => {
        Object.keys(record).forEach((key) => {
          if (!keySet.has(key)) {
            keySet.add(key);
            specs.push({ key });
          }
        });
      });
    }
    const keys = specs.map((spec) => spec.key);

    const columns = specs.map((spec, index) => ({
      id: `col_${index}`,
      name: spec.label ?? this.toReadableColumnName(spec.key),
      index,
      visible: true,
      removed: false,
      frozen: false,
      type: spec.type ?? ("string" as ColumnType)
    }));

    const rows = records.map((record, index) => {
      const cells: Record<string, string> = {};
      columns.forEach((column, columnIndex) => {
        const propertyKey = keys[columnIndex];
        cells[column.id] = this.toCellText(UIWaves.readPath(record, propertyKey));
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

    columns.forEach((column, index) => {
      if (!specs[index].type) {
        column.type = this.inferType(rows.map((row) => row.cells[column.id]));
      }
    });

    return { columns, rows, groupedBy: undefined, activeSearch: undefined };
  }

  /** record["a.b"] if that key exists, otherwise record.a.b */
  private static readPath(record: Record<string, unknown>, key: string): unknown {
    if (key in record || !key.includes(".")) {
      return record[key];
    }
    return key.split(".").reduce<unknown>(
      (value, part) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>)[part] : undefined),
      record
    );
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
    const custom = this.engine.customCommands
      .list()
      .filter((command) => this.isAllowed(command.name))
      .flatMap((command) => command.examples ?? []);
    const builtIn = this.getBuiltInCommandExamples().filter((example) => {
      const found = this.engine.customCommands.find(example);
      return this.isAllowed(found ? found.command.name : this.engine.parseBuiltIn(example).action);
    });
    return [...custom, ...builtIn];
  }

  private getBuiltInCommandExamples(): string[] {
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
    return this.isAllowed("applyTheme") ? THEMES.map((theme) => theme.prompt) : [];
  }

  private buildRegistry(): CommandRegistry {
    const registry = new CommandRegistry();

    registry.registerCommand({ verbs: ["remove", "delete"], action: "removeColumn" });
    registry.registerCommand({ verbs: ["change"], target: "mode", action: "applyTheme" });
    registry.registerCommand({ verbs: ["make"], target: "table", action: "applyTheme" });
    registry.registerCommand({ verbs: ["apply"], target: "theme", action: "applyTheme" });
    registry.registerCommand({ verbs: ["use", "set", "switch"], target: "theme", action: "applyTheme" });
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

      // title with the cell's original text (the parser lowercases prompts)
      const matchedCell = Object.values(row.cells).find((cell) => cell.trim().toLowerCase() === normalized)
        ?? Object.values(row.cells).find((cell) => cell.trim().toLowerCase().includes(normalized));
      matchedRows.push({
        title: matchedCell?.trim() || value.trim(),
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
