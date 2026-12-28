import AutoAwesomeMotion from "@mui/icons-material/AutoAwesomeMotion";
import CallSplit from "@mui/icons-material/CallSplit";
import History from "@mui/icons-material/History";
import PlayCircleOutlined from "@mui/icons-material/PlayCircleOutlined";
import {
  Box,
  Button,
  CardActionArea,
  Container,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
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
import { obsidianTokens } from "#/shared/lib/obsidianTokens";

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
      icon: <CallSplit fontSize="small" />,
      title: LL.HOME_PILLAR_VIS_TITLE(),
      body: LL.HOME_PILLAR_VIS_BODY(),
    },
    {
      id: "pillar-workers",
      icon: <PlayCircleOutlined fontSize="small" />,
      title: LL.HOME_PILLAR_WORKERS_TITLE(),
      body: LL.HOME_PILLAR_WORKERS_BODY(),
    },
    {
      id: "pillar-replay",
      icon: <History fontSize="small" />,
      title: LL.HOME_HOW_STEP_3_TITLE(),
      body: LL.HOME_PILLAR_REPLAY_BODY(),
    },
    {
      id: "pillar-bench",
      icon: <AutoAwesomeMotion fontSize="small" />,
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
    <Box component="section" aria-labelledby="landing-capabilities-heading">
      <Box
        sx={{
          py: { xs: 6, md: 8 },
          bgcolor: "background.default",
        }}
      >
        <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
          <LandingReveal sx={{ mb: 1.5, maxWidth: 780 }}>
            <Typography
              id="landing-capabilities-heading"
              variant="h3"
              component="h2"
            >
              {LL.HOME_SECTION_WHY_DSTUCT()}
            </Typography>
          </LandingReveal>
          <Grid container spacing={3}>
            {capabilities.map((capability, index) => (
              <Grid key={capability.id} size={{ xs: 12, sm: 6, lg: 3 }}>
                <LandingGlowCard staggerIndex={index}>
                  <Stack spacing={1.5} sx={{ p: 2.5 }}>
                    <Box sx={{ color: obsidianTokens.accentSoft }}>
                      {capability.icon}
                    </Box>
                    <Typography
                      component="h3"
                      variant="h6"
                      sx={{ lineHeight: 1.3 }}
                    >
                      {capability.title}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ lineHeight: 1.75 }}
                    >
                      {capability.body}
                    </Typography>
                  </Stack>
                </LandingGlowCard>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      <Box
        sx={{
          position: "relative",
          overflow: "visible",
          bgcolor: alpha(obsidianTokens.surfaceLow, 0.65),
        }}
      >
        <HomeLandingPythonDecor />

        <Box sx={{ position: "relative", zIndex: 1 }}>
          <Box sx={{ py: { xs: 6, md: 8 } }}>
            <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
              <LandingReveal sx={{ mb: 1.5, maxWidth: 720 }}>
                <Typography variant="h3" component="h2">
                  {LL.HOME_SECTION_HOW_IT_WORKS()}
                </Typography>
              </LandingReveal>
              <LandingReveal sx={{ mb: 4, maxWidth: 680 }} staggerMs={70}>
                <Typography variant="body1" color="text.secondary">
                  {LL.HOME_HOW_STEP_1_BODY()}
                </Typography>
              </LandingReveal>
              <Grid container spacing={2}>
                {coreLoop.map((item, index) => (
                  <Grid key={item.id} size={{ xs: 12, sm: 6, lg: 3 }}>
                    <LandingGlowCard
                      staggerIndex={index + 4}
                      cardSx={{
                        bgcolor: alpha(obsidianTokens.surfaceLowest, 0.72),
                      }}
                    >
                      <Stack spacing={2} sx={{ p: 2.5 }}>
                        <Typography variant="overline" color="text.secondary">
                          {String(index + 1).padStart(2, "0")}
                        </Typography>
                        <Typography variant="h6">{item.label}</Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ lineHeight: 1.75 }}
                        >
                          {item.body}
                        </Typography>
                      </Stack>
                    </LandingGlowCard>
                  </Grid>
                ))}
              </Grid>
            </Container>
          </Box>

          <Box sx={{ py: { xs: 6, md: 8 } }}>
            <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
              <LandingReveal sx={{ mb: 1.5 }}>
                <Typography
                  variant="subtitle2"
                  component="h2"
                  color="text.secondary"
                >
                  {LL.HOME_SECTION_TRY_DEMOS()}
                </Typography>
              </LandingReveal>
              <LandingReveal sx={{ mb: 1.5, maxWidth: 720 }} staggerMs={50}>
                <Typography variant="h3" component="h2">
                  {LL.BROWSE_PROJECTS()}
                </Typography>
              </LandingReveal>
              <LandingReveal sx={{ mb: 4, maxWidth: 620 }} staggerMs={100}>
                <Typography variant="body1" color="text.secondary">
                  {LL.HOME_TRY_DEMOS_LEAD()}
                </Typography>
              </LandingReveal>
              <Grid container spacing={2.5}>
                {LANDING_PLAYGROUND_DEMOS.map(
                  ({ href, id, Icon }, demoIndex) => (
                    <Grid key={id} size={{ xs: 12, sm: 6, lg: 3 }}>
                      <LandingGlowCard
                        interactive
                        staggerIndex={demoIndex + 8}
                        cardSx={{ height: "100%" }}
                      >
                        <CardActionArea
                          component={LandingLink}
                          href={localePathForPage(locale, href)}
                          sx={{ p: 2.5 }}
                        >
                          <Stack spacing={2}>
                            <Box
                              sx={{
                                width: 48,
                                height: 48,
                                borderRadius: 1,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                bgcolor: alpha(obsidianTokens.accent, 0.12),
                                color: obsidianTokens.accentSoft,
                              }}
                            >
                              <Icon />
                            </Box>
                            <Stack spacing={0.5}>
                              <Typography
                                variant="subtitle2"
                                color="text.secondary"
                              >
                                {LL.HOME_SECTION_TRY_DEMOS()}
                              </Typography>
                              <Typography variant="h6">
                                {landingDemoLabel(LL, id)}
                              </Typography>
                            </Stack>
                            <Typography variant="body2" color="text.secondary">
                              {landingDemoSlug(LL, id)}
                            </Typography>
                          </Stack>
                        </CardActionArea>
                      </LandingGlowCard>
                    </Grid>
                  ),
                )}
              </Grid>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ mt: 3 }}
              >
                <Button
                  component={LandingLink}
                  href={localePathForPage(locale, "/projects")}
                  variant="outlined"
                  size="large"
                >
                  {LL.HOME_SECTION_TRY_DEMOS()}
                </Button>
                <Button
                  component={LandingLink}
                  href={localePathForPage(locale, "/playground?view=browse")}
                  variant="contained"
                  size="large"
                  sx={{ px: 3 }}
                >
                  {LL.BROWSE_PROJECTS()}
                </Button>
              </Stack>
            </Container>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};
