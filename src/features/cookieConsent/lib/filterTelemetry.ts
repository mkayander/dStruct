import { locales } from "#/i18n/i18n-util";

import { getStoredCookieConsent } from "./consentStorage";

// SDK scripts can outlive their React components. Check again at dispatch.
export function filterTelemetry<Event extends { url: string; route?: string }>(
  event: Event,
): Event | null {
  try {
    if (!getStoredCookieConsent()?.analytics) return null;
    const url = new URL(event.url, location.origin);
    if (url.origin !== location.origin) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (locales.some((locale) => locale === parts[0])) parts.shift();
    const [page, ...rest] = parts;
    if (page && !["daily", "projects", "privacy", "playground"].includes(page))
      return null;
    if (rest.length && page !== "playground") return null;
    const route = "/" + (page ?? "");
    return {
      ...event,
      url: new URL(route, url.origin).href,
      ...("route" in event ? { route } : {}),
    };
  } catch {
    return null;
  }
}
