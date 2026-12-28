import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef
} from "react";
import {
  UIWaves,
  type ColumnDefinition,
  type CustomCommand,
  type UIWavesOptions,
  type UIWavesState
} from "uiwavesbot";

export interface UIWavesTableProps extends Omit<UIWavesOptions, "target" | "data" | "columns" | "state"> {
  /** Rows to show. A new array (by reference) replaces the data with setData(). */
  data?: Array<Record<string, unknown>>;
  /** Column order, labels and types for `data`. */
  columns?: ColumnDefinition[];
  /** A saved view (from getState()) to start from. Only read on mount. */
  initialState?: UIWavesState;
  /** Called with the instance once it's ready. */
  onReady?: (bot: UIWaves) => void;
  /** Called after every view change, with the state to save. */
  onStateChange?: (state: UIWavesState, reason: string) => void;
  /** Called for every error UIWaves reports (unknown command, denied, bad data…). */
  onError?: (message: string) => void;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Renders a container that UIWaves owns. React never renders inside it, so the two don't
 * fight over the DOM: data changes go through setData() instead.
 *
 * Changing `theme`, `position`, `styleTable`, `injectStyles` or `nonce` re-creates the instance.
 * Every other prop is applied in place.
 */
export const UIWavesTable = forwardRef(function UIWavesTable(
  props: UIWavesTableProps,
  ref: ForwardedRef<UIWaves | null>
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [bot, setBot] = useState<UIWaves | null>(null);

  useImperativeHandle(ref, () => bot as UIWaves, [bot]);

  const { theme, position, styleTable, injectStyles, nonce } = props;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    const current = latest.current;
    const instance = UIWaves.init({
      target: container,
      data: current.data,
      columns: current.columns,
      state: current.initialState,
      theme,
      position,
      styleTable,
      injectStyles,
      nonce,
      tableTheme: current.tableTheme,
      permissions: current.permissions,
      commands: current.commands,
      parser: current.parser,
      debug: current.debug,
      onPrompt: (input, next) => {
        const handler = latest.current.onPrompt;
        return handler ? handler(input, next) : next();
      }
    });
    const offChange = instance.on("stateChange", ({ reason }) => {
      latest.current.onStateChange?.(instance.getState(), reason);
    });
    const offError = instance.on("error", ({ message }) => latest.current.onError?.(message));
    setBot(instance);
    current.onReady?.(instance);
    return () => {
      offChange();
      offError();
      instance.destroy();
      setBot(null);
    };
  }, [theme, position, styleTable, injectStyles, nonce]);

  // data / columns: skip the values the instance was created with
  const appliedData = useRef<{ bot: UIWaves | null; data: unknown; columns: unknown }>({ bot: null, data: undefined, columns: undefined });
  useEffect(() => {
    if (!bot) {
      return;
    }
    const applied = appliedData.current;
    if (applied.bot !== bot) {
      appliedData.current = { bot, data: props.data, columns: props.columns };
      return;
    }
    if (applied.data === props.data && applied.columns === props.columns) {
      return;
    }
    appliedData.current = { bot, data: props.data, columns: props.columns };
    bot.setData(props.data ?? [], { columns: props.columns });
  }, [bot, props.data, props.columns]);

  // permissions: compared by value so an inline object doesn't reapply on every render
  const permissionsKey = JSON.stringify(props.permissions ?? {});
  useEffect(() => {
    bot?.setPermissions(props.permissions ?? {});
  }, [bot, permissionsKey]);

  useEffect(() => {
    if (bot && props.tableTheme && bot.getTheme() !== props.tableTheme) {
      bot.setTheme(props.tableTheme);
    }
  }, [bot, props.tableTheme]);

  useEffect(() => {
    if (bot) {
      bot.setParser(props.parser);
    }
  }, [bot, props.parser]);

  // custom commands: register the new list, drop names that are gone
  const registered = useRef<string[]>([]);
  useEffect(() => {
    if (!bot) {
      return;
    }
    const next: CustomCommand[] = props.commands ?? [];
    const names = next.map((command) => command.name);
    registered.current.filter((name) => !names.includes(name)).forEach((name) => bot.unregisterCommand(name));
    next.forEach((command) => bot.registerCommand(command));
    registered.current = names;
  }, [bot, props.commands]);

  return createElement("div", {
    ref: containerRef,
    id: props.id,
    className: props.className,
    style: props.style,
    "data-uiwaves-react": ""
  });
});

/**
 * Hook form: attach the returned ref to any element (a container or a <table> you render once).
 * Returns the instance once mounted. Options are read on mount; use the instance's methods after that.
 */
export function useUIWaves<T extends HTMLElement = HTMLDivElement>(
  options: Omit<UIWavesOptions, "target">
): { ref: (element: T | null) => void; bot: UIWaves | null } {
  const [element, setElement] = useState<T | null>(null);
  const [bot, setBot] = useState<UIWaves | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!element) {
      return undefined;
    }
    const instance = UIWaves.init({ ...optionsRef.current, target: element });
    setBot(instance);
    return () => {
      instance.destroy();
      setBot(null);
    };
  }, [element]);

  return { ref: setElement, bot };
}

export type { UIWaves, UIWavesOptions, UIWavesState, ColumnDefinition, CustomCommand };
