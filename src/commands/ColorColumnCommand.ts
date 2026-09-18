import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ColorColumnCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly color: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.colorColumn(table, this.column, this.color);
  }
}
