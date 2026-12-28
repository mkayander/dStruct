import { MarketingHomeView } from "#/features/homePage/ui/MarketingHomeView";
import type { Translation } from "#/i18n/i18n-types";

import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";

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
  return <MarketingHomeView LL={LL} locale={locale} />;
}
