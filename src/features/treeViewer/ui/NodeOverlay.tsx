import React from "react";

import styles from "./nodes.module.css";

export interface NodeOverlayProps {
  animation?: string | null;
  isChildNested?: boolean;
}

export const NodeOverlay = React.forwardRef<HTMLDivElement, NodeOverlayProps>(
  ({ animation, isChildNested }, ref) => {
    return (
      <div
        ref={ref}
        className={styles.overlay}
        style={{
          animation: animation ?? undefined,
          background: isChildNested ? "#ffffff0d" : "#ffffff1a",
        }}
      />
    );
  },
);

NodeOverlay.displayName = "NodeOverlay";
