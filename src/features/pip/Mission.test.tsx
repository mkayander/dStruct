import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { execute } from "../sandbox/client";
import { Mission } from "./Mission";

vi.mock("./world", () => ({ mount: () => ({ dispose() {} }) }));
vi.mock("./SolverEditor", () => ({ SolverEditor: () => null }));
vi.mock("../sandbox/client", () => ({ execute: vi.fn() }));

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it.each([true, false])(
  "checks both Pip boards with tracing=%s",
  async (tracing) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const run = vi.mocked(execute);
    for (const route of [
      [0, 1, 2, 7, 12, 17, 22, 23, 24],
      [0, 5, 10, 15, 20, 21, 22, 23, 24],
    ]) {
      run.mockResolvedValueOnce({
        value: JSON.stringify({
          kind: "array",
          $id: 1,
          fields: { ...route },
          more: false,
        }),
        limited: false,
        argumentsAfter: "[]",
      });
    }
    render(
      <Mission languages={["javascript"]} viewer={null} tracing={tracing} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Run code" }));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    const [primary, secondary] = run.mock.calls.map(([job]) => job);
    expect(primary!.trace).toBe(tracing);
    expect(primary!.pip).toBe(tracing ? "grid" : undefined);
    expect(secondary!.trace).toBe(false);
    expect(secondary!.pip).toBeUndefined();
    expect(secondary!.input).not.toEqual(primary!.input);
    expect(await screen.findByText(/Both inputs passed/)).toBeVisible();
  },
);

it("reveals a static example without creating reads or another run when tracing is off", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const run = vi.mocked(execute);
  run.mockResolvedValueOnce({
    value: JSON.stringify({
      kind: "array",
      $id: 1,
      fields: { 0: 0, 1: 5 },
      more: false,
    }),
    limited: false,
    argumentsAfter: "[]",
  });
  render(<Mission languages={["javascript"]} viewer={null} tracing={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Run code" }));
  expect(await screen.findByText(/Your route · 0 → 5/)).toBeVisible();
  fireEvent.click(screen.getByText("Hint", { exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Blocked" }));
  expect(screen.getByText(/path.push/)).toHaveTextContent("grid[1][0]");
  expect(screen.queryByText(/Read · cell/)).toBeNull();
  expect(run).toHaveBeenCalledTimes(1);
  expect(run.mock.calls[0]![0].trace).toBe(false);
});

it("inspects the second reply with recording off, then forgets it on a language change", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  localStorage.setItem(
    'dstruct:pip:v1:[null,"javascript"]',
    "function escapeMaze(grid) { return grid[0][1] ? [0,5] : [0,1,2,7,12,17,22,23,24] }",
  );
  const run = vi.mocked(execute);
  for (const route of [
    [0, 1, 2, 7, 12, 17, 22, 23, 24],
    [0, 5],
  ]) {
    run.mockResolvedValueOnce({
      value: JSON.stringify({
        kind: "array",
        $id: 1,
        fields: { ...route },
        more: false,
      }),
      limited: false,
      argumentsAfter: "[]",
    });
  }
  render(
    <Mission
      languages={["javascript", "python"]}
      viewer={null}
      tracing={false}
    />,
  );
  const button = (name: string) => screen.getByRole("button", { name });
  fireEvent.click(button("Run code"));
  const inspect = await screen.findByRole("button", { name: "Inspect maze 2" });
  expect(screen.getByText(/Recording is off/)).toBeVisible();
  fireEvent.click(inspect);
  expect(screen.getByText("Stopped at 5. Finish at 24.")).toBeVisible();
  expect(screen.queryByText(/Read · cell/)).toBeNull();
  fireEvent.click(button("2D"));
  expect(button("Maze 2, cell 5, last safe cell")).toBeVisible();
  expect(screen.queryByRole("button", { name: /rejected/ })).toBeNull();
  fireEvent.click(button("Back to maze 1"));
  fireEvent.click(button("Inspect maze 2"));
  expect(run.mock.calls.map(([job]) => job.trace)).toEqual([false, false]);
  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
    target: { value: "python" },
  });
  expect(screen.queryByText("Second input")).toBeNull();
  expect(screen.queryByText(/Maze 2 · Failed/)).toBeNull();
  expect(screen.queryByRole("slider", { name: "Route position" })).toBeNull();
});
