import { describe, expect, it } from "vitest";
import { CommandRegistry } from "../src/core/CommandRegistry";
import { RegexParser } from "../src/parser/RegexParser";

function buildParser(): RegexParser {
  const registry = new CommandRegistry();
  registry.registerCommand({ verbs: ["remove", "delete"], action: "removeColumn" });
  registry.registerCommand({ verbs: ["hide"], action: "hideColumn" });
  registry.registerCommand({ verbs: ["show"], action: "showColumn" });
  registry.registerCommand({ verbs: ["change"], target: "mode", action: "applyTheme" });
  registry.registerCommand({ verbs: ["make"], target: "table", action: "applyTheme" });
  registry.registerCommand({ verbs: ["apply"], target: "theme", action: "applyTheme" });
  registry.registerCommand({ verbs: ["use", "set", "switch"], target: "theme", action: "applyTheme" });
  registry.registerCommand({ verbs: ["change"], target: "table border color", action: "changeTableBorderColor" });
  registry.registerCommand({ verbs: ["change"], target: "header color", action: "changeHeaderColor" });
  registry.registerCommand({ verbs: ["make"], target: "header text", action: "changeHeaderColor" });
  registry.registerCommand({ verbs: ["make"], target: "header background", action: "changeHeaderBackground" });
  registry.registerCommand({ verbs: ["make"], target: "background color", action: "colorColumnBackground" });
  registry.registerCommand({ verbs: ["make"], target: "value", action: "colorAnyValue" });
  registry.registerCommand({ verbs: ["make"], target: "color", action: "colorColumn" });
  registry.registerCommand({ verbs: ["show"], target: "value", action: "colorValue" });
  registry.registerCommand({ verbs: ["sort"], action: "sort" });
  registry.registerCommand({ verbs: ["group"], action: "group" });
  registry.registerCommand({ verbs: ["filter"], action: "filter" });
  registry.registerCommand({ verbs: ["highlight"], target: "less than", action: "highlightLessThan" });
  registry.registerCommand({ verbs: ["highlight"], action: "highlight" });
  registry.registerCommand({ verbs: ["add"], action: "addSign" });
  registry.registerCommand({ verbs: ["compare"], target: "records", action: "compareRecords" });
  registry.registerCommand({ verbs: ["rename"], action: "renameColumn" });
  registry.registerCommand({ verbs: ["set"], target: "width", action: "setColumnWidth" });
  registry.registerCommand({ verbs: ["align"], target: "content", action: "alignColumn" });
  registry.registerCommand({ verbs: ["add"], target: "tooltip", action: "tooltipColumn" });
  registry.registerCommand({ verbs: ["search"], action: "search" });
  registry.registerCommand({ verbs: ["reset", "clear"], action: "resetView" });
  registry.registerCommand({ verbs: ["freeze"], action: "freezeColumn" });
  return new RegexParser(registry);
}

