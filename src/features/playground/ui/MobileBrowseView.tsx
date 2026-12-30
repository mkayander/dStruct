"use client";
import React from "react";

import { ProjectBrowserContent } from "#/features/project/ui/ProjectBrowser/ProjectBrowserContent";
import { SandboxLink } from "#/features/sandbox/SandboxLink";
import { useI18nContext } from "#/shared/hooks/useI18nContext";

import { useMobilePlaygroundView } from "../hooks/useMobilePlaygroundView";
import styles from "./layout.module.css";

export const MobileBrowseView: React.FC = () => {
  const { LL } = useI18nContext();
  const { goToCode } = useMobilePlaygroundView();

  return (
    <div className={styles.stack}>
      <header className={styles.browseHeader}>
        <h2>{LL.PROJECT_BROWSER()}</h2>
        <SandboxLink />
      </header>

      <ProjectBrowserContent onSelectProject={goToCode} />
    </div>
  );
};
