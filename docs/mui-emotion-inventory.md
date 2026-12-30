# MUI and Emotion file inventory

[Implementation plan](mui-emotion-migration.md) · baseline `1b11f67e`. Each path appears once under the step responsible for its last legacy reference. Check indirect imports and route costs separately. The CSS entry in step 6 tracks snackbar spacing. Step 1 owns the audit and has no removal targets.

## Step 2 — Mobile tabs (2)

- `src/features/playground/ui/MobilePhaseNavBar.tsx`
- `src/features/playground/ui/__tests__/MobilePhaseNavBar.test.tsx`

## Step 3 — Layout (16)

- `src/features/playground/hooks/usePlaygroundMobileLayout.ts`
- `src/features/playground/ui/CollapsiblePanel.tsx`
- `src/features/playground/ui/MobileBrowseView.tsx`
- `src/features/playground/ui/MobileCodeView.tsx`
- `src/features/playground/ui/MobilePlayground.tsx`
- `src/features/playground/ui/MobileResultsView.tsx`
- `src/features/playground/ui/PlaygroundPageShell.tsx`
- `src/features/playground/ui/PlaygroundPageView.tsx`
- `src/features/playground/ui/PlaygroundPanelsGate.tsx`
- `src/features/playground/ui/PlaygroundPanelsSkeleton.tsx`
- `src/shared/hooks/useMobileLayout.ts`
- `src/shared/ui/atoms/LoadingSkeletonOverlay.tsx`
- `src/shared/ui/atoms/ResizeHandle.tsx`
- `src/shared/ui/templates/PanelWrapper.tsx`
- `src/shared/ui/templates/SplitPanelsLayout/SplitPanelsLayout.tsx`
- `src/shared/ui/templates/SplitPanelsLayout/SplitPanelsLayoutSkeleton.tsx`

## Step 4 — Editing (24)

- `src/features/argsEditor/ui/AddArgumentButton.tsx`
- `src/features/argsEditor/ui/ArgInput.tsx`
- `src/features/argsEditor/ui/ArgsEditor.tsx`
- `src/features/argsEditor/ui/ArgumentRenameSuffix.tsx`
- `src/features/argsEditor/ui/ArgumentTypeSelect.tsx`
- `src/features/argsEditor/ui/DraggableArgsList.tsx`
- `src/features/argsEditor/ui/DraggableItem.tsx`
- `src/features/argsEditor/ui/GraphEdgeEditor.tsx`
- `src/features/codeRunner/ui/CodePanel.tsx`
- `src/features/codeRunner/ui/CodeRunner.tsx`
- `src/features/codeRunner/ui/EditorLanguageSelect.tsx`
- `src/features/codeRunner/ui/EditorStateIcon.tsx`
- `src/features/codeRunner/ui/SolutionModal.tsx`
- `src/features/codeRunner/ui/SolutionSelectBar.tsx`
- `src/features/project/ui/CaseModal.tsx`
- `src/features/project/ui/TestCaseSelectBar.tsx`
- `src/features/selectBar/ui/DraggableSelectBarList.tsx`
- `src/features/selectBar/ui/SelectBarChip.tsx`
- `src/shared/ui/atoms/BooleanToggleInput.tsx`
- `src/shared/ui/molecules/JsonInput.tsx`
- `src/shared/ui/organisms/EditFormModal.tsx`
- `src/shared/ui/templates/StyledTabPanel.tsx`
- `src/shared/ui/templates/TabContentScrollContainer.tsx`
- `src/shared/ui/templates/TabListWrapper.tsx`

## Step 5 — Playback (22)

- `src/entities/dataStructures/array/ui/ArrayItem.tsx`
- `src/entities/dataStructures/array/ui/ArrayStructureView.tsx`
- `src/entities/dataStructures/array/ui/StructureDisplayLabel.tsx`
- `src/entities/dataStructures/graph/ui/GraphEdge.tsx`
- `src/entities/dataStructures/map/ui/MapItem.tsx`
- `src/entities/dataStructures/map/ui/MapStructureView.tsx`
- `src/entities/dataStructures/matrix/ui/MatrixRow.tsx`
- `src/entities/dataStructures/matrix/ui/MatrixStructureView.tsx`
- `src/features/callstack/ui/CallstackFrameContent.tsx`
- `src/features/callstack/ui/CallstackTable.tsx`
- `src/features/callstack/ui/CompactCallstackList.tsx`
- `src/features/callstack/ui/__tests__/CallstackTable.test.tsx`
- `src/features/output/ui/OutputPanel.tsx`
- `src/features/treeViewer/ui/NodeBase.tsx`
- `src/features/treeViewer/ui/NodeOverlay.tsx`
- `src/features/treeViewer/ui/NodesView.tsx`
- `src/features/treeViewer/ui/PlayerControls.tsx`
- `src/features/treeViewer/ui/TreeViewPanel.tsx`
- `src/features/treeViewer/ui/TreeViewer.tsx`
- `src/shared/hooks/useNodeColors.ts`
- `src/shared/lib/getNodeColors.ts`
- `src/shared/ui/templates/DataSection.tsx`

