"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import styles from "./graph.module.css";
import { graphCode } from "./graphCode";
import type { Snapshot } from "./liveSnapshot";
import { LiveSound } from "./LiveSound";
import {
  exampleRoads,
  type Moment,
  type Network,
  parseNetwork,
  type Search,
  searchNetwork,
} from "./routes";
import { SourcePanel, usePython } from "./SourcePanel";
import { Surface } from "./Surface";
import { watchGraph } from "./watch";

type Draft = { text: string; directed: boolean; start: string; goal: string };
function sample(method: Search, toll: number): Draft {
  return {
    text: exampleRoads(method, toll)
      .map((road) => road.join(" "))
      .join("\n"),
    directed: method === "Dijkstra",
    start: "S",
    goal: "T",
  };
}
const fixed: Record<string, [number, number]> = {
  S: [-6, 4],
  T: [6, 4],
  A: [-3, 6],
  C: [0, 7],
  D: [3, 6],
  B: [0, 1.4],
};
const weighted = {
  ...fixed,
  A: [0, 6.6],
  B: [-2.6, 1.6],
  C: [2.6, 1.6],
} as typeof fixed;
function snapshot(
  map: Network,
  moment: Moment,
  method: Search,
  route: string[],
): Snapshot {
  const layout =
    method === "Dijkstra" && !map.vertices.includes("D") ? weighted : fixed;
  const custom = map.vertices.some((name) => !Object.hasOwn(layout, name));
  const marks = map.vertices.map((name, index) => {
    const angle = (index * 2 * Math.PI) / map.vertices.length;
    const [x, y] = custom
      ? [5.8 * Math.sin(angle), 4 + 3.1 * Math.cos(angle)]
      : layout[name]!;
    return {
      id: name,
      value: name,
      x: x!,
      y: y!,
      z: Math.sin(index * 2) * 0.45,
      size: 1.04,
      level: moment.visited.includes(name) ? 0.18 : 0.67,
    };
  });
  const edges = map.roads.map(([from, to, cost]) => {
    const connects = (source: string, target: string) =>
      route.length
        ? route.indexOf(source) >= 0 &&
          route[route.indexOf(source) + 1] === target
        : moment.parents.get(target) === source;
    return {
      from,
      to,
      label: method === "Dijkstra" ? String(cost) : undefined,
      highlighted: connects(from, to) || (!map.directed && connects(to, from)),
      directed: map.directed,
    };
  });
  return { kind: "graph", width: 15, height: 9, marks, edges };
}
function run(draft: Draft, method: Search) {
  const map = parseNetwork(draft.text, draft.start, draft.goal, draft.directed);
  return { map, trace: searchNetwork(method, map), method, draft };
}
export default function GraphPlayer() {
  const initial = "BFS";
  const { LL } = useI18nContext();
  const python = usePython();
  const [code, setCode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [toll, setToll] = useState(9);
  const restoreFocus = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState(() => run(sample(initial, toll), initial));
  const [draft, setDraft] = useState(view.draft);
  const [previous, setPrevious] = useState<typeof view>();
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [flat, setFlat] = useState(
    process.env.NEXT_PUBLIC_DSTRUCT_RENDERER === "poster",
  );
  const fallback = useCallback(() => setFlat(true), []);
  const { trace, map, method } = view;
  const last = trace.moments.length - 1;
  const moment = trace.moments[index]!;
  const final = index === last;
  const scene = useMemo(
    () => snapshot(map, moment, method, final ? trace.path : []),
    [map, moment, method, final, trace],
  );
  const dirty = draft !== view.draft;
  useEffect(() => {
    if (!expanded) {
      if (restoreFocus.current) trigger.current?.focus({ preventScroll: true });
      return;
    }
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [expanded]);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 750);
    return () => clearTimeout(timer);
  }, [playing, index, last]);
  function dismiss() {
    // Close while still attached so the browser restores the invoking control.
    ref.current?.close();
    restoreFocus.current = true;
    setExpanded(false);
    setDraft(view.draft);
    setError("");
    setPlaying(false);
  }
  function seek(step: number) {
    setPlaying(false);
    setIndex(step);
  }
  function edit(changes: Partial<Draft>) {
    setPlaying(false);
    setError("");
    setDraft({ ...draft, ...changes });
  }
  function apply(next: Draft, algorithm: Search) {
    try {
      const nextView = run(next, algorithm);
      setPrevious(view);
      setView(nextView);
      setDraft(next);
      seek(0);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Check the map.");
    }
  }
  const frontierName =
    method === "DFS"
      ? "Stack"
      : method === "Dijkstra"
        ? "Priority queue"
        : "Queue";
  const content = (
    <div className={styles.body}>
      {expanded && (
        <div className={styles.row}>
          <h2 id="graph-title">Graph lab</h2>
          <Control aria-label="Close graph" onClick={dismiss}>
            <Glyph name="close" />
          </Control>
        </div>
      )}
      <div className={styles.row}>
        {(["BFS", "DFS", "Dijkstra"] as const).map((item) => (
          <Control
            key={item}
            aria-pressed={item === method}
            onClick={() => apply(expanded ? draft : sample(item, toll), item)}
          >
            {item}
          </Control>
        ))}
      </div>
      <div className={styles.grid}>
        <div>
          {dirty ? (
            <p role="status">Apply changes to start a new trace.</p>
          ) : (
            <>
              <div className={styles.stage}>
                {!flat ? (
                  <Surface
                    interactive
                    snapshot={scene}
                    nodeId={moment.node}
                    fail={fallback}
                  />
                ) : (
                  <ul>
                    {map.roads.map(([origin, target, cost]) => (
                      <li key={origin + ":" + target}>
                        {origin}
                        {map.directed ? " → " : " — "}
                        {target}
                        {method === "Dijkstra" ? " · " + cost : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className={styles.row}>
                <Control
                  aria-label="Previous graph step"
                  disabled={!index}
                  onClick={() => seek(index - 1)}
                >
                  <Glyph name="back" />
                </Control>
                <Control
                  disabled={last === 0}
                  onClick={() => {
                    if (final) setIndex(0);
                    setPlaying(!playing);
                  }}
                >
                  {playing ? "Pause" : final ? "Replay" : "Play"}
                </Control>
                <Control
                  aria-label="Next graph step"
                  disabled={final}
                  onClick={() => seek(index + 1)}
                >
                  <Glyph name="next" />
                </Control>
                <LiveSound
                  snapshot={scene}
                  active={moment.node}
                  operation={index}
                />
                <Control onClick={() => setFlat(!flat)}>
                  {flat ? "Show 3D" : "Text view"}
                </Control>
              </div>
              <input
                aria-label="Graph step"
                type="range"
                min={0}
                max={last}
                value={index}
                onChange={(event) => seek(Number(event.target.value))}
              />
              <output>{moment.note}</output>
              {expanded && (
                <>
                  {" "}
                  <p>
                    {frontierName} ·{" "}
                    {moment.frontier
                      .map(
                        (name) =>
                          name +
                          (method === "Dijkstra"
                            ? " (" + moment.distances.get(name) + ")"
                            : ""),
                      )
                      .join(" → ") || "empty"}
                  </p>
                  <p>
                    {method === "Dijkstra" ? "Tentative cost" : "Depth"} ·{" "}
                    {[...moment.distances]
                      .map(([name, value]) => name + " " + value)
                      .join(" · ")}
                  </p>
                  <p>
                    Parents ·{" "}
                    {[...moment.parents]
                      .map(([to, from]) => from + " → " + to)
                      .join(" · ") || "none"}
                  </p>
                </>
              )}
              {!expanded && (
                <output>
                  {trace.path.join(" → ")} ·{" "}
                  {method === "Dijkstra"
                    ? "Cost " + trace.cost
                    : trace.cost + " edges"}
                </output>
              )}
              {expanded && final && (
                <strong>
                  {trace.path.length
                    ? trace.path.join(" → ") +
                      " · " +
                      (method === "Dijkstra"
                        ? "Cost " + trace.cost
                        : trace.cost + " edges")
                    : "No route"}
                </strong>
              )}
            </>
          )}
        </div>
        {expanded && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              apply(draft, method);
            }}
          >
            <label>
              Roads · from, to, cost
              <textarea
                rows={7}
                maxLength={1024}
                value={draft.text}
                onChange={(event) => edit({ text: event.target.value })}
              />
            </label>
            <div className={styles.row}>
              <label>
                Start
                <input
                  maxLength={3}
                  value={draft.start}
                  onChange={(event) => edit({ start: event.target.value })}
                />
              </label>
              <label>
                Goal
                <input
                  maxLength={3}
                  value={draft.goal}
                  onChange={(event) => edit({ goal: event.target.value })}
                />
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={draft.directed}
                onChange={(event) => edit({ directed: event.target.checked })}
              />{" "}
              Directed roads
            </label>
            <p>
              One road per line. A station alone adds an isolated vertex. BFS
              and DFS count edges. Dijkstra adds costs.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className={styles.row}>
              <Control type="submit">Run search</Control>
              <Control
                disabled={!dirty && !previous}
                onClick={() => {
                  if (dirty) setDraft(view.draft);
                  else if (previous) {
                    setView(previous);
                    setDraft(previous.draft);
                    setPrevious(undefined);
                    seek(0);
                  }
                  setError("");
                }}
              >
                Undo
              </Control>
              <Control onClick={() => apply(sample(method, toll), method)}>
                Reset
              </Control>
            </div>
          </form>
        )}
      </div>
    </div>
  );
  if (!expanded)
    return (
      <section
        aria-label="Graph lab"
        className={styles.dialog + " " + styles.inline}
      >
        {content}
        <div className={styles.row}>
          {method === "Dijkstra" && (
            <Control
              onClick={() => {
                const next = toll === 9 ? 3 : 9;
                setToll(next);
                apply(sample(method, next), method);
              }}
            >
              Change A → T from {toll} to {toll === 9 ? 3 : 9}
            </Control>
          )}
          <Control aria-expanded={code} onClick={() => setCode(!code)}>
            <Glyph name="code" />
            {LL.STUDIO_CODE()}
          </Control>
          <button
            className={styles.edit}
            ref={trigger}
            onClick={() => {
              setPlaying(false);
              setExpanded(true);
            }}
          >
            Edit graph
          </button>
        </div>
        {code && (
          <SourcePanel
            position={index}
            playing={playing}
            watch={watchGraph(trace.moments, index, method)}
            onPause={() => setPlaying(false)}
            label={method}
            {...graphCode(method, moment, python)}
          />
        )}
      </section>
    );
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="graph-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      {content}
    </dialog>
  );
}
