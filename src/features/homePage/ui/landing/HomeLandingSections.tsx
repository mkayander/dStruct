import React from "react";

import {
  LANDING_PLAYGROUND_DEMOS,
  landingDemoLabel,
  landingDemoSlug,
} from "#/features/homePage/lib/landingPlaygroundDemos";
import { HomeLandingPythonDecor } from "#/features/homePage/ui/landing/HomeLandingPythonDecor";
import { LandingGlowCard } from "#/features/homePage/ui/landing/LandingGlowCard";
import { LandingLink } from "#/features/homePage/ui/landing/LandingLink";
import { LandingReveal } from "#/features/homePage/ui/landing/LandingReveal";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";
import { Glyph } from "#/shared/ui/studio/Controls";

import styles from "./legacy.module.css";

export type HomeLandingSectionsProps = {
  LL: TranslationFunctions;
  locale: Locales;
};

export const HomeLandingSections: React.FC<HomeLandingSectionsProps> = ({
  LL,
  locale,
}) => {
  const capabilities = [
    {
      id: "pillar-vis",
      icon: <Glyph name="tree" />,
      title: LL.HOME_PILLAR_VIS_TITLE(),
      body: LL.HOME_PILLAR_VIS_BODY(),
    },
    {
      id: "pillar-workers",
      icon: <Glyph name="play" />,
      title: LL.HOME_PILLAR_WORKERS_TITLE(),
      body: LL.HOME_PILLAR_WORKERS_BODY(),
    },
    {
      id: "pillar-replay",
      icon: <Glyph name="reset" />,
      title: LL.HOME_HOW_STEP_3_TITLE(),
      body: LL.HOME_PILLAR_REPLAY_BODY(),
    },
    {
      id: "pillar-bench",
      icon: <Glyph name="chart" />,
      title: LL.HOME_PILLAR_BENCH_TITLE(),
      body: LL.HOME_PILLAR_BENCH_BODY(),
    },
  ] as const;

  const coreLoop = [
    {
      id: "core-run",
      label: LL.RUN(),
      body: LL.HOME_HOW_STEP_2_BODY(),
    },
    {
      id: "core-forward",
      label: LL.FORWARD(),
      body: LL.HOME_HOW_STEP_3_BODY(),
    },
    {
      id: "core-replay",
      label: LL.REPLAY(),
      body: LL.HOME_PILLAR_REPLAY_BODY(),
    },
    {
      id: "core-callstack",
      label: LL.CALLSTACK(),
      body: LL.HOME_PILLAR_VIS_BODY(),
    },
  ] as const;

  return (
    <div className={styles.sections}>
      <div className={styles.wrap}>
        <LandingReveal>
          <h2 id="landing-capabilities-heading">
            {LL.HOME_SECTION_WHY_DSTUCT()}
          </h2>
        </LandingReveal>
        <div className={styles.grid}>
          {capabilities.map((item, index) => (
            <LandingGlowCard key={item.id} staggerIndex={index}>
              {item.icon}
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </LandingGlowCard>
          ))}
        </div>
        <HomeLandingPythonDecor />
        <LandingReveal>
          <h2>{LL.HOME_SECTION_HOW_IT_WORKS()}</h2>
          <p>{LL.HOME_HOW_STEP_1_BODY()}</p>
        </LandingReveal>
        <div className={styles.grid}>
          {coreLoop.map((item, index) => (
            <LandingGlowCard key={item.label} staggerIndex={index + 4}>
              <h3>
                {index + 1}. {item.label}
              </h3>
              <p>{item.body}</p>
            </LandingGlowCard>
          ))}
        </div>
        <LandingReveal>
          <h2>{LL.HOME_SECTION_TRY_DEMOS()}</h2>
          <p>{LL.HOME_TRY_DEMOS_LEAD()}</p>
        </LandingReveal>
        <div className={styles.grid}>
          {LANDING_PLAYGROUND_DEMOS.map(({ href, id, Icon }, index) => (
            <LandingGlowCard key={id} staggerIndex={index + 8}>
              <LandingLink href={localePathForPage(locale, href)}>
                <Icon />
                <h3>{landingDemoLabel(LL, id)}</h3>
                {landingDemoSlug(LL, id)}
              </LandingLink>
            </LandingGlowCard>
          ))}
        </div>
        <div className={styles.row}>
          <LandingLink href={localePathForPage(locale, "/projects")}>
            {LL.HOME_SECTION_TRY_DEMOS()}
          </LandingLink>
          <LandingLink
            href={localePathForPage(locale, "/playground?view=browse")}
          >
            {LL.BROWSE_PROJECTS()}
          </LandingLink>
        </div>
      </div>
    </div>
  );
};
