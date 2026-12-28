import { connection } from "next/server";
import { Suspense } from "react";

import styles from "#/features/homePage/ui/daily.module.css";
import { DailyPageView } from "#/features/homePage/ui/DailyPageView";
import type { Translation } from "#/i18n/i18n-types";
import { getDailyInitialData } from "#/server/daily/getDailyInitialData";
import ui from "#/shared/ui/studio/controls.module.css";

import { ApolloHydrationProvider } from "#/app/locale-app/ApolloHydrationProvider";
import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";

/** Marketing daily — instant client navigations to sibling routes (L5). */
export const instant = true;

const pickDailyCopy = (translation: Translation) => ({
  title: `${translation.HOME_DAILY_SECTION_TITLE} — dStruct`,
  description: `${translation.HOME_DAILY_SECTION_TITLE}. ${translation.HOME_DAILY_SECTION_LEAD}`,
});

export const generateDefaultLocaleDailyMetadata =
  createDefaultLocaleRouteMetadata("/daily", pickDailyCopy);

export const generateLangDailyMetadata = createLangRouteMetadata(
  "/daily",
  pickDailyCopy,
);

async function DailyResults() {
  await connection();
  const initialCache = await getDailyInitialData();

  return (
    <ApolloHydrationProvider initialCache={initialCache}>
      <DailyPageView />
    </ApolloHydrationProvider>
  );
}

/** Keep the localized heading available even while LeetCode is unreachable. */
export async function DailyPage({ params }: MarketingPageProps) {
  const { LL } = await loadMarketingCopy({ params });
  return (
    <div className={ui.theme + " " + styles.page}>
      <div className={styles.wrap}>
        <h1 className={ui.label}>{LL.DAILY_PROBLEM_NAV()}</h1>
        <Suspense
          fallback={<div className={styles.loading} aria-busy="true" />}
        >
          <DailyResults />
        </Suspense>
      </div>
    </div>
  );
}
