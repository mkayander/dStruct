import { expect, test } from "@playwright/test";

const runner = "http://127.0.0.1:4174";

test("the execution host is static, credential-free and separates bootstrap and worker policies", async ({
  request,
}) => {
  const frame = await request.get(runner);
  expect(frame.status()).toBe(200);
  expect(frame.headers()["set-cookie"]).toBeUndefined();
  expect(frame.headers()["referrer-policy"]).toBe("no-referrer");
  const framePolicy = frame.headers()["content-security-policy"]?.split(/;\s*/);
  expect(framePolicy).toContain("frame-ancestors http://localhost:3113");
  expect(framePolicy).toContain("connect-src 'self'");
  for (const name of ["javascript", "python"]) {
    const worker = await request.get(runner + "/" + name + ".js");
    expect(worker.status()).toBe(200);
    const policy = worker.headers()["content-security-policy"]?.split(/;\s*/);
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("worker-src 'none'");
    if (name === "javascript")
      expect(policy).toContain("script-src 'wasm-unsafe-eval'");
  }
  for (const response of [
    await request.get(runner, { headers: { Cookie: "fixture=1" } }),
    await request.get(runner, { headers: { Authorization: "Bearer fixture" } }),
    await request.post(runner),
    await request.get(runner + "/unlisted"),
  ])
    expect(response.status()).toBe(403);
});
