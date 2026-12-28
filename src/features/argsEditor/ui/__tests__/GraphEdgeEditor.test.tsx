import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";

import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { caseSlice } from "#/entities/argument/model/caseSlice";
import { rootReducer } from "#/store/rootReducer";

import { ArgumentRenameSuffix } from "../ArgumentRenameSuffix";
import { GraphEdgeEditor } from "../GraphEdgeEditor";

describe("argument controls", () => {
  it("adds a weighted edge with vertex zero and removes an unweighted edge", async () => {
    const user = userEvent.setup();
    const apply = vi.fn();
    render(<GraphEdgeEditor input="[[4,2]]" onApply={apply} />);
    await user.click(screen.getByRole("button", { name: "GRAPH_EDIT" }));
    await user.click(screen.getByRole("button", { name: "DELETE" }));
    await user.click(screen.getByRole("button", { name: "GRAPH_ADD" }));
    const submit = screen.getByRole("button", { name: "GRAPH_APPLY" });
    expect(submit).toBeDisabled();
    await user.type(
      screen.getByRole("spinbutton", { name: /GRAPH_FROM/ }),
      "0",
    );
    await user.type(screen.getByRole("spinbutton", { name: /GRAPH_TO/ }), "3");
    await user.type(
      screen.getByRole("spinbutton", { name: /GRAPH_WEIGHT/ }),
      "-2",
    );
    await user.click(submit);
    expect(apply).toHaveBeenCalledWith("[[0,3,-2]]");
  });

  it("never overwrites a malformed edge list when opening a dialog", async () => {
    const user = userEvent.setup();
    const apply = vi.fn();
    render(<GraphEdgeEditor input="[[4]]" onApply={apply} />);
    await user.click(screen.getByRole("button", { name: "GRAPH_EDIT" }));
    expect(screen.getByText("GRAPH_INVALID")).toBeVisible();
    expect(screen.getByRole("button", { name: "GRAPH_APPLY" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(apply).not.toHaveBeenCalled();
  });

  it("commits an argument rename on close without changing the execution id", async () => {
    const store = configureStore({ reducer: rootReducer });
    store.dispatch(
      caseSlice.actions.setArguments({
        projectId: "project",
        caseId: "case",
        data: [
          { type: ArgumentType.GRAPH, name: "graph-id", input: "[]", order: 0 },
        ],
      }),
    );
    const user = userEvent.setup();
    render(
      <Provider store={store}>
        <ArgumentRenameSuffix argumentId="graph-id" labelDraft="" />
      </Provider>,
    );
    await user.click(screen.getByRole("button", { name: "ARGUMENT_RENAME" }));
    await user.type(
      screen.getByRole("textbox", { name: "ARGUMENT_DISPLAY_NAME" }),
      " edges ",
    );
    await user.keyboard("{Escape}");
    expect(store.getState().testCase.args.entities["graph-id"]).toMatchObject({
      name: "graph-id",
      label: "edges",
    });
    expect(store.getState().testCase.isEdited).toBe(true);
  });
});
