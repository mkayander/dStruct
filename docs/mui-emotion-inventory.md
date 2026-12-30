# MUI and Emotion file inventory

[Implementation plan](mui-emotion-migration.md) · baseline `1b11f67e`. Remaining paths appear once under the step responsible for its last legacy reference. Check indirect imports and route costs separately. The CSS entry in step 6 tracks snackbar spacing. Step 1 owns the audit and has no removal targets.

## Step 5 — Playback (1)

- `src/shared/ui/templates/DataSection.tsx`

## Step 8 — Profile and charts (7)

- `src/features/benchmark/ui/BenchmarkChart.tsx`
- `src/features/benchmark/ui/BenchmarkView.tsx`
- `src/features/profile/ui/LeetCodeStats.tsx`
- `src/features/profile/ui/ProfilePageSkeleton.tsx`
- `src/features/profile/ui/ProfilePageView.tsx`
- `src/features/profile/ui/UserSettings.tsx`
- `src/shared/ui/atoms/CircularPercentage/CircularPercentage.tsx`

## Step 9 — Shell and marketing (28)

- `src/app/(default-locale)/(marketing)/loading.tsx`
- `src/app/(default-locale)/(marketing)/privacy/loading.tsx`
- `src/app/[lang]/(marketing)/loading.tsx`
- `src/app/[lang]/(marketing)/privacy/loading.tsx`
- `src/features/appBar/ui/MainAppBar.tsx`
- `src/features/appBar/ui/__tests__/MainAppBar.test.tsx`
- `src/features/homePage/hooks/useLandingDecor3dMobileEntrance.ts`
- `src/features/homePage/ui/DailyPageSkeleton.tsx`
- `src/features/homePage/ui/landing/HomeLandingBrandDecor.tsx`
- `src/features/homePage/ui/landing/HomeLandingFaq.tsx`
- `src/features/homePage/ui/landing/HomeLandingHero.tsx`
- `src/features/homePage/ui/landing/HomeLandingHeroPreview.tsx`
- `src/features/homePage/ui/landing/HomeLandingHeroPreviewRuntime.tsx`
- `src/features/homePage/ui/landing/HomeLandingPythonDecor.tsx`
- `src/features/homePage/ui/landing/HomeLandingSections.tsx`
- `src/features/homePage/ui/landing/LandingGlowCard.tsx`
- `src/features/homePage/ui/landing/LandingReveal.tsx`
- `src/features/homePage/ui/landing/useLandingReveal.ts`
- `src/features/menuSidePanel/ui/SidePanel.tsx`
- `src/features/menuSidePanel/ui/__tests__/SidePanel.test.tsx`
- `src/features/privacy/ui/PrivacyCookieInventoryTable.tsx`
- `src/features/privacy/ui/PrivacyPageContent.tsx`
- `src/shared/ui/atoms/ThemeSwitch.tsx`
- `src/shared/ui/molecules/LogoModelView.tsx`
- `src/shared/ui/molecules/PythonLogoModelView.tsx`
- `src/shared/ui/organisms/Footer.tsx`
- `src/shared/ui/templates/MainLayout.tsx`
- `src/shared/ui/templates/PageScrollContainer.tsx`

## Step 10 — Providers and cleanup (9)

- `src/app/AppRootLayoutClient.tsx`
- `src/shared/emotion/EmotionCacheContext.tsx`
- `src/shared/emotion/createEmotionCache.ts`
- `src/shared/ui/atoms/IconButton.tsx`
- `src/shared/ui/providers/StateThemeProvider.tsx`
- `src/shared/ui/styles/glassOverlayStyles.ts`
- `src/shared/ui/styles/iconButtonHoverStyles.ts`
- `src/themes.ssrMediaQuery.test.ts`
- `src/themes.ts`
