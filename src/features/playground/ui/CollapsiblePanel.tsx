"use client";
import React, { useState } from "react";

import { Glyph } from "#/shared/ui/studio/Controls";

import styles from "./layout.module.css";

type CollapsiblePanelProps = {
  /** Content rendered in the always-visible header bar */
  header: React.ReactNode;
  toggleLabel?: string;
  children: React.ReactNode;
  /** Whether the panel starts collapsed */
  defaultCollapsed?: boolean;
  /** Controlled collapsed state (overrides internal state) */
  collapsed?: boolean;
  /** Called when the collapse toggle is clicked */
  onToggle?: (collapsed: boolean) => void;
};

export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  header,
  toggleLabel,
  children,
  defaultCollapsed = false,
  collapsed: controlledCollapsed,
  onToggle,
}) => {
  const [internalCollapsed, setInternalCollapsed] = useState(defaultCollapsed);

  const isCollapsed = controlledCollapsed ?? internalCollapsed;

  const handleToggle = () => {
    const next = !isCollapsed;
    setInternalCollapsed(next);
    onToggle?.(next);
  };

  return (
    <div className={styles.disclosure}>
      <div className={styles.header}>
        <div className={styles.grow}>{header}</div>
        <CollapsiblePanelToggle
          label={toggleLabel}
          isCollapsed={isCollapsed}
          onToggle={handleToggle}
        />
      </div>
      <div hidden={isCollapsed}>{children}</div>
    </div>
  );
};

CollapsiblePanel.displayName = "CollapsiblePanel";

export type CollapsiblePanelToggleProps = {
  isCollapsed: boolean;
  onToggle: () => void;
  "aria-label"?: string;
  label?: string;
};

export const CollapsiblePanelToggle: React.FC<CollapsiblePanelToggleProps> = ({
  isCollapsed,
  onToggle,
  "aria-label": ariaLabel,
  label,
}) => {
  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={onToggle}
      aria-label={
        ariaLabel ?? label ?? (isCollapsed ? "Expand panel" : "Collapse panel")
      }
      aria-expanded={!isCollapsed}
    >
      {label}
      <Glyph name="chevron" />
    </button>
  );
};
