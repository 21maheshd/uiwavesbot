import { buildThemeCss } from "../core/Themes";

/** Table structure, theme tokens and visuals. Scoped to .uiwaves-root. */
export function tableCss(): string {
  return `
      /* ---------- structure (always on) ---------- */
      .uiwaves-root { position: relative; }
      .uiwaves-table-scroll {
        width: 100%;
        overflow: auto;
        max-height: var(--uw-max-height, 500px);
        min-height: var(--uw-min-height, 0px);
      }
      .uiwaves-col-header, .uiwaves-cell {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .uiwaves-col-header { position: relative; }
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
      .uiwaves-sort-label { overflow: hidden; text-overflow: ellipsis; }
      .uiwaves-sort-indicator { flex: 0 0 auto; opacity: 0.55; font-size: 0.85em; }
      .uiwaves-sort-indicator::before { content: attr(data-indicator); }
      .uiwaves-column-filter { position: relative; display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; align-items: center; }
      .uiwaves-column-filter-chips { display: contents; }
      .uiwaves-column-filter-input { box-sizing: border-box; flex: 1; width: 100%; min-width: 48px; font: inherit; }
      .uiwaves-column-filter-suggestions {
        position: fixed;
        z-index: 2147483001;
        display: none;
        max-height: 220px;
        overflow-y: auto;
      }
      .uiwaves-column-filter-suggestions.open { display: block; }
      .uiwaves-column-filter-option { display: block; width: 100%; border: 0; text-align: left; cursor: pointer; font: inherit; }
      .uiwaves-column-resizer {
        position: absolute;
        top: 0;
        right: 0;
        width: 7px;
        height: 100%;
        cursor: col-resize;
        user-select: none;
      }
      .uiwaves-frozen { position: sticky; left: 0; z-index: 2; background: #fff; }
      .uiwaves-col-header.uiwaves-frozen { z-index: 6; }
      .uiwaves-highlight { background: #fff4bf; }
      .uiwaves-group-cell { font-weight: 600; }
      .uiwaves-group-count { margin-left: 8px; }
      .uiwaves-empty { text-align: center; padding: 36px 16px; }
      .uiwaves-cards-container { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; margin-top: 12px; }
      .uiwaves-card-line { display: flex; gap: 8px; margin-bottom: 4px; }
      .uiwaves-card-key { font-weight: 600; }

      /* ---------- design tokens (light defaults; themes override) ---------- */
      .uiwaves-root.uiwaves-styled {
        --uw-font: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        --uw-radius: 14px;
        --uw-font-size: 14px;
        --uw-cell-py: 11px;
        --uw-cell-px: 14px;
        --uw-surface: #ffffff;
        --uw-text: #0a1324;
        --uw-muted: #5b6b82;
        --uw-border: #e2e8f2;
        --uw-header-bg: #f6f8fc;
        --uw-header-text: #1e293b;
        --uw-row-alt: #ffffff;
        --uw-row-hover: #f3f7ff;
        --uw-accent: #2563eb;
        --uw-accent-soft: #eaf1ff;
        --uw-accent-text: #1d4ed8;
        --uw-highlight: #fef3c7;
        --uw-filter-bg: #fbfcfe;
        --uw-input-bg: #ffffff;
        --uw-shadow: 0 1px 2px rgba(10, 19, 36, 0.05), 0 8px 24px -12px rgba(10, 19, 36, 0.12);
        font-family: var(--uw-font);
        font-size: var(--uw-font-size);
        color: var(--uw-text);
      }
      ${buildThemeCss()}

      /* ---------- visual layer ---------- */
      .uiwaves-styled .uiwaves-table-scroll {
        border: 1px solid var(--uw-border);
        border-radius: var(--uw-radius);
        background: var(--uw-surface);
        box-shadow: var(--uw-shadow);
      }
      .uiwaves-styled .uiwaves-table {
        border-collapse: separate;
        border-spacing: 0;
        background: var(--uw-surface);
        color: var(--uw-text);
        font-size: var(--uw-font-size);
        line-height: 1.45;
        margin: 0;
      }
      .uiwaves-styled .uiwaves-table th,
      .uiwaves-styled .uiwaves-table td {
        padding: var(--uw-cell-py) var(--uw-cell-px);
        border: 0;
        border-bottom: 1px solid var(--uw-border);
        text-align: left;
        vertical-align: middle;
        background: transparent;
        color: inherit;
      }
      .uiwaves-styled .uiwaves-table .uiwaves-col-header {
        background: var(--uw-header-bg);
        color: var(--uw-header-text);
        font-weight: 600;
        font-size: 0.93em;
        letter-spacing: 0.005em;
      }
      .uiwaves-styled .uiwaves-col-header.uiwaves-sorted .uiwaves-sort-indicator { opacity: 1; }
      .uiwaves-styled .uiwaves-sort-button:focus-visible,
      .uiwaves-styled .uiwaves-column-filter-input:focus {
        outline: none;
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--uw-accent) 28%, transparent);
        border-radius: 6px;
      }
      .uiwaves-styled .uiwaves-column-resizer::after {
        content: "";
        position: absolute;
        top: 25%;
        right: 2px;
        width: 2px;
        height: 50%;
        border-radius: 2px;
        background: currentColor;
        opacity: 0;
        transition: opacity 120ms;
      }
      .uiwaves-styled .uiwaves-col-header:hover .uiwaves-column-resizer::after { opacity: 0.35; }
      .uiwaves-styled .uiwaves-column-resizer:hover::after { opacity: 1; background: var(--uw-accent); }

      .uiwaves-styled .uiwaves-table .uiwaves-column-filter-cell {
        position: static;
        padding: 6px 8px;
        background: var(--uw-filter-bg);
        font-weight: 400;
      }
      .uiwaves-styled .uiwaves-column-filter-input {
        border: 1px solid var(--uw-border);
        border-radius: 8px;
        padding: 5px 9px;
        background: var(--uw-input-bg);
        color: var(--uw-text);
        font-size: 0.86em;
        transition: border-color 120ms, box-shadow 120ms;
      }
      .uiwaves-styled .uiwaves-column-filter-input::placeholder { color: var(--uw-muted); opacity: 0.8; }
      .uiwaves-styled .uiwaves-column-filter-input:focus { border-color: var(--uw-accent); border-radius: 8px; }
      .uiwaves-styled .uiwaves-column-filter-chip {
        display: inline-flex;
        align-items: center;
        max-width: 100%;
        gap: 4px;
        padding: 2px 4px 2px 8px;
        border-radius: 999px;
        background: var(--uw-accent-soft);
        color: var(--uw-accent-text);
        font-size: 11.5px;
        font-weight: 600;
      }
      .uiwaves-styled .uiwaves-column-filter-remove {
        border: 0;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        padding: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        line-height: 1;
      }
      .uiwaves-styled .uiwaves-column-filter-remove:hover { background: color-mix(in srgb, var(--uw-accent) 18%, transparent); }
      .uiwaves-styled .uiwaves-column-filter-suggestions {
        border: 1px solid var(--uw-border);
        border-radius: 10px;
        padding: 4px;
        background: var(--uw-surface);
        color: var(--uw-text);
        box-shadow: 0 16px 40px -12px rgba(10, 19, 36, 0.35);
      }
      .uiwaves-styled .uiwaves-column-filter-option {
        padding: 7px 10px;
        border-radius: 7px;
        background: transparent;
        color: inherit;
        font-size: 13px;
      }
      .uiwaves-styled .uiwaves-column-filter-option:hover { background: var(--uw-row-hover); }

      .uiwaves-styled .uiwaves-table tbody tr:nth-child(even) { background: var(--uw-row-alt); }
      .uiwaves-styled .uiwaves-table tbody tr:hover { background: var(--uw-row-hover); }
      .uiwaves-styled .uiwaves-table tbody tr.uiwaves-highlight { background: var(--uw-highlight); }
      .uiwaves-styled .uiwaves-table tbody tr:last-child > td { border-bottom: 0; }
      .uiwaves-styled .uiwaves-frozen { background: var(--uw-surface); box-shadow: 1px 0 0 var(--uw-border); }
      .uiwaves-styled .uiwaves-table tbody tr:nth-child(even) > .uiwaves-frozen { background: var(--uw-row-alt); }
      .uiwaves-styled .uiwaves-table tbody tr:hover > .uiwaves-frozen,
      .uiwaves-styled .uiwaves-table tbody tr.uiwaves-highlight > .uiwaves-frozen { background: inherit; }
      .uiwaves-styled .uiwaves-table .uiwaves-col-header.uiwaves-frozen { background: var(--uw-header-bg); }

      .uiwaves-styled .uiwaves-table .uiwaves-group-row > .uiwaves-group-cell {
        background: var(--uw-accent-soft);
        color: var(--uw-accent-text);
        font-size: 0.93em;
        box-shadow: inset 3px 0 0 var(--uw-accent);
      }
      .uiwaves-styled .uiwaves-group-count {
        display: inline-block;
        min-width: 20px;
        padding: 0 7px;
        border-radius: 999px;
        background: var(--uw-surface);
        color: var(--uw-muted);
        font-size: 11px;
        font-weight: 600;
        text-align: center;
        line-height: 18px;
      }
      .uiwaves-styled .uiwaves-table .uiwaves-empty { color: var(--uw-muted); background: var(--uw-surface); }
      .uiwaves-styled .uiwaves-table tbody tr.uiwaves-empty-row:hover { background: transparent; }

      .uiwaves-styled .uiwaves-card {
        border: 1px solid var(--uw-border);
        border-radius: 12px;
        padding: 14px 16px;
        background: var(--uw-surface);
        color: var(--uw-text);
        box-shadow: var(--uw-shadow);
      }
      .uiwaves-styled .uiwaves-card-line {
        justify-content: space-between;
        gap: 12px;
        padding: 6px 0;
        margin: 0;
        border-bottom: 1px dashed var(--uw-border);
        font-size: 13px;
      }
      .uiwaves-styled .uiwaves-card-line:last-child { border-bottom: 0; }
      .uiwaves-styled .uiwaves-card-key { color: var(--uw-muted); font-weight: 500; }
      .uiwaves-styled .uiwaves-card-value { font-weight: 600; text-align: right; overflow-wrap: anywhere; }
      .uiwaves-styled .uiwaves-cards-container > .uiwaves-empty { color: var(--uw-muted); }

      /* theme extras */
      .uiwaves-root.uiwaves-theme-aurora .uiwaves-table-scroll { border-top: 0; position: relative; }
      .uiwaves-root.uiwaves-theme-aurora::before {
        content: "";
        position: absolute;
        z-index: 7;
        left: 0;
        right: 0;
        top: 0;
        height: 3px;
        border-radius: var(--uw-radius) var(--uw-radius) 0 0;
        background: linear-gradient(120deg, #14b8c4 0%, #2563eb 55%, #7657f5 100%);
      }
      .uiwaves-root.uiwaves-theme-aurora.uiwaves-cards-mode::before { display: none; }
      .uiwaves-root.uiwaves-theme-minimal .uiwaves-table-scroll { border: 0; border-radius: 0; box-shadow: none; }
      .uiwaves-root.uiwaves-theme-minimal .uiwaves-col-header {
        text-transform: uppercase;
        font-size: 0.78em;
        letter-spacing: 0.06em;
        border-bottom: 2px solid var(--uw-text);
      }
      .uiwaves-root.uiwaves-theme-high-contrast .uiwaves-table td,
      .uiwaves-root.uiwaves-theme-high-contrast .uiwaves-table th { border-right: 1px solid var(--uw-border); }
      .uiwaves-root.uiwaves-theme-high-contrast .uiwaves-table-scroll { border-width: 2px; }
      `;
}
