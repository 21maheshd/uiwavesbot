import { DOMUtils } from "../utils/DOMUtils";
import { PromptInput } from "./PromptInput";
import { Toast } from "./Toast";
import { Toolbar } from "./Toolbar";

export type AssistantPosition = "bottom-right" | "bottom-left";
export type AssistantTheme = "light" | "dark" | "auto";

interface FloatingAssistantOptions {
  theme: AssistantTheme;
  position: AssistantPosition;
  anchorElement?: HTMLElement;
  onPrompt: (prompt: string) => void;
  onRequestColumns: () => string[];
  onApiRequest: (payload: { source: string; method: string; headers: Record<string, string> }) => void;
  onRequestCommandList: () => string[];
  onRequestThemeCommandList: () => string[];
  onToggleCardsView: () => boolean;
  onIsCardsViewEnabled: () => boolean;
  onExport: (format: "pdf" | "excel") => Promise<void>;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
}

type CommandTab = "default" | "theme";

interface RenderedCommandItem {
  view: HTMLElement;
  readCommand: () => string;
}

export class FloatingAssistant {
  private static readonly POPUP_DRAG_THRESHOLD_PX = 5;

  private readonly root: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly history: HTMLUListElement;
  private readonly promptInput: PromptInput;
  private readonly toast: Toast;
  private readonly commandsModal: HTMLDivElement;
  private readonly commandsDialog: HTMLDivElement;
  private readonly commandsList: HTMLOListElement;
  private readonly commandsDragHandle: HTMLDivElement;
  private readonly commandsSubtitle: HTMLParagraphElement;
  private readonly defaultTabButton: HTMLButtonElement;
  private readonly themeTabButton: HTMLButtonElement;
  private readonly detailsPanel: HTMLDivElement;
  private readonly detailsHeading: HTMLHeadingElement;
  private readonly detailsTabs: HTMLDivElement;
  private readonly detailsBody: HTMLDivElement;
  private readonly detailsResizeHandle: HTMLDivElement;
  private readonly cardsViewButton: HTMLButtonElement;
  private readonly exportMenu: HTMLDivElement;

  private isDraggingCommandsModal = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private isDraggingPopup = false;
  private hasUserMovedPopup = false;
  private suppressNextButtonClick = false;
  private movedDuringCurrentDrag = false;
  private popupDragStartX = 0;
  private popupDragStartY = 0;
  private popupDragOffsetX = 0;
  private popupDragOffsetY = 0;
  private activeCommandsTab: CommandTab = "default";
  private isResizingDetailsPanel = false;
  private detailsResizeStartX = 0;
  private detailsResizeStartWidth = 420;
  private compareTabs: Array<{ title: string; fields: Array<{ title: string; value: string }> }> = [];

  public constructor(private readonly options: FloatingAssistantOptions) {
    this.injectStyles();

    this.root = DOMUtils.createElement("div", `uiwaves-assistant uiwaves-${options.position}`);
    this.root.dataset.theme = options.theme;

    const button = DOMUtils.createElement("button", "uiwaves-float-btn", "UWBot");
    button.type = "button";
    button.title = "Open/Close";

    this.panel = DOMUtils.createElement("div", "uiwaves-panel");
    const header = DOMUtils.createElement("div", "uiwaves-header");
    const title = DOMUtils.createElement("h3", "uiwaves-title", "UW Bot");
    const headerActions = DOMUtils.createElement("div", "uiwaves-header-actions");

    this.cardsViewButton = DOMUtils.createElement(
      "button",
      "uiwaves-toggle-cards",
      "Cards View"
    ) as HTMLButtonElement;
    this.cardsViewButton.type = "button";
    this.cardsViewButton.addEventListener("click", () => {
      const enabled = options.onToggleCardsView();
      this.refreshCardsViewButtonState(enabled);
      this.notify(enabled ? "Cards view enabled." : "Table view restored.");
    });

    const exportWrap = DOMUtils.createElement("div", "uiwaves-export-wrap");
    const exportButton = DOMUtils.createElement("button", "uiwaves-export-btn", "Export") as HTMLButtonElement;
    exportButton.type = "button";
    this.exportMenu = DOMUtils.createElement("div", "uiwaves-export-menu");

    const pdfOption = DOMUtils.createElement("button", "uiwaves-export-option", "PDF") as HTMLButtonElement;
    pdfOption.type = "button";
    pdfOption.addEventListener("click", async () => {
      await this.handleExport("pdf");
    });

    const excelOption = DOMUtils.createElement("button", "uiwaves-export-option", "Excel") as HTMLButtonElement;
    excelOption.type = "button";
    excelOption.addEventListener("click", async () => {
      await this.handleExport("excel");
    });

    this.exportMenu.append(pdfOption, excelOption);
    exportWrap.append(exportButton, this.exportMenu);

    exportButton.addEventListener("click", (event) => {
      event.stopPropagation();
      this.exportMenu.classList.toggle("open");
    });

    document.addEventListener("click", () => {
      this.exportMenu.classList.remove("open");
    });

    button.addEventListener("mousedown", (event) => this.onPopupDragStart(event));
    document.addEventListener("mousemove", (event) => this.onPopupDragMove(event));
    document.addEventListener("mouseup", () => this.onPopupDragEnd());

    const viewCommandsButton = DOMUtils.createElement("button", "uiwaves-view-commands", "View Commands");
    viewCommandsButton.type = "button";
    viewCommandsButton.addEventListener("click", () => {
      this.openCommandsModal();
    });

    headerActions.append(this.cardsViewButton, exportWrap, viewCommandsButton);
    header.append(title, headerActions);

    const subtitle = DOMUtils.createElement("p", "uiwaves-subtitle", "Prompt how you want to manipulate the table or request data from JSON data/API.");

    this.history = DOMUtils.createElement("ul", "uiwaves-history");
    this.promptInput = new PromptInput({
      onSubmitPrompt: (prompt) => {
        this.addHistory(`> ${prompt}`);
        options.onPrompt(prompt);
        this.refreshCardsViewButtonState(options.onIsCardsViewEnabled());
      },
      onSubmitApiRequest: (payload) => {
        const label = this.isLikelyRawJson(payload.source) ? "Raw JSON" : payload.source;
        this.addHistory(`[API] ${payload.method} ${label}`);
        options.onApiRequest(payload);
      },
      onValidationError: (message) => {
        this.notify(message, true);
      }
    });
    const toolbar = new Toolbar({
      onUndo: () => {
        options.onUndo();
        this.refreshCardsViewButtonState(options.onIsCardsViewEnabled());
      },
      onRedo: () => {
        options.onRedo();
        this.refreshCardsViewButtonState(options.onIsCardsViewEnabled());
      },
      onReset: () => {
        options.onReset();
        this.refreshCardsViewButtonState(options.onIsCardsViewEnabled());
      },
      onClearHistory: () => {
        this.history.innerHTML = "";
      }
    });

    this.panel.append(header, subtitle, this.history, this.promptInput.element, toolbar.element);
    this.root.append(button, this.panel);

    const modalParts = this.createCommandsModal();
    this.commandsModal = modalParts.backdrop;
    this.commandsDialog = modalParts.dialog;
    this.commandsList = modalParts.list;
    this.commandsDragHandle = modalParts.dragHandle;
    this.commandsSubtitle = modalParts.subtitle;
    this.defaultTabButton = modalParts.defaultTabButton;
    this.themeTabButton = modalParts.themeTabButton;
    this.root.appendChild(this.commandsModal);

    this.defaultTabButton.addEventListener("click", () => {
      this.activeCommandsTab = "default";
      this.renderCommandsForActiveTab();
    });
    this.themeTabButton.addEventListener("click", () => {
      this.activeCommandsTab = "theme";
      this.renderCommandsForActiveTab();
    });

    const detailsPanelParts = this.createDetailsPanel();
    this.detailsPanel = detailsPanelParts.panel;
    this.detailsHeading = detailsPanelParts.heading;
    this.detailsTabs = detailsPanelParts.tabs;
    this.detailsBody = detailsPanelParts.body;
    this.detailsResizeHandle = detailsPanelParts.resizeHandle;
    document.body.appendChild(this.detailsPanel);

    this.commandsDragHandle.addEventListener("mousedown", (event) => this.onCommandsModalDragStart(event));
    document.addEventListener("mousemove", (event) => this.onCommandsModalDragMove(event));
    document.addEventListener("mouseup", () => this.onCommandsModalDragEnd());
    this.detailsResizeHandle.addEventListener("mousedown", (event) => this.onDetailsResizeStart(event));
    document.addEventListener("mousemove", (event) => this.onDetailsResizeMove(event));
    document.addEventListener("mouseup", () => this.onDetailsResizeEnd());

    button.addEventListener("click", () => {
      if (this.suppressNextButtonClick) {
        this.suppressNextButtonClick = false;
        return;
      }

      this.refreshCardsViewButtonState(options.onIsCardsViewEnabled());
      this.panel.classList.toggle("open");
    });

    document.body.appendChild(this.root);
    this.positionAtTableTopRight();
    window.addEventListener("resize", () => this.positionAtTableTopRight());
    window.addEventListener("scroll", () => this.positionAtTableTopRight(), { passive: true });
    this.toast = new Toast(this.root);
  }

