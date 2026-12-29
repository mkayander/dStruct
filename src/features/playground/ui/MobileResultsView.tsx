"use client";

import { Box, Stack, Typography, useMediaQuery } from "@mui/material";
import React, { useState } from "react";

import { OutputPanel } from "#/features/output/ui/OutputPanel";
import { TreeViewPanel } from "#/features/treeViewer/ui/TreeViewPanel";
import { useI18nContext } from "#/shared/hooks";

import { CollapsiblePanel, CollapsiblePanelToggle } from "./CollapsiblePanel";

export const MobileResultsView: React.FC = () => {
  const landscape = useMediaQuery("(min-width: 540px) and (max-height: 540px)");
  const { LL } = useI18nContext();
  const [outputCollapsed, setOutputCollapsed] = useState(true);
  const [outputTab, setOutputTab] = useState("1");

  const outputHeader = (
    <Typography
      variant="caption"
      sx={{
        fontWeight: 600,
      }}
    >
      {LL.OUTPUT()}
    </Typography>
  );

  const handleOutputToggle = () => {
    setOutputCollapsed((state) => !state);
  };

  const handleOutputTabChange = (newValue: string) => {
    setOutputTab(newValue);
    setOutputCollapsed(false);
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: landscape ? "row" : "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" }}>
        <TreeViewPanel />
      </Box>
      {landscape ? (
        <Box sx={{ width: "39%", minWidth: 212, overflow: "hidden" }}>
          <OutputPanel value={outputTab} onTabChange={setOutputTab} />
        </Box>
      ) : (
        <Box
          sx={{
            mt: 1,
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          <CollapsiblePanel
            header={outputHeader}
            collapsed={outputCollapsed}
            onToggle={setOutputCollapsed}
            hideHeaderRow
            collapsedContent={
              <Stack
                direction="row"
                sx={{
                  alignItems: "center",
                  width: "100%",
                  minHeight: 52,
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <OutputPanel
                    headerOnly
                    value={outputTab}
                    onTabChange={handleOutputTabChange}
                    onTabBarClick={() => setOutputCollapsed(false)}
                  />
                </Box>
                <CollapsiblePanelToggle
                  isCollapsed={true}
                  onToggle={handleOutputToggle}
                  aria-label="Expand output"
                />
              </Stack>
            }
          >
            <Box
              sx={{
                height: "min(40dvh, max(110px, 100dvh - 360px))",
                minHeight: 0,
                overflow: "hidden",
              }}
            >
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
            </Box>
          </CollapsiblePanel>
        </Box>
      )}
    </Box>
  );
};
