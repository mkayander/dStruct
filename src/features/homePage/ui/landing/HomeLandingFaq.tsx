import ExpandMore from "@mui/icons-material/ExpandMore";
import { Box, Container, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { LandingReveal } from "#/features/homePage/ui/landing/LandingReveal";
import type { TranslationFunctions } from "#/i18n/i18n-types";
import { obsidianTokens } from "#/shared/lib/obsidianTokens";

export type HomeLandingFaqProps = {
  LL: TranslationFunctions;
};

export const HomeLandingFaq: React.FC<HomeLandingFaqProps> = ({ LL }) => {
  const items = [
    { q: LL.HOME_FAQ_Q_01(), a: LL.HOME_FAQ_A_01() },
    { q: LL.HOME_FAQ_Q_02(), a: LL.HOME_FAQ_A_02() },
    { q: LL.HOME_FAQ_Q_03(), a: LL.HOME_FAQ_A_03() },
    { q: LL.HOME_FAQ_Q_04(), a: LL.HOME_FAQ_A_04() },
    { q: LL.HOME_FAQ_Q_05(), a: LL.HOME_FAQ_A_05() },
    { q: LL.HOME_FAQ_Q_06(), a: LL.HOME_FAQ_A_06() },
    { q: LL.HOME_FAQ_Q_07(), a: LL.HOME_FAQ_A_07() },
    { q: LL.HOME_FAQ_Q_08(), a: LL.HOME_FAQ_A_08() },
    { q: LL.HOME_FAQ_Q_09(), a: LL.HOME_FAQ_A_09() },
    { q: LL.HOME_FAQ_Q_10(), a: LL.HOME_FAQ_A_10() },
    { q: LL.HOME_FAQ_Q_11(), a: LL.HOME_FAQ_A_11() },
    { q: LL.HOME_FAQ_Q_12(), a: LL.HOME_FAQ_A_12() },
    { q: LL.HOME_FAQ_Q_13(), a: LL.HOME_FAQ_A_13() },
    { q: LL.HOME_FAQ_Q_14(), a: LL.HOME_FAQ_A_14() },
  ];

  return (
    <Box
      id="faq"
      component="section"
      aria-labelledby="landing-faq-heading"
      sx={{
        py: { xs: 6, md: 8 },
        scrollMarginTop: "72px",
        bgcolor: alpha(obsidianTokens.surfaceLow, 0.72),
      }}
    >
      <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
        <LandingReveal sx={{ mb: 1.5 }}>
          <Typography
            id="landing-faq-heading"
            variant="h3"
            component="h2"
            sx={{ color: "text.primary" }}
          >
            {LL.HOME_SECTION_FAQ()}
          </Typography>
        </LandingReveal>
        {items.map((item, index) => (
          <LandingReveal
            key={`home-landing-faq-${String(index + 1).padStart(2, "0")}`}
            sx={{ mb: 1.25 }}
            staggerMs={Math.min(index * 42, 520)}
          >
            <Box
              component="details"
              open={index === 0}
              sx={{
                bgcolor: obsidianTokens.surface,
                borderRadius: 1,
                "&[open]": { bgcolor: obsidianTokens.surfaceHigh },
                "&[open] svg": { transform: "rotate(180deg)" },
              }}
            >
              <Box
                component="summary"
                sx={{
                  display: "flex",
                  gap: 2,
                  alignItems: "center",
                  justifyContent: "space-between",
                  px: { xs: 2, md: 3 },
                  py: 2,
                  fontWeight: 600,
                  cursor: "pointer",
                  "&::-webkit-details-marker": { display: "none" },
                  "&:focus-visible": {
                    outline: `2px solid ${obsidianTokens.accentSoft}`,
                  },
                }}
              >
                {item.q}
                <ExpandMore color="secondary" />
              </Box>
              <Typography
                sx={{
                  px: { xs: 2, md: 3 },
                  pb: 2.5,
                  maxWidth: "78ch",
                  color: "text.secondary",
                  lineHeight: 1.75,
                }}
              >
                {item.a}
              </Typography>
            </Box>
          </LandingReveal>
        ))}
      </Container>
    </Box>
  );
};
