"use client";
import React, { useState } from "react";

import { OutputPanel } from "#/features/output/ui/OutputPanel";
import { TreeViewPanel } from "#/features/treeViewer/ui/TreeViewPanel";
import { useMediaMatch } from "#/shared/hooks/useMediaMatch";

import { CollapsiblePanelToggle } from "./CollapsiblePanel";
import styles from "./layout.module.css";

export const MobileResultsView: React.FC = () => {
  const landscape = useMediaMatch("(min-width: 540px) and (max-height: 540px)");

  const [outputCollapsed, setOutputCollapsed] = useState(true);
  const [outputTab, setOutputTab] = useState("1");

  const headerOnly = !landscape && outputCollapsed;

  const handleOutputToggle = () => {
    setOutputCollapsed((state) => !state);
  };

  const handleOutputTabChange = (newValue: string) => {
    setOutputTab(newValue);
    setOutputCollapsed(false);
  };

  return (
    <div className={landscape ? styles.row : styles.stack}>
      <div className={styles.grow}>
        <TreeViewPanel />
      </div>
      <div
        className={landscape ? styles.sidebar : styles.output}
        data-collapsed={headerOnly}
      >
        <OutputPanel
          headerOnly={headerOnly}
          value={outputTab}
          onTabChange={landscape ? setOutputTab : handleOutputTabChange}
          trailingHeaderActions={
            !landscape && (
              <CollapsiblePanelToggle
                isCollapsed={outputCollapsed}
                onToggle={handleOutputToggle}
                aria-label={
                  outputCollapsed ? "Expand output" : "Collapse output"
                }
              />
            )
          }
        />
      </div>
    </div>
  );
};
