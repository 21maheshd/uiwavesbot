import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class RenameColumnCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly newName: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.renameColumn(table, this.column, this.newName);
  }
}
