import { expect, test } from "@playwright/test";

import {
  clickFooterPrivacyPolicyLink,
  dismissCookieBannerIfVisible,
} from "./helpers/dismissCookieBanner";
import {
  collectWebGlContextLostMessages,
  forceLoseActiveLandingWebGLContexts,
  waitForActiveLandingWebGLCanvases,
} from "./helpers/landingWebGLCanvases";
import { clickAppBarHomeLink } from "./helpers/playgroundMonacoEditor";

test.describe("home landing WebGL canvases", () => {
  test.describe.configure({ mode: "serial" });

  test("keep active WebGL contexts after client navigation away and back", async ({
    page,
  }) => {
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
    await waitForActiveLandingWebGLCanvases(page);

    await clickFooterPrivacyPolicyLink(page);
    await page.waitForURL((url) => url.pathname === "/privacy");
    await page
      .getByTestId("app-bar-home-link")
      .locator("visible=true")
      .first()
      .waitFor({ state: "visible", timeout: 30_000 });

    const contextLostAfterReturn = collectWebGlContextLostMessages(page);

    await clickAppBarHomeLink(page);
    await page.waitForURL((url) => url.pathname === "/");

    const activeCanvases = await waitForActiveLandingWebGLCanvases(page);
    expect(activeCanvases.length).toBe(1);
    expect(contextLostAfterReturn).toEqual([]);
  });

  test("remounts landing canvases after forced WEBGL_lose_context", async ({
    page,
  }) => {
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
    await waitForActiveLandingWebGLCanvases(page, 1, 30_000);

    const advance = page.getByRole("button", { name: "Step forward" });
    await page
      .getByRole("button", { name: "Invert tree", exact: true })
      .click();
    await waitForActiveLandingWebGLCanvases(page);
    await advance.click();
    const link = page.getByTestId("cta-to-playground");
    await expect(link).toHaveAttribute("href", /demo=tree-v1&step=1$/);
    const lostCount = await forceLoseActiveLandingWebGLContexts(page);
    expect(lostCount).toBe(1);

    const recovered = await waitForActiveLandingWebGLCanvases(page, 1, 30_000);
    expect(recovered.length).toBe(1);

    // Repeated context loss should fall back in place, keeping the same trace.
    expect(await forceLoseActiveLandingWebGLContexts(page)).toBe(1);
    await expect(page.locator('canvas[data-renderer="canvas"]')).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(link).toHaveAttribute("href", /demo=tree-v1&step=1$/);
    await advance.click();
    await expect(link).toHaveAttribute("href", /demo=tree-v1&step=2$/);
  });
});
