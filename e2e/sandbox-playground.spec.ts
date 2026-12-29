import { expect, type Page, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");
const route = "http://localhost:3113/playground?view=sandbox";
const examples = [
  {
    language: "JavaScript",
    name: "reducePairs",
    local: "pending",
    push: 5,
    pop: 4,
    source: `function reducePairs(text) {
  const pending = []
  for (const letter of text) {
    if (pending.at(-1) === letter) pending.pop()
    else pending.push(letter)
  }
  return pending.join("")
}`,
    bug: ["=== letter", "=== 'z'"],
  },
  {
    language: "Python",
    name: "compact",
    local: "trail",
    push: 7,
    pop: 5,
    source: `def compact(word):
    trail = []
    for token in word:
        if trail and trail[-1] == token:
            trail.pop()
        else:
            trail.append(token)
    return "".join(trail)`,
    bug: ["== token", "== 'z'"],
  },
];

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function open(page: Page, language: string) {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Trace your code" }),
  ).toBeVisible();
  await dismissCookieBannerIfVisible(page);
  await button(page, language).click();
  await button(page, "Plain text").click();
  return page.getByLabel("Source code", { exact: true });
}

for (const example of examples)
  for (const mobile of [false, true]) {
    test(
      example.language +
        " changes, undo, edited bug, cancellation and draft " +
        (mobile ? "390px" : "desktop"),
      async ({ page }) => {
        if (mobile) await page.setViewportSize({ width: 390, height: 844 });
        const leaks: string[] = [];
        page.on("request", (request) => {
          if ((request.url() + (request.postData() ?? "")).includes("abbaca"))
            leaks.push("input left page");
        });
        const source = await open(page, example.language);
        const input = page.getByLabel(/Arguments · JSON/);
        const run = button(page, "Run");
        const frame = page.locator('iframe[title="Isolated execution"]');
        const result = page.locator("output");
        const code = async () => {
          if (mobile) await button(page, "Code").click();
        };
        await source.fill(example.source);
        await expect(
          page.getByLabel("Entry point", { exact: true }),
        ).toHaveValue(example.name);
        await input.fill('["abbaca"]');
        // Selecting Python permits one blank interpreter, never an implicit run.
        await expect(frame).toHaveCount(example.language === "Python" ? 1 : 0);
        await expect(result).toBeEmpty();
        await run.click();
        await expect(result).toHaveText("Result · ca", { timeout: 35000 });
        await expect(frame).toHaveCount(0);
        const replay = page.getByRole("region", { name: "Replay" });
        const slider = page.getByRole("slider", { name: "Step" });
        const current = replay.locator("[data-source-line]");
        await button(page, "Pin " + example.local).click();
        const pin = button(page, "Unpin " + example.local);
        const expected = ["[a]", "[a, b]", "[a]", "[]", "[c]", "[c, a]"];
        for (const [index, value] of expected.entries()) {
          if (index) await button(page, "Next change").click();
          await expect(current).toHaveAttribute(
            "data-source-line",
            String(index === 2 || index === 3 ? example.pop : example.push),
          );
          await expect(pin).toContainText(
            (expected[index - 1] ?? "[]") + " → " + value,
          );
          await expect(
            replay.getByText(example.local + " · " + value, { exact: true }),
          ).toBeVisible();
          expect(await page.locator("canvas").count()).toBeLessThanOrEqual(1);
          if (index === 2) {
            await button(page, "Previous").click();
            await expect(
              replay.getByText(example.local + " · [a, b]", { exact: true }),
            ).toBeVisible();
            await button(page, "Next").click();
          }
        }
        await slider.press("Home");
        await expect(slider).toHaveValue("0");
        await slider.press("End");
        await expect(slider).toHaveValue((await slider.getAttribute("max"))!);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        ).toBeLessThanOrEqual(1);
        await code();
        const changed = example.source
          .replaceAll(example.local, "bucket")
          .replace(example.name, "alternate");
        await source.fill(changed);
        await input.fill('["xyyxz"]');
        await run.click();
        await expect(result).toHaveText("Result · z", { timeout: 30000 });
        await expect(button(page, "Pin bucket")).toBeVisible();
        await code();
        const broken = changed.replace(example.bug[0]!, example.bug[1]!);
        await source.fill(broken);
        await input.fill('["abbaca"]');
        await run.click();
        await expect(result).toHaveText("Result · abbaca", { timeout: 30000 });
        await code();
        await source.fill(
          example.language === "Python"
            ? "while True:\n    pass"
            : "while(true){}",
        );
        await run.click();
        await button(page, "Stop").click();
        await expect(result).toHaveText("Stopped");
        await expect(frame).toHaveCount(0);
        await code();
        await source.fill(changed);
        await page
          .getByText("Inputs, limits and runtime", { exact: true })
          .click();
        await button(page, "Save on this device").click();
        await run.click();
        await expect(result).toHaveText("Result · ca", { timeout: 30000 });
        await page.reload({ waitUntil: "domcontentloaded" });
        await button(page, "Plain text").click();
        await expect(source).toHaveValue(changed);
        await expect(input).toHaveValue('["abbaca"]');
        await expect(result).toBeEmpty();
        await expect(frame).toHaveCount(0);
        expect(leaks).toEqual([]);
      },
    );
  }

