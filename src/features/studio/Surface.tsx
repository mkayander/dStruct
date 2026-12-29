"use client";
import { useEffect, useRef, useState } from "react";

import type { ObservationView } from "#/features/visualization/transition";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import styles from "./live.module.css";
import type { Snapshot } from "./liveSnapshot";
import type { liveStage } from "./scene/live";

export function Surface({
  snapshot,
  nodeId,
  fail,
  observation,
  interactive = false,
}: {
  interactive?: boolean | "inline";
  snapshot: Snapshot | null;
  nodeId?: string;
  observation?: ObservationView;
  fail: () => void;
}) {
  const { LL } = useI18nContext();
  const [adjusted, setAdjusted] = useState(false);
  // Scalar-only runs never load Three.js. Once a run has a scene, keep one
  // renderer through transient text frames instead of reacquiring WebGL.
  const [started, setStarted] = useState(!!snapshot);
  if (snapshot && !started) setStarted(true);
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<ReturnType<typeof liveStage> | null>(null);
  const latest = useRef({ snapshot, nodeId, observation });
  // Send the applied runtime snapshot to the renderer exactly once per operation.
  useEffect(() => {
    latest.current = { snapshot, nodeId, observation };
    if (snapshot) runtime.current?.update(snapshot, nodeId, observation);
    else runtime.current?.suspend();
  }, [snapshot, nodeId, observation]);
  // A renderer belongs to this mounted viewer and releases all GPU resources on exit.
  useEffect(() => {
    const element = host.current;
    if (!element || !started) return;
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
        if (!latest.current.snapshot) {
          stage.suspend();
          return;
        }
        stage.update(
          latest.current.snapshot,
          latest.current.nodeId,
          latest.current.observation,
        );
      })
      .catch(() => {
        if (!cancelled) fail();
      });
    return () => {
      cancelled = true;
      runtime.current?.dispose();
      runtime.current = null;
    };
  }, [fail, interactive, started]);
  if (!interactive)
    return <div ref={host} className={styles.surface} aria-hidden="true" />;
  return (
    <>
      <div
        ref={host}
        className={styles.surface + " " + styles.interactive}
        tabIndex={0}
        hidden={!snapshot}
        role="img"
        aria-label={LL.STUDIO_TOUCH()}
        aria-description={LL.STUDIO_KEYS()}
        onKeyDown={(event) => event.stopPropagation()}
      />
      {snapshot && adjusted && (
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
