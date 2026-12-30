import { getAll } from "@vercel/edge-config";
import { type NextRequest, NextResponse } from "next/server";

import { playgroundSandbox } from "#/features/sandbox/release";
import { baseLocale, locales } from "#/i18n/i18n-util";
import { isDefaultLocalePublicMarketingPath } from "#/i18n/localeMigrationRouting";
import {
  APP_ROUTER_LOCALE_HEADER,
  APP_ROUTER_SSR_DEVICE_TYPE_HEADER,
} from "#/shared/lib/appRouterLocaleHeader";
import { parsePlaygroundPathname } from "#/shared/lib/playgroundRoute";
import {
  applyDeviceHintResponseHeaders,
  resolveSsrDeviceType,
} from "#/shared/lib/ssrDevice";

const localeSet = new Set<string>(locales);

function withAppRouterRequestHeaders(
  request: NextRequest,
  locale: string,
  pathname: string,
): Headers {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(APP_ROUTER_LOCALE_HEADER, locale);
  if (parsePlaygroundPathname(pathname)) {
    requestHeaders.set(
      APP_ROUTER_SSR_DEVICE_TYPE_HEADER,
      resolveSsrDeviceType(request.headers),
    );
  }
  return requestHeaders;
}

function localeFromPathname(pathname: string): string | null {
  const segment = pathname.split("/").filter(Boolean)[0];
  if (segment && localeSet.has(segment)) {
    return segment;
  }
  return null;
}

function nextWithLocaleHeader(
  request: NextRequest,
  locale: string,
  pathname: string,
): NextResponse {
  const response = NextResponse.next({
    request: {
      headers: withAppRouterRequestHeaders(request, locale, pathname),
    },
  });
  if (parsePlaygroundPathname(pathname)) {
    applyDeviceHintResponseHeaders(response);
  }
  // Scope isolation to execution documents. Duplicate view parameters
  // are not a valid entry and must follow ordinary Playground routing.
  const views = request.nextUrl.searchParams.getAll("view");
  if (
    pathname === "/sandbox" ||
    ((pathname === "/playground" ||
      pathname === "/" + locale + "/playground") &&
      views.length === 1 &&
      (views[0] === "sandbox" || views[0] === "pip"))
  ) {
    const { local, available } = playgroundSandbox(request.headers.get("host"));
    if (available && (!local || pathname !== "/sandbox")) {
      const runner = local
        ? "http://127.0.0.1:4174"
        : "https://dstruct-runner.vercel.app";
      response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
      response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
      response.headers.set(
        "Permissions-Policy",
        'cross-origin-isolated=(self "' + runner + '")',
      );
    }
  }
  return response;
}

/**
 * Next.js 16+ request proxy (replaces `middleware.ts`).
 *
 * - Serves `/api/config` from Edge Config.
 * - Sets {@link APP_ROUTER_LOCALE_HEADER} for App Router locale paths
 *   (`/[lang]/*` and L2 unprefixed default-locale marketing).
 * - Sets {@link APP_ROUTER_SSR_DEVICE_TYPE_HEADER} + `Accept-CH` on playground paths.
 *
 * Unprefixed `/`, `/privacy`, … are App `(default-locale)` routes (L2).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/config") {
    if (!process.env.EDGE_CONFIG) return NextResponse.json({});
    const config = await getAll();
    return NextResponse.json(config ?? {});
  }

  if (pathname === "/sandbox" || isDefaultLocalePublicMarketingPath(pathname)) {
    return nextWithLocaleHeader(request, baseLocale, pathname);
  }

  const locale = localeFromPathname(pathname);
  if (locale) {
    return nextWithLocaleHeader(request, locale, pathname);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/config",
    "/",
    "/projects",
    "/privacy",
    "/daily",
    "/playground/:path*",
    "/sandbox",
    "/profile/:path*",
    // Keep static chunks, editor workers, images and unrelated APIs out of Proxy.
    {
      source: "/:locale([a-z]{2})/:path*",
      locale: false,
    },
  ],
};