describe("RegexParser", () => {
  const parser = buildParser();

  it("parses sort command", () => {
    const intent = parser.parse("Sort by Amount descending");
    expect(intent.action).toBe("sort");
    expect(intent.column).toBe("Amount");
    expect(intent.direction).toBe("descending");
  });

  it("parses delete synonym", () => {
    const intent = parser.parse("Delete Amount column");
    expect(intent.action).toBe("removeColumn");
    expect(intent.column).toBe("Amount");
  });

  it("parses filter operators", () => {
    const intent = parser.parse("Filter Amount greater than 10000");
    expect(intent.action).toBe("filter");
    expect(intent.operator).toBe("greaterThan");
    expect(intent.value).toBe(10000);
  });

  it("parses highlight with color", () => {
    const intent = parser.parse("Highlight true rows with green color");
    expect(intent.action).toBe("highlight");
    expect(intent.condition).toBe("True");
    expect(intent.highlightColor).toBe("green");
  });

  it("parses theme commands", () => {
    const dark = parser.parse("Change to dark mode");
    expect(dark.action).toBe("applyTheme");
    expect(dark.themePreset).toBe("dark");

    const corporate = parser.parse("Apply corporate theme");
    expect(corporate.action).toBe("applyTheme");
    expect(corporate.themePreset).toBe("corporate");

    // legacy color words map onto the new palette
    const blue = parser.parse("Make the table blue");
    expect(blue.action).toBe("applyTheme");
    expect(blue.themePreset).toBe("ocean");

    expect(parser.parse("Make the table green").themePreset).toBe("forest");
    expect(parser.parse("Apply professional theme").themePreset).toBe("corporate");
    expect(parser.parse("Apply high contrast theme").themePreset).toBe("high-contrast");
    expect(parser.parse("Switch to graphite theme").themePreset).toBe("graphite");
    expect(parser.parse("Apply aurora theme").themePreset).toBe("aurora");
  });

  it("does not mistake words containing theme names for themes", () => {
    // "highlight" contains "light"; it must stay a highlight command
    const intent = parser.parse("Highlight Failed rows with yellow color");
    expect(intent.action).toBe("highlight");
    expect(intent.themePreset).toBeUndefined();
  });

  it("rejects removed themes", () => {
    const glass = parser.parse("Apply glassmorphism theme");
    expect(glass.action).toBe("applyTheme");
    expect(glass.themePreset).toBeUndefined();
    expect(parser.parse("Apply neumorphism").action).toBe("unknown");
  });

  it("parses show value color command", () => {
    const intent = parser.parse("Show Title value 1 in red color");
    expect(intent.action).toBe("colorValue");
    expect(intent.column).toBe("Title");
    expect(intent.targetValue).toBe("1");
    expect(intent.highlightColor).toBe("red");
  });

  it("parses make value color command", () => {
    const intent = parser.parse("Make 1 values red color");
    expect(intent.action).toBe("colorAnyValue");
    expect(intent.targetValue).toBe("1");
    expect(intent.highlightColor).toBe("red");
  });

  it("parses add sign command", () => {
    const intent = parser.parse("Add $ before the Id");
    expect(intent.action).toBe("addSign");
    expect(intent.sign).toBe("$");
    expect(intent.signPosition).toBe("before");
    expect(intent.column).toBe("Id");
  });

  it("preserves add sign casing", () => {
    const intent = parser.parse("Add RsX before the Name");
    expect(intent.action).toBe("addSign");
    expect(intent.sign).toBe("RsX");
    expect(intent.signPosition).toBe("before");
    expect(intent.column).toBe("Name");
  });

  it("parses compare records command", () => {
    const intent = parser.parse("Compare these records - 1, 2, 3");
    expect(intent.action).toBe("compareRecords");
    expect(intent.compareValues).toEqual(["1", "2", "3"]);
  });

  it("parses highlight less than command", () => {
    const intent = parser.parse("Highlight User Id less than 5 with yellow color");
    expect(intent.action).toBe("highlightLessThan");
    expect(intent.column).toBe("User Id");
    expect(intent.threshold).toBe(5);
    expect(intent.highlightColor).toBe("yellow");
  });

  it("parses table border color command", () => {
    const intent = parser.parse("Change table border color to gray color");
    expect(intent.action).toBe("changeTableBorderColor");
    expect(intent.highlightColor).toBe("gray");
  });

  it("parses header text color command", () => {
    const intent = parser.parse("Make Header text color to blue color");
    expect(intent.action).toBe("changeHeaderColor");
    expect(intent.highlightColor).toBe("blue");
  });

  it("parses header background command", () => {
    const intent = parser.parse("Make header background red");
    expect(intent.action).toBe("changeHeaderBackground");
    expect(intent.highlightColor).toBe("red");
  });

  it("parses column color command", () => {
    const intent = parser.parse("Make Id yellow color");
    expect(intent.action).toBe("colorColumn");
    expect(intent.column).toBe("Id");
    expect(intent.highlightColor).toBe("yellow");
  });

  it("parses column background color command", () => {
    const intent = parser.parse("Make Id background color to yellow color");
    expect(intent.action).toBe("colorColumnBackground");
    expect(intent.column).toBe("Id");
    expect(intent.highlightColor).toBe("yellow");
  });

  it("preserves custom hexadecimal colors", () => {
    const intent = parser.parse("Make Id #12AbEf color");
    expect(intent.action).toBe("colorColumn");
    expect(intent.highlightColor).toBe("#12abef");
  });

  it("parses column presentation commands", () => {
    const width = parser.parse("Set User Id width 20rem");
    expect(width.action).toBe("setColumnWidth");
    expect(width.column).toBe("User Id");
    expect(width.width).toBe("20rem");

    const alignment = parser.parse("Align User Id content to center");
    expect(alignment.action).toBe("alignColumn");
    expect(alignment.column).toBe("User Id");
    expect(alignment.alignment).toBe("center");

    const tooltip = parser.parse("Add tooltip on User Id");
    expect(tooltip.action).toBe("tooltipColumn");
    expect(tooltip.column).toBe("User Id");
  });

  it("returns unknown for unsupported command", () => {
    const intent = parser.parse("do magic");
    expect(intent.action).toBe("unknown");
  });
});
