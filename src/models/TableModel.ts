import type { Column } from "./Column";
import type { Row } from "./Row";

export interface TableModelState {
  columns: Column[];
  rows: Row[];
  groupedBy?: string;
  activeSearch?: string;
  columnFilters?: Record<string, string[]>;
}

export class TableModel {
  public columns: Column[];
  public rows: Row[];
  public groupedBy?: string;
  public activeSearch?: string;
  public columnFilters: Record<string, string[]>;

  private readonly initialState: TableModelState;

  public constructor(state: TableModelState) {
    this.columns = state.columns;
    this.rows = state.rows;
    this.groupedBy = state.groupedBy;
    this.activeSearch = state.activeSearch;
    this.columnFilters = TableModel.cloneFilters(state.columnFilters);
    this.initialState = TableModel.cloneState(state);
  }

  public getColumnByName(name: string): Column | undefined {
    const normalized = name.trim().toLowerCase();
    return this.columns.find(
      (column) => column.name.trim().toLowerCase() === normalized && !column.removed
    );
  }

  public snapshot(): TableModelState {
    return TableModel.cloneState({
      columns: this.columns,
      rows: this.rows,
      groupedBy: this.groupedBy,
      activeSearch: this.activeSearch,
      columnFilters: this.columnFilters
    });
  }

  public restore(state: TableModelState): void {
    const clone = TableModel.cloneState(state);
    this.columns = clone.columns;
    this.rows = clone.rows;
    this.groupedBy = clone.groupedBy;
    this.activeSearch = clone.activeSearch;
    this.columnFilters = clone.columnFilters ?? {};
  }

  public reset(): void {
    this.restore(this.initialState);
  }

  public static cloneState(state: TableModelState): TableModelState {
    return {
      columns: state.columns.map((column) => ({ ...column })),
      rows: state.rows.map((row) => ({
        ...row,
        cells: { ...row.cells },
        cellStyles: row.cellStyles
          ? Object.fromEntries(
            Object.entries(row.cellStyles).map(([key, value]) => [key, { ...value }])
          )
          : undefined
      })),
      groupedBy: state.groupedBy,
      activeSearch: state.activeSearch,
      columnFilters: TableModel.cloneFilters(state.columnFilters)
    };
  }

  private static cloneFilters(filters?: Record<string, string[]>): Record<string, string[]> {
    return Object.fromEntries(
      Object.entries(filters ?? {}).map(([columnId, values]) => [columnId, [...values]])
    );
  }
}
