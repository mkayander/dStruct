# Thanos Disintegrate Library — TODO

> Pick up after reading `vibe-docs/ThanosDisintegrate-Library-Design.md`.

## Phase 1 — Scaffold package

- [x] Create `packages/thanos-disintegrate/` with `package.json`, `tsconfig`, Vitest
- [x] Define exports: `.`, `./react`, types
- [x] Add `peerDependencies`: `react` (optional), `@zumer/snapdom` (optional)
- [x] Replace `#/` imports with package-relative paths

## Phase 2 — Port source

- [x] Move `src/shared/ui/effects/thanosDisintegrate/**` → package `src/`
- [x] Inline or inject `prefersReducedMotion` (remove `#/shared/lib` dep)
- [x] Keep worker as separate entry; verify Next.js `import.meta.url` worker pattern
- [x] Do not prewarm the chunk mask worker on mount — create lazily when `maskMode: "chunks"`
- [x] Port unit tests; `pnpm test` green in package
- [x] Preserve sticky radial fallback: late chunk sequences must be revoked, never applied mid-wave

## Phase 3 — Wire dStruct consumer

- [x] Add workspace dependency in root `package.json` / `pnpm-workspace.yaml`
- [x] Shim `src/shared/ui/effects/thanosDisintegrate/index.ts` to re-export package
- [x] Run full `pnpm test` + `pnpm lint` in monorepo
- [x] Manual smoke: cookie consent dismiss on localhost

## Phase 4 — Publish (optional)

- [ ] README with API table, mask mode comparison, React example
- [ ] Changesets / CI publish workflow
- [ ] Remove in-app shim after one stable release

## Out of scope (unless requested)

- Vue/Svelte adapters
- WebGL particle path
- Storybook demo site
