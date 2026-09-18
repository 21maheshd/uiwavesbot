import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class HighlightLessThanCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly threshold: number,
    private readonly color: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.highlightColumnLessThan(table, this.column, this.threshold, this.color);
  }
}
