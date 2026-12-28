# Obsidian Home Rollout TODO

> Historical rollout. See [Studio UI](Studio-UI.md) and [#219](https://github.com/mkayander/dStruct/issues/219) for current Home behavior and release criteria.

## Phase 1. Theme Foundation

- [x] Update `src/themes.ts` with Obsidian palette, typography, surface tokens, and component overrides.
- [x] Keep the provider wiring stable in `StateThemeProvider`.

## Phase 2. App Shell

- [x] Restyle `MainAppBar` to use Obsidian glass/surface treatment.
- [x] Check shared overlay/drawer surfaces for visual consistency.

## Phase 3. Landing Hero

- [x] Extract the home hero into landing-specific components.
- [x] Replace the 3D hero focal layout with a coded product preview.
- [x] Reuse `LogoModelView` as a subtle background accent.
- [x] Add cross-device gradient atmosphere inspired by the mobile Stitch screen.

## Phase 4. Landing Sections

- [x] Refactor `HomeLandingSections.tsx` to the new content hierarchy.
- [x] Restyle the example cards to match the new system.

## Phase 5. FAQ

- [x] Restyle `HomeLandingFaq.tsx` to match the Obsidian surfaces.

## Phase 6. Verification

See [implementation audit](Obsidian-Home-Rollout-Design.md#implementation-audit) and the Playwright marketing specs.

- [x] Run lints for changed files.
- [x] Verify CTA routes, FAQ anchor, and readability on desktop/mobile.

- [ ] Compare against the live Stitch previews when design access is available.
