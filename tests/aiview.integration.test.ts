import { describe, expect, it } from "vitest";
import { UIWaves } from "../src/core/UIWaves";

describe("AIView integration", () => {
  it("supports binding events after initialization", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead><tr><th>Status</th></tr></thead>
        <tbody><tr><td>Pending</td></tr></tbody>
      </table>
    `;

    const instance = UIWaves.init({
      target: "#paymentsTable",
      theme: "light",
      position: "bottom-right",
      enableQuickColumnActions: true,
      debug: true
    });
    const actions: string[] = [];
    const unsubscribe = instance.on("afterCommand", ({ action }) => actions.push(action));

    instance.prompt("Hide Status");
    expect(actions).toEqual(["hideColumn"]);

    unsubscribe();
    instance.prompt("Show Status");
    expect(actions).toEqual(["hideColumn"]);

    instance.destroy();
  });

  it("initializes and mutates table for a known prompt", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>Bank</th><th>Amount</th><th>Status</th></tr>
        </thead>
        <tbody>
          <tr><td>ICICI</td><td>12000</td><td>Failed</td></tr>
          <tr><td>HDFC</td><td>5000</td><td>Success</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Hide Status");

    const headers = Array.from(document.querySelectorAll("#paymentsTable thead .uiwaves-col-header")).map((th) =>
      (th.textContent ?? "").trim()
    );

    expect(headers).toEqual(["Bank", "Amount"]);

    view.destroy();
  });

  it("applies highlight color for matching rows", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>User Id</th><th>Completed</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>true</td></tr>
          <tr><td>2</td><td>false</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Highlight true rows with green color");

    const rows = Array.from(document.querySelectorAll("#paymentsTable tbody tr"));
    expect(rows[0].style.backgroundColor).toBe("rgb(221, 255, 221)");
    expect(rows[1].style.backgroundColor).toBe("");

    view.destroy();
  });

  it("applies dark theme from prompt", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>User Id</th><th>Completed</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>true</td></tr>
          <tr><td>2</td><td>false</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Change to dark mode");

    const table = document.querySelector("#paymentsTable") as HTMLTableElement;
    expect(table.classList.contains("uiwaves-theme-dark")).toBe(true);

    view.destroy();
  });

  it("applies show value color command with column and value", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>Title</th><th>Status</th></tr>
        </thead>
        <tbody>
          <tr><td>Task 1</td><td>Open</td></tr>
          <tr><td>Task 2</td><td>Done</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Show Title value 1 in red color");

    const cells = Array.from(document.querySelectorAll("#paymentsTable tbody tr td:first-child"));
    expect((cells[0] as HTMLTableCellElement).style.color).toBe("rgb(255, 221, 221)");
    expect((cells[1] as HTMLTableCellElement).style.color).toBe("");

    view.destroy();
  });

  it("changes table border color from prompt", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>Title</th></tr>
        </thead>
        <tbody>
          <tr><td>Task</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Change table border color to gray color");

    const headerCell = document.querySelector("#paymentsTable th") as HTMLTableCellElement;
    expect(headerCell.style.borderColor).toBe("gray");

    view.destroy();
  });

  it("applies column width, alignment, and tooltip commands", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead><tr><th>User Id</th><th>Status</th></tr></thead>
        <tbody><tr><td>1</td><td>Pending</td></tr></tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Set User Id width 20rem");
    view.prompt("Align User Id content to center");
    view.prompt("Add tooltip on User Id");

    const table = document.querySelector("#paymentsTable") as HTMLTableElement;
    const header = table.querySelector("th") as HTMLTableCellElement;
    const cell = table.querySelector("tbody td") as HTMLTableCellElement;
    const firstColumn = table.querySelector("col") as HTMLTableColElement;

    expect(firstColumn.style.width).toBe("20rem");
    expect(header.style.textAlign).toBe("center");
    expect(cell.style.textAlign).toBe("center");
    expect(cell.title).toBe("1");

    view.destroy();
  });

  it("resizes a column by dragging its header border", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead><tr><th>User Id</th><th>Status</th></tr></thead>
        <tbody><tr><td>1</td><td>Pending</td></tr></tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    const header = document.querySelector("#paymentsTable th") as HTMLTableCellElement;
    const resizer = header.querySelector(".uiwaves-column-resizer") as HTMLSpanElement;
    Object.defineProperty(header, "getBoundingClientRect", { value: () => ({ width: 100 }) });

    resizer.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: 100 }));
    document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 160 }));
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

    expect((document.querySelector("#paymentsTable col") as HTMLTableColElement).style.width).toBe("160px");
    view.destroy();
  });

  it("applies column background color command", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>Id</th><th>Title</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>Task 1</td></tr>
          <tr><td>2</td><td>Task 2</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Make Id background color to yellow color");

    const cells = Array.from(document.querySelectorAll("#paymentsTable tbody tr td:first-child"));
    expect((cells[0] as HTMLTableCellElement).style.backgroundColor).toBe("rgb(255, 244, 191)");
    expect((cells[1] as HTMLTableCellElement).style.backgroundColor).toBe("rgb(255, 244, 191)");

    view.destroy();
  });

  it("preserves add sign case in table values", () => {
    document.body.innerHTML = `
      <table id="paymentsTable">
        <thead>
          <tr><th>Name</th><th>Status</th></tr>
        </thead>
        <tbody>
          <tr><td>Alice</td><td>Active</td></tr>
          <tr><td>Bob</td><td>Inactive</td></tr>
        </tbody>
      </table>
    `;

    const view = UIWaves.init({ target: "#paymentsTable", debug: true });
    view.prompt("Add RsX before the Name");

    const cells = Array.from(document.querySelectorAll("#paymentsTable tbody tr td:first-child"));
    expect((cells[0] as HTMLTableCellElement).textContent).toBe("RsXAlice");
    expect((cells[1] as HTMLTableCellElement).textContent).toBe("RsXBob");

    view.destroy();
  });
});
