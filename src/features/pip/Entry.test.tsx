import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Mission } from "./Entry";
import { preference, progressKey } from "./preference";

vi.mock("next/dynamic", () => ({
  default: (_: unknown, options: { loading: () => React.ReactNode }) =>
    options.loading,
}));

afterEach(() => {
  localStorage.removeItem(preference);
  localStorage.removeItem(progressKey("viewer"));
});

it.each(["javascript", "python"])(
  "reserves the correct controls for a saved %s draft during a JS-only rollout",
  (language) => {
    localStorage.setItem(preference, language);
    render(
      <Mission languages={["javascript"]} viewer={null} tracing={false} />,
    );
    expect(screen.getByRole("status", { name: "Loading maze" })).toBeVisible();
    expect(screen.queryByText(/Running code here is disabled/) !== null).toBe(
      language === "python",
    );
    expect(screen.queryByRole("button")).toBeNull();
  },
);

it("sizes the loading view for the viewer's saved water task without enabling controls", () => {
  localStorage.setItem(
    progressKey("viewer"),
    JSON.stringify({ level: 7, mask: 127 }),
  );
  render(<Mission languages={[]} viewer="viewer" tracing={false} />);
  expect(screen.getByText("Last safe crossing")).toBeInTheDocument();
  expect(screen.getByLabelText("Water timeline")).toBeDisabled();
  expect(screen.queryByRole("slider")).toBeNull();
});
