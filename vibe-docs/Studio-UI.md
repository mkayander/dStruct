# Studio UI decision

[UI migration #72](https://github.com/mkayander/dStruct/issues/72) tracks the component and styling boundary. [Product roadmap #219](https://github.com/mkayander/dStruct/issues/219) owns the release gates. This decision supersedes the older Home demo and styling plans wherever they overlap.

See the [MUI and Emotion implementation plan](../docs/mui-emotion-migration.md) for the first Playground change, file inventory, verification and provider removal sequence.

## Rendering

Keep the existing App Router document, locale validation and font loader. The Studio Home entry, including the poster and links, renders on the server. Keep server markup useful with scripting disabled. Use client components for state, native dialogs, playback and editor integration. Keep Three.js in a lazy stage. Update scene geometry on its own clock and publish discrete operation changes to React. Avoid per-frame Redux writes, generated styles and layout reads.

Use semantic HTML and CSS Modules for new work. Start with `src/shared/ui/studio/Controls.tsx` for direct, dependency-free controls. A server component can render `<Control type="submit">Run</Control>` inside a form. For a stateful example, see the client scene selector in `src/features/studio/Studio.tsx`. Compose the existing button and an SVG glyph with a localized accessible name. Native dialogs implement keyboard containment. Close while attached to restore the invoking control. Keep any future headless library behind a reviewed wrapper.

MUI and Emotion stay in existing app and marketing subtrees. Each subtree owns its cache and theme. The legacy shell, editor surfaces and existing SCSS remain supported. The separate Home entry must not import those providers through a barrel. See [the build and rollback notes](../docs/playback-verification.md).

## Design roles

Edit `src/shared/design-system/tokens/tokens.ts` and run `pnpm exec tsx scripts/design-tokens.ts`. Commit the generated CSS. The root imports only custom properties. Studio classes opt into those values. The shared success, warning and error roles use the legacy Obsidian palette. Scene colors communicate focus, depth and changes. Report correctness separately in text. The renderer normalizes each sRGB byte to the range 0–1 before passing components into its shaders or Canvas drawing path. A material palette change also requires reviewing and refreshing the static posters.

Use the existing Inter and Space Grotesk variables. Keep time and counters tabular and use the monospace role for code. Use logical insets, 44 px controls, safe-area padding at the bottom of fixed controls and visible focus outlines. Preserve browser forced colors. Reduced motion should keep the selected operation legible without autoplay or tweening. Never require audio for understanding a result.

## Pull request checklist

- Check keyboard navigation, focus restoration, text equivalents, reduced motion and a narrow phone layout. Include an RTL locale and verify the English fallback.
- Check server HTML, hydration, browser Back, draft and selection preservation, consent and route transfer. Review indirect imports in the production bundle. The lint fixture checks direct imports only.
- Exercise the original language source with reviewed arguments. Check seeking and cleanup across a second run.
- Run lint, the unit suite, `node scripts/check-ui-boundaries.mjs` and relevant browser tests. Document the rollout switch and evidence for any new default.
