"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import styles from "./graph.module.css";
import { graphCode } from "./graphCode";
import { LiveSound } from "./LiveSound";
import { networkSnapshot } from "./networkSnapshot";
import {
  exampleRoads,
  parseNetwork,
  type Search,
  searchNetwork,
} from "./routes";
import { SourcePanel, usePython } from "./SourcePanel";
import player from "./studio.module.css";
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
  const [speed, setSpeed] = useState(1);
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
    () => networkSnapshot(map, method, trace, index),
    [map, method, trace, index],
  );
  const dirty = draft !== view.draft;
  // Keep the editor modal and restore the invoking button on dismissal.
  useEffect(() => {
    if (!expanded) {
      if (restoreFocus.current) trigger.current?.focus({ preventScroll: true });
      return;
    }
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [expanded]);
  // Advance exactly one search event per interval, including cost revisions.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 750 / speed);
    return () => clearTimeout(timer);
  }, [playing, index, last, speed]);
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
  const result = trace.path.length
    ? method === "Dijkstra"
      ? "Cost " + trace.cost
      : trace.cost + " edges"
    : LL.STUDIO_NO_ROUTE();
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
      <div className={styles.methods}>
        {(["BFS", "DFS", "Dijkstra"] as const).map((item) => (
          <Control
            key={item}
            aria-pressed={item === method}
            onClick={() => apply(expanded ? draft : sample(item, toll), item)}
          >
            {item}
          </Control>
        ))}
        {!expanded && (
          <Control
            ref={trigger}
            aria-haspopup="dialog"
            onClick={() => {
              setPlaying(false);
              setExpanded(true);
            }}
          >
            Edit graph
          </Control>
        )}
      </div>
      <div className={styles.grid}>
        <div>
          {dirty ? (
            <p role="status">Apply changes to start a new trace.</p>
          ) : (
            <>
              <div className={player.player}>
                <div className={player.frame}>
                  <div className={player.top}>
                    <div>
                      {expanded ? (
                        <b>
                          {method} · {map.start} → {map.goal}
                        </b>
                      ) : (
                        <output className={styles.route}>
                          {trace.path.join(" → ")}
                          <span>{result}</span>
                        </output>
                      )}
                    </div>
                    {!expanded && (
                      <Control
                        aria-label={LL.STUDIO_CODE()}
                        aria-expanded={code}
                        onClick={() => setCode(!code)}
                      >
                        <Glyph name="code" />
                      </Control>
                    )}
                    <LiveSound
                      snapshot={scene}
                      active={moment.node}
                      operation={index}
                    />
                    <Control
                      aria-label={flat ? "Show 3D" : "Text view"}
                      onClick={() => setFlat(!flat)}
                    >
                      {flat ? "3D" : LL.STUDIO_TEXT()}
                    </Control>
                  </div>
                  <div className={player.view}>
                    <div className={player.world + " " + styles.stage}>
                      {!flat ? (
                        <Surface
                          interactive={expanded || "inline"}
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
                    {!expanded && code && (
                      <SourcePanel
                        position={index}
                        playing={playing}
                        watch={watchGraph(trace.moments, index, method)}
                        onPause={() => setPlaying(false)}
                        label={method}
                        {...graphCode(method, moment, python)}
                      />
                    )}
                  </div>
                  <div className={player.readout + " " + styles.status}>
                    <output>{moment.note}</output>
                    <span>
                      {LL.STUDIO_VISITED()} <b>{moment.visited.length}</b> /{" "}
                      {map.vertices.length}
                    </span>
                  </div>
                  <div className={player.transport}>
                    <Control
                      aria-label="Previous graph step"
                      disabled={!index}
                      onClick={() => seek(index - 1)}
                    >
                      <Glyph name="back" />
                    </Control>
                    <Control
                      aria-label={
                        playing
                          ? LL.HOME_LANDING_PREVIEW_PAUSE()
                          : final
                            ? LL.REPLAY()
                            : LL.HOME_LANDING_PREVIEW_PLAY()
                      }
                      data-primary="true"
                      disabled={last === 0}
                      onClick={() => {
                        if (final) setIndex(0);
                        setPlaying(!playing);
                      }}
                    >
                      <Glyph name={playing ? "pause" : "play"} />
                    </Control>
                    <Control
                      aria-label="Next graph step"
                      disabled={final}
                      onClick={() => seek(index + 1)}
                    >
                      <Glyph name="next" />
                    </Control>
                    <input
                      aria-label="Graph step"
                      aria-valuetext={LL.HOME_PREVIEW_STEP_PROGRESS({
                        step: index + 1,
                        total: last + 1,
                      })}
                      type="range"
                      min={0}
                      max={last}
                      value={index}
                      onChange={(event) => seek(Number(event.target.value))}
                    />
                    <span>
                      {index + 1}/{last + 1}
                    </span>
                    <select
                      aria-label={LL.STUDIO_SPEED()}
                      value={speed}
                      onChange={(event) => setSpeed(+event.target.value)}
                    >
                      {[0.25, 0.5, 1, 1.5, 2].map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}×
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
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
              {expanded && final && (
                <strong>
                  {trace.path.length ? trace.path.join(" → ") + " · " : ""}
                  {result}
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
        {method === "Dijkstra" && draft.text === sample(method, toll).text && (
          <Control
            className={styles.toll}
            onClick={() => {
              const next = toll === 9 ? 3 : 9;
              setToll(next);
              apply(sample(method, next), method);
            }}
          >
            Change A → T from {toll} to {toll === 9 ? 3 : 9}
          </Control>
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
