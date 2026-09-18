import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class AddSignCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly column: string,
    private readonly sign: string,
    private readonly position: "before" | "after"
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.addSignToColumn(table, this.column, this.sign, this.position);
  }
}
