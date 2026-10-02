import type { Column, ColumnType } from "../models/Column";
import type { Row } from "../models/Row";
import { TableModel } from "../models/TableModel";
import { DOMUtils } from "../utils/DOMUtils";
import type { Logger } from "../utils/Logger";

export class HtmlTableAdapter {
  private readonly tableElement: HTMLTableElement;
  private readonly tableScrollContainer?: HTMLDivElement;
  private rowDoubleClickHandler?: (payload: { row: Row }) => void;
  private cardsContainer?: HTMLDivElement;
  private headerTextColor?: string;
  private headerBackgroundColor?: string;
  private tableBorderColor?: string;
  private headerBold = false;
  private tableThemeClass = "";
  private sortedColumnId?: string;
  private sortDirection?: "ascending" | "descending";

  public constructor(tableElement: HTMLTableElement, private readonly logger: Logger) {
    this.tableElement = tableElement;
    this.tableElement.style.tableLayout = "fixed";
    this.tableElement.style.width = "max-content";
    this.tableElement.style.minWidth = "100%";

    const parent = tableElement.parentElement;
    if (parent) {
      const scrollContainer = DOMUtils.createElement("div", "uiwaves-table-scroll");
      scrollContainer.style.overflowX = "auto";
      scrollContainer.style.width = "100%";
      scrollContainer.style.maxHeight = "500px";
      scrollContainer.style.minHeight = "300px";
      parent.insertBefore(scrollContainer, tableElement);
      scrollContainer.appendChild(tableElement);
      this.tableScrollContainer = scrollContainer;
    }
    this.injectTableStyles();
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
    this.sortedColumnId = column.id;
    this.sortDirection = direction;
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
    const presets: Record<string, string> = {
      light: "uiwaves-theme-light",
      dark: "uiwaves-theme-dark",
      blue: "uiwaves-theme-blue",
      green: "uiwaves-theme-green",
      corporate: "uiwaves-theme-corporate",
      professional: "uiwaves-theme-professional",
      modern: "uiwaves-theme-modern",
      minimal: "uiwaves-theme-minimal",
      glassmorphism: "uiwaves-theme-glass",
      neumorphism: "uiwaves-theme-neumorphism"
    };
    if (this.tableThemeClass) {
      this.tableElement.classList.remove(this.tableThemeClass);
    }
    this.tableThemeClass = presets[themePreset] ?? "uiwaves-theme-light";
    this.tableElement.classList.add(this.tableThemeClass);
    this.render(table);
  }

  public changeHeaderColor(table: TableModel, color: string): void {
    this.headerTextColor = color;
    this.render(table);
  }

  public changeHeaderBackground(table: TableModel, color: string): void {
    this.headerBackgroundColor = color;
    this.render(table);
  }

  public makeHeaderBold(table: TableModel): void {
    this.headerBold = true;
    this.render(table);
  }

  public changeTableBorderColor(table: TableModel, color: string): void {
    this.tableBorderColor = color;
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
      this.render(table);
      return;
    }

