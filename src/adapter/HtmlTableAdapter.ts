import type { Column, ColumnType } from "../models/Column";
import type { Row } from "../models/Row";
import { TableModel, type TableAppearance } from "../models/TableModel";
import { DEFAULT_THEME, getTheme } from "../core/Themes";
import { DOMUtils } from "../utils/DOMUtils";
import type { Logger } from "../utils/Logger";

export class HtmlTableAdapter {
  private readonly tableElement: HTMLTableElement;
  private readonly root: HTMLDivElement;
  private readonly tableScrollContainer: HTMLDivElement;
  private readonly originalParent: Node | null;
  private readonly originalNextSibling: Node | null;
  private readonly originalClassName: string;
  private readonly originalStyle: string;
  private readonly originalChildren: Node[];
  private readonly styled: boolean;
  private rowDoubleClickHandler?: (payload: { row: Row }) => void;
  private userChangeHandler?: (reason: "columnFilter" | "columnResize") => void;
  private cardsContainer?: HTMLDivElement;
  private appliedThemeClass = "";

  public constructor(
    tableElement: HTMLTableElement,
    private readonly logger: Logger,
    options: { styled?: boolean } = {}
  ) {
    this.tableElement = tableElement;
    this.styled = options.styled !== false;
    this.originalParent = tableElement.parentNode;
    this.originalNextSibling = tableElement.nextSibling;
    this.originalClassName = tableElement.className;
    this.originalStyle = tableElement.getAttribute("style") ?? "";
    this.originalChildren = Array.from(tableElement.childNodes);

    this.tableElement.style.tableLayout = "fixed";
    this.tableElement.style.width = "max-content";
    this.tableElement.style.minWidth = "100%";
    this.tableElement.classList.add("uiwaves-table");

    // root > scroll container > table; the cards view is rendered inside root as well
    this.root = DOMUtils.createElement("div", `uiwaves-root${this.styled ? " uiwaves-styled" : ""}`);
    this.tableScrollContainer = DOMUtils.createElement("div", "uiwaves-table-scroll");
    if (this.originalParent) {
      this.originalParent.insertBefore(this.root, tableElement);
    }
    this.root.appendChild(this.tableScrollContainer);
    this.tableScrollContainer.appendChild(tableElement);
    this.tableScrollContainer.addEventListener(
      "scroll",
      () => this.root.querySelectorAll(".uiwaves-column-filter-suggestions.open").forEach((el) => el.classList.remove("open")),
      { passive: true }
    );
  }

  /** The outer element UIWaves wraps around the table (theme classes live here). */
  public getRootElement(): HTMLDivElement {
    return this.root;
  }

  /** Puts the table back where it was and removes everything UIWaves added around it. */
  public destroy(): void {
    this.cardsContainer?.remove();
    this.cardsContainer = undefined;
    if (this.originalParent) {
      this.originalParent.insertBefore(
        this.tableElement,
        this.originalNextSibling && this.originalNextSibling.parentNode === this.originalParent
          ? this.originalNextSibling
          : this.root
      );
    }
    this.root.remove();
    // restore the exact original nodes (frameworks like React keep references to them)
    this.tableElement.replaceChildren(...this.originalChildren);
    if (this.originalClassName) {
      this.tableElement.className = this.originalClassName;
    } else {
      this.tableElement.removeAttribute("class");
    }
    if (this.originalStyle) {
      // CSSOM rather than setAttribute("style"), which a strict CSP blocks
      this.tableElement.style.cssText = this.originalStyle;
    } else {
      this.tableElement.removeAttribute("style");
    }
  }

  public setColumnWidth(table: TableModel, columnName: string, width: string): void {
    this.requireColumn(table, columnName).width = width;
    this.render(table);
  }

  public alignColumn(table: TableModel, columnName: string, alignment: "left" | "right" | "center"): void {
    this.requireColumn(table, columnName).align = alignment;
    this.render(table);
  }

