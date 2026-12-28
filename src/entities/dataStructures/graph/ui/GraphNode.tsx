import React from "react";

import type { ArgumentTreeType } from "#/entities/argument/model/types";
import { type TreeNodeData } from "#/entities/dataStructures/node/model/nodeSlice";
import {
  editorSlice,
  selectIsEditingNodes,
} from "#/features/treeViewer/model/editorSlice";
import { NodeBase } from "#/features/treeViewer/ui/NodeBase";
import { useNodeColors } from "#/shared/hooks";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

export type GraphNodeProps = TreeNodeData & {
  treeName: string;
  type: ArgumentTreeType;
};

export const GraphNode: React.FC<GraphNodeProps> = ({
  color,
  animation,
  animationCount,
  ...props
}) => {
  const dispatch = useAppDispatch();

  const isEditingNodes = useAppSelector(selectIsEditingNodes);
  const { nodeColor, shadowColor } = useNodeColors(color);

  const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (ev) => {
    if (!isEditingNodes || !ev.isPrimary || ev.button !== 0) return;
    ev.preventDefault();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const scale =
      ev.currentTarget.getBoundingClientRect().width /
      ev.currentTarget.offsetWidth;

    ev.stopPropagation();
    dispatch(
      editorSlice.actions.startDrag({
        treeName: props.treeName,
        scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
        pointerId: ev.pointerId,
        nodeId: props.id,
        startX: props.x,
        startY: props.y,
        startClientX: ev.clientX,
        startClientY: ev.clientY,
      }),
    );
  };

  return (
    <NodeBase
      nodeColor={nodeColor}
      shadowColor={shadowColor}
      onPointerDown={handlePointerDown}
      onTouchStart={
        isEditingNodes ? (event) => event.stopPropagation() : undefined
      }
      cursor={isEditingNodes ? "grab" : "pointer"}
      animation={isEditingNodes ? "pulse" : animation}
      animationCount={isEditingNodes ? 1 : animationCount}
      {...props}
    />
  );
};
