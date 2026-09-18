import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ColorValueCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly value: string,
    private readonly color: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.colorColumnValue(table, this.column, this.value, this.color);
  }
}
