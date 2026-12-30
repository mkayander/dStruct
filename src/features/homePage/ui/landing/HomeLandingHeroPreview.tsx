"use client";
import React from "react";

import { HomeLandingHeroPreviewRuntime } from "#/features/homePage/ui/landing/HomeLandingHeroPreviewRuntime";
import { useMarketingScrollViewport } from "#/features/marketing/context/MarketingScrollContext";
import { useI18nContext } from "#/shared/hooks";

import styles from "./legacy.module.css";

const codeSnippet = `function invertTree(root) {
  if (!root) return null;

  const left = invertTree(root.left);
  const right = invertTree(root.right);

  root.left = right;
  root.right = left;
  return root;
}`;

export const HomeLandingHeroPreview: React.FC = () => {
  const { LL } = useI18nContext();
  const pageScrollViewport = useMarketingScrollViewport();
  return (
    <div className={styles.preview}>
      <div>
        <div className={styles.row}>
          {LL.HOME_LANDING_PREVIEW_CODE_FILENAME()} ·{" "}
          {LL.HOME_LANDING_PREVIEW_CODE_LANGUAGE()}
        </div>
        <pre>{codeSnippet}</pre>
        <small>
          {LL.HOME_HOW_STEP_2_TITLE()} · {LL.REPLAY()} · {LL.CALLSTACK()}
        </small>
      </div>
      <HomeLandingHeroPreviewRuntime
        LL={LL}
        pageScrollViewport={pageScrollViewport}
      />
    </div>
  );
};
