import type { Metadata } from "next";

import type { Locales, Translation } from "#/i18n/i18n-types";
import { loadI18nForLocale } from "#/i18n/loadI18nForLocale";

import { publicAppMetadata } from "#/app/locale-app/publicAppMetadata";

type PublicPageCopy = {
  title: string;
  description: string;
};

/** Server-only SEO metadata for `app/[lang]/*` using locale dictionaries. */
export async function publicPageMetadataFromTranslation(
  locale: Locales,
  pagePath: string,
  pickCopy: (translation: Translation) => PublicPageCopy,
  options?: { indexable?: boolean },
): Promise<Metadata> {
  const { translations } = await loadI18nForLocale(locale);
  const translation = translations[locale];
  if (!translation)
    throw new Error(`Missing translations for locale: ${locale}`);
  const { title, description } = pickCopy(translation);

  return publicAppMetadata({
    locale,
    pagePath,
    title,
    description,
    indexable: options?.indexable,
  });
}
