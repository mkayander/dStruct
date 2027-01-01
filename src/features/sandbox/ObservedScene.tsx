"use client";
import { useCallback, useMemo, useState } from "react";

import { LiveSound } from "#/features/studio/LiveSound";
import { Surface } from "#/features/studio/Surface";
import { ordered, sequence, visual } from "#/features/visualization/project";
import { transition } from "#/features/visualization/transition";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control } from "#/shared/ui/studio/Controls";

import {
  choices,
  graphView,
  type GraphView,
  mapGraph,
  type Mapping,
  predecessorView,
} from "./mapping";
import styles from "./observed.module.css";
import type { TraceBinding } from "./replay";
import { container } from "./values";

type View = "auto" | "row" | "stack" | "queue" | GraphView;
type Props = {
  selected?: TraceBinding;
  locals?: TraceBinding[];
  previous?: unknown;
  cursor: number;
  from?: number;
  direction: "forward" | "back" | "seek";
  graphics: boolean;
  active?: string;
  fallback: string;
  onPin: () => void;
  run: number | string;
};

function project(value: unknown, view: View, mapping?: Mapping) {
  if (view === "stack" || view === "queue") return ordered(value, view);
  return mapping
    ? mapGraph(value, mapping).snapshot
    : view === "edges" || view === "adjacency"
      ? graphView(value, view)
      : visual(value, view === "row");
}

