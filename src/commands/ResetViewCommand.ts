import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ResetViewCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.reset(table);
  }
}
