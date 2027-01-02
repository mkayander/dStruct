"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import React, { useEffect, useState } from "react";

import {
  CookieConsentProvider,
  useCookieConsentController,
} from "#/features/cookieConsent/context/CookieConsentContext";
import type { CookieConsentBannerWithDismissEffect } from "#/features/cookieConsent/ui/CookieConsentBannerWithDismissEffect";
import { useHasMounted } from "#/shared/hooks/useHasMounted";

import { filterTelemetry } from "../lib/filterTelemetry";
import { recordJourney, resetJourney } from "../lib/journey";

type CookieConsentRootProps = {
  children: React.ReactNode;
  Banner: typeof CookieConsentBannerWithDismissEffect;
};

export const CookieConsentRoot: React.FC<CookieConsentRootProps> = ({
  children,
  Banner,
}) => {
  const hasMounted = useHasMounted();
  const consent = useCookieConsentController();
  const [isDismissAnimating, setIsDismissAnimating] = useState(false);
  // Do not retain visit state when consent is revoked or storage is cleared.
  useEffect(() => {
    if (consent.analyticsEnabled) recordJourney("entry");
    else resetJourney();
  }, [consent.analyticsEnabled]);
  const showConsentChrome = hasMounted;
  const showBanner = consent.showBanner || isDismissAnimating;

  return (
    <CookieConsentProvider
      value={{
        ready: hasMounted,
        openCookieSettings: consent.openCookieSettings,
      }}
    >
      {children}
      {showConsentChrome && showBanner ? (
        <Banner
          storageError={consent.storageError}
          isSettingsView={consent.isSettingsView}
          onAcceptAll={consent.acceptAll}
          onRejectNonEssential={consent.rejectNonEssential}
          onClose={consent.closeCookieSettings}
          onBeginDismiss={() => setIsDismissAnimating(true)}
          onCompleteDismiss={() => setIsDismissAnimating(false)}
        />
      ) : null}
      {showConsentChrome && consent.analyticsEnabled ? (
        <>
          <Analytics beforeSend={filterTelemetry} />
          <SpeedInsights beforeSend={filterTelemetry} />
        </>
      ) : null}
    </CookieConsentProvider>
  );
};
