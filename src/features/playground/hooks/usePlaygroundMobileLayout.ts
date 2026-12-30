"use client";

import { useMediaMatch } from "#/shared/hooks/useMediaMatch";
import { MOBILE_QUERY } from "#/shared/hooks/useMobileLayout";

import { useRuntimeDeviceHint } from "#/app/locale-app/RuntimeDeviceHintContext";

export function usePlaygroundMobileLayout() {
  const { ssrDeviceType } = useRuntimeDeviceHint();
  return useMediaMatch(
    MOBILE_QUERY +
      ", (max-width: 1024px) and (max-height: 540px) and (pointer: coarse)",
    ssrDeviceType === "mobile",
  );
}
