"use client";
import React from "react";

import { MOBILE_APPBAR_HEIGHT } from "#/features/appBar/constants";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import { SplitPanelsLayoutSkeleton } from "#/shared/ui/templates/SplitPanelsLayout/SplitPanelsLayoutSkeleton";

import styles from "./layout.module.css";

const MobilePlaygroundPanelsSkeleton: React.FC = () => (
  <main
    className={styles.loading}
    aria-busy="true"
    style={{
      height: `calc(100dvh - ${MOBILE_APPBAR_HEIGHT}px - env(safe-area-inset-top, 0px))`,
    }}
  >
    <div />
  </main>
);

/** Playground panel-area skeleton (desktop split layout or mobile full-bleed). */
export const PlaygroundPanelsSkeleton: React.FC = () => {
  const isMobile = usePlaygroundMobileLayout();

  if (isMobile) {
    return <MobilePlaygroundPanelsSkeleton />;
  }

  return <SplitPanelsLayoutSkeleton />;
};
