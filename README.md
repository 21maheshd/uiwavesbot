<div align="center">

# UIWaves

**Give every data table a chatbot.**

UIWaves is an open-source JavaScript SDK that lets anyone sort, filter, group, style, compare and export
tabular data in plain English, right inside your existing app.
No AI API keys. No backend. One line of code.

[![npm version](https://img.shields.io/npm/v/uiwavesbot.svg?color=2563eb)](https://www.npmjs.com/package/uiwavesbot)
[![license: MIT](https://img.shields.io/badge/license-MIT-14b8c4.svg)](https://github.com/21maheshd/uiwavesbot/blob/main/LICENSE)
[![types: TypeScript](https://img.shields.io/badge/types-TypeScript-7657f5.svg)](https://www.npmjs.com/package/uiwavesbot)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-0a1324.svg)](https://www.npmjs.com/package/uiwavesbot)

**[▶ Try the live demo](https://uiwaves.com/#try)** ·
**[JSON Playground](https://uiwaves.com/demo.html)** ·
[Website](https://uiwaves.com) ·
[Docs](https://uiwaves.com/getting-started.html) ·
[Watch the video](https://www.youtube.com/watch?v=Pxtkt-ioMcg) ·
[GitHub](https://github.com/21maheshd/uiwavesbot)

</div>

```bash
npm install uiwavesbot
```

```js
import { UIWaves } from "uiwavesbot";
UIWaves.init({ target: "#paymentsTable" });   // that's it: your table now has an assistant
```

## Try it live, no install needed

- **[Live table on uiwaves.com](https://uiwaves.com/#try)**: click a command such as *"Sort by Amount descending"* or
  *"Highlight Failed rows with yellow color"*, or open UWBot and type your own. Double-click a row for its details.
- **[JSON Playground](https://uiwaves.com/demo.html)**: paste JSON, upload a `.json` file or enter an API URL, and get a
  readable table you can chat with. No code, no sign-up. It's handy for anyone who just wants to read JSON.
- **[2-minute video](https://www.youtube.com/watch?v=Pxtkt-ioMcg)**: loading data, natural-language sort/filter/group,
  cards view, row details, comparisons and export.
- **[JSFiddle](https://jsfiddle.net/jtf9ky2b/)**: edit a working example in your browser.

| 0 | 30+ | 11 | 1 line |
| :---: | :---: | :---: | :---: |
| AI API keys or servers required | natural-language commands | built-in table themes | to add it to an existing table |

## What's new in 1.0

The first stable release, built for teams shipping UIWaves in production. See the [CHANGELOG](CHANGELOG.md) for details.

| Feature | What it gives you |
| --- | --- |
| **[React component & hook](#react)** | `<UIWavesTable data={rows} />` from `uiwavesbot/react`. Props update in place, `ref` gives you the instance, StrictMode safe. |
| **[Angular component](#angular)** | Standalone `<uiwaves-table [data]="rows">` from `uiwavesbot/angular`, with `ready`, `stateChange` and `errorMessage` outputs. Zoneless and SSR safe. |
| **[Data API](#working-with-data)** | `setData(rows, { columns })` and `getData()`. Columns take labels, types and nested keys like `customer.name`. |
| **[Permissions](#permissions)** | Allow or block commands per role, hide Export or data loading, and limit which API hosts data can come from. |
| **[Saved views](#saved-views)** | `getState()` / `setState()` plus a `stateChange` event: save each user's view and restore it later. |
| **[Custom commands](#custom-commands)** | `registerCommand({ match: "show overdue {what}", run })` adds your own commands. Each undoes as one step. |
| **[Your own parser or an LLM](#your-own-parser-or-an-llm)** | Plug in a parser, or run intents from your model with `runIntent()`. Validated and permission-checked. |
| **[Strict CSP support](#security-and-content-security-policy)** | A `nonce` option, or load `uiwavesbot/uiwaves.css` with `injectStyles: false`. |
| **Smaller, auditable build** | No obfuscation: 119 KB / 28 KB gzipped (was 232 KB / 54 KB), with source maps. MIT licensed. |
| **[11 new themes](#themes)** | light, dark, graphite, corporate, ocean, forest, sunset, rose, aurora, minimal, high-contrast. |

## Features

**For your users**

- **Natural-language commands**: "hide", "sort by", "group by", "rename", "highlight" and more, with synonyms.
  Chain them with `;` to run several at once.
- **API & JSON to table**: paste raw JSON or call any REST endpoint (GET, POST, PUT, PATCH, DELETE, with headers).
  Arrays under `data`, `items` or `results` are found automatically and column types are inferred.
- **Excel-style column tools**: click-to-sort headers, resizable columns, sticky headers and per-column filters
  with value suggestions, added to your plain HTML table automatically.
- **Cards, details & compare**: flip the grid into cards, double-click a row for a details panel, or say
  "compare these records" to see them side by side.
- **Themes & styling by prompt**: 11 themes (light, dark, graphite, corporate, ocean, forest, sunset, rose, aurora,
  minimal, high-contrast), plus header, border, column and value colors, all by asking.
- **Export to PDF & Excel**: exports exactly what the user is looking at, filtered, sorted and styled.
- **Undo, redo & reset**: every change can be undone, so users can experiment freely.

**For your team**

- **Private by design**: a deterministic, rule-based engine runs entirely in the browser. No per-token cost, and
  your data never leaves the page.
- **React & Angular components**: `uiwavesbot/react` and `uiwavesbot/angular`, plus plain JS for Vue, server-rendered
  pages or a static HTML file.
- **Data-driven**: pass rows with `setData()`, or point it at any existing `<table>`, even an empty one.
- **Permissions**: allow or block commands per role, hide export or data loading, and restrict API hosts.
- **Saved views**: `getState()` / `setState()` and a `stateChange` event for autosave.
- **Extensible**: register your own commands ("show overdue invoices"), or plug in your own parser, including an LLM.
- **Intent validation**: every prompt is checked against real columns and values before anything changes.
  Unknown commands are rejected safely.
- **Event bus**: `beforeCommand`, `afterCommand`, `stateChange`, `commandDenied`, `error` and more, for analytics and auditing.
- **Security-review friendly**: works under a strict Content-Security-Policy (nonce or a plain `uiwaves.css`), no `eval`,
  readable code with source maps, zero runtime dependencies, MIT licensed.

## Built for everyone who touches data

| Developers | Product & business owners | Everyday users |
| --- | --- | --- |
| Ship grid features you never had to write: sort, filter, group, export and theming for every screen, from one `init()` call. Typed API, events and undo/redo built in. | Self-serve data and fewer feature requests. No AI usage bills or third-party data sharing. A consistent, branded experience, with roles and permissions. | Make sense of JSON without code. Paste an API response or upload a file in the [Playground](https://uiwaves.com/demo.html) and ask in plain English: "show only failed". |

## What users can type

The assistant's commands catalog adapts these to the columns of your table.

| Area | Examples |
| --- | --- |
| Columns | `Hide Status` · `Show Status` · `Remove Region column` · `Rename Amount to Total` · `Freeze first column` |
| Sort, filter & search | `Sort by Amount descending` · `Filter Amount greater than 10000` · `Filter Status not equals Success` · `Group by Status` · `Search ICICI` |
| Highlight & color | `Highlight Failed rows with yellow color` · `Highlight Amount less than 50000 with red color` · `Show Status value Failed in red color` · `Change table border color to gray` |
| Formatting | `Add $ before the Amount` · `Align Amount content to right` · `Set Bank width 20rem` · `Add tooltip on Status` · `Make Header text color to blue` |
| Themes | `Change to dark mode` · `Apply corporate theme` · `Apply aurora theme` · `Make the table green` |
| Insights & data | `Compare these records - TX-1001, TX-1003` · `Sort by Date ascending; Hide Region` · paste raw JSON or an API URL · `Reset table` |

## How it works

```
Prompt  ──▶  Parse  ──▶  Validate  ──▶  Execute  ──▶  Render
"Filter      synonyms →   columns,      undoable       one DOM layer;
Amount >     typed        operators,    command on     events notify
10000"       intent       values        the model      your app
```

Deterministic by default, so every prompt gives the same, predictable result. Ready for an LLM when you are:
custom commands and a pluggable parser sit in front of the built-in one (see below).

## FAQ

**Is UIWaves really free and open source?**
Yes, MIT licensed. Use it in personal and commercial projects. Contributions are welcome on
[GitHub](https://github.com/21maheshd/uiwavesbot).

**Does it send my data to an AI service?**
No. The built-in parser runs entirely in the browser. There are no API keys and no network calls for commands, and no
data leaves the page unless you load it from your own API.

**Do I need to rewrite my table or use a specific grid component?**
No. Point it at any HTML `<table>` (with rows, or empty) or a container, or pass rows with `setData()`. Render your page
however you like, then call `UIWaves.init`, or use the React or Angular component.

**What happens when a user types something it doesn't understand?**
Every prompt is validated first. Unknown commands or missing columns are rejected with a friendly message and the table is
left untouched. Your app is notified through the `unknownCommand` and `error` events.

**Can I use it just to view JSON nicely?**
Yes. The [Playground](https://uiwaves.com/demo.html) lets anyone paste JSON, upload a file or fetch a URL and explore it as a
table with chat-style commands, with no install.

**Can I use an LLM?**
Yes. Plug in your own parser, or call your model from `onPrompt` and run the intent it returns with `runIntent()`. It's
validated and permission-checked like any other command. See [Your own parser](#your-own-parser-or-an-llm).

## Install

```bash
npm install uiwavesbot
```

## Usage

### Plain JavaScript / TypeScript

```ts
import { UIWaves } from "uiwavesbot";

const bot = UIWaves.init({ target: "#paymentsTable", tableTheme: "ocean" });
bot.prompt("Sort by Amount descending");
```

### React

```tsx
import { UIWavesTable } from "uiwavesbot/react";

export function Payments({ rows }) {
  return (
    <UIWavesTable
      data={rows}                                   // a new array replaces the data
      columns={["id", { key: "customer.name", label: "Customer" }, "amount", "status"]}
      tableTheme="ocean"
      permissions={{ blockedCommands: ["removeColumn"] }}
      onStateChange={(state) => localStorage.setItem("payments-view", JSON.stringify(state))}
      onReady={(bot) => bot.open()}
    />
  );
}
```

`UIWavesTable` renders an empty container that UIWaves owns, so React never re-renders over it.
Pass a `ref` to get the instance. Props apply in place; changing `theme`, `position`, `styleTable`,
`injectStyles` or `nonce` re-creates the instance. It works under StrictMode.

Prefer your own markup? `useUIWaves(options)` returns `{ ref, bot }`. Attach `ref` to any element.

### Angular

```ts
import { Component } from "@angular/core";
import { UIWavesTableComponent, type UIWavesStateChange } from "uiwavesbot/angular";

@Component({
  selector: "app-payments",
  standalone: true,
  imports: [UIWavesTableComponent],
  template: `
    <uiwaves-table
      [data]="rows"
      tableTheme="ocean"
      [permissions]="{ allowExport: false }"
      (stateChange)="save($event)"
      (ready)="bot = $event">
    </uiwaves-table>`
})
export class PaymentsComponent {
  rows = [{ bank: "ICICI", amount: 120000, status: "Failed" }];
  bot?: import("uiwavesbot").UIWaves;
  save({ state }: UIWavesStateChange) { localStorage.setItem("view", JSON.stringify(state)); }
}
```

The component is standalone and works with zoneless apps. It runs UIWaves outside the Angular zone
and does nothing during server-side rendering. Inputs: `data`, `columns`, `initialState`, `tableTheme`,
`permissions`, `commands`, `parser`, `promptHandler`, `theme`, `position`, `styleTable`, `injectStyles`,
`nonce`, `debug`. Outputs: `ready`, `stateChange`, `errorMessage`. Angular 17 or later.

### Browser script

```html
<script src="https://cdn.jsdelivr.net/npm/uiwavesbot@1.0.0/dist/uiwaves.min.js"></script>
<script>
  const bot = window.UIWaves.init({ target: "#paymentsTable", tableTheme: "ocean" });
  bot.on("afterCommand", ({ action, prompt }) => console.log(action, prompt));
</script>
```

## Initialization targets

`target` accepts a CSS selector or an element:

- a `<table>` with rows: columns and types are scanned from it
- an **empty** `<table>`: starts with an empty state until data arrives
- a container (e.g. a `<div>`): the first `<table>` inside it is used, or one is created (and removed again on `destroy()`)

## Working with data

```js
const bot = UIWaves.init({
  target: "#grid",
  data: rows,                                       // or call bot.setData(rows) later
  columns: ["id", { key: "customer.name", label: "Customer" }, { key: "amount", type: "number" }]
});

bot.setData(nextRows);              // replaces the rows; "Reset table" returns here; the theme is kept
bot.getData();                      // rows as shown now (filtered, sorted), keyed by column name
bot.getData({ includeHidden: true });
await bot.loadFromApi("https://api.example.com/users");   // or a raw JSON string
```

Columns may be plain keys or `{ key, label, type }`, and keys may be dot paths (`customer.name`).
Without `columns`, every key found in the rows becomes a column.

## Permissions

```js
const bot = UIWaves.init({
  target: "#grid",
  permissions: {
    allowedCommands: ["sort", "filter", "search", "group", "showOverdue"], // built-in or custom names
    blockedCommands: ["removeColumn"],
    allowExport: false,           // hides the Export menu
    allowDataLoading: false,      // hides the "API URL or raw JSON" box
    allowCardsView: true,
    allowedApiHosts: ["self", "api.example.com", "*.internal.example.com"]
  }
});

bot.setPermissions({ ... });      // e.g. after a role change
bot.isAllowed("sort");            // true / false
bot.on("commandDenied", ({ action, reason }) => audit(action, reason));
```

Permissions apply to every command, whether a user types it or your code calls `prompt()` or
`runIntent()`. Blocked commands also disappear from the commands catalog. Action names are listed in
`INTENT_ACTIONS`. `loadFromApi` only fetches `http(s)` URLs, and only from `allowedApiHosts` when set.

## Saved views

```js
const saved = JSON.parse(localStorage.getItem("view") ?? "null");
const bot = UIWaves.init({ target: "#grid", data: rows, ...(saved && { state: saved }) });

bot.on("stateChange", () => localStorage.setItem("view", JSON.stringify(bot.getState())));

bot.setState(saved);                          // undoable
bot.setState(saved, { asBaseline: true });    // also what "Reset table" returns to
```

`stateChange` fires after commands, undo, redo, new data, `setState`, cards view, and when users filter
or resize columns in the table. The state is plain JSON (`{ version: 1, table, cardsView }`) and holds
the data too. Save it per user and per table.

## Custom commands

```js
bot.registerCommand({
  name: "showOverdue",
  match: "show overdue {what}",            // or a RegExp, or an array of either
  examples: ["Show overdue invoices"],     // listed first in the commands catalog
  run(ctx) {
    const shown = ctx.showRows((row) => row.values.Status === "Overdue");
    ctx.run("Sort by Due Date ascending"); // built-in commands join the same undo step
    return `${shown} overdue ${ctx.params.what}`;
  }
});
```

String patterns match the whole prompt, ignore case and capture `{name}` into `ctx.params`.
Custom commands are matched before built-in ones, and each one undoes as a single step. If `run` throws,
the table rolls back and the message is shown. The context gives you `columns`, `rows` (with `values`
keyed by column name), `getValue`, `setValue`, `showRows`, `highlightRows`, `clearHighlights` and `run`.
`run` must be synchronous; for async work use `onPrompt`. You can also pass `commands: [...]` to `init`,
and remove a command with `unregisterCommand(name)`.

## Your own parser (or an LLM)

A parser runs before the built-in one. Return an intent to run it, or `undefined` to fall back:

```js
const bot = UIWaves.init({
  target: "#grid",
  parser: (prompt, { columns, parseBuiltIn }) =>
    /^biggest first$/i.test(prompt)
      ? { action: "sort", rawPrompt: prompt, column: "Amount", direction: "descending" }
      : undefined
});
```

Parsers are synchronous. To use an LLM, call it from `onPrompt` and run what it returns. Intents are
validated and permission-checked like typed commands:

```js
const bot = UIWaves.init({
  target: "#grid",
  onPrompt: async (input, next) => {
    if (next().every((result) => result.success)) return;     // the built-in parser understood it
    const columns = Object.keys(bot.getData()[0] ?? {});
    const intent = await myLLM.toIntent(input, { actions: INTENT_ACTIONS, columns }); // your code

    if (intent) bot.runIntent(intent);
  }
});

bot.parse("Sort by Amount descending");  // → { action: "sort", column: "Amount", direction: "descending", rawPrompt: "…" }
```

## Security and Content-Security-Policy

UIWaves never uses `eval`, `new Function` or inline event handlers, and it sets inline styles only through
the CSSOM, which CSP allows. It needs one stylesheet, provided in either of two ways:

```js
// 1. keep the injected <style> tag, with your CSP nonce: style-src 'self' 'nonce-r4nd0m'
UIWaves.init({ target: "#grid", nonce: "r4nd0m" });

// 2. or load the file yourself: style-src 'self'
import "uiwavesbot/uiwaves.css";          // or <link rel="stylesheet" href=".../dist/uiwaves.css">
UIWaves.init({ target: "#grid", injectStyles: false });
```

The published code is readable (minified, not obfuscated) and ships with source maps.
`getStyles()` returns the stylesheet as text, e.g. for server-side rendering.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `target` | `string \| HTMLElement` | required | Table, empty table or container (see above) |
| `data` / `columns` | `object[]` / `ColumnDefinition[]` | none | Rows to show instead of the markup |
| `state` | `UIWavesState` | none | A saved view to start from (becomes the reset baseline) |
| `permissions` | `UIWavesPermissions` | all allowed | See Permissions |
| `commands` | `CustomCommand[]` | none | See Custom commands |
| `parser` | `PromptParserPlugin` | none | See Your own parser |
| `tableTheme` | `ThemeName` | `"light"` | Initial table theme (see Themes) |
| `theme` | `"light" \| "dark" \| "auto"` | `"light"` | Assistant panel color scheme |
| `styleTable` | `boolean` | `true` | `false` keeps your own table CSS (themes are then disabled) |
| `injectStyles` | `boolean` | `true` | `false` when you load `uiwaves.css` yourself |
| `nonce` | `string` | none | CSP nonce for the injected `<style>` tag |
| `position` | `"bottom-right" \| "bottom-left"` | `"bottom-right"` | Initial assistant position |
| `onPrompt` | `PromptHandler` | none | Intercept prompts users type (see below) |
| `debug` | `boolean` | `false` | Console logging |

## Instance API

| Method | Description |
| --- | --- |
| `prompt(text)` | Runs commands (separate with `;`), bypassing `onPrompt`. Returns `PromptResult[]` (`{ prompt, success, action?, error?, message? }`) |
| `setData(rows, { columns }?)` / `getData({ includeHidden }?)` | Replace or read the rows |
| `loadFromApi(source, { method, headers }?)` | Loads rows from a URL or a raw JSON string |
| `getState()` / `setState(state, { asBaseline }?)` | Save and restore views |
| `setPermissions(p)` / `getPermissions()` / `isAllowed(action)` | Permissions |
| `registerCommand(cmd)` / `unregisterCommand(name)` / `getCustomCommands()` | Custom commands |
| `setParser(parser)` / `parse(text)` / `runIntent(intent)` | Pluggable parsing |
| `setPromptHandler(handler)` | Sets or clears (`undefined`) the user-prompt handler |
| `showCommands(tab?)` / `hideCommands()` | Opens/closes the commands catalog. `tab` is `"commands"` (default) or `"themes"` |
| `getCommands()` | Example commands for the current columns and permissions |
| `open()` / `close()` / `toggle()` / `isOpen()` | Controls the assistant panel |
| `focusPrompt(text?)` | Opens the assistant and focuses its input, optionally pre-filled |
| `setTheme(name)` / `getTheme()` / `getThemes()` | Table themes (`setTheme` is undoable) |
| `undo()` / `redo()` | Command history |
| `on(event, listener)` | Subscribe to events; returns an unsubscribe function |
| `destroy()` | Removes the assistant and restores the original DOM (safe for React StrictMode) |

Events: `beforeCommand`, `afterCommand`, `beforeRender`, `afterRender`, `stateChange`, `commandDenied`,
`apiDataLoaded`, `compareRecordsRequested`, `unknownCommand`, `error`.

### Handling user prompts

`onPrompt` receives everything a user submits in the assistant (including "Run" in the
commands catalog). Call `next()` to run it as UIWaves commands, optionally with rewritten
text, or skip `next()` and handle it yourself:

```js
const bot = UIWaves.init({
  target: "#paymentsTable",
  onPrompt: async (input, next) => {
    if (input.startsWith("/")) {
      return runMyCommand(input); // handled by your app
    }
    const results = next(); // run as UIWaves commands
    if (results.some((r) => !r.success)) {
      const translated = await myLLM.toUIWavesCommand(input); // optional fallback
      if (translated) next(translated);
    }
  }
});

// Your own button or input, outside the assistant:
document.querySelector("#help").onclick = () => bot.showCommands();
document.querySelector("#ask").onclick = () => bot.focusPrompt("Sort by Amount descending");
```

## Themes

`light`, `dark`, `graphite`, `corporate`, `ocean`, `forest`, `sunset`, `rose`, `aurora`,
`minimal`, `high-contrast`. Apply them with `tableTheme`, `setTheme()` or a prompt such as
"Apply ocean theme" or "Change to dark mode". `UIWaves.themes` (or `window.UIWaves.themes`)
lists them with labels and descriptions. See `examples/themes.html`.

Older prompts still work: "blue" maps to `ocean`, "green" to `forest`, "professional" to
`corporate` and "modern" to `aurora`. Glassmorphism and neumorphism were removed.

### Customizing the look

Every theme is a set of CSS custom properties on `.uiwaves-root`, so you can match your
brand without forking:

```css
.uiwaves-root {
  --uw-accent: #e11d48;
  --uw-header-bg: #111827;
  --uw-header-text: #fff;
  --uw-radius: 8px;
  --uw-font: "Your Font", sans-serif;
  --uw-max-height: 640px;   /* scroll area height */
  --uw-cell-py: 8px;        /* denser rows */
}
```

Tokens: `--uw-surface`, `--uw-text`, `--uw-muted`, `--uw-border`, `--uw-header-bg`,
`--uw-header-text`, `--uw-row-alt`, `--uw-row-hover`, `--uw-accent`, `--uw-accent-soft`,
`--uw-accent-text`, `--uw-highlight`, `--uw-filter-bg`, `--uw-input-bg`, `--uw-shadow`,
`--uw-radius`, `--uw-font`, `--uw-font-size`, `--uw-cell-py`, `--uw-cell-px`,
`--uw-max-height`, `--uw-min-height`.

## Architecture

- parser/PromptParser.ts defines stable parser interface
- parser/RegexParser.ts is current local rule-based parser
- core/Engine.ts orchestrates parsing, validation, and command execution
- adapter/HtmlTableAdapter.ts is the only place where DOM updates occur
- commands/* provide undoable command units

- core/CustomCommands.ts runs registered commands (matched before the parser) as single undo steps
- a `parser` plugin runs before RegexParser and falls back to it
- styles/* is the one stylesheet, injected (optionally with a nonce) or shipped as dist/uiwaves.css
- src/react and packages/angular are thin wrappers over the public API

Permissions are checked in the engine, so every route (typed prompts, `prompt()`, `runIntent()`,
nested `ctx.run()`) goes through the same check.

## Development

```bash
npm install
npm run setup:angular   # once: installs the Angular toolchain in packages/angular
npm run lint
npm test
npm run build           # core, uiwaves.css, React wrapper, types, Angular wrapper
npm run test:angular    # runs the built Angular component
```

Publishing runs all of the above (`prepublishOnly`). See CHANGELOG.md for release notes.

## Examples

After `npm run build`, serve this folder and open `examples/basic.html` (API showcase),
`examples/enterprise.html` (permissions, saved views, custom commands, parser) or
`examples/themes.html` (theme gallery).

## License

MIT © Mahesh D
