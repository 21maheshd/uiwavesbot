import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ChangeHeaderBackgroundCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter, private readonly color: string) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.changeHeaderBackground(table, this.color);
  }
}
