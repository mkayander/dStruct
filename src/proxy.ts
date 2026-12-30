import { getAll } from "@vercel/edge-config";
import { type NextRequest, NextResponse } from "next/server";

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
  // Isolate only direct navigations into the local execution lab. Shared
  // memory stays between its frame and worker, never in the app channel.
  if (
    process.env.DSTRUCT_LOCAL_RUNNER === "1" &&
    request.headers.get("host") === "localhost:3113" &&
    (pathname === "/playground" || pathname === "/" + locale + "/playground") &&
    request.nextUrl.searchParams.get("view") === "sandbox"
  ) {
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    response.headers.set(
      "Permissions-Policy",
      'cross-origin-isolated=(self "http://127.0.0.1:4174")',
    );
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

  if (isDefaultLocalePublicMarketingPath(pathname)) {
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
    "/profile/:path*",
    // Keep static chunks, editor workers, images and unrelated APIs out of Proxy.
    {
      source: "/:locale([a-z]{2})/:path*",
      locale: false,
    },
  ],
};
