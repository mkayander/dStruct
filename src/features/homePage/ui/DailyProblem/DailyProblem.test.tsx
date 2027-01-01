import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { DailyProblem } from "./DailyProblem";

it("keeps formatting, structured examples and HTTPS diagrams when the daily description changes", () => {
  const content =
    '<p>Find <strong>two</strong> <em>indices</em><br/>x<sub>1</sub> + x<sup>2</sup></p><ol><li>Read</li></ol><ul><li>Write</li></ul><pre><code>left &lt; right</code></pre><img alt="Diagram" src="https://example.org/tree.png" width="100"/>';
  const { rerender } = render(<DailyProblem content={content} />);
  for (const [selector, text] of [
    ["p", "Find"],
    ["strong", "two"],
    ["em", "indices"],
    ["sub", "1"],
    ["sup", "2"],
    ["ol li", "Read"],
    ["ul li", "Write"],
    ["pre code", "left < right"],
  ] as const) {
    expect(screen.getByText(text, { selector, exact: false })).toBeVisible();
  }
  expect(
    screen.getByText("Find", { selector: "p", exact: false }),
  ).toContainHTML("<br />");
  const image = screen.getByRole("img", { name: "Diagram" });
  expect(image.getAttributeNames().sort()).toEqual(["alt", "src"]);
  expect(image).toHaveAttribute("src", "https://example.org/tree.png");
  rerender(
    <DailyProblem
      content={
        '<p style="color:red"><strong>Latest <em>case</strong></p><img src="http://example.org/old" alt="Old"><img src="//example.org/other"><pre>open'
      }
    />,
  );
  expect(screen.queryByText("indices")).not.toBeInTheDocument();
  expect(screen.getByText(/Latest/)).toHaveTextContent("Latest case");
  expect(screen.getByText("open", { selector: "pre" })).toBeVisible();
  expect(screen.getByRole("paragraph")).not.toHaveAttribute("style");
  for (const image of screen.getAllByRole("img"))
    expect(image).not.toHaveAttribute("src");
  expect(screen.getByRole("img", { name: "Old" })).toBeVisible();
});
