import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { execute } from "../client";
import type { Observation } from "../protocol";
import { Sandbox } from "../Sandbox";

vi.mock("../client", () => ({ execute: vi.fn() }));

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
  render(<Sandbox />);
  await user.click(button("Run"));
  const [, signal, emit] = runner.mock.calls[0]!;
  act(() => emit([event, event]));
  const slider = screen.getByRole("slider", { name: "Step" });
  expect(slider).toBeEnabled();
  await user.clear(screen.getByLabelText(/Arguments/));
  expect(signal.aborted).toBe(true);
  expect(slider).toBeDisabled();
  await user.paste("[[3,1]]");
  await user.click(button("Run"));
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
  const { unmount } = render(<Sandbox />);
  await user.click(button("Run"));
  const [, signal] = runner.mock.calls[0]!;
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
});
