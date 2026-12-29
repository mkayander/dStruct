import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";

import styles from "./studio.module.css";

const key = "dstruct:studio-language";
let temporary: boolean | undefined;
function read() {
  try {
    return temporary ?? localStorage.getItem(key) === "python";
  } catch {
    return temporary ?? false;
  }
}
function selectLanguage(python: boolean) {
  try {
    localStorage.setItem(key, python ? "python" : "javascript");
    temporary = undefined;
  } catch {
    temporary = python;
  }
  window.dispatchEvent(new Event(key));
}
function subscribe(update: () => void) {
  window.addEventListener(key, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(key, update);
    window.removeEventListener("storage", update);
  };
}
export function usePython() {
  return useSyncExternalStore(subscribe, read, () => false);
}

function highlight(row: string) {
  return (
    <>
      <em>{row.match(/^ */)?.[0]}</em>
      {row
        .trimStart()
        .split(
          /(\b(?:function|return|if|else|for|const|let|while|of|new|def|from|import|in|is|not|None|or|and|break|continue|True|False|true|false)\b|\b\d+\b|\b\w+(?=\())/g,
        )
        .map((token, index) =>
          index % 2 === 0 ? (
            token
          ) : (
            <i
              key={index}
              className={/^\d/.test(token) ? styles.number : styles.keyword}
            >
              {token}
            </i>
          ),
        )}
    </>
  );
}

export function SourcePanel({
  source,
  line,
  label,
}: {
  source: string;
  line: number;
  label: string;
}) {
  const { LL } = useI18nContext();
  const python = usePython();
  const rows = useMemo(() => source.split("\n").map(highlight), [source]);
  const container = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLElement>(null);
  // On phones the new panel can open below the fold. Reveal it once,
  // then leave scrolling the page to the reader during playback.
  useEffect(() => {
    container.current?.scrollIntoView({
      block: "nearest",
    });
  }, []);
  // Keep the active statement in sight without moving the surrounding page.
  useEffect(() => {
    const row = current.current;
    const panel = row?.parentElement;
    if (row && panel)
      panel.scrollTo({
        top: row.offsetTop - (panel.clientHeight - row.offsetHeight) / 2,
      });
  }, [line, source]);
  return (
    <div ref={container} className={styles.source}>
      <div className={styles.languages} role="group" aria-label={LL.LANGUAGE()}>
        {["JavaScript", "Python"].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={python === (name === "Python")}
            onClick={() => selectLanguage(name === "Python")}
          >
            {name}
          </button>
        ))}
        <span>
          {python ? "main.py" : "main.js"} · {line}/{rows.length}
        </span>
      </div>
      <pre tabIndex={0} aria-label={label}>
        {rows.map((row, index) => (
          <code
            key={index}
            ref={index + 1 === line ? current : null}
            aria-current={index + 1 === line ? "step" : undefined}
          >
            <span>{index + 1}</span> {row}
            {"\n"}
          </code>
        ))}
      </pre>
    </div>
  );
}
