"use client";
import type { PointerEvent as ReactPointerEvent } from "react";
import React, { useCallback, useRef } from "react";

import { useLandingReveal } from "#/features/homePage/ui/landing/useLandingReveal";

import styles from "./legacy.module.css";

/** Keeps `staggerIndex * step` distinct through demo row indices (e.g. 8–11). */
const LANDING_CARD_STAGGER_STEP_MS = 55;
const LANDING_CARD_STAGGER_MAX_MS = 11 * LANDING_CARD_STAGGER_STEP_MS;

export type LandingGlowCardProps = {
  children: React.ReactNode;
  staggerIndex?: number;
};
export function LandingGlowCard({
  children,
  staggerIndex = 0,
}: LandingGlowCardProps) {
  const delayMs = Math.min(
    staggerIndex * LANDING_CARD_STAGGER_STEP_MS,
    LANDING_CARD_STAGGER_MAX_MS,
  );
  const revealRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { revealSx } = useLandingReveal(revealRef, { staggerMs: delayMs });

  const updateGlowPosition = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const pointerXPct = ((event.clientX - rect.left) / rect.width) * 100;
      const pointerYPct = ((event.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty("--landing-glow-x", `${pointerXPct}%`);
      el.style.setProperty("--landing-glow-y", `${pointerYPct}%`);
    },
    [],
  );

  return (
    <div ref={revealRef} style={revealSx}>
      <div
        ref={rootRef}
        onPointerMove={updateGlowPosition}
        className={styles.tile}
      >
        {children}
      </div>
    </div>
  );
}
