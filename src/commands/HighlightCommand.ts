import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class HighlightCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly condition: string,
    private readonly color?: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.highlight(table, this.condition, this.color);
  }
}
