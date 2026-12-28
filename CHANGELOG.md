# Changelog

All notable changes to this project are documented here. The project follows
[Semantic Versioning](https://semver.org/).

## 1.0.0 - 2026-12-29

First stable release. The public API (options, instance methods, events, the React and Angular
components, and the theme names) now follows semantic versioning: breaking changes only in a new major.

### Added

- **React wrapper** `uiwavesbot/react`: `<UIWavesTable>` (data, permissions, theme, commands and parser
  props applied in place; `ref` to the instance; StrictMode safe) and a `useUIWaves()` hook.
- **Angular wrapper** `uiwavesbot/angular`: standalone `<uiwaves-table>` component with inputs for data,
  permissions, theme, commands and parser, and `ready` / `stateChange` / `errorMessage` outputs.
  Zoneless- and SSR-safe.
- **Data API**: `data` / `columns` options, `setData(rows, { columns })`, `getData()`. Columns accept
  labels, types and dot-path keys (`customer.name`).
- **Permissions**: `permissions` option and `setPermissions()` with `allowedCommands`, `blockedCommands`,
  `allowExport`, `allowDataLoading`, `allowCardsView` and `allowedApiHosts`. Includes `isAllowed()` and
  the `commandDenied` event.
- **Saved views**: `getState()`, `setState(state, { asBaseline })`, the `state` option and the
  `stateChange` event.
- **Custom commands**: `registerCommand()` / `unregisterCommand()` / the `commands` option. String
  patterns with `{params}` or RegExps; each command undoes as one step and rolls back if it throws.
- **Pluggable parser**: the `parser` option and `setParser()` run before the built-in parser.
  `parse()`, `runIntent()` and `INTENT_ACTIONS` let you plug in an LLM.
- **CSP support**: `nonce` and `injectStyles` options; `dist/uiwaves.css`; `getStyles()`.
- Source maps for all builds.
- MIT `LICENSE` file.

### Changed

- The browser build (`uiwaves.min.js`) is no longer obfuscated: 119 KB / 28 KB gzipped (was 232 KB / 54 KB).
  `console` calls are kept, so `debug: true` works in the browser build.
- License is now MIT (package.json previously said ISC).
- All styles live in one `<style id="uiwaves-styles">` tag (previously two). PDF export no longer adds a
  temporary `<style>` tag; its print rules are scoped to `body.uiwaves-printing`, so they never affect how
  the host page prints.
- `loadFromApi` only fetches `http:` and `https:` URLs.
- `destroy()` also removes a `<table>` that UIWaves created inside a container.
- A command that throws is now rolled back instead of leaving the table half-changed.

## 0.3.4

- Theme registry (11 themes), empty-table initialization, `prompt()` results, `onPrompt`,
  `showCommands()` and panel control methods. See the README for details.
