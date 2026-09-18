import { DOMUtils } from "../utils/DOMUtils";

interface ToolbarOptions {
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onClearHistory: () => void;
}

export class Toolbar {
  public readonly element: HTMLDivElement;

  public constructor(options: ToolbarOptions) {
    this.element = DOMUtils.createElement("div", "uiwaves-toolbar");
    this.element.append(
      this.createButton("Undo", options.onUndo),
      this.createButton("Redo", options.onRedo),
      this.createButton("Reset", options.onReset),
      this.createButton("Clear", options.onClearHistory)
    );
  }

  private createButton(label: string, onClick: () => void): HTMLButtonElement {
    const button = DOMUtils.createElement("button", "uiwaves-tool-btn", label) as HTMLButtonElement;
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  }
}