  public enableColumnTooltip(table: TableModel, columnName: string): void {
    this.requireColumn(table, columnName).tooltip = true;
    this.render(table);
  }

  /** Called after the user changes the view directly in the table (header filter, column resize). */
  public setUserChangeHandler(handler: (reason: "columnFilter" | "columnResize") => void): void {
    this.userChangeHandler = handler;
  }

  private applyUserColumnFilter(table: TableModel, columnId: string, values: string[]): void {
    this.setColumnFilter(table, columnId, values);
    this.userChangeHandler?.("columnFilter");
  }

  public setColumnFilter(table: TableModel, columnId: string, values: string[]): void {
    if (values.length === 0) {
      delete table.columnFilters[columnId];
    } else {
      table.columnFilters[columnId] = [...values];
    }

    const activeFilters = Object.entries(table.columnFilters);
    table.rows.forEach((row) => {
      row.visible = activeFilters.every(([filteredColumnId, selectedValues]) =>
        selectedValues.some((value) => (row.cells[filteredColumnId] ?? "") === value)
      );
    });
    this.render(table);
  }

  public scan(): TableModel {
    const headerCells = this.readHeaders();
    const columns: Column[] = headerCells.map((header, index) => ({
      id: `col_${index}`,
      name: header,
      index,
      visible: true,
      removed: false,
      frozen: false,
      type: "string"
    }));

    const rows = this.readRows(columns);
    columns.forEach((column) => {
      column.type = this.inferColumnType(column, rows);
    });

    this.logger.info("Table scanned", { columns: columns.length, rows: rows.length });

    return new TableModel({ columns, rows });
  }

  public removeColumn(table: TableModel, columnName: string): void {
    const column = this.requireColumn(table, columnName);
    column.removed = true;
    column.visible = false;
    this.render(table);
  }

  public hideColumn(table: TableModel, columnName: string): void {
    this.requireColumn(table, columnName).visible = false;
    this.render(table);
  }

  public showColumn(table: TableModel, columnName: string): void {
    const column = this.requireColumn(table, columnName);
    column.removed = false;
    column.visible = true;
    this.render(table);
  }

  public sort(table: TableModel, columnName: string, direction: "ascending" | "descending"): void {
    const column = this.requireColumn(table, columnName);
    table.sortedBy = { columnId: column.id, direction };
    const factor = direction === "ascending" ? 1 : -1;

    table.rows.sort((a, b) => {
      const left = a.cells[column.id] ?? "";
      const right = b.cells[column.id] ?? "";
      if (column.type === "number") {
        return (Number(left) - Number(right)) * factor;
      }
      return left.localeCompare(right) * factor;
    });

    this.render(table);
  }

  public groupBy(table: TableModel, columnName: string): void {
    const column = this.requireColumn(table, columnName);
    table.groupedBy = column.id;
    this.render(table);
  }

  public filter(
    table: TableModel,
    columnName: string,
    operator: "equals" | "notEquals" | "contains" | "greaterThan" | "lessThan",
    value: string | number | boolean
  ): void {
    const column = this.requireColumn(table, columnName);

    table.rows.forEach((row) => {
      const raw = row.cells[column.id] ?? "";
      const numeric = Number(raw);

      if (operator === "equals") {
        row.visible = raw.toLowerCase() === String(value).toLowerCase();
        return;
      }
      if (operator === "notEquals") {
        row.visible = raw.toLowerCase() !== String(value).toLowerCase();
        return;
      }
      if (operator === "contains") {
        row.visible = raw.toLowerCase().includes(String(value).toLowerCase());
        return;
      }
      if (operator === "greaterThan") {
        row.visible = numeric > Number(value);
        return;
      }
      row.visible = numeric < Number(value);
    });

    this.render(table);
  }

