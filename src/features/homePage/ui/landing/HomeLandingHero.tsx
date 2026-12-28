import { Box, Button, Container, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { LANDING_PRIMARY_PLAYGROUND_HREF } from "#/features/homePage/lib/landingPlaygroundDemos";
import { LandingLink } from "#/features/homePage/ui/landing/LandingLink";
import type { Locales, TranslationFunctions } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";
import { obsidianTokens } from "#/shared/lib/obsidianTokens";

import { HomeLandingBrandDecor } from "./HomeLandingBrandDecor";
import { HomeLandingHeroPreview } from "./HomeLandingHeroPreview";

type HomeLandingHeroProps = { LL: TranslationFunctions; locale: Locales };

const AmbientBackground = () => {
  return (
    <Box
      sx={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: `
          radial-gradient(ellipse at 12% 18%, ${alpha(obsidianTokens.accent, 0.21)} 0%, transparent 42%),
          radial-gradient(ellipse at 88% 16%, ${alpha(obsidianTokens.accentSoft, 0.12)} 0%, transparent 36%),
          linear-gradient(180deg, ${alpha(obsidianTokens.surfaceLow, 0.12)} 0%, transparent 55%)
        `,
        pointerEvents: "none",
      }}
    />
  );
};

export const HomeLandingHero: React.FC<HomeLandingHeroProps> = ({
  LL,
  locale,
}) => {
  return (
    <Box
      component="section"
      sx={{
        position: "relative",
        overflow: "visible",
        bgcolor: "background.default",
        pt: { xs: 14, md: 18 },
        pb: { xs: 8, md: 10 },
      }}
    >
      <AmbientBackground />
      <HomeLandingBrandDecor />
      <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              lg: "minmax(0, 5fr) minmax(0, 7fr)",
            },
            gap: { xs: 4, md: 6 },
            alignItems: "center",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack spacing={2.5} sx={{ position: "relative", zIndex: 1 }}>
              <Typography
                variant="h1"
                sx={{
                  maxWidth: 700,
                  fontSize: { xs: "2.15rem", sm: "3.4rem", md: "4.8rem" },
                  lineHeight: { xs: 1.08, md: 1.02 },
                }}
              >
                {LL.HOME_LANDING_TITLE()}
              </Typography>

              <Typography
                variant="body1"
                sx={{
                  color: "text.secondary",
                  maxWidth: 620,
                  fontSize: { xs: "1rem", md: "1.08rem" },
                  lineHeight: 1.75,
                }}
              >
                {LL.HOME_LANDING_SUBTITLE()}
              </Typography>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ pt: 1 }}
              >
                <Button
                  component={LandingLink}
                  data-testid="cta-to-playground"
                  href={localePathForPage(
                    locale,
                    LANDING_PRIMARY_PLAYGROUND_HREF,
                  )}
                  variant="contained"
                  size="large"
                  sx={{ width: { xs: "100%", sm: "auto" } }}
                >
                  {LL.TRY_IT_OUT_NOW()}
                </Button>
                <Button
                  component={LandingLink}
                  href={localePathForPage(locale, "/playground?view=browse")}
                  variant="outlined"
                  size="large"
                  sx={{ width: { xs: "100%", sm: "auto" } }}
                >
                  {LL.BROWSE_PROJECTS()}
                </Button>
              </Stack>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Button
                  component={LandingLink}
                  href="#faq"
                  variant="text"
                  color="inherit"
                >
                  {LL.HOME_HERO_FAQ_LINK()}
                  {LL.HOME_HERO_FAQ_LINK_SUFFIX()}
                </Button>
              </Stack>

              <Stack
                direction="row"
                spacing={1}
                useFlexGap={true}
                sx={{
                  flexWrap: "wrap",
                  pt: 1,
                }}
              >
                {[
                  LL.HOME_LANG_JS_TITLE(),
                  LL.HOME_LANG_PYTHON_TITLE(),
                  LL.HOME_PILLAR_REPLAY_TITLE(),
                ].map((label) => (
                  <Typography
                    key={label}
                    variant="caption"
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1,
                      color: "text.secondary",
                      bgcolor: alpha(obsidianTokens.surfaceHigh, 0.82),
                    }}
                  >
                    {label}
                  </Typography>
                ))}
              </Stack>
            </Stack>
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Box
              sx={{
                position: "relative",
                zIndex: 1,
                minWidth: 0,
                mx: { xs: "auto", lg: 0 },
              }}
            >
              <HomeLandingHeroPreview />
            </Box>
          </Box>
        </Box>
      </Container>
    </Box>
  );
};
