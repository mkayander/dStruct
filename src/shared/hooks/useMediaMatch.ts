import { useMemo, useSyncExternalStore } from "react";

export function useMediaMatch(query: string, serverMatch = false) {
  const match = useMemo(() => {
    const media =
      typeof window === "undefined" ? undefined : window.matchMedia?.(query);
    return {
      subscribe(notify: () => void) {
        media?.addEventListener("change", notify);
        return () => media?.removeEventListener("change", notify);
      },
      snapshot: () => media?.matches ?? serverMatch,
    };
  }, [query, serverMatch]);
  return useSyncExternalStore(
    match.subscribe,
    match.snapshot,
    () => serverMatch,
  );
}