  public highlight(table: TableModel, condition: string, color?: string): void {
    const normalized = condition.toLowerCase();
    table.rows.forEach((row) => {
      const matched = Object.values(row.cells).some((cell) => cell.toLowerCase().includes(normalized));
      row.highlighted = matched;
      row.highlightColor = matched ? color : undefined;
    });
    this.render(table);
  }

  public renameColumn(table: TableModel, columnName: string, newName: string): void {
    this.requireColumn(table, columnName).name = newName;
    this.render(table);
  }

  public search(table: TableModel, query: string): void {
    const normalized = query.toLowerCase();
    table.activeSearch = query;
    table.rows.forEach((row) => {
      row.visible = Object.values(row.cells).some((cell) => cell.toLowerCase().includes(normalized));
    });
    this.render(table);
  }

  public reset(table: TableModel): void {
    table.reset();
    this.render(table);
  }

  public freezeColumn(table: TableModel, frozenIndex: number): void {
    table.columns.forEach((column) => {
      column.frozen = column.index === frozenIndex;
    });
    this.render(table);
  }

  public addSignToColumn(
    table: TableModel,
    columnName: string,
    sign: string,
    position: "before" | "after"
  ): void {
    const column = this.requireColumn(table, columnName);
    table.rows.forEach((row) => {
      const current = row.cells[column.id] ?? "";
      if (!current) {
        return;
      }
      row.cells[column.id] = position === "before" ? `${sign}${current}` : `${current}${sign}`;
    });
    this.render(table);
  }

  public applyTheme(table: TableModel, themePreset: string): void {
    const theme = getTheme(themePreset);
    if (!theme) {
      throw new Error(`Unknown theme '${themePreset}'.`);
    }
    table.appearance = { ...table.appearance, theme: theme.name };
    this.render(table);
  }

  public changeHeaderColor(table: TableModel, color: string): void {
    table.appearance = { ...table.appearance, headerTextColor: color };
    this.render(table);
  }

  public changeHeaderBackground(table: TableModel, color: string): void {
    table.appearance = { ...table.appearance, headerBackgroundColor: color };
    this.render(table);
  }

  public makeHeaderBold(table: TableModel): void {
    table.appearance = { ...table.appearance, headerBold: true };
    this.render(table);
  }

  public changeTableBorderColor(table: TableModel, color: string): void {
    table.appearance = { ...table.appearance, tableBorderColor: color };
    this.render(table);
  }

  public colorColumn(table: TableModel, columnName: string, color: string): void {
    const column = this.requireColumn(table, columnName);
    table.rows.forEach((row) => {
      row.cellStyles ??= {};
      row.cellStyles[column.id] = {
        ...(row.cellStyles[column.id] ?? {}),
        color
      };
    });
    this.render(table);
  }

  public colorColumnBackground(table: TableModel, columnName: string, color: string): void {
    const column = this.requireColumn(table, columnName);
    table.rows.forEach((row) => {
      row.cellStyles ??= {};
      row.cellStyles[column.id] = {
        ...(row.cellStyles[column.id] ?? {}),
        backgroundColor: color
      };
    });
    this.render(table);
  }

  public colorColumnValue(table: TableModel, columnName: string, value: string, color: string): void {
    const column = this.requireColumn(table, columnName);
    const normalized = value.trim().toLowerCase();
    table.rows.forEach((row) => {
      const current = (row.cells[column.id] ?? "").trim().toLowerCase();
      if (!current.includes(normalized)) {
        return;
      }
      row.cellStyles ??= {};
      row.cellStyles[column.id] = {
        ...(row.cellStyles[column.id] ?? {}),
        color
      };
    });
    this.render(table);
  }

  public colorAnyValue(table: TableModel, value: string, color: string): void {
    const normalized = value.trim().toLowerCase();
    table.rows.forEach((row) => {
      Object.entries(row.cells).forEach(([columnId, cellValue]) => {
        if (!cellValue.trim().toLowerCase().includes(normalized)) {
          return;
        }
        row.cellStyles ??= {};
        row.cellStyles[columnId] = {
          ...(row.cellStyles[columnId] ?? {}),
          color
        };
      });
    });
    this.render(table);
  }

