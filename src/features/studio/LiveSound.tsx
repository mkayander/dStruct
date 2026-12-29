"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";

import type { Snapshot } from "./liveSnapshot";
import { createCuePlayer } from "./scene/cuePlayer";
import { liveCue } from "./scene/liveCue";
import {
  setSoundEnabled,
  soundEnabled,
  subscribeToSound,
} from "./scene/soundPreference";

export function LiveSound({
  snapshot,
  active,
  operation,
}: {
  snapshot: Snapshot;
  active?: string;
  operation: number;
}) {
  const { LL } = useI18nContext();
  const enabled = useSyncExternalStore(
    subscribeToSound,
    soundEnabled,
    () => false,
  );
  const [player] = useState(createCuePlayer);
  const [failed, setFailed] = useState(false);
  const previous = useRef({ operation, active, snapshot });

  // A restored session may need a new user gesture to resume Web Audio.
  useEffect(() => {
    if (!enabled) {
      player.silence();
      return;
    }
    const unlock = () => void player.unlock().catch(() => setFailed(true));
    unlock();
    document.addEventListener("click", unlock, true);
    document.addEventListener("keydown", unlock, true);
    return () => {
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
  }, [enabled, player]);
  useEffect(() => () => player.dispose(), [player]);

  // Only an operation change can issue a cue. Repaints and re-renders stay silent.
  useEffect(() => {
    const before = previous.current;
    previous.current = { operation, active, snapshot };
    if (before.operation === operation || !enabled || document.hidden) return;
    const source = operation < before.operation ? before : { snapshot, active };
    const cue = source.active ? liveCue(source.snapshot, source.active) : null;
    if (cue) player.playCue(cue);
  }, [enabled, active, operation, player, snapshot]);

  return (
    <Control
      aria-label={failed ? LL.STUDIO_AUDIO_ERROR() : LL.STUDIO_SOUND()}
      aria-pressed={enabled}
      disabled={failed || process.env.NEXT_PUBLIC_DSTRUCT_SOUND === "off"}
      onClick={async () => {
        if (enabled) setSoundEnabled(false);
        else
          try {
            await player.unlock();
            setSoundEnabled(true);
          } catch {
            setFailed(true);
          }
      }}
    >
      <Glyph name={enabled ? "sound" : "muted"} />
    </Control>
  );
}
