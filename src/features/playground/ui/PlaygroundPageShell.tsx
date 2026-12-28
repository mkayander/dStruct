"use client";

import { darken, useTheme } from "@mui/material";
import React, { type ReactNode, useRef } from "react";

import { MainAppBar } from "#/features/appBar/ui/MainAppBar";
import {
  type PlaygroundDraft,
  PlaygroundDraftContext,
} from "#/features/playground/context/PlaygroundDraft";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import { PageScrollContainer } from "#/shared/ui/templates/PageScrollContainer";

type PlaygroundPageShellProps = {
  children: ReactNode;
};

/**
 * Shared chrome for playground routes: scroll container, background, and app bar.
 * Rendered from playground `layout.tsx` so it persists across loading → page swaps.
 */
export const PlaygroundPageShell: React.FC<PlaygroundPageShellProps> = ({
  children,
}) => {
  const draftRef = useRef<PlaygroundDraft | null>(null);
  const theme = useTheme();
  const isMobile = usePlaygroundMobileLayout();

  return (
    <PageScrollContainer
      isPage={true}
      options={
        isMobile
          ? { overflow: { x: "hidden", y: "hidden" } }
          : { scrollbars: { autoHide: "scroll" }, overflow: { x: "hidden" } }
      }
      style={{
        height: "100dvh",
        background: darken(theme.palette.background.default, 0.1),
      }}
    >
      <MainAppBar toolbarVariant="dense" />
      <PlaygroundDraftContext.Provider value={draftRef}>
        {children}
      </PlaygroundDraftContext.Provider>
    </PageScrollContainer>
  );
};
