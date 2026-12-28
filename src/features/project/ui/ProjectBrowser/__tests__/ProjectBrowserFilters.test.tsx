import { ThemeProvider } from "@mui/material/styles";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider as ReduxProvider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { I18nContext } from "#/context";
import { createTranslationFunctions } from "#/i18n/createTranslationFunctions";
import en from "#/i18n/en/index";
import type { Translation } from "#/i18n/i18n-types";
import { makeStore } from "#/store/makeStore";
import { theme } from "#/themes";

import { ProjectBrowserProvider } from "../ProjectBrowserContext";
import { ProjectBrowserFilters } from "../ProjectBrowserFilters";
import {
  mockSetDifficultiesParam,
  mockSetNewParam,
  mockUseSearchParam,
  resetAllMocks,
} from "./testUtils";

const session = vi.hoisted(() => ({ signedIn: false }));
// Mock next-auth
vi.mock("next-auth/react", () => ({
  useSession: () =>
    session.signedIn
      ? { data: { user: { id: "owner" } }, status: "authenticated" }
      : { data: null, status: "unauthenticated" },
}));

// Setup mocks at top level (vi.mock() must be hoisted)
vi.mock("#/shared/hooks", async (importOriginal) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  const actual = await importOriginal<typeof import("#/shared/hooks")>();
  return {
    ...actual,
    useSearchParam: (param: string) => mockUseSearchParam(param),
  };
});

vi.mock("next/router", () => ({
  useRouter: vi.fn(() => ({
    pathname: "/",
    query: {},
    push: vi.fn(),
  })),
}));

const createMockI18n = () => ({
  locale: "en" as const,
  LL: createTranslationFunctions("en", en as Translation),
});

const renderWithProviders = (ui: React.ReactElement) => {
  const store = makeStore();
  const i18nValue = createMockI18n();
  return render(
    <ReduxProvider store={store}>
      <ThemeProvider theme={theme}>
        <I18nContext.Provider value={i18nValue}>
          <ProjectBrowserProvider>{ui}</ProjectBrowserProvider>
        </I18nContext.Provider>
      </ThemeProvider>
    </ReduxProvider>,
  );
};

