import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("guest menu defers session, restores focus and keeps consent accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sessions: string[] = [];
  await page.route("**/api/auth/session*", async (route) => {
    sessions.push(route.request().url());
    await route.fulfill({ json: {} });
  });
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  expect(sessions).toHaveLength(0);
  const menu = page.getByRole("button", { name: "Open options" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Main Menu" });
  await expect(dialog.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(dialog.getByText("Logout")).toHaveCount(0);
  expect(sessions).toHaveLength(1);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(
    page.getByRole("heading", { name: "Cookie settings" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /reject non-essential/i }).click();
  await menu.click();
  await dialog.getByLabel("Language").selectOption("de");
  await expect(page).toHaveURL(/\/de$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await expect(
    page.getByRole("dialog").getByTestId("app-bar-nav-daily"),
  ).toHaveAttribute("href", "/de/daily");
});
test("menu reads an authenticated profile on demand", async ({ page }) => {
  await page.route("**/api/auth/session*", (route) =>
    route.fulfill({
      json: { user: { id: "fixture-user" }, expires: "2099-01-01" },
    }),
  );
  await page.goto("/");
  await dismissCookieBannerIfVisible(page);
  await page.getByRole("button", { name: "Open options" }).click();
  await expect(page.getByRole("link", { name: "Profile" })).toHaveAttribute(
    "href",
    "/profile/fixture-user",
  );
  await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
});
test.describe("server-rendered Home", () => {
  test.use({ javaScriptEnabled: false });
  test("offers real examples without hydration", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Edit this example/ }).first(),
    ).toHaveAttribute("href", /playground/);
    await expect(
      page.getByRole("button", { name: "Cookie settings" }),
    ).toBeDisabled();
    await expect(page.locator("footer a")).toHaveAttribute("href", "/privacy");
  });
});
