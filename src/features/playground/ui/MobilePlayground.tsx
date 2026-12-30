"use client";

import { Box } from "@mui/material";
import React, { useEffect, useRef, useState } from "react";

import { MOBILE_APPBAR_HEIGHT } from "#/features/appBar/constants";

import { useMobilePlaygroundView } from "../hooks/useMobilePlaygroundView";
import { MobileBrowseView } from "./MobileBrowseView";
import { MobileCodeView } from "./MobileCodeView";
import {
  MOBILE_PHASE_NAV_HEIGHT,
  MobilePhaseNavBar,
} from "./MobilePhaseNavBar";
import { MobileResultsView } from "./MobileResultsView";

const mainSx = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: `calc(${MOBILE_PHASE_NAV_HEIGHT}px + env(safe-area-inset-bottom, 0px))`,
  paddingInlineStart: "env(safe-area-inset-left)",
  paddingInlineEnd: "env(safe-area-inset-right)",
  transition: "opacity 0.1s ease-in-out",
} as const;
const hiddenSx = { opacity: 0, pointerEvents: "none" } as const;
const visibleSx = { opacity: 1 } as const;

export const MobilePlayground: React.FC = () => {
  const { currentView, goToResults } = useMobilePlaygroundView();

  const [short, setShort] = useState(false);
  const shell = useRef<HTMLElement>(null);
  // Android can resize only the visual viewport when the keyboard opens.
  // Leave pinch magnification to the browser.
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = shell.current;
    if (!viewport || !element) return;
    function fit() {
      if (!viewport || !element || viewport.scale !== 1) return;
      setShort(viewport.height <= 540);
      element.style.maxHeight =
        Math.max(0, viewport.height - element.getBoundingClientRect().top) +
        "px";
    }
    fit();
    viewport.addEventListener("resize", fit);
    return () => viewport.removeEventListener("resize", fit);
  }, []);
  return (
    <Box
      component="main"
      ref={shell}
      sx={{
        position: "relative",
        height: `calc(100dvh - ${MOBILE_APPBAR_HEIGHT}px - env(safe-area-inset-top, 0px))`,
        overflow: "hidden",
      }}
    >
      <Box
        id="browse-view"
        role="tabpanel"
        aria-labelledby="browse-tab"
        inert={currentView !== "browse"}
        sx={{ ...mainSx, ...(currentView === "browse" ? visibleSx : hiddenSx) }}
      >
        <MobileBrowseView />
      </Box>
      <Box
        id="code-view"
        role="tabpanel"
        aria-labelledby="code-tab"
        inert={currentView !== "code"}
        sx={{ ...mainSx, ...(currentView === "code" ? visibleSx : hiddenSx) }}
      >
        <MobileCodeView short={short} onRunComplete={goToResults} />
      </Box>
      <Box
        id="results-view"
        role="tabpanel"
        aria-labelledby="results-tab"
        inert={currentView !== "results"}
        sx={{
          ...mainSx,
          ...(currentView === "results" ? visibleSx : hiddenSx),
        }}
      >
        <MobileResultsView />
      </Box>
      <MobilePhaseNavBar />
    </Box>
  );
};
