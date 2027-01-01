import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { ObservedScene } from "../ObservedScene";
import type { TraceBinding } from "../replay";

const en = await importLocaleAsync("en");

it("shows only explicitly selected, available predecessor tables", async () => {
  const user = userEvent.setup();
  const list = ($id: number, ...fields: unknown[]) => ({
    $id,
    kind: "list",
    more: false,
    fields: { ...fields },
  });
  const roads = {
    name: "roads",
    id: "1:roads",
    text: "[[1], []]",
    value: list(1, list(2, 1), list(3)),
  };
  const table = {
    name: "before",
    id: "1:before",
    text: "[-1,0]",
    value: list(4, -1, 0),
  };
  const view = (locals: TraceBinding[]) => (
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <ObservedScene
        run="1"
        graphics={false}
        cursor={1}
        direction="seek"
        fallback=""
        selected={roads}
        locals={[roads, ...locals]}
        onPin={vi.fn()}
      />
    </I18nProvider>
  );
  const { rerender } = render(view([table]));
  await user.selectOptions(screen.getByRole("combobox"), "adjacency");
  expect(screen.queryByText("before · 0 → 1")).toBeNull();
  await user.selectOptions(
    screen.getByRole("combobox", { name: /Predecessor table/ }),
    table.id,
  );
  expect(screen.getByText("before · 0 → 1")).toBeVisible();
  rerender(view([{ ...table, id: "2:before" }]));
  expect(screen.queryByText("before · 0 → 1")).toBeNull();
  expect(screen.getByText(/No overlay/)).toBeVisible();
  rerender(view([table]));
  expect(screen.getByText("before · 0 → 1")).toBeVisible();
});
