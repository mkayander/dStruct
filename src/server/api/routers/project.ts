import { TRPCError } from "@trpc/server";
import { generate as generateShortUuid } from "short-uuid";
import { z } from "zod";

import { argumentObjectValidator } from "#/entities/argument/lib";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import type { ArgumentObjectMap } from "#/entities/argument/model/types";
import {
  calculateIsNew,
  clearProjectEntities,
  getEntitySlug,
  getNewProjectMarginMs,
  getNextEntityIndex,
  setLastEntityIndex,
} from "#/entities/projectEntity/lib";
import {
  getDefaultCodeSnippets,
  getMergedCodeContent,
} from "#/features/codeRunner/lib/getDefaultCodeSnippets";
import {
  revalidatePublicDetails,
  revalidatePublicPlaygroundProject,
  revalidatePublicProjectsBrief,
} from "#/features/playground/lib/playgroundProjectSeoCache";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "#/server/api/trpc";
import type { AppPrismaClient } from "#/server/db/client";
import {
  Prisma,
  ProjectCategory,
  ProjectDifficulty,
} from "#/server/db/generated/client";
import { browseCatalog, childBrief } from "#/server/playground/publicCatalog";
import {
  loadSortedViewerBrief,
  loadViewerBrief,
  loadViewerProjects,
  readOnlyProblem,
} from "#/server/playground/viewerCatalog";

const getDefaultArguments = (category: ProjectCategory): ArgumentObjectMap => {
  switch (category) {
    case ProjectCategory.ARRAY:
    case ProjectCategory.HEAP:
    case ProjectCategory.STACK:
    case ProjectCategory.TWO_POINTERS:
    case ProjectCategory.BINARY_SEARCH:
    case ProjectCategory.SLIDING_WINDOW:
    case ProjectCategory.BACKTRACKING:
    case ProjectCategory.DYNAMIC_PROGRAMMING:
    case ProjectCategory.BIT_MANIPULATION: {
      const argumentId = generateShortUuid();
      return {
        [argumentId]: {
          name: argumentId,
          order: 0,
          type: ArgumentType.ARRAY,
          input: "[1,2,3]",
        },
      };
    }

    case ProjectCategory.BINARY_TREE:
    case ProjectCategory.BST: {
      const argumentId = generateShortUuid();
      return {
        [argumentId]: {
          name: argumentId,
          order: 0,
          type: ArgumentType.BINARY_TREE,
          input: "[1,2,3]",
        },
      };
    }

    case ProjectCategory.LINKED_LIST: {
      const argumentId = generateShortUuid();
      return {
        [argumentId]: {
          name: argumentId,
          order: 0,
          type: ArgumentType.LINKED_LIST,
          input: "[1,2,3]",
        },
      };
    }

    case ProjectCategory.GRAPH:
      return {
        graph: {
          name: "graph",
          order: 0,
          type: ArgumentType.GRAPH,
          input: "[[0,1],[1,2]]",
        },
      };

    case ProjectCategory.GRID:
      return {
        grid: {
          name: "grid",
          order: 0,
          type: ArgumentType.MATRIX,
          input: "[[1,2,3],[4,5,6]]",
        },
      };

    case ProjectCategory.TRIE:
      return {
        word: {
          name: "word",
          order: 0,
          type: ArgumentType.STRING,
          input: "leetcode",
        },
      };

    case ProjectCategory.MATH:
      return {
        n: {
          name: "n",
          order: 0,
          type: ArgumentType.NUMBER,
          input: "1",
        },
      };

    default:
      return {};
  }
};

const getCaseIndex = async (projectId: string, db: AppPrismaClient) => {
  let caseIndex = await getNextEntityIndex(projectId, "case");
  let caseSlug = getEntitySlug("case", caseIndex);
  let didSkip = false;

  while (
    await db.playgroundTestCase.findUnique({
      where: {
        projectId_slug: {
          projectId,
          slug: caseSlug,
        },
      },
    })
  ) {
    caseIndex++;
    caseSlug = getEntitySlug("case", caseIndex);
    didSkip = true;
  }

  if (didSkip) {
    void setLastEntityIndex(projectId, "case", caseIndex);
  }

  return { caseIndex, caseSlug };
};

const getSolutionIndex = async (projectId: string, db: AppPrismaClient) => {
  let solutionIndex = await getNextEntityIndex(projectId, "solution");
  let solutionSlug = getEntitySlug("solution", solutionIndex);
  let didSkip = false;

  while (
    await db.playgroundSolution.findUnique({
      where: {
        projectId_slug: {
          projectId,
          slug: solutionSlug,
        },
      },
    })
  ) {
    solutionIndex++;
    solutionSlug = getEntitySlug("solution", solutionIndex);
    didSkip = true;
  }

  if (didSkip) {
    void setLastEntityIndex(projectId, "solution", solutionIndex);
  }

  return { solutionIndex, solutionSlug };
};

