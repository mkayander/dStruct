import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test("the HTML contains localized headings and questions before hydration", async ({
  request,
  page,
}) => {
  for (const [path, title, question] of [
    [
      "/",
      "Your code, frame by frame.",
      "Why is there no visualization after I run?",
    ],
    [
      "/es",
      "Tu código, fotograma a fotograma.",
      "¿Por qué no hay visualización después de ejecutar?",
    ],
  ] as const) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const content = await page.evaluate((markup) => {
      const doc = new DOMParser().parseFromString(markup, "text/html");
      return {
        title: doc.querySelector("h1")?.textContent,
        heading: doc.querySelector("#landing-capabilities-heading")
          ?.textContent,
        question: doc.querySelector("#faq summary")?.textContent,
      };
    }, html);
    expect(content.title).toBe(title);
    expect(content.heading).toBeTruthy();
    expect(content.question).toContain(question);
  }
});

test("curated gallery screenshots and deep links work on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects");
  await dismissCookieBannerIfVisible(page);
  await expect(
    page.getByRole("heading", { name: "Algorithm gallery", level: 1 }),
  ).toBeVisible();
  const screenshots = page.locator(
    'a[href*="/playground/"] img[src^="/static/projects/"]',
  );
  expect(await screenshots.count()).toBeGreaterThan(0);
  for (const shot of await screenshots.all()) {
    await shot.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        shot.evaluate((element) => (element as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
  }
  await expect(
    page.getByRole("link", { name: /Binary tree/i }),
  ).toHaveAttribute(
    "href",
    "/playground/practice-v1-invert-binary-tree/case-1/solution-1?view=code",
  );
  await expect(
    page.getByRole("link", { name: "Browse Projects", exact: true }),
  ).toHaveAttribute("href", "/playground?view=browse");
});
