import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class MakeHeaderBoldCommand extends BaseTableCommand {
  protected apply(table: TableModel): void {
    this.adapter.makeHeaderBold(table);
  }
}
