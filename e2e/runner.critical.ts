import { expect, test } from "@playwright/test";

const runner = "http://127.0.0.1:4174";

test("the execution host is static, credential-free and separates bootstrap and worker policies", async ({
  request,
}) => {
  const frame = await request.get(runner);
  expect(frame.status()).toBe(200);
  expect(frame.headers()["set-cookie"]).toBeUndefined();
  expect(frame.headers()["referrer-policy"]).toBe("no-referrer");
  expect(frame.headers()["cache-control"]).toBe("no-store");
  expect(frame.headers()["cross-origin-embedder-policy"]).toBe("require-corp");
  const asset = await request.get(runner + "/0.29.4/pyodide-lock.json");
  expect(asset.headers()["cache-control"]).toContain("immutable");
  expect(asset.headers()["cross-origin-resource-policy"]).toBe("same-origin");
  expect(frame.headers()["cross-origin-resource-policy"]).toBe("same-origin");
  const embedded = await request.get(runner, {
    headers: { "Sec-Fetch-Dest": "iframe" },
  });
  expect(embedded.headers()["cross-origin-resource-policy"]).toBe(
    "cross-origin",
  );
  expect(embedded.headers()["access-control-allow-origin"]).toBeUndefined();
  expect(embedded.headers()["content-security-policy"]).toBe(
    frame.headers()["content-security-policy"],
  );
  const framePolicy = frame.headers()["content-security-policy"]?.split(/;\s*/);
  expect(framePolicy).toContain("frame-ancestors http://localhost:3113");
  expect(framePolicy).toContain("connect-src 'self'");
  for (const name of ["javascript", "python"]) {
    const worker = await request.get(runner + "/" + name + ".js");
    expect(worker.status()).toBe(200);
    expect(worker.headers()["cache-control"]).toBe("no-store");
    expect(worker.headers()["cross-origin-embedder-policy"]).toBe(
      "require-corp",
    );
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

test("rejects a stale worker before transferring source and recovers without reload", async ({
  page,
}) => {
  const reports: string[] = [];
  page.on("console", (message) => {
    if (message.text() === "unexpected-second-message")
      reports.push(message.text());
  });
  await page.route(
    runner + "/javascript.js",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'onmessage=()=>{postMessage({type:"initialized",version:2,language:"javascript"});onmessage=()=>console.error("unexpected-second-message")}',
      }),
    { times: 1 },
  );
  await page.goto("http://localhost:3113/sandbox-local", {
    waitUntil: "domcontentloaded",
  });
  const reject = page.getByRole("button", { name: /reject non-essential/i });
  await page.addLocatorHandler(reject, () => reject.click());
  const run = page.getByRole("button", { name: "Run", exact: true });
  await page.getByLabel("Source code").fill("function sort(){return 31415}");
  await run.click();
  await expect(page.locator("output")).toContainText("Runtime unavailable");
  await expect(page.locator('iframe[title="Isolated execution"]')).toHaveCount(
    0,
  );
  expect(reports).toEqual([]);
  await run.click();
  await expect(page.locator("output")).toHaveText("Result · 31415", {
    timeout: 15000,
  });
});
