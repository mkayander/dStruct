import React, { useEffect, useId, useState } from "react";

import {
  selectCallstackError,
  selectCallstackIsReady,
  selectCallstackResult,
  selectCallstackRuntime,
  selectConsoleLogs,
} from "#/features/callstack/model/callstackSlice";
import { CallstackTable } from "#/features/callstack/ui/CallstackTable";
import { compareResult } from "#/features/codeRunner/lib/checkResult";
import { recordJourney } from "#/features/cookieConsent/lib/journey";
import { lessonSlug } from "#/features/studio/lesson";
import { Lesson } from "#/features/studio/LessonPanel";
import { useI18nContext } from "#/shared/hooks";
import { LoadingSkeletonOverlay } from "#/shared/ui/atoms/LoadingSkeletonOverlay";
import { PanelWrapper } from "#/shared/ui/templates/PanelWrapper";
import { useAppSelector } from "#/store/hooks";

import styles from "./output.module.css";

export const ConsoleOutput: React.FC = () => {
  const { LL } = useI18nContext();

  const logs = useAppSelector(selectConsoleLogs);

  const [timestamps, setTimestamps] = useState(false);
  const [follow, setFollow] = useState(false);
  const start = useAppSelector((state) => state.callstack.startTimestamp);
  const index = useAppSelector((state) =>
    follow ? state.callstack.frameIndex : null,
  );
  if (!logs.length) return null;

  return (
    <section>
      <div className={styles.row}>
        {LL.CONSOLE_OUTPUT()}
        <label>
          <input
            type="checkbox"
            checked={timestamps}
            onChange={(event) => setTimestamps(event.target.checked)}
          />
          {LL.CONSOLE_TIMESTAMPS()}
        </label>
        <label>
          <input
            type="checkbox"
            checked={follow}
            onChange={(event) => setFollow(event.target.checked)}
          />
          {LL.CONSOLE_PLAYBACK()}
        </label>
      </div>
      <div className={styles.logs}>
        {logs.map(
          (log) =>
            (index === null || log.frameIndex <= index) && (
              <div key={log.id}>
                {timestamps && start !== null && (
                  <span>
                    +{(log.timestamp - start).toFixed(2)} {LL.MS()}{" "}
                  </span>
                )}
                {log.args.join(" ")}
              </div>
            ),
        )}
      </div>
    </section>
  );
};
export type OutputPanelProps = {
  /** Optional actions to render in the tab header (e.g. collapse toggle on mobile) */
  trailingHeaderActions?: React.ReactNode;
  /** From SplitPanelsLayout - panel vertical size (unused, for type compatibility) */
  verticalSize?: number;
  /** Controlled tab value ("1" = Output, "2" = Callstack) */
  value?: string;
  /** Called when tab changes (for controlled mode) */
  onTabChange?: (newValue: string) => void;
  /** When true, render only the tab bar (for collapsed state on mobile) */
  headerOnly?: boolean;
};