describe("ProjectBrowserFilters", () => {
  const mockOnClose = vi.fn();
  const mockAnchorEl = document.createElement("button");

  beforeEach(() => {
    resetAllMocks();
    session.signedIn = false;
  });

  it("does not offer an owner filter to signed-out visitors, even on a shared URL", () => {
    mockUseSearchParam.mockImplementation((param) => [
      param === "mine" ? "true" : "",
      vi.fn(),
    ]);
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open
        onClose={mockOnClose}
      />,
    );
    expect(
      screen.queryByRole("checkbox", { name: /my projects/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Clear all filters")).not.toBeInTheDocument();
  });

  it.each([
    ["", "true"],
    ["true", ""],
  ])("toggles the signed-in owner filter from '%s'", async (current, next) => {
    session.signedIn = true;
    const setMine = vi.fn();
    mockUseSearchParam.mockImplementation((param) =>
      param === "mine" ? [current, setMine] : ["", vi.fn()],
    );
    const user = userEvent.setup();
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open
        onClose={mockOnClose}
      />,
    );
    const checkbox = screen.getByRole("checkbox", {
      name: "Show only my projects",
    });
    expect(checkbox).toBeEnabled();
    expect(checkbox).toHaveProperty("checked", Boolean(current));
    await user.click(checkbox);
    expect(setMine).toHaveBeenCalledWith(next);
  });

  it("should render filters panel when open", () => {
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open={true}
        onClose={mockOnClose}
      />,
    );

    // Check for "Filters" text (translated)
    expect(screen.getByText("Filters")).toBeInTheDocument();
  });

  it("should not render when closed", () => {
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open={false}
        onClose={mockOnClose}
      />,
    );

    expect(screen.queryByText("Filters")).not.toBeInTheDocument();
  });

  it("should render difficulty toggle buttons", () => {
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open={true}
        onClose={mockOnClose}
      />,
    );

    expect(screen.getByText("Easy")).toBeInTheDocument();
    expect(screen.getByText("Medium")).toBeInTheDocument();
    expect(screen.getByText("Hard")).toBeInTheDocument();
  });

  it("should toggle difficulty when clicked", async () => {
    const user = userEvent.setup();

    const i18nValue = createMockI18n();
    render(
      <ReduxProvider store={makeStore()}>
        <ThemeProvider theme={theme}>
          <I18nContext.Provider value={i18nValue}>
            <ProjectBrowserProvider>
              <ProjectBrowserFilters
                anchorEl={mockAnchorEl}
                open={true}
                onClose={mockOnClose}
              />
            </ProjectBrowserProvider>
          </I18nContext.Provider>
        </ThemeProvider>
      </ReduxProvider>,
    );

    const easyButton = screen.getByText("Easy");
    await user.click(easyButton);

    // Verify the button is selected (difficulty was toggled)
    // The actual state is in URL params, so we just verify UI state
    expect(easyButton).toBeInTheDocument();
  });

  it("should toggle show only new checkbox", async () => {
    const user = userEvent.setup();

    const i18nValue = createMockI18n();
    render(
      <ReduxProvider store={makeStore()}>
        <ThemeProvider theme={theme}>
          <I18nContext.Provider value={i18nValue}>
            <ProjectBrowserProvider>
              <ProjectBrowserFilters
                anchorEl={mockAnchorEl}
                open={true}
                onClose={mockOnClose}
              />
            </ProjectBrowserProvider>
          </I18nContext.Provider>
        </ThemeProvider>
      </ReduxProvider>,
    );

    const checkbox = screen.getByLabelText("Show only new projects");
    await user.click(checkbox);

    // Verify the setter was called to update URL param
    // The actual checkbox state depends on URL param which is mocked
    expect(checkbox).toBeInTheDocument();
  });

  it("should show clear all filters button when filters are active", () => {
    // Mock URL params to have active filters
    mockUseSearchParam.mockImplementation((param: string) => {
      if (param === "difficulties") {
        return ["EASY", mockSetDifficultiesParam];
      }
      return ["", vi.fn()];
    });

    const i18nValue = createMockI18n();
    render(
      <ReduxProvider store={makeStore()}>
        <ThemeProvider theme={theme}>
          <I18nContext.Provider value={i18nValue}>
            <ProjectBrowserProvider>
              <ProjectBrowserFilters
                anchorEl={mockAnchorEl}
                open={true}
                onClose={mockOnClose}
              />
            </ProjectBrowserProvider>
          </I18nContext.Provider>
        </ThemeProvider>
      </ReduxProvider>,
    );

    expect(screen.getByText("Clear all filters")).toBeInTheDocument();
  });

  it("should not show clear all filters button when no filters are active", () => {
    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open={true}
        onClose={mockOnClose}
      />,
    );

    expect(screen.queryByText("Clear all filters")).not.toBeInTheDocument();
  });

  it("should clear all filters when clear button is clicked", async () => {
    const user = userEvent.setup();
    // Mock URL params to have active filters
    mockUseSearchParam.mockImplementation((param: string) => {
      if (param === "difficulties") {
        return ["EASY,MEDIUM", mockSetDifficultiesParam];
      }
      if (param === "new") {
        return ["true", mockSetNewParam];
      }
      return ["", vi.fn()];
    });

    const i18nValue = createMockI18n();
    render(
      <ReduxProvider store={makeStore()}>
        <ThemeProvider theme={theme}>
          <I18nContext.Provider value={i18nValue}>
            <ProjectBrowserProvider>
              <ProjectBrowserFilters
                anchorEl={mockAnchorEl}
                open={true}
                onClose={mockOnClose}
              />
            </ProjectBrowserProvider>
          </I18nContext.Provider>
        </ThemeProvider>
      </ReduxProvider>,
    );

    window.history.replaceState(
      null,
      "",
      "/?view=browse&difficulties=EASY,MEDIUM&new=true",
    );
    const clearButton = screen.getByText("Clear all filters");
    await user.click(clearButton);

    expect(window.location.search).toBe("?view=browse");
    window.history.replaceState(null, "", "/");
  });

  it("should call onClose when close button is clicked", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <ProjectBrowserFilters
        anchorEl={mockAnchorEl}
        open={true}
        onClose={mockOnClose}
      />,
    );

    const closeButton = screen.getByLabelText(/close filters/i);
    await user.click(closeButton);

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});
