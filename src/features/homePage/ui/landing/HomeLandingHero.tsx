import { LANDING_PRIMARY_PLAYGROUND_HREF } from "#/features/homePage/lib/landingPlaygroundDemos";
import { LandingLink } from "#/features/homePage/ui/landing/LandingLink";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";

import { HomeLandingBrandDecor } from "./HomeLandingBrandDecor";
import { HomeLandingHeroPreview } from "./HomeLandingHeroPreview";
import styles from "./legacy.module.css";

type HomeLandingHeroProps = { LL: TranslationFunctions; locale: Locales };

export const HomeLandingHero = ({ LL, locale }: HomeLandingHeroProps) => (
  <section className={styles.hero}>
    <HomeLandingBrandDecor />
    <div className={styles.wrap}>
      <h1>{LL.HOME_LANDING_TITLE()}</h1>
      <p>{LL.HOME_LANDING_SUBTITLE()}</p>
      <div className={styles.row}>
        <LandingLink
          data-testid="cta-to-playground"
          href={localePathForPage(locale, LANDING_PRIMARY_PLAYGROUND_HREF)}
        >
          {LL.TRY_IT_OUT_NOW()}
        </LandingLink>
        <LandingLink
          href={localePathForPage(locale, "/playground?view=browse")}
        >
          {LL.BROWSE_PROJECTS()}
        </LandingLink>
        <a href="#faq">
          {LL.HOME_HERO_FAQ_LINK()}
          {LL.HOME_HERO_FAQ_LINK_SUFFIX()}
        </a>
      </div>
      <p>
        {LL.HOME_LANG_JS_TITLE()} · {LL.HOME_LANG_PYTHON_TITLE()} ·{" "}
        {LL.HOME_PILLAR_REPLAY_TITLE()}
      </p>
      <HomeLandingHeroPreview />
    </div>
  </section>
);
