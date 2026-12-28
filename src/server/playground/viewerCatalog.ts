import { TRPCError } from "@trpc/server";
import type { Session } from "next-auth";

import {
  calculateIsNew,
  getNewProjectMarginMs,
} from "#/entities/projectEntity/lib/calculateIsNew";
import type { TRPCContext } from "#/server/api/context";
import { ProjectCategory } from "#/server/db/generated/enums";

import { loadPublicCatalog, loadPublicProblem, toBrief } from "./publicCatalog";
import { studioProblem } from "./studioExamples";

type CatalogProject = Awaited<
  ReturnType<typeof loadPublicCatalog>
>["projects"][number];
type OwnedRow = Pick<CatalogProject, "id" | "slug" | "userId">;

// Keep the viewer's copy authoritative after a rename, deletion or visibility
// change. Never mutate the shared array or place the merged result in Next's cache.
async function mergeWithPublic<Personal extends OwnedRow>(
  userId: string,
  personal: Promise<Personal[]>,
  onlyMine = false,
) {
  const [catalog, rows] = await Promise.all([
    onlyMine ? null : loadPublicCatalog(),
    personal,
  ]);
  if (catalog?.offline) throw new TRPCError({ code: "SERVICE_UNAVAILABLE" });
  const owned = rows.filter((row) => row.userId === userId);
  if (!catalog) return owned;
  const ids = new Set(owned.map((row) => row.id));
  const slugs = new Set(owned.map((row) => row.slug));
  const published = catalog.projects.filter(
    (row) => row.userId !== userId && !ids.has(row.id) && !slugs.has(row.slug),
  );
  return [...published, ...owned];
}

export async function loadViewerProjects({ db, session }: TRPCContext) {
  const userId = session?.user.id;
  const projects = userId
    ? await mergeWithPublic(
        userId,
        db.playgroundProject.findMany({ where: { userId } }),
      )
    : (await loadPublicCatalog()).projects;
  return projects.map((project) => {
    if (!("isNew" in project)) return project;
    const { author: _, isNew: _isNew, ...row } = project;
    return row;
  });
}

export async function loadViewerBrief(
  { db, session }: TRPCContext,
  onlyMine = false,
) {
  const userId = session?.user.id;
  if (!userId) return (await loadPublicCatalog()).projects.map(toBrief);
  const projects = await mergeWithPublic(
    userId,
    db.playgroundProject.findMany({
      where: { userId },
      select: {
        id: true,
        userId: true,
        createdAt: true,
        slug: true,
        title: true,
        category: true,
        difficulty: true,
        author: { select: { id: true, name: true, bucketImage: true } },
      },
    }),
    onlyMine,
  );
  const margin = projects.some((row) => row.userId === userId)
    ? await getNewProjectMarginMs()
    : undefined;
  return projects.map((project) =>
    toBrief(
      "isNew" in project
        ? project
        : {
            ...project,
            isNew: calculateIsNew(project.createdAt, margin),
          },
    ),
  );
}

const categoryOrder = Object.values(ProjectCategory);

export async function loadSortedViewerBrief(ctx: TRPCContext) {
  const rows = await loadViewerBrief(ctx);
  if (!ctx.session?.user.id) return rows;
  return rows.sort(
    (left, right) =>
      categoryOrder.indexOf(left.category) -
        categoryOrder.indexOf(right.category) ||
      left.title.localeCompare(right.title) ||
      left.id.localeCompare(right.id),
  );
}

// Undefined delegates to the existing live, access-controlled Prisma read.
// Editable data must never come from a stale cache or an outage example.
export async function readOnlyProblem(
  viewer: Session["user"] | undefined,
  key: { id: string } | { slug: string },
) {
  const starter = studioProblem(key);
  if (starter) return starter;
  if (!viewer) return loadPublicProblem(key);
  if (!viewer.id) throw new TRPCError({ code: "UNAUTHORIZED" });
  if (viewer.isAdmin) return undefined;
  const catalog = await loadPublicCatalog();
  const project = catalog.projects.find((item) =>
    "id" in key ? item.id === key.id : item.slug === key.slug,
  );
  if (catalog.offline || !project || project.userId === viewer.id)
    return undefined;
  const problem = await loadPublicProblem(key, catalog);
  if (!problem || problem.project.id !== project.id) return undefined;
  return problem;
}
