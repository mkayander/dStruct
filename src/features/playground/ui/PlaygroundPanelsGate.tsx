"use client";
import React, { type ReactNode } from "react";

import {
  MOBILE_APPBAR_HEIGHT,
  PLAYGROUND_DESKTOP_APP_BAR_HEIGHT,
} from "#/features/appBar/constants";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import { usePlaygroundPanelsReady } from "#/features/playground/hooks/usePlaygroundPanelsReady";
import { PlaygroundPanelsSkeleton } from "#/features/playground/ui/PlaygroundPanelsSkeleton";

import styles from "./layout.module.css";

type PlaygroundPanelsGateProps = {
  children: ReactNode;
};

/**
 * Keeps one continuous panel skeleton from route loading through client hydration.
 * Panels mount underneath (opacity 0) so editors can finish init before reveal.
 */
export const PlaygroundPanelsGate: React.FC<PlaygroundPanelsGateProps> = ({
  children,
}) => {
  const isMobile = usePlaygroundMobileLayout();
  const panelsReady = usePlaygroundPanelsReady();

  const panelAreaMinHeight = isMobile
    ? `calc(100dvh - ${MOBILE_APPBAR_HEIGHT}px - env(safe-area-inset-top, 0px))`
    : `calc(100vh - ${PLAYGROUND_DESKTOP_APP_BAR_HEIGHT}px)`;

  return (
    <div className={styles.gate}>
      {!panelsReady ? (
        <div className={styles.pending}>
          <PlaygroundPanelsSkeleton />
        </div>
      ) : null}
      <div
        aria-busy={!panelsReady}
        aria-hidden={!panelsReady}
        style={{
          minHeight: panelAreaMinHeight,
          opacity: panelsReady ? 1 : 0,
          pointerEvents: panelsReady ? "auto" : "none",
        }}
      >
        {children}
      </div>
    </div>
  );
};
