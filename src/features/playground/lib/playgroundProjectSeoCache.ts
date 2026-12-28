import { revalidateTag } from "next/cache";

import {
  PUBLIC_PROJECTS_BRIEF_CACHE_TAG,
  publicProjectDetailsTag,
} from "#/features/playground/lib/playgroundCacheTags";

export function revalidatePublicDetails(projectId: string): void {
  revalidateTag(publicProjectDetailsTag(projectId), { expire: 0 });
}

/** Includes SEO fields, public author profiles, redirects and sitemap data. */
export function revalidatePublicProjectsBrief(): void {
  revalidateTag(PUBLIC_PROJECTS_BRIEF_CACHE_TAG, { expire: 0 });
}

export function revalidatePublicPlaygroundProject(projectId: string): void {
  revalidatePublicDetails(projectId);
  revalidatePublicProjectsBrief();
}
