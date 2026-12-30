import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SnackbarProvider, useSnackbar } from "./ClientSnackbarProvider";

function setup() {
  let api: ReturnType<typeof useSnackbar>;
  function Consumer() {
    api = useSnackbar();
    return null;
  }
  const view = render(
    <SnackbarProvider>
      <Consumer />
    </SnackbarProvider>,
  );
  return { ...view, api: () => api };
}
describe("notifications", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it("keeps persistent progress while limiting visible messages and replacing keyed errors", () => {
    const { api } = setup();
    act(() => {
      api().enqueueSnackbar("Progress", {
        key: "pyodide-loading",
        persist: true,
      });
      for (let i = 0; i < 5; i++) api().enqueueSnackbar("Toast " + i);
      api().enqueueSnackbar("Old", { key: "retry" });
      api().enqueueSnackbar("New", { key: "retry", variant: "error" });
    });
    expect(screen.queryByText("Old")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("New");
    expect(screen.getByText("Progress")).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    act(() => api().closeSnackbar("pyodide-loading"));
    expect(screen.queryByText("Progress")).not.toBeInTheDocument();
  });
  it("pauses expiry during interaction and clears timers on unmount", () => {
    vi.useFakeTimers();
    const { api, unmount } = setup();
    act(() => {
      api().enqueueSnackbar("Saved");
    });
    const close = screen.getByRole("button");
    fireEvent.focus(close);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(close).toBeInTheDocument();
    fireEvent.blur(close);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(close).not.toBeInTheDocument();
    act(() => {
      api().enqueueSnackbar("Pending");
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
