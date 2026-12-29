import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";

import styles from "./studio.module.css";
import { variableName, type Watch } from "./watch";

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
  line: operationLine,
  label,
  watch,
  onPause,
  position,
  playing,
}: {
  source: string;
  line: number;
  label: string;
  watch: Watch;
  onPause: () => void;
  position: number;
  playing: boolean;
}) {
  const { LL } = useI18nContext();
  const python = usePython();
  const [inspection, inspect] = useState<{ position: number; index: number }>();
  if (inspection && (inspection.position !== position || playing))
    inspect(undefined);
  const last = watch.updates.length - 1;
  const index =
    !playing && inspection?.position === position ? inspection.index : last;
  const sample = watch.updates[index];
  const before =
    inspection && index > 0 ? watch.updates[index - 1] : watch.before;
  const line = (python ? sample?.python : sample?.line) || operationLine;
  const [expanded, expand] = useState(false);
  function seek(target: number) {
    onPause();
    inspect({ position, index: target });
  }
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
  }, [line, source, expanded]);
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
      {sample && (
        <div
          className={styles.watch}
          role="group"
          aria-label={LL.STUDIO_VARIABLES()}
        >
          <div className={styles.changes}>
            {sample.frame.length > 0 ? (
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={LL.STUDIO_STACK()}
                onClick={() => {
                  onPause();
                  expand(!expanded);
                }}
              >
                {LL.STUDIO_DEPTH()} {sample.frame.length} {expanded ? "▴" : "▾"}
              </button>
            ) : (
              <span>{LL.STUDIO_VARIABLES()}</span>
            )}
            {last > 0 && (
              <>
                <button
                  type="button"
                  aria-label={LL.STUDIO_PREV_WRITE()}
                  disabled={index === 0}
                  onClick={() => seek(index - 1)}
                >
                  ‹
                </button>
                <span>
                  {LL.STUDIO_UPDATES()} {index + 1}/{last + 1}
                </span>
                <button
                  type="button"
                  aria-label={LL.STUDIO_NEXT_WRITE()}
                  disabled={index === last}
                  onClick={() => seek(index + 1)}
                >
                  ›
                </button>
              </>
            )}
          </div>
          {expanded && sample.frame.length > 0 && (
            <div className={styles.stack} dir="rtl">
              <bdi>
                {sample.frame
                  .map((args) => "(" + args.join(", ") + ")")
                  .join(" → ")}
              </bdi>
            </div>
          )}
          <div className={styles.locals}>
            {Object.entries(sample.values).map(([name, value]) => {
              const old = before?.values[name];
              return (
                <span key={name} data-changed={old !== value}>
                  {variableName(name, python)} <b>{value}</b>
                </span>
              );
            })}
            {!Object.keys(sample.values).length && LL.STUDIO_RETURNED()}
          </div>
        </div>
      )}
    </div>
  );
}