  public highlightColumnLessThan(table: TableModel, columnName: string, threshold: number, color: string): void {
    const column = this.requireColumn(table, columnName);
    table.rows.forEach((row) => {
      const numeric = Number(row.cells[column.id]);
      const match = !Number.isNaN(numeric) && numeric < threshold;
      row.highlighted = match;
      row.highlightColor = match ? color : undefined;
    });
    this.render(table);
  }

  public setRowDoubleClickHandler(handler: (payload: { row: Row }) => void): void {
    this.rowDoubleClickHandler = handler;
  }

  public setCardsViewEnabled(table: TableModel, enabled: boolean): void {
    if (!enabled) {
      if (this.cardsContainer) {
        this.cardsContainer.remove();
        this.cardsContainer = undefined;
      }
      this.tableElement.style.display = "table";
      this.tableScrollContainer.style.display = "";
      this.root.classList.remove("uiwaves-cards-mode");
      this.render(table);
      return;
    }

    this.tableElement.style.display = "none";
    this.tableScrollContainer.style.display = "none";
    this.root.classList.add("uiwaves-cards-mode");
    if (!this.cardsContainer) {
      this.cardsContainer = DOMUtils.createElement("div", "uiwaves-cards-container");
      this.root.appendChild(this.cardsContainer);
    }

    this.cardsContainer.innerHTML = "";
    const visibleColumns = table.columns
      .filter((column) => !column.removed && column.visible)
      .sort((a, b) => a.index - b.index);

    table.rows
      .filter((row) => row.visible)
      .forEach((row) => {
        const card = DOMUtils.createElement("article", "uiwaves-card");
        visibleColumns.forEach((column) => {
          const line = DOMUtils.createElement("div", "uiwaves-card-line");
          const key = DOMUtils.createElement("span", "uiwaves-card-key", `${column.name}:`);
          const value = DOMUtils.createElement("span", "uiwaves-card-value", row.cells[column.id] ?? "");
          line.append(key, value);
          card.appendChild(line);
        });
        this.cardsContainer?.appendChild(card);
      });

    if (!this.cardsContainer.childElementCount) {
      this.cardsContainer.appendChild(DOMUtils.createElement("div", "uiwaves-empty", "No rows to show."));
    }
  }

