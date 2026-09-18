import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class GroupCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter, private readonly column: string) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.groupBy(table, this.column);
  }
}
