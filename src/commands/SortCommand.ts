import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { SortDirection } from "../models/Intent";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class SortCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly direction: SortDirection
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.sort(table, this.column, this.direction);
  }
}
