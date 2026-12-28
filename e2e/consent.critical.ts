import { expect, test } from "@playwright/test";

test("both telemetry clients respect denial, redact private routes and stop on withdrawal", async ({
  page,
}) => {
  const requests: string[] = [];
  // Keep the real integrations and callbacks. Never send test events to Vercel.
  await page.route(/\/_vercel\/(insights|speed-insights)\//, (route) => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({
      contentType: "text/javascript",
      body: "/* inert */",
    });
  });
  await page.addInitScript(() => {
    type Payload = { url: string; route?: string };
    type Filter = (input: Payload) => Payload | null;
    const filters = new Map<string, Filter>();
    for (const key of ["va", "si"]) {
      Reflect.set(window, key, (action: string, callback: Filter) => {
        if (action === "beforeSend") filters.set(key, callback);
      });
    }
    Reflect.set(window, "checkFilters", () =>
      Array.from(filters.values(), (filter) => [
        filter({ url: location.origin + "/profile/private" }),
        filter({
          url: location.origin + "/playground/private?code=secret#draft",
          route: "/playground/private",
        }),
      ]),
    );
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const filtered = () =>
    page.evaluate(() => Reflect.get(window, "checkFilters")());
  await page.goto("/");
  await button("Reject non-essential").click();
  await button("Cookie settings").click();
  await expect(button("Accept all")).toBeVisible();
  expect(requests).toEqual([]);
  expect(await filtered()).toEqual([]);
  await button("Accept all").click();
  const url = new URL("/playground", page.url()).href;
  const redacted = [null, { url, route: "/playground" }];
  await expect.poll(filtered).toEqual([redacted, redacted]);
  await expect
    .poll(() => [...requests].sort())
    .toEqual([
      "/_vercel/insights/script.js",
      "/_vercel/speed-insights/script.js",
    ]);
  await button("Cookie settings").click();
  await button("Reject non-essential").click();
  // Already loaded scripts can keep a reference to the original callback.
  await expect.poll(filtered).toEqual([
    [null, null],
    [null, null],
  ]);
  await page.reload();
  await button("Cookie settings").click();
  await expect(button("Accept all")).toBeVisible();
  expect(await filtered()).toEqual([]);
  expect(requests).toHaveLength(2);
});
