import { PrivacyPageContent } from "#/features/privacy/ui/PrivacyPageContent";
import type { Translation } from "#/i18n/i18n-types";
import { baseLocale } from "#/i18n/i18n-util";

import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";

/** Marketing privacy — instant client navigations; body is server-rendered (RSC). */
export const instant = true;

const pickPrivacyCopy = (translation: Translation) => ({
  title: `${translation.PRIVACY_PAGE_TITLE} — dStruct`,
  description: translation.PRIVACY_INTRO,
});

export const generateDefaultLocalePrivacyMetadata =
  createDefaultLocaleRouteMetadata("/privacy", pickPrivacyCopy);

export const generateLangPrivacyMetadata = createLangRouteMetadata(
  "/privacy",
  pickPrivacyCopy,
);

export async function PrivacyPage({ params }: MarketingPageProps = {}) {
  const { locale, LL } = await loadMarketingCopy({ params });
  const homePath = locale === baseLocale ? "/" : `/${locale}`;

  return <PrivacyPageContent LL={LL} homePath={homePath} />;
}
