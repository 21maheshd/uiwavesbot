import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import { BaseTableCommand } from "../commands/BaseTableCommand";
import type { Row } from "../models/Row";
import type { TableModel } from "../models/TableModel";
import type { PromptResult } from "./Engine";

/** A read-only view of one row, with values keyed by the current column names. */
export interface RowView {
  readonly id: string;
  readonly visible: boolean;
  readonly highlighted: boolean;
  readonly values: Readonly<Record<string, string>>;
}

export interface CustomCommandContext {
  /** The prompt text that matched */
  prompt: string;
  /** Named values from the pattern: "{status}" in a string pattern, or (?<status>…) in a RegExp */
  params: Record<string, string>;
  /** The raw RegExp match */
  match: RegExpMatchArray;
  /** Current column names, in display order */
  columns: string[];
  /** All rows (including hidden ones), as they are right now */
  rows: RowView[];
  /** A cell's text. Column names are matched case-insensitively. */
  getValue(row: RowView | string, column: string): string;
  /** Changes a cell's text (undoable with the rest of the command). */
  setValue(row: RowView | string, column: string, value: string): void;
  /** Shows rows that match and hides the rest. Returns how many are shown. */
  showRows(predicate: (row: RowView) => boolean): number;
  /** Highlights rows that match (others keep their state). Returns how many matched. */
  highlightRows(predicate: (row: RowView) => boolean, color?: string): number;
  /** Removes all row highlights. */
  clearHighlights(): void;
  /** Runs another command (built-in or custom) as part of this one, so one undo reverts everything. */
  run(prompt: string): PromptResult;
}

export interface CustomCommand {
  /** Unique name. Reported as the result's `action` and usable in permissions. */
  name: string;
  /**
   * What the command answers to. A string like "show overdue {column}" matches the whole prompt,
   * case-insensitively, with each {name} captured into params. A RegExp is tested as-is.
   */
  match: string | RegExp | Array<string | RegExp>;
  /** Shown in the commands catalog */
  examples?: string[];
  description?: string;
  /**
   * Changes the table through the context. Runs synchronously and is undoable as one step.
   * Throw an Error to fail: the table is rolled back and the message is shown.
   * Return a string to show it as the success message.
   */
  run(context: CustomCommandContext): void | string;
}

export interface CustomCommandMatch {
  command: CustomCommand;
  match: RegExpMatchArray;
  params: Record<string, string>;
}

const PLACEHOLDER = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

/** Turns "show {status} invoices" into an anchored, case-insensitive RegExp with named groups. */
export function compilePattern(pattern: string): RegExp {
  const parts: string[] = [];
  let last = 0;
  for (const found of pattern.trim().matchAll(PLACEHOLDER)) {
    const index = found.index ?? 0;
    parts.push(escapeLiteral(pattern.trim().slice(last, index)));
    parts.push(`(?<${found[1]}>.+?)`);
    last = index + found[0].length;
  }
  parts.push(escapeLiteral(pattern.trim().slice(last)));
  return new RegExp(`^\\s*${parts.join("")}\\s*[.!?]*\\s*$`, "i");
}

function escapeLiteral(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
}

export class CustomCommandSet {
  private readonly commands = new Map<string, { command: CustomCommand; patterns: RegExp[] }>();

  public register(command: CustomCommand): void {
    if (!command || typeof command.name !== "string" || !command.name.trim()) {
      throw new Error("UIWaves: a custom command needs a name.");
    }
    if (typeof command.run !== "function") {
      throw new Error(`UIWaves: custom command '${command.name}' needs a run() function.`);
    }
    const sources = Array.isArray(command.match) ? command.match : [command.match];
    const patterns = sources.map((source) => {
      if (source instanceof RegExp) {
        return source;
      }
      if (typeof source === "string" && source.trim()) {
        return compilePattern(source);
      }
      throw new Error(`UIWaves: custom command '${command.name}' has an empty match pattern.`);
    });
    if (patterns.length === 0) {
      throw new Error(`UIWaves: custom command '${command.name}' needs at least one match pattern.`);
    }
    // re-registering a name replaces it
    this.commands.set(command.name, { command, patterns });
  }

