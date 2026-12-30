"use client";
import React, { useState } from "react";

import { OutputPanel } from "#/features/output/ui/OutputPanel";
import { TreeViewPanel } from "#/features/treeViewer/ui/TreeViewPanel";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { useMediaMatch } from "#/shared/hooks/useMediaMatch";

import { CollapsiblePanel, CollapsiblePanelToggle } from "./CollapsiblePanel";
import styles from "./layout.module.css";

export const MobileResultsView: React.FC = () => {
  const landscape = useMediaMatch("(min-width: 540px) and (max-height: 540px)");
  const { LL } = useI18nContext();
  const [outputCollapsed, setOutputCollapsed] = useState(true);
  const [outputTab, setOutputTab] = useState("1");

  const outputHeader = <strong>{LL.OUTPUT()}</strong>;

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
      {landscape ? (
        <div className={styles.sidebar}>
          <OutputPanel value={outputTab} onTabChange={setOutputTab} />
        </div>
      ) : (
        <div className={styles.output}>
          <CollapsiblePanel
            header={outputHeader}
            collapsed={outputCollapsed}
            onToggle={setOutputCollapsed}
            hideHeaderRow
            collapsedContent={
              <div className={styles.tools}>
                <div className={styles.grow}>
                  <OutputPanel
                    headerOnly
                    value={outputTab}
                    onTabChange={handleOutputTabChange}
                    onTabBarClick={() => setOutputCollapsed(false)}
                  />
                </div>
                <CollapsiblePanelToggle
                  isCollapsed={true}
                  onToggle={handleOutputToggle}
                  aria-label="Expand output"
                />
              </div>
            }
          >
            <div className={styles.outputBody}>
              <OutputPanel
                value={outputTab}
                onTabChange={setOutputTab}
                trailingHeaderActions={
                  <CollapsiblePanelToggle
                    isCollapsed={outputCollapsed}
                    onToggle={handleOutputToggle}
                    aria-label={
                      outputCollapsed ? "Expand output" : "Collapse output"
                    }
                  />
                }
              />
            </div>
          </CollapsiblePanel>
        </div>
      )}
    </div>
  );
};
