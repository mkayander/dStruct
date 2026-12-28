import { expect, it } from "vitest";

import { spectrumStops, tokens } from "#/shared/design-system/tokens/tokens";

import { aqua, blue, hot, pearl, rgb, spectrum, violet } from "./art";

it("normalizes CSS and bare sRGB without dropping or shifting a channel", () => {
  const expected = [1, 128 / 255, 0];
  expect(rgb("ff8000")).toEqual(expected);
  expect(rgb("#FF8000")).toEqual(expected);
});

it("passes each design color and gradient stop to both renderers as finite normalized channels", () => {
  function verify(actual: number[], hex: string) {
    expect(actual).toHaveLength(3);
    const bytes = actual.map((channel) => Math.round(channel * 255));
    expect(bytes).toEqual(
      [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16)),
    );
  }
  verify(pearl, tokens.path);
  verify(hot, tokens.change);
  verify(aqua, tokens.frontier);
  verify(blue, tokens["depth-near"]);
  verify(violet, tokens["depth-far"]);
  spectrumStops.forEach((color, index) =>
    verify(spectrum(index / (spectrumStops.length - 1)), color),
  );
});
