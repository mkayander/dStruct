import { loadPublicCatalog } from "#/server/playground/publicCatalog";

export type PublicProjectSeoFields = {
  title: string;
  description: string | null;
};

/** Metadata shares the public index with routing, tRPC and the sitemap. */
export async function loadPublicProjectSeoFields(
  slug: string,
): Promise<PublicProjectSeoFields | null> {
  const { projects } = await loadPublicCatalog();
  const project = projects.find((row) => row.slug === slug);
  return project
    ? { title: project.title, description: project.description }
    : null;
}
