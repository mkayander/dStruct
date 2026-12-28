import { MarketingHomeView } from "#/features/homePage/ui/MarketingHomeView";
import { MarketingLayoutClient } from "#/features/marketing/ui/MarketingLayoutClient";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";

import { LocaleAppLayout } from "#/app/locale-app/LocaleAppLayout";

type Props = { locale: Locales; LL: TranslationFunctions };
export async function HomeContent({ locale, LL }: Props) {
  return (
    <LocaleAppLayout localeParam={locale}>
      <MarketingLayoutClient>
        <MarketingHomeView locale={locale} LL={LL} />
      </MarketingLayoutClient>
    </LocaleAppLayout>
  );
}
