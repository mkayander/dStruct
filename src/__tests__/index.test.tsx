import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { MarketingHomeView } from "#/features/homePage/ui/MarketingHomeView";
import { createTranslationFunctions } from "#/i18n/createTranslationFunctions";
import en from "#/i18n/en/index";
import type { Translation } from "#/i18n/i18n-types";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

it("renders localized content and exact starter links before WebGL loads", async () => {
  const user = userEvent.setup();
  const translations = { en: en as Translation };
  render(
    <I18nProvider locale="en" i18n={{ translations }}>
      <MarketingHomeView
        locale="en"
        LL={createTranslationFunctions("en", translations.en)}
      />
    </I18nProvider>,
  );
  expect(
    screen.getByRole("heading", { name: translations.en.HOME_LANDING_TITLE }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: translations.en.STUDIO_WORKED }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: translations.en.HOME_SECTION_FAQ }),
  ).toBeVisible();
  expect(
    screen.getByRole("group", { name: translations.en.HOME_SECTION_TRY_DEMOS }),
  ).toBeVisible();
  const edit = screen.getByTestId("cta-to-playground");
  expect(edit).toHaveAttribute(
    "href",
    "/playground/studio-quick-sort-v1/case-1/solution-1?view=code&demo=sort-v1&step=0",
  );
  await user.click(screen.getByRole("button", { name: "Invert tree" }));
  expect(edit).toHaveAttribute(
    "href",
    "/playground/studio-invert-tree-v1/case-1/solution-1?view=code&demo=tree-v1&step=0",
  );
});
