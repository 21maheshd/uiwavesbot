export class Logger {
  public constructor(private readonly enabled = false) {}

  public info(message: string, payload?: unknown): void {
    if (!this.enabled) {
      return;
    }
    console.info(`[UIWaves] ${message}`, payload ?? "");
  }

  public warn(message: string, payload?: unknown): void {
    if (!this.enabled) {
      return;
    }
    console.warn(`[UIWaves] ${message}`, payload ?? "");
  }

  public error(message: string, payload?: unknown): void {
    if (!this.enabled) {
      return;
    }
    console.error(`[UIWaves] ${message}`, payload ?? "");
  }
}
