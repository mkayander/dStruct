"use client";

import React, { type ReactNode } from "react";
import "symbol-observable";

import { CookieConsentBannerWithDismissEffect } from "#/features/cookieConsent/ui/CookieConsentBannerWithDismissEffect";
import { CookieConsentRoot } from "#/features/cookieConsent/ui/CookieConsentRoot";
import { type I18nProps } from "#/i18n/getI18nProps";
import type { Locales } from "#/i18n/i18n-types";
import type { SsrDeviceType } from "#/shared/lib/ssrDevice";
import { AppShellProviders } from "#/shared/ui/providers/AppShellProviders";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { RuntimeDeviceHintProvider } from "#/app/locale-app/RuntimeDeviceHintContext";

type AppRootLayoutClientProps = {
  children: ReactNode;
  i18n: I18nProps;
  locale: Locales;
  ssrDeviceType?: SsrDeviceType;
};

/**
 * App Router provider shell inside the session boundary.
 */
export const AppRootLayoutClient: React.FC<AppRootLayoutClientProps> = ({
  children,
  i18n,
  locale,
  ssrDeviceType = "desktop",
}) => {
  return (
    <RuntimeDeviceHintProvider initialSsrDeviceType={ssrDeviceType}>
      <AppShellProviders>
        <I18nProvider locale={locale} i18n={i18n}>
          <CookieConsentRoot Banner={CookieConsentBannerWithDismissEffect}>
            {children}
          </CookieConsentRoot>
        </I18nProvider>
      </AppShellProviders>
    </RuntimeDeviceHintProvider>
  );
};
