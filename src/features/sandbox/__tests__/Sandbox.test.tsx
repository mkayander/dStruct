import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { execute } from "../client";
import type { Observation } from "../protocol";
import { Sandbox } from "../Sandbox";

vi.mock("../client", () => ({ execute: vi.fn() }));

const en = await importLocaleAsync("en");
const runner = vi.mocked(execute);
const button = (name: string) => screen.getByRole("button", { name });
const event: Observation = {
  kind: "line",
  line: 1,
  scope: "original",
  value: "{}",
};

beforeEach(() => {
  runner.mockReset();
});

it("an edit mid-run discards the old trace and late result without interrupting the new run", async () => {
  const user = userEvent.setup();
  const original = Promise.withResolvers<Awaited<ReturnType<typeof execute>>>();
  const replacement =
    Promise.withResolvers<Awaited<ReturnType<typeof execute>>>();
  runner
    .mockReturnValueOnce(original.promise)
    .mockReturnValueOnce(replacement.promise);
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Run" }));
  const [, signal, emit] = runner.mock.calls[0]!;
  act(() => emit([event, event]));
  const slider = screen.getByRole("slider", { name: "Step" });
  expect(slider).toBeEnabled();
  await user.clear(screen.getByLabelText(/Arguments/));
  expect(signal.aborted).toBe(true);
  expect(slider).toBeDisabled();
  await user.paste("[[3,1]]");
  await user.click(await screen.findByRole("button", { name: "Run" }));
  expect(runner).toHaveBeenCalledTimes(2);
  await act(async () => {
    emit([event, event]);
    original.resolve({ value: "99", argumentsAfter: "[]", limited: false });
  });
  expect(slider).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Running");
  expect(button("Stop")).toBeEnabled();
  await act(async () => {
    runner.mock.calls[1]![2]([{ ...event, scope: "replacement" }]);
    replacement.resolve({
      value: JSON.stringify({
        $id: 1,
        kind: "array",
        fields: { 0: 1, 1: 3 },
        more: false,
      }),
      argumentsAfter: "[]",
      limited: false,
    });
  });
  expect(screen.getByRole("status")).toHaveTextContent("Result · [1, 3]");
  expect(screen.getByText("replacement · line")).toBeVisible();
  expect(slider).toHaveAttribute("max", "0");
});

it("leaving the page aborts an active worker even without pressing Stop", async () => {
  const user = userEvent.setup();
  runner.mockReturnValueOnce(new Promise(() => {}));
  const { unmount } = render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Run" }));
  const [, signal] = runner.mock.calls[0]!;
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
});

it("pins a write, seeks both directions, inspects a waiting caller and clears the pin after edits", async () => {
  const user = userEvent.setup();
  const call = (frame: number, num: number): Observation => ({
    frame,
    parent: frame > 1 ? frame - 1 : undefined,
    line: frame,
    kind: "call",
    phase: "enter",
    callLine: 5,
    scope: "recurse",
    value: JSON.stringify({
      $id: 10 + frame,
      kind: "object",
      fields: { num },
      more: false,
    }),
  });
  runner.mockImplementationOnce(async (_job, _signal, emit) => {
    emit([
      call(1, 2),
      { ...call(1, 4), kind: "line", phase: "after" },
      call(2, 7),
      { ...call(2, 0), kind: "return", phase: "return", value: "0" },
    ]);
    emit([{ ...call(1, 8), kind: "line", phase: "after" }]);
    return { value: "8", argumentsAfter: "[]", limited: false };
  });
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Run" }));
  await user.click(button("Next"));
  expect(button("Pin num")).toHaveTextContent("2 → 4");
  await user.click(button("Pin num"));
  await user.click(button("Next change"));
  expect(button("Unpin num")).toHaveTextContent("4 → 8");
  await user.click(button("Previous change"));
  await user.click(button("Next"));
  await user.click(screen.getByRole("button", { name: /Waiting/ }));
  expect(button("Unpin num")).toHaveTextContent("4");
  expect(screen.getByText(/^Line 5/, { selector: "pre" })).toBeVisible();
  await user.click(screen.getByText("Stepping options"));
  await user.click(button("Step out"));
  expect(button("Unpin num")).toHaveTextContent("8");
  await user.click(button("Previous"));
  expect(screen.getByText(/Returned/)).toBeVisible();
  await user.clear(screen.getByLabelText("Source code"));
  expect(
    screen.queryByRole("button", { name: /Unpin/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/Edited since/)).toBeVisible();
});

it("drops a graph mapping after a source edit even when the new run reuses frame and object IDs", async () => {
  const user = userEvent.setup();
  const list = ($id: number, ...values: unknown[]) => ({
    $id,
    kind: "array",
    fields: { ...values },
    more: false,
  });
  const node = ($id: number, fields: Record<string, unknown>) => ({
    $id,
    kind: "object",
    fields,
    more: false,
  });
  const records = list(
    2,
    node(3, { key: "root", links: list(4, node(5, { to: "leaf" })) }),
    node(6, { key: "leaf", links: list(7) }),
  );
  const emitRecords: typeof execute = async (_job, _signal, emit) => {
    emit([
      {
        kind: "call",
        phase: "enter",
        scope: "walk",
        frame: 1,
        line: 1,
        value: JSON.stringify(node(1, { records })),
      },
    ]);
    return { value: "0", argumentsAfter: "[]", limited: false };
  };
  runner
    .mockImplementationOnce(emitRecords)
    .mockImplementationOnce(emitRecords);
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Run" }));
  await user.click(await screen.findByText("Map records to a graph"));
  const slider = screen.getByRole("slider", { name: "Step" });
  const cursor =
    slider.getAttribute("aria-valuenow") ?? slider.getAttribute("value");
  expect(cursor).not.toBeNull();
  expect(screen.queryByText("root → leaf")).toBeNull();
  await user.click(button("Preview graph"));
  expect(screen.getByText("root → leaf")).toBeVisible();
  expect(
    slider.getAttribute("aria-valuenow") ?? slider.getAttribute("value"),
  ).toBe(cursor);
  await user.click(button("Undo mapping"));
  expect(screen.queryByText("root → leaf")).toBeNull();
  expect(
    slider.getAttribute("aria-valuenow") ?? slider.getAttribute("value"),
  ).toBe(cursor);
  await user.click(button("Preview graph"));
  expect(screen.getByText("root → leaf")).toBeVisible();
  expect(button("Unpin records")).toBeVisible();
  await user.type(screen.getByLabelText("Source code"), " ");
  expect(screen.queryByText("root → leaf")).toBeNull();
  await user.click(button("Run"));
  await user.click(await screen.findByText("Map records to a graph"));
  expect(button("Preview graph")).toBeVisible();
  expect(button("Pin records")).toBeVisible();
  expect(screen.queryByText("Undo mapping")).toBeNull();
});