  public addHistory(text: string): void {
    const item = DOMUtils.createElement("li", "uiwaves-history-item", text);
    this.history.prepend(item);
  }

  public notify(message: string, isError = false): void {
    this.toast.show(message, isError);
  }

  public destroy(): void {
    this.detailsPanel.remove();
    this.root.remove();
  }

  public showRowDetails(fields: Array<{ title: string; value: string }>): void {
    this.compareTabs = [];
    this.detailsPanel.classList.remove("compare-mode");
    this.detailsHeading.textContent = "Row Details";
    this.detailsTabs.innerHTML = "";
    this.detailsTabs.style.display = "none";
    this.detailsBody.style.display = "grid";
    this.renderFields(fields);
    this.detailsPanel.classList.add("open");
  }

  public showComparisonDetails(records: Array<{ title: string; fields: Array<{ title: string; value: string }> }>): void {
    this.compareTabs = records;

    this.detailsHeading.textContent = "Compare Records";
    this.detailsPanel.classList.add("compare-mode", "open");
    this.detailsTabs.style.display = "grid";
    this.detailsBody.style.display = "none";
    this.detailsBody.innerHTML = "";

    this.renderCompareTabs();
  }

  private injectStyles(): void {
    DOMUtils.injectStyle(
      "uiwaves-ui-styles",
      `
      .uiwaves-assistant {
        position: fixed;
        z-index: 2147483000;
        display: block;
        font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
        --aiv-bg: #ffffff;
        --aiv-bg-soft: #f6fafe;
        --aiv-border: #d4e0ec;
        --aiv-text: #152433;
        --aiv-muted: #5d7286;
        --aiv-primary: #0f5b8d;
        --aiv-primary-soft: #e9f3fc;
        --aiv-shadow: 0 18px 44px rgba(18, 38, 58, 0.18);
      }
      .uiwaves-assistant[data-theme="dark"] .uiwaves-panel {
        background: #121922;
        color: #ecf3f9;
        border-color: #263445;
      }
      .uiwaves-assistant[data-theme="auto"] .uiwaves-panel {
        background: color-mix(in srgb, Canvas 95%, #d9e7f6);
        color: CanvasText;
      }
      .uiwaves-bottom-right { right: 20px; bottom: 20px; }
      .uiwaves-bottom-left { left: 20px; bottom: 20px; }
      .uiwaves-float-btn {
        width: 58px;
        height: 58px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.35);
        color: #fff;
        background: radial-gradient(circle at 28% 20%, #0ac0cd, 44%, #31c0c3 100%);
        font-weight: 700;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow: 0 14px 30px rgba(15, 91, 141, 0.44);
        transition: transform 140ms ease, box-shadow 140ms ease;
      }
      .uiwaves-float-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 16px 34px rgba(15, 91, 141, 0.52);
      }
      .uiwaves-panel {
        display: none;
        width: min(94vw, 392px);
        position: absolute;
        top: 20;
        right: 58px;
        margin-top: 0;
        border-radius: 16px;
        background: linear-gradient(180deg, var(--aiv-bg) 0%, #fbfdff 100%);
        color: var(--aiv-text);
        border: 1px solid var(--aiv-border);
        box-shadow: var(--aiv-shadow);
        padding: 14px;
        backdrop-filter: blur(4px);
      }
      .uiwaves-panel.open {
        display: block;
        animation: uiwavesPanelIn 150ms ease-out;
      }
      @keyframes uiwavesPanelIn {
        from { opacity: 0; transform: translateY(6px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .uiwaves-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 2px;
        cursor: move;
        user-select: none;
      }
      .uiwaves-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .uiwaves-header-actions button {
        cursor: pointer;
      }
      .uiwaves-export-wrap {
        position: relative;
      }
      .uiwaves-export-btn {
        border: 1px solid #c5d6e4;
        background: #f8fbff;
        color: #203548;
        border-radius: 8px;
        font-size: 12px;
        padding: 7px 9px;
        cursor: pointer;
        font-weight: 600;
      }
      .uiwaves-export-menu {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        min-width: 110px;
        display: none;
        background: #ffffff;
        border: 1px solid #d7e3ee;
        border-radius: 10px;
        box-shadow: 0 14px 30px rgba(16, 30, 42, 0.22);
        padding: 6px;
        z-index: 4;
      }
      .uiwaves-export-menu.open {
        display: grid;
        gap: 4px;
      }
      .uiwaves-export-option {
        border: 1px solid #d3dfeb;
        background: #fff;
        color: #1d2730;
        border-radius: 7px;
        font-size: 12px;
        padding: 7px 8px;
        cursor: pointer;
        text-align: left;
      }
      .uiwaves-export-option:hover {
        background: #f1f7fc;
      }
      .uiwaves-title { margin: 0; font-size: 16px; }
      .uiwaves-toggle-cards {
        border: 1px solid #c5d6e4;
        background: #f8fbff;
        color: #203548;
        border-radius: 8px;
        font-size: 12px;
        padding: 7px 9px;
        cursor: pointer;
        white-space: nowrap;
        font-weight: 600;
      }
      .uiwaves-toggle-cards.active {
        border-color: #0f5b8d;
        background: linear-gradient(140deg, #0f5b8d, #146da6);
        color: #ffffff;
      }
      .uiwaves-view-commands {
        border: 1px solid #c5d6e4;
        background: #f8fbff;
        color: #203548;
        border-radius: 8px;
        font-size: 12px;
        padding: 7px 9px;
        cursor: pointer;
        white-space: nowrap;
        font-weight: 600;
      }
      .uiwaves-subtitle {
        margin: 8px 0 12px;
        font-size: 12px;
        color: var(--aiv-muted);
      }
      .uiwaves-history {
        list-style: none;
        margin: 0 0 12px;
        padding: 0;
        max-height: 148px;
        overflow: auto;
        border: 1px solid #e1eaf2;
        border-radius: 10px;
        background: #f9fbfe;
      }
      .uiwaves-history-item {
        font-size: 12px;
        border-bottom: 1px dashed #d8e4ef;
        padding: 7px 9px;
      }
      .uiwaves-history-item:last-child { border-bottom: 0; }
      .uiwaves-prompt-wrap {
        display: grid;
        gap: 10px;
      }
      .uiwaves-api-section,
      .uiwaves-command-section {
        border: 1px solid #d7e3ee;
        border-radius: 10px;
        padding: 9px;
        background: #fbfdff;
      }
      .uiwaves-input-wrap { display: flex; gap: 8px; margin-bottom: 0; }
      .uiwaves-input {
        width: 100%;
        box-sizing: border-box;
        border: 1px solid #c7d6e3;
        border-radius: 8px;
        padding: 9px;
        background: #ffffff;
        font: inherit;
        line-height: 1.4;
        resize: vertical;
      }
      .uiwaves-api-actions {
        display: flex;
        gap: 6px;
      }
      .uiwaves-send, .uiwaves-tool-btn {
        border: 0;
        background: #0ac0cd;
        color: #fff;
        border-radius: 8px;
        padding: 8px 11px;
        cursor: pointer;
        font-weight: 600;
        margin-top: 5px;
      }
      .uiwaves-advanced-btn {
        border: 1px solid #c5d6e4;
        background: #f8fbff;
        color: #203548;
        border-radius: 8px;
        padding: 8px 10px;
        cursor: pointer;
        font-weight: 600;
      }
      .uiwaves-advanced-panel {
        display: none;
        margin-top: 8px;
      }
      .uiwaves-advanced-panel.open {
        display: grid;
        gap: 6px;
      }
      .uiwaves-field-label {
        font-size: 11px;
        color: #50626f;
      }
      .uiwaves-method,
      .uiwaves-headers {
        border: 1px solid #c5d3de;
        border-radius: 8px;
        padding: 7px 8px;
        font: inherit;
      }
      .uiwaves-headers {
        resize: vertical;
        min-height: 68px;
      }
      .uiwaves-toolbar {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 7px;
      }
      .uiwaves-toast-wrap {
        position: absolute;
        right: 0;
        bottom: 74px;
        display: grid;
        gap: 6px;
      }
      .uiwaves-toast {
        background: linear-gradient(140deg, #0f5b8d, #146da6);
        color: #fff;
        padding: 9px 11px;
        border-radius: 9px;
        font-size: 12px;
        box-shadow: 0 10px 20px rgba(15, 91, 141, 0.3);
      }
      .uiwaves-toast-error { background: #9f2f2f; }
      .uiwaves-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(11, 25, 36, 0.45);
        display: none;
        z-index: 10000;
      }
      .uiwaves-modal-backdrop.open {
        display: block;
      }
      .uiwaves-modal {
        position: absolute;
        top: 8vh;
        left: 50%;
        transform: translateX(-50%);
        width: min(92vw, 680px);
        height: min(78vh, 760px);
        background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
        border-radius: 14px;
        border: 1px solid #d6e3ee;
        box-shadow: 0 20px 46px rgba(16, 30, 42, 0.26);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .uiwaves-modal-content {
        padding: 14px 14px 10px;
        overflow: auto;
        flex: 1;
      }
      .uiwaves-modal-drag-handle {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        cursor: move;
        user-select: none;
        margin-bottom: 8px;
      }
      .uiwaves-modal-title {
        margin: 0;
        font-size: 15px;
      }
      .uiwaves-modal-drag-hint {
        font-size: 11px;
        color: #6f8090;
      }
      .uiwaves-modal-subtitle {
        margin: 0 0 10px;
        font-size: 12px;
        color: #50626f;
      }
      .uiwaves-command-tabs {
        display: flex;
        gap: 8px;
        margin: 0 0 10px;
      }
      .uiwaves-command-tab {
        border: 1px solid #bfd0dd;
        background: #f5f9fc;
        color: #1d2730;
        border-radius: 999px;
        font-size: 12px;
        padding: 6px 12px;
        cursor: pointer;
      }
      .uiwaves-command-tab.active {
        border-color: #07a0a8;
        background: #07a0a8;
        color: #fff;
      }
      .uiwaves-command-list {
        margin: 0;
        padding-left: 0;
        display: grid;
        gap: 5px;
        font-size: 12px;
        list-style: none;
      }
      .uiwaves-command-item {
        border: 1px solid #d8e4ee;
        border-radius: 8px;
        padding: 9px;
        display: grid;
        grid-auto-flow: column;
        gap: 8px;
        background: #ffffff;
      }
      .uiwaves-command-text {
        margin: 0;
        color: #1d2730;
        font-family: ui-monospace, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      }
      .uiwaves-command-text-editable {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .uiwaves-inline-select,
      .uiwaves-inline-input {
        border: 1px solid #b9cadd;
        border-radius: 6px;
        font-size: 12px;
        font-family: inherit;
        background: #ffffff;
        color: #1d2730;
        height: 28px;
        padding: 0 8px;
      }
      .uiwaves-inline-select {
        min-width: 120px;
      }
      .uiwaves-inline-input {
        width: 100px;
      }
      .uiwaves-command-actions {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
        flex-wrap: wrap;
      }
      .uiwaves-command-action-btn {
        border-radius: 6px;
        border: 1px solid #b9c9d6;
        padding: 6px 8px;
        font-size: 11px;
        cursor: pointer;
        background: #fff;
        color: #1d2730;
        height: 2rem;
      }
      .run-btn{
        border-color: #07a0a8;
        background: #07a0a8;
        color: #fff;
      }
      .uiwaves-modal-actions {
        border-top: 1px solid #e4ecf2;
        background: #fff;
        padding: 10px 14px;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        position: sticky;
        bottom: 0;
      }
      .uiwaves-modal-btn {
        border-radius: 8px;
        border: 1px solid #b9c9d6;
        padding: 7px 10px;
        font-size: 12px;
        cursor: pointer;
        background: #fff;
        color: #1d2730;
      }
      .uiwaves-modal-btn.primary {
        border: 0;
        background: #0f5b8d;
        color: #fff;
      }
      .uiwaves-details-panel {
        position: fixed;
        top: 0;
        right: 0;
        width: 420px;
        max-width: 92vw;
        min-width: 320px;
        height: 100vh;
        background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
        border-left: 1px solid #d7e3ee;
        box-shadow: -12px 0 30px rgba(16, 30, 42, 0.2);
        transform: translateX(100%);
        transition: transform 220ms ease;
        z-index: 10001;
        display: flex;
        flex-direction: column;
      }
      .uiwaves-details-panel.compare-mode {
        left: 0;
        right: 0;
        width: 100vw;
        max-width: 100vw;
        min-width: 100vw;
        border-left: 0;
        box-shadow: 0 0 0 1px #d7e3ee, 0 16px 36px rgba(16, 30, 42, 0.24);
      }
      .uiwaves-details-panel.open {
        transform: translateX(0);
      }
      .uiwaves-details-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 14px;
        border-bottom: 1px solid #e4ecf2;
      }
      .uiwaves-details-resize-handle {
        position: absolute;
        left: 0;
        top: 0;
        width: 10px;
        height: 100%;
        transform: translateX(-50%);
        cursor: ew-resize;
        background: transparent;
      }
      .uiwaves-details-panel.compare-mode .uiwaves-details-resize-handle {
        display: none;
      }
      .uiwaves-details-heading {
        margin: 0;
        font-size: 16px;
      }
      .uiwaves-compare-tabs {
        display: none;
        gap: 12px;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        padding: 10px 14px;
        border-bottom: 0;
        background: #f7fbff;
        overflow: auto;
        flex: 1;
      }
      .uiwaves-compare-tab {
        display: grid;
        grid-template-rows: auto 1fr;
        border: 1px solid #d4e0ec;
        background: #ffffff;
        color: #1d2730;
        border-radius: 12px;
        min-height: 240px;
        overflow: hidden;
        box-shadow: 0 8px 24px rgba(16, 30, 42, 0.12);
      }
      .uiwaves-compare-tab-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-bottom: 1px solid #e7eef4;
        background: linear-gradient(180deg, #f8fbff 0%, #f1f7fc 100%);
      }
      .uiwaves-compare-tab-label {
        margin: 0;
        font-size: 12px;
        font-weight: 700;
        color: #17324a;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .uiwaves-compare-tab-close {
        border: 1px solid #c4d4e2;
        background: #ffffff;
        color: #274763;
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        width: 24px;
        height: 24px;
        border-radius: 50%;
      }
      .uiwaves-compare-tab-body {
        padding: 10px;
        overflow: auto;
        display: grid;
        gap: 8px;
      }
      .uiwaves-details-close {
        border: 1px solid #b9c9d6;
        background: #fff;
        color: #1d2730;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        cursor: pointer;
        font-size: 18px;
        line-height: 1;
      }
      .uiwaves-details-body {
        padding: 12px 14px 18px;
        overflow: auto;
        display: grid;
        gap: 10px;
      }
      .uiwaves-detail-item {
        border: 1px solid #dde8f2;
        border-radius: 10px;
        padding: 10px;
        background: linear-gradient(180deg, #ffffff 0%, #f8fbfe 100%);
      }
      .uiwaves-detail-title {
        margin: 0 0 6px;
        font-size: 11px;
        color: #526575;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .uiwaves-detail-value {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-word;
        font-family: "IBM Plex Mono", Menlo, Monaco, Consolas, "Courier New", monospace;
        font-size: 12px;
        color: #1d2730;
      }
      .uiwaves-detail-object-grid {
        display: grid;
        grid-template-columns: minmax(90px, 36%) 1fr;
        border: 1px solid #dce5ec;
        border-radius: 8px;
        overflow: hidden;
      }
      .uiwaves-detail-object-key,
      .uiwaves-detail-object-value {
        padding: 8px;
        border-bottom: 1px solid #e8eff5;
      }
      .uiwaves-detail-object-key {
        background: #eef5fb;
        font-size: 11px;
        color: #425566;
        font-weight: 600;
      }
      .uiwaves-detail-object-value {
        background: #ffffff;
        font-size: 12px;
        color: #1d2730;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .uiwaves-detail-object-grid > div:nth-last-child(-n + 2) {
        border-bottom: 0;
      }
      .uiwaves-detail-list {
        margin: 0;
        padding-left: 18px;
        display: grid;
        gap: 6px;
      }
      .uiwaves-detail-list-item {
        font-size: 12px;
        color: #1d2730;
        white-space: pre-wrap;
        word-break: break-word;
      }
      `
    );
  }

