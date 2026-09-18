import type { HtmlTableAdapter } from "../adapter/HtmlTableAdapter";
import type { Intent } from "../models/Intent";
import type { TableModel } from "../models/TableModel";
import { BaseTableCommand } from "./BaseTableCommand";

export class ApplyThemeCommand extends BaseTableCommand {
  public constructor(
    adapter: HtmlTableAdapter,
    private readonly themePreset: NonNullable<Intent["themePreset"]>
  ) {
    super(adapter);
  }

  protected apply(table: TableModel): void {
    this.adapter.applyTheme(table, this.themePreset);
  }
}
