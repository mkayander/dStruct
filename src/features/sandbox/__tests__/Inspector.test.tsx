import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";

import { Inspector } from "../Inspector";
import { inspected, timeline } from "../timeline";

const en = await importLocaleAsync("en");

it("announces a lost pin across a gap without substituting a namesake, and stays quiet during playback", async () => {
  const user = userEvent.setup();
  const trace = timeline([
    {
      frame: 1,
      line: 1,
      scope: "search",
      kind: "call",
      phase: "enter",
      value: JSON.stringify({
        $id: 10,
        kind: "object",
        fields: { low: 2 },
        more: false,
      }),
    },
    {
      frame: 1,
      line: 2,
      scope: "search",
      kind: "line",
      phase: "after",
      value: JSON.stringify({
        $id: 10,
        kind: "object",
        fields: { low: 4 },
        more: false,
      }),
    },
    { line: 0, scope: "", kind: "gap", value: "null" },
    {
      frame: 2,
      line: 1,
      scope: "search",
      kind: "call",
      phase: "enter",
      value: JSON.stringify({
        $id: 11,
        kind: "object",
        fields: { low: 9 },
        more: false,
      }),
    },
  ]);
  const pin = {
    frame: 1,
    name: "low",
    id: trace.steps[0]!.frames[0]!.locals[0]!.id,
  };
  const seek = vi.fn();
  const select = vi.fn();
  function panel(index: number, playing = false) {
    return (
      <I18nProvider locale="en" i18n={{ translations: { en } }}>
        <Inspector
          trace={trace}
          index={index}
          playing={playing}
          pin={pin}
          view={inspected(trace, { index, direction: "seek" }, pin)}
          select={select}
          seek={seek}
          inspectFrame={vi.fn()}
        />
      </I18nProvider>
    );
  }
  const { rerender } = render(panel(1));
  const summary = screen.getByText(/^Line 2 · Pinned low/);
  expect(summary).toHaveAttribute("aria-live", "polite");
  expect(summary).toHaveAttribute("aria-atomic", "true");
  expect(summary).toHaveTextContent("Line 2 · Pinned low #1 · 2 → 4");
  rerender(panel(2));
  expect(summary).toHaveTextContent("Incomplete recording.");
  expect(summary).toHaveTextContent("Pinned low #1 · Unavailable at this step");
  expect(summary).not.toHaveTextContent("Line 0");
  rerender(panel(3));
  expect(summary).toHaveTextContent("Pinned low #1 · Unavailable at this step");
  expect(screen.getByRole("button", { name: "Pin low" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const previous = screen.getByRole("button", { name: "Previous change" });
  previous.focus();
  await user.keyboard("{Enter}");
  expect(seek).toHaveBeenCalledWith(1);
  const next = screen.getByRole("button", { name: "Next change" });
  expect(next).toHaveAttribute("aria-disabled", "true");
  await user.click(next);
  expect(seek).toHaveBeenCalledTimes(1);
  rerender(panel(1, true));
  expect(summary).toBeEmptyDOMElement();
});

it("announces the selected update beyond the three chips without dropping keyboard focus", async () => {
  const user = userEvent.setup();
  const trace = timeline([
    { line: 0, scope: "", kind: "gap", value: "null" },
    {
      frame: 2,
      line: 1,
      scope: "search",
      kind: "call",
      phase: "enter",
      value: JSON.stringify({
        $id: 11,
        kind: "object",
        fields: { start: 0, end: 9, low: 2, high: 6 },
        more: false,
      }),
    },
  ]);
  const pin = { frame: 1, id: "1:low", name: "low" };
  const seek = vi.fn();
  render(
    <I18nProvider locale="en" i18n={{ translations: { en } }}>
      <Inspector
        trace={trace}
        index={1}
        playing={false}
        pin={pin}
        view={inspected(trace, { index: 1, direction: "seek" }, pin)}
        select={vi.fn()}
        seek={seek}
        inspectFrame={vi.fn()}
      />
    </I18nProvider>,
  );
  const summary = screen.getByText(/^Line 1 · Incomplete recording/);
  const next = screen.getByRole("button", { name: "Next update" });
  next.focus();
  await user.keyboard("{Enter}{Enter}{Enter}");
  expect(summary).toHaveTextContent("4 / 4 · high · + 6");
  expect(summary).toHaveTextContent("Pinned low #1 · Unavailable at this step");
  expect(next).toHaveFocus();
  expect(next).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{Enter}");
  expect(summary).toHaveTextContent("4 / 4 · high · + 6");
  await user.tab({ shift: true });
  await user.keyboard(" ");
  expect(summary).toHaveTextContent("3 / 4 · low · + 2");
  expect(seek).not.toHaveBeenCalled();
});
