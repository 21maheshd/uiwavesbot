import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class SetColumnWidthCommand extends BaseTableCommand {
    public constructor(
        adapter: HtmlTableAdapter,
        private readonly column: string,
        private readonly width: string
    ) {
        super(adapter);
    }

    protected apply(table: TableModel): void {
        this.adapter.setColumnWidth(table, this.column, this.width);
    }
}