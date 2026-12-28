import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import {
  calculateIsNew,
  getNewProjectMarginMs,
} from "#/entities/projectEntity/lib/calculateIsNew";
import {
  PUBLIC_PROJECTS_BRIEF_CACHE_TAG,
  publicProjectDetailsTag,
} from "#/features/playground/lib/playgroundCacheTags";
import { db } from "#/server/db/client";
import {
  ProjectCategory,
  ProjectDifficulty,
} from "#/server/db/generated/enums";

import { offlineExamples } from "./offlineExamples";

const day = 24 * 60 * 60;
const liveLife = { stale: 0, revalidate: day - 1, expire: day };
const retryLife = { stale: 0, revalidate: 4, expire: 5 };

const unavailableCodes = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "P2037",
  "08000",
  "08001",
  "08003",
  "08006",
  "53300",
  "57P01",
  "57P02",
  "57P03",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "DatabaseNotReachable",
  "ConnectionClosed",
  "SocketTimeout",
]);

/** Do not treat auth failures, schema errors or missing records as an outage. */
export function isDatabaseUnavailable(
  error: unknown,
  seen = new WeakSet<object>(),
): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) return false;
  seen.add(error);
  if (
    "code" in error &&
    [
      "P1000",
      "P1010",
      "P2025",
      "28000",
      "28P01",
      "42501",
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NOT_FOUND",
    ].includes(String(error.code))
  )
    return false;
  if (
    "code" in error &&
    typeof error.code === "string" &&
    unavailableCodes.has(error.code)
  )
    return true;
  if (
    "kind" in error &&
    typeof error.kind === "string" &&
    unavailableCodes.has(error.kind)
  )
    return true;
  // Prisma 7 can wrap PostgreSQL failures inside P2010 metadata or a driver cause.
  const details = error as Record<string, unknown>;
  for (const message of [
    details.message,
    details.originalMessage,
    details.reason,
    details.detail,
  ]) {
    if (
      typeof message === "string" &&
      /project has exceeded the quota|exceeded (?:the )?(?:compute time|compute|data transfer) quota|compute time quota exceeded|can't reach database server|connection terminated due to connection timeout|maxclientsinsessionmode|remaining connection slots are reserved/i.test(
        message,
      )
    )
      return true;
  }
  return [details.cause, details.meta, details.driverAdapterError].some(
    (cause) => isDatabaseUnavailable(cause, seen),
  );
}

// A failed cache read is never a reason to return an older publication.
// Retry through the live visibility query. Only connectivity errors allow samples.
async function withCacheFallback<TResult>(
  read: () => Promise<TResult>,
  live: () => Promise<TResult>,
  sample: () => TResult,
): Promise<TResult> {
  try {
    return await read();
  } catch (error) {
    if (
      !isDatabaseUnavailable(error) &&
      !(
        error instanceof Error &&
        /(?:runtime |remote )?cache.*(?:quota|unavailable|rate limit|timed? out)|(?:quota|limit).*runtime cache/i.test(
          error.message,
        )
      ) &&
      !(
        error &&
        typeof error === "object" &&
        "status" in error &&
        error.status === 429
      )
    )
      throw error;
    try {
      return await live();
    } catch (cause) {
      if (!isDatabaseUnavailable(cause)) throw cause;
      return sample();
    }
  }
}

// Prisma result proxies expose an enumerable inspect symbol even after a spread.
// The selected fields contain only JSON values and ISO dates. Normalize nested
// relations and argument objects before Next serializes either cache entry.
function plainPublicData<TData>(data: TData): TData {
  return JSON.parse(JSON.stringify(data)) as TData;
}

async function queryCatalog() {
  const projects = await db.playgroundProject.findMany({
    where: { isPublic: true },
    select: {
      id: true,
      createdAt: true,
      updatedAt: true,
      slug: true,
      title: true,
      category: true,
      difficulty: true,
      description: true,
      isExample: true,
      isPublic: true,
      lcLink: true,
      userId: true,
      author: { select: { id: true, name: true, bucketImage: true } },
    },
    orderBy: [{ category: "asc" }, { title: "asc" }],
  });
  return {
    projects: plainPublicData(projects.filter((project) => project.isPublic)),
    margin: await getNewProjectMarginMs(),
  };
}

async function cachedCatalog() {
  "use cache: remote";
  cacheTag(PUBLIC_PROJECTS_BRIEF_CACHE_TAG);
  try {
    const catalog = await queryCatalog();
    cacheLife(liveLife);
    return catalog;
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    cacheLife(retryLife);
    return null;
  }
}

// React cache is scoped to the current RSC render, including its metadata.
export const loadPublicCatalog = cache(async () => {
  const catalog = await withCacheFallback(
    cachedCatalog,
    queryCatalog,
    () => null,
  );
  if (!catalog)
    return {
      projects: offlineExamples.map(({ project }) => project),
      offline: true,
    };
  // An exercise can age out of the "new" window while its cache entry is warm.
  return {
    projects: catalog.projects.map((project) => ({
      ...project,
      isNew: calculateIsNew(project.createdAt, catalog.margin),
    })),
    offline: false,
  };
});