    this.tableElement.style.display = "none";
    if (!this.cardsContainer) {
      this.cardsContainer = DOMUtils.createElement("div", "uiwaves-cards-container");
      (this.tableScrollContainer ?? this.tableElement).insertAdjacentElement("afterend", this.cardsContainer);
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
      if (this.headerTextColor) {
        cell.style.color = this.headerTextColor;
      }
      if (this.headerBackgroundColor) {
        cell.style.backgroundColor = this.headerBackgroundColor;
      }
      if (this.headerBold) {
        cell.style.fontWeight = "700";
      }
      if (this.tableBorderColor) {
        cell.style.borderColor = this.tableBorderColor;
      }
      headerRow.appendChild(cell);
    });
    header.appendChild(headerRow);
    printableTable.appendChild(header);

    const body = DOMUtils.createElement("tbody");
    const visibleRows = table.rows.filter((row) => row.visible);
    const appendRow = (row: Row): void => {
      body.appendChild(this.createDataRow(row, columns));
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

    const printStyles = DOMUtils.createElement("style");
    printStyles.textContent = `
      @page { size: landscape; margin: 10mm; }
      @media print {
        html, body { margin: 0 !important; padding: 0 !important; }
        body > *:not(.uiwaves-print-export-root) { display: none !important; }
        .uiwaves-print-export-root {
          display: block !important;
          position: static !important;
          width: 100% !important;
          height: auto !important;
          overflow: visible !important;
          visibility: visible !important;
        }
        .uiwaves-print-export-table {
          display: table !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          table-layout: fixed !important;
          border-collapse: collapse !important;
        }
        .uiwaves-print-export-table th,
        .uiwaves-print-export-table td {
          white-space: normal !important;
          overflow-wrap: anywhere;
        }
        .uiwaves-print-export-table .uiwaves-column-resizer,
        .uiwaves-print-export-table .uiwaves-column-filter-row {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(printStyles);

    const cleanup = (): void => {
      printRoot.remove();
      printStyles.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  public render(table: TableModel): void {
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
      const isSorted = this.sortedColumnId === column.id;
      const sortButton = DOMUtils.createElement("button", "uiwaves-sort-button");
      sortButton.type = "button";
      sortButton.setAttribute("aria-label", `Sort ${column.name} ${isSorted && this.sortDirection === "ascending" ? "descending" : "ascending"}`);
      th.setAttribute("aria-sort", isSorted ? this.sortDirection ?? "none" : "none");
      const label = DOMUtils.createElement("span", "uiwaves-sort-label", column.name);
      const indicator = DOMUtils.createElement("span", "uiwaves-sort-indicator");
      indicator.dataset.indicator = isSorted ? (this.sortDirection === "ascending" ? "↑" : "↓") : "↕";
      indicator.setAttribute("aria-hidden", "true");
      sortButton.append(label, indicator);
      sortButton.addEventListener("click", () => {
        const direction = this.sortedColumnId === column.id && this.sortDirection === "ascending"
          ? "descending"
          : "ascending";
        this.sort(table, column.name, direction);
      });
      th.appendChild(sortButton);
      const resizer = DOMUtils.createElement("span", "uiwaves-column-resizer");
      resizer.setAttribute("aria-hidden", "true");
      resizer.addEventListener("mousedown", (event) => this.startColumnResize(event, column, th, index));
      th.appendChild(resizer);
      if (column.frozen) {
        th.classList.add("uiwaves-frozen");
      }
      if (this.headerTextColor) {
        th.style.color = this.headerTextColor;
      }
      if (this.headerBackgroundColor) {
        th.style.backgroundColor = this.headerBackgroundColor;
      }
      if (this.headerBold) {
        th.style.fontWeight = "700";
      }
      if (this.tableBorderColor) {
        th.style.borderColor = this.tableBorderColor;
      }
      headerRow.appendChild(th);
    });
    header.appendChild(headerRow);

    const filterRow = DOMUtils.createElement("tr", "uiwaves-column-filter-row");
    visibleColumns.forEach((column) => {
      const filterCell = DOMUtils.createElement("th", "uiwaves-column-filter-cell");
      filterCell.appendChild(this.createColumnFilter(table, column));
      filterRow.appendChild(filterCell);
    });
    header.appendChild(filterRow);

    const body = DOMUtils.createElement("tbody");
    const visibleRows = table.rows.filter((row) => row.visible);

    if (table.groupedBy) {
      const grouped = this.groupRows(visibleRows, table.groupedBy);
      grouped.forEach(([key, rows]) => {
        const groupRow = DOMUtils.createElement("tr", "uiwaves-group-row");
        const groupCell = DOMUtils.createElement("td", "uiwaves-group-cell", key || "(empty)");
        groupCell.colSpan = visibleColumns.length;
        groupRow.appendChild(groupCell);
        body.appendChild(groupRow);

        rows.forEach((row) => {
          body.appendChild(this.createDataRow(row, visibleColumns));
        });
      });
    } else {
      visibleRows.forEach((row) => {
        body.appendChild(this.createDataRow(row, visibleColumns));
      });
    }

    this.tableElement.innerHTML = "";
    this.tableElement.appendChild(colgroup);
    this.tableElement.appendChild(header);
    this.tableElement.appendChild(body);
    this.tableElement.style.borderColor = this.tableBorderColor ?? "";
  }

  private readHeaders(): string[] {
    const ths = Array.from(this.tableElement.querySelectorAll("thead th"));
    if (ths.length > 0) {
      return ths.map((th) => (th.textContent ?? "").trim());
    }

    const firstRow = this.tableElement.querySelector("tr");
    if (!firstRow) {
      throw new Error("No rows found in table.");
    }
    return Array.from(firstRow.querySelectorAll("th, td")).map((cell) => (cell.textContent ?? "").trim());
  }

  private readRows(columns: Column[]): Row[] {
    const bodyRows = Array.from(this.tableElement.querySelectorAll("tbody tr"));
    const candidateRows = bodyRows.length > 0 ? bodyRows : Array.from(this.tableElement.querySelectorAll("tr")).slice(1);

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

  private createDataRow(row: Row, visibleColumns: Column[]): HTMLTableRowElement {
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
      if (this.tableBorderColor) {
        td.style.borderColor = this.tableBorderColor;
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
    input.placeholder = "Search...";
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
            this.setColumnFilter(table, column.id, selected);
          });
          suggestions.appendChild(option);
        });
      suggestions.classList.toggle("open", suggestions.childElementCount > 0);
    };

    selected.forEach((value) => {
      const chip = DOMUtils.createElement("span", "uiwaves-column-filter-chip");
      chip.appendChild(document.createTextNode(value));
      const remove = DOMUtils.createElement("button", "uiwaves-column-filter-remove", "x");
      remove.type = "button";
      remove.title = `Remove ${value}`;
      remove.addEventListener("click", () => {
        const nextValues = selected.filter((selectedValue) => selectedValue !== value);
        this.setColumnFilter(table, column.id, nextValues);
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
          this.setColumnFilter(table, column.id, selected);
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

  private injectTableStyles(): void {
    DOMUtils.injectStyle(
      "uiwaves-table-styles",
      `
      .uiwaves-table-scroll {
        width: 100%;
        overflow-x: auto;
      }
      .uiwaves-highlight { background: #ffefad; }
      .uiwaves-col-header, .uiwaves-cell {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .uiwaves-sort-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        border: 0;
        padding: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: inherit;
        cursor: pointer;
      }
      .uiwaves-sort-indicator {
        flex: 0 0 auto;
        opacity: 0.7;
      }
      .uiwaves-sort-indicator::before {
        content: attr(data-indicator);
      }
      .uiwaves-column-filter-cell {
        position: static;
        padding: 4px;
        background: #f8fbfd;
      }
      .uiwaves-column-filter {
        position: relative;
        display: flex;
        gap: 3px;
        min-width: 0;
        align-items: center;
      }
      .uiwaves-column-filter-chips {
        display: contents;
      }
      .uiwaves-column-filter-input {
        box-sizing: border-box;
        width: 100%;
        min-width: 40px;
        border: 1px solid #c7d6e3;
        border-radius: 5px;
        padding: 4px 6px;
        background: #fff;
        font: inherit;
      }
      .uiwaves-column-filter-chip {
        display: inline-flex;
        align-items: center;
        max-width: 100%;
        gap: 3px;
        padding: 2px 4px;
        border-radius: 4px;
        background: #d9f1f3;
        color: #17464b;
        font-size: 11px;
      }
      .uiwaves-column-filter-remove {
        border: 0;
        padding: 0 2px;
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
      .uiwaves-column-filter-suggestions {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        z-index: 20;
        display: none;
        max-height: 160px;
        overflow-y: auto;
        border: 1px solid #c7d6e3;
        background: #fff;
        box-shadow: 0 4px 12px rgba(23, 39, 54, 0.16);
      }
      .uiwaves-column-filter-suggestions.open { display: block; }
      .uiwaves-column-filter-option {
        display: block;
        width: 100%;
        border: 0;
        padding: 6px 8px;
        background: #fff;
        text-align: left;
        cursor: pointer;
      }
      .uiwaves-column-filter-option:hover { background: #eef8f9; }
      .uiwaves-column-resizer {
        position: absolute;
        top: 0;
        right: 0;
        width: 6px;
        height: 100%;
        cursor: col-resize;
        user-select: none;
      }
      .uiwaves-group-row .uiwaves-group-cell {
        font-weight: 600;
        background: #f2f7fb;
      }
      .uiwaves-frozen {
        position: sticky;
        left: 0;
        background: #fff;
        z-index: 2;
      }
      .uiwaves-col-header.uiwaves-frozen {
        z-index: 6;
      }
      .uiwaves-cards-container {
        display: grid;
        gap: 10px;
        margin-top: 12px;
      }
      .uiwaves-card {
        border: 1px solid #dbe7f2;
        border-radius: 10px;
        padding: 10px;
        background: #ffffff;
      }
      .uiwaves-card-line {
        display: flex;
        gap: 8px;
        margin-bottom: 4px;
      }
      .uiwaves-card-key {
        font-weight: 600;
      }
      .uiwaves-theme-light { background: #ffffff; color: #172736; }
      .uiwaves-theme-dark { background: #1f2530; color: #f2f6fb; }
      .uiwaves-theme-dark th, .uiwaves-theme-dark td { border-color: #2e3a48; }
      .uiwaves-theme-dark th { background: #1f2530; color: #f2f6fb; }
      .uiwaves-theme-blue { background: #f1f7ff; color: #0f3150; }
      .uiwaves-theme-green { background: #f1fbf4; color: #18462b; }
      .uiwaves-theme-corporate { background: #ffffff; color: #1f2f3f; font-family: "Segoe UI", sans-serif; }
      .uiwaves-theme-professional { background: #fcfcfc; color: #2a2a2a; }
      .uiwaves-theme-modern { background: #ffffff; color: #111827; border-radius: 10px; overflow: hidden; }
      .uiwaves-theme-minimal { background: #ffffff; color: #222; border-color: #eee; }
      .uiwaves-theme-glass { background: rgba(255,255,255,0.75); backdrop-filter: blur(8px); }
      .uiwaves-theme-neumorphism { background: #eef2f6; box-shadow: 8px 8px 18px #d6dce3, -8px -8px 18px #ffffff; }
      `
    );
  }
}
