import { MockedProvider } from "@apollo/client/testing";
import { render, screen } from "@testing-library/react";
import { Provider as ReduxProvider } from "react-redux";
import { vi } from "vitest";

import { LANDING_PRIMARY_PLAYGROUND_HREF } from "#/features/homePage/lib/landingPlaygroundDemos";
import { MarketingHomeView } from "#/features/homePage/ui/MarketingHomeView";
import { mockUseSearchParam } from "#/features/project/ui/ProjectBrowser/__tests__/testUtils";
import { QuestionOfTodayDocument } from "#/graphql/generated";
import { createTranslationFunctions } from "#/i18n/createTranslationFunctions";
import en from "#/i18n/en/index";
import type { Translation } from "#/i18n/i18n-types";
import { withNextTRPC } from "#/shared/lib/trpc-test-decorator";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";
import { StateThemeProvider } from "#/shared/ui/providers/StateThemeProvider";
import { makeStore } from "#/store/makeStore";

import { RuntimeDeviceHintProvider } from "#/app/locale-app/RuntimeDeviceHintContext";

const store = makeStore();

vi.mock("next-auth/react", () => {
  const originalModule = vi.importActual("next-auth/react");
  const mockSession = {
    expires: new Date(Date.now() + 2 * 86400).toISOString(),
    user: { username: "admin" },
  };
  return {
    __esModule: true,
    ...originalModule,
    useSession: vi.fn(() => {
      return { data: mockSession, status: "authenticated" };
    }),
  };
});

vi.mock("#/shared/hooks", async (importOriginal) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  const actual = await importOriginal<typeof import("#/shared/hooks")>();
  return {
    ...actual,
    useSearchParam: (param: string) => mockUseSearchParam(param),
  };
});

const mocks = [
  {
    request: {
      query: QuestionOfTodayDocument,
    },
    result: {
      data: {
        questionOfToday: {
          id: "1",
          title: "test",
          slug: "test",
          difficulty: "EASY",
        },
      },
    },
  },
];

const i18n = {
  translations: { en: en as Translation },
} as const;

describe("MarketingHomeView", () => {
  it("renders a CTA button", () => {
    render(
      <ReduxProvider store={store}>
        <MockedProvider mocks={mocks} addTypename={false}>
          <RuntimeDeviceHintProvider initialSsrDeviceType="desktop">
            <StateThemeProvider>
              <I18nProvider locale="en" i18n={i18n}>
                <MarketingHomeView
                  locale="en"
                  LL={createTranslationFunctions("en", i18n.translations.en)}
                />
              </I18nProvider>
            </StateThemeProvider>
          </RuntimeDeviceHintProvider>
        </MockedProvider>
      </ReduxProvider>,
      { wrapper: withNextTRPC },
    );

    const ctaButton = screen.getByTestId("cta-to-playground");

    expect(
      screen.getByRole("heading", {
        name: i18n.translations.en.HOME_LANDING_TITLE,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        name: i18n.translations.en.HOME_SECTION_WHY_DSTUCT,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        name: i18n.translations.en.HOME_SECTION_FAQ,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: i18n.translations.en.HOME_SECTION_TRY_DEMOS,
      }),
    ).toHaveAttribute("href", "/projects");
    expect(ctaButton).toBeInTheDocument();
    expect(ctaButton).toHaveAttribute("href", LANDING_PRIMARY_PLAYGROUND_HREF);
  });
});
