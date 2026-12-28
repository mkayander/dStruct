import { HomeLandingFaq } from "#/features/homePage/ui/landing/HomeLandingFaq";
import { HomeLandingHero } from "#/features/homePage/ui/landing/HomeLandingHero";
import { HomeLandingSections } from "#/features/homePage/ui/landing/HomeLandingSections";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";

import { Home } from "./studio/Home";

export const MarketingHomeView: React.FC<{
  LL: TranslationFunctions;
  locale: Locales;
}> = ({ LL, locale }) =>
  process.env.DSTRUCT_LEGACY_HOME !== "1" ? (
    <Home LL={LL} locale={locale} />
  ) : (
    <>
      <HomeLandingHero LL={LL} locale={locale} />
      <HomeLandingSections LL={LL} locale={locale} />
      <HomeLandingFaq LL={LL} />
    </>
  );
