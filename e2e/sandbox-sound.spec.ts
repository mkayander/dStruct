import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

test("guest sound follows actual writes, reversal and mute", async ({
  page,
}) => {
  // Count non-silent buffers passed to the actual browser audio graph.
  // Leave autoplay policy, playback, timing and app settings intact.
  await page.addInitScript(() => {
    if (typeof AudioContext === "undefined") return;
    const start = AudioBufferSourceNode.prototype.start;
    const played: boolean[] = [];
    Reflect.set(window, "guestCues", played);
    AudioBufferSourceNode.prototype.start = function (...args) {
      played.push(
        !!this.buffer?.getChannelData(0).some((sample) => sample !== 0),
      );
      return start.apply(this, args);
    };
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const cues = () => page.evaluate(() => Reflect.get(window, "guestCues"));
  await page.goto("http://localhost:3113/playground?view=sandbox", {
    waitUntil: "domcontentloaded",
  });
  await dismissCookieBannerIfVisible(page);
  await button("Plain text").click();
  await page
    .getByLabel("Source code", { exact: true })
    .fill(
      "function change(xs) {\n  xs.push(5)\n  xs.push(8)\n  return xs.length\n}",
    );
  await page.getByLabel(/Arguments · JSON/).fill("[[3]]");
  await button("Run").click();
  await expect(page.locator("output")).toHaveText("Result · 3");
  const line = page.locator("[data-source-line]");
  await expect(line).toHaveAttribute("data-source-line", "2");
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  await button("Sound").click();
  if (await page.evaluate(() => typeof AudioContext === "undefined")) {
    // Windows Playwright WebKit ships without Web Audio. Keep stepping
    // functional and make the failed opt-in explicit on that platform.
    await expect(
      button("Audio is unavailable. Playback can continue silently."),
    ).toBeDisabled();
    await button("Next").click();
    await expect(line).toHaveAttribute("data-source-line", "3");
    await button("Previous").click();
    await expect(line).toHaveAttribute("data-source-line", "2");
    return;
  }
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
  await button("Pin xs").click();
  expect(await cues()).toEqual([]);
  await button("Next").click();
  await expect(line).toHaveAttribute("data-source-line", "3");
  await expect.poll(cues).toEqual([true]);
  await button("Previous").click();
  await expect(line).toHaveAttribute("data-source-line", "2");
  await expect.poll(cues).toEqual([true, true]);
  await button("Sound").click();
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  await button("Next").click();
  await expect(line).toHaveAttribute("data-source-line", "3");
  await button("Run").click();
  await expect(line).toHaveAttribute("data-source-line", "2");
  await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
  expect(await cues()).toEqual([true, true]);
});
