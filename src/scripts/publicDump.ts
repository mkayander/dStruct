import { z } from "zod";

const id = z.string().min(1);
const children = z.record(z.string(), z.object({ id, projectId: id }));
const publicDump = z.strictObject({
  projects: z.record(z.string(), z.object({ id, isPublic: z.literal(true) })),
  testCases: children,
  solutions: children,
});

export function assertPublicDump(data: unknown): void {
  const parsed = publicDump.safeParse(data);
  if (!parsed.success) {
    throw new Error("Refusing malformed or non-public playground dump");
  }
  const { projects, testCases, solutions } = parsed.data;
  for (const [key, project] of Object.entries(projects)) {
    if (key !== project.id) throw new Error("Mismatched public project ID");
  }
  for (const group of [testCases, solutions]) {
    for (const [key, child] of Object.entries(group)) {
      if (key !== child.id || !Object.hasOwn(projects, child.projectId)) {
        throw new Error("Invalid child or missing public project");
      }
    }
  }
}
