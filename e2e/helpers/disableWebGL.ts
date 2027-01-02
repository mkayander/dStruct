import type { Page } from "@playwright/test";

export async function disableWebGL(page: Page) {
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype;
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, receiver, args) {
        return String(args[0]).includes("webgl")
          ? null
          : Reflect.apply(target, receiver, args);
      },
    });
  });
}