export const ObservedScene: React.FC<Props> = ({
  selected,
  locals,
  previous,
  cursor,
  from,
  direction,
  graphics,
  active,
  fallback,
  onPin,
  run,
}) => {
  const { LL } = useI18nContext();
  const [flat, setFlat] = useState(false);
  const [choice, setChoice] = useState<{
    binding: string;
    view: View;
    mapping?: Mapping;
    predecessor?: string;
  }>();
  const binding = selected?.id;
  const value = selected?.value;
  const current = choice?.binding === binding ? choice : undefined;
  const view = current?.view ?? "auto";
  const mapping = current?.mapping;
  const options = useMemo(
    () => choices(value, mapping?.links),
    [value, mapping],
  );
  const mapped = useMemo(
    () => mapping && mapGraph(value, mapping),
    [value, mapping],
  );
  const snapshot = useMemo(
    () => (mapped ? mapped.snapshot : project(value, view)),
    [mapped, value, view],
  );
  const tables =
    snapshot?.kind === "graph"
      ? (locals?.filter(
          (item) =>
            item.id !== binding &&
            (sequence(item.value) ||
              (container(item.value) &&
                ["object", "dict"].includes(item.value.kind))),
        ) ?? [])
      : [];
  const table = tables.find((item) => item.id === current?.predecessor);
  const overlay = table && snapshot && predecessorView(snapshot, table.value);
  // Audio samples the camera on a committed step, independent of React rendering.
  const azimuth = useMemo(() => ({ current: 0 }), []);
  const observation = useMemo(
    () => ({
      cursor,
      azimuth,
      scrub: direction === "seek",
      change: transition(
        project(previous, view, mapping),
        snapshot,
        direction === "back" ? (from ?? cursor + 1) : cursor,
      ),
    }),
    [cursor, from, previous, snapshot, direction, view, mapping, azimuth],
  );
  const fail = useCallback(() => setFlat(true), []);
  const show =
    graphics && !flat && process.env.NEXT_PUBLIC_DSTRUCT_RENDERER !== "poster";
  const items = sequence(value);
  const rows = !!items?.length && items.every((item) => !!sequence(item));
  const slots = !!items?.length && !rows && !!visual(value, true);
  function choose(view: View, mapping?: Mapping) {
    if (!selected) return;
    onPin();
    setChoice({ binding: selected.id, view, mapping });
  }
  function changeField(key: keyof Omit<Mapping, "version">, field: string) {
    if (!options) return;
    const updated: Mapping = {
      version: 1,
      id: options.ids[0]!,
      links: options.lists[0]!,
      to: options.targets[0] ?? "",
      weight: "",
      ...mapping,
      [key]: field,
    };
    if (key === "links") {
      updated.to = choices(value, field)?.targets[0] ?? "";
      updated.weight = "";
    }
    choose("auto", updated);
  }
  const empty = !!snapshot && !snapshot.marks.length;
  const caption = selected ? selected.name + " · " + selected.text : fallback;
  return (
    <>
      <div className={styles.tools}>
        {snapshot && show && (
          <LiveSound
            key={run}
            snapshot={snapshot}
            active={active}
            operation={cursor}
            observation={observation}
          />
        )}
        {snapshot &&
          graphics &&
          process.env.NEXT_PUBLIC_DSTRUCT_RENDERER !== "poster" && (
            <Control aria-pressed={!flat} onClick={() => setFlat(!flat)}>
              3D
            </Control>
          )}
        {(rows || slots || view !== "auto") && !mapping && (
          <label>
            {LL.SANDBOX_VIEW_AS()}{" "}
            <select
              value={view}
              onChange={(event) => choose(event.target.value as View)}
            >
              <option value="auto">{LL.SANDBOX_AUTO()}</option>
              {(slots || view === "stack") && (
                <option value="stack">{LL.SANDBOX_STACK()}</option>
              )}
              {(slots || view === "queue") && (
                <option value="queue">{LL.SANDBOX_QUEUE()}</option>
              )}
              {((slots && snapshot?.kind === "array") || view === "row") && (
                <option value="row">{LL.SANDBOX_ROW()}</option>
              )}
              {(rows || view === "edges") && (
                <option value="edges">{LL.SANDBOX_EDGES()}</option>
              )}
              {(rows || view === "adjacency") && (
                <option value="adjacency">{LL.SANDBOX_ADJACENCY()}</option>
              )}
            </select>
          </label>
        )}
        {snapshot?.kind === "graph" &&
          current &&
          (!!tables.length || current.predecessor) && (
            <label>
              {LL.SANDBOX_PREDECESSORS()}{" "}
              <select
                value={current.predecessor ?? ""}
                onChange={(event) =>
                  setChoice({
                    ...current,
                    predecessor: event.target.value || undefined,
                  })
                }
              >
                <option value="">{LL.SANDBOX_NONE()}</option>
                {current.predecessor && !table && (
                  <option value={current.predecessor} disabled>
                    {LL.SANDBOX_UNAVAILABLE()}
                  </option>
                )}
                {tables.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        {view !== "auto" && (
          <Control onClick={() => setChoice(undefined)}>
            {LL.SANDBOX_UNDO_VIEW()}
          </Control>
        )}
      </div>
      <div
        className={styles.stage}
        data-observed-cursor={cursor}
        data-kind={snapshot?.kind ?? "text"}
      >
        {show && (
          <Surface
            key={run}
            interactive="inline"
            snapshot={overlay?.snapshot ?? snapshot ?? null}
            observation={observation}
            nodeId={active ?? observation.change?.active}
            fail={fail}
          />
        )}
        {empty && show && <strong>{LL.SANDBOX_EMPTY()}</strong>}
        {(!snapshot || !show) && <strong data-observed-value>{caption}</strong>}
        {snapshot && show && <span data-observed-value>{caption}</span>}
      </div>
      {current?.predecessor && snapshot && (
        <p dir="auto" className={styles.parents}>
          {overlay
            ? table?.name +
              " · " +
              (overlay.summary.join(" · ") || LL.SANDBOX_NONE())
            : LL.SANDBOX_NO_PREDECESSORS()}
        </p>
      )}
      {(view === "edges" || view === "adjacency") && !snapshot && (
        <p>{LL.SANDBOX_INVALID_GRAPH()}</p>
      )}
      {(options || mapping) && (
        <details className={styles.mapping}>
          <summary>{LL.SANDBOX_MAP()}</summary>
          {options && (
            <div className={styles.tools}>
              {(
                [
                  ["id", LL.SANDBOX_ID(), options.ids],
                  ["links", LL.SANDBOX_LINKS(), options.lists],
                  ["to", LL.SANDBOX_TO(), options.targets],
                  ["weight", LL.SANDBOX_WEIGHT(), options.weights],
                ] as const
              ).map(([field, label, keys]) => (
                <label key={field}>
                  {label}
                  <select
                    value={
                      mapping?.[field] ??
                      (field === "weight" ? "" : (keys[0] ?? ""))
                    }
                    onChange={(event) => changeField(field, event.target.value)}
                  >
                    {field === "weight" && (
                      <option value="">{LL.SANDBOX_NONE()}</option>
                    )}
                    {mapping?.[field] && !keys.includes(mapping[field]) && (
                      <option disabled value={mapping[field]}>
                        {LL.SANDBOX_ABSENT()}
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
                  {LL.SANDBOX_PREVIEW_GRAPH()}
                </Control>
              )}
            </div>
          )}
          {mapped?.error && <p>{mapped.error}</p>}
          {mapped?.summary && (
            <p>{mapped.summary.join(" · ") || LL.SANDBOX_NO_EDGES()}</p>
          )}
          {mapping && (
            <Control onClick={() => setChoice(undefined)}>
              {LL.SANDBOX_UNDO_MAP()}
            </Control>
          )}
        </details>
      )}
    </>
  );
};
