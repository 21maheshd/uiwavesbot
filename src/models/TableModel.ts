import type { ThemeName } from "../core/Themes";
import type { Column } from "./Column";
import type { Row } from "./Row";

/** Visual state that belongs to the view (and therefore to undo/redo and reset). */
export interface TableAppearance {
  theme?: ThemeName;
  headerTextColor?: string;
  headerBackgroundColor?: string;
  tableBorderColor?: string;
  headerBold?: boolean;
}

export interface SortState {
  columnId: string;
  direction: "ascending" | "descending";
}

export interface TableModelState {
  columns: Column[];
  rows: Row[];
  groupedBy?: string;
  activeSearch?: string;
  columnFilters?: Record<string, string[]>;
  appearance?: TableAppearance;
  sortedBy?: SortState;
}

export class TableModel {
  public columns: Column[];
  public rows: Row[];
  public groupedBy?: string;
  public activeSearch?: string;
  public columnFilters: Record<string, string[]>;
  public appearance: TableAppearance;
  public sortedBy?: SortState;

  private initialState: TableModelState;

  public constructor(state: TableModelState) {
    this.columns = state.columns;
    this.rows = state.rows;
    this.groupedBy = state.groupedBy;
    this.activeSearch = state.activeSearch;
    this.columnFilters = TableModel.cloneFilters(state.columnFilters);
    this.appearance = { ...(state.appearance ?? {}) };
    this.sortedBy = state.sortedBy ? { ...state.sortedBy } : undefined;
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
      columnFilters: this.columnFilters,
      appearance: this.appearance,
      sortedBy: this.sortedBy
    });
  }

  public restore(state: TableModelState): void {
    const clone = TableModel.cloneState(state);
    this.columns = clone.columns;
    this.rows = clone.rows;
    this.groupedBy = clone.groupedBy;
    this.activeSearch = clone.activeSearch;
    this.columnFilters = clone.columnFilters ?? {};
    this.appearance = clone.appearance ?? {};
    this.sortedBy = clone.sortedBy;
  }

  /**
   * Replaces the data and makes it the new baseline, so "Reset table" returns here
   * (used when data is loaded from an API or JSON after init).
   */
  public rebase(state: TableModelState): void {
    this.restore(state);
    this.initialState = TableModel.cloneState(state);
  }

  /** Sets the appearance the table resets to (e.g. the theme chosen in init options). */
  public setInitialAppearance(appearance: TableAppearance): void {
    this.initialState.appearance = { ...appearance };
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
      columnFilters: TableModel.cloneFilters(state.columnFilters),
      appearance: state.appearance ? { ...state.appearance } : undefined,
      sortedBy: state.sortedBy ? { ...state.sortedBy } : undefined
    };
  }

  private static cloneFilters(filters?: Record<string, string[]>): Record<string, string[]> {
    return Object.fromEntries(
      Object.entries(filters ?? {}).map(([columnId, values]) => [columnId, [...values]])
    );
  }
}
