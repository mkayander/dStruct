"use client";
import React, { useEffect, useRef } from "react";

import {
  type TreeNodeData,
  treeNodeSlice,
} from "#/entities/dataStructures/node/model/nodeSlice";
import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import { selectDisableLayoutTransitions } from "#/features/treeViewer/model/editorSlice";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import styles from "./nodes.module.css";

const formatNodeLabel = (entry: unknown) => {
  try {
    return safeStringify(entry);
  } catch {
    // A structured-cloneable payload can still contain cycles.
    return "…";
  }
};

export type NodeBaseProps = Pick<
  React.ComponentProps<"div">,
  "style" | "onPointerDown" | "onTouchStart"
> &
  TreeNodeData & {
    treeName: string;
    nodeColor: string;
    shadowColor: string;
    cursor?: "pointer" | "grab";
  };

export const NodeBase: React.FC<NodeBaseProps> = ({
  id,
  treeName,
  value,
  nodeColor,
  shadowColor,
  animation,
  animationCount,
  isHighlighted,
  info,
  x,
  y,
  cursor = "pointer",
  onPointerDown,
  onTouchStart,
}: NodeBaseProps) => {
  const dispatch = useAppDispatch();
  const nodeRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const isCallstackReady = useAppSelector(selectCallstackIsReady);
  const disableLayoutTransitions = useAppSelector(
    selectDisableLayoutTransitions,
  );

  const handleBlink = () => {
    dispatch(
      treeNodeSlice.actions.triggerAnimation({
        name: treeName,
        data: { id, animation: "blink" },
      }),
    );
  };

  // Restart repeated operations even when the animation name is unchanged.
  useEffect(() => {
    if (!animation || animationCount === undefined) return;

    const element = nodeRef.current;
    if (element) {
      element.classList.remove(animation);
      void element.offsetWidth;
      element.classList.add(animation);
    }

    return () => {
      if (element) {
        element.classList.remove(animation);
      }
    };
  }, [animation, animationCount]);

  return (
    <div
      className={styles.anchor}
      style={{
        left: x,
        top: y,
        transition:
          disableLayoutTransitions || !isCallstackReady
            ? "none"
            : "left .05s,top .05s",
      }}
      onPointerDown={onPointerDown}
      onTouchStart={onTouchStart}
    >
      {info && Object.keys(info).length > 0 && (
        <dl className={styles.info}>
          {Object.entries(info).map(([key, entry]) => (
            <div key={key}>
              <dt>{key}:</dt>
              <dd>{formatNodeLabel(entry)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div ref={nodeRef} className={styles.node} style={{ cursor }}>
        <button
          type="button"
          onClick={handleBlink}
          title={String(value)}
          className={styles.circle}
          style={{
            cursor,
            background: `color-mix(in srgb,${nodeColor} 30%,transparent)`,
            borderColor: `color-mix(in srgb,${nodeColor} 22%,transparent)`,
            boxShadow: `0 0 18px -2px color-mix(in srgb,${shadowColor} 50%,transparent)`,
          }}
        >
          {value}
        </button>
        <div
          ref={overlayRef}
          className={styles.glow}
          style={{ opacity: isHighlighted ? 0.1 : undefined }}
        />
      </div>
      <div className={styles.center} style={{ background: nodeColor }} />
    </div>
  );
};
