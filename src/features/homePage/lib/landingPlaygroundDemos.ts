import { createElement } from "react";

import type { TranslationFunctions } from "#/i18n/i18n-types";
import { Glyph } from "#/shared/ui/studio/Controls";

/**
 * Curated playground deep-links on the marketing home page.
 * Keep in sync with deployed example projects (see public-dumps / production DB).
 */
export const LANDING_PLAYGROUND_DEMOS = [
  {
    id: "tree",
    href: "/playground/invert-binary-tree?view=code",
    Icon: () => createElement(Glyph, { name: "tree" }),
  },
  {
    id: "graph",
    href: "/playground/find-if-path-exists-in-graph?view=code",
    Icon: () => createElement(Glyph, { name: "edges" }),
  },
  {
    id: "grid",
    href: "/playground/shortest-path-in-binary-matrix?view=code",
    Icon: () => createElement(Glyph, { name: "chart" }),
  },
  {
    id: "trie",
    href: "/playground/replace-words?view=code",
    Icon: () => createElement(Glyph, { name: "folder" }),
  },
] as const;

/** Primary hero CTA: first curated demo (binary tree). */
export const LANDING_PRIMARY_PLAYGROUND_HREF = LANDING_PLAYGROUND_DEMOS[0].href;

type LandingDemoId = (typeof LANDING_PLAYGROUND_DEMOS)[number]["id"];

export function landingDemoLabel(
  LL: TranslationFunctions,
  id: LandingDemoId,
): string {
  switch (id) {
    case "tree":
      return LL.HOME_DEMO_TREE();
    case "graph":
      return LL.HOME_DEMO_GRAPH();
    case "grid":
      return LL.HOME_DEMO_GRID();
    case "trie":
      return LL.HOME_DEMO_TRIE();
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

export function landingDemoSlug(
  LL: TranslationFunctions,
  id: LandingDemoId,
): string {
  switch (id) {
    case "tree":
      return LL.HOME_DEMO_SLUG_INVERT_BINARY_TREE();
    case "graph":
      return LL.HOME_DEMO_SLUG_PATH_IN_GRAPH();
    case "grid":
      return LL.HOME_DEMO_SLUG_SHORTEST_PATH_MATRIX();
    case "trie":
      return LL.HOME_DEMO_SLUG_TRIE_NAME();
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}
