import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { RuntimePlot } from "./BenchmarkChart";

it("plots milliseconds from zero and exposes each original sample", () => {
  render(<RuntimePlot title="Runtime" axis="Iteration" values={[2, 4, 0]} />);
  expect(screen.getByTestId("runtime-line")).toHaveAttribute(
    "points",
    "10,65 150,10 290,120",
  );
  fireEvent.change(screen.getByRole("slider"), { target: { value: "1" } });
  expect(screen.getByRole("status")).toHaveTextContent("Iteration 1 · 4 ms");
  expect(screen.getAllByRole("cell", { hidden: true })[1]).toHaveTextContent(
    "4",
  );
});
it("keeps the readout concise without losing the raw measurement", () => {
  render(
    <RuntimePlot
      title="Runtime"
      axis="Iteration"
      values={[3.700000047683716, 2]}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Iteration 0 · 3.7 ms");
  expect(screen.getByRole("slider")).toHaveAttribute(
    "aria-valuetext",
    "0 · 3.7 ms",
  );
  expect(screen.getAllByRole("cell", { hidden: true })[0]).toHaveTextContent(
    "3.700000047683716",
  );
});
it("centers a single zero and handles empty data", () => {
  const { rerender } = render(
    <RuntimePlot title="Runtime" axis="Iteration" values={[0]} />,
  );
  expect(screen.getByTestId("runtime-sample")).toHaveAttribute("cx", "150");
  expect(screen.queryByRole("slider")).toBeNull();
  rerender(<RuntimePlot title="Runtime" axis="Iteration" values={[]} />);
  expect(screen.queryByRole("img")).toBeNull();
});
