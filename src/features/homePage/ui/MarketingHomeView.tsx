import { HomeLandingFaq } from "#/features/homePage/ui/landing/HomeLandingFaq";
import { HomeLandingHero } from "#/features/homePage/ui/landing/HomeLandingHero";
import { HomeLandingSections } from "#/features/homePage/ui/landing/HomeLandingSections";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";

export const MarketingHomeView: React.FC<{
  LL: TranslationFunctions;
  locale: Locales;
}> = ({ LL, locale }) => (
  <>
    <HomeLandingHero LL={LL} locale={locale} />
    <HomeLandingSections LL={LL} locale={locale} />
    <HomeLandingFaq LL={LL} />
  </>
);
