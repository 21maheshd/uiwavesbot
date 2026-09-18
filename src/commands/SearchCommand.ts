import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class SearchCommand extends BaseTableCommand {
  public constructor(adapter: HtmlTableAdapter, private readonly query: string) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.search(table, this.query);
  }
}
