type Listener<TPayload> = (payload: TPayload) => void;

export interface UIWavesEvents {
  beforeCommand: { prompt: string };
  afterCommand: { prompt: string; action: string };
  beforeRender: { action: string };
  afterRender: { action: string };
  apiDataLoaded: { url: string; records: number };
  compareRecordsRequested: { records: string[] };
  error: { message: string; detail?: unknown };
  unknownCommand: { prompt: string };
  /** A command was blocked by permissions */
  commandDenied: { prompt: string; action: string; reason: string };
  /**
   * The view changed (command, undo, redo, new data, setState, or the user filtering/resizing in the table).
   * Handy for saving views: call getState() here.
   */
  stateChange: { reason: string };
}

export class EventBus {
  private readonly listeners = new Map<keyof UIWavesEvents, Set<Listener<any>>>();

  public on<K extends keyof UIWavesEvents>(event: K, listener: Listener<UIWavesEvents[K]>): () => void {
    const current = this.listeners.get(event) ?? new Set<Listener<any>>();
    current.add(listener as Listener<any>);
    this.listeners.set(event, current);

    return () => {
      const bucket = this.listeners.get(event);
      if (!bucket) {
        return;
      }
      bucket.delete(listener as Listener<any>);
    };
  }

  public emit<K extends keyof UIWavesEvents>(event: K, payload: UIWavesEvents[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) {
      return;
    }

    bucket.forEach((listener) => {
      (listener as Listener<UIWavesEvents[K]>)(payload);
    });
  }
}
