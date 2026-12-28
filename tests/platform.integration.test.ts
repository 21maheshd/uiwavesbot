import { afterEach, describe, expect, it, vi } from "vitest";
import { UIWaves, type UIWavesState } from "../src/core/UIWaves";
import { INTENT_ACTIONS } from "../src/models/Intent";
import { buildStyles } from "../src/styles";
import { compilePattern } from "../src/core/CustomCommands";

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

const ROWS = [
  { id: 1, customer: { name: "Ada" }, amount: 120, status: "Overdue" },
  { id: 2, customer: { name: "Linus" }, amount: 80, status: "Paid" },
  { id: 3, customer: { name: "Grace" }, amount: 300, status: "Overdue" }
];

const headerNames = (): string[] =>
  Array.from(document.querySelectorAll("table thead tr:first-child .uiwaves-col-header")).map(
    (th) => th.textContent?.trim() ?? ""
  );
const visibleCells = (column: number): string[] =>
  Array.from(document.querySelectorAll<HTMLTableRowElement>("table tbody tr"))
    .filter((tr) => !tr.matches(".uiwaves-group-row, .uiwaves-empty-row"))
    .map((tr) => tr.cells[column]?.textContent?.trim() ?? "");
const commandInput = (): HTMLTextAreaElement =>
  document.querySelector(".uiwaves-command-section textarea") as HTMLTextAreaElement;
const submit = (text: string): void => {
  const input = commandInput();
  input.value = text;
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
};
const catalogItems = (): string[] =>
  Array.from(document.querySelectorAll(".uiwaves-command-item")).map((li) => li.textContent ?? "");

let instance: UIWaves | undefined;
afterEach(() => {
  instance?.destroy();
  instance = undefined;
  document.body.innerHTML = "";
  document.getElementById("uiwaves-styles")?.remove();
});

describe("styles and CSP", () => {
  it("injects one <style> tag, with the nonce when given", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", nonce: "abc123" });
    const styles = document.querySelectorAll("style");
    expect(styles).toHaveLength(1);
    expect(styles[0].getAttribute("nonce")).toBe("abc123");
    expect(styles[0].textContent).toBe(buildStyles());
  });

  it("injects nothing with injectStyles: false (for apps that load uiwaves.css)", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", injectStyles: false });
    expect(document.querySelectorAll("style")).toHaveLength(0);
    expect(document.querySelector(".uiwaves-root")).not.toBeNull();
  });

  it("never sets style attributes with setAttribute (blocked by a strict CSP)", () => {
    document.body.innerHTML = `<table id="t" style="color: red"><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>`;
    const setAttribute = vi.spyOn(Element.prototype, "setAttribute");
    instance = UIWaves.init({ target: "#t" });
    instance.prompt("Sort by A descending; Make header background red");
    instance.destroy();
    instance = undefined;
    expect(setAttribute.mock.calls.filter(([name]) => name === "style")).toHaveLength(0);
    expect((document.getElementById("t") as HTMLTableElement).style.color).toBe("red");
    setAttribute.mockRestore();
  });
});

describe("setData / getData", () => {
  it("initializes from data with column definitions, including dot paths and labels", () => {
    document.body.innerHTML = `<div id="grid"></div>`;
    instance = UIWaves.init({
      target: "#grid",
      data: ROWS,
      columns: ["id", { key: "customer.name", label: "Customer" }, { key: "amount", type: "number" }, "status"]
    });
    expect(headerNames()).toEqual(["Id", "Customer", "Amount", "Status"]);
    expect(visibleCells(1)).toEqual(["Ada", "Linus", "Grace"]);
  });

  it("replaces data, resets to it, and getData returns what is shown", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", tableTheme: "ocean" });
    instance.setData(ROWS.map(({ id, amount, status }) => ({ id, amount, status })));
    expect(headerNames()).toEqual(["Id", "Amount", "Status"]);
    expect(instance.getTheme()).toBe("ocean");

    instance.prompt("Filter Status equals Overdue; Sort by Amount descending; Hide Id");
    expect(instance.getData()).toEqual([
      { Amount: "300", Status: "Overdue" },
      { Amount: "120", Status: "Overdue" }
    ]);
    expect(instance.getData({ includeHidden: true })).toHaveLength(3);

    instance.prompt("Reset table");
    expect(visibleCells(1)).toEqual(["120", "80", "300"]);
  });

  it("rejects data that isn't an array", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    expect(() => instance?.setData({} as never)).toThrow(/array/);
  });

  it("removes the table it created on destroy", () => {
    document.body.innerHTML = `<div id="grid"></div>`;
    const bot = UIWaves.init({ target: "#grid", data: ROWS });
    expect(document.querySelectorAll("#grid table")).toHaveLength(1);
    bot.destroy();
    expect(document.getElementById("grid")?.innerHTML).toBe("");
  });
});

