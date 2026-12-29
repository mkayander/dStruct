// @vitest-environment-options {"url":"http://localhost:3113/"}
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { Sandbox } from "../Sandbox";

vi.mock("../SourceEditor", () => ({ SourceEditor: () => null }));

const en = await importLocaleAsync("en");
const button = (name: string) => screen.getByRole("button", { name });
const frame = () =>
  screen.queryByTitle<HTMLIFrameElement>("Isolated execution");
const mount = (props: React.ComponentProps<typeof Sandbox>) =>
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox {...props} />
    </I18nProvider>,
  );
function answer(child: Window, type: string) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        source: child,
        origin: "http://127.0.0.1:4174",
        data: { type, version: 3, language: "python" },
      }),
    );
  });
}
afterEach(() => {
  localStorage.removeItem("dstruct:studio-language");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("prepares on demand without sending a draft and discards failures and expired interpreters", async () => {
  localStorage.setItem("dstruct:studio-language", "python");
  const { unmount } = mount({ playground: true });
  await screen.findByText("Inputs, limits and runtime");
  fireEvent.click(screen.getByText("Inputs, limits and runtime"));
  expect(button("Python")).toHaveAttribute("aria-pressed", "true");
  expect(frame()).toBeNull();
  vi.useFakeTimers();
  fireEvent.click(button("Python"));
  const blank = frame()!;
  const child = blank.contentWindow!;
  const send = vi.spyOn(child, "postMessage");
  fireEvent.change(screen.getByLabelText(/Arguments · JSON/), {
    target: { value: "[[4,2]]" },
  });
  fireEvent.click(button("Python"));
  expect(frame()).toBe(blank);
  expect(screen.getAllByTitle("Isolated execution")).toHaveLength(1);
  answer(child, "ready");
  expect(screen.getByText("Ready")).toBeVisible();
  expect(send).not.toHaveBeenCalled();
  act(() => {
    vi.advanceTimersByTime(75000);
  });
  expect(frame()).toBeNull();
  expect(screen.getByText("Prepared runtime expired.")).toBeVisible();

  fireEvent.click(button("Python"));
  answer(frame()!.contentWindow!, "unavailable");
  expect(frame()).toBeNull();
  expect(screen.getByText(/Runtime unavailable/)).toBeVisible();
  expect(screen.getByLabelText(/Arguments · JSON/)).toHaveValue("[[4,2]]");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  fireEvent.click(button("Python"));
  const pending = frame()!;
  expect(pending).not.toBe(blank);
  unmount();
  expect(pending.isConnected).toBe(false);
});

it("replaces a stale interpreter even when idle timers were suspended", async () => {
  mount({ playground: true });
  const python = await screen.findByRole("button", { name: "Python" });
  vi.useFakeTimers();
  fireEvent.click(python);
  const old = frame()!;
  answer(old.contentWindow!, "ready");
  vi.setSystemTime(Date.now() + 76000);
  fireEvent.click(python);
  expect(old.isConnected).toBe(false);
  expect(frame()).not.toBeNull();
  fireEvent.click(button("JavaScript"));
  expect(frame()).toBeNull();
});

it("ignores a saved Python choice when the release only allows JavaScript", async () => {
  localStorage.setItem("dstruct:studio-language", "python");
  mount({
    playground: true,
    release: { languages: ["javascript"], tracing: false, graphics: false },
  });
  await screen.findByText("Inputs, limits and runtime");
  expect(screen.queryByRole("button", { name: "Python" })).toBeNull();
  fireEvent.click(button("JavaScript"));
  expect(frame()).toBeNull();
});

it("keeps the plain diagnostic lab manual", async () => {
  mount({});
  fireEvent.click(await screen.findByRole("button", { name: "Python" }));
  expect(frame()).toBeNull();
});
