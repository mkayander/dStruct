import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import { mockUseI18nContext } from "#/shared/testUtils";

import { MobilePhaseNavBar } from "../MobilePhaseNavBar";

const mockGoToBrowse = vi.fn();
const mockGoToCode = vi.fn();
const mockGoToResults = vi.fn();

vi.mock("#/shared/hooks/useI18nContext", () => ({
  useI18nContext: mockUseI18nContext,
}));

vi.mock("#/features/playground/hooks/useMobilePlaygroundView", () => ({
  useMobilePlaygroundView: vi.fn(),
}));

vi.mock("#/store/hooks", () => ({
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(() => vi.fn()),
}));

const useMobilePlaygroundView = vi.mocked(
  await import("#/features/playground/hooks/useMobilePlaygroundView").then(
    (playgroundModule) => playgroundModule.useMobilePlaygroundView,
  ),
);
const useAppSelector = vi.mocked(
  await import("#/store/hooks").then((storeHooks) => storeHooks.useAppSelector),
);

const renderWithProviders = (
  ui: React.ReactElement,
  options?: { hasResults?: boolean },
) => {
  useAppSelector.mockImplementation((selector) => {
    if (selector === selectCallstackIsReady) {
      return options?.hasResults ?? false;
    }
    throw new Error("Unexpected selector");
  });
  return render(ui);
};

describe("MobilePhaseNavBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables Code tab when there is no project slug", () => {
    useMobilePlaygroundView.mockReturnValue({
      currentView: "browse",
      hasProjectSlug: false,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });

    renderWithProviders(<MobilePhaseNavBar />);

    expect(screen.getByRole("tab", { name: "CODE" })).toBeDisabled();
  });

  it("disables Results tab when callstack is not ready", () => {
    useMobilePlaygroundView.mockReturnValue({
      currentView: "code",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });

    renderWithProviders(<MobilePhaseNavBar />);

    expect(screen.getByRole("tab", { name: "RESULTS" })).toBeDisabled();
  });

  it("calls goToBrowse when Browse tab is selected from code view", async () => {
    useMobilePlaygroundView.mockReturnValue({
      currentView: "code",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });

    renderWithProviders(<MobilePhaseNavBar />);

    await userEvent.click(screen.getByRole("tab", { name: "BROWSE" }));

    expect(mockGoToBrowse).toHaveBeenCalledTimes(1);
    expect(mockGoToCode).not.toHaveBeenCalled();
    expect(mockGoToResults).not.toHaveBeenCalled();
  });

  it("calls goToCode when Code tab is selected from browse with project slug", async () => {
    useMobilePlaygroundView.mockReturnValue({
      currentView: "browse",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });

    renderWithProviders(<MobilePhaseNavBar />);

    await userEvent.click(screen.getByRole("tab", { name: "CODE" }));

    expect(mockGoToCode).toHaveBeenCalledTimes(1);
  });

  it("calls goToResults when Results tab is selected with results ready", async () => {
    useMobilePlaygroundView.mockReturnValue({
      currentView: "code",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });

    renderWithProviders(<MobilePhaseNavBar />, { hasResults: true });

    await userEvent.click(screen.getByRole("tab", { name: "RESULTS" }));

    expect(mockGoToResults).toHaveBeenCalledTimes(1);
  });
  it("moves focus without navigation, then activates with the keyboard", async () => {
    const user = userEvent.setup();
    useMobilePlaygroundView.mockReturnValue({
      currentView: "code",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });
    renderWithProviders(<MobilePhaseNavBar />);
    const selected = screen.getByRole("tab", { selected: true });
    expect(selected).toHaveAttribute("aria-controls", "code-view");
    await user.tab();
    expect(selected).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "BROWSE" })).toHaveFocus();
    expect(mockGoToBrowse).not.toHaveBeenCalled();
    await user.keyboard("{End}");
    expect(selected).toHaveFocus();
    await user.keyboard("{Home}{Enter}");
    expect(mockGoToBrowse).toHaveBeenCalledTimes(1);
  });

  it("reverses arrows in RTL and recovers when the focused tab becomes disabled", async () => {
    const user = userEvent.setup();
    useMobilePlaygroundView.mockReturnValue({
      currentView: "code",
      hasProjectSlug: true,
      goToBrowse: mockGoToBrowse,
      goToCode: mockGoToCode,
      goToResults: mockGoToResults,
    });
    const options = { hasResults: true };
    const { rerender } = renderWithProviders(<MobilePhaseNavBar />, options);
    screen.getByRole("tablist").style.direction = "rtl";
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "RESULTS" })).toHaveFocus();
    await user.keyboard(" ");
    expect(mockGoToResults).toHaveBeenCalledTimes(1);
    options.hasResults = false;
    rerender(<MobilePhaseNavBar />);
    expect(screen.getByRole("tab", { name: "CODE" })).toHaveFocus();
  });
});
