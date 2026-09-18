import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class HideColumnCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter, private readonly column: string) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.hideColumn(table, this.column);
  }
}
