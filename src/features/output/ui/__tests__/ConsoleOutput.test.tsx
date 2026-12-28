import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { expect, it } from "vitest";

import { callstackSlice } from "#/features/callstack/model/callstackSlice";
import { rootReducer } from "#/store/rootReducer";

import { ConsoleOutput } from "../OutputPanel";

it("can show worker-relative time and restrict output to the playback cursor", async () => {
  const store = configureStore({ reducer: rootReducer });
  const user = userEvent.setup();
  store.dispatch(
    callstackSlice.actions.setStatus({
      isReady: true,
      error: null,
      result: null,
      runtime: 20,
      startTimestamp: 100,
      frames: [
        {
          name: "consoleLog",
          id: "first",
          timestamp: 101.25,
          args: ["hello", "world"],
        },
        { name: "error", id: "other", timestamp: 102 },
        { name: "consoleLog", id: "second", timestamp: 110.9, args: ["done"] },
      ],
    }),
  );
  render(
    <Provider store={store}>
      <ConsoleOutput />
    </Provider>,
  );
  expect(screen.getByText("hello world")).toBeVisible();
  expect(screen.queryByText(/1\.25/)).not.toBeInTheDocument();
  await user.click(screen.getByLabelText("CONSOLE_TIMESTAMPS"));
  expect(screen.getByText("+1.25 MS")).toBeVisible();
  expect(screen.getByText("+10.90 MS")).toBeVisible();
  await user.click(screen.getByLabelText("CONSOLE_PLAYBACK"));
  expect(screen.queryByText("hello world")).not.toBeInTheDocument();
  act(() => {
    store.dispatch(callstackSlice.actions.setFrameIndex(1));
  });
  expect(screen.getByText("hello world")).toBeVisible();
  expect(screen.queryByText("done")).not.toBeInTheDocument();
  act(() => {
    store.dispatch(callstackSlice.actions.setFrameIndex(2));
  });
  expect(screen.getByText("done")).toBeVisible();
});