  public unregister(name: string): boolean {
    return this.commands.delete(name);
  }

  public has(name: string): boolean {
    return this.commands.has(name);
  }

  public list(): CustomCommand[] {
    return Array.from(this.commands.values()).map((entry) => entry.command);
  }

  public find(prompt: string): CustomCommandMatch | undefined {
    const text = prompt.trim();
    for (const { command, patterns } of this.commands.values()) {
      for (const pattern of patterns) {
        pattern.lastIndex = 0;
        const match = text.match(pattern);
        if (match) {
          const params: Record<string, string> = {};
          Object.entries(match.groups ?? {}).forEach(([key, value]) => {
            if (value !== undefined) {
              params[key] = value.trim();
            }
          });
          return { command, match, params };
        }
      }
    }
    return undefined;
  }
}

/** Wraps a custom command so it snapshots before running and undoes as one step. */
export class CustomTableCommand extends BaseTableCommand {
  public message?: string;

  public constructor(
    adapter: HtmlTableAdapter,
    private readonly found: CustomCommandMatch,
    private readonly prompt: string,
    private readonly runNested: (prompt: string, table: TableModel) => PromptResult
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    const outcome = this.found.command.run(this.createContext(table));
    if (outcome && typeof (outcome as unknown as Promise<unknown>).then === "function") {
      throw new Error(`Custom command '${this.found.command.name}' must run synchronously. Use onPrompt for async work.`);
    }
    this.message = typeof outcome === "string" ? outcome : undefined;
    this.adapter.render(table);
  }

  private createContext(table: TableModel): CustomCommandContext {
    const liveColumns = (): Array<{ id: string; name: string }> =>
      table.columns
        .filter((column) => !column.removed)
        .sort((a, b) => a.index - b.index)
        .map((column) => ({ id: column.id, name: column.name }));

    const toView = (row: Row): RowView => {
      const values: Record<string, string> = {};
      liveColumns().forEach((column) => {
        values[column.name] = row.cells[column.id] ?? "";
      });
      return Object.freeze({ id: row.id, visible: row.visible, highlighted: row.highlighted, values: Object.freeze(values) });
    };

    const findRow = (row: RowView | string): Row => {
      const id = typeof row === "string" ? row : row.id;
      const found = table.rows.find((candidate) => candidate.id === id);
      if (!found) {
        throw new Error(`Row '${id}' does not exist.`);
      }
      return found;
    };

    const findColumnId = (name: string): string => {
      const column = table.getColumnByName(name);
      if (!column) {
        throw new Error(`Column '${name}' does not exist.`);
      }
      return column.id;
    };

    return {
      prompt: this.prompt,
      params: { ...this.found.params },
      match: this.found.match,
      columns: liveColumns().map((column) => column.name),
      rows: table.rows.map(toView),
      getValue: (row, column) => findRow(row).cells[findColumnId(column)] ?? "",
      setValue: (row, column, value) => {
        findRow(row).cells[findColumnId(column)] = String(value);
      },
      showRows: (predicate) => {
        let shown = 0;
        table.rows.forEach((row) => {
          row.visible = Boolean(predicate(toView(row)));
          shown += row.visible ? 1 : 0;
        });
        return shown;
      },
      highlightRows: (predicate, color) => {
        let matched = 0;
        table.rows.forEach((row) => {
          if (predicate(toView(row))) {
            row.highlighted = true;
            row.highlightColor = color;
            matched += 1;
          }
        });
        return matched;
      },
      clearHighlights: () => {
        table.rows.forEach((row) => {
          row.highlighted = false;
          row.highlightColor = undefined;
        });
      },
      run: (prompt) => this.runNested(prompt, table)
    };
  }
}
