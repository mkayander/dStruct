"use client";

import React, { useRef } from "react";

import {
  useLandingReveal,
  type UseLandingRevealOptions,
} from "#/features/homePage/ui/landing/useLandingReveal";

type LandingRevealProps = {
  children: React.ReactNode;
} & UseLandingRevealOptions;

/** Wraps block-level landing content for scroll-triggered entrance. */
export const LandingReveal: React.FC<LandingRevealProps> = ({
  children,
  staggerMs = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { revealSx } = useLandingReveal(ref, { staggerMs });

  return (
    <div ref={ref} style={revealSx}>
      {children}
    </div>
  );
};
