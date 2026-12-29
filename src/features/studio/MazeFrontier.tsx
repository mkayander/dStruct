import { useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";

import type { Operation } from "./scene/traces";
import styles from "./studio.module.css";

export function MazeFrontier({
  operation,
  stack,
  path,
  onPause,
}: {
  operation: Operation;
  stack: boolean;
  path: number[];
  onPause: () => void;
}) {
  const { LL } = useI18nContext();
  const tracing = operation.pathAt !== undefined;
  const cells = tracing
    ? path.slice(-1 - operation.pathAt!)
    : operation.pending!;
  const reached = !tracing && operation.group?.includes(path.at(-1)!);
  const label = tracing
    ? LL.STUDIO_PENDING_PATH()
    : stack
      ? LL.STUDIO_PENDING_STACK()
      : LL.STUDIO_PENDING_QUEUE();
  const rule = tracing
    ? LL.STUDIO_PATH_RULE()
    : stack
      ? LL.STUDIO_STACK_RULE()
      : LL.STUDIO_QUEUE_RULE();

  return (
    <Frontier
      label={label}
      rule={rule}
      cells={cells}
      head={tracing ? "" : LL.STUDIO_PENDING_NEXT()}
      reached={reached}
      onPause={onPause}
    />
  );
}

export function Frontier({
  label,
  rule,
  cells,
  head,
  reached,
  onPause,
}: {
  label: string;
  rule: string;
  cells: readonly (string | number)[];
  head: string;
  reached?: boolean;
  onPause: () => void;
}) {
  const { LL } = useI18nContext();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.frontier}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          onPause();
          setOpen(!open);
        }}
      >
        <span className={styles.frontierLabel}>
          {label} <b>{cells.length}</b>
        </span>
        {reached ? (
          <span>{LL.STUDIO_GOAL()}</span>
        ) : (
          <>
            {head && cells.length > 0 && <small>{head}</small>}
            <span className={styles.ribbon}>
              {cells.slice(0, 6).map((cell, index) => (
                <span key={cell} data-head={index === 0}>
                  {cell}
                </span>
              ))}
            </span>
          </>
        )}
        <span className={styles.chevron} aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open && (
        <div className={styles.pending}>
          <p>{rule}</p>
          <ol aria-label={label}>
            {cells.map((cell, index) => (
              <li data-head={index === 0 && !reached} key={cell}>
                {cell}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