## Step 6 — Notifications (15)

- `src/features/codeRunner/hooks/__tests__/useBenchmarkProgressSnackbar.test.tsx`
- `src/features/codeRunner/hooks/__tests__/usePyodideProgressSnackbar.test.tsx`
- `src/features/codeRunner/hooks/useBenchmarkProgressSnackbar.tsx`
- `src/features/codeRunner/hooks/useCodeExecution.ts`
- `src/features/codeRunner/hooks/usePyodideProgressSnackbar.tsx`
- `src/features/codeRunner/ui/BenchmarkProgressSnackbarContent.tsx`
- `src/features/codeRunner/ui/PyodideLoadingSnackbarContent.tsx`
- `src/features/cookieConsent/hooks/__tests__/useCookieConsent.test.tsx`
- `src/features/cookieConsent/ui/CookieConsentBannerWithDismissEffect.tsx`
- `src/features/cookieConsent/ui/__tests__/CookieConsentBanner.test.tsx`
- `src/features/cookieConsent/ui/__tests__/CookieConsentBannerWithDismissEffect.test.tsx`
- `src/shared/ui/atoms/SnackbarCloseButton.tsx`
- `src/shared/ui/providers/ClientSnackbarProvider.tsx`
- `src/shared/ui/snackbarClosability.ts`
- `src/styles/globals.css`

## Step 7 — Projects (24)

- `src/app/locale-app/pages/projectsPage.tsx`
- `src/features/project/hooks/useBrowseProjects.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowser.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserCategoryBar.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserContent.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserEmpty.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserFilters.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserHeader.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserItem.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserItemSkeleton.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserList.tsx`
- `src/features/project/ui/ProjectBrowser/ProjectBrowserTopicFilters.tsx`
- `src/features/project/ui/ProjectBrowser/__tests__/ProjectBrowserFilters.test.tsx`
- `src/features/project/ui/ProjectBrowser/__tests__/ProjectBrowserItem.test.tsx`
- `src/features/project/ui/ProjectInfo.tsx`
- `src/features/project/ui/ProjectModal.tsx`
- `src/features/project/ui/ProjectPanel.tsx`
- `src/shared/ui/atoms/NewLabel.tsx`
- `src/shared/ui/atoms/ProblemLinkButton.tsx`
- `src/shared/ui/atoms/RatingButtons.tsx`
- `src/shared/ui/atoms/SolutionComplexityLabel.tsx`
- `src/shared/ui/atoms/TopicTag.tsx`
- `src/shared/ui/molecules/DebouncedInput.tsx`
- `src/shared/ui/molecules/SearchInput.tsx`

## Step 8 — Profile and charts (7)

- `src/features/benchmark/ui/BenchmarkChart.tsx`
- `src/features/benchmark/ui/BenchmarkView.tsx`
- `src/features/profile/ui/LeetCodeStats.tsx`
- `src/features/profile/ui/ProfilePageSkeleton.tsx`
- `src/features/profile/ui/ProfilePageView.tsx`
- `src/features/profile/ui/UserSettings.tsx`
- `src/shared/ui/atoms/CircularPercentage/CircularPercentage.tsx`

## Step 9 — Shell and marketing (29)

- `src/app/(default-locale)/(marketing)/loading.tsx`
- `src/app/(default-locale)/(marketing)/privacy/loading.tsx`
- `src/app/[lang]/(marketing)/loading.tsx`
- `src/app/[lang]/(marketing)/privacy/loading.tsx`
- `src/features/appBar/ui/MainAppBar.tsx`
- `src/features/appBar/ui/__tests__/MainAppBar.test.tsx`
- `src/features/homePage/hooks/useLandingDecor3dMobileEntrance.ts`
- `src/features/homePage/lib/landingPlaygroundDemos.ts`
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

## Step 10 — Providers and cleanup (10)

- `src/app/AppRootLayoutClient.tsx`
- `src/shared/emotion/EmotionCacheContext.tsx`
- `src/shared/emotion/createEmotionCache.ts`
- `src/shared/ui/atoms/IconButton.tsx`
- `src/shared/ui/providers/AppShellProviders.tsx`
- `src/shared/ui/providers/StateThemeProvider.tsx`
- `src/shared/ui/styles/glassOverlayStyles.ts`
- `src/shared/ui/styles/iconButtonHoverStyles.ts`
- `src/themes.ssrMediaQuery.test.ts`
- `src/themes.ts`
