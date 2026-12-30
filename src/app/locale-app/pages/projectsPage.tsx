import Image from "next/image";
import Link from "next/link";

import {
  LANDING_PLAYGROUND_DEMOS,
  landingDemoLabel,
  landingDemoSlug,
} from "#/features/homePage/lib/landingPlaygroundDemos";
import type { Translation } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";
import ui from "#/shared/ui/studio/controls.module.css";

import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";

import styles from "./gallery.module.css";

export const instant = true;

const pickGalleryCopy = (translation: Translation) => ({
  title: `${translation.HOME_SECTION_TRY_DEMOS} - dStruct`,
  description: translation.HOME_TRY_DEMOS_LEAD,
});
export const generateDefaultLocaleGalleryMetadata =
  createDefaultLocaleRouteMetadata("/projects", pickGalleryCopy);
export const generateLangGalleryMetadata = createLangRouteMetadata(
  "/projects",
  pickGalleryCopy,
);

/** Only curated public examples have bundled screenshots. User projects stay in the authenticated browser. */
export async function ProjectsPage({ params }: MarketingPageProps) {
  const { LL, locale } = await loadMarketingCopy({ params });
  return (
    <section className={ui.theme + " " + styles.gallery}>
      <h1>{LL.HOME_SECTION_TRY_DEMOS()}</h1>
      <p>{LL.HOME_TRY_DEMOS_LEAD()}</p>
      <Link
        href={localePathForPage(locale, "/playground?view=browse")}
        className={ui.primary}
      >
        {LL.BROWSE_PROJECTS()}
      </Link>
      <div className={styles.grid}>
        {LANDING_PLAYGROUND_DEMOS.map(({ id, href }) => (
          <Link
            className={styles.project}
            key={id}
            href={localePathForPage(locale, href)}
            prefetch={false}
          >
            <div>
              <Image
                src={`/static/projects/${id}.webp`}
                alt=""
                fill
                sizes="(max-width: 899px) 100vw, 560px"
                style={{ objectFit: "cover" }}
                unoptimized
              />
            </div>
            <h2>{landingDemoLabel(LL, id)}</h2>
            <span>{landingDemoSlug(LL, id)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
