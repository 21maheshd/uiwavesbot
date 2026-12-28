import type { Intent } from "../models/Intent";
import type { TableModel } from "../models/TableModel";

export class Validator {
  public static validateIntent(intent: Intent, table: TableModel): string[] {
    const errors: string[] = [];

    if (intent.action === "unknown") {
      errors.push("Unknown command. Try a command like 'Sort by Amount descending'.");
      return errors;
    }

    if (
      [
        "removeColumn",
        "hideColumn",
        "showColumn",
        "sort",
        "group",
        "renameColumn",
        "filter",
        "highlightLessThan",
        "addSign",
        "colorValue",
        "colorColumn",
        "colorColumnBackground"
      ].includes(
        intent.action
      ) &&
      intent.column
    ) {
      const column = table.getColumnByName(intent.column);
      if (!column) {
        errors.push(`Column '${intent.column}' does not exist.`);
      }
    }

    if (intent.action === "sort" && intent.direction) {
      if (!["ascending", "descending"].includes(intent.direction)) {
        errors.push("Sort direction must be ascending or descending.");
      }
    }

    if (intent.action === "filter") {
      if (!intent.operator) {
        errors.push("Filter operator missing.");
      }
      if (intent.value === undefined) {
        errors.push("Filter value missing.");
      }
    }

    if (intent.action === "renameColumn") {
      if (!intent.newName) {
        errors.push("Rename requires a new column name.");
      }
    }

    if (intent.action === "highlightLessThan" && intent.threshold === undefined) {
      errors.push("Highlight less than requires a numeric threshold.");
    }

    if (intent.action === "addSign") {
      if (!intent.sign) {
        errors.push("Add sign requires a sign value.");
      }
      if (!intent.signPosition) {
        errors.push("Add sign requires position before or after.");
      }
    }

    if (intent.action === "colorValue") {
      if (!intent.targetValue) {
        errors.push("Show value color command requires a target value.");
      }
      if (!intent.highlightColor) {
        errors.push("Show value color command requires a color.");
      }
    }

    if (intent.action === "colorAnyValue") {
      if (!intent.targetValue) {
        errors.push("Make value color command requires a target value.");
      }
      if (!intent.highlightColor) {
        errors.push("Make value color command requires a color.");
      }
    }

    if (intent.action === "changeHeaderColor" && !intent.highlightColor) {
      errors.push("Change header color command requires a color.");
    }

    if (intent.action === "changeHeaderBackground" && !intent.highlightColor) {
      errors.push("Change header background command requires a color.");
    }

    if (intent.action === "changeTableBorderColor" && !intent.highlightColor) {
      errors.push("Change table border color command requires a color.");
    }

    if (intent.action === "colorColumn") {
      if (!intent.column) {
        errors.push("Make column color command requires a column name.");
      }
      if (!intent.highlightColor) {
        errors.push("Make column color command requires a color.");
      }
    }

    if (intent.action === "colorColumnBackground") {
      if (!intent.column) {
        errors.push("Make column background command requires a column name.");
      }
      if (!intent.highlightColor) {
        errors.push("Make column background command requires a color.");
      }
    }

    if (intent.action === "applyTheme" && !intent.themePreset) {
      errors.push("Theme not recognized. Try 'Apply ocean theme' or 'Change to dark mode'.");
    }

    if (intent.action === "compareRecords") {
      if (!intent.compareValues || intent.compareValues.length < 2) {
        errors.push("Compare command requires at least two records separated by commas.");
      }
    }

    return errors;
  }
}
