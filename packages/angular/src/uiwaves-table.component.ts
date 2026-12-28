import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  inject
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import {
  UIWaves,
  type ColumnDefinition,
  type CustomCommand,
  type PromptHandler,
  type PromptParserPlugin,
  type ThemeName,
  type UIWavesOptions,
  type UIWavesPermissions,
  type UIWavesState
} from "uiwavesbot";

export interface UIWavesStateChange {
  state: UIWavesState;
  reason: string;
}

/** Inputs that only take effect when the instance is created; changing one re-creates it. */
const INIT_ONLY = ["theme", "position", "styleTable", "injectStyles", "nonce"] as const;

/**
 * `<uiwaves-table [data]="rows" tableTheme="ocean" (stateChange)="save($event)">`
 *
 * The host element is the container UIWaves owns; Angular renders nothing inside it,
 * so data changes go through setData() instead of the template.
 */
@Component({
  selector: "uiwaves-table",
  standalone: true,
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "data-uiwaves-angular": "" }
})
export class UIWavesTableComponent implements AfterViewInit, OnChanges, OnDestroy {
  /** Rows to show. A new array (by reference) replaces the data. */
  @Input() data?: Array<Record<string, unknown>>;
  /** Column order, labels and types for `data`. */
  @Input() columns?: ColumnDefinition[];
  /** A saved view from getState(), read when the instance is created. */
  @Input() initialState?: UIWavesState;
  @Input() tableTheme?: ThemeName;
  @Input() permissions?: UIWavesPermissions;
  @Input() commands?: CustomCommand[];
  @Input() parser?: PromptParserPlugin;
  /** Same as the onPrompt option. */
  @Input() promptHandler?: PromptHandler;
  @Input() theme?: UIWavesOptions["theme"];
  @Input() position?: UIWavesOptions["position"];
  @Input() styleTable?: boolean;
  @Input() injectStyles?: boolean;
  @Input() nonce?: string;
  @Input() debug?: boolean;

  /** The instance, once created. */
  @Output() readonly ready = new EventEmitter<UIWaves>();
  /** After every view change, with the state to save. */
  @Output() readonly stateChange = new EventEmitter<UIWavesStateChange>();
  /** Every error UIWaves reports (unknown command, denied, bad data…). */
  @Output() readonly errorMessage = new EventEmitter<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private bot?: UIWaves;
  private cleanup: Array<() => void> = [];
  private registered: string[] = [];

  /** The UIWaves instance (undefined before the view is ready, and during server-side rendering). */
  public get instance(): UIWaves | undefined {
    return this.bot;
  }

  public ngAfterViewInit(): void {
    this.create();
  }

  public ngOnChanges(changes: SimpleChanges): void {
    const bot = this.bot;
    if (!bot) {
      return;
    }
    if (INIT_ONLY.some((name) => changes[name] && !changes[name].firstChange)) {
      this.destroy();
      this.create();
      return;
    }
    this.zone.runOutsideAngular(() => {
      if (changes["data"] || changes["columns"]) {
        bot.setData(this.data ?? [], { columns: this.columns });
      }
      if (changes["permissions"]) {
        bot.setPermissions(this.permissions ?? {});
      }
      if (changes["tableTheme"] && this.tableTheme && bot.getTheme() !== this.tableTheme) {
        bot.setTheme(this.tableTheme);
      }
      if (changes["parser"]) {
        bot.setParser(this.parser);
      }
      if (changes["commands"]) {
        this.syncCommands(bot);
      }
    });
  }

  public ngOnDestroy(): void {
    this.destroy();
  }

  private create(): void {
    if (!this.isBrowser) {
      return;
    }
    // UIWaves' own listeners don't need Angular change detection
    const bot = this.zone.runOutsideAngular(() =>
      UIWaves.init({
        target: this.host.nativeElement,
        data: this.data,
        columns: this.columns,
        state: this.initialState,
        tableTheme: this.tableTheme,
        permissions: this.permissions,
        parser: this.parser,
        theme: this.theme,
        position: this.position,
        styleTable: this.styleTable,
        injectStyles: this.injectStyles,
        nonce: this.nonce,
        debug: this.debug,
        onPrompt: (input, next) => (this.promptHandler ? this.promptHandler(input, next) : next())
      })
    );
    this.bot = bot;
    this.syncCommands(bot);
    this.cleanup = [
      bot.on("stateChange", ({ reason }) => {
        if (this.stateChange.observed) {
          const state = bot.getState();
          this.zone.run(() => this.stateChange.emit({ state, reason }));
        }
      }),
      bot.on("error", ({ message }) => this.zone.run(() => this.errorMessage.emit(message)))
    ];
    this.ready.emit(bot);
  }

  private syncCommands(bot: UIWaves): void {
    const next = this.commands ?? [];
    const names = next.map((command) => command.name);
    this.registered.filter((name) => !names.includes(name)).forEach((name) => bot.unregisterCommand(name));
    next.forEach((command) => bot.registerCommand(command));
    this.registered = names;
  }

  private destroy(): void {
    this.cleanup.forEach((off) => off());
    this.cleanup = [];
    this.bot?.destroy();
    this.bot = undefined;
    this.registered = [];
  }
}
