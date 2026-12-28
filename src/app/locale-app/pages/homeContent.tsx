import { Home } from "#/features/homePage/ui/studio/Home";
import { HomeShell } from "#/features/homePage/ui/studio/HomeShell";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";
import { loadI18nForLocale } from "#/i18n/loadI18nForLocale";

type Props = { locale: Locales; LL: TranslationFunctions };
export async function HomeContent({ locale, LL }: Props) {
  const i18n = await loadI18nForLocale(locale);
  return (
    <HomeShell i18n={i18n} locale={locale}>
      <Home LL={LL} locale={locale} />
    </HomeShell>
  );
}
