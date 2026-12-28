"use client";

import Link from "next/link";
import React from "react";

import { MOBILE_PHASE_NAV_HEIGHT } from "#/features/playground/ui/MobilePhaseNavBar";
import { useI18nContext, useRoutePathname } from "#/shared/hooks";
import { useMobileLayout } from "#/shared/hooks/useMobileLayout";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./CookieConsentBanner.module.css";

type CookieConsentBannerProps = {
  isSettingsView: boolean;
  onAcceptAll: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onRejectNonEssential: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onClose: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Visual surface used by optional dismiss effects (e.g. Thanos disintegrate). */
  surfaceRef?: React.Ref<HTMLDivElement>;
};

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  isSettingsView,
  onAcceptAll,
  onRejectNonEssential,
  onClose,
  surfaceRef,
}) => {
  const { LL } = useI18nContext();

  const currentPath = useRoutePathname();
  const isMobileLayout = useMobileLayout();
  const isPlaygroundRoute = currentPath.startsWith("/playground");
  const reserveMobileNavSpace = isMobileLayout && isPlaygroundRoute;

  return (
    <section
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
      className={ui.theme + " " + styles.banner}
      style={
        reserveMobileNavSpace
          ? {
              bottom: `calc(${MOBILE_PHASE_NAV_HEIGHT}px + env(safe-area-inset-bottom))`,
            }
          : undefined
      }
    >
      <div ref={surfaceRef} className={styles.surface}>
        <div>
          <h2 id="cookie-consent-title">
            {isSettingsView
              ? LL.COOKIE_SETTINGS_TITLE()
              : LL.COOKIE_CONSENT_TITLE()}
          </h2>
          <p id="cookie-consent-description">
            {isSettingsView
              ? LL.COOKIE_SETTINGS_MESSAGE()
              : LL.COOKIE_CONSENT_MESSAGE()}{" "}
            <Link prefetch={false} href="/privacy">
              {LL.PRIVACY_POLICY()}
            </Link>
            .
          </p>
        </div>
        <div className={styles.actions}>
          <Control onClick={onRejectNonEssential}>
            {LL.COOKIE_REJECT_NON_ESSENTIAL()}
          </Control>
          <Control onClick={onAcceptAll}>{LL.COOKIE_ACCEPT_ALL()}</Control>
          {isSettingsView && (
            <Control aria-label={LL.COOKIE_SETTINGS_CLOSE()} onClick={onClose}>
              <Glyph name="close" />
            </Control>
          )}
        </div>
      </div>
    </section>
  );
};
