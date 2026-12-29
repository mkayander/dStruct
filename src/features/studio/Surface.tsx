"use client";
import { useEffect, useRef, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import styles from "./live.module.css";
import type { Snapshot } from "./liveSnapshot";
import type { liveStage } from "./scene/live";

export function Surface({
  snapshot,
  nodeId,
  fail,
  interactive = false,
}: {
  interactive?: boolean | "inline";
  snapshot: Snapshot;
  nodeId?: string;
  fail: () => void;
}) {
  const { LL } = useI18nContext();
  const [adjusted, setAdjusted] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<ReturnType<typeof liveStage> | null>(null);
  const latest = useRef({ snapshot, nodeId });
  // Send the applied runtime snapshot to the renderer exactly once per operation.
  useEffect(() => {
    latest.current = { snapshot, nodeId };
    runtime.current?.update(snapshot, nodeId);
  }, [snapshot, nodeId]);
  // A renderer belongs to this mounted viewer and releases all GPU resources on exit.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    void import("./scene/live")
      .then(({ liveStage }) => {
        if (cancelled) return;
        const stage = liveStage(
          element,
          fail,
          interactive ? setAdjusted : undefined,
          interactive !== "inline",
        );
        runtime.current = stage;
        stage.update(latest.current.snapshot, latest.current.nodeId);
      })
      .catch(() => {
        if (!cancelled) fail();
      });
    return () => {
      cancelled = true;
      runtime.current?.dispose();
      runtime.current = null;
    };
  }, [fail, interactive]);
  if (!interactive)
    return <div ref={host} className={styles.surface} aria-hidden="true" />;
  return (
    <>
      <div
        ref={host}
        className={styles.surface + " " + styles.interactive}
        tabIndex={0}
        role="img"
        aria-label={LL.STUDIO_TOUCH()}
        aria-description={LL.STUDIO_KEYS()}
        onKeyDown={(event) => event.stopPropagation()}
      />
      {adjusted && (
        <Control
          className={styles.reset}
          aria-label={LL.STUDIO_RESET()}
          onClick={() => {
            host.current?.focus({ preventScroll: true });
            runtime.current?.resetView?.();
          }}
        >
          <Glyph name="reset" />
        </Control>
      )}
    </>
  );
}
