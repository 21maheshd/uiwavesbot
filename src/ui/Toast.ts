import { DOMUtils } from "../utils/DOMUtils";

export class Toast {
  private readonly container: HTMLDivElement;

  public constructor(parent: HTMLElement) {
    this.container = DOMUtils.createElement("div", "uiwaves-toast-wrap");
    this.container.setAttribute("role", "status");
    this.container.setAttribute("aria-live", "polite");
    parent.appendChild(this.container);
  }

  public show(message: string, isError = false): void {
    const toast = DOMUtils.createElement("div", `uiwaves-toast${isError ? " uiwaves-toast-error" : ""}`, message);
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, isError ? 4000 : 2400);
  }
}
