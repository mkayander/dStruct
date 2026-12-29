import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

for (const language of ["JavaScript", "Python"]) {
  test(
    language +
      " cancels and immediately retries ten times without stale playback",
    async ({ page }) => {
      test.setTimeout(59_000);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const input = page.getByLabel(/Arguments · JSON/);
      const which = page.getByLabel("Input case", { exact: true });
      const frame = page.locator('iframe[title="Isolated execution"]');
      const replay = page.getByRole("region", { name: "Replay" });
      const slider = page.getByRole("slider", { name: "Step" });
      await page.goto("http://localhost:3113/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      await button(language).click();
      await button("Plain text").click();
      await page.getByLabel("Source code", { exact: true }).fill(
        language === "JavaScript"
          ? `function retry(value) {
  if (value < 0) {
    console.log("obsolete")
    let stale = 0
    while (true) stale++
  }
  const fresh = value + 100
  return fresh
}`
          : `def retry(value):
    if value < 0:
        print("obsolete")
        stale = 0
        while True: stale += 1
    fresh = value + 100
    return fresh`,
      );
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      // Exercise cancellation before the handshake on attempt one as well.
      // A VM prepared by explicit language selection could already be ready.
      if (language === "Python") {
        await button("Stop").click();
        await expect(frame).toHaveCount(0);
      }
      await input.fill("[-1]");
      await button("Duplicate case").click();

      for (let i = 0; i < 10; i++) {
        await input.fill(JSON.stringify([i]));
        await which.selectOption("0");
        const startup = i % 2 === 0;
        if (!startup) {
          await button("Run").click();
          await expect(replay).toContainText("obsolete");
          await expect(slider).toBeEnabled();
        }

        // Deliver real control clicks in one browser task. Microtasks commit
        // React's discrete updates before a ready or cancel reply can arrive.
        const overlapping = await which.evaluate(async (select, prepare) => {
          const root = select.closest("main")!;
          const action = root.querySelector<HTMLButtonElement>(
            "button[data-primary]",
          )!;
          if (!(select instanceof HTMLSelectElement))
            throw Error("Missing cases");
          if (prepare) {
            const warm = Array.from(root.querySelectorAll("button")).find(
              (item) => item.textContent === "Prepare next run",
            );
            if (!warm) throw Error("Missing preparation control");
            warm.click();
            await Promise.resolve();
            action.click();
            await Promise.resolve();
          }
          if (action.textContent?.trim() !== "Stop")
            throw Error("Run was not active");
          action.click();
          await Promise.resolve();
          if (root.querySelector("output")?.textContent !== "Stopped")
            throw Error("Stop was not acknowledged");
          select.value = "1";
          select.dispatchEvent(new Event("change", { bubbles: true }));
          await Promise.resolve();
          action.click();
          await Promise.resolve();
          return document.querySelectorAll('iframe[title="Isolated execution"]')
            .length;
        }, startup);
        // An unclaimed startup closes synchronously. A running frame stays
        // attached briefly to acknowledge termination alongside the new frame.
        expect(overlapping).toBe(startup ? 1 : 2);
        await expect(page.locator("output")).toHaveText(
          "Result · " + (100 + i),
        );
        await expect(frame).toHaveCount(0);
        await expect(slider).toBeEnabled();
        await slider.press("End");
        await expect(replay).toContainText("retry · return");
        await expect(button("Pin fresh")).toContainText(String(100 + i));
        await expect(replay).not.toContainText(/obsolete|stale/);
      }
    },
  );
}
