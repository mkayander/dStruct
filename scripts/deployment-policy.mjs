export const day = 86_400_000;
export const previewLimit = 70;
export const dailyLimit = 100;

export function budget(deployments, now = Date.now()) {
  const recent = new Set();
  for (const deployment of deployments) {
    if (!deployment.uid || !Number.isFinite(deployment.created))
      throw new Error("Invalid Vercel deployment record");
    if (deployment.created > now - day) recent.add(deployment.uid);
  }
  const used = recent.size;
  return {
    used,
    alert: used >= previewLimit,
    remaining: Math.max(0, dailyLimit - used),
  };
}

export function activePreview(pull, now = Date.now()) {
  return (
    pull.state === "open" &&
    !pull.draft &&
    pull.base.ref === "main" &&
    pull.head.repo?.id === 502182075 &&
    pull.head.ref !== "main" &&
    Date.parse(pull.updated_at) > now - day
  );
}

export function affects(project, files, releaseOnly = false) {
  return files.some((path) => {
    if (/^(docs|vibe-docs)\//.test(path) || /^[^/]+\.md$/i.test(path))
      return false;
    if (releaseOnly && path === "package.json") return false;
    if (project === "dstruct-runner")
      return /^(scripts\/runner\/|src\/features\/sandbox\/protocol\.ts$|pnpm-lock\.yaml$|package\.json$)/.test(
        path,
      );
    return true;
  });
}
