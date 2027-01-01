import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { stylesheet } from "./stylesheet";
import { tokens } from "./tokens";

it("keeps the checked-in CSS in sync with plain design roles", () => {
  expect(
    readFileSync("src/shared/design-system/tokens/tokens.css", "utf8"),
  ).toEqual(stylesheet());
});
function luminance(color: string) {
  const linear = [1, 3, 5].map((index) => {
    const channel = parseInt(color.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
}
it("keeps primary controls, secondary copy and outcomes legible", () => {
  for (const [ink, paper] of [
    [tokens.action, tokens["on-action"]],
    ...[
      tokens.text,
      tokens.secondary,
      tokens.focus,
      tokens.path,
      tokens.frontier,
      tokens.change,
      tokens["depth-near"],
      tokens["depth-far"],
      tokens.positive,
      tokens.negative,
      tokens.warning,
    ].flatMap((color) => [
      [color, tokens.panel],
      [color, tokens.surface],
    ]),
  ]) {
    expect(
      (luminance(ink!) + 0.05) / (luminance(paper!) + 0.05),
    ).toBeGreaterThanOrEqual(4.5);
  }
});
