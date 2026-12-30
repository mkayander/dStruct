import { expect, it } from "vitest";

import { summarizeTraffic } from "../trafficReport";

it("reports traffic separately by deployment and declared agent without exposing raw fields", async () => {
  const rows = [
    { environment: "preview", userAgent: "Chrome dStruct-Playwright/1.0" },
    { environment: "preview", userAgent: "dStruct-PreviewWait/1.0" },
    { domain: "dstruct.pro", user_agent: "dStruct-PreviewSmoke/1.0" },
    { domain: "dstruct.pro", userAgent: "ExampleBot/1.2" },
    { environment: "production", userAgent: "curl/8" },
    { domain: "dstruct.pro", userAgent: "Firefox" },
    { domain: "dstruct-example.vercel.app", message: "private" },
  ];
  expect(
    await summarizeTraffic([
      ...rows.map((row) => JSON.stringify(row)),
      "invalid",
      "null",
    ]),
  ).toEqual({
    counts: {
      "preview / dStruct automation": 2,
      "production / dStruct automation": 1,
      "production / declared crawler": 1,
      "production / other automation": 1,
      "production / unclassified": 1,
      "unknown / unknown": 1,
    },
    invalid: 2,
  });
});
