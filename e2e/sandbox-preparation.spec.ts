import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

const runner = "http://127.0.0.1:4174";

test("a Python choice prepares one blank interpreter and Run claims it during startup", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const frame = page.locator('iframe[title="Isolated execution"]');
  const output = page.locator("main output");
  const source = page.getByLabel("Source code", { exact: true });
  const advanced = page.getByText("Inputs, limits and runtime", {
    exact: true,
  });
  const input = page.getByLabel(/Arguments · JSON/);
  let starts = 0;
  page.on("request", (request) => {
    if (request.url() === runner + "/") starts++;
  });
  await page.addInitScript(() => {
    if (location.origin === "http://localhost:3113")
      localStorage.setItem("dstruct:studio-language", "python");
  });
  await page.goto("http://localhost:3113/playground?view=sandbox", {
    waitUntil: "domcontentloaded",
  });
  await dismissCookieBannerIfVisible(page);
  await expect(button("Python")).toHaveAttribute("aria-pressed", "true");
  await button("Plain text").click();
  await advanced.click();
  await source.fill("def total(value):\n    return value");
  await input.fill("[3]");
  await expect(frame).toHaveCount(0);
  expect(starts).toBe(0);

  // Hold one static dependency, so even a fast browser must exercise Run
  // before the handshake. No job should be sent while the user is editing.
  const gate = Promise.withResolvers<void>();
  const dependency = runner + "/**/pyodide-lock.json";
  await page.route(
    dependency,
    async (route) => {
      await gate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    const loading = page.waitForRequest(dependency, { timeout: 15000 });
    await button("Python").click();
    await loading;
    await expect(frame).toHaveCount(1);
    await button("Python").click();
    await source.fill("def total(value):\n    return value * 7");
    await input.fill('{"value":6}');
    await expect(output).toBeEmpty();
    await expect(page.getByText("Preparing…", { exact: true })).toBeVisible();
    await button("Run").click();
    await expect(output).toHaveText("Running…");
    await expect(frame).toHaveCount(1);
  } finally {
    gate.resolve();
  }
  await expect(output).toHaveText("Result · 42", { timeout: 35000 });
  await expect(frame).toHaveCount(0);
  expect(starts).toBe(1);

  await button("Python").click();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  await expect(output).toHaveText("Result · 42");
  await button("JavaScript").click();
  await expect(frame).toHaveCount(0);
  await button("Python").click();
  await expect(frame).toHaveCount(1);
  await button("Stop").click();
  await expect(frame).toHaveCount(0);
  await expect(source).toHaveValue("def total(value):\n    return value * 7");
  await expect(output).toBeEmpty();
});

test("Python rejects growth past the linear memory limit and retries in a fresh frame", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const frame = page.locator('iframe[title="Isolated execution"]');
  const output = page.locator("main output");
  const source = page.getByLabel("Source code", { exact: true });
  const input = page.getByLabel(/Arguments .*JSON/);
  let starts = 0;
  page.on("request", (request) => {
    if (request.url() === runner + "/") starts++;
  });
  await page.goto("http://localhost:3113/playground?view=sandbox", {
    waitUntil: "domcontentloaded",
  });
  await dismissCookieBannerIfVisible(page);
  await button("Python").click();
  await button("Plain text").click();
  const draft =
    "def allocate(size):\n    return len(bytearray(size * 1024 * 1024))";
  await source.fill(draft);
  await input.fill("[129]");
  await button("Run").click();
  await expect(output).toContainText("MemoryError", { timeout: 35000 });
  await expect(frame).toHaveCount(0);
  await expect(source).toHaveValue(draft);
  await input.fill("[2]");
  await button("Run").click();
  await expect(output).toContainText("2097152", { timeout: 35000 });
  await expect(frame).toHaveCount(0);
  expect(starts).toBe(2);
});
