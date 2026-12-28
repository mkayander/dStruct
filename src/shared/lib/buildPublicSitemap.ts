import type { MetadataRoute } from "next";

import { absoluteUrlFromPathname, SITE_ORIGIN } from "#/shared/lib/seo";

export type ProjectForSitemap = {
  slug: string;
  updatedAt: Date | string;
};

/** Parses DB/project timestamps into sitemap `lastModified` values. */
function toLastModified(updatedAt: Date | string): Date {
  return typeof updatedAt === "string" ? new Date(updatedAt) : updatedAt;
}

/**
 * Public crawlable URLs for `/sitemap.xml` (home, marketing entry points, public playground projects).
 */
export function buildPublicSitemap(
  projects: ProjectForSitemap[],
): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: SITE_ORIGIN,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrlFromPathname("/daily"),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: absoluteUrlFromPathname("/playground"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: absoluteUrlFromPathname("/privacy"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrlFromPathname("/projects"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  const bySlug = new Map(
    projects
      .filter(({ slug }) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug))
      .map((project) => [project.slug, project]),
  );
  const projectEntries: MetadataRoute.Sitemap = Array.from(bySlug.values()).map(
    ({ slug, updatedAt }) => ({
      url: absoluteUrlFromPathname(`/playground/${slug}`),
      lastModified: toLastModified(updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }),
  );

  return [...staticEntries, ...projectEntries];
}
