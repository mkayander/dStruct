import { expect, type Locator, type Page } from "@playwright/test";

/** Visible Monaco shell — Activity can leave hidden route trees in the DOM. */
export function visiblePlaygroundMonacoEditor(page: Page): Locator {
  return page
    .getByTestId("playground-monaco-editor")
    .locator("visible=true")
    .first();
}

/** Playground code panel uses Monaco (desktop split layout and mobile code view). */
export async function waitForPlaygroundMonacoEditor(
  page: Page,
  timeoutMs = 30_000,
): Promise<void> {
  await expect(visiblePlaygroundMonacoEditor(page)).toBeVisible({
    timeout: timeoutMs,
  });
}

export function collectMonacoRuntimeErrors(page: Page): string[] {
  const messages: string[] = [];

  page.on("console", (message) => {
    const type = message.type();
    if (type !== "error" && type !== "warning") {
      return;
    }

    const text = message.text();
    if (
      /instantiationservice has been disposed/i.test(text) ||
      /reading 'domnode'/i.test(text) ||
      /renderText/i.test(text)
    ) {
      messages.push(text);
    }
  });

  page.on("pageerror", (error) => {
    const text = error.message;
    if (
      /instantiationservice has been disposed/i.test(text) ||
      /reading 'domnode'/i.test(text) ||
      /renderText/i.test(text)
    ) {
      messages.push(text);
    }
  });

  return messages;
}

export function collectPythonRunnerRuntimeErrors(page: Page): string[] {
  const messages: string[] = [];

  const maybeCollect = (text: string) => {
    if (
      /pythonrunner has been disposed/i.test(text) ||
      /pythonrunner init superseded/i.test(text) ||
      /pythonrunner released/i.test(text) ||
      /worker crashed/i.test(text)
    ) {
      messages.push(text);
    }
  };

  page.on("console", (message) => {
    if (message.type() === "error") {
      maybeCollect(message.text());
    }
  });

  page.on("pageerror", (error) => {
    maybeCollect(error.message);
  });

  return messages;
}

/**
 * Brand link back to marketing home.
 * Targets the app bar home link — Cache Components / Activity can leave hidden
 * route trees (with their own app bars) in the DOM. DOM `.click()` avoids MUI
 * Typography intercepting Playwright pointer events on the nested `<h6>`.
 */
export async function clickAppBarHomeLink(page: Page): Promise<void> {
  const homeLinks = page
    .getByTestId("app-bar-home-link")
    .locator("visible=true");

  await homeLinks.first().waitFor({ state: "visible", timeout: 30_000 });

  const linkCount = await homeLinks.count();
  if (linkCount === 0) {
    throw new Error("No visible app bar home link found");
  }

  for (let linkIndex = linkCount - 1; linkIndex >= 0; linkIndex -= 1) {
    const homeLink = homeLinks.nth(linkIndex);
    const isVisible = await homeLink.isVisible().catch(() => false);
    if (!isVisible) {
      continue;
    }

    await homeLink.evaluate((element) => {
      (element as HTMLAnchorElement).click();
    });
    return;
  }

  throw new Error("No clickable visible app bar home link found");
}

export async function pasteMonacoSource(page: Page, code: string) {
  // WebKit can expose macOS editor keybindings on a Windows host.
  const mac = await page.evaluate(() =>
    navigator.userAgent.includes("Macintosh"),
  );
  await page.keyboard.press(mac ? "Meta+a" : "Control+a");
  await page.evaluate((source) => {
    const el = document.activeElement;
    if (el instanceof HTMLTextAreaElement) {
      el.setRangeText(source, el.selectionStart, el.selectionEnd, "end");
      el.dispatchEvent(
        new InputEvent("input", {
          inputType: "insertFromPaste",
          data: source,
          bubbles: true,
        }),
      );
      return;
    }
    const data = new DataTransfer();
    data.setData("text/plain", source);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, code);
}