for (const language of ["JavaScript", "Python"]) {
  test(
    language + " call identity, suspended callers, step out and reverse",
    async ({ page }) => {
      const source = await open(page, language);
      const js = language === "JavaScript";
      await source.fill(
        js
          ? "function climb(left) {\n  let value = left\n  if (left > 0) value = climb(left - 1) + 1\n  return value\n}"
          : "def climb(left):\n    value = left\n    if left > 0:\n        value = climb(left - 1) + 1\n    return value",
      );
      await page.getByLabel(/Arguments · JSON/).fill("[3]");
      await button(page, "Run").click();
      await expect(page.locator("output")).toHaveText("Result · 3", {
        timeout: 35000,
      });
      const step = page.getByRole("slider", { name: "Step" });
      await step.press("Home");
      const calls = page.getByRole("list", { name: "Call stack" });
      for (let index = 0; index < 20; index++) {
        if ((await calls.locator("li").count()) === 3) break;
        await step.press("ArrowRight");
      }
      await expect(calls.locator("li")).toHaveCount(3);
      const active = calls.getByRole("button").first();
      const waiting = calls.getByRole("button").nth(1);
      await expect(active).toContainText("left=1");
      await expect(waiting).toContainText("left=2");
      const position = await step.inputValue();
      await waiting.click();
      await expect(page.locator("[data-source-line]")).toHaveAttribute(
        "data-source-line",
        js ? "3" : "4",
      );
      await expect(button(page, "Pin left")).toContainText("2");
      await active.click();
      await button(page, "Pin left").click();
      await page.getByText("Stepping options", { exact: true }).click();
      await button(page, "Step out").click();
      await expect(active).toContainText("left=2");
      await expect(page.getByText(/Unpin left.*unavailable/i)).toBeVisible();
      await button(page, "Previous").click();
      await expect(active).toContainText("left=1");
      await expect(button(page, "Unpin left")).toBeVisible();
      expect(Number(await step.inputValue())).toBeGreaterThan(Number(position));
    },
  );

  test(
    language +
      " preserves return and observable side effects with recording off",
    async ({ page }) => {
      const source = await open(page, language);
      const js = language === "JavaScript";
      await source.fill(
        js
          ? "class Box { append(items, amount=1) { const other=items; other.push(amount); return items.length } }"
          : "class Solution:\n    def append(self, items, *, amount=1):\n        other = items\n        other.append(amount)\n        return len(items)",
      );
      await page
        .getByLabel(/Arguments · JSON/)
        .fill('{"amount":0,"items":[1,2]}');
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      for (const trace of [true, false]) {
        if (!trace) await button(page, "Record steps").click();
        await button(page, "Run").click();
        await expect(page.locator("output")).toHaveText("Result · 3", {
          timeout: 35000,
        });
        const after = page.getByText("Arguments after execution", {
          exact: true,
        });
        await after.click();
        await expect(page.locator("details code")).toContainText("[1, 2, 0]");
        if (trace)
          await expect(
            page.getByRole("slider", { name: "Step" }),
          ).toBeEnabled();
        else
          await expect(
            page.getByRole("slider", { name: "Step" }),
          ).toBeDisabled();
      }
    },
  );
}

for (const language of ["JavaScript", "Python"]) {
  test(
    language + " never invokes a script helper a second time",
    async ({ page }) => {
      const source = await open(page, language);
      const script =
        language === "JavaScript"
          ? "function speak() { console.log(readLine()) }\nspeak()"
          : "def speak():\n    print(input())\nspeak()";
      await source.fill(script);
      await page.getByLabel(/Arguments · JSON/).fill("[]");
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      await page
        .getByLabel("Standard input")
        .fill("onlyOnce\nunexpectedSecondCall");
      await button(page, "Run").click();
      await expect(page.locator("output")).toContainText("Choose a function");
      await expect(
        page.locator('iframe[title="Isolated execution"]'),
      ).toHaveCount(language === "Python" ? 1 : 0);
      await page
        .getByLabel("Choose entry point", { exact: true })
        .selectOption({ label: "Script" });
      await button(page, "Run").click();
      await expect(page.locator("output")).toContainText(
        language === "Python"
          ? "Script finished without a return value"
          : "Result ·",
        { timeout: 30000 },
      );
      await expect(page.getByText("Unchecked", { exact: true })).toBeVisible();
      const stdout = page
        .getByText("Console", { exact: true })
        .locator("..")
        .locator("pre");
      await expect(stdout).toContainText("onlyOnce");
      await expect(stdout).not.toContainText("unexpectedSecondCall");
    },
  );
}
