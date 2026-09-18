import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel, TableModelState } from "../models/TableModel";
import type { Command } from "./Command";

export abstract class BaseTableCommand implements Command {
  private previousState?: TableModelState;
  protected table?: TableModel;

  public constructor(protected readonly adapter: HtmlTableAdapter) {}

  public execute(table: TableModel): void {
    this.table = table;
    this.previousState = table.snapshot();
    this.apply(table);
  }

  public undo(): void {
    if (!this.table || !this.previousState) {
      return;
    }
    this.table.restore(this.previousState);
    this.adapter.render(this.table);
  }

  protected abstract apply(table: TableModel): void;
}
