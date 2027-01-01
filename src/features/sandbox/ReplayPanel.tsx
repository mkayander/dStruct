import { useMemo } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import { assignment } from "./checkpoints";
import { Inspector } from "./Inspector";
import { ObservedScene } from "./ObservedScene";
import styles from "./sandbox.module.css";
import { type inspected, type Pin, short } from "./timeline";
import type { RunState } from "./useRun";
import { VisitNote } from "./VisitNote";
import { display, unpack } from "./watch";

type Props = {
  state: RunState;
  source: string;
  preview?: string;
  graphics: boolean;
  record: boolean;
  view: ReturnType<typeof inspected>;
  pin?: Pin;
  select: (pin?: Pin) => void;
};

export const ReplayPanel: React.FC<Props> = ({
  state,
  source,
  preview,
  graphics,
  record,
  view,
  pin,
  select,
}) => {
  const { LL } = useI18nContext();
  const { id, busy, trace, cursor, playing, speed, seek, toggle, setSpeed } =
    state;
  const { step, viewed, selected, lines, mark, highlight } = view;
  const frame = step?.event;
  const index = cursor.index;
  const last = trace.steps.length - 1;
  const { playback, raw, details } = state;
  const { current, count, start, end, previous, next, target } = playback;
  const change = step && !view.backward && assignment(step);
  const created =
    !view.backward &&
    !step?.partial &&
    step?.changes.length === 1 &&
    step.changes[0]?.kind === "create"
      ? step.changes[0].after
      : undefined;
  const countLabel =
    (raw ? LL.SANDBOX_EVENT() : LL.SANDBOX_STEP()) +
    " " +
    (step ? current + 1 : 0) +
    " / " +
    count;
  const inside =
    end > start
      ? LL.SANDBOX_INSIDE({
          position: index - start + 1,
          count: end - start + 1,
        })
      : "";
  const over = trace.over[index];
  const out = trace.out[index];
  const code = useMemo(() => source.split(/\r?\n/), [source]);
  const output = useMemo(
    () =>
      trace.steps
        .filter((step) => step.event.kind === "output")
        .map((step) => display(unpack(step.event.value))),
    [trace],
  );
  const input = useMemo(() => {
    if (!preview || id) return;
    const args: unknown = JSON.parse(preview);
    if (!args || typeof args !== "object") return;
    if (Array.isArray(args) && args.length === 1 && Array.isArray(args[0]))
      return args[0];
    return Object.values(args);
  }, [preview, id]);
  const fallback = pin
    ? pin.name + " · " + LL.SANDBOX_UNAVAILABLE()
    : step
      ? LL.SANDBOX_NO_DATA()
      : !record
        ? LL.SANDBOX_OFF()
        : id && !busy
          ? LL.SANDBOX_NO_TRACE()
          : LL.SANDBOX_WAIT();
  return (
    <section className={styles.results} aria-label={LL.SANDBOX_REPLAY()}>
      <div>
        <span className={ui.label}>
          {frame ? frame.scope + " · " + frame.kind : LL.SANDBOX_READY()}
        </span>
        {input ? (
          <div className={styles.preview}>
            <span className={ui.label}>{LL.SANDBOX_PREVIEW()}</span>
            <ol dir="ltr">
              {input.slice(0, 16).map((item, index) => (
                <li key={index}>
                  <samp>{JSON.stringify(item)}</samp>
                  <small>{index}</small>
                </li>
              ))}
              {input.length > 16 && <li>…</li>}
            </ol>
            <p>{LL.SANDBOX_WAIT()}</p>
          </div>
        ) : (
          <ObservedScene
            key={"scene-" + id}
            run={id}
            graphics={graphics}
            cursor={index}
            from={cursor.from}
            direction={cursor.direction}
            active={mark}
            selected={selected}
            locals={
              selected &&
              step?.frames.find((frame) => frame.locals.includes(selected))
                ?.locals
            }
            previous={view.previous}
            fallback={fallback}
            onPin={() => {
              if (selected && viewed && !pin)
                select({
                  name: selected.name,
                  id: selected.id,
                  frame: viewed.id,
                });
            }}
          />
        )}
      </div>
      <div>
        <pre dir="ltr" data-source-line={lines}>
          {frame?.kind === "highlight"
            ? frame.scope +
              " · " +
              highlight
                .filter((item) => item.name !== "items")
                .map((item) => item.name + " " + item.text)
                .join(" · ")
            : lines
              ? LL.SANDBOX_LINE() +
                " " +
                lines +
                "  " +
                (code[lines - 1]?.trim() ?? "")
              : frame?.kind === "output"
                ? display(unpack(frame.value))
                : " "}
        </pre>
        <div className={styles.transport}>
          {step && (
            <div className={styles.detail}>
              <div role="group" aria-label={LL.SANDBOX_DETAIL()}>
                <Control aria-pressed={!raw} onClick={() => details(false)}>
                  {LL.SANDBOX_STEPS()}
                </Control>
                <Control aria-pressed={raw} onClick={() => details(true)}>
                  {LL.SANDBOX_EVENTS()}
                </Control>
              </div>
              <span dir="auto">
                {raw ? LL.SANDBOX_EVENT() : LL.SANDBOX_STEP()}{" "}
                <span dir="ltr">
                  {current + 1} / {count}
                </span>
              </span>
            </div>
          )}
          {step && (
            <div className={styles.caption}>
              {change ? (
                LL.SANDBOX_CHANGED(change)
              ) : created &&
                (created.value === null ||
                  typeof created.value !== "object") ? (
                <span dir="auto">
                  {short(created.name, 24)} ={" "}
                  {short(JSON.stringify(created.value), 32)}
                </span>
              ) : !view.backward &&
                !step.partial &&
                step.event.phase === "after" &&
                !step.changes.length ? (
                LL.SANDBOX_OBSERVED()
              ) : null}
              {inside && <small>{inside}</small>}
            </div>
          )}
          <input
            aria-label={LL.SANDBOX_STEP()}
            type="range"
            min={0}
            max={Math.max(0, count - 1)}
            value={current}
            aria-valuetext={[countLabel, inside].filter(Boolean).join(" · ")}
            disabled={count < 2}
            onInput={(event) => seek(target(Number(event.currentTarget.value)))}
          />
          <div className={styles.row}>
            <Control
              aria-label={LL.SANDBOX_PREV()}
              disabled={previous === undefined}
              onClick={() => seek(previous!, "back")}
            >
              <Glyph name="back" />
            </Control>
            <Control
              disabled={count < 2 || busy}
              onClick={toggle}
              aria-label={
                playing
                  ? LL.HOME_LANDING_PREVIEW_PAUSE()
                  : LL.HOME_LANDING_PREVIEW_PLAY()
              }
            >
              <Glyph name={playing ? "pause" : "play"} />
            </Control>
            <Control
              aria-label={LL.STUDIO_PENDING_NEXT()}
              disabled={next === undefined}
              onClick={() => seek(next!, "forward")}
            >
              <Glyph name="next" />
            </Control>

            <select
              aria-label={LL.STUDIO_SPEED()}
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            >
              {[0.25, 0.5, 1, 1.5, 2, 4].map((rate) => (
                <option key={rate} value={rate}>
                  {rate}×
                </option>
              ))}
            </select>
          </div>
        </div>
        {!busy && !state.limited && state.returned !== undefined && step && (
          <VisitNote
            key={id}
            code={code}
            steps={trace.steps}
            index={index}
            seek={seek}
          />
        )}
        <Inspector
          key={"inspector-" + id}
          view={view}
          trace={trace}
          index={index}
          playing={playing}
          pin={pin}
          select={select}
          seek={seek}
          inspectFrame={(frame) => {
            state.setPlaying(false);
            state.setCaller(frame);
          }}
        />
        {step && (
          <details>
            <summary>{LL.SANDBOX_CONTROLS()}</summary>
            <div className={styles.row}>
              <Control
                disabled={index >= last}
                onClick={() => seek(index + 1, "forward")}
              >
                {LL.SANDBOX_INTO()}
              </Control>
              <Control
                disabled={over === undefined}
                onClick={() => seek(over!)}
              >
                {LL.SANDBOX_OVER()}
              </Control>
              <Control disabled={out === undefined} onClick={() => seek(out!)}>
                {LL.SANDBOX_OUT()}
              </Control>
            </div>
            {(over === undefined || out === undefined) && (
              <small>{LL.SANDBOX_NO_TARGET()}</small>
            )}
          </details>
        )}
        {(!!output.length || !!state.stdout) && (
          <details open>
            <summary>{LL.SANDBOX_CONSOLE()}</summary>
            <pre>{state.stdout || output.join("\n")}</pre>
          </details>
        )}
      </div>
    </section>
  );
};
