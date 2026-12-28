import { MarketingLayoutClient } from "#/features/marketing/ui/MarketingLayoutClient";
import { baseLocale } from "#/i18n/i18n-util";

import { LocaleAppLayout } from "#/app/locale-app/LocaleAppLayout";

/** Locale shell — cached i18n + SSR device hint; session resolved in layout (P10). */
export const instant = false;

/** Default-locale (`en`) public App shell at unprefixed URLs (L2). */
export default async function DefaultLocaleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <LocaleAppLayout localeParam={baseLocale}>
      <MarketingLayoutClient>{children}</MarketingLayoutClient>
    </LocaleAppLayout>
  );
}
