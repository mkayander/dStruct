import {
  Box,
  Button,
  CardActionArea,
  Container,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import Image from "next/image";

import {
  LANDING_PLAYGROUND_DEMOS,
  landingDemoLabel,
  landingDemoSlug,
} from "#/features/homePage/lib/landingPlaygroundDemos";
import { LandingGlowCard } from "#/features/homePage/ui/landing/LandingGlowCard";
import { LandingLink } from "#/features/homePage/ui/landing/LandingLink";
import type { Translation } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";

import {
  createDefaultLocaleRouteMetadata,
  createLangRouteMetadata,
} from "#/app/locale-app/createLocaleRouteMetadata";
import {
  loadMarketingCopy,
  type MarketingPageProps,
} from "#/app/locale-app/loadMarketingCopy";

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
    <Container maxWidth="lg" sx={{ pt: { xs: 12, md: 16 }, pb: 8 }}>
      <Typography variant="h2" component="h1" gutterBottom>
        {LL.HOME_SECTION_TRY_DEMOS()}
      </Typography>
      <Typography sx={{ maxWidth: "64ch", mb: 3, color: "text.secondary" }}>
        {LL.HOME_TRY_DEMOS_LEAD()}
      </Typography>
      <Button
        component={LandingLink}
        href={localePathForPage(locale, "/playground?view=browse")}
        variant="contained"
        size="large"
        sx={{ mb: 4 }}
      >
        {LL.BROWSE_PROJECTS()}
      </Button>
      <Grid container spacing={3}>
        {LANDING_PLAYGROUND_DEMOS.map(({ id, href }, index) => (
          <Grid key={id} size={{ xs: 12, md: 6 }}>
            <LandingGlowCard interactive staggerIndex={index}>
              <CardActionArea
                component={LandingLink}
                href={localePathForPage(locale, href)}
                prefetch={false}
              >
                <Box sx={{ position: "relative", aspectRatio: "16 / 9" }}>
                  <Image
                    src={`/static/projects/${id}.webp`}
                    alt=""
                    fill
                    sizes="(max-width: 899px) 100vw, 560px"
                    style={{ objectFit: "cover" }}
                    unoptimized
                  />
                </Box>
                <Stack spacing={0.75} sx={{ p: 2.5 }}>
                  <Typography component="h2" variant="h5">
                    {landingDemoLabel(LL, id)}
                  </Typography>
                  <Typography color="text.secondary">
                    {landingDemoSlug(LL, id)}
                  </Typography>
                </Stack>
              </CardActionArea>
            </LandingGlowCard>
          </Grid>
        ))}
      </Grid>
    </Container>
  );
}
