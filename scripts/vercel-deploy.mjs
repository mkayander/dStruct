import { appendFileSync } from "node:fs";

import { activePreview, affects, budget, day } from "./deployment-policy.mjs";

const team = "team_yQFRAizbfmGGw4Xy1SUEeQq5";
const projects = [
  {
    name: "dstruct",
    id: "prj_eOtwhMDxUG3xyZTVme2GruV2dTPN",
    token: process.env.APP_TOKEN,
  },
  {
    name: "dstruct-runner",
    id: "prj_0mpfbHb7KWzxQK2Hk5Bl2LdJ4ayB",
    token: process.env.RUNNER_TOKEN,
  },
];
async function request(url, token, body) {
  if (!token) throw new Error("Missing deployment credential");
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw new Error(
      new URL(url).hostname +
        " " +
        response.status +
        " " +
        ((await response.json()).error?.code ?? "request failed"),
    );
  return response.json();
}
const github = (path) =>
  request(
    "https://api.github.com/repos/mkayander/dStruct/" + path,
    process.env.GH_TOKEN,
  );
function vercel(project, path, body) {
  const url = new URL("https://api.vercel.com/" + path);
  url.searchParams.set("teamId", team);
  return request(url, project.token, body);
}
async function history(project) {
  const rows = [];
  const since = Date.now() - day;
  let until = Date.now();
  while (until > since) {
    const page = await vercel(
      project,
      "v6/deployments?limit=100&projectId=" +
        project.id +
        "&since=" +
        since +
        "&until=" +
        until,
    );
    if (!Array.isArray(page.deployments) || !page.pagination)
      throw new Error("Missing usage");
    rows.push(...page.deployments);
    if (!page.pagination.next) break;
    if (page.pagination.next >= until) throw new Error("Invalid cursor");
    until = page.pagination.next;
  }
  return rows;
}

const recent = (await Promise.all(projects.map(history))).flat();
function report() {
  const { used, remaining, alert } = budget(recent);
  const message =
    "dStruct app and runner in the last 24 hours — " +
    used +
    " deployments, " +
    remaining +
    " of 100 slots remaining before other team usage.";
  console.log((alert ? "::warning::" : "") + message);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + "\n");
}
report();
if (process.env.PAUSED === "true") {
  console.log("Deployment maintenance pause");
  process.exit(0);
}

async function deploy(project, sha, ref, production) {
  const meter = budget(recent);
  if (!meter.remaining || (!production && meter.alert)) return;
  if (
    recent.some(
      (row) =>
        row.projectId === project.id &&
        row.meta?.githubCommitSha === sha &&
        (row.target === "production") === production,
    )
  )
    return;
  if ((await github("branches/" + encodeURIComponent(ref))).commit.sha !== sha)
    return;
  const created = await vercel(project, "v13/deployments", {
    name: project.name,
    project: project.id,
    ...(production ? { target: "production" } : {}),
    gitSource: { type: "github", repoId: 502182075, ref, sha },
  });
  if (!created.id) throw new Error("Deployment creation failed");
  recent.push({ uid: created.id, created: Date.now() });
  console.log(project.name, sha, created.id);
  report();
}

const main = await github("commits/main");
for (const project of projects) {
  const current = (await vercel(project, "v9/projects/" + project.id)).targets
    .production.meta.githubCommitSha;
  if (!current) throw new Error("Unknown production commit");
  if (current === main.sha) continue;
  const diff = await github("compare/" + current + "..." + main.sha);
  if (diff.status !== "ahead")
    throw new Error("Review production ancestry before deployment");
  const paths = diff.files.flatMap((file) =>
    [file.filename, file.previous_filename].filter(Boolean),
  );
  // Compare across skipped releases too. A version bump must not rebuild the runner.
  let releaseOnly = false;
  if (paths.includes("package.json")) {
    const manifest = async (ref) => {
      const file = await github("contents/package.json?ref=" + ref);
      const json = JSON.parse(Buffer.from(file.content, "base64").toString());
      delete json.version;
      return JSON.stringify(json);
    };
    releaseOnly = (await manifest(current)) === (await manifest(main.sha));
  }
  if (diff.files.length >= 300 || affects(project.name, paths, releaseOnly))
    await deploy(project, main.sha, "main", true);
}

if (!budget(recent).alert) {
  const pulls = await github(
    "pulls?state=open&base=main&sort=updated&direction=desc&per_page=100",
  );
  for (const pull of pulls) {
    if (!activePreview(pull) || budget(recent).alert) continue;
    const files = await github("pulls/" + pull.number + "/files?per_page=100");
    if (
      files.length === 100 ||
      affects(
        "dstruct",
        files.flatMap((file) =>
          [file.filename, file.previous_filename].filter(Boolean),
        ),
      )
    )
      await deploy(projects[0], pull.head.sha, pull.head.ref, false);
  }
}
