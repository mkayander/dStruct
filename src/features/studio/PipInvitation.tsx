import { useEffect, useState } from "react";

import { load, progressKey, progressPrefix } from "../pip/preference";
import { parseProgress } from "../pip/progress";

export function PipInvitation() {
  const [saved, setSaved] = useState<ReturnType<typeof parseProgress>>();
  // Home has no session provider. Resolve identity only on returning devices,
  // and discard stale responses across sign-in, sign-out or history changes.
  useEffect(() => {
    let pending: AbortController | undefined;
    function refresh() {
      pending?.abort();
      setSaved(undefined);
      try {
        if (
          !Object.keys(localStorage).some((key) =>
            key.startsWith(progressPrefix),
          )
        )
          return;
      } catch {
        return;
      }
      const request = new AbortController();
      pending = request;
      void fetch("/api/auth/session", {
        cache: "no-store",
        signal: request.signal,
      })
        .then(async (response) => {
          if (!response.ok) return;
          const session = await response.json();
          if (request.signal.aborted) return;
          const viewer = session?.user?.id;
          if (
            typeof viewer === "string" ||
            session === null ||
            (session &&
              typeof session === "object" &&
              !Array.isArray(session) &&
              Object.keys(session).length === 0)
          )
            setSaved(parseProgress(load(progressKey(viewer ?? null))));
        })
        .catch(() => {
          /* Keep the neutral invitation when identity is unavailable. */
        });
    }
    function onStorage(event: StorageEvent) {
      if (
        !event.key ||
        event.key.startsWith(progressPrefix) ||
        event.key.includes("nextauth")
      )
        refresh();
    }
    function onReturn(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    refresh();
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("storage", onStorage);
    return () => {
      pending?.abort();
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  if (!saved)
    return (
      <>
        Help Pip escape <small>8 maze levels →</small>
      </>
    );
  return (
    <>
      Continue with Pip <small>Level {saved.level + 1} →</small>
    </>
  );
}
