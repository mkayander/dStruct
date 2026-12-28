"use client";
import { useEffect, useRef } from "react";

import styles from "./live.module.css";
import type { Snapshot } from "./liveSnapshot";
import type { liveStage } from "./scene/live";

export function Surface({
  snapshot,
  nodeId,
  fail,
}: {
  snapshot: Snapshot;
  nodeId?: string;
  fail: () => void;
}) {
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
        const stage = liveStage(element, fail);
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
  }, [fail]);
  return <div ref={host} className={styles.surface} aria-hidden="true" />;
}
