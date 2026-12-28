"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Surface } from "#/features/studio/LiveStructure";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import { execute } from "./client";
import type { Job, Observation } from "./protocol";
import styles from "./sandbox.module.css";
import { display, inspect, unpack, visual } from "./watch";

const initial = {
  javascript: {
    code: `function sort(values) {
  for (let end = values.length; end > 1; end--) {
    for (let i = 1; i < end; i++) {
      if (values[i - 1] > values[i]) {
        const left = values[i - 1];
        values[i - 1] = values[i];
        values[i] = left;
      }
    }
  }
  return values;
}`,
    entry: "sort",
    input: "[[5, 2, 8, 1, 4]]",
    stdin: "",
  },
  python: {
    code: `def sort(values):
    for end in range(len(values), 1, -1):
        for i in range(1, end):
            if values[i-1] > values[i]:
                left = values[i-1]
                values[i-1] = values[i]
                values[i] = left
    return values`,
    entry: "sort",
    input: "[[5, 2, 8, 1, 4]]",
    stdin: "",
  },
};

type Language = Job["language"];
export function Sandbox() {
  const [drafts, setDrafts] = useState(initial);
  const [language, setLanguage] = useState<Language>("javascript");
  const [frames, setFrames] = useState<Observation[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [watch, setWatch] = useState("");
  const [flat, setFlat] = useState(false);
  const fallback = useCallback(() => setFlat(true), []);
  const runRef = useRef<AbortController | null>(null);
  const draft = drafts[language];
  const frame = frames[index];
  const locals = useMemo(() => (frame ? inspect(frame.value) : []), [frame]);
  const selected =
    locals.find((item) => item.name === watch) ??
    locals.find((item) => visual(item.value)) ??
    locals[0];
  const snapshot = useMemo(() => visual(selected?.value), [selected]);
  const last = frames.length - 1;
  // Dispose the cross-origin frame even when navigating during a run.
  useEffect(
    () => () => {
      runRef.current?.abort();
    },
    [],
  );
  // Playback only advances through recorded observations and pauses at the end.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index >= last) setPlaying(false);
      else setIndex(index + 1);
    }, 280);
    return () => clearTimeout(timer);
  }, [playing, index, last]);
  function seek(step: number) {
    setPlaying(false);
    setIndex(step);
  }
  function clear() {
    runRef.current?.abort();
    runRef.current = null;
    setBusy(false);
    seek(0);
    setMessage("");
    setFrames([]);
    setWatch("");
  }
  function edit(changes: Partial<typeof draft>) {
    clear();
    setDrafts({ ...drafts, [language]: { ...draft, ...changes } });
  }
  async function run() {
    clear();
    try {
      if (!Array.isArray(JSON.parse(draft.input))) throw Error();
    } catch {
      setMessage("Enter arguments as a JSON array, for example [[3,1,2]].");
      return;
    }
    const controller = new AbortController();
    runRef.current = controller;
    setBusy(true);
    const steps: Observation[] = [];
    try {
      const result = await execute(
        { ...draft, language, id: crypto.randomUUID(), version: 1 },
        controller.signal,
        (batch) => {
          if (controller.signal.aborted) return;
          steps.push(...batch);
          setFrames([...steps]);
        },
      );
      if (controller.signal.aborted) return;
      const start = steps.findIndex((item) =>
        inspect(item.value).some((local) => visual(local.value)),
      );
      setIndex(Math.max(0, start));
      setMessage(
        (result.limited ? "First 256 observations only. " : "") +
          "Result · " +
          display(unpack(result.value)),
      );
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(
          error instanceof Error && error.name !== "ZodError"
            ? error.message
            : "Check the entry name and input sizes.",
        );
    } finally {
      if (!controller.signal.aborted) {
        runRef.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <main className={ui.theme + " " + styles.shell}>
      <header>
        <span className={ui.label}>dStruct / Local sandbox</span>
        <h1>Trace your code</h1>
        <p>
          Run the sort or paste a function. Change its inputs, step through each
          line and watch the values move.
        </p>
      </header>
      <div className={styles.grid}>
        <section>
          <div className={styles.row}>
            {(["javascript", "python"] as const).map((key) => (
              <Control
                key={key}
                aria-pressed={language === key}
                onClick={() => {
                  if (key !== language) {
                    clear();
                    setLanguage(key);
                  }
                }}
              >
                {key === "python" ? "Python" : "JavaScript"}
              </Control>
            ))}
            <Control onClick={() => edit(initial[language])}>
              Restore sample
            </Control>
          </div>
          <textarea
            aria-label="Source code"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={draft.code}
            maxLength={32768}
            rows={13}
            onChange={(event) => edit({ code: event.target.value })}
          />
          <div className={styles.pair}>
            <label>
              Entry point
              <input
                value={draft.entry}
                maxLength={80}
                onChange={(event) => edit({ entry: event.target.value })}
              />
            </label>
            <label>
              Arguments · JSON array
              <input
                value={draft.input}
                maxLength={8192}
                onChange={(event) => edit({ input: event.target.value })}
              />
            </label>
          </div>
          <details>
            <summary>Standard input and script mode</summary>
            <p>
              Leave the entry blank for a script.{" "}
              {language === "python"
                ? "Use input() to read lines. Solution.method entries are supported."
                : "Use readLine() to read lines."}
            </p>
            <textarea
              aria-label="Standard input"
              value={draft.stdin}
              maxLength={4096}
              rows={3}
              onChange={(event) => edit({ stdin: event.target.value })}
            />
          </details>
          <div className={styles.row}>
            {busy ? (
              <Control
                onClick={() => {
                  clear();
                  setMessage("Stopped");
                }}
              >
                Stop
              </Control>
            ) : (
              <Control
                data-primary="true"
                disabled={!draft.code.trim()}
                onClick={run}
              >
                <Glyph name="play" />
                Run
              </Control>
            )}
            <output>{busy ? "Running…" : message}</output>
          </div>
        </section>
        <section aria-label="Replay">
          <div className={styles.row}>
            <span className={ui.label}>
              {frame ? frame.scope + " · " + frame.kind : "Ready to run"}
            </span>
            {snapshot && (
              <Control aria-pressed={!flat} onClick={() => setFlat(!flat)}>
                3D
              </Control>
            )}
          </div>
          <div className={styles.stage}>
            {snapshot && !flat ? (
              <Surface snapshot={snapshot} fail={fallback} />
            ) : (
              <strong>
                {selected
                  ? selected.text
                  : frame
                    ? "No visible locals at this step"
                    : "Your replay will appear here"}
              </strong>
            )}
            {selected && snapshot && !flat && (
              <span>
                {selected.name} · {selected.text}
              </span>
            )}
          </div>
          <pre>
            {frame?.line
              ? "Line " +
                frame.line +
                "  " +
                draft.code.split("\n")[frame.line - 1]?.trim()
              : frame?.kind === "output"
                ? frame.value
                : " "}
          </pre>
          <input
            aria-label="Step"
            type="range"
            min={0}
            max={Math.max(0, last)}
            value={index}
            disabled={last < 1}
            onChange={(event) => seek(Number(event.target.value))}
          />
          <div className={styles.row}>
            <Control
              aria-label="Previous"
              disabled={!index}
              onClick={() => seek(index - 1)}
            >
              <Glyph name="back" />
            </Control>
            <Control
              disabled={last < 1 || busy}
              onClick={() => {
                if (index === last) setIndex(0);
                setPlaying(!playing);
              }}
            >
              {playing ? "Pause" : "Play"}
            </Control>
            <Control
              aria-label="Next"
              disabled={index >= last}
              onClick={() => seek(index + 1)}
            >
              <Glyph name="next" />
            </Control>
            <span>
              {frame ? index + 1 : 0} / {frames.length}
            </span>
          </div>
          <div className={styles.row}>
            {locals.map((item) => (
              <Control
                key={item.name}
                aria-pressed={item === selected}
                onClick={() => setWatch(item.name)}
              >
                {item.name} · {item.text}
              </Control>
            ))}
          </div>
          {frames.some((item) => item.kind === "output") && (
            <details open>
              <summary>Console</summary>
              <pre>
                {frames
                  .filter((item) => item.kind === "output")
                  .map((item) => display(unpack(item.value)))
                  .join("\n")}
              </pre>
            </details>
          )}
        </section>
      </div>
    </main>
  );
}
