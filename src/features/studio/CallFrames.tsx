import { useEffect, useRef } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";

import type { VariableUpdate } from "./scene/traces";
import styles from "./studio.module.css";

export function CallFrames({
  sample,
  name,
  selected,
  inspect,
}: {
  sample: VariableUpdate;
  name: string;
  selected: number;
  inspect: (depth: number) => void;
}) {
  const { LL } = useI18nContext();
  const list = useRef<HTMLOListElement>(null);
  const depth = sample.frame.length;
  const [start, end] = sample.frame[0]!;
  // Quicksort frames carry inclusive bounds. Use the root interval as
  // a fixed scale so each child shows precisely which slice it owns.
  const length = Number(end) - Number(start) + 1;
  const active = sample.frame.at(-1)!.join(", ");
  // Put new calls in view, but leave the list still while reading a caller.
  useEffect(() => {
    list.current?.scrollTo({ top: 0, left: 0 });
  }, [active, depth]);
  return (
    <ol ref={list} className={styles.stack} aria-label={LL.STUDIO_STACK()}>
      {sample.frame
        .map((args, index) => {
          const current = index === depth - 1;
          return (
            <li key={index + "-" + args.join(",")} data-active={current}>
              <button
                type="button"
                aria-pressed={selected === index}
                onClick={() => inspect(index)}
              >
                <span>{index + 1}</span>
                <b>
                  {name}({args.join(", ")})
                </b>
                <small>
                  {current ? LL.STUDIO_ACTIVE_CALL() : LL.STUDIO_WAITING_CALL()}
                </small>
                {args.length === 2 && (
                  <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox={"0 0 " + length + " 1"}
                    preserveAspectRatio="none"
                  >
                    <rect
                      x={Number(args[0]) - Number(start)}
                      width={Math.max(0, Number(args[1]) - Number(args[0]) + 1)}
                      height={1}
                    />
                  </svg>
                )}
              </button>
            </li>
          );
        })
        .reverse()}
    </ol>
  );
}
