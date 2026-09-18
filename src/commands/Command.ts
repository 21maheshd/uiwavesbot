import type { TableModel } from "../models/TableModel";

export interface Command {
  execute(table: TableModel): void;
  undo(): void;
}
