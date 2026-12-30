"use client";
import React, { useState } from "react";

import { Glyph } from "#/shared/ui/studio/Controls";

import styles from "./layout.module.css";

type CollapsiblePanelProps = {
  /** Content rendered in the always-visible header bar */
  header: React.ReactNode;
  children: React.ReactNode;
  /** Whether the panel starts collapsed */
  defaultCollapsed?: boolean;
  /** Controlled collapsed state (overrides internal state) */
  collapsed?: boolean;
  /** Called when the collapse toggle is clicked */
  onToggle?: (collapsed: boolean) => void;
  /** When true, hide the header row. Toggle must be rendered elsewhere (e.g. in parent header). Requires controlled mode (collapsed + onToggle). */
  hideHeaderRow?: boolean;
  /** Content to render when collapsed (e.g. tab bar that expands on click). Replaces the minimal expand button. */
  collapsedContent?: React.ReactNode;
};

export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  header,
  children,
  defaultCollapsed = false,
  collapsed: controlledCollapsed,
  onToggle,
  hideHeaderRow = false,
  collapsedContent,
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
      {!hideHeaderRow && (
        <div className={styles.header}>
          <div className={styles.grow}>{header}</div>
          <CollapsiblePanelToggle
            isCollapsed={isCollapsed}
            onToggle={handleToggle}
          />
        </div>
      )}
      {hideHeaderRow &&
        isCollapsed &&
        (collapsedContent ?? (
          <CollapsiblePanelToggle isCollapsed onToggle={handleToggle} />
        ))}
      <div hidden={isCollapsed}>{children}</div>
    </div>
  );
};

CollapsiblePanel.displayName = "CollapsiblePanel";

export type CollapsiblePanelToggleProps = {
  isCollapsed: boolean;
  onToggle: () => void;
  "aria-label"?: string;
};

export const CollapsiblePanelToggle: React.FC<CollapsiblePanelToggleProps> = ({
  isCollapsed,
  onToggle,
  "aria-label": ariaLabel,
}) => {
  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={onToggle}
      aria-label={
        ariaLabel ?? (isCollapsed ? "Expand panel" : "Collapse panel")
      }
      aria-expanded={!isCollapsed}
    >
      <Glyph name="chevron" />
    </button>
  );
};
