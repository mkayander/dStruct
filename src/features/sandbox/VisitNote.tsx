import { useMemo, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import { interval } from "./interval";
import type { TraceStep } from "./replay";
import styles from "./sandbox.module.css";

type Props = {
  code: readonly string[];
  steps: readonly TraceStep[];
  index: number;
  seek: (index: number) => void;
};

export function VisitNote({ code, steps, index, seek }: Props) {
  const { LL } = useI18nContext();
  const match = useMemo(() => interval(steps, code), [steps, code]);
  const [dismissed, dismiss] = useState(false);
  const [origin, remember] = useState<number>();
  if (!match || dismissed) return null;
  const visit = match.visits.indexOf(index);
  const jump = (target: number) => {
    remember(origin ?? index);
    seek(match.visits[target]!);
  };
  return (
    <aside className={styles.visit}>
      <div>
        <span>{LL.SANDBOX_VISITS(match)}</span>
        <Control
          aria-label={LL.SANDBOX_VISIT_DISMISS()}
          onClick={() => dismiss(true)}
        >
          ×
        </Control>
      </div>
      {origin === undefined ? (
        <Control onClick={() => jump(0)}>{LL.SANDBOX_VISIT_CHECK()}</Control>
      ) : (
        <>
          <small>{LL.SANDBOX_VISIT_NOTE()}</small>
          <pre dir="ltr">
            {LL.SANDBOX_LINE()} {match.line - 1} {code[match.line - 2]?.trim()}
          </pre>
          <div className={styles.row}>
            <Control
              disabled={visit <= 0}
              aria-label={LL.SANDBOX_VISIT_PREV()}
              onClick={() => jump(visit - 1)}
            >
              <Glyph name="back" />
            </Control>
            <span aria-live="polite">
              {LL.SANDBOX_VISIT()} {visit < 0 ? "—" : visit + 1} / 3
            </span>
            <Control
              disabled={visit === 2}
              aria-label={LL.SANDBOX_VISIT_NEXT()}
              onClick={() => jump(visit + 1)}
            >
              <Glyph name="next" />
            </Control>
            <Control
              onClick={() => {
                seek(origin);
                remember(undefined);
              }}
            >
              {LL.SANDBOX_VISIT_BACK()}
            </Control>
          </div>
        </>
      )}
    </aside>
  );
}
