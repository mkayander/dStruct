import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("shares a filtered project browser URL and closes the restored drawer", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/playground/invert-binary-tree/case-1/solution-1");
  await dismissCookieBannerIfVisible(page);

  await page
    .getByTestId("app-bar")
    .getByRole("button", { name: "Project Browser" })
    .click();
  const search = page.getByRole("textbox", {
    name: /Search projects by title/i,
  });
  await expect(search).toBeVisible();
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("view") === "browse",
  );
  await search.fill("binary tree");
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("search") === "binary tree",
  );

  const filters = page.getByRole("button", { name: "Advanced filters" });
  await filters.click();
  const easy = page.getByRole("button", { name: "Filter by Easy difficulty" });
  await easy.click();
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("difficulties") === "EASY",
  );

  const copied = page.url();
  await page.reload();
  await expect(page).toHaveURL(copied);
  await expect(search).toHaveValue("binary tree");
  await filters.click();
  await expect(easy).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("checkbox", { name: "Show only my projects" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close filters" }).click();
  await page.getByRole("button", { name: "Close project browser" }).click();
  await expect(search).toBeHidden();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get("view") !== "browse" &&
      url.searchParams.get("search") === "binary tree",
  );
});

test("mobile search distinguishes the two list exercises and opens the partial reversal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/playground/practice-v1-invert-binary-tree/case-1/solution-1?view=browse",
  );
  await dismissCookieBannerIfVisible(page);
  const search = page.getByRole("textbox", {
    name: /Search projects by title/i,
  });
  await search.fill("reverse linked");
  const full = page.getByRole("button", {
    name: /^Reverse Linked List\s*3 cases/i,
  });
  const partial = page.getByRole("button", {
    name: /^Reverse Linked List II\s*3 cases/i,
  });
  await expect(full).toBeVisible();
  await expect(partial).toBeVisible();
  await partial.click();
  await expect(page).toHaveURL(/practice-v1-reverse-linked-list-ii/);
});
