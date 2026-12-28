/* global UIWaves */
const INVOICES = [
  { id: "INV-1001", customer: { name: "Acme Corp" }, amount: 12400, due: "2026-11-02", status: "Overdue" },
  { id: "INV-1002", customer: { name: "Globex" }, amount: 3200, due: "2026-12-20", status: "Paid" },
  { id: "INV-1003", customer: { name: "Initech" }, amount: 18950, due: "2026-10-15", status: "Overdue" },
  { id: "INV-1004", customer: { name: "Umbrella" }, amount: 640, due: "2027-01-10", status: "Draft" },
  { id: "INV-1005", customer: { name: "Hooli" }, amount: 7600, due: "2026-12-01", status: "Paid" },
  { id: "INV-1006", customer: { name: "Stark Industries" }, amount: 25300, due: "2026-09-30", status: "Overdue" }
];

const ROLES = {
  viewer: {
    hint: "Sort, filter and search only. No export, no data loading, no themes.",
    permissions: { allowedCommands: ["sort", "filter", "search", "resetView", "showOverdue"], allowExport: false, allowDataLoading: false }
  },
  analyst: {
    hint: "Everything except removing columns. Data only from this site.",
    permissions: { blockedCommands: ["removeColumn"], allowedApiHosts: ["self"] }
  },
  admin: { hint: "Everything is allowed.", permissions: {} }
};

const STORAGE_KEY = "uiwaves-example-invoices-view";
const log = document.getElementById("log");
const write = (text, ok = true) => {
  const item = document.createElement("li");
  item.className = ok ? "ok" : "fail";
  item.textContent = text;
  log.prepend(item);
};

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
})();

const bot = UIWaves.init({
  target: "#invoices",
  injectStyles: false, // uiwaves.css is linked in <head>
  tableTheme: "corporate",
  data: INVOICES,
  columns: ["id", { key: "customer.name", label: "Customer" }, { key: "amount", type: "number" }, { key: "due", label: "Due Date" }, "status"],
  permissions: ROLES.analyst.permissions,
  ...(saved ? { state: saved } : {}),

  // a domain command: one undo step, listed first in the commands catalog
  commands: [
    {
      name: "showOverdue",
      match: ["show overdue {what}", "show overdue"],
      examples: ["Show overdue invoices"],
      run(ctx) {
        const shown = ctx.showRows((row) => row.values.Status === "Overdue");
        ctx.highlightRows((row) => Number(row.values.Amount) > 15000, "#fde68a");
        return `${shown} overdue ${ctx.params.what ?? "rows"}`;
      }
    }
  ],

  // a parser that runs before the built-in one; undefined falls back to it
  parser: (prompt) =>
    /^biggest( ones)? first$/i.test(prompt.trim())
      ? { action: "sort", rawPrompt: prompt, column: "Amount", direction: "descending" }
      : undefined
});

const run = (prompt) => {
  bot.prompt(prompt).forEach((result) =>
    write(result.success ? `✓ ${prompt} → ${result.action}${result.message ? ` (${result.message})` : ""}` : `✗ ${prompt}: ${result.error}`, result.success)
  );
};

bot.on("commandDenied", ({ action }) => write(`denied: ${action}`, false));
bot.on("stateChange", ({ reason }) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bot.getState()));
  document.getElementById("viewHint").textContent = `Autosaved after "${reason}".`;
});

// roles
const roleHint = document.getElementById("roleHint");
const setRole = (role) => {
  bot.setPermissions(ROLES[role].permissions);
  roleHint.textContent = ROLES[role].hint;
  document.querySelectorAll("#roles button").forEach((button) => button.classList.toggle("active", button.dataset.role === role));
  write(`role: ${role}`);
};
document.getElementById("roles").addEventListener("click", (event) => {
  const role = event.target.closest("button")?.dataset.role;
  if (role) setRole(role);
});
roleHint.textContent = ROLES.analyst.hint;

// saved views
let manual = null;
document.getElementById("saveView").addEventListener("click", () => {
  manual = bot.getState();
  write("view saved");
});
document.getElementById("loadView").addEventListener("click", () => {
  if (!manual) return write("no saved view yet", false);
  bot.setState(manual);
  write("view restored (undoable)");
});
document.getElementById("clearView").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  bot.setData(INVOICES);
  write("cleared saved view and reloaded data");
});

// try buttons
document.getElementById("tryButtons").addEventListener("click", (event) => {
  const prompt = event.target.closest("button")?.dataset.prompt;
  if (prompt) run(prompt);
});
document.getElementById("runIntent").addEventListener("click", () => {
  const result = bot.runIntent({ action: "filter", rawPrompt: "LLM: show paid", column: "Status", operator: "equals", value: "Paid" });
  write(result.success ? "✓ runIntent filter Status = Paid" : `✗ runIntent: ${result.error}`, result.success);
});
document.getElementById("undo").addEventListener("click", () => bot.undo());

if (saved) write("restored your last view from localStorage");
