import { instant } from "@next/playwright";
import { expect, test } from "@playwright/test";

import {
  clickFooterPrivacyPolicyLink,
  dismissCookieBannerIfVisible,
} from "./helpers/dismissCookieBanner";
import { waitForActiveLandingWebGLCanvases } from "./helpers/landingWebGLCanvases";
import { clickAppBarHomeLink } from "./helpers/playgroundMonacoEditor";
import { APP_BAR_NAV_DAILY_TEST_ID } from "./helpers/ssrHeaderNav";

/**
 * L5: marketing pages use `instant = true`; client navigations between them are validated.
 * Serial mode avoids `next-instant-navigation-testing` cookie races on localhost.
 */
test.describe("instant marketing navigations (L5)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
  });

  test("privacy is instant on client navigation from home", async ({
    page,
  }) => {
    await instant(page, async () => {
      await clickFooterPrivacyPolicyLink(page);
      await page.waitForURL((url) => url.pathname === "/privacy");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Privacy Policy",
      );
    });
  });

  test("daily shell is instant on client navigation from home", async ({
    page,
  }) => {
    await instant(page, async () => {
      await page.getByTestId(APP_BAR_NAV_DAILY_TEST_ID).click();
      await page.waitForURL((url) => url.pathname === "/daily");
      await expect(
        page.getByRole("heading", {
          level: 4,
          name: "Not sure what to solve?",
          exact: true,
        }),
      ).toBeVisible();
    });
  });

  test("home hero is instant on client navigation from privacy", async ({
    page,
  }) => {
    await page.goto("/privacy");
    await dismissCookieBannerIfVisible(page);

    await instant(page, async () => {
      await clickAppBarHomeLink(page);
      await page.waitForURL((url) => url.pathname === "/");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "Your code, frame by frame.",
      );
    });
    await waitForActiveLandingWebGLCanvases(page);
  });
});
