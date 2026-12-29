"use client";
import { useCallback, useMemo, useState } from "react";

import { selectCallstack } from "#/features/callstack/model/callstackSlice";
import { Control } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";
import { useAppSelector } from "#/store/hooks";

import styles from "./live.module.css";
import { arraySnapshot, nodeSnapshot } from "./liveSnapshot";
import { LiveSound } from "./LiveSound";
import { Surface } from "./Surface";

export { Surface } from "./Surface";

export function LiveStructure() {
  const { frames, frameIndex } = useAppSelector(selectCallstack);
  const frame = frames[frameIndex];
  const trees = useAppSelector((state) => state.treeNode);
  const arrays = useAppSelector((state) => state.arrayStructure);
  const [selected, setSelected] = useState("");
  const [enabled, setEnabled] = useState(true);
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
        <Surface
          interactive
          snapshot={snapshot}
          nodeId={active}
          fail={fallback}
        />
      )}
      <div className={styles.tools}>
        <Control aria-pressed={enabled} onClick={() => setEnabled(!enabled)}>
          {enabled ? "2D" : "3D"}
        </Control>
        {enabled && (
          <LiveSound
            snapshot={snapshot}
            active={active}
            operation={frameIndex}
          />
        )}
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
