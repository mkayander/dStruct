"use client";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { isSnackbarClosable } from "../snackbarClosability";
import { Glyph } from "../studio/Controls";
import styles from "./notifications.module.css";

export type SnackbarKey = string | number;
type Options = {
  key?: SnackbarKey;
  variant?: "success" | "error" | "info" | "warning";
  persist?: boolean;
  autoHideDuration?: number;
  action?: (key: SnackbarKey) => ReactNode;
};
type Notice = Options & {
  key: SnackbarKey;
  message: ReactNode;
  serial: number;
};
type Notifications = {
  enqueueSnackbar: (message: ReactNode, options?: Options) => SnackbarKey;
  closeSnackbar: (key?: SnackbarKey) => void;
};
const Context = createContext<Notifications>({
  enqueueSnackbar: () => 0,
  closeSnackbar: () => {},
});
export function useSnackbar() {
  return useContext(Context);
}
function Notification({ item }: { item: Notice }) {
  const { closeSnackbar } = useSnackbar();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  // Give keyboard and pointer users time to act. A replacement gets a fresh timer.
  useEffect(() => {
    if (item.persist || hover || focus) return;
    const timer = setTimeout(
      () => closeSnackbar(item.key),
      item.autoHideDuration ?? 5000,
    );
    return () => clearTimeout(timer);
  }, [item, hover, focus, closeSnackbar]);
  return (
    <div
      className={styles.notice}
      data-variant={item.variant}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      }}
    >
      <div role={item.variant === "error" ? "alert" : "status"}>
        {item.message}
      </div>
      {item.action?.(item.key)}
      {isSnackbarClosable(item.key) && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => closeSnackbar(item.key)}
        >
          <Glyph name="close" />
        </button>
      )}
    </div>
  );
}
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Notice[]>([]);
  const sequence = useRef(0);
  const api = useMemo<Notifications>(
    () => ({
      enqueueSnackbar(message, options = {}) {
        const serial = ++sequence.current;
        const key = options.key ?? serial;
        const notice = { ...options, key, serial, message };
        setItems((current) => {
          const next = current.filter((item) => item.key !== key);
          next.push(notice);
          if (next.length > 4) {
            const oldest = next.findIndex((item) => !item.persist);
            next.splice(Math.max(0, oldest), 1);
          }
          return next;
        });
        return key;
      },
      closeSnackbar(key) {
        setItems((current) =>
          key === undefined ? [] : current.filter((item) => item.key !== key),
        );
      },
    }),
    [],
  );
  return (
    <Context.Provider value={api}>
      {children}
      <div className={styles.stack}>
        {items.map((item) => (
          <Notification key={item.serial} item={item} />
        ))}
      </div>
    </Context.Provider>
  );
}
