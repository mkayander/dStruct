// Start the two loopback origins described in scripts/runner/README.md.
// pnpm exec playwright test -c e2e/guest-readiness.config.ts [-g JavaScript|Python]
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { pairs } from "./guest-readiness.cases";
import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

const app = "http://localhost:3113";
const runner = "http://127.0.0.1:4174";

function preview(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(preview).join(", ") + "]";
  if (value !== null && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .map(([key, child]) => key + " = " + preview(child))
        .join(", ") +
      "}"
    );
  return String(value);
}

async function findWrite(
  page: Page,
  target: { line: number; binding: string; value: number; statement: string },
) {
  const slider = page.getByRole("slider", { name: "Step" });
  return slider.evaluate(async (element, expected) => {
    const input = element as HTMLInputElement;
    const steps = Number(input.max) + 1;
    const paint = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const replay = document.querySelector('[aria-label="Replay"]')!;
    async function seek(index: number) {
      input.value = String(index);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await paint();
      const more = Array.from(
        replay.querySelectorAll<HTMLButtonElement>(
          'button[aria-expanded="false"]',
        ),
      ).find((button) => button.textContent?.startsWith("All variables"));
      if (more) {
        more.click();
        await paint();
      }
    }
    function snapshot() {
      const current = replay.querySelector<HTMLElement>("[data-source-line]");
      const chip = Array.from(
        replay.querySelectorAll<HTMLButtonElement>(
          'button[data-updated="true"]',
        ),
      ).find(
        (item) =>
          item.querySelector("b")?.textContent === expected.binding &&
          item.getClientRects().length > 0,
      );
      const displayed = chip?.querySelector("samp")?.textContent;
      const matches =
        Number(current?.dataset.sourceLine) === expected.line &&
        current?.textContent?.endsWith(expected.statement) &&
        (displayed === "+ " + expected.value ||
          displayed?.endsWith(" → " + expected.value));
      return matches ? chip?.title : undefined;
    }
    let partial = false;
    for (let index = 0; index < steps; index++) {
      await seek(index);
      partial ||=
        replay.textContent?.includes("Incomplete recording.") ?? false;
      const title = snapshot();
      if (!title) continue;
      const other = index === 0 ? steps - 1 : 0;
      await seek(other);
      const moved = Number(input.value) === other && other !== index;
      await seek(index);
      return {
        steps,
        partial,
        index,
        restored:
          moved && Number(input.value) === index && snapshot() === title,
      };
    }
    return { steps, partial, index: -1, restored: false };
  }, target);
}

for (const language of ["JavaScript", "Python"]) {
  for (const [
    entry,
    params,
    args,
    expected,
    binding,
    value,
    javascript,
    python,
    after = args,
  ] of pairs) {
    test(language + " · " + entry, async ({ page }) => {
      const js = language === "JavaScript";
      const body = js ? javascript : python;
      const lines = body.split("\n");
      const marker = lines.findIndex((line) => line.includes("@"));
      expect(body.match(/@/g)).toHaveLength(1);
      const statement = lines[marker]!.replace("@", "").trim();
      const source =
        (js ? "function " : "def ") +
        entry +
        "(" +
        params +
        ")" +
        (js ? " {" : ":") +
        "\n" +
        lines
          .map((line) => (js ? "  " : "    ") + line.replace("@", ""))
          .join("\n") +
        (js ? "\n}" : "");
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      // No previews, authenticated state, third parties or production endpoints.
      await page.route(/^https?:/, (route) => {
        const origin = new URL(route.request().url()).origin;
        return origin === app || origin === runner
          ? route.continue()
          : route.abort();
      });
      await page.goto(app + "/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await dismissCookieBannerIfVisible(page);
      await button(language).click();
      await button("Plain text").click();
      const editor = page.getByLabel("Source code", { exact: true });
      const input = page.getByLabel(/Arguments · JSON/);
      await editor.fill(source);
      await input.fill(JSON.stringify(args));
      await expect(page.getByLabel("Entry point", { exact: true })).toHaveValue(
        entry,
      );
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      const output = page.locator("main output");
      const results = [];
      for (const recorded of [false, true]) {
        await button("Record steps").click();
        await expect(button("Record steps")).toHaveAttribute(
          "aria-pressed",
          String(recorded),
        );
        await expect(output).toBeEmpty();
        await button("Run").click();
        await button("Run").waitFor({ timeout: 36000 });
        const text = (await output.innerText()).trim();
        const actualAfter = await page
          .locator("details code")
          .allTextContents();
        results.push({ text, actualAfter });
        if (typeof expected === "number") {
          expect.soft(text).toBe("Result · " + expected);
          expect.soft(actualAfter).toEqual([preview(after)]);
        } else {
          expect.soft(text).toContain(expected);
          expect.soft(text).toContain(js ? "Error" : "ValueError");
        }
        await expect(
          page.locator('iframe[title="Isolated execution"]'),
        ).toHaveCount(0);
        await expect(editor).toHaveValue(source);
        await expect(input).toHaveValue(JSON.stringify(args));
        if (!recorded)
          await expect(
            page.getByRole("slider", { name: "Step" }),
          ).toBeDisabled();
      }
      if (typeof expected === "number")
        expect.soft(results[1]).toEqual(results[0]);
      const target = { line: marker + 2, statement, binding, value };
      const write = await findWrite(page, target);
      console.info(
        JSON.stringify({
          language,
          entry,
          ...write,
          outcomeChecksPassed: test.info().errors.length === 0,
        }),
      );
      expect
        .soft(write.index, JSON.stringify(target))
        .toBeGreaterThanOrEqual(0);
      expect(write.restored).toBe(true);
    });
  }
}
