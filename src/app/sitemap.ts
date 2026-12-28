import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { loadPublicCatalog } from "#/server/playground/publicCatalog";
import { buildPublicSitemap } from "#/shared/lib/buildPublicSitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Keep the XML request-scoped so publication changes only need one cache tag.
  await connection();
  const { projects, offline } = await loadPublicCatalog();
  return buildPublicSitemap(offline ? [] : projects);
}
