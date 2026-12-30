import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectBrowserOverlay } from "../ProjectBrowserOverlay";

const browser = vi.hoisted(() => ({ isOpen: false }));
vi.mock("#/features/project/ui/ProjectBrowser/ProjectBrowserContext", () => ({
  useProjectBrowserContext: () => browser,
}));

// Rendering the dynamic component starts the import, even with ssr disabled.
vi.mock("next/dynamic", () => ({
  default: () => () => <div data-testid="browser-chunk" />,
}));

describe("ProjectBrowserOverlay", () => {
  it("waits for the first open and keeps Drawer mounted for its close transition", () => {
    browser.isOpen = false;
    const { rerender } = render(<ProjectBrowserOverlay />);
    expect(screen.queryByTestId("browser-chunk")).toBeNull();
    browser.isOpen = true;
    rerender(<ProjectBrowserOverlay />);
    const drawer = screen.getByTestId("browser-chunk");
    browser.isOpen = false;
    rerender(<ProjectBrowserOverlay />);
    expect(screen.getByTestId("browser-chunk")).toBe(drawer);
  });

  it("mounts immediately for a browser deep link", () => {
    browser.isOpen = true;
    render(<ProjectBrowserOverlay />);
    expect(screen.getByTestId("browser-chunk")).toBeInTheDocument();
  });
});
