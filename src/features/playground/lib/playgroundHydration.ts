import type { PlaygroundInitialData } from "#/server/playground/getPlaygroundInitialData";

type Brief = PlaygroundInitialData["allBrief"][number];

// Keep custom slugs verbatim. Omit a slug only when the title reproduces it exactly.
const titleSlug = (title: string) => title.toLowerCase().replaceAll(" ", "-");

// Hundreds of brief records cross the server/client boundary on each navigation.
// Send the fields positionally once, then restore the tRPC shape before hydration.
function packBrief(project: Brief) {
  const { id, title, slug, createdAt, category, difficulty, author, isNew } =
    project;
  return [
    id,
    title,
    slug === titleSlug(title) ? null : slug,
    createdAt,
    category,
    difficulty,
    author,
    isNew,
  ] as const;
}

export function packPlaygroundData(data: PlaygroundInitialData) {
  return { ...data, allBrief: data.allBrief.map(packBrief) };
}

export type PackedPlaygroundData = ReturnType<typeof packPlaygroundData>;

export function unpackPlaygroundData(
  data: PackedPlaygroundData,
): PlaygroundInitialData {
  return {
    ...data,
    allBrief: data.allBrief.map(
      ([id, title, slug, createdAt, category, difficulty, author, isNew]) => ({
        id,
        title,
        slug: slug ?? titleSlug(title),
        createdAt,
        category,
        difficulty,
        author,
        isNew,
      }),
    ),
  };
}