  private createCommandsModal(): {
    backdrop: HTMLDivElement;
    dialog: HTMLDivElement;
    list: HTMLOListElement;
    dragHandle: HTMLDivElement;
    subtitle: HTMLParagraphElement;
    defaultTabButton: HTMLButtonElement;
    themeTabButton: HTMLButtonElement;
  } {
    const backdrop = DOMUtils.createElement("div", "uiwaves-modal-backdrop");
    const modal = DOMUtils.createElement("div", "uiwaves-modal");
    const content = DOMUtils.createElement("div", "uiwaves-modal-content");
    const dragHandle = DOMUtils.createElement("div", "uiwaves-modal-drag-handle");
    const title = DOMUtils.createElement("h4", "uiwaves-modal-title", "Supported Commands");
    const dragHint = DOMUtils.createElement("span", "uiwaves-modal-drag-hint", "Drag");
    dragHandle.append(title, dragHint);
    const subtitle = DOMUtils.createElement(
      "p",
      "uiwaves-modal-subtitle",
      "Generated from current table columns."
    ) as HTMLParagraphElement;

    const tabWrap = DOMUtils.createElement("div", "uiwaves-command-tabs");
    const defaultTabButton = DOMUtils.createElement("button", "uiwaves-command-tab active", "Default") as HTMLButtonElement;
    defaultTabButton.type = "button";
    const themeTabButton = DOMUtils.createElement("button", "uiwaves-command-tab", "Change Theme") as HTMLButtonElement;
    themeTabButton.type = "button";
    tabWrap.append(defaultTabButton, themeTabButton);

    const list = DOMUtils.createElement("ol", "uiwaves-command-list");

    const actions = DOMUtils.createElement("div", "uiwaves-modal-actions");
    const undoButton = DOMUtils.createElement("button", "uiwaves-modal-btn", "Undo");
    undoButton.type = "button";
    undoButton.addEventListener("click", () => {
      this.options.onUndo();
      this.refreshCardsViewButtonState(this.options.onIsCardsViewEnabled());
      this.notify("Undo complete");
    });

    const closeButton = DOMUtils.createElement("button", "uiwaves-modal-btn", "Close");
    closeButton.type = "button";
    closeButton.addEventListener("click", () => this.closeCommandsModal());

    actions.append(undoButton, closeButton);
    content.append(dragHandle, subtitle, tabWrap, list);
    modal.append(content, actions);
    backdrop.appendChild(modal);

    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) {
        this.closeCommandsModal();
      }
    });

    return { backdrop, dialog: modal, list, dragHandle, subtitle, defaultTabButton, themeTabButton };
  }

  private openCommandsModal(): void {
    this.activeCommandsTab = "default";
    this.renderCommandsForActiveTab();

    this.commandsModal.classList.add("open");
    this.centerCommandsModal();
  }

  private renderCommandsForActiveTab(): void {
    const commands =
      this.activeCommandsTab === "default"
        ? this.options.onRequestCommandList()
        : this.options.onRequestThemeCommandList();

    this.defaultTabButton.classList.toggle("active", this.activeCommandsTab === "default");
    this.themeTabButton.classList.toggle("active", this.activeCommandsTab === "theme");

    this.commandsSubtitle.textContent =
      this.activeCommandsTab === "default"
        ? "Generated from current table columns."
        : "Theme prompts for visual styling.";

    this.commandsList.innerHTML = "";
    commands.forEach((command) => {
      const commandItem = DOMUtils.createElement("li", "uiwaves-command-item");
      const rendered = this.renderInteractiveCommand(command, this.activeCommandsTab === "default");

      const actions = DOMUtils.createElement("div", "uiwaves-command-actions");
      const copyChatButton = DOMUtils.createElement("button", "uiwaves-command-action-btn", "Copy To Chat");
      copyChatButton.type = "button";
      copyChatButton.addEventListener("click", () => {
        this.promptInput.appendCommandValue(rendered.readCommand());
        this.promptInput.focusCommandInput();
        this.notify("Command appended to chat input.");
      });

      const runButton = DOMUtils.createElement("button", "uiwaves-command-action-btn run-btn", "Run");
      runButton.type = "button";
      runButton.addEventListener("click", () => {
        const finalCommand = rendered.readCommand();
        this.promptInput.setCommandValue(finalCommand);
        this.promptInput.focusCommandInput();
        this.addHistory(`> ${finalCommand}`);
        this.options.onPrompt(finalCommand);
        this.refreshCardsViewButtonState(this.options.onIsCardsViewEnabled());
        this.notify("Command executed.");
      });

      actions.append(copyChatButton, runButton);
      commandItem.append(rendered.view, actions);
      this.commandsList.appendChild(commandItem);
    });
  }

  private renderInteractiveCommand(command: string, enableTemplating: boolean): RenderedCommandItem {
    if (!enableTemplating) {
      const text = DOMUtils.createElement("p", "uiwaves-command-text", command);
      return { view: text, readCommand: () => command };
    }

    const columns = this.options.onRequestColumns();
    const selectFromColumns = (currentValue: string): HTMLSelectElement => {
      const select = DOMUtils.createElement("select", "uiwaves-inline-select") as HTMLSelectElement;
      const hasCurrent = columns.some((column) => column.toLowerCase() === currentValue.toLowerCase());

      if (!hasCurrent) {
        const fallback = document.createElement("option");
        fallback.value = currentValue;
        fallback.textContent = currentValue;
        select.appendChild(fallback);
      }

      columns.forEach((column) => {
        const option = document.createElement("option");
        option.value = column;
        option.textContent = column;
        select.appendChild(option);
      });

      select.value = hasCurrent ? columns.find((column) => column.toLowerCase() === currentValue.toLowerCase()) ?? currentValue : currentValue;
      return select;
    };

    const inlineInput = (currentValue: string): HTMLInputElement => {
      const input = DOMUtils.createElement("input", "uiwaves-inline-input") as HTMLInputElement;
      input.value = currentValue;
      input.placeholder = "value";
      return input;
    };

    const inlineColorInput = (currentValue: string): HTMLInputElement => {
      const input = DOMUtils.createElement("input", "uiwaves-inline-input") as HTMLInputElement;
      input.value = currentValue;
      input.placeholder = "color";
      return input;
    };

    const tokens: Array<string | HTMLElement> = [];
    let readCommand = () => command;

    const showValueLike = command.match(/^Show\s+(.+?)\s+value\s+(.+?)\s+in\s+(.+?)\s+color$/i);
    if (showValueLike) {
      const select = selectFromColumns(showValueLike[1]);
      const valueInput = inlineInput(showValueLike[2]);
      const colorInput = inlineColorInput(showValueLike[3]);
      tokens.push("Show ", select, " value ", valueInput, " in ", colorInput, " color");
      readCommand = () =>
        `Show ${select.value} value ${valueInput.value.trim() || "1"} in ${colorInput.value.trim() || "red"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const addSignLike = command.match(/^Add\s+(.+?)\s+(before|after)\s+(?:the\s+)?(.+?)(?:\s+column)?$/i);
    if (addSignLike) {
      const signInput = inlineInput(addSignLike[1]);
      const position = addSignLike[2].toLowerCase() as "before" | "after";
      const select = selectFromColumns(addSignLike[3]);
      tokens.push("Add ", signInput, ` ${position} the `, select);
      readCommand = () => {
        const signValue = signInput.value === "" ? "$" : signInput.value;
        return `Add ${signValue} ${position} the ${select.value}`;
      };
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const compareLike = command.match(/^Compare these records\s*-\s*(.+)$/i);
    if (compareLike) {
      const rawValues = compareLike[1]
        .split(",")
        .map((value) => value.trim())
        .filter((value) => value.length > 0);
      const defaults = rawValues.length > 0 ? rawValues : ["Record A", "Record B"];
      const inputs = defaults.map((value) => inlineInput(value));
      tokens.push("Compare these records - ");
      inputs.forEach((input, index) => {
        if (index > 0) {
          tokens.push(", ");
        }
        tokens.push(input);
      });
      readCommand = () =>
        `Compare these records - ${inputs
          .map((input, index) => input.value.trim() || defaults[index] || `Record ${index + 1}`)
          .join(", ")}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const highlightLessThanLike = command.match(/^Highlight\s+(.+?)\s+less\s+than\s+(.+?)(?:\s+with\s+(.+?)\s+color)?$/i);
    if (highlightLessThanLike) {
      const select = selectFromColumns(highlightLessThanLike[1]);
      const thresholdInput = inlineInput(highlightLessThanLike[2]);
      const colorInput = inlineColorInput(highlightLessThanLike[3] ?? "yellow");
      tokens.push("Highlight ", select, " less than ", thresholdInput, " with ", colorInput, " color");
      readCommand = () =>
        `Highlight ${select.value} less than ${thresholdInput.value.trim() || "5"} with ${colorInput.value.trim() || "yellow"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const highlightLike = command.match(/^Highlight\s+(.+?)\s+rows?(?:\s+with\s+(.+?)\s+color)?$/i);
    if (highlightLike) {
      const valueInput = inlineInput(highlightLike[1]);
      const hasColor = Boolean(highlightLike[2]);
      const colorInput = inlineColorInput(highlightLike[2] ?? "yellow");
      tokens.push("Highlight ", valueInput, " rows");
      if (hasColor) {
        tokens.push(" with ", colorInput, " color");
      }
      readCommand = () => {
        const condition = valueInput.value.trim() || "1";
        if (!hasColor) {
          return `Highlight ${condition} rows`;
        }
        return `Highlight ${condition} rows with ${colorInput.value.trim() || "yellow"} color`;
      };
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const makeValueLike = command.match(/^Make\s+(.+?)\s+values?\s+(.+?)\s+color$/i);
    if (makeValueLike) {
      const valueInput = inlineInput(makeValueLike[1]);
      const colorInput = inlineColorInput(makeValueLike[2]);
      tokens.push("Make ", valueInput, " values ", colorInput, " color");
      readCommand = () =>
        `Make ${valueInput.value.trim() || "1"} values ${colorInput.value.trim() || "red"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const searchLike = command.match(/^Search\s+(.+)$/i);
    if (searchLike) {
      const valueInput = inlineInput(searchLike[1]);
      tokens.push("Search ", valueInput);
      readCommand = () => `Search ${valueInput.value.trim() || "1"}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const borderColorLike = command.match(/^Change table border color to\s+(.+?)\s+color$/i);
    if (borderColorLike) {
      const colorInput = inlineColorInput(borderColorLike[1]);
      tokens.push("Change table border color to ", colorInput, " color");
      readCommand = () => `Change table border color to ${colorInput.value.trim() || "gray"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const headerTextColorLike = command.match(/^Make\s+Header\s+text\s+color\s+to\s+(.+?)\s+color$/i);
    if (headerTextColorLike) {
      const colorInput = inlineColorInput(headerTextColorLike[1]);
      tokens.push("Make Header text color to ", colorInput, " color");
      readCommand = () => `Make Header text color to ${colorInput.value.trim() || "blue"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const headerBackgroundLike = command.match(/^Make\s+header\s+background\s+(.+)$/i);
    if (headerBackgroundLike) {
      const defaultColor = headerBackgroundLike[1].replace(/\s+color$/i, "");
      const colorInput = inlineColorInput(defaultColor);
      tokens.push("Make header background ", colorInput);
      readCommand = () => `Make header background ${colorInput.value.trim() || "red"}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const makeColumnBackgroundLike = command.match(/^Make\s+(.+?)\s+background\s+color\s+to\s+(.+?)\s+color$/i);
    if (makeColumnBackgroundLike) {
      const select = selectFromColumns(makeColumnBackgroundLike[1]);
      const colorInput = inlineColorInput(makeColumnBackgroundLike[2]);
      tokens.push("Make ", select, " background color to ", colorInput, " color");
      readCommand = () =>
        `Make ${select.value} background color to ${colorInput.value.trim() || "yellow"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const makeColumnColorLike = command.match(/^Make\s+(.+?)\s+(.+?)\s+color$/i);
    if (makeColumnColorLike) {
      const select = selectFromColumns(makeColumnColorLike[1]);
      const colorInput = inlineColorInput(makeColumnColorLike[2]);
      tokens.push("Make ", select, " ", colorInput, " color");
      readCommand = () => `Make ${select.value} ${colorInput.value.trim() || "yellow"} color`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const removeLike = command.match(/^(Remove|Delete|Hide|Show)\s+(.+?)(?:\s+column)?$/i);
    if (removeLike) {
      const verb = removeLike[1];
      const column = removeLike[2];
      const select = selectFromColumns(column);
      tokens.push(`${verb} `, select);
      if (/\s+column$/i.test(command)) {
        tokens.push(" column");
      }
      readCommand = () => `${verb} ${select.value}${/\s+column$/i.test(command) ? " column" : ""}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const sortLike = command.match(/^Sort by\s+(.+?)\s+(ascending|descending)$/i);
    if (sortLike) {
      const select = selectFromColumns(sortLike[1]);
      const direction = sortLike[2];
      tokens.push("Sort by ", select, ` ${direction}`);
      readCommand = () => `Sort by ${select.value} ${direction}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const groupLike = command.match(/^Group by\s+(.+)$/i);
    if (groupLike) {
      const select = selectFromColumns(groupLike[1]);
      tokens.push("Group by ", select);
      readCommand = () => `Group by ${select.value}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const filterLike = command.match(
      /^Filter\s+(.+?)\s+(equals|contains|greater than|less than|not equals)\s+(.+)$/i
    );
    if (filterLike) {
      const select = selectFromColumns(filterLike[1]);
      const operator = filterLike[2];
      const valueInput = inlineInput(filterLike[3]);
      tokens.push("Filter ", select, ` ${operator} `, valueInput);
      readCommand = () => `Filter ${select.value} ${operator} ${valueInput.value.trim() || "1"}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const renameLike = command.match(/^Rename\s+(.+?)\s+to\s+(.+)$/i);
    if (renameLike) {
      const select = selectFromColumns(renameLike[1]);
      const newNameInput = inlineInput(renameLike[2]);
      tokens.push("Rename ", select, " to ", newNameInput);
      readCommand = () => `Rename ${select.value} to ${newNameInput.value.trim() || renameLike[2]}`;
      return this.buildRenderedCommand(tokens, readCommand);
    }

    const text = DOMUtils.createElement("p", "uiwaves-command-text", command);
    return { view: text, readCommand: () => command };
  }

  private buildRenderedCommand(parts: Array<string | HTMLElement>, readCommand: () => string): RenderedCommandItem {
    const container = DOMUtils.createElement("p", "uiwaves-command-text uiwaves-command-text-editable");
    parts.forEach((part) => {
      if (typeof part === "string") {
        container.appendChild(document.createTextNode(part));
      } else {
        container.appendChild(part);
      }
    });
    return { view: container, readCommand };
  }

  private closeCommandsModal(): void {
    this.commandsModal.classList.remove("open");
    this.onCommandsModalDragEnd();
  }

  private async copyCommandToClipboard(command: string): Promise<void> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(command);
        this.notify("Command copied to clipboard.");
        return;
      }

      const fallback = document.createElement("textarea");
      fallback.value = command;
      fallback.style.position = "fixed";
      fallback.style.opacity = "0";
      document.body.appendChild(fallback);
      fallback.focus();
      fallback.select();

      const copied = document.execCommand("copy");
      fallback.remove();
      if (copied) {
        this.notify("Command copied to clipboard.");
        return;
      }

      this.notify("Failed to copy command to clipboard.", true);
    } catch {
      this.notify("Failed to copy command to clipboard.", true);
    }
  }

  private centerCommandsModal(): void {
    this.commandsDialog.style.top = "8vh";
    this.commandsDialog.style.left = "50%";
    this.commandsDialog.style.transform = "translateX(-50%)";
  }

  private onCommandsModalDragStart(event: MouseEvent): void {
    if (!this.commandsModal.classList.contains("open")) {
      return;
    }

    const rect = this.commandsDialog.getBoundingClientRect();
    this.isDraggingCommandsModal = true;
    this.dragOffsetX = event.clientX - rect.left;
    this.dragOffsetY = event.clientY - rect.top;
    this.commandsDialog.style.transform = "none";
    this.commandsDialog.style.left = `${rect.left}px`;
    this.commandsDialog.style.top = `${rect.top}px`;
  }

  private onCommandsModalDragMove(event: MouseEvent): void {
    if (!this.isDraggingCommandsModal) {
      return;
    }

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const rect = this.commandsDialog.getBoundingClientRect();

    const nextLeft = event.clientX - this.dragOffsetX;
    const nextTop = event.clientY - this.dragOffsetY;

    const maxLeft = Math.max(0, viewportWidth - rect.width);
    const maxTop = Math.max(0, viewportHeight - rect.height);

    const clampedLeft = Math.min(Math.max(0, nextLeft), maxLeft);
    const clampedTop = Math.min(Math.max(0, nextTop), maxTop);

    this.commandsDialog.style.left = `${clampedLeft}px`;
    this.commandsDialog.style.top = `${clampedTop}px`;
  }

  private onCommandsModalDragEnd(): void {
    this.isDraggingCommandsModal = false;
  }

  private onPopupDragStart(event: MouseEvent): void {
    this.isDraggingPopup = true;
    this.movedDuringCurrentDrag = false;
    this.popupDragStartX = event.clientX;
    this.popupDragStartY = event.clientY;

    const rect = this.root.getBoundingClientRect();
    this.popupDragOffsetX = event.clientX - rect.left;
    this.popupDragOffsetY = event.clientY - rect.top;

    this.root.style.right = "auto";
    this.root.style.bottom = "auto";
    this.root.style.left = `${rect.left}px`;
    this.root.style.top = `${rect.top}px`;
  }

  private onPopupDragMove(event: MouseEvent): void {
    if (!this.isDraggingPopup) {
      return;
    }

    const deltaX = event.clientX - this.popupDragStartX;
    const deltaY = event.clientY - this.popupDragStartY;
    if (
      !this.movedDuringCurrentDrag &&
      Math.hypot(deltaX, deltaY) < FloatingAssistant.POPUP_DRAG_THRESHOLD_PX
    ) {
      return;
    }

    const rect = this.root.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const nextLeft = event.clientX - this.popupDragOffsetX;
    const nextTop = event.clientY - this.popupDragOffsetY;

    const clampedLeft = Math.min(Math.max(0, nextLeft), Math.max(0, viewportWidth - rect.width));
    const clampedTop = Math.min(Math.max(0, nextTop), Math.max(0, viewportHeight - rect.height));

    this.root.style.left = `${clampedLeft}px`;
    this.root.style.top = `${clampedTop}px`;
    this.movedDuringCurrentDrag = true;
  }

  private onPopupDragEnd(): void {
    if (this.isDraggingPopup && this.movedDuringCurrentDrag) {
      this.hasUserMovedPopup = true;
      this.suppressNextButtonClick = true;
    }
    this.isDraggingPopup = false;
  }

  private positionAtTableTopRight(): void {
    if (
      this.hasUserMovedPopup ||
      this.isDraggingPopup ||
      this.options.onIsCardsViewEnabled()
    ) {
      return;
    }

    const anchor = this.options.anchorElement;
    if (!anchor) {
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const buttonSize = 58;
    const margin = 6;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const left = Math.min(
      Math.max(0, rect.right - buttonSize / 2),
      Math.max(0, viewportWidth - buttonSize - margin)
    );
    const top = Math.min(
      Math.max(0, rect.top - buttonSize / 2),
      Math.max(0, viewportHeight - buttonSize - margin)
    );

    this.root.style.left = `${left}px`;
    this.root.style.top = `${top}px`;
    this.root.style.right = "auto";
    this.root.style.bottom = "auto";
  }

  private isLikelyRawJson(value: string): boolean {
    const trimmed = value.trim();
    return (trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"));
  }

  private createDetailsPanel(): {
    panel: HTMLDivElement;
    heading: HTMLHeadingElement;
    tabs: HTMLDivElement;
    body: HTMLDivElement;
    resizeHandle: HTMLDivElement;
  } {
    const panel = DOMUtils.createElement("div", "uiwaves-details-panel");
    const resizeHandle = DOMUtils.createElement("div", "uiwaves-details-resize-handle");
    const header = DOMUtils.createElement("div", "uiwaves-details-header");
    const heading = DOMUtils.createElement("h4", "uiwaves-details-heading", "Row Details");
    const close = DOMUtils.createElement("button", "uiwaves-details-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close details");
    close.addEventListener("click", () => {
      panel.classList.remove("open", "compare-mode");
      this.compareTabs = [];
      this.detailsTabs.innerHTML = "";
      this.detailsTabs.style.display = "none";
      this.detailsBody.style.display = "grid";
    });

    header.append(heading, close);

    const tabs = DOMUtils.createElement("div", "uiwaves-compare-tabs");
    const body = DOMUtils.createElement("div", "uiwaves-details-body");
    panel.append(resizeHandle, header, tabs, body);
    return { panel, heading, tabs, body, resizeHandle };
  }

  private onDetailsResizeStart(event: MouseEvent): void {
    event.preventDefault();
    this.isResizingDetailsPanel = true;
    this.detailsResizeStartX = event.clientX;
    const currentWidth = Number.parseFloat(this.detailsPanel.style.width);
    this.detailsResizeStartWidth = Number.isFinite(currentWidth) && currentWidth > 0 ? currentWidth : 420;
  }

  private onDetailsResizeMove(event: MouseEvent): void {
    if (!this.isResizingDetailsPanel) {
      return;
    }

    const deltaX = this.detailsResizeStartX - event.clientX;
    const nextWidth = this.detailsResizeStartWidth + deltaX;
    const maxWidth = Math.max(320, window.innerWidth - 40);
    const clampedWidth = Math.min(Math.max(320, nextWidth), maxWidth);
    this.detailsPanel.style.width = `${clampedWidth}px`;
  }

  private onDetailsResizeEnd(): void {
    this.isResizingDetailsPanel = false;
  }

  private renderCompareTabs(): void {
    this.detailsTabs.innerHTML = "";

    this.compareTabs.forEach((tab, index) => {
      const tabPanel = DOMUtils.createElement("section", "uiwaves-compare-tab");
      const tabHeader = DOMUtils.createElement("div", "uiwaves-compare-tab-header");
      const label = DOMUtils.createElement("p", "uiwaves-compare-tab-label", tab.title);
      const closeButton = DOMUtils.createElement("button", "uiwaves-compare-tab-close", "×") as HTMLButtonElement;
      closeButton.type = "button";
      closeButton.setAttribute("aria-label", `Close ${tab.title}`);
      closeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        this.closeCompareTab(index);
      });

      const tabBody = DOMUtils.createElement("div", "uiwaves-compare-tab-body");
      this.renderFields(tab.fields, tabBody);

      tabHeader.append(label, closeButton);
      tabPanel.append(tabHeader, tabBody);
      this.detailsTabs.appendChild(tabPanel);
    });
  }

  private closeCompareTab(index: number): void {
    if (index < 0 || index >= this.compareTabs.length) {
      return;
    }

    this.compareTabs.splice(index, 1);

    if (this.compareTabs.length === 0) {
      this.detailsPanel.classList.remove("open", "compare-mode");
      this.detailsTabs.innerHTML = "";
      this.detailsBody.innerHTML = "";
      this.detailsBody.style.display = "grid";
      return;
    }

    this.renderCompareTabs();
  }

  private renderFields(fields: Array<{ title: string; value: string }>, target?: HTMLDivElement): void {
    const container = target ?? this.detailsBody;
    container.innerHTML = "";
    fields.forEach((field) => {
      const item = DOMUtils.createElement("div", "uiwaves-detail-item");
      const title = DOMUtils.createElement("p", "uiwaves-detail-title", field.title);
      item.appendChild(title);

      const parsedValue = this.tryParseStructuredField(field.value);
      if (Array.isArray(parsedValue)) {
        item.appendChild(this.renderArrayDetail(parsedValue));
      } else if (this.isRecord(parsedValue)) {
        item.appendChild(this.renderObjectDetail(parsedValue));
      } else {
        const value = DOMUtils.createElement("pre", "uiwaves-detail-value", field.value || "-");
        item.appendChild(value);
      }

      container.appendChild(item);
    });
  }

  private renderObjectDetail(record: Record<string, unknown>): HTMLDivElement {
    const grid = DOMUtils.createElement("div", "uiwaves-detail-object-grid");
    Object.entries(record).forEach(([key, value]) => {
      const keyEl = DOMUtils.createElement("div", "uiwaves-detail-object-key", this.toReadableLabel(key));
      const valueText = this.stringifyStructuredValue(value);
      const valueEl = DOMUtils.createElement("div", "uiwaves-detail-object-value", valueText);
      grid.append(keyEl, valueEl);
    });
    return grid;
  }

  private renderArrayDetail(items: unknown[]): HTMLOListElement {
    const list = DOMUtils.createElement("ol", "uiwaves-detail-list");
    if (items.length === 0) {
      list.appendChild(DOMUtils.createElement("li", "uiwaves-detail-list-item", "(empty list)"));
      return list;
    }

    items.forEach((item) => {
      const listItem = DOMUtils.createElement("li", "uiwaves-detail-list-item");
      if (this.isRecord(item)) {
        listItem.appendChild(this.renderObjectDetail(item));
      } else {
        listItem.textContent = this.stringifyStructuredValue(item);
      }
      list.appendChild(listItem);
    });

    return list;
  }

  private tryParseStructuredField(value: string): unknown {
    const trimmed = value.trim();
    if (!trimmed) {
      return value;
    }

    const looksLikeJson =
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"));

    if (!looksLikeJson) {
      return value;
    }

    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }

  private stringifyStructuredValue(value: unknown): string {
    if (value === null || value === undefined) {
      return "-";
    }
    if (typeof value === "string") {
      return value;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }

  private toReadableLabel(key: string): string {
    const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
    if (!spaced) {
      return "Value";
    }
    return spaced
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(" ");
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  private refreshCardsViewButtonState(enabled: boolean): void {
    this.cardsViewButton.classList.toggle("active", enabled);
    this.cardsViewButton.textContent = enabled ? "Cards View" : "Cards View";
  }

  private async handleExport(format: "pdf" | "excel"): Promise<void> {
    this.exportMenu.classList.remove("open");
    try {
      await this.options.onExport(format);
      this.notify(`Exported ${format.toUpperCase()} successfully.`);
    } catch (error) {
      this.notify(`Failed to export ${format.toUpperCase()}.`, true);
      if (error) {
        console.error(error);
      }
    }
  }
}
