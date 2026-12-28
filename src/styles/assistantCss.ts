/** Assistant panel, toasts, commands modal and details panel. Scoped to .uiwaves-ui. */
export function assistantCss(): string {
  return `
      .uiwaves-ui [hidden] { display: none !important; }
      .uiwaves-ui {
        --uwa-font: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        --uwa-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        --uwa-bg: #ffffff;
        --uwa-bg-soft: #f6f8fc;
        --uwa-bg-sunken: #fbfcfe;
        --uwa-border: #e2e8f2;
        --uwa-border-strong: #cfd9e6;
        --uwa-text: #0a1324;
        --uwa-text-2: #1e293b;
        --uwa-muted: #5b6b82;
        --uwa-accent: #2563eb;
        --uwa-accent-soft: #eaf1ff;
        --uwa-accent-text: #1d4ed8;
        --uwa-grad: linear-gradient(120deg, #14b8c4 0%, #2563eb 50%, #7657f5 100%);
        --uwa-success: #10b981;
        --uwa-danger: #dc2626;
        --uwa-navy: #070f22;
        --uwa-shadow: 0 30px 70px -20px rgba(10, 19, 36, 0.35), 0 2px 6px rgba(10, 19, 36, 0.06);
        --uwa-ring: 0 0 0 3px rgba(37, 99, 235, 0.22);
        font-family: var(--uwa-font);
        color: var(--uwa-text);
        -webkit-font-smoothing: antialiased;
      }
      .uiwaves-ui[data-theme="dark"] {
        --uwa-bg: #0d1a36;
        --uwa-bg-soft: #12224a;
        --uwa-bg-sunken: #0a1530;
        --uwa-border: #1f2f52;
        --uwa-border-strong: #2b3f6a;
        --uwa-text: #e7edf7;
        --uwa-text-2: #cbd6e6;
        --uwa-muted: #93a4bf;
        --uwa-accent: #38bdf8;
        --uwa-accent-soft: #123a4d;
        --uwa-accent-text: #a5f3fc;
        --uwa-shadow: 0 30px 70px -20px rgba(0, 0, 0, 0.7);
        --uwa-ring: 0 0 0 3px rgba(56, 189, 248, 0.3);
        color-scheme: dark;
      }
      @media (prefers-color-scheme: dark) {
        .uiwaves-ui[data-theme="auto"] {
          --uwa-bg: #0d1a36;
          --uwa-bg-soft: #12224a;
          --uwa-bg-sunken: #0a1530;
          --uwa-border: #1f2f52;
          --uwa-border-strong: #2b3f6a;
          --uwa-text: #e7edf7;
          --uwa-text-2: #cbd6e6;
          --uwa-muted: #93a4bf;
          --uwa-accent: #38bdf8;
          --uwa-accent-soft: #123a4d;
          --uwa-accent-text: #a5f3fc;
          --uwa-shadow: 0 30px 70px -20px rgba(0, 0, 0, 0.7);
          --uwa-ring: 0 0 0 3px rgba(56, 189, 248, 0.3);
          color-scheme: dark;
        }
      }
      .uiwaves-ui *, .uiwaves-ui *::before, .uiwaves-ui *::after { box-sizing: border-box; }
      .uiwaves-ui button { font-family: inherit; }
      .uiwaves-ui button:focus-visible,
      .uiwaves-ui input:focus-visible,
      .uiwaves-ui select:focus-visible,
      .uiwaves-ui textarea:focus-visible { outline: none; box-shadow: var(--uwa-ring); }

      .uiwaves-assistant { position: fixed; z-index: 2147483000; display: block; }
      .uiwaves-bottom-right { right: 20px; bottom: 20px; }
      .uiwaves-bottom-left { left: 20px; bottom: 20px; }

      /* launcher */
      .uiwaves-float-btn {
        display: grid;
        place-items: center;
        width: 52px;
        height: 52px;
        padding: 0;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        color: #fff;
        background: var(--uwa-grad);
        cursor: pointer;
        box-shadow: 0 12px 28px -8px rgba(37, 99, 235, 0.65), 0 0 0 4px rgba(255, 255, 255, 0.6);
        transition: transform 150ms ease, box-shadow 150ms ease;
      }
      .uiwaves-float-btn:hover { transform: translateY(-2px); box-shadow: 0 16px 34px -8px rgba(37, 99, 235, 0.75), 0 0 0 4px rgba(255, 255, 255, 0.7); }
      .uiwaves-float-btn[aria-expanded="true"] { transform: scale(0.96); }
      .uiwaves-float-mark { font-weight: 800; font-size: 15px; letter-spacing: -0.02em; }

      /* panel */
      .uiwaves-panel {
        display: none;
        position: absolute;
        top: calc(100% + 10px);
        right: 0;
        width: min(94vw, 400px);
        max-height: min(680px, calc(100vh - 96px));
        overflow: auto;
        padding: 16px;
        border-radius: 18px;
        border: 1px solid var(--uwa-border);
        background: var(--uwa-bg);
        color: var(--uwa-text);
        box-shadow: var(--uwa-shadow);
      }
      .uiwaves-panel.uiwaves-panel-up { top: auto; bottom: calc(100% + 10px); }
      .uiwaves-panel.uiwaves-panel-start { right: auto; left: 0; }
      .uiwaves-panel.open { display: block; animation: uiwavesPanelIn 160ms ease-out; }
      @keyframes uiwavesPanelIn {
        from { opacity: 0; transform: translateY(6px) scale(0.985); }
        to { opacity: 1; transform: none; }
      }
      .uiwaves-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px 10px;
        padding-bottom: 12px;
        margin-bottom: 4px;
        border-bottom: 1px solid var(--uwa-border);
      }
      .uiwaves-title-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .uiwaves-brand-mark {
        display: grid;
        place-items: center;
        flex: none;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: var(--uwa-grad);
        color: #fff;
        font-size: 12px;
        font-weight: 800;
      }
      .uiwaves-title { margin: 0; font-size: 15px; font-weight: 700; line-height: 1.2; letter-spacing: -0.01em; color: var(--uwa-text); }
      .uiwaves-status { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--uwa-muted); }
      .uiwaves-status::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--uwa-success); box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18); }
      .uiwaves-header-actions { display: flex; align-items: center; gap: 6px; flex-basis: 100%; }
      .uiwaves-header-actions > * { flex: 1; }
      .uiwaves-header-actions .uiwaves-chip-btn { width: 100%; }
      .uiwaves-title-text { display: grid; gap: 2px; white-space: nowrap; }
      .uiwaves-chip-btn {
        border: 1px solid var(--uwa-border-strong);
        background: var(--uwa-bg);
        color: var(--uwa-text-2);
        border-radius: 9px;
        font-size: 12px;
        font-weight: 600;
        padding: 6px 10px;
        cursor: pointer;
        white-space: nowrap;
        transition: background 120ms, border-color 120ms, color 120ms;
      }
      .uiwaves-chip-btn:hover { background: var(--uwa-bg-soft); border-color: var(--uwa-accent); color: var(--uwa-accent-text); }
      .uiwaves-toggle-cards.active { background: var(--uwa-accent); border-color: var(--uwa-accent); color: #fff; }
      .uiwaves-icon-btn {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: 0;
        background: transparent;
        color: var(--uwa-muted);
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
      }
      .uiwaves-icon-btn:hover { background: var(--uwa-bg-soft); color: var(--uwa-text); }
      .uiwaves-export-wrap { position: relative; }
      .uiwaves-export-menu {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        min-width: 140px;
        display: none;
        padding: 5px;
        z-index: 4;
        background: var(--uwa-bg);
        border: 1px solid var(--uwa-border);
        border-radius: 12px;
        box-shadow: 0 16px 40px -12px rgba(10, 19, 36, 0.35);
      }
      .uiwaves-export-menu.open { display: grid; gap: 2px; }
      .uiwaves-export-option {
        border: 0;
        background: transparent;
        color: var(--uwa-text-2);
        border-radius: 8px;
        font-size: 13px;
        padding: 8px 10px;
        cursor: pointer;
        text-align: left;
      }
      .uiwaves-export-option:hover { background: var(--uwa-bg-soft); color: var(--uwa-accent-text); }
      .uiwaves-subtitle { margin: 12px 0; font-size: 12.5px; line-height: 1.5; color: var(--uwa-muted); }

      .uiwaves-history {
        list-style: none;
        margin: 0 0 12px;
        padding: 6px;
        max-height: 160px;
        overflow: auto;
        border: 1px solid var(--uwa-border);
        border-radius: 12px;
        background: var(--uwa-bg-sunken);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .uiwaves-history:empty { display: none; }
      .uiwaves-history-item {
        font-size: 12px;
        line-height: 1.45;
        padding: 6px 9px;
        border-radius: 8px;
        background: var(--uwa-bg);
        border: 1px solid var(--uwa-border);
        color: var(--uwa-text-2);
        overflow-wrap: anywhere;
      }

      /* inputs */
      .uiwaves-prompt-wrap { display: grid; gap: 10px; margin-bottom: 12px; }
      .uiwaves-api-section,
      .uiwaves-command-section {
        border: 1px solid var(--uwa-border);
        border-radius: 12px;
        padding: 10px;
        background: var(--uwa-bg-sunken);
      }
      .uiwaves-input-wrap { display: flex; align-items: flex-start; gap: 8px; }
      .uiwaves-input {
        width: 100%;
        min-width: 0;
        border: 1px solid var(--uwa-border-strong);
        border-radius: 10px;
        padding: 9px 11px;
        background: var(--uwa-bg);
        color: var(--uwa-text);
        font: inherit;
        font-size: 13.5px;
        line-height: 1.45;
        resize: vertical;
        transition: border-color 120ms, box-shadow 120ms;
      }
      .uiwaves-input::placeholder { color: var(--uwa-muted); }
      .uiwaves-input:focus { outline: none; border-color: var(--uwa-accent); box-shadow: var(--uwa-ring); }
      .uiwaves-api-actions { display: flex; gap: 6px; }
      .uiwaves-send,
      .uiwaves-command-section .uiwaves-tool-btn {
        border: 0;
        background: var(--uwa-grad);
        color: #fff;
        border-radius: 10px;
        padding: 9px 14px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        box-shadow: 0 8px 18px -8px rgba(37, 99, 235, 0.7);
        transition: transform 120ms, box-shadow 120ms;
      }
      .uiwaves-send:hover,
      .uiwaves-command-section .uiwaves-tool-btn:hover { transform: translateY(-1px); }
      .uiwaves-advanced-btn {
        border: 1px solid var(--uwa-border-strong);
        background: var(--uwa-bg);
        color: var(--uwa-text-2);
        border-radius: 10px;
        padding: 8px 11px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .uiwaves-advanced-btn:hover { border-color: var(--uwa-accent); color: var(--uwa-accent-text); }
      .uiwaves-advanced-panel { display: none; margin-top: 10px; }
      .uiwaves-advanced-panel.open { display: grid; gap: 6px; }
      .uiwaves-field-label { font-size: 11.5px; font-weight: 600; color: var(--uwa-muted); }
      .uiwaves-method,
      .uiwaves-headers {
        border: 1px solid var(--uwa-border-strong);
        border-radius: 9px;
        padding: 8px 10px;
        background: var(--uwa-bg);
        color: var(--uwa-text);
        font: inherit;
        font-size: 13px;
      }
      .uiwaves-headers { resize: vertical; min-height: 68px; font-family: var(--uwa-mono); font-size: 12px; }

      .uiwaves-toolbar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
      .uiwaves-toolbar .uiwaves-tool-btn {
        border: 1px solid var(--uwa-border);
        background: var(--uwa-bg);
        color: var(--uwa-text-2);
        border-radius: 9px;
        padding: 7px 0;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        transition: background 120ms, border-color 120ms;
      }
      .uiwaves-toolbar .uiwaves-tool-btn:hover { background: var(--uwa-bg-soft); border-color: var(--uwa-border-strong); }

      /* toasts */
      .uiwaves-toast-wrap {
        position: fixed;
        right: 20px;
        bottom: 20px;
        display: grid;
        gap: 8px;
        justify-items: end;
        pointer-events: none;
        z-index: 2147483002;
      }
      .uiwaves-toast {
        max-width: 360px;
        padding: 10px 14px 10px 12px;
        border-radius: 12px;
        background: var(--uwa-navy);
        color: #e7edf7;
        font-family: var(--uwa-font);
        font-size: 13px;
        font-weight: 500;
        box-shadow: 0 16px 36px -12px rgba(7, 15, 34, 0.55);
        border-left: 3px solid #14b8c4;
        animation: uiwavesToastIn 180ms ease-out;
      }
      .uiwaves-toast-error { border-left-color: #f87171; background: #2a0f14; }
      @keyframes uiwavesToastIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

      /* commands modal */
      .uiwaves-modal-backdrop {
        position: fixed;
        inset: 0;
        display: none;
        z-index: 2147483001;
        background: rgba(7, 15, 34, 0.5);
        backdrop-filter: blur(3px);
      }
      .uiwaves-modal-backdrop.open { display: block; animation: uiwavesFade 150ms ease-out; }
      @keyframes uiwavesFade { from { opacity: 0; } to { opacity: 1; } }
      .uiwaves-modal {
        position: absolute;
        top: 8vh;
        left: 50%;
        transform: translateX(-50%);
        width: min(92vw, 720px);
        height: min(80vh, 760px);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: var(--uwa-bg);
        color: var(--uwa-text);
        border-radius: 18px;
        border: 1px solid var(--uwa-border);
        box-shadow: var(--uwa-shadow);
      }
      .uiwaves-modal-content { padding: 18px 18px 10px; overflow: auto; flex: 1; }
      .uiwaves-modal-drag-handle {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        cursor: move;
        user-select: none;
        margin-bottom: 4px;
      }
      .uiwaves-modal-title { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: -0.01em; }
      .uiwaves-modal-drag-hint { font-size: 11.5px; color: var(--uwa-muted); }
      .uiwaves-modal-subtitle { margin: 0 0 14px; font-size: 13px; color: var(--uwa-muted); }
      .uiwaves-command-tabs {
        display: inline-flex;
        gap: 2px;
        padding: 3px;
        margin: 0 0 14px;
        border-radius: 11px;
        background: var(--uwa-bg-soft);
        border: 1px solid var(--uwa-border);
      }
      .uiwaves-command-tab {
        border: 0;
        background: transparent;
        color: var(--uwa-muted);
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 600;
        padding: 6px 14px;
        cursor: pointer;
      }
      .uiwaves-command-tab.active { background: var(--uwa-bg); color: var(--uwa-text); box-shadow: 0 1px 3px rgba(10, 19, 36, 0.12); }
      .uiwaves-command-list { margin: 0; padding: 0; display: grid; gap: 6px; font-size: 13px; list-style: none; }
      .uiwaves-command-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 10px 9px 12px;
        border: 1px solid var(--uwa-border);
        border-radius: 11px;
        background: var(--uwa-bg);
        transition: border-color 120ms, background 120ms;
      }
      .uiwaves-command-item:hover { border-color: var(--uwa-border-strong); background: var(--uwa-bg-sunken); }
      .uiwaves-command-text { margin: 0; color: var(--uwa-text-2); font-family: var(--uwa-mono); font-size: 12.5px; min-width: 0; }
      .uiwaves-command-text-editable { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .uiwaves-inline-select,
      .uiwaves-inline-input {
        border: 1px solid var(--uwa-border-strong);
        border-radius: 7px;
        font-size: 12px;
        font-family: var(--uwa-font);
        background: var(--uwa-bg);
        color: var(--uwa-text);
        height: 28px;
        padding: 0 8px;
      }
      .uiwaves-inline-select { min-width: 110px; }
      .uiwaves-inline-input { width: 96px; }
      .uiwaves-command-actions { display: flex; justify-content: flex-end; gap: 6px; flex: none; }
      .uiwaves-command-action-btn {
        border: 1px solid var(--uwa-border-strong);
        background: var(--uwa-bg);
        color: var(--uwa-text-2);
        border-radius: 8px;
        padding: 0 10px;
        height: 30px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      .uiwaves-command-action-btn:hover { border-color: var(--uwa-accent); color: var(--uwa-accent-text); }
      .uiwaves-command-action-btn.run-btn { border: 0; background: var(--uwa-accent); color: #fff; }
      .uiwaves-command-action-btn.run-btn:hover { filter: brightness(1.08); color: #fff; }
      .uiwaves-modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 12px 18px;
        border-top: 1px solid var(--uwa-border);
        background: var(--uwa-bg-sunken);
      }
      .uiwaves-modal-btn {
        border: 1px solid var(--uwa-border-strong);
        background: var(--uwa-bg);
        color: var(--uwa-text-2);
        border-radius: 10px;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .uiwaves-modal-btn.primary { border: 0; background: var(--uwa-text); color: var(--uwa-bg); }

      /* details & compare panel */
      .uiwaves-details-panel {
        position: fixed;
        top: 0;
        right: 0;
        width: 440px;
        max-width: 92vw;
        min-width: 320px;
        height: 100vh;
        display: flex;
        flex-direction: column;
        z-index: 2147483001;
        background: var(--uwa-bg);
        color: var(--uwa-text);
        border-left: 1px solid var(--uwa-border);
        box-shadow: -24px 0 60px -20px rgba(10, 19, 36, 0.35);
        transform: translateX(105%);
        /* hidden once it has slid out: no shadow at the screen edge, no keyboard focus */
        visibility: hidden;
        transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 240ms;
      }
      .uiwaves-details-panel.compare-mode { left: 0; right: 0; width: 100vw; max-width: 100vw; min-width: 100vw; border-left: 0; }
      .uiwaves-details-panel.open { transform: translateX(0); visibility: visible; transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s; }
      .uiwaves-details-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 16px 18px;
        border-bottom: 1px solid var(--uwa-border);
      }
      .uiwaves-details-resize-handle { position: absolute; left: 0; top: 0; width: 10px; height: 100%; transform: translateX(-50%); cursor: ew-resize; }
      .uiwaves-details-panel.compare-mode .uiwaves-details-resize-handle { display: none; }
      .uiwaves-details-heading { margin: 0; font-size: 16px; font-weight: 700; }
      .uiwaves-details-close,
      .uiwaves-compare-tab-close {
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        border: 1px solid var(--uwa-border);
        border-radius: 9px;
        background: var(--uwa-bg);
        color: var(--uwa-muted);
        cursor: pointer;
        font-size: 18px;
        line-height: 1;
      }
      .uiwaves-details-close:hover,
      .uiwaves-compare-tab-close:hover { color: var(--uwa-text); background: var(--uwa-bg-soft); }
      .uiwaves-compare-tab-close { width: 26px; height: 26px; font-size: 16px; }
      .uiwaves-compare-tabs {
        display: none;
        gap: 14px;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        padding: 16px 18px;
        background: var(--uwa-bg-sunken);
        overflow: auto;
        flex: 1;
      }
      .uiwaves-compare-tab {
        display: grid;
        grid-template-rows: auto 1fr;
        min-height: 240px;
        overflow: hidden;
        border: 1px solid var(--uwa-border);
        border-radius: 14px;
        background: var(--uwa-bg);
        box-shadow: 0 10px 30px -14px rgba(10, 19, 36, 0.25);
      }
      .uiwaves-compare-tab-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-bottom: 1px solid var(--uwa-border);
        background: var(--uwa-bg-soft);
      }
      .uiwaves-compare-tab-label { margin: 0; font-size: 13px; font-weight: 700; color: var(--uwa-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .uiwaves-compare-tab-body { padding: 12px; overflow: auto; display: grid; gap: 8px; align-content: start; }
      .uiwaves-details-body { padding: 14px 18px 22px; overflow: auto; display: grid; gap: 10px; align-content: start; }
      .uiwaves-detail-item { border: 1px solid var(--uwa-border); border-radius: 12px; padding: 10px 12px; background: var(--uwa-bg); }
      .uiwaves-detail-title { margin: 0 0 4px; font-size: 11px; font-weight: 600; color: var(--uwa-muted); text-transform: uppercase; letter-spacing: 0.05em; }
      .uiwaves-detail-value { margin: 0; white-space: pre-wrap; word-break: break-word; font-size: 13.5px; color: var(--uwa-text); }
      .uiwaves-detail-object-grid {
        display: grid;
        grid-template-columns: minmax(90px, 36%) 1fr;
        border: 1px solid var(--uwa-border);
        border-radius: 9px;
        overflow: hidden;
      }
      .uiwaves-detail-object-key,
      .uiwaves-detail-object-value { padding: 8px 10px; border-bottom: 1px solid var(--uwa-border); }
      .uiwaves-detail-object-key { background: var(--uwa-bg-soft); font-size: 11.5px; color: var(--uwa-muted); font-weight: 600; }
      .uiwaves-detail-object-value { background: var(--uwa-bg); font-size: 12.5px; color: var(--uwa-text); white-space: pre-wrap; word-break: break-word; }
      .uiwaves-detail-object-grid > div:nth-last-child(-n + 2) { border-bottom: 0; }
      .uiwaves-detail-list { margin: 0; padding-left: 18px; display: grid; gap: 6px; }
      .uiwaves-detail-list-item { font-size: 12.5px; color: var(--uwa-text); white-space: pre-wrap; word-break: break-word; }

      @media (prefers-reduced-motion: reduce) {
        .uiwaves-panel.open, .uiwaves-toast, .uiwaves-modal-backdrop.open { animation: none; }
        .uiwaves-details-panel { transition: none; }
      }
      `;
}