type PublicCatalog = Awaited<ReturnType<typeof loadPublicCatalog>>;
type PublishedProject = PublicCatalog["projects"][number];

export function toBrief({
  id,
  createdAt,
  slug,
  title,
  category,
  difficulty,
  author,
  isNew,
}: Pick<
  PublishedProject,
  | "id"
  | "createdAt"
  | "slug"
  | "title"
  | "category"
  | "difficulty"
  | "author"
  | "isNew"
>) {
  return { id, createdAt, slug, title, category, difficulty, author, isNew };
}

const childSelect = {
  id: true,
  projectId: true,
  createdAt: true,
  updatedAt: true,
  title: true,
  slug: true,
  order: true,
  description: true,
} as const;

async function queryChildren(projectId: string, slug: string) {
  const result = await db.playgroundProject.findUnique({
    where: { id: projectId, slug, isPublic: true },
    select: {
      cases: {
        orderBy: { order: "asc" },
        select: { ...childSelect, args: true, input: true },
      },
      solutions: {
        orderBy: { order: "asc" },
        select: {
          ...childSelect,
          code: true,
          pythonCode: true,
          timeComplexity: true,
          spaceComplexity: true,
        },
      },
    },
  });
  if (!result) return null;
  return plainPublicData({
    cases: result.cases.filter((child) => child.projectId === projectId),
    solutions: result.solutions.filter(
      (child) => child.projectId === projectId,
    ),
  });
}

async function cachedChildren(projectId: string, slug: string) {
  "use cache: remote";
  cacheTag(publicProjectDetailsTag(projectId));
  try {
    const children = await queryChildren(projectId, slug);
    cacheLife(children ? liveLife : retryLife);
    return children;
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    cacheLife(retryLife);
    return { offline: true } as const;
  }
}
const readChildren = cache((projectId: string, slug: string) =>
  withCacheFallback<Awaited<ReturnType<typeof cachedChildren>>>(
    () => cachedChildren(projectId, slug),
    () => queryChildren(projectId, slug),
    () => ({ offline: true }),
  ),
);

export async function loadPublicProblem(
  key: { id: string } | { slug: string },
  catalog?: PublicCatalog,
) {
  // An outage may start after the index warms, or end between child requests.
  // Keep the synthetic ID pinned to the same sample until the page is reloaded.
  if ("id" in key && key.id.startsWith("offline:")) {
    return (
      offlineExamples.find((example) => example.project.id === key.id) ?? null
    );
  }
  const { projects, offline } = catalog ?? (await loadPublicCatalog());
  const project = projects.find((row) =>
    "id" in key ? row.id === key.id : row.slug === key.slug,
  );
  if (!project) return null;
  const children = offline
    ? { offline: true }
    : await readChildren(project.id, project.slug);
  if (!children) return null;
  if ("offline" in children) {
    return (
      offlineExamples.find(
        (example) => example.project.slug === project.slug,
      ) ?? null
    );
  }
  return { project, ...children };
}

export const childBrief = ({
  id,
  slug,
  title,
  order,
}: {
  id: string;
  slug: string;
  title: string;
  order: number;
}) => ({ id, slug, title, order });

type BrowseOptions = {
  page: number;
  pageSize: number;
  search?: string;
  categories?: ProjectCategory[];
  difficulties?: ProjectDifficulty[];
  showOnlyNew?: boolean;
  sortBy: "category" | "title" | "difficulty" | "createdAt";
  sortOrder: "asc" | "desc";
};

export function browseCatalog(
  projects: ReturnType<typeof toBrief>[],
  options: BrowseOptions,
) {
  const { page, pageSize, categories, difficulties, sortBy, sortOrder } =
    options;
  const search = options.search?.trim().toLowerCase();
  const minDate = new Date();
  minDate.setDate(minDate.getDate() - 30);
  const items = projects.filter(
    (project) =>
      (!search || project.title.toLowerCase().includes(search)) &&
      (!categories?.length || categories.includes(project.category)) &&
      (!difficulties?.length ||
        (project.difficulty && difficulties.includes(project.difficulty))) &&
      (!options.showOnlyNew || new Date(project.createdAt) >= minDate),
  );
  const categoriesInOrder = Object.values(ProjectCategory);
  const difficultiesInOrder = Object.values(ProjectDifficulty);
  const rank = (project: ReturnType<typeof toBrief>) => {
    if (sortBy === "category")
      return categoriesInOrder.indexOf(project.category);
    if (sortBy === "difficulty")
      return project.difficulty
        ? difficultiesInOrder.indexOf(project.difficulty)
        : difficultiesInOrder.length;
    return project[sortBy];
  };
  items.sort((left, right) => {
    const first = rank(left);
    const second = rank(right);
    if (first === second) return left.title.localeCompare(right.title);
    return (first < second ? -1 : 1) * (sortOrder === "asc" ? 1 : -1);
  });
  const offset = (page - 1) * pageSize;
  return {
    projects: items.slice(offset, offset + pageSize).map(toBrief),
    total: items.length,
    hasMore: items.length > offset + pageSize,
    page,
    pageSize,
  };
}
