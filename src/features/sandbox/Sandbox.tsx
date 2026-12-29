"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LiveSound } from "#/features/studio/LiveSound";
import { Surface } from "#/features/studio/LiveStructure";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import { execute, prepare } from "./client";
import { choices, mapGraph, type Mapping } from "./mapping";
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
type Release = { languages: Language[]; tracing: boolean; graphics: boolean };
const lab: Release = {
  languages: ["javascript", "python"],
  tracing: true,
  graphics: true,
};
export function Sandbox({ release = lab }: { release?: Release }) {
  const [helpers, setHelpers] = useState(false);
  const [record, setRecord] = useState(release.tracing);
  const [started, setStarted] = useState(false);
  const [after, setAfter] = useState("");
  const [preparation, setPreparation] = useState("");
  const prepared = useRef<ReturnType<typeof prepare> | null>(null);
  function discard() {
    prepared.current?.close();
    prepared.current = null;
    setPreparation("");
  }
  function warm() {
    discard();
    setPreparation("Preparing…");
    prepared.current = prepare(language, setPreparation);
  }
  const [drafts, setDrafts] = useState(initial);
  const [language, setLanguage] = useState<Language>(release.languages[0]!);
  const [frames, setFrames] = useState<Observation[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [watch, setWatch] = useState<{ name: string; scope: string }>();
  const [mapping, setMapping] = useState<Mapping>();
  const [flat, setFlat] = useState(!release.graphics);
  const fallback = useCallback(() => setFlat(true), [setFlat]);
  const runRef = useRef<AbortController | null>(null);
  const draft = drafts[language];
  const frame = frames[index];
  const locals = useMemo(() => (frame ? inspect(frame.value) : []), [frame]);
  const highlightedIndex =
    frame?.kind === "highlight"
      ? locals.find((item) => item.name === "index")?.value
      : undefined;
  const selected = watch
    ? frame?.scope === watch.scope
      ? locals.find((item) => item.name === watch.name)
      : undefined
    : (locals.find((item) => visual(item.value)) ??
      locals.find((item) => choices(item.value)) ??
      locals[0]);
  const options = useMemo(
    () => choices(selected?.value, mapping?.links),
    [selected, mapping],
  );
  const mapped = useMemo(
    () => mapping && mapGraph(selected?.value, mapping),
    [selected, mapping],
  );
  const activeMark =
    selected?.name === "items" && typeof highlightedIndex === "number"
      ? String(highlightedIndex)
      : undefined;
  const snapshot = useMemo(
    () => (mapped ? mapped.snapshot : visual(selected?.value)),
    [mapped, selected],
  );
  function pin(name?: string) {
    setWatch(name && frame ? { name, scope: frame.scope } : undefined);
    setMapping(undefined);
  }
  function changeField(key: keyof Omit<Mapping, "version">, value: string) {
    if (!options || !selected || !frame) return;
    const updated: Mapping = {
      version: 1,
      id: options.ids[0]!,
      links: options.lists[0]!,
      to: options.targets[0] ?? "",
      weight: "",
      ...mapping,
      [key]: value,
    };
    if (key === "links") {
      updated.to = choices(selected.value, value)?.targets[0] ?? "";
      updated.weight = "";
    }
    setWatch({ name: selected.name, scope: frame.scope });
    setMapping(updated);
  }
  const last = frames.length - 1;
  // Dispose the cross-origin frame even when navigating during a run.
  useEffect(
    () => () => {
      prepared.current?.close();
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
    setAfter("");
    setStarted(false);
    setFrames([]);
    pin();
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
    const runtime = prepared.current;
    setPreparation("");
    let paint = 0;
    function publish() {
      paint = 0;
      if (!controller.signal.aborted) setFrames([...steps]);
    }
    try {
      const result = await execute(
        {
          ...draft,
          language,
          id: crypto.randomUUID(),
          version: 2,
          trace: record,
          helpers: language === "javascript" && helpers,
        },
        controller.signal,
        (batch) => {
          if (controller.signal.aborted) return;
          const first = !steps.length;
          steps.push(...batch);
          if (first) publish();
          else if (!paint) paint = requestAnimationFrame(publish);
        },
        {
          prepared: runtime ?? undefined,
          graphics: release.graphics,
          onStart: () => setStarted(true),
        },
      );
      if (controller.signal.aborted) return;
      setAfter(display(unpack(result.argumentsAfter)));
      const start = steps.findIndex((item) =>
        inspect(item.value).some(
          (local) => visual(local.value) || choices(local.value),
        ),
      );
      setIndex(Math.max(0, start));
      setMessage(
        (result.limited
          ? "First " + steps.length + " observations only. "
          : "") +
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
      if (paint) {
        cancelAnimationFrame(paint);
        publish();
      }
      runtime?.close();
      if (prepared.current === runtime) prepared.current = null;
      if (!controller.signal.aborted) {
        runRef.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <main className={ui.theme + " " + styles.shell}>
      <header>
        <span className={ui.label}>
          dStruct / {release === lab ? "Local sandbox" : "Code sandbox"}
        </span>
        <h1>Trace your code</h1>
        <p>
          Run the sort or paste a function. Match the entry point to its name
          and pass one JSON array of arguments.
          {record && " Step through recorded lines to watch values change."}
        </p>
      </header>
      <div className={styles.grid}>
        <section>
          <div className={styles.row}>
            {release.languages.map((key) => (
              <Control
                key={key}
                aria-pressed={language === key}
                onClick={() => {
                  if (key !== language) {
                    clear();
                    discard();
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
            <summary>Inputs, limits and runtime</summary>
            <p>
              Each run uses a fresh interpreter on this device. Preparation
              downloads the runtime without sending your code. Execution has a
              five-second limit. Recording keeps up to 256 observations and
              bounded previews. Avoid secrets.
            </p>
            <div className={styles.row}>
              <Control disabled={busy} onClick={warm}>
                Prepare next run
              </Control>
              {preparation && <span aria-live="polite">{preparation}</span>}
            </div>
            {language === "javascript" && (
              <>
                <Control
                  disabled={busy}
                  aria-pressed={helpers}
                  onClick={() => {
                    clear();
                    setHelpers(!helpers);
                  }}
                >
                  dStruct helpers
                </Control>
                <p>
                  For older examples, enable Queue, PriorityQueue, ArrayProxy
                  and highlight steps for setColor and setColorMap. Leave the
                  entry blank for code that returns a function.
                </p>
              </>
            )}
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
            {release.tracing && (
              <Control
                disabled={busy}
                aria-pressed={record}
                onClick={() => {
                  clear();
                  setRecord(!record);
                }}
              >
                Record steps
              </Control>
            )}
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
            {busy && !started && <span>Starting interpreter…</span>}
          </div>
          {after && (
            <details>
              <summary>Arguments after execution</summary>
              <code>{after}</code>
            </details>
          )}
        </section>
        <section aria-label="Replay">
          <div className={styles.row}>
            <span className={ui.label}>
              {frame ? frame.scope + " · " + frame.kind : "Ready to run"}
            </span>
            {snapshot && !flat && (
              <LiveSound
                snapshot={snapshot}
                active={activeMark}
                operation={index}
              />
            )}
            {snapshot && release.graphics && (
              <Control aria-pressed={!flat} onClick={() => setFlat(!flat)}>
                3D
              </Control>
            )}
          </div>
          <div className={styles.stage}>
            {snapshot && !flat ? (
              <Surface
                snapshot={snapshot}
                nodeId={activeMark}
                fail={fallback}
              />
            ) : (
              <strong>
                {watch && !selected
                  ? watch.name + " is unavailable in this step."
                  : (mapped?.error ??
                    (selected
                      ? selected.text
                      : frame
                        ? "No visible locals at this step"
                        : record
                          ? "Your replay will appear here"
                          : "Recording is off"))}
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
              : frame?.kind === "highlight"
                ? frame.scope +
                  " · " +
                  locals
                    .filter((item) => item.name !== "items")
                    .map((item) => item.name + " " + item.text)
                    .join(" · ")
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
            // A rerun temporarily clamps max to zero. React's change tracker
            // can still remember the previous value and swallow the same seek.
            onInput={(event) => seek(Number(event.currentTarget.value))}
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
                onClick={() => pin(item.name)}
              >
                {item.name} · {item.text}
              </Control>
            ))}
          </div>
          {watch && (
            <Control onClick={() => pin()}>
              Unpin {watch.name} · {watch.scope}
            </Control>
          )}
          {(options || mapping) && (
            <details className={styles.mapping}>
              <summary>Map records to a graph</summary>
              {options && selected && (
                <div className={styles.row}>
                  {(
                    [
                      ["id", "Node ID", options.ids],
                      ["links", "Outgoing links", options.lists],
                      ["to", "Destination", options.targets],
                      ["weight", "Weight", options.weights],
                    ] as const
                  ).map(([field, label, keys]) => (
                    <label key={field}>
                      {label}
                      <select
                        value={
                          mapping?.[field] ??
                          (field === "weight" ? "" : (keys[0] ?? ""))
                        }
                        onChange={(event) =>
                          changeField(field, event.target.value)
                        }
                      >
                        {field === "weight" && <option value="">None</option>}
                        {mapping?.[field] && !keys.includes(mapping[field]) && (
                          <option disabled value={mapping[field]}>
                            Missing field
                          </option>
                        )}
                        {keys.map((key) => (
                          <option key={key} value={key}>
                            {key}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {!mapping && (
                    <Control
                      disabled={!options.targets.length}
                      onClick={() => changeField("id", options.ids[0]!)}
                    >
                      Preview graph
                    </Control>
                  )}
                </div>
              )}
              {mapped?.summary && (
                <p>{mapped.summary.join(" · ") || "No outgoing edges"}</p>
              )}
              {mapping && (
                <Control onClick={() => setMapping(undefined)}>
                  Undo mapping
                </Control>
              )}
            </details>
          )}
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
