"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { selectCallstack } from "#/features/callstack/model/callstackSlice";
import { Control } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";
import { useAppSelector } from "#/store/hooks";

import styles from "./live.module.css";
import { arraySnapshot, nodeSnapshot, type Snapshot } from "./liveSnapshot";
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

export function LiveStructure({ automatic }: { automatic: boolean }) {
  const { frames, frameIndex } = useAppSelector(selectCallstack);
  const frame = frames[frameIndex];
  const trees = useAppSelector((state) => state.treeNode);
  const arrays = useAppSelector((state) => state.arrayStructure);
  const [selected, setSelected] = useState("");
  const [enabled, setEnabled] = useState(automatic);
  const [failed, setFailed] = useState(false);
  const fallback = useCallback(() => setFailed(true), []);
  const choices = useMemo(() => {
    const names = Object.keys(trees);
    for (const [name, row] of Object.entries(arrays))
      if (!row.parentName && !row.isNested) names.push(name);
    return names;
  }, [trees, arrays]);
  const name = choices.includes(selected) ? selected : choices[0];
  const snapshot = useMemo(() => {
    if (!name) return null;
    const tree = trees[name];
    return tree ? nodeSnapshot(tree) : arraySnapshot(arrays, name);
  }, [trees, arrays, name]);
  if (
    !name ||
    !snapshot ||
    failed ||
    process.env.NEXT_PUBLIC_DSTRUCT_RENDERER === "poster"
  )
    return null;
  const active = frame && "nodeId" in frame ? frame.nodeId : undefined;
  const item = snapshot.marks.find((mark) => mark.id === active);
  return (
    <div className={styles.layer + " " + ui.theme} data-active={enabled}>
      {enabled && (
        <Surface snapshot={snapshot} nodeId={active} fail={fallback} />
      )}
      <div className={styles.tools}>
        <Control aria-pressed={enabled} onClick={() => setEnabled(!enabled)}>
          {enabled ? "2D" : "3D"}
        </Control>
        {enabled && choices.length > 1 && (
          <select
            value={name}
            onChange={(event) => setSelected(event.target.value)}
            aria-label="Watch structure"
          >
            {choices.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        )}
        {enabled && (
          <span>
            Live · {name} {item && " · " + item.value}
          </span>
        )}
      </div>
    </div>
  );
}