describe("permissions", () => {
  it("blocks commands that aren't allowed, from the panel and from prompt()", () => {
    document.body.innerHTML = PAYMENTS;
    const denied = vi.fn();
    instance = UIWaves.init({ target: "#paymentsTable", permissions: { allowedCommands: ["sort", "filter"] } });
    instance.on("commandDenied", denied);

    expect(instance.prompt("Remove Bank")[0]).toMatchObject({ success: false, action: "removeColumn" });
    expect(headerNames()).toContain("Bank");
    expect(denied).toHaveBeenCalledWith(expect.objectContaining({ action: "removeColumn" }));

    submit("Hide Status");
    expect(headerNames()).toContain("Status");

    expect(instance.prompt("Sort by Amount descending")[0].success).toBe(true);
    expect(instance.isAllowed("sort")).toBe(true);
    expect(instance.isAllowed("applyTheme")).toBe(false);
    expect(instance.setTheme("dark").success).toBe(false);
  });

  it("blockedCommands wins over allowedCommands", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", permissions: { allowedCommands: ["sort"], blockedCommands: ["sort"] } });
    expect(instance.prompt("Sort by Amount")[0].success).toBe(false);
  });

  it("hides Export, Cards, the data box and the Themes tab, and filters the catalog", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({
      target: "#paymentsTable",
      permissions: { allowExport: false, allowCardsView: false, allowDataLoading: false, blockedCommands: ["applyTheme", "removeColumn"] }
    });
    const hidden = (selector: string): boolean => (document.querySelector(selector) as HTMLElement).hidden;
    expect(hidden(".uiwaves-export-wrap")).toBe(true);
    expect(hidden(".uiwaves-toggle-cards")).toBe(true);
    expect(hidden(".uiwaves-api-section")).toBe(true);

    instance.showCommands();
    const items = catalogItems();
    expect(items.some((item) => item.startsWith("Sort by"))).toBe(true);
    expect(items.some((item) => item.startsWith("Remove "))).toBe(false);

    instance.setPermissions({});
    expect(hidden(".uiwaves-export-wrap")).toBe(false);
    expect(hidden(".uiwaves-api-section")).toBe(false);
    instance.showCommands();
    expect(catalogItems().some((item) => item.startsWith("Remove "))).toBe(true);
  });

  it("only fetches from allowed hosts", async () => {
    document.body.innerHTML = PAYMENTS;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([{ a: 1 }]), { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const errors: string[] = [];
    instance = UIWaves.init({ target: "#paymentsTable", permissions: { allowedApiHosts: ["*.example.com", "self"] } });
    instance.on("error", ({ message }) => errors.push(message));

    await instance.loadFromApi("https://evil.test/data.json");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errors[errors.length - 1]).toContain("evil.test isn't allowed");

    await instance.loadFromApi("https://api.example.com/rows");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(headerNames()).toEqual(["A"]);

    await instance.loadFromApi("/same-origin.json");
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    await instance.loadFromApi("ftp://example.com/file");
    expect(errors[errors.length - 1]).toContain("Only http and https");
    fetchSpy.mockRestore();
  });
});

describe("getState / setState", () => {
  it("round-trips a view through JSON and restores it as one undo step", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    instance.prompt("Sort by Amount descending; Apply dark theme; Hide Status");
    const saved = JSON.parse(JSON.stringify(instance.getState())) as UIWavesState;

    instance.prompt("Reset table");
    expect(headerNames()).toContain("Status");

    instance.setState(saved);
    expect(visibleCells(1)).toEqual(["120000", "98000", "45000"]);
    expect(headerNames()).not.toContain("Status");
    expect(instance.getTheme()).toBe("dark");

    instance.undo();
    expect(headerNames()).toContain("Status");
    expect(instance.getTheme()).toBe("light");
  });

  it("restores a saved view at init as the reset baseline", () => {
    document.body.innerHTML = PAYMENTS;
    const first = UIWaves.init({ target: "#paymentsTable" });
    first.prompt("Filter Status equals Failed");
    const saved = first.getState();
    first.destroy();

    instance = UIWaves.init({ target: "#paymentsTable", state: saved });
    expect(visibleCells(0)).toEqual(["ICICI"]);
    instance.prompt("Sort by Amount; Reset table");
    expect(visibleCells(0)).toEqual(["ICICI"]);
  });

  it("rejects invalid state", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    expect(() => instance?.setState({ version: 2 } as never)).toThrow(/version/);
    expect(() => instance?.setState({ version: 1, table: { columns: [], rows: [{}] } } as never)).toThrow(/row 0/);
  });

  it("emits stateChange for commands, undo and new data", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    const reasons: string[] = [];
    instance.on("stateChange", ({ reason }) => reasons.push(reason));
    instance.prompt("Sort by Amount");
    instance.undo();
    instance.setData([{ a: 1 }]);
    expect(reasons).toEqual(["sort", "undo", "data"]);
  });
});

