"use client";
import React, { useEffect, useRef, useState } from "react";

import { MOBILE_APPBAR_HEIGHT } from "#/features/appBar/constants";

import { useMobilePlaygroundView } from "../hooks/useMobilePlaygroundView";
import styles from "./layout.module.css";
import { MobileBrowseView } from "./MobileBrowseView";
import { MobileCodeView } from "./MobileCodeView";
import { MobilePhaseNavBar } from "./MobilePhaseNavBar";
import { MobileResultsView } from "./MobileResultsView";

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
    <main
      ref={shell}
      className={styles.mobile}
      style={{
        height: `calc(100dvh - ${MOBILE_APPBAR_HEIGHT}px - env(safe-area-inset-top, 0px))`,
      }}
    >
      <div
        className={styles.phase}
        id="browse-view"
        role="tabpanel"
        aria-labelledby="browse-tab"
        inert={currentView !== "browse"}
      >
        <MobileBrowseView />
      </div>
      <div
        className={styles.phase}
        id="code-view"
        role="tabpanel"
        aria-labelledby="code-tab"
        inert={currentView !== "code"}
      >
        <MobileCodeView short={short} onRunComplete={goToResults} />
      </div>
      <div
        className={styles.phase}
        id="results-view"
        role="tabpanel"
        aria-labelledby="results-tab"
        inert={currentView !== "results"}
      >
        <MobileResultsView />
      </div>
      <MobilePhaseNavBar />
    </main>
  );
};
