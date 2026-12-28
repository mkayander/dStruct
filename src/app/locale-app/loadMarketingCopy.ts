import { createTranslationFunctions } from "#/i18n/createTranslationFunctions";
import { baseLocale } from "#/i18n/i18n-util";
import { loadI18nForLocale } from "#/i18n/loadI18nForLocale";

import { resolveLangParamSync } from "./resolveLangParam";

export type MarketingPageProps = { params?: Promise<{ lang?: string }> };

/** Shares the cached layout dictionary. Translation functions stay on the server. */
export async function loadMarketingCopy({ params }: MarketingPageProps) {
  const language = (await params)?.lang;
  const locale = language
    ? (resolveLangParamSync(language) ?? baseLocale)
    : baseLocale;
  const { translations } = await loadI18nForLocale(locale);
  const translation = translations[locale];
  if (!translation)
    throw new Error(`Missing translations for locale: ${locale}`);
  return { locale, LL: createTranslationFunctions(locale, translation) };
}
