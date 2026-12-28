import { DOMUtils } from "../utils/DOMUtils";

export interface ApiRequestPayload {
  source: string;
  method: string;
  headers: Record<string, string>;
}

interface PromptInputCallbacks {
  onSubmitPrompt: (value: string) => void;
  onSubmitApiRequest: (payload: ApiRequestPayload) => void;
  onValidationError?: (message: string) => void;
}

export class PromptInput {
  public readonly element: HTMLDivElement;
  private readonly commandInput: HTMLTextAreaElement;
  private readonly apiUrlInput: HTMLInputElement;
  private readonly methodSelect: HTMLSelectElement;
  private readonly headersInput: HTMLTextAreaElement;
  private readonly advancedPanel: HTMLDivElement;
  private readonly apiSection: HTMLDivElement;

  public constructor(private readonly callbacks: PromptInputCallbacks) {
    this.element = DOMUtils.createElement("div", "uiwaves-prompt-wrap");

    const apiSection = DOMUtils.createElement("div", "uiwaves-api-section");
    this.apiSection = apiSection;
    this.apiUrlInput = DOMUtils.createElement("input", "uiwaves-input") as HTMLInputElement;
    this.apiUrlInput.placeholder = "API URL or raw JSON";

    const sendButton = DOMUtils.createElement("button", "uiwaves-send", "Send");
    sendButton.type = "button";
    sendButton.addEventListener("click", () => this.submitApiRequest());

    const advancedButton = DOMUtils.createElement("button", "uiwaves-advanced-btn", "Advanced");
    advancedButton.type = "button";
    advancedButton.addEventListener("click", () => {
      this.advancedPanel.classList.toggle("open");
    });

    const apiActionWrap = DOMUtils.createElement("div", "uiwaves-api-actions");
    apiActionWrap.append(sendButton, advancedButton);

    const apiInputWrap = DOMUtils.createElement("div", "uiwaves-input-wrap");
    apiInputWrap.append(this.apiUrlInput, apiActionWrap);

    this.methodSelect = DOMUtils.createElement("select", "uiwaves-method") as HTMLSelectElement;
    ["GET", "POST", "PUT", "PATCH", "DELETE"].forEach((method) => {
      const option = document.createElement("option");
      option.value = method;
      option.textContent = method;
      this.methodSelect.appendChild(option);
    });

    this.headersInput = DOMUtils.createElement("textarea", "uiwaves-headers") as HTMLTextAreaElement;
    this.headersInput.placeholder = "Header-Key: Header-Value";
    this.headersInput.rows = 3;

    const methodLabel = DOMUtils.createElement("label", "uiwaves-field-label", "Request Type");
    const headersLabel = DOMUtils.createElement("label", "uiwaves-field-label", "Headers");

    const advancedPanel = DOMUtils.createElement("div", "uiwaves-advanced-panel");
    advancedPanel.append(methodLabel, this.methodSelect, headersLabel, this.headersInput);
    this.advancedPanel = advancedPanel;

    apiSection.append(apiInputWrap, this.advancedPanel);

    const commandSection = DOMUtils.createElement("div", "uiwaves-command-section");
    this.commandInput = DOMUtils.createElement("textarea", "uiwaves-input") as HTMLTextAreaElement;
    this.commandInput.placeholder = "Ask anything about this table…";
    this.commandInput.rows = 2;

    const commandButton = DOMUtils.createElement("button", "uiwaves-tool-btn", "Run");
    commandButton.type = "button";
    commandButton.addEventListener("click", () => this.submitPrompt());

    const commandInputWrap = DOMUtils.createElement("div", "uiwaves-input-wrap");
    commandInputWrap.append(this.commandInput, commandButton);
    commandSection.append(commandInputWrap);

    this.apiUrlInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        this.submitApiRequest();
      }
    });

    this.commandInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        this.submitPrompt();
      }
    });

    this.element.append(apiSection, commandSection);
  }

  /** Shows or hides the "API URL or raw JSON" box. */
  public setDataLoadingVisible(visible: boolean): void {
    this.apiSection.hidden = !visible;
  }

  public setAvailableColumns(columns: string[]): void {
    void columns;
  }

  public clear(): void {
    this.commandInput.value = "";
  }

  public setCommandValue(value: string): void {
    this.commandInput.value = value;
  }

  public appendCommandValue(value: string, separator = "; "): void {
    const current = this.commandInput.value.trim();
    if (!current) {
      this.commandInput.value = value;
      return;
    }
    const needsSeparator = !current.endsWith(";");
    this.commandInput.value = needsSeparator
      ? `${current}${separator}${value}`
      : `${current} ${value}`;
  }

  public focusCommandInput(): void {
    this.commandInput.focus();
  }

  private submitPrompt(): void {
    const value = this.commandInput.value.trim();
    if (!value) {
      return;
    }
    this.callbacks.onSubmitPrompt(value);
    this.clear();
  }

  private submitApiRequest(): void {
    const source = this.apiUrlInput.value.trim();
    if (!source) {
      return;
    }

    const headers = this.parseHeaders(this.headersInput.value);
    if (!headers) {
      return;
    }

    this.callbacks.onSubmitApiRequest({
      source,
      method: this.methodSelect.value,
      headers
    });
  }

  private parseHeaders(rawHeaders: string): Record<string, string> | undefined {
    const headers: Record<string, string> = {};
    const lines = rawHeaders
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    for (const line of lines) {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex <= 0) {
        this.callbacks.onValidationError?.(
          `Invalid header format: '${line}'. Use 'Header-Key: Header-Value'.`
        );
        return undefined;
      }

      const key = line.slice(0, separatorIndex).trim();
      const value = line.slice(separatorIndex + 1).trim();
      if (!key || !value) {
        this.callbacks.onValidationError?.(
          `Invalid header format: '${line}'. Use 'Header-Key: Header-Value'.`
        );
        return undefined;
      }

      headers[key] = value;
    }

    return headers;
  }
}
