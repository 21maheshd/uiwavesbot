import { afterEach, describe, expect, it, vi } from "vitest";
import { UIWaves } from "../src/core/UIWaves";

const PAYMENTS = `
  <table id="paymentsTable">
    <thead><tr><th>Bank</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>ICICI</td><td>120000</td><td>Failed</td></tr>
      <tr><td>HDFC</td><td>45000</td><td>Success</td></tr>
      <tr><td>SBI</td><td>98000</td><td>Pending</td></tr>
    </tbody>
  </table>
`;

const headerNames = (selector = "table"): string[] =>
  Array.from(document.querySelectorAll(`${selector} thead tr:first-child .uiwaves-col-header`)).map(
    (th) => th.textContent?.trim() ?? ""
  );
const dataRows = (): HTMLTableRowElement[] =>
  Array.from(document.querySelectorAll<HTMLTableRowElement>("table tbody tr")).filter(
    (tr) => !tr.matches(".uiwaves-group-row, .uiwaves-empty-row")
  );
const root = (): HTMLElement => document.querySelector(".uiwaves-root") as HTMLElement;

let instance: UIWaves | undefined;
afterEach(() => {
  instance?.destroy();
  instance = undefined;
  document.body.innerHTML = "";
});

describe("initialization targets", () => {
  it("initializes on an empty <table> and shows an empty state", () => {
    document.body.innerHTML = `<table id="empty"></table>`;
    instance = UIWaves.init({ target: "#empty" });
    expect(document.querySelector(".uiwaves-empty")?.textContent).toContain("No data yet");
    expect(headerNames()).toEqual([]);
  });

  it("loads JSON into an empty table, and reset returns to the loaded data", async () => {
    document.body.innerHTML = `<table id="empty"></table>`;
    instance = UIWaves.init({ target: "#empty" });
    await instance.loadFromApi(
      JSON.stringify({ data: [{ name: "Ada", score: 90 }, { name: "Linus", score: 70 }, { name: "Grace", score: 95 }] })
    );
    expect(headerNames()).toEqual(["Name", "Score"]);

    instance.prompt("Filter Score greater than 80");
    expect(dataRows()).toHaveLength(2);

    instance.prompt("Reset table");
    expect(headerNames()).toEqual(["Name", "Score"]);
    expect(dataRows()).toHaveLength(3);
  });

  it("creates a table inside a container that has none", () => {
    document.body.innerHTML = `<div id="host"></div>`;
    instance = UIWaves.init({ target: "#host" });
    expect(document.querySelector("#host table.uiwaves-table")).not.toBeNull();
  });

  it("uses the first table inside a container, and accepts an element", () => {
    document.body.innerHTML = `<section id="host">${PAYMENTS}</section>`;
    instance = UIWaves.init({ target: document.getElementById("host") as HTMLElement });
    expect(headerNames()).toEqual(["Bank", "Amount", "Status"]);
  });

  it("throws a clear error when the selector matches nothing", () => {
    expect(() => UIWaves.init({ target: "#missing" })).toThrow(/#missing/);
  });
});

describe("destroy", () => {
  it("restores the original DOM and supports re-initialization (React StrictMode)", () => {
    document.body.innerHTML = `<div id="wrap">${PAYMENTS}</div>`;
    const original = document.getElementById("wrap")?.innerHTML;

    const first = UIWaves.init({ target: "#paymentsTable" });
    first.destroy();
    first.destroy(); // idempotent

    expect(document.querySelector(".uiwaves-root")).toBeNull();
    expect(document.querySelector(".uiwaves-assistant")).toBeNull();
    expect(document.querySelector(".uiwaves-details-panel")).toBeNull();
    expect(document.getElementById("wrap")?.innerHTML).toBe(original);

    instance = UIWaves.init({ target: "#paymentsTable" });
    expect(headerNames()).toEqual(["Bank", "Amount", "Status"]);
    expect(dataRows()).toHaveLength(3);
  });
});

describe("themes", () => {
  it("applies the initial tableTheme option and resets back to it", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", tableTheme: "ocean" });
    expect(root().classList.contains("uiwaves-theme-ocean")).toBe(true);

    instance.prompt("Change to dark mode");
    expect(root().classList.contains("uiwaves-theme-dark")).toBe(true);
    expect(root().classList.contains("uiwaves-theme-ocean")).toBe(false);

    instance.prompt("Reset table");
    expect(root().classList.contains("uiwaves-theme-ocean")).toBe(true);
  });

  it("undoes theme and header styling changes", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    instance.prompt("Apply forest theme");
    instance.prompt("Make header background red");
    expect((document.querySelector(".uiwaves-col-header") as HTMLElement).style.background).toContain("red");

    instance.undo();
    expect((document.querySelector(".uiwaves-col-header") as HTMLElement).style.background).toBe("");
    expect(instance.getTheme()).toBe("forest");

    instance.undo();
    expect(instance.getTheme()).toBe("light");
    expect(root().classList.contains("uiwaves-theme-light")).toBe(true);
  });

  it("exposes the theme list and setTheme", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    const names = instance.getThemes().map((theme) => theme.name);
    expect(names).toContain("aurora");
    expect(names).not.toContain("glassmorphism");
    expect(UIWaves.themes).toHaveLength(names.length);

    expect(instance.setTheme("aurora").success).toBe(true);
    expect(instance.getTheme()).toBe("aurora");

    const bad = instance.setTheme("neon" as never);
    expect(bad.success).toBe(false);
    expect(bad.error).toMatch(/Unknown theme/);
  });

  it("can opt out of UIWaves table styling", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", styleTable: false });
    expect(root().classList.contains("uiwaves-styled")).toBe(false);
    expect(root().className).not.toMatch(/uiwaves-theme-/);
  });
});

