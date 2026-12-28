"use client";

import { Alert } from "@mui/material";
import React from "react";

import { ConfigContext } from "#/context";
import { CodePanel } from "#/features/codeRunner/ui/CodePanel";
import { OutputPanel } from "#/features/output/ui/OutputPanel";
import { usePlaygroundInitialData } from "#/features/playground/context/PlaygroundInitialDataContext";
import { PlaygroundViewProvider } from "#/features/playground/context/PlaygroundViewContext";
import { useClientCanonicalPlaygroundRedirect } from "#/features/playground/hooks/useClientCanonicalPlaygroundRedirect";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import { usePlaygroundSlugLoadingSync } from "#/features/playground/hooks/usePlaygroundSlugLoadingSync";
import { MobilePlayground } from "#/features/playground/ui/MobilePlayground";
import { PlaygroundPanelsGate } from "#/features/playground/ui/PlaygroundPanelsGate";
import { ProjectPanel } from "#/features/project/ui/ProjectPanel";
import { TreeViewPanel } from "#/features/treeViewer/ui/TreeViewPanel";
import { useAppConfig, useI18nContext } from "#/shared/hooks";
import { SplitPanelsLayoutClient } from "#/shared/ui/templates/SplitPanelsLayout/SplitPanelsLayoutClient";

/** Playground shell — desktop split layout or mobile phased UI inside shared chrome. */
export const PlaygroundPageView: React.FC = () => {
  const isMobile = usePlaygroundMobileLayout();
  useClientCanonicalPlaygroundRedirect();
  usePlaygroundSlugLoadingSync();

  const { data = {} } = useAppConfig();
  const initialData = usePlaygroundInitialData();
  const { LL } = useI18nContext();
  if (
    initialData &&
    !initialData.allBrief.length &&
    !initialData.projectBySlug
  ) {
    return <Alert severity="warning">{LL.PLAYGROUND_UNAVAILABLE()}</Alert>;
  }

  return (
    <ConfigContext.Provider value={data}>
      {initialData?.projectBySlug?.id.startsWith("offline:") && (
        <Alert
          role="status"
          severity="info"
          sx={{
            position: "fixed",
            bottom: 12,
            left: 12,
            right: 12,
            mx: "auto",
            width: "fit-content",
            zIndex: "snackbar",
          }}
        >
          {LL.PLAYGROUND_OFFLINE_EXAMPLE()}
        </Alert>
      )}
      <PlaygroundPanelsGate>
        {isMobile ? (
          <PlaygroundViewProvider>
            <MobilePlayground />
          </PlaygroundViewProvider>
        ) : (
          <SplitPanelsLayoutClient
            component="main"
            TopLeft={ProjectPanel}
            BottomLeft={CodePanel}
            TopRight={TreeViewPanel}
            BottomRight={OutputPanel}
          />
        )}
      </PlaygroundPanelsGate>
    </ConfigContext.Provider>
  );
};
