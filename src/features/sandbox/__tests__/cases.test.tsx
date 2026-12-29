import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { execute } from "../client";
import { compare } from "../expectation";
import { Sandbox } from "../Sandbox";

vi.mock("../client", () => ({ execute: vi.fn() }));
vi.mock("../SourceEditor", () => ({ SourceEditor: () => null }));

it("keeps cases independent and passes only the selected inputs to the interpreter", async () => {
  const user = userEvent.setup();
  const en = await importLocaleAsync("en");
  const runner = vi.mocked(execute);
  runner.mockResolvedValue({
    value: "false",
    argumentsAfter: "[]",
    limited: false,
  });
  const button = (name: string) => screen.getByRole("button", { name });
  const key = 'dstruct:draft:v1:["case-owner","sandbox","javascript"]';
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox playground viewer="case-owner" />
    </I18nProvider>,
  );
  await user.click(await screen.findByText("Inputs, limits and runtime"));
  const args = screen.getByLabelText(/Arguments · JSON/);
  const expectation = screen.getByLabelText("Your expectation");
  const stdin = screen.getByLabelText("Standard input");
  await user.type(expectation, "false");
  await user.type(stdin, "first");
  await user.click(button("Duplicate case"));
  expect(expectation).toHaveValue("false");
  await user.clear(args);
  await user.paste("[[0]]");
  await user.clear(expectation);
  await user.paste("0");
  await user.clear(stdin);
  await user.type(stdin, "second");
  expect(runner).not.toHaveBeenCalled();
  await user.click(button("Run"));
  expect(
    await screen.findByText("Differs from your expectation"),
  ).toBeVisible();
  expect(runner.mock.calls[0]![0]).toMatchObject({
    input: "[[0]]",
    stdin: "second",
  });
  expect(runner.mock.calls[0]![0]).not.toHaveProperty("expected");
  await user.selectOptions(screen.getByLabelText("Input case"), "0");
  expect(
    screen.queryByText("Differs from your expectation"),
  ).not.toBeInTheDocument();
  expect(stdin).toHaveValue("first");
  expect(expectation).toHaveValue("false");
  expect(args).toHaveValue("[[5, 2, 8, 1, 4]]");
  await user.click(button("Run"));
  expect(await screen.findByText("Matches your expectation")).toBeVisible();
  expect(localStorage.getItem(key)).toBeNull();
  await user.click(button("Save on this device"));
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({
    selected: 0,
    cases: [
      { stdin: "first", expected: "false" },
      { stdin: "second", expected: "0" },
    ],
  });
  localStorage.removeItem(key);
});

it("distinguishes Python scripts from None and never auto-checks a run", async () => {
  const user = userEvent.setup();
  const en = await importLocaleAsync("en");
  vi.mocked(execute).mockResolvedValue({
    value: "null",
    argumentsAfter: "[]",
    limited: false,
  });
  const button = (name: string) => screen.getByRole("button", { name });
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Sandbox
        playground
        viewer="script-owner"
        release={{ languages: ["python"], tracing: true, graphics: false }}
      />
    </I18nProvider>,
  );
  await user.click(await screen.findByText("Inputs, limits and runtime"));
  await user.click(button("Run"));
  expect(await screen.findByText("Unchecked")).toBeVisible();
  expect(screen.getByText("Result · null")).toBeVisible();
  await user.type(screen.getByLabelText("Your expectation"), "null");
  await user.click(button("Run"));
  expect(await screen.findByText("Matches your expectation")).toBeVisible();
  await user.clear(screen.getByLabelText("Entry point"));
  await user.click(button("Run"));
  expect(
    await screen.findByText("Script finished without a return value"),
  ).toBeVisible();
  expect(screen.getByText("Unchecked")).toBeVisible();
  expect(
    screen.queryByText("Matches your expectation"),
  ).not.toBeInTheDocument();
});

it("only compares complete, unambiguous scalar returns", () => {
  expect(compare(" ", "0")).toBeUndefined();
  expect(compare("oops", "0")).toBe("invalid");
  expect(compare('""', '""')).toBe("matches");
  expect(compare("false", "0")).toBe("differs");
  expect(compare('"0"', "0")).toBe("differs");
  expect(compare("null", "null")).toBe("matches");
  expect(compare("5", "5")).toBe("matches");
  expect(compare("0", "1e-500")).toBe("unchecked");
  for (const raw of [
    "nullish",
    "1.5",
    "9007199254740992",
    '{"$cut":true}',
    '{"$ref":2}',
    '{"$type":"integer","value":"5"}',
    '{"kind":"array","fields":{},"more":true}',
  ])
    expect(compare("5", raw)).toBe("unchecked");
  for (const raw of ["-0", "1e-500", "1.00000000000000001", "[]", "{}"])
    expect(compare(raw, "0")).toBe("unchecked");
});
