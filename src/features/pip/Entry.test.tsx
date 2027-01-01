import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Mission } from "./Entry";
import { preference } from "./preference";

vi.mock("next/dynamic", () => ({
  default: (_: unknown, options: { loading: () => React.ReactNode }) =>
    options.loading,
}));

afterEach(() => localStorage.removeItem(preference));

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
