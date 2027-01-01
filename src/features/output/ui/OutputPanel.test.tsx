import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { expect, it } from "vitest";

import { callstackSlice } from "#/features/callstack/model/callstackSlice";
import { importLocaleAsync } from "#/i18n/i18n-util.async";
import { I18nProvider } from "#/shared/ui/providers/I18nProvider";
import { makeStore } from "#/store/makeStore";

import { OutputPanel } from "./OutputPanel";

const en = await importLocaleAsync("en");
const status = {
  isReady: true,
  result: "Binary Tree [1,2,3,5,4,7,6]",
  expected: "[1,3,2,7,6,5,4]",
  checkedSlug: "practice-v1-invert-binary-tree",
  runtime: 2,
  startTimestamp: 0,
  error: null,
  lastRunCodeSource: "solution",
  codeModifiedSinceRun: false,
};

it("keeps an incorrect but completed run readable in the mobile summary and full panel, then retires the check on edit", () => {
  const store = makeStore();
  store.dispatch(callstackSlice.actions.setStatus(status));
  const view = (headerOnly: boolean) => (
    <Provider store={store}>
      <I18nProvider locale="en" i18n={{ translations: { en } }}>
        <OutputPanel headerOnly={headerOnly} />
      </I18nProvider>
    </Provider>
  );
  const { rerender } = render(view(true));
  expect(screen.getByRole("status")).toHaveTextContent(
    "First difference at index 1",
  );
  expect(screen.getByRole("status")).toHaveTextContent("Expected 3");
  expect(screen.getByRole("status")).toHaveTextContent("Returned 2");
  rerender(view(false));
  expect(screen.getByRole("status")).toHaveTextContent("Differs on this case");
  expect(screen.getByText(status.result)).toBeVisible();
  expect(screen.getByText(status.expected)).toBeVisible();
  act(() => {
    store.dispatch(callstackSlice.actions.markCodeSnapshotStale());
  });
  expect(screen.getByRole("status")).toHaveTextContent("Edited since last run");
  expect(screen.queryByText(status.expected)).toBeNull();
  expect(screen.getByText(status.result)).toBeVisible();
  act(() => {
    store.dispatch(
      callstackSlice.actions.setStatus({
        ...status,
        result: "[1, 3, 2, 7, 6, 5, 4]",
      }),
    );
  });
  expect(screen.getByRole("status")).toHaveTextContent("Matches this case");
  act(() => {
    store.dispatch(callstackSlice.actions.removeAll());
  });
  expect(screen.queryByText("Matches this case")).toBeNull();
});

it("keeps unchecked, benchmark and failed runs separate from matching answers", () => {
  const store = makeStore();
  store.dispatch(
    callstackSlice.actions.setStatus({ ...status, expected: undefined }),
  );
  render(
    <Provider store={store}>
      <I18nProvider locale="en" i18n={{ translations: { en } }}>
        <OutputPanel />
      </I18nProvider>
    </Provider>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Ran · unchecked");
  act(() => {
    store.dispatch(
      callstackSlice.actions.setStatus({
        ...status,
        result: status.expected,
        benchmarkResults: {
          type: "benchmark",
          runtime: 6,
          workStartTime: 0,
          results: [1, 2, 3],
        },
      }),
    );
  });
  expect(screen.getByRole("status")).toHaveTextContent(
    "Benchmark · timing only",
  );
  act(() => {
    store.dispatch(
      callstackSlice.actions.setStatus({
        ...status,
        result: null,
        error: { name: "Error", message: "Worker time limit exceeded" },
      }),
    );
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Worker time limit exceeded",
  );
  expect(screen.queryByText("Matches this case")).toBeNull();
});
