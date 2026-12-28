import type { Translation } from "#/i18n/i18n-types";

import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";
import { HomeContent } from "#/app/locale-app/pages/homeContent";

/** Marketing home — instant client navigations to sibling routes (L5). */
export const instant = true;

const pickHomeCopy = (translation: Translation) => ({
  title: translation.SITE_SEO_TITLE,
  description: translation.SITE_SEO_DESCRIPTION,
});

export const generateDefaultLocaleHomeMetadata =
  createDefaultLocaleRouteMetadata("/", pickHomeCopy);

export const generateLangHomeMetadata = createLangRouteMetadata(
  "/",
  pickHomeCopy,
);

export async function MarketingHomePage({ params }: MarketingPageProps) {
  const { locale, LL } = await loadMarketingCopy({ params });
  return <HomeContent locale={locale} LL={LL} />;
}
