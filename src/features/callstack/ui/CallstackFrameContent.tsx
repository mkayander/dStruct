import React from "react";

import {
  selectNodeDataById,
  treeNodeSlice,
} from "#/entities/dataStructures/node/model/nodeSlice";
import type { CallFrame } from "#/features/callstack/model/callstackSlice";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import styles from "./frames.module.css";

type CallstackNodeBadgeProps = {
  treeName: string;
  id: string;
  size?: number;
  showTooltip?: boolean;
};

export const CallstackNodeBadge: React.FC<CallstackNodeBadgeProps> = ({
  treeName,
  id,
  size = 32,
  showTooltip = true,
}) => {
  const nodeData = useAppSelector(selectNodeDataById(treeName, id));
  const dispatch = useAppDispatch();

  if (!nodeData) return <span title={showTooltip ? id : undefined}>{id}</span>;

  const handleMouseEnter: React.MouseEventHandler<HTMLSpanElement> = () => {
    dispatch(
      treeNodeSlice.actions.update({
        name: treeName,
        data: {
          id: nodeData.id,
          changes: {
            isHighlighted: true,
          },
        },
      }),
    );
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLSpanElement> = () => {
    dispatch(
      treeNodeSlice.actions.update({
        name: treeName,
        data: {
          id: nodeData.id,
          changes: {
            isHighlighted: false,
          },
        },
      }),
    );
  };

  return (
    <span
      title={showTooltip ? `id: ${id}` : undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        width: size,
        height: size,
        display: "inline-grid",
        placeItems: "center",
        background: "color-mix(in srgb,var(--ds-action) 12%,transparent)",
        borderRadius: "50%",
        fontSize: size <= 24 ? "0.72rem" : "0.8rem",
      }}
    >
      {nodeData.value}
    </span>
  );
};

type CallstackArgumentsValueProps = {
  frame: CallFrame;
  showTooltip?: boolean;
};

export const CallstackArgumentsValue: React.FC<
  CallstackArgumentsValueProps
> = ({ frame, showTooltip = true }) => {
  if (!("args" in frame)) {
    return <span>---</span>;
  }

  switch (frame.name) {
    case "setLeftChild":
    case "setRightChild":
      return frame.args.childId ? (
        <CallstackNodeBadge
          treeName={frame.treeName}
          id={frame.args.childId}
          showTooltip={showTooltip}
        />
      ) : (
        <span>null</span>
      );

    default: {
      const value = safeStringify(frame.args);
      return (
        <span className={styles.value} title={showTooltip ? value : undefined}>
          {value}
        </span>
      );
    }
  }
};