describe("custom commands", () => {
  it("compiles string patterns into anchored, case-insensitive matches", () => {
    const pattern = compilePattern("show {status} invoices");
    expect("Show Overdue invoices.".match(pattern)?.groups?.status).toBe("Overdue");
    expect(pattern.test("please show overdue invoices now")).toBe(false);
  });

  it("matches before built-ins, runs as one undo step, and shows in the catalog", () => {
    document.body.innerHTML = `<div id="grid"></div>`;
    instance = UIWaves.init({
      target: "#grid",
      data: ROWS.map(({ id, amount, status }) => ({ id, amount, status })),
      commands: [
        {
          name: "showStatus",
          match: "show {status} invoices",
          examples: ["Show overdue invoices"],
          run: (ctx) => {
            const shown = ctx.showRows((row) => row.values.Status.toLowerCase() === ctx.params.status.toLowerCase());
            ctx.run("Sort by Amount descending");
            return `${shown} invoice(s)`;
          }
        }
      ]
    });

    const [result] = instance.prompt("Show overdue invoices");
    expect(result).toMatchObject({ success: true, action: "showStatus", message: "2 invoice(s)" });
    expect(visibleCells(1)).toEqual(["300", "120"]);

    instance.undo();
    expect(visibleCells(1)).toEqual(["120", "80", "300"]);

    instance.showCommands();
    expect(catalogItems()[0]).toContain("Show overdue invoices");
  });

  it("rolls back a command that throws", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    instance.registerCommand({
      name: "broken",
      match: /^break it$/i,
      run: (ctx) => {
        ctx.setValue(ctx.rows[0], "Bank", "CHANGED");
        throw new Error("Nope");
      }
    });
    const [result] = instance.prompt("break it");
    expect(result).toMatchObject({ success: false, action: "broken", error: "Nope" });
    expect(visibleCells(0)[0]).toBe("ICICI");
  });

  it("can be allowed or blocked by name, and unregistered", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", permissions: { blockedCommands: ["flag"] } });
    instance.registerCommand({ name: "flag", match: "flag failed", run: (ctx) => void ctx.highlightRows((r) => r.values.Status === "Failed") });
    expect(instance.prompt("flag failed")[0].success).toBe(false);
    instance.setPermissions({});
    expect(instance.prompt("flag failed")[0].success).toBe(true);
    expect(document.querySelectorAll("tr.uiwaves-row-highlight, tr[class*='highlight']").length).toBeGreaterThan(0);
    expect(instance.unregisterCommand("flag")).toBe(true);
    expect(instance.prompt("flag failed")[0].success).toBe(false);
  });

  it("rejects async run functions and rolls back", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable" });
    instance.registerCommand({ name: "later", match: "later", run: (async () => undefined) as never });
    expect(instance.prompt("later")[0].error).toContain("synchronously");
  });
});

describe("pluggable parser and runIntent", () => {
  it("uses the plugged-in parser first and falls back to the built-in one", () => {
    document.body.innerHTML = PAYMENTS;
    const parser = vi.fn((prompt: string, ctx: { columns: string[] }) =>
      /^biggest first$/i.test(prompt) ? { action: "sort" as const, rawPrompt: prompt, column: ctx.columns[1], direction: "descending" as const } : undefined
    );
    instance = UIWaves.init({ target: "#paymentsTable", parser });

    expect(instance.prompt("biggest first")[0]).toMatchObject({ success: true, action: "sort" });
    expect(visibleCells(1)).toEqual(["120000", "98000", "45000"]);
    expect(instance.prompt("Sort by Bank")[0].success).toBe(true);
    expect(visibleCells(0)).toEqual(["HDFC", "ICICI", "SBI"]);
    expect(parser).toHaveBeenCalledWith("biggest first", expect.objectContaining({ columns: ["Bank", "Amount", "Status"] }));
  });

  it("falls back when the parser returns an unknown action or throws", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", parser: { parse: () => ({ action: "dance" as never, rawPrompt: "" }) } });
    expect(instance.prompt("Sort by Bank")[0].success).toBe(true);

    instance.setParser(() => {
      throw new Error("model offline");
    });
    expect(instance.prompt("Sort by Bank")[0].error).toContain("model offline");
  });

  it("runs intents built elsewhere (e.g. by an LLM), validated and permission-checked", () => {
    document.body.innerHTML = PAYMENTS;
    instance = UIWaves.init({ target: "#paymentsTable", permissions: { blockedCommands: ["removeColumn"] } });
    expect(instance.runIntent({ action: "filter", rawPrompt: "", column: "Status", operator: "equals", value: "Pending" }).success).toBe(true);
    expect(visibleCells(0)).toEqual(["SBI"]);
    expect(instance.runIntent({ action: "sort", rawPrompt: "", column: "Nope" }).error).toContain("does not exist");
    expect(instance.runIntent({ action: "removeColumn", rawPrompt: "", column: "Bank" }).success).toBe(false);
    expect(instance.runIntent({ action: "launch" as never, rawPrompt: "" }).error).toContain("Unknown action");
    expect(instance.parse("Sort by Amount descending")).toMatchObject({ action: "sort", direction: "descending" });
    expect(INTENT_ACTIONS).toContain("sort");
  });
});
