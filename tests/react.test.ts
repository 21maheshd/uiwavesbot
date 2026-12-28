import { act, createElement, StrictMode, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { UIWaves } from "../src/core/UIWaves";
import { UIWavesTable, useUIWaves, type UIWavesTableProps } from "../src/react";

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const ROWS = [
  { name: "Ada", amount: 120 },
  { name: "Linus", amount: 80 }
];

const cells = (column: number): string[] =>
  Array.from(document.querySelectorAll<HTMLTableRowElement>("[data-uiwaves-react] tbody tr"))
    .filter((tr) => !tr.matches(".uiwaves-group-row, .uiwaves-empty-row"))
    .map((tr) => tr.cells[column]?.textContent?.trim() ?? "");

let root: Root | undefined;
let host: HTMLDivElement | undefined;

const render = (props: UIWavesTableProps, strict = false): void => {
  const element = createElement(UIWavesTable, props);
  act(() => root?.render(strict ? createElement(StrictMode, null, element) : element));
};

const mount = (props: UIWavesTableProps, strict = false): void => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  render(props, strict);
};

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  host?.remove();
  document.body.innerHTML = "";
});

describe("<UIWavesTable>", () => {
  it("renders data, exposes the instance by ref, and updates when data changes", () => {
    const ref = createRef<UIWaves | null>();
    const props: UIWavesTableProps = { data: ROWS, tableTheme: "ocean" };
    mount({ ...props, ref } as UIWavesTableProps);
    expect(cells(0)).toEqual(["Ada", "Linus"]);
    expect(ref.current?.getTheme()).toBe("ocean");

    const more = [...ROWS, { name: "Grace", amount: 300 }];
    render({ ...props, ref, data: more } as UIWavesTableProps);
    expect(cells(0)).toEqual(["Ada", "Linus", "Grace"]);

    ref.current?.prompt("Sort by Amount descending");
    expect(cells(1)).toEqual(["300", "120", "80"]);

    // re-rendering with the same array keeps the view; a new array replaces the data
    render({ ...props, ref, data: more, className: "x" } as UIWavesTableProps);
    expect(cells(1)).toEqual(["300", "120", "80"]);
    render({ ...props, ref, data: [...more], className: "x" } as UIWavesTableProps);
    expect(cells(1)).toEqual(["120", "80", "300"]);
  });

  it("works under StrictMode (mount, unmount, mount) with a single assistant", () => {
    const onReady = vi.fn();
    mount({ data: ROWS, onReady }, true);
    expect(document.querySelectorAll(".uiwaves-assistant")).toHaveLength(1);
    expect(document.querySelectorAll("[data-uiwaves-react] table")).toHaveLength(1);
    expect(cells(0)).toEqual(["Ada", "Linus"]);
  });

  it("applies permissions and theme props in place, and reports state changes", () => {
    const ref = createRef<UIWaves | null>();
    const onStateChange = vi.fn();
    mount({ data: ROWS, ref, onStateChange, permissions: { blockedCommands: ["sort"] } } as UIWavesTableProps);
    const bot = ref.current as UIWaves;
    expect(bot.prompt("Sort by Amount")[0].success).toBe(false);

    render({ data: ROWS, ref, onStateChange, permissions: {}, tableTheme: "dark" } as UIWavesTableProps);
    expect(ref.current).toBe(bot);
    expect(bot.getTheme()).toBe("dark");
    expect(bot.prompt("Sort by Amount")[0].success).toBe(true);
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ version: 1 }), "sort");
  });

  it("cleans up on unmount", () => {
    mount({ data: ROWS });
    act(() => root?.unmount());
    root = undefined;
    expect(document.querySelector(".uiwaves-assistant")).toBeNull();
    expect(document.querySelector("table")).toBeNull();
  });
});

describe("useUIWaves", () => {
  it("initializes on the element the ref is attached to", () => {
    let instance: UIWaves | null = null;
    function Grid() {
      const { ref, bot } = useUIWaves({ data: ROWS });
      instance = bot;
      return createElement("section", { ref, "data-uiwaves-react": "" });
    }
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root?.render(createElement(Grid)));
    expect(instance).not.toBeNull();
    expect(cells(0)).toEqual(["Ada", "Linus"]);
  });
});
