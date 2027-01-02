import { expect, test } from "@playwright/test";

import fixtures from "../docs/promotion-fixtures.json" with { type: "json" };
import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";
import { waitForPlaygroundMonacoEditor } from "./helpers/playgroundMonacoEditor";
import { servePython } from "./helpers/servePython";

function normalize(display: string, slug: string) {
  if (slug.includes("reverse-linked-list")) {
    return display
      .replace(/^\[|\]$/g, "")
      .split(" -> ")
      .map((value) => JSON.parse(value));
  }
  if (slug.startsWith("studio-graph-") || slug === "studio-prefix-v1")
    return display.replace(/^'(.*)'$/, "$1");
  return JSON.parse(
    display
      .replace(/^Binary Tree /, "")
      .replace(/^True$/, "true")
      .replace(/^False$/, "false"),
  );
}

// Keep the full publication gate separate from routine preview smoke coverage.
if (process.env.PLAYWRIGHT_PROMOTION_MATRIX === "true") {
  for (const fixture of fixtures) {
    for (const language of ["javascript", "python"] as const) {
      const { slug, case: caseName, expected } = fixture;
      test(slug + " " + caseName + " " + language, async ({ page }) => {
        if (language === "python") await servePython(page);
        await page.goto(
          "/playground/" +
            slug +
            "/" +
            caseName +
            "/solution-1?view=code&language=" +
            language,
        );
        await dismissCookieBannerIfVisible(page);
        await waitForPlaygroundMonacoEditor(page);
        await expect(
          page.getByRole("combobox", { name: "Language" }),
        ).toHaveValue(language);
        await page.getByRole("button", { name: "Run", exact: true }).click();
        const panel = page.getByRole("tabpanel", { name: "Output" });
        const lesson = slug === "studio-skip-root-v1";
        await expect(
          panel.getByText(
            lesson ? "Differs on this case" : "Matches this case",
            { exact: true },
          ),
        ).toBeVisible({ timeout: 25000 });
        const display = await panel.locator("pre").last().innerText();
        expect(normalize(display, slug)).toEqual(expected);
        const slider = page.getByRole("slider", {
          name: "Operation",
          exact: true,
        });
        await expect(slider).toBeVisible();
        const maximum = await slider.getAttribute("max");
        expect(Number(maximum)).toBeGreaterThan(0);
        await slider.press("End");
        await expect(slider).toHaveValue(maximum!);
        await slider.press("Home");
        await expect(slider).toHaveValue("0");
      });
    }
  }
}
