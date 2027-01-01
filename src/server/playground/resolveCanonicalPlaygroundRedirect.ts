import { families, starterPath } from "#/features/studio/manifest";
import type { createCaller } from "#/server/api/root";
import type { RouterOutputs } from "#/shared/api";
import { appendPlaygroundMobileViewQuery } from "#/shared/lib/appendPlaygroundMobileViewQuery";
import {
  buildCanonicalPlaygroundSlug,
  playgroundSlugKey,
} from "#/shared/lib/buildCanonicalPlaygroundSlug";
import { getRestorablePlaygroundPath } from "#/shared/lib/playgroundLastPath";
import {
  buildPlaygroundPath,
  parsePlaygroundPathname,
} from "#/shared/lib/playgroundRoute";
import type { SsrDeviceType } from "#/shared/lib/ssrDevice";

import {
  getPlaygroundCaller,
  loadProjectBySlug,
} from "./getPlaygroundInitialData";
import { loadCachedPublicProjectsBrief } from "./loadCachedPublicProjectsBrief";

type ProjectBySlug = RouterOutputs["project"]["getBySlug"];

async function resolveProjectSlug(
  caller: ReturnType<typeof createCaller>,
  slug: string[],
  lastPathCookie: string | null,
  basePath: string,
): Promise<ProjectBySlug | null> {
  const [projectSlug] = slug;

  if (projectSlug) {
    const project = await loadProjectBySlug(caller, projectSlug);
    if (project) {
      return project;
    }
  }

  const restoredPath = getRestorablePlaygroundPath(lastPathCookie, basePath);
  const restoredParsed = restoredPath
    ? parsePlaygroundPathname(restoredPath)
    : null;
  const restoredProjectSlug = restoredParsed?.slug[0];

  if (restoredProjectSlug) {
    const restoredProject = await loadProjectBySlug(
      caller,
      restoredProjectSlug,
    );
    if (restoredProject) {
      return restoredProject;
    }
  }

  if (!projectSlug) return null;
  const allBrief = await loadCachedPublicProjectsBrief();
  const firstProjectSlug = allBrief[0]?.slug;
  if (!firstProjectSlug) {
    return null;
  }

  return loadProjectBySlug(caller, firstProjectSlug);
}

export type ResolveCanonicalPlaygroundRedirectInput = {
  basePath: string;
  slug: string[];
  lastPathCookie: string | null;
  ssrDeviceType?: SsrDeviceType;
  viewParam?: string | null;
  language?: string;
};

/**
 * Returns a canonical playground pathname when URL segments are incomplete,
 * or null when the current path already matches the canonical slug.
 */
function appendMobileViewQuery(
  path: string,
  canonicalSlug: string[],
  ssrDeviceType: SsrDeviceType | undefined,
  viewParam: string | null | undefined,
): string {
  return appendPlaygroundMobileViewQuery(path, {
    isMobile: ssrDeviceType === "mobile",
    hasViewParam: Boolean(viewParam),
    hasCanonicalSlug: canonicalSlug.length > 0,
  });
}

export async function resolveCanonicalPlaygroundRedirect({
  basePath,
  slug,
  lastPathCookie,
  ssrDeviceType,
  viewParam,
  language,
}: ResolveCanonicalPlaygroundRedirectInput): Promise<string | null> {
  if (
    viewParam === "browse" ||
    (!slug.length && (viewParam === "pip" || viewParam === "sandbox"))
  ) {
    return null;
  }

  const restoredPath = getRestorablePlaygroundPath(lastPathCookie, basePath);

  const caller = await getPlaygroundCaller();
  const project = await resolveProjectSlug(
    caller,
    slug,
    lastPathCookie,
    basePath,
  );

  const query = new URLSearchParams();
  if (!slug.length) {
    if (viewParam === "results" || viewParam === "code")
      query.set("view", viewParam);
    else if (!project || ssrDeviceType === "mobile") query.set("view", "code");
    if (
      language === "python" ||
      (!language && project && lastPathCookie?.endsWith("?language=python"))
    )
      query.set("language", "python");
    if (!project) {
      query.set("demo", families[1].id);
      return starterPath(basePath) + "?" + query;
    }
  }
  if (!project) return null;

  const restoredParsed = restoredPath
    ? parsePlaygroundPathname(restoredPath)
    : null;
  const useRestoredSegments =
    !slug[0] && restoredParsed?.slug[0] === project.slug;

  const [, caseSlug = "", solutionSlug = ""] = slug;
  const canonicalSlug = buildCanonicalPlaygroundSlug(
    project,
    useRestoredSegments ? (restoredParsed?.slug[1] ?? caseSlug) : caseSlug,
    useRestoredSegments
      ? (restoredParsed?.slug[2] ?? solutionSlug)
      : solutionSlug,
  );

  const currentSlugKey = playgroundSlugKey(slug);
  const canonicalSlugKey = playgroundSlugKey(canonicalSlug);

  if (currentSlugKey === canonicalSlugKey) {
    return null;
  }

  const path = buildPlaygroundPath(basePath, canonicalSlug);
  if (query.size) return path + "?" + query;
  return appendMobileViewQuery(path, canonicalSlug, ssrDeviceType, viewParam);
}
