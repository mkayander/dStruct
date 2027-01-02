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
      "function change(xs) {\n  xs.push(5);\n  [xs[0], xs[1]] = [xs[1], xs[0]];\n  xs = [9, 8];\n  return xs.length\n}",
    );
  await page.getByLabel(/Arguments · JSON/).fill("[[3]]");
  await button("Run").click();
  await expect(page.locator("output")).toHaveText("Result · 2");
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
  // Granularity changes reuse this exact cursor and must not issue another cue.
  const scene = page.locator("[data-observed-cursor]");
  const cursor = await scene.getAttribute("data-observed-cursor");
  const caption = await scene.locator("[data-observed-value]").innerText();
  await button("Details").press("Enter");
  await expect(scene).toHaveAttribute("data-observed-cursor", cursor!);
  await button("Steps").press("Enter");
  await expect(scene).toHaveAttribute("data-observed-cursor", cursor!);
  await expect(scene.locator("[data-observed-value]")).toHaveText(caption);
  await expect(line).toHaveAttribute("data-source-line", "3");
  expect(await cues()).toEqual([true]);
  // Same shape and spelling, different object. No cue can be inferred.
  await button("Next").click();
  await expect(line).toHaveAttribute("data-source-line", "4");
  await button("Previous").click();
  await expect(line).toHaveAttribute("data-source-line", "3");
  expect(await cues()).toEqual([true]);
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

test("keyboard users can follow a recorded swap with reduced motion and unavailable audio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { value: undefined });
    Object.defineProperty(window, "webkitAudioContext", { value: undefined });
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("http://localhost:3113/playground?view=sandbox");
  await dismissCookieBannerIfVisible(page);
  await button("Plain text").click();
  await page
    .getByLabel("Source code", { exact: true })
    .fill(
      "function move(xs) {\n  xs.push(9);\n  [xs[0], xs[1]] = [xs[1], xs[0]];\n  return xs.length\n}",
    );
  await page.getByLabel(/Arguments · JSON/).fill("[[3,5]]");
  await button("Run").click();
  await expect(page.locator("output")).toHaveText("Result · 3");
  await button("Sound").press("Enter");
  await expect(
    button("Audio is unavailable. Playback can continue silently."),
  ).toBeDisabled();
  await button("Pin xs").press("Space");
  const pin = button("Unpin xs");
  const live = page
    .locator('[aria-live="polite"][aria-atomic="true"]')
    .filter({ hasText: "Pinned xs" });
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(live).toContainText("Line 2");
  const before = await page.locator("[data-observed-value]").innerText();
  await button("Next change").press("Enter");
  await expect(live).toContainText("Line 3");
  await expect(pin).toHaveAccessibleDescription(/3, ?5, ?9.*→.*5, ?3, ?9/);
  await expect(page.locator("[data-observed-value]")).toContainText(
    /5, ?3, ?9/,
  );
  expect(await pin.ariaSnapshot()).toContain("Unpin xs");
  await button("Previous change").press("Enter");
  await expect(live).toContainText("Line 2");
  await expect(page.locator("[data-observed-value]")).toHaveText(before);
  await pin.press("Space");
  await expect(button("Pin xs")).toHaveAttribute("aria-pressed", "false");
});
