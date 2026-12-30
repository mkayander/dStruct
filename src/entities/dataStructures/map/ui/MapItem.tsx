import React, { useRef } from "react";

import { type ArrayItemData } from "#/entities/dataStructures/array/model/arraySlice";
import { NestedStructure } from "#/features/treeViewer/ui/NestedStructure";
import { NodeOverlay } from "#/features/treeViewer/ui/NodeOverlay";
import { useNodeAnimations, useNodeColors } from "#/shared/hooks";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";

import styles from "../../structures.module.css";

type MapItemProps = {
  item: ArrayItemData;
  isObject?: boolean;
  colorMap?: Record<number | string, string> | null;
};

export const MapItem: React.FC<MapItemProps> = ({
  item,
  colorMap,
  isObject,
}) => {
  const { key, value, childName, color, animation, animationCount } = item;
  const valueColor = colorMap?.[String(value)];
  const ref = useRef<HTMLDivElement>(null);
  const { nodeColor } = useNodeColors(color ?? valueColor, false);
  const nodeAnimation = useNodeAnimations(ref, animation, animationCount);
  const isChildNested = Boolean(childName);

  return (
    <tr
      style={{
        backgroundColor: nodeColor
          ? `color-mix(in srgb,${nodeColor} 18%,transparent)`
          : undefined,
      }}
    >
      <td>
        <NodeOverlay
          ref={ref}
          animation={nodeAnimation}
          isChildNested={isChildNested}
        />

        {isObject ? JSON.stringify(key) : safeStringify(key)}
      </td>
      <td className={styles.arrow}>{isObject ? ":" : "⇒"}</td>
      <td style={{ position: "relative", zIndex: 20 }}>
        {isChildNested ? (
          <NestedStructure item={item} />
        ) : isObject ? (
          value
        ) : (
          safeStringify(value)
        )}
      </td>
    </tr>
  );
};
