import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class FreezeColumnCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter, private readonly frozenIndex: number) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.freezeColumn(table, this.frozenIndex);
  }
}
