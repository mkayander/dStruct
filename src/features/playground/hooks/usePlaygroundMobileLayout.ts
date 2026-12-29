"use client";

import { type Theme, useMediaQuery } from "@mui/material";

import { useHasMounted } from "#/shared/hooks/useHasMounted";

import { useRuntimeDeviceHint } from "#/app/locale-app/RuntimeDeviceHintContext";

/** Playground layout mode — SSR device hint until mount, then live breakpoint. */
export const usePlaygroundMobileLayout = (): boolean => {
  const { ssrDeviceType } = useRuntimeDeviceHint();
  const hasMounted = useHasMounted();
  const matchesMobile = useMediaQuery(
    (theme: Theme) =>
      theme.breakpoints.down("sm") +
      ", (max-width: 1024px) and (max-height: 540px) and (pointer: coarse)",
  );

  if (!hasMounted) {
    return ssrDeviceType === "mobile";
  }

  return matchesMobile;
};
