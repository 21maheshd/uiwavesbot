import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ColorAnyValueCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly value: string,
    private readonly color: string
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.colorAnyValue(table, this.value, this.color);
  }
}
