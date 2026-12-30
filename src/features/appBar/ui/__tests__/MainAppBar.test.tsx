import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signIn, useSession } from "next-auth/react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider as ReduxProvider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as SharedHooks from "#/shared/hooks";
import { mockUseI18nContext } from "#/shared/testUtils";
import { makeStore } from "#/store/makeStore";

import { RuntimeDeviceHintProvider } from "#/app/locale-app/RuntimeDeviceHintContext";

import { MainAppBar } from "../MainAppBar";

const mockEnqueueSnackbar = vi.fn();

vi.mock("next-auth/react", () => ({
  signIn: vi.fn(),
  useSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/playground"),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

vi.mock("#/shared/ui/providers/ClientSnackbarProvider", () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }),
}));

vi.mock("#/shared/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof SharedHooks>();
  return {
    ...actual,
    useI18nContext: mockUseI18nContext,
    useProfileImageUploader: vi.fn(),
  };
});

vi.mock("#/shared/hooks/useHasMounted", () => ({
  useHasMounted: () => true,
}));

vi.mock("#/shared/hooks/useMobileLayout", () => ({
  useMobileLayout: () => true,
}));

vi.mock("#/features/playground/hooks/usePlaygroundMobileLayout", () => ({
  usePlaygroundMobileLayout: () => true,
}));

vi.mock("#/features/playground/hooks/useMobilePlaygroundView", () => ({
  useMobilePlaygroundView: () => ({
    currentView: "code" as const,
  }),
}));

const mockOpenBrowser = vi.fn();
vi.mock("#/features/project/ui/ProjectBrowser/ProjectBrowserContext", () => ({
  useOptionalProjectBrowserContext: () => ({
    openBrowser: mockOpenBrowser,
  }),
}));

const renderWithProviders = (ui: React.ReactElement) => {
  const store = makeStore();
  return render(<ReduxProvider store={store}>{ui}</ReduxProvider>);
};

const signInWithImage = (image: string | null, bucketImage: string | null) => {
  vi.mocked(useSession).mockReturnValue({
    data: {
      expires: "2099-01-01T00:00:00.000Z",
      user: {
        id: "avatar-test",
        name: "Test User",
        image,
        bucketImage,
        email: null,
        emailVerified: null,
        isAdmin: false,
        usesLightMode: false,
        leetCodeUsername: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      },
    },
    status: "authenticated",
    update: vi.fn(),
  });
};

describe("MainAppBar", () => {
  it.each(["desktop", "mobile"] as const)(
    "renders the %s navigation before hydration",
    (device) => {
      const view = renderToStaticMarkup(
        <ReduxProvider store={makeStore()}>
          <RuntimeDeviceHintProvider initialSsrDeviceType={device}>
            <MainAppBar />
          </RuntimeDeviceHintProvider>
        </ReduxProvider>,
      );
      expect(view.includes("app-bar-compact-nav")).toBe(device === "mobile");
      expect(view.includes("app-bar-nav-daily")).toBe(device === "desktop");
    },
  );
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: vi.fn(),
    } as ReturnType<typeof useSession>);
  });

  it("uses the provider photo on first sign-in and the stored photo after upload", () => {
    const image = "https://lh3.googleusercontent.com/test-avatar";
    signInWithImage(image, null);
    const view = renderWithProviders(<MainAppBar />);
    expect(screen.getByAltText("Test User")).toHaveAttribute("src", image);
    view.unmount();
    signInWithImage(image, "avatars/test.png");
    renderWithProviders(<MainAppBar />);
    expect(screen.getByAltText("Test User").getAttribute("src")).toMatch(
      /\/avatars\/test\.png$/,
    );
  });

  it("shows an initial without requesting a placeholder when no photo exists", () => {
    signInWithImage(null, null);
    renderWithProviders(<MainAppBar />);
    const options = screen.getByRole("button", { name: "OPEN_OPTIONS" });
    expect(options).toHaveTextContent("T");
    expect(screen.queryByAltText("Test User")).not.toBeInTheDocument();
  });

  it("recovers from a broken stored photo and provider URL", () => {
    const provider = "https://example.com/avatar.png";
    signInWithImage(provider, "avatars/missing.png");
    renderWithProviders(<MainAppBar />);
    fireEvent.error(screen.getByAltText("Test User"));
    expect(screen.getByAltText("Test User")).toHaveAttribute("src", provider);
    fireEvent.error(screen.getByAltText("Test User"));
    expect(
      screen.getByRole("button", { name: "OPEN_OPTIONS" }),
    ).toHaveTextContent("T");
  });
  it("shows error snackbar when signIn throws on mobile playground", async () => {
    vi.mocked(signIn).mockRejectedValueOnce(new Error("Network error"));

    renderWithProviders(<MainAppBar />);

    await userEvent.click(screen.getByRole("button", { name: "SIGN_IN" }));

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith("Network error", {
      variant: "error",
    });
  });

  it("shows localized fallback when signIn throws non-Error on mobile playground", async () => {
    vi.mocked(signIn).mockRejectedValueOnce("Unknown error");

    renderWithProviders(<MainAppBar />);

    await userEvent.click(screen.getByRole("button", { name: "SIGN_IN" }));

    expect(mockEnqueueSnackbar).toHaveBeenCalledWith("SIGN_IN_FAILED", {
      variant: "error",
    });
  });
});
