import type { Locales } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";

export const scenes = [
  {
    id: "sort-v1",
    name: "Quick sort",
    title: "Quick Sort Ring",
    mode: 0,
    poster: "/studio/scene-0.webp",
    slug: "studio-quick-sort-v1",
  },
  {
    id: "tree-v1",
    name: "Invert tree",
    title: "Invert Binary Tree",
    mode: 1,
    poster: "/studio/scene-1.webp",
    slug: "studio-invert-tree-v1",
  },
  {
    id: "maze-v1",
    name: "Maze BFS",
    title: "Shortest Path in a Four-Way Maze",
    mode: 2,
    poster: "/studio/scene-2.webp",
    slug: "studio-maze-bfs-v1",
  },
] as const;
export type Scene = (typeof scenes)[number];

export function studioHref(locale: Locales, scene: Scene, step: number) {
  return (
    localePathForPage(locale, `/playground/${scene.slug}/case-1/solution-1`) +
    `?view=code&demo=${scene.id}&step=${step}`
  );
}

export function readStep(value: string | null, length: number) {
  if (!value || !/^(?:0|[1-9]\d{0,2})$/.test(value)) return 0;
  const step = Number(value);
  return step < length ? step : 0;
}
