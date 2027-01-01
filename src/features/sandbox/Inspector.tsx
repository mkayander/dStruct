import { useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import type { TraceBinding, TraceChange } from "./replay";
import styles from "./sandbox.module.css";
import {
  affects,
  atWrite,
  callLabel,
  type inspected,
  type Pin,
  short,
  type Timeline,
} from "./timeline";
import { container, display, unpack } from "./watch";

type Props = {
  trace: Timeline;
  index: number;
  view: ReturnType<typeof inspected>;
  playing: boolean;
  pin?: Pin;
  select: (pin?: Pin) => void;
  inspectFrame: (id?: number) => void;
  seek: (index: number) => void;
};

function stale(value: unknown) {
  return container(value)
    ? value.more
    : !!value &&
        typeof value === "object" &&
        ("$cut" in value || "$accessor" in value || "$ref" in value);
}

function label(local: TraceBinding) {
  return local.text === "" ? '""' : local.text;
}

export const Inspector: React.FC<Props> = ({
  trace,
  index,
  view,
  playing,
  pin,
  select,
  inspectFrame,
  seek,
}) => {
  const { LL } = useI18nContext();
  const { step, active, viewed, locals, changes, backward, pinned } = view;
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState<{
    index: number;
    frame?: number;
    id: string;
  }>();
  const [page, setPage] = useState({ index, offset: 0 });
  const offset = page.index === index ? page.offset : 0;
  const setOffset = (offset: number) => setPage({ index, offset });
  if (!step) return null;
  const writes = atWrite(pin && trace.writes.get(pin.id), index);
  const chain = step.frames.slice().reverse();
  const shown = Math.min(offset, Math.max(0, chain.length - 3));
  const returned = step.event.phase === "return";
  const currentLocals = [...locals];
  // Removed bindings have no live slot but their disappearance is still a change.
  if (viewed === active)
    for (const change of changes) {
      const old = backward ? change.after : change.before;
      if (
        old &&
        !locals.some((local) => local.id === change.id) &&
        (backward ? change.kind === "create" : change.kind === "delete")
      )
        currentLocals.unshift(old);
    }
  const updates = currentLocals.filter((item) =>
    changes.some((change) => affects(change, item.id)),
  );
  // A grouped observation is atomic. Cycle through its changes without
  // inventing intermediate locals or advancing the call/scene timeline.
  const position =
    focused?.index === index && focused.frame === viewed?.id
      ? Math.max(
          0,
          updates.findIndex((item) => item.id === focused.id),
        )
      : 0;
  const focusUpdate = (next: number) => {
    const item = updates[next];
    if (item) setFocused({ index, frame: viewed?.id, id: item.id });
  };
  function changeText(local: TraceBinding, change?: TraceChange) {
    if (stale(local.value) || change?.kind === "unavailable")
      return LL.SANDBOX_TRUNCATED();
    if (!change) return label(local);
    const from = backward ? change.after : change.before;
    const to = backward ? change.before : change.after;
    return (
      (from ? label(from) + " → " : "+ ") +
      (to ? label(to) : LL.SANDBOX_MISSING())
    );
  }
  function chip(local: TraceBinding) {
    const change = changes.find((item) => affects(item, local.id));
    const selected = pin?.id === local.id && pin.frame === viewed?.id;
    const text = changeText(local, change);
    return (
      <Control
        key={local.id}
        aria-pressed={selected}
        title={
          local.name +
          " · " +
          text +
          (!change ? " · " + LL.SANDBOX_NO_CHANGE() : "")
        }
        aria-label={
          (selected ? LL.SANDBOX_UNPIN() : LL.SANDBOX_PIN()) + " " + local.name
        }
        aria-description={
          text + (!change ? " · " + LL.SANDBOX_NO_CHANGE() : "")
        }
        data-updated={!!change}
        data-useful-step={
          !!(
            change?.before &&
            change.after &&
            change.kind !== "unavailable" &&
            step?.event.line
          )
        }
        onClick={() =>
          select(
            !selected && viewed
              ? { name: local.name, id: local.id, frame: viewed.id }
              : undefined,
          )
        }
      >
        <b dir="auto">{local.name}</b>
        <samp dir="auto">{expanded ? text : short(text)}</samp>
        {selected && <small>{LL.SANDBOX_PINNED()}</small>}
      </Control>
    );
  }
  // Announce the same frame and direction as the chips. A missing pin
  // must remain distinct from a namesake in another invocation.
  const summary: string[] = [];
  if (!playing) {
    if (view.lines) summary.push(LL.SANDBOX_LINE() + " " + view.lines);
    if (step.partial) summary.push(LL.SANDBOX_PARTIAL());
    if (pin) {
      const value = pinned
        ? changeText(
            pinned,
            changes.find((change) => affects(change, pin.id)),
          )
        : LL.SANDBOX_UNAVAILABLE();
      summary.push(
        LL.SANDBOX_PINNED() +
          " " +
          pin.name +
          " #" +
          pin.frame +
          " · " +
          short(value),
      );
    }
    for (const local of updates
      .filter((item) => item.id !== pin?.id)
      .slice(0, pin ? 2 : 3)) {
      summary.push(
        local.name +
          " " +
          short(
            changeText(
              local,
              changes.find((change) => affects(change, local.id)),
            ),
          ),
      );
    }
  }
  return (
    <div className={styles.inspector}>
      <div className={styles.sr} aria-live="polite" aria-atomic="true">
        {summary.join(" · ")}
      </div>
      {returned && (
        <div className={styles.returned}>
          {LL.SANDBOX_RETURN()} ·{" "}
          <samp>{display(unpack(step.event.value))}</samp>
        </div>
      )}
      {step.event.kind === "exception" && (
        <div className={styles.returned}>
          {LL.SANDBOX_EXCEPTION()} ·{" "}
          <samp>{display(unpack(step.event.value))}</samp>
        </div>
      )}
      {step.partial && <small>{LL.SANDBOX_PARTIAL()}</small>}
      {currentLocals.length > 0 && (
        <div
          className={styles.chips}
          role="group"
          aria-label={LL.STUDIO_VARIABLES()}
        >
          {(expanded ? currentLocals : currentLocals.slice(0, 3)).map(chip)}
          {currentLocals.length > 3 && (
            <Control
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {LL.SANDBOX_MORE()} ({currentLocals.length})
            </Control>
          )}
        </div>
      )}
      {updates.length > 1 && (
        <div className={styles.row}>
          <Control
            disabled={position === 0}
            aria-label={LL.SANDBOX_PREV_MICRO()}
            onClick={() => focusUpdate(position - 1)}
          >
            <Glyph name="back" />
          </Control>
          <Control
            disabled={position === updates.length - 1}
            aria-label={LL.SANDBOX_NEXT_MICRO()}
            onClick={() => focusUpdate(position + 1)}
          >
            <Glyph name="next" />
          </Control>
          <samp>
            {position + 1} / {updates.length} · {updates[position]!.name} ·{" "}
            {changeText(
              updates[position]!,
              changes.find((change) => affects(change, updates[position]!.id)),
            )}
          </samp>
        </div>
      )}
      {pinned && pinned.text.length > 48 && (
        <details>
          <summary>
            {LL.SANDBOX_SHOW_VALUE()} · {pinned.name}
          </summary>
          <pre dir="ltr">{pinned.text}</pre>
        </details>
      )}
      {pin && (
        <div className={styles.row}>
          {(!pinned || viewed?.id !== pin.frame) && (
            <Control onClick={() => select()}>
              {LL.SANDBOX_UNPIN()} {pin.name} · #{pin.frame} ·{" "}
              {pinned ? short(pinned.text) : LL.SANDBOX_UNAVAILABLE()}
            </Control>
          )}
          <Control
            disabled={writes.previous === undefined}
            onClick={() => seek(writes.previous!)}
          >
            <Glyph name="back" />
            {LL.SANDBOX_PREV_WRITE()}
          </Control>
          <Control
            disabled={writes.next === undefined}
            onClick={() => seek(writes.next!)}
          >
            {LL.SANDBOX_NEXT_WRITE()}
            <Glyph name="next" />
          </Control>
        </div>
      )}
      {chain.length > 1 && (
        <>
          <div className={styles.row}>
            <span className={ui.label}>
              {LL.STUDIO_STACK()} · {chain.length}
            </span>
            {shown > 0 && (
              <Control
                onClick={() => {
                  setOffset(0);
                  inspectFrame();
                }}
              >
                {LL.SANDBOX_CURRENT()}
              </Control>
            )}
            {chain.length > 3 && (
              <Control
                onClick={() =>
                  setOffset(shown + 3 >= chain.length ? 0 : shown + 3)
                }
              >
                {LL.SANDBOX_MORE_CALLS()} {shown + 1}–{shown + 3}
              </Control>
            )}
          </div>
          <ol className={styles.stack} aria-label={LL.STUDIO_STACK()}>
            {chain.slice(shown, shown + 3).map((frame) => (
              <li key={frame.id}>
                <Control
                  aria-pressed={frame === viewed}
                  onClick={() =>
                    inspectFrame(frame === active ? undefined : frame.id)
                  }
                >
                  <small>
                    {frame === active
                      ? LL.STUDIO_ACTIVE_CALL()
                      : LL.STUDIO_WAITING_CALL()}{" "}
                    #{frame.id}
                  </small>
                  <samp dir="ltr">
                    {frame.scope}(
                    {short(callLabel(trace.entries.get(frame.id)) ?? "", 64)})
                  </samp>
                  <small>
                    {LL.SANDBOX_LINE()} {frame.line || "—"}
                  </small>
                </Control>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
};
