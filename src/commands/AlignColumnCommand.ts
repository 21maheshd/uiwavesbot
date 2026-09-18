import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class AlignColumnCommand extends BaseTableCommand {
    public constructor(
        adapter: HtmlTableAdapter,
        private readonly column: string,
        private readonly alignment: "left" | "right" | "center"
    ) {
        super(adapter);
    }

    protected apply(table: TableModel): void {
        this.adapter.alignColumn(table, this.column, this.alignment);
    }
}