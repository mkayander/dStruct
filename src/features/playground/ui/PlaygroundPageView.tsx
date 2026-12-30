"use client";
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
import { useAppConfig } from "#/shared/hooks/useAppConfig";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { SplitPanelsLayoutClient } from "#/shared/ui/templates/SplitPanelsLayout/SplitPanelsLayoutClient";

import styles from "./layout.module.css";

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
    return (
      <div className={styles.warning} role="alert">
        {LL.PLAYGROUND_UNAVAILABLE()}
      </div>
    );
  }

  return (
    <ConfigContext.Provider value={data}>
      {initialData?.projectBySlug?.id.startsWith("offline:") && (
        <div role="status" className={styles.offline}>
          {LL.PLAYGROUND_OFFLINE_EXAMPLE()}
        </div>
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
