import { afterEach, expect, it, vi } from "vitest";

import { GET } from "#/app/api/sandbox/availability/route";

import { playgroundSandbox, sandboxRelease } from "../release";

const host = "dstruct.pro";
const request = new Request("https://dstruct.pro/api/sandbox/availability", {
  headers: { host },
});
afterEach(() => vi.unstubAllEnvs());

it("requires production, an exact host, global opt-in and separate language approvals", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("DSTRUCT_SANDBOX", "enabled");
  vi.stubEnv("DSTRUCT_GUEST_JAVASCRIPT", "");
  vi.stubEnv("DSTRUCT_GUEST_PYTHON", "");
  vi.stubEnv("DSTRUCT_SANDBOX_TRACE", "");
  vi.stubEnv("DSTRUCT_SANDBOX_3D", "");
  expect(GET(request).status).toBe(404);
  vi.stubEnv("DSTRUCT_GUEST_JAVASCRIPT", "enabled");
  for (const other of [
    null,
    "localhost:3113",
    "www.dstruct.pro",
    "dstruct.pro.example.org",
  ])
    expect(sandboxRelease(other).languages).toEqual([]);
  const response = GET(request);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toEqual({
    version: 3,
    languages: ["javascript"],
    graphics: false,
    tracing: false,
  });
  vi.stubEnv("DSTRUCT_GUEST_PYTHON", "enabled");
  vi.stubEnv("DSTRUCT_GUEST_JAVASCRIPT", "");
  expect(sandboxRelease(host).languages).toEqual(["python"]);
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(GET(request).status).toBe(404);
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("DSTRUCT_SANDBOX", "");
  expect(GET(request).status).toBe(404);
});

it("offers the local Home and Playground entry only on the approved parent", () => {
  vi.stubEnv("DSTRUCT_LOCAL_RUNNER", "1");
  vi.stubEnv("DSTRUCT_SANDBOX", "");
  expect(playgroundSandbox("localhost:3113").available).toBe(true);
  for (const other of [null, "127.0.0.1:3113", "localhost:4174", host])
    expect(playgroundSandbox(other).available).toBe(false);
});

it("delegates only eligible production documents to the exact runner", async () => {
  const { NextRequest } = await import("next/server");
  const { proxy } = await import("../../../proxy");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("DSTRUCT_SANDBOX", "enabled");
  vi.stubEnv("DSTRUCT_GUEST_JAVASCRIPT", "");
  vi.stubEnv("DSTRUCT_GUEST_PYTHON", "");
  const inspect = async (path: string, domain = host) => {
    const response = await proxy(
      new NextRequest("https://" + domain + path, {
        headers: { host: domain },
      }),
    );
    return response.headers.get("permissions-policy");
  };
  expect(await inspect("/playground?view=sandbox")).toBeNull();
  vi.stubEnv("DSTRUCT_GUEST_JAVASCRIPT", "enabled");
  for (const path of [
    "/sandbox",
    "/playground?view=sandbox",
    "/de/playground?view=sandbox",
    "/playground?view=pip",
  ])
    expect(await inspect(path)).toBe(
      'cross-origin-isolated=(self "https://dstruct-runner.vercel.app")',
    );
  for (const path of [
    "/",
    "/playground",
    "/playground?view=sandbox&view=pip",
    "/playground/example?view=sandbox",
    "/playground?view=code",
  ])
    expect(await inspect(path)).toBeNull();
  expect(
    await inspect("/playground?view=sandbox", "dstruct.pro.example.org"),
  ).toBeNull();
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(await inspect("/playground?view=sandbox")).toBeNull();
});
