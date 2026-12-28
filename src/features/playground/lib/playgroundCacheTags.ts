export const PUBLIC_PROJECTS_BRIEF_CACHE_TAG =
  "playground-public-projects-brief";

// The same tag covers every slug a project has used, even across renames.
export const publicProjectDetailsTag = (projectId: string) =>
  `playground-public-details:${projectId}`;
