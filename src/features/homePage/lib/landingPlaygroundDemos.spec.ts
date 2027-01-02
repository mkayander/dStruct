import { describe, expect, it } from "vitest";

import {
  LANDING_PLAYGROUND_DEMOS,
  LANDING_PRIMARY_PLAYGROUND_HREF,
} from "./landingPlaygroundDemos";

describe("landingPlaygroundDemos", () => {
  it("keeps reviewed demos distinct", () => {
    expect(LANDING_PLAYGROUND_DEMOS.length).toBeGreaterThan(0);
    const hrefs = LANDING_PLAYGROUND_DEMOS.map((demo) => demo.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("uses code view on every demo link", () => {
    for (const { href } of LANDING_PLAYGROUND_DEMOS) {
      expect(href).toMatch(
        /^\/playground\/(practice-v1-[a-z-]+|studio-prefix-v1)\/case-1\/solution-1\?view=code$/,
      );
    }
  });

  it("ties primary CTA href to the first demo", () => {
    expect(LANDING_PRIMARY_PLAYGROUND_HREF).toBe(
      LANDING_PLAYGROUND_DEMOS[0]?.href,
    );
  });
});
