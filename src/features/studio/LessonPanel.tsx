"use client";
import { useState } from "react";

import {
  callstackSelectors,
  callstackSlice,
} from "#/features/callstack/model/callstackSlice";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import { lessonLine } from "./lesson";
import styles from "./lesson.module.css";

export function Lesson({
  matches,
  expand,
}: {
  matches: boolean;
  expand?: () => void;
}) {
  const { LL } = useI18nContext();
  const dispatch = useAppDispatch();
  const [hint, setHint] = useState(0);
  const frames = useAppSelector(callstackSelectors.selectAll);
  const { lastRunCodeSource, expected, codeModifiedSinceRun } = useAppSelector(
    (state) => state.callstack,
  );
  if (codeModifiedSinceRun || expected !== "[1,3,2,7,6,5,4]") return null;
  if (matches) return <p role="status">{LL.LESSON_NEXT()}</p>;
  const line = lessonLine(lastRunCodeSource);
  if (!line) return null;
  const index = frames.findLastIndex(
    (frame) => "source" in frame && frame.source?.line === line,
  );
  function jump() {
    dispatch(callstackSlice.actions.setIsPlaying(false));
    dispatch(callstackSlice.actions.setFrameIndex(index));
  }
  if (expand) {
    return index >= 0 ? (
      <button
        type="button"
        className={styles.jump}
        aria-label={LL.LESSON_STEP() + " · " + LL.SANDBOX_LINE() + " " + line}
        onClick={() => {
          jump();
          expand();
        }}
      >
        {LL.SANDBOX_LINE()} {line} <span aria-hidden="true">↗</span>
      </button>
    ) : null;
  }
  return (
    <div className={styles.lesson}>
      <strong>{LL.LESSON_ASK()}</strong>
      {index >= 0 && (
        <button type="button" onClick={jump}>
          {LL.LESSON_STEP()} · {LL.SANDBOX_LINE()} {line}
        </button>
      )}
      {hint > 0 && <p>{LL.LESSON_CLUE()}</p>}
      {hint < 2 ? (
        <button type="button" onClick={() => setHint(hint + 1)}>
          {hint === 0 ? LL.LESSON_HINT() : LL.LESSON_FIX()}
        </button>
      ) : (
        <p>
          <code>
            {LL.SANDBOX_LINE()} {line} ·{" "}
            {lastRunCodeSource?.split("\n")[line - 1]}
          </code>
          <br />
          {LL.LESSON_REPAIR()}
        </p>
      )}
    </div>
  );
}