describe("prompt API", () => {
  it("returns a result per command", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    const results = instance.prompt("Sort by Amount descending; Do a barrel roll; Hide Nope");
    expect(results.map((r) => r.success)).toEqual([true, false, false]);
    expect(results[0].action).toBe("sort");
    expect(results[1].error).toBe("Unknown command.");
    expect(results[2].error).toBeTruthy();
  });

  it("routes user-typed input through the prompt handler", () => {
    document.body.innerHTML = PAYMENTS;
    const seen: string[] = [];
    instance = UIWaves.init({
      target: "#paymentsTable",
      onPrompt: (input, next) => {
        seen.push(input);
        if (input.startsWith("/")) {
          return; // handled by the app, not UIWaves
        }
        return next(input.replace("biggest first", "Sort by Amount descending"));
      }
    });

    const typeIntoAssistant = (text: string): void => {
      const input = document.querySelector(".uiwaves-command-section textarea") as HTMLTextAreaElement;
      input.value = text;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    };

    typeIntoAssistant("/help");
    typeIntoAssistant("biggest first");
    expect(seen).toEqual(["/help", "biggest first"]);
    expect(dataRows()[0].textContent).toContain("ICICI");
    expect(document.querySelector(".uiwaves-col-header.uiwaves-sorted")?.textContent).toContain("Amount");
  });

  it("reports async prompt handler failures as errors", async () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    const errors: string[] = [];
    instance.on("error", ({ message }) => errors.push(message));
    instance.setPromptHandler(async () => {
      throw new Error("backend down");
    });
    instance.focusPrompt("anything");
    const input = document.querySelector(".uiwaves-command-section textarea") as HTMLTextAreaElement;
    expect(input.value).toBe("anything");
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await vi.waitFor(() => expect(errors[0]).toMatch(/backend down/));
  });

  it("programmatic prompt() bypasses the handler", () => {
    document.body.innerHTML = PAYMENTS;
    const handler = vi.fn();
    instance = UIWaves.init({ target: "#paymentsTable", onPrompt: handler });
    instance.prompt("Hide Status");
    expect(handler).not.toHaveBeenCalled();
    expect(headerNames()).toEqual(["Bank", "Amount"]);
  });
});

describe("assistant controls", () => {
  it("shows and hides the commands catalog on either tab", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    const modal = document.querySelector(".uiwaves-modal-backdrop") as HTMLElement;

    instance.showCommands();
    expect(modal.classList.contains("open")).toBe(true);
    expect(modal.textContent).toContain("Sort by");
    expect(modal.querySelectorAll(".uiwaves-command-item").length).toBeGreaterThan(10);

    instance.showCommands("themes");
    expect(modal.textContent).toContain("Apply ocean theme");

    instance.hideCommands();
    expect(modal.classList.contains("open")).toBe(false);
    expect(instance.getCommands()).toContain("Reset table");
  });

  it("opens, closes and toggles the panel", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    expect(instance.isOpen()).toBe(false);
    instance.open();
    expect(instance.isOpen()).toBe(true);
    expect(instance.toggle()).toBe(false);
    instance.focusPrompt();
    expect(instance.isOpen()).toBe(true);
    instance.close();
    expect(document.querySelector(".uiwaves-panel")?.classList.contains("open")).toBe(false);
  });
});
