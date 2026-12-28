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

export type CommandTab = "default" | "theme";

export interface AssistantFeatures {
  cardsView?: boolean;
  export?: boolean;
  dataLoading?: boolean;
  themes?: boolean;
}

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
  private readonly exportWrap: HTMLDivElement;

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
  private readonly cleanupFns: Array<() => void> = [];
  private readonly floatButton: HTMLButtonElement;

  public constructor(private readonly options: FloatingAssistantOptions) {

    this.root = DOMUtils.createElement("div", `uiwaves-assistant uiwaves-ui uiwaves-${options.position}`);
    this.root.dataset.theme = options.theme;

    const button = DOMUtils.createElement("button", "uiwaves-float-btn") as HTMLButtonElement;
    button.type = "button";
    button.title = "UWBot";
    button.setAttribute("aria-label", "Open UWBot assistant");
    button.setAttribute("aria-expanded", "false");
    button.append(DOMUtils.createElement("span", "uiwaves-float-mark", "UW"));
    this.floatButton = button;

    this.panel = DOMUtils.createElement("div", "uiwaves-panel");
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-label", "UWBot assistant");
    const header = DOMUtils.createElement("div", "uiwaves-header");
    const titleWrap = DOMUtils.createElement("div", "uiwaves-title-wrap");
    const brand = DOMUtils.createElement("span", "uiwaves-brand-mark", "UW");
    const titleText = DOMUtils.createElement("div", "uiwaves-title-text");
    const title = DOMUtils.createElement("h3", "uiwaves-title", "UWBot");
    const status = DOMUtils.createElement("span", "uiwaves-status", "Runs locally");
    titleText.append(title, status);
    titleWrap.append(brand, titleText);
    const headerActions = DOMUtils.createElement("div", "uiwaves-header-actions");

    this.cardsViewButton = DOMUtils.createElement(
      "button",
      "uiwaves-chip-btn uiwaves-toggle-cards",
      "Cards"
    ) as HTMLButtonElement;
    this.cardsViewButton.type = "button";
    this.cardsViewButton.title = "Toggle cards view";
    this.cardsViewButton.addEventListener("click", () => {
      const enabled = options.onToggleCardsView();
      this.refreshCardsViewButtonState(enabled);
      this.notify(enabled ? "Cards view enabled." : "Table view restored.");
    });

    const exportWrap = DOMUtils.createElement("div", "uiwaves-export-wrap");
    this.exportWrap = exportWrap;
    const exportButton = DOMUtils.createElement("button", "uiwaves-chip-btn uiwaves-export-btn", "Export") as HTMLButtonElement;
    exportButton.type = "button";
    exportButton.setAttribute("aria-haspopup", "menu");
    this.exportMenu = DOMUtils.createElement("div", "uiwaves-export-menu");
    this.exportMenu.setAttribute("role", "menu");

    const pdfOption = DOMUtils.createElement("button", "uiwaves-export-option", "PDF") as HTMLButtonElement;
    pdfOption.type = "button";
    pdfOption.setAttribute("role", "menuitem");
    pdfOption.addEventListener("click", async () => {
      await this.handleExport("pdf");
    });

    const excelOption = DOMUtils.createElement("button", "uiwaves-export-option", "Excel (CSV)") as HTMLButtonElement;
    excelOption.type = "button";
    excelOption.setAttribute("role", "menuitem");
    excelOption.addEventListener("click", async () => {
      await this.handleExport("excel");
    });

    this.exportMenu.append(pdfOption, excelOption);
    exportWrap.append(exportButton, this.exportMenu);

    exportButton.addEventListener("click", (event) => {
      event.stopPropagation();
      this.exportMenu.classList.toggle("open");
    });

    this.listen(document, "click", () => {
      this.exportMenu.classList.remove("open");
    });

    button.addEventListener("mousedown", (event) => this.onPopupDragStart(event));
    this.listen(document, "mousemove", (event) => this.onPopupDragMove(event as MouseEvent));
    this.listen(document, "mouseup", () => this.onPopupDragEnd());

    const viewCommandsButton = DOMUtils.createElement("button", "uiwaves-chip-btn uiwaves-view-commands", "Commands");
    viewCommandsButton.type = "button";
    viewCommandsButton.title = "View supported commands";
    viewCommandsButton.addEventListener("click", () => {
      this.showCommands("default");
    });

    const closePanelButton = DOMUtils.createElement("button", "uiwaves-icon-btn uiwaves-panel-close", "\u00d7") as HTMLButtonElement;
    closePanelButton.type = "button";
    closePanelButton.setAttribute("aria-label", "Close assistant");
    closePanelButton.addEventListener("click", () => this.close());

    headerActions.append(this.cardsViewButton, exportWrap, viewCommandsButton);
    header.append(titleWrap, closePanelButton, headerActions);

    const subtitle = DOMUtils.createElement(
      "p",
      "uiwaves-subtitle",
      "Ask in plain English to sort, filter, group or style this table, or load data from JSON or an API."
    );

    this.history = DOMUtils.createElement("ul", "uiwaves-history");
    this.history.setAttribute("aria-live", "polite");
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
    this.detailsPanel.classList.add("uiwaves-ui");
    this.detailsPanel.dataset.theme = options.theme;
    this.detailsHeading = detailsPanelParts.heading;
    this.detailsTabs = detailsPanelParts.tabs;
    this.detailsBody = detailsPanelParts.body;
    this.detailsResizeHandle = detailsPanelParts.resizeHandle;
    document.body.appendChild(this.detailsPanel);

    this.commandsDragHandle.addEventListener("mousedown", (event) => this.onCommandsModalDragStart(event));
    this.listen(document, "mousemove", (event) => this.onCommandsModalDragMove(event as MouseEvent));
    this.listen(document, "mouseup", () => this.onCommandsModalDragEnd());
    this.detailsResizeHandle.addEventListener("mousedown", (event) => this.onDetailsResizeStart(event));
    this.listen(document, "mousemove", (event) => this.onDetailsResizeMove(event as MouseEvent));
    this.listen(document, "mouseup", () => this.onDetailsResizeEnd());
    this.listen(document, "keydown", (event) => {
      if ((event as KeyboardEvent).key !== "Escape") {
        return;
      }
      if (this.commandsModal.classList.contains("open")) {
        this.hideCommands();
      } else if (this.detailsPanel.classList.contains("open")) {
        this.closeDetailsPanel();
      }
    });

    button.addEventListener("click", () => {
      if (this.suppressNextButtonClick) {
        this.suppressNextButtonClick = false;
        return;
      }
      this.toggle();
    });

    document.body.appendChild(this.root);
    this.positionAtTableTopRight();
    this.listen(window, "resize", () => {
      this.positionAtTableTopRight();
      this.placePanel();
    });
    this.listen(window, "scroll", () => {
      this.positionAtTableTopRight();
      this.placePanel();
    }, { passive: true });
    this.toast = new Toast(this.root);
  }

  /** Opens the assistant panel. */
  public open(): void {
    this.refreshCardsViewButtonState(this.options.onIsCardsViewEnabled());
    this.panel.classList.add("open");
    this.floatButton.setAttribute("aria-expanded", "true");
    this.placePanel();
  }

  /** Flips the panel above/left of the button when there is not enough room below/right. */
  private placePanel(): void {
    if (!this.isOpen()) {
      return;
    }
    const buttonRect = this.floatButton.getBoundingClientRect();
    const panelHeight = this.panel.offsetHeight || 560;
    const panelWidth = this.panel.offsetWidth || 400;
    const spaceBelow = window.innerHeight - buttonRect.bottom;
    const spaceAbove = buttonRect.top;
    this.panel.classList.toggle("uiwaves-panel-up", spaceBelow < panelHeight + 16 && spaceAbove > spaceBelow);
    this.panel.classList.toggle("uiwaves-panel-start", buttonRect.right - panelWidth < 8);
  }

  /** Closes the assistant panel. */
  public close(): void {
    this.panel.classList.remove("open");
    this.floatButton.setAttribute("aria-expanded", "false");
  }

  /** Toggles the assistant panel and returns whether it is now open. */
  public toggle(): boolean {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
    return this.isOpen();
  }

  public isOpen(): boolean {
    return this.panel.classList.contains("open");
  }

  /** Opens the commands catalog on the given tab. */
  public showCommands(tab: CommandTab = "default"): void {
    this.activeCommandsTab = tab;
    this.renderCommandsForActiveTab();
    this.commandsModal.classList.add("open");
    this.centerCommandsModal();
  }

  /** Closes the commands catalog. */
  public hideCommands(): void {
    this.closeCommandsModal();
  }

  public isCommandsOpen(): boolean {
    return this.commandsModal.classList.contains("open");
  }

  /** Opens the panel, optionally pre-fills the command input, and focuses it. */
  public focusPrompt(text?: string): void {
    this.open();
    if (text !== undefined) {
      this.promptInput.setCommandValue(text);
    }
    this.promptInput.focusCommandInput();
  }

  /** Shows or hides optional controls (used by permissions). */
  public setFeatures(features: AssistantFeatures): void {
    this.cardsViewButton.hidden = features.cardsView === false;
    this.exportWrap.hidden = features.export === false;
    this.themeTabButton.hidden = features.themes === false;
    this.promptInput.setDataLoadingVisible(features.dataLoading !== false);
    if (features.themes === false && this.activeCommandsTab === "theme") {
      this.activeCommandsTab = "default";
      this.refreshCommands();
    }
  }

  /** Re-renders the commands catalog if it is open (e.g. after new data is loaded). */
  public refreshCommands(): void {
    if (this.isCommandsOpen()) {
      this.renderCommandsForActiveTab();
    }
  }

  private listen(
    target: Document | Window,
    type: string,
    handler: (event: Event) => void,
    options?: AddEventListenerOptions
  ): void {
    target.addEventListener(type, handler, options);
    this.cleanupFns.push(() => target.removeEventListener(type, handler, options));
  }

  private closeDetailsPanel(): void {
    this.detailsPanel.classList.remove("open", "compare-mode");
    this.compareTabs = [];
    this.detailsTabs.innerHTML = "";
    this.detailsTabs.style.display = "none";
    this.detailsBody.style.display = "grid";
  }

  public addHistory(text: string): void {
    const item = DOMUtils.createElement("li", "uiwaves-history-item", text);
    this.history.prepend(item);
  }

  public notify(message: string, isError = false): void {
    this.toast.show(message, isError);
  }

  public destroy(): void {
    this.cleanupFns.splice(0).forEach((cleanup) => cleanup());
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
    const title = DOMUtils.createElement("h4", "uiwaves-modal-title", "Commands");
    const dragHint = DOMUtils.createElement("span", "uiwaves-modal-drag-hint", "Drag to move");
    dragHandle.append(title, dragHint);
    const subtitle = DOMUtils.createElement(
      "p",
      "uiwaves-modal-subtitle",
      "Generated from current table columns."
    ) as HTMLParagraphElement;

    const tabWrap = DOMUtils.createElement("div", "uiwaves-command-tabs");
    const defaultTabButton = DOMUtils.createElement("button", "uiwaves-command-tab active", "Table commands") as HTMLButtonElement;
    defaultTabButton.type = "button";
    const themeTabButton = DOMUtils.createElement("button", "uiwaves-command-tab", "Themes") as HTMLButtonElement;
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

    const closeButton = DOMUtils.createElement("button", "uiwaves-modal-btn primary", "Done");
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
        : "Restyle the whole table. Every theme can be undone.";

    this.commandsList.innerHTML = "";
    commands.forEach((command) => {
      const commandItem = DOMUtils.createElement("li", "uiwaves-command-item");
      const rendered = this.renderInteractiveCommand(command, this.activeCommandsTab === "default");

      const actions = DOMUtils.createElement("div", "uiwaves-command-actions");
      const copyChatButton = DOMUtils.createElement("button", "uiwaves-command-action-btn", "Add to chat");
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
    const buttonSize = 52;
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
    close.addEventListener("click", () => this.closeDetailsPanel());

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
