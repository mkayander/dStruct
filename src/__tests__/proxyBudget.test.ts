import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { expect, test } from "vitest";

import { locales } from "#/i18n/i18n-util";
import { monacoAssetPath } from "#/shared/lib/monacoAssets";

import { config } from "#/proxy";

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

test("proxy covers localized pages and config without running for assets or tRPC", () => {
  for (const locale of locales) {
    expect(matches("/" + locale)).toBe(true);
    expect(matches("/" + locale + "/playground/two-sum")).toBe(true);
  }
  for (const url of ["/", "/api/config", "/playground/two-sum", "/sandbox"])
    expect(matches(url)).toBe(true);
  for (const url of [
    "/api/trpc/project.allBrief",
    "/api/auth/session",
    "/_next/static/chunks/sample.js",
    "/_next/image",
    "/studio/scene-0.webp",
    monacoAssetPath + "/loader.js",
  ])
    expect(matches(url), url).toBe(false);
});
