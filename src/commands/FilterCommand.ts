import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { FilterOperator } from "../models/Intent";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class FilterCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly operator: FilterOperator,
    private readonly value: string | number | boolean
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.filter(table, this.column, this.operator, this.value);
  }
}
