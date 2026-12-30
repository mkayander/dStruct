import clsx from "clsx";
import React, { useRef } from "react";

import { type ArrayItemData } from "#/entities/dataStructures/array/model/arraySlice";
import { NestedStructure } from "#/features/treeViewer/ui/NestedStructure";
import { NodeOverlay } from "#/features/treeViewer/ui/NodeOverlay";
import { useNodeAnimations, useNodeColors } from "#/shared/hooks";

import styles from "../../structures.module.css";

type ArrayItemProps = {
  item: ArrayItemData;
  colorMap?: Record<number | string, string> | null;
  size?: number;
  isGrid?: boolean;
};

export const ArrayItem: React.FC<ArrayItemProps> = ({
  item,
  colorMap,
  size = 42,
  isGrid,
}) => {
  const valueColor = colorMap?.[String(item.value)];
  const { nodeColor } = useNodeColors(item.color ?? valueColor, false);
  const isChildNested = Boolean(item.childName);
  const ref = useRef<HTMLDivElement>(null);

  const animation = useNodeAnimations(ref, item.animation, item.animationCount);

  return (
    <div
      className={clsx(styles.item, isGrid && styles.grid)}
      style={{
        minWidth: size,
        height: size,
        backgroundColor: nodeColor
          ? `color-mix(in srgb,${nodeColor} 18%,transparent)`
          : undefined,
      }}
    >
      <NodeOverlay
        ref={ref}
        animation={animation}
        isChildNested={isChildNested}
      />
      <div className={styles.value}>
        {isChildNested ? (
          <NestedStructure item={item} colorMap={colorMap} />
        ) : (
          item.value
        )}
      </div>
    </div>
  );
};
