import { expect, type Page } from "@playwright/test";

/** Verify the actual document and HTTP redirects without downloading the app
 * for each metadata assertion. Development can require client rendering.
 * Playground, profile and instant-navigation tests still hydrate normally.
 */
export async function openMetadataDocument(page: Page, path: string) {
  if (process.env.PLAYWRIGHT_EXPECT_MATCHED_PATH === "true") {
    await page.route("**/*", (route) =>
      route.request().isNavigationRequest() ? route.continue() : route.abort(),
    );
  }
  const response = await page.goto(path);
  expect(response?.ok()).toBe(true);
}
