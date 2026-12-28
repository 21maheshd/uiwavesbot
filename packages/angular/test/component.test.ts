import "@angular/compiler";
import { ApplicationRef, createComponent, provideZonelessChangeDetection, type ComponentRef } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UIWavesTableComponent } from "uiwavesbot-angular";

const ROWS = [
  { name: "Ada", amount: 120 },
  { name: "Linus", amount: 80 }
];

const cells = (column: number): string[] =>
  Array.from(document.querySelectorAll<HTMLTableRowElement>("uiwaves-table tbody tr"))
    .filter((tr) => !tr.matches(".uiwaves-group-row, .uiwaves-empty-row"))
    .map((tr) => tr.cells[column]?.textContent?.trim() ?? "");

let app: ApplicationRef | undefined;
let ref: ComponentRef<UIWavesTableComponent> | undefined;

async function mount(inputs: Record<string, unknown>): Promise<ComponentRef<UIWavesTableComponent>> {
  app = await createApplication({ providers: [provideZonelessChangeDetection()] });
  const hostElement = document.createElement("uiwaves-table");
  document.body.appendChild(hostElement);
  ref = createComponent(UIWavesTableComponent, { environmentInjector: app.injector, hostElement });
  Object.entries(inputs).forEach(([name, value]) => ref?.setInput(name, value));
  app.attachView(ref.hostView);
  ref.changeDetectorRef.detectChanges();
  return ref;
}

afterEach(() => {
  ref?.destroy();
  app?.destroy();
  ref = undefined;
  app = undefined;
  document.body.innerHTML = "";
});

describe("UIWavesTableComponent", () => {
  it("renders data, applies input changes in place and emits outputs", async () => {
    const component = await mount({ data: ROWS, tableTheme: "ocean", permissions: { blockedCommands: ["sort"] } });
    const bot = component.instance.instance;
    expect(bot).toBeDefined();
    expect(cells(0)).toEqual(["Ada", "Linus"]);
    expect(bot?.getTheme()).toBe("ocean");
    expect(bot?.prompt("Sort by Amount")[0].success).toBe(false);

    const changes = vi.fn();
    const errors = vi.fn();
    component.instance.stateChange.subscribe(changes);
    component.instance.errorMessage.subscribe(errors);

    component.setInput("permissions", {});
    component.setInput("data", [...ROWS, { name: "Grace", amount: 300 }]);
    component.setInput("tableTheme", "dark");
    component.changeDetectorRef.detectChanges();

    expect(component.instance.instance).toBe(bot);
    expect(cells(0)).toEqual(["Ada", "Linus", "Grace"]);
    expect(bot?.getTheme()).toBe("dark");
    expect(bot?.prompt("Sort by Amount descending")[0].success).toBe(true);
    expect(cells(1)).toEqual(["300", "120", "80"]);
    expect(changes).toHaveBeenLastCalledWith(expect.objectContaining({ reason: "sort" }));

    bot?.prompt("Sort by Nope");
    expect(errors).toHaveBeenCalled();
  });

  it("registers custom commands from the input and cleans up on destroy", async () => {
    const component = await mount({
      data: ROWS,
      commands: [{ name: "bigOnes", match: "big ones", run: (ctx: { showRows: (p: (r: { values: Record<string, string> }) => boolean) => number }) => void ctx.showRows((r) => Number(r.values.Amount) > 100) }]
    });
    expect(component.instance.instance?.prompt("big ones")[0].success).toBe(true);
    expect(cells(0)).toEqual(["Ada"]);

    component.destroy();
    ref = undefined;
    expect(document.querySelector(".uiwaves-assistant")).toBeNull();
    expect(document.querySelector("table")).toBeNull();
  });
});