  public async exportCurrentView(format: "pdf" | "excel", table: TableModel): Promise<void> {
    if (format === "pdf") {
      this.printTable(table);
      return;
    }

    const rows = Array.from(this.tableElement.querySelectorAll("tr"));
    const csv = rows
      .map((row) =>
        Array.from(row.querySelectorAll("th, td"))
          .map((cell) => `"${(cell.textContent ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uiwaves-export.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  private printTable(table: TableModel): void {
    const columns = table.columns
      .filter((column) => !column.removed)
      .sort((left, right) => left.index - right.index);
    const printableTable = this.tableElement.cloneNode(false) as HTMLTableElement;
    printableTable.removeAttribute("style");
    printableTable.classList.add("uiwaves-print-export-table");

    const header = DOMUtils.createElement("thead");
    const headerRow = DOMUtils.createElement("tr");
    columns.forEach((column) => {
      const cell = DOMUtils.createElement("th", "uiwaves-col-header", column.name);
      if (column.align) {
        cell.style.textAlign = column.align;
      }
      this.applyHeaderAppearance(cell, table.appearance);
      headerRow.appendChild(cell);
    });
    header.appendChild(headerRow);
    printableTable.appendChild(header);

    const body = DOMUtils.createElement("tbody");
    const visibleRows = table.rows.filter((row) => row.visible);
    const appendRow = (row: Row): void => {
      body.appendChild(this.createDataRow(row, columns, table.appearance));
    };

    if (table.groupedBy) {
      this.groupRows(visibleRows, table.groupedBy).forEach(([value, rows]) => {
        const groupRow = DOMUtils.createElement("tr", "uiwaves-group-row");
        const groupCell = DOMUtils.createElement("td", "uiwaves-group-cell", value || "(empty)");
        groupCell.colSpan = columns.length;
        groupRow.appendChild(groupCell);
        body.appendChild(groupRow);
        rows.forEach(appendRow);
      });
    } else {
      visibleRows.forEach(appendRow);
    }
    printableTable.appendChild(body);

    const printRoot = DOMUtils.createElement("div", "uiwaves-print-export-root");
    printRoot.style.display = "none";
    printRoot.appendChild(printableTable);
    document.body.appendChild(printRoot);

    document.body.classList.add("uiwaves-printing");

    const cleanup = (): void => {
      printRoot.remove();
      document.body.classList.remove("uiwaves-printing");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  public render(table: TableModel): void {
    const appearance = table.appearance;
    this.applyThemeClass(appearance.theme);

    const visibleColumns = table.columns
      .filter((column) => !column.removed && column.visible)
      .sort((a, b) => a.index - b.index);

    const header = DOMUtils.createElement("thead");
    const colgroup = DOMUtils.createElement("colgroup");
    visibleColumns.forEach((column) => {
      const col = DOMUtils.createElement("col");
      if (column.width) {
        col.style.width = column.width;
      }
      colgroup.appendChild(col);
    });
    const headerRow = DOMUtils.createElement("tr");
    visibleColumns.forEach((column, index) => {
      const th = DOMUtils.createElement("th", "uiwaves-col-header");
      th.style.position = "sticky";
      th.style.top = "0";
      th.style.zIndex = "4";
      if (column.align) {
        th.style.textAlign = column.align;
      }
      th.title = column.name;
      const isSorted = table.sortedBy?.columnId === column.id;
      const direction = isSorted ? table.sortedBy?.direction : undefined;
      const sortButton = DOMUtils.createElement("button", "uiwaves-sort-button");
      sortButton.type = "button";
      sortButton.setAttribute("aria-label", `Sort ${column.name} ${direction === "ascending" ? "descending" : "ascending"}`);
      th.setAttribute("aria-sort", direction ?? "none");
      if (isSorted) {
        th.classList.add("uiwaves-sorted");
      }
      const label = DOMUtils.createElement("span", "uiwaves-sort-label", column.name);
      const indicator = DOMUtils.createElement("span", "uiwaves-sort-indicator");
      indicator.dataset.indicator = direction ? (direction === "ascending" ? "\u2191" : "\u2193") : "\u2195";
      indicator.setAttribute("aria-hidden", "true");
      sortButton.append(label, indicator);
      sortButton.addEventListener("click", () => {
        const nextDirection = direction === "ascending" ? "descending" : "ascending";
        this.sort(table, column.name, nextDirection);
      });
      th.appendChild(sortButton);
      const resizer = DOMUtils.createElement("span", "uiwaves-column-resizer");
      resizer.setAttribute("aria-hidden", "true");
      resizer.addEventListener("mousedown", (event) => this.startColumnResize(event, column, th, index));
      th.appendChild(resizer);
      if (column.frozen) {
        th.classList.add("uiwaves-frozen");
      }
      this.applyHeaderAppearance(th, appearance);
      headerRow.appendChild(th);
    });
    header.appendChild(headerRow);

    if (visibleColumns.length > 0) {
      const filterRow = DOMUtils.createElement("tr", "uiwaves-column-filter-row");
      visibleColumns.forEach((column) => {
        const filterCell = DOMUtils.createElement("th", "uiwaves-column-filter-cell");
        filterCell.appendChild(this.createColumnFilter(table, column));
        filterRow.appendChild(filterCell);
      });
      header.appendChild(filterRow);
    }

    const body = DOMUtils.createElement("tbody");
    const visibleRows = table.rows.filter((row) => row.visible);

    if (table.groupedBy) {
      const grouped = this.groupRows(visibleRows, table.groupedBy);
      grouped.forEach(([key, rows]) => {
        const groupRow = DOMUtils.createElement("tr", "uiwaves-group-row");
        const groupCell = DOMUtils.createElement("td", "uiwaves-group-cell");
        groupCell.colSpan = visibleColumns.length;
        groupCell.append(
          DOMUtils.createElement("span", "uiwaves-group-label", key || "(empty)"),
          DOMUtils.createElement("span", "uiwaves-group-count", String(rows.length))
        );
        groupRow.appendChild(groupCell);
        body.appendChild(groupRow);

        rows.forEach((row) => {
          body.appendChild(this.createDataRow(row, visibleColumns, appearance));
        });
      });
    } else {
      visibleRows.forEach((row) => {
        body.appendChild(this.createDataRow(row, visibleColumns, appearance));
      });
    }

    if (visibleRows.length === 0) {
      const emptyRow = DOMUtils.createElement("tr", "uiwaves-empty-row");
      const emptyCell = DOMUtils.createElement(
        "td",
        "uiwaves-empty",
        table.rows.length === 0
          ? "No data yet. Load JSON or an API from the assistant to get started."
          : "No rows match the current filters."
      );
      emptyCell.colSpan = Math.max(1, visibleColumns.length);
      emptyRow.appendChild(emptyCell);
      body.appendChild(emptyRow);
    }

    this.tableElement.innerHTML = "";
    this.tableElement.appendChild(colgroup);
    this.tableElement.appendChild(header);
    this.tableElement.appendChild(body);
    this.tableElement.style.borderColor = appearance.tableBorderColor ?? "";
  }

  private applyThemeClass(themeName: string | undefined): void {
    const theme = getTheme(themeName) ?? getTheme(DEFAULT_THEME);
    const nextClass = this.styled && theme ? `uiwaves-theme-${theme.name}` : "";
    if (nextClass === this.appliedThemeClass) {
      return;
    }
    if (this.appliedThemeClass) {
      this.root.classList.remove(this.appliedThemeClass);
      this.tableElement.classList.remove(this.appliedThemeClass);
    }
    if (nextClass) {
      this.root.classList.add(nextClass);
      // kept on the table too for backwards compatibility with selectors like `table.uiwaves-theme-dark`
      this.tableElement.classList.add(nextClass);
    }
    this.root.dataset.theme = theme?.name ?? "";
    this.appliedThemeClass = nextClass;
  }

  private applyHeaderAppearance(cell: HTMLTableCellElement, appearance: TableAppearance): void {
    if (appearance.headerTextColor) {
      cell.style.color = appearance.headerTextColor;
    }
    if (appearance.headerBackgroundColor) {
      cell.style.background = appearance.headerBackgroundColor;
    }
    if (appearance.headerBold) {
      cell.style.fontWeight = "700";
    }
    if (appearance.tableBorderColor) {
      cell.style.borderColor = appearance.tableBorderColor;
    }
  }

  private readHeaders(): string[] {
    const headerRow = this.tableElement.querySelector("thead tr:not(.uiwaves-column-filter-row)");
    const ths = headerRow ? Array.from(headerRow.querySelectorAll("th")) : [];
    if (ths.length > 0) {
      return ths.map((th) => (th.textContent ?? "").trim());
    }

    const firstRow = this.tableElement.querySelector("tr");
    if (!firstRow) {
      // An empty <table> is valid: columns arrive later via loadFromApi().
      return [];
    }
    return Array.from(firstRow.querySelectorAll("th, td")).map((cell) => (cell.textContent ?? "").trim());
  }

  private readRows(columns: Column[]): Row[] {
    const bodyRows = Array.from(this.tableElement.querySelectorAll("tbody tr"));
    const candidateRows = (bodyRows.length > 0 ? bodyRows : Array.from(this.tableElement.querySelectorAll("tr")).slice(1))
      .filter((tr) => !tr.matches(".uiwaves-group-row, .uiwaves-empty-row, .uiwaves-column-filter-row"));

    return candidateRows.map((tr, index) => {
      const cells = Array.from(tr.querySelectorAll("td, th"));
      const rowCells: Record<string, string> = {};
      columns.forEach((column, columnIndex) => {
        rowCells[column.id] = (cells[columnIndex]?.textContent ?? "").trim();
      });

      return {
        id: `row_${index}`,
        originalIndex: index,
        cells: rowCells,
        visible: true,
        highlighted: false,
        highlightColor: undefined
      };
    });
  }

  private inferColumnType(column: Column, rows: Row[]): ColumnType {
    const values = rows.map((row) => row.cells[column.id]).filter((value) => value !== "");
    if (values.length === 0) {
      return "string";
    }

    if (values.every((value) => !Number.isNaN(Number(value.replace(/,/g, ""))))) {
      return "number";
    }

    if (values.every((value) => ["true", "false"].includes(value.toLowerCase()))) {
      return "boolean";
    }

    if (values.every((value) => !Number.isNaN(Date.parse(value)))) {
      return "date";
    }

    return "string";
  }

  private requireColumn(table: TableModel, columnName: string): Column {
    const column = table.getColumnByName(columnName);
    if (!column) {
      throw new Error(`Column '${columnName}' was not found.`);
    }
    return column;
  }

  private createDataRow(row: Row, visibleColumns: Column[], appearance: TableAppearance): HTMLTableRowElement {
    const tr = DOMUtils.createElement("tr");
    if (this.rowDoubleClickHandler) {
      tr.addEventListener("dblclick", () => {
        this.rowDoubleClickHandler?.({ row });
      });
    }
    if (row.highlighted) {
      tr.classList.add("uiwaves-highlight");
      if (row.highlightColor) {
        tr.style.backgroundColor = row.highlightColor;
      }
    }

    visibleColumns.forEach((column) => {
      const td = DOMUtils.createElement("td", "uiwaves-cell", row.cells[column.id] ?? "");
      if (column.align) {
        td.style.textAlign = column.align;
      }
      if (column.tooltip) {
        td.title = row.cells[column.id] ?? "";
      }
      if (column.frozen) {
        td.classList.add("uiwaves-frozen");
      }
      const style = row.cellStyles?.[column.id];
      if (style?.color) {
        td.style.color = style.color;
      }
      if (style?.backgroundColor) {
        td.style.backgroundColor = style.backgroundColor;
      }
      if (style?.fontWeight) {
        td.style.fontWeight = style.fontWeight;
      }
      if (appearance.tableBorderColor) {
        td.style.borderColor = appearance.tableBorderColor;
      }
      tr.appendChild(td);
    });

    return tr;
  }

  private createColumnFilter(table: TableModel, column: Column): HTMLDivElement {
    const wrapper = DOMUtils.createElement("div", "uiwaves-column-filter");
    const selected = table.columnFilters[column.id] ?? [];
    const chips = DOMUtils.createElement("div", "uiwaves-column-filter-chips");
    const input = DOMUtils.createElement("input", "uiwaves-column-filter-input") as HTMLInputElement;
    const suggestions = DOMUtils.createElement("div", "uiwaves-column-filter-suggestions");
    const values = Array.from(new Set(this.getRowsMatchingOtherFilters(table, column.id).map((row) => row.cells[column.id] ?? "")))
      .filter((value) => value.length > 0)
      .sort((left, right) => left.localeCompare(right));

    input.type = "text";
    // size=1 stops the input's default 20-character width from inflating every column
    input.size = 1;
    input.placeholder = "Filter…";
    input.setAttribute("aria-label", `Filter ${column.name}`);
    input.setAttribute("autocomplete", "off");

    const renderSuggestions = (query: string): void => {
      suggestions.innerHTML = "";
      const normalizedQuery = query.trim().toLowerCase();
      values
        .filter((value) => !selected.includes(value) && value.toLowerCase().includes(normalizedQuery))
        .slice(0, 20)
        .forEach((value) => {
          const option = DOMUtils.createElement("button", "uiwaves-column-filter-option", value);
          option.type = "button";
          option.addEventListener("mousedown", (event) => event.preventDefault());
          option.addEventListener("click", () => {
            selected.push(value);
            this.applyUserColumnFilter(table, column.id, selected);
          });
          suggestions.appendChild(option);
        });
      const open = suggestions.childElementCount > 0;
      suggestions.classList.toggle("open", open);
      if (open) {
        // fixed positioning keeps the list visible even when the table is short or scrolled
        const rect = input.getBoundingClientRect();
        suggestions.style.top = `${rect.bottom + 4}px`;
        suggestions.style.left = `${rect.left}px`;
        suggestions.style.width = `${Math.max(rect.width, 180)}px`;
      }
    };

    selected.forEach((value) => {
      const chip = DOMUtils.createElement("span", "uiwaves-column-filter-chip");
      chip.appendChild(document.createTextNode(value));
      const remove = DOMUtils.createElement("button", "uiwaves-column-filter-remove", "x");
      remove.type = "button";
      remove.title = `Remove ${value}`;
      remove.addEventListener("click", () => {
        const nextValues = selected.filter((selectedValue) => selectedValue !== value);
        this.applyUserColumnFilter(table, column.id, nextValues);
      });
      chip.appendChild(remove);
      chips.appendChild(chip);
    });

    input.addEventListener("input", () => renderSuggestions(input.value));
    input.addEventListener("focus", () => renderSuggestions(input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        const matchingValue = values.find(
          (value) => value.toLowerCase() === input.value.trim().toLowerCase() && !selected.includes(value)
        );
        if (matchingValue) {
          event.preventDefault();
          selected.push(matchingValue);
          this.applyUserColumnFilter(table, column.id, selected);
        }
      }
    });
    input.addEventListener("blur", () => {
      window.setTimeout(() => suggestions.classList.remove("open"), 120);
    });

    wrapper.append(chips, input, suggestions);
    return wrapper;
  }

  private getRowsMatchingOtherFilters(table: TableModel, excludedColumnId: string): Row[] {
    const activeFilters = Object.entries(table.columnFilters).filter(
      ([columnId]) => columnId !== excludedColumnId
    );

    return table.rows.filter((row) =>
      activeFilters.every(([columnId, selectedValues]) =>
        selectedValues.some((value) => (row.cells[columnId] ?? "") === value)
      )
    );
  }

  private startColumnResize(
    event: MouseEvent,
    column: Column,
    header: HTMLTableCellElement,
    columnIndex: number
  ): void {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = header.getBoundingClientRect().width;
    const col = this.tableElement.querySelectorAll("col")[columnIndex];

    const handleMove = (moveEvent: MouseEvent): void => {
      const width = `${Math.max(40, startWidth + moveEvent.clientX - startX)}px`;
      column.width = width;
      header.style.width = width;
      if (col) {
        col.style.width = width;
      }
    };
    const handleUp = (): void => {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleUp);
      this.userChangeHandler?.("columnResize");
    };

    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleUp);
  }

  private groupRows(rows: Row[], groupedByColumnId: string): Array<[string, Row[]]> {
    const map = new Map<string, Row[]>();
    rows.forEach((row) => {
      const key = row.cells[groupedByColumnId] ?? "";
      const bucket = map.get(key) ?? [];
      bucket.push(row);
      map.set(key, bucket);
    });
    return Array.from(map.entries());
  }
}
