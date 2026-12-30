import { useContext } from "react";

import { RuntimeDeviceHintContext } from "#/app/locale-app/RuntimeDeviceHintContext";

import { useMediaMatch } from "./useMediaMatch";

export const MOBILE_QUERY = "(max-width: 599.95px)";

export function useMobileLayout() {
  const hint = useContext(RuntimeDeviceHintContext);
  return useMediaMatch(MOBILE_QUERY, hint?.ssrDeviceType === "mobile");
}