export const OutputPanel: React.FC<OutputPanelProps> = ({
  trailingHeaderActions,
  value: controlledValue,
  onTabChange,
  headerOnly = false,
}) => {
  const [internalValue, setInternalValue] = useState("1");
  const value = controlledValue ?? internalValue;

  const { LL } = useI18nContext();

  const handleChange = (newValue: string) => {
    if (controlledValue === undefined) {
      setInternalValue(newValue);
    }
    onTabChange?.(newValue);
  };

  const isReady = useAppSelector(selectCallstackIsReady);
  const runtime = useAppSelector(selectCallstackRuntime);
  const result = useAppSelector(selectCallstackResult);
  const expected = useAppSelector((state) => state.callstack.expected);
  const benchmark = useAppSelector((state) => state.callstack.benchmarkResults);
  const stale = useAppSelector(
    (state) =>
      state.callstack.codeModifiedSinceRun &&
      state.callstack.lastRunCodeSource != null,
  );
  const checked = expected !== undefined && !benchmark && !stale;
  const checkedSlug = useAppSelector((state) => state.callstack.checkedSlug);
  const comparison = checked
    ? compareResult(String(result), expected, checkedSlug)
    : undefined;
  const matches = comparison?.matches === true;
  const difference = comparison?.difference;
  const error = useAppSelector(selectCallstackError);

  const mismatch = isReady && !error && checked && !matches;
  const lesson =
    checked &&
    !error &&
    checkedSlug === lessonSlug &&
    expected === "[1,3,2,7,6,5,4]";
  const detail = difference ? (
    <>
      {LL.RESULT_FIRST_DIFF({ index: difference.index })}
      <span className={styles.values}>
        <span>
          {LL.EXPECTED_RESULT()}{" "}
          <code dir="ltr">{difference.expected ?? LL.RESULT_MISSING()}</code>
        </span>
        <span>
          {LL.RETURNED()}{" "}
          <code dir="ltr">{difference.actual ?? LL.RESULT_MISSING()}</code>
        </span>
      </span>
    </>
  ) : null;

  // Count a committed result panel, without forwarding any of its content.
  useEffect(() => {
    if (headerOnly || benchmark || stale || !isReady || value !== "1") return;
    recordJourney(
      "result",
      undefined,
      undefined,
      error
        ? "error"
        : !checked
          ? "unchecked"
          : matches
            ? "match"
            : "different",
    );
  }, [headerOnly, benchmark, stale, isReady, value, error, checked, matches]);

  const id = useId();
  const tabs = [LL.OUTPUT(), LL.CALLSTACK()];
  const tabBar = (
    <div className={styles.header}>
      <div className={styles.tabs} role="tablist" aria-label={LL.PANEL_TABS()}>
        {tabs.map((label, index) => {
          const key = String(index + 1);
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={id + key}
              aria-selected={value === key}
              aria-controls={headerOnly ? undefined : id + "panel" + key}
              tabIndex={value === key ? 0 : -1}
              onClick={() => handleChange(key)}
              onKeyDown={(event) => {
                const next =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? 1
                      : ["ArrowLeft", "ArrowRight"].includes(event.key)
                        ? 1 - index
                        : null;
                if (next === null) return;
                event.preventDefault();
                const target = document.getElementById(id + String(next + 1));
                target?.focus();
                target?.click();
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      {trailingHeaderActions}
    </div>
  );

  return (
    <PanelWrapper>
      {!headerOnly && <LoadingSkeletonOverlay />}
      {tabBar}
      {headerOnly && isReady && (mismatch || stale || error || lesson) && (
        <div
          role={error ? "alert" : "status"}
          className={styles.summary}
          data-output-summary
        >
          <div>
            {lesson && matches ? null : error ? (
              <span className={styles.error}>{error.message}</span>
            ) : stale ? (
              LL.SANDBOX_STALE()
            ) : (
              (detail ?? LL.RESULT_DIFF())
            )}
          </div>
          {lesson && (
            <Lesson matches={matches} expand={() => handleChange("1")} />
          )}
        </div>
      )}
      {!headerOnly && (
        <>
          {" "}
          <div
            role="tabpanel"
            hidden={value !== "1"}
            aria-labelledby={id + "1"}
            id={id + "panel1"}
            tabIndex={0}
            className={styles.body}
          >
            {value === "1" &&
              (!isReady ? (
                <div className={styles.empty}>
                  {LL.YOU_NEED_TO_RUN_THE_CODE_FIRST()}
                </div>
              ) : error ? (
                <div className={styles.error} role="alert">
                  <strong>
                    {error.name}: {error.message}
                  </strong>
                  {error.stack && <pre>{error.stack}</pre>}
                </div>
              ) : (
                <>
                  <div role="status" aria-atomic="true">
                    <div className={styles.row}>
                      <strong
                        className={
                          checked
                            ? matches
                              ? styles.success
                              : styles.warning
                            : undefined
                        }
                      >
                        {stale
                          ? LL.SANDBOX_STALE()
                          : benchmark
                            ? LL.TIMING_ONLY()
                            : !checked
                              ? LL.RAN_UNCHECKED()
                              : matches
                                ? LL.RESULT_MATCH()
                                : LL.RESULT_DIFF()}
                      </strong>
                      {typeof runtime === "number" && (
                        <span>
                          {LL.RUNTIME()}: {runtime.toFixed(2)} {LL.MS()}
                        </span>
                      )}
                    </div>
                    {detail && <div className={styles.warning}>{detail}</div>}
                  </div>
                  {mismatch && (
                    <div>
                      {LL.EXPECTED_RESULT()} <code dir="ltr">{expected}</code>
                    </div>
                  )}
                  {lesson && <Lesson key={String(result)} matches={matches} />}
                  <ConsoleOutput />
                  <div>
                    {LL.RETURNED()}:<pre>{result}</pre>
                  </div>
                </>
              ))}
          </div>
          <div
            role="tabpanel"
            hidden={value !== "2"}
            aria-labelledby={id + "2"}
            id={id + "panel2"}
            className={styles.operations}
          >
            {value === "2" && <CallstackTable />}
          </div>
        </>
      )}
    </PanelWrapper>
  );
};