const projectOwnerProcedure = protectedProcedure.use(
  async ({ ctx, next, getRawInput, path }) => {
    const input = await getRawInput();
    const projectId =
      input && typeof input === "object" && "projectId" in input
        ? input.projectId
        : undefined;
    if (typeof projectId !== "string" || !projectId)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Missing projectId",
      });

    const project = await ctx.db.playgroundProject.findUniqueOrThrow({
      where: {
        id: projectId,
      },
    });

    const user = ctx.session.user;
    if (!user.isAdmin && project.userId !== user.id) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message:
          "You must be the owner of this project to perform this operation.",
      });
    }

    const result = await next({
      ctx: {
        project,
      },
    });
    // Child edits, deletes and reorder operations change the public detail payload.
    if (result.ok && project.isPublic && /(?:Case|Solution)s?$/.test(path)) {
      revalidatePublicDetails(project.id);
    }
    return result;
  },
);

export const projectRouter = createTRPCRouter({
  all: publicProcedure.query(({ ctx }) => loadViewerProjects(ctx)),

  allBrief: publicProcedure.query(({ ctx }) => loadSortedViewerBrief(ctx)),

  allFiltered: publicProcedure
    .input(
      z.object({
        id: z.string().optional(),
        title: z.string().optional(),
        category: z.enum(ProjectCategory).optional(),
        input: z.string().optional(),
        isPublic: z.boolean().optional(),
        isExample: z.boolean().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const projects = await loadViewerProjects(ctx);
      return projects.filter((project) =>
        Object.entries(input).every(
          ([key, value]) =>
            value === undefined ||
            project[key as keyof typeof project] === value,
        ),
      );
    }),

  browseProjects: publicProcedure
    .input(
      z.object({
        // Pagination
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),

        // Search
        search: z.string().optional(),

        // Filters
        categories: z.array(z.enum(ProjectCategory)).optional(),
        difficulties: z.array(z.enum(ProjectDifficulty)).optional(),
        showOnlyNew: z.boolean().optional(),
        showOnlyMine: z.boolean().optional(),

        // Sorting
        sortBy: z
          .enum(["title", "difficulty", "createdAt", "category"])
          .default("category"),
        sortOrder: z.enum(["asc", "desc"]).default("asc"),
      }),
    )
    .query(async ({ ctx, input }) => {
      const projects = await loadViewerBrief(ctx, input.showOnlyMine);
      return browseCatalog(projects, input);
    }),

  // Select a single project
  getBySlug: publicProcedure.input(z.string()).query(async ({ ctx, input }) => {
    const viewer = ctx.session?.user;
    const problem = await readOnlyProblem(viewer, { slug: input });
    if (!viewer || problem !== undefined) {
      if (!problem) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        ...problem.project,
        cases: problem.cases.map(childBrief),
        solutions: problem.solutions.map(childBrief),
      };
    }
    const project = await ctx.db.playgroundProject
      .findUniqueOrThrow({
        where: {
          slug: input,
          ...(viewer.isAdmin
            ? {}
            : { OR: [{ isPublic: true }, { userId: viewer.id }] }),
        },
        include: {
          cases: {
            orderBy: {
              order: "asc",
            },
            select: {
              id: true,
              slug: true,
              order: true,
              title: true,
            },
          },
          solutions: {
            orderBy: {
              order: "asc",
            },
            select: {
              id: true,
              slug: true,
              title: true,
              order: true,
            },
          },
          author: {
            select: {
              id: true,
              name: true,
              bucketImage: true,
            },
          },
        },
      })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2025"
        ) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Project "${input}" not found.`,
          });
        }
        throw error;
      });

    return {
      ...project,
      isNew: calculateIsNew(project.createdAt, await getNewProjectMarginMs()),
    };
  }),

  create: protectedProcedure
    .input(
      z.object({
        title: z.string(),
        slug: z.string().optional(),
        category: z.enum(ProjectCategory),
        difficulty: z.enum(ProjectDifficulty).optional(),
        description: z.string().optional(),
        lcLink: z.string().optional(),
        isPublic: z.boolean(),
        isExample: z.boolean().optional(),
      }),
    )
    .mutation(async ({ input: data, ctx }) => {
      const created = await ctx.db.playgroundProject
        .create({
          data: {
            ...data,
            userId: ctx.session.user.id,
            slug: data.slug || `project-${generateShortUuid()}`,
            cases: {
              create: {
                title: "Case 1",
                slug: "case-1",
                order: 0,
                args: getDefaultArguments(data.category),
              },
            },
            solutions: {
              create: {
                title: "Solution 1",
                slug: "solution-1",
                order: 0,
                ...getDefaultCodeSnippets(data.category),
              },
            },
          },
        })
        .catch((error: unknown) => {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
          ) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "You already have a project with this name.",
            });
          }
          throw error;
        });

      if (created.isPublic) {
        revalidatePublicPlaygroundProject(created.id);
      }

      return created;
    }),

  update: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        slug: z.string().optional(),
        title: z.string().optional(),
        category: z.enum(ProjectCategory).optional(),
        difficulty: z.enum(ProjectDifficulty).optional(),
        description: z.string().optional(),
        lcLink: z.string().optional(),
        isPublic: z.boolean().optional(),
        isExample: z.boolean().optional(),
      }),
    )
    .mutation(async ({ input: { projectId: id, ...data }, ctx }) => {
      const updated = await ctx.db.playgroundProject
        .update({
          where: {
            id,
            // Don't overwrite a concurrent publication with an unseen revocation.
            isPublic: ctx.project.isPublic,
          },
          data,
        })
        .catch((error: unknown) => {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2025"
          ) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Project changed. Reload before saving.",
            });
          }
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
          ) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "You already have a project with this name.",
            });
          }
          throw error;
        });

      if (ctx.project.isPublic || updated.isPublic) {
        revalidatePublicPlaygroundProject(id);
      }

      return updated;
    }),

  delete: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
      }),
    )
    .mutation(async ({ input: { projectId }, ctx }) => {
      void clearProjectEntities(projectId);
      const deleted = await ctx.db.playgroundProject.delete({
        where: {
          id: projectId,
        },
      });

      if (deleted.isPublic) {
        revalidatePublicPlaygroundProject(projectId);
      }

      return deleted;
    }),

  // Delete all personal projects
  deleteAll: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    // Both statements must see the same publications, including during a rename
    // or visibility change from another tab.
    const [projects, result] = await ctx.db.$transaction(
      [
        ctx.db.playgroundProject.findMany({
          where: { userId, isPublic: true },
          select: { id: true },
        }),
        ctx.db.playgroundProject.deleteMany({ where: { userId } }),
      ],
      { isolationLevel: "RepeatableRead" },
    );

    if (projects.length) revalidatePublicProjectsBrief();
    for (const project of projects) revalidatePublicDetails(project.id);

    return result;
  }),

  getCaseBySlug: publicProcedure
    .input(
      z.object({
        projectId: z.string(),
        slug: z.string(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const viewer = ctx.session?.user;
      const problem = await readOnlyProblem(viewer, { id: input.projectId });
      if (!viewer || problem !== undefined) {
        const testCase = problem?.cases.find(
          (item) =>
            item.slug === input.slug && item.projectId === input.projectId,
        );
        if (!testCase) throw new TRPCError({ code: "NOT_FOUND" });
        return testCase;
      }
      return ctx.db.playgroundTestCase
        .findUniqueOrThrow({
          where: {
            projectId_slug: input,
            ...(viewer.isAdmin
              ? {}
              : {
                  project: { OR: [{ isPublic: true }, { userId: viewer.id }] },
                }),
          },
        })
        .catch((error: unknown) => {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2025"
          ) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: `Case "${input.slug}" not found.`,
            });
          }
          throw error;
        });
    }),

  addCase: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        referenceCaseSlug: z.string().optional(),
        title: z.string().optional(),
        order: z.number(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const args: ArgumentObjectMap = {};
      if (input.referenceCaseSlug) {
        const referenceCase = await ctx.db.playgroundTestCase.findUnique({
          where: {
            projectId_slug: {
              projectId: input.projectId,
              slug: input.referenceCaseSlug,
            },
          },
        });
        if (referenceCase?.args) {
          Object.assign(args, referenceCase.args);
        }
      } else {
        const project = await ctx.db.playgroundProject.findUnique({
          where: {
            id: input.projectId,
          },
        });

        if (project?.category === ProjectCategory.BINARY_TREE) {
          const argumentId = generateShortUuid();
          args[argumentId] = {
            name: argumentId,
            order: 0,
            type: ArgumentType.BINARY_TREE,
            input: "[]",
          };
        }
      }

      const { caseIndex, caseSlug } = await getCaseIndex(
        input.projectId,
        ctx.db,
      );

      return ctx.db.playgroundTestCase.create({
        data: {
          projectId: ctx.project.id,
          title: input.title || `Case ${caseIndex}`,
          slug: caseSlug,
          order: input.order,
          args,
        },
      });
    }),

  updateCase: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        caseId: z.string(),
        title: z.string().optional(),
        slug: z.string().optional(),
        args: z.record(z.string(), argumentObjectValidator).optional(),
        description: z.string().optional(),
      }),
    )
    .mutation(async ({ input: { caseId, ...data }, ctx }) =>
      ctx.db.playgroundTestCase.update({
        where: { id: caseId, projectId: ctx.project.id },
        data,
      }),
    ),

  deleteCase: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        caseId: z.string(),
      }),
    )
    .mutation(async ({ input: { caseId }, ctx }) =>
      ctx.db.playgroundTestCase.delete({
        where: { id: caseId, projectId: ctx.project.id },
      }),
    ),

  reorderCases: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        caseIds: z.array(z.string()),
      }),
    )
    .mutation(async ({ input, ctx }) =>
      ctx.db.$transaction(
        input.caseIds.map((id, index) =>
          ctx.db.playgroundTestCase.update({
            where: {
              id,
              projectId: ctx.project.id,
            },
            data: {
              order: index + 1,
            },
          }),
        ),
      ),
    ),

  getSolutionBySlug: publicProcedure
    .input(
      z.object({
        projectId: z.string(),
        slug: z.string(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const viewer = ctx.session?.user;
      const problem = await readOnlyProblem(viewer, { id: input.projectId });
      if (!viewer || problem !== undefined) {
        const solution = problem?.solutions.find(
          (item) =>
            item.slug === input.slug && item.projectId === input.projectId,
        );
        if (!problem || !solution) throw new TRPCError({ code: "NOT_FOUND" });
        return {
          ...solution,
          ...getMergedCodeContent(problem.project.category, solution),
        };
      }
      const solution = await ctx.db.playgroundSolution
        .findUniqueOrThrow({
          where: {
            projectId_slug: input,
            ...(viewer.isAdmin
              ? {}
              : {
                  project: { OR: [{ isPublic: true }, { userId: viewer.id }] },
                }),
          },
          include: {
            project: { select: { category: true } },
          },
        })
        .catch((error: unknown) => {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2025"
          ) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: `Solution "${input.slug}" not found.`,
            });
          }
          throw error;
        });
      const { project, ...rest } = solution;
      const mergedCode = getMergedCodeContent(project.category, {
        code: rest.code,
        pythonCode: rest.pythonCode,
      });
      return { ...rest, ...mergedCode };
    }),

  addSolution: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        referenceSolutionSlug: z.string().optional(),
        title: z.string().optional(),
        description: z.string().nullable().optional(),
        timeComplexity: z.string().nullable().optional(),
        spaceComplexity: z.string().nullable().optional(),
        code: z.string().nullable().optional(),
        pythonCode: z.string().nullable().optional(),
        order: z.number().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { referenceSolutionSlug, ...data } = input;
      if (referenceSolutionSlug) {
        const referenceSolution = await ctx.db.playgroundSolution.findUnique({
          where: {
            projectId_slug: {
              projectId: input.projectId,
              slug: referenceSolutionSlug,
            },
          },
        });
        if (referenceSolution) {
          data.code = referenceSolution.code;
          data.description = referenceSolution.description;
          data.timeComplexity = referenceSolution.timeComplexity;
          data.spaceComplexity = referenceSolution.spaceComplexity;
        }
      }

      const { solutionIndex, solutionSlug } = await getSolutionIndex(
        input.projectId,
        ctx.db,
      );

      return ctx.db.playgroundSolution.create({
        data: {
          title: input.title || `Solution ${solutionIndex}`,
          slug: solutionSlug,
          ...data,
          ...getMergedCodeContent(ctx.project.category, data),
        },
      });
    }),

  updateSolution: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        solutionId: z.string(),
        title: z.string().optional(),
        slug: z.string().optional(),
        description: z.string().optional(),
        timeComplexity: z.string().optional(),
        spaceComplexity: z.string().optional(),
        code: z.string().optional(),
        pythonCode: z.string().optional(),
        order: z.number().optional(),
      }),
    )
    .mutation(async ({ input: { solutionId, ...data }, ctx }) =>
      ctx.db.playgroundSolution.update({
        where: {
          id: solutionId,
          projectId: ctx.project.id,
        },
        data,
      }),
    ),

  deleteSolution: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        solutionId: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) =>
      ctx.db.playgroundSolution.delete({
        where: {
          id: input.solutionId,
          projectId: ctx.project.id,
        },
      }),
    ),

  reorderSolutions: projectOwnerProcedure
    .input(
      z.object({
        projectId: z.string(),
        solutionIds: z.array(z.string()),
      }),
    )
    .mutation(async ({ input, ctx }) =>
      ctx.db.$transaction(
        input.solutionIds.map((id, index) =>
          ctx.db.playgroundSolution.update({
            where: {
              id,
              projectId: ctx.project.id,
            },
            data: {
              order: index + 1,
            },
          }),
        ),
      ),
    ),
});
