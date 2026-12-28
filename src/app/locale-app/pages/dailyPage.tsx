import {
  Box,
  Container,
  Link as MuiLink,
  Skeleton,
  Typography,
} from "@mui/material";
import { connection } from "next/server";
import { Suspense } from "react";

import { DailyPageView } from "#/features/homePage/ui/DailyPageView";
import type { Translation } from "#/i18n/i18n-types";
import { getDailyInitialData } from "#/server/daily/getDailyInitialData";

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
    <Box
      sx={{
        bgcolor: "background.default",
        py: { xs: 8, md: 12 },
      }}
    >
      <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        <Box sx={{ textAlign: "center", mb: 6 }}>
          <Typography
            variant="h4"
            sx={{
              fontWeight: "bold",
              color: "text.primary",
              mb: 2,
            }}
          >
            {LL.HOME_DAILY_SECTION_TITLE()}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "text.secondary",
              mb: 4,
              maxWidth: 560,
              mx: "auto",
              lineHeight: 1.65,
            }}
          >
            {LL.HOME_DAILY_SECTION_LEAD()}{" "}
            <MuiLink
              href="https://leetcode.com/"
              target="_blank"
              rel="noreferrer"
              sx={{
                color: "primary.main",
                textDecoration: "none",
                fontWeight: 600,
                "&:hover": {
                  textDecoration: "underline",
                },
              }}
            >
              LeetCode
            </MuiLink>
          </Typography>
        </Box>

        <Suspense
          fallback={
            <Skeleton variant="rounded" height={320} animation="wave" />
          }
        >
          <DailyResults />
        </Suspense>
      </Container>
    </Box>
  );
}
